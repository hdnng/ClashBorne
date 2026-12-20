// No memory growth over 20 consecutive matches (client's requirement). Every match goes through the real flow, loading, fight, results and on to the
// next one, with other fighters and stages each time, four fighters and items. After matches 5, 10, 15 and 20 the heap is measured after a forced
// garbage collection, together with everything that is easily leaked without showing up there: canvases, their pixels, audio nodes, listeners.
//
//   MATCHES=40 node --test test/e2e/memory.test.mjs      a longer run
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAGE_IDS } from '../../src/data/stages/index.js';
import { CHARACTER_IDS } from '../../src/data/characters.js';
import { openGame, rest } from './game.mjs';

const MATCHES = Number(process.env.MATCHES ?? 20), EVERY = 5;
/** Share by which the heap may have grown between the first and the last measurement. */
const GROWTH = 0.03;

/** Count what is alive without keeping it alive. Has to run before the game loads. */
const SPY = `(() => {
  const alive = kind => { const set = new Set(); return { add(o) { set.add(new WeakRef(o)); return o; }, list() { for (const r of set) if (!r.deref()) set.delete(r); return [...set].map(r => r.deref()).filter(Boolean); } }; };
  const canvases = alive(), nodes = alive(); let listeners = 0;
  const make = document.createElement.bind(document);
  document.createElement = (tag, o) => { const e = make(tag, o); if (String(tag).toLowerCase() === 'canvas') canvases.add(e); return e; };
  if (globalThis.OffscreenCanvas) globalThis.OffscreenCanvas = class extends OffscreenCanvas { constructor(w, h) { super(w, h); canvases.add(this); } };
  const connect = AudioNode.prototype.connect; AudioNode.prototype.connect = function (...a) { if (!this.__seen) { this.__seen = true; nodes.add(this); } return connect.apply(this, a); };
  const on = EventTarget.prototype.addEventListener, off = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (...a) { if (this === window || this === document) listeners++; return on.apply(this, a); };
  EventTarget.prototype.removeEventListener = function (...a) { if (this === window || this === document) listeners--; return off.apply(this, a); };
  window.__alive = () => { const list = canvases.list(); return { canvases: list.length, pixels: list.reduce((s, c) => s + c.width * c.height, 0), nodes: nodes.list().length, listeners }; };
})()`;

test(`${MATCHES} matches in a row do not make the game any bigger`, async t => {
  const game = await openGame({ width: 960, height: 540, query: '?blank' }), { page } = game;
  try {
    await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: SPY });
    await page.goto(`${game.url}index.html`);
    await page.waitFor('window.ready');
    await page.key('KeyF', true); await page.key('KeyF', false); // any key: sound is allowed from now on
    await game.screen('title');

    const seen = [];
    for (let n = 1; n <= MATCHES; n++) {
      const who = [0, 1, 2, 3].map(k => CHARACTER_IDS[(n + k) % 6]), config = {
        seed: 100 + n, stageId: STAGE_IDS[n % 4], mode: n % 3 ? 'ffa' : '2v2', stocks: 2, timeLimit: 2 * 3600, gadgets: !process.env.NO_GADGETS,
        slots: who.map((charId, i) => ({ charId, color: (n + i) % 4, team: n % 3 ? i : i % 2, control: 'bot', level: 3 })),
      };
      await game.eval(`__clash.app.go('match', { config: ${JSON.stringify(config)} }, { wipe: true })`);
      await game.screen('match');
      await rest(300);                // a little real time, so that sound really plays
      await game.finish();
      await rest(700);
      if (n % EVERY) continue;
      await rest(600);
      const heap = await page.heap(), live = JSON.parse(await game.eval('JSON.stringify(__alive())')), { nodes: dom } = await page.cmd('Memory.getDOMCounters');
      seen.push({ n, heap: heap / 1048576, ...live, dom });
      t.diagnostic(`after match ${String(n).padStart(2)}: heap ${(heap / 1048576).toFixed(2)} MB, ${live.canvases} canvases (${(live.pixels * 4 / 1048576).toFixed(0)} MB of pixels), ${live.nodes} audio nodes, ${live.listeners} window listeners, ${dom} DOM nodes`);
    }

    const first = seen[0], last = seen.at(-1), grown = last.heap / first.heap - 1, rises = seen.slice(1).filter((s, i) => s.heap > seen[i].heap * 1.003).length;
    t.diagnostic(`heap ${grown >= 0 ? '+' : ''}${(grown * 100).toFixed(1)}% from match ${first.n} to match ${last.n}`);
    assert.ok(grown < GROWTH, `the heap grew by ${(grown * 100).toFixed(1)}%`);
    assert.ok(rises < seen.length - 1, 'the heap is larger at every single measurement: an upward trend');
    // The interface keeps small pictures of every fighter, colour and mood it has shown, so the number of canvases still rises a little until all have had
    // their turn. Their pixels are what counts.
    for (const [key, room] of [['canvases', 1.25], ['nodes', 1.1], ['listeners', 1]]) assert.ok(last[key] <= first[key] * room + 2, `${key}: ${seen.map(s => s[key]).join(', ')}`);
    assert.ok(last.pixels <= first.pixels * 1.15, `pixels: ${seen.map(s => s.pixels).join(', ')}`);
    assert.deepEqual(game.problems, []);
  } finally { await game.close(); }
});
