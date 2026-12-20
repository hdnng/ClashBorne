// Cross-process semaphore so that several agents or test runs cannot overload the machine.
import { closeSync, mkdirSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DIR = join(tmpdir(), 'clashborne-slots');
const LIMITS = { chrome: 3, cpu: 5 };
const held = new Set();

const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

function tryTake(path) {
  try {
    const fd = openSync(path, 'wx');
    writeSync(fd, String(process.pid));
    closeSync(fd);
    held.add(path);
    return true;
  } catch {
    try {
      const pid = Number(readFileSync(path, 'utf8'));
      if (pid && !alive(pid)) unlinkSync(path); // owner crashed; free the slot for the next attempt
    } catch { /* someone else released it meanwhile */ }
    return false;
  }
}

/** Wait for a free slot of `kind` ('chrome' or 'cpu'). Resolves to a release function. */
export async function acquireSlot(kind, timeoutMs = 240000) {
  mkdirSync(DIR, { recursive: true });
  const start = Date.now();
  for (;;) {
    for (let i = 0; i < LIMITS[kind]; i++) {
      const path = join(DIR, `${kind}-${i}.lock`);
      if (tryTake(path)) return () => { if (held.delete(path)) { try { unlinkSync(path); } catch { /* already gone */ } } };
    }
    if (Date.now() - start > timeoutMs) throw new Error(`No free ${kind} slot after ${timeoutMs} ms`);
    await new Promise(r => setTimeout(r, 120 + Math.random() * 120));
  }
}

process.on('exit', () => { for (const p of held) { try { unlinkSync(p); } catch { /* already gone */ } } });
