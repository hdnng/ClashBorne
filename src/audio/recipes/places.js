// What lives around the stages. Small sounds at a distance: the ambience player scatters them at irregular intervals.
import { MATERIAL } from '../kit.js';

/** One whistled note of a bird: a fast glide with a flutter in it. */
const chirp = (k, t, from, to, len, gain, out = k.out) => {
  k.tone({ t, f: [from, len * 0.5, to, len, (from + to) / 2], a: len * 0.2, h: len * 0.2, d: len, gain, vib: { rate: 46, cents: 35 }, out });
};
/** Notes of D, A and E belong to the key of every track, so chimes never argue with the music. */
const CHIMES = [1174.66, 1318.5, 1760, 2349.3, 2637, 3520];

export const PLACES = {
  /** A phrase with a falling tail. */
  'amb.bird': { n: 4, dur: 1.2, level: -34, draw(k, v) {
    const out = k.room({ t60: 0.6, bright: 6000, size: 0.06, wet: -8 }), base = [2900, 3400, 2500, 3900][v];
    let t = 0;
    for (let i = 0; i < 3 + (v & 1) + (k.rng.chance(0.5) ? 1 : 0); i++) {
      const f = base * k.rng.range(0.9, 1.2) * (1 - i * 0.04), len = k.rng.range(0.05, 0.11);
      chirp(k, t, f, f * k.rng.range(0.72, 1.35), len, 0.6, out);
      t += len + k.rng.range(0.04, 0.12);
    }
  } },
  'amb.trill': { n: 2, dur: 1.14, level: -36, draw(k) {
    const out = k.room({ t60: 0.6, bright: 6000, size: 0.06, wet: -7 }), f = k.rng.range(3600, 4600), n = k.rng.between(9, 14);
    for (let i = 0; i < n; i++) chirp(k, i * k.vary(0.058, 0.06), f * (1 - i * 0.006), f * 1.22, 0.035, 0.5 * (0.5 + 0.5 * Math.sin(Math.PI * (i + 1) / (n + 1))), out);
  } },
  'amb.chime': { n: 2, dur: 1.75, level: -34, draw(k) {
    const out = k.room({ t60: 0.6, bright: 6000, size: 0.06, wet: -8 });
    let t = 0;
    for (let i = 0; i < k.rng.between(3, 5); i++) {
      k.ring({ t, f: k.rng.pick(CHIMES), partials: MATERIAL.glass, d: 2.4, beat: 0.0012, spread: 0.001, gain: k.rng.range(0.15, 0.4), out });
      t += k.rng.range(0.07, 0.42);
    }
  } },
  /** Canvas catching a gust. */
  'amb.banner': { n: 2, dur: 1.07, level: -38, draw(k) {
    k.noise({ color: 'pink', bp: [420, 0.5, 900, 1, 380], q: 0.8, dur: 1.05, peak: 0.35, gain: 1, out: k.flutter(0, 1.05, 11, 0.95) });
  } },

  'amb.cricket': { n: 3, dur: 0.17, level: -39, draw(k, v) {
    const f = [4350, 4480, 4260][v];
    for (let i = 0; i < 3 + (v & 1); i++) k.tone({ t: i * 0.036, f, a: 0.004, h: 0.008, d: 0.018, gain: 0.5 + 0.12 * i });
  } },
  /** Something else in the reeds, further off. */
  'amb.reed': { n: 2, dur: 1.87, level: -42, draw(k, v) {
    k.tone({ f: v ? 5350 : 5120, dur: 1.8, peak: 0.4, gain: 0.5, out: k.flutter(0, 1.8, 24, 0.9) });
  } },
  'amb.drip': { n: 3, dur: 0.75, level: -35, draw(k) {
    const out = k.room({ t60: 0.9, bright: 5000, size: 0.07, wet: -5 }), f = k.rng.range(620, 1500);
    k.tone({ f: [f, 0.04, f * k.rng.range(1.5, 2.1)], a: 0.002, d: 0.09, gain: 0.6, out });
    if (k.rng.chance(0.5)) k.tone({ t: k.rng.range(0.08, 0.2), f: [f * 1.3, 0.04, f * 2.3], a: 0.002, d: 0.06, gain: 0.3, out });
  } },
  /** The broken orrery turning another tooth: a low bow across old brass. */
  'amb.orrery': { n: 2, dur: 3.8, level: -34, draw(k, v) {
    const out = k.room({ t60: 0.9, bright: 5000, size: 0.07, wet: -8 }), f = v ? 98 : 110;
    for (const [r, g] of [[1, 1], [2.005, 0.6], [2.98, 0.5], [4.21, 0.35], [5.43, 0.22]]) k.tone({ f: [f * r * 0.97, 1.4, f * r * 1.015, 3.2, f * r * 0.96], dur: 3.3, peak: 0.45, gain: 0.3 * g, vib: { rate: 3.1, cents: 12 }, out });
    k.noise({ color: 'pink', bp: [700, 1.6, 1500, 3.2, 600], q: 6, dur: 3.2, peak: 0.5, gain: 0.5, out: k.flutter(0, 3.2, 17, 0.8, out) });
    k.ring({ t: 2.9, f: f * 6, partials: MATERIAL.bell, d: 0.5, gain: 0.07, out });
  } },

  /** Girders under load. */
  'amb.groan': { n: 2, dur: 2.73, level: -30, draw(k, v) {
    const out = k.room({ t60: 1, bright: 2600, size: 0.09, wet: -6 }), f = [62, 73][v], bend = k.rng.range(1.12, 1.35);
    const beam = k.ctx.createGain();
    for (const [hz, q, g] of [[230, 9, 1], [410, 11, 0.8], [770, 13, 0.5], [1310, 14, 0.25]]) beam.connect(k.filter('bandpass', 0, hz * k.vary(1, 0.1), q, k.gain(g * 2.2, out)));
    k.tone({ type: 'sawtooth', f: [f, 0.9, f * bend, 2.1, f * 0.9], dur: 2.3, peak: 0.4, gain: 0.5, vib: { rate: 23, cents: 45 }, out: k.flutter(0, 2.3, 19, 0.7, beam) });
  } },
  'amb.clank': { n: 2, dur: 1.14, level: -34, draw(k) {
    const out = k.room({ t60: 1, bright: 2600, size: 0.09, wet: -3 });
    for (let i = 0; i < k.rng.between(1, 3); i++) k.ring({ t: i * k.vary(0.31, 0.3), f: k.rng.range(300, 620), partials: MATERIAL.iron, d: 2.2, gain: 0.4 / (1 + i), out });
  } },
  'amb.vent': { n: 2, dur: 1.78, level: -35, draw(k) {
    k.noise({ bp: [3800, 1.6, 2600], q: 0.8, dur: 1.7, peak: 0.18, gain: 0.6, out: k.flutter(0, 1.7, 30, 0.3) });
  } },

  'amb.creak': { n: 3, dur: 1.02, level: -34, draw(k) {
    const out = k.room({ t60: 0.6, bright: 4500, size: 0.05, wet: -10 }), dur = k.rng.range(0.5, 0.95), f = k.rng.range(260, 420), up = k.rng.chance(0.5) ? 1 : -1;
    let t = 0;
    while (t < dur) {
      const u = t / dur;
      k.ring({ t, f: f * (1 + 0.3 * up * u), partials: MATERIAL.wood, d: 0.55, spread: 0.015, gain: 0.35 * Math.sin(Math.PI * (u * 0.9 + 0.05)), out });
      t += k.vary(0.024 - 0.008 * u, 0.14);
    }
  } },
  /** A paper lantern swings against its chain. */
  'amb.lantern': { n: 3, dur: 0.82, level: -37, draw(k) {
    const out = k.room({ t60: 0.6, bright: 4500, size: 0.05, wet: -9 });
    k.grains({ count: k.rng.between(5, 9), dur: 0.6, lo: 2600, hi: 5600, decay: [0.02, 0.09], spread: 1, fall: 0.7, gain: 0.4, out });
    k.noise({ t: 0.1, bp: 1500, q: 0.8, a: 0.01, d: 0.06, gain: 0.14, out });
  } },
  /** Somebody's wind chime behind the stalls, in bamboo. */
  'amb.bamboo': { n: 3, dur: 1.26, level: -35, draw(k) {
    const out = k.room({ t60: 0.6, bright: 4500, size: 0.05, wet: -7 });
    let t = 0;
    for (let i = 0; i < k.rng.between(3, 6); i++) { k.ring({ t, f: k.rng.pick([587.33, 659.26, 880, 1174.66, 1318.5]), partials: MATERIAL.wood, d: 2.2, spread: 0.002, gain: k.rng.range(0.2, 0.5), out }); t += k.rng.range(0.06, 0.24); }
  } },
};
