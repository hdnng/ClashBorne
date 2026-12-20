// Lightning. Cut anew every second tick, like frames of a hand-made film: the shape jumps, the place stays.
import { FRONT, SHARD, SPARK } from '../particles.js';
import { RAD, SHEET, TONE, clamp01, cos, inQuad, lerp, max, min, outCubic, outQuint, rnd, sin, span } from '../pen.js';
import { fling } from '../basics.js';

/** New cut every two ticks. */
const cutOf = e => e.seed + Math.floor(e.t / 2) * 131;

/** A bolt from the origin along `angle`, `len` long, with branches and a star where it strikes. */
export const lightning = {
  name: 'lightning', life: 15, len: 210, layer: 'front', colors: 'thunder',
  start(e, fx) {
    const deg = e.face > 0 ? e.angle : 180 - e.angle, r = deg * RAD, x = e.x + cos(r) * e.len * e.size, y = e.y + sin(r) * e.len * e.size;
    for (let j = 0, n = fx.many(7); j < n; j++) {
      const i = fling(fx, FRONT, j & 1 ? SPARK : SHARD, x, y, deg + fx.range(-95, 95), fx.range(6, 15) * e.size, fx.range(4, 12) * e.size, fx.range(10, 20), e.c[j % 3 ? 1 : 2]);
      fx.parts.drag[i] = 0.89; fx.parts.grav[i] = 0.2;
    }
  },
  draw(pen, e) {
    const { t, life, len: L, c } = e, seed = cutOf(e), reach = L * outCubic(min(1, (t + 1) / 2.2)), out = span(t, life * 0.45, life), tail = L * inQuad(out) * 0.9;
    const w = (t < 2 ? 32 : 23 + 5 * rnd(seed, 1)) * (1 - out) ** 0.7, segs = max(4, Math.round(L / 40)), jag = 21 * (1 - out * 0.3);
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    if (reach - tail > 12) {
      for (let pass = 0; pass < 3; pass++) {
        const g = SHEET[pass];
        pen.begin(); pen.bolt(tail, 0, reach, 0, w * g, segs, jag, seed);
        if (pass < 2) for (let i = 0; i < 2; i++) {
          // Branches leave at sharp angles and are gone a little earlier than the trunk.
          const at = lerp(0.2, 0.72, (i + 0.5 * rnd(seed, i + 70)) / 1.5), x = lerp(tail, reach, at), side = (i + seed) & 1 ? 1 : -1, l = L * (0.17 + 0.16 * rnd(seed, i + 71)) * (1 - out);
          if (l > 12) pen.bolt(x, side * jag * 0.4, x + l * 0.86, side * (l * 0.62), w * 0.4 * g, 3, 7, seed + i * 7);
        }
        if (pass === 0) pen.edge(2.6 * (1 - out * 0.6)); pen.fill(c[TONE[pass]]);
      }
    }
    const p = span(t, 0.6, life * 0.7);
    if (t > 0.6 && p < 1) {
      const r = 46 * (1 - inQuad(p)) * (0.85 + 0.3 * rnd(seed, 3));
      pen.begin(); pen.burst(L, 0, 8, r * 1.25, r * 0.42, seed, 0, 0.4); pen.edge(2.4 * (1 - p)); pen.fill(c[2]);
      pen.begin(); pen.burst(L, 0, 7, r * 0.8, r * 0.3, seed + 3, 0, 0.4); pen.fill(c[0]);
    }
    if (t < 4) { const g = 26 * (1 - t / 4); pen.begin(); pen.glint(0, 0, g * 1.5, t * 12, 0.2); pen.edge(1.6); pen.fill(c[0]); }
  },
};

/** One lap of a jagged ring between two angles, out along the outer edge and back along the inner one. */
function crackle(pen, r, w, n, from, to, jag, sq, seed, taper) {
  const step = (to - from) / n;
  for (let i = 0; i <= n; i++) {
    const a = (from + step * i) * RAD, u = taper ? sin(Math.PI * clamp01(i / n)) : 1, d = r + (i & 1 ? jag : -jag) * (0.4 + 0.7 * rnd(seed, i)) + w * 0.5 * u;
    if (i) pen.l(cos(a) * d, sin(a) * d * sq); else pen.m(cos(a) * d, sin(a) * d * sq);
  }
  for (let i = n; i >= 0; i--) {
    const a = (from + step * i) * RAD, u = taper ? sin(Math.PI * clamp01(i / n)) : 1, d = r + (i & 1 ? jag : -jag) * (0.4 + 0.7 * rnd(seed, i)) - w * 0.5 * u;
    pen.l(cos(a) * d, sin(a) * d * sq);
  }
  pen.z();
}

/** A crown of lightning around the origin. The far half passes behind the fighters. Option `squash`: 1 = a full circle, 0.4 = a lying ring. */
export const lightningRing = {
  name: 'lightningRing', life: 24, layer: 'both', colors: 'thunder', squash: 0.42,
  start(e, fx) {
    for (let j = 0, n = fx.many(10); j < n; j++) {
      const deg = j * 360 / n + fx.range(-14, 14), r = deg * RAD, x = e.x + cos(r) * 84 * e.size, y = e.y + sin(r) * 84 * e.size * e.h;
      const i = fling(fx, FRONT, j & 1 ? SPARK : SHARD, x, y, deg, fx.range(5, 13) * e.size, fx.range(4, 11) * e.size, fx.range(11, 22), e.c[1 + (j & 1)]);
      fx.parts.drag[i] = 0.9; fx.parts.grav[i] = 0.24;
    }
  },
  draw(pen, e) {
    const { t, life, c, h: sq } = e, seed = cutOf(e) + (e.back ? 17 : 0), grow = outQuint(span(t, 0, 5)), out = span(t, life * 0.55, life), r = 92 * (0.42 + 0.58 * grow) * (1 + 0.16 * out);
    const w = (t < 2 ? 25 : 16 + 5 * rnd(seed, 2)) * (1 - out) ** 0.8, a0 = e.back ? 180 : 0, turn = t * 5 % 30, half = 1 - out;
    if (w < 0.6) return;
    for (let pass = 0; pass < 3; pass++) {
      const g = SHEET[pass];
      pen.begin();
      // At the end the ring tears into two arcs per half.
      if (out < 0.05) crackle(pen, r, w * g, 11, a0 - 2, a0 + 182, 8, sq, seed, false);
      else for (let i = 0; i < 2; i++) crackle(pen, r, w * g * 1.2, 5, a0 + 90 * i + 8 + 40 * out, a0 + 90 * i + 82 - 36 * out, 8, sq, seed + i, true);
      if (pass < 2 && !e.back) for (let i = 0; i < 4; i++) {
        // prongs of the crown
        const deg = 20 + i * 47 + turn, a = deg * RAD, l = (30 + 26 * rnd(seed, i + 30)) * half;
        pen.bolt(cos(a) * r, sin(a) * r * sq, cos(a) * (r + l), sin(a) * r * sq + (sq < 0.8 ? -l * 0.9 : sin(a) * l), 10 * g * half, 3, 6, seed + i * 5);
      }
      if (pass === 0) pen.edge(2.4 * half); pen.fill(c[TONE[pass]]);
    }
    if (!e.back && t < 5) { const p = t / 5; pen.begin(); pen.glint(-r * 0.7, r * sq * 0.7, 40 * (1 - p), 20, 0.18); pen.glint(r * 0.86, -r * sq * 0.3, 32 * (1 - p), 0, 0.18); pen.edge(1.6); pen.fill(c[0]); }
  },
};
