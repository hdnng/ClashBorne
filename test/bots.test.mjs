// Bots and the training dummy: what they know, how they survive, what they cost. The other bots.*.test.mjs files let them play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/sim/match.js';
import { applyHit } from '../src/sim/combat.js';
import { IN, PHASE, ST, WEAPONS } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';
import { getMove } from '../src/sim/moves.js';
import { Rng } from '../src/sim/rng.js';
import { createItem } from '../src/sim/state.js';
import { runHeadless } from '../src/core/headless.js';
import { playReplay } from '../src/core/replay.js';
import { CHARACTER_IDS, CHARACTERS } from '../src/data/characters.js';
import { MOVES, compileMove } from '../src/data/moves/index.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { GUST } from '../src/data/stages/foundry.js';
import { BRIDGE } from '../src/data/stages/lantern.js';
import { T } from '../src/data/tuning.js';
import { LEVEL_NAMES, createBot, createDummy } from '../src/ai/index.js';
import { Body, DO, S, launch, step, strikeFor, travel } from '../src/ai/body.js';
import { LEVELS } from '../src/ai/levels.js';
import { AHEAD, WIND_AHEAD, World } from '../src/ai/world.js';
import { arsenalOf } from '../src/ai/arsenal.js';
import { EASY, EXPERT, HARD, MEDIUM, arena, remove, share, stand } from './bots-lab.mjs';

const stickX = bits => (bits & IN.RIGHT ? 1 : 0) - (bits & IN.LEFT ? 1 : 0);

/** The launches a fighter typically has to come back from: [angle, launch speed]. All of them away from the stage, from near the edge. */
const LAUNCHES = [-15, -30, -45, -60, -75, 25].flatMap(angle => [20, 28, 34, 38].map(kb => [angle, kb]));
const HARD_LAUNCH = 34;        // from this speed on a jump alone does not do: it takes the recovery, the dodge and the wall as well

// ── Imagination: the bot's models agree with the simulation ─────────────────────────────────────────────────────────────

test('the body model moves exactly like the simulation, on every stage, for random inputs', () => {
  let flights = 0, ticks = 0;
  const off = [];
  for (const stageId of STAGE_IDS) {
    for (let seed = 1; seed <= 36; seed++) {
      const rng = new Rng(seed * 77 + stageId.length), charId = CHARACTER_IDS[seed % 6], m = arena(stageId, seed, { slots: [{ charId }, { charId: 'veyra' }] });
      const f = m.fighters[0], world = new World(), b = new Body();
      remove(m.fighters[1]);
      let dir = 0, jumpFor = 0, prev = 0;
      for (let flight = 0; flight < 16; flight++) {
        world.refresh(m);
        b.load(f); b.dir = stickX(prev);
        if (f.jumpHold > 0 || f.state === ST.JUMPSQUAT) { m.step([prev]); continue; }
        flights++;
        for (let k = 1; k <= 60; k++, ticks++) {
          if (rng.chance(0.12)) dir = rng.int(3) - 1;
          const order = chooseOrder(b, rng, dir, prev, charId);
          let bits = (dir < 0 ? IN.LEFT : dir > 0 ? IN.RIGHT : 0) | (jumpFor-- > 0 ? IN.JUMP : 0) | order.bits;
          if (order.act === DO.JUMP) jumpFor = 11;
          step(b, world, k, dir, order.act, order.ax, order.ay, order.strike);
          m.step([bits]);
          prev = bits;
          if (f.state === ST.KO || f.respawnT > 0) break;
          const error = Math.max(Math.abs(f.x - b.x), Math.abs(f.y - b.y));
          if (error > 1.5 || f.face !== b.face) { off.push(`${stageId} seed ${seed} flight ${flight} tick ${k}: ${error.toFixed(1)} wu, facing ${b.face} instead of ${f.face}`); break; }
        }
        jumpFor = 0; dir = 0; prev = 0;
        m.step([0]);
      }
    }
  }
  assert.ok(flights > 1500 && ticks > 60000, `${flights} flights, ${ticks} ticks`);
  // The grid of the simulation may decide a tie at the very edge of a platform the other way.
  assert.ok(off.length <= flights / 500, `${off.length} of ${flights} flights went astray:\n${off.slice(0, 5).join('\n')}`);
});

/** Something a fighter in this situation can do, as the model and as the pad say it. */
function chooseOrder(b, rng, dir, prev, charId) {
  const none = { act: 0, ax: 0, ay: 0, strike: null, bits: 0 };
  if (b.busy > 0 || !rng.chance(0.15)) return none;
  const sy = rng.int(3) - 1, up = sy < 0 ? IN.UP : 0, down = sy > 0 ? IN.DOWN : 0, name = sy > 0 ? 'd' : sy < 0 || dir === 0 ? 'n' : 's';
  const strike = (button, slot) => ({ act: DO.MOVE, ax: dir, ay: 0, strike: strikeFor(getMove(`unarmed.${slot}`), charId), bits: button | up | down });
  switch (rng.int(6)) {
    case 0: return prev & IN.JUMP || !(b.grounded || b.wall !== 0 || b.coyote > 1 || b.airJumps > 0) ? none : { ...none, act: DO.JUMP, bits: IN.JUMP };
    case 1: {
      const ready = b.chaseT > 1 || (b.dodgeCd <= 1 && (b.grounded || !b.airDodgeUsed));
      return prev & IN.DODGE || !ready || (b.grounded && sy > 0) ? none : { ...none, act: DO.DODGE, ax: dir, ay: sy, bits: IN.DODGE | up | down };
    }
    case 2: return prev & IN.LIGHT ? none : strike(IN.LIGHT, name + (b.grounded ? 'light' : 'air'));
    case 3: {
      const slot = b.grounded ? `${name}sig` : sy > 0 ? 'gpound' : 'recovery';
      return prev & IN.HEAVY || (slot === 'recovery' && b.recoveryUsed) ? none : strike(IN.HEAVY, slot);
    }
    case 4: {
      const allowed = b.grounded && dir !== 0 && (dir !== b.face || (b.state !== S.DASH && (b.state !== S.RUN || b.stateT >= T.move.dashTicks + 1)));
      return prev & IN.DASH || !allowed ? none : { ...none, act: DO.DASH, ax: dir, bits: IN.DASH };
    }
    default: return prev & IN.DOWN ? none : { ...none, act: b.grounded ? DO.DROP : DO.FASTFALL, bits: IN.DOWN };
  }
}

test('imagined launches follow real ones, directional influence included', () => {
  const rng = new Rng(5);
  let worst = 0;
  for (let i = 0; i < 240; i++) {
    const m = arena(STAGE_IDS[i % 4], i + 1), [f, g] = m.fighters, world = new World(), b = new Body();
    const solid = m.stage.platforms.find(p => p.solid), stick = [rng.int(3) - 1, rng.int(3) - 1], kb = rng.range(10, 34), angle = rng.range(-170, -10);
    remove(g);
    stand(f, (solid.x0 + solid.x1) / 2);
    world.refresh(m);
    b.load(f);
    applyHit(m, { victim: f, attacker: null, hit: { dmg: 0.001, kb, ks: 0, angle }, source: 'gadget', x: f.x, y: f.y, face: 1 });
    launch(b, kb / (1 + T.stats.def * (CHARACTERS.find(c => c.id === f.charId).stats.def - T.stats.mid)), angle, f.hitstop, f.hitstun);
    [b.stickX, b.stickY] = stick;
    const bits = (stick[0] < 0 ? IN.LEFT : stick[0] > 0 ? IN.RIGHT : 0) | (stick[1] < 0 ? IN.UP : stick[1] > 0 ? IN.DOWN : 0);
    for (let k = 1; f.hitstun > 0 && f.state !== ST.KO; k++) {
      m.step([bits]);
      travel(b, world, k, 1, 0);
      if (f.state !== ST.KO) worst = Math.max(worst, Math.abs(f.x - b.x), Math.abs(f.y - b.y));
    }
  }
  assert.ok(worst < 1.5, `off by ${worst.toFixed(2)} wu`);
});

test('the forecast of a moving stage comes true, and knows of no event before its warning', () => {
  for (const stageId of ['foundry', 'lantern']) {
    const m = arena(stageId, 3), world = new World(), promised = new Map();
    let early = 0;
    for (let t = 0; t < 5200; t++) {
      m.step([]);
      world.refresh(m);
      for (const { k, rows, wind } of promised.get(m.tick) ?? []) {
        m.stage.platforms.forEach((p, i) => {
          assert.equal(rows[i][2], p.active, `${stageId}: platform ${p.id} at tick ${m.tick}, seen ${k} ticks ahead`);
          if (p.active) assert.ok(Math.abs(rows[i][0] - p.x0) < 0.01 && Math.abs(rows[i][1] - p.y) < 0.01, `${stageId}: ${p.id} is not where it was expected`);
        });
        if (k <= 50) assert.ok(Math.abs(wind - m.wind) < 0.001, `${stageId}: wind at tick ${m.tick}`);
      }
      promised.delete(m.tick);
      if (t % 7 === 0) for (const k of [5, 50, 100]) {
        // An event that has not been announced by now must not lie within the horizon.
        const { bridgeAt = Infinity, gustAt = Infinity } = m.stage.vars;
        if ((bridgeAt > m.tick && m.tick + AHEAD >= bridgeAt + BRIDGE.warn) || (gustAt > m.tick && m.tick + WIND_AHEAD > gustAt + GUST.warn)) early++;
        if (!promised.has(m.tick + k)) promised.set(m.tick + k, []);
        promised.get(m.tick + k).push({ k, wind: world.windAt(k), rows: m.stage.platforms.map((_, i) => [world.left(k, i), world.top(k, i), world.stands(k, i)]) });
      }
    }
    assert.equal(early, 0, `${stageId}: the horizon of the forecast reaches past an unannounced event`);
  }
});

// ── Eyes: everybody sees late ───────────────────────────────────────────────────────────────────────────────────────────

test('no level reacts to anything before its reaction time has passed', () => {
  for (let level = EASY; level <= EXPERT; level++) {
    const [fastest, slowest] = LEVELS[level].reaction;
    let reacted = 0;
    for (let seed = 1; seed <= 12; seed++) {
      // The same match twice. In the second one the opponent is suddenly on the other side, too far away to touch or be touched.
      const runs = [false, true].map(surprise => {
        const m = arena('observatory', seed), [a, b] = m.fighters, bot = createBot({ level, slot: 0, seed: seed * 17 }), pressed = [];
        stand(a, 0); stand(b, 620);
        for (let t = 0; t < 12 + slowest + 40; t++) {
          if (surprise && t === 12) stand(b, -620);
          pressed.push(bot.think(m));
          m.step([pressed[t], 0]);
        }
        return pressed;
      });
      const first = runs[0].findIndex((bits, t) => bits !== runs[1][t]);
      assert.ok(first < 0 || first >= 12 + fastest, `${LEVEL_NAMES[level]} answered after ${first - 12} ticks`);
      if (first >= 0) reacted++;
    }
    assert.ok(reacted >= 8, `${LEVEL_NAMES[level]} noticed only ${reacted} of 12 surprises`);
  }
});

test('bots look at other fighters only through delayed snapshots, and never at their buttons', () => {
  const secret = new Set(['input', 'prevInput', 'buf', 'tapDir', 'tapT', 'pressX', 'pressY', 'stats']);
  const m = arena('sunspire', 4), bot = createBot({ level: EXPERT, slot: 0, seed: 3 }), other = createBot({ level: EXPERT, slot: 1, seed: 9 });
  const guarded = new Proxy(m.fighters[1], { get(f, key) { if (secret.has(key)) throw new Error(`The bot reads ${String(key)} of its opponent`); return f[key]; } });
  const view = new Proxy(m, { get: (t, key) => (key === 'fighters' ? [m.fighters[0], guarded] : t[key]), set() { throw new Error('The bot writes to the match'); } });
  for (let t = 0; t < 3600; t++) m.step([bot.think(view), other.think(m)]);
  assert.ok(m.fighters[0].stats.hits > 5, 'and it still fights');
});

// ── Survival ────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('Expert comes home from at least 90% of typical launches, on every stage and from both sides', () => {
  for (const stageId of STAGE_IDS) {
    let home = 0, lost = 0, hard = 0, hardHome = 0;
    const failures = [];
    for (const [n, [angle, kb]] of LAUNCHES.entries()) {
      for (const side of [-1, 1]) {
        const charId = CHARACTER_IDS[(n + (side > 0 ? 3 : 0)) % 6], m = arena(stageId, 7 + n, { slots: [{ charId }, { charId: 'veyra' }] }), [f, g] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: n * 3 + side });
        for (let t = 0; t < n * 97; t++) m.step([]);                          // moving platforms in all kinds of places
        const solids = m.stage.platforms.filter(p => p.solid), edge = side > 0 ? Math.max(...solids.map(p => p.x1)) : Math.min(...solids.map(p => p.x0));
        remove(g);
        stand(f, edge - side * 30, 0, m.stage.platforms.findIndex(p => p.solid && edge >= p.x0 && edge <= p.x1));
        if (angle > 0) Object.assign(f, { y: -60, grounded: false, ground: -1, state: ST.AIR });
        applyHit(m, { victim: f, attacker: null, hit: { dmg: 8, kb, ks: 0, angle: side > 0 ? angle : 180 - angle }, source: 'gadget', x: f.x, y: f.y, face: 1 });
        let stunned = true, gone = false;
        for (let t = 0; t < 420; t++) {
          m.step([bot.think(m)]);
          if (f.state === ST.KO) { gone = true; break; }
          if (f.hitstun <= 0 && f.hitstop <= 0) { stunned = false; if (f.grounded) break; }
        }
        if (gone && stunned) continue;                                        // the blow itself was the end: nothing to recover from
        if (gone) { lost++; failures.push(`${charId} side ${side} angle ${angle} kb ${kb}`); } else home++;
        if (kb >= HARD_LAUNCH) { hard++; if (!gone) hardHome++; }
      }
    }
    assert.ok(home + lost >= 32 && hard >= 12, `${stageId}: only ${home + lost} launches left something to do, ${hard} of them hard`);
    assert.ok(home / (home + lost) >= 0.9, `${stageId}: ${share(home, home + lost)} came home. Lost: ${failures.join(', ')}`);
    assert.ok(hardHome / hard >= 0.95, `${stageId}: ${share(hardHome, hard)} came home from the hard ones. Lost: ${failures.join(', ')}`);
  }
});

test('a fighter without jumps still uses the wall', () => {
  for (const side of [-1, 1]) {
    const m = arena('observatory', 2), [f, g] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: 4 });
    remove(g);
    Object.assign(f, { x: side * 760, y: 60, px: side * 760, py: 60, vx: 0, vy: 2, grounded: false, ground: -1, state: ST.AIR, airJumps: 0, airDodgeUsed: true });
    let jumps = 0;
    for (let t = 0; t < 400 && !f.grounded; t++) { m.step([bot.think(m)]); jumps += m.events.filter(ev => ev.type === EV.JUMP && ev.kind === 'wall').length; }
    assert.ok(f.grounded && jumps > 0, `side ${side}: ${f.state} at ${f.x.toFixed(0)}, ${f.y.toFixed(0)} after ${jumps} wall jumps`);
  }
});

test('somebody in the way does not make Expert waste what it needs to get home', () => {
  let home = 0, n = 0;
  for (const side of [-1, 1]) {
    for (let seed = 1; seed <= 30; seed++) {
      // Deep below the edge of Sunspire, next to the wall: there is a way, but a dodge toward the middle would end under the island
      const m = arena('sunspire', seed), [f, g] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: seed * 7 });
      Object.assign(f, { x: side * 663, y: 400 + seed, px: side * 663, py: 400 + seed, vx: 0, vy: 10, grounded: false, ground: -1, state: ST.HURT, hitstun: 12, hitstunMax: 12, airJumps: 1, damage: 120 });
      for (let t = 0; t < 300 && !f.grounded && f.state !== ST.KO; t++) {
        if (f.y > 200) Object.assign(g, { x: side * 740, y: f.y - 40, vx: 0, vy: 0, grounded: false, ground: -1, state: ST.AIR }); else remove(g);
        m.step([bot.think(m)]);
      }
      n++;
      if (f.grounded) home++;
    }
  }
  assert.ok(home / n >= 0.95, `${share(home, n)} came home`);
});

test('nobody stays on a bridge that is about to fall', () => {
  for (const level of [EASY, MEDIUM, HARD, EXPERT]) {
    for (let seed = 1; seed <= 6; seed++) {
      const m = arena('lantern', seed), [a, b] = m.fighters, bot = createBot({ level, slot: 0, seed: seed * 5 });
      stand(a, (seed - 3) * 80, 0, 2); stand(b, 760, 0, 1);
      m.step([]);
      m.stage.vars.bridgeAt = m.tick + 20;
      for (let t = 0; t < 20 + BRIDGE.warn; t++) { m.step([bot.think(m)]); if (b.hitstun <= 0 && b.grounded) stand(b, 760, 0, 1); }
      assert.ok(!(a.grounded && a.ground === 2), `${LEVEL_NAMES[level]} went down with the bridge, seed ${seed}`);
    }
  }
});

test('Expert keeps away from bombs and dodges the one on its back', () => {
  let floor = 0, back = 0;
  for (let seed = 1; seed <= 16; seed++) {
    for (const onBack of [false, true]) {
      const m = arena('observatory', seed), [a, b] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: seed * 5 });
      stand(a, 0); stand(b, 500);
      const bomb = createItem(m.nextUid(), 'gadget', 'bomb', onBack ? 0 : 30, onBack ? -60 : -13);
      m.items.push(Object.assign(bomb, { state: 'stuck', owner: 1, team: 1, life: 95 }, onBack ? { stuckTo: 0, oy: -60 } : { ground: 0, ox: 700, oy: -13 }));
      for (let t = 0; t < 130; t++) { m.step([bot.think(m)]); if (m.events.some(ev => ev.type === EV.HIT && ev.victim === 0)) { if (onBack) back++; else floor++; } }
    }
  }
  assert.ok(floor <= 1, `${floor} of 16 stood next to a bomb on the floor`);
  assert.ok(back <= 8, `${back} of 16 were blown up by the bomb on their back`);
});

// ── New weapons ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('a weapon is used as soon as its moves exist, arrows included, and left alone before', () => {
  const before = new Map(MOVES), unarmed = [...MOVES].filter(([id]) => id.startsWith('unarmed.'));
  /** What a reload does: the registry is built anew, and every move is a new object. */
  const register = entries => { MOVES.clear(); for (const [id, move] of entries) MOVES.set(id, { ...move }); };
  const strike = (shape, over) => ({ from: 0, to: 3, dmg: 10, kb: 8, ks: 0.15, angle: -30, src: 'manual', shapes: [shape], ...over });
  const frames = { startup: 8, active: 3, recovery: 18, recoveryHit: 12 };
  const data = {
    nlight: { name: 'Test jab', ...frames, hits: [strike([10, -80, 90, -88, 16], { angle: -60 })] },
    slight: { name: 'Test shot', ...frames, hits: [], projectiles: [{ t: 1, kind: 'arrow', x: 40, y: -84, angle: 0, speed: 24, life: 26, r: 6, len: 34, hit: { dmg: 10, kb: 8, ks: 0.15, angle: -25 } }] },
    dlight: { name: 'Test sweep', ...frames, hits: [strike([6, -14, 95, -13, 14], { angle: -75, kb: 9, ks: 0.02, stun: 1.3 })] },
    sair: { name: 'Test kick', ...frames, landLag: 8, hits: [strike([8, -56, 95, -60, 16])] },
    recovery: { name: 'Test rise', ...frames, active: 8, landLag: 12, hits: [strike([12, -95, 20, -140, 18], { to: 8, angle: -80 })], motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -18, grav: 1, steer: 0.6 }] },
  };
  const play = () => {
    const used = new Set(), held = new Set();
    let picked = 0;
    for (let seed = 1; seed <= 3; seed++) {
      runHeadless({
        config: { seed, stageId: 'sunspire', weapons: true, gadgets: false, countdown: false, slots: [{ charId: 'sorrel' }, { charId: 'oriane' }] }, controllers: [0, 1].map(slot => createBot({ level: EXPERT, slot, seed: seed * 2 + slot })), maxTicks: 3600,
        onTick(m) { for (const ev of m.events) { if (ev.type === EV.ATTACK && ev.weapon !== 'unarmed') used.add(ev.slot); if (ev.type === EV.PICKUP) { picked++; held.add(ev.what); } } },
      });
    }
    return { used, picked, held };
  };
  try {
    register(unarmed);
    assert.equal(arsenalOf('sorrel', 'bow').worth, 0);
    assert.equal(play().picked, 0, 'nobody bends down for a weapon that cannot do anything');

    register([...unarmed, ...WEAPONS.flatMap(weapon => Object.entries(data).map(([slot, move]) => [`${weapon}.${slot}`, compileMove({ id: `${weapon}.${slot}`, weapon, slot, data: move })]))]);
    const { used, picked } = play();
    assert.ok(picked >= 6, `picked up ${picked}`);
    for (const slot of ['slight', 'dlight', 'sair']) assert.ok(used.has(slot), `never used ${slot}, only ${[...used]}`);
  } finally { register(before); }
});

test('a weapon within reach is taken in passing, one nearby is fetched even in company, and none is thrown away for nothing', () => {
  let passing = 0, fetched = 0, kept = 0;
  const loose = (m, x) => m.items.push(Object.assign(createItem(m.nextUid(), 'weapon', 'echo', x, -13), { state: 'ground', ground: 0, ox: 700, oy: -13, life: 900 }));
  for (let seed = 1; seed <= 12; seed++) {
    /** How long until the bot at x = 0 holds a weapon that lies at `at`, with somebody standing at `foe`? */
    const wait = (at, foe) => {
      const m = arena('observatory', seed, { slots: [{ charId: 'sorrel' }, { charId: 'veyra' }] }), [f, g] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: seed * 9 });
      stand(f, 0); stand(g, foe);
      loose(m, at);
      for (let t = 1; t <= 300; t++) { m.step([bot.think(m), 0]); if (f.weapon !== 'unarmed') return t; }
      return 999;
    };
    if (wait(30, 260) <= 30) passing++;                              // reaction, a press, and nothing else
    if (wait(-220, 190) <= 110) fetched++;                           // away from an opponent who stands within reach
    const m = arena('observatory', seed, { slots: [{ charId: 'sorrel', weapon: 'blade' }, { charId: 'veyra' }] }), bot = createBot({ level: EXPERT, slot: 0, seed: seed * 9 });
    let threw = false;
    for (let t = 0; t < 600; t++) { m.step([bot.think(m), 0]); if (m.events.some(ev => ev.type === EV.THROW && ev.id === 0)) threw = true; m.fighters[1].damage = 40; }
    if (!threw) kept++;
  }
  assert.ok(passing >= 11, `taken in passing: ${share(passing, 12)}`);
  assert.ok(fetched >= 10, `fetched: ${share(fetched, 12)}`);
  assert.equal(kept, 12, 'no spare in sight, and nobody to finish off');
});

test('starters are valued for what they lead to: up close, the fists jab as well', () => {
  const used = {};
  for (let seed = 1; seed <= 16; seed++) {
    const m = arena('observatory', seed, { slots: [{ charId: 'tavi', weapon: 'fists' }, { charId: 'veyra' }] }), [f, g] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: seed * 3 });
    stand(f, 0); stand(g, 70);
    for (let t = 0; t < 500; t++) { m.step([bot.think(m), 0]); g.damage = 20; for (const ev of m.events) if (ev.type === EV.ATTACK && ev.id === 0) used[ev.slot] = (used[ev.slot] ?? 0) + 1; }
  }
  const all = Object.values(used).reduce((sum, n) => sum + n, 0);
  for (const slot of ['nlight', 'slight', 'dlight']) assert.ok(used[slot] >= all * 0.03, `${slot} was used ${share(used[slot] ?? 0, all)} times`);
});

test('a bot knows at once where its arrows send people, and is not too sure of those who are free to move', () => {
  const m = arena('observatory', 3, { slots: [{ charId: 'sorrel', weapon: 'bow' }, { charId: 'veyra' }] }), [f, g] = m.fighters, bot = createBot({ level: EXPERT, slot: 0, seed: 5 });
  stand(f, -150); stand(g, 150);
  let arrows = 0, free = 0, held = 0;
  for (let t = 0; t < 3000; t++) {
    const bits = bot.think(m), other = bot.senses.others[0], hit = m.events.find(ev => ev.type === EV.HIT && ev.source === 'projectile');
    if (hit) { arrows++; assert.equal(other.blowAt, m.tick); assert.ok(Math.abs(other.now.x - g.x) < 60 && other.now.hitstun > 0, 'flying, as far as the bot is concerned'); }
    if (bot.planning && bot.plan.since === m.tick - 1 && bot.plan.at > bot.planner.look.locked + 10) { free++; if (bot.plan.p > 0.85) held++; }
    m.step([bits, 0]);
  }
  assert.ok(arrows >= 5, `${arrows} arrows have hit`);
  assert.ok(free >= 10 && held === 0, `sure of a slow attack on somebody free: ${share(held, free)}`);
});

// ── Determinism and cost ────────────────────────────────────────────────────────────────────────────────────────────────

test('the same seeds play the same match, and its replay needs no bots', () => {
  const run = seed => runHeadless({
    config: { seed: 11, stageId: 'foundry', mode: 'ffa', weapons: true, countdown: false, slots: [0, 1, 2, 3].map(i => ({ charId: CHARACTER_IDS[i] })) },
    controllers: [0, 1, 2, 3].map(slot => createBot({ level: slot, slot, seed: seed + slot })), maxTicks: 2400, record: { hashEvery: 1 },
  });
  const a = run(5), b = run(5), c = run(6);
  assert.equal(a.hash, b.hash);
  assert.notEqual(a.hash, c.hash, 'another seed is another game');
  const replayed = playReplay(a.replay);
  assert.ok(replayed.ok, `replay diverges at tick ${replayed.divergedAt}`);
});

test('a bot costs less than 0.10 ms per tick on average', () => {
  // Other programs share the machine. The same match is the same work every time, so the quickest run of each tick is the one nobody disturbed.
  const fastest = new Float64Array(3600 * 2).fill(Infinity);
  let calls = 0;
  for (let run = 0; run < 5; run++) {
    calls = 0;
    const timed = bot => ({ think(m) { const t = performance.now(), bits = bot.think(m); fastest[calls] = Math.min(fastest[calls], performance.now() - t); calls++; return bits; } });
    runHeadless({ config: { seed: 4, stageId: 'foundry', countdown: false }, controllers: [0, 1].map(slot => timed(createBot({ level: EXPERT, slot, seed: 2 + slot }))), maxTicks: 3600 });
  }
  const average = fastest.subarray(0, calls).reduce((sum, t) => sum + t, 0) / calls;
  assert.ok(average < 0.1, `${(average * 1000).toFixed(0)} us`);
});

test('bots sit still during the countdown and after the match', () => {
  const bots = [0, 1].map(slot => createBot({ level: EXPERT, slot, seed: slot + 1 })), m = new Match({ seed: 1, stageId: 'sunspire', stocks: 1, weapons: false });
  for (let t = 0; t < 12000 && m.phase !== PHASE.OVER; t++) {
    const before = m.phase, inputs = bots.map(b => b.think(m));
    if (before !== PHASE.PLAY) assert.deepEqual(inputs, [0, 0], before);
    m.step(inputs);
  }
  assert.equal(m.phase, PHASE.OVER);
});

// ── The training dummy ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Let a dummy stand at x = 0 for a while and count what it does. */
function watch(dummy, ticks = 400, setup = () => {}) {
  const m = arena('observatory', 1), f = m.fighters[1], counts = {}, xs = [];
  stand(f, 0); stand(m.fighters[0], 500);
  setup(m, f);
  for (let t = 0; t < ticks; t++) {
    m.step([0, dummy.think(m)]);
    for (const ev of m.events) if (ev.id === 1) counts[ev.type] = (counts[ev.type] ?? 0) + 1;
    xs.push(f.x);
  }
  return { m, f, counts, least: Math.min(...xs), most: Math.max(...xs) };
}

test('the dummy does what it is told, and may be told something else at any time', () => {
  const dummy = createDummy({ slot: 1, behavior: 'stand', di: 'none' });
  const still = watch(dummy);
  assert.deepEqual(still.counts, {});
  assert.deepEqual([still.least, still.most], [0, 0]);
  for (const [behavior, type] of [['jump', EV.JUMP], ['dodge', EV.DODGE], ['attack', EV.ATTACK]]) {
    dummy.behavior = behavior;
    const { counts } = watch(dummy);
    assert.ok(counts[type] >= 4, `${behavior}: ${JSON.stringify(counts)}`);
  }
  dummy.behavior = 'walk';
  const walk = watch(dummy, 900);
  assert.ok(walk.least < -60 && walk.most > 60 && walk.most - walk.least < 400, `walks from ${walk.least} to ${walk.most}`);
  assert.equal(walk.counts[EV.DASH], undefined, 'a walk is a walk');
});

test('the dummy holds its influence during hitstun, for all directions', () => {
  const flight = di => {
    const dummy = createDummy({ slot: 1, di, recovers: false });
    const { f } = watch(dummy, 22, (m, v) => applyHit(m, { victim: v, attacker: m.fighters[0], hit: { dmg: 5, kb: 22, ks: 0, angle: 180 + 50 }, source: 'move', x: 0, y: -60, face: 1 }));
    return f;
  };
  const none = flight('none'); // launched up and to the left, away from the attacker on the right
  assert.ok(flight('right').x > none.x + 8 && flight('in').x > none.x + 8);
  assert.ok(flight('left').x < none.x - 8 && flight('out').x < none.x - 8);
  assert.ok(flight('up').y < none.y - 8 && flight('down').y > none.y + 8);
});

test('knocked off the stage, the dummy comes back, unless it is told not to', () => {
  const knock = (m, f) => { stand(f, 640); applyHit(m, { victim: f, attacker: m.fighters[0], hit: { dmg: 5, kb: 24, ks: 0, angle: -35 }, source: 'move', x: 640, y: -60, face: 1 }); };
  const back = watch(createDummy({ slot: 1 }), 260, knock), gone = watch(createDummy({ slot: 1, recovers: false }), 260, knock);
  assert.ok(back.f.grounded && back.f.stats.falls === 0, 'back on its feet');
  assert.equal(gone.f.stats.falls, 1);
});
