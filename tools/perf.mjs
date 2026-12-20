// Frame times of the real game: four bots fight, and one of everything lies on the stage all the time. Measured with requestAnimationFrame in Chrome
// on the real GPU.
// Usage: node tools/perf.mjs [--size 1920x1080] [--stages sunspire,lantern] [--secs 14] [--chars a,b,c,d] [--level 3] [--quality auto|high|low]
// Stages are measured one after the other on purpose: they share one GPU. Run it on a quiet machine, or the numbers mean little.
//
// Two lessons are built in. An item can cost more than a fighter, so what is on the stage must not depend on what happens to fall from the sky. And
// a measurement of a few seconds misses what only appears later.
import { openGame, rest } from '../test/e2e/game.mjs';

const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const [width, height] = opt('size', '1920x1080').split('x').map(Number);
const secs = Number(opt('secs', 14)), stages = opt('stages', 'sunspire,observatory,foundry,lantern').split(','), chars = opt('chars', 'brannoc,maelis,oriane,tavi').split(',');
const level = Number(opt('level', 3)), quality = opt('quality', 'auto'), LIMIT = 2; // per cent of frames that may come late

/** Runs in the page. */
async function measure(ms, quality) {
  const { app } = window.__clash, { session } = app.top, m = session.match, { createItem } = await import('/src/sim/state.js');
  app.resolution.setQuality(quality);
  const show = () => [['gadget', 'mine', 'ground'], ['gadget', 'mine', 'armed'], ['gadget', 'bomb', 'ground'], ['gadget', 'orb', 'ground'], ['weapon', 'echo', 'ground'], ['weapon', 'scythe', 'ground']].forEach(([kind, what, state], i) => {
    if (m.items.some(it => !it.dead && it.what === what && it.state === state)) return;
    m.items.push(Object.assign(createItem(m.nextUid(), kind, what, 0, 0), { state, owner: state === 'armed' ? 0 : -1, ground: 0, t: 60, life: 700, ox: 60 + i * 70, oy: -13 }));
  });
  show();
  const refill = setInterval(show, 500), frames = [], js = [], scales = new Set(); let spent = 0;
  const timed = (o, k) => { const f = o[k].bind(o); o[k] = (...a) => { const t = performance.now(); f(...a); spent += performance.now() - t; }; };
  timed(session, 'tick'); timed(session, 'drawWorld'); timed(session, 'drawUi');
  await new Promise(r => setTimeout(r, 1200));
  let last = 0; const stop = performance.now() + ms;
  await new Promise(done => { const f = now => { if (last) { frames.push(now - last); js.push(spent); scales.add(Math.round(app.resolution.scale * 100)); } spent = 0; last = now; if (now < stop) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
  clearInterval(refill);
  const s = frames.slice().sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  return { fps: 1000 * s.length / s.reduce((a, b) => a + b, 0), median: at(0.5), p95: at(0.95), p99: at(0.99), slow: 100 * s.filter(f => f > 20).length / s.length, js: js.reduce((a, b) => a + b, 0) / js.length, worst: Math.max(...js), scales: [...scales] };
}

const game = await openGame({ width, height });
let failed = false;
try {
  console.log(`${width}x${height}, 4 bots of level ${level}, one of every item, ${secs} s per stage`);
  console.log('stage           fps   median    p95    p99   slow frames   js/frame   worst js   picture');
  await game.screen('title');
  for (const stageId of stages) {
    const config = { seed: 21, stageId, mode: 'ffa', stocks: 9, countdown: false, weapons: true, gadgets: true, slots: chars.map((charId, i) => ({ charId, color: 0, team: i, control: 'bot', level })) };
    await game.eval(`__clash.app.go('match', { config: ${JSON.stringify(config)} }, { wipe: false })`);
    await game.screen('match'); await rest(300);
    const r = await game.eval(`(${measure})(${secs * 1000}, '${quality}')`), f = (v, n = 6) => v.toFixed(1).padStart(n);
    console.log(`${stageId.padEnd(12)} ${f(r.fps)}   ${f(r.median)} ${f(r.p95)} ${f(r.p99)}   ${f(r.slow)} %     ${r.js.toFixed(2).padStart(6)}     ${f(r.worst)}   ${r.scales.join(' > ')}%`);
    if (r.slow > LIMIT) failed = true;
  }
  if (game.problems.length) { failed = true; console.error(game.problems.slice(0, 5).join('\n')); }
} catch (err) { failed = true; console.error(err.message); } finally { await game.close(); }
process.exit(failed ? 1 : 0);
