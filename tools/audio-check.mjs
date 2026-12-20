// Hears with numbers. Renders every sound, every track and every ambience, measures them, and fails on anything a listener would
// complain about: clipping, clicks, silence, DC, NaN, levels that do not belong together. Then it runs the live engine through a
// brawl of four fighters in headless Chrome and watches its budgets.
// Usage: node tools/audio-check.mjs [--only sfx|music|ambience|live] [--ids hit.,swing.] [--tracks menu,lantern] [--out dir]
//   --out also writes WAV files and pictures: spectrogram above (40 Hz to 16 kHz, log), loudness below. Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { startServer } from './lib/serve.mjs';
import { launch } from './lib/chrome.mjs';
import { TRACKS, renderExcerpt, scoreOf } from '../src/audio/music/index.js';

const RATE = 44100;
const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const only = opt('only'), prefixes = opt('ids')?.split(',') ?? [''], outDir = opt('out') && resolve(opt('out'));
if (outDir) mkdirSync(outDir, { recursive: true });
const wants = part => !only || only.split(',').includes(part);

/** What the mix promises. Loudness in LUFS. */
const LIMITS = { music: -20, musicSpread: 1.2, belowHits: [7.5, 10.5], classSpread: 3, ambience: [-44, -30], combatMs: 1500, megabytes: 25, handleMs: 0.3, unlockMs: 40 };
/** Sounds that do the same job and must be equally loud. */
const CLASSES = [['hits, level 1', /^hit\..*\.1$/], ['hits, level 2', /^hit\..*\.2$/], ['hits, level 3', /^hit\..*\.3$/], ['swings', /^swing\.\w+$/], ['heavy swings', /^swing\..*\.heavy$/],
  ['footsteps', /^step\./], ['signature elements', /^sig\./], ['jumps', /^jump/]];

// --------------------------------------------------------------------------------------------------------- measuring
const db = v => 20 * Math.log10(Math.max(1e-9, v));

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + half; k++) {
        const xr = re[k + half] * cr - im[k + half] * ci, xi = re[k + half] * ci + im[k + half] * cr;
        re[k + half] = re[k] - xr; im[k + half] = im[k] - xi; re[k] += xr; im[k] += xi;
        const c = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = c;
      }
    }
  }
}
const windows = new Map();
const hann = n => { if (!windows.has(n)) windows.set(n, Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n))); return windows.get(n); };

/** Average power spectrum of a signal, from at most 400 windows. */
function spectrum(x, size = 2048) {
  const sum = new Float64Array(size / 2), w = hann(size), hop = Math.max(size / 2, Math.floor(x.length / 400));
  for (let at = 0; at < Math.max(1, x.length - size / 4); at += hop) {
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let i = 0; i < size && at + i < x.length; i++) re[i] = x[at + i] * w[i];
    fft(re, im);
    for (let k = 0; k < size / 2; k++) sum[k] += re[k] * re[k] + im[k] * im[k];
  }
  return sum;
}

/** BS.1770 K-weighting at 44.1 kHz, written out so that the check does not trust the code it is checking. */
function kWeighted(x) {
  let y = x;
  for (const [b0, b1, b2, a1, a2] of [
    [1.5308412300498355, -2.650979995154729, 1.1690790799210956, -1.6636551132560204, 0.7125954280732254],
    [1, -2, 1, -1.9891696736297957, 0.9891990357870394]]) {
    const out = new Float64Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = y[i], r = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = r; out[i] = r; }
    y = out;
  }
  return y;
}

/**
 * Everything the report needs about one sound.
 * @param {Float32Array[]} channels
 * @param {number} seconds  Window for the loudest moment: 0.125 for one-shots, longer for music
 */
function measure(channels, seconds = 0.125) {
  const n = channels[0].length, m = { seconds: n / RATE, peak: 0, nan: 0, dc: 0, head: 0, tail: 0 };
  let sum = 0, centre = 0, weight = 0;
  const win = Math.round(seconds * RATE), power = new Float64Array(n);
  for (const ch of channels) {
    let mean = 0;
    for (let i = 0; i < n; i++) {
      const v = ch[i];
      if (!Number.isFinite(v)) { m.nan++; continue; }
      m.peak = Math.max(m.peak, Math.abs(v)); sum += v * v; mean += v / n;
    }
    m.dc = Math.max(m.dc, Math.abs(mean));
    m.head = Math.max(m.head, Math.abs(ch[0])); m.tail = Math.max(m.tail, Math.abs(ch[n - 1]));
    const k = kWeighted(ch);
    for (let i = 0; i < n; i++) power[i] += k[i] * k[i];
    spectrum(ch).forEach((p, i) => { const a = Math.sqrt(p); centre += a * i * RATE / 2048; weight += a; });
  }
  let run = 0, best = 0, total = 0;
  for (let i = 0; i < n; i++) { run += power[i] - (i >= win ? power[i - win] : 0); total += power[i]; if (run > best) best = run; }
  m.rms = Math.sqrt(sum / (n * channels.length));
  m.centroid = centre / (weight || 1);
  m.loud = -0.691 + 10 * Math.log10(Math.max(1e-12, best / win));
  m.mean = -0.691 + 10 * Math.log10(Math.max(1e-12, total / n));
  return m;
}

/** What makes a sound unacceptable. */
function faults(m, quietest = -40) {
  const bad = [];
  if (m.nan) bad.push(`${m.nan} NaN`);
  if (db(m.peak) > -0.3) bad.push(`clips at ${db(m.peak).toFixed(2)} dBFS`);
  if (db(m.rms) < quietest) bad.push(`too quiet (${db(m.rms).toFixed(1)} dB RMS)`);
  if (m.head > 0.02) bad.push(`click at start (${m.head.toFixed(3)})`);
  if (m.tail > 0.004) bad.push(`click at end (${m.tail.toFixed(3)})`);
  if (m.dc > 0.008) bad.push(`DC offset ${m.dc.toFixed(3)}`);
  return bad;
}

// ---------------------------------------------------------------------------------------------------------- pictures
function wav(channels) {
  const n = channels[0].length, c = channels.length, b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channels[k][i])) * 32767), 44 + (i * c + k) * 2);
  return b;
}

const INFERNO = [[0, 0, 4], [31, 12, 72], [85, 15, 109], [136, 34, 106], [186, 54, 85], [227, 89, 51], [249, 140, 10], [249, 201, 50], [252, 255, 164]];
const heat = v => { // 0..1 to a colour
  const x = Math.max(0, Math.min(0.9999, v)) * (INFERNO.length - 1), i = Math.floor(x), f = x - i;
  return INFERNO[i].map((c, k) => c + (INFERNO[i + 1][k] - c) * f);
};

/**
 * Save a WAV and a picture of it. Long windows for lows, short ones for highs, tilted by 3 dB per octave so that balanced sound
 * looks even; peak and RMS envelope below; a white tick every `tick` seconds.
 * @param {[number, string][]} o.labels  [seconds, text]
 */
function picture(name, channels, { labels = [], tick = 0.1, width = 1600 } = {}) {
  const x = channels.length === 1 ? channels[0] : channels[0].map((v, i) => (v + channels[1][i]) / 2);
  const SPEC = 400, WAVE = 90, height = SPEC + WAVE, rgb = Buffer.alloc(width * height * 3), step = x.length / width;
  const sizes = [[40, 4096], [280, 2048], [1100, 1024], [4200, 512]];
  const rows = Array.from({ length: SPEC }, (_, r) => { const f = 40 * 400 ** (1 - (r + 0.5) / SPEC); return { f, n: sizes.findLast(([from]) => f >= from)?.[1] ?? 4096 }; });
  const put = (px, py, c) => { const o = (py * width + px) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; };
  const ticks = new Set(Array.from({ length: Math.floor(x.length / RATE / tick) }, (_, i) => Math.round((i + 1) * tick * RATE / step)));
  for (let px = 0; px < width; px++) {
    const mid = Math.floor((px + 0.5) * step), mags = new Map();
    for (const [, n] of sizes) {
      const re = new Float64Array(n), im = new Float64Array(n), w = hann(n);
      for (let i = 0; i < n; i++) re[i] = (x[mid - n / 2 + i] ?? 0) * w[i];
      fft(re, im);
      mags.set(n, re.subarray(0, n / 2).map((v, i) => Math.hypot(v, im[i]) * 4 / n));
    }
    rows.forEach(({ f, n }, r) => {
      const pos = f * n / RATE, i = Math.floor(pos), m = mags.get(n), a = m[i] + (m[i + 1] - m[i]) * (pos - i);
      put(px, r, ticks.has(px) && r > SPEC - 7 ? [255, 255, 255] : heat((db(a) + 3 * Math.log2(f / 1000) + 78) / 66));
    });
    let peak = 0, sum = 0;
    const a = Math.floor(px * step), b = Math.max(a + 1, Math.floor((px + 1) * step));
    for (let i = a; i < b; i++) { peak = Math.max(peak, Math.abs(x[i] ?? 0)); sum += (x[i] ?? 0) ** 2; }
    const rms = Math.sqrt(sum / (b - a)), h = v => Math.round(Math.min(1, v) * (WAVE / 2 - 2));
    for (let d = -WAVE / 2; d < WAVE / 2; d++) put(px, SPEC + WAVE / 2 + d, Math.abs(d) <= h(rms) ? [255, 184, 56] : Math.abs(d) <= h(peak) ? [150, 92, 60] : [26, 19, 51]);
  }
  for (const hz of [100, 1000, 10000]) { const r = Math.round(SPEC * (1 - Math.log(hz / 40) / Math.log(400))); for (let px = 0; px < width; px += 8) put(px, r, [120, 120, 160]); }
  writeFileSync(join(outDir, `${name}.wav`), wav(channels));
  const font = process.platform === 'win32' ? ":fontfile='C\\:/Windows/Fonts/arialbd.ttf'" : '';
  const text = labels.map(([t, label], i) => `drawtext=text='${label}'${font}:x=${Math.round(t * RATE / step) + 3}:y=${4 + (i % 2) * 18}:fontsize=15:fontcolor=white:box=1:boxcolor=0x1A1333AA`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', `${width}x${height}`, '-i', '-', '-vf', text.join(',') || 'null',
    '-frames:v', '1', join(outDir, `${name}.png`)], { input: rgb });
}

// ------------------------------------------------------------------------------------------------------------ report
const problems = [], pad = (v, n) => String(v).padStart(n);
const header = title => console.log(`\n${title.padEnd(24)}  length   peak    rms   LUFS  centroid`);
function row(id, m, { loud = m.loud, quietest, extra = '' } = {}) {
  const bad = faults(m, quietest);
  for (const b of bad) problems.push(`${id}: ${b}`);
  console.log(`${id.padEnd(24)}${pad(m.seconds.toFixed(2), 6)} s ${pad(db(m.peak).toFixed(1), 6)} ${pad(db(m.rms).toFixed(1), 6)} ${pad(loud.toFixed(1), 6)} ${pad(Math.round(m.centroid), 6)} Hz  ${extra}${bad.length ? `  << ${bad.join(', ')}` : ''}`);
}
/** Total and idle processor time so far, to find out how much of the machine other programs are using. */
const clock = () => cpus().reduce(([idle, all], { times: t }) => [idle + t.idle, all + t.idle + t.user + t.sys + t.nice + t.irq], [0, 0]);
function demand(ok, text) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) problems.push(text); }

// -------------------------------------------------------------------------------------------------------- in the page
const server = await startServer();
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.goto(`${server.url}dev/audio.html?bare`);
  const run = (fn, ...args) => page.eval(`(${fn})(${args.map(a => JSON.stringify(a)).join(',')})`);
  await run(async () => {
    window.kept = [];
    /** Keep samples in the page and tell how many there are; `portion` hands them over bit by bit, because the DevTools socket drops big messages. */
    window.keep = channels => { kept = channels; return channels.map(c => c.length); };
    window.portion = (c, from, to) => { const f = kept[c].slice(from, to), u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    const [bank, ids] = await Promise.all([import('/src/audio/bank.js'), import('/src/audio/ids.js')]);
    Object.assign(window, { ...bank, ...ids });
  });
  /** Bring over the sample arrays that `fn` returns. */
  const fetchSamples = async (fn, ...args) => {
    const lengths = await page.eval(`(async () => keep(await (${fn})(${args.map(a => JSON.stringify(a)).join(',')})))()`), out = [];
    for (let c = 0; c < lengths.length; c++) {
      const x = new Float32Array(lengths[c]);
      for (let at = 0; at < x.length; at += 250000) { const b = Buffer.from(await run((i, a, z) => portion(i, a, z), c, at, at + 250000), 'base64'); x.set(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), at); }
      out.push(x);
    }
    return out;
  };
  const strongHits = [];

  // ---- sound effects
  if (wants('sfx')) {
    const ids = (await run(() => SFX_IDS)).filter(id => prefixes.some(p => id.startsWith(p)));
    // The combat set has to be ready in time. Other programs may be busy, so the best of three counts.
    const times = [], before = clock();
    if (!opt('ids')) for (let i = 0; i < 3 && !(times.at(-1) < LIMITS.combatMs); i++) times.push(await run(async () => { const t = performance.now(); await new SoundBank().prepare(SETS.combat); return performance.now() - t; }));
    const after = clock(), busy = 1 - (after[0] - before[0]) / (after[1] - before[1]);
    await run(async wanted => { window.bank = new SoundBank(); await bank.prepare(wanted); }, ids);
    header('SOUND');
    const families = new Map(), loudness = new Map();
    for (const id of ids) {
      const list = (await fetchSamples(i => bank.get(i).map(b => b.getChannelData(0)), id)).map(x => [x]), all = list.map(ch => measure(ch));
      const worst = all.reduce((a, b) => (faults(b).length > faults(a).length ? b : a)), loud = all.reduce((s, m) => s + m.loud, 0) / all.length;
      row(id, worst, { loud, extra: `x${list.length}` });
      loudness.set(id, loud);
      if (/^hit\..*\.3$/.test(id)) strongHits.push(loud);
      const [a, b] = id.split('.'), family = ['hit', 'swing', 'sig'].includes(a) ? `${a}.${b}` : a;
      if (!families.has(family)) families.set(family, []);
      families.get(family).push([id, list[0][0]]);
    }
    console.log();
    for (const [name, pattern] of CLASSES) {
      const levels = [...loudness].filter(([id]) => pattern.test(id)).map(([, l]) => l);
      if (levels.length > 1) { const spread = Math.max(...levels) - Math.min(...levels); demand(spread <= LIMITS.classSpread, `${name}: within ${spread.toFixed(1)} dB (limit ${LIMITS.classSpread})`); }
    }
    if (times.length) {
      const text = `combat set ready in ${times.map(t => Math.round(t)).join(', ')} ms (limit ${LIMITS.combatMs}), machine ${Math.round(busy * 100)}% busy`;
      if (Math.min(...times) >= LIMITS.combatMs && busy > 0.8) console.log(`note ${text}: too busy to judge`); else demand(Math.min(...times) < LIMITS.combatMs, text);
    }
    if (outDir) {
      for (const [name, sounds] of families) { // one picture per family: the first variation of each member, 60 ms apart
        const gap = Math.round(0.06 * RATE), sheet = new Float32Array(sounds.reduce((n, [, x]) => n + x.length + gap, 0)), labels = [];
        let at = 0;
        for (const [id, x] of sounds) { labels.push([at / RATE, id]); sheet.set(x, at); at += x.length + gap; }
        picture(name, [sheet], { labels });
      }
    }
  }

  // ---- music: the samples come from the browser, the band plays here
  if (wants('music')) {
    const ids = opt('tracks')?.split(',') ?? Object.keys(TRACKS), samples = new Map();
    const index = await run(async wanted => {
      const [{ createLibrary }, { samplesOf }] = await Promise.all([import('/src/audio/music/samples.js'), import('/src/audio/music/index.js')]);
      window.library = createLibrary();
      await library.prepare([...new Set(wanted.flatMap(samplesOf))]);
      return [...library.buffers].map(([name, list]) => [name, list.map(z => z.m)]);
    }, ids);
    for (const [name, pitches] of index) { const data = await fetchSamples(n => library.get(n).map(z => z.data), name); samples.set(name, pitches.map((m, i) => ({ m, data: data[i] }))); }
    header('MUSIC, 30 s');
    const means = [];
    for (const id of ids) {
      const score = scoreOf(id), bar = score.marks.find(k => k.name === 'verse 2')?.bar ?? score.marks[1].bar, barTime = score.step * 16;
      const m = measure(renderExcerpt(id, { samples, bar, seconds: 30 }), 0.4), tense = measure(renderExcerpt(id, { samples, bar, seconds: 30, last: true }), 0.4);
      row(id, m, { loud: m.mean, extra: `loudest 0.4 s ${m.loud.toFixed(1)}, last stock ${tense.mean >= m.mean ? '+' : ''}${(tense.mean - m.mean).toFixed(1)} dB, loop of ${score.bars.length - score.loopBar} bars` });
      for (const b of faults(tense)) problems.push(`${id}, last stock: ${b}`);
      means.push(m.mean);
      if (outDir) {
        const whole = score.bars.length * barTime;
        picture(`music-${id}`, renderExcerpt(id, { samples, seconds: whole }), { labels: score.marks.map(k => [k.bar * barTime, k.name]), tick: barTime * 4 });
        picture(`music-${id}-8bars`, renderExcerpt(id, { samples, bar, seconds: barTime * 8 }), { labels: [[0, score.marks.findLast(k => k.bar <= bar).name]], tick: barTime });
      }
    }
    console.log();
    const off = Math.max(...means.map(v => Math.abs(v - LIMITS.music)));
    demand(off <= LIMITS.musicSpread, `every track within ${off.toFixed(1)} dB of ${LIMITS.music} LUFS (limit ${LIMITS.musicSpread})`);
    if (strongHits.length) {
      const below = strongHits.reduce((a, b) => a + b) / strongHits.length - means.reduce((a, b) => a + b) / means.length;
      demand(below >= LIMITS.belowHits[0] && below <= LIMITS.belowHits[1], `music is ${below.toFixed(1)} dB below strong hits (wanted: about 9)`);
    }
  }

  // ---- ambience
  if (wants('ambience')) {
    header('AMBIENCE, 24 s');
    for (const id of await run(() => AMBIENCE_IDS)) {
      const ch = await fetchSamples(async stage => {
        const { Ambience } = await import('/src/audio/ambience.js'), ctx = new OfflineAudioContext(2, 24 * 44100, 44100), a = new Ambience();
        a.open(ctx, ctx.destination);
        await a.prepare(stage);
        await a.play(stage, 1.5);
        for (let t = 0.1; t < 24; t += 0.1) ctx.suspend(t).then(() => { a.tick(); if (t > 22 && a.place) a.play(null); return ctx.resume(); });
        const b = await ctx.startRendering();
        return [b.getChannelData(0), b.getChannelData(1)];
      }, id);
      const m = measure(ch, 1);
      row(id, m, { loud: m.mean, quietest: -62, extra: `loudest second ${m.loud.toFixed(1)}` });
      if (!(m.mean > LIMITS.ambience[0] && m.mean < LIMITS.ambience[1])) problems.push(`ambience ${id}: ${m.mean.toFixed(1)} LUFS is not between ${LIMITS.ambience.join(' and ')}`);
      if (outDir) picture(`ambience-${id}`, ch, { tick: 1 });
    }
  }

  // ---- the engine itself, live
  if (wants('live')) {
    console.log('\nLIVE ENGINE');
    const live = await browser.newPage();
    await live.goto(`${server.url}dev/audio.html?bare`);
    const on = (fn, ...args) => live.eval(`(${fn})(${args.map(a => JSON.stringify(a)).join(',')})`);
    await on(async () => {
      // Write down every connection, before the engine makes its first one.
      const { connect, disconnect } = AudioNode.prototype, outs = new Map();
      AudioNode.prototype.connect = function (to, ...rest) { if (!(this.context instanceof OfflineAudioContext)) { if (!outs.has(this)) outs.set(this, new Set()); outs.get(this).add(to); } return connect.call(this, to, ...rest); };
      AudioNode.prototype.disconnect = function (...to) { const o = outs.get(this); if (o) { if (to.length) o.delete(to[0]); else o.clear(); if (!o.size) outs.delete(this); } return disconnect.apply(this, to); };
      /** Nodes from which a path leads to the speakers: those are what the audio thread has to work on. */
      window.working = () => {
        const known = new Map([[A.ctx.destination, true]]);
        const leads = n => { if (!known.has(n)) { known.set(n, false); let any = false; for (const to of outs.get(n) ?? []) any = leads(to) || any; known.set(n, any); } return known.get(n); };
        let count = 0;
        for (const n of outs.keys()) if (leads(n)) count++;
        return count;
      };
      window.A = (await import('/src/audio/index.js')).audio;
      A.music('menu');
    });
    await new Promise(r => setTimeout(r, 5000)); // a title screen that is looked at for a moment
    const opening = await on(async () => { const t = performance.now(); A.unlock(); const blocked = performance.now() - t; A.play('ui.start'); while (!A.ready) await new Promise(r => setTimeout(r, 2)); return [blocked, performance.now() - t]; });
    demand(opening[0] < LIMITS.unlockMs, `the first key press blocks the page for ${opening[0].toFixed(1)} ms (limit ${LIMITS.unlockMs}), sound after ${Math.round(opening[1])} ms`);

    const result = await on(async seconds => {
      const src = 'registerProcessor("tap", class extends AudioWorkletProcessor { process([i]) { if (i[0]) this.port.postMessage([i[0].slice(), (i[1] ?? i[0]).slice()]); return true; } })';
      await A.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      const { STRIKERS, ELEMENTS } = await import('/src/audio/ids.js'), any = l => l[Math.floor(Math.random() * l.length)], R = (a, b) => a + (b - a) * Math.random();
      const play = async stage => { A.music(stage); A.ambience(stage); await A.preload(stage); while (A.places.id && !A.places.place) await new Promise(r => setTimeout(r, 20)); };
      // Walk through all stages first, so that everything that stays in memory has had its chance to pile up.
      let bytes = 0;
      for (const stage of ['observatory', 'foundry', 'lantern', 'sunspire']) { await play(stage); await A.bank.prepare(['ko.final', 'bomb.boom', ...ELEMENTS.map(e => `sig.${e}`)]); await new Promise(r => setTimeout(r, 1600)); bytes = Math.max(bytes, A.stats.bytes); }
      const tap = new AudioWorkletNode(A.ctx, 'tap'), parts = [[], []];
      tap.port.onmessage = e => { parts[0].push(e.data[0]); parts[1].push(e.data[1]); };
      const idle = working();
      A.out.connect(tap);
      const m = { tick: 0, phase: 'play', config: { stocks: 3 }, fighters: [0, 1, 2, 3].map(i => ({ id: i, x: (i - 1.5) * 300, out: false, state: 'idle' })) };
      let spent = 0, events = 0, voices = 0, nodes = 0;
      const send = ev => { const t = performance.now(); A.handle(ev, m); spent += performance.now() - t; events++; };
      const frames = seconds * 60, t0 = performance.now();
      send({ type: 'MATCH_START' });
      await new Promise(done => {
        const frame = () => {
          while (m.tick < Math.min(frames, (performance.now() - t0) * 0.06)) {
            const t = ++m.tick;
            for (const f of m.fighters) {
              const { id, x } = f, weapon = any(STRIKERS), slot = any(['nlight', 'slight', 'nsig', 'sair']);
              f.x += R(-8, 8);
              if (t % 9 === id) send({ type: 'CUE', cue: 'footstep', surface: any(['stone', 'wood', 'metal', 'grass']), speed: 8, x, id });
              if (Math.random() < 0.06) send(any([{ type: 'JUMP', kind: any(['ground', 'air', 'wall']), x, id }, { type: 'LAND', speed: R(4, 24), surface: 'stone', x, id }, { type: 'DODGE', kind: any(['spot', 'dir', 'chase']), x, id }, { type: 'DASH', x, id },
                { type: 'CUE', cue: 'sfx', name: `sig.${any(ELEMENTS)}`, id, x }, { type: 'BOUNCE', speed: R(8, 50), surface: 'stone', x, id }]));
              if (Math.random() < 0.035) {
                send({ type: 'SWING', id, moveId: 'x', weapon, slot, x });
                const s = Math.floor(R(0, 4));
                if (Math.random() < 0.6) send({ type: 'HIT', attacker: id, victim: (id + 1) % 4, weapon, slot, source: 'move', strength: s, dmg: 5 + s * 5, hitstop: 4 + 3 * s, x });
              }
            }
            if (t === frames >> 1) { send({ type: 'KO', id: 1, x: 900 }); send({ type: 'STOCK_LOST', id: 1, stocksLeft: 1 }); }
            if (t === frames - 170) { m.phase = 'finish'; send({ type: 'KO', id: 2, x: -900, last: true }); send({ type: 'MATCH_END' }); }
            voices = Math.max(voices, A.stats.voices); if (t % 20 === 0) nodes = Math.max(nodes, working());
          }
          if (m.tick < frames) requestAnimationFrame(frame); else done();
        };
        frame();
      });
      A.out.disconnect(tap);
      await new Promise(r => setTimeout(r, 6000));
      window.recorded = parts.map(list => { const x = new Float32Array(list.length * 128); list.forEach((c, i) => x.set(c, i * 128)); return x; });
      return { perFrame: spent / frames, events, voices, nodes, idle, after: working(), bytes: Math.max(bytes, A.stats.bytes) };
    }, 12);
    // Same transfer as above, from the other page.
    const tape = [];
    for (const c of [0, 1]) {
      const n = await on(i => recorded[i].length, c), x = new Float32Array(n);
      for (let at = 0; at < n; at += 250000) {
        const b = Buffer.from(await on((i, a) => { const f = recorded[i].slice(a, a + 250000), u = new Uint8Array(f.buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); }, c, at), 'base64');
        x.set(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), at);
      }
      tape.push(x);
    }
    const m = measure(tape, 0.4);
    demand(!m.nan && db(m.peak) <= -0.3, `brawl of 12 s at the speakers: peak ${db(m.peak).toFixed(1)} dBFS, ${m.mean.toFixed(1)} LUFS on average, loudest ${m.loud.toFixed(1)}`);
    demand(result.voices <= 28, `${result.events} events, up to ${result.voices} voices (limit 28)`);
    demand(result.perFrame <= LIMITS.handleMs, `handle() takes ${result.perFrame.toFixed(3)} ms per frame on average (limit ${LIMITS.handleMs}); the music needs none`);
    demand(result.after <= result.idle + 6, `working nodes: ${result.idle} before, up to ${result.nodes} during, ${result.after} after the brawl (a bird may be singing)`);
    demand(result.bytes <= LIMITS.megabytes * 2 ** 20, `all buffers together ${(result.bytes / 2 ** 20).toFixed(1)} MB at most, after visiting every stage (limit ${LIMITS.megabytes})`);
    if (outDir) picture('live-brawl', tape, { tick: 1 });
    problems.push(...live.problems);
  }
  problems.push(...page.problems);
  if (outDir) console.log(`\npictures and WAV files in ${outDir}`);
} catch (err) {
  problems.push(err.stack ?? err.message);
} finally {
  await browser.close();
  await server.close();
}
console.log(problems.length ? `\nFAILED\n${problems.slice(0, 40).join('\n')}` : '\nPASSED');
process.exit(problems.length ? 1 : 0);
