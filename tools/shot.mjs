// Screenshot any page of the project in headless Chrome.
// Usage: node tools/shot.mjs <path?query> --out file.png [--size 1280x720] [--wait "js expression"] [--delay ms] [--eval "js"]
// The exit code is 1 when the page logged errors, warnings or exceptions, so it doubles as a smoke test.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { startServer } from './lib/serve.mjs';
import { launch } from './lib/chrome.mjs';

const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const target = argv[0] && !argv[0].startsWith('--') ? argv[0] : '';
const out = resolve(opt('out', 'shot.png'));
const [width, height] = opt('size', '1280x720').split('x').map(Number);
mkdirSync(dirname(out), { recursive: true });

const server = await startServer();
const browser = await launch({ width, height });
let failed = false;
try {
  const page = await browser.newPage();
  await page.goto(server.url + target.replace(/^\//, ''));
  if (opt('wait')) await page.waitFor(opt('wait'));
  if (opt('eval')) { const v = await page.eval(opt('eval')); if (v !== undefined) console.log(typeof v === 'string' ? v : JSON.stringify(v)); }
  await new Promise(r => setTimeout(r, Number(opt('delay', 150))));
  await page.screenshot(out);
  console.log(out);
  if (page.problems.length) { failed = true; console.error(page.problems.slice(0, 20).join('\n')); }
} catch (err) {
  failed = true;
  console.error(err.message);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
