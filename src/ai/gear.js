// Things: which ones to pick up, what to do with them, and what to keep away from.
import { clamp } from '../sim/fixed.js';
import { T } from '../data/tuning.js';
import { BODY } from '../sim/constants.js';
import { getCharacter } from '../data/characters.js';
import { arsenalOf } from './arsenal.js';

const GRASP = 50;
const MIDDLE = (BODY.HURT_Y0 + BODY.HURT_Y1) / 2, HAND = -74, DIAGONAL = 0.7071067811865476;

/** What a loose weapon would be worth in this fighter's hands. Forms he cannot wield become the one of his two that he did not hold last. */
function worthOf(f, what) {
  const [a, b] = getCharacter(f.charId).weapons, worth = w => arsenalOf(f.charId, w).worth;
  if (what === a || what === b) return worth(what);
  const last = f.weapon !== 'unarmed' ? f.weapon : f.lastWeapon;
  return last === a ? worth(b) : last === b ? worth(a) : (worth(a) + worth(b)) / 2; // the first one is anybody's guess
}

/** How much better off the fighter is with this item, in points of expected damage. 0 or less: leave it. */
export function itemValue(it, f, interest) {
  if (it.kind === 'gadget') return f.gadget || (it.state !== 'fall' && it.state !== 'ground') ? 0 : 2.4 * interest;
  if (it.state === 'fly' || it.owner === f.id && it.state === 'fall') return 0;
  const gain = worthOf(f, it.what) - arsenalOf(f.charId, f.weapon).worth;
  return f.weapon === 'unarmed' ? (gain > 0 ? (8 + gain * 6) * interest : 0) : gain > 0.12 ? 1.5 : 0;
}

/** Can a fighter at `b` pick this up from where he is? With a margin: hands are slower than eyes. */
export function inReach(b, it) {
  const dx = it.x - b.x, dy = clamp(it.y, b.y - 100, b.y - 14) - it.y;
  return dx * dx + dy * dy < GRASP * GRASP;
}

/**
 * Where to throw what the fighter holds, to hit the target of `look`.
 * @param {{ dx: number, dy: number, p: number, at: number }} best  Receives the answer; p = 0 if there is none
 */
export function aimThrow(best, look, me, what, w) {
  const t = T.items, gadget = what === 'bomb' || what === 'orb' || what === 'mine';
  const [speed, lift] = gadget ? t.toss[what] : [t.throwSpeed, 0], r = (gadget ? t.radius[what] * 0.7 : t.hitRadius) + BODY.HURT_R;
  best.p = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx === 0 && dy === 0) || (me.grounded && dy > 0)) continue;
      const k = dx !== 0 && dy !== 0 ? DIAGONAL : 1, floor = w.below(1, me.x, me.y), bottom = floor < 0 ? Infinity : w.top(1, floor);
      let x = me.x + dx * k * 24 + me.vx * t.release, y = me.y + HAND + dy * k * 22, vy = dy * k * speed - (dy !== 0 ? 0 : lift), p = 0, at = 0;
      for (let i = 1; i <= 40; i++) {
        const tick = t.release + i;
        if (tick >= look.futures[0].path.x.length) break;
        if (gadget) vy = Math.min(vy + t.gadgetGravity, t.gadgetMax); else if (i > t.throwGravityAfter) vy += t.throwGravity;
        x += dx * k * speed; y += vy;
        if (y > bottom) { if (what !== 'orb') break; y = bottom; vy = -t.orbHop; }
        let sum = 0;
        for (let j = 0; j < look.n; j++) {
          const f = look.futures[j], ex = f.path.x[tick] - x, ey = Math.max(0, Math.abs(f.path.y[tick] + MIDDLE - y) - 40);
          if ((tick < f.from || tick >= f.to) && ex * ex + ey * ey < r * r) sum += f.weight;
        }
        if (sum > p) { p = sum; at = tick; }
      }
      p *= 1 - at * 0.008;
      if (p > best.p) { best.p = p; best.dx = dx; best.dy = dy; best.at = at; }
    }
  }
  return best;
}

/** Ticks until a bomb that sticks to the bot itself goes off, Infinity if there is none. */
export function fuseOnBody(senses) {
  let least = Infinity;
  for (const it of senses.items) if (it.what === 'bomb' && it.state === 'stuck' && it.stuckTo === senses.self) least = Math.min(least, it.life);
  return least;
}

/** Is the floor between x0 and x1 free of mines and burning bombs? Where the bot stands already does not count. */
export function isClear(senses, hostile, x0, x1, y, k) {
  if (!senses.items.some(it => it.kind === 'gadget' && (it.state === 'stuck' || it.state === 'armed' || it.state === 'triggered'))) return true;
  if (trouble(senses, hostile, x0, y, k) > 0) return true;
  const n = Math.ceil(Math.abs(x1 - x0) / 45);
  for (let i = 1; i <= n; i++) if (trouble(senses, hostile, x0 + (x1 - x0) * i / n, y, k) > 0) return false;
  return true;
}

/**
 * Trouble lying around at x on the floor at height y: 0 = fine, 1 = do not stand there. Bombs count only while the fuse is short.
 * @param {number} k  Ticks from now
 */
export function trouble(senses, hostile, x, y, k) {
  let worst = 0;
  for (const it of senses.items) {
    if (it.kind !== 'gadget' || !(it.owner === senses.self || hostile(it.team))) continue;
    const mine = it.what === 'mine' && it.state !== 'fly' && it.state !== 'fall' && it.state !== 'ground', bomb = it.what === 'bomb' && it.state === 'stuck';
    if ((!mine && !(bomb && it.life - k < 45 && it.life - k > -2)) || it.stuckTo === senses.self) continue;
    const r = (mine ? T.items.mineRange : T.items.bombRadius) + BODY.HURT_R + 14, dx = Math.abs(it.x - x), dy = Math.max(0, it.y - y - 10, y - 125 - it.y);
    if (dx * dx + dy * dy < r * r) worst = Math.max(worst, 1 - dx / r * 0.4);
  }
  return worst;
}
