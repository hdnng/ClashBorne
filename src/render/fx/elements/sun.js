// Light: crescents, pillars and shards of a broken sun.
import { FRONT, GLINT, SHARD } from '../particles.js';
import { RAD, cos, inCubic, inQuad, lerp, max, min, outBack, outCubic, outQuad, outQuint, rnd, rnd2, sin, span } from '../pen.js';
import { fling } from '../basics.js';

/**
 * A half-moon of light around the origin, drawn from below in front over the head. `angle` turns it, `len` is its radius.
 * Rays stand on its outer edge like on a sun-dial and fly off one after the other.
 */
export const sunArc = {
  name: 'sunArc', life: 28, len: 112, layer: 'front', colors: 'sun',
  draw(pen, e) {
    const { t, life, len: R, c, seed } = e, sweep = outCubic(span(t, -1.4, 4)), out = span(t, life * 0.4, life), half = lerp(14, 100, sweep) * (1 - 0.5 * inQuad(out)), mid = lerp(62, -42, sweep) - 34 * inQuad(out);
    const w = 46 * (1 - out) ** 1.3 * (t < 2 ? 1.2 : 1), r = R * (1 + 0.1 * outQuad(out));
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    // rays first, the arc covers their roots
    const N = 13;
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < N; i++) {
        const deg = 58 - i * 16.5, born = 0.6 + i * 0.28, p = span(t, born + 2.5, born + 13 + 4 * rnd(seed, i)), up = outBack(span(t, born, born + 4));
        if (up <= 0 || p >= 1) continue;
        const big = i % 3 === 1, l = (big ? 52 : 28) * up * (1 - p), a = deg * RAD, r0 = r + 2 + 58 * outQuad(p), wr = (big ? 9 : 6.5) * (1 - p);
        pen.thorn(cos(a) * r0, sin(a) * r0, deg, l * (pass ? 0.72 : 1), wr * (pass ? 0.55 : 1));
      }
      if (!pass) pen.edge(2 * (1 - out)); pen.fill(c[pass ? 0 : 2]);
    }
    if (w > 0.8) {
      pen.begin(); pen.crescent(0, 0, r, mid, half, w); pen.edge(3 * (1 - out * 0.7)); pen.fill(t < 1.2 ? c[0] : c[3]);
      pen.begin(); pen.crescent(0, 0, r * 0.995, mid - 1, half * 0.98, w * 0.8); pen.fill(c[2]);
      pen.begin(); pen.crescent(0, 0, r * 0.99, mid - 3, half * 0.9, w * 0.52); pen.fill(c[1]);
      pen.begin(); pen.crescent(0, 0, r * 0.98, mid - 5, half * 0.76, w * 0.24); pen.fill(c[0]);
    }
    // the cutting point that draws the arc
    if (t < 8) { const p = t / 8, a = (mid - half) * RAD; pen.begin(); pen.glint(cos(a) * r, sin(a) * r, 46 * (1 - inCubic(p)), 22, 0.15); pen.edge(1.8 * (1 - p)); pen.fill(c[0]); }
  },
};

/** A shaft of light out of the floor. Origin on the ground, `len` tall. */
export const sunPillar = {
  name: 'sunPillar', life: 32, len: 250, layer: 'front', colors: 'sun',
  start(e, fx) {
    for (let j = 0, n = fx.many(7); j < n; j++) {
      const i = fx.parts.add(FRONT, j % 3 ? SHARD : GLINT, e.x + fx.range(-38, 38) * e.size, e.y - fx.range(0, 40) * e.size, fx.range(-1, 1), -fx.range(4, 11) * e.size, fx.range(9, 17) * e.size, fx.range(22, 36), e.c[j & 1 ? 0 : 1]);
      fx.parts.drag[i] = 0.95; fx.parts.rot[i] = -90; fx.parts.vr[i] = 0; fx.parts.edge(i, 1.2); fx.parts.wait(i, j);
    }
  },
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, up = outQuint(span(t, 0, 6)), out = span(t, life * 0.5, life), h = L * (0.5 + 0.5 * up), W = 37 * (t < 2 ? 1.35 : 1);
    pen.at(e.X, e.Y, 0, e.face, e.size, e.size);
    const foot = 1 - span(t, 2, life * 0.8);
    if (foot > 0) {
      // the floor lights up around it
      pen.begin();
      for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1, l = (96 - 40 * u * u) * (0.6 + 0.5 * rnd(seed, i)) * outCubic(span(t, 0, 4)); pen.thorn(u * 16, 0, -90 + u * 84, l * foot, 8 * foot); }
      pen.edge(2 * foot); pen.fill(c[2]);
    }
    // Seven blades of light, folded along their spines, the middle one tallest. Each closes to a line at its own time, the outer ones first.
    for (let pass = 0; pass < 3; pass++) {
      pen.begin();
      for (let i = 0; i < 7; i++) {
        const u = (i - 3) / 3, au = Math.abs(u), q = span(out, 0.6 - 0.55 * au + 0.1 * rnd(seed, i), 1), tall = h * (1 - 0.62 * au + 0.16 * rnd2(seed, i + 4)), w = lerp(W * 0.6, W * 0.26, au) * (1 - q) ** 1.5, lift = tall * 0.85 * inQuad(q);
        if (q >= 1 || w < 0.6) continue;
        const deg = -90 + u * 15 + 2.5 * rnd2(seed, i + 9), a = deg * RAD, x = u * W * 0.9 + cos(a) * lift, y = 3 + sin(a) * lift, l = (tall - lift) * 1.04;
        if (pass === 0) pen.shard(x, y, deg, l, w, 0.16); else if (pass === 1) pen.fold(x, y, deg, l, w, 0.16); else if (au < 0.7) pen.shard(x, y - 4, deg, l * 0.82, w * 0.34, 0.2);
      }
      if (!pass) pen.edge(2.8 * (1 - out * 0.6)); pen.fill(t < 1.2 ? c[0] : c[pass === 0 ? 1 : pass === 1 ? 2 : 0]);
    }
    if (t < 5) { const p = t / 5; pen.begin(); pen.glint(0, -4, 118 * (1 - inQuad(p)), 0, 0.13); pen.fill(c[0]); }
  },
};

/** A fan of crystal shards that shoots out along `angle`, `len` far. */
export const lightShards = {
  name: 'lightShards', life: 25, len: 205, layer: 'front', colors: 'sun',
  draw(pen, e) {
    const { t, k, len: L, c, seed } = e, N = 9;
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    if (t < 9) {
      const p = t / 9, r = 64 * (1 - inCubic(p));
      pen.begin(); pen.crescent(L * 0.24 * outCubic(p) - 44, 0, 66 + 26 * p, 0, 62, 24 * (1 - p)); pen.edge(2 * (1 - p)); pen.fill(c[2]);
      pen.begin(); pen.burst(0, 0, 9, r, r * 0.34, seed, 0, 1.1); pen.edge(2.2 * (1 - p)); pen.fill(c[0]);
    }
    for (let pass = 0; pass < 3; pass++) {
      pen.begin();
      for (let i = 0; i < N; i++) {
        // Long ones lead in the middle, short ones fill the gaps. They leave stretched and settle to their true length.
        const u = (i + 0.5) / N * 2 - 1, h = rnd(seed, i + 3), lead = i % 2 === 0, die = 0.58 + 0.42 * h, q = k / die;
        if (q >= 1) continue;
        const deg = u * 36 + 3 * rnd2(seed, i), a = deg * RAD, far = L * (lead ? 1 : 0.66) * (1 - 0.28 * u * u) * (0.86 + 0.2 * h), go = outQuint(min(1, k * 1.3)), l = far * (lead ? 0.42 : 0.3) * (1 + 0.7 * (1 - min(1, t / 6))) * (1 - q ** 4);
        const d = max(0, lerp(L * 0.1, far, go) - l), w = (lead ? 12 : 7.5) * (1 - q ** 3) * (0.8 + 0.4 * h);
        const x = cos(a) * d, y = sin(a) * d;
        if (pass === 0) pen.shard(x, y, deg, l, w, 0.58); else if (pass === 1) pen.fold(x, y, deg, l, w, 0.58);
        else if (lead && t < 12) pen.shard(x - cos(a) * l * 0.8, y - sin(a) * l * 0.8, deg, l * 0.8, 2.6 * (1 - t / 12), 0.6);
      }
      if (!pass) pen.edge(2.3 * (1 - k * 0.5)); pen.fill(c[pass === 0 ? 1 : pass === 1 ? 2 : 0]);
    }
  },
  update(e, fx) {
    if (e.age !== 7) return;
    for (let j = 0, n = fx.many(5); j < n; j++) {
      const deg = (e.face > 0 ? e.angle : 180 - e.angle) + fx.range(-32, 32), r = deg * RAD, d = e.len * e.size * fx.range(0.65, 1), i = fling(fx, FRONT, GLINT, e.x + cos(r) * d, e.y + sin(r) * d, deg, fx.range(1, 3), fx.range(12, 24) * e.size, fx.range(12, 20), e.c[0]);
      fx.parts.edge(i, 1.2); fx.parts.rot[i] = 0; fx.parts.vr[i] = 0;
    }
  },
};
