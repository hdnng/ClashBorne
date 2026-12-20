// The blast when a fighter leaves the arena, and the grand version of it that ends the match.
import { BEHIND, FRONT, GLINT, SCRAP, SHARD, TRI } from './particles.js';
import { PAPER, playerColor, ramp } from './palette.js';
import { RAD, clamp01, cos, inCubic, inQuad, lerp, max, min, outCubic, outQuint, rnd, rnd2, sin, span } from './pen.js';
import { fling } from './basics.js';
import { FLASH, INVERT, SPEED_LINES, SWEEP } from './screen.js';

/** Direction into the arena from each blast line. */
const INWARD = { l: 0, r: 180, t: 90, b: -90 };
const rect = { l: 0, r: 0, t: 0, b: 0 };

/**
 * One sheet of the beam: a column with swept teeth along both flanks that ends in a spike. Local +x points into the arena.
 * `tail`..`head` is the part that still exists, `w` its half width at the root, `root` the length of the point it trails once it has let go.
 */
function column(pen, tail, head, w, teeth, seed, flow, root) {
  const l = head - tail, dx = l / teeth, scroll = flow - Math.floor(flow), id = Math.floor(flow);
  pen.m(tail, -w * 0.9);
  for (let i = 0; i < teeth; i++) {
    const u = (i + scroll) / teeth, h = rnd(seed, i - id + 500), x = tail + l * u, g = w * (0.34 + 0.66 * (1 - u) ** 1.4);
    pen.l(x + dx * (0.5 + 0.35 * h), -g * (1.1 + 0.55 * h)); pen.l(x + dx * 0.42, -g * (0.66 + 0.1 * h));
  }
  pen.l(head + w * 1.1, 0);
  for (let i = teeth - 1; i >= 0; i--) {
    const u = (i + scroll) / teeth, h = rnd(seed, i - id + 700), x = tail + l * u, g = w * (0.34 + 0.66 * (1 - u) ** 1.4);
    pen.l(x + dx * 0.34, g * (0.66 + 0.1 * h)); pen.l(x + dx * (0.4 + 0.4 * h), g * (1.1 + 0.55 * h));
  }
  pen.l(tail, w * 0.9);
  if (root > 1) pen.l(tail - root, 0);
  pen.z();
}

export const BLAST = {
  name: 'blast', life: 40, layer: 'front',
  draw(pen, e) {
    const { t, seed, c, len: L, a: W } = e, life = e.life;
    pen.at(e.X, e.Y, e.angle);
    rays(pen, e, t, seed, c, L, W);
    fronts(pen, t, life, c, W, L);
    // The beam shoots out, stands for a few frames, then its root lets go and it thins to a needle that flies into the arena.
    const reach = outQuint(span(t, 0, 7)), leave = span(t, 9, life * 0.8), tail = L * 1.02 * inQuad(leave), head = L * (0.5 + 0.5 * reach) + L * 0.1 * leave;
    const w = W * (t < 2 ? 1.25 : 1.04) * (1 - leave) ** 1.25 * (0.94 + 0.08 * sin(t * 2.4));
    if (w > 1.5 && tail < head - 10) {
      const flow = t * 0.42, root = min(tail, w * 4.5 * span(leave, 0, 0.12));
      pen.begin(); column(pen, tail, head, w, 7, seed, flow, root); pen.edge(6 * (1 - leave) + 1); pen.fill(t < 1.5 ? PAPER : c[3]);
      pen.begin(); column(pen, tail, head * 0.95, w * 0.82, 7, seed + 1, flow * 1.2, root); pen.fill(t < 1.5 ? PAPER : c[2]);
      pen.begin(); column(pen, tail, head * 0.84, w * 0.54, 6, seed + 2, flow * 1.5, root); pen.fill(c[1]);
      pen.begin(); column(pen, tail, head * 0.7, w * 0.28, 5, seed + 3, flow * 1.9, root); pen.fill(c[0]);
    }
    crash(pen, t, seed, c, W);
  },
};

/** Long cut rays that fan out from the crossing point behind the beam. */
function rays(pen, e, t, seed, c, L, W) {
  const p = span(t, 0, 20);
  if (p >= 1) return;
  for (let pass = 0; pass < 2; pass++) {
    pen.begin();
    for (let i = pass; i < 12; i += 2) {
      const deg = -78 + 156 * (i + 0.5 + 0.3 * rnd2(seed, i + 3)) / 12, q = clamp01(p * (1.1 + 0.7 * rnd(seed, i + 9)));
      const far = L * (0.46 + 0.4 * rnd(seed, i + 20)) * outCubic(min(1, p * 3)), from = far * inQuad(q), l = far - from;
      if (l < 8) continue;
      const r = deg * RAD;
      pen.shard(cos(r) * (from + W * 0.3), sin(r) * (from + W * 0.3), deg, l, W * 0.13 * (1 - q) + 1, 0.22);
    }
    pen.edge(2.5 * (1 - p)); pen.fill(c[pass ? 1 : 2]);
  }
}

/** Two shock fronts roll into the arena. */
function fronts(pen, t, life, c, W, L) {
  for (let i = 0; i < 2; i++) {
    const p = span(t, 1 + i * 4, life * (0.62 + i * 0.16));
    if (p <= 0 || p >= 1) continue;
    const r = lerp(W * 0.8, L * (0.66 + 0.1 * i), outQuint(p)), w = W * (0.5 - i * 0.16) * (1 - p) ** 1.4;
    pen.begin(); pen.crescent(0, 0, r, 0, 74 - 22 * p, w); pen.edge(3.5 * (1 - p)); pen.fill(c[i ? 1 : 2]);
    pen.begin(); pen.crescent(0, 0, r * 0.99, 4, 56 - 20 * p, w * 0.42); pen.fill(c[0]);
  }
}

/** The bright star where the line was crossed. */
function crash(pen, t, seed, c, W) {
  const p = span(t, 0, 15);
  if (p >= 1) return;
  const r = W * (1.5 + 0.5 * outQuint(p)) * (1 - inCubic(p)), g = r * 0.5 * (1 - 0.6 * p);
  pen.begin(); pen.crown(0, 0, 11, r * 1.16, g * 1.3, seed, t * 2, 0.4); pen.edge(5 * (1 - p)); pen.fill(t < 1.5 ? PAPER : c[2]);
  pen.begin(); pen.burst(0, 0, 10, r * 0.92, g, seed + 4, -t * 2, 0.5); pen.fill(c[1]);
  pen.begin(); pen.burst(0, 0, 8, r * 0.64, g * 0.7, seed + 8, t, 0.6); pen.fill(c[0]);
}

export function onKo(fx, ev, m) {
  const f = m?.fighters?.[ev.id] ?? null, c = ramp(playerColor(f, m)), angle = INWARD[ev.side] ?? 0, r = angle * RAD, ix = cos(r), iy = sin(r);
  fx.cut(ev.id);
  // The crossing point is usually just outside the picture: make the beam long enough to be seen.
  const zoom = fx.camera?.view ? fx.camera.view(1).zoom : 0.7;
  const hidden = fx.camera?.rect ? outside(fx.camera.rect(1, rect), ev) : 0;
  const e = fx.play(BLAST, ev.x, ev.y, 1, angle);
  e.c = c; e.len = min(1500, hidden + 560 / max(0.6, min(1, zoom))); e.a = ev.last ? 150 : 118; e.life = ev.last ? 52 : 40;
  debris(fx, ev, angle, c, e.len, ev.last ? 1.5 : 1);
  fx.shake(ev.last ? 30 : 22, -ix, -iy);
  fx.punch(ev.x + ix * 300, ev.y + iy * 300, ev.last ? 1.16 : 1.09, ev.last ? 54 : 34);
  const lines = fx.play(SPEED_LINES, ev.x, ev.y, 1, angle);
  lines.a = ev.last ? 300 : 380; lines.b = ev.last ? 1 : 0.7; lines.c = c; lines.life = ev.last ? 14 : 10;
  if (!ev.last) { if (!fx.calm) { const s = fx.play(FLASH, ev.x, ev.y); s.a = 0.4; s.life = 5; } return; }
  const sweep = fx.play(SWEEP, ev.x, ev.y, 1, ev.side === 't' || ev.side === 'b' ? (ev.x > 0 ? 180 : 0) : angle);
  sweep.c = c; sweep.n = fx.calm ? 1 : 0;
  if (!fx.calm) { const inv = fx.play(INVERT, ev.x, ev.y); inv.life = 2; }
}

/** How far a point lies outside the visible rectangle. */
const outside = (v, p) => max(0, v.l - p.x, p.x - v.r, v.t - p.y, p.y - v.b);

/** Big splinters fly in, confetti drifts down for a good second. */
function debris(fx, ev, angle, c, L, gain) {
  const p = fx.parts, floor = fx.floorAt(ev.x * 0.7, -2000);
  for (let j = 0, n = fx.many(13 * gain); j < n; j++) {
    const off = ((j + 0.5) / n - 0.5) * 96 + (fx.rand() - 0.5) * 14, v = fx.range(26, 62) * (1 - Math.abs(off) / 130) * (L / 800);
    const i = fling(fx, FRONT, SHARD, ev.x, ev.y, angle + off, v, fx.range(38, 92), fx.range(24, 42), c[1]);
    p.drag[i] = 0.9; p.facet(i, c[2]); p.edge(i, 2.4); p.wait(i, 2);
  }
  for (let j = 0, n = fx.many(44 * gain); j < n; j++) {
    const i = fling(fx, j % 3 ? FRONT : BEHIND, j % 5 === 0 ? TRI : SCRAP, ev.x, ev.y, angle + (fx.rand() - 0.5) * 128, fx.range(12, 64) * (L / 800), fx.range(6, 13), fx.range(58, 104), j % 4 === 0 ? PAPER : c[1 + j % 2]);
    p.drag[i] = 0.92; p.grav[i] = 0.16; p.facet(i, c[3]); p.len[i] = fx.range(1, 1.7); p.vr[i] = (fx.rand() - 0.5) * 18; p.floor[i] = floor; p.wait(i, 1);
  }
  for (let j = 0, n = fx.many(8 * gain); j < n; j++) {
    const i = fling(fx, FRONT, GLINT, ev.x, ev.y, angle + (fx.rand() - 0.5) * 110, fx.range(14, 48) * (L / 800), fx.range(16, 34), fx.range(26, 54), c[0]);
    p.drag[i] = 0.9; p.wait(i, 4 + (j * 2) % 9);
  }
}
