// A match played through the keyboard: the keys of both players on one keyboard, from the DOM event to the state of the simulation. The clock stands
// still between the steps (__clash.step), so every key arrives on a known tick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ST } from '../../src/sim/constants.js';
import { openGame, rest } from './game.mjs';

const state = `(() => { const { session } = __clash.app.stack[0]; return { tick: session.match.tick, phase: session.match.phase, f: session.match.fighters.map(f => ({ x: f.x, y: f.y, vx: f.vx, vy: f.vy, state: f.state, face: f.face, grounded: f.grounded, move: f.move?.slot ?? '', weapon: f.weapon, damage: f.damage, airJumps: f.airJumps, input: f.input })) }; })()`;

test('two players on one keyboard: every action arrives on the next tick', async () => {
  const game = await openGame({ width: 960, height: 540 }), { page } = game;
  try {
    // Straight into a match: the menus have a test of their own (tools/tour.mjs).
    await game.direct({ seed: 5, stageId: 'observatory', mode: '1v1', stocks: 3, countdown: false, weapons: false, gadgets: false, slots: [
      { charId: 'sorrel', control: 'human', device: 'kb1', weapon: 'blade' }, { charId: 'veyra', control: 'human', device: 'kb2', weapon: 'hammer' }] });
    const step = async n => { await game.step(n); return game.eval(state); };
    const hold = (code, on) => page.key(code, on);
    let s = await step(2);
    assert.equal(s.phase, 'play');

    // Player 1 walks and runs to the right, player 2 to the left, at the same time.
    await hold('KeyD', true); await hold('ArrowLeft', true);
    s = await step(1);
    assert.equal(s.f[0].input & 2, 2, 'D is "right" for player 1 on the next tick'); assert.equal(s.f[1].input & 1, 1, 'Left arrow is "left" for player 2');
    const from = s.f.map(f => f.x); s = await step(30);
    assert.ok(s.f[0].x > from[0] + 100 && s.f[1].x < from[1] - 80, 'both run'); assert.equal(s.f[0].state, ST.RUN);
    await hold('KeyD', false); await hold('ArrowLeft', false); s = await step(30);
    assert.ok(Math.abs(s.f[0].vx) < 0.01 && s.f[0].input === 0, 'and stand still when the keys are released');

    // Jump, second jump, down air.
    await hold('Space', true); s = await step(5); assert.ok(!s.f[0].grounded && s.f[0].vy < -10, 'jump'); await hold('Space', false); await step(14);
    await hold('Space', true); s = await step(2); assert.equal(s.f[0].airJumps, 1, 'air jump'); await hold('Space', false);
    await hold('KeyS', true); await hold('KeyJ', true); s = await step(2); assert.equal(s.f[0].move, 'dair'); await hold('KeyS', false); await hold('KeyJ', false);
    s = await step(90); assert.ok(s.f[0].grounded);

    // Two keys on the same tick, and a key shorter than a frame: neither may get lost.
    await hold('KeyW', true); await hold('KeyK', true); await hold('KeyK', false); await hold('KeyW', false); s = await step(1);
    assert.equal(s.f[0].move, 'nsig', 'a tap between two ticks still counts'); s = await step(90);
    await hold('KeyL', true); s = await step(1); await hold('KeyL', false); assert.equal(s.f[0].state, ST.DODGE); await step(60);
    await hold('ShiftLeft', true); s = await step(1); await hold('ShiftLeft', false); assert.equal(s.f[0].state, ST.DASH); await step(50);
    await hold('KeyT', true); s = await step(1); await hold('KeyT', false); assert.equal(s.f[0].state, ST.TAUNT); await step(40);

    // Player 2, second hand on the bottom row: side light with the hammer, charged signature, throw.
    await hold('ArrowLeft', true); await hold('Comma', true); s = await step(1); await hold('Comma', false); await hold('ArrowLeft', false); assert.equal(s.f[1].move, 'slight'); await step(80);
    await hold('Period', true); s = await step(40); assert.equal(s.f[1].move, 'nsig'); const charge = await game.eval('__clash.app.top.session.match.fighters[1].move.charge'); assert.ok(charge > 15, `held: ${charge} ticks of charge`);
    await hold('Period', false); await step(90);
    await hold('KeyN', true); await step(1); await hold('KeyN', false); s = await step(12); assert.equal(s.f[1].weapon, 'unarmed', 'the hammer is thrown');

    // Holding keys while pausing: nothing sticks afterwards.
    await hold('KeyD', true); await step(3); await hold('Escape', true); await hold('Escape', false); await step(2); assert.equal(await game.top(), 'pause'); await hold('KeyD', false);
    await hold('Escape', true); await hold('Escape', false); await step(2); assert.equal(await game.top(), 'match'); s = await step(20); assert.equal(s.f[0].input, 0);
    assert.deepEqual(game.problems, []);
  } finally { await game.close(); }
});

test('a human beats an Easy bot with the keyboard', async () => {
  const game = await openGame({ width: 960, height: 540 }), { page } = game;
  try {
    await game.direct({ seed: 12, stageId: 'sunspire', mode: '1v1', stocks: 1, countdown: true, slots: [{ charId: 'veyra', control: 'human', device: 'kb1' }, { charId: 'tavi', control: 'bot', level: 0 }] });
    // A simple player: goes to the opponent, hits with side and neutral lights, and comes back with jumps and the recovery.
    const down = new Set(), press = async want => { for (const k of [...down]) if (!want.includes(k)) { down.delete(k); await page.key(k, false); } for (const k of want) if (!down.has(k)) { down.add(k); await page.key(k, true); } };
    let t = 0, last = null;
    for (; t < 1500 && await game.top() === 'match'; t++) {
      const s = last = await game.eval(`(() => { const { session } = __clash.app.top, [a, b] = session.match.fighters; return { over: !!session.match.result, won: session.match.result?.winners[0] === 0, x: a.x, y: a.y, vy: a.vy, ground: a.grounded, dx: b.x - a.x, dy: b.y - a.y, weapon: a.weapon, jumps: a.airJumps, dealt: a.stats.dealt, item: session.match.items.filter(i => i.kind === 'weapon' && i.state === 'ground').map(i => i.x - a.x).sort((p, q) => Math.abs(p) - Math.abs(q))[0] ?? null }; })()`);
      if (s.over) break;
      const off = Math.abs(s.x) > 600 && !s.ground, home = s.x > 0 ? 'KeyA' : 'KeyD', to = s.dx > 0 ? 'KeyD' : 'KeyA', want = [];
      if (off) { want.push(home); if (s.vy > 2) want.push(s.jumps > 0 ? (t % 2 ? 'Space' : 'KeyW') : 'KeyW', ...(s.jumps > 0 ? [] : t % 2 ? ['KeyK'] : [])); }
      else if (s.weapon === 'unarmed' && s.item !== null && Math.abs(s.item) < 420) { if (Math.abs(s.item) < 50) { if (t % 2) want.push('KeyH'); } else want.push(s.item > 0 ? 'KeyD' : 'KeyA'); }
      else if (Math.abs(s.dx) > 95) { if (Math.abs(s.x + Math.sign(s.dx) * 60) < 600) want.push(to); if (s.dy < -120 && t % 8 === 0) want.push('Space'); }
      else { want.push(to); if (t % 2) want.push(t % 14 === 13 ? 'KeyK' : 'KeyJ'); }
      await press(want); await game.step(4);
    }
    await press([]);
    assert.ok(last.dealt > 60, `only ${last.dealt} damage dealt`);
    assert.ok(last.over && last.won, `no win after ${t * 4} ticks: ${JSON.stringify(last)}`);
    await game.step(220); await game.eval('__clash.play()');
    await game.screen('results'); await rest(300);
    assert.deepEqual(game.problems, []);
  } finally { await game.close(); }
});
