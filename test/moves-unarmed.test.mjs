// Unarmed: the strings that src/data/moves/unarmed.js promises to everybody, and what each move is for. Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { IN, SIG_SLOTS, SLOTS } from '../src/sim/constants.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { lintClip } from '../src/anim/lint.js';
import { validateMoves } from '../src/data/moves/index.js';
import { startMove } from '../src/sim/combat.js';
import { getMove } from '../src/sim/moves.js';
import { boxAt, faceOff, holes, lift, longestLoop, playString, riseOf } from './moves-lab.mjs';

const weapon = 'unarmed', attackers = CHARACTER_IDS, damages = [0, 40, 70];

describe('unarmed strings', () => {
  test('down light, jump, side air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^sair'], { weapon, attackers, damages, gaps: [40, 65] }), []);
  });
  test('down light, jump, neutral air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^nair'], { weapon, attackers, damages, gaps: [40, 60] }), []);
  });
  test('down light, neutral light: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', 'nlight'], { weapon, attackers, damages, gaps: [40, 65] }), []);
  });
  test('neutral light, side light: true from 0 to 70%, from close up', () => {
    assert.deepEqual(holes(['nlight', 'slight'], { weapon, attackers, damages, gaps: [36, 52] }), []);
  });
  test('no button loops: the same one again and again ends after three hits at most', () => {
    for (const attacker of ['brannoc', 'sorrel', 'veyra', 'tavi']) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const damage of [0, 90]) {
      const n = longestLoop(slot, { weapon, attacker, victim, gap: 45, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim} at ${damage}%`);
    }
  });
});

describe('unarmed moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('unarmed.')), []);
    assert.deepEqual(SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`)), []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date: 11/);
  });

  test('the first tick that hurts already points at the opponent', () => {
    for (const slot of ['nlight', 'slight', 'dlight', 'sair', 'dair', 'ssig']) { const [x0, , x1] = boxAt(`unarmed.${slot}`, 0); assert.ok(x0 > -16 && x1 > 50, `${slot} covers ${x0} to ${x1}`); }
  });

  test('nobody is safe for standing too close, and nobody is hit for standing behind', () => {
    for (const slot of ['nlight', 'slight', 'dlight', ...SIG_SLOTS]) {
      assert.equal(playString([slot], { weapon, gap: 34 }).length, 1, slot);
      if (slot === 'nsig' || slot === 'dsig') continue; // these two are meant to
      const { m, a, hits, run } = faceOff({ weapon, gap: -34 });
      startMove(m, a, `unarmed.${slot}`);
      for (let t = 0; t < 40; t++) run();
      assert.equal(hits.length, 0, `${slot} hits backwards`);
    }
  });

  test('neutral air covers both sides and the middle, and throws people away from the fighter', () => {
    for (const gap of [-70, -50, 50, 70]) {
      const { a, b, hits, run } = faceOff({ weapon, gap });
      lift(a, 160); lift(b, 160);
      run(IN.LIGHT);
      for (let t = 0; t < 14; t++) run();
      assert.equal(hits.length, 1, `${gap} wu`);
      assert.equal(Math.sign(b.vx), Math.sign(gap));
    }
    const { a, b, hits, run } = faceOff({ weapon, gap: 2 });
    lift(a, 160); lift(b, 160);
    run(IN.LIGHT);
    for (let t = 0; t < 14; t++) run();
    assert.equal(hits.length, 1, 'right on top of each other');
  });

  test('the stomp with two palms hits both neighbours at once', () => {
    for (const gap of [-80, -40, 40, 80]) {
      const { b, hits, run } = faceOff({ weapon, gap });
      run(IN.HEAVY | IN.DOWN);
      for (let t = 0; t < 45 && !(hits.length && b.hitstop === 0); t++) run();
      assert.equal(hits.length, 1, `${gap} wu`);
      assert.equal(Math.sign(b.vx), Math.sign(gap));
    }
  });

  test('recovery rises about 200 wu', () => {
    for (const attacker of attackers) { const rise = riseOf(weapon, attacker); assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`); }
  });

  test('ground pound: the floor shakes for whoever lies beside it', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: -75 });
    lift(a, 200);
    run(IN.HEAVY | IN.DOWN);
    for (let t = 0; t < 60 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(a.grounded && hits[0].dmg < getMove('unarmed.gpound').hits[0].dmg, 'the shockwave, not the elbow');
    assert.ok(b.vx < 0);
  });
});
