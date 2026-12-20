// The sound designer's toolbox. A recipe gets a Kit bound to an OfflineAudioContext and stacks layers on it:
//
//   noise   filtered noise with a percussive or a swelling envelope     hiss, slap, scrape, debris clouds
//   whoosh  narrow bands of noise that rise and fall with speed         anything that moves through air
//   thump   a sine that drops in pitch                                  weight
//   tone    an oscillator with glides, vibrato and FM                   pitched parts
//   ring    a struck resonator from a list of partials                  steel, iron, wood, bells, glass
//   grains  a shower of tiny hits                                       chains, rubble, crackle, drops
//   string  a plucked string
//   tail    the room behind a single blow
//   room    a space to play into
//
// Times are seconds from the start of the sound. A frequency is a number or a glide: [f0, t1, f1, t2, f2, ...].
// Envelopes: { a, h, d, gain } = attack, hold, decay to -60 dB; or { dur, peak, gain } = a swell with its top at peak (0..1).
import { RATE, gainOf, grains, modal, noise, pluck, room, seedOf } from './dsp.js';
import { Rng } from '../sim/rng.js';

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
/** Drop noise and rooms when the workshop closes. Whoever still plays one keeps it alive; the rest can be made again. */
export function tidy() { for (const key of cache.keys()) if (/^(noise|room):/.test(key)) cache.delete(key); }
/** Buffers that the workshop holds right now. */
export const workshopBuffers = () => [...cache.values()].flat().filter(b => b.numberOfChannels);

/** Copy samples into an AudioBuffer. Buffers are not tied to a context, so they may be shared between all of them. */
export function toBuffer(channels, rate = RATE) {
  const b = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: rate });
  channels.forEach((c, i) => b.copyToChannel(c, i));
  return b;
}
const NOISE_SECONDS = 1.8;
/** A loop of noise, shared by everything that needs air. */
export const noiseBuffer = color => cached(`noise:${color}`, () => toBuffer([noise(color, NOISE_SECONDS, new Rng(seedOf(color)))]));
/** A stereo room for a live convolver. */
export const roomBuffer = (name, spec) => toBuffer(room(spec, new Rng(seedOf(name))));

/** Saturation curve: tanh, normalised so that full scale stays full scale. */
const driveCurve = amount => cached(`drive:${amount}`, () => {
  const c = new Float32Array(1025), k = Math.tanh(amount);
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh((i / 512 - 1) * amount) / k;
  return c;
});

/** Samples of a swell: rises to 1 at `peak`, falls back to 0, with rounded ends. */
const swellCurve = (peak, rise, fall) => cached(`swell:${peak.toFixed(2)}:${rise}:${fall}`, () => {
  const c = new Float32Array(64);
  for (let i = 0; i < 64; i++) {
    const u = i / 63;
    c[i] = u < peak ? Math.sin(Math.PI / 2 * u / peak) ** (2 * rise) : Math.cos(Math.PI / 2 * (u - peak) / (1 - peak)) ** (2 * fall);
  }
  c[0] = c[63] = 0;
  return c;
});

/** Put a number or a glide on an AudioParam, starting at time t. */
export function glide(param, t, spec) {
  if (!Array.isArray(spec)) { param.setValueAtTime(spec, t); return; }
  param.setValueAtTime(spec[0], t);
  for (let i = 1; i < spec.length; i += 2) param.exponentialRampToValueAtTime(spec[i + 1], t + spec[i]);
}

/** Freeze a parameter at the value it has right now. `value` alone is not enough: not every browser keeps it up to date while it moves. */
export function hold(param, t) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
  else { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
}

export class Kit {
  /**
   * @param {BaseAudioContext} ctx
   * @param {AudioNode} out
   * @param {Rng} rng      Seeded per sound and variation, so every machine renders the same samples.
   * @param {number} v     Variation. Even and odd ones use different rooms, see `wide` in bank.js.
   */
  constructor(ctx, out, rng, v = 0) { this.ctx = ctx; this.out = out; this.rng = rng; this.v = v; }

  /** `x` give or take a fraction, for natural differences between variations. */
  vary(x, amount = 0.05) { return x * (1 + (this.rng.next() * 2 - 1) * amount); }

  /** Gain node with an envelope on it. */
  env(t, { a = 0.0007, h = 0, d = 0.15, dur, peak = 0.4, rise = 1, fall = 1, gain = 1 }, out = this.out) {
    const g = this.ctx.createGain(), p = g.gain;
    p.setValueAtTime(0, 0);
    if (dur) {
      const shape = swellCurve(peak, rise, fall), c = new Float32Array(64);
      for (let i = 0; i < 64; i++) c[i] = shape[i] * gain;
      p.setValueCurveAtTime(c, t, dur);
    } else {
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(gain, t + a);
      if (h) p.setValueAtTime(gain, t + a + h);
      p.exponentialRampToValueAtTime(gain * 0.001, t + a + h + d);
      p.linearRampToValueAtTime(0, t + a + h + d + 0.005);
    }
    g.connect(out);
    return g;
  }

  filter(type, t, freq, q = 0.8, out = this.out, gain = 0) {
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.Q.value = q; f.gain.value = gain;
    f.frequency.automationRate = 'k-rate'; // a step every 3 ms is inaudible in a sweep and renders several times faster
    glide(f.frequency, t, freq);
    f.connect(out);
    return f;
  }

  /** Saturating input. `amount` 1 = warm, 3 = crunchy, 8 = broken. */
  drive(amount, out = this.out) {
    const w = this.ctx.createWaveShaper();
    w.curve = driveCurve(amount);
    w.connect(out);
    return w;
  }

  gain(value, out = this.out) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(out);
    return g;
  }

  /** Random loudness flutter: tearing paper, flapping cloth, turbulence. `rate` in flutters per second. */
  flutter(t, dur, rate, depth, out = this.out) {
    const g = this.ctx.createGain(), n = Math.max(4, Math.round(dur * rate * 2)), c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = i & 1 ? 1 - depth * this.rng.range(0.5, 1) : 1 - depth * this.rng.range(0, 0.35);
    g.gain.setValueAtTime(c[0], 0);
    g.gain.setValueCurveAtTime(c, t, dur);
    g.connect(out);
    return g;
  }

  _filters(t, { hp, lp, bp, q = 0.8, drive }, out) {
    let to = out;
    if (drive) to = this.drive(drive, to);
    if (lp) to = this.filter('lowpass', t, lp, 0.6, to);
    if (bp) to = this.filter('bandpass', t, bp, q, to);
    if (hp) to = this.filter('highpass', t, hp, 0.6, to);
    return to;
  }

  _length({ a = 0.0007, h = 0, d = 0.15, dur }) { return (dur ?? a + h + d) + 0.01; }

  noise({ t = 0, color = 'white', rate = 1, out = this.out, ...o }) {
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuffer(color); src.loop = true; src.playbackRate.value = rate;
    src.connect(this._filters(t, o, this.env(t, o, out)));
    src.start(t, this.rng.range(0, NOISE_SECONDS));
    src.stop(t + this._length(o));
    return src;
  }

  /**
   * Air being pushed aside. Every point of a swung object sings at a pitch that follows its speed, so this is three narrow
   * bands (tip, middle, grip) that rise and fall with the loudness, not one wide one. `f` = [start, top, end] of the tip.
   */
  whoosh({ t = 0, dur = 0.2, peak = 0.35, f, q = 3.5, color = 'pink', gain = 1, out = this.out, ...o }) {
    const env = this.env(t, { dur, peak, gain, ...o }, out), src = this.ctx.createBufferSource(), at = dur * peak;
    src.buffer = noiseBuffer(color); src.loop = true;
    for (const [ratio, level, late] of [[1, 1, 0], [0.71, 0.8, 0.06], [0.48, 0.55, 0.12]]) {
      let to = this.gain(level, env);
      for (let pass = 0; pass < 2; pass++) { // twice, so that the moving pitch stands clear of the hiss
        to = this.filter('bandpass', t, f[0] * ratio, q * 0.75, to);
        to.frequency.exponentialRampToValueAtTime(f[1] * ratio, t + at * (1 + late));
        to.frequency.exponentialRampToValueAtTime(f[2] * ratio, t + dur);
      }
      src.connect(to);
    }
    src.start(t, this.rng.range(0, NOISE_SECONDS));
    src.stop(t + dur + 0.01);
  }

  tone({ t = 0, f = 440, type = 'sine', detune = 0, vib, fm, out = this.out, ...o }) {
    const osc = this.ctx.createOscillator(), len = this._length(o);
    if (type instanceof PeriodicWave) osc.setPeriodicWave(type); else osc.type = type;
    glide(osc.frequency, t, f);
    osc.detune.value = detune;
    osc.connect(this._filters(t, o, this.env(t, o, out)));
    if (vib) this._modulate(osc.detune, t, len, vib.rate, vib.cents);
    if (fm) { // fm: { ratio, index, d }: index in multiples of the modulator frequency, dying away over d
      const f0 = Array.isArray(f) ? f[0] : f, m = this.ctx.createOscillator();
      m.frequency.value = f0 * fm.ratio;
      m.connect(this.env(t, { a: 0.001, d: fm.d ?? len, gain: fm.index * f0 * fm.ratio }, osc.frequency));
      m.start(t); m.stop(t + len);
    }
    osc.start(t); osc.stop(t + len);
    return osc;
  }

  _modulate(param, t, len, rate, depth) {
    const lfo = this.ctx.createOscillator();
    glide(lfo.frequency, t, rate);
    lfo.connect(this.gain(depth, param));
    lfo.start(t); lfo.stop(t + len);
  }

  /** The weight of a blow: `from` falls to `to` with time constant `drop`. */
  thump({ t = 0, from, to, drop = 0.02, d = 0.2, h = 0, a = 0.0012, gain = 1, drive = 0, lp, out = this.out }) {
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.setTargetAtTime(to, t, drop);
    const env = this.env(t, { a, h, d, gain: drive ? 1 : gain }, this._filters(t, { lp, drive }, drive ? this.gain(gain, out) : out));
    osc.connect(env);
    osc.start(t); osc.stop(t + a + h + d + 0.01);
    return osc;
  }

  /** Play raw samples. `rate` may be a glide; `swell` is an envelope { dur, peak }. */
  samples(data, { t = 0, gain = 1, out = this.out, rate = 1, swell, ...o } = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = toBuffer([data]);
    glide(src.playbackRate, t, rate);
    src.connect(this._filters(t, o, swell ? this.env(t, { ...swell, gain }, out) : this.gain(gain, out)));
    src.start(t);
    return src;
  }

  /**
   * Struck resonator. `partials`: [ratio, gain, decay]; `f` scales the ratios, `d` the decays, `bright` (1 = as written)
   * tilts the upper partials, `beat` splits the lowest three into slowly beating pairs as in real metal.
   */
  ring({ t = 0, f = 1, partials, d = 1, bright = 1, beat = 0, spread = 0.008, gain = 1, out = this.out }) {
    const short = [], to = this.gain(gain, out);
    let longest = 0;
    partials.forEach(([r, g, dec], i) => {
      const hz = this.vary(f * r, spread), amp = g * bright ** i, time = dec * d;
      for (const [k, share, last] of beat && i < 3 ? [[1 + beat, 0.55, 1], [1 - beat, 0.55, 0.9]] : [[1, 1, 1]]) {
        // Long partials are cheaper as oscillators on the render thread, short ones as samples made here.
        if (time * last > 0.3) { if (hz * k < RATE * 0.47) this.tone({ t, f: hz * k, a: 0.0004, d: time * last, gain: amp * share, out: to }); } else { short.push([hz * k, amp * share, time * last]); longest = Math.max(longest, time * last); }
      }
    });
    if (short.length) this.samples(modal(short, longest * 1.15), { t, out: to });
  }

  /** See `grains` in dsp.js for the options. */
  grains({ count, dur, lo, hi, decay, spread, fall, partials, ...o }) {
    return this.samples(grains({ count, dur, lo, hi, decay, spread, fall, partials }, this.rng), o);
  }

  string(freq, { dur, decay, bright, pick, soft, ...o } = {}) {
    return this.samples(pluck(freq, { dur, decay, bright, pick, soft }, this.rng), o);
  }

  /** The room behind one single blow: for an impulse, reverberation is nothing but noise that dies away, so make just that. */
  tail({ t = 0, d = 0.5, bright = 3600, gain = 0.1, out = this.out } = {}) {
    this.noise({ t: t + 0.012, color: 'pink', hp: 180, lp: [bright, d, bright * 0.2], a: 0.014, d, gain, out });
    this.noise({ t: t + 0.027, color: 'pink', bp: 900, q: 0.6, a: 0.004, d: 0.05, gain: gain * 1.1, out }); // first wall
  }

  /** An input that is heard dry and in a space. `wet` in dB relative to the dry sound. For sounds with several events or pitches. */
  room({ t60 = 0.4, bright = 6000, pre = 0.006, size = 0.025, early = 7, wet = -14, out = this.out } = {}) {
    const input = this.ctx.createGain(), conv = this.ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = cached(`room:${t60}:${bright}:${pre}:${size}:${early}`,
      () => room({ t60, bright, pre, size, early }, new Rng(seedOf(`${t60}:${bright}:${size}`))).map(side => toBuffer([side])))[this.v & 1];
    input.connect(out);
    input.connect(conv);
    conv.connect(this.gain(gainOf(wet), out));
    return input;
  }
}

// ------------------------------------------------------------------------------------------------------- materials

/** Partials as [ratio, gain, decay in seconds]. Ratios follow how the real objects vibrate. */
export const MATERIAL = Object.freeze({
  /** Free steel bar: 1, 2.76, 5.40, 8.93 plus torsional modes in between. */
  steel: [[1, 1, 0.42], [1.51, 0.35, 0.3], [2.756, 0.8, 0.34], [4.1, 0.28, 0.2], [5.404, 0.5, 0.22], [8.933, 0.25, 0.12]],
  /** Block of iron: dense, clustered, short. */
  iron: [[1, 1, 0.16], [1.47, 0.8, 0.13], [2.09, 0.9, 0.15], [2.56, 0.5, 0.1], [3.39, 0.6, 0.11], [4.08, 0.4, 0.08], [5.93, 0.35, 0.06]],
  /** Thin plate: gauntlets, gratings. */
  plate: [[1, 1, 0.07], [1.59, 0.7, 0.085], [2.14, 0.55, 0.06], [2.92, 0.6, 0.07], [4.6, 0.3, 0.04]],
  wood: [[1, 1, 0.07], [2.32, 0.65, 0.045], [4.25, 0.35, 0.03], [6.63, 0.18, 0.02]],
  /** Church bell: hum, prime, minor third, fifth, octave, and the upper partials. */
  bell: [[0.5, 0.55, 2.6], [1, 0.8, 1.9], [1.183, 0.75, 1.5], [1.506, 0.4, 1.2], [2, 1, 1.3], [2.514, 0.35, 0.8], [2.662, 0.3, 0.7], [3.011, 0.45, 0.65], [4.166, 0.35, 0.45], [5.433, 0.25, 0.3], [6.8, 0.15, 0.2]],
  glass: [[1, 1, 0.5], [2.32, 0.6, 0.35], [4.25, 0.4, 0.2], [6.63, 0.25, 0.12]],
});
