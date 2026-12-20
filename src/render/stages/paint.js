// Scissors, paper and light: the toolkit that paints the stages. Everything in here runs once, while a match loads; nothing is called per frame
// except `blit`.
//
// How a stage is built: big paper shapes (poly, curve, cut) are filled with a gradient, get a hard-edged lit side and shadow side (band), and are
// laid on top of each other as sheets that cast a soft shadow (sheet). Light always comes from the upper left.
// Colours are mixed in OKLab, so that a blend of orange and blue is a clean mauve and not mud.
import { Rng } from '../../sim/rng.js';
import { layerBounds } from './parallax.js';

export { Rng };
export const INK = '#1A1333', PAPER = '#FFF4DC';
/** Where the darks drift to. Shadows are never just darker, they are bluer. */
const NIGHT = '#2A1B57';

const { PI, sin, cos, abs, min, max, hypot, round, floor } = Math;
export const TAU = PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ── Colour ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const labs = new Map();
function lab(hex) {
  let v = labs.get(hex);
  if (v) return v;
  const n = parseInt(hex.slice(1, 7), 16), f = c => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  v = [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, hex.length > 7 ? parseInt(hex.slice(7, 9), 16) / 255 : 1];
  labs.set(hex, v);
  return v;
}
const byte = v => clamp(round(v * 255), 0, 255).toString(16).padStart(2, '0');
function hexOf(L, a, b, al) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const f = c => (c <= 0.0031308 ? max(0, c) * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  const rgb = byte(f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)) + byte(f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s))
    + byte(f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s));
  return `#${rgb}${al < 0.998 ? byte(al) : ''}`;
}

/** Blend two '#RRGGBB' or '#RRGGBBAA' colours. */
export function mix(a, b, t) {
  const p = lab(a), q = lab(b);
  return hexOf(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t), lerp(p[3], q[3], t));
}
export const alpha = (c, a) => c.slice(0, 7) + byte(a);
export const shade = (c, t) => mix(c, NIGHT, t);
/** Colour at t (0..1) on an evenly spaced list of colours. */
function ramp(colors, t) {
  const s = clamp(t, 0, 1) * (colors.length - 1), i = min(floor(s), colors.length - 2);
  return mix(colors[i], colors[i + 1], s - i);
}

function withStops(gr, stops) {
  for (let i = 0; i < stops.length; i++) {
    const [t, c] = stops[i];
    gr.addColorStop(clamp(t, 0, 1), c);
    if (i + 1 < stops.length) for (let k = 1; k < 4; k++) gr.addColorStop(clamp(lerp(t, stops[i + 1][0], k / 4), 0, 1), mix(c, stops[i + 1][1], k / 4));
  }
  return gr;
}
/** Linear gradient. Stops are [position, colour]. */
export const lin = (g, x0, y0, x1, y1, stops) => withStops(g.createLinearGradient(x0, y0, x1, y1), stops);
/** Radial gradient around one point. */
export const rad = (g, x, y, r0, r1, stops) => withStops(g.createRadialGradient(x, y, r0, x, y, r1), stops);

// ── Canvases ──────────────────────────────────────────────────────────────────────────────────────────────────────────
//
// All painting is done by the CPU, and every finished picture is handed to the GPU once. Painting on the GPU would be no faster here: the hundreds of
// clips, blurs and gradients need dozens of shaders, which costs three seconds on the first visit and now and then crashes the GPU process of the browser.

const spares = [];
let tile = null;                 // see grainTile

/** A canvas in main memory, for painting. */
function easel(w, h, opaque = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d', { alpha: !opaque, willReadFrequently: true });
  return c;
}

/** Owns every canvas of one stage, so that dispose() can give all the memory back. `detail` scales every resolution. */
export class Bakery {
  constructor(limits, detail) { this.limits = limits; this.detail = detail; this.canvases = []; }

  /** Hand a painting over to the GPU, with its paper grain, and free the original. */
  keep(painting, opaque, tooth = 0) {
    const c = document.createElement('canvas');
    c.width = painting.width; c.height = painting.height;
    const g = c.getContext('2d', { alpha: !opaque });
    g.drawImage(painting, 0, 0);
    if (tooth) {
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = tooth * min(1, this.detail * 1.2);
      g.fillStyle = g.createPattern(grainTile(), 'repeat');
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over';
    }
    painting.width = painting.height = 0;
    this.canvases.push(c);
    return c;
  }

  /**
   * Paint a sprite that covers x0..x1, y0..y1 in the caller's units at `density` px per unit. `tooth` is the strength of the paper grain.
   * `half` adds a half-size copy for far zooms, where thin lines would otherwise flicker.
   * @returns {{ c: HTMLCanvasElement, small: ?HTMLCanvasElement, x:number, y:number, w:number, h:number, k:number }}
   */
  sprite(x0, y0, x1, y1, density, paint, { half = false, opaque = false, tooth = 0.7 } = {}) {
    const k = density * this.detail, c = easel(Math.ceil((x1 - x0) * k), Math.ceil((y1 - y0) * k), opaque), g = c.getContext('2d'), w = c.width, h = c.height;
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    g.lineJoin = 'miter'; g.miterLimit = 3;
    paint(g);
    let small = null;
    if (half && this.detail === 1) {
      small = easel(Math.ceil(w / 2), Math.ceil(h / 2), opaque);
      const s = small.getContext('2d');
      s.imageSmoothingQuality = 'high';
      s.drawImage(c, 0, 0, w / 2, h / 2);
      small = this.keep(small, opaque, tooth * 0.6);
    }
    return { c: this.keep(c, opaque, tooth), small, sx: 0, sy: 0, sw: w, sh: h, x: x0, y: y0, w: w / k, h: h / k, k };
  }

  /** A canvas for everything of depth p that can ever be seen. y0 and y1 may cut off empty parts. */
  layer(p, density, paint, { y0 = -Infinity, y1 = Infinity, ...opts } = {}) {
    const b = layerBounds(this.limits, p);
    return this.sprite(b.x0, max(y0, b.y0), b.x1, min(y1, b.y1), density, g => paint(g, b), opts);
  }

  /**
   * Many small pieces on one canvas. The GPU draws pieces of one canvas in one go, which matters for everything that moves.
   * @param {number} density   px per unit
   * @param {Object<string, [number, number, number, number, (g: CanvasRenderingContext2D) => void]>} parts   name → [x0, y0, x1, y1, paint]
   * @returns {Object<string, object>} name → sprite, to be drawn with `stamp` or `put` (live.js)
   */
  atlas(density, parts, { tooth = 0.4 } = {}) {
    const k = density * this.detail, gap = 2, out = {};
    // Shelves: tall pieces first, then fill row by row.
    const list = Object.entries(parts).map(([name, [x0, y0, x1, y1, paint]]) => ({
      name, x0, y0, w: x1 - x0, h: y1 - y0, pw: Math.ceil((x1 - x0) * k), ph: Math.ceil((y1 - y0) * k), paint,
    })).sort((a, b) => b.ph - a.ph);
    const width = max(1024, ...list.map(p => p.pw + 2 * gap));
    let x = gap, y = gap, row = 0;
    for (const p of list) {
      if (x + p.pw + gap > width) { x = gap; y += row + gap; row = 0; }
      p.sx = x; p.sy = y; x += p.pw + gap; row = max(row, p.ph);
    }
    const c = easel(width, Math.ceil(y + row + gap)), g = c.getContext('2d');
    for (const p of list) {
      g.save();
      g.beginPath(); g.rect(p.sx, p.sy, p.pw, p.ph); g.clip();
      g.setTransform(k, 0, 0, k, p.sx - p.x0 * k, p.sy - p.y0 * k);
      g.lineJoin = 'miter'; g.miterLimit = 3;
      p.paint(g);
      g.restore();
    }
    const kept = this.keep(c, false, tooth);
    for (const p of list) out[p.name] = { c: kept, small: null, sx: p.sx, sy: p.sy, sw: p.pw, sh: p.ph, x: p.x0, y: p.y0, w: p.pw / k, h: p.ph / k, k };
    return out;
  }

  /**
   * Drop the scratch sheets, and make sure that all pictures have arrived on the GPU instead of stalling the first frame.
   * `sky` must be an opaque sprite.
   * @returns {boolean} false when the pictures got lost, which happens when the GPU process restarts in the middle
   */
  finish(sky) {
    for (const c of spares.splice(0)) c.width = c.height = 0;
    const probe = easel(1, 1), g = probe.getContext('2d');
    for (const c of this.canvases) g.drawImage(c, 0, 0, 1, 1);
    g.clearRect(0, 0, 1, 1);
    g.drawImage(sky.c, 0, 0, 1, 1);
    const [red, green, blue] = g.getImageData(0, 0, 1, 1).data;
    return red + green + blue > 12; // no sky is black on average, but a lost picture is: transparent black, or opaque black if its canvas has no alpha
  }

  get bytes() { return this.canvases.reduce((n, c) => n + c.width * c.height * 4, 0); }

  dispose() {
    for (const c of this.canvases) c.width = c.height = 0;
    this.canvases.length = 0;
  }
}

/** Draw a sprite at its own place. `px` is the number of device px per unit right now; far away the half-size copy is used. */
export function blit(ctx, s, px = Infinity) {
  if (s.small && px < s.k * 0.62) ctx.drawImage(s.small, s.x, s.y, s.w, s.h);
  else ctx.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
}

/**
 * Paint on a separate sheet of paper and lay it down as one piece: `tone(s)` colours only what is on the sheet, `shadow` = [dx, dy, blur, colour]
 * falls on whatever lies below.
 */
export function sheet(g, paint, { tone = null, shadow = null, opacity = 1 } = {}) {
  const { width, height } = g.canvas, at = spares.findIndex(c => c.width === width && c.height === height);
  const c = at < 0 ? easel(width, height) : spares.splice(at, 1)[0], s = c.getContext('2d'), m = g.getTransform();
  s.save();
  s.setTransform(m);
  s.lineJoin = 'miter'; s.miterLimit = 3;
  paint(s);
  if (tone) { s.setTransform(m); s.globalCompositeOperation = 'source-atop'; tone(s); }
  s.restore();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (shadow) castShadow(g, c, shadow, hypot(m.a, m.b));
  g.globalAlpha = opacity;
  g.drawImage(c, 0, 0);
  g.restore();
  s.save(); s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, width, height); s.restore();
  spares.push(c);
}

/** A blurred silhouette: a tiny copy, softened once more and enlarged. Ten times cheaper than a true blur, and nobody can tell. */
function castShadow(g, c, [dx, dy, blur, color], k) {
  const f = clamp(blur * k / 4, 1.5, 8), w = Math.ceil(c.width / f), h = Math.ceil(c.height / f), a = easel(w, h), b = easel(Math.ceil(w / 2), Math.ceil(h / 2)),
    p = a.getContext('2d'), q = b.getContext('2d');
  p.imageSmoothingQuality = 'medium'; p.drawImage(c, 0, 0, w, h);
  q.drawImage(a, 0, 0, b.width, b.height);
  p.clearRect(0, 0, w, h); p.drawImage(b, 0, 0, w, h);
  p.globalCompositeOperation = 'source-in'; p.fillStyle = color; p.fillRect(0, 0, w, h);
  g.drawImage(a, dx * k, dy * k, c.width, c.height);
  a.width = a.height = b.width = b.height = 0;
}

/** Paper grain: fine tooth plus a few short fibres, as a seamless tile. */
function grainTile() {
  if (tile) return tile;
  const n = 256, r = new Rng(404), v = new Float32Array(n * n);
  for (let i = 0; i < v.length; i++) v[i] = (r.next() + r.next() - 1) * 0.5;
  for (let i = 0; i < 420; i++) {
    let x = r.range(0, n), y = r.range(0, n), a = r.range(0, TAU);
    const s = r.chance(0.5) ? 0.2 : -0.2;
    for (let k = r.between(6, 18); k > 0; k--) { v[(floor(y) & 255) * n + (floor(x) & 255)] += s; a += r.range(-0.3, 0.3); x += cos(a); y += sin(a); }
  }
  tile = easel(n, n);
  const t = tile.getContext('2d'), d = t.createImageData(n, n);
  for (let i = 0; i < v.length; i++) {
    const up = v[i] > 0;
    d.data[i * 4] = up ? 255 : 30; d.data[i * 4 + 1] = up ? 246 : 18; d.data[i * 4 + 2] = up ? 224 : 70; d.data[i * 4 + 3] = min(60, abs(v[i]) * 52);
  }
  t.putImageData(d, 0, 0);
  return tile;
}

/** Tone down everything painted so far with a thin veil of colour. */
export function veil(g, color) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();
}

// ── Shapes ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Straight cuts through [x, y] points. */
export function poly(pts, closed = true) {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (closed) p.closePath();
  return p;
}
export const box = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
export const disc = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };

/** A smooth curve through the points (Catmull-Rom). */
export function curve(pts, closed = true) {
  const p = new Path2D(), n = pts.length, at = i => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) p.closePath();
  return p;
}

/** Break long edges into uneven straight cuts, as if the scissors had been set down several times. */
export function cut(pts, r, step, amp, closed = true) {
  const out = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n], d = hypot(b[0] - a[0], b[1] - a[1]), k = max(1, round(d / step));
    out.push(a);
    for (let j = 1; j < k; j++) {
      const t = (j + r.range(-0.3, 0.3)) / k, o = r.range(-amp, amp);
      out.push([lerp(a[0], b[0], t) - (b[1] - a[1]) / d * o, lerp(a[1], b[1], t) + (b[0] - a[0]) / d * o]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

/** The same path, moved. */
export function moved(p, dx, dy) { const q = new Path2D(); q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy])); return q; }

/**
 * The hard-edged strip inside a shape that a copy moved by (dx, dy) leaves uncovered. Positive values give the lit side (upper left), negative
 * ones the shadow side. This is the cel shading of every paper shape.
 */
export function band(g, p, dx, dy, style) {
  const q = moved(p, dx, dy);
  q.rect(-9000, -9000, 18000, 18000);
  g.save();
  g.clip(p);
  g.fillStyle = style;
  g.fill(q, 'evenodd');
  g.restore();
}

/** Fill, shadow side, lit side. The one-liner for anything simple. */
export function slab(g, p, fill, { lit = null, dark = null, l = 2, d = 6 } = {}) {
  g.fillStyle = fill; g.fill(p);
  if (dark) band(g, p, -d, -d * 0.7, dark);
  if (lit) band(g, p, l, l, lit);
}

export function stroke(g, p, color, w) { g.strokeStyle = color; g.lineWidth = w; g.stroke(p); }

/** Outline that lies completely inside the shape, so that art never reaches over a collision edge. */
export function innerLine(g, p, color, w) { g.save(); g.clip(p); stroke(g, p, color, w * 2); g.restore(); }

// ── Rock ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

const LX = -0.58, LY = -0.58, LZ = 0.57;
/** Fill one triangle of a relief, lit from the upper left. Points are [x, y, z], z toward the viewer. */
function facet(g, a, b, c, colors, steps, lift) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const l = (nx * LX + ny * LY + nz * LZ) / (hypot(nx, ny, nz) || 1), t = clamp(0.42 + l * 0.62 + lift, 0, 1);
  g.fillStyle = g.strokeStyle = ramp(colors, round(t * steps) / steps);
  g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath();
  g.fill();
  g.lineWidth = 0.7; g.stroke(); // closes the hairline between neighbours
}

/**
 * Relief of one hanging crag: an inverted, faceted pyramid with ledges.
 * @param {{ x:number, y:number, w:number, h:number, lean?:number, rows?:number }} o   (x, y) is the middle of its top edge
 */
function cragMesh(r, { x, y, w, h, lean = 0, rows = 5 }) {
  const K = [-1, -0.5, 0.06, 0.55, 1], Z = [0, 0.74, 1, 0.62, 0], grid = [];
  for (let j = 0; j <= rows; j++) {
    const t = j === 0 ? 0 : j === rows ? 1 : (j + r.range(-0.28, 0.28)) / rows;
    const half = w / 2 * (1 - t) ** 0.82 * (j % 2 ? 1.06 : 0.94), mid = x + lean * t ** 1.3;
    grid.push(K.map((k, c) => {
      const inner = c > 0 && c < 4, side = k * half * (inner ? 1 + r.range(-0.18, 0.18) : 1 + r.range(-0.1, 0.07));
      return [mid + side, y + h * t + (j > 0 && j < rows ? r.range(-0.05, 0.05) * h + (inner ? Z[c] * h * 0.035 : 0) : 0), Z[c] * half * 0.95];
    }));
  }
  return { grid, rows, w, path: poly([...grid.map(row => row[0]), ...grid.slice(0, -1).reverse().map(row => row[4])]) };
}

function paintCrag(g, r, { grid, rows, w, path }, colors, rim) {
  g.save();
  g.clip(path);
  for (let j = 0; j < rows; j++) {
    for (let c = 0; c < 4; c++) {
      const a = grid[j][c], b = grid[j][c + 1], d = grid[j + 1][c], e = grid[j + 1][c + 1], lift = r.range(-0.05, 0.05);
      if ((j + c) % 2) {
        facet(g, a, b, d, colors, 9, lift);
        facet(g, b, e, d, colors, 9, lift * -0.6);
      } else { facet(g, a, b, e, colors, 9, lift); facet(g, a, e, d, colors, 9, lift * -0.6); }
    }
  }
  g.restore();
  if (!rim) return;
  g.strokeStyle = rim; g.lineWidth = max(1, w * 0.008); g.beginPath();
  // Only ledges that look up at the light catch it, and parts of the ridge.
  for (let j = 0; j < rows; j++) {
    const a = grid[j][0], b = grid[j + 1][0];
    if (b[0] - a[0] > 0 && r.chance(0.8)) { g.moveTo(a[0] + 1, a[1]); g.lineTo(b[0] + 1, b[1]); }
  }
  for (let j = 0; j < rows - 1; j++) if (r.chance(0.55)) { const a = grid[j][2], b = grid[j + 1][2]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
  g.stroke();
}

/** One crag. `colors` runs from the deepest shadow to the brightest light. */
export function crag(g, r, { colors, rim = null, ...o }) {
  paintCrag(g, r, cragMesh(r, o), colors, rim);
}

/**
 * A mass of crags, given back to front. The outer contour (`line` wide) runs around all of them together; where they overlap there is only
 * a thin seam. Each item may bring its own `colors` and `rim`.
 */
export function crags(g, r, items, { colors, rim = null, line = 3, seam = 1.5 }) {
  const meshes = items.map(o => cragMesh(r, o));
  if (line) for (const m of meshes) stroke(g, m.path, INK, line * 2);
  meshes.forEach((m, i) => {
    if (seam) stroke(g, m.path, alpha(INK, 0.8), seam * 2);
    paintCrag(g, r, m, items[i].colors ?? colors, items[i].rim ?? rim);
  });
}

/** A loose splinter of rock, centred on (x, y). */
export function chip(g, r, x, y, s, colors, line = 0, ink = INK) {
  const n = 6, a0 = r.range(0, TAU), pts = Array.from({ length: n }, (_, i) => {
    const a = a0 + i / n * TAU, d = s * r.range(0.62, 1);
    return [x + cos(a) * d * 0.78, y + sin(a) * d * 1.12, 0];
  });
  if (line) stroke(g, poly(pts), ink, line * 2);
  const top = [x + s * r.range(-0.15, 0.1), y + s * r.range(-0.2, 0.1), s * 0.75];
  for (let i = 0; i < n; i++) facet(g, pts[i], pts[(i + 1) % n], top, colors, 9, 0);
}

/**
 * A crack with the sound of the Breaking still in it: a jagged bolt that tapers to a point. `w` is its width at the start.
 * The points are the corners of its way; the zigzag between them is added here. `branch` = how many side cracks, 0..1.
 */
export function bolt(pts, r, w, branch = 0.4) {
  const a = pts[0], z = pts[pts.length - 1], d = hypot(z[0] - a[0], z[1] - a[1]), nx = -(z[1] - a[1]) / d, ny = (z[0] - a[0]) / d;
  const line = cut(pts, r, w * 3.6, 0, false), n = line.length, L = [], R = [], p = new Path2D();
  for (let i = 1; i < n - 1; i++) { const o = w * r.range(0.45, 1.05) * (i % 2 ? 1 : -1); line[i] = [line[i][0] + nx * o, line[i][1] + ny * o]; }
  for (let i = 0; i < n; i++) {
    const k = w / 2 * (1 - (i / (n - 1)) ** 1.5) * r.range(0.75, 1.2);
    L.push([line[i][0] + nx * k, line[i][1] + ny * k]);
    R.push([line[i][0] - nx * k, line[i][1] - ny * k]);
  }
  p.addPath(poly([...L, ...R.reverse()]));
  for (let i = 1; i < n - 2; i++) {
    if (!r.chance(branch)) continue;
    const s = i % 2 ? 1 : -1, [x, y] = line[i], l = w * r.range(3, 6.5) * (1 - i / n * 0.6), tx = (z[0] - a[0]) / d, ty = (z[1] - a[1]) / d;
    const at = (u, o) => [x + (nx * s * 0.8 + tx * 0.6) * l * u + (tx * 0.8 - nx * s * 0.6) * o, y + (ny * s * 0.8 + ty * 0.6) * l * u + (ty * 0.8 - ny * s * 0.6) * o];
    p.addPath(poly([at(0, -w * 0.28), at(0.45, w * 0.5), at(1, 0), at(0.42, w * 0.85), at(0, w * 0.3)]));
  }
  return p;
}

// ── Sky and growth ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Outline of a cut-paper cloud: round bumps over a nearly flat base. (x, y) is the middle of the base. */
export function cloudShape(r, x, y, w, h, bumps = 7, lean = 0) {
  const pts = [], n = bumps;
  for (let i = 0; i <= n; i++) {
    const u = i / n + (i > 0 && i < n ? r.range(-0.3, 0.3) / n : 0), e = sin(PI * clamp(u + lean * u * (1 - u), 0, 1)) ** 0.75;
    pts.push([x + (u - 0.5) * w, y - h * e * (i > 0 && i < n ? r.range(0.72, 1) : 1)]);
  }
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  const bump = (a, b, k) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], nx = dy * k, ny = -dx * k;
    p.bezierCurveTo(a[0] + nx - dx * 0.1, a[1] + ny - dy * 0.1, b[0] + nx + dx * 0.1, b[1] + ny + dy * 0.1, b[0], b[1]);
  };
  for (let i = 0; i < n; i++) bump(pts[i], pts[i + 1], r.range(0.62, 0.8));
  const m = max(2, round(n / 2.4));
  for (let i = 0; i < m; i++) bump([x + w / 2 - w * i / m, y], [x + w / 2 - w * (i + 1) / m, y], r.range(0.1, 0.2));
  p.closePath();
  return p;
}

/** A cloud in two or three flat tones. */
export function cloud(g, r, x, y, w, h, { body, lit, dark, bumps = 7, lean = 0, s = 1 }) {
  const p = cloudShape(r, x, y, w, h, bumps, lean);
  g.fillStyle = body; g.fill(p);
  if (dark) band(g, p, -w * 0.035 * s, -h * 0.2 * s, dark);
  if (lit) band(g, p, w * 0.02 * s, h * 0.1 * s, lit);
  return p;
}

/** Grass: a fan of blades standing on (x, y). */
export function tuft(g, r, x, y, h, blades, color, spread = 0.9) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < blades; i++) {
    const a = (i / max(1, blades - 1) - 0.5) * spread + r.range(-0.12, 0.12), l = h * r.range(0.55, 1) * (1 - abs(a) * 0.4), bx = x + (i - blades / 2) * h * 0.09;
    g.moveTo(bx - h * 0.055, y);
    g.quadraticCurveTo(bx + sin(a) * l * 0.35 - h * 0.03, y - l * 0.6, bx + sin(a) * l, y - cos(a) * l);
    g.quadraticCurveTo(bx + sin(a) * l * 0.35 + h * 0.05, y - l * 0.5, bx + h * 0.055, y);
  }
  g.fill();
}

/** A hanging vine with leaves cut as small kites. */
export function vine(g, r, x, y, l, color, leaf, size = 6, sway = 10) {
  const pts = [], n = max(3, round(l / 22));
  for (let i = 0; i <= n; i++) pts.push([x + sin(i * 1.1 + x) * sway * i / n + r.range(-2, 2), y + l * i / n]);
  stroke(g, curve(pts, false), color, max(1, size * 0.22));
  g.fillStyle = leaf; g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const t = i / (n * 2), q = pts[floor(t * n)], q2 = pts[min(n, floor(t * n) + 1)], f = t * n % 1, px = lerp(q[0], q2[0], f), py = lerp(q[1], q2[1], f);
    const s = (i % 2 ? 1 : -1) * size * lerp(1.15, 0.6, t), d = size * lerp(1.15, 0.6, t);
    g.moveTo(px, py); g.lineTo(px + s * 0.9, py - d * 0.15); g.lineTo(px + s * 1.5, py + d * 0.95); g.lineTo(px + s * 0.35, py + d * 0.8); g.closePath();
  }
  g.fill();
}

/** A flame-shaped tree: lit side, shadow side and a few cuts. (x, y) is the foot. */
export function cypress(g, r, x, y, h, w, { body, lit, dark }) {
  const L = [[x - w * 0.12, y]], R = [[x + w * 0.12, y]], n = 7;
  for (let i = 1; i < n; i++) {
    const t = i / n, half = w / 2 * sin(PI * t ** 0.62) ** 0.8 * r.range(0.86, 1.1);
    L.push([x - half, y - h * t], [x - half * 0.8, y - h * (t + 0.035)]);
    R.push([x + half, y - h * t + 4], [x + half * 0.8, y - h * (t + 0.035)]);
  }
  const p = poly([...L, [x + w * 0.04, y - h], ...R.reverse()]);
  g.fillStyle = body; g.fill(p);
  band(g, p, -w * 0.4, 0, dark);
  band(g, p, w * 0.1, h * 0.012, lit);
  return p;
}

// ── Building ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Stone blocks, but only here and there: `spots` = [[x, y, radius], ...] are the clusters, everything between stays quiet.
 * Each block gets a slight tone of its own, a lit top edge and a dark joint.
 */
export function blocks(g, r, x0, y0, x1, y1, { row = 26, col = 54, spots, lit, dark, depth = 0.5 }) {
  for (let y = y0, j = 0; y < y1; y += row, j++) {
    for (let x = x0 - (j % 2) * col / 2; x < x1; x += col) {
      const w = min(x + col, x1) - max(x, x0), h = min(row, y1 - y), bx = max(x, x0), cx = bx + w / 2, cy = y + h / 2;
      let near = 0;
      for (const [sx, sy, sr] of spots) near = max(near, 1 - hypot(cx - sx, (cy - sy) * 1.3) / sr);
      if (near <= 0 || w < 8 || r.next() > near * 2.2) continue;
      const k = depth * min(1, near * 2);
      g.globalAlpha = k * r.range(0.15, 0.6); g.fillStyle = r.chance(0.5) ? lit : dark; g.fillRect(bx + 1.5, y + 1.5, w - 3, h - 3);
      g.globalAlpha = k; g.fillStyle = lit; g.fillRect(bx + 2, y + 1.5, w - 5, 1.6);
      g.fillStyle = dark; g.fillRect(bx + 1, y + h - 2, w - 2, 2); g.fillRect(bx + w - 2, y + 1, 1.8, h - 2);
    }
  }
  g.globalAlpha = 1;
}

/** A column with base and capital, lit from the left. (x, y) is the middle of its foot. `broken` snaps the top off. */
export function column(g, r, x, y, h, w, { body, lit, dark, broken = false, flutes = 3 }) {
  const t = w * 0.42, top = y - h, cap = broken ? 0 : w * 0.45, base = w * 0.4, p = new Path2D();
  const shaft = broken
    ? [[x - w / 2, y - base], [x - t, top + w * 0.3], [x - t * 0.4, top - w * 0.1], [x + t * 0.1, top + w * 0.35], [x + t, top + w * 0.75], [x + w / 2, y - base]]
    : [[x - w / 2, y - base], [x - t, top + cap], [x + t, top + cap], [x + w / 2, y - base]];
  p.addPath(poly(shaft));
  p.rect(x - w * 0.68, y - base, w * 1.36, base);
  if (!broken) {
    p.addPath(poly([[x - t, top + cap], [x - w * 0.72, top + cap * 0.4], [x - w * 0.72, top], [x + w * 0.72, top], [x + w * 0.72, top + cap * 0.4], [x + t, top + cap]]));
  }
  g.fillStyle = body; g.fill(p);
  band(g, p, -w * 0.34, 0, dark);
  band(g, p, max(1.2, w * 0.1), max(1, w * 0.06), lit);
  g.save(); g.clip(poly(shaft)); g.globalAlpha = 0.5; g.fillStyle = dark;
  for (let i = 1; i <= flutes; i++) { const fx = x - t + (2 * t) * i / (flutes + 1); g.fillRect(fx, top, max(0.8, w * 0.05), h); }
  g.restore();
  return p;
}
