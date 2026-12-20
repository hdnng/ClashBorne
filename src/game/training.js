// What training mode can do to a running match. No drawing and no buttons: src/ui/trainingPanel.js is the face of this.
// Fighter 0 is the player, fighter 1 the dummy. Changes happen between two ticks, so the simulation never sees half of one.
import { getCharacter } from '../data/characters.js';
import { reloadMoves } from '../data/moves/index.js';
import { PHASE, ST } from '../sim/constants.js';
import { cancelMove } from '../sim/combat.js';
import { EV } from '../sim/events.js';
import { refreshAirOptions, setState } from '../sim/fighter.js';
import { effectiveLengths, getMove } from '../sim/moves.js';
import { groundUnder } from '../sim/physics.js';

export const SPEEDS = Object.freeze([1, 0.5, 0.25]);

/**
 * @typedef {Object} MoveReadout   Frame data of the player's last move, DEX included
 * @property {string} id
 * @property {string} name
 * @property {number} startup
 * @property {number} active
 * @property {number} recovery       After a whiff
 * @property {number} recoveryHit    After a hit
 * @property {?number} advantage     Ticks the player is free before the victim (negative: after), or null until the move hits
 */
/**
 * @typedef {Object} StringReadout   The last string of hits, kept on display until the next one begins
 * @property {{ name: string, dmg: number, true: boolean }[]} hits   `true`: the victim could not act since the hit before
 * @property {number} dmg
 * @property {boolean} true          Every hit of it was guaranteed
 * @property {boolean} live          Still going
 */

export class TrainingTools {
  /** @param {import('./session.js').MatchSession} session */
  constructor(session) {
    this.session = session;
    /** @type {?MoveReadout} */
    this.move = null;
    /** @type {StringReadout} */
    this.string = { hits: [], dmg: 0, true: true, live: false };
    /** The dummy goes back to this damage whenever a string has ended. null = damage adds up as in a real match. */
    this.holdDamage = 0;
  }

  get match() { return this.session.match; }
  /** The dummy's controller: set `.behavior` and `.di` at any time. */
  get dummy() { return this.session.controllers[1]; }

  // ---------------------------------------------------------------------------------------------------------------- time

  /** 1, 0.5 or 0.25 */
  get speed() { return this.session.speed; }
  set speed(v) { this.session.speed = v; }
  get paused() { return this.session.paused; }
  set paused(on) { this.session.paused = on; }
  /** Advance exactly one tick while paused. */
  stepFrame() { this.paused = true; this.session.step(); }

  // ------------------------------------------------------------------------------------------------------------- fighters

  /** Everybody back to the starting marks, air options and cooldowns restored, stage cleared. Damage follows `holdDamage`. */
  reset() {
    const m = this.match, { spawns } = m.stage.data;
    if (m.phase !== PHASE.PLAY) return;
    m.items.length = 0;
    m.projectiles.length = 0;
    for (const f of m.fighters) {
      const at = spawns[f.id];
      cancelMove(f);
      refreshAirOptions(f);
      f.x = f.px = at.x; f.y = f.py = at.y; f.face = at.face;
      f.vx = f.vy = f.hitstop = f.hitstun = f.dodgeCd = f.chaseT = f.invuln = f.respawnT = f.koT = 0;
      f.ground = groundUnder(m, at.x, at.y); f.grounded = f.ground >= 0;
      f.combo.hits = 0;
      setState(f, ST.IDLE);
      f.damage = f.id === 1 ? this.holdDamage ?? 0 : 0;
    }
    this.session.camera.snap(m);
  }

  setDamage(id, value) { this.match.fighters[id].damage = value; if (id === 1 && this.holdDamage !== null) this.holdDamage = value; }

  /** Put a weapon in someone's hand. @param {string} weapon 'unarmed' or one of the fighter's two weapons */
  setWeapon(id, weapon) {
    const f = this.match.fighters[id];
    if (f.move) return false; // never swap in the middle of a swing
    f.weapon = weapon;
    if (weapon !== 'unarmed') f.lastWeapon = weapon;
    return true;
  }
  weaponsOf(id) { return ['unarmed', ...getCharacter(this.match.fighters[id].charId).weapons]; }

  /** Read the move files again without leaving the match. Resolves to a list of problems; with any, the old data stays. */
  async reloadMoves() {
    for (const f of this.match.fighters) if (f.move) { cancelMove(f); setState(f, f.grounded ? ST.IDLE : ST.AIR); }
    return reloadMoves();
  }

  // ------------------------------------------------------------------------------------------------------------- readouts

  handle(ev, m) {
    if (ev.type === EV.ATTACK && ev.id === 0) this.readMove(m, ev.moveId);
    else if (ev.type === EV.HIT && ev.attacker === 0 && ev.victim === 1) this.readHit(m, ev);
  }

  readMove(m, id) {
    const data = getMove(id), { dex } = getCharacter(m.fighters[0].charId).stats;
    const [startup, active, recovery] = effectiveLengths(data, dex, false);
    this.move = { id, name: data.name, startup, active, recovery, recoveryHit: effectiveLengths(data, dex, true)[2], advantage: null };
  }

  readHit(m, ev) {
    const { move } = m.fighters[0], s = ev.combo === 1 ? { hits: [], dmg: 0, true: true, live: true } : this.string;
    const trueCombo = ev.combo === 1 || ev.trueCombo;
    s.hits.push({ name: ev.moveId ? getMove(ev.moveId).name : ev.source, dmg: ev.dmg, true: trueCombo });
    s.dmg = ev.comboDmg; s.true &&= trueCombo; s.live = true;
    this.string = s;
    // Both sides are frozen now and thaw together, so hitstop cancels out.
    if (move && this.move?.id === move.id) this.move.advantage = ev.hitstun + 1 - (move.len[0] + move.len[1] + move.len[2] - move.t);
  }

  /** After every tick. */
  update(m) {
    const dummy = m.fighters[1];
    if (dummy.combo.hits > 0) return;
    this.string.live = false;
    if (this.holdDamage !== null && dummy.hitstun === 0) dummy.damage = this.holdDamage;
  }
}
