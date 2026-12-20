// Small building blocks shared by every effect module: particle sprays, the expanding ring, the puff of smoke.
import { FRONT, BEHIND, DROP, EMBER, GLINT, PETAL, PUFF, ROCK, SCRAP, SHARD, SHEET, SPARK, STREAK, THORN, TRI } from './particles.js';
import { toRamp } from './palette.js';
import { RAD, cos, lerp, outQuint, sin } from './pen.js';

/** Shape names accepted by `fx.burst({ shape })`. */
export const SHAPES = Object.freeze({
  shard: SHARD, tri: TRI, scrap: SCRAP, puff: PUFF, spark: SPARK, drop: DROP, petal: PETAL, glint: GLINT, sheet: SHEET, rock: ROCK, ember: EMBER, thorn: THORN, streak: STREAK,
});

/** One particle flying along `deg`. Returns its slot. Shards and thorns start pointing where they fly. */
export function fling(fx, layer, shape, x, y, deg, speed, size, life, color) {
  const r = deg * RAD, p = fx.parts, i = p.add(layer, shape, x, y, cos(r) * speed, sin(r) * speed, size, life, color);
  if (shape === SHARD || shape === THORN) { p.rot[i] = deg; p.vr[i] = 0; }
  return i;
}

/** One cut paper puff: drifts, grows, and is eaten away into a sickle. `tones` = [lit side, body, edge]. Returns its slot. */
export function smoke(fx, layer, x, y, vx, vy, size, life, tones) {
  const p = fx.parts, i = p.add(layer, PUFF, x, y, vx, vy, size, life, tones[1]);
  p.drag[i] = 0.87; p.grav[i] = -0.05; p.vr[i] *= 0.12;
  p.facet(i, tones[0]);
  if (size > 10) p.edge(i, 1.5, tones[2]);
  return i;
}

/** Public particle spray, see Fx.burst. Angles are authored facing right and mirrored by `face`, as everywhere. */
export function burst(fx, o) {
  const c = toRamp(o.colors), n = fx.many(o.n ?? 8), p = fx.parts, shape = SHAPES[o.shape ?? 'shard'] ?? SHARD, layer = o.layer === 'behind' ? BEHIND : FRONT;
  const speed = o.speed ?? 8, size = o.size ?? 10, life = o.life ?? 20, spread = o.spread ?? 360, angle = o.angle ?? -90, r0 = o.r0 ?? 0, delay = o.delay ?? 0;
  for (let j = 0; j < n; j++) {
    // Evenly spaced with jitter reads as a designed burst; pure noise clumps.
    const a = angle + spread * ((j + 0.5 + (fx.rand() - 0.5) * 0.9) / n - 0.5), deg = o.face < 0 ? 180 - a : a, v = speed * fx.range(0.45, 1.1), r = deg * RAD;
    const i = fling(fx, layer, shape, o.x + cos(r) * r0, o.y + sin(r) * r0, deg, v, size * fx.range(0.6, 1.25), life * fx.range(0.65, 1.15), c[j % 3 === 0 ? 1 : 2]);
    p.grav[i] = o.gravity ?? 0; p.drag[i] = o.drag ?? 0.9;
    if (o.ink) p.edge(i, o.ink);
    if (shape !== SPARK && shape !== STREAK && shape !== DROP) p.facet(i, c[shape === PUFF ? 0 : shape === SHEET ? 2 : 3]);
    if (shape === SHEET) p.col[i] = p.colorId(c[1]);
    if (o.floor) p.floor[i] = o.floor === true ? fx.floorAt(o.x, o.y) : o.floor;
    if (delay) p.wait(i, delay);
  }
}

/** Expanding ring of cut crescents. a: start radius, b: end radius, g: width, h: vertical squash, n: pieces, len: ink edge. */
export const RING = {
  name: 'ring', life: 16, layer: 'front',
  draw(pen, e) {
    const p = outQuint(e.k), r = lerp(e.a, e.b, p), w = e.g * (1 - e.k) ** 1.4;
    if (w < 0.4) return;
    pen.begin(); pen.brokenRing(0, 0, r, w, e.n, e.angle + e.seed % 360, e.seed, e.k * e.k, e.h);
    pen.edge(e.len * (1 - e.k)); pen.fill(e.c[2]);
    if (w < 4) return;
    pen.begin(); pen.brokenRing(0, 0, r * 0.985, w * 0.45, e.n, e.angle + e.seed % 360, e.seed, e.k, e.h);
    pen.fill(e.c[0]);
  },
};
