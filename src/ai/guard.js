// Defence: seeing trouble come, getting out of its way, and flying well when that failed.
import { BODY } from '../sim/constants.js';
import { clamp, segSegDist2 } from '../sim/fixed.js';
import { hitShapes } from '../sim/moves.js';
import { T } from '../data/tuning.js';
import { Body, DODGE_KIND, DO, Path, coast, protectedUntil, step, travel } from './body.js';

const { HURT_Y0, HURT_Y1, HURT_R } = BODY;
const AHEAD = 34, CAPSULES = 160;

/** Every hitbox the bot expects to see in the next half second, with the tick on which it will be there. */
export class Dangers {
  constructor() {
    this.tick = new Int16Array(CAPSULES); this.shape = new Float64Array(CAPSULES * 5);
    this.n = 0;
    this.key = 0;                        // tells one attack from the next: the tick a swing began, or minus the uid of a thing
    this.first = 0;                      // tick of the first touch on the way the bot is going, 0 = none
    this.last = 0;                       // tick on which the last hitbox is gone
    this.path = new Path(AHEAD + 2);
  }

  add(tick, x0, y0, x1, y1, r) {
    if (this.n >= CAPSULES || tick > AHEAD) return;
    const at = this.n * 5;
    this.tick[this.n++] = tick;
    this.shape[at] = x0; this.shape[at + 1] = y0; this.shape[at + 2] = x1; this.shape[at + 3] = y1; this.shape[at + 4] = r;
    if (tick > this.last) this.last = tick;
  }

  /**
   * First tick on which a body on this path would be hit, or 0.
   * @param {number} from  Protected on ticks from <= k < to
   * @param {number} pad   Distance that still feels too close
   */
  touch(path, from = 0, to = 0, pad = 6) {
    let first = 0;
    for (let i = 0; i < this.n; i++) {
      const k = this.tick[i];
      if ((k >= from && k < to) || (first > 0 && k >= first)) continue;
      const at = i * 5, s = this.shape, reach = s[at + 4] + HURT_R + pad, x = path.x[k], y = path.y[k];
      if (x - reach > Math.max(s[at], s[at + 2]) || x + reach < Math.min(s[at], s[at + 2])) continue;
      if (segSegDist2(s[at], s[at + 1], s[at + 2], s[at + 3], x, y + HURT_Y0, x, y + HURT_Y1) < reach * reach) first = k;
    }
    return first;
  }

  clear() { this.n = this.first = this.last = this.key = 0; }
}

const foeBody = new Body(), mine = new Body();

/**
 * Look for trouble: swings that have begun, arrows and thrown things in the air, bombs about to burst, mines about to snap.
 * @param {Dangers} out
 * @param {Body} me
 * @param {number} stick       Where the bot is steering
 * @param {Object} o
 * @param {import('./senses.js').Senses} o.senses
 * @param {import('./world.js').World} o.world
 * @param {(team: number) => boolean} o.hostile  Can somebody of this team hurt the bot?
 * @returns {boolean} will something hit?
 */
export function scan(out, me, stick, { senses, world: w, hostile }) {
  out.clear();
  let looked = false;
  for (const other of senses.others) {
    const b = other.now;
    if (!other.there || !b.move || b.phase > 1 || !hostile(other.seen.team)) continue;
    if (Math.abs(b.x - me.x) > 520 || Math.abs(b.y - me.y) > 460) continue;
    looked = true;
    foresee(out, other, w);
  }
  for (const a of senses.arrows) {
    if (!hostile(a.team) || a.owner === senses.self || (me.x - a.x) * a.vx < -80) continue;
    let { x, y, vy } = a;
    for (let k = 1; k <= Math.min(AHEAD, a.life); k++) {
      vy += a.grav * T.move.gravity; x += a.vx; y += vy;
      if (Math.abs(x - me.x) > 200) continue;
      out.add(k, x - a.vx, y - vy, x, y, a.r);
      out.key = -a.uid;
      looked = true;
    }
  }
  for (const it of senses.items) looked = itemDanger(out, it, me, senses.self, hostile, w) || looked;
  if (!looked || out.n === 0) return false;
  mine.copy(me);
  travel(mine, w, 1, AHEAD, stick, out.path);
  out.first = out.touch(out.path, 0, me.invuln + me.hitstop);
  return out.first > 0;
}

/** Let a swing that has begun run on in the mind, and write down where it cuts. */
function foresee(out, other, w) {
  const b = foeBody.copy(other.now), { move } = b;
  if (b.hold > 0) b.hold = 4;                        // charging: it may come at any moment
  for (let k = 1; k <= AHEAD; k++) {
    step(b, w, k, other.lean);
    if (b.move !== move) break;
    const hits = b.phase === 1 ? move.hits : b.phase === 2 && b.grounded ? move.landHits : null;
    if (b.phase === 2 && move.landHits.length === 0) break;
    if (!hits) continue;
    for (const hit of hits) {
      if (b.pt < hit.from || b.pt >= hit.to) continue;
      for (const s of hitShapes(hit, b.pt - hit.from)) out.add(k, b.x + s[0] * b.face, b.y + s[1], b.x + s[2] * b.face, b.y + s[3], s[4]);
    }
  }
  out.key = other.seen.move?.started ?? 0;
}

function itemDanger(out, it, me, self, hostile, w) {
  const R = T.items, own = it.owner === self, enemy = hostile(it.team);
  if (Math.abs(it.x - me.x) > 420) return false;
  if (it.kind === 'weapon' || it.what === 'orb') {
    if (it.state !== 'fly' || own || !enemy) return false;
    let { x, y, vy } = it;
    const floor = w.below(0, x, y), bottom = floor < 0 ? Infinity : w.top(0, floor) - 14, g = it.kind === 'weapon' ? R.throwGravity : R.gadgetGravity;
    for (let k = 1; k <= 24; k++) {
      if (it.kind !== 'weapon' || it.t + k > R.throwGravityAfter) vy += g;
      const x1 = x + it.vx, y1 = Math.min(y + vy, bottom);
      out.add(k, x, y, x1, y1, it.kind === 'weapon' ? R.hitRadius : R.radius.orb);
      if (y1 === bottom) { if (it.kind === 'weapon') break; vy = -Math.max(Math.abs(vy) * R.orbBounce, R.orbHop); }
      x = x1; y = y1;
    }
    out.key = -it.uid;
    return true;
  }
  if (it.what === 'bomb' && it.state === 'stuck' && (own || enemy) && it.life <= AHEAD) {
    const k = Math.max(1, it.life), onMe = it.stuckTo === self, x = onMe ? me.x : it.x, y = onMe ? me.y - 60 : it.y;
    for (let j = 0; j < 3; j++) out.add(Math.min(AHEAD, k + j), x, y, x, y, R.bombRadius); // the fuse is heard, not read: one tick more or less
    out.key = -it.uid;
    return true;
  }
  if (it.what === 'mine' && it.state === 'triggered' && (own || enemy)) {
    const k = Math.max(1, R.mineDelay - it.t);
    for (let j = 0; j < 2; j++) out.add(k + j, it.x, it.y, it.x, it.y, R.mineRange);
    out.key = -it.uid;
    return true;
  }
  return false;
}

// ------------------------------------------------------------------------------------------------------------- getting out

/** An answer to a danger: one action and the stick that goes with it. */
export class Escape { constructor() { this.act = 0; this.ax = 0; this.ay = 0; this.dir = 0; this.value = 0; this.delay = 0; } }

const route = new Path(AHEAD + 40), runner = new Body();
const DODGES = [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, 1], [1, 1], [-1, 1]];

/**
 * The best way out of `dangers`.
 * @param {Escape} best     Receives it
 * @param {Dangers} dangers
 * @param {Body} me
 * @param {Object} o
 * @param {import('./world.js').World} o.world
 * @param {(b: Body, k: number) => number} o.place  How good it is to end up like this: near the edge, next to whom, over the void
 * @param {(kind: string) => number} o.taste  Extra value per kind of answer ('spot', 'side', 'up', 'down', 'jump', 'walk'), for variety
 * @returns {boolean} is there one that works?
 */
export function findEscape(best, dangers, me, { world: w, place, taste }) {
  const { first } = dangers;
  best.value = -Infinity;
  if (me.busy === 0) {
    for (const [ax, ay] of DODGES) {
      if (me.grounded && ay > 0) continue;
      const kind = ax === 0 && ay === 0 ? DODGE_KIND.spot : me.chaseT > 1 ? DODGE_KIND.chase : DODGE_KIND.dir;
      if (kind !== DODGE_KIND.chase && (me.dodgeCd > 1 || (!me.grounded && me.airDodgeUsed))) continue;
      // Just in time: protected from shortly before the first touch on
      const delay = clamp(first - 4, 0, 12), until = delay + 1 + protectedUntil(kind);
      runner.copy(me);
      if (delay > 0) travel(runner, w, 1, delay, me.dir, route);
      step(runner, w, delay + 1, 0, DO.DODGE, ax, ay);
      route.x[delay + 1] = runner.x; route.y[delay + 1] = runner.y;
      const rest = Math.max(AHEAD, until + 8) - delay - 1;
      travel(runner, w, delay + 2, rest, 0, route);
      if (dangers.touch(route, delay + 2, until + 1, 2) > 0) continue;
      const name = kind === DODGE_KIND.spot ? 'spot' : ay < 0 ? 'up' : ay > 0 ? 'down' : 'side';
      const price = (me.grounded ? 1.2 : 2.6) + (kind === DODGE_KIND.chase ? -0.6 : 0);
      offer(best, DO.DODGE, ax, ay, me.dir, place(runner, delay + 1 + rest) + taste(name) - price, delay);
    }
  }
  // On foot, or with a jump, if there is still time
  for (const dir of [-1, 1, 0]) {
    if (first < 5 && dir !== 0) continue;
    runner.copy(me);
    travel(runner, w, 1, AHEAD, dir, route);
    if (dangers.touch(route, 0, me.invuln) === 0) offer(best, 0, 0, 0, dir, place(runner, AHEAD) + taste('walk') + 0.4, 0);
    if (first < 8 || me.busy > 0 || (!me.grounded && me.airJumps < 1)) continue;
    runner.copy(me);
    step(runner, w, 1, dir, DO.JUMP);
    route.x[1] = runner.x; route.y[1] = runner.y;
    travel(runner, w, 2, AHEAD - 1, dir, route);
    if (dangers.touch(route, 0, me.invuln) === 0) offer(best, DO.JUMP, 0, 0, dir, place(runner, AHEAD) + taste('jump') - (me.grounded ? 0.2 : 1.2), 0);
  }
  return best.value > -Infinity;
}

function offer(best, act, ax, ay, dir, value, delay) {
  if (value <= best.value) return;
  best.act = act; best.ax = ax; best.ay = ay; best.dir = dir; best.value = value; best.delay = delay;
}

// ---------------------------------------------------------------------------------------------------------- flying, when hit

const STICKS = [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]];
const flyer = new Body();

/**
 * Directional influence: which way to hold the stick during this hitstun.
 * @param {Body} me           In hitstun
 * @param {?Body} hunter      Whoever is after the bot
 * @returns {[number, number]} stick direction. Staying in the arena comes first, then getting away from the hunter
 */
export function influence(me, w, hunter) {
  const { l, r, t, b: bottom } = w.blast;
  let best = STICKS[0], bestValue = -Infinity;
  for (const stick of STICKS) {
    flyer.copy(me);
    flyer.hitstop = 0; flyer.stickX = stick[0]; flyer.stickY = stick[1];
    let room = Infinity;
    for (let k = 1; flyer.hitstun > 0 && k < 90;) {
      if (flyer.stickX !== 0 || flyer.stickY !== 0) { // it bends for the first ticks only, until the limit is reached
        step(flyer, w, k++, 0);
        if (Math.abs(flyer.bent) >= T.combat.diMax || k > 16) flyer.stickX = flyer.stickY = 0;
      } else k += coast(flyer, w, k, Math.min(6, flyer.hitstun), 0);
      room = Math.min(room, flyer.x - l, r - flyer.x, flyer.y - t, bottom - flyer.y);
    }
    // Plenty of room is plenty; from there on distance to the hunter counts.
    const away = hunter ? Math.min(Math.abs(flyer.x - hunter.x) + Math.abs(flyer.y - hunter.y), 500) * 0.12 : 0;
    const value = Math.min(room, 260) + (room < 0 ? -500 : 0) + away;
    if (value > bestValue + 0.5) { bestValue = value; best = stick; }
  }
  return best;
}
