// The sound of being somewhere. Each stage has a bed of two to four noise layers whose colour and strength wander at random,
// and a handful of small sounds that happen when they like. Nothing here is a loop that could be recognised.
import { RATE, seedOf } from './dsp.js';
import { hold, noiseBuffer, toBuffer } from './kit.js';
import { SoundBank } from './bank.js';
import { PLACES } from './recipes/places.js';
import { Rng } from '../sim/rng.js';

/**
 * @typedef {Object} Layer   One strand of the bed
 * @property {'white'|'pink'|'brown'|'murmur'|'rain'} from
 * @property {BiquadFilterType} type
 * @property {[number, number]} f      The filter wanders between these frequencies
 * @property {number} [q]
 * @property {[number, number]} gain   ... and the loudness between these
 * @property {number} pan
 * @property {number} pace             Seconds between changes of mind
 */
/** every: [shortest, longest] pause in seconds. chance: how often it bothers at all. */
const STAGES = {
  sunspire: {
    bed: [
      { from: 'pink', type: 'bandpass', f: [320, 620], q: 0.6, gain: [0.035, 0.085], pan: -0.6, pace: 2.8 },
      { from: 'pink', type: 'bandpass', f: [420, 820], q: 0.7, gain: [0.03, 0.075], pan: 0.6, pace: 2.3 },
      { from: 'white', type: 'bandpass', f: [2200, 3800], q: 0.6, gain: [0.001, 0.005], pan: 0.1, pace: 1.7 },
    ],
    events: [
      { id: 'amb.bird', every: [2.2, 6.5] }, { id: 'amb.trill', every: [7, 17] }, { id: 'amb.chime', every: [8, 19] }, { id: 'amb.banner', every: [3.5, 9], near: true },
    ],
  },
  observatory: {
    bed: [
      { from: 'pink', type: 'bandpass', f: [260, 520], q: 0.8, gain: [0.02, 0.08], pan: -0.5, pace: 1.3 },  // water against stone
      { from: 'pink', type: 'bandpass', f: [480, 1100], q: 1, gain: [0.008, 0.04], pan: 0.5, pace: 0.9 },
      { from: 'brown', type: 'lowpass', f: [90, 130], q: 0.7, gain: [0.05, 0.09], pan: 0, pace: 4 },
    ],
    events: [
      { id: 'amb.cricket', every: [0.78, 0.98], rest: [4, 9], bout: [6, 15], pan: -0.7 }, { id: 'amb.cricket', every: [1.05, 1.25], rest: [5, 12], bout: [5, 12], pan: 0.55, rate: 0.93 },
      { id: 'amb.reed', every: [5, 12] }, { id: 'amb.drip', every: [1.8, 6] }, { id: 'amb.orrery', every: [11, 22], near: true },
    ],
  },
  foundry: {
    bed: [
      { from: 'pink', type: 'bandpass', f: [280, 760], q: 7, gain: [0.03, 0.13], pan: -0.55, pace: 1.6 },     // two winds howling past each other
      { from: 'pink', type: 'bandpass', f: [430, 1150], q: 9, gain: [0.015, 0.1], pan: 0.55, pace: 1.2 },
      { from: 'rain', type: 'highpass', f: [700, 1100], q: 0.6, gain: [0.03, 0.05], pan: 0, pace: 3 },
      { from: 'brown', type: 'lowpass', f: [110, 190], q: 0.8, gain: [0.08, 0.14], pan: 0, pace: 2.6 },       // the furnace
    ],
    events: [{ id: 'amb.groan', every: [6, 14], near: true }, { id: 'amb.clank', every: [4, 11] }, { id: 'amb.vent', every: [7, 16] }],
  },
  lantern: {
    bed: [
      { from: 'murmur', type: 'lowpass', f: [1500, 2600], q: 0.6, gain: [0.035, 0.062], pan: -0.65, pace: 2.6 },
      { from: 'murmur', type: 'lowpass', f: [1300, 2400], q: 0.6, gain: [0.03, 0.056], pan: 0.65, pace: 3.1 },
      { from: 'pink', type: 'bandpass', f: [300, 560], q: 0.7, gain: [0.015, 0.04], pan: 0, pace: 2.7 },
    ],
    events: [{ id: 'amb.creak', every: [3.5, 9.5], near: true }, { id: 'amb.lantern', every: [2.5, 7] }, { id: 'amb.bamboo', every: [6, 15] }],
  },
};

const HALF = RATE / 2;
/**
 * People talking on the far side of a market: a dozen throats, each a buzz through two wandering vowels, one syllable after
 * another. Made at half the sample rate, because distance takes the highs away anyway.
 */
function murmur(seconds, rng, people = 13) {
  const n = Math.round(seconds * HALF), x = new Float32Array(n);
  for (let p = 0; p < people; p++) {
    const base = p % 2 ? rng.range(165, 235) : rng.range(92, 135), level = rng.range(0.4, 1);
    let at = rng.range(-0.5, 0.3), phase = 0;
    let l1 = 0, b1 = 0, l2 = 0, b2 = 0;
    while (at < seconds) {
      const phrase = rng.between(3, 9);
      for (let s = 0; s < phrase && at < seconds; s++) {
        const len = rng.range(0.09, 0.24), f1 = 2 * Math.sin(Math.PI * rng.range(300, 720) / HALF), f2 = 2 * Math.sin(Math.PI * rng.range(900, 2100) / HALF);
        const pitch = base * (1.12 - 0.2 * s / phrase) * rng.range(0.96, 1.05), loud = level * rng.range(0.5, 1), m = Math.round(len * HALF), start = Math.round(at * HALF);
        for (let i = 0; i < m; i++) {
          phase += pitch / HALF;
          if (phase >= 1) phase -= 1;
          const glottis = phase < 0.6 ? Math.sin(Math.PI * phase / 0.6) ** 2 - 0.3 : -0.3;
          l1 += f1 * b1; b1 += f1 * (glottis - l1 - 0.14 * b1);      // two resonators of the mouth
          l2 += f2 * b2; b2 += f2 * (glottis - l2 - 0.12 * b2);
          const k = (start + i + n) % n, env = Math.sin(Math.PI * i / m);  // wraps round, so the loop has no seam
          x[k] += (b1 * 0.8 + b2 * 0.45) * env * loud;
        }
        at += len * rng.range(0.85, 1.1);
      }
      at += rng.range(0.25, 1.3);
    }
  }
  return level(x);
}

/** Rain on sheet metal: hiss with separate drops in it. */
function rain(seconds, rng) {
  const n = Math.round(seconds * RATE), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (rng.next() * 2 - 1) * 0.16;
  for (let d = 0; d < seconds * 260; d++) {
    const at = rng.int(n), w = 2 * Math.PI * rng.range(1300, 5200) / RATE, len = rng.between(60, 260), g = rng.next() ** 3 * 1.3;
    for (let i = 0; i < len; i++) x[(at + i) % n] += Math.sin(w * i) * Math.exp(-5 * i / len) * g;
  }
  return level(x);
}

/** Same RMS as the noise loops. */
function level(x) {
  let sum = 0;
  for (const v of x) sum += v * v;
  const g = 0.3 / Math.sqrt(sum / x.length || 1);
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}

const loops = {};
const loopOf = name => (name === 'murmur' ? loops.murmur ??= toBuffer([murmur(7, new Rng(seedOf('murmur')))], HALF)
  : name === 'rain' ? loops.rain ??= toBuffer([rain(2, new Rng(seedOf('rain')))]) : noiseBuffer(name));

const between = ([lo, hi]) => lo + (hi - lo) * Math.random();

export class Ambience {
  constructor() { Object.assign(this, { ctx: null, out: null, bank: new SoundBank(PLACES), id: null, place: null, turn: 0 }); }

  /** @param {BaseAudioContext} ctx  @param {AudioNode} out */
  open(ctx, out) { this.ctx = ctx; this.out = out; }

  /** The loops that are in memory because of this: those that play, and those made for it. */
  get loops() { return [...Object.values(loops), ...(this.place?.layers.map(l => l.src.buffer) ?? [])]; }

  /** Render what a stage needs. Works before there is a context. @param {{ calm?: boolean }} [o] */
  prepare(id, o) { return this.bank.prepare(STAGES[id].events.map(e => e.id), o); }

  /** Cross-fade to the sound of a stage, or to silence. */
  async play(id, fade = 1.5) {
    if (id === this.id) return;
    this.id = id;
    const turn = ++this.turn, { events = [], bed = [] } = STAGES[id] ?? {}, needed = new Set(events.map(e => e.id));
    // First out with the old place, then in with the new one, so that never two of them are in memory. What still sounds is not cut off.
    this.bank.drop([...this.bank.buffers.keys(), ...this.bank.pending.keys()].filter(k => !needed.has(k)));
    for (const name of Object.keys(loops)) if (!bed.some(l => l.from === name)) delete loops[name];
    if (id) await this.prepare(id, { calm: true });
    if (turn !== this.turn) return;
    this._leave(fade);
    if (!id) return;
    const { ctx } = this, now = ctx.currentTime, master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(1, now + fade);
    master.connect(this.out);
    const layers = bed.map(spec => {
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = loopOf(spec.from); src.loop = true;
      src.playbackRate.value = 0.96 + 0.08 * Math.random();    // two layers from the same loop drift apart
      filter.type = spec.type; filter.Q.value = spec.q ?? 0.7; filter.frequency.value = between(spec.f); filter.frequency.automationRate = 'k-rate';
      gain.gain.value = spec.gain[0]; pan.pan.value = spec.pan;
      src.connect(filter); filter.connect(gain); gain.connect(pan); pan.connect(master);
      src.start(now, Math.random() * src.buffer.duration);
      return { spec, src, filter, gain, pan, next: now };
    });
    this.place = { master, layers, events: events.map(spec => ({ spec, next: now + 0.6 + between(spec.every) * Math.random(), left: spec.bout ? Math.round(between(spec.bout)) : Infinity })) };
  }

  _leave(fade) {
    const p = this.place;
    this.place = null;
    if (!p) return;
    const now = this.ctx.currentTime, g = p.master.gain;
    hold(g, now);
    g.linearRampToValueAtTime(0, now + fade);
    setTimeout(() => { for (const l of p.layers) { l.src.stop(); for (const n of [l.src, l.filter, l.gain, l.pan]) n.disconnect(); } p.master.disconnect(); }, fade * 1000 + 100);
  }

  /** Called about 20 times a second: let the bed wander and things happen. */
  tick() {
    const p = this.place;
    if (!p) return;
    const now = this.ctx.currentTime;
    for (const l of p.layers) {
      if (now < l.next) continue;
      const pace = l.spec.pace * (0.6 + 0.8 * Math.random());
      l.next = now + pace;
      l.filter.frequency.setTargetAtTime(between(l.spec.f), now, pace * 0.45);
      l.gain.gain.setTargetAtTime(between(l.spec.gain), now, pace * 0.4);
    }
    for (const e of p.events) {
      if (now < e.next) continue;
      const { spec } = e, late = now - e.next > 2;            // the tab was asleep: skip what was missed
      e.next = now + between(spec.every);
      if (--e.left <= 0) { e.next += between(spec.rest); e.left = Math.round(between(spec.bout)); }
      if (!late) this._once(spec, p.master, now);
    }
  }

  _once({ id, near = false, pan, rate = 1 }, out, now) {
    const list = this.bank.get(id);
    if (!list) return;
    const { ctx } = this, src = ctx.createBufferSource(), gain = ctx.createGain(), place = ctx.createStereoPanner();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = rate * (id === 'amb.chime' || id === 'amb.bamboo' ? 1 : 0.94 + 0.12 * Math.random());
    gain.gain.value = (near ? 1 : 0.6 + 0.4 * Math.random());
    place.pan.value = pan ?? (Math.random() * 2 - 1) * (near ? 0.4 : 0.9);
    src.connect(gain); gain.connect(place); place.connect(out);
    src.onended = () => { src.onended = null; src.disconnect(); gain.disconnect(); place.disconnect(); };
    src.start(now);
  }
}
