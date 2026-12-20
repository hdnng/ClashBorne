// The animator of one fighter: AnimInput in, finished pose out, once per tick. No DOM, so the audit and the tests run the very same code.
//
// Order of a tick:
//   1. choose      state -> clip and clip time (gaits run on distance, attacks on phase time, air poses on vertical speed)
//   2. sample      keys -> target pose, then the weapon hold takes over arms and weapon
//   3. blend       the jump between what was shown and the new clip fades out (inertial blending)
//   4. layers      breathing, looking, flinch, lean, tremble, squash and stretch, tumble spin
//   5. feet        planted feet stay where they are, the others step
//   6. follow-up   solve the bones; chains, trail samples and cues
import { ST, WEAPON_GEO } from '../sim/constants.js';
import { EV } from '../sim/events.js';
import { T } from '../data/tuning.js';
import { ARM_CHANNELS, CH, FOOT_CHANNELS, NC, copyPose, isAngle, makePose, mirrorPose, mixPose } from './channels.js';
import { clamp, clamp01, lerp, ramp, smooth, wrapDeg } from './ease.js';
import { bodyOf, getClip, library, styleOf } from './library.js';
import { armOf, basePose, sampleOver } from './poses.js';
import { isContact, sampleClip } from './clip.js';
import { gaitFoot, gaitStep, matchPhase, runShare, sampleGait } from './gait.js';
import { Feet } from './feet.js';
import { Chain } from './chains.js';
import { SUB, Trail } from './trail.js';
import { ARM, LEG, boneToFighter, clearHip, liftCrescent, makeRig, rigPoint, solve } from './rig.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, round, sign, sin, sqrt, PI } = Math;

/** Clip that belongs to a state. Walking, flying, attacking, dodging and being hit are decided in choose(). */
const CLIP_OF = {
  [ST.DASH]: 'dash', [ST.SKID]: 'skid', [ST.JUMPSQUAT]: 'jumpStart', [ST.LAND]: 'land', [ST.WALL]: 'wallCling', [ST.TUMBLE]: 'tumble', [ST.PICKUP]: 'pickup',
  [ST.THROW]: 'throw', [ST.TAUNT]: 'taunt', [ST.KO]: 'ko', [ST.RESPAWN]: 'respawn', [ST.INTRO]: 'intro', [ST.WIN]: 'victory', [ST.LOSE]: 'defeat', [ST.IDLE]: 'idle',
};
/** Ticks to blend into a clip. A clip may override it with `blend`. */
const BLEND = { attack: 2, hurtLight: 1, hurtHeavy: 1, tumble: 1, jumpStart: 2, land: 2, dash: 3, skid: 3, dodgeSpot: 2, dodgeDir: 2, dodgeBack: 2, throw: 3, pickup: 3, airJump: 3,
  wallJump: 3, wallCling: 3, air: 5, gait: 5, idle: 6 };
/** Clips that follow from what happened, not from a button. */
const CALM = new Set(['land', 'skid', 'idle', 'gait', 'air']);
/** Longest way of a hand per tick in a calm blend, wu. */
const HURRY = 26;
/** What turns the arms. */
const SWINGS = [CH.aN, CH.aF, CH.w];
/** Share of the weapon hold on top of shared clips. Clips made for a weapon own their arms. */
const HOLD = { idle: 1, gait: 1, jumpStart: 1, air: 0.92, airJump: 0.6, land: 1, skid: 0.85, dash: 0.9, wallCling: 0.5, wallJump: 0.6, dodgeSpot: 0.6, dodgeDir: 0.8, dodgeBack: 0.8, respawn: 1 };
/** How much the head follows the opponent. */
const LOOK = { idle: 1, gait: 0.55, air: 0.6, land: 0.6, jumpStart: 0.5, wallCling: 0.7, respawn: 0.8, attack: 0.3, dash: 0.2, skid: 0.4, intro: 0.6 };
/** Tip speed in wu per tick above which a weapon leaves a trail. */
const TRAIL_SPEED = 13;
const NEAR_ARM = [CH.aN, CH.eN, CH.hN, CH.bN, CH.w], FAR_ARM = [CH.aF, CH.eF, CH.hF, CH.bF, CH.w];
const FOOT = new Uint8Array(NC);
for (const c of FOOT_CHANNELS) FOOT[c] = 1;

/** A damped spring that is hit with impulses. */
class Spring {
  constructor(stiff, keep) { this.x = 0.5; this.v = 0.5; this.stiff = stiff; this.keep = keep; this.clear(); }
  clear() { this.x = 0; this.v = 0; }
  step(goal = 0) { this.v = (this.v + (goal - this.x) * this.stiff) * this.keep; this.x += this.v; return this.x; }
}

/** Fades out the difference between two motions without a jump in position or speed. */
class Inertia {
  constructor() { this.off = new Float64Array(NC); this.vel = new Float64Array(NC); this.age = 1; this.n = 1; }

  /**
   * @param {Float64Array} shown before   The last two poses that were shown
   * @param {Float64Array} target next    The new clip now and one tick later
   * @param {number} n                    Ticks until nothing is left. 1 = cut
   */
  start(shown, before, target, next, n) {
    for (let c = 0; c < NC; c++) {
      if (FOOT[c]) continue;
      let d = shown[c] - target[c], v = shown[c] - before[c] - (next[c] - target[c]);
      if (isAngle[c]) { d = wrapDeg(d); v = wrapDeg(v); }
      const s = d < 0 ? -1 : 1;
      this.off[c] = d; this.vel[c] = s * clamp(s * v, (-3 * abs(d)) / n, (1.6 * abs(d)) / n);
    }
    this.age = 0; this.n = max(1, n);
  }

  apply(v) {
    if (this.age < this.n) this.age++;
    if (this.age >= this.n) return;
    const s = this.age / this.n, s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s) * this.n;
    for (let c = 0; c < NC; c++) if (!FOOT[c]) v[c] += this.off[c] * a + this.vel[c] * b;
  }
}

/** Beyond this way per tick, wu, an elbow or knee is said to jump. What is left of a jump fades over CALM_DOWN ticks. */
const JUMP = 15, CALM_DOWN = 6;
/**
 * Elbow or knee. It stands beside the line from shoulder to hand, so when the hand passes close to the shoulder and that line turns around, the joint
 * would fly to the other side within a tick, although the hand has hardly moved. Here it starts from where it was. On the way the upper arm looks
 * shorter, as if it pointed at the viewer, which is what arms do then. Hand and foot do not move by it. A joint that was nearly as fast on the tick
 * before does not jump, it swings: holding it back would make it stop in the middle.
 */
class Hinge {
  /** @param {number} side 0 near, 1 far  @param {boolean} leg */
  constructor(side, leg) { this.leg = leg; this.x = 0.5; this.y = 0.5; this.ex = 0.5; this.ey = 0.5; this.ox = 0.5; this.oy = 0.5; this.age = CALM_DOWN; this.way = 0; this.known = false; this.sit(side); }
  sit(side) { const { jx, jy } = (this.leg ? LEG : ARM)[side]; this.side = side; this.jx = jx; this.jy = jy; }
  /** Before solving: what is left of the last jump. */
  apply(v) { if (this.age >= CALM_DOWN) return; const k = 1 - smooth(++this.age / CALM_DOWN); v[this.jx] = this.ox * k; v[this.jy] = this.oy * k; }
  /** After solving: has the joint jumped, seen from its shoulder or hip? `calm`: nothing is being struck. @returns {boolean} solve again */
  check(v, rig, calm) {
    const S = rig.sides[this.side], a = this.leg ? S.thigh : S.arm, m = this.leg ? S.shin : S.fore, e = this.leg ? S.foot : S.wrist, c = cos(rig.spin * PI / 180), s = sin(rig.spin * PI / 180);
    const turn = (q, r) => [(q.x - r.x) * c + (q.y - r.y) * s, (q.y - r.y) * c - (q.x - r.x) * s], [x, y] = turn(m, a), [ex, ey] = turn(e, a);
    const dx = this.x - x, dy = this.y - y, way = hypot(dx, dy), hand = hypot(ex - this.ex, ey - this.ey), jumped = calm && this.known && way > JUMP && way > hand * 0.8 && way > this.way * 1.5;
    this.known = true; this.way = way; this.x = x; this.y = y; this.ex = ex; this.ey = ey;
    if (!jumped) return false;
    // The hand has moved on. Stay only so far behind that the forearm need not stretch.
    const fore = hypot(ex - x, ey - y) * 1.2; let k = 0.85;
    while (k > 0.1 && hypot(ex - x - dx * k, ey - y - dy * k) > fore) k -= 0.15;
    this.ox = v[this.jx] + dx * k; this.oy = v[this.jy] + dy * k; this.age = 0; v[this.jx] = this.ox; v[this.jy] = this.oy; this.x += dx * k; this.y += dy * k; this.way *= 1 - k;
    return true;
  }
  /** The fighter turned around: what was on the left is on the right, and the near leg has become the far one, see Feet.turn(). */
  mirror(side) { this.x = -this.x; this.ex = -this.ex; this.ox = -this.ox; this.sit(side); }
}

export class Animator {
  /**
   * @param {Object} o
   * @param {string|null} o.charId
   * @param {import('./chains.js').ChainSpec[]} [o.chains]   Hair, cloth and tails of the skin, in order
   * @param {number} [o.seed]                                Offsets blinking and flutter between fighters
   */
  constructor({ charId = null, chains = [], seed = 1 } = {}) {
    this.charId = charId; this.body = bodyOf(charId); this.style = styleOf(charId); this.seed = seed;
    /** Finished poses of the last two ticks, and where the fighter stood. Draw between them. */
    this.prev = makePose(); this.cur = makePose();
    this.x = 0.5; this.y = 0.5; this.px = 0.5; this.py = 0.5; this.face = 1;
    /** Bones of `cur`. */
    this.rig = makeRig();
    this.chains = chains.map((spec, i) => new Chain(spec, seed + i * 1.7));
    this.trails = [new Trail(), new Trail()];
    /** CUE events of the last update. Objects are reused: read them before the next update. */
    this.cues = [];
    this.hidden = false;
    /** Sideways jitter during hitstop, wu. */
    this.shakeX = 0; this.shakeY = 0;
    /** Pupils -1..1 and eyelids 0 (open) .. 1 (closed). */
    this.eyeX = 0; this.eyeY = 0; this.blink = 0;
    /** Name of the clip that is playing, for tools. */
    this.clipId = ''; this.time = 0;

    this.version = library.version; this.baseOf = this.gaitOf = null;
    /** Whose clips are played: the weapon in the hand. During a throw it stays the one that was there when the throw began, see choose(). */
    this.loadout = this.thrown = 'unarmed';
    this.target = makePose(); this.next = makePose(); this.shown = makePose(); this.before = makePose();
    this.base = makePose();
    this.tmp = makePose(); this.hold = makePose(); this.sub = makePose(); this.subRig = makeRig();
    this.inertia = new Inertia(); this.feet = new Feet(); this.arms = [new Hinge(0, false), new Hinge(1, false)]; this.legs = [new Hinge(0, true), new Hinge(1, true)];
    this.sel = { mode: 'clip', clip: null, name: '', t: 0, serial: 0 };
    this.serial = 0; this.serialShown = -1; this.clock = 0; this.p = 0; this.k = 0; this.step = { size: 1, stride: 100, duty: 0.5, reach: 20 };
    this.foot = { x: 0, y: 0, r: 0, planted: false, swing: 0 };
    this.footIn = { x: 0, y: 0, dx: 0, dy: 0, face: 1, vx: 0, grounded: true, gx0: -1e6, gx1: 1e6, gdx: 0, gdy: 0, contact: [true, true], slides: [false, false], ahead: [NaN, NaN], tolerance: 12, gait: false, fade: 5 };
    this.squash = new Spring(0.2, 0.68); this.jolt = new Spring(0.22, 0.74); this.lean = new Spring(0.16, 0.55);
    this.spin = 0; this.spinV = 0; this.breath = 0; this.breathT = seed * 11; this.lookW = 0; this.headA = 0; this.blinkT = 40 + (seed * 37) % 90;
    this.armDev = 0; this.armDevF = 0; this.runW = 0; this.airW = 0; this.behind = false; this.holdT = 0; this.turned = false; this.cueT = -1; this.cueSerial = -1; this.tipOf = '';
    this.last = { state: '', stateT: 0, move: '', mt: 0, flinch: 0, hitstop: 0, grounded: true, vy: 0, vx: 0, fastFall: false, airJumps: 2, clip: '', clipT: 0, weapon: '' };
    this.tip = { x: 0, y: 0 }; this.out = { x: 0, y: 0 };
    this.cuePool = Array.from({ length: 12 }, () => ({ type: EV.CUE, id: 0, cue: '', name: '', x: 0.5, y: 0.5, face: 1, foot: '', surface: '', speed: 0.5, args: null }));
    this.fresh = true;
  }

  /** Forget the past: the next update starts from a clean pose. */
  reset() {
    this.fresh = true; this.feet.reset(); this.squash.clear(); this.jolt.clear(); this.lean.clear(); this.spin = this.spinV = 0;
    for (const c of this.chains) c.fresh = true;
    for (const t of this.trails) t.clear();
  }

  /** Exactly once per tick. @param {import('./input.js').AnimInput} i */
  update(i) {
    const last = this.last;
    this.cues.length = 0;
    const jumped = this.fresh || hypot(i.x - this.x, i.y - this.y) > 170;
    if (jumped) { this.feet.reset(); this.x = i.x; this.y = i.y; for (const t of this.trails) t.clear(); }
    // Hitstop: the tick it begins on is still animated, so that the frozen picture is the moment of impact.
    const frozen = i.hitstop > 0 && last.hitstop > 0 && i.flinch === last.flinch && i.state === last.state && !jumped;
    this.shake(i);
    last.hitstop = i.hitstop;
    this.px = this.x; this.py = this.y;
    if (frozen) { copyPose(this.cur, this.prev); for (const c of this.chains) { c.px.set(c.x); c.py.set(c.y); } this.x = i.x; this.y = i.y; return; }

    if (i.face !== this.face) { if (!this.fresh) this.turn(); this.face = i.face; }
    copyPose(this.cur, this.prev);
    const dx = i.x - this.x, dy = i.y - this.y;
    this.x = i.x; this.y = i.y;
    this.hidden = i.state === ST.KO;

    this.choose(i, dx);
    this.sampleTarget(i, this.target, this.sel.t, dx);
    this.blend(i);
    copyPose(this.shown, this.before);
    copyPose(this.target, this.shown);
    this.inertia.apply(this.shown.v);
    if (!this.fresh && (CALM.has(this.sel.name) || (this.sel.name === 'dash' && this.clock > 2))) this.calmArms(); // the first ticks of a dash are an answer

    copyPose(this.shown, this.cur);
    this.layers(i);
    this.placeFeet(i, dx, dy);
    if (this.fresh) { copyPose(this.cur, this.prev); this.px = i.x; this.py = i.y; }
    for (const h of this.arms) h.apply(this.cur.v);
    for (const h of this.legs) h.apply(this.cur.v);
    solve(this.cur.v, this.body, i.weapon, this.rig);
    if (i.grounded && this.clearFloor(i.weapon)) solve(this.cur.v, this.body, i.weapon, this.rig);
    if (this.steady(jumped || this.fresh)) solve(this.cur.v, this.body, i.weapon, this.rig);
    // Drawing interpolates between these two poses, so a full turn that was dropped (360 becoming 0) must not be played back.
    const a = this.prev.v, b = this.cur.v;
    for (let c = 0; c < NC; c++) if (isAngle[c] && abs(b[c] - a[c]) > 180) a[c] += round((b[c] - a[c]) / 360) * 360;
    this.follow(i, jumped);
    this.emitCues(i);

    this.fresh = false;
    Object.assign(last, { state: i.state, stateT: i.stateT, move: i.move, mt: i.mt, flinch: i.flinch, grounded: i.grounded, vy: i.vy, vx: i.vx, fastFall: i.fastFall, airJumps: i.airJumps, clip: i.clip, clipT: i.clipT, weapon: i.weapon });
  }

  // ── 1. Choose ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  choose(i, dx) {
    const { sel, last } = this, again = i.state === last.state && i.stateT < last.stateT;
    if (this.version !== library.version) { this.version = library.version; this.baseOf = this.gaitOf = null; this.body = bodyOf(this.charId); this.style = styleOf(this.charId); }
    this.clock++;
    let mode = 'clip', name = CLIP_OF[i.state] ?? 'idle', t = -1, restart = i.state !== last.state || again;
    // A throw is decided when it begins. The item leaves the hand on tick 4, the clip goes on to its end. A weapon is thrown by the arm that holds
    // it, a gadget by the free one: the far arm, whose throw is called 'bow.throw', or with a bow the near arm, whose throw is everybody's.
    if (i.state !== ST.THROW || restart) { this.loadout = i.weapon; this.thrown = !i.gadget ? i.weapon : i.weapon === 'bow' ? 'unarmed' : 'bow'; }
    const weapon = i.state === ST.THROW ? this.thrown : this.loadout;
    const inAir = !i.grounded;
    if (i.clip) {
      name = i.clip; t = i.clipT; restart = i.clip !== last.clip || i.clipT < last.clipT;
      const c = getClip(this.charId, weapon, name);
      if (c?.kind === 'gait') mode = 'gait';
      if (c?.kind === 'loop' || c?.kind === 'hold') restart = i.clip !== last.clip;
    } else if (i.state === ST.ATTACK && i.slot) {
      name = i.slot; t = i.mt; restart = restart || i.move !== last.move || i.mt < last.mt - 1e-6;
    } else if (i.state === ST.WALK || i.state === ST.RUN) {
      // Just turned and still drifting the old way: brake on both feet, then start walking.
      restart = false;
      if (i.vx * i.face > -0.3) mode = 'gait';
    } else if (i.state === ST.HURT || i.state === ST.TUMBLE) {
      const gone = i.hitstunMax > 0 ? 1 - i.hitstun / i.hitstunMax : 1;
      if (i.state === ST.HURT) { name = i.launchKb >= 12 ? 'hurtHeavy' : 'hurtLight'; t = gone; }
      restart = restart || i.flinch !== last.flinch;
    } else if (i.state === ST.DODGE) {
      const d = T.dodge, len = i.dodgeKind === 'spot' ? d.spot : i.dodgeKind === 'chase' ? d.chase : d.dir;
      name = i.dodgeKind === 'spot' ? 'dodgeSpot' : i.dodgeDx * i.face < -0.3 && getClip(this.charId, weapon, 'dodgeBack') ? 'dodgeBack' : 'dodgeDir';
      t = min(1, i.stateT / len);
    } else if (i.state === ST.AIR) {
      mode = 'air'; restart = false;
      // A second jump and a wall jump are gestures on top of flying: they play once, then flying takes over again.
      if (i.airJumps < last.airJumps && i.vy < 0) { mode = 'clip'; name = 'airJump'; restart = true; } else if (last.state === ST.WALL && i.vy < -4) { mode = 'clip'; name = 'wallJump'; restart = true; } else if (sel.mode === 'clip' && (sel.name === 'airJump' || sel.name === 'wallJump') && this.clock < (sel.clip?.frames ?? 0)) { mode = 'clip'; name = sel.name; }
    } else if ((i.state === ST.INTRO || i.state === ST.TAUNT) && !restart && sel.clip?.kind === 'once' && this.clock >= sel.clip.frames) name = 'idle'; // the state may outlast the gesture
    else if (i.state === ST.IDLE) {
      restart = false;
      if (inAir) mode = 'air';
      // Landing, braking and the like may finish when the player does nothing else.
      else if (sel.mode === 'clip' && sel.clip?.linger && this.clock < sel.clip.frames) name = sel.name;
    }
    const clip = mode === 'clip' ? getClip(this.charId, weapon, name) ?? getClip(this.charId, weapon, 'idle') : null;
    if (mode !== sel.mode || (mode === 'clip' && clip !== sel.clip) || restart) {
      this.serial++;
      this.clock = 0;
      if (mode === 'gait') this.enterGait(i);
    } else if (clip?.kind === 'attack' && Math.floor(t) > Math.floor(sel.t) && t - sel.t > 0.34) this.serial++; // a phase was cut short (a ground pound landed): blend over the gap
    // Flying follows the vertical speed. That changes by about one per tick, but a fast-fall or a late jump sets it at once: blend over the gap.
    else if (mode === 'air' && (i.fastFall !== last.fastFall || abs(i.vy - last.vy) > 4)) this.serial++;
    sel.mode = mode; sel.clip = clip; sel.name = mode === 'clip' ? name : mode;
    if (mode === 'clip') {
      const isFit = (i.state === ST.HURT || i.state === ST.DODGE) && !i.clip;
      sel.t = t < 0 ? this.clock : isFit ? t * (clip?.frames ?? 1) : t;
    } else sel.t = this.clock;
    this.clipId = mode === 'clip' ? clip?.id ?? '' : mode;
    if (mode === 'gait') {
      const { walk, run } = this.gaits(i), speed = abs(i.vx), share = runShare(walk, run, speed);
      // Speed jumps within three ticks, a body does not: the cycle takes about ten to change from one gait to the other.
      this.k = this.clock === 0 ? share : clamp(share, this.k - 0.1, this.k + 0.1);
      gaitStep(walk, run, this.k, speed, this.style, this.step, this.body.legK);
      this.p += ((dx - i.gdx) * i.face) / (this.step.stride * this.body.legK);
      this.p -= Math.floor(this.p);
    }
    this.time = mode === 'gait' ? this.p : sel.t;
    this.runW = lerp(this.runW, mode === 'gait' ? this.k : name === 'dash' ? 1 : 0, 0.3);
    this.airW = lerp(this.airW, mode === 'air' ? 1 : 0, 0.35);
  }

  gaits(i) {
    if (this.gaitOf !== i.weapon) { this.gaitOf = i.weapon; this.gait = { walk: getClip(this.charId, i.weapon, 'walk'), run: getClip(this.charId, i.weapon, 'run') }; }
    return this.gait;
  }

  /** Start the cycle on the foot that is already in the right place. */
  enterGait(i) {
    const { walk, run } = this.gaits(i), speed = max(abs(i.vx), walk.speed * 0.5), k = runShare(walk, run, speed), [n, f] = this.feet.list;
    if (this.fresh) { this.p = 0; return; }
    const legK = this.body.legK;
    gaitStep(walk, run, k, speed, this.style, this.step, legK);
    this.p = matchPhase(walk, run, k, this.step, this.style, { x: (n.x - this.x) * this.face / legK, y: (n.y - this.y) / legK }, { x: (f.x - this.x) * this.face / legK, y: (f.y - this.y) / legK });
  }

  // ── 2. Sample ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Everything clips have to say about time t, written into `pose`. */
  sampleTarget(i, pose, t) {
    const { sel, charId, body, loadout: weapon } = this;
    if (this.baseOf !== weapon) { this.baseOf = weapon; basePose(charId, weapon, this.base); }
    copyPose(this.base, pose);
    let hold = 0;
    this.armDev = this.armDevF = 0;
    if (sel.mode === 'gait') {
      const { walk, run } = this.gaits(i);
      sampleGait(walk, run, this.k, this.p, this.step, this.style, pose);
      for (let s = 0; s < 2; s++) {
        const f = gaitFoot(walk, run, this.k, this.p, s, this.step, this.style, this.foot), L = LEG[s];
        pose.v[L.x] = f.x; pose.v[L.y] = f.y; pose.v[L.r] = f.r;
        this.footIn.contact[s] = f.planted;
        if (!f.planted) clearHip(pose.v, body, s);
      }
      const mean = (this.k < 0.5 ? walk : run).armMeans;
      if (mean) { this.armDev = pose.v[CH.aN] - mean.a; this.armDevF = pose.v[CH.aF] - mean.a; }
      hold = HOLD.gait;
    } else if (sel.mode === 'air') {
      this.sampleAir(i, pose, t);
      this.footIn.contact[0] = this.footIn.contact[1] = false;
      hold = HOLD.air;
    } else if (sel.clip) {
      sampleOver(sel.clip, t, pose, this.base, body, weapon);
      if (sel.name === 'throw' || sel.clip.aim) this.aimArms(i, t, pose);
      if (sel.name === 'dodgeDir' || sel.name === 'dodgeBack') this.aimDodge(i, t, pose);
      for (let s = 0; s < 2; s++) {
        const L = LEG[s];
        pose.v[L.x] *= sel.clip.kind === 'attack' ? 1 : this.style.width;
        this.footIn.contact[s] = isContact(sel.clip, s, t, pose.v[L.y] + pose.v[CH.y]);
      }
      hold = sel.clip.weapon ? 0 : sel.clip.hold ?? HOLD[sel.name] ?? 0;
    }
    if (weapon !== 'unarmed' && hold > 0) this.applyHold(pose, hold);
    // A gadget in the free hand is carried low in front, clear of the weapon.
    if (i.gadget && hold > 0 && (weapon === 'unarmed' || weapon === 'blade')) {
      const v = pose.v, k = 0.85 * hold;
      v[CH.aF] += wrapDeg(54 + this.armDevF * 0.35 - v[CH.aF]) * k; v[CH.eF] += (0.7 - v[CH.eF]) * k; v[CH.hF] += (-30 - v[CH.hF]) * k;
    }
    return pose;
  }

  /** Flying is a blend space on vertical speed: rising, floating at the top, falling, diving. */
  sampleAir(i, pose, t) {
    const { charId, tmp, base, body, loadout: weapon } = this, get = n => getClip(charId, weapon, n);
    const rise = ramp(i.vy, -3, -11), fall = ramp(i.vy, 2, 9.5), dive = i.fastFall ? ramp(i.vy, 11, 18) : 0;
    const apex = get('apex') ?? get('fall') ?? get('idle');
    sampleOver(apex, t, pose, base, body, weapon);
    for (const [name, w] of [['jumpRise', rise], ['fall', fall * (1 - dive)], ['fastFall', dive]]) {
      const c = w > 0.001 ? get(name) : null;
      if (!c) continue;
      copyPose(base, tmp); sampleOver(c, t, tmp, base, body, weapon);
      mixPose(pose, tmp, name === 'fastFall' ? w : min(1, w), pose);
    }
  }

  /** The weapon hold owns arms and weapon while the body keeps its own motion. A share of the walking arm swing still comes through. */
  applyHold(pose, weight) {
    const { charId, hold, tmp, base, body, loadout: weapon } = this, clip = getClip(charId, weapon, 'hold');
    if (!clip) return;
    copyPose(base, hold); sampleClip(clip, this.holdT, hold, body);
    for (const [name, w] of [['holdRun', this.runW], ['holdAir', this.airW]]) {
      const c = w > 0.01 ? getClip(charId, weapon, name) : null;
      if (!c) continue;
      copyPose(base, tmp); sampleClip(c, this.holdT, tmp, body);
      for (const n of ARM_CHANNELS) hold.v[n] += (isAngle[n] ? wrapDeg(tmp.v[n] - hold.v[n]) : tmp.v[n] - hold.v[n]) * w;
      if (w > 0.5) { hold.handN = tmp.handN; hold.handF = tmp.handF; }
    }
    const sway = clip.sway ?? 0.3, v = pose.v, h = hold.v;
    h[CH.aN] += this.armDev * sway; h[CH.aF] += this.armDevF * sway; h[CH.w] += this.armDev * sway * 0.6;
    for (const n of ARM_CHANNELS) v[n] += (isAngle[n] ? wrapDeg(h[n] - v[n]) : h[n] - v[n]) * weight;
    if (weight > 0.5) { pose.handN = hold.handN; pose.handF = hold.handF; }
  }

  /** Direction a throw or an aimed clip goes: 0 forward, -90 up, backward over the shoulder. The arm that throws turns there, and the weapon if it holds one. */
  aimArms(i, t, pose) {
    let a = atan2(i.aimY, i.aimX * i.face) * 180 / PI;
    if (a > 100) a -= 360;
    const { loadout } = this, w = 1 - ramp(t / this.sel.clip.frames, 0.6, 0.95), v = pose.v, holds = armOf(loadout), arm = this.sel.name === 'throw' ? armOf(this.thrown) : holds;
    v[arm] += a * w; v[CH.chest] += clamp(a, -60, 60) * 0.18 * w; v[CH.head] += clamp(a, -60, 60) * 0.15 * w;
    if (arm === holds) { v[CH.w] += a * w; return; }
    if (loadout === 'unarmed') return;
    // A gadget flies and the weapon stays. Its arm keeps it about where it always is: a hammer swung out as a counterweight would cover the face.
    const far = holds === CH.aF, base = this.base.v;
    for (const c of far ? FAR_ARM : NEAR_ARM) v[c] = base[c] + (isAngle[c] ? wrapDeg(v[c] - base[c]) : v[c] - base[c]) * 0.3;
    pose[far ? 'handF' : 'handN'] = '';
  }

  /** The body points where the dodge goes. */
  aimDodge(i, t, pose) {
    const back = this.sel.name === 'dodgeBack', a = atan2(i.dodgeDy, max(0.2, abs(i.dodgeDx))) * 180 / PI * (back ? -1 : 1);
    pose.v[CH.spin] += a * 0.55 * (1 - ramp(t / this.sel.clip.frames, 0.55, 1)) * (i.dodgeDx || i.dodgeDy ? 1 : 0);
  }

  // ── 3. Blend ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  blend(i) {
    const { sel } = this;
    if (this.serial === this.serialShown && !this.turned) return;
    this.serialShown = this.serial;
    if (this.fresh) { copyPose(this.target, this.shown); this.inertia.age = this.inertia.n; this.turned = false; return; }
    const kind = sel.clip?.kind === 'attack' ? 'attack' : sel.name; let n = this.turned ? 6 : sel.clip?.blend ?? BLEND[kind] ?? 5;
    // The new clip one tick later tells how fast it is moving already.
    this.sampleTarget(i, this.next, this.timeAfter(i, 1));
    this.sampleTarget(i, this.target, sel.t);
    if (this.shown.v[CH.wO] - this.target.v[CH.wO] > 0.25) this.letGo(this.target.v[CH.wO], this.turned);
    // Answers to a button come at once. Where nobody waits for an answer, arms that have far to go take the time they need.
    if (CALM.has(kind)) n = max(n, min(6, ceil(this.farthest() / 24)));
    // An attack answers a button, but arms that come from far away may use up to half of its startup. By then nothing has struck yet.
    else if (kind === 'attack' && sel.t < 0.5) n = max(n, min(4, floor(i.mlen[0] / 2), ceil(this.farthest() / 33)));
    this.inertia.start(this.shown.v, this.before.v, this.target.v, this.next.v, n);
    // A hit cuts to its pose in one tick, feet included: the freeze that follows shows this picture, and a rest of the old one would jump after it.
    this.feet.blend(n <= 1 ? 0 : n);
    this.turned = false;
  }

  /**
   * Land, walk, brake, all within five ticks: every blend starts in the fastest part of the one before, and the steps of the arms add up. So where
   * nothing is struck and no button waits for an answer, a hand goes only so far per tick while it blends, and catches up afterwards.
   */
  calmArms() {
    if (this.inertia.age >= this.inertia.n && !this.behind) return;
    const a = this.before.v, b = this.shown.v, most = HURRY / (this.body.armLen + this.body.palm) * 180 / PI; this.behind = false;
    for (const { aim } of ARM) { const d = wrapDeg(b[aim] - a[aim]); if (abs(d) > most) { b[aim] = a[aim] + sign(d) * most; this.behind = true; } }
    b[CH.wO] = clamp(b[CH.wO], a[CH.wO] - 0.25, a[CH.wO] + 0.25);
  }

  /** About how far the farther hand has to go from the shown pose to the new one, wu. Along the arc: long arms take longer for the same angle. */
  farthest() {
    const a = this.shown.v, b = this.target.v; let most = 0;
    for (const c of SWINGS) most = max(most, abs(wrapDeg(a[c] - b[c])));
    return most * PI / 180 * this.body.armLen;
  }

  /** Clip time n ticks from now. */
  timeAfter(i, n) {
    const { sel } = this;
    if (sel.clip?.kind !== 'attack') return sel.t + n;
    let phase = min(2, Math.floor(sel.t)), at = (sel.t - phase) * i.mlen[phase] + n;
    while (phase < 2 && at > i.mlen[phase]) { at -= i.mlen[phase]; phase++; }
    return min(3, phase + at / max(1, i.mlen[phase]));
  }

  /** The fighter turned around. Describe the shown picture from the new side first, so that the limbs swing through instead of jumping. */
  turn() {
    // A turn puts the string on the other side of the bow. The hand on it stays and takes hold again while the turn blends.
    if (this.loadout === 'bow') this.letGo(0);
    for (const p of [this.shown, this.before, this.cur]) mirrorPose(p);
    const v = this.cur.v;
    for (const k of ['x', 'y', 'r', 'swing']) { const a = LEG[0][k], b = LEG[1][k], keep = v[a]; v[a] = v[b]; v[b] = keep; }
    this.feet.turn(); this.legs.reverse();
    this.arms.forEach((h, side) => h.mirror(side)); this.legs.forEach((h, side) => h.mirror(side));
    this.jolt.x *= -1; this.jolt.v *= -1; this.lean.x *= -1; this.lean.v *= -1; this.spin = -this.spin; this.spinV = -this.spinV; this.headA = -this.headA;
    this.p = (this.p + 0.5) % 1;
    this.turned = true;
  }

  /**
   * The second hand lets go of the weapon. While it held on, its place came from the shaft and not from the channels of its arm. Write down where it
   * really is, so that it starts from there.
   * @param {number} hold  How firmly it still holds in the pose that comes  @param {boolean} [mirrored]  The shown pose is mirrored already
   */
  letGo(hold, mirrored = false) {
    const side = this.loadout === 'bow' ? 0 : 1, A = ARM[side], { arm, wrist } = this.rig.sides[side], dx = wrist.x - arm.x, dy = wrist.y - arm.y, e = hypot(dx, dy) / this.body.armLen; let a = atan2(dy, dx) * 180 / PI - this.rig.spin;
    if (mirrored) a = 180 - a;
    for (const { v } of [this.shown, this.before]) { v[A.aim] += wrapDeg(a - v[A.aim]); v[A.ext] = e; v[CH.wO] = hold; }
  }

  // ── 4. Layers ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  layers(i) {
    const { sel, last, cur } = this, v = cur.v, kind = sel.clip?.kind === 'attack' ? 'attack' : sel.name, hurt = i.state === ST.HURT || i.state === ST.TUMBLE;
    this.holdT++;

    // Breathing: deeper and faster when badly hurt.
    const tired = clamp01((i.damage - 60) / 120);
    this.breath = lerp(this.breath, sel.mode === 'clip' ? sel.clip?.breath ?? (sel.name === 'idle' ? 1 : sel.clip?.kind === 'loop' ? 0.4 : 0) : 0, 0.12);
    this.breathT += 1 + tired * 0.7;
    const air = sin(this.breathT * 0.062) * this.breath * (1 + tired * 0.9);
    v[CH.hipY] += air * 0.7; v[CH.chest] -= air * 1.3; v[CH.neck] += air * 0.9; v[CH.aN] += sin(this.breathT * 0.062 - 0.6) * this.breath * 1.8; v[CH.aF] += sin(this.breathT * 0.062 - 0.9) * this.breath * 2;

    // Looking: the eyes go first, the head follows, and the neck only goes as far as necks do.
    const look = Number.isNaN(i.lookX) ? 0 : sel.clip?.look ?? LOOK[kind] ?? 0;
    this.lookW = lerp(this.lookW, look, 0.15);
    let want = 0, ex = 0.25, ey = 0;
    if (!Number.isNaN(i.lookX)) {
      const lx = (i.lookX - i.x) * i.face, ly = i.lookY - (i.y - 112 * this.body.scale), d = hypot(lx, ly) || 1;
      want = clamp(atan2(ly, abs(lx)) * 180 / PI * 0.55, -26, 20) * (lx < 0 ? 0.35 : 1);
      ex = clamp(lx / d, -1, 1); ey = clamp(ly / d, -1, 1);
    }
    this.headA = lerp(this.headA, want * this.lookW, 0.16);
    v[CH.head] += this.headA * 0.75; v[CH.neck] += this.headA * 0.25;
    if (ex < -0.2) v[CH.headTurn] -= 0.5 * this.lookW;
    const eyes = sel.clip?.look === 0 ? 0 : 1;
    this.eyeX = lerp(this.eyeX, ex * eyes, 0.3); this.eyeY = lerp(this.eyeY, ey * eyes, 0.3);
    if (--this.blinkT < 0) this.blinkT = 110 + ((this.clock * 7919 + this.seed * 104729) % 170);
    this.blink = this.blinkT < 7 ? 1 - abs(this.blinkT - 3) / 4 : 0;

    // Being hit jolts the spine; the head whips after it.
    if (i.flinch !== last.flinch && !this.fresh) {
      const way = (i.flinchDir || 1) * i.face, power = 7 + min(20, i.launchKb) * 0.7;
      this.jolt.v += way * power * 0.55;
      this.squash.v += 0.05 + min(0.1, i.launchKb * 0.004);
      if (i.state === ST.TUMBLE) this.spinV = -way * (7 + min(16, i.launchKb * 0.34));
    }
    const jolt = this.jolt.step();
    v[CH.spine] += jolt * 0.5; v[CH.chest] += jolt * 0.7; v[CH.neck] += jolt * 0.35; v[CH.head] -= this.jolt.v * 1.6; v[CH.aN] -= jolt * 0.8; v[CH.aF] -= jolt * 1.1;

    // Speeding up leans into it, braking leans back.
    const push = i.grounded && (sel.mode === 'gait' || sel.name === 'idle') && !this.fresh ? clamp((i.vx - last.vx) * i.face * 9, -13, 13) : 0;
    const lean = this.lean.step(push);
    v[CH.hip] += lean * 0.35; v[CH.spine] += lean * 0.4; v[CH.chest] += lean * 0.35; v[CH.head] -= lean * 0.6; v[CH.hipX] -= lean * 0.25;
    if (sel.mode === 'air') { const drift = clamp(i.vx * i.face * 0.9, -9, 9); v[CH.hip] += drift * 0.6; v[CH.spine] += drift * 0.5; v[CH.head] -= drift * 0.7; }

    // Charging: the whole body hums, more and more.
    if (i.charging) {
      const c = 0.35 + 0.65 * clamp01(i.charge), a = this.clock * 2.1;
      v[CH.x] += sin(a * 1.7) * 0.9 * c; v[CH.aN] += sin(a * 2.3 + 1) * 1.8 * c; v[CH.w] += sin(a * 2.9) * 1.6 * c; v[CH.head] += sin(a * 1.9 + 2) * 1.1 * c;
      v[CH.hipY] += 2.4 * smooth(clamp01(i.charge)); v[CH.glow] = max(v[CH.glow], c);
    }

    // Squash and stretch, volume preserving.
    if (!this.fresh) {
      if (i.grounded && !last.grounded && i.state !== ST.RESPAWN) this.squash.v -= clamp(0.03 + last.vy * 0.0068, 0.04, 0.17);
      if (!i.grounded && i.vy < -6 && (last.grounded || i.airJumps < last.airJumps || last.vy > i.vy + 6)) this.squash.v += 0.075;
    }
    // Slammed into a wall or a ceiling: flat against it for a moment.
    if (hurt && !this.fresh && last.state === i.state) {
      if (last.vx * i.vx < 0 && abs(last.vx) > 5) this.squash.v += min(0.17, 0.04 + abs(last.vx) * 0.006);
      if (last.vy * i.vy < 0 && abs(last.vy) > 6) this.squash.v -= min(0.17, 0.04 + abs(last.vy) * 0.006);
    }
    const q = clamp(this.squash.step(), -0.3, 0.3);
    v[CH.sy] *= 1 + q; v[CH.sx] /= 1 + q;

    // Tumbling: spin with the speed of the launch, and come out of it on the feet.
    if (i.state === ST.TUMBLE) {
      const left = i.hitstun;
      if (left > 12) { this.spinV += (sign(this.spinV || 1) * clamp(hypot(i.vx, i.vy) * 0.62, 3, 19) - this.spinV) * 0.08; this.spin += this.spinV; } else this.upright(0.22);
    } else if (this.spin !== 0) this.upright(0.3);
    v[CH.spin] += this.spin;
    if (hurt && sel.clip && !sel.clip.words.face.length) cur.face = 'hurt';
  }

  /** Ease the tumble to the nearest full turn. */
  upright(rate) {
    const goal = round((this.spin + this.spinV * 3) / 360) * 360;
    this.spinV = lerp(this.spinV, (goal - this.spin) * rate, 0.5);
    this.spin += this.spinV;
    if (abs(goal - this.spin) < 0.6) { this.spin = 0; this.spinV = 0; }
  }

  /** The victim of a hit rattles while time stands still. */
  shake(i) {
    const hurt = i.hitstop > 0 && (i.state === ST.HURT || i.state === ST.TUMBLE);
    const power = hurt ? min(5.5, 1.4 + i.hitstop * 0.42) : 0;
    this.shakeX = power * (i.hitstop & 1 ? 1 : -1); this.shakeY = hurt && !i.grounded ? power * 0.35 * (i.hitstop & 2 ? 1 : -1) : 0;
  }

  // ── 5. Feet ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  placeFeet(i, dx, dy) {
    const { sel, footIn: o, next, body } = this, attack = sel.clip?.kind === 'attack', gait = sel.mode === 'gait';
    const upright = abs(wrapDeg(this.cur.v[CH.spin])) < 8;
    Object.assign(o, { x: i.x, y: i.y, dx, dy, face: i.face, vx: i.vx, grounded: i.grounded && upright, gx0: i.gx0, gx1: i.gx1, gdx: i.gdx, gdy: i.gdy, gait });
    o.tolerance = attack ? 9 : i.state === ST.HURT ? 16 : 13;
    // The rest of a gait swing absorbs where the foot really left the ground; elsewhere a few ticks have to do.
    o.fade = gait ? max(3, ((1 - this.step.duty) * this.step.stride * body.legK * 0.75) / max(2, abs(i.vx))) : attack ? 3 : 5;
    o.ahead[0] = o.ahead[1] = NaN;
    for (let s = 0; s < 2; s++) o.slides[s] = sel.mode === 'clip' && !!sel.clip?.contacts?.[s ? 'F' : 'N'];
    if (sel.mode === 'clip' && (attack || sel.clip?.kind === 'once')) {
      // Look ahead, so that a step lands when the pose needs it and not five ticks later.
      copyPose(this.base, next); sampleClip(sel.clip, this.timeAfter(i, 5), next, body);
      for (let s = 0; s < 2; s++) if (next.v[LEG[s].y] > -0.75) o.ahead[s] = (next.v[LEG[s].x] * (attack ? 1 : this.style.width) + next.v[CH.x]) * body.legK;
    }
    this.feet.update(this.cur, body, o);
  }

  /**
   * Weapons have a fixed length, bodies do not: a low cut drawn for the standard figure would end in the ground in the hands of a small one.
   * Raise the weapon until its tip clears the floor. Anything pointing steeply down is meant that way and stays as it is.
   * The crescent of the chain scythe is lifted as a whole; only the ground pound may drive it in.
   */
  clearFloor(weapon) {
    const geo = FLOOR_WEAPONS.has(weapon) ? WEAPON_GEO[weapon] : null, w = this.rig.b.weapon;
    if (abs(wrapDeg(this.cur.v[CH.spin])) > 8) return false;
    if (weapon === 'scythe') return this.sel.name !== 'gpound' && liftCrescent(this.cur.v, this.rig);
    if (!geo) return false;
    const a = wrapDeg(w.a), low = w.y + sin(a * PI / 180) * geo.tip;
    if (low <= 3) return false;
    const flat = Math.asin(clamp((3 - w.y) / geo.tip, -1, 1)) * 180 / PI, turn = wrapDeg((abs(a) < 90 ? flat : 180 - flat) - a);
    const share = 1 - ramp(abs(turn), 18, 40);
    if (share <= 0) return false;
    this.cur.v[CH.w] += turn * share;
    return true;
  }

  /** Elbows and knees do not change sides within a tick. In a strike they may: there the whole arm flies around. @returns {boolean} solve again */
  steady(anew) {
    const { sel } = this, calm = !anew && (sel.clip?.kind !== 'attack' || sel.t < 0.62 || sel.t > 2.25); let changed = false;
    for (const h of this.arms) changed = h.check(this.cur.v, this.rig, calm) || changed;
    for (const h of this.legs) changed = h.check(this.cur.v, this.rig, calm) || changed;
    return changed;
  }

  // ── 6. Follow-up ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Chains hang from the solved bones; trails sample the weapon between the last two poses. */
  follow(i, jumped) {
    const { rig, out, body } = this;
    for (const c of this.chains) {
      const s = c.spec, b = rig.b[s.bone], yaw = s.bone === 'hips' ? rig.hipYaw : rig.yaw;
      boneToFighter(rig, b, s.x * body.scale + (s.yaw ? sin(yaw * PI / 180) * s.yaw * body.scale : 0), s.y * body.scale, out);
      if (jumped) c.fresh = c.fresh || this.fresh;
      c.update(i.x + out.x * i.face, i.y + out.y, b.a, i.face, body.scale, i.wind * 1.6, i.tick);
    }
    const clip = this.sel.clip, list = clip?.trail ?? (i.weapon === 'unarmed' ? null : i.weapon === 'fists' ? BOTH_HANDS : WEAPON), on = !!list && clip?.kind === 'attack' && !this.fresh;
    for (let n = 0; n < 2; n++) {
      const trail = this.trails[n], source = on ? list[n] : undefined;
      trail.tick();
      if (!source) { trail.live = false; continue; }
      trail.source = source;
      for (let j = 1; j <= SUB; j++) {
        const u = j / SUB;
        mixPose(this.prev, this.cur, u, this.sub); solve(this.sub.v, body, i.weapon, this.subRig);
        const [from, to] = TRAIL_POINTS[source];
        rigPoint(this.subRig, body, from, out);
        const bx = out.x, by = out.y;
        rigPoint(this.subRig, body, to, out);
        const speed = (hypot(out.x - this.tip.x, out.y - this.tip.y) || 0) * SUB, fast = speed > TRAIL_SPEED && !(j === 1 && this.tipOf !== source);
        this.tip.x = out.x; this.tip.y = out.y; this.tipOf = source;
        if (fast) trail.push(lerp(this.px, this.x, u) + bx * i.face, lerp(this.py, this.y, u) + by, lerp(this.px, this.x, u) + out.x * i.face, lerp(this.py, this.y, u) + out.y, speed, 1 - u, !trail.live);
        trail.live = fast;
      }
    }
    if (!on) this.tipOf = '';
  }

  emitCues(i) {
    const { sel, last } = this, events = sel.clip?.events;
    for (let s = 0; s < 2; s++) if (this.feet.list[s].landed && i.grounded && !this.fresh && (sel.mode === 'gait' || abs(i.vx) > 1)) {
      const f = this.feet.list[s], c = this.cue(i, 'footstep', '', null);
      if (c) { c.x = f.x; c.y = f.y; c.foot = s ? 'F' : 'N'; c.speed = abs(i.vx); }
    }
    if (!events?.length) { this.cueT = -1; return; }
    const started = this.serial !== this.cueSerial, from = started ? -1 : this.cueT, to = sel.t, period = sel.clip.period;
    this.cueSerial = this.serial; this.cueT = to;
    for (const e of events) {
      const hit = period ? (Math.floor((to - e.t) / period) > Math.floor((from - e.t) / period) && to >= e.t) : e.t > from && e.t <= to + 1e-9;
      if (!hit) continue;
      const c = this.cue(i, e.cue, e.name, e.args);
      if (!c) continue;
      const at = e.args?.at;
      if (at) { rigPoint(this.rig, this.body, at, this.out); c.x = i.x + this.out.x * i.face; c.y = i.y + this.out.y; }
    }
    last.cue = to;
  }

  cue(i, cue, name, args) {
    const c = this.cuePool[this.cues.length];
    if (!c) return null;
    c.id = i.id; c.cue = cue; c.name = name; c.args = args; c.x = i.x; c.y = i.y; c.face = i.face; c.foot = args?.foot ?? ''; c.surface = i.surface; c.speed = hypot(i.vx, i.vy);
    this.cues.push(c);
    return c;
  }
}

const WEAPON = ['weapon'], BOTH_HANDS = ['handN', 'handF'], FLOOR_WEAPONS = new Set(['blade', 'hammer', 'lance']);
/** What a trail source samples: [base, tip]. */
const TRAIL_POINTS = { weapon: ['weaponBase', 'weaponTip'], handN: ['wristN', 'weaponTip'], handF: ['wristF', 'weaponTip2'], footN: ['ankleN', 'toeN'], footF: ['ankleF', 'toeF'] };
