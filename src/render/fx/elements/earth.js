// Things that happen to the floor. Every one of them looks for the platform it stands on and never leaves its edges.
import { BEHIND, FRONT, ROCK } from '../particles.js';
import { SHEET, TONE, inCubic, inQuad, lerp, max, min, outBack, outCubic, outQuad, outQuint, rnd, rnd2, span } from '../pen.js';
import { fling, smoke } from '../basics.js';

/** Room on the platform in front of (a) and behind (b) the origin, and how deep it is (g), all in the element's own units. */
function ground(e, fx) {
  const p = fx.platformAt(e.x, e.y), s = e.size || 1;
  const right = p ? p.x1 - e.x : 1e4, left = p ? e.x - p.x0 : 1e4;
  e.a = max(0, e.face > 0 ? right : left) / s; e.b = max(0, e.face > 0 ? left : right) / s;
  e.g = p ? (p.solid ? 90 : 7) / s : 90;
}

/** Stones and dust along a stretch of floor. */
function rubble(fx, e, from, to, n, speed) {
  const tones = fx.surfaceTones(fx.platformAt(e.x, e.y)?.surface);
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const x = e.x + e.face * lerp(from, to, fx.rand()) * e.size, i = fling(fx, FRONT, ROCK, x, e.y - 3, -90 + fx.range(-38, 38), speed * fx.range(0.5, 1.15) * e.size, fx.range(5, 11) * e.size, fx.range(22, 36), tones[1]);
    fx.parts.grav[i] = 0.62; fx.parts.drag[i] = 0.98; fx.parts.floor[i] = e.y - 2; fx.parts.facet(i, tones[2]); fx.parts.edge(i, 1.3);
  }
}

/**
 * The floor breaks: a glowing fissure races outward, slabs tilt up one after the other and sink again. Origin on the ground.
 * Runs both ways unless `both: false`. `len`: reach to each side.
 */
export const groundCrack = {
  name: 'groundCrack', life: 40, len: 165, layer: 'front', colors: 'fire', both: true,
  start(e, fx) {
    ground(e, fx);
    rubble(fx, e, e.n ? -60 : 0, 60, 6, 12);
    fx.shake(7, 0, 1);
  },
  update(e, fx) { if (e.age < 10 && e.age % 3 === 0) { const d = e.len * outQuad(e.age / 10); if (d < e.a) rubble(fx, e, d * 0.8, d, 1, 10); if (e.n && d < e.b) rubble(fx, e, -d * 0.8, -d, 1, 10); } },
  draw(pen, e, fx) {
    const { t, life, len: L, c, seed } = e, run = outCubic(span(t, -1, 9)), out = span(t, life * 0.55, life), glow = 1 - inQuad(out);
    const st = fx.surfaceTones(null);
    pen.at(e.X, e.Y, 0, e.face, e.size, e.size);
    const sides = e.n ? 2 : 1;
    // slabs behind the fissure line
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let s = 0; s < sides; s++) {
        const dir = s ? -1 : 1, room = s ? e.b : e.a;
        for (let i = 0; i < 5; i++) {
          const u = (i + 0.55) / 5, d = L * u * (0.94 + 0.12 * rnd(seed, i + s * 9)), pop = span(t, u * 7, u * 7 + 5), h = (46 - 26 * u) * (0.75 + 0.45 * rnd(seed, i + 20 + s * 9)) * outBack(pop) * (1 - inCubic(span(t, life * 0.45 + i, life * 0.8 + i)));
          if (pop <= 0 || h < 2 || d + 12 > room) continue;
          const x = dir * d, w = 15 - 5 * u, lean = dir * h * 0.42;
          if (pass) { pen.m(x + lean, -h); if (dir > 0) { pen.l(x + w, 3); pen.l(x + w * 0.1, 3); } else { pen.l(x - w * 0.1, 3); pen.l(x - w, 3); } pen.z(); } else { pen.m(x - w, 3); pen.l(x + lean - 4 * dir, -h * 0.96); pen.l(x + lean, -h); pen.l(x + w, 3); pen.z(); }
        }
      }
      if (!pass) pen.edge(2.4); pen.fill(st[pass ? 2 : 1]);
    }
    // the fissure: ink first, then light in its depth
    for (let pass = 0; pass < 3; pass++) {
      const g = SHEET[pass] * (pass ? glow : 1 - out * out), y = pass ? 2 : 1;
      if (g < 0.03) continue;
      pen.begin();
      for (let s = 0; s < sides; s++) {
        const dir = s ? -1 : 1, d = min(L * run, (s ? e.b : e.a) - 2);
        if (d < 8) continue;
        pen.bolt(-4 * dir, y, dir * d, y + 2, 17 * g, 7, min(5, e.g * 0.5), seed + s);
        if (e.g > 30 && pass < 2) for (let i = 0; i < 3; i++) {
          const x = dir * d * (0.2 + 0.27 * i), deep = (26 + 34 * rnd(seed, i + 40 + s * 5)) * outCubic(span(t, 2 + i * 1.5, 9 + i * 1.5));
          if (deep > 5) pen.bolt(x, y, x + dir * 16 * rnd2(seed, i + 50), y + deep, 12 * g, 4, 6, seed + i * 3 + s);
        }
      }
      pen.fill(pass ? c[pass === 1 ? 2 : 0] : INK);
    }
    if (t < 7) { const p = t / 7, r = 70 * (1 - inQuad(p)); pen.put(e.X, e.Y, e.size * e.face, e.size * 0.6); pen.begin(); pen.burst(0, -4, 9, r * 1.2, r * 0.42, seed, -90, 0.5); pen.edge(2.6 * (1 - p)); pen.fill(c[t < 1.4 ? 0 : 1]); pen.begin(); pen.burst(0, -4, 8, r * 0.66, r * 0.24, seed + 2, -90, 0.5); pen.fill(c[0]); }
  },
};
const INK = '#1A1333';

/** Width of the three sheets of a crest. */
const CREST = [1, 0.74, 0.4];

/** A wall of force that rolls along the floor. Origin on the ground. `len`: how far it rolls; `both: true` sends one each way. */
export const shockwave = {
  name: 'shockwave', life: 28, len: 240, layer: 'front', colors: 'sun',
  start(e, fx) { ground(e, fx); rubble(fx, e, -20, 40, 6, 11); fx.shake(6, 0, 1); },
  update(e, fx) {
    if (e.age > e.life * 0.7 || e.age % 3) return;
    const d = e.len * outQuad(e.age / e.life), tones = fx.surfaceTones(fx.platformAt(e.x, e.y)?.surface);
    for (let s = e.n ? -1 : 1; s <= 1; s += 2) if (d < (s > 0 ? e.a : e.b)) smoke(fx, BEHIND, e.x + e.face * s * d * e.size, e.y - 5, e.face * s * fx.range(1, 4), -fx.range(0.8, 3), fx.range(8, 15) * e.size, fx.range(16, 24), tones);
    if (d < e.a) rubble(fx, e, d - 10, d + 10, 1, 9);
  },
  draw(pen, e) {
    const { t, k, len: L, c, seed } = e;
    for (let s = e.n ? -1 : 1; s <= 1; s += 2) {
      const room = s > 0 ? e.a : e.b;
      pen.at(e.X, e.Y, 0, e.face * s, e.size, e.size);
      // three crests, the first one tall, each hooked forward like a breaker
      for (let i = 2; i >= 0; i--) {
        const p = span(t, i * 2.2, e.life - (2 - i) * 2), x = min(room - 16, (L - i * 12) * outQuad(p) + 18), H = (92 - i * 25) * outBack(min(1, (p * e.life + 1.2) / 5)) * (1 - inQuad(span(p, 0.45, 1)));
        if (p <= 0 && i || p >= 1 || H < 3) continue;
        const w = H * 0.5;
        for (let pass = 0; pass < 3; pass++) {
          const g = CREST[pass], h = H * (1 - 0.1 * pass), b = w * g;
          pen.begin();
          pen.m(x - w * 1.5 + pass * 8, 2);
          pen.q(x - w * 0.16 - b * 0.4, -h * 0.28, x + w * 0.08 - b * 0.12, -h);          // long back
          pen.q(x + w * 0.62 * g, -h * 0.62, x + w * 0.5 * g, 2);                            // steep front
          pen.z();
          if (!pass) pen.edge(2.8 * (1 - p * 0.6)); pen.fill(i ? c[pass ? 2 : 3] : c[TONE[pass]]);
          if (i && pass) break;
        }
      }
      // sparks of the floor: flat splinters that lie in its wake
      const p = span(t, 0, e.life * 0.8);
      pen.begin(); for (let i = 0; i < 5; i++) { const x = min(room - 10, L * outQuad(p)) * (0.25 + 0.16 * i), l = (64 + 30 * rnd(seed, i)) * (1 - p); if (l > 4 && x < room) pen.shard(max(0, x - l), -5 - 4 * i % 13, -3 - 5 * rnd(seed, i + 5), l, 4.5 * (1 - p), 0.7); } pen.fill(c[1]);
    }
    if (t < 8) { const p = t / 8, r = 78 * (1 - inQuad(p)); pen.put(e.X, e.Y, e.size * e.face, e.size * 0.62); pen.begin(); pen.crown(0, -6, 9, r * 1.15, r * 0.6, seed, -90, 0.3); pen.edge(2.8 * (1 - p)); pen.fill(c[t < 1.4 ? 0 : 1]); pen.begin(); pen.burst(0, -6, 8, r * 0.7, r * 0.26, seed + 2, -90, 0.5); pen.fill(c[0]); }
  },
};

/** Dust that rolls along the floor in one long cloud with a curling head. Origin on the ground. `both: true` sends one each way. */
export const dustWave = {
  name: 'dustWave', life: 38, len: 230, layer: 'front', colors: 'stone',
  start(e, fx) { ground(e, fx); e.style = fx.surfaceTones(fx.platformAt(e.x, e.y)?.surface); rubble(fx, e, 0, 50, 5, 9); },
  draw(pen, e) {
    const { t, k, len: L, seed, style: c } = e, N = 7, p = outQuint(min(1, k * 1.2)), grow = outCubic(min(1, (t + 1.5) / 6));
    for (let s = e.n ? -1 : 1; s <= 1; s += 2) {
      const room = (s > 0 ? e.a : e.b) - 8;
      pen.at(e.X, e.Y, 0, e.face * s, e.size, e.size);
      for (let pass = 0; pass < 3; pass++) {
        pen.begin();
        for (let i = 0; i < N; i++) {
          const u = (i + 0.5) / N, h = rnd(seed, i), die = 0.46 + 0.54 * u, q = k / die, r = (12 + 25 * u + 9 * h) * grow * (1 - q ** 5);
          if (q >= 1 || r < 1) continue;
          const x = min(room - r * 0.6, L * p * (0.06 + 0.94 * u)), y = -r * (0.72 + 0.5 * k + 0.22 * (i & 1)), bite = q < 0.5 ? 0 : (q - 0.5) * 1.3 + 0.33;
          if (pass === 0) pen.puff(x, y, r, 200 + 60 * rnd2(seed, i + 9), bite);
          else if (pass === 1) { if (bite < 0.5) pen.shine(x, y, r, r * 0.62 * (1 - bite)); }
          else if (i === N - 1 && bite < 0.3) pen.crescent(x + r * 0.12, y + r * 0.05, r * 0.52, -40, 118, r * 0.2);   // the head rolls in on itself
        }
        if (!pass) pen.edge(2 * (1 - k * 0.5), c[2]); pen.fill(c[pass === 0 ? 1 : pass === 1 ? 0 : 2]);
      }
    }
  },
};
