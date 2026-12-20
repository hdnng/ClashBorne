// The knife that cuts the paper: a path writer with a local frame, a vertex budget and the shape vocabulary of every effect.
//
// Usage:  pen.at(x, y, deg, face, sx, sy);  pen.begin();  pen.thorn(...); pen.crescent(...);  pen.edge(2.5);  pen.fill(color);
// Several shapes may share one begin/fill: that is one draw call. Shapes in one path always wind the same way, so overlaps never punch holes.
//
// What the GPU likes (measured on the reference machine, invisible to performance.now()): a filled polygon costs 0.002 to 0.003 ms per line, the same shape
// with real curves three times as much, a stroked curve 0.1 ms. So the path is recorded first, and fill() sends curves as a few straight lines,
// as fine as the zoom requires. edge() never strokes: it fills a slightly larger copy in ink underneath. Shapes that lie far apart are better filled
// one by one than in one huge path, see `far`.
//
// All numbers are plain doubles and nothing is allocated, because thousands of these calls run per frame.
import { INK } from './palette.js';

const RAD = Math.PI / 180;
const { sin, cos, abs, min, max, ceil, sqrt, acos, atan2, imul, PI } = Math;

/** Longest path that can be recorded. */
const CAP = 6000;
/** What a recorded point is: start of a shape, end of a line, control point of a curve, end of a curve. */
const MOVE = 0, LINE = 1, CTRL = 2, CURVE = 3;
/** Largest distance in screen pixels between a curve and the lines that replace it. Paper is cut by hand: slight facets are welcome. */
const TOLERANCE = 0.9, MAX_LINES = 7;
/** Corners of a paper puff are not all equally far out. */
const LUMPS = [1.06, 0.97, 1.08, 1, 1.05, 0.96, 1.07, 1];
/** Edges thinner than this many pixels cannot be seen. */
const HAIR = 0.55;
/** Batches wider than this many world units are split. */
const WIDE = 340;
/** How far a sharp corner of the ink edge may reach, in edge widths. Long enough to keep needles pointed. */
const MITER = 2.6;

// ── Maths shared by all effects ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Progress 0..1 of t inside the window a..b. */
export const span = (t, a, b) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
export const outQuad = t => 1 - (1 - t) * (1 - t);
export const outCubic = t => { const u = 1 - t; return 1 - u * u * u; };
export const outQuint = t => { const u = 1 - t; return 1 - u * u * u * u * u; };
export const inQuad = t => t * t;
export const inCubic = t => t * t * t;
export const smooth = t => t * t * (3 - 2 * t);
/** Overshoots by about 10% before it settles. */
export const outBack = t => { const u = t - 1; return 1 + u * u * (2.7 * u + 1.7); };
/** 0 → 1 → 0 with the peak at p. */
export const bump = (t, p) => (t < p ? smooth(t / p) : 1 - smooth((t - p) / (1 - p)));

/**
 * Tables for shapes that are cut three times, from the dark outer sheet to the bright core: how wide each sheet is, and which tone of a ramp it
 * gets. They are constants because an array literal inside a draw function would be garbage, 60 times a second.
 */
export const SHEET = Object.freeze([1, 0.62, 0.25]), TONE = Object.freeze([3, 2, 0]), TONE_SOFT = Object.freeze([3, 2, 1]);

/** Stable pseudo random number 0..1 from a seed and an index: shapes keep their cut from frame to frame. */
export function rnd(seed, i) {
  let h = imul(seed ^ imul(i + 1, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13; h = imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** The same, -1..1. */
export const rnd2 = (seed, i) => rnd(seed, i) * 2 - 1;

export class Pen {
  /** @param {number} limit  Hard cap of path vertices per frame, ink edges included. Shapes beyond it are dropped. */
  constructor(limit = 2500) {
    this.ctx = null;
    this.limit = limit;
    this.used = 0;       // vertices sent to the canvas this frame
    this.paths = 0;      // fill calls this frame
    this.mute = false;
    /** Ink edges are drawn. Fx switches them off for effects that start while the screen is already full. */
    this.inked = true;
    this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
    this.lx = 0; this.ly = 0;
    this.style = '';
    /** 1 / tolerance of a flattened curve in world units, see zoom(). */
    this.sharp = 1 / TOLERANCE;
    // the recorded path, in world units
    this.n = 0;
    this.curves = 0;
    this.x = new Float64Array(CAP); this.y = new Float64Array(CAP); this.op = new Uint8Array(CAP);
  }

  /** Start a new frame. */
  reset() { this.used = 0; this.paths = 0; }

  /** Screen pixels per unit of what follows: decides how finely curves are cut. */
  zoom(scale) { this.sharp = scale / TOLERANCE; }

  /** Attach to a context. Its fill style is unknown at this point. */
  open(ctx) { this.ctx = ctx; this.style = ''; this.mute = false; this.inked = true; this.n = 0; }

  /** Local frame: +x points along `deg`, authored facing right; face -1 mirrors the whole thing. */
  at(x, y, deg = 0, face = 1, sx = 1, sy = 1) {
    const r = deg * RAD, c = cos(r), s = sin(r);
    this.a = face * c * sx; this.b = s * sx; this.c = -face * s * sy; this.d = c * sy; this.e = x; this.f = y;
  }

  /** The same frame without rotation. */
  put(x, y, sx = 1, sy = 1) { this.a = sx; this.b = 0; this.c = 0; this.d = sy; this.e = x; this.f = y; }

  // ── Recording ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  begin() { this.n = 0; this.curves = 0; this.mute = this.used > this.limit - 160; }
  add(x, y, op) {
    const i = this.n;
    if (this.mute || i >= CAP) return;
    this.x[i] = this.a * x + this.c * y + this.e; this.y[i] = this.b * x + this.d * y + this.f; this.op[i] = op;
    this.n = i + 1;
  }
  m(x, y) { this.lx = x; this.ly = y; this.add(x, y, MOVE); }
  l(x, y) { this.lx = x; this.ly = y; this.add(x, y, LINE); }
  q(cx, cy, x, y) { this.lx = x; this.ly = y; this.curves++; this.add(cx, cy, CTRL); this.add(x, y, CURVE); }
  /** Curve to (x, y) passing through (mx, my). */
  via(mx, my, x, y) { this.q(2 * mx - (this.lx + x) / 2, 2 * my - (this.ly + y) / 2, x, y); }
  /** End of a shape. Filled shapes close themselves; the call only marks the place for the reader. */
  z() {}

  // ── Painting ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  fill(color, alpha = 1) {
    const { n, x, y, op, ctx } = this;
    if (this.mute || n === 0 || this.used + this.most() > this.limit) return;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const o = op[i];
      if (o === LINE) { ctx.lineTo(x[i], y[i]); this.used++; } else if (o === CTRL) { this.bend(x[i - 1], y[i - 1], x[i], y[i], x[i + 1], y[i + 1]); i++; } else { ctx.moveTo(x[i], y[i]); this.used++; }
    }
    this.paint(color, alpha);
  }

  /** A quadratic curve as lines. Its distance from a chord shrinks with the square of their number. */
  bend(x0, y0, cx, cy, x1, y1) {
    const ctx = this.ctx, dx = x0 - 2 * cx + x1, dy = y0 - 2 * cy + y1, k = min(MAX_LINES, ceil(sqrt(sqrt(dx * dx + dy * dy) * 0.25 * this.sharp)));
    for (let j = 1; j < k; j++) { const t = j / k, u = 1 - t, a = u * u, b = 2 * u * t, c = t * t; ctx.lineTo(a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1); }
    ctx.lineTo(x1, y1);
    this.used += k > 1 ? k : 1;
  }

  paint(color, alpha) {
    const ctx = this.ctx;
    this.paths++;
    if (this.style !== color) { ctx.fillStyle = color; this.style = color; }
    if (alpha < 1) { ctx.globalAlpha = alpha; ctx.fill(); ctx.globalAlpha = 1; } else ctx.fill();
  }

  /** Upper bound of the vertices that the recorded path turns into. */
  most() { return this.n + this.curves * (MAX_LINES - 2); }

  /** Is the recorded batch so wide that the next shape should start a new one? Looks at the first and the latest point only. */
  far() { const i = this.n - 1; return i > 0 && (abs(this.x[i] - this.x[0]) > WIDE || abs(this.y[i] - this.y[0]) > WIDE || i > 220); }

  /**
   * Ink edge of `w` wu around the recorded shapes. Call it before fill(): it fills an outward offset copy, and the colour covers its inside.
   * The control polygon is offset corner by corner, which for shapes of this size cannot be told from a true offset curve.
   */
  edge(w, color = INK, alpha = 1) {
    const { n, op, ctx } = this;
    if (this.mute || !this.inked || w * this.sharp * TOLERANCE < HAIR || n < 3 || this.used + this.most() * 2 > this.limit) return;
    ctx.beginPath();
    for (let from = 0; from < n;) {
      let to = from + 1;
      while (to < n && op[to] !== MOVE) to++;
      this.offset(from, to, w);
      from = to;
    }
    this.paint(color, alpha);
  }

  /** Send the points from..to to the canvas, every corner pushed outward by w. */
  offset(from, to, w) {
    const { x, y, op, ctx } = this;
    let last = to - 1;
    // A shape that returns to its first point has that corner twice.
    while (last > from && abs(x[last] - x[from]) + abs(y[last] - y[from]) < 1e-3) last--;
    if (last - from < 2) return;
    let area = 0;
    for (let i = from, j = last; i <= last; j = i++) area += x[j] * y[i] - x[i] * y[j];
    const side = area > 0 ? w : -w;                  // which way is out depends on the winding, and mirroring turns it around
    let cx = 0, cy = 0, half = false, hx = 0, hy = 0;
    for (let i = from; i < to; i++) {
      const k = i > last ? from : i;
      // neighbours that are really somewhere else
      let p = k === from ? last : k - 1, q = k === last ? from : k + 1;
      while (p !== k && abs(x[p] - x[k]) + abs(y[p] - y[k]) < 1e-3) p = p === from ? last : p - 1;
      while (q !== k && abs(x[q] - x[k]) + abs(y[q] - y[k]) < 1e-3) q = q === last ? from : q + 1;
      let ax = x[k] - x[p], ay = y[k] - y[p], bx = x[q] - x[k], by = y[q] - y[k];
      const al = sqrt(ax * ax + ay * ay) || 1, bl = sqrt(bx * bx + by * by) || 1;
      ax /= al; ay /= al; bx /= bl; by /= bl;
      // Sum of the two outward normals; at a needle they cancel out and the point of the needle shows the way.
      let nx = ay + by, ny = -(ax + bx), nl = sqrt(nx * nx + ny * ny), reach;
      if (nl < 0.35) {
        const turn = ax * by - ay * bx, out = turn * side >= 0 ? 1 : -1;
        nx = (ax - bx) * out; ny = (ay - by) * out; nl = sqrt(nx * nx + ny * ny) || 1; reach = MITER * w;
      } else reach = min(MITER, 2 / nl) * side;
      const ox = x[k] + nx / nl * reach, oy = y[k] + ny / nl * reach, o = op[i];
      if (o === CTRL) { cx = ox; cy = oy; half = true; continue; }
      if (half) { this.bend(hx, hy, cx, cy, ox, oy); half = false; } else { if (o === LINE) ctx.lineTo(ox, oy); else ctx.moveTo(ox, oy); this.used++; }
      hx = ox; hy = oy;
    }
  }

  // ── Shapes. All add a closed sub-path to the current path, in local coordinates ─────────────────────────────────────────────────────────

  /** Kite with one long and one short flank, from the tail at (x, y) to the tip `len` away. The basic paper splinter. 4 vertices. */
  shard(x, y, deg, len, w, k = 0.3) {
    const r = deg * RAD, c = cos(r), s = sin(r), kx = len * k, jx = len * k * 0.72, t = w * 0.62;
    this.m(x, y);
    this.l(x + c * kx + s * w, y + s * kx - c * w);
    this.l(x + c * len, y + s * len);
    this.l(x + c * jx - s * t, y + s * jx + c * t);
    this.z();
  }

  /** The darker half of a shard: the fold along its spine. 3 vertices. */
  fold(x, y, deg, len, w, k = 0.3) {
    const r = deg * RAD, c = cos(r), s = sin(r), jx = len * k * 0.72, t = w * 0.62;
    this.m(x, y); this.l(x + c * len, y + s * len); this.l(x + c * jx - s * t, y + s * jx + c * t); this.z();
  }

  /** Spike with concave flanks: wide at its root, needle at the tip. `bend` pushes the tip sideways like a claw. 5 vertices. */
  thorn(x, y, deg, len, w, bend = 0) {
    const r = deg * RAD, c = cos(r), s = sin(r), tx = len, ty = bend * len;
    const ax = x + s * w, ay = y - c * w, bx = x - s * w, by = y + c * w;
    const mx = len * 0.34, mu = -w * 0.28 + ty * 0.12, md = w * 0.28 + ty * 0.12;
    this.m(ax, ay);
    this.q(x + c * mx - s * mu, y + s * mx + c * mu, x + c * tx - s * ty, y + s * tx + c * ty);
    this.q(x + c * mx - s * md, y + s * mx + c * md, bx, by);
    this.z();
  }

  /** Lens: a slash that is sharp at both ends. `bow` curves it, `k` is where it is widest. 5 vertices. */
  lens(x0, y0, x1, y1, w, bow = 0, k = 0.5) {
    const dx = x1 - x0, dy = y1 - y0, l = sqrt(dx * dx + dy * dy) || 1, nx = dy / l, ny = -dx / l;
    const mx = x0 + dx * k + nx * bow, my = y0 + dy * k + ny * bow;
    this.m(x0, y0);
    this.q(mx + nx * w * 2, my + ny * w * 2, x1, y1);
    this.q(mx - nx * w * 1.2, my - ny * w * 1.2, x0, y0);
    this.z();
  }

  /**
   * Crescent: the part of a ring around (x, y) between mid - half and mid + half degrees, `w` thick in the middle and sharp at both ends.
   * `out` > 0 grows the thickness outward as well. `sq` squashes it vertically (rings that lie on the floor).
   */
  crescent(x, y, r, mid, half, w, sq = 1, out = 0) {
    const n = max(2, ceil(half / 33)), step = (half * 2 * RAD) / n, a0 = (mid - half) * RAD, k = 1 / cos(step / 2);
    let a = a0;
    this.m(x + cos(a) * r, y + sin(a) * r * sq);
    for (let i = 0; i < n; i++) {
      const am = a + step / 2; a += step;
      const u = (i + 0.5) / n * 2 - 1, g = r * k + out * (1 - u * u) * 2;
      this.q(x + cos(am) * g, y + sin(am) * g * sq, x + cos(a) * r, y + sin(a) * r * sq);
    }
    for (let i = n; i > 0; i--) {
      const u0 = (i - 1) / n * 2 - 1, um = (i - 0.5) / n * 2 - 1, am = a - step / 2; a -= step;
      const gm = r - w * (1 - um * um), g0 = i === 1 ? r : r - w * (1 - u0 * u0);
      this.via(x + cos(am) * gm, y + sin(am) * gm * sq, x + cos(a) * g0, y + sin(a) * g0 * sq);
    }
    this.z();
  }

  /** Arc of even thickness `w` from a0 to a1 degrees, with square ends. */
  band(x, y, r, w, a0, a1, sq = 1) {
    const n = max(2, ceil((a1 - a0) / 24)), step = (a1 - a0) / n * RAD, o = r + w / 2, i0 = r - w / 2;
    for (let i = 0; i <= n; i++) { const a = a0 * RAD + step * i; if (i) this.l(x + cos(a) * o, y + sin(a) * r * sq + sin(a) * w / 2); else this.m(x + cos(a) * o, y + sin(a) * r * sq + sin(a) * w / 2); }
    for (let i = n; i >= 0; i--) { const a = a0 * RAD + step * i; this.l(x + cos(a) * i0, y + sin(a) * r * sq - sin(a) * w / 2); }
    this.z();
  }

  /** A ring cut into `n` crescents of uneven length and weight. `open` 0..1 widens the gaps as it dies. A young ring stays thinner than its radius. */
  brokenRing(x, y, r, w, n, rot, seed, open = 0, sq = 1) {
    const slot = 360 / n, fat = min(w, r * 0.5, r * slot * RAD * 0.24);
    for (let i = 0; i < n; i++) {
      const h = rnd(seed, i), half = slot * (0.38 + 0.2 * h) * (1 - open * (0.5 + 0.5 * rnd(seed, i + 40)));
      if (half > 2) this.crescent(x, y, r * (0.98 + 0.04 * h), rot + slot * (i + 0.2 * rnd2(seed, i + 20)), half, fat * (0.65 + 0.6 * h), sq, fat * 0.1);
    }
  }

  /**
   * Burst star with `n` concave spikes. Spikes near 0° (the local +x axis) are stretched by `fwd`, those behind by `back`, so that it points somewhere.
   * 4n + 1 vertices.
   */
  burst(x, y, n, outer, inner, seed, rot = 0, fwd = 0, back = 0) {
    const step = 2 * PI / n, base = rot * RAD;
    let first = true, px = 0, py = 0, pa = 0;
    for (let i = 0; i <= n; i++) {
      const j = i % n, a = base + step * (i + 0.28 * rnd2(seed, j)), g = inner * (0.84 + 0.32 * rnd(seed, j + 60));
      const vx = x + cos(a) * g, vy = y + sin(a) * g;
      if (first) { this.m(vx, vy); first = false; } else {
        const am = (a + pa) / 2 + 0.12 * rnd2(seed, i + 90), ca = cos(am);
        const reach = outer * (0.66 + 0.4 * rnd(seed, i + 30)) * (1 + (ca > 0 ? fwd * ca * ca * ca * ca * ca : back * ca * ca * ca * ca));
        const tx = x + ca * reach, ty = y + sin(am) * reach, hx = x + ca * inner * 1.04, hy = y + sin(am) * inner * 1.04;
        this.q((px + hx) / 2 + (tx - x) * 0.05, (py + hy) / 2 + (ty - y) * 0.05, tx, ty);
        this.q((vx + hx) / 2 + (tx - x) * 0.05, (vy + hy) / 2 + (ty - y) * 0.05, vx, vy);
      }
      px = vx; py = vy; pa = a;
    }
    this.z();
  }

  /** Chunky star with straight flanks, for heavy things. 2n vertices. */
  crown(x, y, n, outer, inner, seed, rot = 0, fwd = 0) {
    const step = PI / n, base = rot * RAD;
    for (let i = 0; i < n * 2; i++) {
      const a = base + step * (i + 0.3 * rnd2(seed, i)), ca = cos(a);
      const r = i & 1 ? outer * (0.7 + 0.34 * rnd(seed, i + 30)) * (1 + fwd * max(0, ca) ** 4) : inner * (0.85 + 0.3 * rnd(seed, i + 60));
      if (i) this.l(x + ca * r, y + sin(a) * r); else this.m(x + ca * r, y + sin(a) * r);
    }
    this.z();
  }

  /** Four-point sparkle. 8 vertices. */
  glint(x, y, r, rot = 0, thin = 0.16) {
    const a0 = rot * RAD, g = r * thin;
    for (let i = 0; i < 8; i++) {
      const a = a0 + i * PI / 4, k = i & 1 ? g * 1.41 : i % 4 ? r * 0.72 : r;
      if (i) this.l(x + cos(a) * k, y + sin(a) * k); else this.m(x + cos(a) * k, y + sin(a) * k);
    }
    this.z();
  }

  /**
   * Cartoon smoke that dissolves the way paper burns: a bite grows into the disc until only a sickle is left. `k` 0..1, the bite comes from `deg`.
   * Cut with straight scissors: 8 vertices whole, 9 with a bite. Dust is the most frequent thing on screen and must stay the cheapest.
   */
  puff(x, y, r, deg, k) {
    const rot = deg * RAD;
    if (k < 0.12) {
      for (let i = 0; i < 8; i++) {
        const a = rot + i * PI / 4, g = r * LUMPS[i];
        if (i) this.l(x + cos(a) * g, y + sin(a) * g); else this.m(x + cos(a) * g, y + sin(a) * g);
      }
      return;
    }
    const u = (k - 0.12) / 0.88, b = 0.5 + 0.42 * u, c = (1 + b) * (1 - u) + 0.2 * u - 0.06;
    const xi = max(-0.97, min(0.97, (1 - b * b + c * c) / (2 * c))), al = acos(xi), step = (2 * PI - 2 * al) / 5;
    for (let i = 0; i <= 5; i++) {
      const a = rot + al + step * i, g = r * LUMPS[i];
      if (i) this.l(x + cos(a) * g, y + sin(a) * g); else this.m(x + cos(a) * g, y + sin(a) * g);
    }
    // Back along the rim of the bite: three corners on its circle, between the two points where it meets the disc.
    const open = PI - atan2(sin(al), cos(al) - c), cr = cos(rot), sr = sin(rot);
    for (let i = 1; i >= -1; i--) {
      const a = PI + i * 0.5 * open, px = (c + b * cos(a)) * r, py = b * sin(a) * r;
      this.l(x + cr * px - sr * py, y + sr * px + cr * py);
    }
  }

  /** The lit facet on the upper left of a puff of radius r, `w` wide. 4 vertices. */
  shine(x, y, r, w) {
    this.m(x - r * 0.86, y - r * 0.1); this.l(x - r * 0.5, y - r * 0.74); this.l(x + r * 0.34, y - r * 0.84); this.l(x - r * 0.5 + w * 0.7, y - r * 0.74 + w * 0.7);
  }

  /** A round thing: drops, bubbles, bells' clappers. As many corners as its size on screen deserves. */
  disc(x, y, r, rot = 0) {
    const n = max(6, min(11, ceil(3.9 * sqrt(r * this.sharp * TOLERANCE))));
    for (let i = 0; i < n; i++) { const a = rot + i * 2 * PI / n; if (i) this.l(x + cos(a) * r, y + sin(a) * r); else this.m(x + r * cos(a), y + r * sin(a)); }
  }

  /** Lightning: a zigzag band from (x0, y0) to (x1, y1), `w` wide at the root and sharp at the tip. 2 * segs vertices. */
  bolt(x0, y0, x1, y1, w, segs, jag, seed) {
    const dx = x1 - x0, dy = y1 - y0, l = sqrt(dx * dx + dy * dy) || 1, nx = dy / l, ny = -dx / l;
    this.m(x0 + nx * w * 0.5, y0 + ny * w * 0.5);
    for (let i = 1; i < segs; i++) this.joint(x0, y0, dx, dy, nx, ny, i, segs, w, jag, seed, 1);
    this.l(x1, y1);
    for (let i = segs - 1; i > 0; i--) this.joint(x0, y0, dx, dy, nx, ny, i, segs, w, jag, seed, -1);
    this.l(x0 - nx * w * 0.5, y0 - ny * w * 0.5);
    this.z();
  }
  joint(x0, y0, dx, dy, nx, ny, i, segs, w, jag, seed, side) {
    // Neighbouring joints sit on opposite sides and slide along the axis, which gives the broken-step look of a drawn bolt.
    const up = i & 1 ? 1 : -1, off = up * jag * (0.45 + 0.55 * rnd(seed, i)), t = (i + 0.36 * up * side) / segs, h = w * 0.5 * (1 - 0.75 * i / segs);
    const o = off + side * h;
    this.l(x0 + dx * t + nx * o, y0 + dy * t + ny * o);
  }

  /** A tongue of flame standing on (x, y), `h` tall, leaning by `lean`. `curl` -1..1 gives it the S. 8 vertices. */
  flame(x, y, w, h, lean, curl) {
    const tx = x + lean, c = curl * w;
    this.m(x - w, y);
    this.q(x - w * 1.25 + c * 0.5, y - h * 0.34, x - w * 0.42 + c * 0.9 + lean * 0.4, y - h * 0.6);
    this.q(x - w * 0.1 + c * 0.9 + lean * 0.7, y - h * 0.78, tx, y - h);
    this.q(x + w * 0.5 + c * 1.1 + lean * 0.75, y - h * 0.66, x + w * 0.62 + c * 0.4 + lean * 0.3, y - h * 0.42);
    this.q(x + w * 1.2, y - h * 0.2, x + w, y);
    this.q(x, y + w * 0.5, x - w, y);
    this.z();
  }

  /** Water drop flying along `deg`. 6 vertices. */
  drop(x, y, deg, len, w) {
    const r = deg * RAD, c = cos(r), s = sin(r);
    const p = len * 0.32;
    this.m(x - c * len * 0.68, y - s * len * 0.68);
    this.q(x + s * w * 0.6, y - c * w * 0.6, x + c * p * 0.4 + s * w, y + s * p * 0.4 - c * w);
    this.q(x + c * p * 1.9 + s * w * 0.2, y + s * p * 1.9 - c * w * 0.2, x + c * p * 0.4 - s * w, y + s * p * 0.4 + c * w);
    this.q(x - s * w * 0.6, y + c * w * 0.6, x - c * len * 0.68, y - s * len * 0.68);
    this.z();
  }

  /** Axis-aligned slab with slanted ends. 4 vertices. */
  slab(x0, y0, x1, y1, slant = 0) {
    this.m(x0 + slant, y0); this.l(x1 + slant, y0); this.l(x1 - slant, y1); this.l(x0 - slant, y1); this.z();
  }
}

export { abs, min, max, sin, cos, RAD };
