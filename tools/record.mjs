// Record a GIF from the running game, one exactly stepped frame at a time, so it is smooth however slow the capture is.
// Usage: node tools/record.mjs "<path?query>" --out docs/media/run.gif --frames 90 --step "window.__clash.step(2)"
//        [--fps 30] [--size 960x540] [--wait "expr"] [--setup "js"] [--crop x,y,w,h] [--width 720] [--colors 200]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { startServer } from './lib/serve.mjs';
import { launch } from './lib/chrome.mjs';

const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const out = resolve(opt('out', 'recording.gif'));
const frames = Number(opt('frames', 60)), fps = Number(opt('fps', 30));
const [width, height] = opt('size', '960x540').split('x').map(Number);
const crop = opt('crop')?.split(',').map(Number);
const step = opt('step', 'window.__clash.step(2)');
mkdirSync(dirname(out), { recursive: true });

const server = await startServer();
const browser = await launch({ width, height });
let failed = false;
try {
  const page = await browser.newPage();
  await page.goto(server.url + (argv[0] ?? '').replace(/^\//, ''));
  if (opt('wait')) await page.waitFor(opt('wait'));
  if (opt('setup')) await page.eval(`(async () => { ${opt('setup')} })()`);

  const filter = `${opt('width') ? `scale=${opt('width')}:-2:flags=lanczos,` : ''}split[a][b];[a]palettegen=max_colors=${opt('colors', 200)}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-vf', filter, '-loop', '0', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = new Promise((ok, fail) => { ffmpeg.once('error', fail); ffmpeg.once('exit', code => (code ? fail(new Error(`ffmpeg exited with ${code}`)) : ok())); });
  const clip = crop && { x: crop[0], y: crop[1], width: crop[2], height: crop[3] };
  for (let i = 0; i < frames; i++) {
    await page.eval(step);
    const png = await page.screenshot(null, clip);
    if (!ffmpeg.stdin.write(png)) await new Promise(r => ffmpeg.stdin.once('drain', r));
  }
  ffmpeg.stdin.end();
  await finished;
  console.log(out);
  if (page.problems.length) { failed = true; console.error(page.problems.slice(0, 10).join('\n')); }
} catch (err) {
  failed = true;
  console.error(err.message);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
