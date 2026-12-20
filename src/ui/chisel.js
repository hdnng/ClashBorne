// Chiselled lettering: flat letters become thick paper blocks with a cel-shaded face, bright and dark facets along the
// edges, a violet extrusion and one ink outline. Baked once into a canvas; used by the logo and the announcer words.
import { C, makeCanvas, mix, seeded } from './theme.js';

const stamp = (g, src, x = 0, y = 0) => g.drawImage(src.canvas, x, y, src.w, src.h);
const like = l => makeCanvas(l.w, l.h, l.scale);

/** A copy of `mask` filled with `paint`. */
export function tinted(mask, paint) {
  const l = like(mask);
  stamp(l.g, mask);
  l.g.globalCompositeOperation = 'source-in';
  l.g.fillStyle = paint;
  l.g.fillRect(0, 0, l.w, l.h);
  l.g.globalCompositeOperation = 'source-over';
  return l;
}

/** `mask` without the part that `mask` shifted by (dx, dy) covers: a thin sliver along the edges that face away. */
function rimOf(mask, dx, dy, paint) {
  const l = tinted(mask, paint);
  l.g.globalCompositeOperation = 'destination-out';
  stamp(l.g, mask, dx, dy);
  return l;
}

/**
 * Shade a mask.
 * @param {{canvas: HTMLCanvasElement, g: CanvasRenderingContext2D, w: number, h: number, scale: number}} mask  opaque where there is letter
 * @param {Object} o
 * @param {string|CanvasGradient} o.face @param {string|CanvasGradient} o.facet  colour of the face and of its shaded edges
 * @param {number} o.depth   length of the extrusion @param {number} o.edge width of the outline @param {number} o.cut width of the facets
 * @param {string} [o.near] @param {string} [o.deep]  extrusion colours close to the face and further down
 */
export function chisel(mask, { face, facet, depth, edge, cut, near = C.violet, deep = '#43279E' }) {
  const out = like(mask), { g } = out, ink = tinted(mask, C.ink), fat = like(mask), step = 1 / mask.scale;
  for (let a = 0; a < 32; a++) stamp(fat.g, ink, Math.cos(a * Math.PI / 16) * edge, Math.sin(a * Math.PI / 16) * edge);
  for (let d = depth; d >= 0; d -= step) stamp(g, fat, d * 0.42, d);
  const low = tinted(mask, deep), high = tinted(mask, near);
  for (let d = depth; d > 0; d -= step) stamp(g, d > depth * 0.38 ? low : high, d * 0.42, d);
  stamp(g, tinted(mask, face));
  stamp(g, rimOf(mask, -cut * 1.3, -cut * 1.1, facet));
  stamp(g, rimOf(mask, cut * 0.95, cut * 0.95, '#FFFDF6'));
  return out;
}

const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

/**
 * Cut a mask along a crack and break small chips out of the edge. `side` -1 keeps what lies left of the crack, 1 the rest.
 * @param {[number, number, number][]} crack  points from top to bottom as [x, y, half width of the gap] in mask coordinates
 */
export function splitMask(mask, crack, side, seed, chip = 1) {
  const far = 4000, edge = crack.map(([x, y, w]) => [x + side * w * 0.8, y + side * w * 0.6]), { g } = mask;
  g.globalCompositeOperation = 'destination-in';
  poly(g, side < 0 ? [[-far, far], [-far, -far], [edge[0][0], -far], ...edge, [edge.at(-1)[0], far]]
    : [[edge[0][0], -far], ...edge, [edge.at(-1)[0], far], [far, far], [far, -far]]);
  g.fillStyle = '#000';
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  const rnd = seeded(seed);
  for (let i = 1; i < edge.length; i++) {
    const t = rnd(), x = mix(edge[i - 1][0], edge[i][0], t), y = mix(edge[i - 1][1], edge[i][1], t), r = (6 + rnd() * 9) * chip;
    poly(g, [[x - side * 3, y - r], [x + side * r * 1.1, y - 1], [x - side * 2, y + r * 0.7]]);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  return mask;
}

/** Put two layers of the same size on top of each other, the second one shifted. */
export function merged(a, b, dx = 0, dy = 0) { const l = like(a); stamp(l.g, a); stamp(l.g, b, dx, dy); return l; }
