// Hit effects. An impact is a small poster: one bold shape on the first frame, then it flies apart along the launch direction.
// The launch direction is the local +x axis of everything here.
import { FRONT, ROCK, SCRAP, SHARD, TRI } from './particles.js';
import { MATERIAL, accentOf } from './palette.js';
import { RAD, cos, inQuad, lerp, max, outCubic, outQuint, rnd, rnd2, sin, span } from './pen.js';
import { fling } from './basics.js';
import { FLASH, INVERT, SPEED_LINES } from './screen.js';

/** Per strength 0..3: star radius, life, spikes, flying shards with speed and size, scraps. */
const LEVEL = [
  { R: 27, life: 11, n: 6, shards: 2, speed: 9, size: 17, bits: 2 },
  { R: 40, life: 14, n: 7, shards: 4, speed: 14, size: 25, bits: 4 },
  { R: 60, life: 19, n: 9, shards: 6, speed: 20, size: 36, bits: 7 },
  { R: 94, life: 26, n: 10, shards: 8, speed: 30, size: 52, bits: 10 },
];

// What each material adds to the star.
const PLAIN = 0, CUT = 1, SLAM = 2, HOOP = 3, TWIN = 4, CLAWS = 5;
const STYLE = {
  unarmed: { extra: PLAIN, fwd: 0.8, back: 0.35, spikes: 0, cone: 60 },
  blade: { extra: CUT, fwd: 0.9, back: 0.5, spikes: -1, cone: 52 },
  hammer: { extra: SLAM, fwd: 0.6, back: 0.2, spikes: 0, cone: 84 },
  lance: { extra: HOOP, fwd: 2.1, back: 0.9, spikes: -1, cone: 26 },
  fists: { extra: TWIN, fwd: 0.5, back: 0.2, spikes: 1, cone: 66 },
  bow: { extra: HOOP, fwd: 1.3, back: 0.6, spikes: -2, cone: 34 },
  scythe: { extra: CLAWS, fwd: 0.7, back: 0.6, spikes: -1, cone: 70 },
};

export const IMPACT = {
  name: 'impact', layer: 'front',
  draw(pen, e) {
    const { t, seed, c, c2, a: R, b: strong, n } = e, style = e.style ?? STYLE.unarmed;
    const hold = 1.9 + strong * 0.6, p = span(t, hold, e.life), chunky = style.extra === SLAM;
    pen.at(e.X, e.Y, e.angle);
    flare(pen, R, t, e.life, strong, c);
    shockFront(pen, R, span(t, 0.6, e.life * 0.9), strong, c2);
    if (t < 4.5) rushLines(pen, R, t / 4.5, 5 + strong * 2, seed, c);
    if (style.extra === CLAWS) claws(pen, R, span(t, 0, e.life * 0.7), seed, c, strong);
    if (style.extra === HOOP) hoop(pen, R, span(t, 0.3, e.life * 0.8), c);
    if (style.extra === SLAM || style.extra === TWIN) slamRing(pen, R, span(t, 0.8, e.life * 0.75), c, seed, chunky);
    if (t < hold) {
      // The star, whole. An accent sheet lies half a step off underneath, so its spikes show between the others.
      const grow = 0.84 + 0.2 * t / hold, white = t < 1, ink = 2.4 + strong * 0.9;
      pen.begin(); pen.burst(0, 0, n, R * 1.06 * grow, R * 0.5, seed + 5, 180 / n, style.fwd * 0.5, style.back); pen.edge(ink); pen.fill(white ? c[1] : c2[2]);
      pen.begin();
      if (chunky) pen.crown(0, 0, n, R * 1.2 * grow, R * 0.6, seed, 0, style.fwd); else pen.burst(0, 0, n, R * 1.18 * grow, R * 0.48, seed, 0, style.fwd, style.back);
      pen.edge(ink * 0.7); pen.fill(white ? c[0] : c[2]);
      pen.begin();
      if (chunky) pen.crown(0, 0, n, R * 0.86 * grow, R * 0.46, seed, 0, style.fwd); else pen.burst(0, 0, n, R * 0.86 * grow, R * 0.38, seed, 0, style.fwd, style.back);
      pen.fill(c[1]);
      pen.begin(); pen.burst(0, 0, max(5, n - 3), R * 0.6 * grow, R * 0.28, seed + 1, 0, style.fwd, style.back); pen.fill(c[0]);
    } else if (p < 1) splinters(pen, R, n, p, seed, c, style);
    if (style.extra === CUT) cut(pen, R, t, e.life, seed, c);
  },
};

/** Two-sided lens flare along the launch axis: it tells you the direction before anything has moved. */
function flare(pen, R, t, life, strong, c) {
  const p = span(t, 0, life * 0.5);
  if (p >= 1 || strong < 1) return;
  const w = R * 0.1 * (1 - p) ** 1.5, x0 = lerp(-R * 1.7, R * 0.5, inQuad(p)), x1 = R * (2.1 + strong * 0.35) * (0.7 + 0.3 * outCubic(p));
  pen.begin(); pen.lens(x0, 0, x1, 0, w, 0, 0.45); pen.edge(1.6 * (1 - p)); pen.fill(c[1]);
}

/** Crescent that runs ahead of the victim. */
function shockFront(pen, R, p, strong, c) {
  if (strong < 1 || p <= 0 || p >= 1) return;
  const go = outQuint(p), x = lerp(-R * 0.75, R * 1.05, go), w = R * 0.5 * (1 - p) ** 1.2 + 0.6, half = 64 - 26 * go;
  pen.begin(); pen.crescent(x, 0, R * 1.3, 0, half, w); pen.edge(2.6 * (1 - p)); pen.fill(c[2]);
  pen.begin(); pen.crescent(x, 0, R * 1.28, 3, half * 0.82, w * 0.45); pen.fill(c[0]);
  if (strong < 2) return;
  const q = clampWindow(p, 0.1), xx = lerp(-R * 0.6, R * 1.75, outQuint(q));
  pen.begin(); pen.crescent(xx, 0, R * 0.95, 0, 48 - 24 * q, R * 0.2 * (1 - q) + 0.4); pen.fill(c[1]);
}
const clampWindow = (p, from) => (p <= from ? 0 : (p - from) / (1 - from));

/** Comic lines that rush into the contact point from behind. */
function rushLines(pen, R, q, count, seed, c) {
  pen.begin();
  for (let i = 0; i < count; i++) {
    const deg = 180 + (i - (count - 1) / 2) * (210 / count) + rnd2(seed, i + 9) * 8, r = deg * RAD;
    const r0 = R * (1.35 + 0.35 * rnd(seed, i) + q * 0.7), l = R * (0.55 + 0.8 * rnd(seed, i + 4)) * (1 - q);
    pen.shard(cos(r) * (r0 + l), sin(r) * (r0 + l), deg + 180, l, R * 0.035 + 1, 0.2);
  }
  pen.fill(c[0]);
}

/** The star comes apart: every spike leaves as its own splinter. They lean toward the launch direction; the ones behind are small and gone first. */
function splinters(pen, R, n, p, seed, c, style) {
  const fly = outCubic(p);
  for (let pass = 0; pass < 2; pass++) {
    pen.begin();
    for (let i = 0; i < n; i++) {
      const a0 = (360 / n * (i + 0.5 + 0.28 * rnd2(seed, i))) * RAD, r = a0 - 0.5 * sin(a0), deg = r / RAD, ahead = cos(r), dir = max(0, ahead);
      const life = 0.4 + 0.34 * dir + 0.26 * dir * rnd(seed, i + 70), q = p / life;
      if (q >= 1) continue;
      const far = (0.45 + 0.5 * rnd(seed, i + 30)) * (1 + dir * dir * style.fwd) * (ahead < -0.1 ? 0.75 : 1), left = 1 - q * q;
      const r0 = R * (0.2 + fly * 1.5 * far), l = R * 1.25 * far * left, w = R * 0.16 * left * (1 - q * 0.5) * (0.6 + 0.5 * far);
      if (pass) pen.fold(cos(r) * r0, sin(r) * r0, deg, l, w, 0.3); else pen.shard(cos(r) * r0, sin(r) * r0, deg, l, w, 0.3);
    }
    if (!pass) pen.edge(2.2 * (1 - p));
    pen.fill(pass ? c[2] : c[1]);
  }
}

/** Blade: one clean cut right through the contact point. It opens at once, then closes from its tail. */
function cut(pen, R, t, life, seed, c) {
  const p = span(t, 0, life * 0.62);
  if (p >= 1) return;
  const deg = 62 + 26 * rnd2(seed, 3), r = deg * RAD, l = R * 2.15, s = lerp(-1, 0.85, inQuad(p)), e = 0.75 + 0.35 * outCubic(p), w = R * 0.15 * (1 - p) ** 0.8;
  const x0 = cos(r) * l * s, y0 = sin(r) * l * s, x1 = cos(r) * l * e, y1 = sin(r) * l * e;
  pen.begin(); pen.lens(x0, y0, x1, y1, w, R * 0.2); pen.edge(2.2 * (1 - p) + 0.4); pen.fill(c[2]);
  pen.begin(); pen.lens(x0, y0, x1, y1, w * 0.55, R * 0.2); pen.fill(c[0]);
}

/** Lance and arrow: the point goes through a hoop of force, a ring seen almost edge-on and cut open on one side. */
function hoop(pen, R, p, c) {
  if (p <= 0 || p >= 1) return;
  const g = outQuint(p), x = R * 1.15 * g, r = R * (0.62 + 0.78 * g), w = R * 0.4 * (1 - p) ** 1.2, thin = 0.4, turn = 14 + 40 * p;
  if (w < 0.6) return;
  // The frame is squashed along the launch axis for the ring only.
  pen.a *= thin; pen.b *= thin;
  pen.begin(); pen.crescent(x / thin, 0, r, turn, 128 - 62 * p, w * 1.5);
  pen.edge(2.6 * (1 - p)); pen.fill(c[2]);
  pen.begin(); pen.crescent(x / thin, 0, r * 0.98, turn + 4, 96 - 50 * p, w * 0.7); pen.fill(c[0]);
  pen.a /= thin; pen.b /= thin;
}

/** Hammer and fists: a full ring. The hammer's is heavy and angular. */
function slamRing(pen, R, p, c, seed, heavy) {
  if (p <= 0 || p >= 1) return;
  const r = R * (0.55 + 1.15 * outQuint(p)), w = R * (heavy ? 0.36 : 0.24) * (1 - p) ** 1.5;
  if (w < 0.5) return;
  pen.begin(); pen.brokenRing(0, 0, r, w, heavy ? 5 : 4, seed % 360, seed, p * 0.9); pen.edge(2.4 * (1 - p)); pen.fill(c[heavy ? 3 : 2]);
  pen.begin(); pen.brokenRing(0, 0, r * 0.97, w * 0.5, heavy ? 5 : 4, seed % 360, seed, p); pen.fill(c[1]);
}

/** Scythe: three parallel claw marks that rake across. */
function claws(pen, R, p, seed, c, strong) {
  if (p >= 1) return;
  const count = strong > 0 ? 3 : 2, from = inQuad(p);
  for (let pass = 0; pass < 2; pass++) {
    pen.begin();
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * R * 0.52, l = R * (1.75 - Math.abs(off / R) * 0.7), w = R * 0.14 * (1 - p) ** 0.9 * (pass ? 0.5 : 1);
      pen.lens(off + R * 0.35, lerp(-l, l * 0.8, from), off - R * 0.35, l, w, -R * 0.55, 0.5);
    }
    if (!pass) pen.edge(2.2 * (1 - p));
    pen.fill(pass ? c[0] : c[2]);
  }
}

export function onHit(fx, ev, m) {
  const by = m?.fighters?.[ev.attacker] ?? null, s = ev.strength | 0, L = LEVEL[s], weapon = MATERIAL[ev.weapon] ? ev.weapon : 'unarmed';
  const mat = MATERIAL[weapon], acc = accentOf(by), style = STYLE[weapon] ?? STYLE.unarmed;
  const e = fx.play(IMPACT, ev.x, ev.y, 1, ev.angle);
  e.a = L.R; e.b = s; e.n = max(5, L.n + style.spikes); e.life = L.life; e.c = mat; e.c2 = acc; e.style = style;
  shards(fx, ev, L, mat, acc, style);
  fx.cut(ev.victim);
  const r = ev.angle * RAD;
  fx.shake(SHAKE[s] * (1 + 0.25 * (ev.charge || 0)), cos(r), sin(r));
  if (s === 3) heavy(fx, ev, mat);
}

/** Camera kick per strength, in screen pixels. */
const SHAKE = [2.5, 5, 9, 15];
/**
 * What the whole picture does is for the few hits that decide something: a white flash from a knockback of `white` on, a negative frame from `negative`
 * on (about every third of those knocks somebody out). `gap` ticks lie between two of them, so nothing ever strobes.
 */
const SCREEN = { white: 32, gap: 60, negative: 40, negativeGap: 180 };

/** What only the hardest hits get: speed lines, the camera leaning in, a white flash, and at the very top a negative frame. */
function heavy(fx, ev, mat) {
  const lines = fx.play(SPEED_LINES, ev.x, ev.y, 1, ev.angle);
  lines.a = 330; lines.b = 0.45; lines.c = mat;
  fx.punch(ev.x, ev.y, 1.05, 18);
  const kb = ev.kb ?? Infinity;
  if (fx.calm || kb < SCREEN.white || !fx.mayFlash(SCREEN.gap)) return;
  if (kb >= SCREEN.negative && fx.clock - fx.negated >= SCREEN.negativeGap) { fx.negated = fx.clock; fx.play(INVERT, ev.x, ev.y); }
  const white = fx.play(FLASH, ev.x, ev.y);
  white.a = 0.42; white.life = 7; white.delay = 2;
}

/** A few big pieces along the launch direction, the biggest in the middle, plus scraps that fall to the floor. */
function shards(fx, ev, L, mat, acc, style) {
  const p = fx.parts, n = fx.many(L.shards), floor = fx.floorAt(ev.x, ev.y), hold = 1 + (ev.strength > 1 ? 1 : 0);
  for (let j = 0; j < n; j++) {
    const u = n > 1 ? j / (n - 1) * 2 - 1 : 0, off = u * style.cone * 0.5 + (fx.rand() - 0.5) * 12, mid = 1 - Math.abs(u) * 0.55, v = L.speed * mid * fx.range(0.75, 1.15), r = (ev.angle + off) * RAD;
    const i = fling(fx, FRONT, SHARD, ev.x + cos(r) * L.R * 0.7, ev.y + sin(r) * L.R * 0.7, ev.angle + off, v, L.size * (0.55 + 0.45 * mid) * fx.range(0.8, 1.15), L.life * fx.range(0.75, 1.1), j % 3 === 1 ? acc[1] : mat[1]);
    p.drag[i] = 0.84; p.facet(i, j % 3 === 1 ? acc[2] : mat[2]); p.edge(i, 1.5); p.wait(i, hold);
  }
  const bits = fx.many(L.bits), heavy = style.extra === SLAM;
  for (let j = 0; j < bits; j++) {
    const deg = ev.angle + (fx.rand() - 0.5) * 170, r = deg * RAD;
    const i = fling(fx, FRONT, heavy ? ROCK : j & 1 ? SCRAP : TRI, ev.x + cos(r) * L.R * 0.4, ev.y + sin(r) * L.R * 0.4, deg, L.speed * fx.range(0.25, 0.6), L.size * fx.range(0.16, 0.28), fx.range(18, 34), j % 3 ? mat[1] : acc[2]);
    p.grav[i] = 0.46; p.drag[i] = 0.95; p.floor[i] = floor; p.facet(i, mat[3]); p.wait(i, hold);
  }
}
