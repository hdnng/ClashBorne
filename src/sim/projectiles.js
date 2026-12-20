// Arrows: whatever a move sends flying on its own. (x, y) is the tip; the shaft trails `len` behind it along the velocity.
// Their hits are resolved by combat.js in the same pass as melee.
//
// Fields on top of state.js createProjectile():
//   moveStart  tick on which the move that fired it began, so that a hit can tell whether that move is still running
//   stuck      it has hit a solid block. vx and vy keep the direction it came from, for drawing
//   stuckT     ticks since then
import { T } from '../data/tuning.js';
import { EV } from './events.js';
import { dcos, dsin, len as length } from './fixed.js';
import { createProjectile } from './state.js';

const STUCK_TICKS = 20;

/**
 * @param {Object} m     Match
 * @param {import('./state.js').FighterState} f  The archer
 * @param {import('../data/moves/index.js').ShotData} spec
 * @param {import('./state.js').ActiveMove} move  The move that fires it
 */
export function spawnProjectile(m, f, spec, move) {
  // With the bow pressed against a wall, the arrow starts on the near side of it and sticks there.
  const y = f.y + spec.y, reach = spec.x * f.face, x = f.x + reach * clearWay(m, f.x, y, reach, 0);
  const p = Object.assign(createProjectile(m.nextUid(), spec.kind, f.id, f.team, x, y), {
    vx: dcos(spec.angle) * spec.speed * f.face, vy: dsin(spec.angle) * spec.speed,
    life: spec.life, grav: spec.grav, r: spec.r, len: spec.len, pierce: spec.pierce, hit: spec.hit,
    face: f.face, moveId: move.id, moveStart: move.started, charge: move.charge, stuck: false, stuckT: 0,
  });
  m.projectiles.push(p);
  m.emit(EV.PROJECTILE, { uid: p.uid, owner: p.owner, kind: p.kind, x, y, vx: p.vx, vy: p.vy });
}

export function updateProjectiles(m) {
  const list = m.projectiles;
  let kept = 0;
  for (const p of list) {
    if (!p.dead) advance(m, p);
    if (!p.dead) list[kept++] = p;
  }
  list.length = kept;
}

function advance(m, p) {
  if (p.stuck) {
    if (p.stuckT++ === 0) emitEnd(m, p, 'wall'); // one tick late, because a body right in front of the wall would have taken it first
    if (p.stuckT > STUCK_TICKS) p.dead = true;
    return;
  }
  if (p.t >= p.life) { endProjectile(m, p, 'expire'); return; }
  p.t++;
  p.vy += p.grav * T.move.gravity;
  const clear = clearWay(m, p.x, p.y, p.vx, p.vy);
  p.x += p.vx * clear; p.y += p.vy * clear;
  p.stuck = clear < 1;
}

/** Take a projectile out of play. It stays in the list until the next tick, so that it is drawn where it ended. */
export function endProjectile(m, p, reason) {
  p.dead = true;
  emitEnd(m, p, reason);
}

const emitEnd = (m, p, reason) => m.emit(EV.PROJECTILE_END, { uid: p.uid, owner: p.owner, kind: p.kind, x: p.x, y: p.y, vx: p.vx, vy: p.vy, reason });

/** Can it hurt anyone on this tick? It still can on the tick it strikes a wall: whoever stood in front of the wall was in its way. */
export const isFlying = p => !p.dead && p.stuckT === 0;

/** World capsule [x0, y0, x1, y1, r] of the shaft, long enough to cover everything it passed during this tick. */
export function projectileShape(p, out = []) {
  const speed = length(p.vx, p.vy) || 1, back = Math.max(p.len / speed, 1);
  out[0] = p.x - p.vx * back; out[1] = p.y - p.vy * back; out[2] = p.x; out[3] = p.y; out[4] = p.r;
  return out;
}

// Where a moving coordinate `a` enters and leaves the range lo..hi, in multiples of its step `d`.
const enters = (a, d, lo, hi) => (d > 0 ? (lo - a) / d : d < 0 ? (hi - a) / d : a < lo || a > hi ? Infinity : -Infinity);
const leaves = (a, d, lo, hi) => (d > 0 ? (hi - a) / d : d < 0 ? (lo - a) / d : Infinity);

/** How much of the step (dx, dy) from (x, y) is free of solid blocks: 1 = all of it. Soft platforms let arrows through. */
function clearWay(m, x, y, dx, dy) {
  let clear = 1;
  for (const s of m.stage.platforms) {
    if (!s.solid || !s.active) continue;
    const enter = Math.max(enters(x, dx, s.x0, s.x1), enters(y, dy, s.y, s.y + s.h));
    const leave = Math.min(leaves(x, dx, s.x0, s.x1), leaves(y, dy, s.y, s.y + s.h));
    if (enter <= leave && leave >= 0 && enter < clear) clear = Math.max(0, enter);
  }
  return clear;
}
