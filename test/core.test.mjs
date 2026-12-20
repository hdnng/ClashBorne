import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/sim/match.js';
import { BODY, IN, PHASE, ST } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';
import { q } from '../src/sim/fixed.js';
import { Rng } from '../src/sim/rng.js';
import { hashValue } from '../src/sim/hash.js';
import { canAct, setState, topSpeed } from '../src/sim/fighter.js';
import { groundUnder, isSupported, moveFighter } from '../src/sim/physics.js';
import { onLandedHit } from '../src/sim/dodge.js';
import { createLoop } from '../src/core/loop.js';
import { ReplayReader, playReplay } from '../src/core/replay.js';
import { runHeadless } from '../src/core/headless.js';
import { getCharacter } from '../src/data/characters.js';
import { BRIDGE } from '../src/data/stages/lantern.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { T } from '../src/data/tuning.js';

const { LEFT, RIGHT, UP, DOWN, JUMP, LIGHT, HEAVY, DODGE, DASH, TAUNT } = IN;

// ── Helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A quiet match: no countdown, items or time limit. Fighter 0 acts, the others stand around. */
const arena = (over = {}) => new Match({ stageId: 'observatory', countdown: false, weapons: false, gadgets: false, timeLimit: 0, ...over });
const slotsOf = (n, team = i => i) => Array.from({ length: n }, (_, i) => ({ charId: ['sorrel', 'veyra', 'tavi', 'brannoc'][i], team: team(i) }));

/** Step `ticks` times. `bits` is what fighter 0 presses: a number or a function of the step. Returns the events, each with its tick. */
function play(m, ticks, bits = 0, look) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    m.step([typeof bits === 'function' ? bits(i) : bits]);
    for (const ev of m.events) events.push({ ...ev, tick: m.tick });
    look?.(m.fighters[0], i);
  }
  return events;
}
/** Step until `done(fighter 0)`, and return how many ticks that took. */
function until(m, done, bits = 0, limit = 600) {
  for (let i = 1; i <= limit; i++) { play(m, 1, bits); if (done(m.fighters[0])) return i; }
  throw new Error(`Never happened. State: ${m.fighters[0].state} at ${m.fighters[0].x}, ${m.fighters[0].y}`);
}
/** Hang a fighter in the air. */
function place(f, x, y, over = {}) {
  Object.assign(f, { x, y, px: x, py: y, vx: 0, vy: 0, grounded: false, ground: -1, state: ST.AIR, stateT: 0, lag: 0, wall: 0, hitstun: 0 }, over);
}
/** Stand a fighter on platform `ground`. */
function stand(m, f, x, ground = 0) { place(f, x, m.stage.platforms[ground].y, { grounded: true, ground, state: ST.IDLE }); }
const ofType = (events, type) => events.filter(ev => ev.type === type);
const near = (got, want, tolerance, what = '') => assert.ok(Math.abs(got - want) <= tolerance, `${what} got ${got}, want ${want} ± ${tolerance}`);

function withSpeedStat(spd, body) {
  const { stats } = getCharacter('sorrel'), before = stats.spd;
  stats.spd = spd;
  try { body(); } finally { stats.spd = before; }
}
/** Height of a jump: full launch speed on the first tick, one step of gravity less on every later one. */
function jumpHeight(launch) {
  let h = 0;
  for (let v = launch; v > 0; v -= T.move.gravity) h += v;
  return h;
}

// ── Movement ────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('walk, run, dash and air speeds follow the formulas for SPD 3 and 9', () => {
  for (const spd of [3, 9]) withSpeedStat(spd, () => {
    const n = spd - 5.5, walk = 4.4 + 0.12 * n, run = 8.2 + 0.38 * n, dash = 13.6 + 0.35 * n, air = 7.9 + 0.3 * n;
    const m = arena(), f = m.fighters[0];
    play(m, 10, RIGHT);
    assert.equal(f.state, ST.WALK);
    near(f.vx, walk, 0.001, 'walk');
    play(m, 20, RIGHT);
    assert.equal(f.state, ST.RUN);
    near(f.vx, run, 0.001, 'run');
    const x = f.x;
    play(m, 10, RIGHT);
    near(f.x - x, run * 10, 0.05, 'distance over 10 ticks');

    stand(m, f, -600); f.vx = 0;
    play(m, 1);
    const [ev] = ofType(play(m, 1, RIGHT | DASH), EV.DASH);
    assert.deepEqual([ev.id, ev.dir], [0, 1]);
    near(f.vx, dash, 0.001, 'dash');
    assert.equal(f.state, ST.DASH);

    place(f, -600, -900);
    play(m, 30, RIGHT);
    near(f.vx, air, 0.001, 'air');
  });
});

test('walking becomes running after 16 ticks of holding, also in a landing', () => {
  const m = arena(), f = m.fighters[0];
  assert.equal(until(m, g => g.state === ST.RUN, RIGHT), T.move.walkToRun + 1, 'the first tick presses, 16 more hold');
  place(f, 0, -60);
  until(m, g => g.grounded, RIGHT);
  assert.equal(f.state, ST.LAND);
  const before = f.vx;
  play(m, T.move.landLag, RIGHT);
  assert.equal(f.state, ST.RUN, 'straight out of the landing');
  assert.ok(f.vx >= before - 0.6 && f.vx > 7, `kept the momentum: ${before} → ${f.vx}`);
});

test('a double-tap dashes, a slow one does not, and the dash turns into a run', () => {
  for (const [gap, dashes] of [[3, true], [T.move.doubleTap - 1, true], [T.move.doubleTap + 1, false]]) {
    const m = arena(), f = m.fighters[0];
    // tap for 2 ticks, release, tap again `gap` ticks after the first press
    const events = play(m, gap + 8, i => (i < 2 || i >= gap ? RIGHT : 0));
    assert.equal(ofType(events, EV.DASH).length, dashes ? 1 : 0, `gap ${gap}`);
    if (dashes) { play(m, T.move.dashTicks, RIGHT); assert.equal(f.state, ST.RUN); }
  }
  const m = arena();
  assert.equal(ofType(play(m, 10, i => (i < 2 ? RIGHT : i > 3 ? LEFT : 0)), EV.DASH).length, 0, 'two different directions are no double-tap');
});

test('a dash lasts 11 ticks, opens for other actions on tick 4, and cannot be chained the same way', () => {
  for (const [button, state] of [[JUMP, ST.JUMPSQUAT], [LIGHT, ST.ATTACK], [HEAVY, ST.ATTACK], [DODGE, ST.DODGE]]) {
    const m = arena();
    play(m, 1, RIGHT | DASH);
    assert.equal(until(m, f => f.state === state, RIGHT | button), T.move.dashCancel, `${state}: pressed at once, waits for tick 4`);
    const run = arena();
    play(run, 30, RIGHT);
    assert.equal(until(run, f => f.state === state, RIGHT | button), 1, `${state} out of a run, at once`);
  }
  const m = arena();
  play(m, 1, RIGHT | DASH);
  assert.equal(until(m, f => f.state !== ST.DASH, RIGHT), T.move.dashTicks);

  const n = arena(), events = play(n, 60, i => RIGHT | (i % 2 ? DASH : 0)), starts = ofType(events, EV.DASH).map(ev => ev.tick);
  assert.ok(starts.length >= 2);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 2 * T.move.dashTicks, `dashes at ${starts}`);

  const back = arena(), turn = play(back, 12, i => (i < 5 ? RIGHT | (i === 0 ? DASH : 0) : LEFT | (i === 5 ? DASH : 0)));
  assert.deepEqual(ofType(turn, EV.DASH).map(ev => ev.dir), [1, -1], 'the other way is open at once');
});

test('turning is instant while walking and skids while running', () => {
  const m = arena(), f = m.fighters[0];
  play(m, 8, RIGHT);
  assert.equal(ofType(play(m, 1, LEFT), EV.SKID).length, 0);
  assert.equal(f.state, ST.WALK);
  assert.equal(f.face, -1);
  near(f.vx, -topSpeed(f, 'walk'), 0.001, 'at full speed on the first tick');

  play(m, 30, RIGHT);
  const [skid] = ofType(play(m, 1, LEFT), EV.SKID);
  assert.deepEqual([skid.dir, skid.surface], [1, 'stone']);
  assert.equal(f.face, 1, 'braking, still facing the old way');
  assert.equal(until(m, g => g.state !== ST.SKID, LEFT), T.move.skidTicks);
  assert.deepEqual([f.state, f.face], [ST.RUN, -1]);
});

test('letting go stops within a few steps', () => {
  const m = arena(), f = m.fighters[0];
  play(m, 40, RIGHT);
  const x = f.x, v = f.vx;
  until(m, g => g.vx === 0 && g.state === ST.IDLE);
  near(f.x - x, v * v / (2 * T.move.skid), 5, 'skid distance');
});

// ── Jumping and falling ─────────────────────────────────────────────────────────────────────────────────────────────────

test('jump heights follow the formula and do not depend on SPD', () => {
  for (const spd of [3, 9]) withSpeedStat(spd, () => {
    const m = arena(), f = m.fighters[0];
    let top = 0;
    const events = play(m, 60, JUMP, g => { top = Math.min(top, g.y); });
    const [jump] = ofType(events, EV.JUMP);
    assert.deepEqual([jump.tick, jump.kind], [1 + T.jump.squat, 'ground'], '3 ticks of squat');
    near(-top, jumpHeight(T.jump.ground), 0.2, 'ground jump');
    near(-top, T.jump.ground ** 2 / (2 * T.move.gravity), T.jump.ground / 2 + 0.5, 'v² / 2g');

    play(m, 1); // let go of the button
    place(f, 0, -300, { airJumps: 2 });
    const { y } = f;
    top = y;
    const second = play(m, 30, i => (i === 0 ? JUMP : 0), g => { top = Math.min(top, g.y); });
    assert.equal(ofType(second, EV.JUMP)[0].kind, 'air');
    assert.equal(f.airJumps, 1);
    near(y - top, jumpHeight(T.jump.air), 0.2, 'air jump');
  });
});

test('letting go of Jump within 7 ticks cuts the rise', () => {
  const rise = hold => {
    const m = arena();
    let top = 0;
    play(m, 70, i => (i < hold ? JUMP : 0), f => { top = Math.min(top, f.y); });
    return -top;
  };
  const full = jumpHeight(T.jump.ground), release = after => rise(T.jump.squat + after); // `after` ticks past the takeoff
  near(rise(1), jumpHeight(T.jump.ground * T.jump.shortHop), 0.2, 'a tap');
  let last = release(0);
  for (let after = 1; after <= T.jump.shortHopWindow; after++) {
    assert.ok(release(after) > last && release(after) < full - 5, `${after} ticks: ${release(after)}`);
    last = release(after);
  }
  near(release(T.jump.shortHopWindow + 1), full, 0.2, 'after the window nothing is cut');
});

test('three jumps and no more, and all of them come back on landing', () => {
  const m = arena(), f = m.fighters[0];
  const events = play(m, 140, i => (i % 12 < 6 ? JUMP : 0));
  assert.deepEqual(ofType(events, EV.JUMP).slice(0, 3).map(ev => ev.kind), ['ground', 'air', 'air']);
  assert.ok(ofType(events, EV.JUMP).filter(ev => ev.kind === 'air').length <= 4);
  until(m, g => g.grounded);
  assert.deepEqual([f.airJumps, f.recoveryUsed, f.airDodgeUsed, f.wallJumps], [2, false, false, 0]);
});

test('gravity, terminal speed and fast-fall', () => {
  const m = arena(), f = m.fighters[0];
  place(f, 0, -900);
  play(m, 60);
  near(f.vy, T.move.maxFall, 1e-9);
  const [fast] = ofType(play(m, 1, DOWN), EV.FASTFALL);
  assert.equal(fast.id, 0);
  assert.equal(f.vy, T.move.fastFall);

  // Down held since the way up: fast-falls as soon as the peak allows it, not earlier.
  const n = arena(), g = n.fighters[0];
  place(g, 0, -300, { vy: -10 });
  const [late] = ofType(play(n, 30, DOWN, h => { if (h.fastFall && h.stateT < 5) assert.fail('too early'); }), EV.FASTFALL);
  assert.equal(late.tick, Math.ceil((10 + T.move.fastFallFrom) / T.move.gravity) + 1);
});

test('landing: lag grows with the speed, the event carries speed and surface', () => {
  const land = (y, bits) => {
    const m = arena(), f = m.fighters[0];
    place(f, 0, y);
    const events = [];
    while (!f.grounded) events.push(...play(m, 1, bits));
    return { ev: ofType(events, EV.LAND)[0], lag: f.lag, f, m };
  };
  const soft = land(-40, 0), hard = land(-400, i => DOWN);
  assert.ok(soft.ev.speed < T.move.hardLandSpeed && soft.lag === T.move.landLag);
  assert.deepEqual([hard.ev.speed, hard.ev.surface, hard.lag], [T.move.fastFall, 'stone', T.move.hardLandLag]);
  assert.equal(until(soft.m, canAct), T.move.landLag);
});

test('a press during lag is executed on the first possible tick, whenever it was made', () => {
  const lag = T.move.hardLandLag;
  for (const [button, type, delay] of [[JUMP, EV.JUMP, T.jump.squat], [DODGE, EV.DODGE, 0], [LIGHT, EV.ATTACK, 0], [HEAVY, EV.ATTACK, 0], [DASH, EV.DASH, 0]]) {
    for (let at = 1; at <= lag; at++) {
      const m = arena(), f = m.fighters[0];
      place(f, 0, -400, { fastFall: true });
      until(m, g => g.grounded);
      assert.equal(f.lag, lag);
      const landing = m.tick, events = play(m, lag + delay, i => (i === at - 1 ? button : 0));
      assert.deepEqual(ofType(events, type).map(ev => ev.tick), [landing + lag + delay], `${type} pressed on tick ${at} of the lag`);
    }
  }
  // Hitstop does not eat presses either.
  const m = arena(), f = m.fighters[0];
  f.hitstop = 14;
  play(m, 14, i => (i === 1 ? JUMP : 0));
  assert.deepEqual([f.state, f.hitstop], [ST.IDLE, 0]);
  play(m, 1);
  assert.equal(f.state, ST.JUMPSQUAT);
});

test('a jump pressed up to 6 ticks before landing still counts', () => {
  const jumps = early => {
    const m = arena(), f = m.fighters[0];
    place(f, 0, -60, { airJumps: 0 });
    const probe = arena(), g = probe.fighters[0];
    place(g, 0, -60, { airJumps: 0 });
    const landing = until(probe, h => h.grounded);
    play(m, landing, i => (i === landing - early ? JUMP : 0));
    assert.ok(f.grounded);
    return ofType(play(m, 10), EV.JUMP).length;
  };
  assert.equal(jumps(T.buffer.jump - 1), 1);
  assert.equal(jumps(T.buffer.jump + 2), 0);
});

// ── Platforms ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('soft platforms: through from below, landing from above, dropping with Down', () => {
  const m = arena({ stageId: 'sunspire' }), f = m.fighters[0], ledge = m.stage.platforms[1];
  stand(m, f, -300);
  let passed = false;
  const events = play(m, 60, i => (i < 20 ? JUMP : 0), g => { if (g.vy < 0 && g.y < ledge.y) passed = true; });
  assert.ok(passed, 'rose through it');
  assert.deepEqual([f.y, f.ground, f.grounded], [ledge.y, 1, true]);
  assert.equal(ofType(events, EV.LAND).length, 1);

  assert.equal(until(m, g => !g.grounded, DOWN), T.move.dropDelay + 1);
  until(m, g => g.grounded, DOWN);
  assert.deepEqual([f.y, f.ground], [0, 0], 'fell to the ground');
  play(m, 30, i => (i % 8 < 4 ? DOWN : 0));
  assert.deepEqual([f.y, f.grounded], [0, true], 'solid ground stays solid');
});

test('Down as the first half of a down attack does not drop through', () => {
  const m = arena({ stageId: 'sunspire' }), f = m.fighters[0];
  stand(m, f, -300, 1);
  play(m, 60, i => (i < 2 ? DOWN : i < 8 ? DOWN | LIGHT : 0), g => assert.ok(g.grounded));
  assert.equal(f.y, -190);
  assert.equal(f.stats.attacks, 1);
});

test('nothing tunnels through a 16 wu platform at 70 wu per tick', () => {
  const m = arena({ stageId: 'sunspire' }), f = m.fighters[0], ledge = m.stage.platforms[1];
  for (let gap = 0; gap < 70; gap += 0.37) {
    for (const vx of [-40, 0, 40]) {
      place(f, -300 - vx * gap / 70, ledge.y - gap, { vx, vy: 70 });
      moveFighter(m, f);
      assert.ok(f.grounded && f.y === ledge.y && f.ground === 1, `from ${gap} above`);
    }
    place(f, -300, ledge.y + gap, { vy: -70 });
    moveFighter(m, f);
    assert.ok(!f.grounded, 'and from below nothing is in the way');
    near(f.y, ledge.y + gap - 70, 1e-9);
  }
  place(f, ledge.x1 + 1, ledge.y - 10, { vy: 70 });
  moveFighter(m, f);
  assert.ok(!f.grounded, 'one step beyond the edge there is no platform');
});

/**
 * How deep a body reaches into a block, negative when it stays clear. Takes the body apart into horizontal slices 1 wu high: a slow way to
 * ask the question that has nothing in common with the fast one.
 */
function overlap(p, x, y) {
  let depth = -Infinity;
  for (let h = 0; h <= BODY.BOX_H; h++) {
    const w = Math.min(BODY.HALF_W, h, BODY.BOX_H - h), at = y - h;
    depth = Math.max(depth, Math.min(at - p.y, p.y + p.h - at, x + w - p.x0, p.x1 - x + w));
  }
  return depth;
}

test('swept collision agrees with brute force for 2500 random flights', () => {
  const m = arena({ stageId: 'foundry' }), f = m.fighters[0], block = m.stage.platforms[0], rng = new Rng(5);
  m.stage.platforms.length = 1;
  let blocked = 0, clear = 0;
  for (let i = 0; i < 2500; i++) {
    let x, y;
    do { x = q(rng.range(-560, 560)); y = q(rng.range(-60, 450)); } while (overlap(block, x, y) > 0);
    const angle = rng.range(0, 2 * Math.PI), speed = rng.range(0, 99), vx = q(speed * Math.cos(angle)), vy = q(speed * Math.sin(angle));
    place(f, x, y, { vx, vy });
    moveFighter(m, f);
    const what = `${x},${y} by ${vx},${vy} → ${f.x},${f.y}`;
    assert.ok(overlap(block, f.x, f.y) < 0.75, `ends inside: ${what}`); // half a slice of tolerance

    let deepest = -Infinity;
    for (let k = 1; k <= 100; k++) deepest = Math.max(deepest, overlap(block, x + vx * k / 100, y + vy * k / 100));
    const free = Math.abs(f.x - x - vx) < 1e-6 && Math.abs(f.y - y - vy) < 1e-6;
    if (deepest > 1) { blocked++; assert.ok(!free, `passes through: ${what}`); }
    if (deepest < -1) { clear++; assert.ok(free, `stopped by nothing: ${what}`); }
  }
  assert.ok(blocked > 400 && clear > 1200, `${blocked} blocked, ${clear} clear`);
});

test('walls and undersides stop a fighter, or throw one in hitstun back', () => {
  const m = arena({ stageId: 'sunspire' }), f = m.fighters[0], block = m.stage.platforms[0];
  const wall = block.x1 + BODY.HALF_W, low = block.y + block.h + BODY.BOX_H;
  for (let gap = 0; gap < 70; gap += 0.61) {
    place(f, wall + gap, 120, { vx: -70 });
    moveFighter(m, f);
    assert.deepEqual([f.x, f.vx, f.wall], [wall, 0, -1], `gap ${gap}`);
    place(f, 100, low + gap, { vy: -70 });
    moveFighter(m, f);
    assert.deepEqual([f.y, f.vy], [low, 0]);

    place(f, wall + gap, 120, { vx: -70, state: ST.TUMBLE, hitstun: 30 });
    moveFighter(m, f);
    near(f.vx, 42, 1e-9, 'wall bounce ×0.6');
    near(f.x, wall + (70 - gap) * 0.6, 1e-6, 'the rest of the tick is spent on the way back');
    place(f, 100, low + gap, { vy: -70, state: ST.TUMBLE, hitstun: 30 });
    moveFighter(m, f);
    near(f.vy, 42, 1e-9, 'underside bounce ×0.6');
  }
});

test('reeling fighters bounce off the ground when fast and settle when slow', () => {
  const m = arena(), f = m.fighters[0];
  place(f, 0, -10, { vy: 20, vx: 3, state: ST.TUMBLE, hitstun: 30 });
  moveFighter(m, f);
  assert.equal(f.grounded, false);
  near(f.vy, -11, 1e-9, '×0.55');
  assert.equal(f.vx, 3);
  assert.equal(m.events.filter(ev => ev.type === EV.LAND).length, 1, 'dust and sound');
  place(f, 0, -5, { vy: 7.9, vx: 3, state: ST.HURT, hitstun: 30 });
  moveFighter(m, f);
  assert.deepEqual([f.grounded, f.y, f.vy, f.state], [true, 0, 0, ST.HURT]);
});

test('the body slides around the corners of a block without losing height or speed', () => {
  const m = arena(), f = m.fighters[0], block = m.stage.platforms[0];
  place(f, block.x1 + 0.5, -5, { vy: 12 });
  for (let i = 0; i < 6; i++) moveFighter(m, f);
  near(f.y, -5 + 6 * 12, 1e-6, 'fell at full speed');
  near(f.x, block.x1 + BODY.HALF_W, 1e-6, 'and ended up beside the wall');
  assert.equal(f.vy, 12);

  place(f, block.x1 + BODY.HALF_W, 15, { vx: -5, vy: -12 });
  for (let i = 0; i < 5; i++) moveFighter(m, f);
  assert.deepEqual([f.x, f.y], [block.x1 + BODY.HALF_W - 25, -45], 'rises over the edge without touching it');
  place(f, block.x1 + BODY.HALF_W, 15, { vx: -12, vy: -5 });
  for (let i = 0; i < 4; i++) moveFighter(m, f);
  near(f.y, -5, 1e-6);
  assert.ok(f.x < block.x1 - 5 && f.vx === -12, `pushes over the corner: ${f.x}`);
});

test('a fighter inside a block is pushed out the short way', () => {
  const m = arena({ stageId: 'foundry' }), f = m.fighters[0], block = m.stage.platforms[0];
  for (const [x, y, wantX, wantY] of [[0, 6, 0, 0], [470, 140, 500, 140], [-470, 140, -500, 140], [0, 385, 0, 392]]) {
    place(f, x, y);
    moveFighter(m, f);
    near(f.x, wantX, 1e-6); near(f.y, wantY, 1e-6);
  }
  block.x1 += 30; // the wall comes closer
  place(f, 500, 140);
  moveFighter(m, f);
  assert.equal(f.x, 530);
  block.x1 -= 30;
});

test('riding the gantry and the lift for 600 ticks is exact', () => {
  for (const index of [1, 2]) {
    const m = arena({ stageId: 'foundry' }), f = m.fighters[0], p = m.stage.platforms[index];
    stand(m, f, q(p.x0 + 61.37), index);
    const offset = f.x - p.x0;
    let moved = 0;
    const events = play(m, 600, 0, g => {
      assert.equal(g.x - p.x0, offset, 'no drift');
      assert.equal(g.y, p.y, 'no jitter');
      assert.deepEqual([g.grounded, g.ground, g.state, g.vx, g.vy], [true, index, ST.IDLE, 0, 0]);
      moved += Math.abs(p.vx) + Math.abs(p.vy);
    });
    assert.ok(moved > 400, 'the platform does move');
    assert.equal(ofType(events, EV.LAND).length, 0);

    f.hitstop = 40;
    play(m, 40, 0, g => assert.ok(g.x - p.x0 === offset && g.y === p.y, 'a frozen fighter rides along'));
    f.vx = 0;
    const from = f.x - p.x0;
    play(m, 10, RIGHT);
    near(f.x - p.x0 - from, 4.7 * 10 - 1.15 * 0.5 * 16, 3, 'walking speed is relative to the platform');
  }
});

test('landing on a platform that rises or sinks under the feet', () => {
  const m = arena({ stageId: 'foundry' }), f = m.fighters[0], lift = m.stage.platforms[2];
  for (let start = 0; start < 420; start += 23) {
    place(f, 690, lift.y - 120, { airJumps: 2, fastFall: false });
    const took = until(m, g => g.grounded, 0, 80);
    assert.ok(took > 5 && f.ground === 2 && f.y === lift.y, `start ${start}`);
    play(m, 23 - took % 23, 0, g => assert.ok(g.grounded));
  }
});

test('a jump takes the speed of the platform along', () => {
  const m = arena({ stageId: 'foundry' }), f = m.fighters[0], gantry = m.stage.platforms[1];
  stand(m, f, 0, 1);
  until(m, () => gantry.vx > 2.6);
  play(m, T.jump.squat, JUMP);
  const speed = gantry.vx;
  play(m, 1, JUMP);
  near(f.vx, speed, 0.15);
  assert.equal(f.grounded, false);
});

test('platforms that vanish drop their riders, who may still jump', () => {
  const m = arena({ stageId: 'lantern' }), [f, g] = m.fighters;
  stand(m, f, 0, 2); stand(m, g, 80, 2);
  play(m, 5);
  m.stage.vars.bridgeAt = m.tick + 1;
  assert.equal(until(m, h => !h.grounded), 1 + BRIDGE.warn);
  assert.deepEqual([f.state, g.state, g.grounded], [ST.AIR, ST.AIR, false]);
  play(m, 2);
  const [jump] = ofType(play(m, 1, JUMP), EV.JUMP);
  assert.deepEqual([jump.kind, f.airJumps], ['ground', 2], 'coyote time');
  until(m, () => m.stage.platforms[2].active, 0, 700);
});

test('running from island to bridge to island never leaves the ground', () => {
  const m = arena({ stageId: 'lantern' }), f = m.fighters[0], grounds = [];
  stand(m, f, -520);
  while (f.x < 520) play(m, 1, RIGHT, g => { assert.ok(g.grounded && isSupported(m, g)); if (grounds.at(-1) !== g.ground) grounds.push(g.ground); });
  assert.deepEqual(grounds, [0, 2, 1]);
});

test('coyote time: 5 ticks past the edge a ground jump is still a ground jump', () => {
  for (let late = 1; late <= 7; late++) {
    const m = arena(), f = m.fighters[0];
    stand(m, f, 650);
    until(m, g => !g.grounded, RIGHT);
    assert.equal(f.state, ST.AIR);
    const [jump] = ofType(play(m, late, i => RIGHT | (i === late - 1 ? JUMP : 0)), EV.JUMP);
    assert.deepEqual([jump.kind, f.airJumps], late <= T.jump.coyote ? ['ground', 2] : ['air', 1], `${late} ticks late`);
  }
});

test('braking stops at the edge, walking on does not', () => {
  for (let x = 560; x < 668; x += 3) {
    const m = arena(), f = m.fighters[0];
    stand(m, f, x); f.vx = 8; f.state = ST.RUN; f.holdT = 30;
    play(m, 60, 0, g => assert.ok(g.grounded && g.x <= 670));
    stand(m, f, x); f.vx = 8; f.dodgeCd = 0;
    play(m, 40, i => (i === 0 ? DODGE : 0), g => assert.ok(g.grounded && g.x <= 670, 'spot dodge'));
  }
  const m = arena(), f = m.fighters[0];
  stand(m, f, 640);
  until(m, g => !g.grounded, RIGHT);
  assert.ok(f.x > 670);
});

test('a jump pressed at the very edge is never lost', () => {
  const m = arena(), f = m.fighters[0];
  stand(m, f, 655); f.vx = 8.2; f.state = ST.RUN; f.holdT = 30;
  const [jump] = ofType(play(m, 5, RIGHT | JUMP), EV.JUMP);
  assert.equal(jump.kind, 'ground');
  assert.equal(f.airJumps, 2);
});

test('groundUnder finds the first surface at or below a point', () => {
  const m = arena({ stageId: 'sunspire' });
  assert.equal(groundUnder(m, -300, -400), 1);
  assert.equal(groundUnder(m, -300, -190), 1);
  assert.equal(groundUnder(m, -300, -100), 0);
  assert.equal(groundUnder(m, 0, -400), 0);
  assert.equal(groundUnder(m, 621, -400), -1);
  m.stage.platforms[1].active = false;
  assert.equal(groundUnder(m, -300, -400), 0);
});

test('fighters inside each other drift apart by the same amount, but not over an edge', () => {
  const m = arena(), [a, b] = m.fighters;
  stand(m, a, 100); stand(m, b, 100);
  let last = 0;
  play(m, 90, 0, () => {
    near(a.x + b.x, 200, 1e-9, 'symmetric');
    const gap = b.x - a.x;
    assert.ok(gap >= last && gap - last <= 2.3, 'gently');
    last = gap;
  });
  assert.ok(last > 25 && a.x < b.x);
  stand(m, a, 669); stand(m, b, 669.5);
  play(m, 60);
  assert.ok(b.x <= 670 && a.grounded && b.grounded && b.x - a.x > 20);
  stand(m, a, 0); stand(m, b, 5);
  a.hitstop = 8;
  play(m, 8);
  assert.deepEqual([a.x, b.x], [0, 5], 'a frozen fighter is not moved');
});

// ── Walls ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Fighter 0 clings to the right side of the stage. */
function atWall(over = {}) {
  const m = arena(), f = m.fighters[0];
  place(f, 700, 60, { vy: 5, ...over });
  const events = [];
  for (let i = 0; i < 40 && f.state !== ST.WALL; i++) events.push(...play(m, 1, LEFT));
  return { m, f, events };
}

test('wall cling: hold toward the wall, slide slowly, get the air dodge back', () => {
  const { m, f, events } = atWall({ airDodgeUsed: true, recoveryUsed: true, airJumps: 0, fastFall: true });
  const [ev] = ofType(events, EV.WALL_CLING);
  assert.deepEqual([f.state, f.wall, f.face, ev.side], [ST.WALL, -1, -1, -1]);
  assert.deepEqual([f.vx, f.vy], [0, q(T.wall.slide)]);
  assert.deepEqual([f.airDodgeUsed, f.recoveryUsed, f.airJumps, f.fastFall], [false, true, 0, false], 'the air dodge and nothing else');
  play(m, 10, LEFT);
  assert.equal(f.state, ST.WALL);
  play(m, 1, 0);
  assert.equal(f.state, ST.AIR, 'letting go falls');

  const down = atWall();
  play(down.m, 1, LEFT | DOWN);
  assert.ok(down.f.state === ST.AIR && down.f.vy === T.move.fastFall, 'Down lets go and drops');
  const low = atWall();
  play(low.m, 400, LEFT);
  assert.notEqual(low.f.state, ST.WALL, 'the wall ends somewhere');
});

test('no cling while rising or while just touching', () => {
  const m = arena(), f = m.fighters[0];
  place(f, 690, 200, { vy: -12 });
  play(m, 10, LEFT, g => { assert.equal(g.state, ST.AIR); assert.ok(g.vy < 0); });
  assert.equal(f.wall, -1);
  place(f, 690, 200, { vy: 3 });
  play(m, 5, 0, g => assert.equal(g.state, ST.AIR));
});

test('wall jump: away and up, steering locked, recovery refreshed, air jumps not', () => {
  const { m, f } = atWall({ recoveryUsed: true, airJumps: 0 });
  const [jump] = ofType(play(m, 1, LEFT | JUMP), EV.JUMP);
  assert.deepEqual([jump.kind, jump.face, f.face], ['wall', 1, 1]);
  assert.deepEqual([f.vx, f.vy], [T.wall.jumpX, q(-T.wall.jumpY)]);
  assert.deepEqual([f.recoveryUsed, f.airJumps, f.wallJumps], [false, 0, 1]);
  play(m, T.wall.lock - 1, LEFT);
  assert.ok(f.vx > T.wall.jumpX - 1, 'holding toward the wall does not undo it at once');
  play(m, 20, LEFT);
  assert.ok(f.vx < 0);
});

test('walls get slippery after 4 wall jumps without landing', () => {
  let power = T.wall.jumpY;
  for (let done = 0; done <= 7; done++) {
    const tired = Math.max(0, done - T.wall.freeJumps + 1), { m, f } = atWall({ wallJumps: done });
    near(f.vy, T.wall.slide + T.wall.fatigueSlide * tired, 0.001, `slide after ${done}`);
    if (tired) power *= T.wall.fatigueJump;
    play(m, 1, LEFT | JUMP);
    near(f.vy, -power, 0.001, `jump after ${done}`);
  }
});

// ── Dodges ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Dodge with `dir` held. Reports the length, the invulnerable ticks as seen by hit detection, and the way travelled. */
function dodge(m, dir, kind) {
  const f = m.fighters[0], from = { x: f.x, y: f.y }, safe = [], open = [];
  const events = play(m, 1, dir | DODGE);
  assert.equal(f.state, ST.DODGE);
  assert.equal(ofType(events, EV.DODGE)[0].kind, kind);
  let ticks = 1;
  let dx = f.x - from.x, dy = f.y - from.y;
  for (play(m, 1); f.state === ST.DODGE && ticks < 100; play(m, 1)) {
    ticks++;
    if (f.invuln > 0) safe.push(f.stateT);
    if (f.gravityCancel) open.push(f.stateT);
    dx = f.x - from.x; dy = f.y - from.y;
  }
  return { ticks, safe: [safe[0], safe.at(-1), safe.length], open: [open[0], open.at(-1)], dx, dy };
}
const decay = (speed, ticks) => Array.from({ length: ticks }, (_, t) => speed * T.dodge.dirDecay ** t).reduce((a, b) => a + b);

test('spot dodge: 24 ticks, invulnerable from 2 to 18', () => {
  const m = arena(), f = m.fighters[0], d = dodge(m, 0, 'spot');
  assert.deepEqual([d.ticks, d.safe, d.dx, d.open[0]], [24, [2, 18, 17], 0, undefined]);
  assert.equal(f.state, ST.IDLE);
  place(f, 0, -500, { dodgeCd: 0, vx: 6, vy: 8 });
  const air = dodge(m, 0, 'spot');
  assert.deepEqual([air.ticks, air.safe, air.dx], [24, [2, 18, 17], 0]);
  assert.equal(air.dy, 0, 'hovers until it is over');
  assert.deepEqual(air.open, [3, 23], 'gravity cancel');
});

test('directional dodge: 8 ways, 20 ticks, invulnerable from 1 to 14', () => {
  const reach = decay(T.dodge.dirSpeed, 20);
  for (const [bits, x, y] of [[RIGHT, 1, 0], [LEFT, -1, 0], [UP, 0, -1], [DOWN, 0, 1], [UP | RIGHT, 1, -1], [UP | LEFT, -1, -1], [DOWN | RIGHT, 1, 1], [DOWN | LEFT, -1, 1]]) {
    const m = arena();
    place(m.fighters[0], 0, -500);
    const d = dodge(m, bits, 'dir'), k = x && y ? Math.SQRT1_2 : 1;
    assert.deepEqual([d.ticks, d.safe], [20, [1, 14, 14]]);
    near(d.dx, x * k * reach, 0.1); near(d.dy, y * k * reach, 0.1);
  }
  const m = arena(), f = m.fighters[0];
  stand(m, f, 0);
  near(dodge(m, RIGHT | DOWN, 'dir').dx, reach, 0.1, 'on the ground Down is ignored');
  stand(m, f, 0); f.dodgeCd = 0;
  assert.equal(dodge(m, DOWN, 'spot').dx, 0);
});

test('cooldowns: 60 on the ground, 180 in the air, at most 60 after landing', () => {
  const second = (m, hold) => { // ticks between two dodges while mashing the button
    const events = play(m, 200, i => (i % 2 === 0 ? DODGE : 0), hold);
    const [a, b] = ofType(events, EV.DODGE);
    return b && b.tick - a.tick;
  };
  assert.equal(second(arena()), T.dodge.cooldown);

  const m = arena();
  place(m.fighters[0], 0, -500);
  const waited = second(m, f => { f.airDodgeUsed = false; if (f.state !== ST.DODGE) place(f, 0, -500, { dodgeCd: f.dodgeCd }); });
  assert.equal(waited, T.dodge.airCooldown);

  const n = arena(), f = n.fighters[0];
  place(f, 0, -30);
  play(n, 1, DODGE);
  assert.deepEqual([f.dodgeCd, f.dodgeCdMax], [180, 180]);
  until(n, g => g.grounded);
  assert.deepEqual([f.dodgeCd, f.dodgeCdMax], [60, 180], 'shortened, and the arc jumps ahead instead of starting over');
  place(f, 0, -5, { dodgeCd: 20 });
  until(n, g => g.grounded);
  assert.ok(f.dodgeCd <= 20, 'a short one is not extended');
});

test('one air dodge per airtime; landing and wall cling bring it back', () => {
  const m = arena(), f = m.fighters[0];
  const tries = () => { f.dodgeCd = 0; return ofType(play(m, 3, i => (i === 1 ? DODGE : 0)), EV.DODGE).length; };
  place(f, 0, -600);
  assert.equal(tries(), 1);
  until(m, g => g.state === ST.AIR);
  assert.equal(tries(), 0);
  until(m, g => g.grounded && canAct(g));
  assert.equal(tries(), 1);
  until(m, canAct);
  place(f, 700, 60, { vy: 5, airDodgeUsed: true });
  until(m, g => g.state === ST.WALL, LEFT);
  assert.equal(tries(), 1);
});

test('chase dodge: only inside the window, even on cooldown, once per hit', () => {
  const chase = (wait, cd) => {
    const m = arena(), f = m.fighters[0];
    place(f, 0, -700, { airDodgeUsed: true });
    onLandedHit(f);
    f.dodgeCd = f.dodgeCdMax = 180;
    for (let i = 0; i < wait; i++) { play(m, 1); f.y = -700; f.vy = 0; }
    if (cd !== undefined) f.dodgeCd = cd;
    return { m, f, ev: ofType(play(m, 1, RIGHT | DODGE), EV.DODGE)[0] };
  };
  for (const wait of [0, 30, 58]) assert.equal(chase(wait).ev.kind, 'chase', `after ${wait} ticks`);
  assert.equal(chase(60).ev, undefined, 'the window has closed');

  const a = chase(0);
  assert.deepEqual([a.f.vx, a.f.dodgeCd > 170, a.f.chaseT], [20, true, 0], 'a longer cooldown keeps running');
  const b = chase(0, 0);
  assert.deepEqual([b.f.dodgeCd, b.f.dodgeCdMax], [24, 24]);

  const m = arena(), f = m.fighters[0];
  onLandedHit(f);
  const d = dodge(m, RIGHT, 'chase');
  assert.deepEqual([d.ticks, d.safe], [14, [1, 9, 9]]);
  near(d.dx, decay(20, 14), 0.1);
  onLandedHit(f); f.dodgeCd = 0;
  assert.equal(dodge(m, 0, 'spot').ticks, 24, 'without a direction it is an ordinary spot dodge');
});

// ── Taunt, wind ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('a taunt holds for 10 ticks, then anything cancels it', () => {
  const m = arena(), f = m.fighters[0];
  assert.equal(ofType(play(m, 1, TAUNT), EV.TAUNT).length, 1);
  play(m, 9, RIGHT);
  assert.equal(f.state, ST.TAUNT);
  play(m, 1, RIGHT);
  assert.equal(f.state, ST.WALK);
  const n = arena();
  play(n, 1, TAUNT);
  assert.equal(until(n, g => g.state === ST.IDLE), T.taunt.ticks);
});

test('wind pushes everyone, less on the ground, and levels off', () => {
  const m = arena({ stageId: 'foundry' }), [f, g] = m.fighters;
  m.stage.data = { ...m.stage.data, step: stage => { stage.wind = 0.24; } };
  stand(m, f, -200); place(g, -300, -900);
  play(m, 4);
  near(g.vx, 4 * 0.34, 0.15, 'picks up speed by its strength');
  play(m, 40, 0, () => { g.y = -900; g.vy = 0; });
  const air = g.vx, ground = f.vx;
  assert.ok(air > 2 && air < 4, `in the air ${air}`);
  near(ground / air, 0.4, 0.01);
  play(m, 400, 0, () => { g.x = 0; g.y = -900; g.vy = 0; });
  assert.ok(g.vx === air && f.grounded, 'and an idle fighter stops at the edge');
});

// ── Stocks ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Throw fighter `id` out of the arena on the next tick. */
function eject(m, id, over = {}) { place(m.fighters[id], 0, 700, over); }

test('KO: events, credit, held items, 70 ticks, platform, invulnerability', () => {
  const m = arena(), [f, g] = m.fighters;
  play(m, 600);
  Object.assign(f, { lastHitBy: 1, lastHitT: m.tick - 478, weapon: 'blade', gadget: 'bomb' });
  eject(m, 0, { damage: 133, recoveryUsed: true, airJumps: 0 });
  const events = play(m, 1), [ko] = ofType(events, EV.KO), [lost] = ofType(events, EV.STOCK_LOST);
  assert.deepEqual({ ...ko }, { type: 'KO', id: 0, by: 1, x: 0, y: 660, side: 'b', damage: 133, selfDestruct: false, last: false, tick: m.tick });
  assert.deepEqual([lost.by, lost.stocksLeft, lost.damage], [1, 2, 133]);
  assert.deepEqual([f.state, f.stocks, f.weapon, f.gadget, f.out], [ST.KO, 2, 'unarmed', '', false]);
  assert.deepEqual([g.stats.kos, f.stats.falls, f.stats.selfDestructs, f.stats.koDamages], [1, 1, 0, [133]]);

  const ticks = until(m, h => h.state === ST.RESPAWN);
  assert.equal(ticks, T.match.koDelay);
  const at = m.stage.data.respawns[0];
  assert.deepEqual([f.x, f.y, f.px, f.py, f.damage, f.airJumps, f.recoveryUsed], [at.x, at.y, at.x, at.y, 0, 2, false]);
  assert.equal(ofType(play(m, 0), EV.RESPAWN).length, 0);
  let safe = 0, onPlatform = 0;
  play(m, 130, 0, h => { if (h.invuln > 0) safe++; if (h.respawnT > 0) { onPlatform++; assert.equal(h.y, at.y); } });
  assert.deepEqual([safe, onPlatform], [T.match.respawnInvuln - 1, T.match.respawnPlatform - 1], 'plus the tick of the respawn itself');
});

test('a KO long after the last hit, or after an ally\'s, is a self-destruct', () => {
  for (const [by, age, team, credited] of [[1, 479, 1, true], [1, 480, 1, false], [-1, 5, 1, false], [0, 5, 1, false], [1, 5, 0, false]]) {
    const m = arena({ mode: '2v2', slots: [{ charId: 'sorrel', team: 0 }, { charId: 'veyra', team }, { charId: 'tavi', team: 1 }, { charId: 'tavi', team: 1 }] });
    play(m, 600);
    eject(m, 0, { lastHitBy: by, lastHitT: m.tick + 1 - age });
    const [ko] = ofType(play(m, 1), EV.KO);
    assert.deepEqual([ko.by, ko.selfDestruct], credited ? [1, false] : [-1, true], `by ${by}, ${age} ticks ago, team ${team}`);
    assert.equal(m.fighters[0].stats.selfDestructs, credited ? 0 : 1);
  }
});

test('all four blast zones count, and the body is parked on the line', () => {
  for (const [x, y, side] of [[-1400, 0, 'l'], [1400, 0, 'r'], [0, -1100, 't'], [0, 700, 'b']]) {
    const m = arena(), f = m.fighters[0], b = m.stage.data.blast;
    place(f, x, y);
    const [ko] = ofType(play(m, 1), EV.KO);
    assert.equal(ko.side, side);
    assert.ok(f.x >= b.l && f.x <= b.r && f.y >= b.t && f.y <= b.b);
    assert.ok(Math.hypot(ko.x - f.x, ko.y - f.y) < 0.01);
  }
});

test('leaving the respawn platform: any wish to move or act, but not in the first 10 ticks', () => {
  const back = () => { const m = arena(); eject(m, 0); until(m, f => f.state === ST.RESPAWN); return m; };
  for (const bits of [LEFT, DOWN, JUMP, DODGE]) {
    const m = back();
    assert.equal(until(m, f => f.respawnT === 0, bits), 10, `holding ${bits}`);
  }
  const m = back(), f = m.fighters[0], events = play(m, 14, i => (i === 11 ? JUMP : 0));
  assert.deepEqual([ofType(events, EV.JUMP)[0].kind, f.airJumps], ['ground', 2], 'jumping off costs no air jump');
  const n = back();
  assert.equal(until(n, g => g.state === ST.AIR), T.match.respawnPlatform, 'it dissolves by itself');
});

// ── Phases and results ──────────────────────────────────────────────────────────────────────────────────────────────────

test('countdown: 3, 2, 1, GO, and no input before it', () => {
  const m = arena({ countdown: true }), f = m.fighters[0], x = f.x;
  assert.deepEqual([m.phase, f.state], [PHASE.COUNTDOWN, ST.INTRO]);
  const events = play(m, 180, RIGHT | JUMP);
  assert.deepEqual(events.map(ev => [ev.type, ev.n, ev.tick]), [['MATCH_START', undefined, 1], ['COUNTDOWN', 3, 1], ['COUNTDOWN', 2, 61], ['COUNTDOWN', 1, 121]]);
  assert.deepEqual([m.phase, f.state, f.x], [PHASE.COUNTDOWN, ST.INTRO, x]);
  const go = play(m, 1, RIGHT);
  assert.deepEqual([go[0].type, go[0].n, m.phase, m.clock, f.state], ['COUNTDOWN', 0, PHASE.PLAY, 1, ST.WALK]);

  const n = arena();
  assert.deepEqual([n.phase, n.fighters[0].state], [PHASE.PLAY, ST.IDLE]);
  assert.deepEqual(play(n, 1).map(ev => ev.type), ['MATCH_START']);
});

test('the last KO decides the match: FINISH for 150 ticks, the winner poses, then OVER', () => {
  const m = arena({ stocks: 1 }), [f, g] = m.fighters;
  place(g, 200, -80); // the winner is still in the air
  eject(m, 0, { damage: 90 });
  const events = play(m, 1), [ko] = ofType(events, EV.KO), [end] = ofType(events, EV.MATCH_END);
  assert.equal(ko.last, true);
  assert.deepEqual([end.winners, end.team, end.reason], [[1], 1, 'stocks']);
  assert.deepEqual([m.phase, m.result.winners, m.result.places, f.out, f.stocks], [PHASE.FINISH, [1], [2, 1], true, 0]);
  const rest = play(m, 149, 0);
  assert.equal(g.state, ST.WIN);
  assert.equal(m.phase, PHASE.FINISH);
  rest.push(...play(m, 100));
  assert.equal(m.phase, PHASE.OVER);
  assert.equal(ofType(rest, EV.MATCH_END).length + ofType(rest, EV.KO).length, 0, 'decided once');
});

test('a winner who falls off after the decision is brought back and loses nothing', () => {
  const m = arena({ stocks: 1 }), g = m.fighters[1];
  eject(m, 0);
  play(m, 1);
  place(g, 900, 400, { vy: 13 });
  const events = play(m, 140);
  assert.equal(ofType(events, EV.KO).length, 0);
  assert.equal(ofType(events, EV.RESPAWN).length, 1);
  assert.deepEqual([g.state, g.stocks, g.y], [ST.WIN, 1, 0], 'steps off the platform and celebrates on the ground');
});

test('a tumble that touches down softly turns into reeling on the feet', () => {
  const m = arena(), f = m.fighters[0];
  place(f, 0, -3, { vx: 9, vy: 4, state: ST.TUMBLE, hitstun: 20 });
  play(m, 2);
  assert.deepEqual([f.state, f.grounded, f.hitstun], [ST.HURT, true, 18]);
  assert.equal(until(m, canAct), 18);
});

test('time-out: more stocks, then less damage, then the lower id', () => {
  const decide = (a, b) => {
    const m = arena({ timeLimit: 50 });
    Object.assign(m.fighters[0], a); Object.assign(m.fighters[1], b);
    const events = play(m, 50), [end] = ofType(events, EV.MATCH_END);
    assert.deepEqual([end.tick, end.reason, m.clock], [50, 'time', 50]);
    play(m, 60);
    assert.deepEqual(m.fighters.map(f => f.state), end.winners[0] === 0 ? [ST.WIN, ST.LOSE] : [ST.LOSE, ST.WIN]);
    return end.winners[0];
  };
  assert.equal(decide({ stocks: 2, damage: 0 }, { stocks: 3, damage: 200 }), 1);
  assert.equal(decide({ stocks: 2, damage: 80 }, { stocks: 2, damage: 79 }), 1);
  assert.equal(decide({ stocks: 2, damage: 40 }, { stocks: 2, damage: 40 }), 0);

  // Waiting for the respawn counts as undamaged, because that is how the fighter will come back.
  const m = arena({ timeLimit: 50 });
  m.fighters[0].stocks = 2; m.fighters[1].stocks = 3; m.fighters[0].damage = 30;
  play(m, 20);
  eject(m, 1, { damage: 150 });
  play(m, 30);
  assert.deepEqual(m.result.winners, [1]);
  // With infinite stocks the falls decide.
  const n = arena({ timeLimit: 120, stocks: 0 });
  eject(n, 0);
  play(n, 120);
  assert.deepEqual([n.result.winners, n.fighters[0].out], [[1], false]);
});

test('a double KO on the last stock goes to whoever had less damage', () => {
  for (const [a, b, winner] of [[120, 80, 1], [80, 120, 0], [100, 100, 0]]) {
    const m = arena({ stocks: 1 });
    eject(m, 0, { damage: a }); eject(m, 1, { damage: b });
    const events = play(m, 1);
    assert.deepEqual(ofType(events, EV.KO).map(ev => ev.last), [true, true]);
    assert.deepEqual(ofType(events, EV.MATCH_END)[0].winners, [winner]);
  }
});

test('free-for-all: places follow the order of elimination', () => {
  const m = arena({ mode: 'ffa', stocks: 1, slots: slotsOf(4) });
  eject(m, 2); play(m, 10);
  eject(m, 0); play(m, 10);
  assert.equal(m.phase, PHASE.PLAY);
  eject(m, 3); play(m, 1);
  assert.deepEqual(m.result, { winners: [1], team: 1, reason: 'stocks', places: [3, 1, 4, 2] });
});

test('teams start side by side, win together, and share their place', () => {
  const m = arena({ mode: '2v2', stocks: 1, slots: slotsOf(4, i => (i < 2 ? 0 : 1)) });
  assert.deepEqual(m.fighters.map(f => Math.sign(f.x)), [-1, -1, 1, 1]);
  assert.equal(new Set(m.fighters.map(f => f.x)).size, 4);
  eject(m, 0); play(m, 1);
  assert.equal(m.phase, PHASE.PLAY);
  eject(m, 2); eject(m, 3);
  play(m, 1);
  assert.deepEqual([m.result.winners, m.result.places], [[0, 1], [1, 1, 2, 2]]);
  assert.deepEqual(arena({ mode: 'ffa', slots: slotsOf(3) }).fighters.map(f => Math.sign(f.x)), [-1, 1, -1]);
});

test('infinite stocks never end the match', () => {
  const m = arena({ stocks: 0 });
  for (let i = 0; i < 5; i++) { eject(m, 0); until(m, f => f.state === ST.RESPAWN); }
  assert.deepEqual([m.phase, m.fighters[0].out, m.fighters[0].stats.falls], [PHASE.PLAY, false, 5]);
});

// ── Determinism ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Four fighters pressing seeded random buttons. Returns { match, inputs(tick) } to drive it. */
function brawl(stageId, seed, over = {}) {
  const match = new Match({ seed, stageId, mode: 'ffa', stocks: 0, timeLimit: 0, countdown: false, slots: slotsOf(4), ...over });
  const rng = new Rng(seed * 31 + 7), bits = [0, 0, 0, 0];
  return { match, press() { for (let i = 0; i < 4; i++) if (rng.chance(0.12)) bits[i] = rng.int(2048); return bits; } };
}

test('60 seconds of random brawl, twice: identical hashes on every tick, on every stage', () => {
  for (const id of STAGE_IDS) {
    const a = brawl(id, 11), b = brawl(id, 11), other = brawl(id, 12);
    const seen = new Set();
    for (let t = 1; t <= 3600; t++) {
      a.match.step(a.press());
      if (t % 4 === 0) other.match.step(other.press()); // a third match in between: nothing may hide in module variables
      b.match.step(b.press());
      const h = a.match.hash();
      assert.equal(h, b.match.hash(), `${id} diverges at tick ${t}`);
      seen.add(h);
    }
    assert.ok(seen.size > 3590, 'and the hash does change');
    assert.notEqual(a.match.hash(), other.match.hash());
  }
});

test('random brawls stay finite, inside the blast zones and on the grid', t => {
  let ms = 0, ticks = 0;
  for (const id of STAGE_IDS) {
    const { match, press } = brawl(id, 77), b = match.stage.data.blast;
    for (let i = 0; i < 6000; i++) {
      const bits = press(), t0 = performance.now();
      match.step(bits);
      ms += performance.now() - t0; ticks++;
      for (const f of match.fighters) {
        assert.ok(Number.isInteger(f.x * 1024) && Number.isInteger(f.y * 1024) && Number.isInteger(f.vx * 1024) && Number.isInteger(f.vy * 1024), `${id} ${match.tick}`);
        assert.ok(f.x >= b.l && f.x <= b.r && f.y >= b.t && f.y <= b.b, `${id} ${match.tick} ${f.state} ${f.x} ${f.y}`);
        if (f.grounded) assert.ok(isSupported(match, f) && f.ground >= 0, `${id} ${match.tick} ${f.state} stands on nothing`);
      }
    }
  }
  t.diagnostic(`${(ms / ticks).toFixed(4)} ms per step with 4 fighters and items`);
  assert.ok(ms / ticks < 0.25, `step takes ${ms / ticks} ms`);
});

test('the hash covers every field that matters and ignores the rest', () => {
  const { match: m, press } = brawl('foundry', 3);
  for (let i = 0; i < 900; i++) m.step(press());
  assert.ok(m.items.length > 0);
  const base = m.hash();
  assert.equal(m.hash(), base);
  const changes = (object, key, what) => {
    const before = object[key];
    object[key] = typeof before === 'number' ? before + 1 : typeof before === 'string' ? `${before}!` : typeof before === 'boolean' ? !before : { changed: 1 };
    const changed = m.hash() !== base;
    object[key] = before;
    assert.equal(m.hash(), base);
    return changed || what;
  };
  const free = new Set(['px', 'py', 'stats', 'flinch', 'flinchDir']);
  for (const f of m.fighters) for (const key in f) assert.equal(changes(f, key, `fighter.${key}`), free.has(key) ? `fighter.${key}` : true);
  for (const key in m.items[0]) assert.equal(changes(m.items[0], key, key), free.has(key) ? key : true);
  for (const key of ['tick', 'phase', 'phaseT', 'clock', 'drops', 'lastUid', 'wind', 'result', 'outAt']) assert.equal(changes(m, key, key), true, key);
  for (const key of ['a', 'b', 'c', 'd']) assert.equal(changes(m.rng, key, key), true, `rng.${key}`);
  for (const key of ['x0', 'x1', 'y', 'active']) assert.equal(changes(m.stage.platforms[1], key, key), true, `platform.${key}`);
  assert.equal(changes(m.stage.vars, 'gustAt', 'gustAt'), true);
});

test('hashValue handles any plain data', () => {
  const h = v => hashValue(0, v), all = [0, 1, -1, 0.5, 1e20, NaN, Infinity, '', 'a', 'b', 'ab', true, false, null, undefined, [], [0], [[]], {}, { a: 1 }, { a: 2 }, { b: 1 }, { a: { b: 1 } }];
  assert.equal(new Set(all.map(h)).size, all.length);
  assert.equal(h(-0), h(0));
  assert.equal(h(0 / 0), h(NaN));
  assert.equal(h({ a: 1, b: [2, 'x'] }), h({ b: [2, 'x'], a: 1 }), 'key order is not state');
  assert.notEqual(h(['ab', 'c']), h(['a', 'bc']));
});

// ── Replay, headless runner ─────────────────────────────────────────────────────────────────────────────────────────────

test('a replay survives JSON, plays back identically, and pins a divergence down to the tick', () => {
  const rng = new Rng(8), bits = [0, 0, 0, 0];
  const think = (m, i) => (rng.chance(0.1) ? bits[i] = rng.int(2048) : bits[i]);
  const config = { seed: 4, stageId: 'lantern', mode: 'ffa', stocks: 0, timeLimit: 0, slots: slotsOf(4) };
  const run = runHeadless({ config, controllers: [think, think, think, think], maxTicks: 1500, record: true });
  assert.deepEqual([run.ticks, run.replay.ticks, run.replay.hashes.length], [1500, 1500, 1500]);

  const text = JSON.stringify({ ...run.replay, hashes: [] }), replay = JSON.parse(JSON.stringify(run.replay));
  assert.ok(text.length < 1500 * 4 * 3, `inputs take ${text.length} characters`);
  const back = playReplay(replay);
  assert.deepEqual([back.ok, back.divergedAt, back.ticks, back.match.hash()], [true, 0, 1500, run.hash]);

  // The same buttons with one other press in a single tick
  const forged = tick => {
    const copy = structuredClone(replay), track = copy.tracks[2] = [], reader = new ReplayReader(replay);
    for (let inputs = reader.next(); inputs; inputs = reader.next()) track.push(inputs[2] ^ (reader.tick === tick ? JUMP : 0), 1);
    return copy;
  };
  const bad = playReplay(forged(1000));
  assert.deepEqual([bad.ok, bad.divergedAt, bad.ticks], [false, 1000, 1000]);
  assert.equal(playReplay({ ...forged(1500), hashes: [], hashEvery: 1e9 }).divergedAt, 1500, 'without hashes along the way, the last one tells');
  assert.throws(() => playReplay({ ...replay, version: 99 }), /version/);
});

test('sparse hashes find the checkpoint after a divergence', () => {
  const think = m => (m.tick % 40 < 20 ? RIGHT : LEFT);
  const { replay } = runHeadless({ config: { countdown: false }, controllers: [think], maxTicks: 600, record: { hashEvery: 60 } });
  assert.equal(replay.hashes.length, 10);
  assert.equal(playReplay(replay).ok, true);
  replay.config.seed++; // another random stream
  assert.equal(playReplay(replay).divergedAt, 60);
});

test('the headless runner plays a match to its end, takes bots and functions, and can be stopped', () => {
  const walkOff = { think: () => RIGHT };
  const config = { stocks: 1, weapons: false, gadgets: false, seed: 2 };
  const done = runHeadless({ config, controllers: [walkOff] });
  assert.deepEqual([done.match.phase, done.match.result.winners, done.replay], [PHASE.OVER, [1], null]);
  assert.equal(done.hash, runHeadless({ config, controllers: [() => RIGHT] }).hash);
  let seen = 0;
  assert.equal(runHeadless({ config, onTick: () => ++seen < 25 }).ticks, 25);
  assert.equal(runHeadless({ config: { ...config, timeLimit: 300 } }).match.phase, PHASE.OVER);
});

// ── Loop ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A loop in manual mode with a clock that we turn. */
function clockwork(over = {}) {
  const log = { ticks: 0, draws: [], fps: [] };
  const loop = createLoop({ tick: () => { log.ticks++; }, draw: a => log.draws.push(a), onFps: (fps, cost) => log.fps.push({ fps, cost }), ...over });
  let now = 1000;
  loop.setManual(true);
  loop.frame(now);
  return { loop, log, pass(ms, frames = 1) { for (let i = 0; i < frames; i++) loop.frame(now += ms); } };
}

test('the loop ticks 60 times per second on any display', () => {
  for (const hz of [30, 50, 60, 75, 144, 240]) {
    const c = clockwork();
    c.pass(1000 / hz, hz * 4);
    near(c.log.ticks, 240, 1, `${hz} Hz`);
    assert.equal(c.log.draws.length, hz * 4 + 1, 'one draw per frame');
    assert.ok(c.log.draws.every(a => a >= 0 && a <= 1));
    near(c.log.fps.at(-1).fps, hz, 1);
  }
  const c = clockwork(), at = [];
  for (let i = 0; i < 200; i++) { c.pass(7); at.push(c.log.ticks + c.log.draws.at(-1)); }
  for (let i = 1; i < at.length; i++) near(at[i] - at[i - 1], 7 * 60 / 1000, 1e-9, 'ticks and alpha together move evenly');
});

test('after a stall the loop runs at most 5 ticks and forgets the rest', () => {
  const c = clockwork();
  c.pass(3000);
  assert.equal(c.log.ticks, 5);
  c.pass(1000 / 60);
  assert.ok(c.log.ticks <= 6);
});

test('slow motion, pause and single steps', () => {
  const c = clockwork();
  c.loop.timeScale = 0.25;
  c.pass(1000 / 60, 80);
  near(c.log.ticks, 20, 1);
  c.loop.paused = true;
  const before = c.log.ticks, draws = c.log.draws.length;
  c.pass(1000 / 60, 10);
  assert.equal(c.log.ticks, before);
  assert.equal(c.log.draws.length, draws + 10, 'still drawing');
  c.loop.step();
  assert.deepEqual([c.log.ticks, c.log.draws.at(-1)], [before + 1, 1]);
  c.loop.step(30);
  assert.equal(c.log.ticks, before + 31);

  const p = { ticks: 0 }, pausing = clockwork({ tick: () => { if (++p.ticks === 2) pausing.loop.paused = true; } });
  pausing.pass(80);
  assert.equal(p.ticks, 2, 'a tick can pause the loop in the middle of a frame');
});

test('a directional dodge keeps the facing, a chase dodge turns the fighter', () => {
  for (const [chaseT, facing] of [[0, 1], [30, -1]]) {
    const m = new Match({ countdown: false, weapons: false, gadgets: false }), f = m.fighters[0];
    f.face = 1; f.chaseT = chaseT;
    m.step([IN.DODGE | IN.LEFT, 0]);
    assert.equal(f.state, ST.DODGE);
    assert.equal(f.dodgeKind, chaseT ? 'chase' : 'dir');
    assert.ok(f.vx < 0);
    assert.equal(f.face, facing);
  }
});

test('a platform that rises into a frozen fighter carries him, whenever and however long the freeze is', () => {
  let cases = 0;
  for (let start = 0; start < 420; start += 7) for (const above of [1, 5, 12]) for (const hitstop of [4, 9, 14]) {
    const m = new Match({ stageId: 'foundry', countdown: false, weapons: false, gadgets: false }), f = m.fighters[0], lift = m.stage.platforms[2];
    for (let i = 0; i < start; i++) m.step([0, 0]);
    if (lift.vy >= -0.5) continue; // rising only
    Object.assign(f, { x: 690, px: 690, y: lift.y - above, py: lift.y - above, vx: 0, vy: 0.5, grounded: false, ground: -1, hitstop });
    setState(f, ST.AIR); f.hitstop = hitstop;
    for (let i = 0; i < hitstop + 40; i++) m.step([0, 0]);
    assert.ok(f.grounded && f.ground === 2, `fell through the lift: tick ${start}, ${above} above it, ${hitstop} ticks of hitstop`);
    cases++;
  }
  assert.ok(cases > 150);
});

test('start and stop follow the display, manual mode cuts it off', () => {
  let queue = [], id = 0;
  const { requestAnimationFrame: raf, cancelAnimationFrame: caf } = globalThis;
  globalThis.requestAnimationFrame = fn => { queue.push({ id: ++id, fn }); return id; };
  globalThis.cancelAnimationFrame = gone => { queue = queue.filter(r => r.id !== gone); };
  const frame = now => { const due = queue; queue = []; for (const r of due) r.fn(now); };
  try {
    let ticks = 0;
    const loop = createLoop({ tick: () => { ticks++; }, draw() {} });
    loop.start(); loop.start();
    assert.equal(queue.length, 1, 'starting twice is one loop');
    for (let i = 0; i <= 60; i++) frame(i * 1000 / 60 + 0.01 * i);
    near(ticks, 60, 1);
    loop.setManual(true);
    assert.equal(queue.length, 0);
    loop.step(10);
    near(ticks, 70, 1);
    loop.setManual(false);
    assert.equal(queue.length, 1);
    const now = ticks;
    frame(99999);
    assert.equal(ticks, now, 'the time spent in manual mode is not made up for');
    loop.stop();
    assert.equal(queue.length, 0);
  } finally { Object.assign(globalThis, { requestAnimationFrame: raf, cancelAnimationFrame: caf }); }
});
