// The sounds a match is remembered by: charging, knock-outs, the countdown, coming back, and the stages taking part.
import { MATERIAL } from '../kit.js';

const D3 = 146.83, A3 = 220, D4 = 293.66, A4 = 440, D5 = 587.33, E4 = 329.63, A5 = 880, D6 = 1174.66;

/** Sky tearing like paper: a rising band of noise broken into shreds, over a rising growl. */
function rip(k, t, dur, out, gain = 1) {
  k.noise({ t, dur, peak: 0.86, rise: 1.3, bp: [420, dur * 0.86, k.vary(6800), dur, 7600], q: 1.4, gain: 3.4 * gain, drive: 2, out: k.flutter(t, dur, 62, 0.92, out) });
  for (const cents of [-11, 12]) k.tone({ t, type: 'sawtooth', detune: cents, f: [82, dur, 740], dur, peak: 0.9, rise: 1.4, lp: [500, dur, 5200], gain: 0.26 * gain, out });
}

/** A very large boom: crack, sub, a closing cloud and things falling out of it. */
function boom(k, t, size, out) {
  k.noise({ t, hp: 500, lp: 12000, h: 0.008, d: 0.06, gain: 1.6, drive: 6, out });
  k.thump({ t, from: 118, to: 31, drop: 0.09 * size, h: 0.05, d: 1.05 * size, gain: 1.35, drive: 2.4, out });
  k.noise({ t, color: 'pink', lp: [9000, 0.1, 2400, 0.5 * size, 520, 1.2 * size, 120], h: 0.04, d: 1.1 * size, gain: 1.5, drive: 4, out });
  k.grains({ t: t + 0.07, count: Math.round(30 * size), dur: 1.05 * size, lo: 420, hi: 5200, decay: [0.006, 0.04], spread: 1.5, gain: 0.28, out });
}

/** One planky knock, for everything the bridge does. */
const plank = (k, t, f, gain, out = k.out) => {
  k.ring({ t, f, partials: MATERIAL.wood, d: 1.8, spread: 0.03, gain, out });
  k.thump({ t, from: f * 0.75, to: f * 0.4, drop: 0.012, d: 0.1, gain: gain * 0.8, out });
  k.noise({ t, bp: f * 5, q: 0.9, d: 0.016, gain: gain * 0.9, out });
};
/** Wood under load: stick-slip pulses, fast enough to fuse into a groan that climbs as the load grows. */
const creak = (k, t, dur, f, gain, out = k.out) => {
  let at = t;
  while (at < t + dur) {
    const u = (at - t) / dur;
    k.ring({ t: at, f: f * (1 + 0.4 * u), partials: MATERIAL.wood, d: 0.5, spread: 0.015, gain: gain * (0.35 + 0.65 * Math.sin(Math.PI * u)), out });
    at += k.vary(0.026 - 0.013 * u, 0.12);
  }
};

export const MOMENTS = {
  /** One second of rising pressure, as long as the charge itself. The engine cuts it when the blow is released. */
  'charge.start': { n: 2, dur: 1.12, level: -23, draw(k) {
    const dur = 1.08, peak = 0.95;
    k.noise({ dur, peak, rise: 0.8, bp: [320, dur, 3400], q: 3, gain: 1.4, out: k.flutter(0, dur, 26, 0.55) });
    for (const cents of [-9, 9]) k.tone({ type: 'sawtooth', detune: cents, f: [A3 / 2, dur, D4], dur, peak, rise: 0.7, lp: [260, dur, 2600], gain: 0.2, vib: { rate: [7, dur, 17], cents: 22 } });
    k.tone({ f: [D4, dur, D5 * 1.5], dur, peak, rise: 1.2, gain: 0.07 });
  } },
  'charge.full': { n: 2, tuned: true, dur: 0.33, level: -18.5, draw(k) {
    k.tail({ d: 0.4, bright: 4200, gain: 0.16 });
    k.noise({ hp: 3000, d: 0.03, gain: 0.6 });
    k.thump({ from: 165, to: 62, drop: 0.022, d: 0.2, gain: 0.8, drive: 1.6 });
    [D5, A5, D6 * 1.5].forEach((f, i) => k.ring({ f, partials: MATERIAL.glass, d: 1.1, beat: 0.0015, spread: 0.001, gain: 0.2 - i * 0.04 }));
    k.whoosh({ color: 'white', dur: 0.3, peak: 0.1, f: [3000, 8000, 3000], q: 3, gain: 0.5 });
  } },

  /** Out of bounds: a deep hit at the edge while the beam stands, the sky rips as it thins out, then the boom comes back. */
  ko: { n: 2, dur: 1.7, wide: true, level: -8.5, draw(k) {
    const out = k.room({ t60: 1.5, bright: 4500, size: 0.07, wet: -12 });
    k.thump({ from: 150, to: 36, drop: 0.045, d: 0.5, gain: 1.1, drive: 2.4, out });
    k.noise({ hp: 900, h: 0.004, d: 0.035, gain: 1.1, drive: 4, out });
    k.noise({ color: 'pink', lp: [2600, 0.2, 260], d: 0.24, gain: 0.8, out });
    rip(k, 0.04, 0.28, out, 0.8);
    boom(k, 0.31, 1, out);
    k.ring({ t: 0.31, f: D3, partials: MATERIAL.bell, d: 0.5, spread: 0.002, gain: 0.12, out });   // the one sound that broke the sky
  } },
  /**
   * The last one. Three sheets of paper cover the screen and are torn away between 0.2 and 0.6 s: one rip for each. The boom lands when
   * the arena is visible again, and the bell is allowed to speak.
   */
  'ko.final': { n: 2, tuned: true, dur: 4, wide: true, level: -7.5, draw(k, v) {
    const out = k.room({ t60: 2.6, bright: 5000, size: 0.09, wet: -11 });
    k.thump({ from: 165, to: 33, drop: 0.055, d: 0.7, gain: 1.15, drive: 2.6, out });
    k.noise({ hp: 800, h: 0.006, d: 0.05, gain: 1.3, drive: 5, out });
    k.noise({ color: 'pink', lp: [3200, 0.25, 240], d: 0.34, gain: 0.9, out });
    rip(k, 0.1, 0.19, out, 0.55);
    rip(k, 0.25, 0.19, out, 0.7);
    rip(k, 0.39, 0.24, out, 0.95);
    const t = 0.62;
    boom(k, t, 1.6, out);
    k.ring({ t, f: D3, partials: MATERIAL.bell, d: 1.3, spread: 0.001, beat: 0.0008, gain: 0.26, out });
    k.ring({ t: t + 0.004, f: D3 * 1.5, partials: MATERIAL.bell, d: 1, spread: 0.001, gain: 0.1, out });
    for (const f of v & 1 ? [D3, D4, A4] : [A3, E4, A4]) { // a chord of air behind the bell, its notes shared out between left and right
      for (const cents of [-7, 8]) k.tone({ t: t + 0.05, type: 'sawtooth', f, detune: cents, dur: 3.2, peak: 0.18, fall: 1.2, lp: [300, 0.6, 1500, 3.2, 300], gain: 0.07, vib: { rate: 4.6, cents: 9 }, out });
    }
    for (const [dt, g] of [[1.25, 0.6], [1.9, 0.35]]) k.noise({ t: t + dt, color: 'brown', lp: [420, 0.9, 90], a: 0.12, d: 1, gain: g, out }); // thunder walking away
  } },

  /** Back on a shard: glass notes climb out of a breath and keep shimmering while the fighter cannot be touched. */
  respawn: { n: 2, tuned: true, dur: 1.79, level: -20, draw(k) {
    const out = k.room({ t60: 1.1, bright: 8000, size: 0.05, wet: -11 });
    k.whoosh({ color: 'white', dur: 0.7, peak: 0.45, f: [900, 4600, 2400], q: 3, gain: 0.35, out });
    [D4, A4, D5, A5, D6, D6 * 1.1225, D6 * 1.5].forEach((f, i) => k.ring({ t: 0.04 + i * 0.062, f, partials: MATERIAL.glass, d: 2.2, beat: 0.0018, spread: 0.001, gain: 0.17 - i * 0.013, out }));
    for (const f of [D5, A5]) k.tone({ t: 0.35, f, dur: 1.2, peak: 0.3, gain: 0.035, vib: { rate: 7, cents: 10 }, out });
  } },

  /** 3, 2, 1: a drum skin the size of a door and a stick on its rim. */
  count: { n: 2, tuned: true, dur: 0.49, level: -14.5, draw(k) {
    k.tail({ d: 0.6, bright: 3400, gain: 0.22 });
    k.thump({ from: k.vary(150, 0.02), to: 58, drop: 0.035, d: 0.5, gain: 1.1, drive: 1.9 });
    k.noise({ color: 'pink', bp: [1500, 0.05, 620], q: 0.8, d: 0.055, gain: 1.2 });
    k.ring({ f: 900, partials: MATERIAL.wood, d: 1.2, gain: 0.5 });
    for (const f of [D3, A3]) for (const cents of [-6, 6]) k.tone({ type: 'sawtooth', f, detune: cents, a: 0.008, h: 0.05, d: 0.34, lp: [1500, 0.3, 320], gain: 0.15 });
  } },
  /** The same drum, twice the size, with a crash and an open fifth that fits the key of every stage. */
  go: { n: 2, tuned: true, dur: 1.05, wide: true, level: -11.5, draw(k, v) {
    const out = k.room({ t60: 1.2, bright: 6500, size: 0.06, wet: -13 });
    k.thump({ from: 170, to: 48, drop: 0.045, h: 0.02, d: 0.75, gain: 1.2, drive: 2.2, out });
    k.noise({ hp: 800, h: 0.004, d: 0.045, gain: 1.1, drive: 3, out });
    k.noise({ hp: 4200, a: 0.001, d: 1.2, gain: 0.34, out });
    k.grains({ count: 40, dur: 0.5, lo: 3200, hi: 11000, decay: [0.1, 0.45], spread: 2, fall: 1, partials: 1, gain: 0.055, out });
    for (const f of v & 1 ? [D3, D4, D5] : [D3, A3, A4]) {
      for (const cents of [-8, 7]) k.tone({ type: 'sawtooth', f: [f * 0.97, 0.05, f], detune: cents, a: 0.015, h: 0.22, d: 0.8, lp: [700, 0.06, 4200, 0.9, 500], gain: 0.17, out });
    }
  } },

  /** A foundry horn, twice, while the wind is already climbing. */
  'gust.warn': { n: 2, dur: 1.55, level: -19.5, draw(k) {
    k.whoosh({ dur: 1.5, peak: 0.85, rise: 0.8, f: [420, 1700, 900], q: 9, gain: 1.6 });
    k.noise({ color: 'pink', dur: 1.5, peak: 0.85, rise: 1.2, bp: [240, 1.28, 900, 1.5, 600], q: 1, gain: 0.8 });
    for (const t of [0.02, 0.58]) {
      for (const [f, g] of [[138.6, 0.3], [139.9, 0.3], [207.6, 0.2]]) k.tone({ t, type: 'sawtooth', f: [f * 0.92, 0.07, f, 0.38, f * 0.985], a: 0.035, h: 0.24, d: 0.22, lp: [400, 0.1, 1350, 0.4, 500], gain: g });
    }
  } },
  gust: { n: 2, dur: 3.45, wide: true, level: -18, draw(k) {
    k.noise({ color: 'pink', dur: 3.4, peak: 0.2, rise: 1.2, fall: 0.7, bp: [350, 0.6, k.vary(950, 0.1), 2.4, 640, 3.4, 280], q: 0.7, gain: 1.6, out: k.flutter(0, 3.4, 7, 0.45) });
    k.noise({ color: 'pink', dur: 3.3, peak: 0.25, fall: 0.8, bp: [430, 0.7, k.vary(1180, 0.06), 1.5, k.vary(820, 0.06), 2.2, k.vary(1010, 0.06), 3.3, 420], q: 13, gain: 3 }); // the howl
    k.noise({ dur: 3, peak: 0.2, fall: 0.8, hp: 2200, lp: 6500, gain: 0.16, out: k.flutter(0, 3, 13, 0.9) });   // canvas and loose sheet metal
    k.tone({ f: [44, 0.6, 66, 3, 40], dur: 3.2, peak: 0.22, gain: 0.22 });
  } },

  /** Two seconds of warning: the beams complain, then fibres start to go, faster and faster. */
  'bridge.crack': { n: 2, dur: 2.07, level: -17.5, draw(k) {
    creak(k, 0.1, 0.55, 290, 0.16);
    creak(k, 0.85, 0.5, 350, 0.18);
    creak(k, 1.4, 0.5, 420, 0.2);
    for (const [t, g] of [[0, 1], [0.42, 0.55], [0.78, 0.8], [1.1, 0.6], [1.34, 0.85], [1.53, 0.7], [1.68, 0.8], [1.8, 1]]) {
      const at = t ? k.vary(t, 0.03) : 0;
      k.noise({ t: at, hp: 1100, h: 0.002, d: 0.022, gain: 1.1 * g, drive: 3 });
      k.noise({ t: at + 0.011, hp: 1700, d: 0.016, gain: 0.6 * g });
      k.ring({ t: at, f: k.vary(520, 0.2), partials: MATERIAL.wood, d: 1.3, gain: 0.55 * g });
    }
  } },
  /** The ropes part like a whip and everything goes down the hole, getting darker as it falls. */
  'bridge.fall': { n: 2, dur: 1.84, level: -12.5, draw(k) {
    const far = k.filter('lowpass', 0, [9000, 0.5, 6000, 2, 380], 0.6, k.room({ t60: 0.8, bright: 4500, size: 0.04, wet: -15 }));
    k.noise({ hp: 1500, h: 0.003, d: 0.03, gain: 1.6, drive: 5, out: far });
    k.string(98, { dur: 0.5, decay: 0.3, bright: 0.9, pick: 0.08, soft: 0, rate: [1.5, 0.25, 0.7], gain: 0.4, out: far });
    k.thump({ from: 120, to: 40, drop: 0.06, d: 0.6, gain: 1, drive: 2, out: far });
    for (let i = 0; i < 15; i++) plank(k, 0.03 + 1.35 * (i / 15) ** 1.25 + k.rng.range(0, 0.04), k.rng.range(170, 420) * (1 - i * 0.02), k.rng.range(0.35, 0.8) * (1 - i / 22), far);
    k.whoosh({ t: 0.1, dur: 1.7, peak: 0.3, f: [700, 600, 130], q: 2, gain: 1.3, out: far });
    k.noise({ color: 'brown', lp: 260, t: 0.05, a: 0.1, d: 1.5, gain: 0.8, out: far });
  } },
  /**
   * The picture sets the beat: the winch runs for 152 ticks, one of eleven planks comes level every 11 ticks from tick 26 on, and the
   * lock falls at the end. Each plank a little higher than the last.
   */
  'bridge.build': { n: 2, dur: 3, level: -18.5, draw(k) {
    for (let i = 0; i < 30; i++) k.ring({ t: i * 0.083 + k.rng.range(0, 0.008), f: k.vary(1500, 0.04), partials: MATERIAL.plate, d: 0.5, gain: 0.09 });
    for (let i = 0; i < 11; i++) plank(k, (26 + 11 * i) / 60, 196 * 2 ** ([0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17][i] / 12), 0.5);
    const t = 152 / 60;
    plank(k, t, 190, 1.1);
    k.thump({ t, from: 150, to: 58, drop: 0.02, d: 0.26, gain: 0.9, drive: 1.6 });
    k.string(110, { t: t + 0.01, dur: 0.4, decay: 0.45, bright: 0.5, soft: 0.5, rate: [0.8, 0.12, 1], gain: 0.16 });   // rope pulled tight
  } },
};
