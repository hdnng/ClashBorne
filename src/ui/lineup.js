// Who fights: the slots of a match while they are being chosen. Rules and plain data without any drawing, so the tests run it in Node.
// Character select is the face of this; what comes out is the `slots` list of a MatchConfig (src/sim/state.js).
//
//   const line = new Lineup('ffa', savedSlots);
//   line.join('kb1')            a device takes a place and becomes a player; -1 when there is none
//   line.target(i)              the slot that player i works on: the own one, and after that, for the first player, those of the computer
//   line.steer(i, 1) · recolor(i, 1) · tune(i, 1) · swapTeam(i) · lock(i, random) · back(i) · leave(i)
//   line.ready · line.toSlots() · line.save()
//
// A slot: { kind, device, level, pick, color, team, locked }. kind: 'human' | 'bot' | 'dummy' | 'none' (an empty place, free-for-all only).
// Empty places always end up behind the fighters, because the match numbers its players without gaps.
import { CHARACTER_IDS } from '../data/characters.js';

export const RANDOM = 'random';
/** Order of the tiles. The wild card stands in the middle. */
export const ROSTER = Object.freeze([...CHARACTER_IDS.slice(0, 3), RANDOM, ...CHARACTER_IDS.slice(3)]);
export const COLORS = 4;
const LEVELS = 4;

/** What a mode asks for. `empty`: places may stay empty. */
export const MODES = Object.freeze({
  '1v1': { label: '1v1', places: 2 },
  ffa: { label: 'Free-for-all', places: 4, empty: true },
  '2v2': { label: '2v2', places: 4, teams: true },
  training: { label: 'Training', places: 2 },
});

/** The part of a MatchConfig that the mode select decides. Times are ticks. */
export const DEFAULT_RULES = Object.freeze({ mode: '1v1', stocks: 3, timeLimit: 6 * 3600, weapons: true, gadgets: true, friendlyFire: false });

/** Turn anything, a damaged save file for example, into valid rules. */
export function cleanRules(raw = {}) {
  const r = raw !== null && typeof raw === 'object' ? raw : {}, flag = k => (typeof r[k] === 'boolean' ? r[k] : DEFAULT_RULES[k]);
  return {
    mode: r.mode !== 'training' && Object.hasOwn(MODES, r.mode ?? '') ? r.mode : DEFAULT_RULES.mode,
    stocks: Number.isInteger(r.stocks) && r.stocks >= 1 && r.stocks <= 5 ? r.stocks : DEFAULT_RULES.stocks,
    timeLimit: Number.isInteger(r.timeLimit) && r.timeLimit >= 0 ? r.timeLimit : DEFAULT_RULES.timeLimit,
    weapons: flag('weapons'), gadgets: flag('gadgets'), friendlyFire: flag('friendlyFire'),
  };
}

const FIRST_PICKS = ['sorrel', 'veyra', 'tavi', 'maelis'];
const within = (v, n, fallback) => (Number.isInteger(v) && v >= 0 && v < n ? v : fallback);

export class Lineup {
  /**
   * @param {keyof typeof MODES} mode
   * @param {Object[]} [saved]  slots of an earlier lineup or of a MatchConfig. Anything invalid falls back to the defaults
   */
  constructor(mode, saved = []) {
    this.mode = mode;
    this.info = MODES[mode];
    const list = Array.isArray(saved) ? saved : [];
    const all = Array.from({ length: this.info.places }, (_, i) => this.makeSlot(i, list[i] ?? {}, list.length > 0));
    this.slots = [...all.filter(s => s.kind !== 'none'), ...all.filter(s => s.kind === 'none')];
    if (this.info.teams && this.slots.filter(s => s.team === 0).length !== 2) this.slots.forEach((s, i) => { s.team = i % 2; });
    for (const s of this.slots) this.settleColor(s);
  }

  makeSlot(i, raw, known) {
    const s = raw !== null && typeof raw === 'object' ? raw : {}, was = s.kind ?? s.control;
    const kind = this.mode === 'training' && i === 1 ? 'dummy' : this.info.empty && i > 1 && (was === 'none' || (known && was === undefined)) ? 'none' : 'bot';
    return {
      kind, rest: kind, device: '', level: within(s.level, LEVELS, 1), color: within(s.color, COLORS, 0), team: within(s.team, 2, i % 2), locked: false,
      pick: ROSTER.includes(s.pick ?? s.charId) ? s.pick ?? s.charId : FIRST_PICKS[i],
    };
  }

  // ---- reading -------------------------------------------------------------------------------------------------------

  /** Slot of the player on this device, or -1. */
  ownedBy(device) { return this.slots.findIndex(s => s.kind === 'human' && s.device === device); }
  /** The first player. Sets up the computer opponents and answers for the mouse. */
  get lead() { return this.slots.findIndex(s => s.kind === 'human'); }
  get fighters() { return this.slots.filter(s => s.kind !== 'none').length; }
  get ready() { return this.fighters >= 2 && this.slots.every(s => s.locked); }

  /** Number of this fighter in the match: empty places do not count. */
  place(i) { return this.slots.slice(0, i).filter(s => s.kind !== 'none').length; }
  /** From left to right, as on the HUD: team mates stand next to each other. */
  order() {
    const all = this.slots.map((_, i) => i);
    return this.info.teams ? all.sort((a, b) => this.slots[a].team - this.slots[b].team || a - b) : all;
  }

  /** The slot that player `i` works on now, or -1 when nothing is left to do. */
  target(i) {
    if (i < 0) return -1;
    if (!this.slots[i].locked) return i;
    return i === this.lead ? this.slots.findIndex(s => s.kind !== 'human' && !s.locked) : -1;
  }

  // ---- players -------------------------------------------------------------------------------------------------------

  /** A device takes the first place that no player has. @returns {number} its slot, or -1 */
  join(device) {
    if (this.ownedBy(device) >= 0) return -1;
    const i = this.slots.findIndex(s => s.kind === 'bot' || s.kind === 'none');
    if (i < 0) return -1;
    const s = this.slots[i];
    Object.assign(s, { kind: 'human', device, locked: false, rest: s.kind });
    this.settleColor(s);
    return i;
  }

  /** Put a player into a certain place, for example the one he had in the last match. */
  seat(i, device) { const s = this.slots[i]; Object.assign(s, { kind: 'human', device, locked: false, rest: s.kind }); }

  /** A player goes; the place becomes what it was before. */
  leave(i) { Object.assign(this.slots[i], { kind: this.slots[i].rest, device: '', locked: false }); }

  /** A gamepad was unplugged. The last player left takes the keyboard instead. @returns {number} the slot it had, or -1 */
  unplug(device) {
    const i = this.ownedBy(device);
    if (i < 0) return -1;
    if (this.slots.filter(s => s.kind === 'human').length === 1) this.slots[i].device = 'kb1'; else this.leave(i);
    return i;
  }

  // ---- choices -------------------------------------------------------------------------------------------------------

  steer(i, d) { const at = ROSTER.indexOf(this.slots[i].pick); this.choose(i, ROSTER[(at + d + ROSTER.length) % ROSTER.length]); }

  choose(i, pick) {
    const s = this.slots[i];
    if (s.locked || s.pick === pick) return false;
    s.pick = pick;
    this.settleColor(s);
    return true;
  }

  /** Next palette that nobody else with the same fighter wears. */
  recolor(i, d) {
    const s = this.slots[i], step = d < 0 ? COLORS - 1 : 1;
    if (s.locked || s.pick === RANDOM) return false;
    const before = s.color;
    do s.color = (s.color + step) % COLORS; while (s.color !== before && this.worn(s, s.color));
    return s.color !== before;
  }

  setColor(i, color) {
    const s = this.slots[i];
    if (s.locked || s.pick === RANDOM || s.color === color || this.worn(s, color)) return false;
    s.color = color;
    return true;
  }

  worn(slot, color) { return this.slots.some(o => o !== slot && o.kind !== 'none' && o.pick === slot.pick && o.color === color); }
  settleColor(s) { for (let n = 0; n < COLORS && s.pick !== RANDOM && this.worn(s, s.color); n++) s.color = (s.color + 1) % COLORS; }

  /** Computer slots: stronger or weaker, and in a free-for-all also nobody at all, as long as two fighters remain. */
  tune(i, d) {
    const s = this.slots[i];
    if (s.locked || (s.kind !== 'bot' && s.kind !== 'none')) return false;
    const mayGo = this.info.empty && (s.kind === 'none' || this.fighters > 2), steps = LEVELS + (mayGo ? 1 : 0); // step 0 is the empty place
    const at = s.kind === 'none' ? 0 : s.level + (mayGo ? 1 : 0), next = (at + d + steps) % steps;
    if (mayGo && next === 0) s.kind = 'none'; else { s.kind = 'bot'; s.level = next - (mayGo ? 1 : 0); }
    s.rest = s.kind;
    this.settleColor(s);
    return true;
  }

  /** 2v2: change sides with somebody over there, a computer player if possible. @returns {number} who came over, or -1 */
  swapTeam(i) {
    const s = this.slots[i], there = this.slots.map((o, k) => k).filter(k => this.slots[k].team !== s.team);
    if (!this.info.teams || s.locked) return -1;
    const j = there.find(k => this.slots[k].kind !== 'human') ?? there.find(k => !this.slots[k].locked) ?? -1;
    if (j >= 0) [s.team, this.slots[j].team] = [this.slots[j].team, s.team];
    return j;
  }

  /** 1v1 and free-for-all: a lone keyboard player may take the other half of the keyboard. */
  swapKeys(i) {
    const s = this.slots[i], other = s.device === 'kb1' ? 'kb2' : 'kb1';
    if (s.locked || !s.device.startsWith('kb') || this.ownedBy(other) >= 0) return false;
    s.device = other;
    return true;
  }

  // ---- being ready ---------------------------------------------------------------------------------------------------

  /**
   * Settle a slot. The wild card turns into a fighter, an empty place moves behind the others.
   * @param {number} i @param {() => number} random  0..1
   */
  lock(i, random = Math.random) {
    const s = this.slots[i];
    if (s.locked) return false;
    if (s.kind === 'none') {
      this.slots.push(...this.slots.splice(i, 1));
      for (const o of this.slots) if (o.kind === 'none') o.locked = true;
      return true;
    }
    if (s.pick === RANDOM) {
      const free = CHARACTER_IDS.filter(id => [...Array(COLORS).keys()].some(c => !this.slots.some(o => o !== s && o.pick === id && o.color === c)));
      s.pick = free[Math.floor(random() * free.length)];
      s.color = Math.floor(random() * COLORS);
      this.settleColor(s);
    }
    s.locked = true;
    return true;
  }

  /**
   * Player `i` takes the last step back: the first player opens the computer slots again, last one first, then the own.
   * @returns {number} the slot that is open again, or -1 when there was nothing to take back
   */
  back(i) {
    const own = this.slots[i];
    if (!own.locked) return -1;
    if (i === this.lead) {
      for (let k = this.slots.length - 1; k >= 0; k--) {
        const s = this.slots[k];
        if (s.kind === 'human' || !s.locked) continue;
        if (s.kind === 'none' && this.slots[k - 1]?.kind === 'none') { s.locked = false; continue; } // several empty places are one step
        s.locked = false;
        return k;
      }
    }
    own.locked = false;
    return i;
  }

  // ---- results -------------------------------------------------------------------------------------------------------

  /** @returns {import('../sim/state.js').SlotConfig[]}  Human slots also carry `device` */
  toSlots() {
    return this.slots.filter(s => s.kind !== 'none').map((s, i) => ({
      charId: s.pick, color: s.color, team: this.info.teams ? s.team : i, control: s.kind, level: s.level, ...(s.kind === 'human' ? { device: s.device } : {}),
    }));
  }

  /** What to remember for the next visit. Players come back by pressing a button, so their places are kept as computer slots. */
  save() { return this.slots.map(({ kind, rest, level, pick, color, team }) => ({ kind: kind === 'human' ? rest : kind, level, pick, color, team })); }
}
