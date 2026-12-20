// Chain scythe: the strings that src/data/moves/scythe.js promises, what keeps the pulls from repeating forever, and what each move is for.
// Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASIC_SLOTS, IN } from '../src/sim/constants.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { CH } from '../src/anim/channels.js';
import { wrapDeg } from '../src/anim/ease.js';
import { lintClip } from '../src/anim/lint.js';
import { poseAt } from '../src/anim/poseAt.js';
import { validateMoves } from '../src/data/moves/index.js';
import { getMove } from '../src/sim/moves.js';
import { faceOff, holes, isTrue, lift, longestLoop, playString, riseOf } from './moves-lab.mjs';

const weapon = 'scythe', attackers = ['maelis', 'tavi'], damages = [0, 20, 40, 55, 70];
/** Pairings in which a string is a true one. @returns {string[]} */
const trueOnes = (steps, gaps, damage) => attackers.flatMap(attacker => CHARACTER_IDS.flatMap(victim => gaps.flatMap(gap =>
  (isTrue(steps, playString(steps, { weapon, attacker, victim, gap, damage })) ? [`${steps.join(' > ')}: ${attacker} against ${victim}, ${gap} wu apart, at ${damage}%`] : []))));

describe('scythe strings', () => {
  test('down light, jump, side air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^sair'], { weapon, attackers, damages, gaps: [45, 75, 105] }), []);
  });
  test('down light, jump, neutral air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^nair'], { weapon, attackers, damages, gaps: [45, 75, 105] }), []);
  });
  test('side light, neutral light: true from 0 to 70%, wherever the crescent has caught somebody', () => {
    assert.deepEqual(holes(['slight', 'nlight'], { weapon, attackers, damages, gaps: [70, 110, 150, 195] }), []);
  });
});

describe('scythe pulls do not go round in circles', () => {
  test('no button loops: the same one again and again ends after three hits at most', () => {
    for (const attacker of attackers) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const gap of [50, 140]) for (const damage of [0, 90]) {
      const n = longestLoop(slot, { weapon, attacker, victim, gap, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim}, ${gap} wu apart, at ${damage}%`);
    }
  });
  test('the pull never sets up the launcher, or the two would repeat forever', () => {
    for (const damage of [0, 70, 140]) assert.deepEqual(trueOnes(['slight', 'dlight'], [70, 110, 150, 195], damage), []);
  });
  test('no string of three buttons can be started over: after launcher and pull there is one flick, then it is over', () => {
    for (const steps of [['dlight', 'slight', 'dlight'], ['dlight', 'slight', 'nlight', 'nlight'], ['dlight', 'slight', 'nlight', 'slight'], ['slight', 'nlight', 'slight'], ['slight', 'nlight', 'dlight']]) {
      for (const damage of [0, 70, 140]) assert.deepEqual(trueOnes(steps, [60, 100, 150], damage), []);
    }
  });
});

describe('scythe moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('scythe.')), []);
    const said = BASIC_SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`));
    assert.deepEqual(said, []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date: 8/);
  });

  test('air moves end exactly where the hold in the air begins', () => {
    const home = poseAt({ weapon, clip: 'holdAir', t: 0 }).channels;
    for (const slot of ['nair', 'sair', 'dair', 'recovery']) {
      const end = poseAt({ weapon, clip: slot, t: 3 }).channels;
      for (const name of ['aN', 'w', 'cA', 'cR']) assert.ok(Math.abs(wrapDeg(end[CH[name]] - home[CH[name]])) < 1, `${slot}: ${name} ends at ${end[CH[name]]}, held at ${home[CH[name]]}`);
      for (const name of ['eN', 'cL', 'wO']) assert.ok(Math.abs(end[CH[name]] - home[CH[name]]) < 0.5, `${slot}: ${name}`);
    }
  });

  test('the hand leads: while it is in front, the crescent still hangs behind', () => {
    for (const [clip, t] of [['nlight', 0.9], ['slight', 0.92], ['sair', 0.88]]) {
      const { handN, link } = poseAt({ weapon, clip, t }).points;
      assert.ok(handN.x > 5 && link.x < -20, `${clip}: hand at ${handN.x.toFixed(0)}, crescent at ${link.x.toFixed(0)}`);
    }
  });

  test('side light drags people in, from in front and from far away', () => {
    for (const gap of [80, 120, 200]) {
      const { b, hits, run } = faceOff({ weapon, gap });
      run(IN.LIGHT | IN.RIGHT);
      for (let t = 0; t < 45; t++) run();
      assert.equal(hits.length, 1);
      assert.ok(b.x < gap - 25 && b.x > -25, `from ${gap} to ${b.x.toFixed(0)}`);
    }
  });

  test('neutral air hits on both sides and throws people away from the fighter', () => {
    for (const side of [1, -1]) {
      const { a, b, hits, run } = faceOff({ weapon, gap: 90 * side });
      lift(a, 260); lift(b, 260);
      run(IN.LIGHT);
      for (let t = 0; t < 18; t++) run();
      assert.equal(hits.length, 1);
      assert.equal(Math.sign(b.vx), side);
    }
  });

  test('down air hauls up whoever is below', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: 20 });
    lift(a, 420); lift(b, 320);
    run(IN.LIGHT | IN.DOWN);
    for (let t = 0; t < 24 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(b.vy < -5);
  });

  test('recovery rises about 200 wu, and the crescent stays where it has bitten into the sky', () => {
    for (const attacker of attackers) { const rise = riseOf(weapon, attacker); assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`); }
    const { a, run } = faceOff({ weapon, gap: 500 }), { startup, active } = getMove('scythe.recovery'), spots = [];
    lift(a, 300);
    run(IN.HEAVY | IN.UP);
    for (let t = 1; t < startup + active; t++) { run(); if (a.move?.phase === 1) spots.push(a.y + poseAt({ weapon, clip: 'recovery', t: 1 + a.move.pt / active }).points.link.y); }
    assert.ok(Math.max(...spots) - Math.min(...spots) < 12, `it wanders by ${(Math.max(...spots) - Math.min(...spots)).toFixed(0)} wu`);
  });

  test('ground pound: the fighter lands first, the crescent a moment later and further out', () => {
    const at = gap => {
      const { a, hits, run } = faceOff({ weapon, gap });
      lift(a, 200);
      run(IN.HEAVY | IN.DOWN);
      let since = 0;
      for (let t = 0; t < 70 && !hits.length; t++) { run(); if (a.grounded) since++; }
      return { hits: hits.length, dmg: hits[0]?.dmg, since };
    };
    const near = at(-55), far = at(140);
    assert.ok(near.hits === 1 && far.hits === 1, 'both are hit');
    assert.ok(far.since > near.since && far.dmg > near.dmg, `${JSON.stringify(near)} then ${JSON.stringify(far)}`);
  });
});
