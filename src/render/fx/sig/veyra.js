// Veyra's own effects: light, always a little broken. Names start with her id; clips call them with `fx` events. How to compose: docs/FX_GUIDE.md.
// Owner: D4.
//
// One idea per signature:
//   Sundial       a dial lies on the floor while she waits; then the hand goes round, from the morning in front of her to the evening behind her
//   Broken Oath   the missing edge of the blade flies on without her
//   Kneel         two pillars of light, one for each side
//   High Noon     her own emblem stands in the sky for a moment, snapped ray and all
//   Verdict       the hammer draws the circle she is clearing, and the light breaks where it ends
//   Gavel         one knock, and the floor rolls up into a wave
import { RAD, cos, inQuad, outBack, outQuad, outQuint, rnd, sin, span } from '../pen.js';

/** A sundial on the floor around her feet: rim, twelve hours, and the shadow that wanders over them. It waits for as long as she charges. */
const DIAL = {
  life: 32, layer: 'behind',
  update(e, fx) { e.a += 1; if (e.age === 16 && fx.m?.fighters?.[e.owner]?.move?.charging) e.age = 15; },
  draw(pen, e) {
    const up = outBack(span(e.t, 0, 7)), w = 1 - span(e.t, 18, 32);
    if (w <= 0.02) return;
    pen.at(e.X, e.Y - 1, 0, e.face, e.size * up, e.size * up * 0.2);
    pen.begin(); pen.band(0, 0, 80, 7 * w, 0, 360); pen.fill(e.c[2]);
    pen.begin(); for (let i = 0; i < 12; i++) { const a = i * 30 * RAD, l = i % 3 ? 11 : 20; pen.thorn(cos(a) * (74 - l), sin(a) * (74 - l), i * 30, l, (i % 3 ? 4 : 7) * w); } pen.fill(e.c[1]);
    // The shadow falls from her feet and moves on a little with every tick.
    pen.begin(); pen.shard(0, 0, 196 - Math.min(150, e.a * 2.4), 68, 8 * w, 0.2); pen.fill(e.c[3]);
  },
};

/** A step of light under her sole. It breaks in the last 14 ticks of its life. */
const STEP = {
  life: 24, layer: 'behind',
  draw(pen, e) {
    const in_ = outBack(span(e.t, 0, 3)), gone = span(e.t, e.life - 14, e.life), drop = 26 * inQuad(gone), w = 1 - gone;
    if (w <= 0.02) return;
    for (let s = -1; s <= 1; s += 2) {
      // Two halves of a disc that no longer fit together.
      pen.at(e.X + s * 5 * gone, e.Y + 4 + drop * (s > 0 ? 1 : 0.7), s * 16 * gone, 1, in_ * e.size, in_ * e.size * 0.3);
      pen.begin(); for (let i = 0; i < 4; i++) { const a = s * (18 + i * 48) - 90, r = a * RAD; pen.thorn(cos(r) * 25, sin(r) * 25, a, (i % 2 ? 13 : 19) * w, 10 * w); } pen.edge(2.2 * w); pen.fill(e.c[2]);
      pen.begin(); pen.m(0, -28 * w); pen.q(s * 37 * w, -28 * w, s * 28 * w, 0); pen.q(s * 37 * w, 28 * w, s * 3, 28 * w); pen.l(-s * 4, 8 * w); pen.l(s * 3, -6 * w); pen.z(); pen.edge(2.4 * w); pen.fill(e.c[1]);
      pen.begin(); pen.m(s * 3, -18 * w); pen.q(s * 22 * w, -18 * w, s * 18 * w, 0); pen.q(s * 22 * w, 18 * w, s * 5, 18 * w); pen.z(); pen.fill(e.c[0]);
    }
  },
};

/** Her emblem in the sky: a disc, a ring, ten rays of which one is snapped, and the crack. It opens in one tick, stands, and flies apart. */
const NOON = {
  life: 34, layer: 'front',
  draw(pen, e) {
    const { t, c, seed } = e, open = outQuint(span(t, -1, 3)), out = span(t, 13, 34), w = (1 - out) ** 1.2, turn = t * 1.1;
    pen.at(e.X, e.Y, 0, e.face, e.size, e.size);
    if (t < 5) { const p = t / 5; pen.begin(); pen.burst(0, 0, 12, 108 * (1 - p * p), 34 * (1 - p), seed); pen.edge(2.6 * (1 - p)); pen.fill(c[0]); }
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < 10; i++) {
        const snapped = i === 6, a = i * 36 + turn - 90, r = a * RAD, far = 33 * open + (44 + 20 * rnd(seed, i)) * outQuad(out), l = (snapped ? 13 : i % 2 ? 34 : 46) * open * w;
        if (pass) pen.thorn(cos(r) * far, sin(r) * far, a, l * 0.8, 9 * w); else pen.thorn(cos(r) * far, sin(r) * far, a, l, 18 * w);
      }
      if (!pass) pen.edge(2.8 * w); pen.fill(c[pass ? 1 : 2]);
    }
    const d = 36 * open * (1 - inQuad(out));
    if (d < 2) return;
    pen.begin(); pen.disc(0, 0, d, turn * RAD); pen.edge(2.8 * w); pen.fill(c[2]);
    pen.begin(); pen.disc(0, 0, d * 0.78, turn * RAD); pen.fill(c[0]);
    pen.begin(); pen.brokenRing(0, 0, d * 0.56, d * 0.2, 3, turn, seed, out); pen.fill(c[3]);
    pen.begin(); pen.bolt(-d * 0.5, -d * 0.84, d * 0.44, d * 0.9, 7 * w, 5, 6, 7); pen.fill(INK);
  },
};
const INK = '#1A1333';

/**
 * The path of the turning hammer: a broad crescent that runs round her on a tilted circle, one full turn in nine ticks, its point on the hammer.
 * Two of them share the work: the one `behind` draws the far half of the circle, the one in front the near half.
 */
const SWEEP = {
  life: 18,
  draw(pen, e) {
    // 0 is in front of her, 90 on our side. The hammer comes from our side, so the angle falls.
    const fade = span(e.t, 9, 18), head = 22 - 39 * Math.min(e.t, 9.4), tail = Math.min(170, 70 + e.t * 26) * (1 - fade), w = 40 * (1 - fade), lo = e.n ? 180 : 0;
    if (w < 1 || tail < 4) return;
    pen.at(e.X, e.Y, -4, e.face, e.size, e.size);
    // The crescent lies between `head` and `head + tail`. Cut it where it changes sides.
    for (let k = -2; k <= 1; k++) {
      const a0 = Math.max(head, lo + k * 360), a1 = Math.min(head + tail, lo + 180 + k * 360);
      if (a1 - a0 < 6) continue;
      const mid = (a0 + a1) / 2, half = (a1 - a0) / 2;
      pen.begin(); pen.crescent(0, 0, 128, mid, half, w, 0.32, 2); pen.edge(2.4 * (w / 40)); pen.fill(e.c[3]);
      pen.begin(); pen.crescent(0, 0, 127, mid, half * 0.96, w * 0.66, 0.32, 1); pen.fill(e.c[2]);
      pen.begin(); pen.crescent(0, 0, 125, mid, half * 0.86, w * 0.26, 0.32); pen.fill(e.c[0]);
    }
  },
};

/** What a duke can do to a knight. */
const HEARTS = {
  life: 46, layer: 'front',
  draw(pen, e) {
    for (let i = 0; i < 3; i++) {
      const t = e.t - i * 8, k = span(t, 0, 30);
      if (k <= 0 || k >= 1) continue;
      const s = (i === 1 ? 1.5 : 1.05) * outBack(Math.min(1, t / 6)) * (1 - inQuad(span(t, 20, 30)));
      if (s < 0.3) continue;
      pen.at(e.X + e.face * (8 + i * 9 + 5 * sin(t * 0.16 + i * 2)), e.Y - 18 - 44 * outQuad(k) - i * 4, e.face * (8 * sin(t * 0.14 + i)), 1, s, s);
      pen.begin(); pen.m(0, 6); pen.q(-9, -1, -5.6, -5.4); pen.q(-2, -7.6, 0, -3); pen.q(2, -7.6, 5.6, -5.4); pen.q(9, -1, 0, 6); pen.z(); pen.edge(1.8 * Math.min(1, s)); pen.fill(i === 1 ? '#F2558A' : '#FF9DB8');
    }
  },
};

export default {
  // ── Blade ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'veyra.dial': (fx, c) => { fx.add(c.at(0, 0, { ...DIAL })); },
  'veyra.sundial': (fx, c) => {
    fx.element('sunArc', c.at(8, -86, { len: 116, size: 1 + 0.14 * c.charge, dur: 28 }));
    fx.burst(c.at(34, -8, { n: 5, shape: 'shard', angle: -62, spread: 60, speed: 12, size: 11, life: 26, gravity: 0.5, floor: true, ink: 1.3 }));
    fx.shake(5 + 3 * c.charge, 0.2, -1);
  },

  'veyra.oath': (fx, c) => {
    fx.element('lightShards', c.at(88, -50, { len: 122, size: 1 + 0.14 * c.charge }));
    // splinters that do not make it: they bounce on the floor
    fx.burst(c.at(104, -44, { n: 6 + Math.round(3 * c.charge), shape: 'shard', angle: -24, spread: 80, speed: 14, size: 12, life: 40, gravity: 0.62, floor: true, ink: 1.4 }));
    fx.element('dustWave', c.at(44, 0, { size: 0.4, colors: 'stone', dur: 26, layer: 'behind' }));
    fx.shake(7 + 3 * c.charge, 1, 0.3);
  },

  'veyra.kneel': (fx, c) => {
    for (let s = -1; s <= 1; s += 2) fx.element('sunPillar', c.at(66 * s, 0, { face: c.face * s, len: 178, size: 0.94 + 0.16 * c.charge, dur: 27, layer: 'behind' }));
    fx.element('groundCrack', c.at(22, 0, { both: true, size: 0.5, dur: 34, layer: 'behind' }));
    fx.shake(7 + 3 * c.charge, 0, 1);
  },

  // ── Hammer ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'veyra.toss': (fx, c) => {
    fx.element('windCone', c.at(0, -112, { angle: -90, len: 120, size: 0.8, dur: 18 }));
    fx.element('dustWave', c.at(0, 0, { both: true, size: 0.32, colors: 'stone', dur: 24, layer: 'behind' }));
    fx.shake(4 + 2 * c.charge, 0, -1);
  },
  'veyra.noon': (fx, c) => {
    fx.add(c.at(-8, -262, { ...NOON, size: 1 + 0.16 * c.charge }));
    fx.burst(c.at(-8, -262, { n: 8 + Math.round(4 * c.charge), shape: 'shard', angle: -90, spread: 360, speed: 13, size: 12, life: 34, gravity: 0.3, r0: 40, ink: 1.4 }));
    fx.shake(6 + 4 * c.charge, 0, -1);
  },

  'veyra.turn': (fx, c) => {
    for (let far = 0; far < 2; far++) fx.add(c.at(0, -66, { ...SWEEP, both: !!far, layer: far ? 'behind' : 'front', follow: c.id, size: 1 + 0.1 * c.charge }));
  },
  'veyra.verdict': (fx, c) => {
    fx.element('lightShards', c.at(92, -68, { angle: -14, len: 104, size: 1 + 0.16 * c.charge, delay: 1 }));
    fx.ring(c.at(96, -68, { r0: 16, r1: 84, width: 20, squash: 1, parts: 5, dur: 15, delay: 1, layer: 'behind' }));
    fx.element('dustWave', c.at(38, 0, { size: 0.42, colors: 'stone', dur: 28, layer: 'behind' }));
    fx.shake(8 + 4 * c.charge, 1, -0.3);
  },

  'veyra.gavel': (fx, c) => {
    fx.element('shockwave', c.at(124, 0, { len: 132, dur: 26, size: 1 + 0.12 * c.charge }));
    fx.element('groundCrack', c.at(122, 0, { both: false, size: 0.8, dur: 38, layer: 'behind' }));
    fx.shake(5 + 4 * c.charge, 0.3, 1);
  },

  // ── Gestures and steps ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** `at` is the foot that needs something to stand on. `hold`: ticks for which she stays on it, `dx`: the middle between two feet. */
  'veyra.stair': (fx, c) => {
    fx.add(c.at(c.args?.dx ?? 0, 0, { ...STEP, life: 24 + (c.args?.hold ?? 0) }));
    fx.burst(c.at(c.args?.dx ?? 0, 10, { n: 4, shape: 'shard', angle: 90, spread: 130, speed: 4, size: 7, life: 18, gravity: 0.3 }));
  },
  /** Back from the dead: her sun rises out of the open hand. `at` is the hand. */
  'veyra.dawn': (fx, c) => {
    fx.add(c.at(5, -30, { ...NOON, size: 0.42 }));
    fx.burst(c.at(5, -30, { n: 5, shape: 'shard', angle: -90, spread: 300, speed: 5, size: 7, life: 24, gravity: 0.16, r0: 14 }));
  },
  'veyra.swoon': (fx, c) => { fx.add(c.at(0, 0, { ...HEARTS })); },
  /** The book shuts in front of everybody. `at` is the hand. */
  'veyra.snap': (fx, c) => { fx.ring(c.at(4, -10, { r0: 8, r1: 34, width: 7, squash: 1, parts: 6, dur: 11, colors: 'paper' })); },
};
