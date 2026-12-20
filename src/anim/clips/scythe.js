// Chain scythe clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// The hand leads and the crescent follows two to four ticks later: while the arm is already in front, the chain still hangs behind. It is longest at the
// crack, when the hand has stopped, and then everything comes back home. cL and cA say where the crescent is, seen from the ring of the handle.

/** The ready stance of common.js with the chain through the far hand. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2, lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0,
  aN: 106, eN: 0.56, w: -16, wZ: 1, aF: -10, eF: 0.84, wO: 1, cL: 36, cA: -14.5, cR: 119, handF: 'grip',
};

/** Floating with the crescent cocked behind the shoulder. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.3, hipTwist: -0.1, gN: 110, xN: 0.78, lNr: 28, gF: 62, xF: 0.66, lFr: 14,
  aN: 222, eN: 0.8, bN: 1, w: 196, wZ: -3, aF: 6, eF: 0.84, wO: 0, cL: 26, cA: 172, cR: -30, handF: 'open',
};

/** Rolled up into a wheel, the crescent at the rim. */
const CURL = {
  hipY: 3, hip: 30, spine: 26, chest: 18, neck: 8, head: 6, twist: 0, hipTwist: 0, aF: 70, eF: 0.84, gN: 48, xN: 0.42, lNr: 24, gF: 28, xF: 0.4, lFr: 18,
};

export default {
  // ── Carrying it ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // The chain runs through the far hand, and below it the crescent swings like a pendulum. On the run it flies behind, in the air it is already
  // cocked over the shoulder. wZ -3: on the way from front to back it passes behind the head.
  hold: {
    kind: 'hold', frames: 108, sway: 0.2,
    keys: [
      [0, { aN: 106, eN: 0.56, w: -16, aF: -10, eF: 0.84, wO: 1, cL: 36, cA: -14.5, cR: 119, handN: 'grip', handF: 'grip' }],
      [54, { aN: 110, w: -12, aF: -6, eF: 0.83, cL: 47, cA: -8.6, cR: 84 }],
    ],
  },
  holdRun: { kind: 'hold', frames: 24, keys: [[0, { aN: 174, eN: 0.88, w: 176, wZ: -3, aF: 30, eF: 0.6, wO: 0, cL: 32, cA: 172, cR: 4, handN: 'grip', handF: 'fist' }], [12, { aN: 178, w: 182, cA: 188, cR: -8 }]] },
  holdAir: { kind: 'hold', frames: 44, keys: [[0, { aN: 222, eN: 0.8, w: 196, wZ: -3, aF: 6, eF: 0.84, wO: 0, cL: 26, cA: 172, cR: -30, handN: 'grip', handF: 'open' }], [22, { aN: 214, w: 188, aF: 12, cA: 184, cR: -44 }]] },

  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nlight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // Lets go of the chain and draws the crescent back past the hip.
      [0.3, { aN: 129, eN: 0.1, w: 28, cL: 19, cA: 28, cR: 42, wO: 0, aF: -1, eF: 0.89, handF: 'open' }, 'in'],
      [0.6, { hipX: -11, hipY: 10, hip: -6, spine: -5, chest: -5, head: 10, twist: -1, hipTwist: -0.6, aN: 203, eN: 0.31, w: 164, cL: 29, cA: 164, cR: 1, aF: -2, eF: 0.9, lFx: 15, lFy: 0 }, 'out'],
      [0.8, { hipX: -7, hipY: 11, twist: -0.92, hipTwist: 0.1, aN: 197, eN: 0.32, w: 171, cL: 52, cA: 172, cR: 8, lFx: 28, lFy: -8, lFr: -16 }, 'io'],
      // The hand is in front already, the crescent still has to pass the belly: a flat circle, seen from the side.
      [0.9, { hipX: 4, hip: 4, spine: 3, chest: 0, head: -5, twist: -0.2, hipTwist: 0.4, aN: 355, eN: 0.48, w: 159, cL: 70, cA: 160, cR: -5, lFx: 38, lFy: -3 }, 'lin'],
      [1, { hipX: 11, hipY: 13, hip: 11, spine: 8, chest: 4, head: -18, twist: 0.4, aN: 346, eN: 0.8, w: 126, cL: 22, cA: 126, cR: -56, aF: 147, eF: 0.53, lNr: 36, lFx: 39, lFy: 0, lFr: 0 }, 'lin'],
      [1.2, { hipX: 15, hipY: 14, hip: 13, spine: 10, chest: 5, head: -22, twist: 0.7, aN: 342, eN: 0.97, w: 37, cL: 15, cA: 37, cR: -27, aF: 171, eF: 0.86 }, 'lin'],
      // Crack: the hand has stopped, the chain has not.
      [1.4, { aN: 340, eN: 0.93, w: 5, cL: 37, cA: 4, cR: -12, lNr: 44 }, 'out'],
      [1.6, { aN: 340, eN: 0.83, w: -10, cL: 43, cA: -9, cR: -47 }, 'lin'],
      [2, { hipX: 14, aN: 342, eN: 0.72, w: -38, cL: 36, cA: -39, cR: -73, aF: 176, eF: 0.86 }, 'lin'],
      // ... and home, onto the handle.
      [2.2, { aN: 339, eN: 0.64, w: -57, cL: 26, cA: -57, cR: -93 }, 'lin'],
      [2.36, { hipX: 12, hipY: 13, twist: 0.5, aN: 334, eN: 0.51, w: -46, cL: 0, cA: -50, cR: -56, aF: 169, eF: 0.66, lNr: 36, lFx: 39, lFy: 0 }, 'out'],
      [2.56, { hipX: 10, aN: 354, eN: 0.5, w: -38, cL: 0, cA: -40, cR: 0, lFx: 39, lFy: 0 }, 'io'],
      [2.78, { hipX: 3, hipY: 8, hip: 4, spine: 5, chest: 3, head: -11, twist: -0.2, hipTwist: 0, aN: 453, eN: 0.38, w: -24, cL: 4, cA: -24, cR: 20, aF: -8, eF: 0.68, lNr: 8, lFx: 27, lFy: -8, lFr: 6 }, 'io'],
      [2.86, { wO: 1, handF: 'grip' }, 'hold'],
      [3, { ...GUARD, aN: 466 }, 'io'],
    ],
  },

  slight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.25, { aN: -36, eN: 0.27, w: 51, cL: 23, cA: 52, cR: 28, wO: 0, aF: -7, eF: 0.96, handF: 'open' }, 'in'],
      // An angler: everything goes back, only the free hand stays on the target.
      [0.58, { hipX: -13, hipY: 12, hip: -12, spine: -7, chest: -7, head: 17, twist: -1, hipTwist: -0.6, aN: -94, eN: 0.81, w: 146, cL: 35, cA: 146, cR: -26, aF: -21, eF: 0.99, lNx: -20, lFx: 15, lFy: 0, lFr: -8 }, 'out'],
      [0.78, { hipX: -10, hipTwist: 0.05, twist: -1, aN: -106, eN: 0.83, w: 167, cL: 47, cA: 167, cR: -2, lNr: 8, lFx: 30, lFy: -9, lFr: -18 }, 'io'],
      [0.92, { hipX: 4, hipY: 12, hip: 4, spine: 3, chest: 1, head: -6, twist: -0.1, hipTwist: 0.45, aN: -78, eN: 1.03, w: 203, cL: 68, cA: 203, cR: 12, lFx: 34, lFy: -4, lFr: -8 }, 'lin'],
      [1, { hipX: 10, hipY: 13, hip: 11, spine: 8, chest: 5, head: -18, twist: 0.4, aN: -55, eN: 0.97, w: 259, cL: 62, cA: 259, cR: 26, aF: 146, eF: 0.43, lNx: -20, lNr: 34, lFx: 35, lFy: 0, lFr: 0 }, 'lin'],
      // Out it goes, as far as the chain allows ...
      [1.17, { hipX: 14, hipY: 15, hip: 15, spine: 11, chest: 7, head: -25, twist: 0.7, aN: -34, eN: 0.9, w: 312, cL: 74, cA: 312, cR: 13, aF: 156, eF: 0.77, lNr: 44 }, 'lin'],
      [1.33, { aN: -15, eN: 0.89, cL: 89, cA: 360, cR: 6, w: 362 }, 'lin'],
      // ... both hands on it, and home with whatever has bitten.
      [1.5, { hipX: 10, hipY: 15, hip: 9, spine: 7, chest: 4, head: -14, twist: 0.5, hipTwist: 0.2, aN: -7, eN: 0.72, cL: 96, cA: 367, cR: -5, w: 366, aF: 14, eF: 0.73, handF: 'grip' }, 'in'],
      [1.75, { hipX: -2, hipY: 14, hip: -5, spine: -3, chest: -3, head: 4, twist: -0.4, hipTwist: -0.3, aN: 12, eN: 0.59, cL: 100, cA: 366, cR: -10, w: 365, aF: 22, eF: 0.64, lNr: 10 }, 'lin'],
      [2, { hipX: -9, hipY: 19, hip: -14, spine: -8, chest: -7, head: 17, twist: -0.85, hipTwist: -0.5, aN: 7, eN: 0.19, cL: 93, cA: 363, cR: -11, w: 363, aF: 26, eF: 0.49, lNr: 0, lFr: -12 }, 'out'],
      [2.16, { hipX: -10, hipY: 20, aN: 8, eN: 0.1, w: 366, cL: 80, cA: 366, cR: 6, aF: 34, eF: 0.42, lFx: 35, lFy: 0, lFr: -14 }, 'out'],
      [2.45, { hipX: -9, hipY: 17, hip: -11, aN: 139, eN: 0.1, w: 370, cL: 75, cA: 370, cR: 50, aF: 31, eF: 0.45, lFx: 35, lFy: 0, lFr: -8 }, 'io'],
      [2.74, { hipX: -4, hipY: 8, hip: -2, spine: 1, chest: 0, head: 0, twist: -0.5, hipTwist: -0.3, aN: 104, eN: 0.41, w: 358, cL: 47, cA: 358, cR: 82, aF: 1, eF: 0.7, lFx: 27, lFy: -7, lFr: 0 }, 'io'],
      [2.84, { wO: 1 }, 'hold'],
      [3, { ...GUARD, w: 344, cA: 345.5 }, 'io'],
    ],
  },

  dlight: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // Drops the crescent in front of the toes and takes a run-up with the leg.
      [0.3, { aN: 188, eN: 0.59, w: 31, cL: 31, cA: 31, cR: 55, wO: 0, aF: 9, eF: 0.54, handF: 'open' }, 'in'],
      [0.6, { hipX: 8, hipY: 9, hip: 14, spine: 11, chest: 5, head: -8, twist: 0.35, hipTwist: -0.6, aN: 361, eN: 0.44, w: 97, cL: 16, cA: 98, cR: -4, aF: -166, eF: 0.63, gN: 146, xN: 0.9, lNr: 30, lFx: 12, lFy: 0 }, 'out'],
      [0.82, { hipX: 10, hip: 16, hipTwist: -0.45, aN: 365, eN: 0.59, w: 101, cL: 19, cA: 100, cR: -6, gN: 152, xN: 0.86, lNr: 34, lFx: 12, lFy: 0, lFr: 6 }, 'io'],
      [0.95, { hipY: 5, gN: 96, xN: 0.74, w: 85, cL: 32, cA: 85, cR: 3 }, 'in'],
      // The instep takes it, the chain turns the kick into a circle, and the moon is up.
      [1, { hipX: 8, hipY: 5, hip: -4, spine: 3, chest: 3, head: -4, twist: -0.1, hipTwist: 0.35, aN: 345, eN: 0.73, w: 53, cL: 49, cA: 53, cR: -5, aF: -172, eF: 0.85, gN: 56, xN: 0.97, lNr: 34, lFr: 8 }, 'lin'],
      [1.2, { hipX: 6, hipY: 3, hip: -12, spine: -3, chest: 0, head: 8, twist: -0.35, hipTwist: 0.6, aN: 333, eN: 0.95, w: 29, cL: 65, cA: 29, cR: -21, gN: 10, xN: 1 }, 'lin'],
      [1.4, { hip: -18, spine: -7, chest: -4, head: 14, twist: -0.55, aN: 318, eN: 1.06, w: -8, cL: 80, cA: -8, cR: -34, gN: -24 }, 'lin'],
      [1.6, { hip: -21, aN: 312, eN: 1.06, w: -42, cL: 83, cA: -42, cR: -42, gN: -40 }, 'lin'],
      [1.8, { aN: 307, eN: 1.04, w: -71, cL: 75, cA: -71, cR: -41, gN: -46, lFr: 14 }, 'lin'],
      [2, { hipX: 3, hipY: 2.5, hip: -22, spine: -8, chest: -5, head: 12, twist: -0.6, aN: 303, eN: 1.06, w: -97, cL: 59, cA: -97, cR: -49, aF: -187, eF: 0.74, gN: -48, xN: 1, lNr: 38, lFx: 12, lFr: 14 }, 'out'],
      // It falls back onto the handle.
      [2.22, { hip: -19, aN: 296, eN: 1.06, w: -117, cL: 33, cA: -117, cR: -59, gN: -36, lFr: 8 }, 'io'],
      [2.38, { hipX: 3, hip: -10, spine: -3, chest: -2, head: 4, aN: 293, eN: 1.06, w: -96, cL: 0, cA: -100, cR: -40, gN: 8, xN: 0.84 }, 'in'],
      [2.5, { hipX: 4, hipY: 6, hip: -2, spine: 1, chest: 0, head: -4, twist: -0.5, hipTwist: 0, aN: 292, eN: 0.97, w: -88, cL: 0, cA: -90, cR: 0, aF: -249, eF: 0.27, gN: 72, xN: 0.8, lNr: 20, lFx: 12, lFy: 0, lFr: 0 }, 'io'],
      [2.66, { lNx: 0, lNy: -10, lNr: 6 }, 'io'],
      [2.84, { hipX: 0, hipY: 7, aN: 407, eN: 0.37, w: -30, cL: 4, cA: -34, cR: 20, aF: -367, eF: 0.7, lFx: 15, lFy: -4 }, 'io'],
      [2.88, { wO: 1, handF: 'grip' }, 'hold'],
      [3, { ...GUARD, aN: 466, aF: -370 }, 'io'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Winds himself up, back to the viewer, the crescent held back behind him.
      [0.6, { hipY: 2, hip: 6, spine: 6, chest: 4, head: -14, twist: 1, hipTwist: 0.7, aN: 174, eN: 0.91, w: 192, cL: 34, cA: 192, cR: -14, wZ: -2, aF: -64, eF: 0.82, gN: 92, xN: 0.62, gF: 60, xF: 0.5 }, 'out'],
      [0.8, { twist: 1, hipTwist: 0.2, aN: 178, eN: 0.71, w: 190, cL: 54, cA: 190, cR: -4 }, 'io'],
      [0.9, { hipY: -1, hip: 8, twist: 0.6, hipTwist: -0.3, aN: 61, eN: 0.3, w: 231, cL: 23, cA: 232, cR: 98, wZ: -2 }, 'in'],
      // A pirouette inside a ring: right, past the viewer, left, around the back and right again. The hand is always a quarter turn ahead.
      [1, { hipX: -2, hipY: -3, hip: -9, spine: -4, chest: -3, head: 8, twist: 0, hipTwist: -0.65, aN: 41, eN: 0.85, w: 344, cL: 52, cA: 345, cR: 10, wZ: 1, aF: -77, eF: 0.88, gN: 94, xN: 0.98, lNr: 50, gF: 58, xF: 0.5, lFr: 40 }, 'lin'],
      [1.167, { twist: -0.75, hipTwist: -0.6, aN: 81, eN: 0.64, w: 375, cL: 41, cA: 375, cR: 45 }, 'lin'],
      [1.333, { hipX: 0, hip: 2, spine: 0, head: 0, twist: -1, hipTwist: 0, aN: 124, eN: 0.61, w: 489, cL: 13, cA: 489, cR: -9 }, 'lin'],
      [1.5, { hipX: 3, hip: 11, spine: 3, head: -10, twist: -0.3, hipTwist: 0.6, aN: 151, eN: 0.5, w: 533, cL: 62, cA: 532, cR: 8, wZ: 1 }, 'lin'],
      [1.6, { wZ: -1 }, 'lin'],
      [1.667, { twist: 0.7, hipTwist: 0.65, aN: 136, eN: 0.24, w: 557, cL: 54, cA: 557, cR: 33 }, 'lin'],
      [1.833, { hipX: 0, hip: 2, spine: 0, head: 0, twist: 1, hipTwist: 0.2, aN: 67, eN: 0.51, w: 640, cL: 20, cA: 640, cR: 30 }, 'lin'],
      [1.9, { wZ: -1 }, 'lin'],
      [2, { hipX: -2, hip: -8, spine: -3, head: 7, twist: 0.3, hipTwist: -0.4, aN: 57, eN: 0.73, w: 704, cL: 56, cA: 703, cR: 12, wZ: 1, gN: 96, xN: 0.97, gF: 60, xF: 0.52 }, 'lin'],
      [2.14, { twist: -0.5, aN: 75, eN: 0.61, w: 730, cL: 58, cA: 730, cR: 30 }, 'lin'],
      [2.34, { hip: 2, spine: 2, chest: 1, head: -6, twist: -0.8, hipTwist: -0.1, aN: 124, eN: 0.52, w: 783, cL: 16, cA: 784, cR: 26, aF: -59, eF: 0.64, gN: 102, xN: 0.86, gF: 62, xF: 0.62 }, 'out'],
      [2.62, { twist: -0.6, aN: 171, eN: 0.55, w: 860, cL: 19, cA: 860, cR: 10, wZ: 1, aF: -10, eF: 0.63 }, 'io'],
      [3, { ...FLOAT, w: 916, cA: 892 }, 'io'],
    ],
  },

  sair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Chest open, the sling far behind.
      [0.55, { hipX: 3, hip: -10, spine: -8, chest: -11, neck: -1, head: 22, twist: -1, hipTwist: -0.5, aN: 230, eN: 0.72, w: 191, cL: 34, cA: 191, cR: -7, aF: 7, eF: 0.91, gN: 140, xN: 0.72, lNr: 40, gF: 46, xF: 0.66, lFr: 12 }, 'out'],
      [0.74, { hip: -12, twist: -1, hipTwist: 0, aN: 203, eN: 0.59, w: 186, cL: 43, cA: 186, cR: -10, gN: 144 }, 'io'],
      // Underneath and through: the crescent skims past the toes while the hand is already in front.
      [0.88, { hipX: 2, hip: 0, spine: -1, chest: -4, head: 2, twist: -0.3, hipTwist: 0.45, aN: 62, eN: 0.92, w: 135, cL: 61, cA: 135, cR: -19, wZ: 1, aF: 79, eF: 0.44, gN: 148, xN: 0.84 }, 'in'],
      [1, { hipX: 4, hip: 10, spine: 5, chest: 1, head: -13, twist: 0.35, aN: 30, eN: 0.91, w: 69, cL: 56, cA: 69, cR: -21, aF: 143, eF: 0.59, gN: 151, xN: 0.94, gF: 28, xF: 0.56 }, 'lin'],
      [1.2, { hip: 15, spine: 7, chest: 2, head: -19, twist: 0.75, hipTwist: 0.55, aN: -1, eN: 0.89, w: 30, cL: 60, cA: 31, cR: -23, aF: 162, eF: 0.81, gN: 153, xN: 1, gF: 24 }, 'lin'],
      // Crack.
      [1.4, { hip: 16, twist: 0.9, aN: -17, eN: 0.88, w: 6, cL: 67, cA: 5, cR: -23, aF: 168, eF: 0.84, gN: 154 }, 'out'],
      [1.6, { aN: -27, eN: 0.82, w: -5, cL: 66, cA: -5, cR: -55 }, 'lin'],
      [2, { hipX: 5, hip: 12, spine: 4, chest: 0, head: -10, twist: 0.8, aN: -41, eN: 0.78, w: -30, cL: 50, cA: -30, cR: -78, aF: 171, eF: 0.74, gN: 152, gF: 26 }, 'lin'],
      [2.22, { hip: 8, aN: -53, eN: 0.73, w: -54, cL: 30, cA: -54, cR: -86 }, 'io'],
      [2.42, { hipX: 3, hip: 4, spine: 1, chest: -2, head: -2, twist: 0.3, aN: -63, eN: 0.81, bN: 1, w: -100, cL: 0, cA: -104, cR: 0, aF: 200, eF: 0.41, gN: 138, xN: 0.88, gF: 44, xF: 0.6 }, 'in'],
      [2.6, { twist: -0.6, aN: -116, eN: 0.76, bN: 0, w: -138, cL: 0, cA: -130, cR: 0, aF: 189, eF: 0.12 }, 'io'],
      [3, { ...FLOAT, aN: -138, aF: 366, w: -164, cA: -188 }, 'io'],
    ],
  },

  dair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Both hands behind the head, heels up, like somebody at a well.
      [0.55, { hipX: 4, hipY: -4, hip: -14, spine: -10, chest: -11, neck: 2, head: 30, twist: -0.95, hipTwist: -0.4, aN: 245, eN: 0.8, bN: -0.2, w: 206, cL: 0, cA: 206, cR: 0, aF: -146, eF: 0.71, gN: 138, xN: 0.56, lNr: 40, gF: 106, xF: 0.52, lFr: 34 }, 'io'],
      [0.82, { hip: -16, aN: 230, eN: 0.75, bN: -0.2, w: 198, cL: 0, cA: 198, cR: 0, gN: 142 }, 'io'],
      [0.92, { hip: -2, spine: 0, chest: -2, head: 12, twist: -0.4, hipTwist: 0.2, aN: 307, eN: 0.85, bN: 0.6, w: 300, cL: 10, cA: 290, aF: -56, eF: 0.42, gN: 130, gF: 82 }, 'in'],
      // Down the bucket goes ...
      [1, { hipX: 0, hip: 14, spine: 12, chest: 8, head: -4, twist: 0.1, aN: 396, eN: 0.61, bN: 1, w: 455, cL: 51, cA: 455, cR: -5, wZ: 1, aF: 24, eF: 0.58, gN: 128, xN: 0.66, gF: 46, xF: 0.66 }, 'lin'],
      [1.167, { hipX: -2, hip: 24, spine: 18, chest: 12, head: -12, aN: 417, eN: 0.72, w: 451, cL: 89, cA: 451, cR: -1, aF: 53, eF: 0.62, gN: 134, gF: 36, xF: 0.72 }, 'lin'],
      [1.333, { hip: 27, aN: 421, eN: 0.79, w: 450, cL: 121, cA: 450, cR: 0, aF: 61, eF: 0.6 }, 'out'],
      // ... and up it comes, with somebody in it.
      [1.5, { hip: 14, spine: 11, chest: 7, head: -6, twist: -0.3, aN: 399, eN: 0.48, w: 448, cL: 129, cA: 448, cR: -2, aF: 20, eF: 0.22, gN: 126, gF: 52 }, 'in'],
      [1.667, { hipX: 1, hip: 0, spine: 0, chest: -3, head: 2, twist: -0.75, aN: 303, eN: 0.66, bN: 0, w: 442, cL: 118, cA: 441, cR: -1, aF: -91, eF: 0.57, gN: 112, xN: 0.84, gF: 70, xF: 0.8 }, 'lin'],
      [1.833, { hip: -7, spine: -5, chest: -7, neck: 4, head: 2, twist: -0.9, aN: 275, eN: 0.98, bN: -0.5, w: 432, cL: 80, cA: 432, cR: 4, aF: -109, eF: 0.7, gN: 102, xN: 0.95, gF: 82, xF: 0.92 }, 'lin'],
      [2, { hipX: 3, hip: -10, spine: -6, chest: -8, head: 2, twist: -0.95, hipTwist: -0.2, aN: 264, eN: 1.01, bN: -0.6, w: 418, cL: 38, cA: 418, cR: 14, aF: -117, eF: 0.75, gN: 98, xN: 1, lNr: 50, gF: 88, xF: 0.97, lFr: 48 }, 'lin'],
      [2.16, { wZ: -1 }, 'lin'],
      [2.26, { hip: -10, aN: 258, eN: 0.95, w: 468, cL: 0, cA: 468, cR: 0, aF: -125, eF: 0.75, wZ: -2, gN: 101, gF: 84 }, 'out'],
      [2.55, { hip: -5, spine: -3, chest: -5, neck: 2, head: 4, twist: -0.8, aN: 246, eN: 0.83, bN: -0.4, w: 486, cL: 0, cA: 486, cR: 0, aF: -54, eF: 0.28, gN: 106, xN: 0.9, gF: 72, xF: 0.8 }, 'io'],
      [3, { ...FLOAT, w: 556, cA: 532 }, 'io'],
    ],
  },

  recovery: {
    kind: 'attack', lag: { head: 0.02 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Low and folded, eyes on the sky, the crescent swings back to take a run-up.
      [0.55, { hipX: -2, hipY: 8, hip: 22, spine: 16, chest: 8, head: -28, twist: -0.7, hipTwist: -0.4, aN: 151, eN: 1.01, w: 157, cL: 26, cA: 158, cR: 2, aF: -59, eF: 0.63, gN: 64, xN: 0.44, lNr: 24, gF: 32, xF: 0.42, lFr: 20 }, 'out'],
      [0.8, { hipY: 11, hip: 24, hipTwist: 0, aN: 149, eN: 1.06, w: 154, cL: 34, cA: 154, cR: -4, wZ: 1 }, 'io'],
      [0.9, { hipX: 0, hipY: 4, hip: 12, spine: 8, chest: 4, head: -26, twist: -0.4, aN: -14, eN: 0.49, bN: 1, w: 278, cL: 43, cA: 278, cR: 2, gN: 90, xN: 0.8, gF: 56, xF: 0.66 }, 'lin'],
      // The crescent bites into the sky and stays there. He goes up the chain after it.
      [1, { hipX: 2, hipY: -2, hip: 2, spine: 0, chest: -3, neck: 4, head: -18, twist: -0.75, hipTwist: 0.2, aN: -89, eN: 0.94, bN: -0.6, w: 272, cL: 116, cA: 272, cR: -2, wZ: -2, aF: -114, eF: 0.78, gN: 100, xN: 0.98, lNr: 52, gF: 80, xF: 0.94, lFr: 48, sy: 1.06, sx: 0.95 }, 'lin'],
      [1.33, { aN: -91, eN: 0.98, w: 272, cL: 70, cA: 272, cR: -2, gN: 102, gF: 78, xF: 0.9 }, 'lin'],
      [1.67, { hip: 1, aN: -94, eN: 0.98, w: 272, cL: 32, cA: 273, cR: -3, gN: 98, xN: 0.92, gF: 66, xF: 0.76 }, 'lin'],
      [2, { hip: 2, aN: -96, eN: 0.95, bN: -0.6, w: 270, cL: 0, cA: 270, cR: 0, aF: -111, eF: 0.8, gN: 90, xN: 0.76, gF: 50, xF: 0.6, sy: 1.02, sx: 0.99 }, 'lin'],
      // Hangs there for a moment, pulls the knees over the top and lets it sink behind the shoulder.
      [2.3, { hip: 8, spine: 4, chest: 0, head: -14, twist: -0.5, aN: -103, eN: 0.87, w: 264, cL: 0, cA: 264, cR: 0, aF: -74, eF: 0.61, gN: 78, xN: 0.66, gF: 40, xF: 0.54, sy: 1, sx: 1 }, 'out'],
      [2.6, { hip: 6, spine: 5, chest: 3, neck: 2, head: -10, twist: -0.35, aN: -127, eN: 0.83, bN: 1, w: 226, cL: 2, cA: 226, cR: 0, aF: -11, eF: 0.6, gN: 98, xN: 0.72, gF: 54, xF: 0.62 }, 'io'],
      [3, { ...FLOAT, aN: -138 }, 'io'],
    ],
  },

  gpound: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      // Pulls the crescent in over his head, curls up around it and leans back for the first turn.
      [0.5, { hipY: 2, hip: 14, spine: 16, chest: 12, neck: 4, head: -2, twist: -0.2, hipTwist: 0, aN: 92, eN: 0.14, w: 384, wZ: 1, cL: 0, cA: 384, cR: 0, aF: 92, eF: 0.6, gN: 62, xN: 0.44, lNr: 24, gF: 36, xF: 0.42, lFr: 18, spin: -30 }, 'io'],
      [0.8, { ...CURL, aN: -57, eN: 0.1, w: 394, cL: 0, cA: 394, spin: -46 }, 'io'],
      // A wheel with one tooth: 36 degrees on every tick, for as long as it takes.
      [1, { spin: 10 }, 'in'],
      [1.98, { ...CURL, aN: -121, eN: 0.1, w: 394, cL: 0, cA: 394, spin: 3175 }, 'lin'],
      // He is down. Now the arm ...
      [2, { hipX: 4, hipY: 22, hip: 10, spine: 8, chest: 4, neck: 2, head: -16, twist: -0.6, hipTwist: 0.2, aN: -88, eN: 1, w: 600, cL: 16, cA: 600, cR: 0, aF: -2, eF: 0.31, lNx: -20, lNy: 0, lNr: 6, lFx: 24, lFy: -6, lFr: -10, spin: 3240 }, 'lin'],
      [2.045, { hipX: 8, hipY: 24, hip: 18, spine: 13, chest: 8, head: -28, twist: 0.1, aN: -59, eN: 0.95, w: 612, cL: 82, cA: 612, cR: 48, aF: 161, eF: 0.47, lNx: -22, lNr: 34, lFx: 34, lFy: 0, lFr: 0 }, 'lin'],
      [2.09, { hipX: 12, hipY: 26, hip: 24, spine: 16, chest: 10, head: -38, twist: 0.5, aN: -17, eN: 0.74, w: 657, cL: 73, cA: 657, cR: 33, aF: 164, eF: 1.03 }, 'lin'],
      // ... and now the moon.
      [2.13, { hipX: 14, hipY: 29, hip: 28, spine: 17, chest: 11, head: -44, twist: 0.75, aN: 4, eN: 0.63, w: 707, cL: 45, cA: 706, cR: 54, aF: 176, eF: 1.04, lNr: 48 }, 'lin'],
      [2.18, { hipY: 31, aN: 6, eN: 0.56, w: 738, cL: 37, cA: 737, cR: 63 }, 'out'],
      [2.5, { hipX: 13, hipY: 28, hip: 25, aN: 17, eN: 0.65, w: 739, cL: 40, cA: 739, cR: 57, aF: 179, eF: 0.96, lNx: -22, lNy: 0, lNr: 44, lFx: 34, lFy: 0 }, 'io'],
      // A tug, and it is back.
      [2.64, { hipX: 4, hipY: 18, hip: 12, spine: 9, chest: 5, head: -18, twist: 0, aN: 30, eN: 0.3, w: 733, cL: 57, cA: 733, cR: 27, aF: 240, eF: 0.11 }, 'in'],
      [2.82, { hipX: 0, hipY: 9, hip: 4, spine: 5, chest: 3, head: -10, twist: -0.4, hipTwist: -0.2, aN: 109, eN: 0.42, w: 705, cL: 41, cA: 706, cR: 94, aF: 349, eF: 0.72, lNx: -20, lNr: 8, lFx: 22, lFy: -6 }, 'out'],
      [2.88, { wO: 1, handF: 'grip' }, 'hold'],
      [3, { ...GUARD, spin: 3240, aF: 350, w: 704, cA: 705.5 }, 'io'],
    ],
  },
};
