// Longbow clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// The far hand holds the bow, the near one works the string. `w` is the direction of the upper limb, the arrow leaves 90 degrees clockwise of it.
// With wO 1 the near hand sits on the string and `draw` moves it; bN below 0 lifts that elbow, which is what makes a draw look like archery.
// An arrow is on the string as soon as `draw` is above 0.03.

/** The ready stance of common.js with an arrow on the string, pointing at the floor. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.4, hipTwist: -0.24, lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0,
  aF: 42, eF: 0.8, w: -52, wZ: 1, wO: 1, draw: 0.12, aN: 60, eN: 0.6, bN: 1, handN: 'grip',
};
/** Floating with the bow up in front and the free arm out behind. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.3, hipTwist: -0.1, gN: 110, xN: 0.78, lNr: 28, gF: 62, xF: 0.66, lFr: 14,
  aF: 14, eF: 0.84, w: -74, wZ: 1, wO: 0, draw: 0, aN: 118, eN: 0.8, bN: 1, handN: 'open',
};
/** The hand has let go of the string and there is no arrow on it. Repeated where a follow-through ends, or the hand would creep back. */
const EMPTY = { wO: 0, draw: 0 };

/** Riding the bow like a board: a foot on each limb, one hand on the grip between them, the other one up for balance. */
const BOARD = {
  hipX: -4, hipY: 8, hip: 38, spine: 24, chest: 14, neck: 0, head: -38, twist: -0.55, hipTwist: -0.3, aF: 112, eF: 0.8, w: 2, aN: 214, eN: 1,
  lNx: -13, lNy: -17, lNr: 2, lFx: 31, lFy: -17, lFr: 0,
};
/** The same board carving up in front of him: nose high, weight back, the free arm swung over the top. */
const CARVE = {
  hipX: -15, hipY: 13, hip: 8, spine: 20, chest: 16, neck: 0, head: -24, twist: -0.8, hipTwist: -0.4, aF: 82, eF: 0.84, w: -24, aN: 286, eN: 1,
  lNx: -2, lNy: -18, lNr: -18, lFx: 35, lFy: -38, lFr: -26,
};
/** Head first behind a drawn bow. Drawn upright, `spin` turns it over. */
const DIVE = {
  spin: 180, x: 8, y: -14, hipX: 0, hipY: 0, hip: 0, spine: -3, chest: -5, neck: -4, head: -18, twist: -0.85, hipTwist: -0.3, aF: -92, eF: 0.98, w: -183, wO: 1, draw: 1.04, aN: -70, eN: 0.6, bN: -0.8,
  gN: 97, xN: 0.98, lNr: 50, gF: 60, xF: 0.64, lFr: 40,
};

export default {
  // ── Carrying it ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  hold: { kind: 'hold', frames: 84, sway: 0.25, keys: [[0, { aF: 42, eF: 0.8, w: -52, wO: 1, draw: 0.12, aN: 60, eN: 0.6, handF: 'grip', handN: 'grip' }], [42, { aF: 47, eF: 0.78, w: -48, draw: 0.16 }]] },
  holdRun: { kind: 'hold', keys: [[0, { aF: 100, eF: 0.84, w: -14, wZ: -1, wO: 0, draw: 0, aN: 84, eN: 0.58, handF: 'grip', handN: 'fist' }]] },
  holdAir: { kind: 'hold', frames: 40, keys: [[0, { aF: 14, eF: 0.84, w: -74, wO: 0, draw: 0, aN: 118, eN: 0.8, handF: 'grip', handN: 'open' }], [20, { aF: 18, w: -70, aN: 112 }]] },

  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // The whole archer is one swinging limb: the back leg flies up behind, against the bow, and the string sings.
  nlight: {
    kind: 'attack', lag: { head: 0.05, armN: 0.06 }, events: [[1.33, 'sfx', { name: 'arrow.shoot', vol: 0.35, rate: 1.5 }]],
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.12, EMPTY, 'io'],
      // Closed: the bow goes back over the near shoulder, behind his back.
      [0.5, { hipX: -7, hipY: 10, hip: 2, spine: 5, chest: 4, head: -10, twist: 1, hipTwist: 0.5, aF: 198, eF: 0.46, w: -136, wZ: -1, aN: 10, eN: 0.78, lFx: 15, lFy: 0 }, 'io'],
      [0.74, { hipX: -3, hipTwist: 0, twist: 1, aF: 206, w: -150, lFx: 27, lFy: -8, lFr: -16 }, 'io'],
      // Backhand: the body opens and throws the arm, the limb comes last.
      [1, { hipX: 7, hipY: 11, hip: 5, spine: 4, chest: 1, head: -6, twist: -0.1, hipTwist: -0.45, aF: 308, eF: 0.84, w: -82, wZ: 1, aN: 64, eN: 0.8, lFx: 35, lFy: -1, lFr: -6 }, 'in'],
      [1.33, { hipX: 13, hipY: 13, hip: 8, spine: 4, chest: 0, head: -8, twist: -0.8, hipTwist: -0.6, aF: 350, eF: 1.04, w: -6, draw: -0.2, aN: 144, eN: 0.94, lNx: -30, lNy: -10, lNr: 62, lFx: 37, lFy: 0, lFr: 0 }, 'lin'],
      [1.5, { draw: 0.02 }, 'lin'],
      [1.7, { hipX: 20, hipY: 11, hip: 17, spine: 4, chest: -2, head: -14, twist: -1, aF: 366, eF: 1, w: 40, draw: -0.14, aN: 180, lNx: -34, lNy: -24, lNr: 88 }, 'out'],
      [2.08, { ...EMPTY, aF: 368, w: 25, aN: 188, eN: 1, lNx: -35, lNy: -28, lNr: 94 }, 'out'],
      [2.4, { ...EMPTY, hipX: 18, hipY: 10.5, hip: 15, aF: 366, w: 30, aN: 182, lNx: -34, lNy: -25, lNr: 90, lFx: 37, lFy: 0 }, 'io'],
      [2.74, { hipX: 4, hip: 5, lNx: -19, lNy: 0, lNr: 16, lFx: 26, lFy: -7, lFr: 8, aN: 112, eN: 0.62, draw: 0, wO: 0.2 }, 'io'],
      [3, { ...GUARD, aF: 402 }, 'io'],
    ],
  },

  // The picture of an archer. Both arms go up together, the string comes to the cheek, and then there is time to look down the arrow.
  slight: {
    kind: 'attack', trail: [], lag: { head: 0.04 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.47, { hipX: -5, hipY: 8, hip: 0, spine: 2, chest: 2, neck: 1, head: -4, twist: -0.85, hipTwist: -0.45, aF: -5, eF: 0.82, w: -92, draw: 0.4, bN: -0.3, lNx: -21, lFx: 24, lFy: -9, lFr: -16 }, 'io'],
      // Full draw: elbow high behind the head, chest open, weight on the back leg.
      [0.7, { hipX: -12, hipY: 13, hip: -8, spine: 0, chest: 3, neck: 1, head: 4, twist: -1, hipTwist: -0.6, aF: -3, eF: 0.84, w: -91, draw: 1.06, bN: -1, lNx: -23, lFx: 24, lFy: 0, lFr: 0 }, 'out'],
      [0.97, { hipX: -13, hipY: 13.5, hip: -9, draw: 1.2, aF: -2, eF: 0.85, w: -90, wO: 1, aN: -40, eN: 0.5, bN: -1.05 }, 'io'],
      // The string snaps, the hand flies past the ear, the bow tips forward in an open fist. The first picture after the release already shows
      // it: at point-blank range the hitstop freezes it.
      [1, { hip: -10, chest: 0, draw: -0.12, wO: 0, w: -80, aN: -158, eN: 0.5, bN: 0, handN: 'open' }, 'lin'],
      [1.2, { hipX: -12, hip: -12, spine: -5, chest: -6, head: 12, aF: -15, eF: 1.02, w: -57, draw: 0, aN: -176, eN: 0.86, lFr: -14 }, 'out'],
      [2, { ...EMPTY, hipX: -12, hipY: 14, aF: -9, w: -60, aN: -186, eN: 1, lFr: -10 }, 'out'],
      [2.36, { ...EMPTY, hipX: -10, hip: -8, spine: -3, aF: -3, w: -56, aN: -182, lNx: -22, lFx: 24, lFy: 0, lFr: -4 }, 'io'],
      // And the next one out of the quiver.
      [2.7, { ...EMPTY, hipX: -3, hipY: 8, hip: 0, twist: -0.5, aF: 18, eF: 0.9, w: -54, aN: -250, eN: 0.6, bN: 1, lFx: 21, lFy: -5 }, 'io'],
      [3, { ...GUARD, aN: -300, handN: 'grip' }, 'io'],
    ],
  },

  dlight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, face: 'effort' }],
      [0.14, EMPTY, 'io'],
      // Reaches out flat over the floor and hooks the limb behind the ankles.
      [0.62, { hipX: 6, hipY: 23, hip: 25, spine: 16, chest: 10, head: -33, twist: -0.8, hipTwist: -0.4, aF: 31, eF: 1.02, w: 14, aN: 66, eN: 0.82, lNx: -20, lNr: 26, lFx: 22 }, 'io'],
      [0.88, { hipX: 10, hipY: 25, aF: 35, w: 21 }, 'io'],
      [1, { hipX: 8, hipY: 23, hip: 22, spine: 14, aF: 25, eF: 1.04, w: 6, hipTwist: 0.1 }, 'in'],
      // The back does the lifting: everything goes up and over.
      [1.33, { hipX: 0, hipY: 13, hip: 5, spine: 3, chest: 0, head: -6, twist: -0.4, aF: -22, eF: 1.05, w: -52, aN: 6, eN: 0.8, lNr: 4 }, 'lin'],
      [1.67, { hipX: -7, hipY: 8, hip: -8, spine: -7, chest: -8, head: 8, twist: -0.2, aF: -66, w: -108, aN: -44, lFr: -14 }, 'lin'],
      [2, { hipX: -11, hipY: 8, hip: -15, spine: -10, chest: -11, head: 16, twist: -0.1, aF: -98, eF: 1, w: -150, aN: -84, eN: 0.88, lFr: -28 }, 'out'],
      [2.16, { ...EMPTY, aF: -104, w: -160 }, 'out'],
      [2.26, { ...EMPTY, hipX: -10, hip: -13, aF: -102, w: -155, aN: -81, lNx: -20, lFx: 22, lFr: -24 }, 'io'],
      [2.63, { hipX: -5, hipY: 8, hip: 0, spine: 2, chest: 0, head: -4, aF: -32, w: -104, aN: -10, draw: 0, wO: 0.2 }, 'sp'],
      [3, GUARD, 'sp'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Curled around the bow ...
      [0.5, { hip: 14, spine: 14, chest: 10, head: -20, twist: -1, hipTwist: -0.5, aF: 72, eF: 0.36, w: -80, aN: 24, eN: 0.46, gN: 66, xN: 0.46, gF: 36, xF: 0.42 }, 'io'],
      [0.8, { hipTwist: -0.2, aF: 78, w: -76 }, 'io'],
      // ... and open like a revolving door: past the front, behind the body, to the back.
      [1, { hip: 3, spine: 3, chest: 0, head: -4, twist: -0.9, hipTwist: 0.3, aF: -2, eF: 1.04, w: -92, aN: 92, eN: 0.6, gN: 104, xN: 0.86, gF: 66, xF: 0.7 }, 'in'],
      [1.33, { twist: -0.35, hipTwist: 0.5, aF: -44, eF: 0.84, w: -90, aN: 60 }, 'lin'],
      [1.5, { wZ: -1 }, 'hold'],
      [1.67, { twist: 0.6, aF: -136, eF: 0.84, w: -92, aN: 16, eN: 0.84 }, 'lin'],
      [2, { hip: 8, spine: 4, chest: 2, head: -10, twist: 1, hipTwist: 0.6, aF: -164, eF: 1.05, w: -84, aN: 14, eN: 1, gN: 128, xN: 0.96, lNr: 44, gF: 52, xF: 0.6 }, 'out'],
      [2.16, { aF: -158, w: -70, aN: 20 }, 'out'],
      [2.44, { aF: -161, w: -76, aN: 17, twist: 0.92, gN: 124, gF: 55 }, 'io'],
      [2.66, { wZ: 1 }, 'hold'],
      [3, { ...FLOAT, aF: -346 }, 'io'],
    ],
  },

  sair: {
    kind: 'attack', trail: [], lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      [0.36, { hip: 6, spine: 4, chest: 4, neck: 0, head: -8, twist: -0.8, aF: 3, eF: 0.88, w: -87, wO: 1, draw: 0.4, bN: -0.3, handN: 'grip', aN: 60, eN: 0.6, gN: 76, xN: 0.56, gF: 44, xF: 0.5 }, 'io'],
      // Full draw in a tuck.
      [0.64, { hip: 5, spine: 1, chest: 3, neck: 0, head: -3, twist: -1, hipTwist: -0.4, aF: 1, eF: 0.92, w: -84, draw: 1.04, bN: -1, gN: 64, xN: 0.46, lNr: 20, gF: 32, xF: 0.42, lFr: 16 }, 'out'],
      [0.97, { spin: 0, hip: 3, aF: 3, eF: 0.93, draw: 1.18, wO: 1, aN: -40, eN: 0.5, bN: -1.05, gN: 62, xN: 0.45, gF: 31, xF: 0.41 }, 'io'],
      [1, { spin: -5, draw: -0.12, wO: 0, w: -78, aN: -154, eN: 0.5, bN: 0, handN: 'open', gN: 84, xN: 0.6, gF: 26, xF: 0.62 }, 'lin'],
      // The shot kicks him back and the legs apart.
      [1.33, { spin: -20, hip: -6, spine: -6, chest: -7, head: 9, aF: -4, eF: 1.05, w: -70, draw: 0, aN: -174, eN: 0.86, gN: 112, xN: 0.8, gF: 16, xF: 0.92, lFr: 10 }, 'out'],
      [2, { ...EMPTY, spin: -25, hip: -8, aF: 2, w: -60, aN: -186, eN: 1, gN: 122, xN: 0.88, gF: 11, xF: 0.98 }, 'out'],
      [2.36, { ...EMPTY, spin: -22, aF: 4, w: -57, aN: -182, gN: 119, gF: 15 }, 'io'],
      [3, { ...FLOAT, spin: 0, aN: -242 }, 'io'],
    ],
  },

  dair: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...FLOAT, face: 'effort' }],
      // Knees up, bow up ...
      [0.5, { hipY: -5, hip: 4, spine: 4, chest: 2, head: -6, twist: -0.6, aF: -36, eF: 0.86, w: -118, aN: 168, eN: 0.84, gN: 62, xN: 0.34, lNr: 10, gF: 28, xF: 0.38, lFr: 4 }, 'out'],
      [0.8, { hipY: -7, aF: -44, w: -130 }, 'io'],
      // ... and it swings in under the soles.
      [1, { hipX: -2, hipY: 2, hip: 22, spine: 16, chest: 10, head: -24, aF: 34, eF: 1, w: -50, aN: 194, eN: 0.9, lNx: -12, lNy: -32, lNr: 14, lFx: 26, lFy: -34, lFr: 4 }, 'in'],
      [1.33, { ...BOARD, aF: 94, eF: 0.92, w: -12 }, 'lin'],
      [1.7, { ...BOARD, hipY: 11, w: 9 }, 'out'],
      // The swing does not stop below him: the board carves on to the front and takes him along.
      [2.2, CARVE, 'io'],
      [2.5, { ...CARVE, hipY: 12, aN: 280, w: -20 }, 'io'],
      [3, { ...FLOAT, aN: 478 }, 'io'],
    ],
  },

  recovery: {
    kind: 'attack', trail: [], lag: { head: 0.03 },
    keys: [
      [0, { ...FLOAT, y: 0, face: 'effort' }],
      // Folded over the bow, knees up.
      [0.6, { hipY: 2, hip: 24, spine: 17, chest: 10, head: -16, twist: -0.85, hipTwist: -0.3, aF: 74, eF: 1, w: -15, wO: 1, draw: 0.95, aN: 60, eN: 0.6, bN: -0.6, handN: 'grip', gN: 76, xN: 0.44, gF: 40, xF: 0.44 }, 'io'],
      [0.96, { draw: 1.06 }, 'io'],
      // Every shot kicks the arms up and the legs out, and is drawn again at once.
      [1, { y: 0, draw: -0.1, eF: 1 }, 'lin'],
      [1.1, { y: -10, hip: 14, spine: 12, eF: 0.78, w: -10, gN: 110, xN: 0.84, gF: 66, xF: 0.74 }, 'out'],
      [1.3, { y: 0, draw: 1, aF: 86, eF: 1, w: -1, hip: 21, spine: 15, gN: 84, xN: 0.54, gF: 46, xF: 0.5 }, 'io'],
      [1.34, { draw: -0.1 }, 'lin'],
      [1.44, { y: -10, hip: 11, spine: 9, eF: 0.78, gN: 112, xN: 0.88, gF: 70, xF: 0.78 }, 'out'],
      [1.63, { y: 0, draw: 1, aF: 99, eF: 1, w: 13, hip: 17, spine: 12, gN: 88, xN: 0.58, gF: 50, xF: 0.54, wO: 1 }, 'io'],
      [1.67, { draw: -0.1, wO: 0.3, aN: -30, eN: 0.5 }, 'lin'],
      // The last one sends him off, long and narrow.
      [2, { y: -6, hipY: 0, hip: 1, spine: -3, chest: -7, head: 8, twist: -0.95, aF: 98, eF: 1.04, w: 8, draw: 0, wO: 0, aN: -104, eN: 1.04, bN: 1, gN: 99, xN: 1, lNr: 54, gF: 84, xF: 0.94, lFr: 48, handN: 'open' }, 'out'],
      [2.36, { ...EMPTY, y: 0, hip: 2, aF: 92, w: 0, aN: -111, twist: -0.9, gN: 103, xN: 0.97, gF: 77, xF: 0.86 }, 'io'],
      [3, { ...FLOAT, aN: -242 }, 'io'],
    ],
  },

  gpound: {
    kind: 'attack', lag: { head: 0.03 },
    keys: [
      [0, { ...FLOAT, spin: 0, x: 0, y: 0, face: 'effort' }],
      // Tucks, tips over and draws on the way round.
      [0.5, { spin: -10, hip: 12, spine: 12, chest: 8, head: -16, aF: -36, eF: 0.84, w: -128, wO: 1, draw: 0.3, aN: -40, eN: 0.6, bN: 0, handN: 'grip', gN: 70, xN: 0.46, gF: 42, xF: 0.44 }, 'out'],
      [0.94, { ...DIVE, spin: 172, draw: 0.9 }, 'in'],
      [1.04, { ...DIVE, spin: 183 }, 'out'],
      [1.98, { ...DIVE, gN: 94, gF: 63 }, 'lin'],
      // Lets go into the floor, folds, and rolls out of it.
      [2, { spin: 180, y: -10, draw: -0.1, eF: 0.86 }, 'lin'],
      [2.1, { spin: 190, y: 4, ...EMPTY, eF: 0.54, hip: 14, spine: 12, chest: 8, gN: 84, xN: 0.76, gF: 50, xF: 0.6, aN: -60, eN: 0.66 }, 'out'],
      [2.5, { spin: 290, y: 20, hip: 26, spine: 22, chest: 14, head: -10, aF: -10, eF: 0.56, w: -90, bN: 1, gN: 62, xN: 0.42, gF: 38, xF: 0.4 }, 'sp'],
      [2.8, { ...EMPTY, spin: 360, x: 0, y: 0, hipX: -4, hipY: 21, hip: 17, spine: 13, chest: 8, head: -25, aF: 32, eF: 0.9, w: -60, aN: 104, eN: 0.8, lNx: -21, lNy: 0, lNr: 10, lFx: 20, lFy: 0, lFr: 0 }, 'sp'],
      [3, { ...GUARD, spin: 360 }, 'io'],
    ],
  },
};
