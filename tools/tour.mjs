// A whole session in the real game with real key presses: title, menu, 1v1, results, free-for-all, results, 2v2, results, training, how to play,
// viewer, settings, controls, and back to the menu. Takes a picture at every stop and fails on any console error or warning.
// Usage: node tools/tour.mjs [--out folder] [--size 1280x720] [--only versus,training,screens]
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { openGame, rest } from '../test/e2e/game.mjs';

const argv = process.argv.slice(2), opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const out = resolve(opt('out', join(tmpdir(), 'clashborne-tour'))), [width, height] = opt('size', '1280x720').split('x').map(Number), only = opt('only', 'versus,training,screens').split(',');
mkdirSync(out, { recursive: true });

const start = performance.now(), game = await openGame({ width, height }), { page } = game;
let stops = 0, seen = 0, failed = false;
/** Picture, time and new console problems of a stop. */
async function stop(name, note = '') {
  const file = join(out, `${String(++stops).padStart(2, '0')}-${name}.png`);
  await page.screenshot(file);
  const fresh = page.problems.slice(seen); seen = page.problems.length;
  console.log(`${((performance.now() - start) / 1000).toFixed(1).padStart(6)} s  ${name.padEnd(26)} ${note}${fresh.length ? `  ${fresh.length} PROBLEMS` : ''}`);
  for (const p of fresh.slice(0, 4)) console.log(`          ${p}`);
}
const ms = v => `${Math.round(v)} ms`;

/** One match from the main menu to the results and back. */
async function versus(mode, stage, picks, colors) {
  await game.choose('modeSelect');
  await rest(400);
  if (mode === '1v1') await stop('mode-select');
  await game.mode(mode, { stocks: 2 });
  await rest(900);
  await stop(`${mode}-fighters`);
  const toStages = await game.fighters(picks, { colors, shot: () => stop(`${mode}-ready`) });
  await rest(900);
  await stop(`${mode}-stages`, `opened after ${ms(toStages)}`);
  const load = await game.stage(stage);
  await rest(1600);
  await stop(`${mode}-countdown`, `${stage}, loaded in ${ms(load)}`);
  await game.eval('__clash.step(420)'); await stop(`${mode}-fight`); await game.eval('__clash.play()');
  if (mode === '1v1') {
    await page.tap('Escape', 60); await game.screen('pause'); await rest(400); await stop('pause');
    await page.tap('Escape', 60); await game.screen('match');
  }
  const ticks = await game.finish();
  const result = await game.eval('(() => { const { result, config } = __clash.app.top; return { ...result, stage: config.stageId, mode: config.mode }; })()').catch(() => null);
  await rest(2600);
  await stop(`${mode}-results`, `${(ticks / 3600).toFixed(1)} minutes of play${result ? `, places ${result.places}, ${result.reason}` : ''}`);
  await game.leaveResults();
}

try {
  await game.screen('title'); await rest(1200); await stop('title');
  await game.toMenu(); await rest(900); await stop('menu');

  if (only.includes('versus')) {
    await versus('1v1', 'sunspire', ['brannoc', 'veyra'], [1, 0]);
    await versus('ffa', 'lantern', ['sorrel', 'maelis', 'tavi', 'oriane'], [0, 1, 2, 3]);
    await versus('2v2', 'foundry', ['oriane', 'tavi', 'brannoc', 'sorrel'], [0, 0, 0, 0]);
  }

  if (only.includes('training')) {
    await game.choose('training'); await rest(700); await stop('training-fighters');
    await game.fighters(['maelis', 'brannoc']);
    await rest(400); await game.stage('observatory'); await rest(900); await stop('training');
    // Fight the dummy with the keys of player 1, then open the options and change something.
    for (const key of ['KeyD', 'KeyJ', 'KeyJ', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'KeyH', 'KeyT']) { await page.tap(key, 90); await rest(260); }
    await stop('training-fight');
    await game.tap('Tab'); await rest(600); await stop('training-options');
    await game.tap('ArrowRight'); await game.focus('Hitboxes'); await game.tap('Enter'); await game.focus('Speed', 'ArrowUp'); await game.tap('ArrowRight'); await game.tap('Escape');
    await page.tap('KeyJ', 90); await rest(700); await stop('training-slow-hitboxes');
    for (const key of ['F1', 'F3', 'F3', 'F2']) { await page.key(key, true); await page.key(key, false); await rest(200); }
    await stop('debug-overlay');
    await page.key('F1', true); await page.key('F1', false);
    await page.tap('Escape', 60); await game.screen('pause'); await rest(300); await stop('training-pause');
    await game.focus('Quit'); await game.tap('Enter'); await game.screen('menu');
  }

  if (only.includes('screens')) {
    await game.choose('howToPlay'); await rest(1500); await stop('how-to-play');
    for (let i = 1; i < 8; i++) { await page.tap('KeyE', 50); await rest(1300); if (i === 3 || i === 7) await stop(`how-to-play-${i + 1}`); }
    await game.tap('Escape'); await game.screen('menu');

    await game.choose('viewer'); await rest(1500); await stop('viewer');
    await game.tap('Space'); for (let i = 0; i < 5; i++) await game.tap('Period');
    await game.tap('ArrowDown', 3); await rest(700); await stop('viewer-step');
    await game.tap('KeyE', 2); await rest(900); await stop('viewer-group');
    await game.tap('Escape'); await game.screen('menu');

    await game.choose('settings'); await rest(700); await stop('settings');
    await game.tap('KeyE'); await rest(400); await stop('settings-picture'); await game.tap('KeyE'); await rest(400); await stop('settings-game');
    await game.focus('Controls'); const pressed = performance.now(); await game.tap('Enter'); await game.screen('controls');
    const open = performance.now() - pressed; await rest(1500); await stop('controls', `opened after ${ms(open)}`);
    for (const key of ['ArrowRight', 'ArrowLeft']) await game.tap(key);
    await game.tap('Escape'); await game.screen('settings'); await game.tap('Escape'); await game.screen('menu');
    await rest(600); await stop('menu-again');
  }
} catch (err) {
  failed = true;
  console.error(err.stack ?? err.message);
  await page.screenshot(join(out, 'failed.png')).catch(() => {});
} finally { await game.close(); }

console.log(`\n${stops} stops, ${page.problems.length} console errors and warnings, pictures in ${out}`);
process.exitCode = failed || page.problems.length ? 1 : 0;
