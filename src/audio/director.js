// Reads the fight and decides what it sounds like. Turns simulation events and animation cues into play(), duck() and
// intensity() calls on the engine. Pure logic, so it can be tested with a fake engine in Node.
import { EV } from '../sim/events.js';
import { PHASE } from '../sim/constants.js';
import { T } from '../data/tuning.js';
import * as lantern from '../data/stages/lantern.js';
import { STRIKERS, SURFACES, SFX_IDS } from './ids.js';

const KNOWN = new Set(SFX_IDS);
const HEAVY = new Set(['nsig', 'ssig', 'dsig', 'recovery', 'gpound']);
/** `bridge.build` locks this many ticks after it starts, and the lock must fall on the tick on which the bridge is solid. */
const BUILD_TICKS = 152;
/** Clips and simulation events may both ask for a swing or a landing. Within this many ticks it is the same one, and the first counts. */
const ECHO_TICKS = 6;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const striker = w => (STRIKERS.includes(w) ? w : 'unarmed');
const floor = s => (SURFACES.includes(s) ? s : 'stone');

/**
 * What each signature is made of (DESIGN 10): heard on the first active tick, unless the clip raises a `sig.*` cue of its own at a
 * better moment.
 */
const SIGNATURE = {
  'brannoc.hammer.nsig': 'fire', 'brannoc.hammer.ssig': 'stone', 'brannoc.hammer.dsig': 'steam',
  'brannoc.fists.nsig': 'steam', 'brannoc.fists.ssig': 'fire', 'brannoc.fists.dsig': 'stone',
  'sorrel.bow.nsig': 'paper', 'sorrel.bow.ssig': 'wind', 'sorrel.bow.dsig': 'paper',
  'sorrel.blade.nsig': 'wind', 'sorrel.blade.ssig': 'wind', 'sorrel.blade.dsig': 'paper',
  'maelis.scythe.nsig': 'spirit', 'maelis.scythe.ssig': 'bell', 'maelis.scythe.dsig': 'spirit',
  'maelis.lance.nsig': 'spirit', 'maelis.lance.ssig': 'spirit', 'maelis.lance.dsig': 'bell',
  'veyra.blade.nsig': 'sun', 'veyra.blade.ssig': 'sun', 'veyra.blade.dsig': 'sun',
  'veyra.hammer.nsig': 'sun', 'veyra.hammer.ssig': 'wind', 'veyra.hammer.dsig': 'stone',
  'tavi.fists.nsig': 'thunder', 'tavi.fists.ssig': 'thunder', 'tavi.fists.dsig': 'thunder',
  'tavi.scythe.nsig': 'wind', 'tavi.scythe.ssig': 'thunder', 'tavi.scythe.dsig': 'wind',
  'oriane.lance.nsig': 'water', 'oriane.lance.ssig': 'water', 'oriane.lance.dsig': 'water',
  'oriane.bow.nsig': 'fire', 'oriane.bow.ssig': 'wind', 'oriane.bow.dsig': 'water',
};

export class Director {
  /** @param {{ play: Function, duck: Function, intensity: Function }} engine  `play` may return a voice with `stop(fade)` */
  constructor(engine) {
    this.engine = engine;
    this.authored = new Set();  // signatures whose clips bring their own element; worth remembering between matches
    this.reset();
  }

  reset() {
    this.tick = NaN;            // of the match, NaN while there is none
    this.said = { event: new Map(), cue: new Map() }; // 'fighter sound' -> tick
    this.charges = new Map();   // fighter -> voice of the charge that is building up
    this.fuses = new Map();     // bomb uid -> ticks heard so far
    this.moves = new Map();     // fighter -> { id, cued, auto }: the attack that is running and who brought its element
    this.rebuild = null;        // { m, tick, x }: when to start pulling the bridge up
  }

  /** Play a sound that belongs to a fighter, unless the other source (`event` or `cue`) has just asked for it. */
  _say(who, id, opts, source = 'event') {
    const key = `${who} ${id.replace('.heavy', '')}`, other = this.said[source === 'event' ? 'cue' : 'event'].get(key);
    if (this.tick - other < ECHO_TICKS) return null;
    this.said[source].set(key, this.tick);
    return this.engine.play(id, opts);
  }

  /** Called by the engine's clock about 20 times a second. Follows match time, so a paused game stays silent. */
  update() {
    const r = this.rebuild;
    if (r && r.m.tick >= r.tick) { this.rebuild = null; this.engine.play('bridge.build', { x: r.x }); }
  }

  _release(id) {
    const v = this.charges.get(id);
    if (v) { v.stop(0.05); this.charges.delete(id); }
  }

  /** @param {Object} ev  Simulation event or CUE  @param {Object|null} m  The match, read-only */
  handle(ev, m) {
    const e = this.engine, x = ev.x, say = (id, o) => this._say(ev.id, id, { x, ...o });
    this.tick = m?.tick ?? NaN;
    switch (ev.type) {
      case EV.MATCH_START:
        this.reset();
        e.intensity(m?.config?.stocks === 1);
        break;
      case EV.COUNTDOWN: e.play(ev.n > 0 ? 'count' : 'go'); break;

      // ---- moving
      case EV.JUMP: say(ev.kind === 'air' ? 'jump.air' : ev.kind === 'wall' ? 'jump.wall' : 'jump'); break;
      case EV.LAND: {
        const { hardLandSpeed, maxFall } = T.move, hard = ev.speed >= hardLandSpeed;
        if (!hard && !(ev.speed > 3)) break; // stepping off a kerb
        say(hard ? 'land.hard' : 'land.soft', { vol: hard ? 1 : 0.5 + 0.5 * clamp(ev.speed / maxFall, 0, 1) });
        e.play(`step.${floor(ev.surface)}`, { x, vol: hard ? 2 : 1.4, rate: hard ? 0.8 : 0.92 });
        break;
      }
      case EV.BOUNCE: { // speed runs from about 8 to 50
        const force = clamp((ev.speed - 8) / 42, 0, 1);
        e.play('bounce', { x, vol: 0.6 + 0.8 * force, rate: 1.12 - 0.34 * force });
        e.play(`step.${floor(ev.surface)}`, { x, vol: 2 + 2.5 * force, rate: 0.74 - 0.14 * force });
        break;
      }
      case EV.DASH: say('dash'); break;
      case EV.SKID: say('skid', { rate: ev.surface === 'metal' ? 1.18 : ev.surface === 'wood' ? 0.86 : 1 }); break;
      case EV.FASTFALL: say('fastfall'); break;
      case EV.WALL_CLING: say('cling'); break;
      case EV.DODGE:
        if (ev.kind === 'chase') say('dodge.chase');
        else say('dodge', { vol: ev.kind === 'spot' ? 0.75 : 1, rate: ev.kind === 'spot' ? 0.86 : 1 });
        break;
      case EV.GRAVITY_CANCEL: say('dodge.chase', { vol: 0.5, rate: 0.8 }); break;

      // ---- fighting
      case EV.ATTACK: this.moves.set(ev.id, { id: ev.moveId, cued: false, auto: '' }); break;
      case EV.CHARGE:
        if (ev.stage === 'full') e.play('charge.full', { x });
        else { this._release(ev.id); const v = e.play('charge.start', { x }); if (v) this.charges.set(ev.id, v); }
        break;
      case EV.SWING: this._swing(ev); break;
      case EV.PROJECTILE: e.play('arrow.shoot', { x }); break;
      case EV.PROJECTILE_END: if (ev.reason === 'wall') e.play('arrow.hit', { x, vol: 0.8 }); break;
      case EV.HIT: this._hit(ev); break;

      // ---- things
      case EV.PICKUP: e.play(ev.caught ? 'catch' : 'pickup', { x, vol: ev.kind === 'gadget' ? 0.8 : 1 }); break;
      case EV.THROW: say('throw', { rate: ev.kind === 'gadget' ? 1.15 : 1 }); break;
      case EV.ITEM_SPAWN: e.play('pickup', { x, vol: 0.35, rate: 0.75 }); break; // the same chime a fourth lower, far away: look up
      case EV.ITEM_LAND: e.play('drop', { x, vol: 0.8 }); break;
      case EV.GADGET: this._gadget(ev); break;

      // ---- losing
      case EV.KO: this._ko(ev, m); break;
      case EV.STOCK_LOST: if (ev.stocksLeft === 1) e.intensity(true); break;
      case EV.RESPAWN: e.play('respawn', { x }); break;
      case EV.MATCH_END: e.duck(0.7, 2600); break;

      case EV.STAGE: this._stage(ev, m); break;
      case EV.CUE: this._cue(ev); break;
      default: break;
    }
  }

  _swing(ev) {
    this._release(ev.id);
    this._say(ev.id, `swing.${striker(ev.weapon)}${HEAVY.has(ev.slot) ? '.heavy' : ''}`, { x: ev.x });
    const move = this.moves.get(ev.id), element = SIGNATURE[ev.moveId];
    if (!element || !move || move.cued || move.auto || this.authored.has(ev.moveId)) return;
    move.auto = `sig.${element}`;
    this.engine.play(move.auto, { x: ev.x });
  }

  _hit(ev) {
    const e = this.engine, x = ev.x, s = clamp(ev.strength ?? 1, 0, 3), level = Math.max(1, s);
    this._release(ev.victim);
    // Within a level, damage still counts: up to 4 dB louder and two semitones deeper.
    const heavy = clamp(((ev.dmg ?? 10) - 5) / 20, 0, 1);
    let vol = (s === 0 ? 0.75 : 1) * (0.82 + 0.45 * heavy);
    const rate = (s === 0 ? 1.1 : 1.04) - 0.12 * heavy;
    if (ev.source === 'projectile') e.play('arrow.hit', { x });
    if (ev.source === 'gadget') {
      if (ev.weapon === 'orb') e.play('orb.bounce', { x }); else vol *= 0.6; // the bomb and the jaws already speak for themselves
    }
    e.play(`hit.${ev.source === 'gadget' ? 'unarmed' : striker(ev.weapon)}.${level}`, { x, vol, rate });
    if (s === 3) e.duck(0.35, 140);
    // When the freeze ends, the victim leaves: a low rush of air that says how far.
    if (s >= 2) e.play('swing.hammer', { x, vol: s === 3 ? 1.5 : 1, rate: 1.1, delay: (ev.hitstop ?? 8) / 60 });
  }

  _gadget(ev) {
    const e = this.engine, x = ev.x;
    if (ev.what === 'bomb') {
      if (ev.phase === 'stick') e.play('bomb.stick', { x });
      else if (ev.phase === 'tick') { // nerves: every tick a little higher and louder
        const n = (this.fuses.get(ev.uid) ?? 0) + 1;
        this.fuses.set(ev.uid, n);
        e.play('bomb.tick', { x, rate: 1 + 0.06 * n, vol: 1 + 0.08 * n });
      } else if (ev.phase === 'explode') { this.fuses.delete(ev.uid); e.play('bomb.boom', { x }); e.duck(0.4, 260); }
    } else if (ev.what === 'mine') {
      if (ev.phase === 'stick') e.play('drop', { x, vol: 0.8, rate: 1.2 });
      else if (ev.phase === 'arm') e.play('mine.arm', { x });
      else if (ev.phase === 'trigger') e.play('mine.snap', { x, delay: Math.max(0, (T.items.mineDelay - 8) / 60) }); // the sound bites after 8 ticks
    }
    if (ev.phase === 'bounce') e.play('orb.bounce', { x });
  }

  _ko(ev, m) {
    const e = this.engine, final = m ? m.phase === PHASE.FINISH || m.phase === PHASE.OVER : !!ev.last;
    this._release(ev.id);
    if (final) { e.duck(0.95, 2300); e.play('ko.final', { x: ev.x }); } else { e.duck(0.8, 750); e.play('ko', { x: ev.x }); }
  }

  _stage(ev, m) {
    const e = this.engine, x = ev.x;
    if (ev.name === 'gust') {
      if (ev.phase !== 'end') e.play(ev.phase === 'warn' ? 'gust.warn' : 'gust', { x });
    } else if (ev.phase === 'warn') e.play('bridge.crack', { x });
    else if (ev.phase === 'start') {
      e.play('bridge.fall', { x });
      e.duck(0.3, 500);
      if (m) this.rebuild = { m, tick: m.tick + (lantern.BRIDGE?.down ?? 540) - BUILD_TICKS, x };
    } else if (this.rebuild || !m) { this.rebuild = null; e.play('bridge.build', { x }); } // solid before we expected it
  }

  _cue(ev) {
    const x = ev.x;
    if (ev.cue === 'footstep') {
      const pace = clamp((ev.speed ?? 6) / 9, 0.3, 1.2); // a run comes down harder than a walk
      this.engine.play(`step.${floor(ev.surface)}`, { x, vol: 0.45 + 0.6 * pace, rate: ev.foot === 'F' || ev.foot === 'footF' ? 0.95 : 1.03 });
    } else if (ev.cue === 'sfx') {
      const id = ev.name ?? ev.args?.name ?? ev.args, opt = ev.args && typeof ev.args === 'object' ? ev.args : {};
      if (!KNOWN.has(id)) return;
      const move = this.moves.get(ev.id);
      if (move && id.startsWith('sig.')) {
        this.authored.add(move.id);                       // from now on the clip decides
        if (move.auto === id) { move.auto = '-'; return; } // this time it was heard on the first active tick already
        move.cued = true;
      }
      this._say(ev.id, id, { x, vol: opt.vol, rate: opt.rate }, 'cue');
    }
  }
}
