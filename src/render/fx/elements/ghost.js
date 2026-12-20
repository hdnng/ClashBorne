// Apparitions. They are cut the other way round: dark bodies with a pale edge, so that they never look solid next to real things.
import { BEHIND, EMBER, FRONT, SHARD } from '../particles.js';
import { SHEET, TONE, bump, inCubic, inQuad, lerp, min, outBack, outCubic, outQuint, rnd, rnd2, sin, span } from '../pen.js';
import { fling, smoke } from '../basics.js';

const BODY = 0.86;       // opacity of a ghost's body: the world shows through a little

/** Wisps that rise off a ghost as it goes. */
function wisps(fx, e, x, y, w, h, n) {
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const i = fx.parts.add(FRONT, j & 1 ? SHARD : EMBER, e.x + (x + fx.range(-w, w)) * e.size, e.y - (y + fx.range(0, h)) * e.size, fx.range(-0.8, 0.8), -fx.range(1.4, 4.2), fx.range(6, 17) * e.size, fx.range(18, 32), e.c[1 + (j % 3 === 0 ? 1 : 0)]);
    fx.parts.drag[i] = 0.98; fx.parts.rot[i] = -90 + fx.range(-14, 14); fx.parts.vr[i] = 0;
  }
}

/** Outline of a bell whose rim rests at y. `g` insets the sheet. */
function bell(pen, y, w, h, g) {
  const a = w - g, t = y - h + g;
  pen.m(-a, y - g * 0.5);
  pen.q(-a * 0.74, y - h * 0.16, -a * 0.66, y - h * 0.44);
  pen.q(-a * 0.6, t + h * 0.06, -a * 0.2, t);
  pen.l(a * 0.2, t);
  pen.q(a * 0.6, t + h * 0.06, a * 0.66, y - h * 0.44);
  pen.q(a * 0.74, y - h * 0.16, a, y - g * 0.5);
  pen.q(0, y + 12 - g, -a, y - g * 0.5);
  pen.z();
}

/** A phantom bell that drops from `len` above, rings once and dissolves in slices. Origin: the point of impact on the ground. */
export const ghostBell = {
  name: 'ghostBell', life: 44, len: 280, layer: 'front', colors: 'ghost',
  update(e, fx) {
    if (e.age === FALL) {
      fx.shake(8, 0, 1);
      for (let j = 0, n = fx.many(8); j < n; j++) smoke(fx, BEHIND, e.x + (j & 1 ? 1 : -1) * fx.range(30, 60) * e.size, e.y - 6, (j & 1 ? 1 : -1) * fx.range(3, 8), -fx.range(0.4, 2), fx.range(9, 16) * e.size, fx.range(18, 28), fx.surfaceTones('stone'));
    }
    if (e.age === Math.round(e.life * 0.62)) wisps(fx, e, 0, 0, 48, 120, 14);
  },
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, p = span(t, 0, FALL), hit = span(t, FALL, FALL + 8), out = span(t, life * 0.6, life), y = -L * (1 - p * p);
    const ring = t > FALL ? sin((t - FALL) * 0.9) * (1 - span(t, FALL, FALL + 22)) : 0, sx = p < 1 ? 0.86 : 1 + 0.2 * bump(hit, 0.3), sy = p < 1 ? 1.2 : 1 - 0.2 * bump(hit, 0.3), w = 57, h = 112;
    if (p < 1) { pen.begin(); for (let i = 0; i < 5; i++) pen.shard((i - 2) * 22, y - 92 + Math.abs(i - 2) * 22, -90, (90 + 70 * rnd(seed, i)) * p, 5, 0.12); pen.fill(c[1]); }
    // sound: sickles that leave on both sides, twice
    if (t >= FALL) for (let k = 0; k < 2; k++) {
      const q = span(t, FALL + k * 6, FALL + 20 + k * 7);
      if (q <= 0 || q >= 1) continue;
      const r = lerp(52, 168 - k * 30, outQuint(q)), b = (22 - k * 8) * (1 - q) ** 1.3;
      pen.begin(); pen.crescent(0, -48, r, 0, 46 - 16 * q, b); pen.crescent(0, -48, r, 180, 46 - 16 * q, b); pen.edge(2 * (1 - q), c[3]); pen.fill(c[k ? 1 : 0]);
    }
    if (out <= 0) {
      pen.at(e.X, e.Y, ring * 7, e.face, e.size * sx, e.size * sy);
      pen.begin(); pen.disc(ring * -22, y + 4, 11); pen.edge(3, c[0]); pen.fill(c[2]);                       // clapper
      pen.begin(); bell(pen, y, w, h, 0); pen.brokenRing(0, y - h - 8, 13, 8, 1, 0, 3, -0.6); pen.edge(3.6, c[0]); pen.fill(c[3], BODY);
      pen.begin(); bell(pen, y, w, h, 8); pen.fill(c[2], BODY);
      // light on its left flank, two engraved bands
      pen.begin(); pen.lens(-w * 0.74, y - h * 0.1, -w * 0.26, y - h * 0.9, 6.5, -16); pen.lens(-w * 0.8, y - 13, w * 0.82, y - 13, 2.6, -5); pen.lens(-w * 0.62, y - h * 0.52, w * 0.62, y - h * 0.52, 2.4, -4); pen.fill(c[1]);
      pen.begin(); pen.lens(-w * 0.64, y - h * 0.2, -w * 0.33, y - h * 0.78, 2.8, -10); pen.fill(c[0]);
      return;
    }
    // Dissolving: horizontal slices slide apart and thin out.
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6, half = w * (u < 0.2 ? 0.95 - u : 0.72 - 0.28 * u * u), q = inQuad(min(1, out * (1 + 0.35 * rnd(seed, i)))), th = h / 6 * (1 - q) * 0.5 * (pass ? 0.55 : 1), dx = (i & 1 ? 1 : -1) * 46 * q, yy = -h * u - 26 * q * u;
        if (th > 0.6) { pen.m(dx - half, yy + th); pen.l(dx - half * 0.94, yy - th); pen.l(dx + half * 0.94, yy - th); pen.l(dx + half, yy + th); pen.z(); }
      }
      if (!pass) pen.edge(2 * (1 - out), c[0]); pen.fill(c[pass ? 2 : 3], BODY);
    }
  },
};
const FALL = 7;

/** One tower: shaft, parapet, needle roof. x: centre, w: half width, h: full height, g: inset. */
function tower(pen, x, w, h, g) {
  const a = w - g, roof = h * 0.42;
  if (a < 1) return;
  pen.m(x - a, 2); pen.l(x - a * 0.82, -roof); pen.l(x - a * 1.3, -roof - 5 + g * 0.4); pen.l(x - a * 1.16, -roof - 15);
  pen.q(x - a * 0.42, -h * 0.66, x, -h + g * 3.4);
  pen.q(x + a * 0.42, -h * 0.66, x + a * 1.16, -roof - 15);
  pen.l(x + a * 1.3, -roof - 5 + g * 0.4); pen.l(x + a * 0.82, -roof); pen.l(x + a, 2); pen.z();
}

/** A spectral steeple that shoots out of the floor. Origin on the ground, `len` tall. */
export const ghostSpire = {
  name: 'ghostSpire', life: 38, len: 265, layer: 'front', colors: 'ghost',
  start(e, fx) {
    for (let j = 0, n = fx.many(8); j < n; j++) {
      const i = fling(fx, FRONT, SHARD, e.x + fx.range(-36, 36) * e.size, e.y - 4, -90 + fx.range(-50, 50), fx.range(6, 14) * e.size, fx.range(10, 20) * e.size, fx.range(16, 28), e.c[1]);
      fx.parts.grav[i] = 0.4; fx.parts.facet(i, e.c[2]); fx.parts.vr[i] = fx.range(-8, 8);
    }
  },
  update(e, fx) { if (e.age === Math.round(e.life * 0.6)) wisps(fx, e, 0, 10, 40, e.len * 0.8, 14); },
  draw(pen, e) {
    const { t, life, len: H, c, seed } = e, up = outBack(span(t, -0.8, 6)), side = outBack(span(t, 1.5, 9)), out = span(t, life * 0.56, life), W = 27;
    // Motion first: three long splinters overtake the tower on its way up.
    if (t < 10) { const p = t / 10; pen.begin(); for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; pen.shard(u * 46, -H * 0.85 * inQuad(p) * (1 - 0.3 * Math.abs(u)), -90 + u * 5, H * (0.9 - 0.34 * Math.abs(u)) * (1 - p), 7 * (1 - p), 0.6); } pen.edge(1.6 * (1 - p), c[3]); pen.fill(c[0]); }
    if (out <= 0) {
      for (let pass = 0; pass < 2; pass++) {
        const g = pass ? 6 : 0;
        pen.begin();
        tower(pen, -36, 13, H * 0.5 * side, g * 0.6); tower(pen, 36, 13, H * 0.56 * side, g * 0.6); tower(pen, 0, W, H * up, g);
        if (!pass) pen.edge(3.4, c[0]); pen.fill(c[pass ? 2 : 3], BODY);
      }
      // a lancet window with light behind it, the lit left edge of every roof
      const k = min(1, up);
      pen.begin(); pen.m(-8, -H * 0.1 * k); pen.l(-8, -H * 0.24 * k); pen.q(-7, -H * 0.31 * k, 0, -H * 0.35 * k); pen.q(7, -H * 0.31 * k, 8, -H * 0.24 * k); pen.l(8, -H * 0.1 * k); pen.z(); pen.fill(c[0]);
      pen.begin(); pen.lens(-W * 0.8, -H * 0.49 * k, -3, -H * 0.93 * k, 3.4, -9); pen.lens(-44, -H * 0.25 * side, -37, -H * 0.46 * side, 2, -4); pen.lens(29, -H * 0.28 * side, 35, -H * 0.52 * side, 2, -4); pen.fill(c[1]);
    } else {
      // It comes apart into upright strips that rise and close.
      for (let pass = 0; pass < 2; pass++) {
        pen.begin();
        for (let i = 0; i < 7; i++) {
          const u = (i - 3) / 3, au = Math.abs(u), q = min(1, out * (1.05 + 0.4 * rnd(seed, i))), tall = H * (au < 0.2 ? 1 : au < 0.5 ? 0.62 : 0.5) * (1 - 0.3 * q), w = 8.5 * (1 - q) ** 1.3 * (pass ? 0.5 : 1);
          if (w > 0.5) pen.shard(u * 44, -H * 0.5 * inQuad(q) * (0.7 + 0.6 * rnd(seed, i + 9)), -90 + 2 * rnd2(seed, i), tall * (1 - 0.5 * q), w, 0.4);
        }
        if (!pass) pen.edge(2 * (1 - out), c[0]); pen.fill(c[pass ? 1 : 2], BODY);
      }
    }
    const b = 1 - span(t, 0, 15);
    if (b > 0) { const r = lerp(34, 118, outQuint(1 - b)); pen.begin(); pen.brokenRing(0, 0, r, 18 * b, 4, 20, seed, 1 - b, 0.2); pen.edge(2 * b, c[3]); pen.fill(c[1]); }
  },
};

/** How far the two echoes of a thrust lie off its line. */
const ECHO = [0, -23, 21];

/** A thrust made of memory: one spectral lance and two echoes behind it. Origin at the hand, aimed along `angle`, `len` long. */
export const ghostThrust = {
  name: 'ghostThrust', life: 18, len: 205, layer: 'front', colors: 'ghost',
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e;
    for (let i = 2; i >= 0; i--) {
      const p = span(t, i * 1.6, life - (2 - i) * 1.4);
      if (p <= 0 && i > 0 || p >= 1) continue;
      const go = outQuint(min(1, (p * life + 1) / 5)), out = span(p, 0.4, 1), reach = L * (1 - i * 0.2) * (0.6 + 0.4 * go), tail = reach * 0.94 * inCubic(out), w = (17 - i * 3.5) * (1 - out) ** 0.8, y = ECHO[i];
      pen.at(e.X, e.Y, e.angle, e.face, e.size, e.size);
      for (let pass = 0; pass < 3; pass++) {
        const g = SHEET[pass];
        pen.begin();
        pen.shard(tail, y, 0, reach - tail, w * g, 0.8);
        // the head: a broad leaf with two barbs, so that it reads as a lance and not as a ray
        if (pass < 2) { const hx = reach - 50 * g, hw = w * 1.25 * g; pen.m(hx - 12, y); pen.l(hx - 22, y - hw * 1.5); pen.q(hx + 22, y - hw * 1.1, reach + 14 * g, y); pen.q(hx + 22, y + hw * 1.1, hx - 22, y + hw * 1.5); pen.z(); }
        if (!pass) pen.edge(2.6 * (1 - out), c[0]); pen.fill(c[TONE[pass]], i ? 0.72 : 0.94);
      }
    }
    const q = span(t, 1, 11);
    if (q > 0 && q < 1) { pen.a *= 0.34; pen.b *= 0.34; pen.begin(); pen.crescent(L * lerp(0.55, 0.95, outCubic(q)) / 0.34, 0, 26 + 40 * outCubic(q), 12, 130 - 60 * q, 15 * (1 - q)); pen.a /= 0.34; pen.b /= 0.34; pen.edge(2 * (1 - q), c[3]); pen.fill(c[1]); }
    if (t < 4) { pen.begin(); pen.glint(L, 0, 44 * (1 - t / 4), 0, 0.16); pen.fill(c[0]); }
  },
};
