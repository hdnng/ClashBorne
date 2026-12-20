// Maelis's own effects: sound that can be seen. Names start with her id; clips call them with `fx` events. How to compose: docs/FX_GUIDE.md. Owner: D.
import { inQuad, lerp, outCubic, outQuad, rnd, span } from '../pen.js';

/** Marks of an hour on a dial, degrees apart. */
const HOUR = 30;
/**
 * The dial of a clock that nobody has wound for a long time, behind her. The pendulum draws a bow of light along its lower edge, from behind her to in front,
 * and the hours it has passed light up. `len` = radius, `dur` fits the swing.
 */
const DIAL = {
  life: 30, layer: 'behind', len: 104,
  draw(pen, e) {
    const { t, len: R, c, seed } = e, swing = outQuad(span(t, -0.5, 7)), out = span(t, 12, 30), from = 196, to = lerp(from, -34, swing), w = 26 * (1 - inQuad(out)), tail = lerp(from, to, 0.82 * inQuad(span(t, 4, 24)));
    pen.begin();
    for (let i = 0; i < 12; i++) {
      const deg = i * HOUR - 90, a = deg * Math.PI / 180, born = outCubic(span(t, -2 + 0.4 * rnd(seed, i), 4)), l = (i % 3 ? 11 : 22) * born * (1 - out), r = R + 14 + 10 * out;
      if (l > 1) pen.shard(Math.cos(a) * r, Math.sin(a) * r, deg, l, (i % 3 ? 2.6 : 4.4) * (1 - out), 0.3);
    }
    pen.edge(1.6 * (1 - out)); pen.fill(c[1]);
    const half = (tail - to) / 2, mid = (tail + to) / 2;
    if (half < 3 || w < 1) return;
    pen.begin(); pen.crescent(0, 0, R, mid, half, w); pen.edge(2.6 * (1 - out * 0.6)); pen.fill(t < 1.5 ? c[0] : c[3]);
    pen.begin(); pen.crescent(0, 0, R * 0.995, mid - 2, half * 0.96, w * 0.7); pen.fill(c[2]);
    pen.begin(); pen.crescent(0, 0, R * 0.99, mid - 5, half * 0.82, w * 0.32); pen.fill(c[0]);
  },
};

/** The procession: at every thrust one Maelis stays behind, in the pose of that moment, and fades in her place. */
const MOURNERS = {
  life: 40, layer: 'behind',
  start(e) { e.style = []; },
  update(e, fx) { const view = fx.views?.[e.owner]; if (view?.ghost && e.style.length < 3 && e.age === STOPS[e.style.length]) e.style.push(view.ghost(e.c[e.style.length ? 2 : 1])); },
  draw(pen, e) { for (let i = 0; i < e.style.length; i++) { const a = 1 - span(e.t, STOPS[i] + 5, STOPS[i] + 22); if (a > 0.02) { e.style[i].draw(pen.ctx, 0.75 * a); pen.paths++; } } },
};
/** Ticks after the first thrust at which a mourner steps out of her. */
const STOPS = [1, 7, 14];

export default {
  // ── Gestures. They start at her neck, the bell hangs a little in front of it and below ───────────────────────────────────────────────────

  /** A very small ring. */
  'maelis.ting': (fx, c) => {
    fx.ring(c.at(15, 22, { r0: 14, r1: 38, width: 4, squash: 1, parts: 3, dur: 16 }));
  },
  /** One proper ring, and its echo. */
  'maelis.ring': (fx, c) => {
    for (let i = 0; i < 3; i++) fx.ring(c.at(15, 22, { r0: 16 + i * 4, r1: 96 - i * 18, width: 10 - i * 2.4, squash: 1, parts: 4, dur: 26, delay: i * 9, layer: i ? 'behind' : 'front' }));
  },
  /** The last bell, somewhere above. */
  'maelis.announced': (fx, c) => {
    for (let i = 0; i < 3; i++) fx.ring(c.at(12, -150, { r0: 30, r1: 210 - i * 40, width: 20 - i * 5, squash: 0.5, parts: 5, dur: 34, delay: i * 9, layer: 'behind' }));
    fx.shake(3, 0, 1);
  },

  // ── Chain Scythe ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'maelis.evensong': (fx, c) => {
    for (let i = 0; i < 3; i++) fx.ring(c.at(0, -148 - i * 27, { r0: 84 - i * 14, r1: 138 - i * 12, width: 30 - i * 8, squash: 0.28, parts: 4, dur: 24, delay: i * 4, size: 1 + 0.12 * c.charge, layer: i ? 'front' : 'behind' }));
    fx.shake(5 + 3 * c.charge, 0, -1);
  },
  'maelis.cast': (fx, c) => {
    fx.element('chainSpark', c.at(60, -40, { len: 165, angle: 7 }));
    fx.shake(4 + 2 * c.charge, 1, 0);
  },
  'maelis.toll': (fx, c) => {
    for (let i = 0; i < 3; i++) fx.ring(c.at(100, -74, { r0: 56 - i * 12, r1: 138 - i * 28, width: 30 - i * 8, squash: 1, parts: 5, dur: 24, delay: i * 4, size: 1 + 0.15 * c.charge, layer: 'behind' }));
    fx.shake(8 + 3 * c.charge, 1, -0.2);
  },
  'maelis.pendulum': (fx, c) => {
    fx.add(c.at(0, -82, { ...DIAL, size: 1 + 0.12 * c.charge }));
    fx.element('dustWave', c.at(20, 0, { both: true, size: 0.4, colors: 'stone', layer: 'behind', delay: 3 }));
    fx.shake(6 + 3 * c.charge, 1, 0);
  },

  // ── Lance ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'maelis.steeple': (fx, c) => {
    fx.element('ghostSpire', c.at(2, 0, { colors: c.accent, size: 1 + 0.15 * c.charge, layer: 'behind' }));
    fx.shake(7 + 3 * c.charge, 0, -1);
  },
  'maelis.procession': (fx, c) => {
    fx.add(c.at(0, 0, { ...MOURNERS }));
    fx.element('ghostThrust', c.at(62, -84, { angle: -7, len: 150, size: 0.7, layer: 'behind' }));
    fx.element('ghostThrust', c.at(128, -62, { angle: 9, len: 150, size: 0.7, delay: 6, layer: 'behind' }));
    fx.element('ghostThrust', c.at(236, -62, { len: 215, size: 0.95 + 0.15 * c.charge, delay: 13, layer: 'behind' }));
    fx.shake(5 + 2 * c.charge, 1, 0);
  },
  'maelis.lastrites': (fx, c) => {
    fx.element('ghostBell', c.at(116, 0, { size: 0.86 + 0.14 * c.charge }));
  },
};
