// Shared animation clips: movement, reactions and gestures for every body and every weapon. Owner: D (first version by C).
// Schema and conventions: docs/ANIMATION_GUIDE.md. Angles are screen degrees facing right: 0 forward, 90 down, -90 up, 180 back.
// Lengths are in wu of the standard body. hipY and foot y grow downward. N = near side (weapon hand), F = far side.

/** The ready stance. Gestures end in it, so that the blend back to idle has nothing left to do. */
const LEGS = { lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0 };
const TRUNK = { hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2 };
const STANCE = { ...TRUNK, ...LEGS, aN: 76, eN: 0.6, hN: -18, aF: 16, eF: 0.6, hF: -20 };
/** For gestures that need both arms: the second hand lets go of the shaft or the bow string. */
const FREE = { wO: 0, draw: 0 };

export default {
  // ── On the ground ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Two breaths and one slow shift of the weight, from the back foot to the front one and home again. The chest breathes first; shoulders, arms
  // and head follow later (lag). No two keys are mirror images, and nothing ever stands still.
  idle: {
    kind: 'loop', frames: 132, lag: { neck: 4, head: 6, armN: 4, armF: 7 },
    keys: [
      [0, { ...STANCE, hipX: -3.5, hipY: 7.5, face: 'neutral' }],                                                                                                       // breathed out, weight on the back foot
      [30, { hipX: -2.5, hipY: 4.4, hip: 2, spine: 3, chest: -0.5, neck: 1, head: -7, twist: -0.41, hipTwist: -0.18, aN: 71, eN: 0.63, aF: 10, eF: 0.64 }],              // in: the chest lifts
      [64, { hipX: 3.5, hipY: 9, hip: 5, spine: 8, chest: 6, neck: 3, head: -15, twist: -0.26, hipTwist: -0.3, aN: 84, eN: 0.55, aF: 26, eF: 0.55 }],                   // out: weight over the front foot
      [98, { hipX: 2, hipY: 5.6, hip: 3, spine: 4, chest: 1, neck: 1, head: -9, twist: -0.34, hipTwist: -0.26, aN: 74, eN: 0.61, aF: 14, eF: 0.62 }],                    // in again, shallower
    ],
  },

  // Four poses per step: contact (heel strikes, legs widest), down (weight lands, hips lowest), passing (the other foot passes the knee),
  // up (push-off, hips highest). Opposite arm and leg go forward together, the chest turns against the hips.
  walk: {
    kind: 'gait', speed: 4.4, stride: 106, duty: 0.6, reach: 26,
    leg: [
      [0, { r: -22 }],                           // contact: heel first
      [0.07, { r: 0 }],                          // down: sole flat, knee gives
      [0.32, { r: 2 }],                          // passing: this leg carries
      [0.48, { r: 20 }],                         // up: heel comes off
      [0.6, { r: 46 }],                          // toe-off
      [0.68, { x: -27, y: -11, r: 50 }],
      [0.8, { x: 0, y: -9, r: 18 }],             // passes the standing leg
      [0.92, { x: 28, y: -6, r: -18 }],          // reaches forward
    ],
    arm: [
      [0, { a: 124, e: 0.86, h: -6 }], [0.25, { a: 92, e: 0.88, h: -10 }], [0.5, { a: 50, e: 0.8, h: -22 }], [0.75, { a: 86, e: 0.86, h: -12 }],
    ],
    body: [
      [0, { hipX: 0, hipY: 6, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.14, hipTwist: -0.04 }],
      [0.08, { hipY: 8.5, spine: 7, head: -11 }],
      [0.3, { hipY: 3.2, spine: 4, head: -8 }],
      [0.4, { hipY: 2.4, spine: 4, head: -8.5 }],
    ],
    sway: { twist: -0.34, hipTwist: 0.28 },
  },

  run: {
    kind: 'gait', speed: 8.2, stride: 204, duty: 0.34, reach: 25,
    leg: [
      [0, { r: -16 }],                           // contact
      [0.045, { r: 0 }],                         // down: the knee takes the weight
      [0.19, { r: 6 }],                          // passing
      [0.34, { r: 58 }],                         // up: push off over the toes
      [0.42, { x: -45, y: -18, r: 84 }],
      [0.5, { x: -42, y: -30, r: 98 }],          // heel kicks up behind
      [0.6, { x: -24, y: -32, r: 84 }],          // folded, the knee passes the other knee
      [0.7, { x: 1, y: -26, r: 48 }],
      [0.8, { x: 24, y: -17, r: 12 }],           // knee drives forward
      [0.91, { x: 36, y: -8, r: -12 }],          // shin reaches for the next contact
    ],
    arm: [
      [0, { a: 138, e: 0.64, h: -8 }], [0.25, { a: 88, e: 0.52, h: -14 }], [0.5, { a: 4, e: 0.62, h: -26 }], [0.75, { a: 64, e: 0.5, h: -16 }],
    ],
    body: [
      [0, { hipX: -2, hipY: 7, hip: 8, spine: 8, chest: 6, neck: 1, head: -15, twist: -0.08, hipTwist: 0 }],
      [0.08, { hipY: 11, spine: 10, head: -16 }],
      [0.22, { hipY: 6, spine: 8 }],
      [0.4, { hipY: 0.5, spine: 6, head: -13 }],
    ],
    sway: { twist: -0.52, hipTwist: 0.42 },
  },

  // One explosion: a coil that lasts two ticks, then the push leg shoots out straight behind, the arms are left behind, the head stays low and forward.
  dash: {
    kind: 'once', frames: 11, blend: 3, lag: { head: 1, armF: 0.6 },
    keys: [
      [0, { hipX: -5, hipY: 15, hip: 20, spine: 14, chest: 9, head: -32, twist: -0.45, hipTwist: 0.35, aN: 100, eN: 0.56, aF: 14, eF: 0.6, lNx: -17, lNy: 0, lNr: 34, lFx: 11, lFy: -8, lFr: 8, face: 'effort' }],
      [2.5, { hipX: 8, hipY: 16, hip: 34, spine: 13, chest: 7, head: -45, twist: 0.5, hipTwist: -0.35, aN: 166, eN: 0.98, aF: 156, eF: 0.92, lNx: -54, lNy: -5, lNr: 76, lFx: 37, lFy: -13, lFr: -6 }, 'out3'],
      [8, { hipX: 6, hipY: 15, hip: 29, spine: 11, chest: 6, head: -38, twist: 0.36, aN: 172, eN: 0.95, aF: 160, eF: 0.94, lNx: -52, lNy: -11, lNr: 86, lFx: 36, lFy: -5, lFr: -14 }, 'lin'],
      [11, { hipX: 0, hipY: 11, hip: 13, spine: 9, chest: 6, head: -22, twist: 0, hipTwist: 0.1, aN: 124, eN: 0.7, aF: 60, eF: 0.6, lNx: -30, lNy: -12, lNr: 52, lFx: 27, lFy: 0, lFr: -6 }, 'io'],
    ],
  },

  // Brace against the speed: front heel far ahead, hips behind it, arms out for balance. The foot stays where it lands, the body catches up and
  // rocks over it before it settles.
  skid: {
    kind: 'once', frames: 18, linger: true, blend: 3, lag: { armN: 1, armF: 2, head: 1.5 },
    keys: [
      [0, { hipX: -8, hipY: 12, hip: -10, spine: -7, chest: -2, head: 10, twist: -0.4, hipTwist: -0.35, aN: 60, eN: 0.8, aF: -20, eF: 0.86, hF: -20, lNx: -12, lNy: 0, lNr: 30, lFx: 34, lFy: 0, lFr: -26, handN: 'open', handF: 'open', face: 'effort' }],
      [4, { hipX: -11, hipY: 18, hip: -15, spine: -9, chest: -2, head: 16, twist: -0.5, aN: 34, eN: 0.88, aF: -38, eF: 0.94, lNx: -17, lNr: 20, lFr: -16 }, 'out'],
      [8, { hipX: -9, hipY: 17, hip: -11, aN: 28, aF: -30, lFx: 34, lFy: 0, lFr: -8 }, 'io'],
      [12, { hipX: 3, hipY: 9, hip: 7, spine: 9, chest: 7, head: -15, twist: -0.25, aN: 96, eN: 0.66, aF: 34, eF: 0.62, lFx: 28, lFy: -6, lFr: 8, handN: 'fist', handF: 'fist', face: 'neutral' }, 'io'],
      [18, STANCE, 'io'],
    ],
  },

  jumpStart: {
    kind: 'once', frames: 3, blend: 2,
    keys: [
      [0, { hipY: 14, hip: 12, spine: 12, chest: 8, head: -18, twist: -0.1, aN: 112, eN: 0.8, aF: 88, eF: 0.78, lNx: -13, lFx: 13 }],
      [3, { hipY: 24, hip: 18, spine: 16, chest: 10, head: -28, twist: 0, aN: 138, eN: 0.92, aF: 112, eF: 0.9, lNx: -13, lNr: 14, lFx: 13, lFr: 10, face: 'effort' }, 'out'],
    ],
  },

  // Touch-down with long legs and high arms. Ankles, knees, hips and spine take the speed out one after the other, the arms arrive last, and the
  // body comes back up a little further than it needs to.
  land: {
    kind: 'once', frames: 17, linger: true, blend: 3, lag: { armN: 1.5, armF: 2.5, head: 1.5 },
    keys: [
      [0, { hipX: 0, hipY: 4, hip: 4, spine: 5, chest: 3, head: -4, twist: -0.25, hipTwist: -0.12, aN: 196, eN: 0.9, aF: -34, eF: 0.88, lNx: -18, lNy: 0, lNr: 10, lFx: 18, lFy: 0, lFr: 8 }],
      [2, { hipY: 17, hip: 12, spine: 10, chest: 6, head: -14, lNr: 4, lFr: 0 }, 'lin'],
      [4, { hipX: -3, hipY: 23, hip: 19, spine: 19, chest: 12, head: -30, twist: -0.08, aN: 132, eN: 0.96, aF: 52, eF: 0.92, lNr: 16 }, 'out'],
      [6, { hipY: 22, hip: 18, spine: 19, aN: 122, aF: 60, lNr: 14 }, 'io'],
      [12, { hipX: 0.5, hipY: 3.4, hip: 1, spine: 2, chest: 0, head: -5, twist: -0.4, aN: 72, eN: 0.64, aF: 8, eF: 0.66, lNr: 0 }, 'io'],
      [17, STANCE, 'io'],
    ],
  },

  // ── In the air ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // One long line from the pointed toes of the push leg to the leading hand. The free knee is still up.
  jumpRise: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 9, spine: 1, chest: -5, neck: 0, head: -7, twist: 0.34, hipTwist: -0.34, aN: 134, eN: 0.92, hN: 14, aF: -40, eF: 0.94, hF: 6, gN: 120, xN: 0.97, lNr: 48, gF: 34, xF: 0.62, lFr: 24, face: 'effort', handF: 'open' }],
      [12, { hipY: 0.8, aN: 138, aF: -36, gN: 122, gF: 38, xF: 0.64 }],
    ],
  },
  // Nothing pulls for a moment: limbs drift apart, shoulders open, eyes on the ground.
  apex: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 2, spine: 5, chest: 4, neck: 2, head: -8, twist: -0.3, hipTwist: -0.2, aN: 160, eN: 0.84, hN: -14, aF: -6, eF: 0.86, hF: -18, gN: 114, xN: 0.74, lNr: 34, gF: 56, xF: 0.6, lFr: 20, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [12, { hipY: 1, aN: 154, aF: -1, gN: 110, xN: 0.72, gF: 60 }],
    ],
  },
  // Arms ride up on the air, legs reach down and apart for the ground.
  fall: {
    kind: 'loop', frames: 20,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 2, spine: 7, chest: 5, neck: 3, head: 0, twist: -0.36, hipTwist: -0.24, aN: 208, eN: 0.88, hN: -16, aF: -27, eF: 0.9, hF: -24, gN: 109, xN: 0.86, lNr: 14, gF: 66, xF: 0.8, lFr: 4, handN: 'open', handF: 'open' }],
      [10, { hipY: 1, aN: 202, aF: -21, gN: 106, xN: 0.88, gF: 69, xF: 0.82 }],
    ],
  },
  // A dart, feet first: legs together, toes pointed, arms swept up behind, eyes on the landing spot.
  fastFall: {
    kind: 'loop', frames: 12,
    keys: [
      [0, { hipX: 0, hipY: -2, hip: 7, spine: 9, chest: 8, neck: 5, head: 4, twist: -0.5, hipTwist: -0.1, aN: 222, eN: 0.97, hN: -8, aF: 232, eF: 0.9, hF: -8, gN: 101, xN: 0.99, lNr: 52, gF: 88, xF: 0.86, lFr: 46, face: 'effort', handN: 'open', handF: 'open' }],
      [6, { aN: 218, aF: 228, gN: 103, gF: 91 }],
    ],
  },
  // A somersault: kick off the air, tuck, over, and open up again. `spin` turns the figure on keys of its own, as one smooth swing (sp); the
  // body only folds and unfolds.
  airJump: {
    kind: 'once', frames: 26, blend: 3, lag: { head: 0.6, armF: 0.6 },
    keys: [
      [0, { spin: -8, hipX: 0, hipY: 0, hip: 2, spine: -2, chest: -5, head: 2, twist: 0.2, hipTwist: -0.2, aN: -64, eN: 0.9, aF: -46, eF: 0.9, gN: 104, xN: 0.98, lNr: 46, gF: 82, xF: 0.94, lFr: 40, face: 'effort' }],
      [5, { spin: 14 }, 'sp'],
      [6, { hip: 16, spine: 22, chest: 18, neck: 6, head: 12, twist: 0, aN: 44, eN: 0.66, aF: 40, eF: 0.64, gN: 44, xN: 0.44, lNr: 20, gF: 26, xF: 0.4, lFr: 16 }, 'io'],
      [10, { spin: 98 }, 'sp'],
      [14, { spine: 26, chest: 20, head: 16, aN: 54, eN: 0.6, aF: 48, eF: 0.6, gN: 36, xN: 0.4, gF: 18, xF: 0.38 }, 'io'],
      [16, { spin: 226 }, 'sp'],
      [21, { spin: 322 }, 'sp'],
      [22, { hip: 9, spine: 6, chest: 0, neck: 0, head: -5, twist: 0.3, hipTwist: -0.3, aN: 116, eN: 0.92, aF: -18, eF: 0.9, gN: 104, xN: 0.9, lNr: 44, gF: 48, xF: 0.7, lFr: 24 }, 'io'],
      [26, { spin: 360, hip: 9, spine: 1, chest: -5, head: -7, twist: 0.33, aN: 134, aF: -39, eF: 0.94, gN: 119, xN: 0.96, lNr: 48, gF: 35, xF: 0.63 }, 'out'],
    ],
  },
  // Facing the wall, which is 20 wu ahead: hanging from one hand and one foot, leaning out, the free arm and leg dangle and the weapon with
  // them, the face looks back at the fight. The grip slips a little and is caught again.
  wallCling: {
    kind: 'loop', frames: 44, look: 0.2, hold: 0, lag: { armN: 4, head: 2, weapon: 6 },
    keys: [
      [0, { ...FREE, hipX: -11, hipY: 4, hip: -16, spine: -3, chest: 0, neck: -2, head: 6, headTurn: -1, twist: -0.62, hipTwist: 0.2, aN: 142, eN: 0.8, hN: -16, w: 124, aF: -49, eF: 0.97, hF: -44, lNx: 11, lNy: -27, lNr: -84, gF: 78, xF: 0.9, lFr: 26, handF: 'open', face: 'effort' }],
      [18, { hipY: 6.5, chest: 2, head: 4, aN: 134, w: 116, aF: -52, gF: 84 }],
      [24, { hipY: 9, hip: -18, aF: -55, aN: 130, w: 113 }, 'in'],
      [29, { hipY: 4.4, hip: -15, aF: -48, aN: 148, w: 130, gF: 74 }, 'out'],
    ],
  },
  // The far hand holds the bow, so the near one has to hold on.
  'bow.wallCling': {
    kind: 'loop', frames: 44, look: 0.2, lag: { armF: 4, head: 2, weapon: 6 },
    keys: [
      [0, { ...FREE, hipX: -11, hipY: 4, hip: -16, spine: -3, chest: 0, neck: -2, head: 6, headTurn: -1, twist: 0.3, hipTwist: 0.2, aN: -46, eN: 1, hN: -44, aF: 134, eF: 0.8, w: 46, lNx: 11, lNy: -27, lNr: -84, gF: 78, xF: 0.9, lFr: 26, handN: 'open', handF: 'grip', face: 'effort' }],
      [18, { hipY: 6.5, chest: 2, head: 4, aF: 126, w: 38, aN: -49, gF: 84 }],
      [24, { hipY: 9, hip: -18, aN: -52, aF: 122, w: 34 }, 'in'],
      [29, { hipY: 4.4, hip: -15, aN: -45, aF: 140, w: 52, gF: 74 }, 'out'],
    ],
  },
  // Both feet against the wall behind, knees folded, then the whole body shoots out like an arrow.
  wallJump: {
    kind: 'once', frames: 16, blend: 2, lag: { armN: 0.8, head: 0.8 },
    keys: [
      [0, { hipX: -3, hip: 24, spine: 14, chest: 8, head: -26, twist: -0.3, aN: 176, eN: 0.8, aF: 150, eF: 0.7, gN: 166, xN: 0.5, lNr: -10, gF: 138, xF: 0.44, lFr: -10, face: 'effort' }],
      [3, { hipX: 3, hip: 36, spine: 8, chest: 0, head: -32, twist: 0.45, aN: 152, eN: 0.98, aF: -18, eF: 1, gN: 148, xN: 1, lNr: 62, gF: 138, xF: 0.92, lFr: 56 }, 'snap'],
      [7, { hip: 28, spine: 6, aN: 146, aF: -24, gN: 140, xN: 0.98, gF: 104, xF: 0.8, lFr: 40 }, 'io'],
      [16, { hipX: 0, hip: 9, spine: 2, chest: -4, head: -8, twist: 0.3, aN: 136, eN: 0.92, aF: -38, eF: 0.94, gN: 120, xN: 0.96, lNr: 48, gF: 37, xF: 0.64, lFr: 24 }, 'io'],
    ],
  },

  // ── Dodging ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // A boxer's slip: down, under and back out of reach, all on one round path. The guard stays up, the feet stay put.
  dodgeSpot: {
    kind: 'once', frames: 24, blend: 2, look: 0.4, lag: { armF: 1, head: 0.8 },
    keys: [
      [0, { hipX: 1, hipY: 9, hip: 4, spine: 8, chest: 6, head: -10, twist: -0.2, aN: 62, eN: 0.52, aF: 2, eF: 0.54, face: 'effort' }],
      [4, { hipX: -1, hipY: 20, hip: 5, spine: 12, chest: 10, head: -18, twist: -0.6, hipTwist: -0.4, aN: 50, eN: 0.5, aF: -2, eF: 0.5 }, 'out'],
      [10, { hipX: -13, hipY: 17, hip: -17, spine: -13, chest: -10, head: 20, twist: -0.92, hipTwist: -0.55, aN: 132, eN: 0.74, aF: 18, eF: 0.46, hF: -40, lNx: -20, lFx: 16, lFr: -14 }, 'io'],
      [16, { hipX: -14, hipY: 15, hip: -18, spine: -14, chest: -11, head: 23, twist: -0.96, aN: 140, eN: 0.78, aF: 24, eF: 0.43 }, 'lin'],
      [20, { hipX: -3, hipY: 8, hip: 0, spine: 4, chest: 3, head: -6, twist: -0.42, lFr: 0 }, 'io'],
      [24, STANCE, 'io'],
    ],
  },
  // A flat dive: the body stretches along the way it goes, legs trail. The animator tilts it toward the direction.
  dodgeDir: {
    kind: 'once', frames: 20, blend: 3, look: 0, lag: { head: 1 },
    keys: [
      [0, { hipY: 13, hip: 18, spine: 10, chest: 6, head: -20, twist: 0, aN: 104, eN: 0.74, aF: 60, eF: 0.66, lNx: -24, lNy: -3, lNr: 34, lFx: 4, lFy: -5, lFr: 16, face: 'effort' }],
      [5, { hipX: 4, hipY: 10, hip: 46, spine: 10, chest: 6, head: -48, twist: 0.5, hipTwist: -0.3, aN: 172, eN: 0.96, aF: 164, eF: 0.93, lNx: -57, lNy: -24, lNr: 96, lFx: -32, lFy: -16, lFr: 84 }, 'out3'],
      [13, { hipX: 4, hipY: 12, hip: 38, spine: 9, chest: 6, head: -42, twist: 0.42, aN: 168, eN: 0.95, aF: 158, eF: 0.9, lNx: -54, lNy: -20, lNr: 90, lFx: -20, lFy: -17, lFr: 64 }, 'lin'],
      [20, { ...STANCE, hipY: 9, hip: 8, spine: 7, head: -14, twist: -0.2 }, 'io'],
    ],
  },
  // Away from where he looks: the front foot kicks the floor away, the body flies back with the guard up and the legs trailing in front, and the
  // back foot reaches for the ground, toes first.
  dodgeBack: {
    kind: 'once', frames: 20, blend: 2, look: 0.6, lag: { armF: 0.8, head: 0.6 },
    keys: [
      [0, { y: 0, hipX: 3, hipY: 15, hip: 5, spine: 10, chest: 8, head: -14, twist: -0.3, hipTwist: -0.2, aN: 62, eN: 0.58, aF: 8, eF: 0.6, lNx: -16, lNy: -2, lNr: 24, lFx: 17, lFy: 0, lFr: 0, face: 'effort' }],
      [3, { y: -2, hipX: -3, hipY: 6, hip: -26, spine: 4, chest: 7, head: 13, twist: -0.55, hipTwist: -0.3, aN: 26, eN: 0.8, aF: -12, eF: 0.9, lNx: -4, lNy: -10, lNr: 16, lFx: 37, lFy: -3, lFr: 38 }, 'out'],
      [7, { y: -6, hipX: -6, hipY: 6, hip: -31, spine: 11, chest: 12, head: 15, aN: 20, aF: -8, lNx: 6, lNy: -14, lNr: -26, lFx: 43, lFy: -18, lFr: -34 }, 'out'],
      [11, { y: -5, hip: -27, aN: 28, eN: 0.76, aF: -2, eF: 0.84, lNx: -8, lNy: -13, lNr: 4, lFx: 39, lFy: -18, lFr: -28 }, 'io'],
      [15, { y: 0, hipX: -5, hipY: 14, hip: -8, spine: 9, chest: 8, head: 0, twist: -0.4, aN: 58, eN: 0.62, aF: 10, eF: 0.66, lNx: -23, lNy: 0, lNr: 22, lFx: 29, lFy: -9, lFr: -16 }, 'in'],
      [17, { hipY: 15, hip: 0, head: -6, lNr: 8, lFx: 21, lFy: -3, lFr: -6 }, 'out'],
      [20, { ...STANCE, hipY: 9 }, 'io'],
    ],
  },

  // ── Being hit. Time runs over the hitstun, whatever its length ────────────────────────────────────────────────────────────────────────────

  // The first pose is the frozen picture of the impact: head and chest knocked back, the rest still where it was. The body follows after that.
  hurtLight: {
    kind: 'once', frames: 18, blend: 1, look: 0,
    keys: [
      [0, { hipX: -4, hipY: 8, hip: -5, spine: -8, chest: -10, neck: -8, head: -14, twist: -0.45, hipTwist: -0.1, aN: 40, eN: 0.8, aF: 2, eF: 0.78, lNx: -20, lNr: 0, lFx: 17, lFr: -8, face: 'hurt', handN: 'open', handF: 'open' }],
      [5, { hipX: -9, hipY: 12, hip: -10, spine: -13, chest: -12, neck: -2, head: 8, twist: -0.5, aN: 54, eN: 0.84, aF: 12, eF: 0.82, lNx: -24, lFx: 12, lFr: -14 }, 'out'],
      [18, { ...STANCE, hipY: 7, handN: 'fist', handF: 'fist' }, 'io'],
    ],
  },
  hurtHeavy: {
    kind: 'once', frames: 26, blend: 1, look: 0,
    keys: [
      [0, { hipX: -6, hipY: 6, hip: -10, spine: -13, chest: -14, neck: -12, head: -20, twist: -0.6, hipTwist: -0.25, aN: 24, eN: 0.92, aF: -12, eF: 0.92, gN: 94, xN: 0.94, lNr: 8, gF: 66, xF: 0.94, lFr: 0, face: 'hurt', handN: 'open', handF: 'open' }],
      [6, { hipX: -10, hip: -28, spine: -17, chest: -11, neck: 2, head: 10, twist: -0.7, aN: 22, eN: 0.95, aF: -8, eF: 0.94, gN: 68, xN: 0.84, lNr: 14, gF: 40, xF: 0.9, lFr: 12 }, 'out'],
      [15, { hip: -24, spine: -12, chest: -6, neck: 4, head: 14, aN: 50, eN: 0.86, aF: -2, eF: 0.88, gN: 74, xN: 0.78, gF: 46, xF: 0.84 }, 'io'],
      [26, { hipX: -4, hipY: 5, hip: -8, spine: -4, chest: 0, neck: 2, head: 4, twist: -0.4, aN: 150, eN: 0.8, aF: -20, eF: 0.8, gN: 100, xN: 0.8, gF: 64, xF: 0.76 }, 'io'],
    ],
  },
  // The animator adds the spin. Limbs trail loosely around the centre.
  tumble: {
    kind: 'loop', frames: 26, blend: 1, look: 0,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: -10, spine: -14, chest: -12, neck: -6, head: -14, twist: -0.4, hipTwist: 0.2, aN: 146, eN: 0.9, aF: -30, eF: 0.9, gN: 128, xN: 0.8, lNr: 30, gF: 62, xF: 0.7, lFr: 24, face: 'hurt', handN: 'open', handF: 'open' }],
      [13, { spine: -8, chest: -8, head: -6, aN: 118, eN: 0.8, aF: -12, eF: 0.8, gN: 112, xN: 0.7, gF: 48, xF: 0.8 }],
    ],
  },
  ko: {
    kind: 'loop', frames: 26, blend: 1, look: 0,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: -20, spine: -18, chest: -16, neck: -10, head: -20, twist: -0.6, aN: 138, eN: 0.95, aF: -40, eF: 0.95, gN: 120, xN: 0.95, gF: 60, xF: 0.92, face: 'ko', handN: 'open', handF: 'open' }],
      [13, { aN: 124, aF: -28, gN: 110, gF: 70, neck: -14 }],
    ],
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // A grab on the way through: knees and hip go down together, the hand closes on tick 3, and the catch is held up beside the face.
  pickup: {
    kind: 'once', frames: 16, blend: 2, linger: true, look: 0, lag: { head: 0.8, armF: 1 },
    keys: [
      [0, { ...FREE, hipX: 1, hipY: 14, hip: 16, spine: 14, chest: 8, head: -8, twist: 0.1, aN: 72, eN: 0.9, aF: 130, eF: 0.7, lNx: -16, lNr: 10, lFx: 15, handN: 'open' }],
      [3, { hipX: 4, hipY: 22, hip: 28, spine: 20, chest: 10, head: -20, twist: 0.45, hipTwist: 0.1, aN: 62, eN: 0.98, hN: 10, aF: 172, eF: 0.86, lNr: 24, handN: 'grip' }, 'out'],
      [8, { hipX: -2, hipY: 4, hip: 0, spine: -2, chest: -4, head: -2, twist: -0.36, hipTwist: -0.2, aN: -14, eN: 0.94, hN: -24, aF: 78, eF: 0.6, lNr: 0 }, 'out'],
      [11, { hipY: 5, aN: -10, eN: 0.9 }, 'io'],
      [16, { ...STANCE, aN: 46, eN: 0.64 }, 'io'],
    ],
  },
  // The far hand holds the bow, so the far hand has to fetch it.
  'bow.pickup': {
    kind: 'once', frames: 16, blend: 2, linger: true, look: 0, lag: { head: 0.8, armN: 1 },
    keys: [
      [0, { ...FREE, hipX: 1, hipY: 14, hip: 16, spine: 14, chest: 8, head: -8, twist: -0.4, aF: 70, eF: 0.9, w: -30, aN: 130, eN: 0.7, lNx: -16, lNr: 10, lFx: 15, handF: 'open', handN: 'relaxed' }],
      [3, { hipX: 4, hipY: 22, hip: 28, spine: 20, chest: 10, head: -20, twist: -0.8, hipTwist: -0.3, aF: 62, eF: 0.98, w: -24, aN: 176, eN: 0.86, lNr: 24, handF: 'grip' }, 'out'],
      [8, { hipX: -2, hipY: 4, hip: 0, spine: -2, chest: -4, head: -2, twist: -0.56, hipTwist: -0.2, aF: -14, eF: 1, w: -92, aN: 102, eN: 0.6, lNr: 0 }, 'out'],
      [11, { hipY: 5, aF: -9, w: -86, wO: 0, draw: 0 }, 'io'],
      [16, { ...STANCE, aF: 42, eF: 0.8, hF: 0, w: -52, wO: 1, draw: 0.12, aN: 60, hN: 0, handN: 'grip' }, 'io'],
    ],
  },
  // 16 ticks, the item leaves the hand on tick 4. The animator turns the arm toward the aim. The wind-up stays behind the shoulder, so that no
  // arm hides the face, and the front foot steps into the throw.
  throw: {
    kind: 'once', frames: 16, blend: 2, look: 0.3, hold: 0, lag: { head: 0.8, armF: 0.6 },
    keys: [
      [0, { ...FREE, hipX: -5, hipY: 8, hip: -5, spine: -4, chest: -6, head: 8, twist: -0.75, hipTwist: -0.4, aN: 184, eN: 0.86, hN: -34, aF: -8, eF: 0.9, lNx: -19, lFx: 17, lFy: -6, lFr: -16, face: 'effort', handN: 'grip', handF: 'open' }],
      [2, { hipX: -4, hipY: 10, hip: -6, chest: -9, head: 10, twist: -0.95, hipTwist: -0.1, aN: 196, eN: 0.94, aF: -12, eF: 0.96, lFx: 24, lFy: -5 }, 'out'],
      [4, { hipX: 5, hipY: 11, hip: 10, spine: 10, chest: 8, head: -18, twist: 0.6, hipTwist: 0.35, aN: 350, eN: 1.02, hN: 0, aF: 120, eF: 0.7, lNr: 14, lFx: 25, lFy: 0, lFr: 0, handN: 'open' }, 'in'],
      [7, { hipX: 9, hipY: 13, hip: 15, spine: 13, chest: 10, head: -24, twist: 0.9, aN: 398, eN: 0.98, hN: 22, aF: 160, eF: 0.8, lNr: 30, lFx: 25 }, 'out'],
      [10, { hipX: 8, hipY: 12, aN: 402, eN: 0.94, aF: 156, lNr: 26, lFx: 25, lFy: 0 }, 'io'],
      [13, { hipX: 2, hipY: 8, hip: 6, twist: 0.1, lNr: 6, lFx: 20, lFy: -5 }, 'io'],
      [16, { ...STANCE, aN: 436, handN: 'fist', handF: 'fist' }, 'io'],
    ],
  },
  // The same with the far arm: for the bow, and for a gadget while the near hand keeps its weapon (the animator decides). What is thrown stands free
  // behind the head in the wind-up and goes over the top. The weapon is not keyed, so it swings with the arm that holds it.
  'bow.throw': {
    kind: 'once', frames: 16, blend: 2, look: 0.3, hold: 0, lag: { head: 0.8, armN: 0.6 },
    keys: [
      [0, { ...FREE, hipX: -5, hipY: 8, hip: -5, spine: -4, chest: -6, head: 8, twist: 0.75, hipTwist: 0.4, aF: 184, eF: 0.86, aN: -8, eN: 0.9, lNx: -19, lFx: 17, lFy: -6, lFr: -16, face: 'effort', handF: 'grip', handN: 'open' }],
      [2, { hipX: -4, hipY: 10, hip: -6, chest: -9, head: 10, twist: 0.95, hipTwist: 0.1, aF: 196, eF: 0.94, aN: -12, eN: 0.96, lFx: 24, lFy: -5 }, 'out'],
      [4, { hipX: 5, hipY: 11, hip: 10, spine: 10, chest: 8, head: -18, twist: -0.6, hipTwist: -0.35, aF: 350, eF: 1.02, aN: 120, eN: 0.7, lNr: 14, lFx: 25, lFy: 0, lFr: 0, handF: 'open' }, 'in'],
      [7, { hipX: 9, hipY: 13, hip: 15, spine: 13, chest: 10, head: -24, twist: -0.9, aF: 398, eF: 0.98, aN: 160, eN: 0.8, lNr: 30, lFx: 25 }, 'out'],
      [10, { hipX: 8, hipY: 12, aF: 402, eF: 0.94, aN: 156, lNr: 26, lFx: 25, lFy: 0 }, 'io'],
      [13, { hipX: 2, hipY: 8, hip: 6, twist: -0.1, lNr: 6, lFx: 20, lFy: -5 }, 'io'],
      [16, { ...STANCE, aF: 376, handN: 'fist', handF: 'fist' }, 'io'],
    ],
  },
  // Back on the floating shard: tall and calm, one fist on the hip, weight from one leg to the other, a look down at the fight.
  respawn: {
    kind: 'loop', frames: 120, lag: { head: 4, armF: 3 },
    keys: [
      [0, { hipX: -4, hipY: 3, hip: -4, spine: 0, chest: -3, neck: 0, head: 2, twist: -0.55, hipTwist: -0.36, aN: 114, eN: 0.54, hN: 20, aF: 62, eF: 0.66, lNx: -14, lFx: 14, face: 'neutral' }],
      [34, { hipY: 2, chest: -6, head: -1, aN: 111, aF: 58 }],
      [66, { hipX: 3, hipY: 4.4, hip: 2, spine: 3, chest: 0, neck: 3, head: 7, twist: -0.42, hipTwist: -0.2, aN: 116, aF: 68, eF: 0.62 }],
      [96, { hipX: 2, hipY: 2.6, hip: 0, chest: -4, head: 3, aF: 60 }],
    ],
  },
  intro: {
    kind: 'once', frames: 60, look: 0.5,
    keys: [
      [0, { hipY: 4, hip: 2, spine: 10, chest: 10, head: 18, twist: -0.3, aN: 96, eN: 0.9, aF: 84, eF: 0.9, lNx: -12, lFx: 12, face: 'neutral' }],
      [18, { hipY: 5, spine: 12, chest: 12, head: 20, aN: 92, aF: 80 }, 'io'],
      [28, { hipY: 2, hip: -2, spine: -6, chest: -8, head: -4, twist: -0.55, aN: 20, eN: 0.7, hN: -30, aF: -20, eF: 0.8 }, 'back'],
      [44, { hipY: 3, chest: -7, aN: 24, aF: -16 }, 'io'],
      [60, { ...STANCE, face: 'effort' }, 'io'],
    ],
  },
  taunt: {
    kind: 'once', frames: 70, look: 0, hold: 0,
    keys: [
      [0, { ...FREE, hipY: 5, spine: 4, chest: 3, head: -8, twist: -0.3, aN: 76, eN: 0.6, aF: 16, eF: 0.6, lNx: -14, lFx: 14, face: 'happy' }],
      [12, { hipX: -4, hipY: 6, hip: -6, spine: -4, chest: -4, head: 8, twist: -0.6, aN: 118, eN: 0.62, hN: -60, aF: -18, eF: 0.8, hF: -40, handF: 'open' }, 'back'],
      [24, { hipX: -5, head: 4, aF: -24, eF: 0.72, hF: -90 }, 'io'],
      [32, { head: 10, aF: -14, eF: 0.84, hF: -20 }, 'io'],
      [40, { head: 4, aF: -24, eF: 0.72, hF: -90 }, 'io'],
      [48, { head: 10, aF: -14, eF: 0.84, hF: -20 }, 'io'],
      [70, { ...STANCE, handF: 'fist' }, 'io'],
    ],
  },
  // The far arm goes up, behind the head: the near one would cover the face.
  victory: {
    kind: 'loop', frames: 60, look: 0, hold: 0,
    keys: [
      [0, { ...FREE, hipX: -1, hipY: 4, hip: -3, spine: -4, chest: -7, neck: -2, head: -2, twist: -0.62, hipTwist: -0.4, aN: 112, eN: 0.6, hN: -50, aF: -72, eF: 0.98, hF: 0, lNx: -17, lFx: 15, face: 'happy', handF: 'fist' }],
      [30, { hipY: 8, spine: -2, chest: -4, head: 3, aN: 108, eN: 0.56, aF: -62, eF: 0.86 }],
    ],
  },
  // Shoulders down, arms heavy, one long sigh after the other. The face stays visible: it does most of the work.
  defeat: {
    kind: 'loop', frames: 110, look: 0, hold: 0, lag: { head: 5, armN: 3, armF: 4 },
    keys: [
      [0, { ...FREE, hipX: -2, hipY: 9, hip: 4, spine: 14, chest: 13, neck: 6, head: -4, twist: -0.3, hipTwist: -0.2, aN: 86, eN: 0.95, hN: 12, aF: 78, eF: 0.92, hF: 10, lNx: -13, lFx: 14, face: 'hurt', handN: 'relaxed', handF: 'relaxed' }],
      [36, { hipY: 6.5, spine: 10, chest: 8, head: -8, aN: 90, aF: 82 }],
      [64, { hipY: 11.5, spine: 16, chest: 17, head: 6, aN: 82, aF: 73 }],
      [88, { hipY: 10.5, chest: 15, head: 3, aN: 84, aF: 75 }],
    ],
  },

  // ── Weapon holds: fallback until a weapon file brings its own `hold`. They own arms and weapon while the body keeps moving ─────────────────

  'hammer.hold': { kind: 'hold', frames: 90, sway: 0.12, keys: [[0, { aN: 74, eN: 0.6, w: -62, wO: 1, handN: 'grip', handF: 'grip' }], [45, { aN: 78, w: -57 }]] },
  'lance.hold': { kind: 'hold', frames: 84, sway: 0.15, keys: [[0, { aN: 66, eN: 0.66, w: -16, wO: 1, handN: 'grip', handF: 'grip' }], [42, { aN: 70, w: -12 }]] },
  'fists.hold': { kind: 'hold', frames: 60, sway: 0.4, keys: [[0, { aN: 40, eN: 0.54, hN: -34, aF: -2, eF: 0.62, hF: -34 }], [30, { aN: 47, aF: 5 }]] },
  'scythe.hold': { kind: 'hold', frames: 80, sway: 0.25, keys: [[0, { aN: 66, eN: 0.66, w: -50, aF: 34, eF: 0.6, handN: 'grip' }], [40, { aN: 71, w: -45, aF: 39 }]] },
};
