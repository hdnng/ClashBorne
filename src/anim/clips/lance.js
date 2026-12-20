// Lance clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// The near hand sits on the rear grip (wG -28) and drives, the far hand leads and lets the shaft slide through (wP). So a thrust is the near hand on
// a straight line from the hip to the target, with `w` standing still, and the whole body behind the point.

/** The ready stance of common.js with the lance as it is held. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2,
  lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, aN: 112, eN: 0.6, w: -16, wG: -28, wO: 1, wP: 48,
};

/** Floating with the lance held across the body. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.3, hipTwist: -0.1, gN: 110, xN: 0.78, lNr: 28, gF: 62, xF: 0.66, lFr: 14,
  aN: 128, eN: 0.66, w: -30, wZ: 1, wG: -28, wO: 1, wP: 48,
};

/** Falling flat above the lance, both arms straight down on the shaft, legs up behind. */
const PRESS = {
  hipX: -22, hipY: 12, hip: 66, spine: 12, chest: 4, neck: 0, head: -52, twist: -0.1, hipTwist: 0.1, wZ: 1, wG: -14, wP: 60, wO: 1, gN: 200, xN: 0.86, lNr: 40, gF: 174, xF: 0.62, lFr: 30,
};

export default {
  // ── Carrying it ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Near hand at the hip, far hand in front, and the point always looks at somebody. On the run it is couched like the lance of a knight.
  hold: { kind: 'hold', frames: 90, sway: 0.12, keys: [[0, { aN: 112, eN: 0.6, w: -16, wG: -28, wO: 1, wP: 48, handN: 'grip', handF: 'grip' }], [45, { aN: 108, w: -12 }]] },
  holdRun: { kind: 'hold', keys: [[0, { aN: 118, eN: 0.5, w: -6, wG: -28, wO: 0, wP: 48, aF: 30, eF: 0.6, handN: 'grip', handF: 'fist' }]] },
  holdAir: { kind: 'hold', frames: 44, keys: [[0, { aN: 128, eN: 0.66, w: -30, wG: -28, wO: 1, wP: 48, handN: 'grip', handF: 'grip' }], [22, { aN: 122, w: -25 }]] },

  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nlight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // A billiard cue: the elbow goes straight back, the front hand aims, the front foot is already off the ground.
      [0.45, { hipX: -13, hipY: 11, hip: -9, spine: -6, chest: -6, head: 13, twist: -1, hipTwist: -0.6, aN: 145, eN: 0.3, w: -6, wP: 60, lFx: 14, lFy: 0, lFr: -12 }, 'out'],
      [0.7, { hipX: -11, hipY: 12, twist: -1, hipTwist: 0.05, aN: 152, eN: 0.47, w: -5, wP: 60, lNr: 6, lFx: 27, lFy: -10, lFr: -20 }, 'io'],
      [0.89, { hipX: 2, hipY: 12, hip: 5, spine: 3, chest: 1, head: -6, twist: -0.4, hipTwist: 0.4, aN: 59, eN: 0.37, wP: 38, lNr: 22, lFx: 36, lFy: -5, lFr: -12 }, 'in'],
      // Both fists and the whole body behind the point.
      [1, { hipX: 11, hipY: 14, hip: 12, spine: 8, chest: 5, head: -16, twist: 0.2, hipTwist: 0.55, aN: 75, eN: 0.16, w: -4, wP: 28, lNx: -20, lNr: 42, lFx: 38, lFy: 0, lFr: 0 }, 'lin'],
      [1.33, { hipX: 16, hipY: 16, hip: 14, spine: 10, chest: 6, head: -21, twist: 0.4, aN: 2, eN: 0.81, w: -3, wP: 4, lNx: -21, lNr: 50 }, 'out'],
      [2, { hipX: 18, hipY: 17, hip: 15, aN: 2, eN: 0.83, w: -1, wP: 4, lNr: 52 }, 'out'],
      [2.45, { hipX: 16, hipY: 16, twist: 0.34, aN: 6, eN: 0.89, w: -3, wP: 5, lNx: -21, lNr: 46, lFx: 38, lFy: 0 }, 'io'],
      [2.74, { hipX: 4, hipY: 10, hip: 6, hipTwist: 0.1, aN: 108, eN: 0.31, w: -10, wP: 38, lNr: 14, lFx: 28, lFy: -7, lFr: 8 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },

  slight: {
    kind: 'attack', lag: { head: 0.05, armF: 0.04 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // Sits down on the back leg, heel in front, the lance drawn in under the arm.
      [0.52, { hipX: -18, hipY: 22, hip: 2, spine: 4, chest: -2, head: 5, twist: -1, hipTwist: -0.65, aN: 126, eN: 0.57, w: -8, wP: 60, lNx: -21, lFx: 16, lFy: 0, lFr: -16 }, 'io'],
      [0.73, { hipX: -14, hipY: 23, twist: -1, hipTwist: -0.05, aN: 139, eN: 0.73, w: -8, wP: 60, lNx: -21, lNr: 10, lFx: 29, lFy: -13, lFr: -24 }, 'io'],
      [0.9, { hipX: 6, hipY: 18, hip: 18, spine: 8, chest: 4, head: -22, twist: -0.3, hipTwist: 0.45, aN: 149, eN: 0.61, w: -5, wO: 1, wP: 42, lNx: -28, lNy: -2, lNr: 50, lFx: 42, lFy: -13, lFr: -12 }, 'in'],
      // One line from the toes to the point, and nothing under it but the front foot that is still looking for the ground.
      [1, { hipX: 15, hipY: 16, hip: 31, spine: 12, chest: 8, head: -40, twist: 0.55, hipTwist: 0.7, aN: 191, eN: 0.43, w: -4, wO: 0, aF: 109, eF: 0.65, lNx: -36, lNy: -12, lNr: 70, lFx: 44, lFy: -9 }, 'lin'],
      [1.25, { hipX: 20, hipY: 16, hip: 36, spine: 13, chest: 8, neck: -2, head: -49, twist: 0.9, aN: 354, eN: 0.95, w: -3, aF: 168, eF: 0.99, lNx: -34, lNy: -20, lNr: 78, lFx: 46, lFy: -5, lFr: -6 }, 'out'],
      [1.75, { hipX: 21, hipY: 17, hip: 38, head: -51, aN: 354, eN: 0.99, w: -2, aF: 182, eF: 1.06, lNx: -32, lNy: -27, lNr: 84, lFx: 46, lFy: 0, lFr: 0 }, 'out'],
      [2.1, { hipX: 22, hipY: 19, hip: 41, aN: 355, eN: 0.98, w: 0, lNy: -33, lNr: 88, lFx: 46, lFy: 0 }, 'out'],
      [2.46, { hipX: 20, hipY: 17, hip: 36, head: -48, twist: 0.84, aN: 358, eN: 0.94, w: -3, wO: 0, aF: 175, eF: 0.95, lNx: -32, lNy: -28, lNr: 82, lFx: 46, lFy: 0 }, 'io'],
      [2.7, { hipX: 10, hipY: 12, hip: 14, spine: 8, chest: 5, neck: 1, head: -20, twist: 0.1, hipTwist: 0.1, aN: 442, eN: 0.24, w: -8, lNx: -18, lNy: -9, lNr: 26, lFx: 45, lFy: 0 }, 'io'],
      [2.84, { wO: 1, wP: 44, lNx: -19, lNy: 0, lNr: 6, lFx: 30, lFy: -8, lFr: 6 }, 'io'],
      [3, { ...GUARD, aN: 472 }, 'io'],
    ],
  },

  dlight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // Down into the knees, the point skims the floor.
      [0.5, { hipX: -11, hipY: 25, hip: 20, spine: 13, chest: 6, head: -30, twist: -0.9, hipTwist: -0.5, aN: 133, eN: 0.97, w: 5, wP: 60, lNx: -21, lFx: 16, lFy: 0 }, 'io'],
      [0.78, { hipX: -9, hipY: 26, twist: -0.95, hipTwist: 0, aN: 139, eN: 1.06, w: 6, wP: 60, lNx: -21, lNr: 8, lFx: 27, lFy: -8, lFr: -12 }, 'io'],
      // The fork goes in at the ankles ...
      [1, { hipX: 11, hipY: 25, hip: 24, spine: 15, chest: 7, head: -36, twist: -0.1, hipTwist: 0.4, aN: 133, eN: 0.73, w: 4, wP: 46, lNr: 38, lFx: 35, lFy: 0, lFr: 0 }, 'in'],
      // ... the rear hand stays down, the front one heaves, and the legs do the rest.
      [1.25, { hipX: 11, hipY: 18, hip: 13, spine: 9, chest: 3, head: -22, twist: -0.2, aN: 100, eN: 0.76, w: -28, wP: 48, lNr: 34 }, 'lin'],
      [1.5, { hipX: 9, hipY: 11, hip: 2, spine: 1, chest: -2, head: -6, twist: -0.35, aN: 67, eN: 0.9, w: -60, wP: 50, lNr: 30 }, 'lin'],
      [1.75, { hipX: 7, hipY: 8, hip: -6, spine: -5, chest: -6, head: 0, aN: 46, eN: 0.99, w: -84, lNr: 30, lFr: -6 }, 'lin'],
      [2, { hipX: 5, hipY: 7.5, hip: -12, spine: -8, chest: -9, head: 4, twist: -0.5, hipTwist: 0.1, aN: 34, eN: 1.03, w: -97, wP: 52, lNx: -21, lNr: 30, lFx: 35, lFr: -14, sy: 1.03, sx: 0.97 }, 'out'],
      [2.16, { hipX: 3, hip: -14, aN: 34, eN: 1.03, w: -102 }, 'out'],
      [2.42, { hipX: 4, hipY: 8, hip: -12, aN: 41, eN: 0.99, w: -98, wP: 52, lNx: -21, lNr: 22, lFx: 35, lFy: 0, lFr: -10, sy: 1, sx: 1 }, 'io'],
      [2.56, { w: -82 }, 'in'],
      [2.78, { hipX: 1, hipY: 7, hip: 0, spine: 2, chest: 0, head: -8, aN: 85, eN: 0.58, w: -42, lNr: 4, lFx: 26, lFy: -7, lFr: 4 }, 'lin'],
      [3, GUARD, 'out'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.2, { wZ: 1 }],
      // Over the shoulder and down the back, the body bent like a bow.
      [0.62, { hipX: 5, hip: -15, spine: -12, chest: -12, neck: -2, head: 26, twist: -0.55, hipTwist: -0.3, aN: 305, eN: 1.06, w: -190, wZ: -2, wG: -14, wP: 30, gN: 144, xN: 0.72, lNr: 40, gF: 108, xF: 0.56, lFr: 30 }, 'io'],
      [0.82, { hip: -16, twist: -0.6, hipTwist: 0.1, aN: 303, eN: 1.06, w: -204, gN: 148 }, 'io'],
      // The point draws half a circle, and the legs swing up to meet it.
      [1, { hip: -4, spine: -6, chest: -7, head: 10, twist: -0.3, aN: 311, eN: 1.05, w: -130, gN: 126, xN: 0.82, gF: 70, xF: 0.6 }, 'in'],
      [1.25, { hip: 5, spine: 2, chest: 0, head: -5, twist: 0, aN: 324, eN: 0.89, w: -73, wZ: 1, gF: 50 }, 'lin'],
      [1.5, { hip: 12, spine: 8, chest: 5, head: -17, twist: 0.2, aN: 348, eN: 0.83, w: -22, gN: 104, gF: 28, xF: 0.8 }, 'lin'],
      [1.75, { hip: 16, spine: 11, chest: 7, head: -24, twist: 0.32, aN: 362, eN: 0.77, w: 6, gN: 96, gF: 12, xF: 0.92 }, 'lin'],
      [2, { hipX: -2, hip: 18, spine: 13, chest: 8, head: -27, twist: 0.4, hipTwist: 0.15, aN: 370, eN: 0.71, w: 14, gN: 90, xN: 0.86, lNr: 30, gF: 4, xF: 0.97, lFr: 10 }, 'out'],
      [2.16, { aN: 378, eN: 0.72, w: 20, gF: 2 }, 'out'],
      [2.48, { hip: 16, aN: 379, eN: 0.81, w: 15, wG: -14, wP: 30, gN: 92, gF: 8, xF: 0.92 }, 'io'],
      [3, { ...FLOAT, aN: 488 }, 'io'],
    ],
  },

  sair: {
    kind: 'attack', lag: { head: 0.04, armF: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.15, { wO: 0, wZ: 1 }, 'io'],
      // A harpooner: the hand takes the lance where it balances and draws it back beside the ear, the free one points at the target.
      [0.55, { hipX: 5, hip: -12, spine: -12, chest: -13, neck: -2, head: 26, twist: -1, hipTwist: -0.5, aN: 237, eN: 0.76, w: -3, wZ: -2, wG: 0, wO: 0, aF: 3, eF: 0.98, gN: 140, xN: 0.76, lNr: 40, gF: 48, xF: 0.72, lFr: 10, handF: 'open' }, 'io'],
      [0.8, { hip: -14, hipTwist: -0.05, twist: -1, aN: 222, eN: 0.77, w: -1, aF: 7, eF: 0.93, gN: 145 }, 'io'],
      // The hips go first, the elbow passes the ear, and everything behind the point becomes one line.
      [1, { hipX: 4, hip: 16, spine: 12, chest: 6, head: -24, twist: 0.5, hipTwist: 0.4, aN: 335, eN: 0.82, w: 2, aF: 114, eF: 0.6, gN: 146, xN: 0.92, lNr: 48, gF: 92, xF: 0.56, lFr: 30 }, 'in'],
      [1.33, { hipX: 7, hip: 30, spine: 15, chest: 9, head: -39, twist: 0.95, hipTwist: 0.5, aN: 344, eN: 1.06, w: 3, aF: 165, eF: 1.03, gN: 158, xN: 1, gF: 108, xF: 0.5, lFr: 36 }, 'out'],
      [2, { hipX: 8, hip: 33, aN: 349, eN: 1.06, w: 5, aF: 170, eF: 1.06, gN: 162 }, 'out'],
      [2.45, { hipX: 7, hip: 30, twist: 0.88, aN: 352, eN: 1.01, w: 2, wZ: -2, wG: 0, wO: 0, aF: 163, eF: 0.99, gN: 157, xN: 0.97, gF: 102, xF: 0.54 }, 'io'],
      [2.76, { hipX: 2, hip: 12, spine: 8, chest: 5, head: -15, twist: 0.1, aN: 443, eN: 0.53, w: -14, wZ: 1, wG: -22, wO: 0.5, gN: 124, gF: 78 }, 'io'],
      [3, { ...FLOAT, aN: 488, aF: 28, handF: 'grip' }, 'io'],
    ],
  },

  dair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.2, { wZ: 1 }],
      // Knees up, the lance lifted past the ear, the point already looks where it is going.
      [0.55, { hipX: 2, hipY: -6, hip: -6, spine: -6, chest: -8, head: 24, twist: -0.75, hipTwist: -0.3, aN: 243, eN: 0.62, w: 48, wZ: -2, wP: 32, gN: 94, xN: 0.48, lNr: 30, gF: 40, xF: 0.48, lFr: 20 }, 'io'],
      [0.8, { hipY: -9, hip: -2, hipTwist: 0, twist: -0.85, aN: 228, eN: 0.68, w: 51, gN: 102 }, 'io'],
      // Hips over the head, legs up behind: he dives along the shaft.
      [1, { hipX: -8, hipY: -16, hip: 62, spine: 15, chest: 8, head: -30, twist: 0.1, hipTwist: 0.2, aN: 72, eN: 0.32, w: 53, wP: 24, gN: 182, xN: 0.9, lNr: 46, gF: 154, xF: 0.66, lFr: 40 }, 'in'],
      [1.25, { hipX: -12, hipY: -22, hip: 88, spine: 15, chest: 8, head: -42, twist: 0.45, aN: 36, eN: 0.89, w: 54, wP: 8, gN: 212, xN: 1, gF: 188, xF: 0.78 }, 'out'],
      [2, { hipY: -23, hip: 93, aN: 37, eN: 0.99, w: 56, wP: 6, gN: 218, gF: 194 }, 'out'],
      [2.4, { hipX: -12, hipY: -20, hip: 86, twist: 0.38, aN: 42, eN: 0.86, w: 54, wZ: -2, wP: 8, gN: 210, xN: 0.97, gF: 184, xF: 0.74 }, 'io'],
      [2.72, { hipX: -2, hipY: -6, hip: 32, spine: 10, chest: 6, head: -22, twist: 0, aN: 123, eN: 0.47, w: 18, wZ: 1, wP: 40, gN: 146, xN: 0.72, gF: 100, xF: 0.58 }, 'io'],
      [3, FLOAT, 'io'],
    ],
  },

  recovery: {
    kind: 'attack', lag: { head: 0.02 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Folds up behind the lance like a spring ...
      [0.55, { hipX: -6, hipY: 6, hip: 20, spine: 16, chest: 8, head: -36, twist: -0.9, hipTwist: -0.45, aN: 142, eN: 1.06, w: -42, wZ: -2, wP: 58, gN: 66, xN: 0.42, lNr: 24, gF: 34, xF: 0.42, lFr: 20 }, 'io'],
      [0.89, { hipX: -8, hipY: 9, hip: 24, hipTwist: 0, aN: 153, eN: 1.06, w: -46, wP: 58, gN: 62, gF: 30 }, 'io'],
      // ... and goes off along the slope: toes, hips, shoulder, hand and point on one line.
      [1, { hipX: 0, hipY: -4, hip: 25, spine: 4, chest: 0, neck: -6, head: -24, twist: 0.8, hipTwist: 0.4, aN: 301, eN: 0.95, w: -60, wZ: 1, wO: 0, aF: 118, eF: 0.78, gN: 118, xN: 0.98, lNr: 50, gF: 108, xF: 0.94, lFr: 46, sy: 1.05, sx: 0.96, handF: 'fist' }, 'in'],
      [1.25, { hip: 27, twist: 0.95, aN: 300, eN: 1.06, w: -61, aF: 122, eF: 0.89, gN: 120, gF: 112, xF: 0.98 }, 'out'],
      [2, { hip: 29, aN: 301, eN: 1.06, w: -59, wO: 0, aF: 130, eF: 0.88, gN: 122, xN: 1, gF: 114, xF: 0.96, sy: 1.02, sx: 0.98 }, 'io'],
      // One turn around the wrist to get it home.
      [2.16, { hip: 27, twist: 0.8, aN: 304, eN: 0.96, w: -56, gN: 118, xN: 0.94, gF: 104, xF: 0.86, sy: 1, sx: 1 }, 'io'],
      [2.32, { hip: 18, spine: 5, chest: 2, neck: 0, head: -20, twist: 0.4, aN: 341, eN: 0.55, w: -12, aF: 146, eF: 0.6, gN: 112, xN: 0.84, gF: 80, xF: 0.72 }, 'sp'],
      [2.52, { hip: 11, twist: 0, aN: 405, eN: 0.43, w: 80, wZ: 1, aF: 154, eF: 0.35 }, 'sp'],
      [2.7, { hip: 7, twist: -0.25, aN: 460, eN: 0.52, w: 180, wZ: -2, aF: 128, eF: 0.25 }, 'sp'],
      [2.86, { hip: 5, neck: 2, head: -11, twist: -0.3, aN: 480, eN: 0.65, w: 264, wO: 0, aF: 98, eF: 0.28, gN: 110, xN: 0.78, gF: 64, xF: 0.66 }, 'sp'],
      [3, { ...FLOAT, aN: 488, w: 330, handF: 'grip' }, 'lin'],
    ],
  },

  gpound: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // A weightlifter: the lance goes up level over the head, the knees go up after it.
      [0.55, { hipX: -2, hipY: -4, hip: -6, spine: -5, chest: -7, neck: -2, head: 16, twist: -0.3, hipTwist: -0.1, aN: 261, eN: 0.82, w: 0, wZ: -2, wG: -14, wP: 60, gN: 84, xN: 0.46, lNr: 24, gF: 46, xF: 0.46, lFr: 14 }, 'io'],
      [0.84, { hipY: -9, hip: -8, aN: 265, eN: 0.79, w: -2, wZ: -2, gN: 80, gF: 40 }, 'io'],
      // Turns over it and drives it down with straight arms. The legs fly up behind.
      [1.04, { ...PRESS, aN: 115, eN: 1.02, w: 0 }, 'in'],
      [1.98, { ...PRESS, aN: 115, eN: 1.02, w: 0, gN: 206, gF: 180 }, 'lin'],
      // The line is drawn. He drops on one knee behind it, like a sprinter at the start.
      [2, { hipX: -22, hipY: 20, hip: 52, spine: 14, chest: 6, head: -50, aN: 114, eN: 0.92, w: 0, lNx: -50, lNy: -14, lNr: 70, lFx: -6, lFy: -8, lFr: 24 }, 'in'],
      [2.1, { hipX: -20, hipY: 30, hip: 48, spine: 18, chest: 10, head: -58, aN: 121, eN: 0.72, lNx: -50, lNy: 0, lNr: 58, lFx: -2, lFy: 0, lFr: 12 }, 'out'],
      [2.22, { hipY: 27, aN: 120, eN: 0.79, w: -1 }, 'io'],
      [2.48, { hipX: -20, hipY: 28, hip: 46, aN: 111, eN: 0.86, w: 0, wG: -14, wP: 60, lNx: -50, lNy: 0, lNr: 56, lFx: -2, lFy: 0, lFr: 10 }, 'io'],
      [2.76, { hipX: -8, hipY: 16, hip: 18, spine: 9, chest: 5, head: -22, twist: -0.3, aN: 130, eN: 0.62, w: -8, wG: -26, wP: 50, lNx: -30, lNy: -8, lNr: 30, lFx: 6, lFy: 0, lFr: 0 }, 'io'],
      [2.86, { lNx: -19, lNy: 0, lNr: 6, lFx: 14, lFy: -5 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },
};
