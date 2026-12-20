// Blade clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// One idea runs through all of them: the shoulder opens, the wrist finishes. The blade lags behind the arm on the way in and overtakes it on
// the way out. Angles of arm and blade often run past 360, because the way around decides what the cut looks like.

/** The ready stance of common.js with the blade as it is held. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2,
  lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, aN: 64, eN: 0.64, w: -38, aF: 30, eF: 0.6,
};
/** Floating with the blade up in front and the free arm out behind. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 5, chest: 4, neck: 2, head: -10, twist: 0, hipTwist: -0.1,
  gN: 110, xN: 0.78, lNr: 28, gF: 62, xF: 0.66, lFr: 14, aN: 24, eN: 0.74, w: -66, aF: 148, eF: 0.8,
};

/** Falling behind the point of the blade, both hands on the grip, heels up. */
const PLUNGE = {
  hipX: -4, hipY: 0, hip: 18, spine: 14, chest: 9, head: -14, twist: 0.05, hipTwist: -0.1, aN: 72, eN: 0.92, w: 90, aF: 69.5, eF: 0.875,
  gN: 136, xN: 0.6, lNr: 34, gF: 108, xF: 0.5, lFr: 28,
};

export default {
  // ── Carrying it ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  hold: { kind: 'hold', frames: 76, sway: 0.25, keys: [[0, { aN: 64, eN: 0.64, w: -38, aF: 30, eF: 0.6, handN: 'grip' }], [38, { aN: 69, eN: 0.62, w: -33, aF: 35 }]] },
  holdRun: { kind: 'hold', keys: [[0, { aN: 128, eN: 0.84, w: -196, aF: 20, eF: 0.6, handN: 'grip' }]] },
  holdAir: { kind: 'hold', frames: 40, keys: [[0, { aN: 24, eN: 0.74, w: -66, aF: 148, eF: 0.8, handN: 'grip', handF: 'open' }], [20, { aN: 28, w: -61, aF: 142 }]] },

  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nlight: {
    kind: 'attack', lag: { head: 0.05, armF: 0.07 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // The elbow snaps back beside the ear, the free hand measures the distance.
      [0.43, { hipX: -8, hipY: 8, hip: -6, spine: -4, chest: -6, head: 8, twist: -0.92, hipTwist: -0.55, aN: -134, eN: 0.68, w: -172, aF: -4, eF: 0.88, lFx: 16, lFy: 0, handF: 'open' }, 'out'],
      [0.71, { hipX: -4, hipY: 9, twist: -0.95, hipTwist: 0.05, aN: -140, w: -198, lFx: 25, lFy: -8, lFr: -18 }, 'io'],
      [1, { hipX: 6, hipY: 10, hip: 6, spine: 5, chest: 3, head: -9, twist: 0, hipTwist: 0.4, aN: -44, eN: 0.82, w: -74, aF: 40, eF: 0.7, lNr: 18, lFx: 35, lFy: -1, lFr: -8 }, 'in'],
      [1.34, { hipX: 11, hipY: 12.5, hip: 11, spine: 10, chest: 7, head: -20, twist: 0.6, hipTwist: 0.5, aN: 2, eN: 0.88, w: -4, aF: 128, eF: 0.7, lNx: -20, lNy: -2, lNr: 40, lFx: 36, lFy: 0, lFr: 0 }, 'lin'],
      [1.7, { hipX: 13, hipY: 14, hip: 13, spine: 12, chest: 8, head: -24, twist: 0.85, aN: 26, eN: 0.84, w: 25, aF: 156, eF: 0.78, lNx: -21, lNy: 0 }, 'out'],
      // The wrist stops the blade dead level, and there it stays.
      [2.1, { aN: 28, w: -2, twist: 0.87 }, 'out'],
      [2.48, { hipX: 12, hipY: 13, aN: 26, w: 3, twist: 0.82, lNx: -21, lNr: 34, lFx: 36, lFy: 0 }, 'io'],
      [2.74, { hipX: 5, lNr: 10, lFx: 26, lFy: -7, lFr: 8 }, 'io'],
      [3, { ...GUARD, handF: 'fist' }, 'io'],
    ],
  },

  slight: {
    kind: 'attack', lag: { head: 0.05, armF: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // A pitcher's wind-up: all weight on the back leg, blade drawn out behind, the free hand on the target.
      [0.5, { hipX: -14, hipY: 12, hip: -11, spine: -6, chest: -6, head: 15, twist: -1, hipTwist: -0.65, aN: 172, eN: 0.9, w: -164, aF: -8, eF: 0.98, lNx: -19, lFx: 16, lFy: 0, handF: 'open' }, 'io'],
      [0.7, { hipX: -10, hipY: 13, hipTwist: -0.1, twist: -1, aN: 178, w: -170, lNx: -20, lNy: 0, lNr: 8, lFx: 32, lFy: -11, lFr: -22 }, 'io'],
      // The arm whips past the ear while the blade still drags below it.
      [0.89, { hipX: 3, hipY: 16, hip: 2, spine: 0, chest: -1, head: 0, twist: -0.5, hipTwist: 0.4, aN: 212, eN: 0.6, w: -230, aF: 30, eF: 0.8, lNx: -24, lNy: -2, lNr: 36, lFx: 42, lFy: -10, lFr: -14 }, 'in'],
      [1, { hipX: 10, hipY: 18, hip: 9, spine: 7, chest: 4, head: -17, twist: 0.1, aN: 316, eN: 0.76, w: -312, aF: 96, lNx: -29, lNy: -6, lNr: 52, lFx: 47, lFy: -8 }, 'lin'],
      // Longest line of the move: back foot, spine, arm, point. He flies flat over the floor until the front foot catches him.
      [1.25, { hipX: 16, hipY: 19, hip: 15, spine: 12, chest: 8, head: -29, twist: 0.8, hipTwist: 0.6, aN: 352, eN: 1.03, w: -355, aF: 158, eF: 0.94, lNx: -31, lNy: -9, lNr: 62, lFx: 50, lFr: -10 }, 'lin'],
      [1.75, { hipX: 18, hipY: 20, twist: 1, aN: 360, w: -369, aF: 172, eF: 0.98, lNx: -29, lNy: -7, lNr: 64, lFx: 50, lFy: -5, lFr: -8 }, 'out'],
      [2, { hipX: 19, hipY: 22, lNx: -25, lNy: 0, lNr: 62, lFx: 50, lFy: 0, lFr: 0 }, 'out'],
      [2.42, { hipX: 17, hipY: 20, twist: 0.95, aN: 361, eN: 1.01, w: -365, aF: 167, lNx: -25, lNy: 0, lNr: 54, lFx: 50, lFy: 0 }, 'io'],
      [2.74, { hipX: 7, hipY: 12, lNr: 16, lFx: 31, lFy: -8, lFr: 10 }, 'io'],
      [3, { ...GUARD, aN: 424, w: -398, handF: 'fist' }, 'io'],
    ],
  },

  dlight: {
    kind: 'attack', lag: { head: 0.05, armF: 0.06 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      // Down first, and the blade back along the floor.
      [0.5, { hipX: -10, hipY: 23, hip: 18, spine: 13, chest: 6, head: -27, twist: -0.95, hipTwist: -0.55, aN: 160, eN: 0.94, w: -194, aF: 4, eF: 0.86, lNx: -20, lFx: 18, lFy: 0, handF: 'open' }, 'out'],
      [0.74, { hipX: -6, hipY: 23, twist: -0.97, hipTwist: 0.05, aN: 166, w: -201, lFx: 26, lFy: -6, lFr: -10 }, 'io'],
      // The elbow lifts over the top, so that the point can skim the floor from back to front.
      [0.88, { hipX: 2, hipY: 19, hip: 12, spine: 8, chest: 3, head: -14, twist: -0.4, hipTwist: 0.35, aN: 256, eN: 0.4, w: -268, aF: 30, lFx: 32, lFy: -2 }, 'lin'],
      // Low contact at the ankles ...
      [1, { hipX: 10, hipY: 20, hip: 16, spine: 10, chest: 5, head: -22, twist: 0, hipTwist: 0.5, aN: 386, eN: 0.88, w: -334, aF: 60, eF: 0.8, lNr: 24, lFx: 33, lFy: 0, lFr: 0 }, 'lin'],
      // ... and the legs push everything to the sky.
      [1.25, { hipX: 14, hipY: 12, hip: 7, spine: 5, chest: 2, head: -10, twist: 0.3, aN: 353, eN: 1.02, w: -362, aF: 98, eF: 0.84, lNr: 38 }, 'lin'],
      [1.5, { hipX: 15, hipY: 5, hip: -1, spine: -2, chest: -3, head: 4, twist: 0.45, aN: 318, eN: 1.03, w: -402, aF: 122, eF: 0.88, lNr: 46, lFr: 14 }, 'lin'],
      [1.75, { hipY: 1.5, hip: -6, spine: -5, chest: -6, head: 3, aN: 294, w: -434 }, 'lin'],
      [2, { hipX: 14, hipY: 0, hip: -9, spine: -6, chest: -8, head: -2, twist: 0.65, aN: 279, eN: 1.04, w: -452, aF: 138, eF: 0.94, lNx: -17, lNr: 52, lFx: 32, lFr: 30, sy: 1.04, sx: 0.96 }, 'out'],
      [2.16, { aN: 275, w: -467 }, 'out'],
      [2.46, { hipX: 12, hipY: 2, hip: -7, aN: 278, w: -460, aF: 133, lNx: -17, lNy: 0, lNr: 40, lFx: 32, lFy: 0, lFr: 16, sy: 1, sx: 1 }, 'io'],
      [2.74, { hipX: 5, hipY: 5, lNr: 10, lFx: 25, lFy: -6, lFr: 6 }, 'io'],
      [3, { ...GUARD, aN: 424, w: -398, handF: 'fist' }, 'io'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      [0.5, { spin: -28, hip: -8, spine: -9, chest: -9, head: 12, twist: -0.9, aN: -130, eN: 0.8, w: -186, aF: -18, eF: 0.94, gN: 104, xN: 0.62, gF: 40, xF: 0.62 }, 'out'],
      [0.76, { spin: -22, twist: -0.85, hipTwist: 0.1, aN: -128, w: -190, gN: 98, xN: 0.56, gF: 42, xF: 0.5 }, 'io'],
      // Knees to the chest, so that the wheel turns fast; the arm stays long.
      [1, { spin: 34, hip: 12, spine: 10, chest: 8, head: -8, twist: -0.1, aN: -48, eN: 0.9, w: -76, aF: 60, eF: 0.7, gN: 66, xN: 0.46, lNr: 30, gF: 34, xF: 0.42, lFr: 24 }, 'in'],
      [1.25, { spin: 106, twist: 0.45, aN: -10, eN: 0.9, w: -8, aF: 120, eF: 0.6 }, 'lin'],
      [1.5, { spin: 190, hip: 16, spine: 15, chest: 11, head: -12, twist: 0.6, aN: -2, w: 5, gN: 64, xN: 0.44, gF: 32, xF: 0.4 }, 'lin'],
      [1.75, { spin: 270, aN: 6, w: 12 }, 'lin'],
      [2, { spin: 330, aN: 16, w: 22, twist: 0.75, gN: 84, xN: 0.6, gF: 46, xF: 0.56 }, 'lin'],
      // Opens out of the tuck and lets the blade run on a little.
      [2.28, { spin: 368, hip: 8, spine: 8, chest: 6, head: -12, twist: 0.6, aN: 44, eN: 1, w: 52, aF: 168, eF: 0.9, gN: 124, xN: 0.92, lNr: 40, gF: 58, xF: 0.74, lFr: 16 }, 'out'],
      [2.58, { spin: 360, aN: 42, w: 43, twist: 0.5, aF: 162 }, 'io'],
      [3, { ...FLOAT, spin: 360 }, 'io'],
    ],
  },

  sair: {
    kind: 'attack', lag: { head: 0.05, armF: 0.06 },
    keys: [
      [0, { ...FLOAT, wZ: 1, face: 'effort' }],
      // Closed like a book: back to the viewer, both arms around the body, blade hidden behind the hip.
      [0.5, { hip: 16, spine: 14, chest: 9, head: -24, twist: 1, hipTwist: 0.5, aN: 116, eN: 0.56, w: -186, wZ: -1, aF: 60, eF: 0.46, gN: 64, xN: 0.48, gF: 34, xF: 0.44 }, 'out'],
      [0.74, { hipTwist: 0, twist: 1, aN: 121, w: -180 }, 'io'],
      [0.88, { hip: 12, spine: 8, chest: 4, head: -14, twist: 0.65, hipTwist: -0.35, aN: 78, eN: 0.7, w: -256, wZ: 1, aF: 44, gN: 96, xN: 0.6, gF: 38, xF: 0.52 }, 'in'],
      // ... and thrown open. The leg kicks back against the arm.
      [1, { hip: 9, spine: 3, chest: -1, head: -4, twist: 0.15, hipTwist: -0.5, aN: 14, eN: 1, w: -340, aF: 34, eF: 0.8, gN: 126, xN: 0.84, lNr: 42, gF: 34, xF: 0.6 }, 'lin'],
      [1.33, { hip: 3, spine: -4, chest: -7, head: 5, twist: -0.4, aN: -32, eN: 1.04, w: -394, aF: 28, eF: 0.9, gN: 142, xN: 0.95 }, 'lin'],
      [1.67, { hip: -1, spine: -8, chest: -11, head: 10, twist: -0.75, aN: -70, eN: 1.03, w: -440 }, 'lin'],
      [2, { hip: -4, spine: -10, chest: -13, head: 14, twist: -1, aN: -112, eN: 1, w: -494, aF: 20, eF: 0.98, gN: 152, xN: 0.99, gF: 28, xF: 0.64 }, 'out'],
      [2.2, { aN: -134, w: -530 }, 'out'],
      [2.52, { hip: -3, chest: -11, twist: -0.94, aN: -130, w: -523, gN: 147, gF: 32 }, 'io'],
      [3, { ...FLOAT, w: -426 }, 'io'],
    ],
  },

  dair: {
    kind: 'attack', lag: { head: 0.05, armF: 0.05 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Bent backwards like a bow, heels behind, the free hand marks the spot below.
      [0.46, { hipX: 4, hip: -20, spine: -14, chest: -14, neck: -2, head: 34, twist: -0.95, hipTwist: -0.45, aN: -134, eN: 0.76, w: -214, aF: 42, eF: 0.98, gN: 148, xN: 0.7, lNr: 44, gF: 124, xF: 0.62, lFr: 34 }, 'out'],
      [0.72, { hip: -17, hipTwist: 0.1, twist: -1, aN: -142, w: -232 }, 'io'],
      [0.89, { hip: 0, spine: -2, chest: -4, head: 8, twist: -0.5, hipTwist: 0.35, aN: -88, eN: 0.88, w: -158, gN: 128, xN: 0.64, gF: 92, xF: 0.56 }, 'in'],
      [1, { hip: 14, spine: 8, chest: 5, head: -12, twist: 0.1, aN: -18, eN: 1, w: -48, aF: 110, eF: 0.8, gN: 112, xN: 0.58, gF: 66, xF: 0.5 }, 'lin'],
      [1.25, { hip: 26, spine: 17, chest: 12, head: -22, twist: 0.6, aN: 34, eN: 1.04, w: 26, aF: 150, eF: 0.86, gN: 100, xN: 0.54, gF: 50, xF: 0.48 }, 'lin'],
      [1.5, { hip: 33, spine: 22, chest: 15, head: -26, twist: 0.9, aN: 68, w: 70, aF: 182 }, 'lin'],
      // Folded over the blade, the whole body behind the point.
      [1.86, { hipX: 0, hip: 37, spine: 24, chest: 16, head: -28, twist: 1, aN: 88, eN: 1.02, w: 98, aF: 204, eF: 0.94, gN: 96, xN: 0.52, gF: 40, xF: 0.48 }, 'out'],
      [2.4, { hip: 33, spine: 22, twist: 0.94, aN: 85, w: 93, aF: 197 }, 'io'],
      [3, FLOAT, 'io'],
    ],
  },

  recovery: {
    kind: 'attack', lag: { head: 0.02 },
    keys: [
      [0, { ...FLOAT, spin: 0, wZ: 1, face: 'effort' }],
      // Winds himself up like a top, knees pulled in.
      [0.5, { spin: 10, hipY: 5, hip: 18, spine: 15, chest: 8, head: -25, twist: -1, hipTwist: -0.65, aN: 148, eN: 0.94, w: 168, aF: 66, eF: 0.6, gN: 72, xN: 0.44, lNr: 24, gF: 36, xF: 0.42, lFr: 20 }, 'out'],
      [0.8, { hipTwist: -0.2, twist: -1, aN: 144, w: 160 }, 'io'],
      // Long and narrow, and the blade goes round him. Going away from the viewer it is drawn behind. He wobbles like the top he is, and the knee
      // in front changes with every half turn: that is what makes it a turn.
      [1, { spin: -14, hipY: 0, hip: 2, spine: 0, chest: -1, head: 0, twist: 0, hipTwist: 0.4, aN: 52, eN: 0.66, w: 58, aF: -70, eF: 0.9, gN: 94, xN: 0.98, lNr: 50, gF: 48, xF: 0.48, lFr: 34 }, 'in'],
      [1.11, { twist: 0.95, hipTwist: 0.6, aN: -4, eN: 1, w: -2 }, 'lin'],
      [1.22, { twist: 0.5, aN: -68, eN: 0.66, w: -68, wZ: -1 }, 'lin'],
      [1.33, { spin: 0, twist: -0.6, hipTwist: -0.5, aN: -134, eN: 0.7, w: -134, gN: 60, xN: 0.6, gF: 74, xF: 0.8 }, 'lin'],
      [1.44, { spin: 13, twist: -0.98, aN: -192, eN: 1, w: -194, wZ: 1, aF: -86, gN: 38, xN: 0.48, lNr: 34, gF: 90, xF: 0.98, lFr: 50 }, 'lin'],
      [1.56, { twist: -0.2, hipTwist: 0, aN: -258, eN: 0.56, w: -260 }, 'lin'],
      [1.67, { spin: -4, twist: 0.6, hipTwist: 0.45, aN: -318, eN: 0.84, w: -322, aF: -40, eF: 0.8, gN: 70, xN: 0.66, gF: 80, xF: 0.8 }, 'lin'],
      // The last half turn goes up, and he hangs from the point of it with his back arched and his heels behind him.
      [1.82, { spin: -8, twist: 0.85, aN: -392, eN: 1.02, w: -398, aF: 60 }, 'lin'],
      [2, { spin: 4, hipX: 5, hip: 6, spine: -9, chest: -13, neck: -4, head: -6, twist: 0.4, hipTwist: 0.1, aN: -436, eN: 1.05, w: -448, aF: 150, eF: 1, gN: 128, xN: 0.9, lNr: 52, gF: 112, xF: 0.72, lFr: 50, sy: 1.05, sx: 0.95 }, 'out'],
      [2.2, { aN: -444, w: -464, gN: 138, xN: 0.82, gF: 120, xF: 0.64, aF: 160 }, 'out'],
      [2.46, { spin: 3, hipX: 4, aN: -440, w: -458, aF: 154, gN: 133, xN: 0.84, gF: 114, xF: 0.66, sy: 1, sx: 1 }, 'io'],
      [3, { ...FLOAT, spin: 0, aN: -336, w: -426 }, 'io'],
    ],
  },

  gpound: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Both hands lift the pommel over the head, the point already looks down.
      [0.5, { hipX: 3, hipY: -5, hip: -14, spine: -10, chest: -10, head: 24, twist: -0.25, hipTwist: -0.1, aN: -72, eN: 0.84, w: 100, aF: -80, eF: 0.8, gN: 128, xN: 0.6, lNr: 36, gF: 98, xF: 0.54, lFr: 30, handF: 'grip' }, 'out'],
      [0.84, { hipY: -7, aN: -78, w: 95, aF: -85, eF: 0.92 }, 'io'],
      [1.04, PLUNGE, 'in'],
      [1.98, { ...PLUNGE, gN: 139, gF: 111 }, 'lin'],
      // The point stops, the body does not.
      [2, { hipX: -2, hipY: 25, hip: 26, spine: 18, chest: 12, head: -30, twist: 0.05, hipTwist: 0, aN: 62, eN: 0.66, w: 90, aF: 58, eF: 0.63, lNx: -27, lNy: 0, lNr: 14, lFx: 25, lFy: 0, lFr: 0 }, 'in'],
      [2.12, { hipY: 30, head: -36 }, 'out'],
      [2.5, { hipY: 26, aN: 60, w: 90, aF: 60, eF: 0.58, lNx: -27, lNy: 0, lFx: 25, lFy: 0 }, 'io'],
      [2.75, { hipX: -6, hipY: 14, hip: 6, spine: 6, chest: 3, head: -8, twist: -0.5, aN: 48, eN: 0.8, w: 40, aF: 40, eF: 0.7, lFx: 22, lFy: -5 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },
};
