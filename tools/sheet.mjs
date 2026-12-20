// Contact sheets of animation clips, rendered by the game's own animator and skins in headless Chrome.
//
//   node tools/sheet.mjs --char sorrel --weapon blade --clips nlight,slight --out x.png
//
//   --char id        character (default mannequin)            --weapon id      blade hammer lance fists bow scythe unarmed
//   --clips a,b,c    clip names, or scenes such as @jump @stop @turn @launch (dev/scenes.js)
//   --frames n       frames per row (default 12)              --scale s        pixels per wu (default: fits the row)
//   --palette n      colour variant 0..3                      --size WxH       minimum size (default 1560 wide, height follows)
//   --bones          skeleton overlay                         --hit            the baked hit shapes of the game
//   --strip          one clip over one piece of ground: planted feet must stack up on the same spot
//   --looks          every look of a skin: palettes, facings, faces, hands, flash, team ring, gadgets (ignores --clips)
//   --even           attacks: strictly even spacing. Normally at least 3 frames show the active phase
//   --paths          draw with canvas paths instead of WebGL, to compare the fallback
//   --lens 8/3/18    startup/active/recovery for attack clips without frame data
//   --from t --to t  only this part of the clip, in ticks     --speed v        speed for gaits      --spd n   SPD stat for scenes
//
// Phase colours under the frames: blue startup, red active, grey recovery. Numbers are ticks (cycle fraction for gaits).
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { startServer } from './lib/serve.mjs';
import { launch } from './lib/chrome.mjs';

const argv = process.argv.slice(2), opt = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) { console.error(`Unexpected argument ${argv[i]}`); process.exit(2); }
  const name = argv[i].slice(2);
  opt[name] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? '' : argv[++i];
}
const { out = 'sheet.png', size = '1560x300', ...rest } = opt, [width, height] = size.split('x').map(Number), file = resolve(out);
mkdirSync(dirname(file), { recursive: true });

const started = Date.now(), server = await startServer(), browser = await launch({ width, height });
let failed = false;
try {
  const page = await browser.newPage();
  await page.goto(`${server.url}dev/sheet.html?${new URLSearchParams(rest)}`);
  await page.waitFor('window.ready', 30000);
  const tall = await page.eval('(c => Number(c.dataset.used) || c.getBoundingClientRect().height)(document.getElementById("c"))');
  await page.cmd('Emulation.setDeviceMetricsOverride', { width, height: Math.ceil(tall), deviceScaleFactor: 1, mobile: false });
  await page.screenshot(file);
  console.log(`${file}  ${width}x${Math.ceil(tall)}  ${((Date.now() - started) / 1000).toFixed(1)} s`);
  for (const line of page.logs.filter(l => l.startsWith('[log]'))) console.log(`  lint  ${line.slice(6)}`);
  if (page.problems.length) { failed = true; console.error(page.problems.slice(0, 20).join('\n')); }
} catch (err) { failed = true; console.error(err.message); } finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
