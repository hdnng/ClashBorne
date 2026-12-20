// What signatures are made of. They layer on top of a heavy swing and a hit, so each one leaves the low mids to the blow and
// claims its own texture: crackle, hiss, buzz, splash, toll, shine, flutter, howl, rubble, voices, splinters.
import { MATERIAL } from '../kit.js';

const element = (dur, draw, o) => ({ n: 2, dur, level: -16, ...o, draw });

export const ELEMENTS = {
  /** Air ignites, then burns. */
  'sig.fire': element(1.22, k => {
    k.thump({ from: 120, to: 44, drop: 0.07, a: 0.01, d: 0.5, gain: 1, drive: 1.6 });
    k.noise({ color: 'pink', lp: [500, 0.09, 4200, 0.5, 1500, 1.3, 260], a: 0.03, h: 0.12, d: 1, gain: 1.3, drive: 2, out: k.flutter(0, 1.3, 24, 0.5) });
    k.noise({ color: 'brown', lp: 420, a: 0.04, h: 0.1, d: 0.9, gain: 1, out: k.flutter(0, 1.2, 14, 0.6) });
    k.grains({ t: 0.06, count: 55, dur: 1.1, lo: 1400, hi: 7000, decay: [0.001, 0.006], spread: 1.1, fall: 1, partials: 1, gain: 0.55 });
  }),
  /** A valve opens: all pressure at once, a whistle inside it. */
  'sig.steam': element(0.95, k => {
    k.noise({ hp: 2600, lp: [13000, 1, 5500], a: 0.004, h: 0.16, d: 0.95, gain: 1.1, out: k.flutter(0, 1.2, 48, 0.3) });
    k.noise({ bp: [3400, 0.9, 2300], q: 9, a: 0.02, h: 0.15, d: 0.8, gain: 1.4 });
    k.noise({ color: 'pink', bp: [520, 0.3, 300], q: 0.8, a: 0.004, d: 0.4, gain: 1.1 });
    k.ring({ f: 310, partials: MATERIAL.iron, d: 1, gain: 0.25 });
  }, { level: -17 }),
  /** Arcs first, thunder after. */
  'sig.thunder': element(1.33, k => {
    k.noise({ hp: 700, h: 0.004, d: 0.04, gain: 1.5, drive: 6 });
    for (let i = 0; i < 9; i++) {
      const t = 0.015 + i * k.vary(0.034, 0.5);
      k.noise({ t, bp: k.rng.range(2200, 7000), q: 1.6, d: k.rng.range(0.008, 0.03), gain: k.rng.range(0.5, 1.3), drive: 4 });
    }
    k.tone({ type: 'sawtooth', f: [118, 0.35, 96], a: 0.002, d: 0.42, hp: 900, gain: 0.5, drive: 4, out: k.flutter(0, 0.45, 60, 0.95) });  // mains hum of the gods
    k.noise({ t: 0.05, color: 'brown', lp: [900, 1.3, 110], a: 0.03, h: 0.08, d: 1.4, gain: 1.8, drive: 2, out: k.flutter(0, 1.6, 11, 0.7) });
    k.thump({ from: 105, to: 38, drop: 0.06, d: 0.55, gain: 0.8, drive: 2 });
  }),
  'sig.water': element(1.26, k => {
    k.noise({ color: 'pink', bp: [700, 0.07, 2600, 0.7, 900], q: 0.7, a: 0.012, h: 0.05, d: 0.75, gain: 1.4, out: k.flutter(0, 1, 30, 0.4) });
    k.noise({ t: 0.05, hp: 3800, a: 0.05, d: 0.7, gain: 0.4, out: k.flutter(0, 1, 55, 0.7) });                                // spray
    k.thump({ from: 135, to: 52, drop: 0.05, a: 0.004, d: 0.3, gain: 0.9 });
    for (let i = 0; i < 16; i++) { // bubbles: each one rises in pitch as it closes
      const f = k.rng.range(320, 1150);
      k.tone({ t: 0.08 + 1.1 * (i / 16) ** 1.3 + k.rng.range(0, 0.04), f: [f, 0.06, f * k.rng.range(1.35, 2)], a: 0.004, d: k.rng.range(0.04, 0.09), gain: 0.2 * (1 - i / 24) });
    }
  }),
  /** One toll, close enough to feel. */
  'sig.bell': element(1.33, k => {
    const out = k.room({ t60: 1.1, bright: 5000, size: 0.05, wet: -15 });
    k.ring({ f: 293.66, partials: MATERIAL.bell, d: 0.9, beat: 0.0011, spread: 0.0015, gain: 0.5, out });
    k.noise({ bp: 1500, q: 0.8, d: 0.018, gain: 1.1, out });
    k.thump({ from: 190, to: 73.4, drop: 0.02, d: 0.35, gain: 0.7, out });
  }, { tuned: true }),
  /** Light as a chord: overtones of one low note arriving from the bottom up. */
  'sig.sun': element(1.33, k => {
    const out = k.room({ t60: 1.1, bright: 8000, size: 0.05, wet: -13 });
    for (let i = 0; i < 9; i++) {
      const h = [1, 2, 3, 4, 5, 6, 8, 10, 12][i];
      k.tone({ t: i * 0.026, f: 146.83 * h, detune: k.rng.range(-6, 6), a: 0.02, h: 0.12, d: 1.15 - i * 0.07, gain: 0.34 / (1 + i * 0.35), vib: { rate: 5.4, cents: 7 }, out });
    }
    k.whoosh({ color: 'white', dur: 0.75, peak: 0.28, f: [1500, 9000, 4200], q: 2, gain: 0.6, out });
    k.thump({ from: 150, to: 55, drop: 0.04, d: 0.35, gain: 0.8, out });
    k.grains({ t: 0.1, count: 22, dur: 0.8, lo: 4200, hi: 10500, decay: [0.05, 0.2], spread: 1.2, partials: 1, gain: 0.05, out });
  }, { tuned: true }),
  /** A hundred letters at once. */
  'sig.paper': element(0.7, k => {
    k.noise({ bp: [2100, 0.2, 4800, 0.7, 2600], q: 0.8, a: 0.004, h: 0.1, d: 0.6, gain: 1.2, out: k.flutter(0, 0.75, 33, 1) });
    k.noise({ bp: [1100, 0.7, 1700], q: 1, a: 0.004, h: 0.12, d: 0.5, gain: 0.8, out: k.flutter(0, 0.7, 21, 1) });
    for (let i = 0; i < 11; i++) k.noise({ t: i * k.vary(0.048, 0.4), hp: 2600, a: 0.0004, d: 0.012, gain: k.rng.range(0.4, 1.1) });          // edges snapping
  }, { level: -17 }),
  'sig.wind': element(1.11, k => {
    k.whoosh({ dur: 1.05, peak: 0.22, fall: 0.8, f: [400, k.vary(2100), 380], q: 2, gain: 1.6, out: k.flutter(0, 1.05, 16, 0.4) });
    k.whoosh({ dur: 1, peak: 0.26, fall: 0.8, f: [620, k.vary(2700), 650], q: 14, gain: 2.6 });
    k.whoosh({ color: 'white', dur: 0.8, peak: 0.2, f: [2500, 7000, 2300], q: 3, gain: 0.5 });
  }),
  /** The floor opens. */
  'sig.stone': element(1.09, k => {
    k.thump({ from: 125, to: 37, drop: 0.05, h: 0.02, d: 0.6, gain: 1.2, drive: 2.6 });
    k.noise({ bp: [1700, 0.06, 700], q: 0.7, h: 0.004, d: 0.07, gain: 1.4, drive: 4 });
    k.noise({ t: 0.045, bp: 1250, q: 0.8, d: 0.05, gain: 0.9, drive: 4 });
    k.grains({ t: 0.03, count: 46, dur: 1, lo: 240, hi: 2400, decay: [0.006, 0.04], spread: 1.5, fall: 1.2, gain: 0.8 });
    k.noise({ color: 'brown', lp: [500, 0.9, 120], a: 0.01, d: 0.95, gain: 1, out: k.flutter(0, 1, 18, 0.7) });
  }),
  /** A choir that is not there: breath drawn backward, two vowels, then gone. */
  'sig.spirit': element(1.9, k => {
    const out = k.room({ t60: 1.1, bright: 5000, size: 0.05, wet: -10 });
    const mouth = k.ctx.createGain();
    for (const [f, q, g] of [[[330, 0.5, 640, 1.4, 360], 7, 1], [[900, 0.5, 1180, 1.4, 780], 9, 0.75], [2750, 10, 0.4]]) mouth.connect(k.filter('bandpass', 0, f, q, k.gain(g * 2.4, out)));
    for (const [f, cents] of [[293.66, -14], [293.66, 13], [440, -9], [440, 11], [587.33, 5]]) {
      k.tone({ type: 'sawtooth', f: [f * 0.94, 0.3, f, 1.5, f * 0.9], detune: cents, dur: 1.45, peak: 0.3, gain: 0.22, vib: { rate: 5.6, cents: 26 }, out: mouth });
    }
    k.noise({ color: 'pink', dur: 1.2, peak: 0.45, bp: [900, 0.55, 3600, 1.2, 1300], q: 1.4, gain: 0.5, out });
  }, { level: -16.5, tuned: true }),
  /** Frost races outward and a few splinters keep ringing. */
  'sig.ice': element(0.8, k => {
    const out = k.room({ t60: 0.8, bright: 8000, size: 0.03, wet: -15 });
    k.noise({ hp: 3000, h: 0.002, d: 0.03, gain: 1.1, out });
    k.grains({ count: 70, dur: 0.7, lo: 2600, hi: 9500, decay: [0.004, 0.03], spread: 1.7, fall: 1.1, gain: 0.5, out });
    for (let i = 0; i < 7; i++) k.ring({ t: i * k.vary(0.05, 0.4), f: k.rng.range(1900, 5200), partials: MATERIAL.glass, d: k.rng.range(0.7, 1.6), beat: 0.002, gain: 0.12, out });
    k.thump({ from: 210, to: 82, drop: 0.014, d: 0.14, gain: 0.8, out });
    k.noise({ t: 0.02, bp: [1200, 0.5, 5200], q: 1.2, a: 0.02, d: 0.5, gain: 0.4, out: k.flutter(0, 0.6, 70, 0.9, out) });
  }),
};
