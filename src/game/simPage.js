// Balance simulation in the browser: index.html?sim=300 [&seed=1]. The same code as tools/sim.mjs, in Web Workers, with a progress view.
// The report can be read on the page and saved as BALANCE_REPORT.md. Its digest must be the one that Node prints for the same matches.
//
// This module is its own worker: without a document it plays matches and sends the records back.
// For tests: `window.simReport` holds { text, sum, seconds } once everything has been played.
import { addUp, playJob, reportOf, schedule, verdicts } from '../core/balance.js';
import { C, F } from '../ui/theme.js';

if (typeof document === 'undefined') self.onmessage = ({ data }) => self.postMessage(playJob(data));

const CSS = `
  .sim { position: fixed; inset: 0; overflow: auto; background: ${C.ink}; color: ${C.paper}; font: ${F.body(16)}; line-height: 1.5; user-select: text; cursor: default; }
  .sim main { max-width: 980px; margin: 0 auto; padding: 48px 28px 80px; }
  .sim h1 { font: ${F.display(40)}; margin: 0 0 6px; }
  .sim p { margin: 0 0 14px; color: ${C.mute}; }
  .sim .bar { height: 18px; background: ${C.night}; transform: skewX(-12deg); margin: 22px 0 10px; }
  .sim .bar i { display: block; height: 100%; width: 0; background: ${C.gold}; }
  .sim table { border-collapse: collapse; margin: 18px 0; width: 100%; font-variant-numeric: tabular-nums; }
  .sim td, .sim th { text-align: left; padding: 7px 12px 7px 0; border-bottom: 1px solid ${C.dusk}; }
  .sim th { color: ${C.mute}; font-weight: 400; }
  .sim .ok { color: ${C.teal}; } .sim .bad { color: ${C.coral}; font-weight: 700; }
  .sim button { font: ${F.display(20)}; color: ${C.ink}; background: ${C.gold}; border: 0; padding: 10px 26px; margin: 6px 14px 6px 0; transform: skewX(-12deg); cursor: pointer; }
  .sim button:focus-visible { outline: 3px solid ${C.paper}; outline-offset: 3px; }
  .sim pre { white-space: pre-wrap; background: ${C.night}; padding: 18px 20px; font: 13px/1.5 ui-monospace, Consolas, monospace; }`;

const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };

/**
 * Take over the page and start.
 * @param {{ loop: { stop(): void } }} app   The game behind it stands still meanwhile: the processor is needed here
 * @param {{ n?: number, seed?: number }} [o]
 */
export async function openSim(app, { n = 300, seed = 1 } = {}) {
  app.loop.stop();
  document.body.style.cursor = 'default';
  const jobs = schedule({ n, seed }), fill = el('i'), status = el('p', { textContent: 'Starting …' }), results = el('div');
  const page = el('div', { className: 'sim' }, el('style', { textContent: CSS }), el('main', {},
    el('h1', { textContent: 'Balance simulation' }),
    el('p', { textContent: `${n} matches, Expert against Expert: every pairing, every stage, sides swapped. Seeds ${seed} to ${seed + n - 1}.` }),
    el('div', { className: 'bar' }, fill), status, results));
  document.body.append(page);

  const start = performance.now(), seconds = () => (performance.now() - start) / 1000;
  try {
    const records = await playAll(jobs, done => {
      fill.style.width = `${done / n * 100}%`;
      const left = seconds() / done * (n - done);
      status.textContent = `${done} of ${n} matches played, about ${left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`} left.`;
    });
    const sum = addUp(records), text = reportOf(sum, { command: `node tools/sim.mjs --n ${n} --seed ${seed}` }), took = seconds();
    status.textContent = `${n} matches in ${took.toFixed(0)} s.`;
    show(results, sum, text);
    window.simReport = { text, sum, seconds: took };
  } catch (err) {
    console.error(err);
    status.textContent = 'The simulation stopped with an error. The browser console has the details.';
  }
}

/** Play all jobs in as many workers as the machine has room for. */
function playAll(jobs, onDone) {
  const queue = [...jobs], records = [], crew = [];
  return new Promise((done, fail) => {
    const size = Math.max(1, Math.min(navigator.hardwareConcurrency || 2, 8, jobs.length));
    for (let i = 0; i < size; i++) {
      const worker = new Worker(import.meta.url, { type: 'module' });
      crew.push(worker);
      worker.onmessage = ({ data }) => {
        records.push(data);
        onDone(records.length);
        if (queue.length) worker.postMessage(queue.shift());
        else if (records.length === jobs.length) { for (const w of crew) w.terminate(); done(records); }
      };
      worker.onerror = e => { for (const w of crew) w.terminate(); fail(new Error(e.message || 'A worker could not be started')); };
      worker.postMessage(queue.shift());
    }
  });
}

function show(box, sum, text) {
  const rows = verdicts(sum), missed = rows.filter(v => !v.ok).length;
  const save = el('button', { type: 'button', textContent: 'Save BALANCE_REPORT.md', onclick: () => {
    const href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    el('a', { href, download: 'BALANCE_REPORT.md' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } });
  box.append(
    el('table', {}, el('tr', {}, ...['Metric', 'Target', 'Result (95% interval)', ''].map(t => el('th', { textContent: t }))),
      ...rows.map(v => el('tr', {}, ...[v.what, v.target, v.value].map(t => el('td', { textContent: t })), el('td', { textContent: v.ok ? 'met' : 'missed', className: v.ok ? 'ok' : 'bad' })))),
    el('p', { textContent: missed ? `${missed} of ${rows.length} targets missed.` : 'All targets met.' }),
    save, el('button', { type: 'button', textContent: 'Back to the game', onclick: () => { location.search = ''; } }),
    el('pre', { textContent: text }));
  save.focus({ preventScroll: true });
}
