// Balance simulation: Expert against Expert, every pairing, every stage, in worker processes. Writes BALANCE_REPORT.md.
// Usage: node tools/sim.mjs [--n 300] [--seed 1] [--level 3] [--jobs 4] [--out BALANCE_REPORT.md] [--note "..."]
//        [--also larger.json]   records of a second run with other seeds, shown next to this one
//        [--pairs sorrel:veyra,tavi:oriane] [--stages sunspire,foundry] [--save raw.json] [--from a.json,b.json] [--no-report]
//        node tools/sim.mjs --only 17 [--n 300] [--seed 1]      trace a single match of the schedule, tick by tick
//   The section on the rounds of balancing, with the numbers before and after, comes from docs/balance-rounds.md.
//   --command what the report names as the way to reproduce it, when it is built from saved records
//   --save    keeps the raw records; --from builds the report out of saved ones instead of playing. Several files are put together
// Exit code 1 when a target is missed.
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireSlot } from './lib/slots.mjs';
import { ROOT } from './lib/serve.mjs';
import { addUp, playJob, reportOf, schedule, verdicts } from '../src/core/balance.js';
import { EV } from '../src/sim/events.js';

/** Play jobs in worker processes. Every worker asks for its next match when it is done, so a slow one does not hold up the others. */
export async function playAll(jobs, { workers = 4, onDone = () => {} } = {}) {
  const queue = [...jobs], records = [];
  const ended = [];
  for (let w = 0; w < Math.min(workers, jobs.length); w++) ended.push(new Promise((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url), ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    child.on('message', record => {
      if (record.index !== undefined) { records.push(record); onDone(records.length, record); }
      child.send(queue.shift() ?? null);
    });
    child.on('error', fail);
    child.on('exit', code => (code ? fail(new Error(`Worker ended with code ${code}`)) : done()));
  }));
  await Promise.all(ended);
  return records;
}

/** Short name for the state of everything that decides a match, so that a report can be told from an outdated one. */
export function fingerprint() {
  const sum = createHash('sha1');
  for (const dir of ['src/ai', 'src/data', 'src/sim']) for (const f of readdirSync(join(ROOT, dir), { recursive: true }).map(String).filter(n => n.endsWith('.js')).sort()) sum.update(f.replaceAll('\\', '/')).update(readFileSync(join(ROOT, dir, f)));
  return sum.digest('hex').slice(0, 10);
}

async function work() {
  const release = await acquireSlot('cpu', 1200000);
  process.on('message', job => { if (job) process.send(playJob(job)); else { release(); process.disconnect(); } });
  process.send({});
}

function trace(job) {
  const line = (m, text) => console.log(`${String(m.tick).padStart(6)}  ${text}`), who = (m, id) => (id < 0 ? 'nobody' : `${m.fighters[id].charId}#${id}`);
  const record = playJob(job, m => {
    for (const ev of m.events) {
      if (ev.type === EV.HIT) line(m, `${who(m, ev.attacker)} hits ${who(m, ev.victim)} with ${ev.moveId}: ${ev.dmg.toFixed(1)} -> ${ev.damage.toFixed(0)}%, knockback ${ev.kb.toFixed(1)}${ev.combo > 1 ? `, hit ${ev.combo}${ev.trueCombo ? ' (true)' : ''}` : ''}`);
      else if (ev.type === EV.STOCK_LOST) line(m, `${who(m, ev.id)} loses a stock at ${ev.damage.toFixed(0)}% to ${who(m, ev.by)}, ${ev.stocksLeft} left${ev.selfDestruct ? ' (self-destruct)' : ''}`);
      else if ([EV.PICKUP, EV.THROW, EV.STAGE, EV.MATCH_END].includes(ev.type)) line(m, `${ev.type} ${ev.id === undefined ? '' : who(m, ev.id)} ${ev.what ?? ev.name ?? ev.reason ?? ''} ${ev.phase ?? ''}`);
    }
  });
  console.log(JSON.stringify({ ...job, clock: record.clock, reason: record.reason, odd: record.odd, hash: record.hash }));
}

async function main(argv) {
  const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
  const n = Number(opt('n', 300)), seed = Number(opt('seed', 1)), level = Number(opt('level', 3)), file = resolve(ROOT, opt('out', 'BALANCE_REPORT.md'));
  const options = { n, seed, level, ...(opt('stages') ? { stages: opt('stages').split(',') } : {}), ...(opt('pairs') ? { pairs: opt('pairs').split(',').map(p => p.split(':')) } : {}) };
  const jobs = schedule(options);
  if (argv.includes('--only')) { trace(jobs[Number(opt('only'))]); return true; }

  let records = [], took = 0;
  const from = opt('from'), state = fingerprint();
  if (from) for (const f of from.split(',')) { const base = records.length; records.push(...JSON.parse(readFileSync(f, 'utf8')).map((r, i) => ({ ...r, index: base + i }))); }
  else {
    const start = performance.now();
    records = await playAll(jobs, { workers: Number(opt('jobs', Math.min(4, availableParallelism()))), onDone: done => { if (done % 30 === 0 || done === n) console.log(`${done} of ${n} matches, ${((performance.now() - start) / 1000).toFixed(0)} s`); } });
    took = (performance.now() - start) / 1000;
    if (fingerprint() !== state) console.log('WARNING: src/sim, src/data or src/ai changed while the matches were running. Run it again.');
  }
  if (opt('save')) writeFileSync(opt('save'), JSON.stringify([...records].sort((a, b) => a.index - b.index)));

  const sum = addUp(records), rows = verdicts(sum);
  for (const v of rows) console.log(`${v.ok ? 'met   ' : 'MISSED'} ${v.what.padEnd(40)} ${v.value}   (target ${v.target}${v.sure ? '' : ', not beyond doubt'})`);
  for (const o of sum.odd.slice(0, 12)) console.log(`fault  ${o.odd[0]} in match ${o.index} (seed ${o.seed}, ${o.stageId}, ${o.chars.join(' against ')}) at tick ${o.odd[1]}: ${o.odd[3]}`);
  if (!argv.includes('--no-report')) {
    const history = join(ROOT, 'docs/balance-rounds.md'), rounds = existsSync(history) ? readFileSync(history, 'utf8') : '', command = opt('command') ?? `node tools/sim.mjs${from ? ` --from ${from}` : ` --n ${n} --seed ${seed}${level === 3 ? '' : ` --level ${level}`}${opt('stages') ? ` --stages ${opt('stages')}` : ''}${opt('pairs') ? ` --pairs ${opt('pairs')}` : ''}`}`;
    const notes = [...(from ? [] : [`State of src/sim, src/data and src/ai: \`${state}\`.`]), ...(opt('note') ? [opt('note')] : [])];
    writeFileSync(file, reportOf(sum, { command, notes, rounds, also: opt('also') ? addUp(JSON.parse(readFileSync(opt('also'), 'utf8'))) : null }));
    console.log(`${join('', file)}${took ? `, ${took.toFixed(0)} s for ${records.length} matches` : ''}`);
  }
  return rows.every(v => v.ok);
}

if (process.argv[2] === '--worker') await work();
else if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = await main(process.argv.slice(2)) ? 0 : 1;
