// Fire and steam.
import { BEHIND, EMBER, FRONT, SPARK } from '../particles.js';
import { bump, inQuad, lerp, max, min, outBack, outCubic, outQuad, outQuint, rnd, rnd2, sin, smooth, span } from '../pen.js';
import { fling, smoke } from '../basics.js';

/** Half width of a blaze at u = 0..1 along it: a narrow neck, the belly, a long taper. `root` pinches the neck shut. */
function girth(u, w, belly, root) {
  const v = min(1, max(0, u)), b = v < belly ? lerp(0.62, 1, smooth(v / belly)) : 1 - 0.78 * ((v - belly) / (1 - belly)) ** 1.6;
  return w * b * (root > 0 ? min(1, v * 2.4 + 1 - root) : 1);
}

/**
 * One sheet of a blaze that streams along local +x from x0 to x1. Both flanks carry hooked licks that travel with the stream, so the outline
 * boils without ever changing its character. `belly` moves the widest point, `root` sharpens the rear end once it has left its source.
 */
function blaze(pen, x0, x1, w, n, seed, flow, belly, root) {
  const l = x1 - x0, s = flow - Math.floor(flow), id = Math.floor(flow), dx = l / n;
  if (l < 6 || w < 0.8) return;
  const tail = max(0, x0 - root * w * 0.8);
  pen.m(tail, 0);
  pen.q(x0, -girth(0, w, belly, root) * 0.75, x0 + dx * s * 0.5, -girth(s / n * 0.5, w, belly, root) * 0.78);
  for (let i = 0; i < n; i++) {
    const u = (i + s) / n, h = rnd(seed, i - id + 900), x = x0 + l * u, a = girth(u, w, belly, root), b = girth(u + 1 / n, w, belly, root);
    pen.q(x + dx * 0.15, -a * (1.22 + 0.3 * h), x + dx * (1.12 + 0.4 * h), -a * (1.12 + 0.55 * h));
    pen.q(x + dx * 0.78, -b * 0.92, min(x1, x + dx), -b * 0.74);
  }
  pen.q(x1 + w * 0.5, -w * 0.12, x1 + w * 1.25, w * 0.1 * rnd2(seed, id));
  pen.q(x1 + w * 0.4, w * 0.2, x1, girth(1, w, belly, root) * 0.74);
  for (let i = n - 1; i >= 0; i--) {
    const o = 0.45, u = (i + s) / n, h = rnd(seed, i - id + 1400), x = x0 + l * u, a = girth(u, w, belly, root), b = girth(u + 1 / n, w, belly, root);
    pen.q(x + dx * (0.78 - o * 0.3), b * 0.92, x + dx * (1.02 + 0.4 * h), a * (1.12 + 0.55 * h));
    pen.q(x + dx * 0.15, a * (1.22 + 0.3 * h), x, a * 0.76);
  }
  pen.q(x0, girth(0, w, belly, root) * 0.75, tail, 0);
  pen.z();
}

/** Four sheets of a blaze in one go, dark to bright. */
function flames(pen, e, x0, x1, w, n, belly, root, ink, speed) {
  const { c, seed, t } = e, l = x1 - x0, f = t * speed;
  pen.begin(); blaze(pen, x0, x1, w, n, seed, f, belly, root); pen.edge(ink); pen.fill(c[3]);
  pen.begin(); blaze(pen, x0 + l * 0.01, x0 + l * 0.94, w * 0.82, n, seed + 1, f * 1.15 + 0.4, belly, root); pen.fill(c[2]);
  pen.begin(); blaze(pen, x0 + l * 0.03, x0 + l * 0.8, w * 0.56, n, seed + 2, f * 1.35 + 0.2, belly * 0.9, root); pen.fill(c[1]);
  pen.begin(); blaze(pen, x0 + l * 0.05, x0 + l * 0.62, w * 0.3, max(2, n - 2), seed + 3, f * 1.6 + 0.7, belly * 0.8, root); pen.fill(c[0]);
}

/** Tongues that have torn loose and rise on their own. */
function loose(pen, e, count, reach, w, from, to) {
  for (let pass = 0; pass < 2; pass++) {
    pen.begin();
    for (let i = 0; i < count; i++) {
      const start = lerp(from, to * 0.62, i / count), p = span(e.t, start, start + 11);
      if (p <= 0 || p >= 1) continue;
      const s = (0.5 + 0.7 * rnd(e.seed, i + 60)) * bump(p, 0.25), x = reach * (0.72 + 0.42 * p + 0.2 * rnd(e.seed, i + 61)), y = w * 1.2 * rnd2(e.seed, i + 62) * (0.6 + p);
      pen.drop(x, y, 180 + 14 * rnd2(e.seed, i + 63), w * 0.95 * s * (pass ? 0.6 : 1), w * 0.24 * s * (pass ? 0.5 : 1));
    }
    if (!pass) pen.edge(1.8);
    pen.fill(e.c[pass ? 1 : 2]);
  }
}

/** A pillar of fire that erupts from the floor. Origin on the ground, `len` tall. */
export const fireColumn = {
  name: 'fireColumn', life: 36, len: 235, layer: 'both', colors: 'fire',
  start(e, fx) {
    e.a = fx.floorAt(e.x, e.y);
    for (let j = 0, n = fx.many(9); j < n; j++) {
      const i = fling(fx, FRONT, j % 3 ? EMBER : SPARK, e.x + fx.range(-20, 20) * e.size, e.y - 8, -90 + fx.range(-58, 58), fx.range(7, 17) * e.size, fx.range(3.5, 7) * e.size, fx.range(20, 36), e.c[1 + (j & 1)]);
      fx.parts.grav[i] = 0.28; fx.parts.drag[i] = 0.95;
    }
  },
  update(e, fx) {
    if (e.age > e.life * 0.7 || e.age % 2) return;
    const i = fx.parts.add(FRONT, EMBER, e.x + fx.range(-44, 44) * e.size, e.y - fx.range(20, e.len) * e.size, fx.range(-1.4, 1.4), -fx.range(3, 7), fx.range(3, 6.5) * e.size, fx.range(14, 26), e.c[fx.rand() < 0.5 ? 1 : 2]);
    fx.parts.drag[i] = 0.97;
    if (e.age > e.life * 0.45 && e.age % 6 === 0) {
      const s = smoke(fx, BEHIND, e.x + fx.range(-26, 26) * e.size, e.y - e.len * e.size * fx.range(0.7, 1), fx.range(-0.8, 0.8), -fx.range(1.5, 3), fx.range(12, 20) * e.size, fx.range(20, 28), SOOT);
      fx.parts.rot[s] = 90 + fx.range(-35, 35);   // the fire eats it from below
    }
  },
  draw(pen, e) {
    const { t, life, len: L } = e, up = outQuint(span(t, 0, 7)), out = span(t, life * 0.56, life), W = 48;
    if (e.back) { scorch(pen, e, W, out); return; }
    // The front sheet carries the column; its root climbs away at the end and the rest burns off at the top.
    const x1 = L * (0.36 + 0.64 * up) * (1 + 0.07 * sin(t * 0.8)), x0 = x1 * 0.86 * inQuad(out), w = W * (t < 2 ? 1.28 - 0.14 * t : 1) * (1 - out) ** 0.85 * (0.96 + 0.05 * sin(t * 1.7));
    pen.at(e.X, e.Y, -90, e.face, e.size, e.size);
    flames(pen, e, x0, x1, w, 5, 0.3, min(1, out * 3), 3.2 * (1 - out * 0.7), 0.2);
    loose(pen, e, 4, L, W * 0.8, 3, life);
    if (t < 3) { pen.put(e.X, e.Y, e.size * e.face, e.size * 0.62); pen.begin(); pen.burst(0, -18, 9, 98 - 12 * t, 38, e.seed, -90, 0.5); pen.edge(3); pen.fill(e.c[0]); }
  },
};
/** Burning floor around the foot of the column. */
function scorch(pen, e, W, out) {
  const { c, seed, t } = e, g = outBack(span(t, 0, 6)) * (1 - out);
  if (g <= 0.02) return;
  for (let pass = 0; pass < 2; pass++) {
    const s = pass ? 0.6 : 1;
    pen.begin();
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2, h = (56 - 24 * u * u) * (0.7 + 0.5 * rnd(seed, i + 8 + Math.floor(t / 4) * 9)) * g * s;
      pen.flame(u * W * 1.5, 2, 15 * s, h, u * 14, 0.5 * sin(t * 0.5 + i * 2));
    }
    if (!pass) pen.edge(2.6);
    pen.fill(c[pass ? 1 : 2]);
  }
}
const SOOT = ['#8A6E86', '#4B3A66', '#1A1333'];

/** A jet of flame from a nozzle. Origin at the nozzle, aimed along `angle`, `len` long. */
export const fireJet = {
  name: 'fireJet', life: 22, len: 190, layer: 'front', colors: 'fire',
  start(e, fx) {
    for (let j = 0, n = fx.many(8); j < n; j++) {
      const deg = e.face > 0 ? e.angle : 180 - e.angle, i = fling(fx, FRONT, SPARK, e.x, e.y, deg + fx.range(-26, 26), fx.range(9, 22) * e.size, fx.range(3, 5) * e.size, fx.range(12, 22), e.c[1 + (j & 1)]);
      fx.parts.drag[i] = 0.93; fx.parts.grav[i] = 0.12;
    }
  },
  draw(pen, e) {
    const { t, life, len: L, c } = e, go = outQuint(span(t, 0, 5)), out = span(t, life * 0.42, life), W = 27;
    const x1 = L * (0.34 + 0.66 * go) + L * 0.22 * outQuad(out), x0 = L * 1.1 * inQuad(out), w = W * (t < 1.5 ? 1.3 : 1) * (1 - out) ** 0.8 * (0.95 + 0.07 * sin(t * 2.1));
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    if (x1 - x0 > 8) flames(pen, e, x0, x1, w, 4, 0.5, min(1, out * 3), 2.8 * (1 - out * 0.7), 0.34);
    loose(pen, e, 4, L * 1.04, W * 0.9, 4, life);
    // muzzle: a hard little star and two shock diamonds
    const p = span(t, 0, 9);
    if (p < 1) {
      pen.begin(); pen.burst(2, 0, 8, 40 * (1 - p * 0.5), 15 * (1 - p), e.seed, t * 5, 0.7); pen.edge(2 * (1 - p)); pen.fill(c[0]);
      const r = lerp(12, 40, outCubic(p)); pen.begin(); pen.crescent(-r * 0.5, 0, r, 0, 64, 9 * (1 - p)); pen.fill(c[1]);
    }
  },
};

/** Steam under pressure: white paper clouds that swell along the jet and are eaten away. Origin at the vent. */
export const steamJet = {
  name: 'steamJet', life: 34, len: 215, layer: 'front', colors: 'steam', angle: -20,
  draw(pen, e) {
    const { t, k, len: L, c, seed } = e, N = 9, push = outQuint(min(1, k * 1.3));
    pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
    // pressure lines first: the jet is sharp before it is soft
    if (t < 13) {
      const p = t / 13;
      pen.begin();
      for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; pen.shard(L * 0.8 * inQuad(p), u * 9, u * 9, L * (0.66 + 0.4 * rnd(seed, i)) * (1 - p * p), 6.5 * (1 - p), 0.7); }
      pen.edge(1.6 * (1 - p)); pen.fill(c[0]);
    }
    for (let pass = 0; pass < 3; pass++) {
      pen.begin();
      for (let i = 0; i < N; i++) {
        // Billows alternate above and below the axis and grow with the distance; each one has its own hour of death.
        const u = (i + 0.5) / N, h = rnd(seed, i + 5), die = 0.5 + 0.5 * (0.6 * u + 0.4 * h), q = k / die;
        if (q >= 1) continue;
        const r = (6 + 17 * u * (0.75 + 0.5 * h)) * outBack(min(1, k * 4.5)) * (0.9 + 0.45 * k) * (1 - q ** 6), d = L * u * push * (0.94 + 0.12 * h);
        const y = (i & 1 ? 1 : -1) * r * (0.38 + 0.3 * h) - k * k * 46 * u, bite = q < 0.45 ? 0 : (q - 0.45) * 1.15 + 0.33;
        if (pass === 0) pen.puff(d, y, r, 180 + 70 * rnd2(seed, i + 25), bite);
        else if (pass === 1) { if (bite < 0.6) pen.crescent(d, y, r * 0.88, -112, 88 * (1 - bite), r * 0.62); }
        else if (bite < 0.4) pen.crescent(d, y, r * 0.84, -124, 60 * (1 - bite * 2), r * 0.3);
      }
      if (pass === 0) pen.edge(2 * (1 - k * 0.5), c[3]);
      pen.fill(c[pass === 0 ? 2 : pass === 1 ? 1 : 0]);
    }
  },
};
