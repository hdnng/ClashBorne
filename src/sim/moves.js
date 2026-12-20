// Move lookups: which move a button means, how long it takes for a given DEX, how it carries the fighter, what it can reach.
// The schema and the registry itself live in src/data/moves/index.js.
import { T } from '../data/tuning.js';
import { MOVES, moveIdFor } from '../data/moves/index.js';
import { dcos, dsin } from './fixed.js';

/** @typedef {import('../data/moves/index.js').Move} Move */
/** @typedef {import('../data/moves/index.js').HitData} HitData */

export { moveIdFor };

/** @returns {?Move} null when nothing is registered under this id */
export const getMove = id => MOVES.get(id) ?? null;
export const allMoveIds = () => [...MOVES.keys()];

/**
 * Length of each phase in ticks for a fighter with this DEX.
 * @param {Move} move
 * @param {number} dex
 * @param {boolean} [connected]  Use the short recovery of a move that hit
 * @returns {[number, number, number]} startup, active, recovery
 */
export function effectiveLengths(move, dex, connected = false) {
  const n = dex - T.stats.mid, recovery = connected ? move.recoveryHit : move.recovery;
  return [
    Math.max(3, Math.round(move.startup * (1 - T.stats.dexStartup * n))),
    move.active,
    Math.max(4, Math.round(recovery * (1 - T.stats.dexRecovery * n))),
  ];
}

const NO_SHAPES = [];
/**
 * Capsules [x0, y0, x1, y1, r] of a hit on tick `k` of its window, relative to the feet and facing right.
 * Data that covers fewer ticks than the window holds its last entry, so a shape that does not change needs only one.
 * @param {HitData} hit
 */
export const hitShapes = (hit, k) => hit.ticks[Math.min(k, hit.ticks.length - 1)] ?? NO_SHAPES;

/** Latest value the motion keys have given `name` by phase time `t`, or undefined. */
export function keyedValue(move, name, t) {
  let value;
  for (const key of move.motion) {
    if (key.t > t) break;
    if (key[name] !== undefined) value = key[name];
  }
  return value;
}

/**
 * Fire every motion key that is due at phase time `t`.
 * @param {Move} move
 * @param {number} next  Index of the first key that has not fired yet
 * @param {{ vx: number, vy: number, face: number }} body
 * @returns {number} the new `next`
 */
export function applyMotion(move, next, t, body) {
  for (; next < move.motion.length && move.motion[next].t <= t; next++) {
    const { mul, vx, vy } = move.motion[next];
    if (mul !== undefined) { body.vx *= mul; body.vy *= mul; }
    if (vx !== undefined) body.vx = vx * body.face;
    if (vy !== undefined) body.vy = vy;
  }
  return next;
}

const reaches = new WeakMap();
/**
 * Everything a move can hit, as one box around the spot where the fighter stands when the button goes down, facing right.
 * Includes the way the move carries the fighter by itself and the flight of its arrows, at standard DEX.
 * @returns {{ x0: number, y0: number, x1: number, y1: number }}
 */
export function moveReach(moveId) {
  const move = getMove(moveId);
  let box = reaches.get(move);
  if (!box) reaches.set(move, box = measureReach(move));
  return box;
}

const FALL_WORTH_MEASURING = 60; // ticks; by then a ground pound has landed or left the screen

function measureReach(move) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const cover = (x, y, r) => {
    box.x0 = Math.min(box.x0, x - r); box.x1 = Math.max(box.x1, x + r);
    box.y0 = Math.min(box.y0, y - r); box.y1 = Math.max(box.y1, y + r);
  };
  const coverHit = (hit, k, dx, dy) => {
    for (const [x0, y0, x1, y1, r] of hitShapes(hit, k)) { cover(x0 + dx, y0 + dy, r); cover(x1 + dx, y1 + dy, r); }
  };

  const body = { x: 0, y: 0, vx: 0, vy: 0, face: 1 };
  const active = move.untilLand ? Math.min(move.active, FALL_WORTH_MEASURING) : move.active;
  for (let tick = 0, next = 0; tick < move.startup + active; tick++) {
    const k = tick - move.startup, t = k < 0 ? tick / move.startup : 1 + k / move.active;
    next = applyMotion(move, next, t, body);
    if (body.vy !== 0) body.vy += T.move.gravity * (keyedValue(move, 'grav', t) ?? 1);
    body.x += body.vx; body.y += body.vy;
    for (const hit of move.hits) if (k >= hit.from && k < hit.to) coverHit(hit, k - hit.from, body.x, body.y);
  }
  for (const hit of move.landHits) coverHit(hit, 0, 0, 0);
  for (const p of move.projectiles) {
    let x = p.x, y = p.y, vy = dsin(p.angle) * p.speed;
    for (let i = 0; i < p.life; i++) {
      cover(x, y, p.r);
      vy += p.grav * T.move.gravity;
      x += dcos(p.angle) * p.speed; y += vy;
    }
    cover(x, y, p.r);
  }
  return box;
}
