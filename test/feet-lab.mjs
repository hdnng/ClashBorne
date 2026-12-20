// Random input for the feet: stop, walk and run in both directions, changing after 3 to 52 ticks, so that a new change often comes while the last one
// still blends. Sweeps with one change at a time do not find what goes wrong there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Animator } from '../src/anim/animator.js';
import { Puppet } from '../src/anim/drive.js';
import { contactDrift, measureFootSlide, soles, swapSides } from '../src/anim/footslide.js';
import { animInputFromFighter, makeAnimInput } from '../src/anim/input.js';
import { getCharacter } from '../src/data/characters.js';
import { IN, ST } from '../src/sim/constants.js';
import { Match } from '../src/sim/match.js';

/** The client's number: wu per tick that a planted foot may move. */
const LIMIT = 2, FAR = 1e7;

/** A small generator of its own, so that a seed stays the same walk for ever. */
function dice(seed) { let a = seed; return () => ((a = Math.imul(a, 1103515245) + 12345 >>> 0) / 4294967296); }

/** Walk at random and return the worst tick. `move(dir, walk)` plays one tick and returns the input of the animator. */
function wander(anim, seed, ticks, move) {
  const rnd = dice(seed), plan = []; let before = null, facing = 1, dir = 0, walk = true, left = 0, worst = { drift: 0, at: 'nowhere' }, planted = 0;
  for (let t = 0; t < ticks; t++) {
    if (left-- <= 0) { const r = rnd(); dir = r < 0.25 ? 0 : r < 0.62 ? 1 : -1; walk = rnd() < 0.5; left = 3 + Math.floor(rnd() * 50); plan.push(`tick ${t} ${dir ? `${walk ? 'walk' : 'run'} ${dir > 0 ? 'right' : 'left'}` : 'stop'}`); }
    anim.update(move(dir, walk));
    const now = soles(anim), turned = facing !== anim.face, was = before && (turned ? swapSides(before) : before); before = now; facing = anim.face;
    if (was) for (const s of ['N', 'F']) { const drift = contactDrift(now, was, s, turned); if (Number.isNaN(drift)) continue; planted++; if (drift > worst.drift) worst = { drift, at: `tick ${t}, ${s === 'N' ? 'near' : 'far'} foot, after ${plan.slice(-3).join(', ')}` }; }
  }
  return { ...worst, planted };
}

/** The real simulation on a floor without end. Holding a direction turns the walk into a run there. */
function inMatch(charId, weapon) {
  const m = new Match({ seed: 3, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, timeLimit: 0, weapons: false, gadgets: false, slots: [0, 1].map(team => ({ charId, weapon: team ? 'unarmed' : weapon, control: 'dummy', team })) });
  const [f, foe] = m.fighters, [floor] = m.stage.platforms, i = makeAnimInput();
  floor.x0 = -FAR; floor.x1 = FAR; m.stage.data = { ...m.stage.data, blast: { l: -FAR, r: FAR, t: -FAR, b: FAR } }; foe.out = true; foe.state = ST.KO;
  return dir => { m.step([dir > 0 ? IN.RIGHT : dir < 0 ? IN.LEFT : 0, 0]); return animInputFromFighter(m, f, i); };
}

/** Tests for some characters with all their weapons. One file per group keeps every file short. */
export function feetOnRandomWalks(chars, seeds = [7, 23, 37], ticks = 4000) {
  for (const charId of chars) for (const weapon of ['unarmed', ...getCharacter(charId).weapons]) test(`${charId}, ${weapon}: planted feet stay put on random walks`, () => {
    const ok = (r, how) => { assert.ok(r.drift < LIMIT, `${how}: ${r.drift.toFixed(2)} wu at ${r.at}`); assert.ok(r.planted > ticks * 0.6, `${how}: feet stand on the ground at all`); };
    for (const seed of seeds) { const p = new Puppet({ spd: getCharacter(charId).stats.spd, weapon }); ok(wander(new Animator({ charId }), seed, ticks, (dir, walk) => p.step({ dir, walk })), `puppet, seed ${seed}`); }
    for (const seed of seeds.slice(0, 1)) ok(wander(new Animator({ charId }), seed, ticks, inMatch(charId, weapon)), `match, seed ${seed}`);
  });
}

/** Every turn and stop, played at each moment of the cycle, with a stricter limit: one change at a time is the easy case. */
export function feetOnEveryMoment(chars) {
  for (const charId of chars) for (const weapon of getCharacter(charId).weapons.slice(0, 1)) test(`${charId}, ${weapon}: no foot slides, at whatever moment of the cycle it turns or stops`, () => {
    const { cases } = measureFootSlide({ charId, weapon, spd: getCharacter(charId).stats.spd });
    for (const [name, r] of Object.entries(cases)) { assert.ok(r.max < 1, `${name}: ${r.max.toFixed(2)} wu per tick, ${r.worstTick - r.worstAt} ticks after the change at tick ${r.worstAt}`); assert.ok(r.planted > 30, `${name}: feet stand on the ground at all`); }
  });
}
