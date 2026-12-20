// Run every test file in parallel and print one line per file. Usage: node tools/test-all.mjs [name ...]
// Exit code 1 when anything fails. Faster to read than the default reporter, and it names the slowest files.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/serve.mjs';

const JOBS = 4, wanted = process.argv.slice(2);
const files = readdirSync(join(ROOT, 'test')).filter(f => f.endsWith('.test.mjs') && (!wanted.length || wanted.some(w => f.startsWith(`${w}.`))));
const queue = [...files], results = [];

async function worker() {
  for (let file; (file = queue.shift());) {
    const t0 = Date.now(), proc = spawn(process.execPath, ['--test', '--test-reporter=tap', join('test', file)], { cwd: ROOT });
    let out = '';
    proc.stdout.on('data', d => { out += d; }); proc.stderr.on('data', d => { out += d; });
    await new Promise(done => proc.once('close', done));
    const count = k => Number(out.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] ?? 0);
    results.push({ file, pass: count('pass'), fail: count('fail') + (count('tests') ? 0 : 1), secs: (Date.now() - t0) / 1000, bad: out.split('\n').filter(l => /^\s*not ok/.test(l)).slice(0, 6) });
  }
}
await Promise.all(Array.from({ length: JOBS }, worker));
let pass = 0, fail = 0;
for (const r of results.sort((a, b) => a.file.localeCompare(b.file))) {
  pass += r.pass; fail += r.fail;
  console.log(`${r.fail ? 'FAIL' : 'ok  '} ${r.file.replace('.test.mjs', '').padEnd(14)} ${String(r.pass).padStart(4)} passed ${String(r.fail).padStart(3)} failed  ${r.secs.toFixed(1)} s`);
  for (const line of r.bad) console.log(`       ${line.trim()}`);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
