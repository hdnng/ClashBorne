// Takes: recorded performances for the Animation Viewer. A take keeps every tick of a clip, a move or a small scene, so that it can be shown at
// any moment, in any direction and at any speed, exactly as the game would have drawn it.
//
// Attacks, dodges, jumps and hits are performed by a real Match, with its physics, frame data, motion keys and landings. Only loops and single
// poses that never occur alone in a match (a fall without an end, say) are played straight from the clip. No DOM: the tests record in Node.
//
//   const take = recordTake({ charId, weapon, entry, charge, chains });     entry: one line of catalogue.js, chains: the specs of the skin
//   take.frames[k]       everything about tick k. FighterView.show(frame) puts it on stage
//   take.at(t, out)      which frame to show at time t, and how far it has got
//   take.total           length in ticks. Not whole for gaits: one cycle takes 24.9 ticks, say
import { CHARACTERS, getCharacter } from '../data/characters.js';
import { T } from '../data/tuning.js';
import { activeHitShapes, applyHit, hurtShape, startMove } from '../sim/combat.js';
import { AIR_SLOTS, BODY, IN, ST } from '../sim/constants.js';
import { EV } from '../sim/events.js';
import { Match } from '../sim/match.js';
import { effectiveLengths, getMove, moveIdFor } from '../sim/moves.js';
import { Animator } from './animator.js';
import { FOOT_CHANNELS, NC, copyPose, isAngle, makePose, mixPose } from './channels.js';
import { clamp, lerp, smooth, wrapDeg } from './ease.js';
import { contactDrift, soles, swapSides } from './footslide.js';
import { animInputFromFighter, makeAnimInput } from './input.js';
import { getClip } from './library.js';
import { LEG, makeRig, rigPoint, solve } from './rig.js';
import { SUB } from './trail.js';

const { abs, ceil, floor, hypot, max, min, round, sin, PI } = Math;

/** Frame data of an attack that nobody has written down yet. */
const GUESS = Object.freeze([9, 4, 17]);
/** Ticks before a performance in which the fighter finds its stance, ticks after it, and how many of them flow into the first picture. */
const WARMUP = 40, SETTLE = 26, CLOSE = 12;
/** Longest performance of a move. The fall after a recovery takes about 90 ticks. */
const LONGEST = 400;
/** Air moves are thrown from a real jump, this many ticks after the button: near its top, or early when the move itself goes up. */
const AIR_AT = 17, RISER_AT = 9;

/** Feet that end a performance further than this from where they began it (wu) are worth another rehearsal, up to so many times. */
const NEAR = 0.5, REHEARSALS = 4;

const known = charId => CHARACTERS.some(c => c.id === charId);
const statsOf = charId => (known(charId) ? getCharacter(charId).stats : { str: T.stats.mid, dex: T.stats.mid, def: T.stats.mid, spd: T.stats.mid });

// ── One tick ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const PHASES = ['startup', 'active', 'recovery'];
/** What a fighter without a move is doing, in the words of the timeline. */
function activity(i) {
  if (i.hitstop > 0) return 'freeze';
  if (i.hitstun > 0) return 'hitstun';
  if (i.state === ST.AIR) return i.vy < -3 ? 'rise' : i.vy > 2 ? (i.fastFall ? 'dive' : 'fall') : 'top';
  return i.state;
}

const copyOf = pose => copyPose(pose, makePose());

/** Everything that is needed to draw a fighter between the tick before and this one, and what was going on. In a rehearsal nobody will look: no copies. */
function capture(a, i, { events = [], rehearsal = false, ...more } = {}) {
  const f = {
    prev: rehearsal ? null : copyOf(a.prev), cur: rehearsal ? null : copyOf(a.cur), px: a.px, py: a.py, x: a.x, y: a.y, face: a.face, hidden: a.hidden,
    shakeX: a.shakeX, shakeY: a.shakeY, eyeX: a.eyeX, eyeY: a.eyeY, blink: a.blink, breathT: a.breathT,
    chains: rehearsal ? null : a.chains.map(c => ({ x: c.x.slice(), y: c.y.slice(), px: c.px.slice(), py: c.py.slice() })),
    /** Samples of the weapon trail, newest first, as in trail.js. */
    trails: rehearsal ? null : a.trails.map(t => ({ source: t.source, list: t.n > 2 ? Array.from({ length: t.n }, (_, k) => ({ ...t.at(k) })) : [] })),
    tick: i.tick, weapon: i.weapon, gadget: i.gadget, invuln: i.invuln, charge: i.charging ? i.charge : 0, damage: i.damage, hitstop: i.hitstop, flash: 0, state: i.state,
    vx: i.vx, vy: i.vy, p: a.p, grounded: i.grounded,
    /** Near and far foot: is it planted, its height above the ground, and how far it moved over the ground while planted (NaN in the air). */
    feet: a.feet.list.map(q => ({ x: q.x, down: q.mode === 1, lift: 0, drift: NaN })),
    /** Phase of the move: 0 startup, 1 active, 2 recovery, -1 none, and the ticks spent in it. `lens`: lengths of the phases. */
    phase: -1, pt: 0, lens: null, charging: i.charging, part: activity(i),
    /** World space: capsules that hurt, the one that can be hurt, arrows and thrown things in the air. `live`: which hits of the move they belong to. */
    hits: [], hurt: null, arrows: [], items: [], live: [],
    /** Simulation events and animation cues of this tick, for sound and for the timeline. */
    events: [...events, ...a.cues.map(c => ({ ...c }))], ...more,
  };
  if (f.phase >= 0) f.part = f.charging ? 'charge' : PHASES[f.phase];
  return f;
}

export class Take {
  /** @param {'loop'|'once'|'gait'|'scene'|'move'} kind */
  constructor(kind) {
    this.kind = kind; this.frames = []; this.total = 0; this.clip = null;
    /** Repetitions in the recording, so that a short loop is not always the same one. One lap is total / laps ticks. */
    this.laps = 1;
    /** Tick on which the clip or the move begins. Before it: the stance, and for air moves the way up. */
    this.origin = 0;
    /** Frame data as this character gets it: [startup, active, recovery], and the recovery after a hit. `guessed`: nobody has written any yet. */
    this.move = null; this.lens = null; this.recoveryHit = 0; this.guessed = false;
    /** Way covered by the whole take, wu. `cut`: it does not lead back into its own beginning. `ground`: is there any? */
    this.dx = 0; this.dy = 0; this.cut = false; this.ground = true; this.wall = false;
    /** Blocks of the timeline: { id, from, to } in ticks. */
    this.parts = [];
    /** What the figure and its weapon cover, as [x0, y0, x1, y1]: over the ground, and seen from its feet. */
    this.box = null; this.local = null;
    /** Tracks of weapon tips, hands or feet: { name, near, pts: Float32Array [x0, y0, x1, y1] × SUB per tick }. */
    this.paths = [];
    /** Where each foot stood: { side: 0 near | 1 far, from, to, x0, x1 } */
    this.plants = [];
    /** Gaits: speed in wu per tick, one cycle as it was measured, and the largest movement of a planted foot over the ground within one tick, wu. */
    this.speed = 0; this.cycle = null; this.drift = 0;
  }

  get lap() { return this.total / this.laps; }

  /**
   * Frame i holds the way from tick i - 1 to tick i, so a moment in between belongs to the tick that comes, and a whole tick to itself: weapon, items
   * and hitboxes are then those of exactly that tick. Times before 0 and after `total` fall into earlier and later repetitions.
   */
  at(t, out) {
    const lap = floor(t / this.total), u = t - lap * this.total, i = min(this.frames.length - 1, ceil(u));
    out.i = i; out.alpha = clamp(u - (i - 1), 0, 1); out.lap = lap;
    return out;
  }
}

/**
 * Repeat a performance until it ends with the feet where they were when it began. Only then can it be shown over and over without a slide or a
 * jump: where a foot comes to rest depends a little on where it came from. Usually the second time fits.
 * @param {() => Object[]} perform
 * @param {Sim|Player} performer
 */
function rehearsed(perform, performer) {
  const gap = list => { const [f] = list, e = list.at(-1); return max(...f.feet.map((q, s) => abs(q.x - f.x - e.feet[s].x + e.x))); };
  let best = null;
  performer.rehearsal = true; perform(); performer.rehearsal = false;
  for (let n = 1; n < REHEARSALS; n++) {
    const frames = perform();
    if (!best || gap(frames) < gap(best)) best = frames;
    if (gap(best) < NEAR) break;
  }
  return best;
}

// ── Performers ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Not part of any performance. */
const SILENT = new Set([EV.MATCH_START, EV.COUNTDOWN, EV.WHIFF]);

const FAR = 1e6;

/** A match with one fighter on a floor without an end: rehearsals lead far away. The opponent has already left. */
class Sim {
  constructor(charId, weapon, anim) {
    const slot = { control: 'dummy', team: 0, charId: known(charId) ? charId : 'oriane', weapon }; // the mannequin borrows somebody with average legs
    this.m = new Match({ seed: 5, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, timeLimit: 0, weapons: false, gadgets: false, slots: [slot, { ...slot, weapon: 'unarmed', team: 1 }] });
    const { stage, fighters: [f, other] } = this.m, [floor] = stage.platforms;
    floor.x0 = -FAR; floor.x1 = FAR; stage.data = { ...stage.data, blast: { l: -FAR, r: FAR, t: -FAR, b: FAR } };
    other.out = true; other.state = ST.KO;
    f.x = f.px = 0; f.face = 1;
    this.f = f; this.i = makeAnimInput(); this.anim = anim; this.flash = 0; this.flinch = f.flinch; this.rehearsal = false;
  }

  /** Be hit from the front. @param {number} speed wu per tick  @param {number} angle seen from the attacker: 0 away from him, -90 up */
  hit(speed, angle) {
    const { f } = this;
    applyHit(this.m, { victim: f, attacker: null, hit: { dmg: 8, kb: speed, ks: 0, angle: 180 + angle, stun: 1 }, source: 'move', x: f.x + 18, y: f.y - 74, from: { x: f.x + 90, y: f.y - 70 }, face: -1 });
  }

  rest(ticks) { this.rehearsal = true; for (let k = 0; k < ticks; k++) this.step(0); this.rehearsal = false; }
  step(bits) {
    const { m, f, i, anim } = this;
    m.step([bits, 0]);
    animInputFromFighter(m, f, i);
    anim.update(i);
    this.flash = f.flinch !== this.flinch ? 1 : this.flash > 0.05 ? this.flash * 0.62 : 0; this.flinch = f.flinch;
    const mv = f.move, list = mv && mv.phase > 0 ? getMove(mv.id)[mv.phase === 2 ? 'landHits' : 'hits'] : [];
    return capture(anim, i, {
      flash: this.flash, phase: mv ? mv.phase : -1, pt: mv ? mv.pt : 0, lens: mv ? [...mv.len] : null, hits: activeHitShapes(m, f, []), hurt: hurtShape(f, []),
      live: list.flatMap((h, k) => (mv.pt >= h.from && mv.pt < h.to ? [k] : [])), arrows: m.projectiles.filter(p => !p.dead).map(p => ({ ...p })), items: m.items.filter(it => !it.dead).map(it => ({ ...it })),
      events: m.events.filter(e => !SILENT.has(e.type)).map(e => ({ ...e })), rehearsal: this.rehearsal,
    });
  }
}

/** A fighter who plays single clips on an empty floor, or falls past nothing. */
class Player {
  constructor(weapon, anim) {
    this.anim = anim; this.rehearsal = false;
    this.i = Object.assign(makeAnimInput(), { x: 0, y: 0, vx: 0, vy: 0, gdx: 0, gdy: 0, wind: 0, mt: 0, charge: 0, launchKb: 0, damage: 0, dodgeDx: 0, dodgeDy: 0, clipT: 0, weapon });
  }
  /** @param {string} clip @param {?[number, number]} [air] off the ground, with this velocity */
  play(clip, air = null) { Object.assign(this.i, { clip, clipT: 0, vx: air ? air[0] : 0, vy: air ? air[1] : 0, grounded: !air }); return this; }
  run(ticks) { this.rehearsal = true; for (let k = 0; k < ticks; k++) this.step(); this.rehearsal = false; return this; }
  step(more, dt = 1) {
    const { i, anim } = this;
    i.tick++; i.x += i.vx; i.y += i.vy; anim.update(i); i.clipT += dt;
    return capture(anim, i, { hurt: [i.x, i.y + BODY.HURT_Y0, i.x, i.y + BODY.HURT_Y1, BODY.HURT_R], rehearsal: this.rehearsal, ...more });
  }
}

/**
 * @param {Object} o
 * @param {string} o.charId
 * @param {string} o.weapon
 * @param {import('./catalogue.js').Entry} o.entry
 * @param {number} [o.charge]   Ticks a signature is held
 * @param {import('./chains.js').ChainSpec[]} [o.chains]
 * @param {number} [o.seed]
 * @returns {Take}
 */
export function recordTake({ charId, weapon, entry, charge = 0, chains = [], seed = 1 }) {
  const name = entry.clip ?? entry.id, o = { anim: new Animator({ charId, chains, seed }), charId, weapon, entry, name, clip: getClip(charId, weapon, name) };
  const move = entry.by === 'move' ? getMove(moveIdFor(charId, weapon, name)) : null;
  const take = move ? ofMove(o, move, charge) : entry.by === 'move' ? ofGuess(o) : entry.by === 'gait' ? ofGait(o) : typeof entry.by === 'function' ? ofScene(o) : ofClip(o);
  take.clip = o.clip; take.wall = !!entry.wall;
  finish(take, o);
  return take;
}

function ofClip({ anim, weapon, entry, name, clip }) {
  const p = new Player(weapon, anim), air = entry.air ?? null;
  if (clip.kind === 'loop' || clip.kind === 'hold') {
    const take = new Take('loop'), length = clip.frames || 60;
    take.laps = max(1, round(210 / length)); take.total = take.laps * length; take.ground = !air;
    p.play(name, air).run(60);
    for (let k = 0; k <= take.total; k++) take.frames.push(p.step({ part: 'clip' }));
    return take;
  }
  // Come from where this usually happens, and go back to it.
  const take = new Take('once'), still = air ? [0, 0] : null, before = entry.from ?? (air ? 'jumpRise' : 'idle'), after = air ? 'apex' : 'idle', rest = { part: air ? 'top' : 'idle' };
  take.total = 1 + clip.frames + SETTLE; take.origin = 1; take.ground = !air; take.cut = !!air || !!entry.from;
  const perform = () => {
    const frames = [p.step(rest)];
    p.play(name, air); for (let k = 0; k < clip.frames; k++) frames.push(p.step({ part: 'clip' }));
    p.play(after, still); for (let k = 0; k <= SETTLE; k++) frames.push(p.step(rest));
    return frames;
  };
  p.play(before, before === 'fall' ? [0, 0] : still).run(WARMUP);
  take.frames = take.cut ? perform() : rehearsed(perform, p);
  return take;
}

function ofGait({ anim, charId, weapon, name }) {
  const p = new Player(weapon, anim), take = new Take('gait'), n = statsOf(charId).spd - T.stats.mid, M = T.move;
  take.speed = name === 'run' ? M.run + M.runPer * n : M.walk + M.walkPer * n;
  p.play(name); p.i.vx = take.speed; p.run(80);
  let before; do { before = anim.p; p.step(); } while (anim.p >= before); // begin on the contact of the near foot
  const lap = anim.step.stride * anim.body.legK / take.speed;
  take.laps = max(2, round(190 / lap)); take.total = take.laps * lap;
  for (let k = 0; k <= ceil(take.total) + 1; k++) take.frames.push(p.step({ part: name }));
  return take;
}

/** An attack whose frame data does not exist yet: typical lengths, on the spot. */
function ofGuess({ anim, weapon, name }) {
  const p = new Player(weapon, anim), take = new Take('move'), lens = [...GUESS], air = AIR_SLOTS.includes(name) || name === 'flip' ? [0, 0] : null, rest = air ? 'apex' : 'idle', idle = { part: air ? 'top' : 'idle' };
  take.lens = lens; take.recoveryHit = lens[2]; take.guessed = true; take.ground = !air; take.origin = 1;
  const perform = () => {
    const frames = [p.step(idle)];
    p.play(name, air); p.i.mlen = [...lens];
    lens.forEach((length, phase) => { for (let pt = 0; pt < length; pt++) { p.i.clipT = p.i.mt = phase + pt / length; frames.push(p.step({ phase, pt, lens }, 0)); } });
    p.play(rest, air); for (let k = 0; k <= SETTLE; k++) frames.push(p.step(idle));
    return frames;
  };
  p.play(rest, air).run(WARMUP);
  take.frames = rehearsed(perform, p); take.total = take.frames.length - 1;
  return take;
}

function ofScene({ anim, charId, weapon, entry }) {
  const sim = new Sim(charId, weapon, anim), take = new Take('scene'), lead = entry.lead ?? 0;
  const ready = () => { sim.f.dodgeCd = sim.f.damage = 0; sim.f.weapon = weapon; sim.f.gadget = entry.gadget ?? ''; sim.m.items.length = 0; };
  const perform = () => { ready(); return Array.from({ length: entry.ticks + lead + 1 }, (_, t) => sim.step(entry.by(t, sim))).slice(lead); };
  ready(); sim.rest(WARMUP);
  take.cut = lead > 0 || !!entry.cut; // it begins in full motion, or ends with empty hands
  take.frames = take.cut ? perform() : rehearsed(perform, sim); take.total = entry.ticks;
  return take;
}

function ofMove({ anim, charId, weapon }, move, charge) {
  const sim = new Sim(charId, weapon, anim), { f, m } = sim, take = new Take('move'), { dex } = statsOf(charId), wait = move.air ? (move.slot === 'recovery' ? RISER_AT : AIR_AT) : 0;
  take.move = move; take.lens = effectiveLengths(move, dex); take.recoveryHit = effectiveLengths(move, dex, true)[2]; take.origin = 1 + wait;
  const perform = () => {
    const frames = [sim.step(0)];
    for (let k = 0; k < wait; k++) frames.push(sim.step(k < 12 ? IN.JUMP : 0));
    startMove(m, f, move.id);
    for (let k = 0, still = 0; k < LONGEST && still < SETTLE + (m.projectiles.length ? 14 : 0); k++) {
      const fr = sim.step(charge > 0 && f.move?.phase === 0 && f.move.charge < charge ? IN.HEAVY : 0), last = frames.at(-1);
      // The simulation frees the fighter on the last tick of the recovery, so that the next one can begin with something else. It still belongs to the move.
      if (fr.phase < 0 && last.phase === 2 && last.pt === last.lens[2] - 2) Object.assign(fr, { phase: 2, pt: last.pt + 1, lens: last.lens, part: 'recovery' });
      frames.push(fr);
      still = !f.move && f.grounded && f.state === ST.IDLE ? still + 1 : 0;
    }
    return frames;
  };
  sim.rest(WARMUP);
  take.frames = rehearsed(perform, sim); take.total = take.frames.length - 1;
  return take;
}

// ── Finishing ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const isFoot = new Uint8Array(NC);
for (const c of FOOT_CHANNELS) isFoot[c] = 1;

function finish(take, o) {
  const { frames } = take, [first] = frames, end = frames[min(frames.length - 1, round(take.total))];
  take.dx = take.kind === 'gait' ? take.speed * take.total : end.x - first.x; take.dy = end.y - first.y;
  if (!take.cut) close(take);
  for (let k = 0; k < ceil(take.total); k++) {
    const last = take.parts.at(-1), { part } = frames[k];
    if (last?.id === part) last.to = k + 1; else take.parts.push({ id: part, from: k, to: k + 1 });
  }
  measure(take, o.anim.body);
  if (take.kind === 'gait') take.cycle = measureCycle(take);
  take.paths = tracks(take, o.anim.body, leaders(take, o));
}

/**
 * Let the last ticks flow into the first picture, so that a repetition has no jump: breathing and cloth run on clocks of their own. The feet
 * usually stand where they began. One that does not is put there with a small step, because fading it over would make it slide.
 */
function close(take) {
  const { frames, total } = take, n = floor(total), [f0, f1] = frames, pose = makePose(), steps = take.ground ? LEG.map(leg => abs(frames[n].cur.v[leg.x] - f0.cur.v[leg.x]) > NEAR) : [];
  if (take.kind === 'gait') steps.length = 0; // the cycle itself puts them in place
  for (let k = max(1, n - CLOSE); k <= min(frames.length - 1, ceil(total)); k++) {
    // The state `v` ticks after the beginning, or a moment before it when the length is not a whole number of ticks.
    const f = frames[k], w = smooth((k - (n - CLOSE)) / CLOSE), v = clamp(k - total, -1, 1), early = v < 0, u = early ? 1 + v : v;
    mixPose(early ? f0.prev : f0.cur, early ? f0.cur : f1.cur, u, pose);
    for (let c = 0; c < NC; c++) if (!isFoot[c]) { const d = pose.v[c] - f.cur.v[c]; f.cur.v[c] += (isAngle[c] ? wrapDeg(d) : d) * w; }
    LEG.forEach((leg, s) => {
      if (!steps[s]) return;
      for (const c of [leg.x, leg.y, leg.r]) f.cur.v[c] = lerp(f.cur.v[c], pose.v[c], w);
      f.cur.v[leg.y] -= 5 * sin(PI * w); f.feet[s].down &&= w === 0 || w === 1;
    });
    f.chains.forEach((chain, j) => {
      const a = f0.chains[j], b = f1.chains[j];
      for (let q = 0; q < chain.x.length; q++) {
        const x = early ? lerp(a.px[q] - f0.px, a.x[q] - f0.x, u) : lerp(a.x[q] - f0.x, b.x[q] - f1.x, u), y = early ? lerp(a.py[q] - f0.py, a.y[q] - f0.y, u) : lerp(a.y[q] - f0.y, b.y[q] - f1.y, u);
        chain.x[q] = lerp(chain.x[q], f.x + x, w); chain.y[q] = lerp(chain.y[q], f.y + y, w);
      }
    });
    f.eyeX = lerp(f.eyeX, f0.eyeX, w); f.eyeY = lerp(f.eyeY, f0.eyeY, w);
    const next = frames[k + 1];
    if (next) { copyPose(f.cur, next.prev); next.chains.forEach((chain, j) => { chain.px.set(f.chains[j].x); chain.py.set(f.chains[j].y); }); }
  }
}

const OUTLINE = ['handN', 'handF', 'elbowN', 'elbowF', 'kneeN', 'kneeF', 'heelN', 'heelF', 'toeN', 'toeF'], SKULL = 26;

/** Feet and extent, from the bones of every tick. The drift is measured the way the audit does it (footslide.js), not taken from the foot system. */
function measure(take, body) {
  const view = { rig: makeRig(), body, x: 0, face: 1 }, q = { x: 0, y: 0 }, standing = [null, null]; let before = null;
  const grow = (box, x, y, r) => { box[0] = min(box[0], x - r); box[1] = min(box[1], y - r); box[2] = max(box[2], x + r); box[3] = max(box[3], y + r); };
  take.box = [1e9, 1e9, -1e9, -1e9]; take.local = [1e9, 1e9, -1e9, -1e9];
  take.frames.forEach((f, k) => {
    solve(f.cur.v, body, f.weapon, view.rig); view.x = f.x; view.face = f.face; f.hip = view.rig.b.hips.y;
    const now = soles(view), turned = before !== null && before.face !== f.face, was = turned ? swapSides(before.now) : before?.now;
    f.feet.forEach((foot, s) => {
      const side = s ? 'F' : 'N', heel = now[`heel${side}`], ball = now[`ball${side}`], run = standing[s];
      foot.lift = max(0, -max(heel.y, ball.y)); foot.ahead = (now[`sole${side}`].x - f.x) * f.face;
      if (was) { foot.drift = contactDrift(now, was, side, turned); if (foot.drift > take.drift) take.drift = foot.drift; }
      if (!foot.down) standing[s] = null;
      else if (run && abs(run.x - foot.x) < 0.5 && !turned) { run.to = k; if (heel.y > -1 && ball.y > -1) { run.x0 = heel.x; run.x1 = now[`toe${side}`].x; } } else take.plants.push(standing[s] = { side: s, x: foot.x, from: k, to: k, x0: heel.x, x1: now[`toe${side}`].x });
    });
    before = { now, face: f.face };
    const reach = (name, r) => { rigPoint(view.rig, body, name, q); grow(take.local, q.x * f.face, q.y, r); grow(take.box, f.x + q.x * f.face, f.y + q.y, r); };
    reach('head', SKULL * body.scale); f.top = f.y + q.y - SKULL * body.scale; f.low = f.y + q.y + SKULL * body.scale; // highest and lowest point of the body; in a somersault the feet are on top
    for (const name of OUTLINE) { reach(name, 7); if (!/^(hand|elbow)/.test(name)) { f.top = min(f.top, f.y + q.y - 7); f.low = max(f.low, f.y + q.y + 7); } }
    if (f.weapon !== 'unarmed') { reach('weaponBase', 8); reach('weaponTip', 8); }
    for (const c of f.chains) for (let i = 0; i < c.x.length; i++) { grow(take.local, c.x[i] - f.x, c.y[i] - f.y, 4); grow(take.box, c.x[i], c.y[i], 4); } // ears, scarves, tails
  });
}

/** Points per cycle in the measured curves. */
const CURVE = 120;
/**
 * One cycle of a gait, sorted by phase and sampled evenly: what the legs really did. `poses`: where in the first step the four classic poses lie.
 */
function measureCycle(take) {
  const list = take.frames.slice(0, ceil(take.total)).sort((a, b) => a.p - b.p), first = list[0], last = list.at(-1);
  const row = [[last.p - 1, last], ...list.map(f => [f.p, f]), [first.p + 1, first]];
  const curve = pick => { let i = 1; return Float32Array.from({ length: CURVE + 1 }, (_, n) => { const p = n / CURVE; while (row[i][0] < p && i < row.length - 1) i++; const [p0, a] = row[i - 1], [p1, b] = row[i]; return lerp(pick(a), pick(b), clamp((p - p0) / (p1 - p0 || 1), 0, 1)); }); };
  const hip = curve(f => f.hip), gap = curve(f => f.feet[0].ahead - f.feet[1].ahead), half = CURVE / 2;
  const extreme = (from, to, sign) => { let best = from; for (let n = from; n <= to; n++) if (sign * hip[n] > sign * hip[best]) best = n; return best / CURVE; };
  let passing = 0.25; for (let n = 1; n < half; n++) if (gap[n - 1] > 0 && gap[n] <= 0) { passing = (n - gap[n] / (gap[n] - gap[n - 1])) / CURVE; break; }
  // Laps begin a fraction of a tick apart, which gives the curves small steps. An average over one tick takes them out.
  const wide = round(CURVE / take.lap / 2), calm = c => c.map((_, n) => { let sum = 0; for (let d = -wide; d <= wide; d++) sum += c[(n + d + CURVE) % CURVE]; return sum / (2 * wide + 1); });
  const drift = s => curve(f => f.feet[s].drift || 0), duty = s => list.filter(f => f.feet[s].down).length / list.length;
  return {
    poses: { contact: 0, down: extreme(0, round(half * 0.45), 1), passing, up: extreme(round(half * 0.4), half, -1) },
    duty: (duty(0) + duty(1)) / 2, lift: [calm(curve(f => f.feet[0].lift)), calm(curve(f => f.feet[1].lift))], drift: [drift(0), drift(1)],
  };
}

// ── What leads the motion ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const SOURCES = { weapon: ['weaponBase', 'weaponTip'], handN: ['wristN', 'handN'], handF: ['wristF', 'handF'], footN: ['ankleN', 'toeN'], footF: ['ankleF', 'toeF'], ballN: ['ballN', 'ballN'], ballF: ['ballF', 'ballF'], center: ['center', 'center'] };

/** Whose path is worth looking at. */
function leaders(take, { weapon, entry, clip, anim }) {
  if (take.kind === 'gait') return ['ballN', 'ballF'];
  if (take.kind === 'scene') return ['center'];
  if (entry.air && take.kind === 'loop') return [];
  if (take.kind === 'move' && clip?.trail) return [].concat(clip.trail);
  if (weapon === 'fists') return ['handN', 'handF'];
  return [weapon !== 'unarmed' ? 'weapon' : take.kind === 'move' ? striker(take, anim.body) : 'handN'];
}

const pose = makePose(), rig = makeRig(), a = { x: 0, y: 0 }, b = { x: 0, y: 0 };
function tracks(take, body, names) {
  const out = names.map(name => ({ name, near: !name.endsWith('F'), ends: SOURCES[name] ?? SOURCES.weapon, pts: new Float32Array(take.frames.length * SUB * 4) }));
  if (names.length) take.frames.forEach((f, k) => {
    for (let j = 0; j < SUB; j++) {
      const u = (j + 1) / SUB, at = (k * SUB + j) * 4, x = lerp(f.px, f.x, u), y = lerp(f.py, f.y, u);
      mixPose(f.prev, f.cur, u, pose); solve(pose.v, body, f.weapon, rig);
      for (const { ends: [from, to], pts } of out) { rigPoint(rig, body, from, a); rigPoint(rig, body, to, b); pts[at] = x + a.x * f.face; pts[at + 1] = y + a.y; pts[at + 2] = x + b.x * f.face; pts[at + 3] = y + b.y; }
    }
  });
  return out;
}

/** The hand or foot that travels furthest around the body on the way into the strike: that is the one that hits. */
function striker(take, body) {
  let best = 'handN', most = -1; const tip = k => (k * SUB + SUB - 1) * 4 + 2;
  for (const { name, pts } of tracks(take, body, ['handN', 'handF', 'footN', 'footF'])) {
    let way = 0;
    take.frames.forEach((f, k) => {
      if (k === 0 || f.phase < 0 || f.phase > 1 || (f.phase === 0 && f.pt < 2)) return;
      const g = take.frames[k - 1], p = tip(k), q = tip(k - 1);
      way += hypot(pts[p] - f.x - pts[q] + g.x, pts[p + 1] - f.y - pts[q + 1] + g.y);
    });
    if (way > most) { most = way; best = name; }
  }
  return best;
}
