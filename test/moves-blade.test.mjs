// Blade: the strings that src/data/moves/blade.js promises, and what each move is for. Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASIC_SLOTS } from '../src/sim/constants.js';
import { lintClip } from '../src/anim/lint.js';
import { validateMoves } from '../src/data/moves/index.js';
import { getMove } from '../src/sim/moves.js';
import { boxAt, faceOff, holes, isTrue, lift, longestLoop, playString, riseOf } from './moves-lab.mjs';

const weapon = 'blade', attackers = ['sorrel', 'veyra'], damages = [0, 20, 40, 55, 70];

describe('blade strings', () => {
  test('down light, jump, side air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^sair'], { weapon, attackers, damages, gaps: [40, 65, 90] }), []);
  });
  test('down light, jump, neutral air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^nair'], { weapon, attackers, damages, gaps: [40, 65, 90] }), []);
  });
  test('neutral light, side light: true from 0 to 70%', () => {
    assert.deepEqual(holes(['nlight', 'slight'], { weapon, attackers, damages, gaps: [40, 65, 90] }), []);
  });
  test('neutral light, down light, jump, side air: true from close up', () => {
    assert.deepEqual(holes(['nlight', 'dlight', '^sair'], { weapon, attackers, damages: [0, 40], gaps: [40, 55] }), []);
  });
  test('no button loops: the same one again and again ends after three hits at most', () => {
    for (const attacker of attackers) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const damage of [0, 90]) {
      const n = longestLoop(slot, { weapon, attacker, victim, gap: 50, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim} at ${damage}%`);
    }
  });
});

describe('blade moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('blade.')), []);
    assert.deepEqual(BASIC_SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`)), []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date: 8/);
  });

  test('the first tick that hurts already points at the opponent', () => {
    for (const slot of ['nlight', 'slight', 'dlight', 'sair', 'dair']) {
      const [x0, , x1] = boxAt(`blade.${slot}`, 0);
      assert.ok(x0 > 0 && x1 > 70, `${slot} covers ${x0} to ${x1}`);
    }
  });

  test('side light reaches further than any other cut, because it lunges', () => {
    const reach = slot => { let last = 0; for (let gap = 60; gap < 400; gap += 5) if (playString([slot], { weapon, gap }).length) last = gap; return last; };
    assert.ok(reach('slight') > reach('nlight') + 40, `${reach('slight')} against ${reach('nlight')}`);
  });

  test('neutral air covers both sides and throws people away from the fighter', () => {
    for (const side of [1, -1]) {
      const { a, b, hits, run } = faceOff({ weapon, gap: 70 * side });
      lift(a, 160); lift(b, 160);
      run(32);
      for (let t = 0; t < 14; t++) run();
      assert.equal(hits.length, 1);
      assert.equal(Math.sign(b.vx), side);
    }
  });

  test('down air sends whoever is below down', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: 10 });
    lift(a, 420); lift(b, 280);
    run(32 | 8);
    for (let t = 0; t < 16 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(b.vy > 5);
  });

  test('recovery rises about 200 wu', () => {
    for (const attacker of attackers) { const rise = riseOf(weapon, attacker); assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`); }
  });

  test('ground pound: the floor shakes for whoever stands beside the blade', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: -75 });
    lift(a, 200);
    run(64 | 8);
    for (let t = 0; t < 60 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(a.grounded && hits[0].dmg < getMove('blade.gpound').hits[0].dmg, 'the shockwave, not the blade');
    assert.ok(b.vx < 0);
  });

  test('a string is not guaranteed from a whiff or from afar', () => {
    assert.ok(!isTrue(['dlight', '^sair'], playString(['dlight', '^sair'], { weapon, gap: 240 })));
  });
});
