// Twin Fists: the strings that src/data/moves/fists.js promises, and what each move is for. Everything is played in the real Match.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASIC_SLOTS, IN, ST } from '../src/sim/constants.js';
import { lintClip } from '../src/anim/lint.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { validateMoves } from '../src/data/moves/index.js';
import { getMove } from '../src/sim/moves.js';
import { boxAt, faceOff, lift, riseOf } from './moves-lab.mjs';

const { LEFT, RIGHT, UP, DOWN, JUMP, DASH, LIGHT, HEAVY } = IN;
const PRESS = { nlight: LIGHT, slight: LIGHT | RIGHT, dlight: LIGHT | DOWN, nair: LIGHT, sair: LIGHT | RIGHT, nsig: HEAVY, ssig: HEAVY | RIGHT, dsig: HEAVY | DOWN };
const weapon = 'fists', attackers = ['brannoc', 'tavi'], damages = [0, 20, 40, 55, 70];

/** Moves of this weapon land more than one blow, so a string is counted in blows and not in moves as in moves-lab.mjs. */
const blowsOf = slot => new Set(getMove(`fists.${slot}`).hits.map(h => h.group)).size;
const isTrue = (hits, blows) => hits.length >= blows && hits.slice(0, blows).every((e, i) => e.trueCombo && e.combo === i + 1);
const aimed = (press, toward) => (press & RIGHT ? (press & ~RIGHT) | toward : press);

/** Plays a string such as ['nlight', 'dlight', '^sair'], '^' for "short hop first". Did every blow connect, with the victim never free in between? */
function connects(steps, setup) {
  const { a, b, hits, run } = faceOff({ weapon, ...setup }), toward = () => (b.x >= a.x ? RIGHT : LEFT);
  let blows = 0;
  for (const step of steps) {
    const jumps = step[0] === '^', slot = jumps ? step.slice(1) : step;
    for (let t = 0; t < 90 && (a.move || a.lag > 0 || a.hitstop > 0); t++) run();
    if (hits.length < blows) return false;
    blows += blowsOf(slot);
    if (jumps) { run(JUMP | toward()); for (let t = 0; t < 9 && a.state !== ST.AIR; t++) run(toward()); }
    run(aimed(PRESS[slot], toward()));
    for (let t = 0; t < 120 && a.move && hits.length < blows; t++) run(jumps ? toward() : 0);
  }
  return isTrue(hits, blows);
}

/** Everybody against everybody. @returns {string[]} where the string fails */
function holes(steps, gaps, at = damages) {
  const out = [];
  for (const attacker of attackers) for (const victim of CHARACTER_IDS) for (const gap of gaps) for (const damage of at) {
    if (!connects(steps, { attacker, victim, gap, damage })) out.push(`${steps.join(' > ')}: ${attacker} against ${victim}, ${gap} wu apart, at ${damage}%`);
  }
  return out;
}

/** How many times in a row one button can truly connect: at once, walking after the victim, or (negative) dashing after it. */
function longestLoop(slot, setup) {
  const n = blowsOf(slot), repeats = waits => {
    const { a, b, hits, run } = faceOff({ weapon, ...setup }), toward = () => (b.x >= a.x ? RIGHT : LEFT);
    run(aimed(PRESS[slot], toward()));
    for (const [i, wait] of waits.entries()) {
      for (let t = 0; t < 90 && (a.move || a.hitstop > 0); t++) run();
      if (hits.length < (i + 1) * n) return false;
      if (wait < 0) run(toward() | DASH);
      for (let t = 0; t < Math.abs(wait); t++) run(toward());
      run(aimed(PRESS[slot], toward()));
    }
    for (let t = 0; t < 60 && a.move; t++) run();
    return isTrue(hits, (waits.length + 1) * n);
  };
  let ways = [[]], length = repeats([]) ? 1 : 0;
  while (length > 0 && length < 6) {
    const next = ways.flatMap(way => [0, 1, 2, 4, 6, -4, -5, -6, -8].map(wait => [...way, wait])).filter(repeats), every = Math.ceil(next.length / 8);
    if (!next.length) break;
    ways = next.filter((_, i) => i % every === 0); length++;
  }
  return length;
}

describe('fists strings', () => {
  test('down light, jump, side air: true from 0 to 70%', () => assert.deepEqual(holes(['dlight', '^sair'], [40, 65, 90]), []));
  test('down light, jump, neutral air: true from 0 to 70%', () => assert.deepEqual(holes(['dlight', '^nair'], [40, 65, 90]), []));
  test('neutral light, side light: true from 0 to 70%', () => assert.deepEqual(holes(['nlight', 'slight'], [40, 65, 90]), []));
  test('neutral light, down light, jump, side air: true from close up, to 55%', () => assert.deepEqual(holes(['nlight', 'dlight', '^sair'], [36, 40], [0, 20, 40, 55]), []));

  test('no button loops: the same one again and again ends after three times at most', () => {
    for (const attacker of attackers) for (const victim of ['sorrel', 'brannoc']) for (const slot of ['nlight', 'slight', 'dlight']) for (const damage of [0, 60, 120]) {
      const n = longestLoop(slot, { attacker, victim, gap: 50, damage });
      assert.ok(n <= 3, `${slot} of ${attacker} connects ${n} times in a row against ${victim} at ${damage}%`);
    }
  });

  test('no light guarantees a signature', () => {
    for (const attacker of attackers) for (const victim of CHARACTER_IDS) for (const slot of ['nlight', 'slight', 'dlight']) for (const sig of ['nsig', 'ssig', 'dsig']) for (const damage of [0, 80, 160]) {
      const { a, b, hits, run } = faceOff({ weapon, attacker, victim, gap: 50, damage }), blows = blowsOf(slot);
      run(PRESS[slot]);
      for (let t = 0; t < 90 && (a.move || a.hitstop > 0); t++) run();
      run(aimed(PRESS[sig], b.x >= a.x ? RIGHT : LEFT));
      for (let t = 0; t < 70 && a.move && hits.length <= blows; t++) run();
      assert.ok(!isTrue(hits, blows + 1), `${slot} > ${sig} of ${attacker} against ${victim} at ${damage}%`);
    }
  });
});

describe('fists moves', () => {
  test('the data is valid, the clips are clean and the hitboxes are up to date', () => {
    assert.deepEqual(validateMoves().filter(p => p.startsWith('fists.')), []);
    assert.deepEqual(BASIC_SLOTS.flatMap(slot => lintClip(null, weapon, slot).map(l => `${slot}: ${l}`)), []);
    const tool = fileURLToPath(new URL('../tools/bake-hitboxes.mjs', import.meta.url));
    assert.match(execFileSync(process.execPath, [tool, '--only', weapon, '--check'], { encoding: 'utf8' }), /Up to date: 8/);
  });

  test('neutral light is a one-two: far hand, near hand, both connect', () => {
    assert.deepEqual(getMove('fists.nlight').hits.map(h => h.src), ['handF', 'handN']);
    for (const victim of CHARACTER_IDS) for (const gap of [20, 50, 80, 110]) assert.ok(connects(['nlight'], { attacker: 'tavi', victim, gap }), `${victim}, ${gap} wu apart`);
  });

  test('the first tick that hurts already points at the opponent', () => {
    for (const slot of ['nlight', 'slight', 'dlight', 'sair']) assert.ok(boxAt(`fists.${slot}`, 0)[2] > 85, `${slot} ends at ${boxAt(`fists.${slot}`, 0)[2]}`);
  });

  test('side light flies further than the others reach', () => {
    const reach = slot => { let last = 0; for (let gap = 60; gap < 300; gap += 5) { const { a, hits, run } = faceOff({ weapon, gap }); run(PRESS[slot]); for (let t = 0; t < 30 && a.move; t++) run(); if (hits.length) last = gap; } return last; };
    assert.ok(reach('slight') > reach('nlight') + 40 && reach('slight') > reach('dlight') + 20, `${reach('slight')} against ${reach('nlight')} and ${reach('dlight')}`);
  });

  test('neutral air covers both sides and throws people away from the fighter', () => {
    for (const side of [1, -1]) {
      const { a, b, hits, run } = faceOff({ weapon, gap: 60 * side });
      lift(a, 160); lift(b, 160);
      run(LIGHT);
      for (let t = 0; t < 16; t++) run();
      assert.equal(hits.length, 1);
      assert.equal(Math.sign(b.vx), side);
    }
  });

  test('down air kneads: two blows, and the second one sends down', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: 25 });
    lift(a, 420); lift(b, 380);
    run(LIGHT | DOWN);
    for (let t = 0; t < 26 && hits.length < 2; t++) run();
    assert.equal(hits.length, 2);
    assert.ok(hits[1].trueCombo && hits[1].dmg > hits[0].dmg && b.vy > 5);
  });

  test('recovery rises about 200 wu, and its three pistons carry the victim along', () => {
    for (const attacker of attackers) {
      const rise = riseOf(weapon, attacker);
      assert.ok(rise > 180 && rise < 225, `${attacker}: ${rise.toFixed(0)} wu`);
      for (const victim of ['sorrel', 'brannoc']) for (const damage of [0, 100]) {
        const { a, b, hits, run } = faceOff({ weapon, attacker, victim, gap: 10, damage });
        lift(a, 300); lift(b, 360);
        run(HEAVY | UP);
        for (let t = 0; t < 45; t++) run();
        assert.ok(hits.length === 3 && isTrue(hits, 3), `${attacker} against ${victim} at ${damage}%: ${hits.length} blows`);
      }
    }
  });

  test('ground pound: the floor shakes for whoever stands beside the fists', () => {
    const { a, b, hits, run } = faceOff({ weapon, gap: -75 });
    lift(a, 200);
    run(HEAVY | DOWN);
    for (let t = 0; t < 60 && !hits.length; t++) run();
    assert.equal(hits.length, 1);
    assert.ok(a.grounded && hits[0].dmg < getMove('fists.gpound').hits[0].dmg, 'the shockwave, not the fists');
    assert.ok(b.vx < 0);
  });

  test('a string is not guaranteed from a whiff or from afar', () => {
    assert.ok(!connects(['dlight', '^sair'], { gap: 240 }));
  });
});
