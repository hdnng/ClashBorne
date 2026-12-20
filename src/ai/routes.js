// The way home. A route is a rule that a person could follow: "steer for that platform, jump when you start to fall, keep the recovery for
// the end". Before a bot sets out it rehearses a handful of such routes with its own body and takes the cheapest one that arrives. On the way
// it follows the very same rule, so what was rehearsed is what happens.
import { T } from '../data/tuning.js';
import { BODY } from '../sim/constants.js';
import { clamp } from '../sim/fixed.js';
import { Body, DO, coast, step } from './body.js';
import { LOW, STRIDE, X0, X1, Y } from './world.js';

/** What a fighter has to get back with. The wall is the fourth thing, but it is there or it is not. */
const JUMP = 'j', RISE = 'r', DODGE = 'd';
/** Orders in which to spend them. What is not left is skipped, what is not needed is not spent. */
const ORDERS = ['jjrd', 'rjjd', 'jrjd', 'jjdr', 'djjr'];
/** Falling speed at which the next one is due: right after the peak, in full fall, or only when there is no time left. */
const NERVES = [-3, 7, 13.2];
const COST = { [JUMP]: 1, [RISE]: 0.9, [DODGE]: 1.4 }, WALL_COST = 0.25, TICK_COST = 0.008;
const LONGEST = 180;       // ticks a rehearsal may take
const MARGIN = 26;         // land this far inside the edge

export class Route {
  constructor() { this.target = 0; this.order = ''; this.nerve = 0; this.at = 0; this.cost = 0; this.ticks = 0; this.spare = 0; this.landX = 0; this.low = 0; }
  set(target, order, nerve) { this.target = target; this.order = order; this.nerve = nerve; this.at = 0; return this; }
  copy(r) { Object.assign(this, r); this.at = 0; return this; }
}

/** What a route wants on one tick. `wait`: for how many ticks that will stay true. */
export class Cue { constructor() { this.dir = 0; this.act = 0; this.ax = 0; this.ay = 0; this.strike = null; this.wait = 1; this.spent = ''; } }

const has = (b, what, rise) => (what === JUMP ? b.airJumps > 0 : what === RISE ? rise !== null && !b.recoveryUsed : b.dodgeCd <= 1 && !b.airDodgeUsed);
/** Height that is still in the legs. */
function reserve(b, rise) {
  const j = T.jump.air;
  return b.airJumps * j * j / (2 * T.move.gravity) + (has(b, RISE, rise) ? rise.lift : 0) + (has(b, DODGE, rise) ? 60 : 0);
}
/** Jumps and recovery that are left. */
const spareOf = (b, rise) => b.airJumps + (has(b, RISE, rise) ? 1 : 0);

/**
 * Ask a route what to do on tick k from now.
 * @param {Route} route
 * @param {Body} b
 * @param {import('./world.js').World} w
 * @param {number} k
 * @param {?import('./arsenal.js').Strike} rise  The recovery attack of the weapon in hand
 * @param {Cue} cue                              Receives the answer
 */
export function follow(route, b, w, k, rise, cue) {
  const { data } = w, at = w.row(w.moving ? k + 14 : k) + route.target * STRIDE, v = T.move;
  const top = data[at + Y], low = data[at + LOW], ahead = b.x + b.vx * 5;
  let lo = data[at + X0] + MARGIN, hi = data[at + X1] - MARGIN;
  if (low > top && b.y > low - BODY.BOX_H / 2 - 12) { // deeper than the wall: stay beside the block, not under it, until there is wall to lean on
    const beside = BODY.HALF_W + 5;
    if (b.x < (lo + hi) / 2) { lo = data[at + X0] - beside - 8; hi = data[at + X0] - beside; } else { lo = data[at + X1] + beside; hi = data[at + X1] + beside + 8; }
  }
  cue.dir = ahead < lo ? 1 : ahead > hi ? -1 : 0;
  cue.act = DO.NOTHING; cue.ax = cue.ay = 0; cue.strike = null; cue.spent = '';
  const busy = b.busy;
  if (busy > 0) { cue.wait = busy; return; }

  if (b.wall !== 0) {
    const lip = wallTop(b, w, k), peak = b.vy < 0 ? b.y - b.vy * b.vy / (2 * v.gravity) : b.y;
    cue.dir = b.wall;
    if (peak < lip - 6) { cue.wait = 1; return; }                    // it clears the edge already
    if (b.vy < -2) { cue.wait = Math.ceil((-2 - b.vy) / v.gravity); return; }
    if (has(b, RISE, rise)) start(cue, RISE, rise, b.wall); else cue.act = DO.JUMP; // a wall jump gives the recovery back
    return;
  }

  const above = b.y <= top, over = b.x > data[at + X0] && b.x < data[at + X1];
  cue.wait = 8;
  if (above && over) return;
  while (route.at < route.order.length && !has(b, route.order[route.at], rise)) route.at++;
  if (route.at >= route.order.length) return;

  const limit = NERVES[route.nerve], deep = b.y - top;
  const late = deep > 0 && (deep > reserve(b, rise) * 0.8 - 30 || b.y > w.blast.b - 110);
  if (b.vy < limit && !(late && b.vy > -3)) {
    const ticks = (limit - b.vy) / v.gravity;
    cue.wait = clamp(Math.ceil(late ? (-3 - b.vy) / v.gravity : deep > -100 ? Math.min(ticks, 3) : ticks), 1, 8);
    return;
  }
  const next = route.order[route.at++], side = b.x < (data[at + X0] + data[at + X1]) / 2 ? 1 : -1, gap = side > 0 ? data[at + X0] - b.x : b.x - data[at + X1];
  if (next === DODGE) {
    cue.act = DO.DODGE; cue.spent = DODGE;
    cue.ax = gap < 40 && deep > 0 ? 0 : side; cue.ay = deep > -50 ? -1 : 0;
  } else start(cue, next, rise, cue.dir || side);
}

function start(cue, what, rise, dir) {
  cue.spent = what;
  cue.dir = dir;
  if (what === JUMP) { cue.act = DO.JUMP; return; }
  cue.act = DO.MOVE; cue.ax = dir; cue.strike = rise;
}

/** Top of the block whose wall the body leans on. */
function wallTop(b, w, k) {
  const { data } = w;
  for (let i = 0, at = w.row(k); i < w.n; i++, at += STRIDE) {
    if (data[at + LOW] === -Infinity) continue;
    const gap = b.wall < 0 ? b.x - BODY.HALF_W - data[at + X1] : data[at + X0] - b.x - BODY.HALF_W;
    if (Math.abs(gap) <= 2) return data[at + Y];
  }
  return w.lip;
}

const probe = new Body(), cue = new Cue();

/**
 * Fly a route in the mind. Fills in cost, ticks, spare, landX, and in `at` how much of the order it took.
 * @param {number} bound  Give up as soon as the route costs more than this
 * @returns {boolean} does it arrive?
 */
function rehearse(route, from, w, rise, bound) {
  const b = probe.copy(from), { l, r, t, b: bottom } = w.blast;
  let k = 1, cost = 0, low = b.y, spare = spareOf(b, rise), near = Infinity;
  route.at = 0;
  while (k < LONGEST && !b.grounded && cost + k * TICK_COST < bound) {
    follow(route, b, w, k, rise, cue);
    if (cue.act === DO.NOTHING) k += coast(b, w, k, cue.wait, cue.dir);
    else {
      step(b, w, k++, cue.dir, cue.act, cue.ax, cue.ay, cue.strike);
      cost += cue.spent === '' ? WALL_COST : COST[cue.spent];
    }
    if (!b.grounded) spare = spareOf(b, rise);
    if (b.y > low) low = b.y;
    if (k < 20) near = Math.min(near, b.x - l, r - b.x);
    if (b.y > bottom - 6 || b.y < t + 20 || b.x <= l || b.x >= r) break;
  }
  route.ticks = k; route.spare = spare; route.landX = b.x; route.low = low;
  route.cost = cost + k * TICK_COST + Math.max(0, low - bottom + 150) / 60 + (near < 12 ? 5 : Math.max(0, 45 - near) / 15); // too close to the line on the side
  return b.grounded && !vanishes(w, b.ground, k);
}

/** Is this platform about to disappear under whoever lands on it at tick k? */
const vanishes = (w, i, k) => w.moving && !(w.stands(k, i) && w.stands(k + 30, i));

const trial = new Route();

/** The platforms worth aiming for, the nearest first, or `goal` if there is one. Writes into `targets` and returns how many there are. */
const targets = [], distance = [];
function rank(b, w, goal = -1) {
  targets.length = 0;
  for (let i = 0; i < w.n; i++) {
    if (!w.stands(40, i)) continue;
    const x0 = w.left(20, i), x1 = w.right(20, i);
    distance[i] = Math.max(x0 - b.x, b.x - x1, 0) + Math.max(0, b.y - w.top(20, i)) * 0.8 + (w.solid[i] ? 0 : 90) - (i === goal ? 900 : 0);
    targets.push(i);
  }
  targets.sort((p, q) => distance[p] - distance[q]);
  return Math.min(targets.length, 3);
}

/**
 * Find the cheapest way to solid ground.
 * @param {Route} best                  Receives the route
 * @param {Body} b                      The fighter, in the air and able to act soon
 * @param {import('./world.js').World} w
 * @param {?import('./arsenal.js').Strike} rise
 * @param {(route: Route) => number} [taste]  Extra cost of a route: danger at the landing, or a whim, so that not every return looks the same
 * @param {number} [goal]  Platform it would like to land on, -1: any
 * @returns {boolean} false if nothing arrives. `best` is then the attempt that came closest
 */
export function planRoute(best, b, w, rise, taste = null, goal = -1) {
  const n = rank(b, w, goal);
  let found = false, bestCost = Infinity, bestMiss = Infinity;
  if (n === 0) { best.set(0, ORDERS[0], 1); return false; }
  const consider = (target, order, nerve) => {
    if (rehearse(trial.set(target, order, nerve), b, w, rise, bestCost)) {
      const cost = trial.cost + (taste ? taste(trial) : 0);
      if (cost < bestCost) { bestCost = cost; found = true; best.copy(trial); }
      return trial.at;
    }
    if (!found) {
      const miss = Math.max(w.left(0, target) - trial.landX, trial.landX - w.right(0, target), 0) - trial.ticks * 0.5;
      if (miss < bestMiss) { bestMiss = miss; best.copy(trial); }
    }
    return -1;
  };
  for (let j = 0; j < n; j++) {
    const target = targets[j];
    if (found && bestCost < 0.9 + j * 0.4) break; // good enough; the next platform is farther away
    if (consider(target, '', 1) >= 0) continue;   // drifting does it
    for (const nerve of [1, 2, 0]) {
      let known = '';                             // what the last successful order needed: every order that begins like this does the same
      for (const order of ORDERS) {
        const plan = available(order, b, rise);
        if (known !== '' && plan.startsWith(known)) continue;
        const used = consider(target, plan, nerve);
        if (used > 0) known = plan.slice(0, used);
      }
    }
  }
  return found;
}

/** The order without what is already spent. */
function available(order, b, rise) {
  let left = b.airJumps, plan = '';
  for (const what of order) if (what === JUMP ? left-- > 0 : has(b, what, rise)) plan += what;
  return plan;
}

const QUICK = [['jjrd', 1], ['jjrd', 2], ['rjjd', 1], ['jrjd', 2], ['jjrd', 0]];
/** Could the body get from here to platform `goal`, with `need` jumps to spare? */
export function reaches(b, w, rise, goal, need = 1) {
  return QUICK.some(([order, nerve]) => rehearse(trial.set(goal, available(order, b, rise), nerve), b, w, rise, Infinity) && trial.spare >= need && probe.ground === goal);
}

const COMFORT = 130;       // whoever leaves the stage on purpose stays this far above the line where it ends

/**
 * Could the body get back from here? Quicker than planning a route, because the first good answer will do.
 * @param {number} need  Jumps or recovery that must be left over on arrival. Asking for any means that the bot has a choice, and then it
 *                       wants to be high enough to reach the wall as well
 */
export function canReturn(b, w, rise, need = 0) {
  if (b.grounded) return !vanishes(w, b.ground, 1);
  const floor = need > 0 ? w.blast.b - COMFORT : Infinity;
  if (need > 0 && b.y > Math.min(floor, w.foot - 20)) return false;
  const n = Math.min(2, rank(b, w));
  for (let j = 0; j < n; j++) {
    for (const [order, nerve] of QUICK) {
      if (rehearse(trial.set(targets[j], available(order, b, rise), nerve), b, w, rise, Infinity) && trial.spare >= need && trial.low < floor) return true;
    }
  }
  return false;
}
