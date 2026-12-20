// Sorrel's own effects: wind, letters, and one red stamp. Names start with her id; clips call them with `fx` events. How to compose: docs/FX_GUIDE.md.
// Owner: D.
//
// One idea per signature:
//   Skyletter          a trumpet of wind into the sky, letters go up with it
//   Express Delivery   a tunnel of wind through the whole screen, dust where her soles scrape
//   Return to Sender   the arrow stamps the floor: a big postmark, and everything that lies there jumps
//   Tail-Spin          a wheel of wind and paper around her
//   Priority Dash      one clean cut, afterimages on the way, letters settle behind her
//   Paper Cuts         a flat whirl of letters at knee height, two cuts along the floor
import { outBack, span } from '../pen.js';

/** Letters in paper, wind in her accent colour: the ramp of a whirl is [PAPER, SHEET, accent mid, accent dark]. */
const PAPER = '#FFFDF4', SHEET = '#FFF1D6';

/** An arrow deep in the floor, quivering, over the postmark it has left. `len` = length of the shaft that still shows. */
const STAMP = {
  life: 40, layer: 'front', len: 46,
  draw(pen, e) {
    const press = 1.9 - 0.9 * outBack(span(e.t, 0, 4)), gone = span(e.t, 24, 40), w = 1 - gone;
    if (w <= 0.02) return;
    // The postmark lies on the floor: flattened rings around three wavy bars.
    pen.at(e.X, e.Y - 4, 0, e.face, press * e.size, press * 0.2 * e.size);
    pen.begin(); pen.brokenRing(0, 0, 54, 11 * w, 5, e.seed % 360, e.seed, gone); pen.edge(2.4 * w); pen.fill(e.c2[2]);
    pen.begin(); pen.brokenRing(0, 0, 34, 6 * w, 4, 60 + e.seed % 360, e.seed, gone); pen.fill(e.c2[1]);
    pen.begin(); for (let i = -1; i <= 1; i++) pen.slab(-20 + i * 4, i * 13 - 3.4 * w, 22 + i * 4, i * 13 + 3.4 * w, 5); pen.fill(e.c2[2]);
    // The shaft leans back toward her; it shivers when it strikes.
    const shiver = 7 * Math.sin(e.t * 2.1) * (1 - span(e.t, 1, 12)), L = e.len * (1 - gone * gone);
    pen.at(e.X, e.Y, -118 + shiver, e.face, e.size, e.size);
    pen.begin(); pen.slab(-2, -1.7, L, 1.7); pen.edge(1.8 * w, e.c[3]); pen.fill(e.c[1]);
    pen.begin(); pen.fold(L - 15, -1, -24, 19, 8, 0.4); pen.fold(L - 15, 1, 24, 19, 8, 0.4); pen.edge(1.8 * w); pen.fill(e.c[2]);
  },
};

/** Two or three pictures of herself, left behind on the way. Taken one after the other while she flies. */
const AFTERIMAGES = {
  life: 22, layer: 'behind',
  start(e) { e.style = []; },
  update(e, fx) {
    const view = fx.views?.[e.owner];
    if (view?.ghost && e.age <= 5 && e.age % 2 === 1) e.style.push(view.ghost(e.c[e.style.length ? 2 : 1]));
  },
  draw(pen, e) { for (let i = 0; i < e.style.length; i++) { const a = 1 - span(e.t, 3 + i * 3, 13 + i * 4); if (a > 0.02) { e.style[i].draw(pen.ctx, 0.7 * a); pen.paths++; } } },
};

export default {
  // ── Longbow ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'sorrel.skyletter': (fx, c) => {
    fx.element('windCone', c.at(0, 0, { angle: -74, len: 165, size: 1 + 0.15 * c.charge, dur: 22, layer: 'front' }));
    fx.ring(c.at(4, -12, { r0: 8, r1: 58, width: 14, squash: 0.34, dur: 14, layer: 'behind' }));
    fx.burst(c.at(6, -24, { n: 6 + Math.round(3 * c.charge), shape: 'sheet', angle: -74, spread: 66, speed: 17, size: 11, life: 40, gravity: 0.22, colors: 'paper', ink: 1.4 }));
    fx.shake(4 + 2 * c.charge, 0.2, -1);
  },

  'sorrel.express': (fx, c) => {
    fx.element('windCone', c.at(2, 0, { len: 330, size: 1 + 0.15 * c.charge, dur: 26 }));
    fx.element('speedCut', c.at(190, 0, { len: 360, size: 0.72, dur: 14 }));
    fx.ring(c.at(14, 0, { r0: 12, r1: 70, width: 17, squash: 1, parts: 6, dur: 14 }));
    fx.burst(c.at(30, 0, { n: 6, shape: 'sheet', angle: 180, spread: 110, speed: 11, size: 10, life: 36, gravity: 0.2, colors: 'paper', ink: 1.4 }));
    fx.shake(7 + 3 * c.charge, -1, 0);
  },
  /** Both soles scrape backwards over the floor. */
  'sorrel.recoil': (fx, c) => {
    fx.element('dustWave', c.at(38, 0, { size: 0.4, colors: 'stone', dur: 22 }));
    fx.element('dustWave', c.at(-22, 0, { size: 0.36, colors: 'stone', dur: 20, delay: 2, layer: 'behind' }));
  },

  'sorrel.return': (fx, c) => {
    fx.add(c.at(46, 0, { ...STAMP, size: 1 + 0.2 * c.charge, colors2: c.f?.color === 3 ? '#B8305F' : '#FF5A4E' }));
    fx.element('windCone', c.at(48, -4, { angle: -86, len: 120, dur: 20, size: 1 + 0.15 * c.charge }));
    fx.burst(c.at(48, -8, { n: 7, shape: 'sheet', angle: -88, spread: 70, speed: 15, size: 11, life: 42, gravity: 0.3, floor: true, colors: 'paper', ink: 1.4 }));
    fx.shake(6 + 3 * c.charge, 0, 1);
  },

  // ── Blade ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'sorrel.tailspin': (fx, c) => {
    fx.element('paperSwirl', c.at(0, -64, { squash: 1, len: 84, size: 1 + 0.15 * c.charge, follow: c.id, dur: 26, layer: 'behind', colors: [PAPER, SHEET, c.accent[2], c.accent[3]] }));
    fx.ring(c.at(0, -64, { r0: 52, r1: 124, width: 20, squash: 1, parts: 5, dur: 18, follow: c.id, layer: 'behind' }));
    fx.element('dustWave', c.at(10, 0, { both: true, size: 0.36, colors: 'stone', layer: 'behind' }));
    fx.shake(5 + 3 * c.charge, 0, -1);
  },

  'sorrel.priority': (fx, c) => {
    fx.add(c.at(0, 0, { ...AFTERIMAGES }));
    fx.element('speedCut', c.at(128, -47, { len: 350, size: 1 + 0.15 * c.charge, delay: 2 }));
    fx.element('windCone', c.at(-6, -54, { angle: 180, size: 0.66 }));
    fx.burst(c.at(120, -60, { n: 6 + Math.round(3 * c.charge), shape: 'sheet', angle: 190, spread: 70, speed: 13, size: 11, life: 44, gravity: 0.16, colors: 'paper', ink: 1.4, delay: 4 }));
    fx.shake(6 + 3 * c.charge, 1, 0);
  },

  'sorrel.papercuts': (fx, c) => {
    fx.element('paperSwirl', c.at(0, -24, { squash: 0.26, len: 82, size: 1 + 0.12 * c.charge, follow: c.id, dur: 28, colors: [PAPER, SHEET, c.accent[2], c.accent[3]] }));
    fx.element('speedCut', c.at(58, -17, { len: 128, size: 0.8, dur: 13, delay: 1 }));
    fx.element('speedCut', c.at(-58, -19, { face: -c.face, len: 128, size: 0.8, dur: 13, delay: 4 }));
    fx.shake(5 + 2 * c.charge, 1, 0);
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** The stamp comes down on the letter. `at` is the hand that holds it. */
  'sorrel.stamped': (fx, c) => {
    fx.ring(c.at(13, -4, { r0: 6, r1: 34, width: 7, squash: 1, parts: 6, dur: 12 }));
  },
  /** A letter leaves over the shoulder. It knows the way. */
  'sorrel.flick': (fx, c) => {
    fx.burst(c.at(0, -6, { n: 1, shape: 'sheet', angle: -146, spread: 0, speed: 15, size: 17, life: 54, gravity: 0.16, colors: 'paper', ink: 1.6 }));
    fx.burst(c.at(-6, -8, { n: 4, shape: 'glint', angle: -146, spread: 50, speed: 8, size: 9, life: 16 }));
  },
  /** Dust and a few early letters where she comes down. */
  'sorrel.arrival': (fx, c) => {
    fx.element('dustWave', c.at(0, 0, { both: true, size: 0.4, colors: 'stone', layer: 'behind' }));
    fx.ring(c.at(0, -3, { r0: 14, r1: 92, width: 13, squash: 0.2, dur: 15, layer: 'behind' }));
    fx.burst(c.at(0, -14, { n: 5, shape: 'sheet', angle: -90, spread: 120, speed: 9, size: 10, life: 40, gravity: 0.2, floor: true, colors: 'paper', ink: 1.4 }));
  },
};
