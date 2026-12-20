// Warhammer clips. Owner: E. Schema: docs/ANIMATION_GUIDE.md.
// One idea runs through all of them: the body starts, the hammer comes late, and then it drags the body along. Every swing is a full round that
// begins and ends on the shoulder, so `w` often runs on past 360. Both hands stay on the shaft (wO 1).
import common from './common.js';

/** The ready stance of common.js with the hammer on the shoulder. Ground moves start and end here. */
const GUARD = {
  hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2,
  lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, aN: 30, eN: 0.54, w: -145, wO: 1,
};
/** Floating with the hammer hanging behind. Air moves start and end here. */
const FLOAT = {
  hipX: 0, hipY: 0, hip: 4, spine: 5, chest: 4, neck: 2, head: -10, twist: 0, hipTwist: -0.1,
  gN: 110, xN: 0.78, lNr: 28, gF: 62, xF: 0.66, lFr: 14, aN: 60, eN: 0.64, w: -188, wO: 1,
};
/** Standing on the head of the hammer, a foot on either side of the shaft. */
const RIDE = {
  y: 0, hipX: -10, hipY: 9, hip: 18, spine: 7, chest: 1, neck: 0, head: -16, twist: -0.5, hipTwist: -0.2, aN: -305, eN: 0.85, w: -270, wP: 8,
  lNx: -15, lNy: -12, lNr: 6, lFx: 25, lFy: -12, lFr: 0, sx: 1, sy: 1,
};

const bodyOnly = ({ aN, eN, hN, aF, eF, hF, handN, handF, wO, draw, ...rest }) => rest;
/**
 * A clip of common.js with the hammer in it. The body moves as always, but arms and hammer follow keys of their own: a hammer that just swings
 * along with the arm comes down on his own face.
 */
const heavy = (name, keys) => ({ ...common[name], keys: [...common[name].keys.map(([t, pose, ease]) => [t, bodyOnly(pose), ease]), ...keys].sort((a, b) => a[0] - b[0]) });
const SHOULDERED = { aN: 30, eN: 0.54, w: -145, wO: 1, handN: 'grip', handF: 'grip' }, HANGING = { aN: 60, eN: 0.64, w: -188, wO: 1, handN: 'grip', handF: 'grip' };

export default {
  // ── Carrying it ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // It weighs on the shoulder, the hands only keep it there. On the run it slides down the back, and in the air it hangs behind, dragging.
  hold: { kind: 'hold', frames: 96, sway: 0.16, keys: [[0, { aN: 30, eN: 0.54, w: -145, wO: 1, aF: 40, eF: 0.8, handN: 'grip', handF: 'grip' }], [48, { aN: 36, eN: 0.52, w: -140 }]] },
  holdRun: { kind: 'hold', keys: [[0, { aN: 44, eN: 0.52, w: -162, wO: 1, aF: 40, eF: 0.8, handN: 'grip', handF: 'grip' }]] },
  holdAir: { kind: 'hold', frames: 46, keys: [[0, { aN: 60, eN: 0.64, w: -188, wO: 1, aF: 40, eF: 0.8, handN: 'grip', handF: 'grip' }], [23, { aN: 66, w: -182 }]] },

  dodgeSpot: heavy('dodgeSpot', [[0, SHOULDERED], [10, { aN: 24, eN: 0.56, w: -172 }], [16, { aN: 22, w: -176 }], [24, SHOULDERED]]),
  dodgeDir: heavy('dodgeDir', [[0, SHOULDERED], [5, { aN: 78, eN: 0.5, w: -166 }, 'out'], [13, { aN: 74, w: -171 }], [20, SHOULDERED]]),
  airJump: heavy('airJump', [[0, { ...HANGING, aN: 10, eN: 0.72, w: -158 }], [6, { aN: 46, eN: 0.5, w: -172 }], [16, { aN: 50, w: -178 }], [26, HANGING]]),
  wallJump: heavy('wallJump', [[0, { ...HANGING, aN: 76, w: -178 }], [3, { aN: 34, eN: 0.84, w: -164 }, 'out'], [16, HANGING]]),
  // The blow throws the hammer off the shoulder, and it comes back down harder than he would like.
  hurtLight: heavy('hurtLight', [[0, { ...SHOULDERED, aN: 6, eN: 0.82, w: -92 }], [5, { aN: 40, eN: 0.74, w: -178 }, 'out'], [18, SHOULDERED]]),
  hurtHeavy: heavy('hurtHeavy', [[0, { ...SHOULDERED, aN: 2, eN: 0.88, w: -84 }], [6, { aN: 30, eN: 0.88, w: -194 }, 'out'], [15, { aN: 48, eN: 0.8, w: -204 }], [26, HANGING]]),
  // Out of control: one hand still holds on, and the hammer flies around outside.
  tumble: heavy('tumble', [[0, { aN: 146, eN: 0.98, w: 154, wO: 0, aF: -30, eF: 0.9, handN: 'grip', handF: 'open' }], [13, { aN: 120, eN: 0.92, w: 134, aF: -12, eF: 0.8 }]]),
  ko: heavy('ko', [[0, { aN: 138, eN: 1, w: 146, wO: 0, aF: -40, eF: 0.95, handN: 'grip', handF: 'open' }], [13, { aN: 124, w: 130, aF: -28 }]]),
  // Off the floor with both hands.
  pickup: heavy('pickup', [[0, { aN: 72, eN: 0.9, w: 44, wO: 0, aF: 110, eF: 0.7, handN: 'open', handF: 'open' }], [3, { aN: 60, eN: 0.98, w: 34, wO: 1, handN: 'grip', handF: 'grip' }, 'out'],
    [9, { aN: -8, eN: 0.86, w: -78 }, 'io'], [13, { aN: 26, eN: 0.5, w: -152 }, 'in'], [16, SHOULDERED, 'out']]),
  throw: heavy('throw', [[0, { aN: 184, eN: 0.86, w: 202, wO: 0, aF: -8, eF: 0.9, handN: 'grip', handF: 'open' }], [2, { aN: 196, eN: 0.94, w: 218, aF: -12, eF: 0.96 }, 'out'],
    [4, { aN: 350, eN: 1.02, w: 340, aF: 120, eF: 0.7 }, 'in'], [7, { aN: 398, eN: 0.98, w: 388, aF: 160, eF: 0.8 }, 'out'], [10, { aN: 398, w: 384, wO: 0 }], [16, { ...SHOULDERED, aN: 390, w: 215 }]]),

  // ── On the ground ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nlight: {
    kind: 'attack', lag: { head: 0.05 }, events: [[1.25, 'fx', { name: 'dustWave', x: 118, size: 0.36, dur: 24, both: true, colors: 'stone' }], [1.25, 'sfx', { name: 'land.hard', vol: 0.7 }]],
    keys: [
      [0, { ...GUARD, wZ: 1, face: 'effort' }],
      // Up on the toes, chest out, and the hammer slides down behind the back.
      [0.2, { wZ: -1 }, 'hold'],
      [0.44, { hipX: -9, hipY: 4, hip: -9, spine: -6, chest: -8, neck: 0, head: 16, twist: -0.95, hipTwist: -0.5, aN: -96, eN: 0.78, w: -206, lFx: 18, lFy: 0 }, 'out'],
      [0.7, { hipX: -4, hipY: 6, hip: -5, spine: -5, chest: -8, head: 12, twist: -0.95, hipTwist: -0.05, aN: -102, eN: 0.86, w: -216, lFx: 28, lFy: -8, lFr: -18 }, 'io'],
      // The body bows first and the hammer is still behind it ...
      [0.84, { hipX: 4, hipY: 10, hip: 7, spine: 5, chest: 0, head: -6, twist: -0.55, hipTwist: 0.3, aN: -94, eN: 0.94, w: -180, lFx: 35, lFy: -3, lFr: -6 }, 'in'],
      [0.9, { wZ: 1 }, 'hold'],
      // ... then it falls over the top, and the first tick that hurts is the longest line of the move.
      [1, { hipX: 11, hipY: 13, hip: 14, spine: 10, chest: 5, head: -20, twist: 0.25, hipTwist: 0.42, aN: -10, eN: 0.83, w: -11, lFx: 37, lFy: 0, lFr: 0, lNr: 28 }, 'lin'],
      // The head buries itself, the body keeps coming.
      [1.25, { hipX: 11, hipY: 18, hip: 14, spine: 11, chest: 7, head: -23, twist: 0.45, aN: 28, eN: 0.68, w: 25, lNr: 42 }, 'lin'],
      [1.5, { hipX: 8, hipY: 22, hip: 15, spine: 12, chest: 8, head: -25, twist: 0.52, aN: 18, eN: 0.6, w: 30, lNr: 46 }, 'out'],
      [2, { hipX: 7, hipY: 24, aN: 17, eN: 0.69, w: 31 }, 'out'],
      [2.36, { hipX: 6, hipY: 22, hip: 13, aN: 21, eN: 0.8, w: 30, lNr: 40, lFx: 37, lFy: 0 }, 'io'],
      // Heave: the hips pull back, the arms get long, and only then does it come loose.
      [2.56, { hipX: -4, hipY: 15, hip: 2, spine: 5, chest: 2, head: -4, twist: 0, hipTwist: 0, aN: 24, eN: 0.98, w: 29, lNr: 8 }, 'io'],
      [2.74, { hipX: -5, hipY: 7, hip: -5, spine: -3, chest: -4, head: 6, twist: -0.35, aN: -12, eN: 0.7, w: -70, lFx: 27, lFy: -6, lFr: 8 }, 'in'],
      [2.88, { hipX: -4, hipY: 8, hip: 1, spine: 3, aN: 24, eN: 0.5, w: -153, lFx: 19, lFy: 0, lFr: 0, lNr: 0 }, 'lin'],
      [3, GUARD, 'out'],
    ],
  },

  slight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, wZ: 1, face: 'effort' }],
      [0.2, { eN: 0.3 }, 'io'],
      // A batter: hammer high behind the shoulder, front knee up, all weight on the back leg.
      [0.46, { hipX: -12, hipY: 8, hip: -11, spine: -6, chest: -6, head: 16, twist: -1, hipTwist: -0.7, aN: -150, eN: 0.6, w: -112, gF: 26, xF: 0.56, lFr: 10, lNx: -18 }, 'io'],
      [0.68, { hipX: -9, hipY: 11, hip: -8, hipTwist: -0.2, aN: -160, eN: 0.66, w: -148, gF: 42, xF: 0.9, lFr: -10 }, 'io'],
      // The foot lands, the hips are through, and the hammer is still far behind. It passes with the hands up at the shoulder.
      [0.83, { hipX: 3, hipY: 15, hip: 2, spine: 1, chest: 0, head: -2, twist: -0.65, hipTwist: 0.35, aN: -148, eN: 0.87, w: -188, wP: 0, lFx: 50, lFy: -5, lFr: -10, lNr: 26 }, 'in'],
      [0.92, { hipX: 8, hipY: 16, hip: 7, spine: 5, chest: 2, head: -12, twist: -0.15, hipTwist: 0.5, aN: -108, eN: 0.82, w: -256, wP: 16, lFx: 50, lFy: 0, lFr: 0 }, 'lin'],
      // Back foot, spine, arms, hammer: one line.
      [1, { hipX: 16, hipY: 19, hip: 13, spine: 10, chest: 6, head: -26, twist: 0.5, hipTwist: 0.6, aN: -22, eN: 0.82, w: -346, wP: 0, lNx: -26, lNy: -3, lNr: 54 }, 'lin'],
      [1.25, { hipX: 18, hipY: 20, hip: 15, spine: 11, chest: 7, head: -29, twist: 0.8, aN: -17, eN: 1, w: -364, lNx: -29, lNy: -5, lNr: 60 }, 'lin'],
      [2, { hipX: 20, hipY: 21, hip: 16, spine: 12, chest: 8, head: -30, twist: 1, aN: -20, eN: 1.04, w: -381, lFx: 50, lFy: 0, lNx: -30, lNy: -6 }, 'out'],
      // Dragged one step further.
      [2.2, { hipX: 22, hipY: 21, twist: 0.98, aN: -12, eN: 1, w: -366, lNx: -30, lNy: -9, lNr: 50 }, 'io'],
      [2.5, { hipX: 10, hipY: 18, hip: 8, spine: 8, chest: 5, head: -18, twist: 0.8, aN: 22, eN: 0.94, w: -346, lFx: 34, lNx: -17, lNy: 0, lNr: 6 }, 'io'],
      [2.74, { hipX: -4, hipY: 9, hip: -5, spine: -2, chest: -2, head: 4, twist: -0.1, hipTwist: 0, aN: -10, eN: 0.74, w: -426, lFx: 30, lFy: -6 }, 'in'],
      [2.88, { hipX: -4, hipY: 8, hip: 1, spine: 3, aN: 24, eN: 0.5, w: -512, lFx: 19, lFy: 0 }, 'lin'],
      [3, { ...GUARD, w: -505 }, 'out'],
    ],
  },

  dlight: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...GUARD, wZ: 1, face: 'effort' }],
      // Down, and the hammer far behind, just above the floor.
      [0.5, { hipX: -10, hipY: 21, hip: 14, spine: 11, chest: 6, head: -24, twist: -1, hipTwist: -0.6, aN: 170, eN: 0.9, w: -192, lNx: -20, lFx: 18, lFy: 0 }, 'out'],
      [0.74, { hipX: -7, hipY: 21, hipTwist: -0.1, aN: 174, w: -200, lFx: 25, lFy: -6, lFr: -10 }, 'io'],
      // It passes under the body with the hands up at the chest.
      [0.9, { hipX: 2, hipY: 13, hip: 8, spine: 5, chest: 2, head: -12, twist: -0.4, hipTwist: 0.35, aN: 230, eN: 0.5, w: -256, lFx: 32, lFy: 0, lFr: 0 }, 'in'],
      // Through the ankles ...
      [1, { hipX: 10, hipY: 14, hip: 12, spine: 8, chest: 4, head: -18, twist: 0, hipTwist: 0.5, aN: 382, eN: 0.74, w: -329, lNr: 24 }, 'lin'],
      // ... and everything goes up with it.
      [1.25, { hipX: 13, hipY: 9, hip: 4, spine: 3, chest: 0, head: -6, twist: 0.3, aN: 342, eN: 0.9, w: -382, lNr: 38 }, 'lin'],
      [1.5, { hipX: 14, hipY: 4, hip: -3, spine: -3, chest: -5, head: 6, twist: 0.1, aN: 306, eN: 0.96, w: -430, lNr: 46, lFr: 10 }, 'lin'],
      [2, { hipX: 14, hipY: 0, hip: -10, spine: -8, chest: -11, head: 10, twist: -0.45, aN: 264, eN: 1.04, w: -492, lNr: 54, lFr: 24, sy: 1.04, sx: 0.96 }, 'out'],
      [2.2, { hip: -12, chest: -13, head: 15, twist: -0.75, aN: 247, eN: 1.04, w: -524 }, 'out'],
      [2.5, { hipX: 12, hipY: 2, hip: -10, chest: -11, head: 12, twist: -0.7, aN: 241, eN: 1.02, w: -516, lNr: 42, lFx: 32, lFy: 0, lFr: 12, sy: 1, sx: 1 }, 'io'],
      [2.78, { hipX: 2, hipY: 9, hip: 5, spine: 5, chest: 3, head: -10, twist: -0.4, hipTwist: -0.1, aN: 354, eN: 0.38, w: -514, lNr: 6, lFx: 25, lFy: -6, lFr: 6 }, 'io'],
      [3, { ...GUARD, aN: 390, w: -505 }, 'io'],
    ],
  },

  // ── In the air ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  nair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      // Curls up, and the hammer rises behind the shoulder.
      [0.5, { spin: -12, hip: 10, spine: 12, chest: 8, head: -18, twist: -0.85, hipTwist: -0.4, aN: -128, eN: 0.36, w: -124, gN: 72, xN: 0.5, lNr: 24, gF: 38, xF: 0.46, lFr: 18 }, 'out'],
      [0.75, { spin: -14, hipTwist: 0, aN: -134, w: -118 }, 'io'],
      [0.84, { spin: -10, twist: -0.6, aN: -196, eN: 0.4, w: -180 }, 'in'],
      [0.92, { spin: -2, twist: -0.2, aN: -262, eN: 0.64, w: -258 }, 'lin'],
      // The hammer goes round him, and he goes round the hammer.
      [1, { spin: 6, hip: 6, spine: 6, chest: 4, head: -8, twist: 0.2, hipTwist: 0.3, aN: -350, eN: 0.86, w: -346, gN: 84, xN: 0.62, gF: 50, xF: 0.56 }, 'lin'],
      [1.25, { spin: 16, hip: 0, spine: 0, chest: -2, head: 0, aN: -406, eN: 0.9, w: -430 }, 'lin'],
      [1.5, { spin: 26, hip: -4, spine: -5, chest: -8, head: 8, twist: -0.1, aN: -458, eN: 0.84, w: -512, gN: 104, xN: 0.8, gF: 62, xF: 0.72 }, 'lin'],
      [2, { spin: 34, hip: 0, spine: 0, chest: -4, head: 2, twist: -0.6, hipTwist: -0.3, aN: -556, eN: 0.72, w: -612, gN: 126, xN: 0.94, lNr: 40, gF: 74, xF: 0.84, lFr: 26 }, 'out'],
      [2.3, { spin: 24, twist: -0.5, aN: -566, eN: 0.66, w: -600 }, 'io'],
      [2.65, { spin: 2, twist: -0.2, aN: -630, eN: 0.6, w: -558 }, 'io'],
      [3, { ...FLOAT, spin: 0, aN: -660, w: -548 }, 'io'],
    ],
  },

  sair: {
    kind: 'attack', lag: { head: 0.05 },
    keys: [
      [0, { ...FLOAT, wZ: 1, face: 'effort' }],
      [0.2, { wZ: -1 }, 'hold'],
      // Bent like a bow, heels and hammer behind.
      [0.46, { hipX: 4, hip: -18, spine: -12, chest: -12, neck: 0, head: 28, twist: -0.95, hipTwist: -0.5, aN: -119, eN: 0.84, w: -208, gN: 146, xN: 0.62, lNr: 44, gF: 120, xF: 0.6, lFr: 34 }, 'out'],
      [0.72, { hip: -20, hipTwist: -0.1, twist: -0.97, aN: -128, eN: 0.82, w: -218 }, 'io'],
      [0.84, { hip: -4, spine: -4, chest: -6, head: 8, twist: -0.6, hipTwist: 0.3, aN: -101, eN: 0.86, w: -186 }, 'in'],
      [0.9, { wZ: 1 }, 'hold'],
      [0.92, { hip: 10, spine: 4, chest: 0, head: -6, twist: -0.1, aN: -62, eN: 0.96, w: -102 }, 'lin'],
      // The hammer flies, and he hangs on.
      [1, { hipX: 4, hip: 26, spine: 11, chest: 6, head: -26, twist: 0.3, hipTwist: 0.4, aN: -10, eN: 1, w: -8, gN: 150, xN: 0.9, gF: 138, xF: 0.8, lFr: 44 }, 'lin'],
      [1.25, { hipX: 8, hip: 38, spine: 13, chest: 8, head: -36, twist: 0.55, aN: -4, eN: 1.04, w: 6, gN: 164, xN: 0.98, gF: 152, xF: 0.9 }, 'lin'],
      [2, { hipX: 12, hip: 46, spine: 14, chest: 8, head: -42, twist: 0.7, aN: 4, eN: 1.04, w: 16, gN: 172, xN: 1, gF: 160, xF: 0.94 }, 'out'],
      [2.4, { hipX: 8, hip: 38, spine: 14, chest: 8, head: -36, aN: 24, eN: 1, w: 46, gN: 156, xN: 0.92, gF: 136, xF: 0.8 }, 'io'],
      [2.72, { hipX: 0, hip: 14, spine: 10, chest: 6, head: -18, twist: 0.2, aN: 62, eN: 0.8, w: 118, gN: 116, xN: 0.7, gF: 72, xF: 0.6 }, 'io'],
      [3, { ...FLOAT, w: 172 }, 'out'],
    ],
  },

  dair: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, spin: 0, face: 'effort' }],
      // Hauls it up over the head with the whole body.
      [0.5, { spin: -6, hipY: -3, hip: -8, spine: -6, chest: -9, head: 16, twist: -0.92, hipTwist: -0.5, aN: -85, eN: 0.89, w: -112, gN: 96, xN: 0.96, lNr: 44, gF: 76, xF: 0.82, lFr: 34 }, 'out'],
      [0.78, { spin: -8, hip: -11, hipTwist: -0.1, twist: -0.95, aN: -94, eN: 0.83, w: -128, gN: 92 }, 'io'],
      [0.92, { spin: 4, hip: 2, spine: 2, chest: 0, head: 0, twist: -0.4, hipTwist: 0.3, aN: -64, eN: 0.87, w: -66, gN: 112, xN: 0.8 }, 'in'],
      [1, { spin: 12, hip: 14, spine: 9, chest: 5, head: -14, twist: 0.2, aN: -6, eN: 0.98, w: 0, gN: 128, xN: 0.72, lNr: 34, gF: 96, xF: 0.62 }, 'lin'],
      [1.25, { spin: 30, hip: 20, spine: 13, chest: 8, head: -20, twist: 0.4, aN: 30, eN: 0.96, w: 36, gN: 132, xN: 0.66, gF: 104, xF: 0.58 }, 'lin'],
      [1.5, { spin: 50, aN: 30, w: 40 }, 'lin'],
      // It has gone through the floor of the world, and now it pulls him over.
      [2, { spin: 106, hip: 16, spine: 12, chest: 8, head: -14, aN: -16, eN: 1, w: 0, gN: 96, xN: 0.54, gF: 62, xF: 0.5 }, 'lin'],
      [2.26, { spin: 186, aN: -56, w: -74, gN: 74, xN: 0.48, gF: 42, xF: 0.46 }, 'sp'],
      [2.52, { spin: 276, hip: 12, spine: 12, chest: 8, head: -18, twist: -0.2, aN: -30, eN: 0.7, w: -148, gN: 76, xN: 0.5, gF: 44, xF: 0.48 }, 'sp'],
      [2.78, { spin: 346, aN: 40, eN: 0.6, w: -184 }, 'sp'],
      [3, { ...FLOAT, spin: 360 }, 'sp'],
    ],
  },

  recovery: {
    kind: 'attack', lag: { head: 0.02 },
    keys: [
      [0, { ...FLOAT, sx: 1, sy: 1, face: 'effort' }],
      // Pulled together under the hammer ...
      [0.5, { hip: 14, spine: 13, chest: 8, head: -22, twist: -0.95, hipTwist: -0.5, aN: 160, eN: 0.3, w: -96, gN: 70, xN: 0.42, lNr: 20, gF: 36, xF: 0.4, lFr: 16 }, 'out'],
      [0.84, { hip: 18, spine: 15, hipTwist: -0.2, aN: 140, eN: 0.4, w: -98, sy: 0.93, sx: 1.07 }, 'io'],
      // ... and through the roof with it.
      [1, { hip: 2, spine: 0, chest: -3, head: -2, twist: -0.75, hipTwist: 0.1, aN: -90, eN: 1.04, w: -90, gN: 97, xN: 1, lNr: 52, gF: 84, xF: 0.94, lFr: 48, sy: 1.1, sx: 0.92 }, 'in'],
      [1.4, { twist: -0.85, sy: 1.05, sx: 0.96 }, 'out'],
      [2, { hip: 0, spine: -2, chest: -5, head: 0, twist: -0.9, hipTwist: -0.2, aN: -87, eN: 1.05, w: -92, sy: 1, sx: 1 }, 'lin'],
      // Up there it stops, gets heavy and tips over backwards.
      [2.3, { hip: -4, spine: -6, chest: -10, head: 8, twist: -0.8, aN: -94, eN: 1.04, w: -116, gN: 92, xN: 0.96, gF: 70, xF: 0.84 }, 'io'],
      [2.64, { hip: 2, spine: 2, chest: 0, head: -6, twist: -0.4, aN: -22, eN: 0.4, w: -178, gN: 100, xN: 0.8, gF: 56, xF: 0.66 }, 'in'],
      [3, FLOAT, 'out'],
    ],
  },

  gpound: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { ...FLOAT, y: 0, wP: 0, sx: 1, sy: 1, wZ: 1, face: 'effort' }],
      // Throws it up behind the shoulder, knees after it ...
      [0.2, { wZ: -1 }, 'hold'],
      [0.5, { y: -6, hipX: 0, hip: -10, spine: -8, chest: -8, head: 18, twist: -0.95, hipTwist: -0.4, aN: -115, eN: 0.68, w: -138, gN: 84, xN: 0.5, lNr: 26, gF: 48, xF: 0.46, lFr: 14 }, 'out'],
      [0.76, { y: -9, hip: -8, hipTwist: -0.1, aN: -119, eN: 0.6, w: -130, gN: 78, xN: 0.42, gF: 44, xF: 0.4 }, 'io'],
      // ... swings it down behind his back and climbs on.
      [0.9, { y: -10, hip: 2, spine: 4, chest: 2, head: -4, twist: -0.6, aN: -210, eN: 0.5, w: -222 }, 'in'],
      [0.94, { wZ: 1 }, 'hold'],
      [1, { ...RIDE, y: -4, hipY: 2 }, 'lin'],
      [1.04, RIDE, 'out'],
      [1.98, { ...RIDE, hipY: 10, aN: -306, eN: 0.83, head: -15 }, 'lin'],
      // It stops, he does not.
      [2, { y: -23, hipY: 15, hip: 24, spine: 13, chest: 6, head: -28, twist: -0.4, aN: -312, eN: 0.55, w: -270, wP: 14 }, 'lin'],
      [2.12, { hipY: 21, hip: 28, spine: 16, head: -32, aN: -320, eN: 0.4 }, 'out'],
      [2.34, { y: -23, hipY: 15, hip: 22, spine: 12, aN: -316, eN: 0.58, w: -270, wP: 14, lNx: -15, lNy: -12, lFx: 25, lFy: -12 }, 'io'],
      // Hops off backwards, pulls, and out it comes.
      [2.54, { y: 0, hipX: -12, hipY: 14, hip: -4, spine: 1, chest: 0, head: 2, twist: -0.2, hipTwist: 0, aN: -361, eN: 1.02, w: -280, wP: 0, lNx: -26, lNy: 0, lNr: 0, lFx: 17, lFy: 0, lFr: 0 }, 'io'],
      [2.74, { hipX: -7, hipY: 9, hip: -6, spine: -3, chest: -4, head: 6, twist: -0.35, aN: -368, eN: 0.76, w: -398 }, 'in'],
      [2.9, { hipX: -3, hipY: 8, hip: 1, spine: 3, chest: 2, head: -6, aN: -338, eN: 0.5, w: -512, lNx: -20, lNy: 0, lFx: 18, lFy: 0 }, 'out'],
      [3, { ...GUARD, aN: -330, w: -505 }, 'io'],
    ],
  },
};
