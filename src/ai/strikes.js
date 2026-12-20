// Choosing an attack. The bot imagines where its target may be during the next moments (the futures), imagines itself getting into position in
// every way it knows (the openings), tries every attack of the weapon in hand from there, and asks of each: would it touch, how surely, and what
// is it worth? Reach, timing, strings, punishes, anti-airs and KO moves all fall out of that one question, so nothing here knows any move by name.
import { BODY } from '../sim/constants.js';
import { knockback } from '../sim/combat.js';
import { approach, clamp, dcos, dsin, segSegDist2, sign } from '../sim/fixed.js';
import { hitShapes } from '../sim/moves.js';
import { T } from '../data/tuning.js';
import { Body, DODGE_KIND, DO, Path, S, coast, launch, protectedUntil, step, swing, travel } from './body.js';
import { angleOf } from './senses.js';

const AHEAD = 46;                      // ticks the imagination reaches
// Whoever is free does something unforeseen sooner or later. Measured: attacks that should have hit for certain did so in 80% when the target
// could not act before they landed, in 60% after ten ticks of freedom, in 45% after twenty, and hardly ever after forty.
const DOUBT = 0.022;
const { HURT_Y0, HURT_Y1, HURT_R } = BODY;

// ----------------------------------------------------------------------------------------------------------------- futures

/** One way in which the target may move on. It is protected on ticks from <= k < to. */
class Future {
  constructor() { this.path = new Path(AHEAD + 2); this.weight = 0; this.from = 0; this.to = 0; this.gap = 0; this.touch = -1; this.near = false; }
}

const walker = new Body();

/** A fighter on its feet: gets up to speed toward `dir`, or stops, and does not walk off the edge. */
function stroll(path, b, w, from, dir) {
  const lo = b.x - w.roomAhead(0, b.x, b.y, -1), hi = b.x + w.roomAhead(0, b.x, b.y, 1), M = T.move;
  let { x, vx } = b;
  for (let k = from; k <= AHEAD; k++) {
    vx = dir !== 0 ? approach(vx, dir * b.run, vx * dir < 0 ? M.skid : M.accel) : approach(vx, 0, M.friction);
    x = clamp(x + vx, lo, hi);
    path.x[k] = x; path.y[k] = w.moving && b.ground >= 0 ? w.top(k, b.ground) : b.y;
  }
}

/** Everything the target might do, with how likely it is. */
class Outlook {
  constructor() {
    this.futures = Array.from({ length: 9 }, () => new Future());
    this.n = 0;
    this.other = null; this.tick = -1; // whom it is about, and the tick for which it was worked out
    this.locked = 0;                   // ticks for which the target cannot change anything
    this.evades = 0;                   // chance that it dodges when it sees a slow attack coming
    this.doubt = 0;                    // how much less certain things are with every tick on which the target is free
    // The box that holds the feet of all futures, per tick: [left, right, top, bottom]
    this.box = new Float64Array((AHEAD + 1) * 4);
  }

  add(weight, from, to, shared) {
    const f = this.futures[this.n++];
    f.weight = weight; f.from = from; f.to = to;
    for (let k = 1; k <= shared; k++) { f.path.x[k] = this.futures[0].path.x[k]; f.path.y[k] = this.futures[0].path.y[k]; }
    return f;
  }

  /**
   * Work it out, unless that has been done on this tick already.
   * @param {import('./senses.js').Other} other
   * @param {Body} me
   * @param {import('./world.js').World} w
   * @param {{ futures: number, reads: number, doubts: number }} skill  How many possibilities it keeps in mind, how much it thinks of dodges,
   *                                                            and how well it knows that others do as they please
   */
  imagine(other, me, w, skill) {
    if (this.tick === w.now && this.other === other) return;
    this.tick = w.now;
    this.doubt = DOUBT * skill.doubts;
    this.spread(other, me, w, skill);
    const { box, futures, n } = this;
    for (let k = 1, at = 4; k <= AHEAD; k++, at += 4) {
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = futures[i].path.x[k], y = futures[i].path.y[k];
        if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
      }
      box[at] = l; box[at + 1] = r; box[at + 2] = t; box[at + 3] = b;
    }
  }

  /** Fill the futures. */
  spread(other, me, w, skill) {
    const b = other.now, busy = Math.min(b.busy, AHEAD), side = sign(me.x - b.x) || 1;
    this.n = 0; this.other = other; this.locked = busy; this.evades = 0;
    const guarded = b.pinned ? 999 : Math.max(b.invuln + b.hitstop, b.state === S.DODGE ? protectedUntil(b.dodge) - b.stateT + 1 : 0);
    const main = this.add(1, 0, guarded, 0);
    walker.copy(b);
    if (b.pinned) { for (let k = 1; k <= AHEAD; k++) { main.path.x[k] = b.x; main.path.y[k] = b.y; } return; }
    travel(walker, w, 1, busy, b.state === S.MOVE ? other.lean : 0, main.path);
    if (busy >= AHEAD) return;

    const dodges = busy > 0 && skill.reads > 0 && b.dodgeCd <= busy && (walker.grounded || !b.airDodgeUsed) ? other.dodgy * skill.reads : 0;
    if (busy === 0 && b.dodgeCd <= 4 && (b.grounded || !b.airDodgeUsed)) this.evades = other.dodgy * skill.reads;
    const stays = 1 - dodges, start = busy + 1, n = skill.futures;
    if (walker.grounded) {
      stroll(main.path, walker, w, start, other.lean);
      main.weight = stays * (n > 2 ? 0.34 : n > 1 ? 0.6 : 1);
      if (n > 1) stroll(this.add(stays * (n > 2 ? 0.28 : 0.4), 0, guarded, busy).path, walker, w, start, 0);
      if (n > 2) stroll(this.add(stays * 0.2, 0, guarded, busy).path, walker, w, start, side);
      if (n > 3) stroll(this.add(stays * 0.08, 0, guarded, busy).path, walker, w, start, -side);
      if (n > 4) this.wander(this.add(stays * 0.1, 0, guarded, busy), w, start, DO.JUMP, other.lean, 0, 0);
    } else {
      main.weight = stays * (n > 2 ? 0.46 : 1);
      if (n > 2) this.wander(this.add(stays * 0.2, 0, guarded, busy), w, start, 0, side, 0, 0);
      if (n > 2) this.wander(this.add(stays * 0.2, 0, guarded, busy), w, start, 0, -side, 0, 0);
      if (n > 4) this.wander(this.add(stays * 0.14, 0, guarded, busy), w, start, b.airJumps > 0 && b.vy > 4 ? DO.JUMP : DO.FASTFALL, other.lean, 0, 0);
      travel(walker, w, start, AHEAD - busy, other.lean, main.path);
    }
    if (dodges === 0) return;
    const { habits } = other, sum = habits.spot + habits.in + habits.away + habits.up;
    for (const h of ['spot', 'in', 'away', 'up']) {
      if (habits[h] / sum < 0.12 || this.n >= this.futures.length) continue;
      const dx = h === 'in' ? side : h === 'away' ? -side : 0, kind = h === 'spot' ? DODGE_KIND.spot : DODGE_KIND.dir;
      this.wander(this.add(dodges * habits[h] / sum, start + 1, start + protectedUntil(kind) + 1, busy), w, start, DO.DODGE, 0, dx, h === 'up' ? -1 : 0);
    }
  }

  /** Continue a future from where the target is free again: one action, then drifting. */
  wander(f, w, start, act, dir, ax, ay) {
    const b = roamer.copy(walker);
    step(b, w, start, dir, act, ax, ay);
    f.path.x[start] = b.x; f.path.y[start] = b.y;
    travel(b, w, start + 1, AHEAD - start, dir, f.path);
  }
}
const roamer = new Body();

// ---------------------------------------------------------------------------------------------------------------- judging

const way = new Path(AHEAD + 60);

/** Details of the last attack that was tried: the blow that lands first, the tick from now on which it does, and where the target is then. */
const verdict = { at: 0, hit: null, x: 0, y: 0, face: 1 };

/**
 * Try one attack in the mind.
 * @param {import('./arsenal.js').Strike} strike
 * @param {Body} start      The attacker at the moment of the press
 * @param {number} k0       Ticks from now until then
 * @param {number} slack    How far off the aim may be, in wu
 * @param {number} [extra]  Ticks of charging, during which the target may see it coming
 * @param {number} [from]   Tick from which on the target's freedom counts: later than now if the decision can wait until then
 * @returns {number} how surely it touches, 0..1. The details are in `verdict`
 */
function judge(strike, start, k0, w, look, slack, extra = 0, from = 0) {
  const { futures, n } = look, { box } = strike, span = Math.min(strike.a, 12), mid = Math.min(k0 + 1 + strike.s + (span >> 1), AHEAD);
  // Cheap question first: can it reach that far at all? Nine in ten attacks are turned down here.
  const side = sign(futures[0].path.x[mid] - start.x) || start.face, ticks = strike.s + (span >> 1) + 1, moved = strike.move.motion.length > 0;
  const own = strike.air ? start.vx * side * ticks : start.vx * side * Math.min(ticks, 5) * 0.8;
  const fall = strike.air ? Math.min(start.vy * ticks + T.move.gravity * ticks * ticks / 2, T.move.maxFall * ticks) : 0;
  const mx = HURT_R + 14 + span * 5 + (moved ? Math.abs(own) : strike.air ? 8 : 0), my = HURT_R + 12 + span * 5 + (moved ? Math.abs(fall) : 0);
  const near = own + box.x0 - mx, far = own + box.x1 + mx; // forward of the attacker
  const left = side > 0 ? start.x + near : start.x - far, right = side > 0 ? start.x + far : start.x - near;
  const top = start.y + fall + box.y0 - my - HURT_Y0, bottom = start.y + fall + box.y1 + my - HURT_Y1, all = look.box, at = mid * 4;
  if (all[at + 1] < left || all[at] > right || all[at + 3] < top || all[at + 2] > bottom) return 0;
  let any = false;
  for (let i = 0; i < n; i++) {
    const f = futures[i], x = f.path.x[mid], y = f.path.y[mid];
    f.near = x > left && x < right && y > top && y < bottom;
    f.gap = 999; f.touch = -1;
    if (f.near) any = true;
  }
  if (!any) return 0;

  const length = swing(start, w, k0 + 1, strike, side, strike.air ? side : 0, way), { move, s } = strike;
  verdict.hit = null; verdict.face = side;
  for (let i = s; i < length; i++) {
    const k = k0 + 1 + i;
    if (k > AHEAD) break;
    for (const hit of move.hits) if (i - s >= hit.from && i - s < hit.to) probe(hit, i - s - hit.from, way.x[i], way.y[i], side, k, look);
  }
  if (move.landHits.length > 0 && length < s + Math.min(strike.a, 40) && k0 + length <= AHEAD) {
    for (const hit of move.landHits) probe(hit, 0, way.x[length - 1], way.y[length - 1], side, k0 + length, look);
  }
  for (const shot of move.projectiles) fire(shot, strike, start, side, k0, length, look);

  let p = 0, weight = 0;
  for (let i = 0; i < n; i++) {
    const f = futures[i];
    if (f.touch < 0 && f.gap > slack) continue;
    const sure = clamp(0.5 - f.gap / (2 * slack), 0, 1);
    p += f.weight * sure;
    if (sure * f.weight > weight && f.touch > 0) { weight = sure * f.weight; verdict.at = f.touch; verdict.x = f.path.x[f.touch]; verdict.y = f.path.y[f.touch]; }
  }
  if (weight === 0 || !verdict.hit) return 0;
  p *= 1 - clamp((verdict.at - Math.max(look.locked, from)) * look.doubt, 0, 0.9);
  return look.evades > 0 ? p * (1 - look.evades * clamp((strike.s + extra - 9) / 9, 0, 1)) : p;
}

/** Measure how close one hitbox comes to the target in every future. Negative gaps are touches. */
function probe(hit, tick, x, y, face, k, look) {
  const { futures, n } = look;
  for (const shape of hitShapes(hit, tick)) {
    const ax = x + shape[0] * face, ay = y + shape[1], bx = x + shape[2] * face, by = y + shape[3], reach = shape[4] + HURT_R;
    for (let i = 0; i < n; i++) if (futures[i].near) touchAt(futures[i], k, ax, ay, bx, by, reach, hit);
  }
}

function touchAt(f, k, ax, ay, bx, by, reach, hit) {
  if (k >= f.from && k < f.to) return;
  const tx = f.path.x[k], ty = f.path.y[k], aside = Math.max(Math.min(ax, bx) - tx, tx - Math.max(ax, bx)) - reach;
  if (aside > 40) { if (aside < f.gap) f.gap = aside; return; }
  const gap = Math.sqrt(segSegDist2(ax, ay, bx, by, tx, ty + HURT_Y0, tx, ty + HURT_Y1)) - reach;
  if (gap < f.gap) f.gap = gap;
  if (gap < 4 && f.touch < 0) { f.touch = k; if (!verdict.hit) verdict.hit = hit; }
}

/** An arrow: straight or falling, tested along its whole flight. */
function fire(shot, strike, start, face, k0, length, look) {
  const { s, a } = strike, i = shot.t < 1 ? Math.ceil(shot.t * s) : s + Math.ceil((shot.t - 1) * a);
  if (i >= Math.max(length, s + a)) return;
  const from = Math.min(i, length - 1), vx = dcos(shot.angle) * shot.speed * face;
  let x = way.x[from] + shot.x * face, y = way.y[from] + shot.y, vy = dsin(shot.angle) * shot.speed;
  for (let t = 0; t < shot.life; t++) {
    const k = k0 + 1 + i + t, back = Math.max(shot.len / shot.speed, 1);
    if (k > AHEAD) return;
    vy += shot.grav * T.move.gravity;
    x += vx; y += vy;
    for (let j = 0; j < look.n; j++) touchAt(look.futures[j], k, x - vx * back, y - vy * back, x, y, shot.r + HURT_R, shot.hit);
  }
}

// ------------------------------------------------------------------------------------------------------------- consequences

const victim = new Body();
/**
 * Would this blow take the stock? 1: the victim leaves the arena before it can act. Less: it ends up far out and has to come back.
 * @param {{ kb: number, hitstun: number }} force
 */
function fate(force, angle, x, y, b, w) {
  const { l, r, t, b: bottom } = w.blast;
  victim.copy(b);
  victim.x = x; victim.y = y; victim.hitstop = 0;
  launch(victim, force.kb, angle, 0, force.hitstun);
  for (let k = 1; k <= force.hitstun;) {
    k += coast(victim, w, Math.min(k, AHEAD), Math.min(6, force.hitstun + 1 - k), 0);
    if (victim.x < l || victim.x > r || victim.y < t || victim.y > bottom) return 1;
  }
  if (victim.grounded || w.below(1, victim.x, victim.y) >= 0) return 0;
  const out = Math.min(Math.abs(victim.x - l), Math.abs(r - victim.x)), deep = bottom - victim.y;
  return clamp((260 - out) / 260, 0, 0.6) + clamp((220 - deep) / 260, 0, 0.6);
}

// ------------------------------------------------------------------------------------------------------------------ plans

/** Ways to get into position. The stick points at `dir` unless the way says otherwise. */
export const VIA = Object.freeze({ STAY: 0, GO: 1, DASH: 2, JUMP: 3, HOP: 4, AIRJUMP: 5, DRIFT: 6, FALL: 7, CHASE: 8, CANCEL: 9 });

/** A decision: get into position `via` something, then press after `wait` ticks. Times count from `since`, the tick of the decision. */
export class Plan {
  constructor() {
    this.via = 0; this.dir = 0; this.ax = 0; this.ay = 0; this.lead = 0; this.wait = 0; this.strike = null; this.face = 1; this.charge = 0;
    this.p = 0; this.at = 0; this.value = 0; this.kills = 0; this.dealt = 0; this.sure = false; this.since = 0; this.target = -1;
    this.hit = null; this.x = 0; this.y = 0; this.start = new Body();
  }
  copy(q) {
    this.via = q.via; this.dir = q.dir; this.ax = q.ax; this.ay = q.ay; this.lead = q.lead; this.wait = q.wait; this.strike = q.strike; this.face = q.face;
    this.charge = q.charge; this.p = q.p; this.at = q.at; this.value = q.value; this.kills = q.kills; this.dealt = q.dealt; this.sure = q.sure;
    this.since = q.since; this.target = q.target; this.hit = q.hit; this.x = q.x; this.y = q.y; this.start.copy(q.start);
    return this;
  }
}

const FOLLOW_UP = 8;                   // damage that the next hit of a string is worth
const HOLDS = [8, 16, 24];              // charges it considers, in ticks. Longer ones come about by not letting go, see Bot.hold()
const BEST = 5;                        // plans that get a closer look

/**
 * @typedef {Object} Wishes           What the mood of the moment adds to the sober numbers
 * @property {number} slack           Tolerated aiming error in wu
 * @property {number} caution         Weight of what a miss may cost
 * @property {number} danger          How much the bot itself has to fear right now, 0..1
 * @property {(strike: Object, via: number) => number} taste  Factor for an attack: variety, weapon habits, whims
 * @property {(body: Body, k: number) => boolean} safe  May the bot end up like this? Asked for the best plans only
 * @property {(x0: number, x1: number, y: number, k: number) => boolean} clear  Is the floor on the way free of mines?
 * @property {number} ways            How many ways into position it thinks of, 1..3
 * @property {boolean} charges         Does it think of holding a heavy attack this time?
 * @property {number} strings          How well it can go on after a hit, 0..1
 */

export class Planner {
  constructor() {
    this.look = new Outlook();
    this.best = Array.from({ length: BEST }, () => new Plan());
    this.n = 0;
    this.trial = new Plan();
    this.base = new Body(); this.mover = new Body();
  }

  /**
   * Find the most promising attack.
   * @param {Body} me                       The bot now
   * @param {import('./senses.js').Other} other
   * @param {import('./world.js').World} w
   * @param {ReturnType<import('./arsenal.js').arsenalOf>} arsenal
   * @param {import('./levels.js').Skill} skill
   * @param {Wishes} wishes
   * @returns {?Plan} owned by the planner: copy it to keep it
   */
  plan(me, other, w, arsenal, skill, wishes) {
    const { look, base } = this, lead = me.busy;
    look.imagine(other, me, w, skill);
    this.n = 0;
    this.w = w; this.arsenal = arsenal; this.wishes = wishes; this.lead = lead;
    if (lead > AHEAD - 10) return null;
    base.copy(me);
    travel(base, w, 1, lead, me.state === S.MOVE && !me.grounded ? me.dir : 0);
    const meet = look.futures[0].path, aim = Math.min(lead + 8, AHEAD), dir = sign(meet.x[aim] - base.x) || me.face;
    if (base.grounded) this.fromGround(dir, meet, aim); else this.fromAir(dir, meet, aim);
    return this.settle();
  }

  fromGround(dir, meet, aim) {
    const { base, mover, w, lead, arsenal, wishes } = this, gap = Math.abs(meet.x[aim] - base.x), up = base.y - meet.y[aim], { ground } = arsenal;
    // Standing still, also to let the target come
    mover.copy(base);
    for (let t = 0; t <= 12; t++) {
      if (t === 0 || (wishes.ways > 1 && t % 4 === 0)) this.tryAll(ground, VIA.STAY, 0, t);
      if (t === 0 && wishes.charges && mover.busy === 0) {
        for (const strike of ground) if (strike.move.chargeAt !== undefined) for (const hold of HOLDS) this.consider(strike, VIA.STAY, 0, 0, hold);
      }
      step(mover, w, lead + t + 1, 0);
    }
    if (wishes.ways < 2 && gap > 150) return;
    if (gap > 40 && up < 190) {
      mover.copy(base);
      for (let t = 1; t <= 18; t++) {
        step(mover, w, lead + t, dir);
        if (!mover.grounded) break;
        if (t % 3 === 2) this.tryAll(ground, VIA.GO, dir, t);
      }
    }
    if (gap > 90 && up < 190 && wishes.ways > 1 && base.state !== S.DASH) {
      mover.copy(base);
      for (let t = 1; t <= 16; t++) {
        step(mover, w, lead + t, dir, t === 1 ? DO.DASH : 0, dir);
        if (!mover.grounded || (t === 1 && mover.state !== S.DASH)) break;
        if (t >= T.move.dashCancel && t % 2 === 0) this.tryAll(ground, VIA.DASH, dir, t);
      }
    }
    const { air } = arsenal, drift = gap > 45 ? dir : 0;
    if (up > 40 || gap > 60 || wishes.ways > 2) this.leap(air, VIA.JUMP, DO.JUMP, drift, up > 90 ? 30 : 24, up > 120 ? 8 : 4);
    if (wishes.ways > 1 && up < 130) this.leap(air, VIA.HOP, DO.HOP, drift, 18, 4);
    this.chase(meet, dir);
  }

  fromAir(dir, meet, aim) {
    const { base, mover, w, lead, arsenal, wishes } = this, { air, ground } = arsenal, gap = Math.abs(meet.x[aim] - base.x), drift = gap > 30 ? dir : 0;
    mover.copy(base);
    for (let t = 0, stands = 0; t <= 26; t++) {
      if (!mover.grounded) { if (t === 0 || (wishes.ways > 1 ? t % 3 === 1 : t === 4)) this.tryAll(air, VIA.DRIFT, drift, t); } else if (mover.lag <= 1) {
        if (stands++ % 4 === 0) this.tryAll(ground, VIA.DRIFT, drift, t);
        if (stands > 8) break;
      }
      step(mover, w, lead + t + 1, drift);
    }
    const under = base.y - meet.y[aim];
    if (base.airJumps > 0 && base.wall === 0 && (under > -30 || gap > 140) && (wishes.ways > 1 || under > 60)) this.leap(air, VIA.AIRJUMP, DO.JUMP, drift, 20, 1);
    if (wishes.ways > 1 && under < -60 && base.vy >= T.move.fastFallFrom && !base.fastFall) {
      mover.copy(base);
      for (let t = 1; t <= 9; t++) {
        step(mover, w, lead + t, drift, t === 1 ? DO.FASTFALL : 0);
        if (mover.grounded) break;
        if (t % 2 === 1) this.tryAll(air, VIA.FALL, drift, t);
      }
    }
    this.chase(meet, dir);
    if (wishes.ways > 2 && base.dodgeCd <= 1 && !base.airDodgeUsed && base.state !== S.WALL) { // gravity cancel: a ground attack in mid-air
      mover.copy(base);
      for (let t = 1; t <= 12; t++) {
        step(mover, w, lead + t, 0, t === 1 ? DO.DODGE : 0);
        if (mover.grounded) break;
        if (t === T.dodge.gcFrom || t === 7 || t === 12) this.tryAll(ground, VIA.CANCEL, 0, t);
      }
    }
  }

  /** Jump, then try the air attacks on the way. */
  leap(strikes, via, act, dir, ticks, from) {
    const { base, mover, w, lead } = this;
    mover.copy(base);
    for (let t = 1; t <= ticks; t++) {
      step(mover, w, lead + t, dir, t === 1 ? act : 0);
      if (mover.grounded && t > T.jump.squat + 1) break;
      if (t >= from && (t - from) % 3 === 0 && !mover.grounded) this.tryAll(strikes, via, dir, t);
    }
  }

  /** A landed hit pays for a chase dodge: go where the victim flies. */
  chase(meet, dir) {
    const { base, mover, w, lead, wishes, arsenal, trial } = this;
    if (wishes.ways < 2 || base.chaseT <= 1) return;
    const k = Math.min(lead + T.dodge.chase, AHEAD), dx = meet.x[k] - base.x, dy = meet.y[k] - base.y, far = Math.abs(dx) + Math.abs(dy);
    if (far < 90) return;
    const ax = Math.abs(dx) > 0.4 * Math.abs(dy) ? dir : 0, ay = Math.abs(dy) > 0.4 * Math.abs(dx) ? sign(dy) : 0;
    if (ax === 0 && (ay === 0 || (base.grounded && ay > 0))) return;
    trial.ax = ax; trial.ay = base.grounded ? Math.min(0, ay) : ay;
    mover.copy(base);
    for (let t = 1; t <= T.dodge.chase + 8; t++) {
      step(mover, w, lead + t, dir, t === 1 ? DO.DODGE : 0, trial.ax, trial.ay);
      if (t >= T.dodge.chase - 1 && t % 3 === 1) this.tryAll(mover.grounded ? arsenal.ground : arsenal.air, VIA.CHASE, dir, t);
    }
  }

  tryAll(strikes, via, dir, wait) {
    const { mover } = this;
    if (mover.busy > 0 && via !== VIA.CANCEL) return;
    for (const strike of strikes) this.consider(strike, via, dir, wait);
  }

  /** Weigh one attack from where `mover` is after `wait` ticks, held for `charge` ticks. */
  consider(strike, via, dir, wait, charge = 0) {
    const { look, mover, w, wishes, trial, lead } = this, k0 = lead + wait + charge, held = charge / T.combat.chargeTicks;
    if (strike.slot === 'recovery' && mover.recoveryUsed) return;
    const p = judge(strike, mover, k0, w, look, wishes.slack, charge);
    if (p < 0.12) return;
    const { hit, at } = verdict, foe = look.other;
    // Where several blows follow each other, the last one decides what becomes of the victim
    const series = strike.blows.length > 1 && hit === strike.blows[0], end = series ? strike.last : hit, landed = series ? at + end.from - hit.from : at;
    const force = knockback({ ...end, damage: foe.seen.damage, charge: held, attacker: mover, victim: foe.seen });
    const sure = at <= look.locked && p > 0.9, dealt = series ? force.dealt * strike.dmg / end.dmg : force.dealt;
    // What a hit leaves behind: with time for the quickest attack of this weapon and the victim still close, the next one is as good as landed
    const spare = force.hitstun - (k0 + strike.s + strike.a - landed) - strike.rh;
    const setup = FOLLOW_UP * clamp((spare - this.arsenal.quick + 6) / 7, 0, 1) * clamp((17 - force.kb) / 5, 0, 1);
    const gain = dealt + setup * wishes.strings + clamp((force.kb - 18) * 0.35, 0, 5);
    // What a miss costs: the target may be free to strike back while the attack is still running
    const open = k0 + strike.s + strike.a + strike.r - Math.max(look.locked, at), risk = clamp(open - 8, 0, 36) * 0.3 * wishes.caution * (1 + wishes.danger);
    trial.value = (p * gain - (1 - p) * risk) * wishes.taste(strike, via) - (sure ? 0.02 : 0.06) * at;
    if (this.n === BEST && trial.value <= this.best[BEST - 1].value) return;
    trial.via = via; trial.dir = dir; trial.lead = lead; trial.wait = wait; trial.strike = strike; trial.face = verdict.face; trial.charge = charge;
    trial.p = p; trial.at = at; trial.kills = 0; trial.dealt = dealt; trial.sure = sure; trial.target = foe.id;
    trial.hit = hit; trial.x = verdict.x; trial.y = verdict.y; trial.start.copy(mover);
    this.keep();
  }

  /** Insert the trial into the list of the best, which is sorted by value. */
  keep() {
    const { best, trial } = this;
    let i = this.n < BEST ? this.n++ : BEST - 1;
    const free = best[i];
    for (; i > 0 && best[i - 1].value < trial.value; i--) best[i] = best[i - 1];
    best[i] = free.copy(trial);
  }

  /** A closer look at the favourites: do they kill, and does the bot survive them? */
  settle() {
    const { best, look, w, wishes, mover } = this, foe = look.other;
    for (let i = 0; i < this.n; i++) {
      const q = best[i], last = q.strike.last, force = knockback({ ...last, damage: foe.seen.damage, charge: q.charge / T.combat.chargeTicks, attacker: q.start, victim: foe.seen });
      if (force.kb < 20) continue;
      mover.copy(q.start); mover.face = q.face;
      q.kills = fate(force, angleOf(last, mover, { x: q.x, y: q.y }), q.x, q.y, foe.now, w);
      q.value += q.kills * q.p * 45;
    }
    let pick = null;
    for (let i = 0; i < this.n; i++) if (!pick || best[i].value > pick.value) pick = best[i];
    for (let tries = 0; pick && tries < 3; tries++) {
      if (this.survives(pick)) return pick;
      pick.value = -Infinity;
      for (let i = 0; i < this.n; i++) if (best[i].value > pick.value) pick = best[i];
      if (pick.value === -Infinity) return null;
    }
    return null;
  }

  /** Last look before the button goes down: does the attack of this plan still touch? */
  holds(q, other, me, w, skill) {
    if (!other?.there) return false;
    this.look.imagine(other, me, w, skill);
    return judge(q.strike, me, me.busy, w, this.look, skill.slack) > Math.min(0.35, q.p * 0.6);
  }

  /**
   * Charging: how surely would the blow land if the button came up in `delay` ticks?
   * @param {Object} rest  What is left of the strike, see restOf()
   */
  release(rest, me, other, w, skill, delay) {
    this.look.imagine(other, me, w, skill);
    return judge(rest, me, delay, w, this.look, skill.slack, 0, delay);
  }

  /**
   * Where does the bot end up if it misses? Asked once when the plan is made, for where it expects to be, and again before the press.
   * @param {Body} start  The bot when the button goes down, `k` ticks from now
   */
  survives(q, start = q.start, k = q.lead + q.wait + 1) {
    const { mover, w, wishes, base } = this, onFoot = start.grounded && base.grounded, from = onFoot ? base.x : start.x;
    mover.copy(start);
    step(mover, w, k, q.face, DO.MOVE, q.face, 0, q.strike);
    let t = 1;
    while (mover.move && mover.y < w.blast.b - 60) { step(mover, w, k + t, mover.grounded ? 0 : q.face); t++; }
    if (mover.move || (onFoot && !wishes.clear(from, mover.x, mover.y, k))) return false;
    if (mover.grounded && !start.grounded) { // hands are not exact: do not bet on the last inch of a platform
      const margin = 12 + Math.abs(start.vx) * 2.5;
      if (w.room(mover, 1, k + t) < margin || w.room(mover, -1, k + t) < margin) return false;
    }
    return wishes.safe(mover, k + t);
  }
}
