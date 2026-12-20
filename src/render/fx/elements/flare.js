// A signal flare: a star over the battlefield that rains sparks.
import { FRONT, GLINT, SPARK } from '../particles.js';
import { RAD, cos, inCubic, inQuad, lerp, min, outCubic, outQuint, rnd, rnd2, sin, span } from '../pen.js';
import { fling } from '../basics.js';

/** Origin in the air. `len`: radius of the burst. */
export const flare = {
  name: 'flare', life: 48, len: 120, layer: 'front', colors: ['#FFFDF0', '#FFE08A', '#FF6A4A', '#A81E50'],
  start(e, fx) {
    for (let j = 0, n = fx.many(16); j < n; j++) {
      const i = fling(fx, FRONT, SPARK, e.x, e.y, j * 360 / n + fx.range(-9, 9), fx.range(7, 15) * e.size, fx.range(3.5, 6) * e.size, fx.range(30, 48), e.c[j % 3]);
      fx.parts.grav[i] = 0.22; fx.parts.drag[i] = 0.95; fx.parts.wait(i, 2);
    }
    fx.shake(5);
  },
  update(e, fx) {
    if (e.age > 8 && e.age < 36 && e.age % 4 === 0) { const i = fx.parts.add(FRONT, GLINT, e.x + fx.range(-80, 80) * e.size, e.y + fx.range(-50, 90) * e.size, 0, 1.2, fx.range(10, 20) * e.size, fx.range(12, 22), e.c[0]); fx.parts.edge(i, 1); fx.parts.rot[i] = 0; fx.parts.vr[i] = 0; }
  },
  draw(pen, e) {
    const { t, life, len: R, c, seed } = e, p = span(t, 0, 16), pop = 1 - inCubic(p);
    // ring and crescents
    const q = span(t, 1, 22);
    if (q > 0 && q < 1) { pen.begin(); pen.brokenRing(0, 0, lerp(R * 0.5, R * 1.3, outQuint(q)), 24 * (1 - q) ** 1.3, 5, seed % 360, seed, q * 0.9); pen.edge(2.4 * (1 - q)); pen.fill(c[2]); }
    if (p < 1) {
      pen.begin(); pen.burst(0, 0, 12, R * (t < 1.5 ? 1.1 : 0.96) * pop, R * 0.4 * pop, seed, t * 2); pen.edge(3.2 * pop); pen.fill(c[t < 1.4 ? 0 : 2]);
      pen.begin(); pen.burst(0, 0, 12, R * 0.74 * pop, R * 0.33 * pop, seed + 4, 15 - t * 2); pen.fill(c[1]);
      pen.begin(); pen.burst(0, 0, 10, R * 0.5 * pop, R * 0.22 * pop, seed + 7, t * 3); pen.fill(c[0]);
    }
    // Falling streamers: each is a tapered arc whose tail follows its head.
    const s = span(t, 2, life);
    if (s <= 0 || s >= 1) return;
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 11; i++) {
        const deg = i * 360 / 11 + 8 * rnd2(seed, i), a = deg * RAD, v = R * (1.15 + 0.4 * rnd(seed, i + 20)), die = 0.72 + 0.28 * rnd(seed, i + 30), h = min(1, s / die), g = max0(h - 0.2 - 0.1 * rnd(seed, i));
        if (h >= 1) continue;
        const x1 = cos(a) * v * outCubic(h), y1 = sin(a) * v * outCubic(h) + R * 1.5 * h * h, x0 = cos(a) * v * outCubic(g), y0 = sin(a) * v * outCubic(g) + R * 1.5 * g * g, m = (h + g) / 2, xm = cos(a) * v * outCubic(m), ym = sin(a) * v * outCubic(m) + R * 1.5 * m * m;
        const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, w = 5.5 * (1 - inQuad(h)) * (pass ? 0.5 : 1), nx = dy / l * w, ny = -dx / l * w;
        // a comet: needle tail, round shoulder, pointed nose
        pen.m(x0, y0); pen.via(xm + nx * 0.55, ym + ny * 0.55, x1 + nx * 1.5, y1 + ny * 1.5); pen.l(x1 + dx / l * w * 3.2, y1 + dy / l * w * 3.2); pen.l(x1 - nx * 1.5, y1 - ny * 1.5); pen.via(xm - nx * 0.55, ym - ny * 0.55, x0, y0); pen.z();
      }
      if (!pass) pen.edge(1.6); pen.fill(c[pass ? 0 : 2]);
    }
  },
};
const max0 = v => (v > 0 ? v : 0);
