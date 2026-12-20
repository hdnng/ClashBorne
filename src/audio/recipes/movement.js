// Bodies on floors and in the air. Small sounds: they sit far below the hits, but they are why a run feels like running.
import { MATERIAL } from '../kit.js';

/** A heel and the dirt under it. */
const step = draw => ({ n: 4, dur: 0.11, level: -33, draw });

export const MOVEMENT = {
  'step.stone': step(k => {
    k.thump({ from: k.vary(165, 0.1), to: 92, drop: 0.01, d: 0.06, gain: 0.8 });
    k.noise({ bp: k.vary(1750, 0.15), q: 1.1, d: 0.022, gain: 1 });
    k.grains({ t: 0.008, count: 8, dur: 0.06, lo: 2200, hi: 5200, decay: [0.003, 0.009], gain: 0.16 });
  }),
  'step.wood': step(k => {
    k.ring({ f: k.vary(205, 0.1), partials: MATERIAL.wood, d: 1.3, gain: 0.9 });
    k.noise({ bp: k.vary(1300, 0.15), q: 1, d: 0.014, gain: 0.7 });
  }),
  'step.metal': step(k => {
    k.ring({ f: k.vary(530, 0.09), partials: MATERIAL.plate, d: 1.3, bright: 0.8, gain: 0.45 });
    k.thump({ from: 190, to: 105, drop: 0.008, d: 0.05, gain: 0.7 });
    k.noise({ bp: 2600, q: 0.8, d: 0.01, gain: 0.5 });
  }),
  'step.grass': step(k => {
    k.thump({ from: 135, to: 78, drop: 0.012, d: 0.06, gain: 0.7 });
    k.noise({ bp: [k.vary(3600, 0.15), 0.06, 2300], q: 0.8, a: 0.006, d: 0.06, gain: 0.5, out: k.flutter(0, 0.09, 90, 0.8) });
  }),

  jump: { n: 3, dur: 0.23, level: -27, draw(k) {
    k.thump({ from: 170, to: 78, drop: 0.014, d: 0.08, gain: 0.7 });
    k.noise({ bp: 1500, q: 0.8, d: 0.02, gain: 0.5 });
    k.whoosh({ t: 0.01, dur: k.vary(0.19, 0.08), peak: 0.3, f: [480, k.vary(1700, 0.1), 900], q: 2.4, gain: 1 });
  } },
  'jump.air': { n: 3, dur: 0.23, level: -25.5, draw(k) {
    k.whoosh({ color: 'white', dur: k.vary(0.2, 0.08), peak: 0.22, f: [800, k.vary(2800, 0.1), 1400], q: 3, gain: 0.8 });
    k.tone({ f: [k.vary(290), 0.09, 610, 0.2, 560], a: 0.006, d: 0.19, gain: 0.22 });              // the ring you push off from
    k.tone({ f: [k.vary(580), 0.09, 1220, 0.2, 1120], a: 0.006, d: 0.12, gain: 0.06 });
  } },
  'jump.wall': { n: 3, dur: 0.26, level: -25.5, draw(k) {
    k.thump({ from: 210, to: 88, drop: 0.012, d: 0.1, gain: 0.9, drive: 1.5 });
    k.noise({ bp: [2400, 0.07, 1300], q: 1.1, a: 0.002, d: 0.07, gain: 0.8, out: k.flutter(0, 0.1, 80, 0.7) }); // sole scraping off
    k.whoosh({ t: 0.03, dur: 0.2, peak: 0.28, f: [600, k.vary(2200, 0.1), 1000], q: 2.6, gain: 0.9 });
  } },

  'land.soft': { n: 3, dur: 0.14, level: -28, draw(k) {
    k.thump({ from: k.vary(138), to: 68, drop: 0.016, d: 0.12, gain: 1 });
    k.noise({ color: 'pink', bp: [1500, 0.05, 700], q: 0.8, a: 0.002, d: 0.05, gain: 0.6 });
  } },
  'land.hard': { n: 3, dur: 0.32, level: -20, draw(k) {
    k.thump({ from: k.vary(140), to: 46, drop: 0.03, d: 0.3, gain: 1, drive: 2.2 });
    k.noise({ color: 'pink', lp: [2600, 0.14, 320], d: 0.17, gain: 1.1, drive: 2 });
    k.noise({ bp: 1900, q: 0.8, d: 0.014, gain: 0.6 });
    k.grains({ t: 0.03, count: 11, dur: 0.26, lo: 420, hi: 2600, decay: [0.006, 0.025], gain: 0.16 });
  } },

  /** A body thrown against something that does not give: all mass and no edge. The surface adds its own step on top. */
  bounce: { n: 3, dur: 0.31, level: -17, draw(k) {
    k.thump({ from: k.vary(150), to: 50, drop: 0.024, h: 0.008, d: 0.27, gain: 1, drive: 2.4 });
    k.noise({ color: 'pink', bp: [950, 0.06, 360], q: 0.8, d: 0.09, gain: 1.7, drive: 2 });                // the shoulder
    k.noise({ t: 0.016, color: 'pink', bp: [560, 0.05, 250], q: 0.9, d: 0.09, gain: 1.1 });                // and the rest of him
    k.grains({ t: 0.035, count: 12, dur: 0.3, lo: 340, hi: 2100, decay: [0.006, 0.03], gain: 0.2 });       // what came loose
  } },

  dash: { n: 3, dur: 0.33, level: -24, draw(k) {
    k.noise({ bp: [2200, 0.04, 1100], q: 0.9, d: 0.045, gain: 0.6 });
    k.thump({ from: 165, to: 70, drop: 0.018, d: 0.11, gain: 0.7 });
    k.whoosh({ dur: k.vary(0.26, 0.08), peak: 0.22, f: [800, k.vary(3000, 0.1), 700], q: 3, gain: 1.4 });
    k.whoosh({ dur: 0.3, peak: 0.25, f: [240, 620, 200], q: 1.6, gain: 0.8 });
  } },
  skid: { n: 3, dur: 0.26, level: -27, draw(k) {
    const grip = k.flutter(0, 0.3, 75, 0.75);                                                     // stick and slip
    k.noise({ bp: [k.vary(2300, 0.1), 0.26, 1200], q: 1.4, a: 0.012, h: 0.06, d: 0.2, gain: 1, out: grip });
    k.noise({ color: 'pink', bp: [700, 0.26, 420], q: 1, a: 0.012, h: 0.05, d: 0.18, gain: 0.8, out: grip });
  } },
  /** Cloth passing your ear: there and gone. */
  dodge: { n: 3, dur: 0.26, level: -24.5, draw(k) {
    const dur = k.vary(0.21, 0.08);
    k.whoosh({ color: 'white', dur, peak: 0.34, f: [2100, k.vary(6200, 0.1), 1400], q: 4.5, gain: 1 });
    k.whoosh({ dur, peak: 0.3, f: [560, 1500, 420], q: 2, gain: 0.8 });
    k.tone({ f: [880, dur * 0.4, 1480, dur, 990], dur, peak: 0.4, gain: 0.05 });
  } },
  /** The dodge again, but it wants something: a second push and a bright edge. */
  'dodge.chase': { n: 3, dur: 0.27, level: -22.5, draw(k) {
    const dur = k.vary(0.2, 0.06);
    k.noise({ bp: 3200, q: 0.8, d: 0.018, gain: 0.7 });
    k.whoosh({ color: 'white', dur, peak: 0.22, f: [2600, k.vary(7800, 0.08), 2300], q: 4.5, gain: 1.2 });
    k.whoosh({ dur: 0.24, peak: 0.2, f: [500, 1900, 500], q: 2.2, gain: 0.9 });
    k.ring({ t: 0.02, f: 1760, partials: MATERIAL.glass, d: 0.5, gain: 0.045 });
    k.ring({ t: 0.065, f: 2637, partials: MATERIAL.glass, d: 0.5, gain: 0.045 });
  } },
  cling: { n: 3, dur: 0.15, level: -27, draw(k) {
    k.thump({ from: 190, to: 98, drop: 0.01, d: 0.08, gain: 0.8 });
    k.noise({ bp: [k.vary(1700), 0.03, 900], q: 0.9, d: 0.035, gain: 1 });
    k.noise({ t: 0.035, bp: [2800, 0.16, 1700], q: 1.3, a: 0.02, d: 0.15, gain: 0.32, out: k.flutter(0, 0.24, 70, 0.8) }); // fingers sliding
  } },
  fastfall: { n: 3, dur: 0.34, level: -25, draw(k) {
    k.tone({ f: [k.vary(820), 0.16, 190], a: 0.004, d: 0.17, gain: 0.16 });
    k.whoosh({ color: 'white', dur: 0.27, peak: 0.25, f: [5200, 2600, 450], q: 4, gain: 1 });
    k.whoosh({ t: 0.02, dur: 0.28, peak: 0.45, f: [700, 480, 200], q: 1.8, gain: 0.8 });
  } },
};
