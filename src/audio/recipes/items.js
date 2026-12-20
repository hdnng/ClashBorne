// Things that are thrown, caught, shot, planted and that explode.
import { MATERIAL } from '../kit.js';

/** Pitches of the Echoes: an open fifth and its ninth, so pickups sit on top of any of the stage tracks. */
const D5 = 587.33, A5 = 880, E6 = 1318.5, A6 = 1760;

export const ITEMS = {
  /** End over end: three turns, each a little further away. */
  throw: { n: 3, dur: 0.38, level: -22.5, draw(k) {
    k.thump({ from: 180, to: 80, drop: 0.015, d: 0.09, gain: 0.6 });
    for (let i = 0; i < 3; i++) {
      const s = 1 - i * 0.24;
      k.whoosh({ t: i * k.vary(0.105, 0.06), dur: 0.13, peak: 0.35, f: [700 * s, k.vary(2600, 0.08) * s, 700 * s], q: 3.4, gain: 1.3 * s * s });
    }
  } },
  /** An Echo takes shape: three glassy notes, a breath of air, and something solid in the hand. */
  pickup: { n: 2, tuned: true, dur: 0.49, level: -21.5, draw(k) {
    [D5, A5, E6].forEach((f, i) => k.ring({ t: i * 0.042, f, partials: MATERIAL.glass, d: 1.1, beat: 0.001, spread: 0.001, gain: 0.16 - i * 0.02 }));
    k.whoosh({ color: 'white', dur: 0.24, peak: 0.55, f: [1800, 7200, 4000], q: 3, gain: 0.55 });
    k.thump({ t: 0.11, from: 240, to: 110, drop: 0.012, d: 0.1, gain: 0.5 });
    k.noise({ t: 0.11, bp: 1900, q: 0.9, d: 0.025, gain: 0.45 });
  } },
  /** Skin on leather, and the weapon still singing from the flight. */
  catch: { n: 3, dur: 0.25, level: -20, draw(k) {
    k.noise({ bp: [k.vary(2000), 0.03, 900], q: 0.8, d: 0.04, gain: 1.3 });
    k.thump({ from: 270, to: 120, drop: 0.01, d: 0.09, gain: 0.8 });
    k.ring({ t: 0.006, f: k.vary(1396, 0.02), partials: MATERIAL.steel, d: 0.9, beat: 0.002, gain: 0.09 });
    k.ring({ t: 0.03, f: A6, partials: MATERIAL.glass, d: 0.6, gain: 0.04 });
  } },
  drop: { n: 3, dur: 0.28, level: -26, draw(k) {
    [[0, 1], [0.11, 0.45], [0.175, 0.2]].forEach(([t, g]) => {
      k.ring({ t: k.vary(t, 0.08), f: k.vary(330, 0.08), partials: MATERIAL.wood, d: 1.5, gain: 0.5 * g });
      k.ring({ t: k.vary(t, 0.08), f: k.vary(760, 0.08), partials: MATERIAL.iron, d: 0.8, gain: 0.16 * g });
      k.thump({ t, from: 170, to: 90, drop: 0.01, d: 0.07, gain: 0.6 * g });
    });
  } },

  /** The string slaps back; the arrow is already gone. */
  'arrow.shoot': { n: 3, dur: 0.42, level: -19.5, draw(k) {
    for (const cents of [0, 11]) {
      k.string(k.vary(165 * 2 ** (cents / 1200), 0.015), { dur: 0.6, decay: 0.5, bright: 0.65, pick: 0.13, soft: 0.35, rate: [1.16, 0.04, 1], hp: 120, lp: 4200, gain: 0.8 });
    }
    k.ring({ f: k.vary(700), partials: MATERIAL.wood, d: 1, gain: 0.4 });
    k.thump({ from: 260, to: 120, drop: 0.01, d: 0.07, gain: 0.6 });
    k.whoosh({ color: 'white', dur: 0.17, peak: 0.1, f: [3000, 6800, 2600], q: 5, gain: 1.1 });
  } },
  /** Point in, shaft quivering after it. */
  'arrow.hit': { n: 3, dur: 0.22, level: -20, draw(k) {
    k.noise({ bp: k.vary(3400), q: 1.6, d: 0.013, gain: 1.6 });
    k.ring({ f: k.vary(480, 0.07), partials: MATERIAL.wood, d: 1.4, gain: 0.7 });
    k.thump({ from: 210, to: 105, drop: 0.008, d: 0.08, gain: 0.8 });
    const quiver = k.ctx.createGain();
    quiver.gain.value = 0.5; quiver.connect(k.out);
    k._modulate(quiver.gain, 0, 0.4, [46, 0.35, 27], 0.5);
    k.tone({ t: 0.01, f: [k.vary(232), 0.3, 205], type: 'triangle', a: 0.004, d: 0.3, gain: 0.35, out: quiver });
  } },

  /** A wet slap with bubbles in it. */
  'bomb.stick': { n: 3, dur: 0.29, level: -22, draw(k) {
    k.noise({ color: 'pink', lp: [2400, 0.09, 320], a: 0.002, d: 0.12, gain: 1.4, drive: 2 });
    k.thump({ from: 175, to: 72, drop: 0.02, d: 0.12, gain: 0.9 });
    for (let i = 0; i < 4; i++) {
      const f = k.rng.range(260, 520);
      k.tone({ t: 0.04 + i * k.vary(0.045, 0.3), f: [f, 0.045, f * 2.3], a: 0.004, d: 0.05, gain: 0.24 });
    }
  } },
  'bomb.tick': { n: 2, dur: 0.09, level: -25, draw(k) {
    k.ring({ f: k.vary(1180, 0.01), partials: MATERIAL.wood, d: 0.9, gain: 0.6 });
    k.ring({ f: 2360, partials: MATERIAL.plate, d: 0.4, gain: 0.12 });
    k.noise({ t: 0.01, hp: 4200, a: 0.01, d: 0.1, gain: 0.12, out: k.flutter(0, 0.14, 120, 0.8) });  // the fuse
  } },
  'bomb.boom': { n: 2, dur: 1.1, wide: true, level: -9.5, draw(k) {
    const out = k.room({ t60: 1.1, bright: 4200, size: 0.05, wet: -13 });
    k.noise({ hp: 600, h: 0.006, d: 0.05, gain: 1.4, drive: 6, out });
    k.thump({ from: 130, to: 33, drop: 0.07, h: 0.04, d: 0.9, gain: 1.2, drive: 2.6, out });
    k.noise({ color: 'pink', lp: [k.vary(7500), 0.12, 1300, 1, 130], h: 0.03, d: 0.9, gain: 1.5, drive: 4, out });
    k.grains({ t: 0.09, count: 22, dur: 0.8, lo: 300, hi: 2200, decay: [0.01, 0.05], spread: 1.4, gain: 0.36, out });
    for (let i = 0; i < 4; i++) { // tar coming back down
      const t = 0.25 + i * k.vary(0.15, 0.5), f = k.rng.range(180, 420);
      k.noise({ t, color: 'pink', lp: [1500, 0.05, 350], d: 0.05, gain: 0.45, out });
      k.tone({ t, f: [f, 0.05, f * 1.9], a: 0.003, d: 0.05, gain: 0.1, out });
    }
  } },
  /** Springy, with thorns. */
  'orb.bounce': { n: 3, dur: 0.28, level: -20.5, draw(k) {
    const f = k.vary(210, 0.06);
    k.tone({ f: [f * 0.8, 0.03, f * 1.55, 0.34, f * 0.92], a: 0.002, d: 0.32, gain: 0.8, drive: 1.6, vib: { rate: [34, 0.3, 14], cents: 130 } });
    k.thump({ from: 240, to: 92, drop: 0.012, d: 0.1, gain: 0.9 });
    k.grains({ count: 16, dur: 0.17, lo: 1600, hi: 5200, decay: [0.003, 0.014], spread: 1.4, gain: 0.42 });
  } },
  /** A seed cracks, leaves unfold, and a small click says that it is listening. */
  'mine.arm': { n: 2, dur: 0.73, level: -23, draw(k) {
    k.ring({ f: 900, partials: MATERIAL.wood, d: 0.8, gain: 0.5 });
    k.noise({ t: 0.03, bp: [1500, 0.35, 4600], q: 1, dur: 0.42, peak: 0.6, gain: 0.35, out: k.flutter(0, 0.5, 42, 0.9) });
    k.tone({ t: 0.04, f: [170, 0.36, 330], type: 'triangle', dur: 0.4, peak: 0.7, gain: 0.16, vib: { rate: 19, cents: 70 } });
    [1174.7, 1760].forEach((f, i) => k.ring({ t: 0.47 + i * 0.06, f, partials: MATERIAL.glass, d: 0.4, gain: 0.2 }));
  } },
  /** Teeth: an intake that lasts the 8 ticks between trigger and bite, then a clap of wood and bone. */
  'mine.snap': { n: 3, dur: 0.4, level: -13, draw(k) {
    const t = 0.133;
    k.tail({ t, d: 0.4, bright: 3800, gain: 0.3 });
    k.whoosh({ dur: t + 0.01, peak: 0.93, rise: 1.6, f: [500, 4200, 4000], q: 3, gain: 1.2 });
    k.grains({ count: 7, dur: t, lo: 900, hi: 2200, decay: [0.004, 0.012], spread: 0.6, fall: 0, gain: 0.25 });
    k.noise({ t, hp: 900, lp: 9000, h: 0.003, d: 0.035, gain: 1.5, drive: 4 });
    k.thump({ t, from: 235, to: 66, drop: 0.018, d: 0.26, gain: 1, drive: 2.5 });
    k.ring({ t, f: k.vary(360), partials: MATERIAL.wood, d: 2, gain: 0.9 });
    k.ring({ t: t + 0.012, f: k.vary(545), partials: MATERIAL.wood, d: 1.6, gain: 0.6 });
    k.noise({ t: t + 0.02, bp: [4200, 0.4, 2200], q: 0.8, a: 0.01, d: 0.36, gain: 0.35, out: k.flutter(t, 0.45, 38, 0.95) }); // leaves
  } },
};
