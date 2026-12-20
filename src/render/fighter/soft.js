// Soft parts: limbs, trunk, hair and cloth. They are closed curves rebuilt every frame from bones and chains, so joints bend without seams.
// Nothing here allocates while drawing: every item owns its arrays.
//
// Items are described with the builders at the end (limb, trunk, strand, cloth, blob); see docs/SKIN_GUIDE.md. Each item can do three things:
//   build(f)              compute its curves for this frame
//   ink(p, width, paint)  draw its silhouette grown by the outline; a whole group does this first, so its members share one contour
//   fill(p, f)            paint it: nested copies of the curve give rim, shadow and light side
// `p` is a painter, see painter.js.
import { makeTrack } from '../../anim/clip.js';
import { INK, mix, shade, tint } from './color.js';
import { solid } from './painter.js';

const { abs, cos, max, min, sin, sqrt, hypot, PI } = Math;
const RAD = PI / 180;
/** Half width of the rounded part of a joint, as a share of the whole limb. */
const JOINT = 0.085;
/** Shadows begin where the surface turns 0.1 past the light and are full 0.95 further on. */
const FADE = 1 / 0.95;
/** Inner contour: 85% ink. */
const INNER = solid(INK, 0.85);

// ── Contour ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A closed smooth curve with outward normals. Points run clockwise on screen. */
export class Contour {
  constructor(size) {
    for (const k of ['x', 'y', 'w', 'tx', 'ty', 'mx', 'my', 'in0', 'in1', 'raw']) this[k] = new Float64Array(size);
    /** How far the curve to the next point leaves the straight line between them, wu. The painter cuts it as finely as that needs. */
    this.bulge = new Float64Array(size);
    this.sharp = new Uint8Array(size);
    this.n = 0;
    /** How to cut it into triangles: 1 = tube that starts with a round tip, 2 = with a cut, plus 2 when it ends in a notch, 0 = any other form. */
    this.zip = 0;
    /** Samples along a tube. */
    this.m = 0;
    /** Deepest shadow, wu. 0 = the form has none. */
    this.deep = 0;
    /** Box around the corner points and how far the curve may reach beyond it, wu. */
    this.x0 = 0.5; this.y0 = 0.5; this.x1 = 0.5; this.y1 = 0.5; this.reach = 0.5;
    /** Kept by the painter: into how many pieces each segment is cut, the first vertex of each, all of them, the points in between, and the triangles of a free form. */
    this.pieces = new Uint8Array(size); this.at = new Uint16Array(size); this.total = 0; this.splitFrame = -1; this.mid = new Float64Array(0);
    this.cut = new Uint16Array(0); this.cuts = 0; this.cutFrame = -1;
  }
  begin() { this.n = 0; }
  /**
   * @param {number} w      Thickness of the form at this point: how far shadows may reach inward
   * @param {0|1|2|3} sharp 1 = corner. 2 and 3 = corner at the cut end of a tube whose direction (tx, ty) is given; the cut lies ahead (2) or behind (3)
   */
  add(x, y, w, sharp = 0, tx = 0, ty = 0) { const i = this.n++; this.x[i] = x; this.y[i] = y; this.w[i] = w; this.sharp[i] = sharp; this.tx[i] = tx; this.ty[i] = ty; }

  /** Tangents and shading insets. `sun` points toward the light. */
  close(sun, cover, rim) {
    const { x, y, w, tx, ty, mx, my, in0, raw, sharp, n } = this, lx = sun.x, ly = sun.y; let deep = 0;
    for (let i = 0; i < n; i++) {
      const s = sharp[i]; let ux = tx[i], uy = ty[i];
      // (mx, my): where this point goes when the form grows by one wu.
      if (s > 1) { const e = s === 2 ? 1 : -1; mx[i] = uy + ux * e; my[i] = uy * e - ux; } else {
        const a = i ? i - 1 : n - 1, b = i + 1 < n ? i + 1 : 0, dx = x[b] - x[a], dy = y[b] - y[a], d = 1 / (sqrt(dx * dx + dy * dy) || 1);
        tx[i] = ux = dx * d; ty[i] = uy = dy * d;
        if (s) this.miter(i, a, b); else { mx[i] = uy; my[i] = -ux; }
      }
      // How much this bit of surface faces away from the light, -1..1.
      const dark = ux * ly - uy * lx;
      if (dark <= -0.1) { raw[i] = in0[i] = 0; continue; }
      const t = min(1, (dark + 0.1) * FADE), r = raw[i] = w[i] * cover * t * t * (3 - 2 * t);
      if (r > deep) deep = r;
      in0[i] = dark <= 0.25 ? 0 : rim * min(1, (dark - 0.25) * 2);
    }
    this.deep = deep;
    this.ease();
  }
  /** A shadow edge is one calm line: even out what creases and corners do to it. Also measures how round every segment is. */
  ease() {
    const { x, y, tx, ty, in1, raw, bulge, sharp, n } = this;
    for (let i = 0, a = n - 1; i < n; a = i++) {
      const b = i + 1 < n ? i + 1 : 0, dx = x[b] - x[i], dy = y[b] - y[i], s = sharp[i], p = s ? 0 : abs(dx * ty[i] - dy * tx[i]), q = sharp[b] ? 0 : abs(dx * ty[b] - dy * tx[b]);
      in1[i] = s > 1 ? raw[i] : raw[a] * 0.25 + raw[i] * 0.5 + raw[b] * 0.25;
      bulge[i] = (p > q ? p : q) * 0.27;
    }
  }

  /** Growing a corner moves it further than its edges, up to twice as far. */
  miter(i, a, b) {
    const { x, y, mx, my } = this; let ux = x[i] - x[a], uy = y[i] - y[a], vx = x[b] - x[i], vy = y[b] - y[i];
    const p = sqrt(ux * ux + uy * uy) || 1, q = sqrt(vx * vx + vy * vy) || 1; ux /= p; uy /= p; vx /= q; vy /= q;
    const k = 1 / max(0.5, 1 + ux * vx + uy * vy); mx[i] = (uy + vy) * k; my[i] = -(ux + vx) * k;
  }

  /** Make the points run clockwise, whatever order they came in. Call before close(). */
  clockwise() {
    const { x, y, w, sharp, n } = this; let area = 0;
    for (let i = 0; i < n; i++) { const j = i + 1 < n ? i + 1 : 0; area += x[i] * y[j] - x[j] * y[i]; }
    if (area >= 0) return;
    for (let i = 0, j = n - 1; i < j; i++, j--) { let t = x[i]; x[i] = x[j]; x[j] = t; t = y[i]; y[i] = y[j]; y[j] = t; t = w[i]; w[i] = w[j]; w[j] = t; t = sharp[i]; sharp[i] = sharp[j]; sharp[j] = t; }
  }
}

// ── Items ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

class Soft {
  constructor(layers) {
    /** [{ c: Contour, style, line }] in paint order. */
    this.layers = layers;
  }
  ink(p, width, paint) { for (const l of this.layers) p.grow(l.c, width, paint); }
  fill(p, f) {
    for (const l of this.layers) {
      if (l.line) p.grow(l.c, l.line, INNER);
      p.form(l.c, l.style);
      l.extra?.(p, f, l);
    }
  }
}

/** Widths at arbitrary positions from a few keys [u, front, back?]. */
function widths(keys, at) {
  const f = makeTrack(-1, keys.map(k => [k[0], k[1], 'sp'])), b = makeTrack(-1, keys.map(k => [k[0], k[2] ?? k[1], 'sp']));
  return { front: Float64Array.from(at, u => max(0.2, f.at(u))), back: Float64Array.from(at, u => max(0.2, b.at(u))) };
}
/** Sample positions: the author's keys plus whatever the geometry needs, without near-duplicates. */
function positions(keys, u0, u1, extra) {
  const all = [...keys.map(k => k[0]), ...extra, u0, u1].filter(u => u >= u0 - 1e-6 && u <= u1 + 1e-6).sort((a, b) => a - b);
  return all.filter((u, i) => i === 0 || u - all[i - 1] > 0.012);
}

/** Close a strip: start cap, front edge, end cap, back edge. Arrays hold centre, direction and half widths per sample. */
function strip(c, m, X, Y, TX, TY, F, B, cap0, cap1) {
  c.begin(); c.zip = (cap0 === 'round' ? 1 : 2) + (cap1 === 'notch' ? 2 : 0); c.m = m;
  const e = m - 1, r0 = (F[0] + B[0]) / 2, r1 = (F[e] + B[e]) / 2, cut0 = cap0 === 'flat', cut1 = cap1 === 'flat' || cap1 === 'notch';
  if (cap0 === 'round') c.add(X[0] - TX[0] * r0 + TY[0] * (F[0] - B[0]) / 2, Y[0] - TY[0] * r0 - TX[0] * (F[0] - B[0]) / 2, r0);
  for (let i = 0; i < m; i++) c.add(X[i] + TY[i] * F[i], Y[i] - TX[i] * F[i], F[i] + B[i], i === 0 && cut0 ? 3 : i === e && cut1 ? 2 : 0, TX[i], TY[i]);
  if (cap1 === 'round') c.add(X[e] + TX[e] * r1 + TY[e] * (F[e] - B[e]) / 2, Y[e] + TY[e] * r1 - TX[e] * (F[e] - B[e]) / 2, r1);
  else if (cap1 === 'point') c.add(X[e] + TX[e] * r1 * 2.2, Y[e] + TY[e] * r1 * 2.2, 0.1, 1);
  else if (cap1 === 'notch') { const d = min(r1 * 1.2, hypot(X[e] - X[e - 1], Y[e] - Y[e - 1]) * 0.8); c.add(X[e] - TX[e] * d, Y[e] - TY[e] * d, r1, 1); }
  for (let i = e; i >= 0; i--) c.add(X[i] - TY[i] * B[i], Y[i] + TX[i] * B[i], F[i] + B[i], i === e && cut1 ? 3 : i === 0 && cut0 ? 2 : 0, -TX[i], -TY[i]);
}

const buffers = () => ({ X: new Float64Array(40), Y: new Float64Array(40), TX: new Float64Array(40), TY: new Float64Array(40), F: new Float64Array(40), B: new Float64Array(40) });
const tmp = buffers();

/** An arm or a leg: a tube around the bent line shoulder - elbow - wrist or hip - knee - ankle. */
export class Limb extends Soft {
  constructor(spec, skin) {
    const far = spec.side === 'F';
    super(spec.layers.map(l => {
      const [u0, u1] = l.u ?? [0, 1], at = positions(l.w, u0, u1, [0.5 - JOINT, 0.5, 0.5 + JOINT, 0.25, 0.75]), w = widths(l.w, at), cap = l.cap ?? ['round', 'round'];
      return { c: new Contour(at.length * 2 + 4), at: Float64Array.from(at), front: w.front, back: w.back, cap0: cap[0], cap1: cap[1], style: skin.style(l.color, far, l), cover: l.cel ?? 0.4, rim: l.rim ?? 1.1, line: l.line ?? 0,
        marks: (l.marks ?? []).map(m => ({ ...m, paint: m.color ? solid(skin.flat(m.color, far)) : INNER })), shine: l.shine && !far ? { u0: l.shine[0], u1: l.shine[1], w: l.shine[2] ?? 2, paint: solid(tint(skin.flat(l.color), 0.62)), on: 0 } : null,
        extra: l.marks || l.shine ? drawMarks : undefined };
    }));
    this.kind = spec.kind; this.side = far ? 1 : 0;
  }

  build(f) {
    const S = f.rig.sides[this.side], arm = this.kind === 'arm', A = arm ? S.arm : S.thigh, J = arm ? S.fore : S.shin, E = arm ? S.wrist : S.foot, k = f.scale;
    let ax = J.x - A.x, ay = J.y - A.y, bx = E.x - J.x, by = E.y - J.y;
    const la = sqrt(ax * ax + ay * ay) || 1, lb = sqrt(bx * bx + by * by) || 1;
    ax /= la; ay /= la; bx /= lb; by /= lb;
    const cross = ax * by - ay * bx, dot = max(-0.96, ax * bx + ay * by), tan = abs(cross) / (1 + dot), sec = sqrt(2 / (1 + dot)), innerBack = cross > 0;
    let ix = bx - ax, iy = by - ay; const il = sqrt(ix * ix + iy * iy) || 1; ix /= il; iy /= il;
    const { X, Y, TX, TY, F, B } = tmp, reach = min(la, lb) * 0.92;
    for (const l of this.layers) {
      const m = l.at.length;
      for (let i = 0; i < m; i++) {
        const u = l.at[i], t = (u - (0.5 - JOINT)) / (2 * JOINT);
        if (t <= 0) { X[i] = A.x + ax * u * 2 * la; Y[i] = A.y + ay * u * 2 * la; TX[i] = ax; TY[i] = ay; } else if (t >= 1) { const s = (u - 0.5) * 2 * lb; X[i] = J.x + bx * s; Y[i] = J.y + by * s; TX[i] = bx; TY[i] = by; } else {
          // Around the joint the centre line is a small curve instead of a corner.
          const q = 1 - t, r0 = 2 * JOINT * la, r1 = 2 * JOINT * lb;
          X[i] = J.x - ax * r0 * q * q + bx * r1 * t * t; Y[i] = J.y - ay * r0 * q * q + by * r1 * t * t;
          const dx = ax * r0 * q + bx * r1 * t, dy = ay * r0 * q + by * r1 * t, d = sqrt(dx * dx + dy * dy) || 1;
          TX[i] = dx / d; TY[i] = dy / d;
        }
        F[i] = l.front[i] * k; B[i] = l.back[i] * k;
      }
      strip(l.c, m, X, Y, TX, TY, F, B, l.cap0, l.cap1);
      // On the inside of a strong bend both edges would cross. Everything beyond the crossing gathers in the crease.
      if (tan > 0.2) {
        const c = l.c, first = l.cap0 === 'round' ? 1 : 0, gap = l.cap1 === 'flat' ? 0 : 1;
        for (let i = 0; i < m; i++) {
          const w = innerBack ? B[i] : F[i], s = abs(l.at[i] - 0.5) * 2 * (l.at[i] < 0.5 ? la : lb);
          if (s >= w * tan) continue;
          const j = innerBack ? first + m + gap + (m - 1 - i) : first + i, d = min(w * sec, reach);
          c.x[j] = J.x + ix * d; c.y[j] = J.y + iy * d; c.w[j] *= 0.5;
        }
      }
      l.c.close(f.sun, l.cover, l.rim * k);
      for (let i = 0; i < l.marks.length; i++) this.mark(l, l.marks[i], A, J, ax, ay, bx, by, la, lb, k);
      if (l.shine) this.shine(l, l.shine, f, A, J, ax, ay, bx, by, la, lb, k);
    }
  }

  /** Highlight along the edge that faces the light. It thins out when the limb turns its side to the light. */
  shine(l, s, f, A, J, ax, ay, bx, by, la, lb, k) {
    const up = s.u1 <= 0.5, tx = up ? ax : bx, ty = up ? ay : by, lit = ty * f.sun.x - tx * f.sun.y, side = lit > 0 ? 1 : -1;
    s.on = s.w * k * max(0, min(1, (abs(lit) - 0.15) / 0.45));
    const spot = (u, out) => { const px = up ? A.x + ax * u * 2 * la : J.x + bx * (u - 0.5) * 2 * lb, py = up ? A.y + ay * u * 2 * la : J.y + by * (u - 0.5) * 2 * lb, w = at(l, u, side > 0 ? l.front : l.back) * k * 0.56 * side; out[0] = px + ty * w; out[1] = py - tx * w; };
    spot(s.u0, P0); spot(s.u1, P1); spot((s.u0 + s.u1) / 2, P2);
    s.x0 = P0[0]; s.y0 = P0[1]; s.x1 = P1[0]; s.y1 = P1[1]; s.cx = P2[0] * 2 - (P0[0] + P1[0]) / 2; s.cy = P2[1] * 2 - (P0[1] + P1[1]) / 2;
  }

  /** A band or fold across the limb at u: from the front edge to the back edge, curved like a ring seen from slightly above. */
  mark(l, m, A, J, ax, ay, bx, by, la, lb, k) {
    const up = m.u < 0.5, px = up ? A.x + ax * m.u * 2 * la : J.x + bx * (m.u - 0.5) * 2 * lb, py = up ? A.y + ay * m.u * 2 * la : J.y + by * (m.u - 0.5) * 2 * lb;
    const tx = up ? ax : bx, ty = up ? ay : by, f = (m.f ?? 1) * at(l, m.u, l.front) * k, b = (m.b ?? 1) * at(l, m.u, l.back) * k, sag = (m.sag ?? 2) * k;
    m.x0 = px + ty * f; m.y0 = py - tx * f; m.x1 = px - ty * b; m.y1 = py + tx * b; m.cx = px + tx * sag * 2 + ty * (f - b) / 2; m.cy = py + ty * sag * 2 - tx * (f - b) / 2;
  }
}
function at(l, u, list) {
  let i = 1; while (i < l.at.length - 1 && l.at[i] < u) i++;
  const t = (u - l.at[i - 1]) / (l.at[i] - l.at[i - 1] || 1);
  return list[i - 1] + (list[i] - list[i - 1]) * max(0, min(1, t));
}
const P0 = [0, 0], P1 = [0, 0], P2 = [0, 0];
function drawMarks(p, f, l) {
  const s = l.shine;
  if (s && s.on > 0.05) p.curve(s.x0, s.y0, s.cx, s.cy, s.x1, s.y1, s.on, s.paint);
  for (const m of l.marks) p.curve(m.x0, m.y0, m.cx, m.cy, m.x1, m.y1, (m.width ?? 1.7) * f.scale, m.paint);
}

/**
 * The trunk: a stack of oval cross-sections along the spine. Each has a depth (front, back) and a half width (side). Turning the chest or the
 * hips makes the silhouette wider or narrower and slides everything that is painted on it around the body.
 */
export class Trunk extends Soft {
  constructor(spec, skin) {
    super(spec.layers.map(l => {
      const [u0, u1] = l.u ?? [l.w[0][0], l.w[l.w.length - 1][0]], at = positions(l.w.map(k => [k[0]]), u0, u1, [0, 0.2, 0.38, 0.6, 0.85]).reverse();
      const track = n => { const t = makeTrack(-1, l.w.map(k => [k[0], k[n], 'sp'])); return Float64Array.from(at, u => t.at(u)); }, cap = l.cap ?? ['round', 'round'];
      const panels = (l.panels ?? []).map(p => ({ ...p, style: skin.style(p.color, false, p), c: new Contour(at.length * 2 + 2) }));
      const seams = (l.seams ?? []).map(s => ({ ...s, paint: s.color ? solid(skin.flat(s.color)) : INNER, X: new Float64Array(at.length), Y: new Float64Array(at.length), n: 0 }));
      return { c: new Contour(at.length * 2 + 4), at: Float64Array.from(at), front: track(1), back: track(2), wide: track(3), cap0: cap[1], cap1: cap[0], style: skin.style(l.color, false, l), cover: l.cel ?? 0.34, rim: l.rim ?? 1.2, line: l.line ?? 0, panels, seams, extra: panels.length || seams.length ? drawTrunkDetails : undefined };
    }));
  }

  build(f) {
    const b = f.rig.b, H = b.hips, C = b.chest, N = b.neck, k = f.scale, { X, Y, TX, TY, F, B } = tmp, mid = f.body.spine / (f.body.spine + f.body.chest);
    const down = H.a * RAD, dx0 = -sin(down), dy0 = cos(down);
    let dx1 = H.x - C.x, dy1 = H.y - C.y, dx2 = C.x - N.x, dy2 = C.y - N.y;
    const l1 = hypot(dx1, dy1) || 1, l2 = hypot(dx2, dy2) || 1, len = l1 + l2;
    dx1 /= l1; dy1 /= l1; dx2 /= l2; dy2 /= l2;
    for (const l of this.layers) {
      const m = l.at.length;
      for (let i = 0; i < m; i++) {
        const u = l.at[i], yaw = (f.rig.hipYaw + (f.rig.yaw - f.rig.hipYaw) * max(0, min(1, u * 1.15))) * RAD, cy = cos(yaw), sy = sin(yaw) * l.wide[i] * k;
        if (u >= mid) { const s = (1 - (u - mid) / (1 - mid)) * l2; X[i] = N.x + dx2 * s; Y[i] = N.y + dy2 * s; } else if (u >= 0) { const s = (1 - u / mid) * l1; X[i] = C.x + dx1 * s; Y[i] = C.y + dy1 * s; } else { X[i] = H.x + dx0 * -u * len; Y[i] = H.y + dy0 * -u * len; }
        // Direction of the spine, eased over the joints.
        const w1 = max(0, min(1, (mid + 0.16 - u) / 0.32)), w0 = max(0, min(1, (0.1 - u) / 0.2));
        let tx = dx2 + (dx1 - dx2) * w1, ty = dy2 + (dy1 - dy2) * w1; tx += (dx0 - tx) * w0; ty += (dy0 - ty) * w0;
        const d = sqrt(tx * tx + ty * ty) || 1; TX[i] = tx / d; TY[i] = ty / d;
        const df = l.front[i] * k * cy, db = l.back[i] * k * cy;
        F[i] = sqrt(df * df + sy * sy); B[i] = sqrt(db * db + sy * sy);
      }
      strip(l.c, m, X, Y, TX, TY, F, B, l.cap0, l.cap1);
      l.c.close(f.sun, l.cover, l.rim * k);
      for (const p of l.panels) this.panel(p, l, m, f);
      for (const s of l.seams) this.seam(s, l, m, f);
    }
  }

  /** Screen offset from the spine of a point at azimuth `az`: 0 = front, 90 = the side facing the viewer, 180 = back. */
  across(i, az, u, f) {
    const yaw = f.rig.hipYaw + (f.rig.yaw - f.rig.hipYaw) * max(0, min(1, u * 1.15)), t = max(0, min(180, az - yaw)) * RAD, c = cos(t);
    return c * (c > 0 ? tmp.F[i] : tmp.B[i]);
  }

  panel(p, l, m, f) {
    const c = p.c, { X, Y, TX, TY } = tmp, [a0, a1] = p.az, [u0, u1] = p.u;
    c.begin();
    let n = 0;
    for (let i = 0; i < m; i++) if (l.at[i] >= u0 - 1e-6 && l.at[i] <= u1 + 1e-6) { const x = this.across(i, a0, l.at[i], f); c.add(X[i] + TY[i] * x, Y[i] - TX[i] * x, 8, 0); n++; }
    for (let i = m - 1; i >= 0; i--) if (l.at[i] >= u0 - 1e-6 && l.at[i] <= u1 + 1e-6) { const x = this.across(i, a1, l.at[i], f); c.add(X[i] + TY[i] * x, Y[i] - TX[i] * x, 8, 0); }
    if (n < 2) { c.n = 0; return; }
    c.sharp[0] = c.sharp[n - 1] = c.sharp[n] = c.sharp[2 * n - 1] = 1; c.zip = 2; c.m = n;
    c.close(f.sun, p.cel ?? 0.3, 0);
  }

  seam(s, l, m, f) {
    const { X, Y, TX, TY } = tmp, [u0, u1] = s.u ?? [-9, 9]; s.n = 0;
    for (let i = 0; i < m; i++) {
      const u = l.at[i]; if (u < u0 - 1e-6 || u > u1 + 1e-6) continue;
      const yaw = f.rig.hipYaw + (f.rig.yaw - f.rig.hipYaw) * max(0, min(1, u * 1.15)), rel = s.az - yaw;
      if (rel < 4 || rel > 176) continue;
      const x = this.across(i, s.az, u, f);
      s.X[s.n] = X[i] + TY[i] * x; s.Y[s.n++] = Y[i] - TX[i] * x;
    }
  }
}
function drawTrunkDetails(p, f, l) {
  for (const q of l.panels) if (q.c.n > 3) { if (q.line) p.grow(q.c, q.line, INNER); p.form(q.c, q.style); }
  for (const s of l.seams) if (s.n > 1) p.band(s.X, s.Y, s.n, (s.width ?? 1.5) * f.scale, (s.width ?? 1.5) * f.scale, s.paint);
}

/** A lock of hair, a ribbon, a tail: a tube along a chain. Later layers paint over a stretch of the first one, for dark tips and bands. */
export class Strand extends Soft {
  constructor(spec, skin) {
    const n = skin.chainSpec(spec.chain).n + 1, list = [{ u: [0, 1], cap: spec.cap, ...spec }, ...(spec.layers ?? [])];
    super(list.map(l => {
      const from = Math.round(l.u[0] * (n - 1)), to = Math.round(l.u[1] * (n - 1)), us = Array.from({ length: to - from + 1 }, (_, i) => (from + i) / (n - 1)), w = widths(l.w ?? spec.w, us), cap = l.cap ?? [from ? 'flat' : 'round', spec.cap?.[1] ?? 'round'];
      return { c: new Contour((to - from + 1) * 2 + 4), from, n: to - from + 1, front: w.front, back: w.back, cap0: cap[0], cap1: cap[1], style: skin.style(l.color, spec.far, l), line: l.line ?? 0, cover: l.cel ?? spec.cel ?? 0.42, rim: l.rim ?? 1,
        marks: (l.marks ?? []).map(m => ({ ...m, paint: m.color ? solid(skin.flat(m.color, spec.far)) : INNER })), shine: null, extra: l.marks ? drawMarks : undefined };
    }));
    this.chain = spec.chain; this.x = spec.x ?? 0; this.y = spec.y ?? 0;
  }
  build(f) {
    const p = f.chain(this.chain), { X, Y, TX, TY, F, B } = tmp, k = f.scale;
    for (const l of this.layers) {
      for (let i = 0; i < l.n; i++) {
        const j = l.from + i, a = max(0, j - 1), b = min(p.n, j + 1), dx = p.x[b] - p.x[a], dy = p.y[b] - p.y[a], d = sqrt(dx * dx + dy * dy) || 1;
        X[i] = p.x[j] + this.x; Y[i] = p.y[j] + this.y; TX[i] = dx / d; TY[i] = dy / d; F[i] = l.front[i] * k; B[i] = l.back[i] * k;
      }
      strip(l.c, l.n, X, Y, TX, TY, F, B, l.cap0, l.cap1);
      l.c.close(f.sun, l.cover, l.rim * k);
      for (const m of l.marks) {
        const q = max(0, min(l.n - 1.001, m.u * p.n - l.from)), i = Math.floor(q), t = q - i, x = X[i] + (X[i + 1] - X[i]) * t, y = Y[i] + (Y[i + 1] - Y[i]) * t, a = F[i] + (F[i + 1] - F[i]) * t, b = B[i] + (B[i + 1] - B[i]) * t, sag = (m.sag ?? 1.4) * k;
        m.x0 = x + TY[i] * a; m.y0 = y - TX[i] * a; m.x1 = x - TY[i] * b; m.y1 = y + TX[i] * b; m.cx = x + TX[i] * sag * 2; m.cy = y + TY[i] * sag * 2;
      }
    }
  }
}

/** Points added between two chain points, so that cloth edges are curves. */
const FINE = 3;
/** Steps between the shadow colour and the light colour of cloth. */
const TONES = 10;

/**
 * A sheet between two or more chains: capes, coat tails, skirts, aprons. Every pair of neighbours spans one panel. A panel that is squeezed
 * together is seen edge-on and turns dark, which draws the folds; one that is turned over shows the lining.
 */
export class Cloth {
  constructor(spec, skin) {
    const far = !!spec.far, specs = spec.chains.map(c => skin.chainSpec(c)), n = specs[0].n, rows = n * FINE + 1, line = () => new Float64Array(rows);
    if (specs.some(c => c.n !== n)) throw new Error(`Skin: the chains ${spec.chains.join(', ')} need the same number of segments`);
    const tones = color => { const c = skin.flat(color, far), dark = shade(c, 0.55), lit = tint(c, 0.06); return Array.from({ length: TONES }, (_, i) => solid(mix(dark, lit, i / (TONES - 1)))); };
    this.spec = spec; this.rows = rows; this.X = specs.map(line); this.Y = specs.map(line); this.hemX = new Float64Array(specs.length); this.hemY = new Float64Array(specs.length);
    this.outer = tones(spec.color); this.inner = spec.lining ? tones(spec.lining) : this.outer.map((_, i) => this.outer[Math.round(i * 0.45)]);
    this.fold = solid(skin.flat(spec.color, far).startsWith('#') ? shade(skin.flat(spec.color, far), 0.62) : INK);
    // Width of every panel when the cloth hangs undisturbed.
    const rest = specs.map(c => { let x = c.x ?? 0, y = c.y ?? 0; const out = [[x, y]]; for (let i = 0; i < n; i++) { const a = ((c.angle ?? 90) + (c.curl ?? 0) * i) * RAD; x += cos(a) * c.len; y += sin(a) * c.len; out.push([x, y]); } return out; });
    // The side we see at rest is the outer one, unless the skin says `inside`.
    this.side = rest.slice(1).map((b, j) => { const a = rest[j], m = n >> 1; return ((b[m][0] - a[m][0]) * (a[m + 1][1] - a[m][1]) - (b[m][1] - a[m][1]) * (a[m + 1][0] - a[m][0]) < 0 ? -1 : 1) * (spec.inside ? -1 : 1); });
    this.full = specs.slice(1).map((_, j) => Float64Array.from({ length: n + 1 }, (_x, i) => max(4, hypot(rest[j][i][0] - rest[j + 1][i][0], rest[j][i][1] - rest[j + 1][i][1]))));
  }

  build(f) {
    const { chains } = this.spec;
    for (let j = 0; j < chains.length; j++) {
      const c = f.chain(chains[j]), X = this.X[j], Y = this.Y[j], { x, y, n } = c;
      for (let i = 0, o = 0; i < n; i++) {
        const a = max(0, i - 1), b = i + 1, d = min(n, i + 2);
        for (let s = 0; s < FINE; s++, o++) {
          const t = s / FINE, t2 = t * t, t3 = t2 * t, p = -0.5 * t3 + t2 - 0.5 * t, q = 1.5 * t3 - 2.5 * t2 + 1, r = -1.5 * t3 + 2 * t2 + 0.5 * t, u = 0.5 * t3 - 0.5 * t2;
          X[o] = p * x[a] + q * x[i] + r * x[b] + u * x[d]; Y[o] = p * y[a] + q * y[i] + r * y[b] + u * y[d];
        }
      }
      const e = this.rows - 1; X[e] = x[n]; Y[e] = y[n]; this.hemX[j] = x[n]; this.hemY[j] = y[n];
    }
    this.k = f.scale;
  }

  ink(p, width, paint) {
    const last = this.X.length - 1, { X, Y, hemX, hemY, rows } = this, w = width * 2;
    p.band(X[0], Y[0], rows, w, w, paint); p.band(X[last], Y[last], rows, w, w, paint); p.band(hemX, hemY, last + 1, w, w, paint);
    for (const j of CORNERS) { const q = j ? last : 0; p.dot(hemX[q], hemY[q], width, width, paint, true); }
  }

  fill(p) {
    const { X, Y, rows, full, k } = this;
    for (let j = 0; j + 1 < X.length; j++) {
      const ax = X[j], ay = Y[j], bx = X[j + 1], by = Y[j + 1]; let from = 0, paint = null;
      for (let i = 0; i < rows - 1; i++) {
        // Which side of the cloth, and how squarely do we look at it?
        const dx = bx[i] + bx[i + 1] - ax[i] - ax[i + 1], dy = by[i] + by[i + 1] - ay[i] - ay[i + 1], lx = ax[i + 1] - ax[i], ly = ay[i + 1] - ay[i], front = (dx * ly - dy * lx) * this.side[j] >= 0, open = sqrt(dx * dx + dy * dy) / 2 / (full[j][min(full[j].length - 1, (i / FINE + 0.5) | 0)] * k);
        const tone = max(0, min(TONES - 1, Math.round((open * 1.25 - 0.2 - 0.16 * i / rows - (j & 1) * 0.1) * TONES))), next = (front ? this.outer : this.inner)[tone];
        if (next !== paint) { if (paint) p.sheet(ax, ay, bx, by, from, i, paint); paint = next; from = i; }
      }
      p.sheet(ax, ay, bx, by, from, rows - 1, paint);
      if (j) p.band(ax, ay, rows, 0.3 * k, (this.spec.foldWidth ?? 1.5) * k, this.fold);
    }
  }
}
const CORNERS = [0, 1];

/** Any closed curve whose points hang on bones or chains, for forms the other builders do not cover. */
export class Blob extends Soft {
  constructor(spec, skin) {
    super([{ c: new Contour(spec.points.length), style: skin.style(spec.color, spec.far, spec), line: spec.line ?? 0, cover: spec.cel ?? 0.4, rim: spec.rim ?? 1.1 }]);
    this.spec = spec;
  }
  build(f) {
    const { points, depth = 14 } = this.spec, l = this.layers[0], c = l.c, o = f.spot;
    c.begin();
    for (const p of points) {
      f.place(p.at, p.x, p.y, o);
      let { x, y } = o;
      if (p.to) { f.place(p.to, p.tx ?? p.x, p.ty ?? p.y, o); const k = p.k ?? 0.5; x += (o.x - x) * k; y += (o.y - y) * k; }
      c.add(x, y, (p.w ?? depth) * f.scale, p.sharp ? 1 : 0);
    }
    c.clockwise();
    c.close(f.sun, l.cover, l.rim * f.scale);
  }
}

// ── Builders used by skins ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** @param {'arm'|'leg'} kind @param {'N'|'F'} side @param {Object[]} layers */
export const limb = (kind, side, layers) => ({ make: s => new Limb({ kind, side, layers }, s) });
export const trunk = layers => ({ make: s => new Trunk({ layers }, s) });
export const strand = (chain, spec) => ({ make: s => new Strand({ chain, ...spec }, s) });
export const cloth = (chains, spec) => ({ make: s => new Cloth({ chains, ...spec }, s) });
export const blob = spec => ({ make: s => new Blob(spec, s) });
