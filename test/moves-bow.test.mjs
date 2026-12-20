// Longbow: the strings that src/data/moves/bow.js promises, and what each move is for. Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASIC_SLOTS, IN } from '../src/sim/constants.js';
import { lintClip } from '../src/anim/lint.js';
import { poseAt } from '../src/anim/poseAt.js';
import { validateMoves } from '../src/data/moves/index.js';
import { getMove } from '../src/sim/moves.js';
import { boxAt, faceOff, holes, lift, longestLoop, playString, riseOf } from './moves-lab.mjs';

const weapon = 'bow', attackers = ['sorrel', 'oriane'], damages = [0, 20, 40, 55, 70];
const reach = slot => { let last = 0; for (let gap = 60; gap < 900; gap += 10) if (playString([slot], { weapon, gap }).length) last = gap; return last; };

describe('bow strings', () => {
  test('down light, jump, neutral air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^nair'], { weapon, attackers, damages, gaps: [40, 65] }), []);
  });
  test('down light, jump, side air: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', '^sair'], { weapon, attackers, damages, gaps: [40, 65, 80] }), []);
  });
  test('down light, neutral light: true from 0 to 70%', () => {
    assert.deepEqual(holes(['dlight', 'nlight'], { weapon, attackers, damages, gaps: [40, 65, 80] }), []);
  });
  test('down light, side light: the arrow catches the falling victim while its damage is low', () => {
    assert.deepEqual(holes(['dlight', 'slight'], { weapon, attackers, damages: [0, 15, 30], gaps: [40, 65, 80] }), []);
  });
  test('no button loops: the same one again and again ends after three hits at most', () => {
    for (const attacker of attackers) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const damage of [0, 90]) {
      const n = longestLoop(slot, { weapon, attacker, victim, gap: 50, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim} at ${damage}%`);
    }
  });
});

describe('bow moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('bow.')), []);
    assert.deepEqual(BASIC_SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`)), []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date/);
  });

  test('every arrow leaves from the bow, in the direction the bow points', () => {
    for (const slot of ['slight', 'sair', 'recovery']) for (const shot of getMove(`bow.${slot}`).projectiles) {
      // The last picture before the string is let go. The arrow on the string reaches 32 wu beyond the grip when it leaves.
      const t = shot.t - 0.02, { points: { weapon: grip, weaponTip: tip } } = poseAt({ weapon, clip: slot, t }), w = Math.atan2(tip.y - grip.y, tip.x - grip.x) * 180 / Math.PI;
      assert.ok(Math.abs(((w + 90 - shot.angle + 540) % 360) - 180) < 8, `${slot} at ${t.toFixed(2)}: bow at ${(w + 90).toFixed(0)}, arrow at ${shot.angle}`);
      const a = shot.angle * Math.PI / 180, nock = { x: grip.x + Math.cos(a) * 32, y: grip.y + Math.sin(a) * 32 }, seen = { x: shot.x + Math.cos(a) * shot.speed, y: shot.y + Math.sin(a) * shot.speed };
      const off = Math.hypot(nock.x - seen.x, nock.y - seen.y);
      assert.ok(off < 12, `${slot}: the arrow appears ${off.toFixed(0)} wu away from the string`);
    }
  });

  test('arrows reach further than anything in the hand, but not across the stage, and nobody is safe right in front of the bow', () => {
    const far = reach('slight');
    assert.ok(far > 380 && far < 520, `${far} wu`);
    assert.ok(far > reach('nlight') + 200);
    for (const gap of [30, 45, 60]) assert.equal(playString(['slight'], { weapon, gap }).length, 1, `${gap} wu`);
  });

  test('the first tick that hurts already points at the opponent', () => {
    for (const slot of ['nlight', 'dlight', 'nair', 'dair']) { const [x0, , x1] = boxAt(`bow.${slot}`, 0); assert.ok(x0 > 0 && x1 > 55, `${slot} covers ${x0} to ${x1}`); }
  });

  test('neutral air covers both sides, the front first', () => {
    const ticks = [1, -1].map(side => {
      const { m, a, b, hits, run } = faceOff({ weapon, gap: 60 * side }), start = m.tick;
      lift(a, 160); lift(b, 160);
      run(IN.LIGHT);
      while (!hits.length && m.tick < start + 20) run();
      assert.equal(hits.length, 1);
      run(); while (b.hitstop > 0) run();
      assert.equal(Math.sign(b.vx), side);
      return m.tick;
    });
    assert.ok(ticks[0] < ticks[1]);
  });

  test('side air throws the archer back', () => {
    const { a, run } = faceOff({ weapon, gap: 900 });
    lift(a, 200);
    run(IN.LIGHT | IN.RIGHT);
    for (let t = 0; t < 14; t++) run();
    assert.ok(a.vx < -3, `${a.vx}`);
  });

  test('recovery: three arrows down, and about 200 wu up', () => {
    for (const attacker of attackers) { const rise = riseOf(weapon, attacker); assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`); }
    const { a, b, hits, run } = faceOff({ weapon, gap: 0 });
    lift(a, 60);
    run(IN.HEAVY | IN.UP);
    for (let t = 0; t < 40; t++) run();
    assert.equal(hits.length, 3, 'all of them hit whoever stands right below');
    assert.ok(b.damage < 15);
  });

  test('ground pound: the floor shakes for whoever stands beside the bow', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: -88 });
    lift(a, 200);
    run(IN.HEAVY | IN.DOWN);
    for (let t = 0; t < 60 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(a.grounded && hits[0].dmg < getMove('bow.gpound').hits[0].dmg, 'the shockwave, not the bow');
    assert.ok(b.vx < 0);
  });
});
