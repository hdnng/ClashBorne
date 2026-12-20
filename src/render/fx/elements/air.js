// Wind, paper, clean cuts and sparks on a chain.
import { FRONT, SHARD, SHEET, SPARK } from '../particles.js';
import { RAD, bump, cos, inCubic, inQuad, lerp, max, min, outBack, outCubic, outQuad, outQuint, rnd, rnd2, sin, span } from '../pen.js';
import { fling } from '../basics.js';

/**
 * Letters and loose sheets caught in a whirl around the origin. Half of them pass behind the fighter. `squash` flattens the orbit.
 * colors: paper tones; colors2: the wax seals and stamps.
 */
export const paperSwirl = {
  name: 'paperSwirl', life: 34, len: 92, layer: 'both', colors: 'paper', colors2: '#FF5A4E', squash: 0.42,
  update(e, fx) {
    if (e.age !== Math.round(e.life * 0.62)) return;
    // the whirl lets go: real letters flutter away
    for (let j = 0, n = fx.many(7); j < n; j++) {
      const deg = j * 360 / n + fx.range(-16, 16), r = deg * RAD, i = fling(fx, FRONT, SHEET, e.x + cos(r) * e.len * 1.1 * e.size, e.y + sin(r) * e.len * e.h * e.size, deg + 70 * e.face, fx.range(5, 10) * e.size, fx.range(9, 13) * e.size, fx.range(26, 44), e.c[1]);
      fx.parts.drag[i] = 0.92; fx.parts.grav[i] = 0.14; fx.parts.facet(i, e.c[2]); fx.parts.edge(i, 1.5);
    }
  },
  draw(pen, e) {
    const { t, life, len: R, c, c2, seed, h: sq } = e, up = outBack(span(t, -3, 6)), out = span(t, life * 0.56, life), turn = t * 11 + 60 * outCubic(span(t, 0, 10)), side = e.back ? -1 : 1;
    // wind: two spiral sickles that show the direction
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 3; i++) {
        const r = R * (0.72 + 0.26 * i) * up * (1 + 0.3 * out), w = (21 - 4 * i) * (1 - out) * (pass ? 0.45 : 1), mid = (turn * 1.15 + i * 120) % 360, y = -16 + 16 * i;
        if (w > 0.6 && sin(mid * RAD) * side > 0) pen.crescent(0, y, r, mid, 78, w, sq);
      }
      if (!pass) pen.edge(1.6 * (1 - out), c[3]); pen.fill(c[pass ? 0 : 2]);
    }
    if (out >= 0.35) return;
    for (let pass = 0; pass < 4; pass++) {
      pen.begin();
      for (let i = 0; i < 10; i++) {
        const a = (turn * (0.9 + 0.25 * rnd(seed, i)) + i * 36) * RAD, depth = sin(a);
        if (depth * side <= 0) continue;
        const r = R * (0.84 + 0.4 * rnd(seed, i + 10)) * up, x = cos(a) * r, y = depth * r * sq + 46 * rnd2(seed, i + 20) - 4, s = (0.8 + 0.28 * depth) * (0.85 + 0.35 * rnd(seed, i + 30)) * min(1, up), flip = cos(t * 0.42 + i * 1.7), w = 18 * s, hh = 12.5 * s * max(0.2, Math.abs(flip)), tilt = -sin(a) * 0.5 + 0.35 * rnd2(seed, i + 40), ct = cos(tilt), st = sin(tilt);
        const letter = i % 3 !== 2, ux = ct * w, uy = st * w, vx = -st * hh, vy = ct * hh;
        if (pass === 0) { pen.m(x - ux - vx, y - uy - vy); pen.l(x + ux - vx, y + uy - vy); pen.l(x + ux + vx, y + uy + vy); pen.l(x - ux + vx, y - uy + vy); pen.z(); }
        else if (letter && pass === 1) { if (flip > 0) { pen.m(x - ux - vx, y - uy - vy); pen.l(x + ux - vx, y + uy - vy); pen.l(x + vx * 0.2, y + vy * 0.2); pen.z(); } }
        else if (letter && pass === 2) { if (flip > 0.3) pen.puff(x + vx * 0.12, y + vy * 0.12, 3.3 * s, 0, 0); }
        else if (!letter && pass === 3) for (let k = -1; k <= 1; k++) { const yx = x + vx * 0.5 * k, yy = y + vy * 0.5 * k; pen.m(yx - ux * 0.7, yy - uy * 0.7 - 0.8); pen.l(yx + ux * 0.6, yy + uy * 0.6 - 0.8); pen.l(yx + ux * 0.6, yy + uy * 0.6 + 0.8); pen.l(yx - ux * 0.7, yy - uy * 0.7 + 0.8); pen.z(); }
      }
      if (!pass) pen.edge(2); pen.fill(pass === 0 ? c[1] : pass === 1 ? c[2] : pass === 2 ? c2[2] : c[3]);
    }
  },
};

/** A cone of wind along `angle`: nested sickles that widen as they fly, between two long streamlines. Origin at the apex. */
export const windCone = {
  name: 'windCone', life: 24, len: 230, layer: 'behind', colors: 'wind',
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, out = span(t, life * 0.45, life);
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    // Streamlines along the mantle, bent like the bell of a trumpet. Uneven on purpose: two heavy ones, the others are hair.
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 5; i++) {
        const lane = LANES[i], fat = i < 2 ? 1 : 0.42, head = L * (1.04 - 0.1 * i) * outQuint(span(t, i * 0.7 - 1.6, 7 + i * 0.6)), tail = L * 0.95 * inQuad(span(t, 3 + i * 0.8, life - 1)), w = 9.5 * fat * (1 - out) * (pass ? 0.45 : 1);
        if (head - tail < 8) continue;
        const y0 = lane * 78 * (max(0, tail) / L) ** 1.35, y1 = lane * 78 * (head / L) ** 1.35;
        pen.lens(tail, y0, head, y1, w, -20 * lane * (head - tail) / L, 0.64);
      }
      if (!pass) pen.edge(1.8 * (1 - out)); pen.fill(c[pass ? 0 : 1]);
    }
    for (let i = 0; i < 4; i++) {
      const p = span(t, i * 2.4 - 1.5, life * 0.62 + i * 2.4);
      if (p <= 0 || p >= 1) continue;
      const x = L * (0.12 + 0.92 * outCubic(p)), r = 18 + 62 * (x / L) ** 1.2, w = (25 - i * 2.5) * (1 - p) ** 0.9 * min(1, p * 7 + 0.4), thin = 0.46;
      // sickles are sections through the cone, seen at an angle
      pen.a *= thin; pen.b *= thin;
      pen.begin(); pen.crescent(x / thin - r * 0.7, 0, r, 6 * rnd2(seed, i), 74 - 16 * p, w * 1.5); pen.a /= thin; pen.b /= thin; pen.edge(2.2 * (1 - p)); pen.fill(c[2]);
      pen.a *= thin; pen.b *= thin; pen.begin(); pen.crescent(x / thin - r * 0.7, 0, r * 0.98, 4, 56 - 14 * p, w * 0.7); pen.fill(c[0]); pen.a /= thin; pen.b /= thin;
    }
  },
};

/** Where the streamlines of a wind cone run, -1..1 across its mouth. */
const LANES = [-0.92, 0.84, -0.4, 0.5, 0.08];

/** One clean cut: at full length on its first frame, then it parts into slivers along the same line. Origin in the middle, `len` long. */
export const speedCut = {
  name: 'speedCut', life: 18, len: 340, layer: 'front', colors: 'blade',
  start(e, fx) {
    const deg = e.face > 0 ? e.angle : 180 - e.angle;
    for (let j = 0, n = fx.many(6); j < n; j++) {
      const r = deg * RAD, d = fx.range(-0.35, 0.5) * e.len * e.size, i = fling(fx, FRONT, SHARD, e.x + cos(r) * d, e.y + sin(r) * d, deg + fx.range(-16, 16), fx.range(6, 15) * e.size, fx.range(10, 20) * e.size, fx.range(11, 19), e.c[1]);
      fx.parts.drag[i] = 0.86; fx.parts.facet(i, e.c[2]); fx.parts.edge(i, 1.2); fx.parts.wait(i, 1 + j % 3);
    }
  },
  draw(pen, e) {
    const { t, k, life, len: L, c, seed } = e, h = L / 2, out = span(t, 2.5, life * 0.8), split = span(t, 4, life);
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    if (out < 1) {
      const w = (t < 1.6 ? 19 : 14) * (1 - out) ** 1.3, x0 = lerp(-h, h * 0.35, inQuad(out)), x1 = h * (0.92 + 0.12 * outQuad(min(1, t / 4)));
      pen.begin(); pen.lens(x0, 5, x1, -5, w, 13, 0.56); pen.edge(2.8 * (1 - out * 0.6)); pen.fill(t < 1.2 ? c[0] : c[3]);
      pen.begin(); pen.lens(x0 + 8, 4, x1 - 4, -5, w * 0.76, 13, 0.57); pen.fill(t < 1.2 ? c[0] : c[2]);
      pen.begin(); pen.lens(x0 + 22, 2, x1 - 10, -4, w * 0.36, 13, 0.6); pen.fill(c[0]);
    }
    // slivers
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 7; i++) {
        const u = rnd2(seed, i), side = i & 1 ? 1 : -1, d = u * h * 0.72 + h * 0.5 * outCubic(split), l = (46 + 66 * rnd(seed, i + 8)) * bump(split, 0.25), y = side * (7 + 12 * outCubic(split) + 5 * rnd(seed, i + 12));
        if (l > 5) pen.shard(d - l / 2, y, 0, l, 5 * (1 - split) * (pass ? 0.5 : 1), 0.6);
      }
      if (!pass) pen.edge(1.5 * (1 - split)); pen.fill(c[pass ? 0 : 1]);
    }
    if (t < 7) { const p = t / 7; pen.begin(); pen.glint(h * 0.9, -5, 52 * (1 - inQuad(p)), 18 + 30 * p, 0.14); pen.glint(-h * 0.86, 5, 26 * (1 - p), 0, 0.16); pen.edge(1.7 * (1 - p)); pen.fill(c[0]); }
    return k;
  },
};

/** A chain snaps taut along `angle`: its links flash one after the other, `len` far, sparks jump off, and the end lands with a hard clink. */
export const chainSpark = {
  name: 'chainSpark', life: 20, len: 165, layer: 'front', colors: 'metal',
  start(e, fx) {
    const deg = e.face > 0 ? e.angle : 180 - e.angle, r = deg * RAD;
    for (let j = 0, n = fx.many(10); j < n; j++) {
      const u = (j + 0.5) / n, d = u * e.len * e.size, i = fling(fx, FRONT, SPARK, e.x + cos(r) * d, e.y + sin(r) * d, deg + (j & 1 ? -1 : 1) * fx.range(30, 110), fx.range(5, 12) * e.size, fx.range(2.6, 4.6) * e.size, fx.range(9, 17), e.c[j & 1]);
      fx.parts.grav[i] = 0.35; fx.parts.drag[i] = 0.93; fx.parts.wait(i, 1 + Math.round(u * 5));
    }
  },
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, N = max(3, Math.round(L / 23)), step = L / N;
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    // a whip of light runs through the links
    const q = span(t, 0, life * 0.55);
    if (q < 1) { const a = L * inQuad(q), b = L * outQuint(min(1, q * 3)); if (b - a > 6) { pen.begin(); pen.lens(a, 0, b, 0, 13 * (1 - q), 0, 0.7); pen.fill(c[1]); } }
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < N; i++) {
        const p = span(t, i * 0.7 - 1.2, i * 0.7 + 9), s = outBack(min(1, p * 4)) * (1 - inCubic(p)), x = step * (i + 0.5), y = 5 * rnd2(seed, i) * p;
        if (s < 0.05) continue;
        // links alternate between edge-on and face-on
        if (i & 1) pen.slab(x - step * 0.6 * s, y - (pass ? 1.6 : 4.2) * s, x + step * 0.6 * s, y + (pass ? 1.6 : 4.2) * s);
        else { pen.crescent(x, y, step * 0.6 * s, -90, 92, (pass ? 3 : 7.5) * s, 0.72); pen.crescent(x, y, step * 0.6 * s, 90, 92, (pass ? 3 : 7.5) * s, 0.72); }
      }
      if (!pass) pen.edge(2); pen.fill(c[pass ? 0 : 2]);
    }
    // the clink at the far end
    const k = span(t, 3, 14);
    if (t > 3 && k < 1) {
      const r = 42 * (1 - inQuad(k));
      pen.begin(); pen.burst(L, 0, 7, r * 1.15, r * 0.34, seed, 0, 0.7); pen.edge(2.2 * (1 - k)); pen.fill(c[2]);
      pen.begin(); pen.glint(L, 0, r, 45, 0.2); pen.fill(c[0]);
    }
  },
};
