// Contact sheets of effects: one row per effect, one column per moment.
// Usage: node tools/fxsheet.mjs --fx hit3,ko,fireColumn [--frames 10] [--out sheet.png] [--w 1800] [--bg day|night|storm]
//                               [--from ticks] [--to ticks] [--even] [--low] [--calm] [--list]
//        node tools/fxsheet.mjs --move brannoc.hammer.nsig,blade.sair [--char sorrel] [--color 0-3] [--dummy 70] [--charge] [--hit] [--zoom 1] [--frames 12]
//                                                  the real move: simulation, clip, trail, cues and effects together. --hit shows the hit shapes
//        node tools/fxsheet.mjs --guide            rebuilds the picture index in docs/fx/
//        node tools/fxsheet.mjs --brawl [--want HIT3,KO,DODGE] [--lag 3] [--stage sunspire] [--seed 5] [--shots 9] [--damage 60]
//                                                  frames of a real match, taken shortly after the wanted events
//        node tools/fxsheet.mjs --bench [--repeat 4] [--count] [--empty] [--cw 1280] [--ticks 1500]
//                                                  real frame time (requestAnimationFrame) and JS time of a four-fighter storm. --repeat draws it
//                                                  several times per frame to find the limit, --count counts strokes and clips
// Weapons and colours go after a colon: hit3:hammer, fireColumn:ice. The exit code is 1 when the page logged a problem.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { ROOT, startServer } from './lib/serve.mjs';
import { launch } from './lib/chrome.mjs';

const argv = process.argv.slice(2);
const has = name => argv.includes(`--${name}`);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };

const jobs = [];
if (has('guide')) for (let i = 0; i < 3; i++) jobs.push({ query: `guide=${i}`, out: resolve(ROOT, `docs/fx/elements-${i + 1}.png`) });
else if (has('bench')) {
  const q = new URLSearchParams({ bench: '1' });
  for (const name of ['ticks', 'cw', 'repeat', 'skip']) if (has(name)) q.set(name, opt(name));
  for (const name of ['empty', 'count', 'low']) if (has(name)) q.set(name, '1');
  jobs.push({ query: q.toString(), report: 'bench' });
}
else if (has('list')) jobs.push({ query: 'list=1', report: 'names' });
else if (has('brawl')) {
  const q = new URLSearchParams({ brawl: '1' });
  for (const name of ['want', 'lag', 'stage', 'seed', 'shots', 'damage', 'weapons', 'n']) if (has(name)) q.set(name, opt(name));
  for (const name of ['repeat', 'low', 'calm']) if (has(name)) q.set(name, '1');
  jobs.push({ query: q.toString(), out: resolve(opt('out', 'brawl.png')) });
} else if (has('move')) {
  const q = new URLSearchParams({ move: opt('move'), frames: opt('frames', '12'), w: opt('w', '1800') });
  for (const name of ['char', 'color', 'dummy', 'zoom', 'tail', 'bg']) if (has(name)) q.set(name, opt(name));
  for (const name of ['charge', 'hit', 'low', 'calm']) if (has(name)) q.set(name, '1');
  jobs.push({ query: q.toString(), out: resolve(opt('out', 'move.png')) });
} else {
  const q = new URLSearchParams({ fx: opt('fx', 'hit0,hit1,hit2,hit3'), frames: opt('frames', '10'), w: opt('w', '1800') });
  for (const name of ['bg', 'from', 'to']) if (has(name)) q.set(name, opt(name));
  for (const name of ['even', 'low', 'calm']) if (has(name)) q.set(name, '1');
  jobs.push({ query: q.toString(), out: resolve(opt('out', 'fxsheet.png')) });
}

const server = await startServer();
const browser = await launch({ width: 1800, height: 1000 });
let failed = false;
try {
  for (const job of jobs) {
    const page = await browser.newPage();
    await page.goto(`${server.url}dev/fx.html?${job.query}`);
    await page.waitFor('window.ready', 50000);
    if (job.report) console.log(JSON.stringify(await page.eval(`window.${job.report}`), null, 1));
    if (job.out) {
      const [width, height] = await page.eval('window.sheet');
      await page.cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await new Promise(r => setTimeout(r, 120));
      mkdirSync(dirname(job.out), { recursive: true });
      await page.screenshot(job.out, { x: 0, y: 0, width, height });
      console.log(job.out);
    }
    if (page.problems.length) { failed = true; console.error(page.problems.slice(0, 20).join('\n')); }
  }
} catch (err) {
  failed = true;
  console.error(err.message);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
