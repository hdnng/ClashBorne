// One bot. think() runs once per tick in layers, the most urgent first:
//
//   reel        hit and flying: directional influence, and getting away at the end of it
//   react       something is about to hit: dodge, jump, step aside, or strike first
//   goHome      no ground below: follow a rehearsed route back
//   carryOn     a plan is running: get into position, then press
//   decide      every few ticks: weigh all intents (intents.js) and commit to the best one
//
// It sees the others through senses.js only, and acts through pad.js only.
import { IN, PHASE, ST } from '../sim/constants.js';
import { clamp, len, sign } from '../sim/fixed.js';
import { Rng } from '../sim/rng.js';
import { T } from '../data/tuning.js';
import { arsenalOf } from './arsenal.js';
import { Body, DO, S, coast, restOf, step, travel } from './body.js';
import { fuseOnBody, inReach, isClear, itemValue, trouble } from './gear.js';
import { Dangers, Escape, findEscape, influence, scan } from './guard.js';
import { INTENTS, wanted } from './intents.js';
import { Legs } from './legs.js';
import { LEVELS, rollTemper } from './levels.js';
import { Pad, fullJump } from './pad.js';
import { Cue, Route, canReturn, follow, planRoute } from './routes.js';
import { Senses, stickOf } from './senses.js';
import { Plan, Planner, VIA } from './strikes.js';
import { World } from './world.js';

const chargePoint = strike => Math.min(Math.round((strike.move.chargeAt ?? 0) * strike.s), strike.s - 1); // startup tick at which the pose holds
const PATIENCE = 4;                    // ticks a plan waits for the feet to be where it needs them

export class Bot {
  /** @param {{ level?: number, slot: number, seed?: number }} o  level 0..3: Easy, Medium, Hard, Expert. slot: fighter index */
  constructor({ level = 2, slot, seed = 1 }) {
    const skill = LEVELS[clamp(Math.round(level), 0, LEVELS.length - 1)];
    this.slot = slot; this.skill = skill;
    this.rng = new Rng((seed ^ 0x5bd1e995) >>> 0);
    this.temper = rollTemper(this.rng);
    this.pad = new Pad(this.rng, skill.hands);
    this.senses = new Senses(slot, skill);
    this.world = new World();
    this.me = new Body(); this.faller = new Body();
    this.legs = new Legs(this);
    this.planner = new Planner();
    this.plan = new Plan(); this.planning = false;         // the attack it is about to make
    this.route = new Route(); this.cue = new Cue(); this.routeAt = -99; this.routed = false; this.quiet = 0; this.forgets = false;
    this.dangers = new Dangers(); this.escape = new Escape(); this.fleeAt = -1; this.fleeEnd = -1; this.judged = 0; this.ignored = 0;
    this.target = null; this.targetT = 0;
    this.intent = null; this.memo = {}; this.holdUntil = 0; // what it is up to, with a scratch pad for the intent
    this.goal = -1;                                         // platform it wants to land on, -1: any
    this.tick = 0; this.nextThought = 0; this.delay = skill.reaction[1]; this.delayUntil = 0;
    this.urge = 0; this.rate = 0;                           // grows until it forces something
    this.flinches = 0; this.hits = 0; this.kos = 0;         // what it has noticed about itself so far
    this.string = 0; this.follows = false; this.lastSwing = 0; this.gloat = 0;
    this.di = [0, 0]; this.diAt = 0; this.wake = 0;
    this.brakedAt = -99; this.fuse = Infinity;
    this.wants = null; this.spurned = -1; this.taunted = 0; this.leapAt = 0; // notes of the intents: items, taunts, gaps
    this.catching = 0; this.catchIt = false; this.caughtAt = -99;
    this.grabbing = -1; this.held = 'unarmed'; this.gadget = ''; // the item it is reaching for, and what it held a tick ago
    this.passed = 0; this.passedAt = 0; this.takeIt = false;                   // the last weapon that came within reach, and whether the bot has noticed it
    this.swung = false; this.rest = null;                   // the button of the plan is down; what is left of a held attack
    this.swungAt = -1;                                      // tick on which the attack of the plan begins
    this.recent = [];                                       // slots of the last attacks, to avoid repeating itself
    this.habit = ''; this.habitVia = 0; this.habitLeft = 0; // the attack it is stuck with, its way in, and for how many more times
    this.shown = {};                                        // tick of the last use of every attack
    /** Can somebody of this team hurt the bot? */
    this.hostile = () => true;
    this.wishes = {
      slack: skill.slack, caution: 1, danger: 0, ways: skill.ways, charges: false, strings: skill.strings,
      safe: (body, k) => this.isSafe(body, k), clear: (x0, x1, y, k) => isClear(this.senses, this.hostile, x0, x1, y, k), taste: (strike, via) => this.whim(strike, via),
    };
    this.whims = {}; this.hints = { launcher: 0, kill: 0, antiair: 0, poke: 0 };
  }

  /** @param {import('../sim/match.js').Match} m  @returns {number} InputFrame bits for the next tick */
  think(m) {
    const f = m.fighters[this.slot], { me, pad, senses, world } = this;
    this.tick = m.tick;
    this.f = f;
    world.refresh(m);
    me.load(f); me.dir = stickOf(f);
    if (m.tick >= this.delayUntil) { this.delay = this.rng.between(...this.skill.reaction); this.delayUntil = m.tick + this.rng.between(60, 160); }
    this.hostile = team => team !== f.team || m.config.friendlyFire;
    senses.update(m, world, me, this.delay);
    if (m.phase !== PHASE.PLAY) { pad.rest(); pad.frame(); return 0; }
    if (f.out || f.state === ST.KO) { this.forget(); pad.rest(); return pad.frame(); }
    senses.feelHits(m);
    this.arsenal = arsenalOf(f.charId, f.weapon);
    this.fuse = fuseOnBody(senses);
    this.notice(f);
    this.live(f);
    if (me.grounded && !me.move) this.brake();
    return pad.frame();
  }

  forget() {
    this.planning = false; this.intent = null; this.memo = {}; this.fleeAt = this.fleeEnd = -1; this.routed = false; this.goal = -1; this.string = 0; this.follows = false;
    this.nextThought = 0;
  }

  /** What happened to the bot itself since the last tick. */
  notice(f) {
    const { skill, rng } = this;
    if (f.flinch !== this.flinches) {                       // ouch
      this.flinches = f.flinch;
      this.forget(); this.pad.cancel();
      this.diAt = this.tick + Math.round(this.delay * 0.6); this.di = null; this.wake = 0;
      this.urge = Math.max(0, this.urge - 0.25);
    }
    if (f.stats.hits !== this.hits) {                       // got somebody
      this.string = f.stats.hits > this.hits ? this.string + 1 : 0;
      this.hits = f.stats.hits;
      this.follows = this.string < skill.longest && rng.chance(skill.strings);
      this.nextThought = this.tick + (skill.knowsBlows ? 1 : Math.round(this.delay * 0.5));
      this.urge = Math.max(0, this.urge - 0.4);
    }
    if (f.weapon !== this.held || f.gadget !== this.gadget) { // whatever the eyes still see there, it is in the hand now
      if (this.grabbing >= 0 && (f.weapon !== 'unarmed' || f.gadget)) { this.spurned = this.grabbing; if (this.intent?.name === 'arm' || this.intent?.name === 'loot') this.intent = null; }
      this.grabbing = -1; this.held = f.weapon; this.gadget = f.gadget;
    }
    if (f.stats.kos !== this.kos) { this.kos = f.stats.kos; this.gloat = this.tick; }
    if (!f.move && f.hitstop === 0 && this.string > 0 && this.tick - this.lastSwing > 50) this.string = 0;
    if (f.move) this.lastSwing = this.tick;
    this.urge = Math.min(1, this.urge + this.rate);
    if (this.rate === 0) this.rate = 1 / (rng.between(...skill.patience) / this.temper.drive);
  }

  live(f) {
    const { me, tick, plan, pending } = this;
    if (f.hitstun > 0) { this.reel(f); return; }
    if (f.respawnT > 0) { this.dropIn(f); return; }
    if (tick >= this.targetT || !this.target?.there) this.chooseTarget();
    if (!pending && (this.snatch() || this.react())) return;

    if (this.planning && !this.carryOn()) this.planning = false;
    if (this.planning) {                                        // think again on the way, but not when the button is about to go down
      if (tick >= this.nextThought && tick - plan.since - plan.lead < plan.wait - 2) this.decide();
      return;
    }
    const rising = this.routed && me.move?.slot === 'recovery'; // part of the way home
    if (!me.grounded && (!me.move || rising) && !this.footing(me)) {
      this.goHome();
      if (tick >= this.nextThought && !me.move) this.decide(true);
      return;
    }
    this.routed = false;
    if (tick >= this.nextThought) this.decide();
    if (this.planning) return;
    if (me.move || me.busy > 2 || pending) this.guide();        // hands off while an earlier press has yet to take effect
    else if (this.intent) this.intent.run(this, this.memo);
    else this.pad.stick(0);
  }

  // ----------------------------------------------------------------------------------------------------------------- judging

  /**
   * Falling: where to hold the stick so that the body comes down on solid ground without spending anything. The wished direction if that
   * works, else another one, or null if nothing does.
   * @param {Body} b
   * @param {number} [wish]
   */
  landing(b, wish = 0) {
    if (b.grounded) return wish;
    for (const dir of wish === 0 ? [0, -1, 1] : [wish, 0, -wish]) if (this.lands(b, dir)) return dir;
    return null;
  }

  /**
   * Does the body land if the stick stays at `dir`? Not on the last inch, and not on something that is about to disappear.
   * @param {boolean} [dive]  At full speed, with a fast-fall
   */
  lands(b, dir, dive = false) {
    const { world: w, faller } = this;
    faller.copy(b);
    if (dive) faller.fastFall = true;
    for (let k = 1; k < 90 && faller.y < w.lip + 4;) {
      k += coast(faller, w, k, 90 - k, dir);
      if (faller.wall !== 0) return false;
      if (faller.grounded) return w.stands(k + 25, faller.ground) && (b.state === S.BUSY || Math.min(w.room(faller, 1, k - 1), w.room(faller, -1, k - 1)) > 6);
    }
    return false;
  }

  /** Is solid ground within reach by steering alone? */
  footing(b) { return b.grounded || this.landing(b, sign(b.vx) * -1) !== null; }

  /** May the bot end up like this of its own free will? */
  isSafe(b, k) {
    const { skill, rng, world } = this;
    if (skill.careful < 1 && !rng.chance(skill.careful)) return true;
    if (k > this.fuse - 8) return false;                    // still busy when the bomb on its back goes off
    if (b.grounded) return world.stands(k + 30, b.ground) && trouble(this.senses, this.hostile, b.x, b.y, k) < 0.3;
    if (this.footing(b)) return true;
    return canReturn(b, world, this.arsenal.recovery, skill.reserve);
  }

  /** How good it is to end up here, in damage points: not at the edge, not next to somebody who is free to strike, not over the void. */
  place(b, k) {
    const { world: w, senses, target } = this;
    if (!b.grounded && !this.footing(b)) return canReturn(b, w, this.arsenal.recovery, 0) ? -4 : -30;
    const floor = b.grounded ? b.ground : w.below(0, b.x, b.y), y = floor < 0 ? b.y : w.top(0, floor);
    let value = -clamp((150 - Math.min(w.roomAhead(0, b.x, y, 1), w.roomAhead(0, b.x, y, -1))) / 60, 0, 2.5);
    value -= trouble(senses, this.hostile, b.x, b.y, k) * 12;
    for (const o of senses.others) {
      if (!o.there) continue;
      if (!this.hostile(o.seen.team)) { if (Math.abs(o.now.x - b.x) < 70 && Math.abs(o.now.y - b.y) < 90) value -= 1; continue; } // give the partner some room
      const d = len(o.now.x - b.x, (o.now.y - b.y) * 0.8), reach = arsenalOf(o.seen.charId, o.seen.weapon).reach + 60;
      if (d < reach) value += o.now.busy > k ? (o === target ? 1.2 : 0.3) : (d / reach - 1) * 2.2;
    }
    return value;
  }

  /** Is a button press of the bot still waiting in the buffer of its fighter? */
  get pending() { const { buf } = this.f; return buf.jump > 0 || buf.dodge > 0 || buf.light > 0 || buf.heavy > 0 || buf.pickup > 0; }

  /** How much there is to fear right now, 0..1: somebody close who could strike before the bot can. */
  get peril() {
    let worst = 0;
    for (const o of this.senses.others) {
      if (!o.there || !this.hostile(o.seen.team) || o.now.pinned) continue;
      const reach = arsenalOf(o.seen.charId, o.seen.weapon).reach + 90, d = len(o.now.x - this.me.x, (o.now.y - this.me.y) * 0.8);
      if (d < reach && o.now.busy <= this.me.busy + 8) worst = Math.max(worst, 1 - d / reach * 0.6);
    }
    return worst;
  }

  /**
   * Taste in attacks, as a factor. What it did lately appeals less, what nobody has seen for a while appeals more, every decision has its whims,
   * and the author of the move has a say: the tags tell what it is for. All of this only tips the scales, the planner has already worked out
   * what the move does.
   */
  whim(strike, via) {
    let factor = 1 + (this.whims[strike.slot] ?? 0);
    if (this.habitLeft > 0 && strike.slot === this.habit && via === this.habitVia) factor += 0.9;
    for (const slot of this.recent) if (slot === strike.slot) factor -= 0.11;
    factor += 0.25 * clamp((this.tick - (this.shown[strike.id] ?? 0)) / 1500, 0, 1);
    for (const tag of strike.move.ai.tags) factor += this.hints[tag] ?? 0;
    return Math.max(0.2, factor) * (strike.heavy && !strike.air ? this.skill.heavies : 1);
  }

  chooseTarget() {
    const { senses, me, rng, f } = this, allies = senses.others.filter(o => o.there && !this.hostile(o.seen.team));
    let best = null, bestScore = -Infinity;
    for (const o of senses.others) {
      if (!o.there || !this.hostile(o.seen.team)) continue;
      const d = len(o.now.x - me.x, o.now.y - me.y);
      let score = -d / 260 + o.seen.damage / 130 + (o === this.target ? 0.7 : 0) + (o.id === f.lastHitBy ? 0.35 : 0) - (o.now.pinned ? 1 : 0) + rng.next() * 0.3;
      // Two against two: leave the one the partner is busy with, unless it is the only one left
      for (const a of allies) if (len(o.now.x - a.now.x, o.now.y - a.now.y) < Math.min(d, 260)) score -= 0.9;
      if (score > bestScore) { bestScore = score; best = o; }
    }
    if (best !== this.target) this.intent = null;
    this.target = best;
    this.targetT = this.tick + rng.between(30, 60);
  }

  // ---------------------------------------------------------------------------------------------------------------- deciding

  /**
   * Weigh the options and commit to one.
   * @param {boolean} [flying]  Over the void: only attacks count, everything else is taken care of
   */
  decide(flying = false) {
    const { rng, skill, me, target } = this;
    if (this.pending) return;                                         // an earlier press is about to take effect; see what it does first
    this.nextThought = this.tick + rng.between(...skill.think);
    if (me.busy > 34) return;
    if (this.considerStrike(flying)) return;
    if (flying || me.move || this.planning) return;
    let best = null, bestScore = -Infinity;
    for (const intent of INTENTS) {
      const score = intent.score(this, target) + (intent === this.intent ? (this.tick < this.holdUntil ? 2.5 : 0.6) : 0) + rng.next() * skill.noise * 0.25;
      if (score > bestScore) { bestScore = score; best = intent; }
    }
    if (best !== this.intent) { this.intent = best; this.memo = {}; this.holdUntil = this.tick + rng.between(16, 40); best.begin?.(this, this.memo); }
  }

  /** Is there an attack worth making? Starts it and returns true if so. */
  considerStrike(flying) {
    const { target, me, skill, rng, planner, wishes, world } = this;
    if (!target?.there || me.state === S.BUSY) return false;
    if (Math.abs(target.now.x - me.x) > 620 || Math.abs(target.now.y - me.y) > 480) return false;
    const following = me.move !== null && this.f.move?.connected;
    if (me.move && !(following && this.follows)) return false;
    if (!following && !this.planning && rng.chance(skill.hesitates)) return false;
    for (const strike of this.arsenal.all) this.whims[strike.slot] = (rng.next() - 0.5) * 0.14 * skill.noise;
    const { damage } = target.seen, { hints } = this;
    hints.launcher = damage < 60 ? 0.12 : 0; hints.kill = damage > 110 ? 0.12 : 0;
    hints.antiair = me.y - target.now.y > 70 ? 0.12 : 0; hints.poke = target.now.busy === 0 ? 0.06 : 0;
    wishes.danger = clamp(this.f.damage / 160, 0, 1);
    wishes.caution = this.temper.caution * (skill.picky / 3);
    wishes.ways = flying || following ? Math.max(2, skill.ways) : skill.ways;
    wishes.charges = !flying && rng.chance(skill.charges);
    const found = planner.plan(me, target, world, this.arsenal, skill, wishes);
    if (!found) return false;
    const bare = this.f.weapon === 'unarmed' && !flying ? wanted(this, 'weapon') : 0; // a weapon is better than a few points
    const need = following ? Math.max(1.2, bare * 0.6) : flying ? 4 : Math.max(bare, skill.picky * (1 - 0.85 * this.urge) * (2 - this.temper.drive));
    if (found.value + (rng.next() - 0.5) * skill.noise < need) return false;
    if (this.planning && found.value < this.plan.value * 0.9) return true; // the running plan is better
    this.pad.cancel();
    this.plan.copy(found);
    this.plan.since = this.tick;
    this.planning = true; this.swung = false;
    this.carryOn();
    return true;
  }

  // ---------------------------------------------------------------------------------------------------------------- attacking

  /** One tick of the plan. Returns false when it is over. */
  carryOn() {
    const { plan: q, pad, me, rng, skill } = this, t = this.tick - q.since - q.lead;
    if (t < 0) { pad.stick(me.grounded ? 0 : this.homeward(q.dir)); return true; }
    if (this.swung || t > q.wait + PATIENCE) { this.swung = false; return false; }
    if (t === 0) this.setOff(q);
    if (q.via === VIA.STAY || q.via === VIA.CANCEL) pad.stick(0); else if (q.via !== VIA.CHASE || t > 2) pad.stick(q.dir);
    if (t < q.wait) return true;
    if (q.via !== VIA.CANCEL) {
      if (me.busy > 4) return false;                             // got stuck on the way
      if (me.grounded && me.busy > 0 && this.world.room(me, sign(me.vx) || 1) < Math.abs(me.vx) * (me.busy + 1)) return true; // it would come out in the air
      if (q.strike.move.air === me.grounded) return true;        // not landed yet, or not off the ground: the same buttons would do something else
    }
    if (!q.sure && rng.chance(skill.checks) && !this.planner.holds(q, this.target, me, this.world, skill)) { this.urge = Math.min(1, this.urge + 0.1); return false; }
    if (!me.grounded && !this.planner.survives(q, me, 1)) return false;
    this.strike(q);
    return this.swung = true;
  }

  /** The first step into position. */
  setOff(q) {
    const { pad } = this;
    switch (q.via) {
      case VIA.DASH: pad.press(IN.DASH, 0, q.dir, 0); break;
      case VIA.JUMP: pad.press(IN.JUMP, fullJump()); break;
      case VIA.HOP: pad.press(IN.JUMP, 2); break;
      case VIA.AIRJUMP: pad.press(IN.JUMP); break;
      case VIA.FALL: pad.flick(); break;
      case VIA.CHASE: pad.press(IN.DODGE, 0, q.ax, q.ay); break;
      case VIA.CANCEL: pad.press(IN.DODGE, 0, 0, 0); break;
    }
  }

  strike(q) {
    const { strike } = q, { recent, pad, me, skill, rng } = this, cancels = q.via === VIA.CANCEL;
    const fits = () => (strike.move.air ? !me.grounded : me.grounded || (cancels && me.state === S.DODGE));
    this.rest = null;
    pad.press(strike.button, q.charge > 0 ? chargePoint(strike) + q.charge : 0, q.face, strike.aim, undefined, fits);
    recent.push(strike.slot);
    this.shown[strike.id] = this.tick;
    if (this.habitLeft > 0) this.habitLeft--;
    else if (skill.habits > 0 && rng.chance(skill.habits)) { this.habit = strike.slot; this.habitVia = q.via; this.habitLeft = rng.between(1, 2); }
    if (recent.length > 5) recent.shift();
    this.urge = Math.max(0, this.urge - 0.45);
    this.rate = 0;
    this.nextThought = this.tick + strike.s + 2;
    this.swungAt = this.tick + 1;
  }

  /** During an attack or a dodge: steer, mostly toward the target, but never out over the void. */
  guide() {
    const { me, target, pad, plan } = this;
    if (this.f.move?.charging) this.hold();
    if (me.grounded) { pad.stick(0); return; }
    if (me.move && this.f.move.started === this.swungAt && !this.f.move.connected) { pad.stick(plan.face); return; } // as rehearsed: anything else might not land where it should
    const toward = target?.there && Math.abs(target.now.x - me.x) > 30 ? sign(target.now.x - me.x) : 0;
    pad.stick(this.homeward(toward));
  }

  /**
   * A heavy attack is being held. Let go when it would land, hold on while a better moment is coming, and do not stand there forever:
   * somebody who charges cannot dodge.
   */
  hold() {
    const { pad, plan, me, target, world, skill, planner, f, tick } = this;
    if (!pad.isDown(IN.HEAVY) || f.move.id !== plan.strike?.id || tick % 2 !== 0) return;
    this.rest ??= restOf(plan.strike, f.move.pt);
    if (!target?.there) { pad.release(IN.HEAVY); return; }
    const now = planner.release(this.rest, me, target, world, skill, 0);
    const soon = Math.max(planner.release(this.rest, me, target, world, skill, 5), planner.release(this.rest, me, target, world, skill, 12));
    if (now >= 0.45 && now >= soon - 0.12) pad.release(IN.HEAVY);
    else if ((soon > 0.3 || this.waiting()) && f.move.charge < T.combat.chargeTicks - 4 && this.peril < 0.75) pad.keep(IN.HEAVY, 5);
  }

  /** Start a heavy attack early, to be held until the target comes into reach. The most forceful one that points at it. */
  windUp(side) {
    const { arsenal, plan, target, me, pad, tick, skill } = this;
    if (!this.waiting() || me.busy > 0 || this.pending) return false;
    if (skill.plans > 0 && target.now.airJumps > 0) return false;     // whoever can still jump sees it and comes back another way
    const far = Math.abs(target.now.x - me.x);
    if (far < 170 || far > 620) return false;
    let best = null;
    for (const s of arsenal.ground) if (s.move.chargeAt !== undefined && s.box.x1 > 70 && (!best || s.last.kb + 100 * s.last.ks > best.last.kb + 100 * best.last.ks)) best = s;
    if (!best) return false;
    plan.strike = best; plan.face = side; plan.via = VIA.STAY; plan.charge = T.combat.chargeTicks;
    this.rest = null; this.planning = false;
    pad.press(IN.HEAVY, chargePoint(best) + 20, side, best.aim, undefined, () => me.grounded);
    this.nextThought = tick + best.s;
    return true;
  }

  /** Is the target on its way back to the stage, so that there is time to wind up? */
  waiting() {
    const { target, world } = this;
    return target.there && !target.now.grounded && !target.now.pinned && world.below(1, target.now.x, target.now.y) < 0;
  }

  /** The direction `dir`, unless that leads off the stage: then one that does not. */
  homeward(dir) {
    const { me, world: w } = this, safe = this.landing(me, dir);
    if (safe !== null) return safe;
    const solid = this.nearestSolid();
    return me.x < w.left(1, solid) + 30 ? 1 : me.x > w.right(1, solid) - 30 ? -1 : dir;
  }

  /** Last word on the stick: whatever the bot is up to, it does not run off the stage by accident. A dash has to be turned around. */
  brake() {
    const { me, world: w, pad } = this, dir = sign(me.vx) || pad.wantX;
    if (dir === 0 || me.state < S.IDLE || this.pending) return;
    const room = w.room(me, dir);
    if (room > 170 || w.below(1, me.x + dir * (room + 40), me.y + 10) >= 0) return; // far away, or there is ground below the edge
    const speed = Math.abs(me.vx);
    if (pad.x !== dir && pad.wantX === dir && me.tapDir === dir && me.tapT > 0) pad.stick(0); // a second tap now would be a dash
    else if (me.state === S.DASH) {
      if (me.lag <= 1 && this.tick - this.brakedAt > 12 && (T.move.dashTicks - me.stateT) * speed > room - 8 && room < speed * 4) {
        this.brakedAt = this.tick;
        pad.press(IN.DASH, 2, -dir, 0);
      }
    } else if (pad.wantX === dir && room < speed * 1.5 + 8) pad.stick(0);
  }

  nearestSolid() {
    const { me, world: w } = this;
    let best = 0, near = Infinity;
    for (let i = 0; i < w.n; i++) {
      if (!w.solid[i]) continue;
      const d = Math.max(w.left(0, i) - me.x, me.x - w.right(0, i), 0);
      if (d < near) { near = d; best = i; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------------------------------------------- defending

  /** Reflexes: is something about to hit? Returns true while the bot is busy getting out of the way. */
  react() {
    const { me, skill, rng, dangers, tick } = this;
    if (this.fleeAt >= 0) {
      if (tick === this.fleeAt) this.flee();
      if (tick < this.fleeEnd) { this.pad.stick(this.escape.act === DO.DODGE ? 0 : this.escape.dir); return true; }
      this.fleeAt = this.fleeEnd = -1;
      this.nextThought = tick;
    }
    if (me.busy > 8 || (tick + this.slot) % 2 !== 0) return false;
    if (!scan(dangers, me, this.pad.wantX, this)) return false;
    if (dangers.key === this.ignored) return false;
    if (dangers.key !== this.judged) {
      this.judged = dangers.key;
      if (!rng.chance(skill.notices)) { this.ignored = dangers.key; return false; }
    }
    if (this.planning && this.plan.at > 0 && this.plan.since + this.plan.at < tick + dangers.first - 1) return false; // the bot strikes first
    if (this.catches()) return false;
    const taste = kind => (rng.next() - 0.5) * (1 + skill.noise) - this.recent.filter(r => r === kind).length * (0.5 - skill.habits);
    if (!findEscape(this.escape, dangers, me, { world: this.world, place: (b, k) => this.place(b, k), taste })) return false;
    if (this.escape.value < -10) return false;
    this.planning = false;
    this.fleeAt = tick + this.escape.delay;
    this.fleeEnd = this.fleeAt + (this.escape.act === DO.DODGE ? 3 : Math.min(dangers.last, 12));
    if (this.fleeAt === tick) this.flee(); else this.pad.stick(me.grounded ? 0 : me.dir);
    return true;
  }

  /** Empty hands, and a weapon within reach: take it in passing, unless something is about to hit. */
  snatch() {
    const { me, f, senses, pad, skill, rng } = this;
    if (f.weapon !== 'unarmed' || me.busy > 0 || me.state < S.IDLE || this.fleeAt >= 0) return false;
    const it = senses.items.find(i => i.kind === 'weapon' && i.uid !== this.spurned && inReach(me, i) && itemValue(i, f, 1) > 0);
    if (!it) return false;
    if (it.uid !== this.passed || this.tick - this.passedAt > 45) { this.passed = it.uid; this.passedAt = this.tick; this.takeIt = rng.chance(skill.arms); } // overlooked? Look again later
    if (!this.takeIt || (!me.grounded && !this.footing(me))) return false;
    if (this.planning && this.plan.sure && this.plan.value > 14) return false;      // that blow is worth more
    if (scan(this.dangers, me, pad.wantX, this) && this.dangers.first <= T.items.pickupLag + 2) return false;
    this.planning = false; this.intent = null;
    if (pad.awaits(IN.PICKUP)) return true;                                         // the finger is on its way
    pad.cancel(); pad.press(IN.PICKUP);
    this.grabbing = it.uid;
    this.nextThought = this.tick + 2;
    return true;
  }

  /** A weapon flying at the bot is also a gift: whoever presses Pick Up at the right moment has caught it. */
  catches() {
    const { senses, dangers, skill, rng, pad, tick, me } = this;
    const it = dangers.key < 0 ? senses.items.find(i => i.uid === -dangers.key && i.kind === 'weapon') : null;
    if (!it || me.busy > 2) return false;
    if (this.catching !== it.uid) { this.catching = it.uid; this.catchIt = rng.chance(skill.catches); }
    if (!this.catchIt) return false;
    if (dangers.first <= 5 && tick - this.caughtAt > 12) { pad.press(IN.PICKUP); this.caughtAt = tick; }
    return true;
  }

  flee() {
    const { escape: e, pad, recent } = this;
    if (e.act === DO.DODGE) { pad.press(IN.DODGE, 0, e.ax, e.ay); recent.push(e.ax === 0 && e.ay === 0 ? 'spot' : e.ay < 0 ? 'up' : 'side'); }
    else if (e.act === DO.JUMP) { pad.press(IN.JUMP, fullJump()); recent.push('jump'); pad.stick(e.dir); } else pad.stick(e.dir);
    if (recent.length > 5) recent.shift();
  }

  /** Hit and flying: bend the flight, then get away. */
  reel(f) {
    const { pad, me, skill, rng, world, target } = this;
    if (this.tick < this.diAt) { pad.stick(0); return; }
    if (!this.di) this.di = rng.chance(skill.bends) ? influence(me, world, target?.there ? target.now : null) : [rng.int(3) - 1, rng.int(3) - 1];
    pad.stick(this.di[0], this.di[1]);
    if (me.busy === 1 && this.wake < 2 && skill.plans > 0 && !this.footing(me)) { // over the void every tick counts: be ready when the stun ends
      travel(me, world, 1, 1, 0);
      this.goHome();
      return;
    }
    if (me.busy > 3 || this.wake) return;
    this.wake = 1;                                                    // once per hitstun: how to come out of it
    const { peril } = this;
    if (peril > 0 && rng.chance(skill.notices * 0.75)) this.breakAway();
  }

  /** Somebody is waiting for the hitstun to end. Dodge or jump, in a direction that is hard to guess, and always home when over the void. */
  breakAway() {
    const { me, rng, pad, target, world } = this, lost = !this.footing(me), away = target ? sign(me.x - target.now.x) || 1 : 1, r = rng.next(), way = rng.next();
    const ready = me.chaseT > 4 || (me.dodgeCd <= me.busy && (me.grounded || !me.airDodgeUsed)), dodge = (dx, dy) => pad.press(IN.DODGE, 0, dx, dy, me.busy + 3);
    if (ready && r < 0.55) {
      const solid = this.nearestSolid(), home = sign((world.left(0, solid) + world.right(0, solid)) / 2 - me.x);
      if (lost) {
        const dx = (way < 0.2 ? [0, home] : [home, 0]).find(d => this.affords(DO.DODGE, d, -1));
        if (dx === undefined) return;
        dodge(dx, -1);
      } else if (way < 0.22) dodge(0, 0);
      else dodge(way < 0.75 ? away : -away, way > 0.6 && !me.grounded ? -1 : 0);
    } else if (r < 0.75 && (me.grounded || me.airJumps > 0) && (!lost || this.affords(DO.JUMP, 0, 0))) pad.press(IN.JUMP, 4);
    else return;
    this.wake = 2;                                                    // the button is down
  }

  /** Would there still be a way home after this? Over the void, dodges and jumps are what brings the bot back. Beginners do not ask. */
  affords(act, dx, dy) {
    const { me, world, faller, skill } = this, wait = me.busy;
    if (skill.plans === 0) return true;
    travel(faller.copy(me), world, 1, wait, 0);
    step(faller, world, wait + 1, 0, act, dx, dy);
    travel(faller, world, wait + 2, faller.busy, 0);
    return canReturn(faller, world, this.arsenal.recovery, 0);
  }

  // --------------------------------------------------------------------------------------------------------------- coming home

  /** Nothing but air below. Follow the route, and plan it again now and then, because the world moves on. */
  goHome() {
    const { me, world, skill, rng, cue, pad, route, f } = this, rise = this.arsenal.recovery;
    if (!this.routed) {                                               // just out
      this.routed = true; this.routeAt = -99; this.intent = null;
      this.forgets = skill.plans === 0 && rng.chance(0.3);            // beginners do not always think of the recovery
      this.quiet = this.tick + (skill.plans === 0 ? rng.between(3, 14) : 0);
    }
    if (me.busy === 0 && this.tick - this.routeAt > 24 && this.tick >= this.quiet) {
      if (skill.plans === 0) route.set(this.nearestSolid(), this.forgets ? 'jj' : 'jjr', rng.int(2));
      else planRoute(route, me, world, rise, skill.plans > 1 ? r => this.routeTaste(r) : null, this.goal);
      this.routeAt = this.tick;
    }
    if (this.tick < this.quiet) { pad.stick(this.homeward(0) || me.dir); return; }
    follow(route, me, world, 1, rise, cue);
    pad.stick(cue.dir);
    if (cue.act === DO.NOTHING || this.pending) return;
    if (cue.act === DO.JUMP) pad.press(IN.JUMP);
    else if (cue.act === DO.DODGE) pad.press(IN.DODGE, 0, cue.ax, cue.ay);
    else pad.press(IN.HEAVY, 0, cue.dir, f.face === cue.dir ? -1 : 0, undefined, () => !me.grounded);
    this.quiet = this.tick + 3 + skill.hands.lag[1];
  }

  /** What a route home is worth besides its effort: the welcome at the other end, and not being predictable. */
  routeTaste(r) {
    let cost = this.rng.next() * 0.7;
    for (const o of this.senses.others) {
      if (!o.there || !this.hostile(o.seen.team)) continue;
      const d = Math.abs(o.now.x - r.landX);
      if (d < 170) cost += (1 - d / 170) * 0.9;
    }
    cost += trouble(this.senses, this.hostile, r.landX, this.world.top(0, r.target), r.ticks) * 4;
    return cost + (r.target === this.goal ? -1.2 : 0);
  }

  /** On the respawn platform: take a look around, then drop in somewhere sensible. */
  dropIn() {
    const { me, pad, rng, target, memo, tick } = this;
    if (memo.leaveAt === undefined) {
      const armed = wanted(this, 'weapon') > 0;                     // down to a weapon if there is one
      memo.leaveAt = tick + (armed ? rng.between(12, 24) : rng.between(14, 75));
      memo.dir = armed ? sign(this.wants.x - me.x) : rng.chance(0.75) && target?.there ? sign(target.now.x - me.x) : sign(-me.x) || 1;
    }
    if (tick < memo.leaveAt) { pad.stick(0); return; }
    pad.stick(memo.dir);
    this.chooseTarget();
  }
}
