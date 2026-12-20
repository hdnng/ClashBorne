// Combat: formulas, running moves, hit resolution, directional influence, combos, arrows, and the shipped move data.
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { BASIC_SLOTS, BODY, IN, SIG_SLOTS, SLOTS, ST, WEAPONS } from '../src/sim/constants.js';
import { activeHitShapes, applyHit, hurtShape, knockback, startMove, updateHitstun } from '../src/sim/combat.js';
import { Match } from '../src/sim/match.js';
import { capsulesHit, datan2, dcos, dsin, segSegDist2, wrapDeg } from '../src/sim/fixed.js';
import { allMoveIds, effectiveLengths, getMove, moveIdFor, moveReach } from '../src/sim/moves.js';
import { Rng } from '../src/sim/rng.js';
import { createFighter, phaseTime } from '../src/sim/state.js';
import { CHARACTER_IDS, getCharacter } from '../src/data/characters.js';
import { BAKED_SOURCES, MOVES, compileMove, reloadMoves, validateMoves } from '../src/data/moves/index.js';
import { T } from '../src/data/tuning.js';
import { poseAt } from '../src/anim/poseAt.js';
import mannequinClips from '../src/anim/clips/mannequin.js';
import { bakeMove, format, inScope, parse, run as bake } from '../tools/bake-hitboxes.mjs';

const { LEFT, RIGHT, UP, DOWN, JUMP, LIGHT, HEAVY, DODGE } = IN;

// Most tests run on a practice moveset with round numbers instead of the shipped one, which changes whenever somebody balances the game.
const hit = over => ({ from: 0, to: 3, dmg: 10, kb: 8, ks: 0.05, angle: -45, src: 'manual', shapes: [[10, -60, 60, -60, 15]], ...over });
const move = (over = {}) => ({ name: 'Practice', startup: 5, active: 3, recovery: 20, recoveryHit: 10, hits: [hit()], ...over });
const PRACTICE = {
  nlight: move(), slight: move(), dlight: move(),
  nair: move({ landLag: 9 }), sair: move({ landLag: 9 }), dair: move({ landLag: 9 }),
  recovery: move({ landLag: 9, motion: [{ t: 1, vy: -18 }] }),
  gpound: move({ active: 90, untilLand: true, hits: [hit({ to: 90, shapes: [[0, -20, 0, -20, 15]] })], motion: [{ t: 0, vx: 0, vy: 0, grav: 0 }, { t: 1, vy: 18 }], landHits: [hit({ shapes: [[-80, -10, 80, -10, 12]] })] }),
  nsig: move({ startup: 10, chargeAt: 0.6 }), ssig: move({ startup: 10, chargeAt: 0.6 }), dsig: move({ startup: 10, chargeAt: 0.6 }),
};
const teach = (slot, data) => MOVES.set(`unarmed.${slot}`, compileMove({ id: `unarmed.${slot}`, weapon: 'unarmed', slot, data }));
const SHIPPED = new Map(MOVES);
const ship = () => { MOVES.clear(); for (const [id, mv] of SHIPPED) MOVES.set(id, mv); };

/** A real match on one flat floor, with scripted buttons. `run` steps it with the given bits per fighter and collects the events. */
function arena({ chars = ['veyra', 'veyra'], at, ...config } = {}) {
  const m = new Match({
    stageId: 'observatory', countdown: false, weapons: false, gadgets: false, timeLimit: 0,
    slots: chars.map((charId, i) => ({ charId, team: config.teams?.[i] ?? i })), ...config,
  });
  m.fighters.forEach((f, i) => { f.x = at?.[i] ?? i * 60; f.face = i === 0 ? 1 : -1; });
  const log = [];
  return {
    m, log, a: m.fighters[0], b: m.fighters[1],
    run(ticks, ...bits) { for (let i = 0; i < ticks; i++) { m.step(bits.length ? m.fighters.map((_, n) => bits[n] ?? 0) : m.fighters.map(() => 0)); log.push(...m.events.map(e => ({ ...e, tick: m.tick }))); } },
    of: type => log.filter(e => e.type === type),
  };
}
/** Put a fighter in the air. */
const lift = (f, y, vy = 0) => Object.assign(f, { y, vy, grounded: false, ground: -1, state: ST.AIR });
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected} ± ${tolerance}`);

beforeEach(() => { for (const [slot, data] of Object.entries(PRACTICE)) teach(slot, data); });
afterEach(ship);

describe('formulas', () => {
  // Brannoc: STR 8, so n = 2.5, StrF 1.075, StrD 1.0375. Maelis: DEF 4, so n = -1.5, DefF 0.955.
  const brannoc = { charId: 'brannoc' }, maelis = { charId: 'maelis' };

  test('knockback matches a calculation by hand', () => {
    const r = knockback({ kb: 7, ks: 0.05, dmg: 10, damage: 40, attacker: brannoc, victim: maelis });
    near(r.dealt, 10.375);
    near(r.kb, (7 + 50.375 * 0.05) * 1.075 / 0.973); // STR 8: 1 + 0.030 * 2.5, DEF 4: 1 - 0.018 * 1.5
    near(r.kb, 10.516605, 1e-5);
    assert.equal(r.hitstop, 6);  // 3 + 0.28 * 10.375 = 5.905
    assert.equal(r.hitstun, 21); // 9 + 1.15 * 10.5166 = 21.09
  });

  test('a full charge adds 35% damage and 25% knockback', () => {
    const r = knockback({ kb: 7, ks: 0.05, dmg: 10, damage: 40, charge: 1, attacker: brannoc, victim: maelis });
    near(r.dealt, 14.00625);
    near(r.kb, 13.396500, 1e-5); // (7 + 54.00625 * 0.05) * 1.25 * 1.075 / 0.973
  });

  test('without fighters both are average; stun scales hitstun; both freezes and stuns are clamped', () => {
    const plain = { kb: 20, ks: 0, dmg: 10, damage: 0 };
    assert.deepEqual(knockback(plain), { dealt: 10, kb: 20, hitstun: 32, hitstop: 6 });
    assert.equal(knockback({ ...plain, stun: 1.5 }).hitstun, 48);
    assert.equal(knockback({ ...plain, kb: 0, stun: 0.1 }).hitstun, T.combat.hitstunMin);
    assert.equal(knockback({ ...plain, kb: 200 }).hitstun, T.combat.hitstunMax);
    assert.equal(knockback({ ...plain, dmg: 1 }).hitstop, T.combat.hitstopMin);
    assert.equal(knockback({ ...plain, dmg: 100 }).hitstop, T.combat.hitstopMax);
  });

  test('DEX shortens startup and recovery, never the active phase, never below the minimum', () => {
    const mv = getMove('unarmed.nsig'); // 10, 3, 20, on hit 10
    assert.deepEqual(effectiveLengths(mv, 5.5), [10, 3, 20]);
    assert.deepEqual(effectiveLengths(mv, 5.5, true), [10, 3, 10]);
    assert.deepEqual(effectiveLengths(mv, 9), [10, 3, 18]);     // 9.58 and 18.04
    assert.deepEqual(effectiveLengths(mv, 3, true), [10, 3, 11]); // 10.3 and 10.7
    assert.deepEqual(effectiveLengths({ startup: 3, active: 2, recovery: 4, recoveryHit: 4 }, 9), [3, 2, 4]);
  });
});

describe('running a move', () => {
  test('takes exactly startup + active + recovery ticks, for slow and quick hands', () => {
    for (const charId of ['brannoc', 'veyra', 'tavi']) {
      const { m, a, run, of } = arena({ chars: [charId, charId], at: [-300, 300] });
      const [s, act, r] = effectiveLengths(getMove('unarmed.nlight'), getCharacter(charId).stats.dex);
      run(1, LIGHT);
      const start = m.tick;
      assert.equal(a.state, ST.ATTACK);
      run(s + act + r - 2); // one tick is played already, and the last one ends the move
      assert.equal(a.state, ST.ATTACK);
      run(1);
      assert.equal(a.move, null);
      run(1, LIGHT);
      assert.equal(of('ATTACK')[1].tick, start + s + act + r, `${charId} can attack again right after the recovery`);
      assert.equal(of('SWING')[0].tick, start + s);
      assert.equal(of('WHIFF')[0].tick, start + s + act);
    }
  });

  test('a hit shortens the recovery, a whiff does not', () => {
    const { m, a, run, of } = arena();
    run(1, LIGHT);
    const start = m.tick;
    while (a.move) run(1);
    const { hitstop } = of('HIT')[0];
    assert.equal(m.tick - start, 5 + 3 + 10 + hitstop - 1);
    assert.equal(of('WHIFF').length, 0);
    assert.deepEqual([a.stats.attacks, a.stats.hits], [1, 1]);
  });

  test('every button and direction finds its slot, on the ground and in the air', () => {
    const cases = [
      [LIGHT, 'nlight', 'nair'], [LIGHT | RIGHT, 'slight', 'sair'], [LIGHT | LEFT, 'slight', 'sair'], [LIGHT | DOWN, 'dlight', 'dair'],
      [LIGHT | UP, 'nlight', 'nair'], [LIGHT | UP | RIGHT, 'nlight', 'nair'], [LIGHT | DOWN | LEFT, 'dlight', 'dair'],
      [HEAVY, 'nsig', 'recovery'], [HEAVY | RIGHT, 'ssig', 'recovery'], [HEAVY | UP, 'nsig', 'recovery'], [HEAVY | DOWN, 'dsig', 'gpound'],
    ];
    for (const [bits, ground, air] of cases) {
      const low = arena({ at: [0, 400] }), high = arena({ at: [0, 400] });
      lift(high.a, -300);
      low.run(1, bits); high.run(1, bits);
      assert.equal(low.a.move?.slot, ground);
      assert.equal(high.a.move?.slot, air);
    }
  });

  test('the held direction sets the facing when the move starts, and nothing turns it afterwards', () => {
    const { a, run } = arena({ at: [0, 400] });
    run(1, LIGHT | LEFT);
    assert.equal(a.face, -1);
    run(6, RIGHT);
    assert.equal(a.face, -1);
  });

  test('a press during the recovery waits in the buffer', () => {
    const { run, of } = arena({ at: [-300, 300] });
    run(1, LIGHT);
    run(23);
    run(1, LIGHT);
    run(8);
    assert.equal(of('ATTACK').length, 2);
  });

  test('a press that has to wait keeps the direction it was made with', () => {
    const { a, run, of } = arena({ at: [0, 400] });
    Object.assign(a, { state: ST.LAND, lag: 8 });
    run(2, LIGHT | LEFT); // a flick, over long before the landing lag is
    run(8);
    assert.deepEqual(of('ATTACK').map(e => [e.slot, e.face]), [['slight', -1]]);

    const frozen = arena({ at: [0, 400] });
    Object.assign(frozen.a, { state: ST.LAND, lag: 2, hitstop: 6 });
    frozen.run(2, LIGHT | DOWN);
    frozen.run(8, RIGHT);
    assert.deepEqual(frozen.of('ATTACK').map(e => e.slot), ['dlight']);
  });

  test('a ground move stops at the edge, unless it is meant to travel', () => {
    for (const [motion, leaves] of [[[{ t: 0.5, vx: 12 }], false], [[{ t: 0.5, vx: 12 }, { t: 2, mul: 0.5 }], false], [[{ t: 1.1, vx: 30 }], true]]) {
      teach('slight', move({ motion }));
      const { a, run } = arena({ at: [655, -300] });
      run(12, LIGHT | RIGHT);
      assert.equal(a.grounded, !leaves);
      if (!leaves) assert.equal(a.x, 670);
    }
  });

  test('a lunge covers speed times ticks, then friction takes over', () => {
    teach('slight', move({ motion: [{ t: 1, vx: 10 }] }));
    const { a, run } = arena({ at: [0, 500] });
    run(1, LIGHT | RIGHT);
    run(4);
    assert.equal(a.x, 0);
    run(3);
    assert.equal(a.x, 30);
    run(19);
    assert.ok(a.x > 60 && a.x < 90, `slid to ${a.x}`);
    assert.equal(a.vx, 0);
  });

  test('landing ends an air light with its landing lag', () => {
    const { a, run } = arena({ at: [0, 400] });
    lift(a, -30, 8);
    run(1, LIGHT);
    assert.equal(a.move.slot, 'nair');
    while (!a.grounded) run(1);
    assert.equal(a.move, null);
    assert.deepEqual([a.state, a.lag], [ST.LAND, 9]);
  });

  test('a ground pound stays active until it lands, then strikes the floor', () => {
    const { m, a, b, run, of } = arena({ at: [0, 75] });
    lift(a, -400);
    run(1, HEAVY | DOWN);
    while (!a.grounded) { assert.ok(a.move, 'still falling'); run(1); }
    assert.equal(a.move.phase, 1);
    const landing = m.tick;
    run(1);
    assert.equal(a.move.phase, 2);
    assert.equal(of('HIT')[0].tick, landing + 1);
    assert.ok(b.hitstun > 0);
    assert.equal(of('WHIFF').length, 0);
  });

  test('a heavy charges while held, fires by itself after a second, and never charges from a tap', () => {
    const outcome = hold => {
      const { run, of } = arena();
      run(hold, HEAVY);
      run(120 - hold);
      return { hit: of('HIT')[0], stages: of('CHARGE').map(e => e.stage) };
    };
    const tap = outcome(3), half = outcome(7 + 30), full = outcome(119); // the wind-up reaches its pose on the seventh tick
    assert.deepEqual([tap.hit.charge, tap.stages], [0, []]);
    assert.deepEqual([half.hit.charge, half.stages], [0.5, ['start']]);
    assert.deepEqual([full.hit.charge, full.stages], [1, ['start', 'full']]);
    near(half.hit.dmg / tap.hit.dmg, 1.175);
    near(full.hit.dmg / tap.hit.dmg, 1.35);
    near(full.hit.kb / tap.hit.kb, 1.25 * (8 + full.hit.dmg * 0.05) / (8 + tap.hit.dmg * 0.05));
    assert.equal(full.hit.tick - tap.hit.tick, T.combat.chargeTicks);
  });

  test('gravity cancel: a grounded move in the air hangs still until its active phase is over, then falls', () => {
    const { a, run, of } = arena({ at: [0, 400] });
    lift(a, -300, -3);
    run(1, DODGE);
    run(4);
    run(1, LIGHT | DOWN);
    assert.equal(a.move.slot, 'dlight');
    assert.equal(of('GRAVITY_CANCEL').length, 1);
    const { x, y } = a;
    while (a.move.phase < 2) { assert.deepEqual([a.x, a.y], [x, y]); run(1, LEFT); }
    run(8, LEFT);
    assert.ok(a.y > y + 10 && a.x < x, 'falls, and can steer again');
  });

  test('one recovery per airtime; landing gives it back', () => {
    const { a, run, of } = arena({ at: [0, 400] });
    const slots = () => of('ATTACK').map(e => e.slot);
    lift(a, -500);
    run(1, HEAVY);
    assert.ok(a.recoveryUsed);
    while (a.move) run(1);
    run(1, HEAVY); run(1); run(1, HEAVY);
    assert.deepEqual(slots(), ['recovery']);
    run(1, LIGHT); // spent recovery in the buffer does not swallow the light
    assert.deepEqual(slots(), ['recovery', 'nair']);
    while (!a.grounded) run(1);
    run(12);
    lift(a, -100);
    run(1, HEAVY);
    assert.deepEqual(slots(), ['recovery', 'nair', 'recovery']);
  });

  test('a heavy pressed just before touchdown comes out as a signature', () => {
    const { a, run, of } = arena({ at: [0, 400] });
    lift(a, -30, 8);
    a.recoveryUsed = true;
    run(1, HEAVY);
    assert.equal(a.move, null);
    run(8);
    assert.equal(of('ATTACK')[0]?.slot, 'nsig');
  });
});

describe('touching', () => {
  test('two fighters who hit each other on the same tick both get hit, mirrored', () => {
    const { a, b, run, of } = arena();
    run(1, LIGHT, LIGHT);
    run(5);
    assert.deepEqual(of('HIT').map(e => [e.attacker, e.victim]), [[0, 1], [1, 0]]);
    assert.equal(a.damage, b.damage);
    assert.deepEqual([a.hitstop, a.hitstun, a.vy], [b.hitstop, b.hitstun, b.vy]);
    assert.equal(a.vx, -b.vx);
    assert.equal(a.move, null);
  });

  test('a stronger hit in a trade freezes both sides equally long', () => {
    teach('slight', move({ hits: [hit({ dmg: 30 })] }));
    const { a, b, run } = arena();
    run(1, LIGHT | RIGHT, LIGHT);
    run(5);
    assert.equal(a.hitstop, b.hitstop);
  });

  test('one swing hits everyone in reach, each of them once', () => {
    const { run, of } = arena({ chars: ['veyra', 'veyra', 'veyra', 'veyra'], at: [0, 40, 60, 200], mode: 'ffa' });
    run(1, LIGHT);
    run(30);
    assert.deepEqual(of('HIT').map(e => e.victim), [1, 2]);
  });

  test('within a group the first hit listed wins; separate groups all land', () => {
    const sweet = hit({ dmg: 20 }), sour = hit({ dmg: 4 });
    teach('nlight', move({ hits: [{ ...sweet, group: 0 }, { ...sour, group: 0 }] }));
    teach('slight', move({ active: 6, hits: [{ ...sour, to: 1, kb: 1 }, { ...sour, from: 2, to: 6, kb: 1 }] }));
    const one = arena(), two = arena();
    one.run(1, LIGHT); one.run(30);
    two.run(1, LIGHT | RIGHT); two.run(40);
    assert.equal(one.of('HIT').length, 1);
    assert.ok(one.of('HIT')[0].dmg > 15);
    assert.deepEqual(two.of('HIT').map(e => [e.combo, e.trueCombo]), [[1, true], [2, true]]);
  });

  test('allies are safe unless friendly fire is on, and nobody hits himself', () => {
    const brawl = friendlyFire => {
      const { run, of } = arena({ chars: ['veyra', 'veyra', 'veyra'], teams: [0, 0, 1], at: [0, 40, 50], friendlyFire });
      run(1, LIGHT);
      run(10);
      return of('HIT').map(e => e.victim);
    };
    assert.deepEqual(brawl(false), [2]);
    assert.deepEqual(brawl(true), [1, 2]);
  });

  test('protection is respected, and ends in time to be hit by the rest of the swing', () => {
    const safe = arena(), late = arena();
    safe.b.invuln = 60; late.b.invuln = 7;
    safe.run(1, LIGHT); safe.run(20);
    late.run(1, LIGHT); late.run(20);
    assert.equal(safe.b.damage, 0);
    assert.deepEqual(late.of('HIT').map(e => e.tick), [8 - 1]);
  });

  test('a blade frozen in hitstop does not cut whoever walks into it', () => {
    const { a, m, run, of } = arena({ chars: ['veyra', 'veyra', 'veyra'], at: [0, 60, 300], mode: 'ffa' });
    run(1, LIGHT);
    while (a.hitstop === 0) run(1);
    run(1);
    m.fighters[2].x = 50;
    run(a.hitstop - 1);
    assert.equal(of('HIT').length, 1);
  });

  test('the spark sits inside both capsules', () => {
    const rng = new Rng(7), inside = ([x0, y0, x1, y1, r], { x, y }) => Math.sqrt(segSegDist2(x0, y0, x1, y1, x, y, x, y)) <= r + 0.5;
    let sparks = 0;
    for (let i = 0; i < 300; i++) {
      const shape = [rng.range(-10, 30), rng.range(-120, -20), rng.range(20, 90), rng.range(-140, 10), rng.range(4, 25)];
      teach('nlight', move({ hits: [hit({ to: 1, shapes: [shape] })] }));
      const { m, a, b, run, of } = arena({ at: [0, rng.range(30, 110)] });
      run(1, LIGHT);
      run(5);
      const [spark] = of('HIT');
      if (!spark) continue;
      sparks++;
      assert.ok(inside(activeHitShapes(m, a)[0], spark), `outside the weapon: ${spark.x}, ${spark.y}`);
      assert.ok(inside(hurtShape(b), spark), `outside the body: ${spark.x}, ${spark.y}`);
    }
    assert.ok(sparks > 100);
  });
});

describe('being hit', () => {
  const strike = (m, over) => applyHit(m, { attacker: m.fighters[0], victim: m.fighters[1], hit: hit(), source: 'move', x: 0, y: -60, face: 1, ...over });

  test('cancels the move, turns the victim around, gives the air dodge back and stops a fast-fall', () => {
    const { m, b } = arena();
    lift(b, -200, 21);
    Object.assign(b, { airDodgeUsed: true, fastFall: true, face: 1 });
    startMove(m, b, 'unarmed.nair');
    assert.ok(strike(m));
    assert.deepEqual([b.move, b.face, b.airDodgeUsed, b.fastFall, b.state, b.flinch], [null, -1, false, false, ST.HURT, 1]);
    assert.deepEqual([b.lastHitBy, m.fighters[0].chaseT], [0, T.dodge.chaseWindow]);
  });

  test('launches at the angle, mirrored with the facing, and tumbles from 17 knockback', () => {
    for (const face of [1, -1]) {
      const { m, b } = arena();
      strike(m, { face, hit: hit({ kb: 20, ks: 0, angle: -30 }) });
      const kb = b.launchKb;
      near(b.vx, kb * dcos(-30) * face);
      near(b.vy, kb * dsin(-30));
      near(wrapDeg(b.launchAngle - (face > 0 ? -30 : -150)), 0, 1e-3);
      assert.deepEqual([b.state, b.grounded], [ST.TUMBLE, false]);
    }
  });

  test('strength steps at 9, 17 and 27 knockback', () => {
    for (const [kb, strength] of [[8.9, 0], [9.1, 1], [16.9, 1], [17.1, 2], [26.9, 2], [27.1, 3]]) {
      const { m } = arena();
      const factor = knockback({ kb: 1, ks: 0, dmg: 1, damage: 0, attacker: m.fighters[0], victim: m.fighters[1] }).kb;
      strike(m, { hit: hit({ kb: kb / factor, ks: 0 }) });
      assert.equal(m.events.at(-1).strength, strength, `at ${kb}`);
    }
  });

  test('a spike bounces a standing victim off the floor and drives an airborne one down', () => {
    const floor = arena(), air = arena(), spike = { hit: hit({ angle: 70, ks: 0 }) };
    lift(air.b, -200);
    strike(floor.m, spike); strike(air.m, spike);
    assert.ok(air.b.vy > 0 && floor.b.vy < 0);
    near(floor.b.vy, -0.7 * air.b.vy);
    near(floor.b.vx, air.b.vx);
    assert.ok(floor.b.launchAngle < 0);
  });

  test('radial throws away from the source, pull drags toward it', () => {
    const at = { x: 100, y: -62.5 };
    for (const [mode, x, way] of [['radial', 160, 1], ['radial', 40, -1], ['pull', 160, -1], ['pull', 40, 1]]) {
      const { m, b } = arena({ at: [0, x] });
      strike(m, { from: at, hit: hit({ mode, angle: undefined }) });
      near(b.vx, way * b.launchKb);
      assert.equal(b.face, Math.sign(at.x - x));
    }
    const { m, b } = arena({ at: [0, 100] });
    strike(m, { from: at, hit: hit({ mode: 'radial' }) });
    near(b.vy, -b.launchKb); // no direction to speak of: straight up
  });

  test('a shockwave on both sides throws everyone outwards, wherever he stands in it', () => {
    const shapes = [[20, -14, 90, -14, 14], [-90, -14, -20, -14, 14]];
    teach('dlight', move({ hits: [hit({ mode: 'radial', angle: undefined, shapes })] }));
    for (const x of [30, 80, -30, -80]) {
      const { b, run } = arena({ at: [0, x] });
      run(1, LIGHT | DOWN);
      run(5);
      assert.equal(Math.sign(b.vx), Math.sign(x), `standing at ${x}`);
    }
  });

  test('a softer blow during the freeze adds damage but steals neither the launch nor the credit for it', () => {
    const { m, b } = arena({ chars: ['veyra', 'veyra', 'veyra'], mode: 'ffa' }), [, , jabber] = m.fighters;
    strike(m, { hit: hit({ kb: 40, ks: 0 }) });
    const { vx, vy, hitstun, damage } = b;
    strike(m, { attacker: jabber, hit: hit({ kb: 5, ks: 0, angle: 180 }) });
    assert.deepEqual([b.vx, b.vy, b.hitstun, b.lastHitBy], [vx, vy, hitstun, 0]);
    assert.ok(b.damage > damage);
    strike(m, { attacker: jabber, hit: hit({ kb: 60, ks: 0 }) });
    assert.ok(b.vx > vx);
    assert.equal(b.lastHitBy, 2);
  });

  test('the freeze lasts as long for the attacker, who then goes on; the stun starts after it', () => {
    const { m, a, b, run, of } = arena();
    run(1, LIGHT);
    run(5);
    const [ev] = of('HIT'), start = m.tick, x = b.x;
    assert.deepEqual([a.hitstop, b.hitstop], [ev.hitstop, ev.hitstop]);
    run(ev.hitstop);
    assert.equal(b.x, x);
    run(ev.hitstun);
    assert.equal(b.hitstun, 0);
    assert.equal(m.tick, start + ev.hitstop + ev.hitstun);
    assert.equal(b.state, b.grounded ? ST.IDLE : ST.AIR);
  });

  test('flight follows the drag and gravity of DESIGN section 5', () => {
    const { m, b, run } = arena();
    strike(m, { hit: hit({ kb: 30, ks: 0, angle: -40 }) });
    let { vx, vy } = b;
    run(b.hitstop);
    for (let i = 0; i < 10; i++) {
      run(1);
      vx *= 0.962; vy = vy * 0.962 + 0.82 * 0.55;
      near(b.vx, vx, 0.02); near(b.vy, vy, 0.02);
    }
  });

  test('nobody who is out of play can be hurt', () => {
    for (const state of [{ invuln: 5 }, { state: ST.KO }, { state: ST.RESPAWN }, { out: true }]) {
      const { m, b } = arena();
      Object.assign(b, state);
      assert.equal(strike(m), false);
      assert.deepEqual([b.damage, m.events.length], [0, 0]);
    }
  });

  test('a blow from nobody, or from the victim itself, credits nobody', () => {
    const { m, a, b } = arena();
    strike(m, { attacker: null });
    strike(m, { attacker: b });
    assert.equal(b.lastHitBy, -1);
    assert.deepEqual([a.stats.dealt, b.stats.dealt], [0, 0]);
    assert.ok(b.stats.taken > 0);
  });
});

describe('directional influence', () => {
  const STICKS = { up: UP, down: DOWN, left: LEFT, right: RIGHT, upLeft: UP | LEFT, upRight: UP | RIGHT, downLeft: DOWN | LEFT, downRight: DOWN | RIGHT };
  const DEGREES = { up: -90, down: 90, left: 180, right: 0, upLeft: -135, upRight: -45, downLeft: 135, downRight: 45 };
  const { hitGravity } = T.combat;
  beforeEach(() => { T.combat.hitGravity = 0; }); // gravity bends the path as well; without it the velocity shows DI alone
  afterEach(() => { T.combat.hitGravity = hitGravity; });

  /** Angle by which 40 ticks of holding `bits` turn a launch. */
  function bend(launch, bits) {
    const f = lift(createFighter(0, { charId: 'veyra', color: 0, team: 0, control: 'human' }), -500);
    Object.assign(f, { vx: 30 * dcos(launch), vy: 30 * dsin(launch), hitstun: 40, input: bits, state: ST.TUMBLE });
    let widest = 0;
    for (let i = 0; i < 40; i++) {
      const before = datan2(f.vy, f.vx);
      updateHitstun(null, f);
      assert.ok(Math.abs(wrapDeg(datan2(f.vy, f.vx) - before)) <= T.combat.diPerTick + 0.01, 'never more than one step per tick');
      widest = Math.max(widest, Math.abs(wrapDeg(datan2(f.vy, f.vx) - launch)));
    }
    assert.ok(widest <= T.combat.diMax + 0.01, `${widest} degrees`);
    return wrapDeg(datan2(f.vy, f.vx) - launch);
  }

  for (const launch of [-40, -140]) {
    for (const [name, bits] of Object.entries(STICKS)) {
      test(`a launch to the ${launch > -90 ? 'right' : 'left'} bends toward ${name}`, () => {
        const off = wrapDeg(DEGREES[name] - launch), turned = bend(launch, bits);
        near(turned, Math.sign(off) * Math.min(Math.abs(off), T.combat.diMax), 0.05);
      });
    }
  }

  test('no stick, straight against the launch, or on the floor: no influence', () => {
    near(bend(-40, 0), 0, 0.01);
    near(bend(0, LEFT), 0, 0.01);
    const f = createFighter(0, { charId: 'veyra', color: 0, team: 0, control: 'human' });
    Object.assign(f, { vx: 10, hitstun: 10, grounded: true, input: UP });
    updateHitstun(null, f);
    assert.equal(f.vy, 0);
  });
});

describe('combo counter', () => {
  const jab = (kb, stun) => move({ startup: 3, recoveryHit: 5, hits: [hit({ dmg: 3, kb, ks: 0, angle: -90, stun })] });

  test('a hit during hitstun is a true combo', () => {
    teach('nlight', jab(6, 1.5));
    const { a, b, run, of } = arena({ at: [0, 40] });
    for (let i = 0; i < 40; i++) run(1, i % 2 ? LIGHT : 0);
    const hits = of('HIT');
    assert.ok(hits.length >= 2);
    assert.deepEqual(hits.map(e => e.combo), hits.map((_, i) => i + 1));
    assert.ok(hits.every(e => e.trueCombo));
    near(hits.at(-1).comboDmg, hits.reduce((sum, e) => sum + e.dmg, 0));
    assert.equal(a.stats.longestCombo, hits.length);
    near(a.stats.bestComboDmg, b.damage);
  });

  test('one free tick in between makes it dodgeable, and the string goes on', () => {
    const { m, b, run, of } = arena();
    const strike = () => applyHit(m, { attacker: m.fighters[0], victim: b, hit: hit(), source: 'move', x: 0, y: 0 });
    const catchAfter = free => { strike(); const { hitstop, hitstun } = b; run(hitstop + hitstun + free); lift(b, -400); strike(); return m.events.at(-1); };
    lift(b, -400);
    const tight = catchAfter(0);
    assert.deepEqual([tight.combo, tight.trueCombo], [2, true]);
    b.combo.by = -1;
    lift(b, -400);
    const loose = catchAfter(1);
    assert.deepEqual([loose.combo, loose.trueCombo, b.combo.true], [2, false, false]);
    assert.equal(of('HIT').length, 0); // everything was struck by hand
  });

  test('ends after the gap, on a landing, and when someone else takes over', () => {
    const { m, a, b, run } = arena({ chars: ['veyra', 'veyra', 'veyra'], mode: 'ffa', at: [-500, 0, 500] });
    const strike = (attacker, over) => applyHit(m, { attacker, victim: b, hit: hit(over), source: 'move', x: 0, y: 0 });

    strike(a, { angle: 0 }); // slides along the floor and never lands
    run(b.hitstop + b.hitstun + T.combat.comboGap);
    assert.equal(b.combo.hits, 1);
    run(1);
    assert.equal(b.combo.hits, 0);

    lift(b, -60);
    strike(a, { angle: -90, stun: 0.5 });
    while (!b.grounded) { assert.equal(b.combo.hits, 1); run(1); }
    run(1);
    assert.equal(b.combo.hits, 0);

    strike(a); strike(a); strike(m.fighters[2]);
    assert.deepEqual([b.combo.hits, b.combo.by], [1, 2]);
  });
});

describe('arrows', () => {
  const shot = over => ({ t: 1, kind: 'arrow', x: 40, y: -84, angle: 0, speed: 24, life: 20, r: 6, len: 34, hit: { dmg: 8, kb: 8, ks: 0.05, angle: -30 }, ...over });
  const shoot = (over, options) => {
    teach('nlight', move({ hits: [], projectiles: [shot(over)] }));
    const r = arena(options);
    r.run(1, LIGHT); r.run(5);
    return r;
  };
  const ends = r => r.of('PROJECTILE_END').map(e => e.reason);

  test('fly straight, hit once, and shorten the recovery of the archer who is still in the move', () => {
    const r = shoot({}, { at: [0, 200] }), { a, b, run, of } = r;
    assert.equal(of('PROJECTILE').length, 1);
    while (of('HIT').length === 0) run(1);
    const [ev] = of('HIT');
    assert.deepEqual([ev.source, ev.moveId, ev.victim], ['projectile', 'unarmed.nlight', 1]);
    assert.ok(Math.abs(ev.x - b.x) < BODY.HURT_R + 6 && Math.abs(ev.y + 84) < 8);
    assert.equal(a.move.len[2], 10);
    assert.equal(a.hitstop, b.hitstop);
    run(40);
    assert.deepEqual([of('HIT').length, ends(r), r.m.projectiles.length], [1, ['hit'], 0]);
    assert.deepEqual([a.stats.attacks, a.stats.hits], [1, 1]);
  });

  test('an arrow that lands during the recovery never turns the animation back', () => {
    for (let gap = 130; gap < 420; gap += 12) {
      const { a, b, run } = shoot({}, { at: [0, gap] });
      for (let before = 0; a.move; run(1)) {
        assert.ok(phaseTime(a.move) >= before, `victim at ${gap}`);
        before = phaseTime(a.move);
      }
      assert.ok(b.damage > 0);
    }
  });

  test('an archer who has moved on is not frozen by the arrow', () => {
    const { a, of, run } = shoot({ life: 60, speed: 10 }, { at: [-300, 100] });
    while (of('HIT').length === 0) run(1);
    assert.deepEqual([a.hitstop, a.stats.hits], [0, 1]);
  });

  test('end after their life', () => {
    const r = shoot({ life: 10 }, { at: [-600, 600] });
    r.run(30);
    const [end] = r.of('PROJECTILE_END');
    assert.deepEqual([end.reason, end.x], ['expire', -600 + 40 + 240]);
  });

  test('stick in solid ground for 20 ticks, reported once', () => {
    const r = shoot({ angle: 45 }, { at: [0, 600] });
    while (!r.m.projectiles[0].stuck) r.run(1);
    const [p] = r.m.projectiles;
    assert.ok(Math.abs(p.y) < 0.01 && p.vx > 0);
    r.run(20);
    assert.equal(r.m.projectiles.length, 1);
    r.run(1);
    assert.equal(r.m.projectiles.length, 0);
    assert.deepEqual(ends(r), ['wall']);
  });

  test('pass through soft platforms and never through solid blocks, however fast', () => {
    const soft = shoot({ angle: -90, x: 0, speed: 40 }, { stageId: 'sunspire', at: [300, -500] });
    soft.run(30);
    assert.deepEqual(ends(soft), ['expire']);
    const solid = shoot({ angle: 90, x: 0, speed: 500 }, { at: [0, 600] });
    solid.run(2);
    assert.ok(Math.abs(solid.m.projectiles[0].y) < 0.01);
  });

  test('a body in front of the wall is hit, the wall is not', () => {
    const r = shoot({ angle: 60, speed: 90 }, { at: [0, 75] });
    r.run(10);
    assert.deepEqual([r.of('HIT').length, ends(r)], [1, ['hit']]);
  });

  test('stop in the first body on their way; piercing ones go on', () => {
    const line = { chars: ['veyra', 'veyra', 'veyra', 'veyra'], mode: 'ffa', at: [0, 130, 100, 160] };
    const blunt = shoot({ speed: 200 }, line), sharp = shoot({ speed: 200, pierce: 1 }, line);
    blunt.run(20); sharp.run(20);
    assert.deepEqual(blunt.of('HIT').map(e => e.victim), [2]);
    assert.deepEqual(sharp.of('HIT').map(e => e.victim), [2, 1]);
  });

  test('carry the charge of the move', () => {
    teach('nsig', move({ startup: 10, chargeAt: 0.6, hits: [], projectiles: [shot()] }));
    const fire = hold => { const r = arena({ at: [0, 150] }); r.run(hold, HEAVY); r.run(90 - hold); return r.of('HIT')[0]; };
    near(fire(80).dmg / fire(1).dmg, 1.35);
  });
});

describe('move data', () => {
  beforeEach(ship);

  test('every registered move passes validation', () => assert.deepEqual(validateMoves(), []));

  test('ids and lookups', () => {
    assert.equal(moveIdFor('sorrel', 'bow', 'nsig'), 'sorrel.bow.nsig');
    assert.equal(moveIdFor('sorrel', 'bow', 'nlight'), 'bow.nlight');
    assert.equal(moveIdFor('sorrel', 'unarmed', 'nsig'), 'unarmed.nsig');
    assert.equal(getMove('nothing'), null);
    for (const id of allMoveIds()) assert.equal(getMove(id).id, id);
  });

  test('validation explains what is wrong', () => {
    const source = Object.fromEntries([...['unarmed', ...WEAPONS].map(w => [w, {}]), ...CHARACTER_IDS.map(c => [`sig-${c}`, {}])]);
    const complaints = (slot, data, file = 'unarmed') => validateMoves({ ...source, [file]: file === 'unarmed' ? { [slot]: data } : { blade: { [slot]: data } } }).join('\n');
    assert.equal(complaints('nlight', move()), '');
    const { recovery, ...unfinished } = move();
    assert.match(complaints('nlight', unfinished), /recovery is missing/);
    assert.match(complaints('nlight', move({ startup: 2 })), /startup 2 is below 3/);
    assert.match(complaints('nlight', move({ hits: [hit({ from: 2, to: 2 })] })), /hit 0: ends before it begins/);
    assert.match(complaints('nlight', move({ hits: [hit(), hit({ to: 4 })] })), /hit 1: reaches outside the active phase/);
    assert.match(complaints('nlight', move({ hits: [hit({ src: 'elbow' })] })), /unknown src elbow/);
    assert.match(complaints('nlight', move({ hits: [hit({ stunMod: 2 })] })), /unknown field stunMod/);
    assert.match(complaints('nlight', move({ hits: [] })), /nothing to hit with/);
    assert.match(complaints('nair', move()), /landLag is missing/);
    assert.match(complaints('nsig', move()), /chargeAt/);
    assert.match(complaints('nlight', move({ motion: [{ t: 2 }, { t: 1 }] })), /motion is not sorted/);
    assert.match(complaints('uppercut', move()), /unknown slot uppercut/);
    assert.match(complaints('nsig', move({ chargeAt: 0.5 }), 'sig-brannoc'), /brannoc does not wield blade/);
  });

  test('hot reload reads the files again', async () => {
    const before = getMove('unarmed.nlight');
    assert.deepEqual(await reloadMoves(), []);
    assert.notEqual(getMove('unarmed.nlight'), before);
    assert.deepEqual(getMove('unarmed.nlight').hits, before.hits);
  });

  test('baked hitboxes follow the weapon from tick to tick', () => {
    // One list of capsules per tick of the window. The last one holds when the window is longer.
    const swing = [[[10, -120, 20, -120, 5]], [[60, -60, 70, -60, 5]], [[40, -10, 50, -10, 5]]];
    const data = move({ active: 4, hits: [{ ...hit({ to: 4, src: 'weapon', pad: 4 }), shapes: undefined }] });
    MOVES.set('unarmed.nlight', compileMove({ id: 'unarmed.nlight', weapon: 'unarmed', slot: 'nlight', data }, { 'unarmed.nlight': [swing] }));
    const { m, a, run, of } = arena({ at: [0, 90] }), seen = [];
    run(1, LIGHT);
    while (of('HIT').length === 0 && a.move) { run(1); seen.push(...activeHitShapes(m, a)); }
    assert.deepEqual(seen, swing.slice(0, 2).flat());
    assert.equal(of('HIT')[0].tick, 1 + 5 + 1, 'only the second tick reaches the victim');
    while (a.move?.phase === 1) { run(1); if (a.move.phase === 1) assert.deepEqual(activeHitShapes(m, a), swing[Math.min(a.move.pt, 2)]); }
  });

  test('moveReach covers hitboxes, lunges and arrows', () => {
    teach('nlight', move());
    teach('slight', move({ motion: [{ t: 1, vx: 10 }] }));
    teach('dlight', move({ hits: [], projectiles: [{ t: 1, kind: 'arrow', x: 40, y: -80, angle: 0, speed: 20, life: 10, r: 5, len: 30, hit: { dmg: 1, kb: 1, ks: 0, angle: 0 } }] }));
    assert.deepEqual(moveReach('unarmed.nlight'), { x0: -5, y0: -75, x1: 75, y1: -45 });
    assert.equal(moveReach('unarmed.slight').x1, 105);
    const { x0, x1 } = moveReach('unarmed.dlight');
    near(x0, 35); near(x1, 245);
  });

  test('unarmed moves that cover both sides send nobody through the attacker', () => {
    for (const [slot, bits] of [['nair', LIGHT], ['dsig', HEAVY | DOWN], ['gpound', HEAVY | DOWN]]) {
      for (const x of [45, -45]) {
        const { a, b, run, of } = arena({ at: [0, x] }), { air, untilLand } = getMove(`unarmed.${slot}`);
        if (air) lift(a, untilLand ? -160 : -20);
        if (untilLand) b.x = 1.6 * x; // out of the way of the fall, inside the shockwave
        const stood = b.x;
        run(1, bits);
        run(40);
        assert.equal(of('HIT')[0]?.slot, slot);
        assert.equal(Math.sign(b.x - stood), Math.sign(x), `${slot} with the victim at ${stood}`);
      }
    }
  });

  test('unarmed is complete, quick, light, and fits the body', () => {
    for (const slot of SLOTS) assert.ok(getMove(`unarmed.${slot}`), slot);
    for (const slot of BASIC_SLOTS) {
      const mv = getMove(`unarmed.${slot}`), between = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, `${slot}: ${what} ${v} is not within ${lo}-${hi}`);
      between(mv.startup, 5, 7, 'startup');
      if (!mv.untilLand && slot !== 'recovery') between(mv.active, 3, 3, 'active');
      between(mv.recoveryHit, 9, 11, 'recoveryHit');
      between(mv.recovery, 14, 17, 'recovery');
      for (const h of mv.hits) between(h.dmg, 5, 9, 'damage');
      // Baked from the rig. A spinning kick is behind the body for a moment, so the whole move is measured, not every capsule.
      const shapes = mv.hits.flatMap(h => h.ticks.flat());
      between(Math.min(...shapes.map(([x0, , x1, , r]) => Math.min(x0, x1) - r)), -80, 75, 'back');
      between(Math.max(...shapes.map(([x0, , x1, , r]) => Math.max(x0, x1) + r)), 35, 110, 'front');
      between(Math.min(...shapes.map(([, y0, , y1, r]) => Math.min(y0, y1) - r)), -170, -30, 'top');
      between(Math.max(...shapes.map(([, y0, , y1, r]) => Math.max(y0, y1) + r)), -65, 30, 'bottom');
    }
    for (const slot of SIG_SLOTS) assert.ok(getMove(`unarmed.${slot}`).hits.every(h => h.dmg < 16), `${slot} hits like a signature`);
  });
});

describe('whole matches', () => {
  beforeEach(ship);

  /** Down light, jump, side air, pressed like a person would: each button as soon as the fighter is free. */
  function sweepIntoKick(charId, victim, damage) {
    const { a, b, run, of } = arena({ chars: [charId, victim], at: [0, 52] });
    b.damage = damage;
    run(1, DOWN | LIGHT);
    while (a.move) run(1);
    run(3, JUMP | RIGHT);
    while (a.state !== ST.AIR) run(1, RIGHT);
    run(1, LIGHT | RIGHT);
    for (let i = 0; i < 20 && of('HIT').length < 2; i++) run(1, RIGHT);
    return of('HIT').map(e => [e.slot, e.combo, e.trueCombo]);
  }

  test('unarmed: down light truly combos into side air from 0 to 70%, for every pair of characters', () => {
    for (const charId of CHARACTER_IDS) {
      for (const victim of CHARACTER_IDS) {
        for (const damage of [0, 20, 40, 55, 70]) {
          assert.deepEqual(sweepIntoKick(charId, victim, damage), [['dlight', 1, true], ['sair', 2, true]], `${charId} against ${victim} at ${damage}%`);
        }
      }
    }
  });

  test('unarmed: a heavy after the down light is a read, not a guarantee', () => {
    for (const bits of [HEAVY, HEAVY | RIGHT, HEAVY | DOWN]) {
      for (const damage of [0, 60, 120]) {
        const { a, b, run, of } = arena({ chars: ['tavi', 'sorrel'], at: [0, 52] }); // the quickest hands against the lightest body
        b.damage = damage;
        run(1, DOWN | LIGHT);
        while (a.move) run(1);
        run(1, bits);
        run(30);
        assert.ok(!of('HIT').some(e => e.combo > 1 && e.trueCombo), `${bits} at ${damage}%`);
      }
    }
  });

  /** Two fighters who run at each other and swing at whatever comes: a crude duel, but a real one. */
  function duel(seed) {
    const { m, run, of } = arena({ at: [-300, 300], stocks: 2, seed });
    const rng = new Rng(seed), hold = [0, 0], left = [0, 0];
    for (let i = 0; i < 60 * 480 && !m.result; i++) {
      const bits = m.fighters.map((f, n) => {
        const foe = m.fighters[1 - n], dx = foe.x - f.x, toward = dx > 0 ? RIGHT : LEFT, home = f.x > 0 ? LEFT : RIGHT;
        if (left[n]-- > 0) return hold[n];
        left[n] = rng.between(2, 7);
        if (Math.abs(f.x) > 640) return hold[n] = home | (rng.chance(0.5) ? JUMP : HEAVY | UP);
        const close = Math.abs(dx) < 90 && Math.abs(foe.y - f.y) < 120;
        return hold[n] = close ? rng.pick([LIGHT, LIGHT | toward, LIGHT | DOWN, HEAVY | toward, HEAVY, HEAVY | DOWN]) : toward | (foe.y < f.y - 80 && rng.chance(0.4) ? JUMP : 0);
      });
      run(1, ...bits);
      for (const f of m.fighters) assert.ok(Number.isFinite(f.x + f.y + f.vx + f.vy + f.damage), `broken numbers at tick ${m.tick}`);
    }
    return { m, of };
  }

  test('two fighters trade hits, combo and knock each other out', () => {
    const { m, of } = duel(11), hits = of('HIT');
    assert.ok(m.result, 'the match ends');
    assert.ok(hits.some(e => e.attacker === 0) && hits.some(e => e.attacker === 1));
    assert.ok(hits.some(e => e.combo > 1 && e.trueCombo));
    assert.ok(of('KO').some(e => !e.selfDestruct && e.damage > 60));
    for (const f of m.fighters) {
      near(f.stats.dealt, hits.filter(e => e.attacker === f.id).reduce((sum, e) => sum + e.dmg, 0), 1e-6);
      assert.ok(f.stats.hits <= f.stats.attacks);
    }
  });

  test('the same seed plays the same match', () => {
    assert.equal(duel(5).m.hash(), duel(5).m.hash());
    assert.notEqual(duel(5).m.hash(), duel(6).m.hash());
  });

  test('no rule favours a side or a player number', () => {
    // Every duel is played twice: the second time with the players swapped and the world mirrored. Only rounding may differ.
    const mirror = bits => (bits & ~(LEFT | RIGHT)) | (bits & LEFT ? RIGHT : 0) | (bits & RIGHT ? LEFT : 0);
    const start = chars => new Match({ stageId: 'observatory', countdown: false, weapons: false, gadgets: false, timeLimit: 0, stocks: 0, slots: chars.map(charId => ({ charId })) });
    let hits = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const rng = new Rng(seed), chars = [rng.pick(CHARACTER_IDS), rng.pick(CHARACTER_IDS)], bits = [0, 0], left = [0, 0];
      const m = start(chars), twin = start([...chars].reverse());
      for (let t = 0; t < 2500; t++) {
        for (const i of [0, 1]) {
          if (left[i]-- > 0) continue;
          left[i] = rng.between(1, 10);
          const way = rng.chance(0.6) ? (m.fighters[i].x > 0 ? LEFT : RIGHT) : rng.int(3), updown = rng.pick([0, 0, UP, DOWN]);
          bits[i] = way | updown | (rng.chance(0.2) ? JUMP : 0) | (rng.chance(0.45) ? LIGHT : 0) | (rng.chance(0.25) ? HEAVY : 0) | (rng.chance(0.08) ? DODGE : 0);
        }
        m.step(bits); twin.step([mirror(bits[1]), mirror(bits[0])]);
        hits += m.events.filter(e => e.type === 'HIT').length;
        for (const i of [0, 1]) {
          const f = m.fighters[i], g = twin.fighters[1 - i], apart = Math.abs(f.x + g.x) + Math.abs(f.y - g.y) + Math.abs(f.damage - g.damage);
          if (f.state !== g.state || f.face !== -g.face || f.hitstun !== g.hitstun || apart > 0.5) assert.fail(`seed ${seed}, tick ${t}: ${f.state} and ${g.state}, ${apart} apart`);
        }
      }
    }
    assert.ok(hits > 50, `${hits} hits`);
  });

  test('the KO table prints', () => {
    const tool = fileURLToPath(new URL('../tools/ko-table.mjs', import.meta.url));
    const run = (...args) => execFileSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
    assert.match(run('unarmed.dsig'), /unarmed\.dsig/);
    const [punch] = JSON.parse(run('unarmed.ssig', '--json'));
    assert.ok(punch.edge > 0 && punch.edge < punch.centre, 'the edge is the more dangerous place');
  });
});

describe('hitbox baker', () => {
  /** A move whose clip belongs to the mannequin, the development figure with standard proportions. */
  const rigged = (slot, over = {}) => ({ id: `mannequin.blade.${slot}`, charId: 'mannequin', weapon: 'blade', slot, active: 4, recovery: 12, landHits: [],
    hits: [{ src: 'weapon', from: 0, to: over.active ?? 4, pad: 6 }], ...over });
  const blade = t => poseAt({ charId: 'mannequin', weapon: 'blade', clip: 'slash', t }).points;
  const distance = (c, { x, y }) => Math.sqrt(segSegDist2(c[0], c[1], c[2], c[3], x, y, x, y)) - c[4];

  // Clips that exist only here: a whirl faster than anything in the game, and a fall.
  mannequinClips.whirl = { kind: 'attack', keys: [[0, { aN: 0, eN: 1, w: 0, spin: 0 }], [1, { spin: 0 }, 'lin'], [2, { spin: 720 }, 'lin'], [3, { spin: 720 }]] };
  mannequinClips.plunge = { kind: 'attack', keys: [[0, { aN: -90, w: -90 }], [1.05, { aN: 80, eN: 1, w: 90 }, 'in'], [1.98, { aN: 80, eN: 1, w: 90 }], [2, { aN: 60, w: 70 }], [3, { aN: -90 }]] };

  test('the newest capsule of every tick wraps the drawn blade, padded and not a bit more', () => {
    const [ticks] = bakeMove(rigged('slash')).shapes;
    for (let k = 0; k < 4; k++) {
      const { weaponBase: b, weaponTip: t } = blade(1 + k / 4), [capsule] = ticks[k], beyond = { x: t.x + (t.x - b.x) / 60 * 6, y: t.y + (t.y - b.y) / 60 * 6 };
      assert.equal(capsule[4], 13);
      for (const p of [b, t]) assert.ok(distance(capsule, p) <= 1, `tick ${k} leaves out part of the blade`);
      near(distance(capsule, beyond), 0, 1.5);
    }
  });

  test('whoever the blade passes through is hit on that very tick, however fast it is', () => {
    const active = 3, [ticks] = bakeMove(rigged('whirl', { active })).shapes, rng = new Rng(3);
    const path = k => Array.from({ length: 65 }, (_, i) => 1 + (k - i / 64) / active).filter(t => t >= 1).map(t => {
      const { weaponBase: b, weaponTip: p } = poseAt({ charId: 'mannequin', weapon: 'blade', clip: 'whirl', t }).points;
      return [b.x, b.y, p.x, p.y];
    });
    let passed = 0;
    for (let k = 0; k < active; k++) {
      const swept = path(k);
      for (let i = 0; i < 400; i++) {
        const body = hurtShape({ x: rng.range(-190, 190), y: rng.range(-120, 180) });
        if (!swept.some(c => capsulesHit(...c, 1, ...body))) continue; // the bare edge, without the padding
        passed++;
        assert.ok(ticks[k].some(c => capsulesHit(...c, ...body)), `tick ${k}: the blade went through ${body}`);
      }
    }
    assert.ok(passed > 300);
  });

  test('slow parts get by with one capsule, and a pose that stands still is written once', () => {
    const [kick] = bakeMove(rigged('kick', { weapon: 'unarmed', active: 3, hits: [{ src: 'footN', from: 0, to: 3 }] })).shapes;
    assert.deepEqual(kick.map(tick => tick.length), [1, 2, 1], 'only while the leg shoots out does it need a second one');
    const [fall] = bakeMove(rigged('plunge', { active: 90, untilLand: true })).shapes;
    assert.ok(fall.length < 10, `${fall.length} ticks for a fall that holds its pose after five`);
    assert.deepEqual(fall.at(-1).length, 1);
    assert.ok(fall.at(-1)[0][3] > -20, 'the blade points down');
  });

  test('every source of the schema can be baked', () => {
    for (const src of BAKED_SOURCES) {
      for (const weapon of src === 'chain' ? ['scythe'] : src === 'weapon' ? WEAPONS : ['unarmed', 'fists']) {
        const { shapes, warning } = bakeMove(rigged('slash', { weapon, hits: [{ src, from: 1, to: 3 }] }));
        assert.equal(warning, null);
        assert.ok(shapes[0].length > 0 && shapes[0].flat().every(c => c.length === 5 && c.every(Number.isInteger) && c[4] > 0), `${src} of ${weapon}`);
      }
    }
  });

  test('manual hits stay out of it, and a missing clip is a warning', () => {
    assert.deepEqual(bakeMove(rigged('slash', { hits: [{ src: 'manual' }] })), { shapes: null, warning: null });
    const mixed = bakeMove(rigged('slash', { hits: [{ src: 'manual' }, { src: 'weapon', from: 0, to: 1 }] })).shapes;
    assert.deepEqual([mixed.length, mixed[0].length, mixed[1].length], [2, 0, 1]);
    const { shapes, warning } = bakeMove(rigged('nowhere'));
    assert.equal(shapes, null);
    assert.match(warning, /mannequin\.blade\.nowhere: has no clip yet/);
  });

  test('same shapes, same bytes; a scope is a weapon, a character or a move', () => {
    const a = { 'blade.sair': [[[[1, 2, 3, 4, 5]]]], 'blade.dair': [[], [[[-1, 0, 2, 3, 9]], []]] }, b = Object.fromEntries(Object.entries(a).reverse());
    assert.equal(format(a), format(b));
    assert.deepEqual(parse(format(a)), a);
    assert.deepEqual(parse(format({})), {});
    assert.deepEqual(['blade.sair', 'sorrel.blade.nsig', 'sorrel.bow.nsig', 'bladex.sair'].filter(id => inScope(id, ['blade', 'sorrel.bow'])), ['blade.sair', 'sorrel.bow.nsig']);
  });

  test('replaces only what was asked for, and notices when it is out of date', () => {
    const dir = mkdtempSync(join(tmpdir(), 'clashborne-bake-')), file = join(dir, 'baked.js'), { log, warn } = console;
    const theirs = { 'lance.sair': [[[[1, 1, 1, 1, 1]]]], 'mannequin.blade.gone': [[[[2, 2, 2, 2, 2]]]] };
    console.log = console.warn = () => {};
    try {
      writeFileSync(file, format(theirs));
      MOVES.set('mannequin.blade.slash', rigged('slash'));
      const only = ['--only', 'mannequin', '--out', file];
      assert.equal(bake([...only, '--check']), 1);
      assert.deepEqual(parse(readFileSync(file, 'utf8')), theirs, 'checking changes nothing');
      assert.equal(bake([...only]), 0);
      const now = parse(readFileSync(file, 'utf8'));
      assert.deepEqual(Object.keys(now), ['lance.sair', 'mannequin.blade.slash']);
      assert.deepEqual(now['lance.sair'], theirs['lance.sair']);
      assert.equal(bake([...only, '--check']), 0);
      MOVES.set('mannequin.blade.slash', rigged('slash', { active: 5 }));
      assert.equal(bake([...only, '--check']), 1, 'the frame data has changed');
    } finally { Object.assign(console, { log, warn }); rmSync(dir, { recursive: true }); }
  });

  test('broken frame data is reported and skipped, and keeps the shapes it had', async () => {
    await reloadMoves('broken'); // the registry now reads this copy of the file, which the test may spoil
    const { default: lanceData } = await import('../src/data/moves/lance.js?v=broken'), before = lanceData.nlight;
    const dir = mkdtempSync(join(tmpdir(), 'clashborne-bake-')), file = join(dir, 'baked.js'), { log, warn } = console, said = [];
    const old = { 'lance.nlight': [[[[1, 1, 1, 1, 1]]]] };
    console.log = () => {}; console.warn = line => said.push(line);
    try {
      writeFileSync(file, format(old));
      lanceData.nlight = move({ hits: [{ ...hit({ src: 'elbow' }), shapes: undefined }] });
      MOVES.set('lance.nlight', compileMove({ id: 'lance.nlight', weapon: 'lance', slot: 'nlight', data: lanceData.nlight }));
      assert.equal(bake(['--only', 'lance.nlight', '--out', file]), 0);
      assert.ok(said.some(line => /lance\.nlight: hit 0: unknown src elbow/.test(line)));
      assert.deepEqual(parse(readFileSync(file, 'utf8')), old);
    } finally {
      Object.assign(console, { log, warn }); rmSync(dir, { recursive: true });
      if (before) lanceData.nlight = before; else delete lanceData.nlight;
    }
  });

  test('many at once lose nothing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'clashborne-bake-')), file = join(dir, 'baked.js').replaceAll('\\', '/');
    const tool = new URL('../tools/bake-hitboxes.mjs', import.meta.url).href, workers = 5, rounds = 4;
    writeFileSync(file, format({}));
    const worker = n => promisify(execFile)(process.execPath, ['--input-type=module', '-e', `
      import { readFileSync } from 'node:fs';
      const { format, lock, parse, writeAtomically } = await import('${tool}');
      for (let i = 0; i < ${rounds}; i++) {
        const release = await lock(), data = parse(readFileSync('${file}', 'utf8'));
        data['w${n}.' + i] = [[[[${n}, i, 0, 0, 1]]]];
        writeAtomically('${file}', format(data));
        release();
      }`]);
    try {
      await Promise.all(Array.from({ length: workers }, (_, n) => worker(n)));
      assert.equal(Object.keys(parse(readFileSync(file, 'utf8'))).length, workers * rounds);
    } finally { rmSync(dir, { recursive: true }); }
  });

  test('a hit that still has to be baked is a warning, not a problem', () => {
    const source = Object.fromEntries([...['unarmed', ...WEAPONS].map(w => [w, {}]), ...CHARACTER_IDS.map(c => [`sig-${c}`, {}])]), warnings = [];
    // The tenth hit, because the shipped moves have baked shapes under the same ids, but none of them hits ten times.
    source.blade = { nlight: move({ hits: [...Array(9).fill(hit()), { ...hit({ src: 'weapon', pad: 8 }), shapes: undefined }] }), slight: move() };
    assert.deepEqual(validateMoves(source, warnings), []);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /^blade\.nlight: hit 9 \(weapon\) is not baked yet/);
  });
});
