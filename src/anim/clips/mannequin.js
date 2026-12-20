// The mannequin: a development figure with standard proportions. Its clips are the worked examples of docs/ANIMATION_GUIDE.md.
//   node tools/sheet.mjs --char mannequin --weapon blade --clips slash,flip --out x.png
//   node tools/sheet.mjs --char mannequin --weapon unarmed --clips kick --out x.png
// They have names of their own, so they never hide a clip of the weapon files.

export const body = {};
export const style = {};

const STANCE = { hipX: -1.5, hipY: 5.5, hip: 3, spine: 5, chest: 4, neck: 2, head: -10, twist: -0.34, hipTwist: -0.2, aF: 16, eF: 0.6, lNx: -19, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0 };

export default {
  // A forehand cut with the blade, from behind the shoulder down through the target.
  slash: {
    kind: 'attack', lag: { head: 0.05, armF: 0.08 },
    keys: [
      [0, { ...STANCE, aN: 64, eN: 0.66, w: -34, face: 'effort' }],
      // Wind-up: near shoulder back, weight on the back foot, blade over the shoulder.
      [0.52, { hipX: -8, hipY: 11, hip: -6, spine: -4, chest: -6, head: 6, twist: -0.9, hipTwist: -0.55, aN: -128, eN: 0.7, w: -196, aF: 2, eF: 0.88, lNx: -19, lFx: 14, lFy: 0 }, 'io'],
      // The hips start while the arm is still going back, and the front foot lifts for the step.
      [0.74, { hipX: -5, twist: -0.96, hipTwist: -0.1, aN: -136, w: -208, lFx: 22, lFy: -8, lFr: -18 }, 'io'],
      // Over the top: the arm leads, the blade lags behind it like a whip.
      [1, { hipX: 3, hipY: 11, hip: 4, spine: 3, chest: 2, head: -6, twist: -0.25, hipTwist: 0.32, aN: -66, eN: 0.94, w: -112, lFx: 31, lFy: -1, lFr: -10 }, 'in'],
      // Contact: arm long, shoulder thrown forward, blade catching up.
      [1.36, { hipX: 9, hipY: 13, hip: 10, spine: 10, chest: 7, head: -18, twist: 0.5, hipTwist: 0.46, aN: -2, eN: 1.02, w: -6, aF: 96, eF: 0.66, lFx: 32, lFy: 0, lFr: 0 }, 'lin'],
      [2, { hipX: 12, hipY: 16, hip: 14, spine: 14, chest: 9, head: -26, twist: 0.88, hipTwist: 0.52, aN: 33, eN: 1, w: 20, aF: 152, eF: 0.74, lNr: 28 }, 'out'],
      // Follow-through: a little further than planned, then a hold. The tip stays above the floor and the line from foot to tip stays readable.
      [2.14, { hipY: 17, aN: 38, w: 27, twist: 0.95 }, 'out'],
      [2.5, { hipX: 11, hipY: 15.5, aN: 36, w: 24, twist: 0.9, lNr: 24, lFx: 32, lFy: 0 }, 'io'],
      // Recovery: the front foot steps back instead of creeping.
      [2.76, { lFx: 23, lFy: -7, lFr: 8 }, 'io'],
      [3, { ...STANCE, aN: 64, eN: 0.66, w: -34 }, 'io'],
    ],
    events: [[0.9, 'sfx', 'swing.blade'], [1, 'hitbox_on']],
  },

  // A roundhouse kick. The leg changes from a foot target (standing) to aim + extension (kicking) and back inside one clip.
  kick: {
    kind: 'attack', trail: 'footN', lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, aN: 76, eN: 0.6, aF: 16, face: 'effort' }],
      // Chamber: the knee comes up in front, the body leans away, the arms open the hip.
      [0.76, { hipX: 3, hipY: 3, hip: -10, spine: -2, chest: 0, head: 4, twist: 0.25, hipTwist: -0.35, aN: 118, eN: 0.8, aF: -14, eF: 0.7, gN: 34, xN: 0.46, lNr: 24, lFx: 11, lFr: 0 }, 'io'],
      // The hip turns over and throws the leg. Shoulders go the other way, or the figure would spin.
      [1.12, { hipX: 8, hipY: 1, hip: -24, spine: -6, chest: 2, head: 14, twist: -0.45, hipTwist: 0.85, aN: 146, eN: 0.92, aF: 30, eF: 0.6, gN: -12, xN: 1, lNr: 46, lFr: 16 }, 'in'],
      [1.4, { gN: -16, aN: 152 }, 'out'],
      [2, { hip: -22, gN: -9, xN: 0.98, hipTwist: 0.9 }, 'io'],
      // Pull the shin back before the foot goes down: a kick that just drops looks like falling.
      [2.4, { hipX: 5, hipY: 4, hip: -10, spine: 0, head: 4, twist: -0.2, hipTwist: 0.3, gN: 36, xN: 0.56, lNr: 24, lFx: 11, lFr: 4, aN: 110, eN: 0.7 }, 'io'],
      [2.7, { lFx: 14, lFy: -4, lFr: 0 }, 'io'],
      [3, { ...STANCE, aN: 76, eN: 0.6, aF: 16 }, 'io'],
    ],
    events: [[0.95, 'sfx', 'swing.unarmed'], [1, 'hitbox_on']],
  },

  // An airborne somersault cut: `spin` turns the whole figure, the arm only has to stay long.
  flip: {
    kind: 'attack', lag: { head: 0.04 },
    keys: [
      [0, { hipY: 0, hip: 6, spine: 4, chest: 2, head: -8, twist: 0, aN: 64, eN: 0.7, w: -34, aF: 10, eF: 0.7, gN: 108, xN: 0.8, gF: 62, xF: 0.68, spin: 0, face: 'effort' }],
      [0.7, { spin: -26, hip: -6, spine: -10, chest: -8, head: 8, twist: -0.8, aN: -120, eN: 0.8, w: -170, aF: -20, eF: 0.86, gN: 112, xN: 0.6, gF: 54, xF: 0.5 }, 'io'],
      [1.5, { spin: 190, hip: 14, spine: 14, chest: 10, head: -10, twist: 0.5, aN: -6, eN: 1, w: 8, aF: 140, eF: 0.7, gN: 80, xN: 0.5, gF: 50, xF: 0.46 }, 'in'],
      [2, { spin: 318, aN: 22, w: 34, twist: 0.7 }, 'lin'],
      [2.4, { spin: 360, hip: 6, spine: 8, chest: 6, head: -10, aN: 60, eN: 0.9, w: 80, gN: 106, xN: 0.84, gF: 66, xF: 0.76 }, 'out'],
      [3, { spin: 360, hip: 4, spine: 6, chest: 4, head: -8, twist: -0.1, aN: 64, eN: 0.7, w: -34, aF: 10, eF: 0.7 }, 'io'],
    ],
    events: [[0.95, 'sfx', 'swing.blade']],
  },
};
