// Warhammer: the strings that src/data/moves/hammer.js promises, and what each move is for. Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASIC_SLOTS } from '../src/sim/constants.js';
import { lintClip } from '../src/anim/lint.js';
import { poseAt } from '../src/anim/poseAt.js';
import { validateMoves } from '../src/data/moves/index.js';
import { knockback } from '../src/sim/combat.js';
import { getMove } from '../src/sim/moves.js';
import { boxAt, faceOff, holes, isTrue, lift, longestLoop, playString, riseOf } from './moves-lab.mjs';

const weapon = 'hammer', attackers = ['brannoc', 'veyra'], damages = [0, 20, 40, 55, 70];

describe('hammer strings', () => {
  test('down light, jump, side air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^sair'], { weapon, attackers, damages, gaps: [40, 65, 90] }), []);
  });
  test('down light, jump, neutral air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^nair'], { weapon, attackers, damages, gaps: [40, 65, 90] }), []);
  });
  test('neutral light, side light: true from 0 to 70%', () => {
    assert.deepEqual(holes(['nlight', 'slight'], { weapon, attackers, damages, gaps: [40, 65, 90] }), []);
  });
  test('no button loops: the same one again and again ends after three hits at most', () => {
    for (const attacker of attackers) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const damage of [0, 90]) {
      const n = longestLoop(slot, { weapon, attacker, victim, gap: 50, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim} at ${damage}%`);
    }
  });
});

describe('hammer moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('hammer.')), []);
    assert.deepEqual(BASIC_SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`)), []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date: 8/);
  });

  test('both hands stay on the shaft while it hurts', () => {
    for (const slot of BASIC_SLOTS) for (const t of [1, 1.25, 1.5, 1.75]) {
      const { weapon: grip, weaponTip: tip, handF } = poseAt({ weapon, clip: slot, t }).points, long = Math.hypot(tip.x - grip.x, tip.y - grip.y);
      const along = ((handF.x - grip.x) * (tip.x - grip.x) + (handF.y - grip.y) * (tip.y - grip.y)) / long, beside = Math.abs((handF.x - grip.x) * (tip.y - grip.y) - (handF.y - grip.y) * (tip.x - grip.x)) / long;
      assert.ok(beside < 6 && along < 0 && along > -38, `${slot} at ${t}: ${beside.toFixed(0)} wu beside the shaft, ${along.toFixed(0)} along it`);
    }
  });

  test('the first tick that hurts already points at the opponent', () => {
    for (const slot of ['nlight', 'slight', 'dlight', 'sair', 'dair']) {
      const [, , x1] = boxAt(`hammer.${slot}`, 0);
      assert.ok(x1 > 100, `${slot} ends at ${x1}`);
    }
  });

  test('side light lunges further than the others, and nobody is safe for standing too close', () => {
    const reach = slot => { let last = 0; for (let gap = 60; gap < 400; gap += 5) if (playString([slot], { weapon, gap }).length) last = gap; return last; };
    assert.ok(reach('slight') > reach('nlight') + 40, `${reach('slight')} against ${reach('nlight')}`);
    for (const slot of ['nlight', 'slight', 'dlight']) for (const gap of [20, 35, 50, 65, 80]) assert.equal(playString([slot], { weapon, gap }).length, 1, `${slot}, ${gap} wu apart`);
  });

  test('what it finishes with sends people further than any other basic weapon', () => {
    const power = (id, damage) => Math.max(...getMove(id).hits.map(h => knockback({ ...h, damage }).kb));
    for (const slot of ['slight', 'nair', 'sair']) for (const other of ['unarmed', 'blade']) assert.ok(power(`hammer.${slot}`, 100) > power(`${other}.${slot}`, 100) * 1.2, `${slot} against the ${other} one`);
  });

  test('neutral air goes all the way round and throws people away from the fighter', () => {
    for (const side of [1, -1]) {
      const { a, b, hits, run } = faceOff({ weapon, gap: 80 * side });
      lift(a, 160); lift(b, 160);
      run(32);
      for (let t = 0; t < 22; t++) run();
      assert.equal(hits.length, 1);
      assert.equal(Math.sign(b.vx), side);
    }
    const { a, b, hits, run } = faceOff({ weapon, gap: 10 });
    lift(a, 160); lift(b, 280);
    run(32);
    for (let t = 0; t < 22 && !hits.length; t++) run();
    assert.equal(hits.length, 1, 'and above him');
  });

  test('down air sends whoever is below down', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: 40 });
    lift(a, 420); lift(b, 320);
    run(32 | 8);
    for (let t = 0; t < 20 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(b.vy > 5);
  });

  test('recovery rises about 200 wu', () => {
    for (const attacker of attackers) { const rise = riseOf(weapon, attacker); assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`); }
  });

  test('ground pound: the floor shakes for whoever stands beside the hammer', () => {
    for (const side of [1, -1]) {
      const { a, b, hits, run } = faceOff({ weapon, gap: 85 * side });
      lift(a, 200);
      run(64 | 8);
      for (let t = 0; t < 60 && !hits.length; t++) run();
      assert.equal(hits.length, 1);
      assert.ok(a.grounded && hits[0].dmg < getMove('hammer.gpound').hits[0].dmg, 'the shockwave, not the hammer');
      assert.equal(Math.sign(b.vx), side);
    }
  });

  test('a string is not guaranteed from a whiff or from afar', () => {
    assert.ok(!isTrue(['dlight', '^sair'], playString(['dlight', '^sair'], { weapon, gap: 240 })));
  });
});
