// Echoes, throws, arrows and the three gadgets. Event payloads are described in src/sim/events.js and the header of src/sim/items.js.
import { BEHIND, DROP, EMBER, FRONT, GLINT, PETAL, SHARD, THORN, TRI } from './particles.js';
import { INK, PAPER, THEMES, accentOf } from './palette.js';
import { RAD, SHEET, bump, cos, inCubic, inQuad, lerp, max, min, outBack, outCubic, outQuad, outQuint, rnd, rnd2, sin, span } from './pen.js';
import { RING, fling, smoke } from './basics.js';
import { STREAKS } from './movement.js';

const GADGET_COLORS = { bomb: THEMES.fire, orb: THEMES.bramble, mine: THEMES.bloom };
const colorsOf = (kind, what) => (kind === 'gadget' ? GADGET_COLORS[what] ?? THEMES.echo : THEMES.echo);

const ring = (fx, x, y, r0, r1, w, squash, c, life, parts = 4, layer = BEHIND) => {
  const e = fx.play(RING, x, y);
  e.a = r0; e.b = r1; e.g = w; e.h = squash; e.c = c; e.life = life; e.n = parts; e.len = 1.6; e.layer = layer;
  return e;
};
const sparkle = (fx, x, y, n, reach, size, c, life = 22, wait = 0) => {
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const i = fx.parts.add(FRONT, GLINT, x + fx.range(-reach, reach), y + fx.range(-reach, reach), 0, -fx.range(0.2, 0.9), size * fx.range(0.6, 1.3), life * fx.range(0.7, 1.2), c[j & 1]);
    fx.parts.rot[i] = 0; fx.parts.vr[i] = 0; fx.parts.drag[i] = 1; fx.parts.edge(i, 1); fx.parts.wait(i, wait + j);
  }
};

// ── Drops ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A shaft of light cut from the sky to the place where the drop will land: the telegraph of a spawn. len: height, a: half width. */
const BEACON = {
  name: 'beacon', life: 46, layer: 'behind',
  draw(pen, e) {
    const { t, k, c, len: L, a: W } = e, down = outCubic(span(t, 0, 9)), shut = (1 - k) ** 1.5, w = W * (0.35 + 0.65 * bump(min(1, k * 1.4), 0.2)) * shut, top = L * inQuad(span(t, 20, e.life)), low = L * down;
    if (low - top < 10) return;
    for (let pass = 0; pass < 3; pass++) {
      const g = SHEET[pass];
      pen.begin(); pen.m(-w * g * 0.4, top); pen.l(w * g * 0.4, top); pen.l(w * g, low - 16); pen.l(0, low); pen.l(-w * g, low - 16); pen.z();
      pen.fill(c[2 - pass], pass ? 0.9 : 0.75);
    }
    // two thin side strips that slide down
    pen.begin();
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, p = span(t, 3 + i * 3, 26 + i * 3); pen.shard(s * (W * 1.35 + 5), lerp(0, L * 0.7, inQuad(p)), 90, L * 0.4 * bump(p, 0.4), 4.5 * shut, 0.5); }
    pen.fill(c[1]);
    if (t > 7 && t < 24) { const p = span(t, 7, 24), r = lerp(12, 62, outQuint(p)); pen.begin(); pen.brokenRing(0, low, r, 11 * (1 - p), 3, 40, e.seed, p, 0.24); pen.edge(1.6 * (1 - p)); pen.fill(c[1]); }
  },
};
/** The sky opens: a star with a sliver of a ring. */
const OPENING = {
  name: 'opening', life: 24, layer: 'behind',
  draw(pen, e) {
    const { t, k, c, seed } = e, p = span(t, 0, 16);
    if (p < 1) {
      pen.begin(); pen.glint(0, 0, 78 * (1 - inCubic(p)), 0, 0.13); pen.edge(2.2 * (1 - p)); pen.fill(c[1]);
      pen.begin(); pen.glint(0, 0, 48 * (1 - inCubic(p)), 45, 0.18); pen.fill(c[0]);
    }
    const w = 13 * (1 - k) ** 1.4;
    if (w > 0.5) { pen.begin(); pen.brokenRing(0, 0, lerp(18, 74, outQuint(k)), w, 5, seed % 360, seed, k); pen.edge(1.8 * (1 - k)); pen.fill(c[2]); }
  },
};

export function onSpawn(fx, ev) {
  const c = colorsOf(ev.kind, ev.what), floor = fx.floorAt(ev.x, ev.y), o = fx.play(OPENING, ev.x, ev.y);
  o.c = c;
  if (floor < 1e5) { const b = fx.play(BEACON, ev.x, ev.y); b.c = c; b.len = floor - ev.y; b.a = 17; }
  sparkle(fx, ev.x, ev.y, 6, 46, 17, c, 30, 2);
}

export function onItemLand(fx, ev) {
  const c = colorsOf(ev.kind, ev.what), y = fx.floorAt(ev.x, ev.y - 4), at = y < 1e5 ? y : ev.y + 14;
  ring(fx, ev.x, at - 1, 14, 88, 16, 0.24, c, 18, 4);
  ring(fx, ev.x, at - 1, 6, 46, 9, 0.24, c, 13, 3);
  for (let j = 0, n = fx.many(4); j < n; j++) smoke(fx, BEHIND, ev.x + (j & 1 ? 12 : -12), at - 5, (j & 1 ? 1 : -1) * fx.range(1.5, 4.5), -fx.range(0.3, 1.4), fx.range(6, 10), fx.range(15, 23), fx.surfaceTones(fx.platformAt(ev.x, ev.y)?.surface));
  sparkle(fx, ev.x, at - 18, 4, 26, 14, c, 20);
}

export function onItemEnd(fx, ev) {
  if (ev.reason !== 'expire') return;
  const c = colorsOf(ev.kind, ev.what);
  ring(fx, ev.x, ev.y, 40, 10, 9, 1, c, 14, 5);
  for (let j = 0, n = fx.many(6); j < n; j++) {
    const i = fling(fx, BEHIND, EMBER, ev.x, ev.y, j * 60 + fx.range(-20, 20), fx.range(1.5, 4), fx.range(4, 8), fx.range(16, 28), c[1 + (j & 1)]);
    fx.parts.grav[i] = -0.08;
  }
}

// ── Hands ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Something settles into a hand: light folds inward, then a star. n: 1 = a catch out of the air, with a hard cross flash. */
const GRAB = {
  name: 'grab', life: 18, layer: 'front',
  draw(pen, e) {
    const { t, k, c, c2, seed, n: caught } = e, R = caught ? 72 : 50, p = span(t, caught ? 0 : 2, caught ? 13 : 15);
    const q = span(t, 0, 7);
    if (q < 1) {
      pen.begin();
      for (let i = 0; i < 8; i++) { const deg = i * 45 + 14 * rnd2(seed, i), a = deg * RAD, r = R * (1.7 - 1.35 * outQuad(q)); pen.shard(cos(a) * (r + 30 * (1 - q)), sin(a) * (r + 30 * (1 - q)), deg + 180, 34 * (1 - q) + 8, 5 * (1 - q * 0.5), 0.3); }
      pen.edge(1.4); pen.fill(c2[1]);
    }
    if (p > 0 && p < 1 || caught) {
      const r = R * (1 - inCubic(p));
      pen.begin(); pen.glint(0, 0, r * 1.25, caught ? 0 : 20, caught ? 0.15 : 0.2); pen.edge(2.2 * (1 - p)); pen.fill(c[1]);
      pen.begin(); pen.glint(0, 0, r * 0.8, caught ? 45 : 65, 0.2); pen.fill(c[0]);
    }
    const w = (caught ? 18 : 12) * (1 - k) ** 1.4;
    if (w > 0.5 && t > 0.8) { pen.begin(); pen.brokenRing(0, 0, lerp(R * 0.5, R * 1.3, outQuint(k)), w, 4, seed % 360, seed, k); pen.edge(2 * (1 - k)); pen.fill(c2[2]); }
  },
};

/** Where a fighter's hand is, with a fallback at chest height. Writes into fx.out. */
function hand(fx, id, x, y) {
  const view = fx.views?.[id], out = fx.out;
  out.x = x; out.y = y;
  if (view?.point) view.point('handN', 1, out);
  return out;
}

export function onPickup(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, p = hand(fx, ev.id, f ? f.x + f.face * 20 : ev.x, f ? f.y - 70 : ev.y), e = fx.play(GRAB, p.x, p.y);
  e.c = colorsOf(ev.kind, ev.what); e.c2 = accentOf(f); e.n = ev.caught ? 1 : 0;
  if (f) { e.follow = ev.id; e.ox = p.x - f.x; e.oy = p.y - f.y; }
  if (!ev.caught) { sparkle(fx, ev.x, ev.y, 4, 22, 12, e.c, 18); return; }
  fx.shake(4);
  for (let j = 0, n = fx.many(6); j < n; j++) {
    const i = fling(fx, FRONT, SHARD, p.x, p.y, j * 60 + fx.range(-14, 14), fx.range(9, 14), fx.range(14, 22), fx.range(10, 15), e.c[1]);
    fx.parts.drag[i] = 0.84; fx.parts.facet(i, e.c[2]); fx.parts.edge(i, 1.3); fx.parts.wait(i, 3);
  }
}

export function onThrow(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, acc = accentOf(f), angle = Math.atan2(ev.dy, ev.dx) / RAD;
  const s = fx.play(STREAKS, ev.x - ev.dx * 30, ev.y - ev.dy * 30, 1, angle);
  s.n = 7; s.len = 150; s.a = 26; s.b = 6.5; s.c = acc; s.h = 1; s.life = 14; s.layer = FRONT;
  const e = fx.play(SNAP, ev.x, ev.y, 1, angle);
  e.c = acc;
}
/** The flick of a throw: a sickle that opens in the direction of flight. */
const SNAP = {
  name: 'snap', life: 13, layer: 'front',
  draw(pen, e) {
    const { k, c } = e, p = outQuint(k), w = 17 * (1 - k) ** 1.2;
    pen.at(e.X, e.Y, e.angle);
    pen.begin(); pen.crescent(-30 + 34 * p, 0, 24 + 22 * p, 0, 72 - 24 * k, w); pen.edge(2 * (1 - k)); pen.fill(c[2]);
    pen.begin(); pen.crescent(-30 + 34 * p, 0, 23.5 + 22 * p, 4, 56 - 20 * k, w * 0.45); pen.fill(c[0]);
  },
};

// ── Arrows and things in flight ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function onProjectile(fx, ev, m) {
  const acc = accentOf(m?.fighters?.[ev.owner]), angle = Math.atan2(ev.vy, ev.vx) / RAD, e = fx.play(SNAP, ev.x, ev.y, 1, angle);
  e.c = acc; e.life = 11;
  const s = fx.play(STREAKS, ev.x, ev.y, 1, angle);
  s.n = 4; s.len = 92; s.a = 11; s.b = 4.5; s.c = acc; s.life = 10; s.h = 1;
}

export function onProjectileEnd(fx, ev, m) {
  if (ev.reason === 'hit') return;                 // the impact says it all
  const acc = accentOf(m?.fighters?.[ev.owner]);
  if (ev.reason === 'expire') { sparkle(fx, ev.x, ev.y, 2, 8, 11, acc, 14); return; }
  const back = Math.atan2(-ev.vy, -ev.vx) / RAD, e = fx.play(CLINK, ev.x, ev.y, 1, back);
  e.c = acc;
  for (let j = 0, n = fx.many(5); j < n; j++) {
    const i = fling(fx, FRONT, j & 1 ? SHARD : TRI, ev.x, ev.y, back + fx.range(-60, 60), fx.range(4, 10), fx.range(6, 12), fx.range(13, 22), PAPER);
    fx.parts.grav[i] = 0.5; fx.parts.facet(i, acc[2]); fx.parts.edge(i, 1); fx.parts.floor[i] = fx.floorAt(ev.x, ev.y);
  }
}
/** A point strikes stone. */
const CLINK = {
  name: 'clink', life: 11, layer: 'front',
  draw(pen, e) {
    const { k, c, seed } = e, r = 27 * (1 - inQuad(k));
    pen.at(e.X, e.Y, e.angle);
    pen.begin(); pen.burst(0, 0, 7, r * 1.3, r * 0.42, seed, 0, 0.5); pen.edge(2 * (1 - k)); pen.fill(c[1]);
    pen.begin(); pen.burst(0, 0, 6, r * 0.8, r * 0.28, seed + 1, 0, 0.5); pen.fill(c[0]);
  },
};

/** Once per simulation tick: lines behind arrows and thrown things. */
export function watch(fx, m) {
  for (let j = 0; j < (m.projectiles?.length ?? 0); j++) {
    const a = m.projectiles[j];
    if (!a.dead && !a.stuck) wake(fx, m, a, a.owner, 4, j);
  }
  for (let j = 0; j < (m.items?.length ?? 0); j++) {
    const it = m.items[j];
    if (it.state === 'fly' && !it.dead && it.vx * it.vx + it.vy * it.vy > 60) wake(fx, m, it, it.owner, it.kind === 'gadget' ? 6 : 9, j);
  }
}
/** One long sliver per tick, alternately above and below the path, so that they read as two clean lines. */
function wake(fx, m, o, owner, w, j) {
  const acc = owner >= 0 ? accentOf(m.fighters[owner]) : THEMES.echo, l = Math.sqrt(o.vx * o.vx + o.vy * o.vy) || 1, side = (m.tick + j) & 1 ? 1 : -1, p = fx.parts;
  const i = p.add(BEHIND, SHARD, o.x - o.vx * 1.5 - o.vy / l * w * side, o.y - o.vy * 1.5 + o.vx / l * w * side, o.vx * 0.1, o.vy * 0.1, 11, 12, acc[side > 0 ? 1 : 2]);
  p.rot[i] = Math.atan2(o.vy, o.vx) / RAD; p.vr[i] = 0; p.len[i] = l * 0.3;
}

// ── Gadgets ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A splat with fat round fingers. `sag` lets the lower ones run down. 6 vertices per finger.
 */
function splat(pen, r, n, seed, sag, thin) {
  const step = 2 * Math.PI / n;
  for (let i = 0; i <= n; i++) {
    const a = step * i, g = r * (0.5 + 0.14 * rnd(seed, i % n)) * thin, x = cos(a) * g, y = sin(a) * g;
    if (!i) { pen.m(x, y); continue; }
    const am = a - step / 2 + 0.1 * rnd2(seed, i + 20), long = rnd(seed, i + 40), down = max(0, sin(am)), reach = r * (0.74 + 0.46 * long * long) * thin + down * sag * (0.4 + long), b = step * (0.2 + 0.1 * long), px = cos(a - step) * g, py = sin(a - step) * g;
    const x0 = cos(am - b) * reach * 0.94, y0 = sin(am - b) * reach * 0.94, x1 = cos(am + b) * reach * 0.94, y1 = sin(am + b) * reach * 0.94;
    pen.q((px + x0) * 0.42, (py + y0) * 0.42, x0, y0);
    pen.q(cos(am) * reach * 1.3, sin(am) * reach * 1.3, x1, y1);
    pen.q((x + x1) * 0.42, (y + y1) * 0.42, x, y);
  }
  pen.z();
}

/** The Tar Bomb goes off: fire for three frames, then a black flower of tar that sags and lets go. a: radius. */
const TARBURST = {
  name: 'tarburst', life: 46, layer: 'front',
  draw(pen, e) {
    const { t, life, a: R, seed } = e, F = THEMES.fire, C = THEMES.tar, p = span(t, 0, 11);
    if (p < 1) {
      const r = R * (1.12 + 0.5 * outQuint(p)) * (1 - inCubic(p) * 0.9);
      pen.begin(); pen.crown(0, 0, 13, r * 1.12, r * 0.72, seed, t * 2); pen.edge(4 * (1 - p)); pen.fill(F[t < 1.5 ? 0 : 2]);
      pen.begin(); pen.burst(0, 0, 12, r * 0.96, r * 0.6, seed + 3, -t * 2); pen.fill(F[t < 1.5 ? 0 : 1]);
    }
    const q = span(t, 2, 24);
    if (q > 0 && q < 1) { pen.begin(); pen.brokenRing(0, 0, lerp(R * 0.8, R * 1.9, outQuint(q)), R * 0.26 * (1 - q) ** 1.3, 6, seed % 360, seed, q); pen.edge(2.6 * (1 - q)); pen.fill(F[2]); }
    const g = outBack(span(t, 0.8, 7)), out = span(t, life * 0.46, life), thin = 1 - inQuad(out), sag = 34 * span(t, 9, life);
    if (g <= 0.02 || thin < 0.03) return;
    pen.begin(); splat(pen, R * g, 9, seed, sag, thin); pen.edge(3.4); pen.fill(C[2]);
    pen.begin(); splat(pen, R * 0.8 * g, 9, seed, sag * 0.7, thin); pen.fill(C[1]);
    // wet light on the upper left, as on every glossy thing in the game
    pen.begin();
    for (let i = 0; i < 4; i++) { const a = (-160 + i * 34) * RAD, r = R * (0.5 + 0.12 * rnd(seed, i + 60)) * g * thin; pen.lens(cos(a) * r - 9 * thin, sin(a) * r + 5, cos(a) * r + 9 * thin, sin(a) * r - 5, 4.2 * thin, 3); }
    pen.fill(THEMES.ghost[1]);
    if (t < 9) { pen.begin(); pen.burst(0, 0, 9, R * 0.62 * (1 - t / 9), R * 0.26 * (1 - t / 9), seed + 8, 0); pen.fill(F[0]); }
  },
};

/** A small wet slap where the bomb sticks. */
const SMEARED = {
  name: 'smeared', life: 22, layer: 'front',
  draw(pen, e) {
    const { t, life, seed } = e, g = outBack(span(t, 0, 4)), thin = 1 - inQuad(span(t, life * 0.5, life));
    if (thin < 0.04) return;
    pen.begin(); splat(pen, 34 * g, 8, seed, 12 * e.k, thin); pen.edge(2.4); pen.fill(THEMES.tar[2]);
    pen.begin(); pen.lens(-13 * thin, -6, 3 * thin, -13, 3 * thin, 3); pen.fill(THEMES.ghost[1]);
  },
};

/** Thorns stab out of the Bramble Orb and snap back. */
const BRAMBLES = {
  name: 'brambles', life: 17, layer: 'front',
  draw(pen, e) {
    const { t, k, c, seed } = e, go = outBack(min(1, (t + 1) / 4)) * (1 - inCubic(k)), N = 9;
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < N; i++) { const deg = i * 40 + 12 * rnd2(seed, i) + t * 3, a = deg * RAD, l = (30 + 26 * rnd(seed, i + 9)) * go; pen.thorn(cos(a) * 13, sin(a) * 13, deg, l * (pass ? 0.7 : 1), 9 * go * (pass ? 0.5 : 1), 0.32); }
      if (!pass) pen.edge(2.4); pen.fill(c[pass ? 1 : 2]);
    }
    const p = span(t, 0, 9);
    if (p < 1) { pen.begin(); pen.burst(0, 0, 8, 34 * (1 - inQuad(p)), 13 * (1 - p), seed + 2); pen.fill(c[0]); }
    const w = 13 * (1 - k) ** 1.4;
    pen.begin(); pen.brokenRing(0, 0, lerp(22, 78, outQuint(k)), w, 4, seed % 360, seed, k); pen.edge(1.8 * (1 - k)); pen.fill(c[3]);
  },
};

/** One petal: broad shoulder, pointed tip, standing on (0, 0) and leaning by `deg`. */
function petal(pen, deg, l, w, pass) {
  const r = deg * RAD, c = cos(r), s = sin(r), n = w * (pass ? 0.174 : 0.3), b = n * 5.83, wl = l * (pass ? 0.86 : 1), h = wl * 0.5;
  pen.m(s * n, -c * n);
  pen.q(c * h + s * b, s * h - c * b, c * wl, s * wl);
  pen.q(c * h - s * b, s * h + c * b, -s * n, c * n);
  pen.z();
}

/** The Snapbloom shuts: petals slam together overhead, shiver, and fall apart. Origin on the ground. a: reach. */
const BLOOM = {
  name: 'bloom', life: 44, layer: 'front',
  draw(pen, e) {
    const { t, life, c, a: R, seed } = e, shut = outBack(span(t, -0.6, 4)), open = outCubic(span(t, life * 0.34, life * 0.75)), out = span(t, life * 0.55, life), l = R * 1.55 * (1 - inQuad(out)), shiver = t > 4 && t < 13 ? 2.4 * sin(t * 2.6) * (1 - (t - 4) / 9) : 0;
    if (l > 3) for (let row = 1; row >= 0; row--) for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < (row ? 3 : 4); i++) {
        // The outer row starts flat on the floor, meets over the prey, then droops again.
        const u = row ? i - 1 : (i - 1.5) / 1.5, lean = lerp(u * 84, u * (row ? 13 : 21), shut) + u * 62 * open + shiver;
        petal(pen, -90 + lean, l * (row ? 1 : 0.86) * (1 - 0.1 * Math.abs(u)), R * 0.19 * (1 - out * 0.6), pass);
      }
      if (!pass) pen.edge(2.8); pen.fill(c[pass ? 1 : row ? 3 : 2]);
    }
    const p = span(t, 2.5, 13);
    if (p > 0 && p < 1) {
      const r = R * 0.9 * (1 - inCubic(p)), y = -R * 1.28;
      pen.begin(); pen.burst(0, y, 10, r * 1.15, r * 0.4, seed, -90, 0.8); pen.edge(2.6 * (1 - p)); pen.fill(c[t < 4.5 ? 0 : 1]);
      pen.begin(); pen.burst(0, y, 8, r * 0.7, r * 0.28, seed + 2, -90, 0.8); pen.fill(c[0]);
    }
    const q = span(t, 1, 16);
    if (q > 0 && q < 1) { pen.begin(); for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; pen.shard(u * 30, -R * 1.5 - 150 * inQuad(q), -90 + u * 6, (130 - 40 * Math.abs(u)) * (1 - q) * outCubic(min(1, q * 4)), 6 * (1 - q), 0.6); } pen.edge(1.6 * (1 - q)); pen.fill(c[0]); }
  },
};

export function onGadget(fx, ev) {
  const { what, phase, x, y } = ev, c = GADGET_COLORS[what] ?? THEMES.echo;
  if (phase === 'tick') { ring(fx, x, y, 8, 34, 8, 1, THEMES.fire, 10, 3, FRONT); return; }
  if (phase === 'arm') { ring(fx, x, y + 8, 14, (ev.r || 70) * 0.9, 12, 0.26, c, 20, 5); sparkle(fx, x, y - 10, 4, 20, 13, c, 20); return; }
  if (phase === 'trigger') { ring(fx, x, y + 8, (ev.r || 70) * 1.1, 16, 13, 0.26, c, 9, 5); return; }
  if (phase === 'stick') {
    if (what === 'bomb') { fx.play(SMEARED, x, y); return; }
    ring(fx, x, y + 8, 8, 44, 9, 0.26, c, 13, 3);
    for (let j = 0, n = fx.many(4); j < n; j++) smoke(fx, BEHIND, x + (j & 1 ? 8 : -8), y + 4, (j & 1 ? 1 : -1) * fx.range(1, 3), -fx.range(0.3, 1.2), fx.range(5, 8), fx.range(13, 20), fx.surfaceTones(fx.platformAt(x, y)?.surface));
    return;
  }
  if (phase === 'bounce') {
    if (what === 'orb') { const e = fx.play(BRAMBLES, x, y); e.c = c; }
    for (let j = 0, n = fx.many(5); j < n; j++) {
      const i = fling(fx, FRONT, j & 1 ? PETAL : THORN, x, y, fx.range(-170, -10), fx.range(4, 10), fx.range(6, 11), fx.range(16, 28), c[1 + (j & 1)]);
      fx.parts.grav[i] = 0.4; fx.parts.drag[i] = 0.95; fx.parts.edge(i, 1.1);
    }
    return;
  }
  if (phase !== 'explode') return;
  if (what === 'mine') {
    const floor = fx.floorAt(x, y - 4), e = fx.play(BLOOM, x, floor < 1e5 ? floor : y);
    e.c = c; e.a = ev.r || 70;
    fx.shake(10, 0, -1);
    for (let j = 0, n = fx.many(12); j < n; j++) {
      const i = fling(fx, FRONT, PETAL, x + fx.range(-30, 30), y - fx.range(40, 110), -90 + fx.range(-70, 70), fx.range(5, 14), fx.range(8, 14), fx.range(40, 70), c[1 + (j & 1)]);
      fx.parts.grav[i] = 0.16; fx.parts.drag[i] = 0.93; fx.parts.facet(i, c[j & 1 ? 1 : 0]); fx.parts.edge(i, 1.2); fx.parts.wait(i, 3); fx.parts.vr[i] = fx.range(-9, 9);
    }
    return;
  }
  const r = ev.r || 90, e = fx.play(TARBURST, x, y), floor = fx.floorAt(x, y);
  e.a = r;
  fx.shake(17);
  for (let j = 0, n = fx.many(13); j < n; j++) {
    // Drops of tar fly far, land flat and stay for a while.
    const i = fling(fx, j % 3 ? FRONT : BEHIND, DROP, x, y, j * 27.7 + fx.range(-12, 12), fx.range(8, 21), fx.range(6, 14), fx.range(34, 62), INK);
    fx.parts.grav[i] = 0.62; fx.parts.drag[i] = 0.965; fx.parts.floor[i] = floor; fx.parts.wait(i, 1);
  }
  for (let j = 0, n = fx.many(8); j < n; j++) {
    const i = fling(fx, FRONT, SHARD, x, y, j * 45 + fx.range(-14, 14), fx.range(15, 26), fx.range(18, 34), fx.range(12, 20), THEMES.fire[1]);
    fx.parts.drag[i] = 0.85; fx.parts.facet(i, THEMES.fire[2]); fx.parts.edge(i, 1.5);
  }
}
