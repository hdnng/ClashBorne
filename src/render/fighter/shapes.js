// Shape toolkit for baked art: heads, hands, boots, armour, props. One call per form gives the whole shading recipe of DESIGN section 3:
// flat colour, one hard shadow, soft volume, rim light on the far edge, and an ink line where forms overlap.
//
// A part is drawn once into an offscreen canvas by a function that receives a Brush `g`. Coordinates are wu in the frame of the bone
// (head, feet: +x forward, +y down; hands: +x along the fingers). Never draw the outer contour: the bake adds it around the silhouette.
import { INK, PAPER, alpha, mix, shade, tint } from './color.js';

const { atan2, cos, hypot, max, min, sin, PI } = Math;
const RAD = PI / 180;

/** @typedef {{ path: Path2D, x0: number, y0: number, x1: number, y1: number }} Shape   A path that knows its extent */

/**
 * Smooth path through points. A point is [x, y] or [x, y, 1]; the 1 makes it a sharp corner.
 * @returns {Shape}
 */
export function smooth(points, closed = true) {
  const path = new Path2D(), n = points.length, at = i => points[((i % n) + n) % n];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const tangent = i => {
    const p = at(i);
    if (p[2] || (!closed && (i <= 0 || i >= n - 1))) return [0, 0];
    const a = at(i - 1), b = at(i + 1), dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = at(i), q = at(i + 1), d = hypot(q[0] - p[0], q[1] - p[1]) * 0.36, a = tangent(i), b = tangent(i + 1);
    path.bezierCurveTo(p[0] + a[0] * d, p[1] + a[1] * d, q[0] - b[0] * d, q[1] - b[1] * d, q[0], q[1]);
  }
  if (closed) path.closePath();
  for (const p of points) { x0 = min(x0, p[0]); y0 = min(y0, p[1]); x1 = max(x1, p[0]); y1 = max(y1, p[1]); }
  return { path, x0, y0, x1, y1 };
}

/** Straight-edged polygon. */
export const poly = points => smooth(points.map(p => [p[0], p[1], 1]));

export function ellipse(x, y, rx, ry = rx, deg = 0) {
  const path = new Path2D(); path.ellipse(x, y, rx, ry, deg * RAD, 0, PI * 2);
  const r = deg ? max(rx, ry) : 0;
  return { path, x0: x - (r || rx), y0: y - (r || ry), x1: x + (r || rx), y1: y + (r || ry) };
}

/** A limb-like form: round at both ends, radius r0 at the first point and r1 at the second, bulging by `bulge` on the -90 degree side. */
export function taper(x0, y0, r0, x1, y1, r1, bulge = 0) {
  const a = atan2(y1 - y0, x1 - x0), nx = sin(a), ny = -cos(a), c = cos(a), s = sin(a), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rm = (r0 + r1) / 2;
  return smooth([
    [x0 + nx * r0, y0 + ny * r0], [mx + nx * (rm + bulge), my + ny * (rm + bulge)], [x1 + nx * r1, y1 + ny * r1], [x1 + c * r1, y1 + s * r1],
    [x1 - nx * r1, y1 - ny * r1], [mx - nx * rm, my - ny * rm], [x0 - nx * r0, y0 - ny * r0], [x0 - c * r0, y0 - s * r0],
  ]);
}

/** Path from an SVG string. Give its box [x0, y0, x1, y1] so that the volume gradient fits. */
export function svg(d, box = [-20, -20, 20, 20]) { return { path: new Path2D(d), x0: box[0], y0: box[1], x1: box[2], y1: box[3] }; }

/** A stroke that swells and thins like a brush: a closed shape around the polyline. `ends` = width factor at [start, end]. */
export function stroke(points, width, ends = [0.15, 0.15]) {
  const left = [], right = [], n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[max(0, i - 1)], b = points[min(n - 1, i + 1)], d = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = i / (n - 1);
    const w = width / 2 * (u < 0.5 ? ends[0] + (1 - ends[0]) * sin(u * PI) : ends[1] + (1 - ends[1]) * sin(u * PI)), nx = (b[1] - a[1]) / d, ny = -(b[0] - a[0]) / d;
    left.push([points[i][0] + nx * w, points[i][1] + ny * w]); right.unshift([points[i][0] - nx * w, points[i][1] - ny * w]);
  }
  left[0][2] = left[n - 1][2] = right[0][2] = right[n - 1][2] = 1;
  return smooth([...left, ...right]);
}

/** What the bake hands to the draw function of a part. */
export class Brush {
  /**
   * @param {CanvasRenderingContext2D} ctx   Already scaled to wu, origin at the bone
   * @param {Object<string, string>} palette Colours by name, stage light applied
   * @param {Object} o
   * @param {{x: number, y: number}} o.sun   Unit vector toward the key light
   * @param {string} o.rim                   Rim light colour
   */
  constructor(ctx, palette, { sun, rim, scale = 1 }) {
    /** Raw context, for anything the helpers do not cover. */
    this.ctx = ctx;
    /** Palette: g.P.skin, g.P.cloth ... */
    this.P = palette;
    this.sun = sun; this.rim = rim; this.ink = INK; this.paper = PAPER; this.scale = scale;
  }

  color(c) { return c[0] === '#' ? c : this.P[c] ?? fail(`palette has no colour "${c}"`); }

  /**
   * The one-liner: fill a shape with the full shading recipe.
   * @param {Shape} shape
   * @param {string} color              Palette name or '#RRGGBB'
   * @param {Object} [o]
   * @param {number} [o.cel]            Width of the hard shadow on the side away from the light, wu. 0 = none. Default: a fifth of the size
   * @param {number} [o.volume]         Strength of the soft gradient, 0..1 (default 0.5)
   * @param {number} [o.rim]            Width of the rim light, wu (default 1.3). 0 = none
   * @param {number} [o.line]           Ink line around this shape, wu (default 0). 1.6 separates a form from the one below it
   * @param {string} [o.shadow]         Other shadow colour
   * @param {(g: Brush) => void} [o.inside]   Extra drawing clipped to the shape: patterns, patches, reflected light
   */
  form(shape, color, o = {}) {
    const { ctx, sun } = this, c = this.color(color), w = shape.x1 - shape.x0, h = shape.y1 - shape.y0, size = min(w, h);
    const { cel = size * 0.2, volume = 0.5, rim = min(1.3, size * 0.09), line = 0, shadow = shade(c, 0.46) } = o;
    if (line) { ctx.strokeStyle = this.ink; ctx.lineWidth = line * 2; ctx.lineJoin = 'round'; ctx.stroke(shape.path); }
    ctx.fillStyle = c; ctx.fill(shape.path);
    ctx.save(); ctx.clip(shape.path);
    if (o.inside) { ctx.save(); o.inside(this); ctx.restore(); }
    if (cel > 0) { ctx.fillStyle = alpha(shadow, o.inside ? 0.82 : 1); this.away(shape, cel); }
    if (volume > 0) {
      const cx = (shape.x0 + shape.x1) / 2, cy = (shape.y0 + shape.y1) / 2, r = max(w, h) * 0.55;
      const g = ctx.createLinearGradient(cx + sun.x * r, cy + sun.y * r, cx - sun.x * r, cy - sun.y * r);
      g.addColorStop(0, alpha(tint(c, 0.6), 0.55 * volume)); g.addColorStop(0.45, alpha(c, 0)); g.addColorStop(1, alpha(shade(c, 0.9), 0.5 * volume));
      ctx.fillStyle = g; ctx.fillRect(shape.x0 - 2, shape.y0 - 2, w + 4, h + 4);
    }
    if (rim > 0) { ctx.fillStyle = alpha(mix(this.rim, c, 0.25), 0.85); this.away(shape, rim, true); }
    ctx.restore();
    return shape;
  }

  /** Fill the part of a clipped shape that is not covered when the shape moves `d` wu toward the light. */
  away(shape, d, thin = false) {
    const { ctx, sun } = this, p = new Path2D(), m = new DOMMatrix();
    // Shadows also shrink a little, which makes the edge swell in the middle and taper at its ends.
    const k = thin ? 1 : 0.985, cx = (shape.x0 + shape.x1) / 2, cy = (shape.y0 + shape.y1) / 2;
    m.translateSelf(cx + sun.x * d, cy + sun.y * d).scaleSelf(k, k).translateSelf(-cx, -cy);
    p.rect(shape.x0 - 60, shape.y0 - 60, shape.x1 - shape.x0 + 120, shape.y1 - shape.y0 + 120); p.addPath(shape.path, m);
    ctx.fill(p, 'evenodd');
  }

  /** Flat fill without shading: painted patterns, pupils, mouths. */
  flat(shape, color, a = 1) { const { ctx } = this; ctx.globalAlpha = a; ctx.fillStyle = this.color(color); ctx.fill(shape.path); ctx.globalAlpha = 1; return shape; }

  /** Inner ink line with brush-like ends: folds, knuckles, seams, mouth lines. */
  line(points, width = 1.6, { ends, color = this.ink, a = 0.85 } = {}) { return this.flat(stroke(points, width, ends), color, a); }

  /** Crisp highlight, drawn like a brush mark. */
  shine(points, width = 1.8, { color = '#FFFBEA', a = 0.85, ends } = {}) { return this.flat(stroke(points, width, ends ?? [0.2, 0.2]), color, a); }

  /** Draw something with the same clip as a shape. */
  within(shape, fn) { const { ctx } = this; ctx.save(); ctx.clip(shape.path); fn(this); ctx.restore(); }

  /** Local frame for repeated or rotated details. */
  at(x, y, deg, fn, sx = 1, sy = sx) { const { ctx } = this; ctx.save(); ctx.translate(x, y); ctx.rotate(deg * RAD); ctx.scale(sx, sy); fn(this); ctx.restore(); }
}

function fail(msg) { throw new Error(`Skin: ${msg}`); }
export { INK, PAPER, alpha, mix, shade, tint };
