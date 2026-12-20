// Defects that were found by playing the whole game, and that no test of a single part could see. Each stays here so that it cannot come back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GADGETS } from '../../src/sim/constants.js';
import { CHARACTERS } from '../../src/data/characters.js';
import { openGame } from './game.mjs';

const slotsOf = (ids, teams) => ids.map((charId, i) => ({ charId, color: i % 4, team: teams ? i % 2 : i, control: 'bot', level: 1 }));
const matchOf = (mode, ids, more) => ({ seed: 4, stageId: 'sunspire', mode, stocks: 5, countdown: false, weapons: false, gadgets: false, slots: slotsOf(ids, mode === '2v2'), ...more });

test('gadgets of every kind, owner and state can be drawn, in every mode', async () => {
  // An armed mine in the colours of its owner threw on every frame, and everything behind it in the drawing order was missing from the picture.
  const game = await openGame({ width: 640, height: 360 });
  try {
    for (const [mode, ids] of [['1v1', ['sorrel', 'veyra']], ['ffa', ['brannoc', 'maelis', 'tavi', 'oriane']], ['2v2', ['oriane', 'sorrel', 'veyra', 'brannoc']]]) {
      await game.direct(matchOf(mode, ids));
      const bad = await game.eval(`(async () => {
        const { createItem } = await import('/src/sim/state.js'), { session } = __clash.app.top, m = session.match, bad = [], floor = m.stage.platforms[0];
        for (const what of ${JSON.stringify(GADGETS)}) for (const owner of [-1, ...m.fighters.keys()]) for (const state of ['fall', 'ground', 'fly', 'stuck', 'armed', 'triggered']) {
          const it = createItem(m.nextUid(), 'gadget', what, -60, -15);
          Object.assign(it, { state, owner, team: owner < 0 ? -1 : m.fighters[owner].team, ground: state === 'fly' || state === 'fall' ? -1 : 0, ox: -60 - floor.x0, oy: -15, life: 600, vx: state === 'fly' ? 5 : 0 });
          m.items.length = 0; m.items.push(it);
          for (const t of [0, 7, 30]) { it.t = t; try { __clash.step(0); } catch (e) { bad.push(what + ' ' + state + ' of ' + owner + ': ' + e.message); break; } }
        }
        m.items.length = 0;
        return bad;
      })()`);
      assert.deepEqual(bad, [], mode);
      await game.eval('__clash.play()'); await game.eval('__clash.app.go("title", {}, { wipe: false })');
    }
    assert.deepEqual(game.problems, []);
  } finally { await game.close(); }
});

test('the names on the HUD belong to the fighters of this match, not to those of the last one', async () => {
  // The name plates were kept by place only, so a second match with another cast showed the names of the first.
  const game = await openGame({ width: 1280, height: 720 });
  try {
    const casts = [['ffa', ['sorrel', 'maelis', 'tavi', 'oriane']], ['2v2', ['oriane', 'tavi', 'brannoc', 'sorrel']], ['ffa', ['veyra', 'brannoc', 'maelis', 'tavi']]];
    for (const [mode, ids] of casts) {
      await game.direct(matchOf(mode, ids));
      // What is written on a canvas cannot be read back, so every plate is compared with a freshly painted one: the picture must not depend on the past.
      const look = `(() => {
        const { hud } = __clash.app.top.session, ui = document.getElementById('ui'), s = hud.layout.scale, k = ui.width / 1280, c = document.createElement('canvas'); c.width = 400; c.height = 60; const g = c.getContext('2d', { willReadFrequently: true });
        return hud.cards.map(card => { const w = 170 * s * k, x = (card.x + (card.flip ? 262 - 254 : 84) * s) * k; g.clearRect(0, 0, 400, 60); g.drawImage(ui, x, 8 * k, w, 16 * s * k, 0, 0, w, 16 * s * k); let h = 7; for (const v of g.getImageData(0, 0, Math.floor(w), Math.floor(16 * s * k)).data) h = Math.imul(h ^ v, 16777619); return h >>> 0; });
      })()`;
      const paint = async () => { await game.eval('__clash.app.invalidate()'); await game.step(0); return game.eval(look); };
      const kept = await paint();
      assert.equal(new Set(kept).size, 4, 'four different plates, or the boxes are in the wrong place');
      await game.eval(`import('/src/ui/draw.js').then(m => m.sprites.clear())`);
      assert.deepEqual(await paint(), kept, `${mode} with ${ids.map(id => CHARACTERS.find(c => c.id === id).short).join(', ')}`);
      await game.eval('__clash.play()'); await game.eval('__clash.app.go("title", {}, { wipe: false })');
    }
    assert.deepEqual(game.problems, []);
  } finally { await game.close(); }
});

test('an Echo on the stage does not crash the graphics process again and again', async t => {
  // Drawn as live shapes, the shards of an Echo made the driver of an Intel UHD 620 reset in 11 of 18 runs of this very scene within one evening. They are
  // stamped from pictures now. Later that night the driver still reset now and then whatever was drawn (stamped 1 of 24 runs, live 4 of 40), so a single
  // loss is no failure here. That the picture comes back after one is tested in gpu-loss.test.mjs.
  const bout = stageId => ({ seed: 21, stageId, mode: 'ffa', stocks: 9, countdown: false, slots: ['brannoc', 'maelis', 'oriane', 'tavi'].map((charId, i) => ({ charId, color: 0, team: i, control: 'bot', level: 3 })) });
  const lost = [];
  for (let run = 1; run <= 4; run++) {
    const game = await openGame({ width: 1920, height: 1080 });
    try {
      await game.screen('title');
      await game.eval(`(() => { window.__lost = ''; document.getElementById('ui').addEventListener('contextlost', () => { window.__lost ||= 'tick ' + __clash.app.top?.session?.match.tick; }); })()`);
      for (const [stageId, until] of [['sunspire', 70], ['observatory', 650]]) { // it takes a short match before
        await game.eval(`__clash.app.go('match', { config: ${JSON.stringify(bout(stageId))} }, { wipe: false })`);
        await game.screen('match');
        const ticks = await game.eval(`(async () => {
          const { match: m } = __clash.app.top.session, { createItem } = await import('/src/sim/state.js'), end = performance.now() + 40000;
          const refill = () => [['gadget', 'mine', 'ground'], ['gadget', 'mine', 'armed'], ['gadget', 'bomb', 'ground'], ['gadget', 'orb', 'ground'], ['weapon', 'echo', 'ground'], ['weapon', 'scythe', 'ground']].forEach(([kind, what, state], i) => {
            if (!m.items.some(it => !it.dead && it.what === what && it.state === state)) m.items.push(Object.assign(createItem(m.nextUid(), kind, what, 0, 0), { state, owner: state === 'armed' ? 0 : -1, ground: 0, t: 60, life: 700, ox: 60 + i * 70, oy: -13 }));
          });
          refill(); const timer = setInterval(refill, 500);
          while (m.tick < ${until} && !window.__lost && performance.now() < end) await new Promise(r => setTimeout(r, 20));
          clearInterval(timer);
          return m.tick;
        })()`);
        assert.ok(ticks >= until || await game.eval('window.__lost'), `only ${ticks} ticks in 40 seconds: this run says nothing`);
      }
      const when = await game.eval('window.__lost');
      if (when) lost.push(`run ${run}: ${when}`);
    } finally { await game.close(); }
  }
  t.diagnostic(`${4 - lost.length} of 4 runs kept their context`);
  assert.ok(lost.length < 2, lost.join(', '));
});
