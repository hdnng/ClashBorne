// The struck and plucked half of the orchestra. Every drum and every plucked, rung or bowed short note is rendered once with
// the same toolkit as the sound effects and then played back as a sample, which keeps the audio thread light.
// All samples have the same peak; the mix happens in the channels of each track.
import { gainOf, peakOf, softClip } from '../dsp.js';
import { MATERIAL } from '../kit.js';
import { SoundBank } from '../bank.js';
import { hz } from './score.js';

/** Metallic cluster of square waves, the heart of every cymbal machine since 1980. */
const metal = (k, t, f, gain, o) => {
  const out = k.gain(gain, o.out ?? k.out);
  for (const r of [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523]) k.tone({ t, type: 'square', f: f * r, ...o, gain: 0.17, out });
};

/** name -> { n: round robins, dur, draw } */
const DRUMS = {
  /** Tight and dry, with a beater click: the engine room. */
  kick: { n: 1, dur: 0.42, draw(k) {
    k.thump({ from: 190, to: 49, drop: 0.022, h: 0.02, d: 0.3, gain: 1, drive: 2 });
    k.noise({ bp: 3200, q: 0.8, a: 0.0003, d: 0.009, gain: 0.5 });
    k.thump({ from: 420, to: 120, drop: 0.006, d: 0.03, gain: 0.4 });
  } },
  /** Softer and rounder, for the quiet places. */
  kicksoft: { n: 1, dur: 0.45, draw(k) {
    k.thump({ from: 135, to: 45, drop: 0.03, h: 0.02, d: 0.34, a: 0.003, gain: 1, drive: 1.2 });
    k.noise({ color: 'pink', lp: 900, d: 0.02, gain: 0.35 });
  } },
  /** A press, not a drum. */
  kickiron: { n: 1, dur: 0.5, draw(k) {
    const out = k.drive(3.5);
    k.thump({ from: 230, to: 46, drop: 0.026, h: 0.03, d: 0.34, gain: 0.9, drive: 3, out });
    k.noise({ bp: 1700, q: 0.8, d: 0.018, gain: 0.7, out });
    k.ring({ f: 260, partials: MATERIAL.iron, d: 0.8, gain: 0.12, out });
  } },
  snare: { n: 3, dur: 0.4, draw(k) {
    k.thump({ from: 330, to: 186, drop: 0.012, d: 0.12, gain: 0.75, drive: 1.6 });
    k.tone({ f: k.vary(278, 0.01), d: 0.07, gain: 0.25 });
    k.noise({ bp: 4200, q: 0.5, a: 0.0006, d: k.vary(0.19), gain: 1.1 });
    k.noise({ hp: 1800, d: 0.03, gain: 0.7, drive: 2 });
  } },
  /** Rope-tensioned field snare: longer wires, more wood. */
  march: { n: 3, dur: 0.38, draw(k) {
    k.thump({ from: 290, to: 205, drop: 0.01, d: 0.1, gain: 0.55 });
    k.noise({ bp: k.vary(5200, 0.04), q: 0.6, a: 0.0008, d: k.vary(0.2), gain: 1 });
    k.ring({ f: k.vary(620, 0.02), partials: MATERIAL.wood, d: 0.8, gain: 0.25 });
  } },
  /** Sheet metal hit with a chain. */
  snareiron: { n: 2, dur: 0.5, draw(k) {
    k.thump({ from: 340, to: 168, drop: 0.014, d: 0.14, gain: 0.8, drive: 2.5 });
    k.noise({ bp: 2800, q: 0.5, a: 0.0005, d: 0.24, gain: 1.2, drive: 2.5 });
    k.ring({ f: k.vary(540, 0.02), partials: MATERIAL.plate, d: 2.6, gain: 0.3 });
  } },
  clap: { n: 3, dur: 0.32, draw(k) {
    for (const [t, g] of [[0, 0.6], [0.011, 0.7], [0.023, 1]]) k.noise({ t: t * k.vary(1, 0.12), bp: 1500, q: 1.1, a: 0.0006, d: t === 0.023 ? 0.15 : 0.02, gain: g });
    k.noise({ t: 0.022, hp: 2500, d: 0.06, gain: 0.35 });
  } },
  rim: { n: 2, dur: 0.14, draw(k) {
    k.ring({ f: k.vary(840, 0.02), partials: MATERIAL.wood, d: 1, gain: 0.8 });
    k.noise({ bp: 2600, q: 1, d: 0.01, gain: 0.5 });
  } },
  hat: { n: 3, dur: 0.12, draw(k) {
    metal(k, 0, k.vary(420, 0.01), 0.35, { a: 0.0004, d: 0.045, hp: 7200 });
    k.noise({ hp: 8000, a: 0.0004, d: k.vary(0.05, 0.15), gain: 0.6 });
  } },
  hatopen: { n: 2, dur: 0.45, draw(k) {
    metal(k, 0, 420, 0.35, { a: 0.0006, d: 0.3, hp: 6800 });
    k.noise({ hp: 7400, a: 0.0006, d: 0.32, gain: 0.55 });
  } },
  shaker: { n: 3, dur: 0.14, draw(k) {
    k.noise({ bp: k.vary(6400, 0.06), q: 0.9, dur: 0.1, peak: 0.45, gain: 1 });
  } },
  /** Copper bowl with jingles. */
  tamb: { n: 2, dur: 0.25, draw(k) {
    k.grains({ count: 16, dur: 0.1, lo: 6200, hi: 11500, decay: [0.03, 0.12], spread: 1.6, fall: 0.8, partials: 1, gain: 0.5 });
    k.noise({ hp: 8000, d: 0.04, gain: 0.35 });
  } },
  crash: { n: 1, dur: 2, draw(k) {
    metal(k, 0, 330, 0.3, { a: 0.001, d: 1.5, hp: 3600 });
    k.noise({ hp: 3400, a: 0.001, d: 1.6, gain: 0.7 });
    k.noise({ bp: 1200, q: 0.6, d: 0.18, gain: 0.5 });
    k.grains({ count: 40, dur: 0.6, lo: 3000, hi: 10500, decay: [0.2, 0.9], spread: 2, fall: 1, partials: 1, gain: 0.07 });
  } },
  /** Played backwards: the breath before a new part. Ends exactly at LEAD.swell. */
  swell: { n: 1, dur: 1.62, keep: true, draw(k) {
    k.noise({ hp: 1500, dur: 1.6, peak: 0.985, rise: 2.2, gain: 0.8 });
    metal(k, 0, 330, 0.25, { dur: 1.6, peak: 0.985, rise: 2.4, hp: 3600 });
  } },
  tomhi: { n: 1, dur: 0.4, draw: k => tom(k, 182) },
  tommid: { n: 1, dur: 0.48, draw: k => tom(k, 136) },
  tomlow: { n: 1, dur: 0.58, draw: k => tom(k, 98) },
  /** The big drum on the shard's edge: skin, shell and the valley answering. */
  taiko: { n: 2, dur: 1.15, draw(k) {
    const out = k.room({ t60: 0.9, bright: 2600, size: 0.05, wet: -14 });
    k.thump({ from: k.vary(122, 0.02), to: 58, drop: 0.03, h: 0.01, d: 0.62, gain: 1, drive: 1.7, out });
    k.tone({ f: k.vary(97, 0.02), d: 0.3, gain: 0.3, out });
    k.noise({ color: 'pink', bp: [1300, 0.05, 420], q: 0.8, d: 0.06, gain: 0.9, out });
  } },
  /** The rim and edge of the same drum, for the running figures. */
  taikorim: { n: 3, dur: 0.3, draw(k) {
    k.ring({ f: k.vary(410, 0.03), partials: MATERIAL.wood, d: 1.4, gain: 0.8 });
    k.thump({ from: 200, to: 118, drop: 0.012, d: 0.12, gain: 0.5 });
    k.noise({ bp: 2100, q: 0.9, d: 0.014, gain: 0.5 });
  } },
  /** Frame drum with a loose skin, for the night market. */
  frame: { n: 2, dur: 0.5, draw(k) {
    k.thump({ from: k.vary(150, 0.02), to: 84, drop: 0.02, d: 0.32, gain: 0.9 });
    k.noise({ color: 'pink', bp: 900, q: 0.8, d: 0.035, gain: 0.7 });
    k.grains({ count: 10, dur: 0.12, lo: 4200, hi: 8200, decay: [0.02, 0.06], partials: 1, gain: 0.06 });
  } },
  block: { n: 2, dur: 0.16, draw: k => k.ring({ f: k.vary(980, 0.01), partials: MATERIAL.wood, d: 1.5, gain: 1 }) },
  blocklow: { n: 2, dur: 0.18, draw: k => k.ring({ f: k.vary(690, 0.01), partials: MATERIAL.wood, d: 1.7, gain: 1 }) },
  /** The hammer that never stops in the Foundry. */
  anvil: { n: 2, dur: 0.9, draw(k) {
    k.ring({ f: k.vary(1130, 0.008), partials: MATERIAL.steel, d: 1.7, bright: 1.05, beat: 0.0016, gain: 0.45 });
    k.ring({ f: k.vary(742, 0.008), partials: MATERIAL.iron, d: 1.6, gain: 0.35 });
    k.noise({ hp: 3000, d: 0.008, gain: 0.7 });
  } },
  /** Steam-driven pipe, low and hollow. */
  pipe: { n: 2, dur: 0.5, draw(k) {
    k.ring({ f: k.vary(236, 0.01), partials: MATERIAL.plate, d: 4, bright: 0.8, gain: 0.8 });
    k.noise({ bp: 1400, q: 1, d: 0.02, gain: 0.6 });
    k.noise({ t: 0.03, hp: 4500, a: 0.02, d: 0.22, gain: 0.12 });
  } },
  /** One drop into deep water. */
  drop: { n: 3, dur: 0.35, draw(k) {
    const f = k.vary(880, 0.22);
    k.tone({ f: [f, 0.05, f * 1.9], a: 0.002, d: 0.16, gain: 0.8 });
    k.tone({ t: 0.06, f: [f * 1.4, 0.04, f * 2.4], a: 0.002, d: 0.1, gain: 0.3 });
  } },
  /** Section hit: what a drum, a low brass and a door would do together. */
  boom: { n: 1, dur: 1.7, draw(k) {
    const out = k.room({ t60: 1.2, bright: 3000, size: 0.06, wet: -13 });
    k.thump({ from: 110, to: 36, drop: 0.06, h: 0.04, d: 1.1, gain: 1, drive: 2, out });
    k.noise({ color: 'pink', lp: [2600, 0.3, 240], d: 0.45, gain: 0.8, out });
  } },
};

function tom(k, f) {
  k.thump({ from: f * 1.75, to: f, drop: 0.022, d: 0.28 + 24 / f, gain: 1, drive: 1.4 });
  k.noise({ color: 'pink', bp: 1700, q: 0.8, d: 0.03, gain: 0.6 });
  k.noise({ color: 'pink', lp: 900, d: 0.09, gain: 0.35 });
}

/** Pitched samples: one every few semitones, shifted at most half that far. draw(k, midi) */
export const TONES = {
  /** A lute the size of a boat: bright nail, wooden body, two strings per note. */
  pluck: { from: 38, to: 86, every: 6, dur: m => 1.5 - (m - 38) * 0.018, draw(k, m) {
    const f = hz(m), body = k.ctx.createGain(), decay = 2.1 - (m - 38) * 0.026;
    body.connect(k.out);
    for (const [hzBody, q, g] of [[196, 2.5, 5], [412, 2.2, 4], [1650, 1.2, 3]]) { // the box it is built on
      const eq = k.ctx.createBiquadFilter();
      eq.type = 'bandpass'; eq.frequency.value = hzBody; eq.Q.value = q;
      body.connect(eq); eq.connect(k.gain(g * 0.14));
    }
    k.string(f, { dur: 1.6, decay, bright: 0.7, pick: 0.16, soft: 0.22, gain: 0.5, out: body });
    k.string(f * 1.0016, { dur: 1.6, decay: decay * 0.8, bright: 0.6, pick: 0.23, soft: 0.35, gain: 0.35, t: 0.004, out: body });
    k.noise({ bp: 2900, q: 1.4, a: 0.0004, d: 0.012, gain: 0.35 });
  } },
  /** Glass bell with a soft strike; its partials are stretched a little, so chords shimmer. */
  bell: { from: 64, to: 94, every: 7, dur: () => 2.1, draw(k, m) {
    const f = hz(m);
    k.ring({ f, partials: [[1, 1, 2], [2.003, 0.4, 1.5], [3.01, 0.22, 0.9], [4.17, 0.18, 0.6], [5.43, 0.12, 0.36], [8.2, 0.06, 0.16]], beat: 0.0007, spread: 0.0002, gain: 0.5 });
    k.tone({ f, a: 0.002, d: 0.25, fm: { ratio: 3.51, index: 0.5, d: 0.12 }, gain: 0.18 });
    k.noise({ bp: Math.min(9000, f * 6), q: 1.5, d: 0.01, gain: 0.14 });
  } },
  /** Short bows, many of them: the running figures under the brass. */
  spic: { from: 43, to: 79, every: 6, dur: () => 0.42, draw(k, m) {
    const f = hz(m);
    for (const cents of [-11, -4, 5, 12]) k.tone({ type: 'sawtooth', f, detune: cents, a: 0.006, h: 0.035, d: 0.24, lp: [Math.min(11000, f * 16), 0.2, Math.min(4200, f * 7)], gain: 0.2 });
    k.noise({ color: 'pink', bp: Math.min(6000, f * 7), q: 1, a: 0.002, d: 0.035, gain: 0.3 });
  } },
};

/** Is this kind of channel played from samples? */
export const isSample = kind => kind in TONES;

/** Everything above as recipes for the sound bank. Drums count round robins, tones count pitches. */
const ORCHESTRA = { ...DRUMS };
for (const [name, t] of Object.entries(TONES)) {
  ORCHESTRA[name] = { n: Math.floor((t.to - t.from) / t.every) + 1, dur: v => t.dur(t.from + v * t.every), pitch: v => t.from + v * t.every, draw: (k, v) => t.draw(k, t.from + v * t.every) };
}

/** Cut, level and de-click one rendered sample. `m` is the midi note of a tone, or the round robin of a drum. */
function finish(raw, { keep = false, pitch }, v) {
  const top = peakOf([raw]), floor = top * gainOf(-50);
  let from = 0, to = raw.length;
  if (!keep) { while (from < raw.length && Math.abs(raw[from]) < floor) from++; while (to > from + 64 && Math.abs(raw[to - 1]) < floor) to--; }
  const data = raw.slice(from, to), g = 0.8 / (top || 1), tail = Math.min(900, data.length >> 2);
  for (let i = 0; i < data.length; i++) data[i] = softClip(data[i] * g);
  for (let i = 0; i < 8; i++) data[i] *= i / 8;
  for (let i = 0; i < tail; i++) data[data.length - 1 - i] *= i / tail;
  return { m: pitch ? pitch(v) : v, data };
}

/** Samples are shared by all tracks and rendered the first time one needs them: name -> { m, data }[] in `buffers`. */
export const createLibrary = () => new SoundBank(ORCHESTRA, finish);
