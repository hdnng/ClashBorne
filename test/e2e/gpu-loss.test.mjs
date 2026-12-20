// Chrome's GPU process can crash, and then every accelerated canvas loses its picture. The game has to come back by itself. The clock stands still
// meanwhile, so the picture after the crash must be the one from before: stage, fighters (one shared WebGL canvas) and the HUD on its own canvas.
// Every screen with pictures of its own is tried, each in a fresh browser: after a few crashes Chrome does without the GPU, and nothing would be lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openGame, rest } from './game.mjs';

const OUT = process.env.OUT; // a folder: keep the pictures
/** Boxes on the 1280×720 picture. */
const PARTS = { 'HUD or heading': [0, 0, 1280, 110], 'the rest': [0, 120, 1280, 600] };

/** Share of pixels that clearly differ, per part. Compared inside the page, on canvases without acceleration. */
const compare = (page, a, b) => page.eval(`(async () => {
  const read = async data => { const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()); const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0); return g; };
  const a = await read('${a.toString('base64')}'), b = await read('${b.toString('base64')}'), out = {};
  for (const [name, box] of Object.entries(${JSON.stringify(PARTS)})) { const p = a.getImageData(...box).data, q = b.getImageData(...box).data; let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 60) n++; out[name] = n / (p.length / 4); }
  return out;
})()`);

async function crashIn(t, name, prepare, redraw) {
  const game = await openGame(), { page } = game;
  try {
    await prepare(game);
    const keep = async (what, buffer) => { if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${name}-${what}.png`, buffer); } return buffer; };
    const before = await keep('before', await page.screenshot()), again = await page.screenshot();
    assert.ok(Object.values(await compare(page, before, again)).every(d => d < 0.002), 'the picture stands still, or comparing means nothing');
    await page.cmd('Browser.crashGpuProcess').catch(() => {}); // the command cannot answer any more
    // Frames go on as usual, time does not. A busy machine needs several seconds to notice the crash, and the stage may try twice.
    const frames = async n => { for (let i = 0; i < n; i++) { await redraw(game); await rest(120); } }, painted = () => game.eval('__clash.app.repaints > 0');
    for (let i = 0; i < 40 && !await painted(); i++) await frames(3);
    assert.ok(await painted(), 'the canvases were really lost, and everything was painted again');
    await frames(24);
    const after = await keep('after', await page.screenshot()), lost = await compare(page, before, after);
    t.diagnostic(`${name}: ${Object.entries(lost).map(([k, v]) => `${k} differs in ${(v * 100).toFixed(1)}% of the pixels`).join(', ')}`);
    return { lost, problems: [...game.problems] };
  } finally { await game.close(); }
}

const CONFIG = {
  seed: 3, stageId: 'sunspire', mode: 'ffa', stocks: 3, countdown: false, gadgets: false,
  slots: ['sorrel', 'veyra', 'tavi', 'oriane'].map((charId, i) => ({ charId, color: 0, team: i, control: 'bot', level: 2 })),
};

test('a match survives a crash of the GPU process', async t => {
  const { lost } = await crashIn(t, 'match', async game => { await game.direct(CONFIG); await game.step(420); }, game => game.step(0));
  for (const [part, share] of Object.entries(lost)) assert.ok(share < 0.03, `${part}: ${(share * 100).toFixed(1)}% of the picture is different after the crash`);
});

const open = (name, params = {}) => async game => {
  await game.screen('title');
  await game.eval(`__clash.app.go('${name}', ${JSON.stringify(params)}, { wipe: false })`);
  await game.screen(name);
};
const LINEUP = { ...CONFIG, slots: CONFIG.slots.map((s, i) => ({ ...s, ...(i ? {} : { control: 'human', device: 'kb1' }) })) };
/** How to get to each screen, as it looks after `ticks`. */
const SCREENS = {
  title: [game => game.screen('title'), 120],
  menu: [game => game.toMenu(), 90],
  'mode select': [open('modeSelect'), 90],
  'character select': [open('charSelect', { config: LINEUP }), 150],
  'stage select': [open('stageSelect', { config: LINEUP }), 90],
  results: [async game => { await game.direct(CONFIG); await game.step(120); await game.eval("__clash.app.top.session.match.finish('time')"); await game.step(260); await game.eval('__clash.play()'); await game.screen('results'); }, 420],
  'how to play': [open('howToPlay', { page: 1 }), 130],
  settings: [open('settings'), 80],
  'settings preview': [async game => { await open('settings')(game); await game.eval('__clash.app.top.tabs.select(2)'); }, 80],
  controls: [open('controls'), 80],
  viewer: [open('viewer'), 90],
  training: [async game => { await game.direct({ ...LINEUP, mode: 'training', stocks: 0, slots: LINEUP.slots.slice(0, 2).map((s, i) => (i ? { ...s, control: 'dummy' } : { ...s, weapon: 'bow' })) }); }, 60],
  pause: [async game => { await game.direct(CONFIG); await game.step(200); await game.eval("__clash.app.open('pause', { onRestart() {}, onQuit() {} }, { wipe: false })"); }, 60],
};
for (const [name, [go, ticks]] of Object.entries(SCREENS)) {
  test(`${name} survives a crash of the GPU process`, async t => {
    const settle = async game => { for (let i = 0; i < 24; i++) await game.step(0); }; // figures and miniatures are painted in turns: let everybody have one
    const { lost } = await crashIn(t, name.replaceAll(' ', '-'), async game => { await go(game); await rest(600); await game.step(ticks); await settle(game); }, game => game.step(0));
    for (const [part, share] of Object.entries(lost)) assert.ok(share < 0.03, `${part}: ${(share * 100).toFixed(1)}% of the picture is different after the crash`);
  });
}
