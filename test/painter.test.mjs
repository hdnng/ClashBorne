// The painter that cuts curves into triangles: does it cover every form exactly, and does it spend points only where they can be seen?
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Contour } from '../src/render/fighter/soft.js';
import { GlPainter, Paint } from '../src/render/fighter/painter.js';

const SUN = { x: -0.52, y: -0.85 }, flat = (css, rgba) => new Paint(css, rgba), STYLE = { base: flat('#AAAAAA', -5592406), shade: flat('#555555', -11184811), rim: flat('#FFFFFF', -1) }, INK = flat('#000000', -16777216);

/** A painter without a graphics card, with a figure begun at this zoom. */
function begun(zoom, o = {}) {
  const p = new GlPainter({ lost: false, target: [9999, 9999] });
  p.begin({ getTransform: () => ({ a: zoom / 1.4, b: 0 }), globalAlpha: 1, canvas: { width: 1, height: 1 } }, { x: 0, y: 0, face: 1, sx: 1, sy: 1, pivotY: 0, flash: 0, ghost: null, pencil: false, atlas: { size: [512, 512], version: 0 }, ...o });
  return p;
}
/** Area of all triangles of the strip from index `from` on, and the area of the outline with vertices v0 to v1. */
function areas(p, from, v0, v1) {
  const X = k => p.f32[k * 4], Y = k => p.f32[k * 4 + 1]; let tri = 0, outline = 0;
  for (let k = from + 2; k < p.ni; k++) { const [a, b, c] = [p.index[k - 2], p.index[k - 1], p.index[k]]; tri += Math.abs((X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a))) / 2; }
  for (let k = v0; k < v1; k++) { const j = k + 1 < v1 ? k + 1 : v0; outline += (X(k) * Y(j) - X(j) * Y(k)) / 2; }
  return [tri, Math.abs(outline)];
}
function closed(points, zip = 0, m = 0, cover = 0.4) {
  const c = new Contour(points.length); c.begin(); for (const q of points) c.add(...q); c.zip = zip; c.m = m; c.close(SUN, cover, 1.1); return c;
}
const straight = closed([[0, -5, 10, 3, 1, 0], [20, -5, 10, 0], [40, -5, 10, 2, 1, 0], [40, 5, 10, 3, -1, 0], [20, 5, 10, 0], [0, 5, 10, 2, -1, 0]], 2, 3);
const swallow = closed([[0, -5, 10, 3, 1, 0], [20, -6, 10, 0], [40, -7, 10, 2, 1, 0], [33, 0, 10, 1], [40, 7, 10, 3, -1, 0], [20, 6, 10, 0], [0, 5, 10, 2, -1, 0]], 4, 3);
const round = closed(Array.from({ length: 8 }, (_, i) => [Math.cos(i / 4 * Math.PI) * 12, Math.sin(i / 4 * Math.PI) * 12, 10]));
const hook = closed([[0, 0, 8, 1], [30, 0, 8, 1], [30, 30, 8, 1], [20, 30, 8, 1], [20, 10, 8], [0, 10, 8, 1]]);

test('triangles cover every form exactly: tubes with a cut or a notch, round forms, hollow ones', () => {
  for (const [name, c] of Object.entries({ straight, swallow, round, hook })) for (const zoom of [0.6, 1.3, 5]) for (const face of [1, -1]) {
    const p = begun(zoom, { face }); p.grow(c, 0, INK); const [tri, outline] = areas(p, 0, 0, p.nv);
    assert.ok(outline > 50 * zoom && Math.abs(tri - outline) < outline * 1e-4, `${name}, zoom ${zoom}: triangles ${tri.toFixed(2)}, outline ${outline.toFixed(2)}`);
  }
});

test('several forms in one strip do not touch each other', () => {
  const p = begun(1); let sum = 0;
  for (const c of [straight, hook, round, swallow]) { const v = p.nv, i = p.ni; p.grow(c, 2, INK); sum += areas(p, Math.max(0, i), v, p.nv)[1]; }
  const [tri] = areas(p, 0, 0, p.nv); assert.ok(Math.abs(tri - sum) < sum * 0.01, `${tri.toFixed(1)} against ${sum.toFixed(1)}`);
});

test('the box of the figure holds all vertices, also mirrored and squashed', () => {
  for (const face of [1, -1]) { const p = begun(2, { face, sx: 1.2, sy: 0.8, pivotY: -60 }); for (const c of [straight, round, hook, swallow]) { p.grow(c, 2.6, INK); p.form(c, STYLE); }
    for (let k = 0; k < p.nv; k++) { const x = p.f32[k * 4], y = p.f32[k * 4 + 1]; assert.ok(x >= p.x0 - 1e-3 && x <= p.x1 + 1e-3 && y >= p.y0 - 1e-3 && y <= p.y1 + 1e-3, `vertex ${k}`); } }
});

test('points go where the curve bends: straight sides need none, round ones more the closer one looks', () => {
  const points = (c, zoom) => { const p = begun(zoom); p.grow(c, 0, INK); return p.nv; };
  assert.equal(points(straight, 6), straight.n); assert.ok(points(round, 0.45) < points(round, 2) && points(round, 2) < points(round, 6));
  // No piece may leave the true circle by more than a pixel.
  const p = begun(6); p.grow(round, 0, INK); for (let k = 0; k < p.nv; k++) { const j = (k + 1) % p.nv, x = (p.f32[k * 4] + p.f32[j * 4]) / 2, y = (p.f32[k * 4 + 1] + p.f32[j * 4 + 1]) / 2; assert.ok(Math.abs(Math.hypot(x, y) - 72) < 1.5, `piece ${k}: ${Math.hypot(x, y).toFixed(2)}`); }
});

test('a form without shadow is painted once, one in shadow three times, and then nested', () => {
  const p = begun(1); p.form(round, STYLE); const all = p.nv, n = round.total; assert.equal(all, n * 3);
  const size = k => areas(p, p.ni, k * n, (k + 1) * n)[1]; assert.ok(size(0) > size(1) && size(1) > size(2), 'rim, shadow, light');
  const lit = closed(Array.from({ length: 8 }, (_, i) => [Math.cos(i / 4 * Math.PI) * 12, Math.sin(i / 4 * Math.PI) * 12, 10]), 0, 0, 0), q = begun(1); q.form(lit, STYLE); assert.equal(q.nv, lit.total);
});
