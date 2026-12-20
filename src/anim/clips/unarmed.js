// Unarmed clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// Scrappy martial arts: a fist, a foot, a fist again. Nothing is pretty for its own sake, but everything has the whole body behind it.

/** The ready stance of common.js. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2,
  lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, aN: 76, eN: 0.6, hN: -18, aF: 16, eF: 0.6, hF: -20,
};
/** Floating with the arms spread. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 6, chest: 5, neck: 2, head: -11, twist: -0.1, hipTwist: -0.1,
  gN: 110, xN: 0.76, lNr: 28, gF: 60, xF: 0.64, lFr: 14, aN: 122, eN: 0.76, hN: 0, aF: 4, eF: 0.76, hF: 0,
};
/** Flat in the air, elbow first, and looking where it goes. */
const DROP = {
  spin: 78, y: 26, hipX: 0, hipY: 0, hip: 4, spine: -4, chest: -6, neck: -8, head: -46, twist: 0.4, hipTwist: 0.2, aN: -56, eN: 0.3, hN: 0, aF: -166, eF: 0.96, hF: 0,
  gN: 98, xN: 0.98, lNr: 46, gF: 62, xF: 0.62, lFr: 36,
};

export default {
  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // The front hand, straight from the chin, with the shoulder behind it.
  nlight: {
    kind: 'attack', trail: 'handF', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.42, { hipX: -5, hipY: 7.5, hip: -2, spine: 2, chest: 2, head: -2, twist: 0.3, hipTwist: 0, aF: 34, eF: 0.36, hF: -40, aN: 34, eN: 0.5, hN: -50, lFx: 18, lFy: 0 }, 'out'],
      [0.78, { hipX: -1, twist: 0.25, hipTwist: -0.35, aF: 30, eF: 0.34, lFx: 26, lFy: -6, lFr: -12 }, 'io'],
      [1, { hipX: 7, hipY: 8, hip: 6, spine: 5, chest: 3, head: -12, twist: -0.6, hipTwist: -0.5, aF: -2, eF: 0.88, hF: 0, aN: 38, eN: 0.46, lNr: 16, lFx: 33, lFy: 0, lFr: 0 }, 'in'],
      [1.34, { hipX: 13, hipY: 9.5, hip: 10, spine: 7, chest: 4, head: -18, twist: -1, hipTwist: -0.6, aF: -5, eF: 1.05, aN: 34, eN: 0.44, lNr: 34 }, 'out'],
      [2, { hipX: 14, hipY: 10, aF: -4, eF: 1.03, aN: 32, lNr: 36 }, 'out'],
      [2.36, { hipX: 12, hipY: 9, twist: -0.94, aF: -1, eF: 1, aN: 34, lNx: -19, lNr: 30, lFx: 33, lFy: 0 }, 'io'],
      [2.7, { hipX: 4, twist: -0.5, aF: 16, eF: 0.5, hF: -24, lNr: 8, lFx: 25, lFy: -5 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },

  // Walks in behind the sole of a boot.
  slight: {
    kind: 'attack', trail: 'footN', lag: { head: 0.05, arms: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.3, { hipX: 4, hipY: 8, hip: 6, spine: 7, chest: 5, head: -14, twist: -0.1, hipTwist: -0.4, lNx: -21, lNy: 0, lNr: 34, lFx: 18, lFy: 0 }, 'io'],
      // The knee comes up to the chest, the body already leans away from it.
      [0.72, { hipX: 4, hipY: 4, hip: -8, spine: 4, chest: 4, head: 0, twist: 0.35, hipTwist: -0.2, gN: 16, xN: 0.42, lNr: 6, aN: 96, eN: 0.62, aF: 6, eF: 0.6, lFx: 14, lFy: -3, lFr: 4 }, 'io'],
      [1, { hipX: 8, hipY: 3, hip: -20, spine: -2, chest: 2, head: 12, twist: -0.1, hipTwist: 0.6, gN: 2, xN: 0.86, lNr: -2, aN: 124, eN: 0.8, aF: 20, eF: 0.62 }, 'in'],
      [1.34, { hipX: 12, hipY: 4, hip: -28, spine: -6, chest: 0, head: 22, twist: -0.5, hipTwist: 0.85, gN: -4, xN: 1.02, lNr: -4, aN: 150, eN: 0.94, aF: 34, eF: 0.62, lFx: 10, lFy: -2, lFr: 14 }, 'out'],
      [1.8, { gN: -2, hip: -27, lFx: 8, lFy: 0, lFr: 10 }, 'out'],
      [2.3, { hipX: 11, hip: -25, head: 20, gN: 1, xN: 0.99, aN: 144, lFx: 8, lFy: 0 }, 'io'],
      [2.56, { hipX: 8, hip: -8, spine: 2, head: 2, twist: -0.1, hipTwist: 0.2, gN: 28, xN: 0.5, lNr: 12, aN: 104, eN: 0.66 }, 'io'],
      [2.78, { lFx: 14, lFy: -4 }, 'io'],
      [3, GUARD, 'io'],
    ],
  },

  // Down on one hand, and the other leg takes the floor away.
  dlight: {
    kind: 'attack', trail: 'footN', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.48, { hipX: 0, hipY: 24, hip: 22, spine: 14, chest: 8, head: -30, twist: -0.8, hipTwist: -0.8, aN: 120, eN: 0.96, hN: 0, aF: 60, eF: 0.8, lNx: -35, lNy: -2, lNr: 50, lFx: 8, lFy: 0 }, 'out'],
      [0.78, { hipX: -3, hipY: 28, hip: 2, spine: 4, chest: 4, head: -8, twist: -0.6, hipTwist: -0.3, aN: 112, eN: 1, lNx: -36, lNr: 40, lFx: 6, lFr: 14, handN: 'open' }, 'io'],
      [1, { hipX: 0, hipY: 30, hip: -26, spine: -4, chest: 2, head: 16, twist: 0, hipTwist: 0.5, aN: 102, eN: 0.86, hN: -40, aF: 20, eF: 0.7, lNx: 42, lNy: -3, lNr: -14, lFx: 9, lFr: 34 }, 'in'],
      [1.33, { hipX: 1, hipY: 29, hip: -38, spine: -8, chest: 2, head: 28, twist: 0.2, hipTwist: 0.9, aN: 98, eN: 0.86, aF: 8, eF: 0.8, lNx: 55, lNy: -4, lNr: -30, lFx: 10, lFr: 38 }, 'lin'],
      // The heel comes up at the end: that is what pops them off the ground.
      [2, { hipX: 0, hip: -41, hipTwist: 1, lNx: 53, lNy: -16, lNr: -34, aF: 2 }, 'out'],
      [2.26, { hipX: 0, hip: -39, hipTwist: 0.95, lNx: 52, lNy: -13, aN: 99, lFx: 10, lFy: 0 }, 'io'],
      [2.6, { hipX: 0, hipY: 19, hip: 4, spine: 6, chest: 5, head: -10, twist: -0.1, hipTwist: 0.2, aN: 108, eN: 0.8, hN: 0, aF: 16, lNx: 8, lNy: -8, lNr: 0, lFx: 13, lFr: 10 }, 'io'],
      [3, { ...GUARD, handN: 'fist' }, 'io'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Hugs himself, then unwinds with both arms out: the front fist goes back while the back fist comes to the front.
  nair: {
    kind: 'attack', trail: ['handN', 'handF'], lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.55, { hip: 12, spine: 14, chest: 10, head: -20, twist: 1, hipTwist: 0.6, aN: 64, eN: 0.36, aF: 96, eF: 0.34, gN: 64, xN: 0.44, gF: 38, xF: 0.42 }, 'io'],
      [0.8, { hipTwist: 0.2, twist: 1 }, 'io'],
      [1, { hip: 4, spine: 3, chest: 1, head: -5, twist: 0.8, hipTwist: -0.2, aN: -4, eN: 1.02, aF: 176, eF: 0.96, gN: 84, xN: 0.62, gF: 60, xF: 0.6 }, 'in'],
      [1.33, { twist: 0.2, aN: 46, eN: 0.86, aF: 222, eF: 0.82 }, 'lin'],
      [1.67, { twist: -0.6, hipTwist: -0.5, aN: 128, eN: 0.86, aF: 312, eF: 0.84 }, 'lin'],
      [2, { hip: -3, spine: -3, chest: -3, head: 4, twist: -0.95, aN: 156, eN: 1.03, aF: 340, eF: 1.03, gN: 118, xN: 0.92, lNr: 42, gF: 44, xF: 0.62 }, 'out'],
      [2.16, { aN: 164, aF: 349 }, 'out'],
      [2.46, { twist: -0.88, aN: 159, aF: 344, gN: 114, gF: 48 }, 'io'],
      [3, { ...FLOAT, aF: 364 }, 'io'],
    ],
  },

  // The whole body behind one heel.
  sair: {
    kind: 'attack', trail: 'footN', lag: { head: 0.04, arms: 0.05 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      [0.55, { spin: 8, hip: 12, spine: 14, chest: 8, head: -20, twist: -0.3, hipTwist: -0.4, gN: 40, xN: 0.34, lNr: 10, gF: 64, xF: 0.4, lFr: 20, aN: 60, eN: 0.5, aF: 10, eF: 0.5 }, 'out'],
      [0.8, { spin: 6, hipTwist: 0.1 }, 'io'],
      [1, { spin: -14, hip: -8, spine: 0, chest: 0, head: 4, twist: -0.2, hipTwist: 0.6, gN: 18, xN: 0.86, lNr: 4, gF: 84, xF: 0.42, aN: 120, eN: 0.8, aF: -10, eF: 0.7 }, 'in'],
      [1.33, { spin: -24, hipX: 4, hip: -18, spine: -4, chest: 0, head: 16, twist: -0.6, hipTwist: 0.95, gN: 14, xN: 1.03, lNr: 0, gF: 100, xF: 0.44, lFr: 34, aN: 160, eN: 0.98, aF: -24, eF: 0.8 }, 'out'],
      [2, { spin: -25, gN: 15, xN: 1.02 }, 'lin'],
      [2.36, { spin: -22, hip: -16, gN: 18, xN: 0.99, aN: 154, gF: 98 }, 'io'],
      [2.66, { spin: -8, hip: -2, hipTwist: 0.3, gN: 44, xN: 0.56, lNr: 16, aN: 130, eN: 0.8 }, 'io'],
      [3, { ...FLOAT, spin: 0 }, 'io'],
    ],
  },

  // Heel up to the sky, heel down.
  dair: {
    kind: 'attack', trail: 'footN', lag: { head: 0.05 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // The knee first, folded, and only then the leg: a calm way up, so that the way down is the fast one.
      [0.38, { hipX: 0, hip: -6, spine: 2, chest: 4, head: 0, twist: 0.2, hipTwist: 0.2, gN: 26, xN: 0.4, lNr: 14, gF: 88, xF: 0.74, aN: 122, eN: 0.8, aF: 24, eF: 0.66 }, 'io'],
      [0.74, { hipX: -2, hip: -23, spine: -4, chest: 2, head: 14, twist: 0.3, hipTwist: 0.5, gN: -62, xN: 0.86, lNr: 2, gF: 96, xF: 0.8, lFr: 30, aN: 130, eN: 0.86, aF: 40, eF: 0.7 }, 'io'],
      [0.86, { hip: -27, gN: -76, xN: 1.03 }, 'out'],
      [1, { hip: -14, spine: 0, head: 6, hipTwist: 0.3, gN: -4, xN: 1.04, lNr: -8, aN: 110, aF: 4, eF: 0.8 }, 'in'],
      [1.33, { hipX: 2, hip: 4, spine: 5, chest: 4, head: -6, twist: -0.2, gN: 54, aN: 172, eN: 0.94, aF: -26, eF: 0.9, gF: 112, xF: 0.62 }, 'lin'],
      [1.67, { hip: 10, spine: 8, chest: 6, head: -12, twist: -0.4, gN: 72, aN: 196, aF: -38 }, 'out'],
      [2, { hip: 13, spine: 9, chest: 7, head: -14, twist: -0.5, gN: 78, xN: 1.03, aN: 206, eN: 1, aF: -44, eF: 0.96, gF: 124, xF: 0.56, lFr: 44 }, 'out'],
      [2.4, { hip: 11, gN: 75, aN: 201, aF: -40 }, 'io'],
      [3, { ...FLOAT, aN: 122 }, 'io'],
    ],
  },

  // Knee and fist to the sky.
  recovery: {
    kind: 'attack', trail: 'handN', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      [0.6, { hipY: 5, hip: 20, spine: 18, chest: 10, head: -30, twist: -0.85, hipTwist: -0.5, aN: 118, eN: 0.72, hN: -30, aF: 20, eF: 0.5, gN: 96, xN: 0.46, lNr: 24, gF: 46, xF: 0.42, lFr: 16 }, 'out'],
      [0.86, { hipTwist: 0, aN: 112 }, 'io'],
      [1, { hipY: 0, hip: 6, spine: 2, chest: 0, head: -10, twist: 0, hipTwist: 0.4, aN: 20, eN: 0.66, hN: 0, aF: 70, eF: 0.6, gN: 60, xN: 0.46, gF: 84, xF: 0.8 }, 'in'],
      [1.12, { hip: -3, spine: -4, chest: -4, head: 4, twist: 0.5, aN: -58, eN: 0.94, aF: 112, eF: 0.8, gN: 24, xN: 0.46, lNr: 20, gF: 94, xF: 0.98, lFr: 50 }, 'lin'],
      [1.3, { hip: -6, spine: -6, chest: -6, head: 8, twist: 0.75, aN: -84, eN: 1.05, aF: 126, eF: 0.9, gN: 16, gF: 98, xF: 1 }, 'out'],
      [2, { hip: -4, aN: -88, eN: 1.04, aF: 130, gN: 22 }, 'lin'],
      [2.36, { hip: -2, twist: 0.6, aN: -84, eN: 1, aF: 124, gN: 34, xN: 0.5 }, 'io'],
      [3, FLOAT, 'io'],
    ],
  },

  // Elbow drop. He lies down on them.
  gpound: {
    kind: 'attack', trail: [], lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, y: 0, face: 'effort' }],
      [0.5, { spin: -14, y: -6, hip: -10, spine: -8, chest: -8, head: 14, twist: -0.5, aN: -78, eN: 0.96, aF: -60, eF: 0.8, gN: 112, xN: 0.6, gF: 80, xF: 0.5 }, 'out'],
      [0.9, { spin: 30, y: 4, aN: -70, eN: 0.5 }, 'in'],
      [1.05, DROP, 'out'],
      [1.98, { ...DROP, gN: 95, gF: 66 }, 'lin'],
      [2, { spin: 84, y: 33 }, 'lin'],
      [2.14, { spin: 88, y: 38, gN: 88, xN: 0.96, gF: 72, xF: 0.84, aF: -196, head: -54 }, 'out'],
      [2.42, { spin: 82, y: 31, aN: -50, eN: 0.36, gN: 74, xN: 0.6, gF: 58, xF: 0.5 }, 'io'],
      // Pushes himself up, knees first.
      [2.6, { spin: 46, y: 14, hip: 10, spine: 10, chest: 6, neck: 0, head: -24, twist: 0.1, aN: 24, eN: 0.8, hN: -20, aF: 16, eF: 0.8, gN: 42, xN: 0.44, lNr: 10, gF: 18, xF: 0.44, lFr: 6 }, 'in'],
      [2.8, { spin: 0, y: 0, hipX: -3, hipY: 19, hip: 14, spine: 12, chest: 7, neck: 2, head: -22, twist: -0.25, hipTwist: -0.2, aN: 78, eN: 0.76, hN: -10, aF: 40, eF: 0.7, lNx: -20, lNy: 0, lNr: 10, lFx: 17, lFy: 0, lFr: 0 }, 'out'],
      [3, { ...GUARD, spin: 0 }, 'io'],
    ],
  },

  // ── Plain heavies. The wind-up stands at t 0.65 for as long as the button is down ─────────────────────────────────────────────────────────

  // The biggest stretch of the day.
  nsig: {
    kind: 'attack', trail: ['handN', 'handF'], lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.5, { hipX: -4, hipY: 24, hip: 22, spine: 16, chest: 8, head: -52, twist: -0.35, hipTwist: -0.1, aN: 88, eN: 0.78, hN: -60, aF: 62, eF: 0.8, hF: -50, lNx: -23, lFx: 23, handN: 'open', handF: 'open' }, 'io'],
      [0.65, { hipX: -5, hipY: 28, hip: 26, spine: 18, head: -58, aN: 92, eN: 0.82, aF: 66, eF: 0.84 }, 'io'],
      [0.84, { hipX: -3, hipY: 29, hip: 22, hipTwist: 0.05 }, 'io'],
      [1, { hipX: 6, hipY: 7, hip: 2, spine: 0, chest: -2, head: -14, twist: -0.3, aN: -68, eN: 0.94, hN: -40, aF: -50, eF: 0.94, hF: -40, lNr: 34, lFr: 26 }, 'in'],
      [1.25, { hipX: 6, hipY: 0, hip: -5, spine: -4, chest: -6, head: -8, twist: -0.7, aN: -106, eN: 1.06, hN: -50, aF: -78, eF: 1.06, hF: -60, lNr: 52, lFx: 22, lFr: 42, sy: 1.06, sx: 0.95 }, 'out'],
      [2, { hipY: 0, hip: -7, spine: -6, chest: -9, head: -6, twist: -0.8, aN: -110, aF: -75, sy: 1.02, sx: 0.98 }, 'out'],
      // ... and opens into a good long yawn.
      [2.2, { aN: -128, aF: -56, eN: 1, eF: 1, sy: 1, sx: 1 }, 'out'],
      [2.5, { hipX: 2, hipY: 1.5, hip: -6, aN: -131, aF: -53, lNx: -23, lNy: 0, lNr: 38, lFx: 22, lFy: 0, lFr: 28 }, 'io'],
      [2.78, { hipY: 7, hip: 2, spine: 3, chest: 2, head: -8, aN: -224, eN: 0.8, aF: 10, eF: 0.7, hN: -20, hF: -20, lNr: 8, lFx: 21, lFy: -4, lFr: 6 }, 'io'],
      [3, { ...GUARD, aN: -284, handN: 'fist', handF: 'fist' }, 'io'],
    ],
  },

  // One honest punch, from far, far behind.
  ssig: {
    kind: 'attack', trail: 'handN', lag: { head: 0.05, armF: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.48, { hipX: -10, hipY: 7, hip: -14, spine: -8, chest: -8, head: 22, twist: -1, hipTwist: -0.6, aN: 186, eN: 0.94, hN: 0, aF: -14, eF: 0.94, hF: 0, lNx: -17, gF: 22, xF: 0.5, lFr: 4 }, 'io'],
      [0.65, { hipX: -12, hipY: 8, hip: -17, aN: 194, gF: 14, xF: 0.48 }, 'io'],
      [0.82, { hipX: -6, hip: -8, hipTwist: 0.1, twist: -1, aN: 190, gF: 34, xF: 0.86, lFr: 0 }, 'io'],
      [0.92, { hipX: 2, hipY: 11, hip: 0, spine: 0, head: 2, twist: -0.4, hipTwist: 0.4, aN: 236, eN: 0.5, lNr: 20 }, 'in'],
      [1, { hipX: 11, hipY: 15, hip: 9, spine: 7, chest: 3, head: -14, twist: 0.3, hipTwist: 0.6, aN: 344, eN: 0.92, aF: 80, eF: 0.8, lNr: 36, lFx: 44, lFy: 0, lFr: 0 }, 'lin'],
      [1.25, { hipX: 17, hipY: 18, hip: 16, spine: 11, chest: 7, head: -27, twist: 0.85, hipTwist: 0.65, aN: 357, eN: 1.06, aF: 140, eF: 0.84, lNx: -24, lNy: -3, lNr: 56, sx: 1.04, sy: 0.97 }, 'lin'],
      [2, { hipX: 20, hipY: 19.5, twist: 1, aN: 361, eN: 1.04, aF: 162, eF: 0.94, lNx: -24, lNy: 0, lNr: 60, sx: 1, sy: 1 }, 'out'],
      [2.45, { hipX: 18, hipY: 18, twist: 0.94, aN: 363, eN: 1, aF: 158, lNx: -24, lNy: 0, lNr: 54, lFx: 44, lFy: 0 }, 'io'],
      [2.76, { hipX: 6, hipY: 11, twist: 0.2, aN: 396, eN: 0.7, lNr: 14, lFx: 30, lFy: -8, lFr: 8 }, 'io'],
      [3, { ...GUARD, aN: 436 }, 'io'],
    ],
  },

  // Arms crossed, and then everybody gets a palm.
  dsig: {
    kind: 'attack', trail: ['handN', 'handF'], lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, y: 0, face: 'effort' }],
      [0.48, { hipX: 0, hipY: 13, hip: 10, spine: 13, chest: 10, head: -20, twist: 0.1, hipTwist: 0, aN: 16, eN: 0.48, hN: -60, aF: 150, eF: 0.3, hF: 60, lNx: -9, lNy: 0, lNr: 10, lFx: 10, lFy: 0 }, 'io'],
      [0.65, { hipY: 17, hip: 13, spine: 15, chest: 12, head: -24, aN: 10, eN: 0.44 }, 'io'],
      // A hop, so that the landing has something to fall from.
      [0.86, { y: -16, hipY: 0, hip: 2, spine: 5, chest: 4, head: -8, aN: -30, eN: 0.6, aF: 214, eF: 0.5, lNx: -18, lNr: 34, lFx: 18, lFr: 30 }, 'io'],
      [1, { y: 0, hipX: 0, hipY: 21, hip: 3, spine: 5, chest: 2, head: -9, twist: -0.6, aN: -190, eN: 0.94, hN: 40, aF: 26, eF: 0.94, hF: -40, lNx: -34, lNy: 0, lNr: 0, lFx: 34, lFy: 0, lFr: 0, handN: 'open', handF: 'open' }, 'in'],
      [1.25, { hipY: 28, hip: 1, spine: 3, chest: 0, head: -5, twist: -0.85, aN: -200, eN: 1.06, hN: 72, aF: 18, eF: 1.06, hF: -70, sx: 1.05, sy: 0.95 }, 'out'],
      [2, { hipY: 27, aN: -197, eN: 1.05, aF: 14, eF: 1.05, sx: 1, sy: 1 }, 'out'],
      [2.46, { hipY: 25, aN: -201, eN: 1.02, aF: 18, eF: 1.02, lNx: -34, lNy: 0, lFx: 34, lFy: 0 }, 'io'],
      [2.74, { hipY: 14, spine: 5, chest: 3, twist: -0.5, aN: -250, eN: 0.8, hN: 0, aF: 20, eF: 0.8, hF: -20, lNx: -25, lNy: -7, lFx: 28, lFy: -2 }, 'io'],
      [3, { ...GUARD, aN: -284, handN: 'fist', handF: 'fist' }, 'io'],
    ],
  },
};
