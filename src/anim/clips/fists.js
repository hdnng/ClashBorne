// Twin Fists clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// Boxing. The hips turn first and take the shoulder with them, one fist goes out while the other one comes home to the chin, and the feet do half the
// work: step, pivot, push off. hN and hF bend the gauntlets; a guard is bent, a punch is straight.

/** The ready stance of common.js with the guard up. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2,
  lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, aN: 26, eN: 0.48, hN: -28, aF: -8, eF: 0.76, hF: -30,
};
/** Floating with one fist loaded at the hip and one out in front. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.1, hipTwist: -0.1,
  gN: 110, xN: 0.78, lNr: 28, gF: 62, xF: 0.66, lFr: 14, aN: 84, eN: 0.5, hN: -4, aF: -10, eF: 0.78, hF: -24,
};
/** Fists first, the body stretched out above and behind them. */
const DIVE = {
  hipX: -18, hipY: -30, hip: 98, spine: 14, chest: 6, neck: -8, head: -46, twist: -0.25, hipTwist: -0.2, aN: 82, eN: 1.04, hN: 0, aF: 70, eF: 1.04, hF: 0,
  gN: 232, xN: 0.98, lNr: 48, gF: 212, xF: 0.8, lFr: 44, sx: 1, sy: 1,
};

export default {
  // ── Carrying them ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // A boxer's guard: the far fist leads, the near one stays home under the chin. They circle against each other, one out while the other is in.
  hold: {
    kind: 'hold', frames: 66, sway: 0.4,
    keys: [
      [0, { aN: 26, eN: 0.48, hN: -28, aF: -8, eF: 0.76, hF: -30 }],
      [16, { aN: 33, eN: 0.52, aF: -13, eF: 0.71 }],
      [34, { aN: 29, eN: 0.56, aF: -7, eF: 0.67 }],
      [50, { aN: 21, eN: 0.51, aF: -1, eF: 0.72 }],
    ],
  },
  // On the run they pump like pistons, in the air one is already loaded at the hip.
  holdRun: { kind: 'hold', keys: [[0, { aN: 66, eN: 0.54, hN: -22, aF: 24, eF: 0.62, hF: -26 }]] },
  holdAir: { kind: 'hold', frames: 46, keys: [[0, { aN: 84, eN: 0.5, hN: -4, aF: -10, eF: 0.78, hF: -24 }], [23, { aN: 78, eN: 0.53, aF: -4 }]] },

  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // One, two. The jab opens the door and the cross walks through it; while one fist is out, the other one is at the chin.
  nlight: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // Slips back out of reach, the front shoulder loaded under the chin.
      [0.45, { hipX: -10, hipY: 11, hip: -5, spine: 1, chest: 2, head: 3, twist: 0.5, hipTwist: 0.2, aN: 36, eN: 0.46, hN: -46, aF: 44, eF: 0.44, hF: -50, lFx: 22, lFy: -7, lFr: -16 }, 'out'],
      [0.76, { hipX: -4, hip: 0, twist: 0.35, hipTwist: -0.4, aF: 30, eF: 0.44, lFx: 30, lFy: -5 }, 'io'],
      [1, { hipX: 10, hipY: 9, hip: 7, spine: 6, chest: 4, head: -15, twist: -0.95, hipTwist: -0.6, aN: 32, eN: 0.44, hN: -52, aF: -4, eF: 1.03, hF: 0, lFx: 33, lFy: 0, lFr: 0 }, 'in'],
      // The jab is on its way home while the back hip already turns over.
      [1.25, { hipX: 12, twist: -0.4, hipTwist: 0.2, aF: 2, eF: 0.84, aN: 18, eN: 0.44, lNr: 26 }, 'lin'],
      [1.5, { hipX: 15, hipY: 11, hip: 10, spine: 9, chest: 5, head: -22, twist: 0.8, hipTwist: 0.6, aN: -3, eN: 1.03, hN: 0, aF: -28, eF: 0.68, hF: -50, lNx: -20, lNy: -2, lNr: 52 }, 'in'],
      [2, { hipX: 17, hipY: 12, hip: 11, twist: 1, aN: -4, eN: 1.05, aF: -26, eF: 0.66, lNr: 56 }, 'out'],
      [2.34, { hipX: 15, hipY: 11, twist: 0.94, aN: -1, eN: 1.01, aF: -23, lNx: -20, lNy: 0, lNr: 48, lFx: 33, lFy: 0 }, 'io'],
      [2.68, { hipX: 5, hipY: 8, hip: 5, twist: 0.1, hipTwist: 0.1, aN: 16, eN: 0.6, hN: -24, aF: -14, eF: 0.64, lNr: 12, lFx: 25, lFy: -6, lFr: 6 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },

  // A superman punch: the back knee comes up, then that leg kicks back and throws the fist forward. For a moment he really flies.
  slight: {
    kind: 'attack', trail: 'handN', lag: { head: 0.04 },
    keys: [
      [0, { ...GUARD, y: 0, face: 'effort' }],
      [0.4, { y: 0, hipX: -7, hipY: 14, hip: 4, spine: 8, chest: 4, head: -14, twist: -0.8, hipTwist: -0.4, aN: 158, eN: 0.6, hN: -30, aF: 2, eF: 0.9, hF: -10, lNx: -20, lNy: 0, lNr: 20, lFx: 18, lFy: 0 }, 'out'],
      [0.7, { y: -2, hipX: 4, hipY: 8, hip: 2, spine: 4, chest: 0, head: -6, twist: -1, hipTwist: 0, aN: 172, eN: 0.66, hN: -20, aF: -6, eF: 0.98, gN: 34, xN: 0.5, lNr: 20, lFx: 16, lFr: 20 }, 'io'],
      [1, { y: -15, hipX: 8, hipY: 4, hip: 24, spine: 12, chest: 6, head: -34, twist: 0.6, hipTwist: 0.5, aN: -5, eN: 1.04, hN: 0, aF: 90, eF: 0.62, hF: -30, gN: 150, xN: 0.86, lNr: 50, gF: 112, xF: 0.94, lFr: 46 }, 'in'],
      [1.25, { y: -16, hip: 32, spine: 13, head: -42, twist: 0.9, aN: -3, eN: 1.06, aF: 120, gN: 168, xN: 0.98, gF: 110, xF: 0.9 }, 'out'],
      [1.75, { y: -11, gF: 84, xF: 0.8, lFr: 10 }, 'io'],
      [2, { y: -5, hipX: 10, hipY: 8, hip: 31, spine: 13, chest: 7, head: -42, twist: 1, aN: 0, eN: 1.05, aF: 134, eF: 0.7, gN: 170, xN: 0.99, lNr: 48, lFx: 31, lFy: -6, lFr: -8 }, 'in'],
      // Comes down on the front foot and lets the knee take it.
      [2.14, { y: 0, hipX: 14, hipY: 20, hip: 23, spine: 13, chest: 8, head: -36, aN: 4, eN: 1, lFx: 32, lFy: 0, lFr: 0, gN: 156, xN: 0.84 }, 'out'],
      [2.45, { y: 0, hipX: 12, hipY: 18, hip: 18, twist: 0.92, aN: 8, eN: 0.94, aF: 124, lFx: 32, lFy: 0, lNx: -24, lNy: -5, lNr: 44 }, 'io'],
      [2.75, { hipX: 3, hipY: 9, hip: 6, spine: 6, chest: 4, head: -13, twist: 0, hipTwist: 0, aN: 20, eN: 0.58, hN: -24, aF: 30, eF: 0.6, lNx: -20, lNy: 0, lNr: 8, lFx: 25, lFy: -6, lFr: 6 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },

  // The fist nearly touches the floor, and then the legs, the hips and the back hit all at once.
  dlight: {
    kind: 'attack', trail: 'handN', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, sx: 1, sy: 1, face: 'effort' }],
      [0.48, { hipX: -5, hipY: 25, hip: 18, spine: 14, chest: 8, head: -32, twist: -0.95, hipTwist: -0.5, aN: 122, eN: 0.9, hN: 10, aF: 14, eF: 0.46, hF: -48, lNx: -21, lFx: 20, lFy: 0, sy: 0.96, sx: 1.04 }, 'out'],
      [0.76, { hipX: -2, hipY: 26, hipTwist: 0.1, aN: 112, eN: 0.96, lFx: 25, lFy: -4, lFr: -8 }, 'io'],
      [1, { hipX: 9, hipY: 17, hip: 12, spine: 9, chest: 4, head: -20, twist: 0.1, hipTwist: 0.5, aN: 26, eN: 0.96, hN: -10, aF: 24, lNr: 26, lFx: 29, lFy: 0, lFr: 0, sy: 1, sx: 1 }, 'in'],
      [1.33, { hipX: 12, hipY: 5, hip: 0, spine: 0, chest: -4, head: 2, twist: 0.5, aN: -44, eN: 1.02, hN: -16, aF: 48, eF: 0.5, lNr: 42, lFr: 12, sy: 1.05, sx: 0.96 }, 'lin'],
      [1.67, { hipX: 12, hipY: 0, hip: -6, spine: -5, chest: -9, head: 6, twist: 0.7, aN: -76, eN: 1.05, hN: -14, lNr: 54, lFx: 28, lFr: 30, sy: 1.07, sx: 0.94 }, 'lin'],
      [2, { hipX: 11, hipY: 0, hip: -8, spine: -6, chest: -11, head: 4, twist: 0.75, aN: -92, aF: 66, eF: 0.56 }, 'out'],
      [2.36, { hipX: 10, hipY: 1, hip: -6, chest: -9, twist: 0.68, aN: -88, eN: 1.02, aF: 60, lNx: -21, lNy: 0, lNr: 42, lFx: 28, lFy: 0, lFr: 16, sy: 1, sx: 1 }, 'io'],
      [2.72, { hipX: 3, hipY: 8, hip: 4, spine: 5, chest: 2, head: -8, twist: 0, hipTwist: 0, aN: 4, eN: 0.5, hN: -26, aF: 20, eF: 0.6, lNr: 8, lFx: 23, lFy: -5, lFr: 4 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Both arms go round like a propeller, always opposite each other.
  nair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      [0.5, { spin: -10, hip: 10, spine: 11, chest: 7, head: -18, twist: 0.55, hipTwist: 0.3, aN: 44, eN: 0.78, hN: 0, aF: -136, eF: 0.92, hF: 0, gN: 72, xN: 0.48, lNr: 24, gF: 38, xF: 0.46, lFr: 18 }, 'out'],
      [0.76, { spin: -13, aN: 36, aF: -146 }, 'io'],
      [1, { spin: 6, hip: 8, spine: 6, chest: 4, head: -10, twist: -0.6, hipTwist: -0.2, aN: 196, eN: 1.02, hN: 0, aF: 14, eF: 1.02, hF: 0 }, 'in'],
      [1.25, { spin: 14, twist: -0.1, aN: 270, aF: 88 }, 'lin'],
      [1.5, { spin: 22, twist: 0.5, hipTwist: 0.3, aN: 342, aF: 162, gN: 88, xN: 0.6, gF: 50, xF: 0.56 }, 'lin'],
      [2, { spin: 30, hip: 4, spine: 2, chest: 0, head: -4, twist: 0.6, aN: 452, eN: 1, aF: 274, eF: 1, gN: 118, xN: 0.88, lNr: 40, gF: 64, xF: 0.72 }, 'out'],
      [2.35, { spin: 20, twist: 0.4, aN: 474, eN: 0.94, aF: 300, eF: 0.94 }, 'io'],
      [3, { ...FLOAT, spin: 0, aN: 444, aF: 350 }, 'io'],
    ],
  },

  // An overhand with the front hand: wound up behind his back, over the top, and down on them with everything he has.
  sair: {
    kind: 'attack', trail: 'handF', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.5, { hip: -4, spine: 0, chest: 0, head: 4, twist: 1, hipTwist: 0.6, aN: 14, eN: 0.5, hN: -40, aF: 172, eF: 0.94, hF: 0, gN: 74, xN: 0.5, lNr: 24, gF: 44, xF: 0.5, lFr: 12 }, 'out'],
      [0.74, { hip: -6, hipTwist: -0.1, twist: 1, aF: 182, eF: 0.98 }, 'io'],
      [0.88, { hip: 4, spine: 4, twist: 0.4, hipTwist: -0.5, aF: 256, eF: 0.96 }, 'in'],
      [1, { hipX: 4, hip: 17, spine: 9, chest: 5, head: -22, twist: -0.5, hipTwist: -0.6, aN: 92, eN: 0.5, hN: -10, aF: 344, eF: 1.04, gN: 136, xN: 0.86, lNr: 46, gF: 40, xF: 0.48, lFr: 14 }, 'lin'],
      [1.33, { hipX: 6, hip: 25, spine: 12, chest: 7, head: -30, twist: -0.85, aN: 130, eN: 0.62, aF: 370, eF: 1.06, gN: 156, xN: 0.97, gF: 52, xF: 0.42 }, 'lin'],
      [2, { hip: 30, spine: 13, chest: 8, head: -34, twist: -1, aN: 152, eN: 0.76, aF: 396, eF: 1.02, gN: 164, xN: 0.98, gF: 60 }, 'out'],
      [2.36, { hip: 26, twist: -0.92, aN: 146, aF: 391, eF: 0.98, gN: 158, gF: 60, xF: 0.46 }, 'io'],
      [3, { ...FLOAT, aF: 350 }, 'io'],
    ],
  },

  // Bent over the dough: right, left.
  dair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.5, { hipY: -4, hip: 22, spine: 14, chest: 8, head: -16, twist: -0.95, hipTwist: -0.4, aN: -128, eN: 0.76, hN: 10, aF: 66, eF: 0.56, hF: -30, gN: 128, xN: 0.56, lNr: 40, gF: 100, xF: 0.5, lFr: 32 }, 'out'],
      [0.78, { hip: 24, hipTwist: 0.1, aN: -136 }, 'io'],
      [1, { hipY: 2, hip: 40, spine: 18, chest: 11, head: -22, twist: 0.6, hipTwist: 0.4, aN: 84, eN: 1.04, hN: 0, aF: 210, eF: 0.62, hF: 10, gN: 152, xN: 0.66, gF: 126, xF: 0.6 }, 'in'],
      [1.25, { twist: 0.3, aN: 90, eN: 0.8, aF: 196 }, 'lin'],
      [1.5, { hipY: 4, hip: 44, spine: 20, twist: -0.8, hipTwist: -0.4, aN: 214, eN: 0.62, aF: 88, eF: 1.05, hF: 0, gN: 158, xN: 0.72 }, 'in'],
      [2, { hip: 45, twist: -0.95, aN: 222, eN: 0.7, aF: 92, eF: 1.04 }, 'out'],
      [2.4, { hip: 40, twist: -0.85, aN: 216, aF: 88, gN: 152 }, 'io'],
      [3, { ...FLOAT, aN: 84 }, 'io'],
    ],
  },

  // Up, up, up: right, left, right, and the legs kick along.
  recovery: {
    kind: 'attack', lag: { head: 0.03 },
    keys: [
      [0, { ...FLOAT, sx: 1, sy: 1, face: 'effort' }],
      [0.5, { hipY: 4, hip: 14, spine: 14, chest: 9, head: -24, twist: -0.3, hipTwist: -0.3, aN: 74, eN: 0.46, hN: -60, aF: 40, eF: 0.46, hF: -60, gN: 64, xN: 0.42, lNr: 20, gF: 38, xF: 0.42, lFr: 14 }, 'out'],
      [0.84, { hipY: 6, hip: 17, spine: 16, twist: -0.2, sy: 0.92, sx: 1.08 }, 'io'],
      [1, { hipY: 0, hip: 0, spine: -2, chest: -4, head: 0, twist: -0.7, hipTwist: -0.2, aN: -88, eN: 1.05, hN: 0, aF: 30, eF: 0.46, hF: -50, gN: 98, xN: 0.98, lNr: 50, gF: 30, xF: 0.48, lFr: 20, sy: 1.07, sx: 0.95 }, 'in'],
      [1.22, { aN: -70, eN: 0.8, sy: 1, sx: 1 }, 'lin'],
      [1.34, { hip: -2, twist: 0.35, hipTwist: 0.3, aN: 34, eN: 0.46, hN: -50, aF: -84, eF: 1.05, hF: 0, gN: 40, xN: 0.5, lNr: 24, gF: 94, xF: 0.98, lFr: 50, sy: 1.05, sx: 0.96 }, 'in'],
      [1.55, { aF: -66, eF: 0.8, sy: 1, sx: 1 }, 'lin'],
      [1.67, { hip: -3, spine: -4, chest: -7, head: 4, twist: -0.85, hipTwist: -0.3, aN: -90, eN: 1.06, hN: 0, aF: 50, eF: 0.5, hF: -40, gN: 99, xN: 1, lNr: 54, gF: 36, xF: 0.5, lFr: 26, sy: 1.09, sx: 0.93 }, 'in'],
      [2, { hip: -5, twist: -0.9, aN: -92, aF: 70, eF: 0.56, gN: 101, gF: 44, sy: 1.04, sx: 0.97 }, 'out'],
      [2.36, { hip: -2, twist: -0.8, aN: -88, eN: 1.02, aF: 64, gF: 50, xF: 0.56, sy: 1, sx: 1 }, 'io'],
      [3, FLOAT, 'io'],
    ],
  },

  gpound: {
    kind: 'attack', lag: { head: 0.03 },
    keys: [
      [0, { ...FLOAT, y: 0, sx: 1, sy: 1, face: 'effort' }],
      // Both fists up over the head, knees after them.
      [0.5, { y: -8, hipX: 0, hip: -8, spine: -8, chest: -8, head: 14, twist: -0.4, hipTwist: -0.2, aN: -112, eN: 0.96, hN: 0, aF: -92, eF: 0.96, hF: 0, gN: 84, xN: 0.5, lNr: 24, gF: 52, xF: 0.46, lFr: 16 }, 'out'],
      [0.8, { y: -11, hip: -12, aN: -118, aF: -98, gN: 92 }, 'io'],
      [1, { ...DIVE, y: 0, aN: 62, aF: 52 }, 'in'],
      [1.04, DIVE, 'out'],
      [1.98, { ...DIVE, gN: 228, gF: 208 }, 'lin'],
      // The fists stop, the rest of him arrives.
      [2, { y: 0, hipX: 2, hipY: 14, hip: 52, spine: 18, chest: 9, head: -40, aN: 76, eN: 0.84, aF: 66, eF: 0.84, lNx: -34, lNy: -14, lNr: 50, lFx: -8, lFy: -8, lFr: 30 }, 'lin'],
      [2.14, { hipX: -2, hipY: 27, hip: 30, spine: 22, chest: 12, head: -38, aN: 66, eN: 0.78, aF: 50, eF: 0.8, lNx: -27, lNy: 0, lNr: 26, lFx: 20, lFy: 0, lFr: 0, sy: 0.95, sx: 1.04 }, 'out'],
      [2.45, { hipX: -2, hipY: 25, hip: 27, aN: 64, aF: 48, lNx: -27, lNy: 0, lFx: 20, lFy: 0, sy: 1, sx: 1 }, 'io'],
      [2.75, { hipX: -2, hipY: 12, hip: 9, spine: 9, chest: 6, head: -18, twist: -0.2, aN: 46, eN: 0.6, hN: -20, aF: 14, eF: 0.66, hF: -20, lNr: 6, lNx: -22, lNy: -4 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },
};
