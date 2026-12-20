// Plays strings of attacks in the real Match, the way a person would: every button as soon as the fighter is free again. Shared by the
// moves-<weapon> tests, which prove the strings that their move files promise.
import { IN, ST } from '../src/sim/constants.js';
import { Match } from '../src/sim/match.js';
import { getMove } from '../src/sim/moves.js';
import { CHARACTER_IDS } from '../src/data/characters.js';

const { LEFT, RIGHT, DOWN, UP, JUMP, LIGHT, HEAVY } = IN;
const PRESS = {
  nlight: LIGHT, slight: LIGHT | RIGHT, dlight: LIGHT | DOWN, nsig: HEAVY, ssig: HEAVY | RIGHT, dsig: HEAVY | DOWN,
  nair: LIGHT, sair: LIGHT | RIGHT, dair: LIGHT | DOWN, recovery: HEAVY | UP, gpound: HEAVY | DOWN,
};

/** Two fighters face to face on an empty stage, `gap` apart. @returns {{ m: Match, a: Object, b: Object, hits: Object[], run(bits?: number): void }} */
export function faceOff({ weapon, attacker = 'veyra', victim = 'veyra', gap = 60, damage = 0 }) {
  const m = new Match({
    stageId: 'observatory', countdown: false, weapons: false, gadgets: false, timeLimit: 0, stocks: 0, mode: 'training',
    slots: [{ charId: attacker, weapon }, { charId: victim, weapon: 'unarmed' }],
  });
  const [a, b] = m.fighters, hits = [];
  Object.assign(a, { x: 0, face: 1 }); Object.assign(b, { x: gap, face: -1, damage });
  return { m, a, b, hits, run(bits = 0) { m.step([bits, 0]); hits.push(...m.events.filter(e => e.type === 'HIT')); } };
}

/** Put a fighter in the air, `height` above the floor. */
export const lift = (f, height, vy = 0) => Object.assign(f, { y: f.y - height, vy, grounded: false, ground: -1, state: ST.AIR });

/**
 * Play a string. Each step is a slot, or '^slot' for "short hop first". Directions follow the victim. Stops at the first whiff.
 * @param {string[]} steps  For example ['dlight', '^sair']
 * @returns {Object[]} the HIT events
 */
export function playString(steps, setup) {
  const { a, b, hits, run } = faceOff(setup), toward = () => (b.x >= a.x ? RIGHT : LEFT);
  for (const [i, step] of steps.entries()) {
    const jumps = step[0] === '^', slot = jumps ? step.slice(1) : step, press = PRESS[slot];
    for (let t = 0; t < 90 && (a.move || a.lag > 0 || a.hitstop > 0); t++) run();
    if (hits.length < i) break;
    if (jumps) { run(JUMP | toward()); for (let t = 0; t < 9 && a.state !== ST.AIR; t++) run(toward()); }
    run(press & RIGHT ? (press & ~RIGHT) | toward() : press);
    for (let t = 0; t < 120 && a.move && hits.length <= i; t++) run(jumps ? toward() : 0);
  }
  return hits;
}

/** Did every step connect, with the victim never free in between? */
export const isTrue = (steps, hits) => hits.length >= steps.length && hits.every((e, i) => e.combo === i + 1 && e.trueCombo);

/**
 * Everybody against everybody. @returns {string[]} where the string fails, empty when it is guaranteed
 * @param {string[]} steps
 * @param {{ weapon: string, attackers: string[], gaps: number[], damages: number[] }} o
 */
export function holes(steps, { weapon, attackers, gaps, damages }) {
  const out = [];
  for (const attacker of attackers) for (const victim of CHARACTER_IDS) for (const gap of gaps) for (const damage of damages) {
    if (!isTrue(steps, playString(steps, { weapon, attacker, victim, gap, damage }))) out.push(`${steps.join(' > ')}: ${attacker} against ${victim}, ${gap} wu apart, at ${damage}%`);
  }
  return out;
}

/** Ticks between two swings of the same move: on the spot, walking after the victim, or (negative) dashing after it. */
const GAPS = [0, 2, 4, 6, -4, -6];

/**
 * How many times in a row the same ground move can truly connect, whatever the attacker does in between. Looks at every way of following the
 * victim, but keeps only a few of the ways that work after each hit.
 */
export function longestLoop(slot, setup, { limit = 6, keep = 5 } = {}) {
  const press = PRESS[slot];
  const connects = gaps => {
    const { a, b, hits, run } = faceOff(setup), toward = () => (b.x >= a.x ? RIGHT : LEFT), swing = () => run(press & RIGHT ? (press & ~RIGHT) | toward() : press);
    swing();
    for (const [i, gap] of gaps.entries()) {
      for (let t = 0; t < 90 && (a.move || a.hitstop > 0); t++) run();
      if (hits.length <= i) return false;
      if (gap < 0) run(toward() | IN.DASH);
      for (let t = 0; t < Math.abs(gap); t++) run(toward());
      swing();
    }
    for (let t = 0; t < 60 && a.move && hits.length <= gaps.length; t++) run();
    return hits.length > gaps.length && hits.every((e, i) => e.trueCombo && e.combo === i + 1);
  };
  let ways = connects([]) ? [[]] : [], length = ways.length;
  while (ways.length && length < limit) {
    const next = ways.flatMap(way => GAPS.map(gap => [...way, gap])).filter(connects), every = Math.ceil(next.length / keep);
    ways = next.filter((_, i) => i % every === 0);
    if (ways.length) length++;
  }
  return length;
}

/** Box around everything a move hurts on tick `k` of its active phase, facing right: [x0, y0, x1, y1]. */
export function boxAt(moveId, k) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const h of getMove(moveId).hits) {
    if (k < h.from || k >= h.to) continue;
    for (const [x0, y0, x1, y1, r] of h.ticks[Math.min(k - h.from, h.ticks.length - 1)] ?? []) {
      box[0] = Math.min(box[0], x0 - r, x1 - r); box[1] = Math.min(box[1], y0 - r, y1 - r); box[2] = Math.max(box[2], x0 + r, x1 + r); box[3] = Math.max(box[3], y0 + r, y1 + r);
    }
  }
  return box;
}

/** How high a recovery carries a fighter, in wu. */
export function riseOf(weapon, attacker) {
  const { a, run } = faceOff({ weapon, attacker, gap: 500 });
  lift(a, 300);
  const from = a.y; let top = from;
  run(HEAVY | UP);
  for (let t = 0; t < 60; t++) { run(); top = Math.min(top, a.y); }
  return from - top;
}
