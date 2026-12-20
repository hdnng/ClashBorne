// Water: cut like a woodblock print. Dark body, bright stripes that follow the flow, cream foam with scalloped edges.
import { BEHIND, DROP, FRONT } from '../particles.js';
import { RAD, TONE_SOFT, bump, cos, inCubic, inQuad, lerp, max, min, outBack, outCubic, outQuint, rnd, rnd2, sin, span } from '../pen.js';
import { fling } from '../basics.js';

const FOAM = '#FFF9EA';

/** Drops thrown from a point. They fall, and burst on the floor by bouncing once. */
function drops(fx, e, x, y, aim, spread, n, speed, size) {
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const i = fling(fx, j % 4 ? FRONT : BEHIND, DROP, x + fx.range(-10, 10) * e.size, y, aim + (fx.rand() - 0.5) * spread, speed * fx.range(0.5, 1.15) * e.size, size * fx.range(0.6, 1.25) * e.size, fx.range(22, 38), j % 3 === 0 ? FOAM : e.c[1 + (j & 1)]);
    fx.parts.grav[i] = 0.55; fx.parts.drag[i] = 0.98;
    if (j % 3 === 0) fx.parts.edge(i, 1.3, e.c[3]);
  }
}

/** A cluster of foam scallops between two points. Adds `n` overlapping discs to the path. */
function foam(pen, x0, y0, x1, y1, n, r, seed, t) {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0.5, h = rnd(seed, i);
    pen.puff(lerp(x0, x1, u) + 3 * rnd2(seed, i + 20), lerp(y0, y1, u) + r * 0.3 * rnd2(seed, i + 9), r * (0.62 + 0.55 * h) * (1 + 0.1 * sin(t * 0.6 + i * 2)), 360 * h, 0);
  }
}

/**
 * A crown of water fingers on a line of half width `half` at height y. Each hooks outward and carries a drop at its tip.
 * `fan`: degrees between the middle and the outermost finger. Pass 1 draws the lit inner part of the same fingers.
 */
function fingers(pen, y, half, len, w, n, fan, seed, pass) {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1, h = rnd(seed, i), l = len * (0.6 + 0.6 * h) * (1.12 - 0.34 * u * u), deg = -90 + u * fan + 7 * rnd2(seed, i + 7), hook = u * 0.72, g = pass ? 0.5 : 1, a = deg * RAD;
    if (l < 3) continue;
    pen.thorn(u * half, y, deg, l * (pass ? 0.74 : 1), w * g, hook);
    if (pass) continue;
    // the drop that is about to leave, at the bent tip
    const tx = u * half + cos(a) * l - sin(a) * hook * l, ty = y + sin(a) * l + cos(a) * hook * l, r = w * (0.3 + 0.22 * h);
    pen.disc(tx, ty, r);
  }
}

/** A spinning column of water that lifts everything. Origin on the ground, `len` tall. */
export const waterSpout = {
  name: 'waterSpout', life: 42, len: 250, layer: 'front', colors: 'water',
  start(e, fx) { drops(fx, e, e.x, e.y - 6, -90, 130, 9, 12, 6.5); },
  update(e, fx) {
    if (e.age === 7) drops(fx, e, e.x, e.y - e.len * e.size, -90, 190, 9, 9, 7.5);
    if (e.age > 8 && e.age < e.life * 0.75 && e.age % 4 === 0) drops(fx, e, e.x, e.y - e.len * e.size * 0.96, -90, 200, 2, 7, 6);
  },
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, up = outQuint(span(t, 0, 8)), out = span(t, life * 0.6, life), top = L * (0.3 + 0.7 * up) * (1 - 0.35 * inQuad(out)), base = top * 0.96 * inCubic(out), W = 35 * (1 - out) ** 0.9 * (t < 2 ? 1.3 : 1);
    if (top - base < 8 || W < 1) return;
    // The torrent sways like a rope and swells where a surge climbs through it; it is wide at the foot and opens again at the top.
    for (let pass = 0; pass < 2; pass++) {
      const g = pass ? 0.7 : 1, N = 6;
      pen.begin();
      pen.m(middle(0, t, W) - flank(0, t, W, seed) * g, -base);
      for (let i = 0; i < N; i++) { const a = (i + 0.5) / N, b = (i + 1) / N; pen.via(middle(a, t, W) - flank(a, t, W, seed) * g, -lerp(base, top, a), middle(b, t, W) - flank(b, t, W, seed) * g, -lerp(base, top, b)); }
      pen.q(middle(1, t, W), -top - W * 0.4, middle(1, t, W) + flank(1, t, W, seed + 3) * g, -top);
      for (let i = N; i > 0; i--) { const a = (i - 0.5) / N, b = (i - 1) / N; pen.via(middle(a, t, W) + flank(a, t, W, seed + 3) * g, -lerp(base, top, a), middle(b, t, W) + flank(b, t, W, seed + 3) * g, -lerp(base, top, b)); }
      pen.q(0, -base + 8 + min(base, 130 * out) * g, middle(0, t, W) - flank(0, t, W, seed) * g, -base); pen.z();
      if (!pass) pen.edge(3 * (1 - out * 0.6)); pen.fill(c[pass ? 2 : 3]);
    }
    // long streaks race upward through it
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 6; i++) {
        const p = (i * 0.37 + t * 0.05 * (1 + 0.5 * rnd(seed, i))) % 1, a = max(0.02, p * 1.3 - 0.32), b = min(0.98, p * 1.3), lane = LANES[i];
        if (b - a < 0.06 || pass && i % 2) continue;
        const xa = middle(a, t, W) + lane * flank(a, t, W, seed), xb = middle(b, t, W) + lane * flank(b, t, W, seed);
        pen.lens(xa, -lerp(base, top, a), xb, -lerp(base, top, b), W * (pass ? 0.05 : 0.14) * (1 - out), 5 * sin(t * 0.4 + i), 0.6);
      }
      pen.fill(pass ? FOAM : c[1]);
    }
    // ribbons of foam wrap around the front and stick out on both sides: that is what spins
    pen.begin();
    for (let i = 0; i < 3; i++) {
      const u = (i / 3 + t * 0.028) % 1, g = bump(u, 0.45) * (1 - out), r = flank(u, t, W, seed) * 1.42 + 5;
      if (g > 0.08) pen.crescent(middle(u, t, W), -lerp(base, top, u) - r * 0.2, r, 90 + 9 * sin(t * 0.3 + i * 2), 92, 17 * g, 0.38);
    }
    pen.edge(2, c[3]); pen.fill(FOAM);
    // Crown: the water opens at the top and hooks over on both sides.
    const open = outBack(span(t, 3, 10)) * (1 - out);
    if (open > 0.05) {
      pen.put(e.X + e.face * middle(1, t, W) * e.size, e.Y, e.face * e.size, e.size);
      for (let pass = 0; pass < 2; pass++) { pen.begin(); fingers(pen, -top + 10, W * 0.75, 64 * open, 15 * open, 6, 74, seed + 40, pass); if (!pass) pen.edge(2.6); pen.fill(pass ? FOAM : c[1]); }
      pen.put(e.X, e.Y, e.face * e.size, e.size);
    }
    const boil = (0.4 + 0.6 * outBack(span(t, 0, 6))) * (1 - out);
    pen.begin(); foam(pen, -W * 1.7, -4, W * 1.7, -4, 6, 16 * boil, seed + Math.floor(t / 5), t); pen.edge(2.2 * boil, c[3]); pen.fill(FOAM);
  },
};
/** Where the rising streaks of the spout run, -1..1 across it. */
const LANES = [-0.6, 0.5, -0.1, 0.72, -0.34, 0.2];
/** Centre line and half width of the spout at height u. */
const middle = (u, t, W) => W * 0.34 * u * sin(u * 6.5 - t * 0.42);
const flank = (u, t, W, seed) => W * (0.66 + 0.5 * (1 - u) ** 3 + 0.4 * u ** 4 + 0.17 * sin(u * 10 - t * 0.75 + seed));

/** Height, offset and length of the three sheets of a swell. */
const SWELL_H = [1, 0.8, 0.55], SWELL_X = [0, -9, -20], SWELL_L = [1, 0.9, 0.74];

/** A breaking wave that rolls along +x. Origin on the ground under the crest; the swell reaches `len` behind it. */
export const wave = {
  name: 'wave', life: 36, len: 190, layer: 'front', colors: 'water',
  update(e, fx) {
    if (e.age > e.life * 0.7 || e.age % 2) return;
    const i = fling(fx, FRONT, DROP, e.x + e.face * fx.range(-30, 30) * e.size, e.y - fx.range(86, 112) * e.size, e.face > 0 ? fx.range(-170, -110) : fx.range(-70, -10), fx.range(4, 9) * e.size, fx.range(4, 8) * e.size, fx.range(18, 30), fx.rand() < 0.5 ? FOAM : e.c[1]);
    fx.parts.grav[i] = 0.5; fx.parts.drag[i] = 0.98;
  },
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, up = outBack(span(t, -1.5, 7)), out = span(t, life * 0.62, life), H = 108 * up * (1 - inQuad(out) * 0.96), lean = 8 * sin(t * 0.35) + 26 * out;
    if (H < 4) return;
    for (let pass = 0; pass < 3; pass++) {
      // The same swell three times, each sheet a little lower and further back: deep water, middle, the bright skin under the lip.
      const g = SWELL_H[pass], h = H * g, dx = SWELL_X[pass], l = L * SWELL_L[pass];
      pen.begin();
      pen.m(-l + dx, 2);
      pen.q(-l * 0.56 + dx, -h * 0.04, -l * 0.31 + dx, -h * 0.46);
      pen.q(-l * 0.16 + dx, -h * 0.94, 6 + dx + lean, -h * 1.02);
      if (pass < 2) {
        pen.q(44 * g + dx + lean, -h * 1.04, 56 * g + dx + lean * 1.3, -h * 0.64);          // the lip hangs over
        pen.q(40 * g + dx + lean, -h * 0.82, 20 * g + dx + lean * 0.7, -h * 0.74);
      } else pen.q(18 + dx + lean, -h * 0.92, 10 + dx + lean * 0.7, -h * 0.74);
      pen.q(-12 * g + dx, -h * 0.56, -4 * g + dx, -h * 0.24);                               // the hollow
      pen.q(4 * g + dx, -h * 0.02, 34 * g + dx, 2);
      pen.z();
      if (!pass) pen.edge(3.2);
      pen.fill(c[TONE_SOFT[pass]]);
    }
    // Stripes follow the back of the swell.
    pen.begin();
    for (let i = 0; i < 3; i++) { const p = (i / 3 + t * 0.05) % 1, s = 0.3 + 0.5 * p; pen.lens(-L * (0.82 - p * 0.1) * s - 26, -H * 0.06 * s, -20 + lean * 0.5 - 10 * i, -H * (0.4 + 0.4 * s), 3.4 * bump(p, 0.5), -H * 0.16); }
    pen.fill(FOAM);
    // Foam claws on the lip, the signature of every drawn wave.
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 6; i++) {
        const u = i / 5, x = lerp(-34, 56, u) + lean * (1 + 0.3 * u), y = -H * (1.03 - 0.36 * u * u * u), l = (17 + 11 * rnd(seed, i + Math.floor(t / 3))) * up * (1 - out), deg = lerp(-118, 78, u);
        pen.puff(x, y, (11 - 2 * u) * (1 - out) * (pass ? 0.6 : 1), i * 70, 0);
        if (!pass) pen.thorn(x, y, deg, l * 1.5, 6.5 * (1 - out), 0.5);
      }
      if (!pass) pen.edge(2.4); pen.fill(pass ? '#FFFFFF' : FOAM);
    }
    pen.begin(); foam(pen, -L * 0.3, 0, 44, -2, 6, 12 * up * (1 - out * 0.8), seed + Math.floor(t / 4), t); pen.edge(2, c[3]); pen.fill(FOAM);
  },
};

/** A crown of water where something heavy went in. Origin on the surface. */
export const splash = {
  name: 'splash', life: 30, len: 105, layer: 'front', colors: 'water',
  start(e, fx) { drops(fx, e, e.x, e.y - 10, -90, 120, 12, 14, 7); },
  draw(pen, e) {
    const { t, k, life, len: L, c, seed } = e, rise = outCubic(span(t, -2.5, 8)), fall = inCubic(span(t, 8, life)), up = rise * (1 - fall);
    // Two crowns: a low wide one behind, a tall one in front. They sink back into the pool.
    pen.begin(); fingers(pen, 2, 52, L * 0.62 * up, 17 * (1 - fall * 0.7), 5, 74, seed + 11, 0); pen.edge(2.6 * (1 - k * 0.5)); pen.fill(c[3]);
    for (let pass = 0; pass < 2; pass++) {
      pen.begin(); fingers(pen, 3, 34, L * up, 21 * (1 - fall * 0.7), 5, 50, seed, pass);
      if (!pass) { pen.m(-64 * rise, 3); pen.q(-30, -46 * up, 0, -44 * up); pen.q(30, -46 * up, 64 * rise, 3); pen.z(); pen.edge(2.8 * (1 - k * 0.5)); }
      pen.fill(c[pass ? 1 : 2]);
    }
    pen.begin(); pen.lens(-40, -7, 36, -16 * up - 4, 4.5 * up, 12 * up); pen.fill(FOAM);
    // the ring that runs outward on the surface
    const r = lerp(26, 128, outQuint(k)), w = 15 * (1 - k) ** 1.2;
    pen.begin(); pen.crescent(0, 0, r, 90, 88 - 30 * k, w, 0.2); pen.crescent(0, 0, r, -90, 74 - 30 * k, w * 0.5, 0.2); pen.edge(2 * (1 - k)); pen.fill(FOAM);
    if (t < 12) { const b = outBack(min(1, (t + 1) / 4)) * (1 - t / 12); pen.begin(); foam(pen, -46, -3, 46, -3, 6, 13 * b, seed, t); pen.edge(2, c[3]); pen.fill(FOAM); }
  },
};

/** A phantom anchor that drops from `len` above and bites into the floor. Origin: the point of impact on the ground. */
export const anchor = {
  name: 'anchor', life: 44, len: 300, layer: 'front', colors: 'water',
  update(e, fx) {
    if (e.age !== FALL) return;
    drops(fx, e, e.x, e.y - 6, -90, 150, 14, 13, 7);
    fx.shake(8, 0, 1);
  },
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, p = span(t, 0, FALL), hit = span(t, FALL, FALL + 7), out = span(t, life * 0.62, life), drop = -L * (1 - p * p), sink = 12 * p ** 4, jolt = t > FALL ? 7 * sin((t - FALL) * 1.5) * (1 - hit) : 0;
    const sx = p < 1 ? 0.84 : 1 + 0.2 * bump(hit, 0.3), sy = p < 1 ? 1.22 : 1 - 0.18 * bump(hit, 0.3), y = drop + sink, gone = inQuad(out);
    if (p < 1) {
      // speed lines above the falling iron
      pen.begin(); for (let i = 0; i < 5; i++) pen.shard((i - 2) * 19, y - 108, -90, (90 + 60 * rnd(seed, i)) * p, 4.5, 0.15); pen.fill(c[1]);
    }
    // the chain, link by link, snapping tight
    if (gone < 1) {
      pen.at(e.X, e.Y, 0, e.face, e.size, e.size);
      for (let pass = 0; pass < 2; pass++) {
        pen.begin();
        for (let i = 0; i < 7; i++) { const yy = y - 132 * sy - i * 23, s = (1 - span(out, i * 0.06, 0.5 + i * 0.07)) * (pass ? 0.5 : 1); if (s > 0.04) pen.slab(-(i & 1 ? 3.5 : 8) * s, yy - 12 * s, (i & 1 ? 3.5 : 8) * s, yy + 12 * s, 2 * (i & 1 ? 1 : -1)); }
        if (!pass) pen.edge(2.4, INKISH); pen.fill(pass ? c[1] : c[2]);
      }
    }
    pen.at(e.X, e.Y, jolt, e.face, e.size * sx, e.size * sy);
    for (let pass = 0; pass < 3; pass++) {
      const g = pass === 0 ? 0 : pass === 1 ? 3.4 : 7.2;
      pen.begin(); iron(pen, y, g, gone); if (!pass) pen.edge(4, FOAM); pen.fill(c[TONE_SOFT[pass]]);
      if (pass === 2) break;
    }
    if (t >= FALL) {
      const b = 1 - span(t, FALL, FALL + 16);
      if (b > 0) {
        pen.at(e.X, e.Y, 0, e.face, e.size, e.size);
        for (let pass = 0; pass < 2; pass++) { pen.begin(); for (let i = 0; i < 8; i++) { const u = (i + 0.5) / 4 - 1; pen.thorn(u * 58, 3, -90 + u * 62, (54 + 34 * rnd(seed, i)) * outCubic(min(1, (t - FALL + 1) / 4)) * b * (pass ? 0.6 : 1), 11 * b * (pass ? 0.5 : 1), u * 0.4); } if (!pass) pen.edge(2.4 * b); pen.fill(pass ? FOAM : c[1]); }
        const r = lerp(40, 170, outQuint(1 - b)); pen.begin(); pen.brokenRing(0, 0, r, 17 * b, 4, 30, seed, 1 - b, 0.2); pen.edge(2 * b); pen.fill(FOAM);
      }
    }
  },
};
const FALL = 7, INKISH = '#123A66';

/** Silhouette of the anchor with its crown at y. `g` insets the sheet, `gone` 0..1 eats it from above. */
function iron(pen, y, g, gone) {
  const s = 7.5 - g * 0.72, top = y - 118 * (1 - gone);
  if (s < 0.8 || gone > 0.96) return;
  pen.m(-s, y - 10); pen.l(-s, top + 14); pen.l(s, top + 14); pen.l(s, y - 10); pen.z();                                       // shank
  if (gone < 0.12) { pen.m(-31 + g, top + 23 + g); pen.l(31 - g, top + 23 + g); pen.l(34 - g, top + 34 - g); pen.l(-34 + g, top + 34 - g); pen.z(); }   // stock
  if (gone < 0.06) pen.brokenRing(0, top + 3, 14 - g * 0.4, 9 - g, 1, 0, 3, -0.6);
  // arms and flukes, one sickle with two barbs
  const w = 1 - gone * 0.8;
  pen.crescent(0, y - 46, 54 - g * 0.7, 90, 74 * w, 21 - g * 1.7);
  for (let i = -1; i <= 1; i += 2) { const x = i * 50 * w, yy = y - 34; pen.shard(x + i * 4, yy + 18, -90 + i * 16, (44 - g * 2.4) * w, (13 - g * 1.4) * w, 0.42); }
  pen.shard(0, y - 18, 90, 30 - g * 1.4, 12 - g, 0.3);
}
