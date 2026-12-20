// Weapons through air. A swing sound has to tell the weapon apart before it lands, so each one has its own band, length and
// rhythm. They peak within 30 to 90 ms because they start on the first active tick. Heavy versions are longer, lower and open
// with the effort of the body behind them.
import { MATERIAL } from '../kit.js';

/** Feet, hips and cloth: what you hear before the air. */
const effort = (k, gain = 0.5) => {
  k.thump({ from: 130, to: 62, drop: 0.02, d: 0.12, gain: gain * 0.8 });
  k.noise({ color: 'pink', bp: [900, 0.06, 380], q: 0.8, d: 0.07, gain: gain * 0.9 });
};
/** A faint metal hum that swells with the air around the blade. */
const sing = (k, f, dur, peak, gain) => {
  for (const r of [1, 1.006, 2.76, 2.772]) k.tone({ f: [f * r * 0.96, dur * peak, f * r, dur, f * r * 0.98], dur, peak, rise: 1.5, gain: gain / (r > 2 ? 2.2 : 1) });
};
/** Loudness of something that turns: `turns` half circles over `dur`, loudest when it comes toward you. */
const spin = (k, dur, turns, low) => {
  const g = k.ctx.createGain();
  g.gain.setValueCurveAtTime(Float32Array.from({ length: 64 }, (_, i) => low + (1 - low) * Math.abs(Math.cos(Math.PI * turns * (i / 63 - 0.13))) ** 1.6), 0, dur);
  g.connect(k.out);
  return g;
};

export const SWINGS = {
  /** A sleeve and a forearm. */
  'swing.unarmed': { n: 3, dur: 0.19, level: -26, draw(k) {
    const dur = k.vary(0.16, 0.08);
    k.whoosh({ dur, peak: 0.3, f: [420, k.vary(1300, 0.1), 450], q: 2 });
    k.noise({ t: dur * 0.28, color: 'pink', bp: 2300, q: 0.9, d: 0.022, gain: 0.3 }); // the sleeve snapping straight
  } },
  'swing.unarmed.heavy': { n: 2, dur: 0.33, level: -22.5, draw(k) {
    effort(k, 0.5);
    const dur = k.vary(0.29, 0.08);
    k.whoosh({ dur, peak: 0.28, f: [260, k.vary(1000, 0.1), 240], q: 1.8, gain: 1.4 });
    k.noise({ t: dur * 0.26, color: 'pink', bp: 1800, q: 0.9, d: 0.03, gain: 0.35 });
  } },

  /** Short puffs with a little armour in them. */
  'swing.fists': { n: 3, dur: 0.16, level: -25.5, draw(k) {
    const dur = k.vary(0.125, 0.08);
    k.whoosh({ dur, peak: 0.26, f: [700, k.vary(2000, 0.1), 700], q: 2.6 });
    k.ring({ t: 0.012, f: k.vary(2150, 0.08), partials: MATERIAL.plate, d: 0.8, gain: 0.045 });
  } },
  'swing.fists.heavy': { n: 2, dur: 0.3, level: -22, draw(k) {
    effort(k, 0.6);
    k.noise({ hp: 3200, a: 0.002, d: 0.06, gain: 0.3 });                                    // the piston lets go
    const dur = k.vary(0.25, 0.08);
    k.whoosh({ t: 0.01, dur, peak: 0.25, f: [380, k.vary(1500, 0.1), 340], q: 2.4, gain: 1.5 });
    k.ring({ t: 0.02, f: k.vary(980, 0.06), partials: MATERIAL.plate, d: 1.5, gain: 0.09 });
  } },

  /** Thin and fast; the edge whistles and the steel hums. */
  'swing.blade': { n: 3, dur: 0.32, level: -25, draw(k) {
    const dur = k.vary(0.19, 0.08);
    k.whoosh({ color: 'white', dur, peak: 0.28, f: [1500, k.vary(5800, 0.1), 1700], q: 5.5, gain: 1.1 });
    k.whoosh({ dur: dur * 0.9, peak: 0.3, f: [700, 2000, 700], q: 2.2, gain: 0.5 });
    sing(k, k.vary(2350, 0.05), dur * 1.5, 0.25, 0.035);
  } },
  'swing.blade.heavy': { n: 2, dur: 0.54, level: -21.5, draw(k) {
    effort(k, 0.4);
    const dur = k.vary(0.33, 0.08);
    k.whoosh({ color: 'white', dur, peak: 0.24, f: [1000, k.vary(4600, 0.1), 950], q: 5, gain: 1.4 });
    k.whoosh({ dur, peak: 0.28, f: [300, 1000, 260], q: 2, gain: 0.9 });
    sing(k, k.vary(1760, 0.04), dur * 1.5, 0.2, 0.06);
  } },

  /** The air gets out of the way of something very heavy, slowly. */
  'swing.hammer': { n: 3, dur: 0.41, level: -24, draw(k) {
    const dur = k.vary(0.36, 0.07), air = k.flutter(0, dur, 30, 0.4);
    k.whoosh({ dur, peak: 0.24, f: [170, k.vary(640, 0.1), 150], q: 2, gain: 1.6, out: air });
    k.whoosh({ dur, peak: 0.26, f: [500, 1500, 400], q: 1.8, gain: 0.35, out: air });
    k.tone({ f: [62, dur * 0.25, 98, dur, 54], dur, peak: 0.25, gain: 0.35 });             // the mass itself
  } },
  'swing.hammer.heavy': { n: 2, dur: 0.6, level: -20.5, draw(k) {
    effort(k, 0.7);
    const dur = k.vary(0.56, 0.07), air = k.flutter(0, dur, 26, 0.45);
    k.whoosh({ dur, peak: 0.2, f: [120, k.vary(500, 0.1), 100], q: 1.8, gain: 2, out: air });
    k.whoosh({ dur: dur * 0.85, peak: 0.22, f: [380, 1200, 300], q: 1.8, gain: 0.5, out: air });
    k.tone({ f: [50, dur * 0.2, 88, dur, 42], dur, peak: 0.2, gain: 0.55, drive: 1.5 });
    k.ring({ t: 0.015, f: k.vary(330), partials: MATERIAL.iron, d: 1.4, gain: 0.05 });
  } },

  /** A thrust, not a cut: one narrow line that starts at full speed. */
  'swing.lance': { n: 3, dur: 0.2, level: -25, draw(k) {
    const dur = k.vary(0.16, 0.08);
    k.whoosh({ color: 'white', dur, peak: 0.14, f: [2200, k.vary(3600, 0.08), 1100], q: 8, gain: 1.6 });
    k.whoosh({ dur: dur * 0.7, peak: 0.18, f: [700, 1200, 420], q: 2.4, gain: 0.5 });
    k.tone({ f: [196, 0.08, 148], d: 0.09, a: 0.004, gain: 0.1 });                         // the shaft flexing
  } },
  'swing.lance.heavy': { n: 2, dur: 0.36, level: -21.5, draw(k) {
    effort(k, 0.5);
    const dur = k.vary(0.31, 0.08);
    k.whoosh({ color: 'white', dur, peak: 0.14, f: [1500, k.vary(2900, 0.08), 700], q: 7, gain: 1.9 });
    k.whoosh({ dur, peak: 0.18, f: [320, 860, 220], q: 2.2, gain: 0.9 });
    k.tone({ f: [165, 0.14, 104], d: 0.2, a: 0.004, gain: 0.16 });
  } },

  /** Two thin limbs whipping round, and a string that hums along. */
  'swing.bow': { n: 3, dur: 0.25, level: -25.5, draw(k) {
    const dur = k.vary(0.16, 0.08);
    k.whoosh({ dur, peak: 0.26, f: [1000, k.vary(3000, 0.1), 900], q: 5, gain: 1.3 });
    k.whoosh({ t: 0.02, dur, peak: 0.28, f: [800, k.vary(2300, 0.1), 700], q: 5, gain: 0.7 });
    k.string(k.vary(196, 0.03), { dur: 0.33, decay: 0.3, bright: 0.6, pick: 0.25, soft: 0.7, hp: 180, lp: 2400, gain: 0.07, t: 0.02 });
  } },
  'swing.bow.heavy': { n: 2, dur: 0.41, level: -22, draw(k) {
    effort(k, 0.4);
    const dur = k.vary(0.3, 0.08);
    k.whoosh({ dur, peak: 0.24, f: [480, k.vary(1900, 0.1), 420], q: 3.6, gain: 1.4 });
    k.whoosh({ color: 'white', dur: dur * 0.8, peak: 0.22, f: [2000, 4400, 1500], q: 6, gain: 0.5 });
    k.string(k.vary(131, 0.03), { dur: 0.5, decay: 0.5, bright: 0.65, pick: 0.2, soft: 0.5, hp: 120, lp: 2200, gain: 0.13, t: 0.02 });
  } },

  /** The head comes round, and round again, dragging its chain. */
  'swing.scythe': { n: 3, dur: 0.37, level: -25, draw(k) {
    const dur = k.vary(0.34, 0.07);
    k.whoosh({ dur, peak: 0.2, f: [700, k.vary(2500, 0.1), 600], q: 4, gain: 1.6, out: spin(k, dur, 1.6, 0.08) });
    k.grains({ t: 0.02, count: 13, dur: dur * 0.85, lo: 2800, hi: 6500, decay: [0.01, 0.045], spread: 1, fall: 0.7, gain: 0.1 });
  } },
  'swing.scythe.heavy': { n: 2, dur: 0.58, level: -21.5, draw(k) {
    effort(k, 0.4);
    const dur = k.vary(0.56, 0.07), turn = spin(k, dur, 2.6, 0.06);
    k.whoosh({ dur, peak: 0.16, f: [420, k.vary(1700, 0.1), 300], q: 3.4, gain: 1.9, out: turn });
    k.whoosh({ color: 'white', dur: dur * 0.9, peak: 0.2, f: [1800, 4800, 1600], q: 6, gain: 0.6, out: turn });
    k.grains({ t: 0.02, count: 28, dur: dur * 0.9, lo: 2200, hi: 6200, decay: [0.012, 0.055], spread: 1, fall: 0.7, gain: 0.17 });
  } },
};
