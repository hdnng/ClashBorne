// Headless Chrome over the DevTools protocol, without dependencies. It talks through Chrome's debugging pipe and not through a WebSocket:
// Node's WebSocket silently drops messages above 4 MB, which is a screenshot of about 3 MB.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acquireSlot } from './slots.mjs';

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);

/** Launch a private, temporary browser. Always call `close()`. */
export async function launch({ width = 1280, height = 720, args = [] } = {}) {
  const bin = CANDIDATES.find(p => existsSync(p));
  if (!bin) throw new Error('Chrome not found. Set CHROME_PATH.');
  const release = await acquireSlot('chrome');
  const profile = mkdtempSync(join(tmpdir(), 'clashborne-chrome-'));
  const proc = spawn(bin, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--mute-audio', `--window-size=${width},${height}`, ...args, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const exited = new Promise(r => proc.once('exit', r));
  let log = '';
  proc.stderr.on('data', d => { log = (log + d).slice(-2000); });
  const [, , , toChrome, fromChrome] = proc.stdio;
  toChrome.on('error', () => {}); // the pipe breaks when Chrome quits; `exited` deals with that
  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  const receive = text => {
    const m = JSON.parse(text);
    if (m.id) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (p) m.error ? p.fail(new Error(`${p.method}: ${m.error.message}`)) : p.ok(m.result);
    } else if (m.sessionId) listeners.get(m.sessionId)?.(m.method, m.params);
  };
  // Messages end with a zero byte and arrive in pieces of any size.
  let parts = [];
  fromChrome.on('data', chunk => {
    let from = 0;
    for (let to; (to = chunk.indexOf(0, from)) >= 0; from = to + 1) { parts.push(chunk.subarray(from, to)); receive(Buffer.concat(parts).toString('utf8')); parts = []; }
    if (from < chunk.length) parts.push(chunk.subarray(from));
  });
  exited.then(code => { for (const p of pending.values()) p.fail(new Error(`${p.method}: Chrome has quit (${code}). ${log.slice(-300)}`)); pending.clear(); });
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
    const id = ++nextId; pending.set(id, { ok, fail, method }); toChrome.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });

  await Promise.race([send('Browser.getVersion'), new Promise((_, fail) => { setTimeout(() => fail(new Error(`Chrome did not start: ${log.slice(-400)}`)), 20000).unref(); })])
    .catch(e => { proc.kill(); release(); throw e; });

  async function newPage() {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cmd = (m, p) => send(m, p, sessionId);
    /** Console errors, warnings and uncaught exceptions, in order. */
    const problems = [];
    const logs = [];
    let onLoad = null;
    listeners.set(sessionId, (method, p) => {
      if (method === 'Runtime.consoleAPICalled') {
        const text = p.args.map(a => a.value ?? a.description ?? a.type).join(' ');
        logs.push(`[${p.type}] ${text}`);
        if (p.type === 'error' || p.type === 'warning' || p.type === 'assert') problems.push(`[${p.type}] ${text}`);
      } else if (method === 'Runtime.exceptionThrown') {
        const d = p.exceptionDetails;
        problems.push(`[exception] ${d.exception?.description ?? d.text} (${d.url ?? ''}:${(d.lineNumber ?? 0) + 1})`);
      } else if (method === 'Log.entryAdded' && p.entry.level === 'error') problems.push(`[log] ${p.entry.text} ${p.entry.url ?? ''}`);
      else if (method === 'Page.loadEventFired') onLoad?.();
    });
    await Promise.all([cmd('Page.enable'), cmd('Runtime.enable'), cmd('Log.enable'),
      cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })]);

    const page = {
      problems, logs, cmd,
      async goto(href, timeoutMs = 20000) {
        const loaded = new Promise((ok, fail) => { const t = setTimeout(() => fail(new Error(`Load timeout: ${href}`)), timeoutMs); onLoad = () => { clearTimeout(t); ok(); }; });
        await cmd('Page.navigate', { url: href });
        await loaded;
      },
      /** Evaluate an expression (may be a promise) and return its JSON value. */
      async eval(expression) {
        const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      },
      async waitFor(expression, timeoutMs = 20000, what = expression) {
        const start = Date.now();
        while (!(await page.eval(`!!(${expression})`))) {
          if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for ${what}\n${problems.slice(0, 8).join('\n')}`);
          await new Promise(r => setTimeout(r, 50));
        }
      },
      async screenshot(file, clip) {
        const { data } = await cmd('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) });
        const buf = Buffer.from(data, 'base64');
        if (file) writeFileSync(file, buf);
        return buf;
      },
      /** Press or release a physical key by `KeyboardEvent.code`, for example 'KeyA' or 'Space'. */
      async key(code, down) {
        const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code === 'Space' ? ' ' : code;
        const vk = { Space: 32, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Tab: 9, Backspace: 8, ShiftLeft: 16, F1: 112 }[code] ?? key.toUpperCase().charCodeAt(0);
        await cmd('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode: vk });
      },
      async tap(code, ms = 60) { await page.key(code, true); await new Promise(r => setTimeout(r, ms)); await page.key(code, false); },
      async click(x, y) {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      },
      /** Bytes of live JS heap after a forced garbage collection. */
      async heap() { await cmd('HeapProfiler.collectGarbage'); return (await cmd('Runtime.getHeapUsage')).usedSize; },
    };
    return page;
  }

  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    await Promise.race([send('Browser.close').catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
    await Promise.race([exited, new Promise(r => setTimeout(r, 3000))]);
    if (proc.exitCode === null) proc.kill();
    release();
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 120 }); } catch { /* Windows may hold a file briefly; it is in the temp folder */ }
  }
  return { newPage, close };
}
