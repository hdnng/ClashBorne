// Foot-slide measurement for the animation audit. Drives the real animator with the movement of the game and looks at the bones only: it does
// not trust the foot system's own idea of what is planted. Works in Node.
import { Animator } from './animator.js';
import { Puppet } from './drive.js';
import { rigPoint } from './rig.js';

/** A sole point this close to the ground (wu) counts as touching it. */
const TOUCH = 0.35;

/**
 * Drift of the ground contact of one foot between two ticks. A foot that touches the ground must have at least one point that stays put: the
 * heel while the toes come down, the ball while the heel comes up. So the drift is the smaller of both, over points that touch in both ticks.
 * @returns {number} wu, or NaN when the foot is in the air
 */
export function contactDrift(now, before, side, turned) {
  let best = NaN;
  // Turning on the spot swings heel and toes around the middle of the sole. Only that middle has to stay.
  if (turned) return now[`heel${side}`].y < -TOUCH || before[`heel${side}`].y < -TOUCH ? NaN : Math.abs(now[`sole${side}`].x - before[`sole${side}`].x);
  for (const p of [`heel${side}`, `ball${side}`]) {
    const a = now[p], b = before[p];
    if (a.y < -TOUCH || b.y < -TOUCH) continue;
    const d = Math.abs(a.x - b.x);
    best = Number.isNaN(best) ? d : Math.min(best, d);
  }
  return best;
}

const POINTS = { heelN: 'heelN', ballN: 'ballN', soleN: 'ankleN', toeN: 'toeN', heelF: 'heelF', ballF: 'ballF', soleF: 'ankleF', toeF: 'toeF' };
/** World positions of heel, ball, toe and ankle of both feet. `a`: { rig, body, x, face } of an animator or of anything that looks like one. */
export const soles = a => Object.fromEntries(Object.entries(POINTS).map(([as, p]) => { const q = rigPoint(a.rig, a.body, p, { x: 0, y: 0 }); return [as, { x: a.x + q.x * a.face, y: q.y }]; }));
/** The same feet after a turn: the near one has become the far one. */
export const swapSides = s => ({ heelN: s.heelF, ballN: s.ballF, soleN: s.soleF, toeN: s.toeF, heelF: s.heelN, ballF: s.ballN, soleF: s.soleN, toeF: s.toeN });

/**
 * What the puppet does. Whether a foot slips when something changes depends on the moment of the cycle, so those cases are played `sweep` times, with
 * the change one tick later each time: long enough for one whole cycle of the slowest walk or run. `from` and `ticks` count from the change on.
 */
const WALK = 44, RUN = 30;
const CASES = {
  walk: { from: 30, ticks: 150, script: () => ({ dir: 1, walk: true }) },
  run: { from: 60, ticks: 200, script: () => ({ dir: 1 }) },
  start: { from: 0, ticks: 45, script: () => ({ dir: 1 }) },
  stop: { sweep: RUN, after: 45, from: -2, ticks: 40, script: t => ({ dir: t < 0 ? 1 : 0 }) },
  walkStop: { sweep: WALK, after: 30, from: -2, ticks: 34, script: t => ({ dir: t < 0 ? 1 : 0, walk: true }) },
  walkTurn: { sweep: WALK, after: 30, from: -2, ticks: 44, script: t => ({ dir: t < 0 ? 1 : -1, walk: true }) },
  runTurn: { sweep: RUN, after: 45, from: -2, ticks: 50, script: t => ({ dir: t < 0 ? 1 : -1 }) },
  walkDance: { sweep: WALK, after: 30, from: -2, ticks: 50, script: t => ({ dir: t < 0 || (t >= 7 && t < 21) ? 1 : -1, walk: true }) },
  runDance: { sweep: RUN, after: 45, from: -2, ticks: 60, script: t => ({ dir: t < 0 || (t >= 12 && t < 26) ? 1 : -1 }) },
};
/** Names of all cases. */
export const SLIDE_CASES = Object.freeze(Object.keys(CASES));

/**
 * @param {Object} o
 * @param {string|null} [o.charId]
 * @param {string} [o.weapon]
 * @param {number} [o.spd]           SPD stat, 3..9
 * @param {string[]} [o.cases]       Subset of walk run start stop walkStop walkTurn runTurn walkDance runDance (turn back at once and again)
 * @returns {{ max: number, mean: number, cases: Object<string, { max: number, mean: number, planted: number, worstTick: number, worstAt: number, grounded: number }> }}
 *   Drift in wu per tick. `planted` = foot ticks on the ground, `grounded` = share of ticks with at least one foot down, `worstTick` = tick of the
 *   largest drift, `worstAt` = tick at which the change came in that run. worstTick - worstAt is how long after the turn or stop it happened.
 */
export function measureFootSlide({ charId = null, weapon = 'unarmed', spd = 5.5, cases = SLIDE_CASES } = {}) {
  const out = { max: 0, mean: 0, cases: {} }; let sum = 0, count = 0;
  for (const name of cases) {
    const c = CASES[name], r = { max: 0, mean: 0, planted: 0, worstTick: -1, worstAt: 0, grounded: 0 }; let s = 0, down = 0, n = 0;
    for (let k = 0; k < (c.sweep ?? 1); k++) {
      const at = c.sweep ? c.after + k : 0, puppet = new Puppet({ spd, weapon }), anim = new Animator({ charId });
      for (let t = 0; t < 30; t++) anim.update(puppet.step({}));
      let before = soles(anim), facing = anim.face;
      for (let t = -at; t < c.ticks; t++) {
        anim.update(puppet.step(c.script(t, puppet)));
        const now = soles(anim);
        // Turning around swaps which foot is the near one; compare each with itself.
        const turned = facing !== anim.face, was = turned ? swapSides(before) : before;
        facing = anim.face; before = now;
        if (t < c.from) continue;
        let any = false;
        for (const side of ['N', 'F']) {
          const d = contactDrift(now, was, side, turned);
          if (Number.isNaN(d)) continue;
          any = true; s += d; r.planted++;
          if (d > r.max) { r.max = d; r.worstTick = t + at; r.worstAt = at; }
        }
        if (any) down++;
        n++;
      }
    }
    r.mean = s / Math.max(1, r.planted); r.grounded = down / Math.max(1, n);
    out.cases[name] = r; sum += s; count += r.planted; out.max = Math.max(out.max, r.max);
  }
  out.mean = sum / Math.max(1, count);
  return out;
}
