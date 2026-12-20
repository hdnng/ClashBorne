// Everything the fighters' bodies stir up: dust, air rings, dodge and dash streaks, charge, halo, the respawn shard, the cooldown arc.
import { ST } from '../../sim/constants.js';
import { T } from '../../data/tuning.js';
import { BEHIND, EMBER, FRONT, GLINT, ROCK, SHARD, SPARK, TRI } from './particles.js';
import { INK, THEMES, accentOf, playerColor, ramp } from './palette.js';
import { RAD, bump, clamp01, cos, inCubic, inQuad, lerp, max, min, outBack, outCubic, outQuad, outQuint, rnd, rnd2, sin, span } from './pen.js';
import { RING, fling, smoke } from './basics.js';

// ── Shared shapes ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A handful of tapering slivers that shoot out along `angle` and are then pulled in from behind.
 * n: count, len: reach, a: half width of the bundle, b: thickness, g: gap between the origin and the nearest start, h: 1 = ink edge.
 */
export const STREAKS = {
  name: 'streaks', life: 14, layer: 'behind',
  draw(pen, e) {
    const { n, len, a, b, g, seed, k, c } = e;
    pen.at(e.X, e.Y, e.angle, e.face);
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = pass; i < n; i += 2) {
        const h = rnd(seed, i), u = n > 1 ? (i + 0.5) / n * 2 - 1 : 0, y = u * a + rnd2(seed, i + 9) * a * 0.3 / n, reach = len * (0.5 + 0.5 * h) * (1.05 - 0.45 * u * u);
        const head = g + reach * outQuint(min(1, k * 2.4)), tail = g + reach * inQuad(min(1, k * (1.05 + 0.5 * rnd(seed, i + 20)))), w = b * (0.55 + 0.6 * h) * (1 - k);
        if (head - tail > 3) pen.shard(tail, y, 0, head - tail, w, 0.62);
      }
      if (e.h) pen.edge(1.6 * (1 - k));
      pen.fill(c[pass ? 0 : 1]);
    }
  },
};

/**
 * Dust thrown along a surface: a low paper cloud with a scalloped top. It shoots out along local +x, and thins from the tail.
 * Origin on the floor, local -y points away from it, so the same cloud also runs up and down walls.
 * len: reach, a: height, c: [light, body, dark].
 */
const CLOUD = {
  name: 'cloud', life: 24, layer: 'behind',
  draw(pen, e) {
    const { k, c, len: L, a: H, seed } = e, p = outQuint(min(1, k * 1.15)), grow = outCubic(min(1, k * 4)), N = L < 80 ? 3 : 4;
    pen.at(e.X, e.Y, e.angle, e.face);
    // Three passes over the same four lobes: dark edge and body share one outline, then the lit caps.
    pen.begin();
    let x = 0, r = 0, px = 0, pr = 0;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, h = rnd(seed, i), q = min(1, k / (0.5 + 0.5 * u));
      px = x; pr = r;
      x = L * p * (0.08 + 0.92 * u) * (0.94 + 0.12 * h); r = H * (0.36 + 0.34 * u + 0.22 * h) * grow * (1 - q * q * q);
      const top = -r * (1.42 + 0.5 * k);
      if (i === 0) pen.m(x - r * 1.1, 0); else pen.q(px + pr * 1.02, -pr * 1.36, (px + pr * 0.8 + x - r * 0.8) / 2, -min(pr, r) * 0.62);
      pen.q(x - r * 1.08, top * 0.92, x, top);
    }
    pen.q(x + r * 1.15, -r * 1.5, x + r * 1.02, -r * 0.35); pen.l(x + r * 0.7, 0); pen.z();
    if (H > 15) pen.edge(1.7 * (1 - k), c[2]);
    pen.fill(c[1]);
    if (k > 0.6) return;
    // one bright facet on every billow
    pen.begin();
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, h = rnd(seed, i), q = min(1, k / (0.5 + 0.5 * u));
      x = L * p * (0.08 + 0.92 * u) * (0.94 + 0.12 * h); r = H * (0.36 + 0.34 * u + 0.22 * h) * grow * (1 - q * q * q);
      const top = -r * (1.42 + 0.5 * k);
      if (r > 2) { pen.m(x - r * 0.86, top * 0.5); pen.l(x - r * 0.5, top * 0.9); pen.l(x + r * 0.42, top * 0.93); pen.l(x - r * 0.3, top * 0.7); }
    }
    pen.fill(c[0]);
  },
};

/** Small puffs that leave the cloud, the later the higher. `dir` 0 sprays both ways. */
function dust(fx, x, y, dir, n, size, speed, tones, layer = BEHIND) {
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const s = dir || (j & 1 ? 1 : -1), u = (j + 0.5) / m, v = speed * (0.5 + 1.1 * u) * fx.range(0.8, 1.25);
    const i = smoke(fx, layer, x + s * size * (0.5 + u), y - size * 0.6, s * v, -speed * fx.range(0.12, 0.42), size * fx.range(0.62, 1.1), fx.range(18, 30), tones);
    fx.parts.wait(i, (j * 2) % 5);
    fx.parts.rot[i] = s > 0 ? 180 + fx.range(-40, 60) : fx.range(-60, 40);
  }
}

/**
 * Lines torn open by a burst of speed. They begin behind the place where it started and end at the fighter's back, then close from their tails.
 * a: half width, b: thickness, g: body radius, len: how far they reach back behind the start.
 */
const RUSH = {
  name: 'rush', life: 15, layer: 'behind',
  draw(pen, e) {
    const { c, seed, a, b, n, g, k } = e, dx = e.X - e.ox2, dy = e.Y - e.oy2, l = Math.sqrt(dx * dx + dy * dy);
    pen.at(e.ox2, e.oy2, l < 4 ? e.angle : Math.atan2(dy, dx) / RAD);
    const open = outCubic(min(1, (e.t + 0.6) / 2.4));
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = pass; i < n; i += 2) {
        const h = rnd(seed, i), lead = i === (n >> 1) || i === (n >> 2), u = (i + 0.5) / n * 2 - 1, y = u * a + rnd2(seed, i + 9) * a * 0.25;
        const head = l - g * Math.sqrt(max(0.1, 1 - u * u)) - 26 * rnd(seed, i + 40), start = head - (l * (0.7 + 0.3 * h) + e.len * (lead ? 1 : 0.3 + 0.6 * h)) * open;
        const tail = lerp(start, head, inQuad(min(1, k * (1 + 0.45 * rnd(seed, i + 30)))));
        if (head - tail > 5) pen.shard(tail, y, 0, head - tail, b * (lead ? 1 : 0.3 + 0.35 * h) * (1 - k * 0.8), 0.8);
      }
      if (e.h) pen.edge(1.6 * (1 - k));
      pen.fill(c[pass ? 0 : 1]);
    }
  },
};

/** A shock front that leaves a surface or a body: one heavy crescent and its thinner echo. a: radius, b: thickness, g: travel, angle: direction. */
const FRONTLINE = {
  name: 'frontline', life: 15, layer: 'behind',
  draw(pen, e) {
    const { k, c, a, b, g } = e, p = outQuint(k), left = 1 - k;
    pen.at(e.X, e.Y, e.angle, e.face);
    const r = a * (0.5 + 0.5 * p);
    pen.begin(); pen.crescent(g * p - r, 0, r * 1.15, 0, 66 - 22 * k, b * left ** 1.2 + 0.4); pen.edge(2 * left); pen.fill(c[2]);
    pen.begin(); pen.crescent(g * p - r, 0, r * 1.13, 3, 52 - 20 * k, b * 0.44 * left ** 1.2); pen.crescent(g * 0.55 * p - r * 0.9, 0, r * 0.86, -4, 40 - 22 * k, b * 0.36 * left); pen.fill(c[0]);
  },
};

const cloud = (fx, x, y, dir, len, h, tones, life = 24, angle = 0) => { const e = fx.play(CLOUD, x, y, dir, angle); e.len = len; e.a = h; e.c = tones; e.life = life; return e; };
const rush = (fx, id, x, y, dy, angle, n, width, thick, colors, life) => {
  const e = fx.play(RUSH, x, y, 1, angle);
  e.follow = id; e.oy = dy; e.ox2 = x; e.oy2 = y; e.n = n; e.a = width; e.b = thick; e.g = 22; e.h = 1; e.len = 96; e.c = colors; e.life = life;
  return e;
};
const streaks = (fx, x, y, angle, n, len, spread, thick, colors, life) => {
  const e = fx.play(STREAKS, x, y, 1, angle);
  e.n = n; e.len = len; e.a = spread; e.b = thick; e.c = colors; e.life = life;
  return e;
};
const ring = (fx, x, y, r0, r1, w, squash, colors, life, parts = 4) => {
  const e = fx.play(RING, x, y);
  e.a = r0; e.b = r1; e.g = w; e.h = squash; e.c = colors; e.life = life; e.n = parts; e.len = 1.6;
  return e;
};

// ── Events ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Height of a fighter's middle above the feet. */
const MID = 62;

const surfaceOf = (m, f) => m?.stage?.platforms?.[f?.ground]?.surface ?? 'stone';

export function onJump(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, { x, y } = ev;
  if (ev.kind === 'air') {
    const acc = accentOf(f), e = ring(fx, x, y - 2, 18, 84, 19, 0.3, acc, 18, 3), inner = ring(fx, x, y + 8, 8, 46, 9, 0.3, acc, 13, 2);
    e.layer = inner.layer = BEHIND;
    streaks(fx, x, y + 8, 90, 5, 86, 38, 6, acc, 14);
    const p = fx.parts;
    for (let j = 0, n = fx.many(5); j < n; j++) {
      const i = fling(fx, BEHIND, TRI, x + fx.range(-24, 24), y + 4, 90 + fx.range(-62, 62), fx.range(3, 7), fx.range(4, 7), fx.range(14, 22), acc[1]);
      p.grav[i] = 0.2; p.facet(i, acc[2]);
    }
    return;
  }
  const tones = fx.surfaceTones(surfaceOf(m, f));
  if (ev.kind === 'wall') {
    const away = ev.face || 1, wx = x - away * 20, e = fx.play(FRONTLINE, wx, y - 40, 1, away > 0 ? -22 : 202);
    e.a = 70; e.b = 26; e.g = 88; e.c = THEMES.wind;
    cloud(fx, wx, y - 40, -away, 74, 22, tones, 22, -90); cloud(fx, wx, y - 28, away, 62, 20, tones, 20, 90);
    streaks(fx, wx, y - 34, away > 0 ? -52 : -128, 5, 112, 26, 6, THEMES.wind, 14);
    return;
  }
  cloud(fx, x - 4, y, -1, 92, 21, tones); cloud(fx, x + 4, y, 1, 92, 21, tones);
  dust(fx, x, y, 0, 4, 9, 4, tones);
  const s = streaks(fx, x, y - 4, -90, 6, 118, 34, 5, THEMES.wind, 13);
  s.g = 6;
}

export function onLand(fx, ev, m) {
  if (ev.speed < 3) return;
  const f = m?.fighters?.[ev.id] ?? null, tones = fx.surfaceTones(ev.surface), p = clamp01((ev.speed - 5) / 18), { x, y } = ev;
  const reach = lerp(66, 168, p), h = lerp(14, 34, p), life = Math.round(lerp(18, 30, p));
  cloud(fx, x - 6, y, -1, reach, h, tones, life); cloud(fx, x + 6, y, 1, reach, h, tones, life);
  dust(fx, x, y, 0, lerp(2, 5, p), lerp(7, 13, p), lerp(3.5, 8, p), tones);
  if (p < 0.55) return;
  // Hard landing: a flat shock ring, chips, a kick from below.
  const e = ring(fx, x, y - 2, 26, 158, 22 * p, 0.2, f ? accentOf(f) : THEMES.paper, 17, 4);
  e.layer = BEHIND;
  chips(fx, x, y, 6, 12, tones);
  fx.shake(lerp(2, 6, p), 0, 1);
}

/**
 * A launched body slams into a wall or a ceiling. The star is pressed flat against the surface, cracks run into it, a shock front leaves along the
 * normal, which is local +x. a: radius, b: force 0..1.
 */
const SLAM = {
  name: 'slam', life: 26, layer: 'front',
  draw(pen, e) {
    const { t, life, c, seed, a: R, b: force } = e, p = span(t, 0, 12), q = span(t, 0.6, 17);
    if (force > 0.25) {
      const run = outCubic(span(t, -0.5, 4)), thin = 1 - inQuad(span(t, life * 0.45, life));
      pen.at(e.X, e.Y, e.angle);
      pen.begin();
      for (let i = 0; i < 5; i++) { const r = (180 + (i - 2) * 37 + 9 * rnd2(seed, i)) * RAD, l = R * (0.75 + 0.5 * rnd(seed, i + 5)) * run * (0.5 + force); pen.bolt(0, 0, cos(r) * l, sin(r) * l, 10 * thin * (0.6 + force * 0.5), 4, 6, seed + i); }
      pen.fill(INK);
    }
    if (p < 1) {
      const left = 1 - inCubic(p), n = force > 0.5 ? 11 : 9;
      pen.at(e.X, e.Y, e.angle, 1, 0.42, 1);
      pen.begin(); pen.burst(0, 0, n, R * 1.3 * left, R * 0.52 * left, seed, 0, 1.5); pen.edge(2.6 + force * 1.6); pen.fill(c[t < 1.2 ? 0 : 2]);
      pen.begin(); pen.burst(0, 0, n, R * 0.95 * left, R * 0.42 * left, seed, 0, 1.4); pen.fill(c[1]);
      pen.begin(); pen.burst(0, 0, n - 3, R * 0.62 * left, R * 0.3 * left, seed + 1, 0, 1.3); pen.fill(c[0]);
    }
    if (q > 0 && q < 1) {
      const r = R * (0.7 + 0.5 * outQuint(q)), w = R * 0.36 * (1 - q) ** 1.3;
      pen.at(e.X, e.Y, e.angle);
      pen.begin(); pen.crescent(R * 1.15 * outQuint(q) - r, 0, r, 0, 70 - 22 * q, w); pen.edge(2.2 * (1 - q)); pen.fill(c[2]);
      pen.begin(); pen.crescent(R * 1.15 * outQuint(q) - r, 0, r * 0.98, 3, 54 - 20 * q, w * 0.45); pen.fill(c[0]);
    }
  },
};
/** Speeds between which a slam grows from a knock to a crash, and the one from which the camera feels it. */
const SLAM_FROM = 8, SLAM_FULL = 50, SLAM_SHAKE = 25;

export function onBounce(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, tones = fx.surfaceTones(ev.surface), force = clamp01((ev.speed - SLAM_FROM) / (SLAM_FULL - SLAM_FROM)), { x, y, nx, ny } = ev;
  const angle = Math.atan2(ny, nx) / RAD, e = fx.play(SLAM, x, y, 1, angle), c = ramp(playerColor(f, m)), p = fx.parts;
  e.a = lerp(30, 84, force); e.b = force; e.c = c; e.life = Math.round(lerp(15, 28, force));
  // dust runs both ways along the surface ...
  const reach = lerp(48, 140, force), h = lerp(12, 31, force), life = Math.round(lerp(17, 28, force));
  if (Math.abs(nx) >= Math.abs(ny)) { const side = nx < 0 ? -1 : 1; cloud(fx, x, y - 4, -side, reach, h, tones, life, -90); cloud(fx, x, y + 4, side, reach, h, tones, life, 90); } else if (ny > 0) { cloud(fx, x - 4, y, 1, reach, h, tones, life, 180); cloud(fx, x + 4, y, -1, reach, h, tones, life, 180); } else { cloud(fx, x - 4, y, -1, reach, h, tones, life); cloud(fx, x + 4, y, 1, reach, h, tones, life); }
  // ... and splinters and puffs are thrown back along the normal
  for (let j = 0, n = fx.many(lerp(3, 9, force)); j < n; j++) {
    const off = n > 1 ? (j / (n - 1) - 0.5) * 124 : 0, i = fling(fx, FRONT, SHARD, x, y, angle + off + fx.range(-8, 8), lerp(8, 23, force) * (1.15 - Math.abs(off) / 110) * fx.range(0.75, 1.1), lerp(13, 33, force) * fx.range(0.7, 1.2), fx.range(13, 22), j % 3 ? tones[0] : c[1]);
    p.drag[i] = 0.87; p.grav[i] = 0.18; p.facet(i, j % 3 ? tones[2] : c[2]); p.edge(i, 1.4); p.wait(i, 1);
  }
  for (let j = 0, n = fx.many(lerp(2, 5, force)); j < n; j++) {
    const r = (angle + fx.range(-50, 50)) * RAD, v = lerp(2.5, 7, force) * fx.range(0.6, 1.2), i = smoke(fx, FRONT, x + nx * 6, y + ny * 6, cos(r) * v, sin(r) * v, lerp(8, 15, force) * fx.range(0.7, 1.15), fx.range(17, 27), tones);
    p.wait(i, 1 + j);
  }
  if (ev.speed >= SLAM_SHAKE) fx.shake(lerp(3, 9, clamp01((ev.speed - SLAM_SHAKE) / SLAM_SHAKE)), -nx, -ny);
}

/** Bits of the floor that jump up. */
function chips(fx, x, y, n, speed, tones, aim = -90, spread = 110) {
  const p = fx.parts;
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const i = fling(fx, FRONT, j & 1 ? ROCK : TRI, x + fx.range(-30, 30), y - 3, aim + (fx.rand() - 0.5) * spread, speed * fx.range(0.5, 1.15), fx.range(4, 9), fx.range(20, 32), tones[1]);
    p.grav[i] = 0.62; p.drag[i] = 0.97; p.floor[i] = y - 1; p.facet(i, tones[2]); p.edge(i, 1);
  }
}

export function onDash(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, dir = ev.dir || 1, tones = fx.surfaceTones(surfaceOf(m, f)), acc = accentOf(f), { x, y } = ev;
  cloud(fx, x - dir * 2, y, -dir, 148, 30, tones, 26);
  dust(fx, x - dir * 16, y, -dir, 4, 11, 8, tones);
  // A hoop of air seen almost edge-on, left standing where the dash broke through it.
  const e = fx.play(GATE, x - dir * 4, y - 56, dir);
  e.c = acc; e.a = 62;
  rush(fx, ev.id, x - dir * 8, y - 58, -58, dir > 0 ? 0 : 180, 8, 50, 7.5, acc, 16);
}

/** The hoop: a ring squashed along the direction of travel, cut open on its far side. a: radius, angle: direction. */
const GATE = {
  name: 'gate', life: 14, layer: 'behind',
  draw(pen, e) {
    const { k, a, c } = e, r = a * (0.55 + 0.6 * outQuint(k)), w = a * 0.42 * (1 - k) ** 1.3, thin = 0.4, turn = 10 + 30 * k;
    if (w < 0.6) return;
    pen.at(e.X, e.Y, e.angle, e.face); pen.a *= thin; pen.b *= thin;
    const x = -a * 0.7 * outQuint(k) / thin;
    pen.begin(); pen.crescent(x, 0, r, 180 + turn, 128 - 50 * k, w * 1.35); pen.edge(2.2 * (1 - k)); pen.fill(c[2]);
    pen.begin(); pen.crescent(x, 0, r * 0.98, 186 + turn, 88 - 40 * k, w * 0.62); pen.fill(c[0]);
  },
};

export function onSkid(fx, ev, m) {
  const tones = fx.surfaceTones(ev.surface), dir = ev.dir || 1;
  cloud(fx, ev.x + dir * 16, ev.y, dir, 132, 30, tones, 24);
  chips(fx, ev.x + dir * 20, ev.y, 5, 9, tones, dir > 0 ? -38 : -142, 46);
  if (ev.surface === 'metal') sparks(fx, ev.x + dir * 10, ev.y - 2, dir > 0 ? -18 : -162, 7);
}

function sparks(fx, x, y, angle, n) {
  for (let j = 0, m = fx.many(n); j < m; j++) {
    const i = fling(fx, FRONT, SPARK, x, y, angle + (fx.rand() - 0.5) * 44, fx.range(5, 13), fx.range(3, 5.5), fx.range(9, 18), THEMES.fire[j & 1 ? 1 : 2]);
    fx.parts.grav[i] = 0.4; fx.parts.drag[i] = 0.95;
  }
}

/** Fast fall: one glint overhead, then the air tears open above the fighter. */
const PLUNGE = {
  name: 'plunge', life: 16, layer: 'behind',
  draw(pen, e) {
    const { k, t, c, seed } = e, open = 1 - inQuad(k);
    pen.begin();
    for (let i = 0; i < 5; i++) {
      const u = i / 4 * 2 - 1, h = rnd(seed, i), l = (120 + 90 * h) * outQuad(min(1, t / 5)) * open;
      pen.shard(u * 25, -(i === 2 ? 128 : 92) - 10 * h, -90, l, (5.5 - 2 * u * u) * open, 0.2);
    }
    pen.fill(c[1]);
    if (t < 8) { pen.begin(); pen.glint(0, -134, 46 * bump(t / 8, 0.25), 0, 0.14); pen.edge(1.5); pen.fill(c[0]); }
  },
};
export function onFastFall(fx, ev, m) {
  const e = fx.play(PLUNGE, ev.x, ev.y);
  e.follow = ev.id; e.c = accentOf(m?.fighters?.[ev.id]);
}

export function onCling(fx, ev, m) {
  const tones = fx.surfaceTones(surfaceOf(m, m?.fighters?.[ev.id])), side = ev.side || 1, wx = ev.x + side * 20;
  cloud(fx, wx, ev.y - 84, side, 46, 14, tones, 18, -90); cloud(fx, wx, ev.y - 14, -side, 40, 13, tones, 18, 90);
}

export function onDodge(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, y = ev.y - MID, acc = accentOf(f);
  if (ev.kind === 'spot' || (!ev.dx && !ev.dy)) {
    const e = ring(fx, ev.x, y, 92, 46, 13, 1, acc, 16, 5);
    e.layer = BEHIND; e.follow = ev.id; e.oy = -MID;
    return;
  }
  const angle = Math.atan2(ev.dy, ev.dx) / RAD, chase = ev.kind === 'chase';
  rush(fx, ev.id, ev.x, y, -MID, angle, chase ? 11 : 7, chase ? 56 : 48, chase ? 11 : 7, acc, chase ? 20 : 17);
  const e = fx.play(GATE, ev.x, y, 1, angle);
  e.c = acc; e.a = chase ? 70 : 56;
  if (chase) { const a = fx.play(ARROWS, ev.x, y, 1, angle); a.c = acc; }
  if (!ev.air && ev.dy >= 0) cloud(fx, ev.x, ev.y, ev.dx > 0 ? -1 : 1, 92, 20, fx.surfaceTones(surfaceOf(m, f)), 22);
}

/** Chase dodge: three chevrons that snap out along the path, the hunter's mark. */
const ARROWS = {
  name: 'arrows', life: 18, layer: 'behind',
  draw(pen, e) {
    pen.at(e.X, e.Y, e.angle);
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 3; i++) {
        const p = span(e.t, i * 1.6, 11 + i * 2.4);
        if (p <= 0 || p >= 1) continue;
        const x = -30 + i * 74 * outCubic(min(1, p * 1.6)), s = (46 - i * 5) * (1 - p * 0.3), w = (pass ? 8 : 19) * (1 - p) ** 0.8;
        pen.m(x + s * 0.7, 0); pen.l(x - s * 0.55, s); pen.l(x - s * 0.55 - w * 0.4, s - w * 0.2); pen.l(x + s * 0.7 - w * 1.5, 0); pen.l(x - s * 0.55 - w * 0.4, -s + w * 0.2); pen.l(x - s * 0.55, -s); pen.z();
      }
      if (!pass) pen.edge(2 * (1 - e.k));
      pen.fill(e.c[pass ? 0 : 2]);
    }
  },
};

/** Gravity cancel: a paper sun-dial halo snaps shut around the fighter while gravity lets go. */
const HALO = {
  name: 'halo', life: 24, layer: 'behind',
  draw(pen, e) {
    const { t, c, seed, life } = e, inn = outBack(span(t, 0, 6)), out = span(t, life * 0.55, life), r = lerp(128, 74, inn) + 34 * inQuad(out), w = 9 * (1 - out), turn = t * 2.2 + 40 * out;
    if (w < 0.5) return;
    pen.begin(); pen.brokenRing(0, -MID, r, w, 4, turn, seed, out); pen.edge(2 * (1 - out)); pen.fill(c[2]);
    pen.begin(); pen.brokenRing(0, -MID, r * 0.99, w * 0.45, 4, turn, seed, out); pen.fill(c[0]);
    pen.begin();
    for (let i = 0; i < 12; i++) {
      const big = i % 3 === 0, deg = i * 30 - turn * 0.6, a = deg * RAD, rr = r + 13, l = (big ? 26 : 13) * (1 - out);
      pen.m(cos(a) * (rr + l), -MID + sin(a) * (rr + l)); pen.l(cos(a + 0.085) * rr, -MID + sin(a + 0.085) * rr); pen.l(cos(a - 0.085) * rr, -MID + sin(a - 0.085) * rr); pen.z();
    }
    pen.edge(1.6 * (1 - out)); pen.fill(c[1]);
  },
};
export function onGravityCancel(fx, ev, m) {
  const e = fx.play(HALO, ev.x, ev.y);
  e.follow = ev.id; e.c = accentOf(m?.fighters?.[ev.id]);
}

// ── Charge ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** While Heavy is held: light is pulled into the fighter, the ring around them tightens and gains weight. a: charge 0..1, h: age at the release. */
const CHARGE = {
  name: 'charge', life: 9999, layer: 'behind',
  update(e, fx) {
    const f = fx.m?.fighters?.[e.follow], mv = f?.move;
    if (e.h > 0) return;
    if (!mv?.charging) { e.h = e.age; e.life = e.age + 6; return; }
    e.a = min(1, mv.charge / T.combat.chargeTicks);
    if (e.age % (e.a < 0.5 ? 3 : 2) === 0) {
      const deg = fx.rand() * 360, r = fx.range(92, 136), i = fling(fx, FRONT, SHARD, f.x + cos(deg * RAD) * r, f.y - MID + sin(deg * RAD) * r, deg + 180, r / 11, fx.range(16, 30) * (0.7 + e.a * 0.6), 11, e.c[fx.rand() < 0.5 ? 0 : 1]);
      fx.parts.drag[i] = 0.99;
    }
    if (e.age % 9 === 0 && f.grounded) smoke(fx, BEHIND, f.x + fx.range(-34, 34), f.y - 4, fx.range(-0.8, 0.8), -fx.range(1.6, 3), fx.range(5, 9), 16, fx.surfaceTones(surfaceOf(fx.m, f)));
  },
  draw(pen, e) {
    const c = e.c, q = e.a, gone = e.h > 0 ? span(e.t, e.h, e.h + 6) : 0, beat = (e.t % 16) / 16, left = 1 - gone;
    const r = lerp(112, 78, q) * (1 - 0.18 * outCubic(beat)) * (1 - 0.7 * gone), w = lerp(4, 15, q) * (1 - beat * 0.7) * left, turn = e.t * (2 + 5 * q);
    pen.begin(); pen.brokenRing(0, -MID, r, w, 3, turn, e.seed, 0.25 + beat * 0.4); pen.edge(1.6 * left); pen.fill(c[2]);
    pen.begin(); pen.brokenRing(0, -MID, r * 0.8, w * 0.5, 3, -turn * 1.4, e.seed + 2, 0.4 + beat * 0.4); pen.fill(c[1]);
    if (q < 0.35) return;
    // rising heat at the feet
    pen.begin();
    for (let i = 0; i < 6; i++) { const p = (e.t * 0.05 + rnd(e.seed, i)) % 1, x = (i - 2.5) * 17; pen.shard(x, -p * 46, -90, (16 + 26 * q) * (1 - p) * left, 3.4 * (1 - p) * left, 0.3); }
    pen.fill(c[1]);
  },
};
/** Full charge: the light snaps into a star and a hard ring leaves the body. */
const CHARGED = {
  name: 'charged', life: 20, layer: 'front',
  draw(pen, e) {
    const { t, c, seed, k } = e, p = span(t, 0, 10);
    if (p < 1) {
      const r = 92 * (0.5 + 0.5 * outQuint(p * 2 > 1 ? 1 : p * 2)) * (1 - inCubic(p));
      pen.begin(); pen.glint(0, -MID, r * 1.22, 0, 0.17); pen.edge(2.6 * (1 - p)); pen.fill(c[1]);
      pen.begin(); pen.glint(0, -MID, r * 0.82, 45, 0.2); pen.fill(c[0]);
    }
    const rr = lerp(38, 138, outQuint(k)), w = 20 * (1 - k) ** 1.5;
    if (w > 0.6) { pen.begin(); pen.brokenRing(0, -MID, rr, w, 5, seed % 360, seed, k); pen.edge(2.2 * (1 - k)); pen.fill(c[2]); }
  },
};
export function onCharge(fx, ev, m) {
  const acc = accentOf(m?.fighters?.[ev.id]);
  if (ev.stage === 'start') { const e = fx.play(CHARGE, ev.x, ev.y); e.follow = ev.id; e.c = acc; return; }
  const e = fx.play(CHARGED, ev.x, ev.y);
  e.follow = ev.id; e.c = acc;
  for (let j = 0, n = fx.many(8); j < n; j++) {
    const deg = 45 * j + fx.range(-12, 12), i = fling(fx, FRONT, SHARD, ev.x + cos(deg * RAD) * 30, ev.y - MID + sin(deg * RAD) * 30, deg, fx.range(8, 13), fx.range(16, 24), fx.range(12, 18), acc[1]);
    fx.parts.drag[i] = 0.84; fx.parts.facet(i, acc[2]); fx.parts.edge(i, 1.3);
  }
  fx.shake(3, 0, 1);
}

// ── Respawn ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const BREAK = 26;
/** Outline of the stone: x of the joints between its blocks, how deep it is there, the middle and the lowest point of each block. */
const JOINT = [-86, -54, -16, 22, 56, 88], DEPTH = [7, 27, 44, 41, 24, 7], CENTRE = [-70, -35, 3, 39, 72], KEEL = [26, 52, 82, 50, 22];
/** The floating shard a fighter returns on: a slab with a crystal keel in the player's colour. h: age at which it broke, 0 = whole. */
const PLATFORM = {
  name: 'platform', life: 9999, layer: 'behind',
  update(e, fx) {
    const f = fx.m?.fighters?.[e.owner];
    if (e.h === 0 && (!f || f.state !== ST.RESPAWN) && e.age > 2) {
      e.h = e.age; e.life = e.age + BREAK;
      for (let j = 0, n = fx.many(9); j < n; j++) {
        const i = fling(fx, BEHIND, SHARD, e.x + fx.range(-70, 70), e.y + fx.range(6, 40), fx.range(20, 160), fx.range(2, 7), fx.range(14, 30), fx.range(22, 38), e.c[1]);
        fx.parts.grav[i] = 0.25; fx.parts.facet(i, e.c[2]); fx.parts.edge(i, 1.4); fx.parts.vr[i] = fx.range(-7, 7);
      }
    }
    if (e.h === 0 && e.age % 13 === 0) {
      const i = fx.parts.add(BEHIND, EMBER, e.x + fx.range(-60, 60), e.y + 40, 0, -fx.range(0.5, 1.2), fx.range(3, 5.5), 46, e.c[1]);
      fx.parts.drag[i] = 1;
    }
  },
  draw(pen, e) {
    const { t, c, seed, h } = e, gone = h ? span(t, h, h + BREAK) : 0;
    // Five blocks fly together into one stone, and fall apart again along the same joints.
    for (let i = 0; i < 5; i++) {
      const come = outCubic(span(t, i * 1.2, i * 1.2 + 7)), u = i - 2, away = (1 - come) * 150, drop = gone * gone * (240 + 100 * rnd(seed, i));
      const a = JOINT[i] - CENTRE[i], b = JOINT[i + 1] - CENTRE[i], da = DEPTH[i], db = DEPTH[i + 1], mid = (a + b) / 2 + 3 * rnd2(seed, i), low = KEEL[i];
      pen.at(e.X + CENTRE[i] + u * (away * 0.35 + gone * 36), e.Y + away + drop, gone * 70 * rnd2(seed, i + 5), 1, 1 - gone * 0.45, 1 - gone * 0.45);
      pen.begin(); pen.m(a, 0); pen.l(b, 0); pen.l(b, db); pen.l(mid, low); pen.l(a, da); pen.z(); pen.edge(3); pen.fill(c[2]);
      pen.begin(); pen.m(mid + 2, 8); pen.l(b, 8); pen.l(b, db); pen.l(mid, low); pen.z(); pen.fill(c[3]);
      pen.begin(); pen.m(a, 0); pen.l(b, 0); pen.l(b - 2, 9); pen.l(mid, 13); pen.l(a + 2, 9); pen.z(); pen.fill(c[1]);
      pen.begin(); pen.m(a, 0); pen.l(b, 0); pen.l(b, 3.6); pen.l(a, 3.6); pen.z(); pen.fill(c[0]);
    }
    if (gone > 0) return;
    // Two loose splinters circle below.
    pen.put(e.X, e.Y);
    pen.begin();
    for (let i = 0; i < 3; i++) { const a = t * 0.035 + i * 2.1, s = outBack(span(t, 8 + i * 2, 18 + i * 2)); pen.shard(cos(a) * 66 - 9, 62 + sin(a) * 9 + i * 5, 70 + 20 * sin(a), 24 * s, 7 * s, 0.4); }
    pen.edge(2); pen.fill(c[1]);
    const blink = span(t, 0, 10);
    if (blink < 1) { pen.begin(); pen.glint(0, 0, 120 * (1 - blink), 0, 0.12); pen.fill(c[0]); }
  },
};

/** A column of light that closes like a curtain. */
const ARRIVAL = {
  name: 'arrival', life: 20, layer: 'behind',
  draw(pen, e) {
    const { k, c, seed } = e, w = 78 * (1 - outCubic(k)) + 1, h = 620;
    pen.begin(); pen.m(-w, 0); pen.l(-w * 0.8, -h * (0.7 + 0.2 * rnd(seed, 1))); pen.l(-w * 0.3, -h * 0.86); pen.l(w * 0.1, -h); pen.l(w * 0.5, -h * 0.78); pen.l(w, -h * 0.9 * (1 - k * 0.4)); pen.l(w, 0); pen.z(); pen.fill(c[2]);
    pen.begin(); pen.m(-w * 0.62, 0); pen.l(-w * 0.4, -h * 0.8); pen.l(w * 0.08, -h * 0.92); pen.l(w * 0.6, -h * 0.7); pen.l(w * 0.62, 0); pen.z(); pen.fill(c[1]);
    pen.begin(); pen.m(-w * 0.3, 0); pen.l(0, -h * 0.84); pen.l(w * 0.3, 0); pen.z(); pen.fill(c[0]);
  },
};

export function onRespawn(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, c = ramp(playerColor(f, m));
  const e = fx.play(PLATFORM, ev.x, ev.y); e.c = c; e.owner = ev.id;
  const a = fx.play(ARRIVAL, ev.x, ev.y); a.c = c;
  const r = ring(fx, ev.x, ev.y - 4, 24, 150, 18, 0.24, c, 20, 4); r.layer = BEHIND;
  if (f) state(fx, ev.id).safe = true;
}

// ── Continuous effects ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What we remember about each fighter between ticks. */
const memory = new WeakMap();
function state(fx, id) {
  let list = memory.get(fx);
  if (!list) memory.set(fx, list = Array.from({ length: 8 }, () => ({ state: '', safe: false, ready: 0, cd: 0 })));
  return list[id & 7];
}

/** Called once per simulation tick and fighter. */
export function watch(fx, m, f) {
  const s = state(fx, f.id), tick = m.tick;
  if (f.state === ST.RUN && s.state !== ST.RUN && s.state !== ST.DASH && f.grounded) {
    const tones = fx.surfaceTones(surfaceOf(m, f)), dir = f.vx < 0 ? -1 : 1;
    cloud(fx, f.x - dir * 6, f.y, -dir, 94, 20, tones, 22); dust(fx, f.x - dir * 14, f.y, -dir, 2, 8, 5, tones);
  }
  if (f.state === ST.SKID && f.hitstop <= 0 && tick % 2 === 0) {
    const dir = f.vx < 0 ? -1 : 1;
    smoke(fx, FRONT, f.x + dir * 22, f.y - 6, dir * fx.range(3, 8), -fx.range(0.6, 2.8), fx.range(6, 11), fx.range(14, 22), fx.surfaceTones(surfaceOf(m, f)));
  }
  if (f.state === ST.WALL && tick % 6 === 0 && f.vy > 0.5) {
    const wall = f.wall || f.face;
    smoke(fx, FRONT, f.x + wall * 18, f.y - 6, -wall * fx.range(0.5, 1.6), -fx.range(1.6, 3), fx.range(4, 7), 14, fx.surfaceTones(surfaceOf(m, f)));
  }
  if (f.invuln <= 0) s.safe = false;
  if (s.safe && tick % 4 === 0 && !f.out && f.state !== ST.KO) {
    const c = ramp(playerColor(f, m)), i = fx.parts.add(tick % 8 ? FRONT : BEHIND, GLINT, f.x + fx.range(-38, 38), f.y - fx.range(6, 132), 0, -0.7, fx.range(8, 17), fx.range(14, 24), c[tick % 12 ? 0 : 1]);
    fx.parts.edge(i, 1); fx.parts.rot[i] = 0; fx.parts.vr[i] = 0; fx.parts.drag[i] = 1;
  }
  if (s.cd > 0 && f.dodgeCd <= 0) s.ready = tick;
  s.cd = f.dodgeCd; s.state = f.state;
}

export function onFootstep(fx, ev, m) {
  const fast = Math.abs(ev.speed ?? m?.fighters?.[ev.id]?.vx ?? 0);
  if (fast < 6.5) return;
  const dir = ev.face || 1;
  smoke(fx, BEHIND, ev.x - dir * 4, ev.y - 4, -dir * fx.range(1, 3), -fx.range(0.4, 1.6), fx.range(6, 9.5), fx.range(12, 18), fx.surfaceTones(ev.surface));
}

/** The dodge cooldown: a thin arc in front of the feet that refills, and a wink when it is full. */
export function drawFeet(pen, fx, alpha) {
  const m = fx.m;
  if (!m?.fighters) return;
  for (let i = 0; i < m.fighters.length; i++) {
    const f = m.fighters[i];
    if (f.out || f.state === ST.KO || f.state === ST.RESPAWN) continue;
    const s = state(fx, f.id), x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha + 7, since = m.tick - s.ready + alpha;
    if (f.dodgeCd > 0) {
      const full = clamp01(1 - (f.dodgeCd - alpha) / max(1, f.dodgeCdMax));
      pen.put(x, y);
      pen.begin(); pen.band(0, 0, 36, 6.5, 15, 165, 0.31); pen.fill(INK, 0.55);
      if (full > 0.03) { pen.begin(); pen.band(0, 0, 36, 3.2, 162 - 144 * full, 162, 0.31); pen.fill(ramp(playerColor(f, m))[1]); }
    } else if (s.ready > 0 && since < 9) {
      const c = ramp(playerColor(f, m)), p = since / 9;
      pen.put(x, y);
      pen.begin(); pen.crescent(0, 0, 36 + 10 * outCubic(p), 90, 74 * (1 - p), 8 * (1 - p), 0.32); pen.fill(c[0]);
      pen.begin(); pen.glint(0, 11, 20 * (1 - p), 0, 0.2); pen.fill(c[0]);
    }
  }
}
