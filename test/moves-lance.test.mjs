// Lance: the strings that src/data/moves/lance.js promises, and what each move is for. Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASIC_SLOTS, IN } from '../src/sim/constants.js';
import { lintClip } from '../src/anim/lint.js';
import { validateMoves } from '../src/data/moves/index.js';
import { getMove } from '../src/sim/moves.js';
import { boxAt, faceOff, holes, isTrue, lift, longestLoop, playString, riseOf } from './moves-lab.mjs';

const weapon = 'lance', attackers = ['maelis', 'oriane'], damages = [0, 20, 40, 55, 70];
/** Damage and stun of one attack on somebody who stands `gap` away. */
const struck = (slot, gap) => playString([slot], { weapon, gap })[0];

describe('lance strings', () => {
  test('down light, jump, side air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^sair'], { weapon, attackers, damages, gaps: [50, 90, 130] }), []);
  });
  test('down light, jump, neutral air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^nair'], { weapon, attackers, damages, gaps: [60, 95, 130] }), []);
  });
  test('neutral light, side light: true from 0 to 70%, as long as the point and not the shaft has hit', () => {
    assert.deepEqual(holes(['nlight', 'slight'], { weapon, attackers, damages, gaps: [70, 110, 150] }), []);
  });
  test('no button loops: the same one again and again ends after three hits at most', () => {
    for (const attacker of attackers) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const damage of [0, 90]) {
      const n = longestLoop(slot, { weapon, attacker, victim, gap: 90, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim} at ${damage}%`);
    }
  });
});

describe('lance moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('lance.')), []);
    assert.deepEqual(BASIC_SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`)), []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date: 8/);
  });

  test('the longest pokes of all weapons that are held in the hand', () => {
    const reach = id => Math.max(...getMove(id).hits.flatMap(h => Array.from({ length: h.to - h.from }, (_, k) => boxAt(id, h.from + k)[2])));
    assert.ok(reach('lance.nlight') > reach('blade.nlight') + 40);
    assert.ok(reach('lance.sair') > reach('blade.sair') + 40);
    let last = 0; for (let gap = 60; gap < 400; gap += 5) if (struck('slight', gap)) last = gap;
    assert.ok(last > 280 && last < 340, `side light reaches ${last} wu`);
  });

  test('weak at point-blank range: the shaft does half the damage and opens nothing', () => {
    for (const slot of ['nlight', 'slight', 'dlight']) {
      const near = struck(slot, 34), far = struck(slot, 130);
      assert.ok(near.dmg < far.dmg * 0.65, `${slot}: ${near.dmg} against ${far.dmg}`);
    }
    assert.ok(!isTrue(['nlight', 'slight'], playString(['nlight', 'slight'], { weapon, gap: 34 })));
    assert.ok(!isTrue(['dlight', '^sair'], playString(['dlight', '^sair'], { weapon, gap: 34 })));
  });

  test('neutral air is a roof: it hits above, in front and behind', () => {
    for (const [side, up] of [[1, 90], [-1, 90], [1, 0]]) {
      const { a, b, hits, run } = faceOff({ weapon, gap: 70 * side });
      lift(a, 300); lift(b, 300 + up);
      run(IN.LIGHT);
      for (let t = 0; t < 14; t++) run();
      assert.equal(hits.length, 1, `${side > 0 ? 'in front' : 'behind'}, ${up} above`);
      assert.equal(Math.sign(b.vx), side);
    }
  });

  test('down air sends whoever is below and ahead down', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: 70 });
    lift(a, 420); lift(b, 340);
    run(IN.LIGHT | IN.DOWN);
    for (let t = 0; t < 18 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(hits[0].dmg > 10 && b.vy > 5);
  });

  test('recovery rises about 200 wu', () => {
    for (const attacker of attackers) { const rise = riseOf(weapon, attacker); assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`); }
  });

  test('ground pound: the floor shakes for whoever stands beside the lance', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: -70 });
    lift(a, 200);
    run(IN.HEAVY | IN.DOWN);
    for (let t = 0; t < 60 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(a.grounded && hits[0].dmg < getMove('lance.gpound').hits[0].dmg, 'the shockwave, not the lance');
    assert.ok(b.vx < 0);
  });

  test('a string is not guaranteed from afar', () => {
    assert.ok(!isTrue(['dlight', '^sair'], playString(['dlight', '^sair'], { weapon, gap: 260 })));
  });
});
