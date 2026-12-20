// Brannoc's own effects: fire, sparks, steam and broken floors. Names start with his id; clips call them with `fx` events. How to compose:
// docs/FX_GUIDE.md. Owner: D.
//
// One idea per signature:
//   Bellows Burst   the furnace door flies open: a pillar of fire out of his chest, straight up
//   Anvil Express   a bow wave of fire in front of the shoulder, sparks where Marta drags over the floor, a rising half moon when she swings
//   Quench          two jets of steam out of either end of the hammer
//   Rivet Rain      every punch shoots a rivet, and they all come down again
//   Piston Line     a flame along the rod, a ring where the elbow was
//   Tremor Clap     the floor breaks open to both sides
import { fireColumn } from '../elements/fire.js';
import { FRONT, SPARK } from '../particles.js';
import { outBack, span } from '../pen.js';

/** The pillar of fire as it is, but all of it behind him: he stands in front of his own fire, and his face stays in sight. */
const PILLAR = { ...fireColumn, layer: 'behind', draw(pen, e) { e.back = false; fireColumn.draw(pen, e); } };

/** A locomotive pushes the air before it: three sickles of fire around the leading shoulder. It rides along with him. */
const BOW_WAVE = {
  life: 15, layer: 'front',
  draw(pen, e) {
    const up = outBack(span(e.t, 0, 4)), gone = span(e.t, 10, 15), w = (1 - gone) * up;
    if (w <= 0.02) return;
    pen.at(e.X, e.Y, -8, e.face, e.size * (0.8 + 0.2 * up), e.size);
    for (let pass = 0; pass < 3; pass++) {
      pen.begin();
      for (let i = 0; i < 3; i++) pen.crescent(-26 - i * 15, 0, 62 + i * 3 + 2 * Math.sin(e.t * 1.7 + i), 6 * Math.sin(e.t * 0.9 + i * 2), 62 - i * 9, (26 - i * 6) * w * CUT[pass]);
      if (!pass) pen.edge(2.6 * w); pen.fill(e.c[RAMP[pass]]);
    }
  },
};
const CUT = [1, 0.62, 0.28], RAMP = [3, 2, 0];
/** Sparks that fly off Marta's head while she is dragged along. They go straight into the pool: this runs on every tick and may not allocate. */
const DRAG = {
  life: 11, layer: 'behind',
  update(e, fx) {
    const view = fx.views?.[e.owner];
    if (!view) return;
    const p = view.point('weaponTip', 1, SPOT), y = Math.min(p.y + 14, e.y - 2);
    for (let j = 0, n = fx.many(3); j < n; j++) {
      const i = fx.parts.add(FRONT, SPARK, p.x, y, -e.face * fx.range(4, 10), -fx.range(0.5, 5), fx.range(3, 5.6), fx.range(11, 18), e.c[1 + (j & 1)]);
      fx.parts.grav[i] = 0.3; fx.parts.drag[i] = 0.93; fx.parts.floor[i] = e.y;
    }
  },
  draw() {},
};
const SPOT = { x: 0.5, y: 0.5 };

export default {
  // ── Warhammer ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Marta lands on her head beside him. */
  'brannoc.plant': (fx, c) => {
    fx.element('dustWave', c.at(-50, 0, { both: true, size: 0.34, colors: 'stone', layer: 'behind' }));
    fx.shake(3, 0, 1);
  },
  'brannoc.bellows': (fx, c) => {
    fx.add(c.at(8, -58, { ...PILLAR, len: 186, size: 1 + 0.14 * c.charge, dur: 28 }));
    fx.element('fireJet', c.at(12, -70, { angle: -74, size: 0.78, len: 130, dur: 17 }));
    fx.ring(c.at(6, -66, { r0: 18, r1: 104, width: 22, squash: 1, parts: 6, dur: 14, layer: 'behind' }));
    fx.shake(8 + 3 * c.charge, 0, -1);
  },

  'brannoc.express': (fx, c) => {
    fx.add(c.at(70, -52, { ...BOW_WAVE, follow: c.id, size: 0.9 + 0.15 * c.charge }));
    fx.add(c.at(0, 0, { ...DRAG, colors: 'fire' }));
    fx.element('dustWave', c.at(-20, 0, { face: -c.face, size: 0.5, colors: 'stone', layer: 'behind' }));
    fx.shake(5 + 2 * c.charge, 1, 0);
  },
  'brannoc.upswing': (fx, c) => {
    fx.element('sunArc', c.at(24, -80, { len: 112, angle: -14, size: 1 + 0.1 * c.charge, follow: c.id, dur: 18 }));
    fx.burst(c.at(96, -16, { n: 8, shape: 'rock', angle: -56, spread: 44, speed: 14, size: 7, life: 30, gravity: 0.55, floor: true, ink: 1.3, colors: 'stone' }));
    fx.shake(8 + 3 * c.charge, 1, -0.8);
  },

  'brannoc.quench': (fx, c) => {
    const jet = { angle: -12, len: 98, size: 1.06 + 0.14 * c.charge, dur: 30, colors: 'steam' };
    fx.element('steamJet', c.at(82, -22, jet));
    fx.element('steamJet', c.at(-40, -22, { ...jet, face: -c.face }));
    fx.element('groundCrack', c.at(24, 0, { both: true, size: 0.5 }));
    fx.shake(9 + 3 * c.charge, 0, 1);
  },

  // ── Twin Fists ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** One punch, one rivet. `at` is the fist. */
  'brannoc.rivet': (fx, c) => {
    fx.element('fireJet', c.at(2, -18, { angle: -90, size: 0.42, len: 130, dur: 8 }));
    fx.burst(c.at(2, -30, { n: 3, shape: 'rock', angle: -90, spread: 34, speed: 13, size: 5, life: 46, gravity: 0.5, floor: true, ink: 1.2, colors: 'metal' }));
    fx.shake(3, 0, -1);
  },
  'brannoc.ceiling': (fx, c) => {
    fx.element('fireJet', c.at(0, -20, { angle: -90, size: 1 + 0.15 * c.charge, len: 150, dur: 20 }));
    fx.ring(c.at(0, -24, { r0: 12, r1: 92, width: 20, squash: 0.5, parts: 6, dur: 15 }));
    fx.burst(c.at(0, -30, { n: 9, shape: 'rock', angle: -90, spread: 90, speed: 15, size: 5.4, life: 56, gravity: 0.5, floor: true, ink: 1.2, colors: 'metal' }));
    fx.shake(8 + 3 * c.charge, 0, -1);
  },

  /** `at` is the fist that has just lost its gauntlet. */
  'brannoc.piston': (fx, c) => {
    fx.element('fireJet', c.at(0, 2, { len: 132, size: 0.94 + 0.12 * c.charge, dur: 17, layer: 'behind' }));
    fx.ring(c.at(-34, 2, { r0: 14, r1: 70, width: 17, squash: 1, parts: 5, dur: 13, layer: 'behind' }));
    fx.burst(c.at(-118, 4, { n: 4, shape: 'puff', angle: 186, spread: 40, speed: 7, size: 12, life: 24, gravity: -0.04, colors: 'steam', ink: 1.2, layer: 'behind' }));
    fx.shake(7 + 3 * c.charge, 1, 0);
  },

  'brannoc.tremor': (fx, c) => {
    const size = 0.94 + 0.12 * c.charge, crack = { both: false, len: 118, size };
    fx.element('groundCrack', c.at(50, 0, crack));
    fx.element('groundCrack', c.at(-50, 0, { ...crack, face: -c.face }));
    fx.element('dustWave', c.at(0, 0, { both: true, size: 0.62, colors: 'stone', layer: 'behind' }));
    fx.shake(10 + 3 * c.charge, 0, 1);
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Something went down the wrong way: one gulp of flame out of the grate. */
  'brannoc.hiccup': (fx, c) => {
    fx.element('fireJet', c.at(8, -66, { angle: -18, size: 0.34, len: 130, dur: 13 }));
    fx.burst(c.at(14, -66, { n: 5, shape: 'spark', angle: -50, spread: 80, speed: 6, size: 5, life: 24, gravity: 0.14 }));
  },
  /** Fat drips into the fire. `at` is his chest. */
  'brannoc.sizzle': (fx, c) => {
    fx.burst(c.at(30, -16, { n: 4, shape: 'puff', angle: -66, spread: 40, speed: 3, size: 8, life: 30, gravity: -0.06, colors: 'steam', ink: 1.2, layer: 'behind' }));
    fx.burst(c.at(8, -6, { n: 6, shape: 'spark', angle: -90, spread: 110, speed: 5, size: 3.4, life: 18, gravity: 0.2 }));
  },
  /** The stool arrives. */
  'brannoc.seat': (fx, c) => { fx.element('dustWave', c.at(0, 0, { both: true, size: 0.42, colors: 'stone', layer: 'behind' })); },
  /** He laughs so hard that his beard throws sparks. `at` is his head. */
  'brannoc.beardspark': (fx, c) => {
    fx.burst(c.at(2, 20, { n: 9, shape: 'spark', angle: -90, spread: 170, speed: 13, size: 6.4, life: 30, gravity: 0.3 }));
  },
  /** He blows into his own chest. */
  'brannoc.puff': (fx, c) => {
    fx.burst(c.at(34, 6, { n: 3, shape: 'puff', angle: -10, spread: 50, speed: 4, size: 8, life: 24, gravity: -0.05, colors: 'steam', ink: 1.2, layer: 'behind' }));
    fx.burst(c.at(10, 0, { n: 5, shape: 'spark', angle: -60, spread: 70, speed: 4, size: 4, life: 26, gravity: 0.05 }));
  },
  /** What is left of a fire. */
  'brannoc.sigh': (fx, c) => { fx.burst(c.at(14, -46, { n: 4, shape: 'puff', angle: -85, spread: 30, speed: 3.4, size: 11, life: 46, gravity: -0.08, colors: 'stone', ink: 1.3, layer: 'behind' })); },
  /** Two furnaces say hello. */
  'brannoc.clang': (fx, c) => {
    fx.ring(c.at(14, 0, { r0: 6, r1: 46, width: 9, squash: 1, parts: 6, dur: 12 }));
    fx.burst(c.at(14, 0, { n: 9, shape: 'spark', angle: -90, spread: 170, speed: 9, size: 4.4, life: 20, gravity: 0.3 }));
  },
  /** Knuckles on iron, and nobody at home. */
  'brannoc.knock': (fx, c) => {
    fx.burst(c.at(8, -6, { n: 5, shape: 'spark', angle: -60, spread: 130, speed: 7, size: 3.6, life: 14, gravity: 0.3 }));
    fx.burst(c.at(8, -14, { n: 2, shape: 'puff', angle: -90, spread: 30, speed: 2, size: 7, life: 30, gravity: -0.05, colors: 'stone', ink: 1.2 }));
  },
  /** Everything catches at once. */
  'brannoc.ignite': (fx, c) => {
    fx.element('fireJet', c.at(6, -4, { angle: -58, size: 0.85, len: 170, dur: 22, layer: 'behind' }));
    fx.ring(c.at(2, -6, { r0: 16, r1: 112, width: 18, squash: 1, parts: 6, dur: 16, layer: 'behind' }));
    fx.burst(c.at(4, -8, { n: 12, shape: 'spark', angle: -80, spread: 150, speed: 12, size: 6, life: 38, gravity: 0.2 }));
    fx.shake(5, 0, -1);
  },
  /** The furnace pushes: a short blast under his boots. */
  'brannoc.lift': (fx, c) => {
    fx.element('fireJet', c.at(0, -18, { angle: 90, size: 0.62, len: 130, dur: 16 }));
    fx.ring(c.at(0, 2, { r0: 12, r1: 74, width: 14, squash: 0.3, parts: 5, dur: 14, layer: 'behind' }));
  },
};
