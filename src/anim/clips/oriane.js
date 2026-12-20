// Oriane's own clips. She is on stage, always: chest out, chin up, weight rolling from foot to foot as if the floor were a deck. Every action has
// an entrance and a flourish; the strike between them is short and exact. Braids, coat-tails and plume are not animated here: they act by
// themselves, see `Acting` in src/render/skins/oriane.js. Owner: D.

import common from './common.js';

export const body = { scale: 0.96, leg: 1.1, torso: 1.1, arm: 1.06, shoulder: 0.94, hip: 1.06, head: 1.08, neck: 1.3, foot: 1.12, hand: 1.12 };
/** Her walk is her own; only the counter-rotation is a little grander than written. */
export const style = { stride: 1, lift: 1, bounce: 1, lean: 1, arms: 1, width: 1, twist: 1.1 };

/**
 * Stage directions for the skin, carried by `wS` (stretch of the weapon): while it has exactly one of these values, the skin shows a prop, takes the
 * hat off her head, or gives the braids something to do. Nobody can see half a percent on a weapon. Key it with the ease 'hold', so that it switches
 * instead of sliding. What lies in the near hand is below 1, everything else above: an interrupted gesture fades back to 1 and passes nothing.
 */
export const PROPS = Object.freeze({ glass: 1.0023, glassShut: 1.0017, glassN: 0.9977, glassShutN: 0.9983, hat: 0.9961, encore: 1.0031, anchor: 1.0043 });
/** From here to RISE + 0.001 the anchor of her entrance goes back up, all the way to the ship. */
export const RISE = 1.005;
/** From here to HELM + 0.001 the phantom wheel of her ship turns from one side to the other. */
export const HELM = 1.006;

// ── Standing ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Making a leg: the weight on the brass boot, the other foot presented, fist on the hip, the free hand offers you the view. */
const LEGS = { lNx: -16, lNy: 0, lNr: 0, lFx: 22, lFy: 0, lFr: 18 };
const TRUNK = { hipX: -4, hipY: 4, hip: -8, spine: -3, chest: -8, neck: 7, head: 7, twist: -0.62, hipTwist: -0.36 };
const ARMS = { aN: 124, eN: 0.46, hN: 40, bN: 1, aF: 14, eF: 0.82, hF: -24, handN: 'fist', handF: 'relaxed' };
const STANCE = { ...TRUNK, ...LEGS, ...ARMS };
/** Arms and weapon as the holds of lance.js and bow.js carry them, so that signatures begin and end there. */
const LANCE = { aN: 112, eN: 0.6, hN: 0, w: -16, wG: -28, wO: 1, wP: 48, wZ: 1, handN: 'grip', handF: 'grip' };
const BOW = { aF: 42, eF: 0.8, hF: 0, w: -52, wO: 1, draw: 0.12, aN: 60, eN: 0.6, hN: 0, bN: 1, handF: 'grip', handN: 'grip' };
/** No second hand on shaft or string: gestures need both arms. */
const FREE = { wO: 0, draw: 0 };

const ARM = /^(a|e|h|b)[NF]$|^hand[NF]$|^fZ$/;
/** The same clip with arms of its own: whatever its keys say about arms is dropped, the keys in `arms` come instead. */
const rearm = (clip, arms) => ({ ...clip, keys: [...clip.keys.map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => !ARM.test(k))), ...ease]), ...arms].sort((a, b) => a[0] - b[0]) });
/** The same gesture with other arms: `at` merges channels into the keys of those times. A time that the clip does not know becomes a switch. */
const dress = (clip, at) => ({ ...clip, keys: [...clip.keys.map(([t, v, ...ease]) => [t, { ...v, ...at[t] }, ...ease]), ...Object.keys(at).map(Number).filter(t => !clip.keys.some(k => k[0] === t)).map(t => [t, at[t], 'hold'])].sort((a, b) => a[0] - b[0]) });
/** The harpoon stands behind her like a flagpole, the near hand on it: [arm, extension, angle of the shaft]. */
const pole = (aN, eN, w = -95) => ({ aN, eN, w, hN: 0, wG: 4, wO: 0, handN: 'grip' });

/**
 * The deck rolls. One wave: weight on the brass boot at `t`, over the front foot half a wave later. Hips first, chest against them, the head stays
 * level and the free hand comes last (see `lag`). `a` is how high the sea goes.
 */
const roll = (t, a = 1, len = 104) => [
  [t, { hipX: -4 - 3 * a, hipY: 3.6, hip: -8 - 3 * a, spine: -1, chest: -5, neck: 6, head: 8 + 3 * a, twist: -0.66, hipTwist: -0.44, lNr: 0, lFr: 16 + 10 * a, aN: 128, eN: 0.44, aF: 4, eF: 0.86, hF: -34 }],
  [t + len * 0.5, { hipX: 2 + 4 * a, hipY: 7 + 1.5 * a, hip: -2, spine: -5 - 3 * a, chest: -9 - a, neck: 9, head: 5 + 2 * a, twist: -0.48, hipTwist: -0.2, lNr: 10 * a, lFr: 0, aN: 118, eN: 0.5, aF: 26, eF: 0.74, hF: -12 }],
];

// Three waves under her feet. Then: arms wide, for the gallery. A hand behind the ear, for the applause. It must be that the gallery is merely
// elsewhere; she thanks it anyway, two fingers at the brim.
const IDLE = {
  kind: 'loop', frames: 516, lag: { neck: 2, head: 4, armN: 3, armF: 6 },
  keys: [
    [0, { ...STANCE, fZ: 0, face: 'neutral' }], ...roll(4, 0.8), ...roll(108, 1.1), ...roll(212, 0.9),
    [314, { hipX: -5, hipY: 4, hip: -9, spine: -1, chest: -5, neck: 6, head: 9, twist: -0.64, hipTwist: -0.4, lNr: 0, lFr: 20, aN: 126, eN: 0.45, aF: 8, eF: 0.84, hF: -34 }, 'sp'],
    // gathers it up ...
    [332, { hipX: -2, hipY: 11, hip: 4, spine: 6, chest: 5, neck: 4, head: -4, twist: -0.3, hipTwist: -0.2, lFr: 8, aN: 62, eN: 0.44, hN: 10, aF: 66, eF: 0.5, hF: 20, handN: 'relaxed', handF: 'relaxed' }, 'io'],
    // ... and there it is!
    [346, { hipX: 4, hipY: 1.4, hip: -9, spine: -8, chest: -13, neck: 6, head: 6, twist: -0.78, hipTwist: -0.4, lNr: 26, lFx: 19, lFr: 0, aN: -156, eN: 0.98, hN: -24, aF: -34, eF: 1, hF: -20, handN: 'open', handF: 'open', face: 'happy' }, 'back'],
    [372, { hipX: 4.4, hipY: 1.6, hip: -8, chest: -11, head: 8, lNr: 22, aN: -151, eN: 0.96, aF: -29, eF: 0.97 }, 'io'],
    // Nothing? She leans in: a little louder, please.
    [392, { hipX: 9, hipY: 7, hip: 4, spine: 3, chest: 0, neck: 9, head: 3, twist: -0.5, hipTwist: -0.2, lNr: 16, aN: -112, eN: 0.62, hN: 20, bN: -1, aF: 52, eF: 0.6, hF: 0, handF: 'relaxed', face: 'neutral' }, 'io'],
    [412, { hipX: 9.6, head: 6, aN: -110 }, 'io'],
    [420, { hipX: 12, hipY: 8.6, hip: 7, neck: 12, head: 8, lNr: 24, aN: -108 }, 'io'],
    [438, { hipX: 12.4, head: 6, aN: -107 }, 'io'],
    // One is too kind.
    [452, { hipX: -2, hipY: 5, hip: -6, spine: -3, chest: -8, neck: 5, head: 14, twist: -0.6, hipTwist: -0.36, lNr: 0, lFr: 10, aN: 130, eN: 0.5, hN: 34, bN: 1, aF: -70, eF: 0.86, hF: 12, handN: 'fist', handF: 'point', face: 'happy' }, 'io'],
    [453, { fZ: 1 }, 'hold'],
    [460, { head: 4, aF: -76, eF: 0.92, hF: 10 }, 'out'],
    [478, { hipX: -4, head: 6, aF: -74, eF: 0.92 }, 'io'],
    [486, { aF: -50, eF: 1, hF: -30, handF: 'open', face: 'neutral' }, 'out'],
    [487, { fZ: 0 }, 'hold'],
    [500, { handF: 'relaxed' }, 'hold'],
    [506, { hipX: -6, hipY: 4, hip: -10, head: 10, lFr: 22, aN: 127, eN: 0.45, aF: 6, eF: 0.86, hF: -36 }, 'io'],
  ],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Glass out, snap, a long look at the horizon. Not there. Not there either. She shrugs: merely elsewhere. (One of her braids knows better.)
const TAUNT = {
  kind: 'once', frames: 118, look: 0, hold: 0, lag: { head: 2 },
  keys: [
    [0, { ...STANCE, ...FREE, wS: 1, fZ: 0, face: 'neutral' }],
    [9, { hipX: -3, hipY: 8, hip: -2, spine: 4, chest: 2, neck: 4, head: 2, twist: -0.4, aF: 100, eF: 0.46, hF: -10, aN: 128, eN: 0.46, lFr: 8 }, 'io'],       // inside the coat
    [13, { wS: PROPS.glassShut, handF: 'fist' }, 'hold'],
    [21, { hipX: -6, hipY: 3, hip: -10, spine: -4, chest: -9, neck: 5, head: 8, twist: -0.66, aF: -14, eF: 0.9, hF: -70, lFr: 20 }, 'out'],                         // there it is
    [24, { wS: PROPS.glass }, 'hold'],
    [27, { aF: -18, eF: 0.94, hF: -74, head: 5 }, 'out'],
    [31, { fZ: 1 }, 'hold'],
    [40, { hipX: 9, hipY: 6, hip: 3, spine: 5, chest: 2, neck: 8, head: -8, twist: -0.52, hipTwist: -0.2, aF: -31, eF: 0.75, hF: -20, aN: 158, eN: 0.9, hN: 0, lNr: 16, lFr: 0, handN: 'relaxed' }, 'io'],   // to the eye
    [52, { hipX: 10, hipY: 6.6, head: -10, aN: 155, aF: -33, eF: 0.75, hF: -18 }, 'io'],
    [60, { hipX: 7, hipY: 3.6, hip: -2, spine: 1, chest: -2, head: -16, aN: 150, aF: -54, eF: 0.77, hF: -14 }, 'io'],                                                                        // a bit higher, perhaps
    [70, { hipX: 7.4, head: -18, aN: 148, aF: -55, hF: -16 }, 'io'],
    [78, { hipX: 1, hipY: 7, hip: 0, spine: 4, chest: 2, neck: 6, head: 8, aF: 22, eF: 0.66, hF: -62, aN: 130, eN: 0.5, lNr: 4 }, 'io'],                          // looks at the glass
    [79, { fZ: 0 }, 'hold'],
    [86, { wS: PROPS.glassShut }, 'hold'],
    [92, { hipX: -5, hipY: 3, hip: -8, spine: -2, chest: -3, neck: -2, head: 20, twist: -0.7, hipTwist: -0.36, aN: 176, eN: 0.8, hN: -66, aF: -8, eF: 0.8, hF: -70, lNr: 0, lFr: 14, handN: 'open', face: 'happy' }, 'back'],   // well!
    [106, { hipY: 4, head: 17, aN: 173, eN: 0.78, aF: -5, eF: 0.78 }, 'io'],
    [110, { wS: 1 }, 'hold'],
    [118, { ...STANCE, hN: 40, handN: 'fist', face: 'neutral' }, 'io'],
  ],
  events: [[13, 'sfx', 'swing.unarmed'], [24, 'sfx', 'catch'], [24, 'fx', { name: 'oriane.glint', at: 'handF' }], [86, 'sfx', 'drop']],
};

// The brass boot on the sea chest, the hat high, and then the bow: down over the knee, the hat swept out behind like a wing. The applause comes
// from her own braids. One must be able to rely on one's crew.
const VICTORY = {
  kind: 'loop', frames: 168, look: 0, hold: 0, lag: { head: 3, armF: 4 }, breath: 0.4,
  keys: [
    [0, { ...FREE, wS: PROPS.hat, hipX: -2, hipY: 4, hip: -8, spine: -7, chest: -12, neck: 5, head: 8, twist: -0.66, hipTwist: 0.1, aN: -128, eN: 0.98, hN: -6, bN: 1, aF: 96, eF: 0.5, hF: -40, lNx: 18, lNy: -31, lNr: 0, lFx: -19, lFy: 0, lFr: 0, face: 'happy', handN: 'grip', handF: 'relaxed' }],
    [12, { aN: -115, hipY: 3, head: 5 }, 'io'], [24, { aN: -134, hipY: 5, head: 10 }, 'io'], [36, { aN: -114, hipY: 3, head: 4 }, 'io'],                                     // hat to the gallery
    [46, { hipX: -1, hipY: 2, hip: -8, spine: -7, chest: -14, neck: 5, head: 8, twist: -0.66, aN: -104, eN: 1.02, aF: 92 }, 'io'],
    [66, { hipX: -7, hipY: 12, hip: 32, spine: 18, chest: 13, neck: 4, head: -18, twist: -0.4, hipTwist: 0.2, aN: -150, eN: 1.02, hN: -24, aF: 36, eF: 0.92, hF: -20, lFr: 14, handF: 'open' }, 'io3'],   // the bow
    [72, { hipY: 14, hip: 34, head: -14, aN: -160 }, 'out'],
    [106, { hipY: 13, hip: 33, spine: 17, head: -17, aN: -155, aF: 39 }, 'io'],
    [134, { hipX: -2, hipY: 3, hip: -9, spine: -8, chest: -14, neck: 5, head: 10, twist: -0.7, hipTwist: 0.1, aN: -122, eN: 1, hN: -6, aF: -20, eF: 1, hF: -30, lFr: 0 }, 'io3'],                        // and up, arms to all of you
    [150, { hipY: 4.6, head: 7, aN: -127, aF: -14, eF: 0.96 }, 'io'],
  ],
  events: [[66, 'sfx', 'sig.wind']],
};

// Woe! The back of the hand at the brow, the knees give way, the last act of an opera. Then one look to see whether anybody is watching.
// Nobody? Woe, then, once more, and bigger.
const DEFEAT = {
  kind: 'loop', frames: 196, look: 0, hold: 0, blend: 9, lag: { head: 4, armN: 5 }, breath: 0.7,
  keys: [
    [0, { ...FREE, fZ: 1, hipX: 4, hipY: 9, hip: -8, spine: -7, chest: -9, neck: 2, head: 3, headTurn: 0, twist: -0.66, hipTwist: -0.3, aN: 142, eN: 0.96, hN: 30, aF: -106, eF: 0.72, hF: 64, lNx: -17, lNy: 0, lNr: 0, lFx: 21, lFy: 0, lFr: 24, face: 'hurt', handN: 'relaxed', handF: 'relaxed' }],
    [36, { hipX: 7, hipY: 15, hip: -11, spine: -9, chest: -10, head: 2, aN: 134, aF: -112, lFr: 34 }, 'io'],       // sinks
    [70, { hipX: 3, hipY: 8, hip: -7, spine: -6, head: 5, aN: 146, aF: -98, lFr: 20 }, 'io'],
    [100, { hipX: 6, hipY: 12, hip: -10, spine: -8, head: 2, aN: 136, aF: -100, lFr: 30 }, 'io'],
    [122, { hipX: 1, hipY: 7, hip: 0, spine: 4, chest: 1, neck: 6, head: 2, headTurn: -1, twist: -0.74, aN: 124, eN: 0.78, aF: -57, eF: 0.75, hF: 40, lFr: 4, face: 'neutral' }, 'io'],   // anybody?
    [148, { hipX: 2, hipY: 7.6, head: 5, aN: 122, aF: -50 }, 'io'],
    [156, { hipX: -4, hipY: 4, hip: 3, spine: 6, chest: 4, neck: 2, head: -2, headTurn: -0.3, aN: 96, eN: 0.8, aF: -56, eF: 0.77 }, 'io'],      // a breath for the encore
    [159, { face: 'hurt' }, 'hold'],
    [170, { hipX: 8, hipY: 13, hip: -13, spine: -10, chest: -12, neck: 0, head: 2, headTurn: 0, twist: -0.66, aN: 158, eN: 1, aF: -118, eF: 0.73, hF: 64, lFr: 34, face: 'hurt' }, 'back'],
  ],
};

// Lowered from the ship, wherever it is, standing on its anchor. She steps off, sends it back up, and presents herself.
const INTRO = {
  kind: 'once', frames: 116, look: 0.2, hold: 0.35, blend: 1, lag: { head: 1.5, armF: 2 },
  keys: [
    [0, { ...FREE, wS: PROPS.anchor, x: -28, y: -330, fZ: 0, hipX: 6, hipY: -10, hip: 16, spine: -3, chest: -11, neck: 2, head: 0, twist: -0.6, hipTwist: -0.2, aN: 196, eN: 0.52, hN: 0, bN: 1, aF: -10, eF: 0.96, hF: -24, lNx: -15.6, lNy: -15, lNr: 0, gF: 62, xF: 0.84, lFr: 40, face: 'neutral', handN: 'fist', handF: 'relaxed' }],
    [18, { y: -88, aF: -24 }, 'lin'],
    [27, { y: 0, hipY: -9, gF: 74, xF: 0.86 }, 'out'],                                                                                                        // it touches down
    [30, { hipY: 0, hip: 20, spine: 2, chest: -6, head: -8, aN: 213, eN: 0.58, aF: 20, gF: 66, xF: 0.7, lFr: 20 }, 'out'],
    [38, { x: -22, hipX: 0, hipY: 4, hip: 6, spine: 2, chest: -4, head: 0, aN: 208, eN: 0.6, aF: 30, eF: 0.86, gF: 58, xF: 0.82, lFr: 0 }, 'io'],                 // one step down
    [44, { x: -12, hipX: 2, hipY: 8, aN: 168, eN: 0.8, lFx: 22, lFy: 0, lFr: 0, lNx: -32, lNy: -16, lNr: 34 }, 'io'],
    [45, { wS: RISE }, 'hold'],
    [52, { x: 0, hipX: 2, hipY: 6, hip: -2, spine: 0, aN: 128, eN: 0.56, aF: 46, eF: 0.7, lNx: -16, lNy: 0, lNr: 0, lFx: 20, lFy: 0 }, 'io'],
    [62, { hipX: -5, hipY: 3, hip: -10, spine: -6, chest: -10, neck: -2, head: -6, twist: -0.5, aN: 126, eN: 0.46, hN: 40, aF: -62, eF: 1, hF: -10, handF: 'open' }, 'io'],   // off you go, my dear
    [67, { wS: RISE + 0.0002, aF: -70 }, 'in'], [73, { aF: -56 }, 'io'],
    [80, { wS: RISE + 0.00098, aF: -66, head: -10 }, 'in'],
    [81, { wS: 1 }, 'hold'],
    [86, { hipX: -2, hipY: 9, hip: 2, spine: 4, chest: 3, neck: 4, head: 2, twist: -0.3, aN: 66, eN: 0.5, hN: 10, aF: 60, eF: 0.56, handN: 'relaxed', handF: 'relaxed' }, 'io'],
    [94, { hipX: 4, hipY: 0.6, hip: -8, spine: -7, chest: -12, neck: 5, head: 6, twist: -0.78, aN: -158, eN: 0.98, hN: -24, aF: -32, eF: 1, hF: -20, lNr: 22, handN: 'open', handF: 'open', face: 'happy' }, 'back'],   // Oriane Saltmere!
    [106, { hipY: 2, chest: -10, head: 8, aN: -153, aF: -27, eF: 0.97, lNr: 18 }, 'io'],
    [116, { ...STANCE, aN: 124, handN: 'fist', face: 'neutral' }, 'io'],
  ],
  events: [[2, 'sfx', 'sig.wind'], [27, 'sfx', 'land.hard'], [27, 'sfx', 'step.metal'], [27, 'fx', { name: 'oriane.moored', x: 0 }], [44, 'sfx', 'step.metal']],
};

// The figurehead: one kick, and she hangs in the air in front of her own coat. Chest first, both arms swept back, toes last.
const DASH = {
  kind: 'once', frames: 11, blend: 3, lag: { head: 0.6, armF: 0.6 }, contacts: { N: [[0, 2]], F: [[10.5, 11]] },
  keys: [
    [0, { hipX: -4, hipY: 13, hip: 14, spine: 12, chest: 10, neck: 2, head: -26, twist: -0.5, hipTwist: 0.2, aN: 96, eN: 0.6, aF: 34, eF: 0.6, lNx: -18, lNy: 0, lNr: 30, lFx: 10, lFy: -9, lFr: 10, face: 'effort', handN: 'open', handF: 'open' }],
    [2.6, { hipX: 8, hipY: 12, hip: 46, spine: -6, chest: -14, neck: -4, head: -14, twist: 0.1, hipTwist: -0.2, aN: 188, eN: 1, hN: 12, aF: 176, eF: 0.98, hF: 10, lNx: -48, lNy: -3, lNr: 78, lFx: 22, lFy: -16, lFr: 24 }, 'out'],
    [5, { hipX: 11, hipY: 8, hip: 55, spine: -12, chest: -24, neck: -6, head: -8, aN: 202, aF: 188, gN: 162, xN: 1, lNr: 62, gF: 138, xF: 0.9, lFr: 56 }, 'out'],
    [8.5, { hipX: 11, hipY: 9, hip: 50, spine: -9, chest: -19, head: -10, aN: 196, aF: 182, gN: 156, xN: 0.98, gF: 112, xF: 0.82, lFr: 40 }, 'lin'],
    [11, { hipX: 2, hipY: 10, hip: 18, spine: 0, chest: -4, neck: 0, head: -10, twist: -0.1, hipTwist: 0, aN: 142, eN: 0.84, aF: 60, eF: 0.66, lNx: -36, lNy: -14, lNr: 62, lFx: 28, lFy: 0, lFr: -10, handN: 'relaxed', handF: 'relaxed' }, 'io'],
  ],
  events: [[0.5, 'sfx', 'step.metal']],
};

/** The far hand at the brim. */
const HAT = { aF: -62, eF: 0.87, hF: 28, fZ: 1, handF: 'relaxed' };

/** With a weapon she is on guard for the first two thirds of a second, so that nothing flickers between two attacks. Then she relaxes, grandly. */
const WAVES = [108, 212];

// ── Being hit, and holding on ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Overboard! One hand saves the hat, the other one calls the heavens as a witness, and the boots go up where the audience can see them.
const TUMBLE = {
  kind: 'loop', frames: 40, blend: 1, look: 0, lag: { head: 2, armN: 2 },
  keys: [
    [0, { ...FREE, hipX: 11, hipY: 10, hip: -24, spine: -8, chest: -6, neck: 4, head: 8, twist: -0.6, hipTwist: -0.3, fZ: 0, aN: 220, eN: 0.96, hN: 30, aF: -48, eF: 1.04, hF: -24, gN: 6, xN: 1, lNr: 30, gF: -30, xF: 0.94, lFr: 20, face: 'hurt', handN: 'relaxed', handF: 'open' }],
    [10, { aN: 219, aF: -66, hF: 18, gN: -8, gF: -8 }],
    [20, { hip: -30, head: 13, aN: 214, aF: -42, hF: -24, gN: -28, xN: 0.94, gF: 8, xF: 1 }],
    [30, { aN: 217, aF: -62, hF: 18, gN: -10, gF: -12 }],
  ],
};

// The swoon. The back of the hand to the brow, the other arm away from everything, and only when everybody has seen it does she come round.
const HURT_HEAVY = {
  kind: 'once', frames: 26, blend: 1, look: 0, lag: { head: 0.8, armN: 0.6 },
  keys: [
    [0, { ...FREE, fZ: 1, hipX: -4, hipY: 5, hip: -12, spine: -10, chest: -12, neck: -8, head: -18, twist: -0.6, hipTwist: -0.2, aN: 60, eN: 0.94, hN: 10, aF: -30, eF: 0.7, hF: -40, gN: 92, xN: 0.98, lNr: 14, gF: 64, xF: 0.94, lFr: 0, face: 'hurt', handN: 'open', handF: 'open' }],
    [6, { hipX: -4, hip: -18, spine: -12, chest: -10, neck: 0, head: 2, aN: 138, eN: 1.02, hN: -20, aF: -60, eF: 0.72, hF: -70, gN: 88, xN: 1, lNr: 46, gF: 34, xF: 0.62, lFr: 24 }, 'out'],
    [15, { hipX: -3, hip: -21, head: 6, aN: 150, aF: -64, gN: 92, gF: 40 }, 'io'],
    [26, { hipX: 0, hipY: 0, hip: 2, spine: 2, chest: -2, neck: 4, head: 4, twist: -0.52, hipTwist: -0.26, aN: 202, eN: 0.94, hN: -10, aF: -74, eF: 0.92, hF: 18, gN: 108, xN: 0.9, lNr: 24, gF: 62, xF: 0.76, lFr: 20 }, 'io'],
  ],
};

// Any captain can hang in the rigging by one hand and one boot. The other hand belongs to the horizon, and the ship rolls, wherever it is.
const WALL = {
  kind: 'loop', frames: 120, look: 0, hold: 0, lag: { head: 3, armN: 5 },
  keys: [
    [0, { ...FREE, fZ: 0, hipX: -18, hipY: 4, hip: -22, spine: -6, chest: -6, neck: 4, head: 14, headTurn: -1, twist: -0.8, hipTwist: -0.2, aN: 196, eN: 1.02, hN: -10, aF: -34, eF: 1.02, hF: -40, lNx: 12, lNy: -14, lNr: -70, lFx: 13, lFy: -44, lFr: -80, face: 'neutral', handN: 'open', handF: 'open' }],
    [60, { hipX: -13, hipY: 7, hip: -14, spine: -2, chest: -2, head: 8, aN: 178, hN: 14, aF: -44, eF: 0.96 }],
  ],
};

// The last act is sung on one's knees, floor or no floor.
const KO = {
  kind: 'loop', frames: 30, blend: 1, look: 0, lag: { head: 2 },
  keys: [
    [0, { ...FREE, fZ: 0, hipX: 0, hipY: -2, hip: -10, spine: -8, chest: -8, neck: 2, head: 2, twist: -0.8, hipTwist: -0.4, aN: 168, eN: 1.04, hN: -30, aF: -44, eF: 1.04, hF: -30, gN: 112, xN: 0.66, lNr: 50, gF: 74, xF: 0.7, lFr: 50, face: 'ko', handN: 'open', handF: 'open' }],
    [15, { hip: -14, chest: -10, head: 7, aN: 180, hN: 10, aF: -54, hF: 10, gN: 108, gF: 78 }],
  ],
};

// An affront! The hat is safe. The dignity too, in a moment.
const HURT_LIGHT = {
  kind: 'once', frames: 18, blend: 1, look: 0, lag: { head: 0.5 },
  keys: [
    [0, { hipX: -5, hipY: 7, hip: -8, spine: -9, chest: -10, neck: -7, head: -12, twist: -0.5, hipTwist: -0.2, aN: 70, eN: 0.84, hN: 10, aF: -20, eF: 0.84, hF: 0, fZ: 1, lNx: -20, lNy: 0, lNr: 0, lFx: 19, lFy: 0, lFr: -8, face: 'hurt', handN: 'open', handF: 'open' }],
    [5, { hipX: -10, hipY: 9, hip: -13, spine: -8, chest: -9, neck: 2, head: 8, twist: -0.66, lNx: -23, lFx: 15, lFr: -12 }, 'out'],
    [6, { aN: 152, eN: 0.96, hN: -20, aF: -78, eF: 0.88, hF: 24 }, 'io'],
    [12, { hipX: -6, hipY: 4, hip: -10, spine: -4, chest: -10, neck: 5, head: 4, aN: 140, eN: 0.7, hN: 20, aF: -70, eF: 0.9 }, 'io'],
    [13, { fZ: 0 }, 'hold'],
    [18, { ...STANCE }, 'io'],
  ],
};

export default {
  idle: IDLE,
  // The harpoon rests on its flukes, as anchors do. For the great gesture she plants it upright, with a thud.
  'lance.idle': {
    ...rearm(IDLE, [
      [0, { ...LANCE, fZ: 0 }], [40, { aN: 109, w: -13 }, 'io'],
      [56, { aN: 132, eN: 0.61, w: 23, wO: 0.5, aF: 40, eF: 0.8, hF: 0 }, 'io'],
      [66, { aN: 134, eN: 0.61, w: 24, wO: 0, aF: 26, eF: 0.8, hF: -14, handF: 'relaxed' }, 'io'],
      ...WAVES.flatMap(t => [[t, { aN: 106, eN: 0.585, w: 24, aF: 4, eF: 0.86, hF: -34 }, 'sp'], [t + 52, { aN: 138, eN: 0.62, w: 24, aF: 26, eF: 0.74, hF: -12 }, 'sp']]),
      [314, { aN: 112, eN: 0.6, w: 24, wG: -28, aF: 8, eF: 0.84, hF: -34 }, 'sp'],
      [320, { wZ: -1 }, 'hold'], [332, { aN: 138, eN: 0.6, w: -58, wG: -10, aF: 66, eF: 0.5, hF: 20 }, 'io'],
      [346, { aN: 158, eN: 0.74, w: -95, wG: 4, aF: -28, eF: 1, hF: -20, handF: 'open' }, 'back'],
      [372, { aN: 157, eN: 0.83, w: -95, aF: -23, eF: 0.97 }, 'io'],
      [392, { aN: 162, eN: 1.02, w: -95, aF: 52, eF: 0.6, hF: 0, handF: 'relaxed' }, 'io'],
      [420, { aN: 164, eN: 1.03, w: -95 }, 'io'], [438, { aN: 162, eN: 1.02, w: -95, wG: 4, aF: 48 }, 'io'],
      [452, { aN: 158, eN: 0.71, w: -95, aF: -70, eF: 0.86, hF: 12, handF: 'point' }, 'io'], [453, { fZ: 1 }, 'hold'], [460, { aF: -76, eF: 0.92, hF: 10 }, 'out'],
      [478, { aN: 157, eN: 0.66, w: -95, wG: 4, wO: 0, aF: -74, eF: 0.92 }, 'io'], [486, { aF: -50, eF: 1, hF: -30, handF: 'open' }, 'out'], [487, { fZ: 0 }, 'hold'],
      [500, { aN: 130, eN: 0.6, w: -50, wG: -16, wO: 0, wZ: -1, aF: 10, eF: 0.86, handF: 'grip' }, 'io'], [512, { ...LANCE, wZ: -1 }, 'io'], [513, { wZ: 1 }, 'hold'],
    ]),
    events: [[346, 'sfx', 'land.soft']],
  },
  // The bow sinks, the string hand goes to the hip; and at the end the bow itself is raised to the brim.
  'bow.idle': rearm(IDLE, [
    [0, { ...BOW, fZ: 0 }], [40, { aF: 46, eF: 0.78, w: -48, draw: 0.15 }, 'io'],
    [50, { wO: 1, draw: 0.1 }, 'io'], [58, { wO: 0, draw: 0, aN: 92, handN: 'fist' }, 'io'],
    [68, { aF: 30, eF: 0.9, hF: 0, w: -58, aN: 124, eN: 0.45, hN: 40 }, 'io'],
    ...WAVES.flatMap(t => [[t, { aF: 20, eF: 0.92, w: -66, aN: 128, eN: 0.44 }, 'sp'], [t + 52, { aF: 42, eF: 0.84, w: -48, aN: 118, eN: 0.5 }, 'sp']]),
    [314, { aF: 24, eF: 0.9, w: -62, aN: 126, eN: 0.45, hN: 40 }, 'sp'],
    [332, { aF: 70, eF: 0.7, w: -20, aN: 62, eN: 0.44, hN: 10, handN: 'relaxed' }, 'io'],
    [346, { aF: -30, eF: 1, w: -118, aN: -156, eN: 0.98, hN: -24, bN: 1, handN: 'open' }, 'back'],
    [372, { aF: -25, eF: 0.97, w: -112, aN: -151, eN: 0.96 }, 'io'],
    [392, { aF: 60, eF: 0.82, w: -34, aN: -112, eN: 0.62, hN: 20, bN: -1 }, 'io'], [420, { aF: 58, w: -36, aN: -108 }, 'io'], [438, { aF: 57, w: -37, aN: -107 }, 'io'],
    [454, { aF: -34, eF: 0.9, w: -124, aN: 130, eN: 0.5, hN: 34, bN: 1, handN: 'fist' }, 'io'],
    [478, { aF: -31, eF: 0.88, w: -119, aN: 128, wO: 0, draw: 0 }, 'io'],
    [498, { aF: 36, eF: 0.84, w: -54, aN: 70, eN: 0.56, hN: 0, handN: 'grip' }, 'io'], [512, { ...BOW }, 'io'],
  ]),
  // With a hand to spare, one hand for the hat.
  'lance.holdRun': { kind: 'hold', keys: [[0, { aN: 120, eN: 0.5, w: -4, wG: -28, wO: 0, wP: 48, aF: -60, eF: 0.87, hF: 28, fZ: 1, handN: 'grip', handF: 'relaxed' }]] },

  // ── On the move ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // A promenade: long legs from the hip, toes pointed, chest and chin up, the near hand marks the time for an orchestra nobody else can hear.
  walk: {
    kind: 'gait', speed: 4.5, stride: 116, duty: 0.6, reach: 31,
    leg: [
      [0, { r: -26 }],                           // contact: the heel, far ahead
      [0.08, { r: 0 }],                          // down
      [0.32, { r: 1 }],                          // passing
      [0.48, { r: 22 }],                         // up
      [0.6, { r: 52 }],                          // toe-off
      [0.68, { x: -29, y: -10, r: 58 }],
      [0.79, { x: -3, y: -12, r: 34 }],          // the free foot goes by with a pointed toe
      [0.91, { x: 31, y: -9, r: -14 }],
    ],
    arm: [[0, { a: 140, e: 0.86, h: 12 }], [0.25, { a: 96, e: 0.84, h: 0 }], [0.5, { a: 24, e: 0.78, h: -34 }], [0.75, { a: 78, e: 0.84, h: -8 }]],
    armF: [[0, { a: 136, e: 0.84, h: 10 }], [0.25, { a: 96, e: 0.82, h: 0 }], [0.5, { a: 8, e: 0.9, h: -20 }], [0.75, { a: 70, e: 0.84, h: -10 }]],
    body: [
      [0, { hipX: 1, hipY: 6, hip: -1, spine: -2, chest: -6, neck: 5, head: 2, twist: -0.28, hipTwist: -0.04, handN: 'relaxed', handF: 'open' }],
      [0.08, { hipX: 2, hipY: 8.5, spine: 0, head: 1 }],
      [0.3, { hipX: 1, hipY: 2.6, hip: -3, spine: -4, head: 5 }],
      [0.4, { hipX: 1, hipY: 2, spine: -4, head: 5 }],
    ],
    sway: { twist: -0.36, hipTwist: 0.42, hipY: [1, 0.06] },
  },

  // Chest first, like the figure under a bowsprit; knees high, both arms conducting. The brass boot lands harder than the other.
  run: {
    kind: 'gait', speed: 8.4, stride: 214, duty: 0.33, reach: 28,
    leg: [
      [0, { r: -22 }],                           // contact: heel first
      [0.05, { r: 0 }],                          // down
      [0.18, { r: 4 }],                          // passing
      [0.33, { r: 60 }],                         // up: push off
      [0.42, { x: -47, y: -15, r: 84 }],
      [0.51, { x: -43, y: -27, r: 92 }],         // heel kicks up
      [0.61, { x: -21, y: -27, r: 70 }],
      [0.71, { x: 8, y: -25, r: 32 }],           // knee high: a parade at full speed
      [0.81, { x: 31, y: -20, r: 0 }],
      [0.92, { x: 42, y: -9, r: -20 }],          // and the foot is presented before it lands
    ],
    arm: [[0, { a: 168, e: 0.84, h: 10 }], [0.25, { a: 104, e: 0.66, h: -6 }], [0.5, { a: 14, e: 0.82, h: -26 }], [0.75, { a: 88, e: 0.62, h: -12 }]],
    armF: [[0, { a: 160, e: 0.86, h: 10 }], [0.25, { a: 106, e: 0.7, h: -4 }], [0.5, { a: -8, e: 0.92, h: -22 }], [0.75, { a: 84, e: 0.68, h: -10 }]],
    body: [
      [0, { hipX: 2, hipY: 6, hip: 22, spine: -6, chest: -12, neck: 3, head: -8, twist: -0.2, hipTwist: 0, face: 'neutral', handN: 'relaxed', handF: 'open' }],            // contact
      [0.08, { hipY: 10.5, spine: -3, head: -10 }],                                                                                                                         // down
      [0.2, { hipY: 5, spine: -5 }],                                                                                                                                        // passing
      [0.36, { hipY: -1.5, spine: -9, chest: -14, head: -4 }],                                                                                                              // up
    ],
    sway: { twist: -0.44, hipTwist: 0.46, hipY: [1.4, 0.06] },
  },

  dash: DASH,
  // Whatever starts, stops or lands her in a hurry: one hand for the hat, if there is one to spare.
  'unarmed.dash': dress(DASH, { 0: { ...HAT, aF: -40 }, 2.6: HAT, 5: HAT, 8.5: HAT, 11: { ...HAT, aF: -30, fZ: 0 } }),
  'unarmed.skid': dress(common.skid, { 0: { ...HAT, aF: -74 }, 4: { ...HAT, aF: -82, eF: 0.84 }, 8: { ...HAT, aF: -72 }, 12: { aF: 10, eF: 0.8, hF: -20, handF: 'relaxed', fZ: 0 } }),
  'unarmed.land': dress(common.land, { 0: HAT, 4: { ...HAT, aF: -40, eF: 0.9 }, 6: { ...HAT, aF: -51 }, 12: { aF: 4, eF: 0.8, hF: -24, handF: 'relaxed', fZ: 0 } }),

  // ── In the air ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // She kicks off the air with the brass boot, and the boot, being what it is, takes her once around: a dive off the rail with both arms spread,
  // back hollow, legs long. `spin` has keys of its own.
  airJump: {
    kind: 'once', frames: 28, blend: 3, lag: { head: 0.6, armF: 0.8 },
    keys: [
      [0, { spin: -6, hipX: 0, hipY: 3, hip: 10, spine: 8, chest: 6, head: -12, twist: 0, hipTwist: 0, aN: 96, eN: 0.7, aF: 70, eF: 0.66, gN: 70, xN: 0.46, lNr: 10, gF: 84, xF: 0.86, lFr: 26, fZ: 0, face: 'effort', handN: 'open', handF: 'open' }],
      [3.5, { spin: -14, hipY: -2, hip: -6, spine: -8, chest: -10, head: 8, twist: -0.5, aN: 228, eN: 0.96, aF: -50, eF: 0.98, gN: 92, xN: 1, lNr: 42, gF: 112, xF: 0.94, lFr: 46 }, 'out'],
      [7, { spin: 10 }, 'sp'],
      [10, { hip: -8, spine: -14, chest: -14, neck: -6, head: 2, twist: -0.75, hipTwist: -0.1, aN: 198, eN: 1, aF: -12, eF: 1, gN: 104, xN: 1, lNr: 54, gF: 92, xF: 1, lFr: 54, face: 'happy' }, 'io'],     // the swan
      [12, { spin: 98 }, 'sp'],
      [17, { spin: 196 }, 'sp'],
      [17.5, { aN: 192, aF: -6, gN: 110, gF: 94, xF: 0.98 }, 'io'],
      [22, { spin: 292 }, 'sp'],
      [24.5, { hip: 4, spine: -2, chest: -6, neck: 2, head: -2, twist: -0.2, hipTwist: -0.2, aN: 146, eN: 0.92, aF: -40, eF: 0.94, gN: 116, xN: 0.92, lNr: 46, gF: 46, xF: 0.66, lFr: 24 }, 'io'],
      [26, { spin: 350 }, 'sp'],
      [28, { spin: 360, hip: 6, spine: 0, chest: -6, head: -4, twist: 0.1, aN: 138, eN: 0.92, aF: -40, gN: 120, gF: 36, xF: 0.63, face: 'neutral' }, 'out'],
    ],
    events: [[1, 'sfx', 'step.metal'], [1, 'fx', 'oriane.wavekick']],
  },

  // On the way down one hand stays with the hat. The other one waves to whoever is watching.
  fall: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 2, spine: 2, chest: -2, neck: 4, head: 4, twist: -0.52, hipTwist: -0.26, aN: 206, eN: 0.94, hN: -10, aF: -74, eF: 0.92, hF: 18, fZ: 1, gN: 108, xN: 0.9, lNr: 24, gF: 62, xF: 0.76, lFr: 20, face: 'neutral', handN: 'open', handF: 'relaxed' }],
      [12, { hipY: 1, aN: 200, aF: -70, gN: 104, xN: 0.92, gF: 66, xF: 0.78 }],
    ],
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // The shard is a ship now, and somebody has to steer it. Her hands are on a wheel that is merely elsewhere (one can see it, if one believes);
  // she leans into every turn.
  respawn: {
    kind: 'loop', frames: 132, look: 0.3, hold: 0.8, lag: { head: 3 }, breath: 0.5,
    keys: [
      [0, { hipX: -5, hipY: 5, hip: -7, spine: -3, chest: -7, neck: 7, head: 7, twist: -0.3, hipTwist: -0.3, wS: HELM + 0.0005, aN: 9, eN: 0.94, hN: -20, aF: 18, eF: 0.68, hF: -20, lNx: -18, lNr: 0, lFx: 20, lFr: 0, fZ: -1, face: 'neutral', handN: 'fist', handF: 'fist' }],
      [26, { hipX: -6, hipY: 9, hip: -11, spine: -4, chest: -6, head: 11, wS: HELM + 0.00095, aN: 22, eN: 0.98, aF: -21, eF: 0.8, lFr: 16 }, 'io'],            // hard to starboard
      [46, { hipX: -6.6, hipY: 8.4, head: 9, wS: HELM + 0.0009, aN: 23, eN: 0.95, aF: -20, eF: 0.73 }, 'io'],
      [74, { hipX: 4, hipY: 8, hip: 4, spine: 3, chest: -4, neck: 5, head: 0, wS: HELM + 0.00005, aN: -24, eN: 0.74, aF: 66, eF: 0.58, lNr: 16, lFr: 0 }, 'io'],      // and to port
      [94, { hipX: 4.6, hipY: 7.4, head: 2, wS: HELM + 0.0001, aN: -21, eN: 0.8, aF: 59, eF: 0.64 }, 'io'],
      [116, { hipX: -3, hipY: 3, hip: -6, spine: -5, chest: -10, head: 5, wS: HELM + 0.0005, aN: 10, eN: 0.94, aF: 22, eF: 0.68, lNr: 0 }, 'io'],
    ],
  },

  taunt: TAUNT,
  // The harpoon is planted, the far hand does the rest.
  'lance.taunt': dress(TAUNT, {
    0: { ...LANCE }, 3: { wZ: -1 }, 9: pole(161, 0.89), 21: pole(154, 0.6), 27: pole(155, 0.72), 40: pole(161, 1.03), 52: pole(161, 1.03), 60: pole(156, 0.99), 70: pole(158, 1.01), 78: pole(158, 0.93),
    92: pole(148, 0.71), 106: pole(152, 0.69), 118: { ...LANCE, wZ: -1 },
  }),
  // The far hand holds the bow, so the near one has the glass.
  'bow.taunt': dress(TAUNT, {
    0: { ...BOW, fZ: 0 }, 9: { ...FREE, aN: 98, eN: 0.5, hN: 0, handN: 'relaxed', aF: 62, eF: 0.84, hF: 0, w: -36 }, 13: { wS: PROPS.glassShutN, handN: 'fist', handF: 'grip' }, 21: { aN: -14, eN: 0.9, hN: -70, aF: 66, eF: 0.84, hF: 0, w: -34 },
    24: { wS: PROPS.glassN }, 27: { aN: -18, eN: 0.94, hN: -74, aF: 68, eF: 0.84, hF: 0 }, 31: { fZ: 0 }, 40: { aN: -29, eN: 0.85, hN: -24, aF: 84, eF: 0.86, hF: 0, w: -20, handN: 'fist' }, 52: { aN: -37, eN: 0.87, hN: -22, aF: 82, eF: 0.86, hF: 0, w: -22 },
    60: { aN: -45, eN: 0.88, hN: -18, aF: 78, eF: 0.86, hF: 0, w: -26 }, 70: { aN: -42, eN: 0.88, hN: -18, aF: 78, eF: 0.86, hF: 0, w: -26 }, 78: { aN: 22, eN: 0.66, hN: -62, aF: 74, eF: 0.84, hF: 0, w: -30 }, 86: { wS: PROPS.glassShutN },
    92: { aN: 172, eN: 0.8, hN: -66, aF: -8, eF: 0.9, hF: 0, w: -100, handN: 'fist' }, 106: { ...FREE, aN: 169, eN: 0.78, hN: -62, aF: -4, eF: 0.88, hF: 0, w: -95 }, 118: { ...BOW },
  }),

  victory: VICTORY,
  // With the harpoon in one hand the hat stays where it is. The crew applauds behind her back.
  'lance.victory': dress(VICTORY, {
    0: { wS: PROPS.encore, wZ: -1, ...pole(164, 0.72), aF: -24, eF: 0.98, hF: -24, handF: 'open' }, 12: { ...pole(162, 0.74), aF: -32 }, 24: { ...pole(163, 0.73), aF: -18 }, 36: { ...pole(162, 0.75), aF: -32 }, 46: { ...pole(163, 0.78), aF: -26, eF: 1 },
    66: { ...pole(176, 1.02, -80), aF: 88, eF: 0.5, hF: -20, handF: 'relaxed' }, 72: { ...pole(178, 1.03, -78), aF: 92, eF: 0.46 }, 106: { ...pole(174, 1.02, -80), aF: 90, eF: 0.47 }, 134: { ...pole(164, 0.71), handF: 'open' }, 150: pole(165, 0.71),
  }),
  'bow.victory': dress(VICTORY, {
    0: { aF: 52, eF: 0.8, hF: 0, w: -46, handF: 'grip' }, 46: { aF: 50, w: -48 }, 66: { aF: 26, eF: 0.96, hF: 0, w: -12, handF: 'grip' }, 106: { aF: 29, w: -9 }, 134: { aF: -24, eF: 1, hF: 0, w: -112 }, 150: { aF: -19, eF: 0.97, w: -106 },
  }),

  defeat: DEFEAT,
  // If one has to faint, one needs something to hold on to.
  'lance.defeat': dress(DEFEAT, {
    0: { wZ: -1, ...pole(170, 0.79, -92) }, 36: pole(183, 0.78, -92), 70: pole(167, 0.8, -92), 100: pole(173, 0.81, -92), 122: pole(159, 0.99, -92), 148: pole(161, 1.03, -92), 156: pole(155, 1, -92), 170: pole(182, 0.77, -92),
  }),
  // She shows the bow to the heavens. The heavens must have seen that.
  'bow.defeat': dress(DEFEAT, {
    0: { fZ: 0, aF: -36, eF: 1, hF: 0, w: -128, handF: 'grip' }, 36: { aF: -26, w: -116 }, 70: { aF: -40, w: -132 }, 100: { aF: -30, w: -120 },
    122: { aF: 48, eF: 0.84, hF: 0, w: -44 }, 148: { aF: 46, w: -47 }, 156: { aF: 66, eF: 0.8, w: -28 }, 170: { aF: -34, eF: 1.02, hF: 0, w: -126 },
  }),

  intro: INTRO,
  // Harpoon at the ready while the far hand holds the rope; she plants it when she says her name.
  'lance.intro': dress(INTRO, {
    0: { aN: 66, eN: 0.72, hN: 0, w: -14, wG: -28, wO: 0, wP: 48, handN: 'grip', aF: 196, eF: 0.86, hF: 0, handF: 'fist' }, 18: { aN: 62, w: -18, aF: 196 }, 30: { aN: 76, eN: 0.7, w: -4, aF: 206 }, 38: { aN: 80, eN: 0.66, w: -10, aF: 160, eF: 0.8 }, 44: { aN: 96, eN: 0.6, w: -12, aF: 60, eF: 0.7, handF: 'relaxed' },
    52: { aN: 112, eN: 0.6, hN: 0, w: -8 }, 62: { aN: 118, eN: 0.6, hN: 0, w: 4 }, 84: { wZ: -1 }, 86: { aN: 138, eN: 0.6, hN: 0, w: -60, wG: -10, handN: 'grip' }, 94: pole(158, 0.74), 106: pole(157, 0.76), 110: { handF: 'grip' }, 116: { ...LANCE, wZ: -1 },
  }),
  'bow.intro': dress(INTRO, {
    0: { aF: -8, eF: 0.94, hF: 0, w: -84, handF: 'grip' }, 18: { aF: -20, w: -100 }, 30: { aF: 24, w: -58 }, 38: { aF: 32, w: -52 }, 52: { aF: 44, eF: 0.8, w: -46 }, 62: { aF: -58, eF: 0.98, hF: 0, w: -138, handF: 'grip' }, 67: { aF: -66, w: -146 }, 73: { aF: -54, w: -134 }, 80: { aF: -63, w: -143 },
    86: { aF: 64, eF: 0.66, w: -24, handF: 'grip' }, 94: { aF: -30, eF: 1, hF: 0, w: -118, handF: 'grip' }, 106: { ...FREE, aF: -25, eF: 0.97, w: -112 }, 116: { ...BOW },
  }),

  // ── Signatures, Lance ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Breach. The harpooner on the rail: one knee up, the harpoon level beside her hat, the free hand shows where the whale is. Then everything she
  // weighs goes down behind the point, and the sea comes up. She holds out a palm: is it raining?
  'lance.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.04 },
    keys: [
      [0, { ...TRUNK, ...LEGS, ...LANCE, fZ: 0, face: 'effort' }],
      [0.22, { hipX: 4, hipY: 14, hip: 10, spine: 8, chest: 6, neck: 2, head: -14, twist: 0.1, hipTwist: 0.1, aN: 104, eN: 0.6, w: 22, wO: 0.4, aF: 66, eF: 0.6, lFr: 0 }, 'io'],
      [0.32, { wZ: -1, fZ: 1 }, 'hold'],
      [0.58, { hipX: -8, hipY: -1, hip: -10, spine: -8, chest: -10, neck: 2, head: 22, twist: -0.95, hipTwist: -0.4, aN: -134, eN: 0.98, hN: 0, w: 5, wG: -44, wO: 0, aF: 44, eF: 1.02, hF: 0, lNx: -16, lNr: 28, lFx: 12, lFy: -33, lFr: 36, handF: 'point' }, 'back'],
      [0.68, { hipY: -1.6, aN: -136 }, 'io'],
      [0.88, { hipX: -12, hipY: -1, hip: -14, chest: -13, head: 26, aN: -143, w: 1, wG: -44, lFy: -36 }, 'io'],
      // Body first, then the arm over the top; on the first tick that counts the point is in the floor.
      [0.95, { hipX: 4, hipY: 8, hip: 8, spine: 2, chest: 0, neck: 0, head: -4, twist: -0.1, hipTwist: 0.4, aN: -56, eN: 1, w: 46, wG: -6, aF: 60, eF: 0.8, lNx: -24, lNy: -8, lNr: 52, lFx: 30, lFy: -14, lFr: -8 }, 'in'],
      [0.951, { wZ: 1, fZ: 0, handF: 'grip' }, 'hold'],
      [1, { hipX: 7, hipY: 22, hip: 16, spine: 12, chest: 6, neck: 0, head: -20, twist: 0.4, hipTwist: 0.5, aN: 12, eN: 0.9, w: 97, wG: 36, wO: 1, wP: 30, lNx: -30, lNy: 0, lNr: 62, lFx: 34, lFy: 0, lFr: 0 }, 'lin'],
      [1.25, { hipX: 7, hipY: 26, hip: 19, spine: 14, head: -24, aN: 16, w: 100, wG: 44 }, 'out'],
      [2, { hipX: 5, hipY: 23, hip: 14, spine: 9, chest: 4, head: -22, aN: 12, w: 98, wG: 42, wO: 1, lNx: -30, lNr: 56, lFx: 34 }, 'io'],
      // Is it raining?
      [2.12, { lFx: 31, lFy: -7, lFr: 8 }, 'io'],
      [2.26, { hipX: -4, hipY: 8, hip: -5, spine: -5, chest: -8, neck: -2, head: -8, twist: -0.4, hipTwist: -0.1, aN: 16, eN: 1.02, w: 98, wG: 30, wO: 0, wP: 48, aF: -22, eF: 0.82, hF: -60, lNx: -30, lNr: 26, lFx: 22, lFy: 0, lFr: 0, handF: 'open', face: 'neutral' }, 'io'],
      [2.56, { hipX: -5, hipY: 7, head: -13, aN: 16, w: 98, wG: 28, aF: -27, wO: 0, lNx: -30, lNy: 0, lNr: 22, lFx: 22, lFy: 0 }, 'io'],
      [2.78, { hipX: -2, hipY: 8, hip: -3, spine: -1, chest: -5, neck: 5, head: 5, twist: -0.5, aN: 80, eN: 0.66, w: 30, wG: -10, wO: 0.2, aF: 14, eF: 0.7, hF: 0, lNx: -21, lNy: -7, lNr: 14, lFx: 22, handF: 'grip' }, 'io'],
      [3, { ...TRUNK, ...LEGS, ...LANCE }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.wind'], [0.6, 'fx', 'oriane.boil'], [0.91, 'fx', 'oriane.breach'], [1, 'sfx', 'swing.lance.heavy'], [1, 'sfx', 'sig.water']],
  },

  // Ramming Speed. "There!" One arm and the harpoon open like a beak, all her weight behind the brass boot. Then the wave does the running and she
  // is the figurehead; and when it has put her down she thanks it, two fingers at the brim.
  'lance.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.04 },
    keys: [
      [0, { ...TRUNK, ...LEGS, ...LANCE, y: 0, wS: 1, fZ: 0, face: 'effort' }],
      [0.22, { hipX: 6, hipY: 2, hip: 4, spine: 0, chest: -4, neck: 2, head: -4, twist: -0.2, aN: 92, eN: 0.62, w: -36, wO: 0.4, aF: 40, eF: 0.8, lNx: -20, lNy: -7, lNr: 20, lFr: 0 }, 'io'],
      [0.58, { hipX: -19, hipY: 20, hip: -18, spine: -8, chest: -7, neck: 6, head: 22, twist: -0.95, hipTwist: -0.6, aN: 146, eN: 0.68, w: 10, wO: 0, aF: -22, eF: 1.02, hF: 0, lNx: -38, lNy: 0, lNr: 0, lFx: 28, lFy: 0, lFr: -22, handF: 'point' }, 'out'],
      [0.7, { hipX: -20, hipY: 21 }, 'io'],
      [0.9, { hipX: -24, hipY: 22.5, hip: -21, head: 25, aN: 150, w: 12, wG: -28, aF: -27, lFr: -28 }, 'io'],
      // The wave is under her before the arm moves; on the first tick that counts the point is as far out as it goes.
      [0.95, { y: -8, hipX: -4, hipY: 15, hip: 12, spine: 2, chest: -4, neck: 2, head: -6, twist: -0.3, hipTwist: 0.5, aN: 110, eN: 0.5, w: 4, wG: -20, aF: 20, eF: 0.9, lNx: -44, lNy: -2, lNr: 46, lFx: 32, lFy: -10, lFr: 0 }, 'in'],
      [1, { y: -15, hipX: 12, hipY: 14, hip: 36, spine: 0, chest: -13, neck: -4, head: -13, twist: 0.8, hipTwist: 0.6, aN: 4, eN: 1.04, w: 0, wG: -2, wS: 1.1, aF: 160, eF: 1, lNx: -50, lNy: -6, lNr: 58, lFx: 30, lFy: -3, lFr: 6, handF: 'open' }, 'lin'],
      [1.3, { y: -21, hipX: 14, hipY: 13, hip: 40, chest: -17, head: -13, twist: 0.9, aN: -2, w: -4, wS: 1.03, aF: 184, lNx: -50, lFx: 31 }, 'out'],
      [2, { y: -15, hipX: 12, hipY: 14, hip: 35, chest: -14, head: -12, aN: 2, w: -1, wG: -2, wS: 1, aF: 178, lNx: -46, lNr: 54, lFx: 32 }, 'io'],
      // It sets her down.
      [2.16, { y: 0, hipX: 4, hipY: 20, hip: 12, spine: 8, chest: 2, neck: 2, head: -12, twist: 0.3, hipTwist: 0.2, aN: 26, eN: 0.9, w: 8, wG: -16, aF: 120, eF: 0.8, lNx: -28, lNy: 0, lNr: 22, lFx: 33, lFy: 0, lFr: -6 }, 'in'],
      [2.26, { lFx: 29, lFy: -7, lFr: 6 }, 'io'],
      [2.36, { hipX: -2, hipY: 8, hip: -6, spine: -3, chest: -9, neck: 4, head: 10, twist: -0.6, hipTwist: -0.3, aN: 112, eN: 0.6, w: 18, wG: -28, aF: -72, eF: 0.9, hF: 12, lFx: 23, lFy: 0, lFr: 0, handF: 'point', face: 'happy' }, 'io'],
      [2.37, { fZ: 1 }, 'hold'],
      [2.62, { hipX: -3, hipY: 7, head: 6, aN: 114, w: 20, aF: -76, eF: 0.92, wO: 0, lNx: -28, lNy: 0, lNr: 10, lFx: 23, lFy: 0 }, 'io'],
      [2.7, { fZ: 0 }, 'hold'],
      [2.82, { hipX: -2, hipY: 6, aF: 0, eF: 0.9, hF: 0, w: -2, wO: 0.2, lNx: -22, lNy: -7, lFx: 22, handF: 'grip', face: 'neutral' }, 'io'],
      [3, { ...TRUNK, ...LEGS, ...LANCE }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.wind'], [0.95, 'fx', 'oriane.ramming'], [1, 'sfx', 'dash'], [1, 'sfx', 'sig.water'], [1, 'sfx', 'swing.lance.heavy'], [2.1, 'sfx', 'step.metal'], [2.12, 'fx', 'oriane.ashore']],
  },

  // Drop Anchor. The harpoon hooks something far above. She leans back, heel in the floor, and hauls; then it comes, all of it. Since it is there,
  // she leans an elbow on it.
  'lance.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...TRUNK, ...LEGS, ...LANCE, fZ: 0, face: 'effort' }],
      [0.16, { hipX: 4, hipY: 13, hip: 12, spine: 8, chest: 6, neck: 2, head: -16, twist: 0.2, aN: 100, eN: 0.66, w: 18, lFr: 0 }, 'io'],
      [0.4, { hipX: 4, hipY: 1, hip: -2, spine: -4, chest: -8, neck: -6, head: -14, twist: -0.1, aN: -22, eN: 0.9, w: -70, wG: -30, wP: 44, lNr: 26 }, 'out'],
      [0.57, { hipX: -15, hipY: 19, hip: -22, spine: -7, chest: -5, neck: 0, head: 2, twist: -0.5, hipTwist: -0.3, aN: 4, eN: 0.74, w: -56, lNx: -22, lNr: 0, lFx: 24, lFy: 0, lFr: -28 }, 'io'],
      [0.6, { hipX: -15.4, hipY: 19.4 }, 'io'],
      [0.86, { hipX: -19, hipY: 21, hip: -27, aN: 8, eN: 0.68, w: -53, lFr: -32 }, 'io'],
      // The whole captain goes down with the rope.
      [0.95, { hipX: -12, hipY: 18, hip: -2, spine: 8, chest: 6, head: -16, twist: 0, aN: 24, eN: 0.96, w: -24, lNx: -24, lNy: -6, lNr: 34, lFr: -8 }, 'in'],
      [1, { hipX: -5, hipY: 26, hip: 22, spine: 20, chest: 14, neck: 2, head: -32, twist: -0.2, hipTwist: 0.2, aN: 104, eN: 0.9, w: -12, lNx: -28, lNy: 0, lNr: 48, lFx: 25, lFy: 0, lFr: 0 }, 'lin'],
      [1.4, { hipX: -5, hipY: 29, hip: 25, spine: 23, head: -34, aN: 116, eN: 0.86, w: -5, lNr: 56 }, 'out'],
      [2, { hipX: -5, hipY: 27, hip: 22, spine: 20, head: -30, aN: 112, eN: 0.86, w: -8, wG: -30, wP: 44, wO: 1, lNx: -28, lNy: 0, lNr: 50, lFx: 25 }, 'io'],
      // So. Where were we?
      [2.1, { lNx: -18, lNy: -9, lNr: 30, lFx: 25, lFy: 0 }, 'io'], [2.18, { lNx: -9, lNy: 0, lNr: 0, lFx: 14, lFy: -9, lFr: 30 }, 'io'],
      [2.24, { hipX: 9, hipY: 5, hip: 8, spine: 2, chest: -3, neck: 2, head: 4, twist: -0.6, hipTwist: -0.2, aN: 134, eN: 0.6, w: 30, wG: -28, wP: 48, wO: 0, aF: -6, eF: 0.94, hF: 18, lNx: -9, lNy: 0, lNr: 0, lFx: 1, lFy: 0, lFr: 48, handF: 'relaxed', face: 'happy' }, 'io'],
      [2.56, { hipX: 10, hipY: 5.8, head: 0, aN: 131, w: 30, aF: -4, eF: 0.94, wO: 0, lNx: -9, lNy: 0, lFx: 1, lFy: 0, lFr: 48 }, 'io'],
      [2.78, { hipX: 2, hipY: 7, hip: -4, spine: -2, chest: -6, neck: 5, head: 6, aN: 116, eN: 0.6, w: -10, aF: 30, eF: 0.8, hF: 0, wO: 0.3, lNx: -9, lNy: 0, lFx: 18, lFy: -8, lFr: 12, handF: 'grip', face: 'neutral' }, 'io'],
      [2.9, { lNx: -14, lNy: -5, lFx: 22, lFy: 0 }, 'io'],
      [3, { ...TRUNK, ...LEGS, ...LANCE }, 'io'],
    ],
    events: [[0.42, 'sfx', 'drop'], [0.42, 'fx', { name: 'oriane.hook', at: 'weaponTip' }], [0.63, 'fx', 'oriane.anchor'], [1, 'sfx', 'swing.lance.heavy'], [1, 'sfx', 'sig.stone'], [1, 'sfx', 'sig.water']],
  },

  // ── Signatures, Longbow ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // `w` is the direction of the upper limb; the arrow leaves 90 degrees clockwise of it. bN below 0 lifts the elbow of the string hand.

  // Flare. She lies back on nothing at all, one leg presented, and draws at the zenith. Then up on her toes; and while it bursts she shows it to
  // you, as if she had painted it.
  'bow.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...TRUNK, ...LEGS, ...BOW, fZ: 0, face: 'effort' }],
      [0.22, { hipX: 4, hipY: 14, hip: 12, spine: 9, chest: 6, neck: 2, head: -17, twist: 0.1, hipTwist: 0.1, aF: 84, eF: 0.74, w: -12, draw: 0.1, aN: 92, eN: 0.5, lNr: 16, lFr: 0 }, 'io'],
      [0.58, { hipX: 12, hipY: 11, hip: -25, spine: -15, chest: -14, neck: -6, head: 16, twist: -0.75, hipTwist: -0.3, aF: -80, eF: 1, w: -170, wO: 1, draw: 0.95, bN: -0.4, lNx: -13, lNy: 0, lNr: 0, lFx: 37, lFy: 0, lFr: 38 }, 'out'],
      [0.68, { hipY: 11.6, draw: 1 }, 'io'],
      [0.9, { hipX: 13, hipY: 14, hip: -28, aF: -79, draw: 1.1, wO: 1, lFr: 42 }, 'io'],
      [1, { hipX: 4, hipY: 0, hip: -3, spine: -5, chest: -8, neck: -5, head: -5, twist: -0.6, hipTwist: -0.2, aF: -80, eF: 1.05, w: -170, draw: -0.1, wO: 0, aN: 88, eN: 0.6, bN: 0, lNx: -14, lNr: 40, lFx: 18, lFr: 36, handN: 'open' }, 'in'],
      [1.3, { hipX: 6, hipY: -5, hip: 1, spine: -3, aF: -84, w: -176, draw: 0, aN: 136, eN: 1.02, hN: 20, bN: 1, lNr: 54, lFx: 15, lFr: 50 }, 'out'],
      [2, { hipY: -2, aF: -80, w: -171, aN: 143, wO: 0, draw: 0, lNx: -14, lNr: 44, lFx: 15, lFr: 40 }, 'io'],
      // Voila. Fist on the hip, the bow held up to it like a glass.
      [2.28, { hipX: -5, hipY: 4, hip: -9, spine: -5, chest: -9, neck: -2, head: -2, twist: -0.72, hipTwist: -0.36, aF: -44, eF: 1, w: -132, aN: 126, eN: 0.46, hN: 40, lNr: 0, lFx: 21, lFr: 26, handN: 'fist', face: 'happy' }, 'io'],
      [2.56, { hipX: -6, hipY: 5, head: -6, aF: -40, w: -127, aN: 124, wO: 0, draw: 0, lNx: -14, lFx: 21, lFr: 26 }, 'io'],
      [2.78, { hipX: -4, hipY: 7, hip: -6, spine: 0, chest: -5, neck: 5, head: 4, aN: 90, eN: 0.6, hN: 0, aF: 44, eF: 0.82, w: -50, wO: 0.2, lNx: -16, lFx: 20, lFr: 10, handN: 'grip', face: 'neutral' }, 'io'],
      [3, { ...TRUNK, ...LEGS, ...BOW }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.wind'], [1, 'sfx', 'arrow.shoot'], [1, 'sfx', 'sig.fire'], [0.98, 'fx', { name: 'oriane.flare', at: 'muzzle' }]],
  },

  // Broadside. Three harpoon arrows need more than arms: she sits down behind the bow and puts the brass boot against it. The salvo slides her
  // back on the seat of her breeches, and there she stays for a moment, as on a chaise longue.
  'bow.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    contacts: { N: [[0, 0.2], [2.96, 3]], F: [[0, 0.2], [0.57, 0.98], [2.16, 2.52], [2.94, 3]] }, // the recoil: no foot is locked while she slides
    keys: [
      [0, { ...TRUNK, ...LEGS, ...BOW, fZ: 0, face: 'effort' }],
      [0.2, { hipX: 4, hipY: 3, hip: 4, spine: 2, chest: -2, neck: 2, head: -6, twist: 0.1, aF: 74, eF: 0.76, w: -22, draw: 0.1, lNx: -16, lNr: 18, lFx: 22, lFr: 0 }, 'io'],
      [0.36, { hipY: 14, lNx: 4, lNy: -24, lNr: 0, lFx: 2, lFy: -7, lFr: 10 }, 'io'], [0.361, { wZ: -1 }, 'hold'], // the boot goes in front of the bow
      [0.58, { hipX: -24, hipY: 29, hip: -22, spine: -7, chest: -3, neck: 4, head: 25, twist: -0.85, hipTwist: 0.2, aF: -14, eF: 1.04, w: -100, wO: 1, draw: 0.95, bN: -0.6, lNx: 20, lNy: -32, lNr: -58, lFx: -22, lFy: 0, lFr: 40 }, 'out'],
      [0.7, { hipX: -25, hipY: 30, draw: 1 }, 'io'],
      [0.9, { hipX: -29, hipY: 31, hip: -25, head: 28, draw: 1.14, wO: 1, lNx: 18, lNy: -31 }, 'io'],
      [1, { hipX: -33, hipY: 28, hip: -34, spine: -9, chest: -5, head: 36, twist: -0.95, aF: -8, eF: 1.05, w: -95, draw: -0.1, wO: 0, aN: 176, eN: 0.7, bN: -0.4, lNx: 14, lNy: -44, lNr: -50, handN: 'open' }, 'in'],
      [1.5, { hipX: -34, hipY: 31, hip: -44, spine: -12, chest: -7, head: 48, aF: -20, w: -114, draw: 0, aN: 190, eN: 1, bN: 1, lNx: 4, lNy: -70, lNr: -34, lFx: -18, lFy: -3, lFr: 20 }, 'out'],
      [2, { hipX: -30, hipY: 37, hip: -36, spine: -9, chest: -5, head: 38, aF: -10, w: -102, aN: 170, eN: 1, lNx: 12, lNy: -44, lNr: -26, lFx: -4, lFy: 0, lFr: 0 }, 'io'],
      // Comfortable.
      [2.2, { hipX: -24, hipY: 40, hip: -24, spine: -4, chest: -5, neck: 2, head: 22, twist: -0.7, hipTwist: -0.4, aF: 8, eF: 0.92, w: -78, aN: 138, eN: 0.96, hN: -60, lNx: 22, lNy: -22, lNr: 0, lFx: 8, lFy: 0, lFr: 0, face: 'happy', handN: 'relaxed' }, 'io'],
      [2.5, { hipX: -24, hipY: 40, head: 18, aF: 10, w: -75, aN: 137, wO: 0, draw: 0, lNx: 23, lNy: -18, lNr: -8, lFx: 8, lFr: 0 }, 'io'],
      [2.6, { wZ: 1 }, 'hold'],
      [2.74, { hipX: -2, hipY: 20, hip: 10, spine: 8, chest: 2, neck: 3, head: -10, twist: -0.5, aF: 34, eF: 0.84, w: -56, aN: 100, eN: 0.7, hN: 0, wO: 0.2, lNx: -6, lNy: -10, lNr: 10, lFx: 12, lFy: -6, face: 'neutral', handN: 'grip' }, 'io'],
      [3, { ...TRUNK, ...LEGS, ...BOW }, 'io'],
    ],
    events: [[0.5, 'sfx', 'step.metal'], [1, 'sfx', 'arrow.shoot'], [1, 'sfx', 'sig.steam'], [0.98, 'fx', { name: 'oriane.broadside', at: 'muzzle' }], [1.05, 'sfx', 'skid'], [1.05, 'fx', 'oriane.recoil']],
  },

  // Depth Charge. A heron over a pond: one leg, high on her toes, the arrow straight down between two beats. The stamp of the other foot sets it
  // off, and she stands between the fountains and conducts them.
  'bow.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...TRUNK, ...LEGS, ...BOW, fZ: 0, face: 'effort' }],
      [0.2, { hipX: -2, hipY: 16, hip: 10, spine: 8, chest: 6, neck: 2, head: -14, twist: -0.1, aF: 72, eF: 0.8, w: -20, draw: 0.1, lNx: -14, lFr: 0 }, 'io'],
      [0.4, { lNx: -11, lNy: -4 }, 'io'],
      [0.56, { hipX: -7, hipY: -2, hip: -4, spine: -3, chest: -6, neck: 6, head: 22, twist: -0.16, hipTwist: 0.1, aF: 58, eF: 0.9, w: 0, wO: 1, draw: 0.95, bN: -1, lNx: -9, lNy: 0, lNr: 30, lFx: 8, lFy: -33, lFr: 34 }, 'back'],
      [0.68, { hipY: -2.6, draw: 1 }, 'io'],
      [0.88, { hipX: -8, hipY: -3.4, hip: -6, head: 25, draw: 1.1, wO: 1, lNr: 36, lFy: -37 }, 'io'],
      [0.94, { hipX: -2, hipY: 8, hip: 4, spine: 4, chest: 0, head: 4, aF: 52, eF: 1, w: -6, draw: -0.1, wO: 0, aN: -30, eN: 0.7, bN: 0, lNx: -20, lNy: -7, lNr: 22, lFx: 26, lFy: -14, lFr: 4, handN: 'open' }, 'in'],
      // Up, both of you! The stamp and the gesture are one; the fountains only have to follow.
      [1, { hipX: 1, hipY: 17, hip: 1, spine: -2, chest: -8, neck: 0, head: 4, twist: -0.6, hipTwist: -0.2, aF: -4, eF: 1.02, w: -92, draw: 0, aN: -158, eN: 0.98, hN: -20, bN: 1, lNx: -28, lNy: 0, lNr: 10, lFx: 34, lFy: 0, lFr: 0 }, 'lin'],
      [1.4, { hipX: 0, hipY: 11, hip: -4, spine: -6, chest: -13, neck: 0, head: 6, twist: -0.74, aF: -30, w: -118, aN: -143, eN: 1, lNr: 4 }, 'out'],
      [2, { hipY: 9, hip: -5, chest: -14, head: 4, aF: -35, w: -124, aN: -139, wO: 0, draw: 0, lNx: -28, lFx: 34 }, 'io'],
      // And thank you.
      [2.28, { hipX: 2, hipY: 11, hip: 18, spine: 10, chest: 8, neck: 4, head: -10, twist: -0.4, aF: 18, eF: 0.96, w: -62, aN: 78, eN: 0.42, hN: -10, lNx: -28, lNr: 24, lFx: 34, face: 'happy', handN: 'relaxed' }, 'io'],
      [2.54, { hipX: 2, hipY: 12, head: -7, aF: 20, w: -60, aN: 80, wO: 0, draw: 0, lNx: -28, lNy: 0, lNr: 26, lFx: 34, lFy: 0 }, 'io'],
      [2.76, { hipX: -2, hipY: 8, hip: 0, spine: 0, chest: -4, neck: 5, head: 2, twist: -0.5, aF: 36, eF: 0.84, w: -54, aN: 70, eN: 0.56, wO: 0.2, lNx: -20, lNy: -7, lNr: 12, lFx: 34, lFy: 0, face: 'neutral', handN: 'grip' }, 'io'],
      [2.88, { lNx: -17, lNy: 0, lFx: 27, lFy: -7, lFr: 8 }, 'io'],
      [3, { ...TRUNK, ...LEGS, ...BOW }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.wind'], [0.98, 'fx', 'oriane.depth'], [1, 'sfx', 'arrow.shoot'], [1, 'sfx', 'step.metal'], [1.1, 'sfx', 'sig.water']],
  },

  // ── Being hit, and holding on ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

  tumble: TUMBLE,
  hurtHeavy: HURT_HEAVY,
  wallCling: WALL,
  ko: KO,
  // The lance makes a fine staff to faint on. Overboard it goes wherever it likes, and the far hand minds the hat.
  'lance.tumble': dress(TUMBLE, { 0: { ...HAT, aN: 152, eN: 1, hN: 0, w: 196, wG: 0, aF: -92, handN: 'grip' }, 10: { aN: 146, aF: -92, hF: 28, w: 188 }, 20: { aN: 156, aF: -97, hF: 28, w: 204 }, 30: { aN: 148, aF: -95, hF: 28, w: 192 } }),
  'lance.hurtHeavy': dress(HURT_HEAVY, { 0: { aN: 100, eN: 0.9, hN: 0, w: -98, wG: 0, wZ: 1, handN: 'grip' }, 6: { aN: 146, w: -106, hN: 0 }, 15: { aN: 152, w: -102 }, 18: { wZ: -1 }, 26: { aN: 128, eN: 0.8, hN: 0, w: -34, wG: -14, handN: 'grip' } }),
  'lance.wallCling': dress(WALL, { 0: { w: -96, wG: 0, hN: 0, handN: 'grip' }, 60: { w: -86, hN: 0 } }),
  'lance.ko': dress(KO, { 0: { w: -104, wG: 0, hN: 0, handN: 'grip' }, 15: { w: -98, hN: 0 } }),
  // With the bow the near hand holds on to the wall.
  'bow.tumble': dress(TUMBLE, { 0: { hF: 0, w: -138, handF: 'grip' }, 10: { hF: 0, w: -158 }, 20: { hF: 0, w: -132 }, 30: { hF: 0, w: -154 } }),
  'bow.hurtHeavy': dress(HURT_HEAVY, { 0: { fZ: 0, aF: 6, eF: 0.94, hF: 0, w: -86, handF: 'grip' }, 6: { aF: -24, eF: 1, hF: 0, w: -122 }, 15: { aF: -18, w: -114 }, 26: { aN: 140, eN: 0.84, aF: 10, eF: 0.86, hF: 0, w: -78 } }),
  'bow.wallCling': dress(WALL, { 0: { twist: 0.3, aN: -30, eN: 1, hN: -40, aF: 188, eF: 1.02, hF: 0, w: 96, handF: 'grip' }, 60: { aN: -40, hN: -40, aF: 172, eF: 1.02, w: 78 } }),
  'bow.ko': dress(KO, { 0: { hF: 0, w: -136, handF: 'grip' }, 15: { hF: 0, w: -148 } }),
  hurtLight: HURT_LIGHT,
  'lance.hurtLight': rearm(HURT_LIGHT, [[0, { ...LANCE, aN: 102, w: -28 }], [5, { aN: 96, w: -34 }, 'out'], [12, { aN: 118, w: -8 }, 'io'], [18, LANCE, 'io']]),
  'bow.hurtLight': rearm(HURT_LIGHT, [[0, { ...BOW, aF: 26, w: -70, aN: 50 }], [5, { aF: 34, w: -62, aN: 58 }, 'out'], [12, { aF: 48, w: -44, aN: 66 }, 'io'], [18, BOW, 'io']]),
};
