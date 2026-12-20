// The interface is cut paper and thick ink, so it sounds like paper, stamps and one small plucked instrument. The notes are
// taken from D, the key of the menu music.
import { MATERIAL } from '../kit.js';

const D4 = 293.66, A4 = 440, D5 = 587.33, E5 = 659.26, FS5 = 739.99, A5 = 880, D6 = 1174.66;

/** A fingertip on a card. */
const flick = (k, t = 0, gain = 1) => {
  k.noise({ t, bp: k.vary(4300, 0.08), q: 1.1, a: 0.0006, d: 0.016, gain });
  k.ring({ t, f: k.vary(760, 0.04), partials: MATERIAL.wood, d: 0.5, gain: 0.3 * gain });
};
/** An ink stamp coming down. */
const stamp = (k, t = 0, gain = 1, out = k.out) => {
  k.thump({ t, from: 210, to: 74, drop: 0.014, d: 0.13, gain: 0.9 * gain, drive: 1.6, out });
  k.noise({ t, bp: [1900, 0.03, 900], q: 0.8, d: 0.03, gain: 0.8 * gain, out });
};
const note = (k, t, f, gain, d = 0.5, out = k.out) => {
  k.string(f, { t, dur: d * 1.3, decay: d, bright: 0.45, pick: 0.27, soft: 0.5, gain: gain * 0.5, out });
  k.ring({ t, f, partials: MATERIAL.glass, d: d * 0.5, spread: 0.0005, gain: gain * 0.16, out });
};

export const UI = {
  'ui.move': { n: 4, tuned: true, dur: 0.1, level: -28, draw(k, v) {
    flick(k, 0, 0.9);
    note(k, 0.002, [A5, D6, A5, E5 * 2][v], 0.2, 0.14);
  } },
  'ui.ok': { n: 2, tuned: true, dur: 0.37, level: -22.5, draw(k) {
    stamp(k, 0, 0.8);
    note(k, 0.004, D5, 0.6, 0.45);
    note(k, 0.07, A5, 0.7, 0.55);
  } },
  'ui.back': { n: 2, tuned: true, dur: 0.4, level: -24.5, draw(k) {
    k.whoosh({ color: 'white', dur: 0.14, peak: 0.3, f: [3800, 2600, 1100], q: 3, gain: 0.7 });   // a page turned back
    note(k, 0.004, A4, 0.6, 0.35);
    note(k, 0.07, D4, 0.75, 0.4);
  } },
  'ui.error': { n: 2, tuned: true, dur: 0.21, level: -23, draw(k) {
    for (const t of [0, 0.105]) {
      k.ring({ t, f: k.vary(230, 0.02), partials: MATERIAL.wood, d: 1.4, gain: 0.8 });
      k.tone({ t, type: 'square', f: 138.6, a: 0.003, h: 0.02, d: 0.07, lp: 900, gain: 0.22 });
      k.tone({ t, type: 'square', f: 146.8, a: 0.003, h: 0.02, d: 0.07, lp: 900, gain: 0.22 });
    }
  } },
  /** The title gives way: a rush of paper, then the first chord of the game, its notes shared out between left and right. */
  'ui.start': { n: 2, tuned: true, dur: 1.19, wide: true, level: -14, draw(k, v) {
    const out = k.room({ t60: 1.2, bright: 6500, size: 0.06, wet: -13 });
    k.whoosh({ color: 'white', dur: 0.22, peak: 0.8, f: [700, 5200, 3000], q: 2.6, gain: 1, out: k.flutter(0, 0.22, 60, 0.6, out) });
    const t = 0.16;
    k.thump({ t, from: 165, to: 50, drop: 0.04, h: 0.02, d: 0.6, gain: 1.1, drive: 2, out });
    k.noise({ t, hp: 800, h: 0.003, d: 0.035, gain: 0.9, drive: 3, out });
    (v & 1 ? [D4 / 2, D4, E5] : [D4 / 2, A4 / 2, A4, A5]).forEach((f, i) => note(k, t + i * 0.026, f, 0.95 - i * 0.08, 1.4, out));
    k.noise({ t, hp: 5200, a: 0.002, d: 0.9, gain: 0.15, out });
  } },
  /** Someone slams their card on the table. */
  'ui.join': { n: 2, tuned: true, dur: 0.46, level: -18.5, draw(k) {
    stamp(k, 0, 1.2);
    k.noise({ t: 0.012, bp: 3200, q: 0.8, d: 0.05, gain: 0.4, out: k.flutter(0, 0.09, 70, 0.8) });
    [D5, FS5, A5].forEach((f, i) => note(k, 0.03 + i * 0.055, f, 0.6, 0.6));
  } },
  /** Locked in: steel half out of its sheath, then the stamp. */
  'ui.ready': { n: 2, tuned: true, dur: 0.49, level: -17.5, draw(k) {
    k.noise({ bp: [2600, 0.1, 7200], q: 1.6, dur: 0.12, peak: 0.85, gain: 0.8 });
    k.ring({ t: 0.085, f: k.vary(1174.66, 0.003), partials: MATERIAL.steel, d: 1.6, beat: 0.0015, spread: 0.002, gain: 0.13 });
    stamp(k, 0.1, 1.2);
    note(k, 0.1, D5, 0.6, 0.6); note(k, 0.1, A5, 0.6, 0.6); note(k, 0.1, D6, 0.45, 0.6);
  } },
};
