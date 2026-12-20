// Sorrel's own clips. She is quick, light and never quite still: weight on the balls of her feet, small bounces, long strides, and no patience at all.
// Ears, tail and scarf are not animated here: they act by themselves, see `Acting` in src/render/skins/sorrel.js. Owner: D.

export const body = { scale: 0.94, leg: 1.06, torso: 0.9, arm: 0.95, shoulder: 0.76, hip: 0.92, head: 1.2, neck: 0.9, foot: 1.1, hand: 1.1 };
/** For the shared walk: a spring in every step. */
export const style = { stride: 1, lift: 1.2, bounce: 1.25, lean: 0.9, arms: 1.1, width: 1.05, twist: 1.1 };

/**
 * Things she holds or stands on in her gestures, drawn by the skin while `wS` (stretch of the weapon) has exactly this value. Nobody can see a
 * fifth of a percent on a weapon. Key it with the ease 'hold', so that it switches instead of sliding. Near and far hand lie on different sides of
 * 1: when a gesture is interrupted, the value fades back to 1 and must not pass a prop of the other hand.
 */
export const PROPS = Object.freeze({ letter: 0.998, stamped: 0.997, letterF: 1.002, stampedF: 1.003, parcels: 1.006 });

// ── Standing ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Ready to leave: side on, weight on the back leg, one hand on the mail, the other one loose in front. */
const LEGS = { lNx: -18, lNy: 0, lNr: 6, lFx: 19, lFy: 0, lFr: 8 };
const TRUNK = { hipX: -2.5, hipY: 8, hip: 2, spine: 5, chest: 1, neck: 3, head: -7, twist: -0.42, hipTwist: -0.24 };
const ARMS = { aN: 104, eN: 0.5, hN: 14, aF: 22, eF: 0.58, hF: -24, handN: 'fist', handF: 'relaxed' };
const STANCE = { ...TRUNK, ...LEGS, ...ARMS };
/** Arms and weapon as the holds of blade.js and bow.js carry them, so that signatures begin and end there. */
const BLADE = { aN: 64, eN: 0.64, hN: 0, w: -38, aF: 30, eF: 0.6, hF: 0, handN: 'grip', handF: 'fist' };
const BOW = { aF: 42, eF: 0.8, hF: 0, w: -52, wO: 1, draw: 0.12, aN: 60, eN: 0.6, hN: 0, bN: 1, handF: 'grip', handN: 'grip' };

/**
 * A bounce: down on the first key, up on the second, both heels following. `w` is where her weight is, -1 back foot .. 1 front foot.
 * The chest leads, the head is late (see `lag` of the clip), and no two bounces are the same.
 */
const bounce = (t, w, deep = 1, len = 32) => [
  [t, { hipX: w * 3 - 1, hipY: 8.5 + 3 * deep, hip: 3 + w, spine: 7 + 2 * deep, chest: 3, head: -10 - deep, twist: -0.4 + w * 0.06, hipTwist: -0.24 - w * 0.05, lNr: 1.5, lFr: 2, aN: 107, eN: 0.48, aF: 28 + 2 * deep, eF: 0.55 }],
  [t + len * 0.5, { hipX: w * 3 - 0.4, hipY: 5.5, hip: 2 + w, spine: 4, chest: 0, head: -6, twist: -0.45 + w * 0.06, hipTwist: -0.22 - w * 0.05, lNr: w < 0 ? 8 : 13, lFr: w < 0 ? 14 : 8, aN: 101, eN: 0.52, aF: 17, eF: 0.6 }],
];

/** One tap of the front toes: the heel stays down, and the whole girl nods along. */
const tap = t => [[t, { lFr: -32, hipY: 5.6, head: -7 }, 'out'], [t + 4, { lFr: 0, hipY: 7.4, head: 1 }, 'in'], [t + 7, { lFr: -3, head: -1 }, 'out']];

/** Eleven bounces: [tick, where the weight is, how deep]. */
const BEAT = [[4, -1, 1], [36, -0.8, 0.8], [68, -0.2, 1.1], [100, 0.7, 0.9], [132, 1, 1], [164, 0.8, 0.8], [196, 0.1, 1.2], [228, -0.7, 0.9], [260, -1, 1], [292, -0.9, 0.8], [324, -0.6, 1]];
// Six seconds of bouncing, then her patience runs out: hip out, foot tapping, a long look at a watch she does not own.
const IDLE = {
  kind: 'loop', frames: 510, lag: { head: 3, armF: 4, armN: 2 },
  keys: [
    [0, { ...STANCE, face: 'neutral' }],
    ...BEAT.flatMap(b => bounce(...b)),
    // Weight drops onto the back leg, the hip goes out, hand on the hip.
    [358, { hipX: -2, hipY: 11, hip: 4, head: -8 }, 'io'],
    [370, { hipX: -8, hipY: 7, hip: -9, spine: 5, chest: 7, neck: 2, head: -2, twist: -0.56, hipTwist: -0.4, aN: 112, eN: 0.44, aF: 50, eF: 0.56, hF: 0, lNr: 0, lFr: -3 }, 'back'],
    ...tap(376), ...tap(388), ...tap(400),
    // The watch: wrist up in front of her nose, head down to it.
    [408, { aN: 96, eN: 0.5, head: -4 }, 'io'],
    [419, { hipX: -7, hipY: 8, hip: -6, spine: 9, chest: 10, neck: 10, head: 12, twist: -0.3, aN: 17, eN: 0.78, hN: -84, aF: 66, eF: 0.6, lFr: 0, handN: 'relaxed' }, 'back'],
    [434, { head: 19, aN: 20, hN: -78 }, 'io'], [437, { lFr: -26 }, 'out'], [441, { lFr: 0 }, 'in'], [446, { hipY: 8.8, chest: 11, head: 17, aN: 18, hN: -82, aF: 62, eF: 0.58 }, 'io'],
    // "Well?" Arm thrown out, chin up.
    [458, { hipX: -6, hipY: 5.2, hip: -10, spine: -3, chest: -5, neck: -2, head: -2, twist: -0.66, aF: -16, eF: 0.88, hF: -34, aN: 108, eN: 0.5, hN: 14, handF: 'open', handN: 'fist' }, 'back'],
    [480, { hipX: -5.6, hipY: 6.4, head: -5, aF: -9, eF: 0.82, hF: -14 }, 'io'],
    [496, { ...STANCE, hipY: 9.5 }, 'io'],
  ],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** No hand on the bow string: gestures need both arms. */
const FREE = { wO: 0, draw: 0 };
/** The same gesture with other arms: `at` merges channels into the keys of those times. For blade and bow, which must not cross her face. */
const dress = (clip, at) => ({ ...clip, keys: clip.keys.map(([t, v, ...ease]) => [t, { ...v, ...at[t] }, ...ease]) });

// Letter out of the bag, stamp, a proud look, and away over the shoulder. She does not watch it land: it always arrives.
const TAUNT = {
  kind: 'once', frames: 104, look: 0, hold: 0, lag: { head: 2 },
  keys: [
    [0, { ...STANCE, ...FREE, wS: 1, face: 'neutral' }],
    [10, { hipX: -4, hipY: 9, hip: 4, spine: 8, chest: 6, neck: 4, head: 8, twist: -0.6, aN: 126, eN: 0.62, hN: 20, aF: 30, eF: 0.56, lNr: 0, lFr: 0, handN: 'open' }, 'io'],      // into the bag
    [14, { hipY: 10, aN: 122, eN: 0.5, hN: 34 }, 'io'],
    [15, { wS: PROPS.letter, handN: 'grip' }, 'hold'],
    [24, { hipX: -2, hipY: 5, hip: -2, spine: 0, chest: -2, neck: 2, head: 4, twist: -0.34, aN: 22, eN: 0.6, hN: -4, aF: -22, eF: 0.84, hF: -30, handF: 'fist' }, 'out'],              // there it is
    [31, { hipY: 3.5, spine: -3, chest: -5, head: 8, aN: 26, aF: -44, eF: 1, lFr: 0 }, 'io'],                                                                                        // the fist goes up
    [35, { hipX: 1, hipY: 12, hip: 6, spine: 9, chest: 9, neck: 4, head: 4, twist: -0.2, aN: 40, eN: 0.6, hN: 10, aF: 22, eF: 0.62, hF: 30 }, 'in'],                                    // stamp!
    [36, { wS: PROPS.stamped }, 'hold'],
    [39, { hipY: 13, aN: 43, aF: 25 }, 'out'],
    [45, { hipY: 8, aN: 34, aF: -6, eF: 0.7, hF: 0 }, 'io'],
    [55, { hipX: -4, hipY: 5, hip: -5, spine: -2, chest: -4, neck: 0, head: 2, twist: -0.5, aN: 9, eN: 0.8, hN: -22, aF: 84, eF: 0.5, handF: 'fist', face: 'happy' }, 'io'],        // good work
    [64, { head: -2, aN: 5, hN: -26 }, 'io'],
    [69, { hipX: 0, hipY: 9, hip: 4, spine: 5, chest: 4, head: -4, twist: -0.1, aN: 26, eN: 0.7, hN: 20 }, 'io'],                                                                      // wind up
    [74, { hipX: -5, hipY: 5, hip: -7, spine: -5, chest: -7, head: 6, twist: -0.72, aN: -104, eN: 0.94, hN: -30 }, 'in'],                                                               // flick
    [75, { wS: 1, handN: 'open' }, 'hold'],
    [79, { aN: -150, eN: 0.9, hN: -50 }, 'out'],
    [92, { hipX: -5, hipY: 6, chest: -5, head: 4, aN: -158, eN: 0.8, hN: -20, aF: 92, eF: 0.48 }, 'io'],
    [104, { ...STANCE }, 'io'],
  ],
  events: [[15, 'sfx', 'sig.paper'], [35, 'sfx', 'drop'], [35, 'fx', { name: 'sorrel.stamped', at: 'handN' }], [74, 'sfx', 'sig.paper'], [75, 'fx', { name: 'sorrel.flick', at: 'handN' }]],
};

// On top of a day's work: two fingers to the brow, and a wagging tail.
const VICTORY = {
  kind: 'loop', frames: 84, look: 0, hold: 0, lag: { head: 3, armN: 3 }, breath: 0.5,
  keys: [
    [0, { y: -26, ...FREE, wS: PROPS.parcels, hipX: -3, hipY: 3, hip: -7, spine: -4, chest: -6, neck: -2, head: 5, twist: -0.6, hipTwist: -0.5, aN: 116, eN: 0.5, hN: 30, aF: -50, eF: 0.72, hF: -60, lNx: -19, lNy: 0, lNr: 0, lFx: 14, lFy: -17, lFr: 0, face: 'happy', handN: 'fist', handF: 'point' }],
    [10, { hipY: 5, head: 8, aF: -52, eF: 0.7, hF: -64 }, 'io'],
    [17, { hipY: 1.5, hip: -9, chest: -9, head: -1, aF: -32, eF: 1, hF: -4, aN: 112 }, 'out3'],   // off to you!
    [36, { hipY: 3, chest: -7, head: 2, aF: -27, eF: 0.96, hF: 3 }, 'io'],
    [54, { hipY: 5.5, hip: -6, spine: -2, chest: -4, head: 7, aF: -44, eF: 0.76, hF: -48, aN: 119 }, 'io'],
    [68, { hipY: 2.5, head: 3, aF: -50, eF: 0.72, hF: -58 }, 'io'],
  ],
  events: [[17, 'sfx', 'swing.unarmed']],
};

// She sits down where she stands, arms around her knees. Somebody is going to read a very long complaint.
const DEFEAT = {
  kind: 'loop', frames: 120, look: 0, hold: 0, blend: 9, lag: { head: 5, armN: 3, armF: 4 }, breath: 0.8,
  keys: [
    [0, { ...FREE, hipX: -12, hipY: 42, hip: -16, spine: 26, chest: 20, neck: 8, head: -8, twist: -0.3, hipTwist: -0.2, aN: 46, eN: 0.94, hN: 24, aF: 40, eF: 0.92, hF: 20, lNx: 17, lNy: 0, lNr: 0, lFx: 25, lFy: 0, lFr: 0, face: 'hurt', handN: 'relaxed', handF: 'relaxed' }],
    [34, { hipY: 41, spine: 21, chest: 15, head: -13, aN: 43 }, 'io'],    // breath in
    [58, { hipY: 43, spine: 29, chest: 24, head: 2, aN: 49 }, 'io'],      // and a long sigh
    [84, { spine: 28, chest: 23, head: 0, lFr: 0 }, 'io'],
    [89, { lFr: -22 }, 'out'], [94, { lFr: 0 }, 'in'], [99, { lFr: -22 }, 'out'], [104, { lFr: 0 }, 'in'],
  ],
};

// Dropped off by the sky, on time to the second: a somersault, three points on the floor, a look at the watch.
const INTRO = {
  kind: 'once', frames: 104, look: 0.2, hold: 0.35, blend: 1, lag: { head: 1, armF: 1 },
  keys: [
    [0, { ...FREE, x: -74, y: -250, spin: -300, hip: 20, spine: 24, chest: 16, neck: 6, head: 14, twist: 0, aN: 60, eN: 0.6, aF: 50, eF: 0.6, gN: 40, xN: 0.42, lNr: 20, gF: 22, xF: 0.4, lFr: 16, face: 'effort', handN: 'fist', handF: 'fist' }],
    [11, { x: -20, y: -92, spin: -60, spine: 18, chest: 12, head: 8 }, 'lin'],
    [15, { x: -7, y: -30, spin: 0, hipX: 0, hipY: 0, hip: 6, spine: 6, chest: 4, head: 0, twist: -0.4, aN: 206, eN: 0.94, aF: -30, eF: 0.9, gN: 108, xN: 0.94, lNr: 16, gF: 70, xF: 0.9, lFr: 6 }, 'lin'],
    [17, { x: 0, y: 0, hipY: 8, lNx: -24, lNy: 0, lNr: 10, lFx: 22, lFy: 0, lFr: 0 }, 'lin'],
    [20, { hipX: 2, hipY: 25, hip: 30, spine: 20, chest: 10, head: -18, twist: 0.5, hipTwist: 0.1, aN: 60, eN: 0.9, hN: 6, aF: 204, eF: 0.94, lNr: 52, lFr: 0, handN: 'open', handF: 'open' }, 'out'],
    [33, { hipY: 23.5, hip: 28, head: -24, aN: 64, aF: 200 }, 'io'],
    [44, { hipX: -2, hipY: 4, hip: -2, spine: 0, chest: -3, neck: 1, head: -2, twist: -0.46, hipTwist: -0.24, aN: 100, eN: 0.6, hN: 10, aF: 40, eF: 0.7, lNr: 20, lNx: -24, face: 'neutral', handN: 'fist', handF: 'relaxed' }, 'io'],
    [49, { lNx: -19, lNy: -6 }], [53, { lNx: -17, lNy: 0, lNr: 0 }],
    [58, { hipX: -4, hipY: 7, hip: -3, spine: 6, chest: 6, neck: 6, head: 14, twist: -0.36, aN: 17, eN: 0.78, hN: -84, aF: 70, eF: 0.56, handN: 'relaxed' }, 'back'],     // the watch
    [74, { head: 17, aN: 20, hN: -78, aF: 66, eF: 0.55 }, 'io'],
    [84, { hipX: -2, hipY: 4, spine: -1, chest: -4, neck: 0, head: -5, twist: -0.6, aN: 108, eN: 0.5, hN: 14, aF: -22, eF: 0.9, hF: -10, handF: 'point', handN: 'fist', face: 'happy' }, 'back'],  // "on time"
    [94, { hipY: 5.4, aF: -18, eF: 0.86 }, 'io'],
    [104, { ...STANCE, face: 'neutral' }, 'io'],
  ],
  events: [[4, 'sfx', 'jump.air'], [17, 'sfx', 'land.hard'], [17, 'fx', 'sorrel.arrival']],
};

const ARM = /^(a|e|h|b)[NF]$|^hand[NF]$/;
/** The same clip with arms of its own: whatever its keys say about arms is dropped, the keys in `arms` come instead. */
const rearm = (clip, arms) => ({ ...clip, keys: [...clip.keys.map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => !ARM.test(k))), ...ease]), ...arms].sort((a, b) => a[0] - b[0]) });
/** A weapon rides along with the bounces: `low` and `high` are the arms at the bottom and at the top. */
const carry = (low, high) => BEAT.flatMap(([t]) => [[t, low], [t + 16, high]]);

// ── Being hit, and holding on ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A crescent flying backward, ears and scarf ahead of her, and one finger that stays on whoever did this. That will be in the report.
const TUMBLE = {
  kind: 'loop', frames: 30, blend: 1, look: 0, lag: { head: 2, armF: 1 },
  keys: [
    [0, { ...FREE, hipX: 8, hipY: 0, hip: -8, spine: -12, chest: -10, neck: 4, head: 14, twist: -0.75, hipTwist: -0.3, aN: 176, eN: 1, hN: -20, aF: 0, eF: 1.02, hF: -8, gN: 146, xN: 1, lNr: 50, gF: 122, xF: 0.86, lFr: 52, face: 'hurt', handN: 'open', handF: 'point' }],
    [6, { aF: -12, hF: 18 }], [10, { aF: 2, hF: -12, face: 'effort' }],
    [15, { hip: -12, chest: -12, head: 18, aN: 186, hN: 10, aF: -10, hF: 18, gN: 134, xN: 0.94, gF: 140, xF: 1 }],
    [20, { aF: 4, hF: -12 }], [25, { aF: -8, hF: 10, gN: 146, xN: 1, gF: 126, xF: 0.88 }],
  ],
};

// It turns her right around on her own axis, scarf and all. Then she is back, with a finger in the air: excuse me?
const HURT_HEAVY = {
  kind: 'once', frames: 26, blend: 1, look: 0, lag: { head: 0.8 },
  keys: [
    [0, { ...FREE, hipX: -6, hipY: 5, hip: -10, spine: -12, chest: -12, neck: -12, head: -20, headTurn: 0, twist: 0.2, hipTwist: 0, aN: 10, eN: 0.96, hN: 10, aF: -30, eF: 0.96, hF: 0, gN: 92, xN: 0.98, lNr: 20, gF: 62, xF: 0.96, lFr: 0, face: 'hurt', handN: 'open', handF: 'open' }],
    [5, { hipX: -10, hip: -16, spine: -10, chest: -8, neck: 0, head: 0, headTurn: 1, twist: 1, hipTwist: 0.8, aN: -26, eN: 1, aF: 104, eF: 0.74, gN: 60, xN: 0.98, lNr: 30, gF: 96, xF: 0.7, lFr: 40 }, 'out'],
    [11, { hip: -8, headTurn: 0.4, twist: 0.3, hipTwist: 0.1, aN: 60, eN: 0.8, aF: 96, eF: 0.6, gN: 104, xN: 0.9, gF: 60, xF: 0.6, lFr: 30 }, 'lin'],
    [16, { hipX: -5, hip: -4, spine: -2, chest: -5, neck: 4, head: 8, headTurn: 0, twist: -0.9, hipTwist: -0.6, aN: 140, eN: 0.62, hN: 20, aF: -24, eF: 0.94, hF: -40, gN: 126, xN: 0.96, lNr: 46, gF: 46, xF: 0.56, lFr: 24, face: 'effort', handN: 'fist', handF: 'point' }, 'out'],
    [19, { aF: -10, hF: 10 }, 'io'], [22, { aF: -26, hF: -30 }, 'io'],
    [26, { hipX: 0, hipY: 0, hip: 2, spine: 5, chest: 3, neck: 3, head: 0, twist: -0.4, hipTwist: -0.24, aN: 190, eN: 0.86, hN: -10, aF: -27, eF: 0.9, hF: -24, gN: 109, xN: 0.88, lNr: 20, gF: 66, xF: 0.78, lFr: 8, handN: 'open', handF: 'open' }, 'io'],
  ],
};

/** Her patience has the length of a toe: up, down, up, down. */
const rap = t => [[t, { lNr: -54 }, 'out'], [t + 5, { lNr: -86 }, 'in']];
// One hand, one foot, and the rest of her waits in the air beside it. The foot taps on the wall as it would on the floor.
const WALL = {
  kind: 'loop', frames: 104, look: 0, hold: 0, lag: { head: 2, armN: 2 },
  keys: [
    [0, { ...FREE, hipX: -16, hipY: 3, hip: -16, spine: -2, chest: -2, neck: 2, head: 10, headTurn: -0.4, twist: -0.66, hipTwist: 0.1, aN: 128, eN: 0.5, hN: 50, aF: -46, eF: 0.98, hF: -44, lNx: 12, lNy: -38, lNr: -86, gF: 84, xF: 0.96, lFr: 44, face: 'neutral', handN: 'fist', handF: 'open' }],
    ...rap(14), ...rap(24), ...rap(34),
    [26, { hipY: 6, hip: -19, head: 14, gF: 92 }], [44, { lNr: -86, headTurn: -0.4, face: 'effort' }],
    [52, { hipY: 3, hip: -15, neck: -2, head: -6, headTurn: -1, gF: 80 }], [78, { hipY: 5, hip: -18, neck: 0, head: 0, headTurn: -1, gF: 88 }], [90, { head: 10, headTurn: -0.4, face: 'neutral' }],
  ].sort((a, b) => a[0] - b[0]),
};

// Dragged off by the scarf, and both hands still reach for the parcel she was about to deliver.
const KO = {
  kind: 'loop', frames: 22, blend: 1, look: 0,
  keys: [
    [0, { ...FREE, hipX: -6, hipY: -6, hip: 44, spine: 12, chest: 6, neck: -6, head: -42, twist: -0.1, hipTwist: -0.2, aN: 6, eN: 1.04, hN: -10, aF: -20, eF: 1.04, hF: -10, gN: 160, xN: 1.02, lNr: 56, gF: 176, xF: 0.96, lFr: 56, face: 'ko', handN: 'open', handF: 'open' }],
    [6, { aN: -4, aF: -28, hN: 16, hF: 16, gN: 166, gF: 168 }], [11, { hip: 40, aN: 8, aF: -18, hN: -10, hF: -10, gN: 172, gF: 158 }], [16, { aN: -3, aF: -27, hN: 14, hF: 14, gN: 165, gF: 170 }],
  ],
};

// Ow. And then straight back at them, chin first, fists at her sides: do you know how late I am?
const HURT_LIGHT = {
  kind: 'once', frames: 18, blend: 1, look: 0, lag: { head: 0.5 },
  keys: [
    [0, { hipX: -4, hipY: 8, hip: -5, spine: -9, chest: -10, neck: -8, head: -12, twist: -0.4, hipTwist: -0.1, aN: 56, eN: 0.84, hN: 10, aF: 0, eF: 0.8, hF: 10, lNx: -20, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: -8, face: 'hurt', handN: 'open', handF: 'open' }],
    [5, { hipX: -9, hipY: 11, hip: -10, spine: -11, chest: -9, neck: 0, head: 8, twist: -0.5, aN: 74, eN: 0.86, aF: 18, eF: 0.8, lNx: -23, lFx: 14, lFr: -14 }, 'out'],
    [11, { hipX: 1, hipY: 8, hip: 9, spine: 8, chest: 2, neck: 4, head: -22, twist: -0.3, aN: 134, eN: 0.9, hN: 0, aF: 112, eF: 0.84, hF: 0, lNx: -21, lNr: 14, lFx: 17, lFr: 0, face: 'effort', handN: 'fist', handF: 'fist' }, 'io'],
    [18, { ...STANCE }, 'io'],
  ],
};

// The walk of somebody who would be running if it did not look so unprofessional: long quick steps, elbows bent, nose ahead of the toes.
const WALK = {
  kind: 'gait', speed: 4.7, stride: 106, duty: 0.57, reach: 28,
  leg: [
    [0, { r: -27 }],                           // contact: on the heel, the leg long
    [0.07, { r: 0 }],                          // down
    [0.29, { r: 3 }],                          // passing
    [0.45, { r: 26 }],                         // up: the heel is off early
    [0.57, { r: 56 }],
    [0.65, { x: -31, y: -12, r: 64 }],
    [0.77, { x: 0, y: -9, r: 24 }],            // close to the ground and straight ahead, no time for anything else
    [0.91, { x: 33, y: -7, r: -24 }],
  ],
  arm: [[0, { a: 146, e: 0.62, h: 2 }], [0.25, { a: 92, e: 0.5, h: -14 }], [0.5, { a: 12, e: 0.6, h: -36 }], [0.75, { a: 84, e: 0.5, h: -18 }]],
  body: [
    [0, { hipX: 1, hipY: 6.4, hip: 8, spine: 6, chest: 2, neck: 3, head: -16, twist: -0.12, hipTwist: -0.04, face: 'neutral' }],
    [0.08, { hipY: 8.8, spine: 8, head: -18 }],
    [0.28, { hipY: 3.4, spine: 6, head: -15 }],
    [0.4, { hipY: 2.4, spine: 5, head: -14 }],
  ],
  sway: { twist: -0.46, hipTwist: 0.42 },
};

export default {
  idle: IDLE,
  // The hold owns the arms of the shared idle, so with a weapon she needs arms of her own for the joke. She leans on the blade like on a cane and
  // looks at the other wrist.
  'blade.idle': rearm(IDLE, [
    ...carry({ aN: 67, eN: 0.62, w: -34, aF: 35, eF: 0.58, handN: 'grip', handF: 'fist' }, { aN: 62, eN: 0.65, w: -40, aF: 28, eF: 0.61 }),
    [358, { aN: 46, eN: 0.6, w: -20 }, 'io'],
    [371, { aN: 9, eN: 0.96, w: 80, aF: 48, eF: 0.58 }, 'back'],
    [408, { aN: 8, eN: 0.95, w: 81, aF: 34, eF: 0.6 }, 'io'],
    [419, { aN: 24, eN: 0.96, w: 84, aF: -4, eF: 0.8, hF: -84, handF: 'relaxed' }, 'back'],
    [446, { aN: 25, w: 85, aF: 0, hF: -78 }, 'io'],
    [458, { aN: 4, eN: 0.98, w: 78, aF: -32, eF: 0.96, hF: -30, handF: 'open' }, 'back'],
    [480, { aN: 6, w: 79, aF: -26, eF: 0.9, hF: -12 }, 'io'],
    [498, { aN: 64, eN: 0.64, w: -38, aF: 30, eF: 0.6, hF: 0, handF: 'fist' }, 'io'],
  ]),
  // The bow sinks, the string hand goes to the hip.
  'bow.idle': rearm(IDLE, [
    ...carry({ aF: 46, eF: 0.78, w: -48, wO: 1, draw: 0.16, aN: 60, eN: 0.6, handF: 'grip', handN: 'grip' }, { aF: 40, eF: 0.8, w: -54, draw: 0.11 }),
    [354, { aF: 42, w: -52, wO: 1, draw: 0.12, aN: 60, eN: 0.6 }, 'io'],
    [361, { wO: 0, draw: 0, aN: 88, handN: 'fist' }, 'io'],
    [371, { aF: 52, eF: 0.98, w: -62, aN: 112, eN: 0.44, hN: 20 }, 'back'],
    [408, { aF: 55, w: -63, aN: 96, eN: 0.5 }, 'io'],
    [419, { aF: 74, eF: 0.94, w: -50, aN: 17, eN: 0.78, hN: -84, handN: 'relaxed' }, 'back'],
    [446, { aF: 72, w: -51, aN: 20, hN: -78 }, 'io'],
    [458, { aF: -14, eF: 0.94, w: -66, aN: 108, eN: 0.5, hN: 14, handN: 'fist' }, 'back'],
    [480, { aF: -8, eF: 0.9, w: -62, wO: 0, draw: 0 }, 'io'],
    [498, { aF: 42, eF: 0.8, w: -52, wO: 1, draw: 0.12, aN: 60, eN: 0.6, hN: 0, handN: 'grip' }, 'io'],
  ]),

  // ── Running ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Long and low, more time in the air than on the ground. The near arm goes back when the near foot lands.
  run: {
    kind: 'gait', speed: 9.15, stride: 226, duty: 0.29, reach: 30,
    leg: [
      [0, { r: -14 }],                           // contact: heel first, leg long
      [0.04, { r: 0 }],                          // down: the knee takes the weight
      [0.155, { r: 8 }],                         // passing
      [0.29, { r: 64 }],                         // up: push off over the toes
      [0.36, { x: -50, y: -12, r: 88 }],         // the leg stays long behind her
      [0.45, { x: -52, y: -24, r: 108 }],        // heel kicks up
      [0.55, { x: -34, y: -24, r: 96 }],         // folded, the knee passes the other one. Keep the foot 20 wu away from the hip, or the knee flips
      [0.66, { x: -1, y: -15, r: 52 }],
      [0.77, { x: 27, y: -14, r: 10 }],          // knee drives forward
      [0.89, { x: 42, y: -9, r: -16 }],          // the shin reaches for the next contact
    ],
    arm: [
      [0, { a: 150, e: 0.7, h: 4 }], [0.25, { a: 92, e: 0.52, h: -10 }], [0.5, { a: -2, e: 0.64, h: -30 }], [0.75, { a: 70, e: 0.5, h: -14 }],
    ],
    body: [
      [0, { hipX: -1, hipY: 7.5, hip: 13, spine: 9, chest: 4, neck: 2, head: -19, twist: -0.08, hipTwist: 0, face: 'neutral' }],   // contact
      [0.07, { hipY: 12, spine: 12, head: -21 }],                                                          // down
      [0.18, { hipY: 6.5, spine: 10, head: -19 }],                                                         // passing
      [0.29, { hipY: 0, spine: 6, head: -16 }],                                                            // up
      [0.39, { hipY: -2.5, spine: 6, head: -15 }],                                                         // floating
    ],
    sway: { twist: -0.56, hipTwist: 0.46 },
  },

  // A thrown dart: one kick, then she skims over the ground in a single line from the ears to the back foot.
  dash: {
    kind: 'once', frames: 11, blend: 3, lag: { head: 0.8, armF: 0.6 },
    keys: [
      [0, { hipX: -5, hipY: 16, hip: 20, spine: 15, chest: 8, head: -34, twist: -0.4, hipTwist: 0.3, aN: 118, eN: 0.66, aF: 30, eF: 0.6, lNx: -17, lNy: -1, lNr: 34, lFx: 12, lFy: -8, lFr: 6, face: 'effort', handN: 'open', handF: 'open' }],
      [2, { hipX: 9, hipY: 17, hip: 40, spine: 13, chest: 5, head: -46, twist: 0.4, hipTwist: -0.3, aN: 176, eN: 1, hN: 6, aF: 170, eF: 0.98, lNx: -46, lNy: -1, lNr: 72, lFx: 27, lFy: -20, lFr: 14 }, 'out'],
      [4.5, { hipX: 10, hipY: 11, hip: 50, spine: 10, chest: 2, head: -54, twist: 0.2, aN: 190, aF: 182, gN: 168, xN: 1, lNr: 58, gF: 60, xF: 0.5, lFr: 34 }, 'out'],
      [8.5, { hipX: 9, hipY: 12, hip: 44, spine: 10, chest: 3, head: -50, aN: 186, aF: 176, gN: 164, xN: 0.98, gF: 54, xF: 0.58, lFr: 22 }, 'lin'],
      [11, { hipX: 0, hipY: 11, hip: 15, spine: 10, chest: 5, head: -23, twist: 0, hipTwist: 0.1, aN: 138, eN: 0.8, aF: 62, eF: 0.62, lNx: -34, lNy: -14, lNr: 60, lFx: 29, lFy: 0, lFr: -8, handN: 'fist', handF: 'fist' }, 'io'],
    ],
  },

  // ── In the air ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // She stamps on the air with both winged boots and goes over backwards, one leg long, the other folded. The scarf draws the circle.
  airJump: {
    kind: 'once', frames: 26, blend: 3, lag: { head: 0.8, armF: 0.8 },
    keys: [
      [0, { spin: 4, hipX: 0, hipY: 4, hip: 10, spine: 10, chest: 7, head: -14, twist: 0.1, hipTwist: 0, aN: 128, eN: 0.7, aF: 96, eF: 0.66, gN: 74, xN: 0.5, lNr: 10, gF: 54, xF: 0.46, lFr: 4, face: 'effort', handN: 'open', handF: 'open' }],
      [4, { spin: -6, hipY: -3, hip: -2, spine: -5, chest: -8, head: 2, twist: -0.2, aN: 204, eN: 0.94, aF: -40, eF: 0.96, gN: 98, xN: 1, lNr: 54, gF: 82, xF: 0.99, lFr: 48 }, 'out'],   // the stamp
      [9, { spin: -84 }, 'sp'],
      [11, { hip: -10, spine: -14, chest: -12, neck: -3, head: 12, twist: -0.4, hipTwist: 0.2, aN: 226, eN: 0.98, aF: -62, eF: 0.94, gN: 90, xN: 1, lNr: 56, gF: 34, xF: 0.42, lFr: 30 }, 'io'],   // arched, one long leg
      [15, { spin: -212 }, 'sp'],
      [16, { aN: 218, aF: -56, gN: 88, gF: 30 }, 'io'],
      [20.5, { spin: -320 }, 'sp'],
      [22, { hip: 5, spine: -1, chest: -6, neck: 0, head: -4, twist: 0.2, hipTwist: -0.3, aN: 154, eN: 0.94, aF: -36, eF: 0.94, gN: 113, xN: 0.97, lNr: 48, gF: 40, xF: 0.62, lFr: 24 }, 'io'],
      [26, { spin: -360, hip: 9, spine: 1, chest: -5, head: -7, twist: 0.33, aN: 138, eN: 0.92, aF: -39, gN: 120, gF: 35, xF: 0.63 }, 'out'],
    ],
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // On the shard, back in a minute. Both fists on her hips, elbows out, and that foot again; then a step of weight and a look over the edge.
  respawn: {
    kind: 'loop', frames: 104, look: 0.5, hold: 0.8, lag: { head: 3, armF: 2 }, breath: 0.6,
    keys: [
      [0, { hipX: -8, hipY: 4.5, hip: -10, spine: 2, chest: 3, neck: 0, head: 0, twist: -0.62, hipTwist: -0.4, aN: 112, eN: 0.48, hN: 40, aF: 92, eF: 0.5, hF: -60, bF: -1, lNx: -15, lNr: 0, lFx: 18, lFr: 0, face: 'neutral', handN: 'fist', handF: 'fist' }],
      ...[10, 22, 34].flatMap(t => [[t, { lFr: -28, head: -5, hipY: 4 }, 'out'], [t + 4, { lFr: 0, head: 2, hipY: 5.4 }, 'in']]),
      [50, { hipX: -7, hipY: 5, hip: -9, spine: 3, chest: 3, head: 3 }, 'io'],
      [64, { hipX: 3, hipY: 7, hip: 2, spine: 9, chest: 7, neck: 5, head: 6, twist: -0.4, lNr: 12 }, 'io'],   // leans over the edge
      [80, { hipX: 3, hipY: 7.6, head: 9, lNr: 14 }, 'io'],
      [94, { hipX: -7, hipY: 4, hip: -9, spine: 1, chest: 1, neck: 0, head: -3, twist: -0.64, lNr: 0 }, 'io'],
    ],
  },

  taunt: TAUNT,
  // With a blade the far hand does the work: the letter is slapped onto the wax seal of the guard.
  'blade.taunt': {
    ...TAUNT,
    keys: [
      [0, { ...STANCE, aN: 64, eN: 0.64, w: -38, aF: 30, eF: 0.6, wS: 1, face: 'neutral' }],
      [10, { hipX: -4, hipY: 9, hip: 4, spine: 8, chest: 6, neck: 4, head: 8, twist: 0.1, aN: 74, eN: 0.6, w: 10, aF: 112, eF: 0.62, lNr: 0, lFr: 0, handF: 'open' }, 'io'],
      [15, { wS: PROPS.letterF, handF: 'grip' }, 'hold'],
      [24, { hipX: -2, hipY: 5, hip: -2, spine: 0, chest: -2, neck: 2, head: 2, twist: -0.4, aN: 52, eN: 0.66, w: 2, aF: -24, eF: 0.92, hF: 0 }, 'out'],
      [31, { hipY: 3.5, spine: -3, chest: -5, head: -3, aN: 50, w: -2, aF: -46, eF: 1 }, 'io'],
      [35, { hipX: 1, hipY: 12, hip: 6, spine: 9, chest: 9, neck: 4, head: 4, twist: -0.2, aN: 54, w: 4, aF: 52, eF: 0.66, hF: -20 }, 'in'],
      [36, { wS: PROPS.stampedF }, 'hold'],
      [39, { hipY: 13, aN: 57, w: 7, aF: 55 }, 'out'],
      [45, { hipY: 8, aN: 60, aF: 26, eF: 0.74 }, 'io'],
      [55, { hipX: -4, hipY: 5, hip: -5, spine: -2, chest: -4, neck: 0, head: 2, twist: -0.5, aN: 88, eN: 0.6, w: 26, aF: -15, eF: 0.92, hF: -8, face: 'happy' }, 'io'],
      [64, { head: -2, aF: -19, hF: -12 }, 'io'],
      [69, { hipX: 0, hipY: 9, hip: 4, spine: 5, chest: 4, head: -4, twist: -0.3, aF: 14, eF: 0.8, hF: 20 }, 'io'],
      [74, { hipX: -5, hipY: 5, hip: -7, spine: -5, chest: -7, head: 6, twist: -0.6, aF: -84, eF: 1, hF: -30 }, 'in'],
      [75, { wS: 1, handF: 'open' }, 'hold'],
      [79, { aF: -118, eF: 0.94, hF: -40 }, 'out'],
      [92, { hipX: -5, hipY: 6, chest: -5, head: 4, aN: 92, w: 30, aF: -40, eF: 0.8, hF: -20 }, 'io'],
      [104, { ...STANCE, aN: 64, eN: 0.64, w: -38, aF: 30, eF: 0.6 }, 'io'],
    ],
    events: TAUNT.events.map(([t, cue, arg]) => [t, cue, arg.at ? { ...arg, at: 'handF' } : arg]),
  },

  // The bow in the far hand stays behind her (wZ), or it would cross her face. The string hand is free until she takes the string again.
  'bow.taunt': dress(TAUNT, {
    0: { ...BOW, wZ: 1 }, 10: { ...FREE, wZ: -1, w: -44 }, 24: { w: -62, handF: 'grip' }, 31: { w: -84 }, 35: { w: -26 }, 39: { w: -22 }, 45: { w: -50 }, 55: { w: -22, handF: 'grip' },
    92: { ...FREE, wZ: -1, w: -16 }, 104: { ...BOW, wZ: 1 },
  }),

  victory: VICTORY,
  'blade.victory': dress(VICTORY, { 0: { w: 152 }, 17: { w: 145 }, 54: { w: 154 }, 68: { w: 152 } }),
  // The bow itself goes to the brow.
  'bow.victory': dress(VICTORY, { 0: { handF: 'grip', wZ: -1, w: -82, hF: -30 }, 10: { hF: -30 }, 17: { w: -50 }, 36: { w: -46 }, 54: { w: -74, hF: -24 }, 68: { w: -82, hF: -30 } }),

  defeat: DEFEAT,
  'blade.defeat': dress(DEFEAT, { 0: { handN: 'grip', w: 2 }, 58: { w: 5 } }),
  'bow.defeat': dress(DEFEAT, { 0: { handF: 'grip', wZ: -1, w: -16 }, 58: { w: -11 } }),

  intro: INTRO,
  // Blade along the floor when she lands; then the watch is on the other wrist.
  'blade.intro': dress(INTRO, {
    0: { w: -120, handN: 'grip' }, 15: { w: -150 }, 20: { w: -8, handN: 'grip' }, 33: { w: -5 }, 44: { aN: 72, eN: 0.64, w: -30, handN: 'grip' },
    58: { aN: 84, eN: 0.64, w: 14, handN: 'grip', aF: 4, eF: 0.74, hF: -78, handF: 'relaxed' }, 74: { aN: 86, w: 16, aF: 7, hF: -72 }, 84: { aN: 92, eN: 0.6, w: 24, handN: 'grip' }, 94: { w: 20 },
    104: { aN: 64, eN: 0.64, w: -38, aF: 30, eF: 0.6, handN: 'grip' },
  }),
  'bow.intro': dress(INTRO, {
    0: { wZ: -1, w: -70, handF: 'grip' }, 15: { w: -96 }, 20: { w: -66, handF: 'grip' }, 33: { w: -62 }, 44: { w: -50, handF: 'grip' }, 58: { w: -40 }, 74: { w: -44 }, 84: { w: -68, handF: 'grip' },
    94: { ...FREE, wZ: -1, w: -64 }, 104: { ...BOW, wZ: 1 },
  }),

  // ── Signatures, Longbow ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // `w` is the direction of the upper limb; the arrow leaves 90 degrees clockwise of it. bN below 0 lifts the elbow of the string hand.

  // Skyletter: down on one knee with the bow to the sky, and up on her toes with the shot.
  'bow.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...BOW, face: 'effort' }],
      // The bow dips before it goes up, the free foot slides back.
      [0.26, { hipX: 3, hipY: 13, hip: 9, spine: 10, chest: 8, head: -14, twist: 0.1, hipTwist: 0.1, aF: 88, eF: 0.74, w: -14, draw: 0.1, aN: 96, eN: 0.5, lNx: -22, lNy: -5, lNr: 30, lFr: 0 }, 'io'],
      // Kneeling, back arched, one line from the knee through the arrow.
      [0.62, { hipX: -5, hipY: 23, hip: -8, spine: -10, chest: -13, neck: -8, head: -12, twist: -0.72, hipTwist: -0.4, aF: -72, eF: 0.98, w: -164, wO: 1, draw: 0.92, bN: -0.2, lNx: -27, lNy: 0, lNr: 54, lFx: 19, lFy: 0 }, 'out'],
      [0.68, { hipY: 24, draw: 1 }, 'io'],
      [0.9, { hipX: -6, hipY: 25, chest: -15, head: -14, aF: -71, draw: 1.06, wO: 1 }, 'io'],
      [1, { hipX: 0, hipY: 10, hip: -2, spine: -6, chest: -10, head: -14, twist: -0.6, aF: -74, eF: 1.04, w: -166, draw: 0, wO: 0, aN: 64, eN: 0.5, bN: -0.2, lNx: -25, lNr: 46, lFr: 12, handN: 'open' }, 'in'],
      [1.22, { lNy: -6, lFy: -5 }, 'out'],
      // The string throws the arm down and back; everything else goes up, and the feet come together under her.
      [1.5, { hipX: 3, hipY: -5, hip: 3, spine: -5, chest: -9, neck: -6, head: -14, twist: -0.78, hipTwist: -0.2, aF: -80, eF: 1.06, w: -176, aN: 136, eN: 1, hN: 20, bN: 1, lNx: -16, lNy: 0, lNr: 58, lFx: 14, lFy: 0, lFr: 52 }, 'out'],
      [2.1, { hipY: -4, aF: -77, w: -172, aN: 146, lNx: -16, lNr: 55, lFx: 14, lFr: 48 }, 'io'],
      [2.42, { hipX: 2, hipY: 2.4, hip: 2, chest: -7, head: -9, aF: -72, eF: 1.02, w: -166, aN: 142, lNx: -16, lNy: 0, lNr: 36, lFx: 14, lFr: 30 }, 'io'],
      [2.72, { hipX: -1, hipY: 9, hip: 2, spine: 4, chest: 1, neck: 2, head: -8, aF: -6, eF: 0.9, w: -96, aN: 96, eN: 0.66, wO: 0.2, draw: 0, lNx: -19, lNy: -6, lNr: 12, lFr: 6 }, 'io'],
      [3, { ...STANCE, ...BOW }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.paper'], [1, 'sfx', 'arrow.shoot'], [1, 'sfx', 'sig.wind'], [0.97, 'fx', { name: 'sorrel.skyletter', at: 'muzzle' }]],
  },

  // Express Delivery: as wide and low as she gets, the string at her cheek. The shot throws her back, both soles scraping over the floor.
  'bow.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    contacts: { N: [[0, 0.3], [0.5, 1], [2.2, 2.6], [2.9, 3]], F: [[0, 0.18], [0.46, 1], [2.2, 2.78], [2.95, 3]] }, // the recoil: no foot is locked between 1 and 2.2
    keys: [
      [0, { ...STANCE, ...BOW, face: 'effort' }],
      [0.26, { hipX: 4, hipY: 11, hip: 10, spine: 10, chest: 8, head: -18, twist: 0.35, hipTwist: 0.2, aF: 82, eF: 0.7, w: -10, draw: 0.1, aN: 74, eN: 0.54, lNx: -20, lFx: 24, lFy: -9, lFr: -14 }, 'io'],
      [0.6, { hipX: -10, hipY: 18, hip: -7, spine: -1, chest: 3, neck: 2, head: -2, twist: -0.86, hipTwist: -0.5, aF: 1, eF: 1, w: -91, wO: 1, draw: 0.9, bN: -0.4, lNx: -33, lNy: 0, lNr: 8, lFx: 31, lFy: 0, lFr: 0 }, 'out'],
      [0.7, { hipX: -11, hipY: 19, draw: 1 }, 'io'],
      [0.92, { hipX: -13, hipY: 20.5, hip: -8, draw: 1.08, wO: 1, lFr: -8 }, 'io'],
      [1, { hipX: -9, hipY: 18, twist: -0.95, draw: 0, wO: 0, aN: 168, eN: 0.66, bN: -0.4, aF: -1, eF: 1.05, w: -92, handN: 'open' }, 'in'],
      // Recoil: chest and head are thrown back, the front toes leave the floor, the string arm flies open behind her.
      [1.5, { hipX: -18, hipY: 16, hip: -25, spine: -10, chest: -6, neck: -2, head: 23, twist: -1, hipTwist: -0.6, aN: 192, eN: 1.02, hN: 14, bN: 1, aF: -18, eF: 1.04, w: -114, lNx: -34, lNr: 0, lFx: 34, lFy: -3, lFr: -32 }, 'out'],
      [2, { hipX: -15, hipY: 19, hip: -15, spine: -5, chest: -3, head: 12, aN: 196, aF: -12, w: -104, lFy: 0, lFr: -22 }, 'io'],
      // She catches herself and holds it: an open T from hand to bow.
      [2.2, { hipX: -9, hipY: 21, hip: 2, spine: 3, chest: 2, head: -6, aN: 186, aF: -2, w: -92, lNx: -33, lNy: 0, lFx: 32, lFy: 0, lFr: 0 }, 'out'],
      [2.52, { hipX: -8, hipY: 19, hip: 1, aN: 180, eN: 0.98, aF: 1, w: -89, lNx: -33, lFx: 32 }, 'io'],
      [2.74, { hipX: -3, hipY: 12, hip: 2, spine: 5, chest: 2, head: -7, twist: -0.6, aN: 110, eN: 0.66, aF: 22, eF: 0.9, w: -70, wO: 0.15, draw: 0, lNx: -24, lNy: -7, lNr: 14, lFx: 30, lFy: 0 }, 'io'],
      [2.84, { lFx: 27, lFy: -6, lNx: -20, lNy: 0 }, 'io'],
      [3, { ...STANCE, ...BOW }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.wind'], [1, 'sfx', 'arrow.shoot'], [0.97, 'fx', { name: 'sorrel.express', at: 'muzzle' }], [1.05, 'sfx', 'skid'], [1.05, 'fx', 'sorrel.recoil']],
  },

  // Return to Sender: nose to the floor with a drawn bow; the arrow goes in, and she goes over backwards behind it, one boot first.
  'bow.dsig': {
    kind: 'attack', look: 0, trail: 'footN', lag: { head: 0.04, armF: 0.05 },
    keys: [
      [0, { ...STANCE, ...BOW, spin: 0, face: 'effort' }],
      [0.24, { hipX: -4, hipY: 4, hip: -8, spine: -6, chest: -6, head: 6, twist: -0.5, aF: -42, eF: 0.9, w: -120, draw: 0.1, aN: 60, eN: 0.6, lFx: 20, lFy: -10, lFr: -16 }, 'out'],
      [0.6, { hipX: -7, hipY: 22, hip: 27, spine: 16, chest: 10, neck: 2, head: -26, twist: -0.62, hipTwist: -0.3, aF: 50, eF: 0.9, w: -32, wO: 1, draw: 0.92, bN: -0.4, lNx: -24, lNy: 0, lNr: 26, lFx: 24, lFy: 0, lFr: 0 }, 'out'],
      [0.66, { hipY: 23, draw: 1 }, 'io'],
      [0.9, { hipX: -8, hipY: 24, hip: 29, draw: 1.05, wO: 1 }, 'io'],
      // Shot and take-off are one movement: the arms swing on over the head and pull her around.
      [1, { spin: -10, hipX: -2, hipY: 12, hip: 8, spine: 4, chest: 0, head: -8, twist: -0.4, aF: 52, eF: 1, w: -34, draw: 0, wO: 0, aN: 70, eN: 0.8, bN: 1, gN: 78, xN: 0.8, lNr: 10, gF: 96, xF: 0.98, lFr: 34, handN: 'open' }, 'in'],
      [1.3, { spin: -66, hipX: 0, hipY: 0, hip: -10, spine: -12, chest: -12, head: 12, aF: -30, w: -116, aN: -40, eN: 0.96, gN: 32, xN: 1.02, lNr: 40, gF: 92, xF: 0.6, lFr: 40 }, 'lin'],   // the kick, along the floor and up
      [1.65, { spin: -142, aF: -70, w: -156, aN: -80, gN: 40, gF: 70, xF: 0.5 }, 'lin'],
      [2, { spin: -222, hip: -8, spine: -8, chest: -8, aF: -60, w: -146, aN: -70, gN: 52, xN: 0.98, gF: 66, xF: 0.46 }, 'lin'],
      [2.24, { spin: -314, hip: 4, spine: 4, chest: 2, head: -4, aF: 10, w: -90, aN: 100, gN: 84, xN: 0.84, lNr: 14, gF: 72, xF: 0.72, lFr: 8 }, 'lin'],
      [2.4, { spin: -358, hip: 8, spine: 8, chest: 5, head: -10, gN: 104, xN: 0.92, gF: 74, xF: 0.9 }, 'out'],
      [2.5, { spin: -360, hipX: 2, hipY: 22, hip: 17, spine: 15, chest: 8, head: -26, twist: -0.3, aF: 22, eF: 0.96, w: -66, aN: 168, eN: 0.96, lNx: -23, lNy: 0, lNr: 18, lFx: 22, lFy: 0, lFr: 0 }, 'out'],
      [2.74, { hipY: 19, hip: 14, aN: 150, eN: 0.86, aF: 28, w: -62, wO: 0, draw: 0 }, 'io'],
      [3, { ...STANCE, ...BOW }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.paper'], [1, 'sfx', 'arrow.shoot'], [1.05, 'sfx', 'sig.paper'], [1, 'fx', 'sorrel.return']],
  },

  // ── Signatures, Blade ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Tail-Spin: a cartwheel that never stops. She stands tall on one leg, arms spread, one knee up; then over the far hand into the air, and she is
  // the blade of a fan.
  'blade.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.04 },
    keys: [
      [0, { ...STANCE, ...BLADE, spin: 0, face: 'effort' }],
      // A small dip first. The hand pulls back past the hip, then a flick of the wrist turns the blade over. It has to pass her face, so it is quick.
      [0.14, { w: -40 }],
      [0.24, { hipX: -4, hipY: 12, hip: 4, spine: 8, chest: 5, head: -12, twist: -0.5, hipTwist: -0.3, aN: 112, eN: 0.62, aF: 64, eF: 0.6, lNx: -14, lNr: 0, lFx: 18, lFy: 0, lFr: 12 }, 'io'],
      [0.34, { w: -146 }, 'io'],
      [0.6, { hipX: -5, hipY: 0.5, hip: -8, spine: -5, chest: -8, neck: 0, head: 11, twist: -0.85, hipTwist: -0.45, aN: 194, eN: 0.98, w: -162, aF: -40, eF: 0.98, hF: -10, lNx: -11, lNy: 0, lNr: 16, lFx: 13, lFy: -27, lFr: 30, handF: 'open' }, 'back'],
      [0.66, { hipY: 0 }, 'io'],
      [0.86, { spin: 0, hipX: -7, hipY: -0.6, hip: -11, chest: -10, head: 14, aN: 198, w: -158, aF: -46, lFy: -29, lNr: 20 }, 'io'],
      // She tips over the lifted knee, the far hand goes for the floor ...
      [1, { spin: 84, hipX: 0, hipY: 4, hip: 8, spine: -4, chest: -6, neck: -8, head: -26, twist: -0.4, hipTwist: 0.1, aN: 182, eN: 1, w: -184, aF: -84, eF: 1, gN: 128, xN: 1, lNr: 48, gF: 50, xF: 0.9, lFr: 44 }, 'in'],
      // ... pushes off, and around. Arm and blade stay one long line, the legs trail it.
      [1.5, { spin: 272, hipY: 0, hip: -4, spine: -8, chest: -8, head: -8, twist: -0.7, aN: 190, eN: 1.02, w: -172, aF: -10, eF: 1, gN: 124, gF: 56, xF: 0.86 }, 'lin'],
      [2, { spin: 466, aN: 194, w: -164, aF: -4, gN: 120, gF: 60, xF: 0.8 }, 'lin'],
      [2.22, { spin: 626, hip: 4, spine: 4, chest: 0, head: -10, twist: -0.5, aN: 170, eN: 0.96, w: -196, aF: 8, gN: 108, xN: 0.9, lNr: 20, gF: 70, xF: 0.78, lFr: 10 }, 'lin'],
      [2.38, { spin: 708, hipY: 0, hip: 8, spine: 8, chest: 4, aN: 130, w: -244, gN: 106, xN: 0.94, gF: 74, xF: 0.92 }, 'out'],
      // Lands low, blade out behind her like the hand of a stopped clock.
      [2.5, { spin: 720, hipX: 0, hipY: 23, hip: 20, spine: 16, chest: 8, head: -28, twist: -0.75, hipTwist: -0.3, aN: 156, eN: 1, w: -196, aF: 40, eF: 0.94, lNx: -24, lNy: 0, lNr: 20, lFx: 24, lFy: 0, lFr: 0 }, 'out'],
      [2.74, { hipY: 20, hip: 17, aN: 152, w: -192 }, 'io'],
      [3, { ...STANCE, ...BLADE, w: -398 }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.paper'], [0.95, 'sfx', 'sig.wind'], [1, 'sfx', 'swing.blade.heavy'], [1, 'fx', 'sorrel.tailspin']],
  },

  // Priority Dash: a sprinter on the blocks with the blade drawn back. Then there is a line, and she stands at the other end of it.
  'blade.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.04 },
    keys: [
      [0, { ...STANCE, ...BLADE, face: 'effort' }],
      [0.14, { w: -42 }],
      [0.26, { hipX: 3, hipY: 4, hip: 2, spine: -2, chest: -4, head: -2, twist: -0.5, aN: 112, eN: 0.62, aF: 10, eF: 0.7, lNx: -21, lNy: -8, lNr: 24 }, 'out'],
      [0.34, { w: -152 }, 'io'],
      [0.62, { hipX: -14, hipY: 23, hip: 30, spine: 16, chest: 6, neck: 0, head: -38, twist: -0.95, hipTwist: -0.55, aN: 168, eN: 0.92, w: -186, aF: 50, eF: 0.94, hF: -24, lNx: -37, lNy: 0, lNr: 46, lFx: 20, lFy: 0, lFr: 0, handF: 'open' }, 'io'],
      [0.72, { hipX: -15, hipY: 24 }, 'io'],
      [0.93, { hipX: -18, hipY: 25, hip: 33, aN: 164, w: -190, lNr: 52 }, 'io'],
      // The body is gone before the blade moves; then the arm whips over the top. Contact is at 1.2, the first tick that can hurt: the longest line.
      [1, { hipX: 7, hipY: 22, hip: 40, spine: 12, chest: 4, head: -45, twist: -0.6, hipTwist: 0.3, aN: 240, eN: 0.94, w: -164, aF: 120, eF: 0.8, lNx: -46, lNy: -4, lNr: 76, lFx: 32, lFy: -10, lFr: -6 }, 'in'],
      [1.2, { hipX: 14, hipY: 22, hip: 30, spine: 12, chest: 6, head: -38, twist: 0.6, hipTwist: 0.55, aN: 346, eN: 1.05, w: -32, wS: 1.12, aF: 172, eF: 1, lNx: -48, lNy: -8, lFx: 41 }, 'lin'],
      [1.6, { hipX: 13, hipY: 21, hip: 24, spine: 10, chest: 4, head: -30, twist: 0.9, hipTwist: 0.6, aN: 364, w: 0, wS: 1.06, aF: 186, lNx: -45, lNy: -5, lNr: 70, lFx: 42, lFy: -4, lFr: -10 }, 'out'],
      // A lunge as long as she is: back toes, spine, arm, point.
      [2, { hipX: 11, hipY: 21, hip: 18, spine: 8, chest: 3, head: -23, twist: 0.95, aN: 364, w: 8, wS: 1, aF: 192, lNx: -37, lNy: 0, lNr: 60, lFx: 41, lFy: 0, lFr: 0 }, 'out'],
      [2.14, { aN: 370, w: 16 }, 'out'],
      [2.48, { hipX: 9, hipY: 19.5, hip: 15, head: -19, twist: 0.9, aN: 368, w: 11, aF: 188, lNx: -37, lNy: 0, lNr: 54, lFx: 41, lFy: 0 }, 'io'],
      // She flicks the blade clean on the way up.
      [2.7, { hipX: 4, hipY: 13, hip: 7, aN: 338, eN: 0.82, w: -66, aF: 130, eF: 0.8, lNx: -30, lNy: -8, lNr: 34 }, 'io'],
      [2.86, { hipX: 0, hipY: 10, aN: 394, w: -22, lNx: -20, lNy: 0, lNr: 8, lFx: 29, lFy: -6 }, 'io'],
      [3, { ...STANCE, ...BLADE, aN: 424 }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.wind'], [1, 'sfx', 'swing.blade.heavy'], [1, 'sfx', 'dash'], [1, 'fx', 'sorrel.priority']],
  },

  // Paper Cuts: a quick-draw. The blade disappears behind the mail bag like an opener in a letter, two fingers point at the next address; then one
  // and a half turns on the front foot, knees bent, blade a hand above the floor, the long leg always opposite to it.
  // Seen from the side a level circle is a line: arm and blade shorten while they point at the viewer (eN, wS) and change sides there.
  'blade.dsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.04 },
    keys: [
      [0, { ...STANCE, ...BLADE, wS: 1, wZ: 1, headTurn: 0, face: 'effort' }],
      // A fencer's salute, blade upright in front of the nose ...
      [0.26, { hipX: -2, hipY: 3.5, hip: -2, spine: -2, chest: -4, head: 1, twist: -0.1, hipTwist: -0.1, aN: 14, eN: 0.82, w: -93, aF: 70, eF: 0.56, lFx: 15 }, 'out'],
      [0.34, { aN: 16, w: -97 }, 'io'],
      [0.52, { w: -180 }, 'io'],
      // ... and sheathed.
      [0.6, { hipX: -5, hipY: 22, hip: 16, spine: 17, chest: 10, neck: 4, head: -28, twist: -0.2, hipTwist: -0.6, aN: 86, eN: 0.44, w: -185, aF: 6, eF: 0.84, hF: -4, lNx: -27, lNy: 0, lNr: 18, lFx: 27, lFy: 0, lFr: 0, handF: 'point' }, 'io'],
      [0.66, { hipY: 23 }, 'io'],
      [0.9, { hipX: -7, hipY: 24.5, hip: 18, twist: -0.4, hipTwist: -0.75, aN: 90, eN: 0.42, w: -188, lNr: 24 }, 'io'],
      [1, { hipX: 0, hipY: 22, twist: 0, hipTwist: 0.2, aN: 96, eN: 0.5, w: -186, wS: 0.7, aF: 60, eF: 0.5, lNx: -34, lNy: -2, lNr: 40, lFx: 18, lFy: -4, handF: 'open' }, 'in'],
      [1.12, { twist: 0.45, hipTwist: 0.8, headTurn: -0.8, aN: 92, wS: 0.16, aF: 120, lFx: 9, lFy: 0 }, 'lin'],
      [1.13, { w: -362 }, 'hold'],
      [1.3, { hipX: 4, hip: 18, twist: 0.95, hipTwist: 0.6, headTurn: 0, aN: 8, eN: 1.04, wS: 1.06, aF: 176, eF: 0.96, lNx: -41, lNr: 46 }, 'lin'],                        // blade in front, leg behind
      [1.48, { hipX: 1, twist: 0.3, hipTwist: -0.6, headTurn: 0.9, aN: 88, eN: 0.44, wS: 0.14, aF: 90, eF: 0.4, lNx: -2, lNy: -6, lNr: 14 }, 'lin'],
      [1.49, { w: -182, wZ: -1 }, 'hold'],
      [1.66, { hipX: -4, hip: 8, twist: -0.95, hipTwist: -0.8, headTurn: 0, aN: 176, eN: 1.02, wS: 1.06, aF: 8, eF: 0.96, lNx: 41, lNy: -3, lNr: -12 }, 'lin'],             // blade behind, leg in front
      [1.67, { wZ: 1 }, 'hold'],
      [1.82, { hipX: 0, twist: 0, hipTwist: 0.7, headTurn: -0.8, aN: 92, eN: 0.5, wS: 0.16, aF: 92, eF: 0.5, lNx: -4, lNy: -6, lNr: 20 }, 'lin'],
      [1.83, { w: -358 }, 'hold'],
      [2, { hipX: 6, hipY: 22, hip: 20, twist: 0.95, hipTwist: 0.5, headTurn: 0, aN: 10, eN: 1.04, w: -354, wS: 1.05, aF: 178, eF: 1, lNx: -38, lNy: 0, lNr: 50, lFx: 14, lFy: 0 }, 'lin'],   // and in front again
      [2.12, { hipX: 9, hipY: 24, aN: 16, w: -346, wS: 1, aF: 186 }, 'out'],
      [2.46, { hipX: 8, hipY: 22, twist: 0.88, aN: 13, w: -350, aF: 182, lNx: -38, lNy: 0, lNr: 44, lFx: 14, lFy: 0 }, 'io'],
      [2.74, { hipX: 1, hipY: 12, hip: 6, spine: 6, chest: 2, head: -9, twist: 0, hipTwist: 0, aN: 38, eN: 0.8, w: -374, aF: 80, eF: 0.7, lNx: -22, lNy: -7, lNr: 14 }, 'io'],
      [3, { ...STANCE, ...BLADE, w: -398 }, 'io'],
    ],
    events: [[0.3, 'sfx', 'sig.paper'], [1, 'sfx', 'swing.blade.heavy'], [1, 'sfx', 'sig.paper'], [1.5, 'sfx', 'swing.blade'], [1, 'fx', 'sorrel.papercuts']],
  },

  // ── Being hit, and holding on ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

  tumble: TUMBLE,
  hurtHeavy: HURT_HEAVY,
  wallCling: WALL,
  ko: KO,
  'blade.tumble': dress(TUMBLE, { 0: { w: 172, handN: 'grip' }, 15: { w: 188 }, 25: { w: 178 } }),
  'blade.hurtHeavy': dress(HURT_HEAVY, { 0: { w: 30, handN: 'grip' }, 5: { w: -14 }, 11: { aN: 80, w: 92 }, 16: { aN: 136, eN: 0.8, hN: 0, w: 158, handN: 'grip' }, 26: { aN: 84, eN: 0.76, hN: 0, w: 60, handN: 'grip' } }),
  'blade.wallCling': dress(WALL, { 0: { aN: 130, eN: 0.78, hN: 0, w: 148, handN: 'grip' }, 26: { w: 140 }, 52: { w: 150 }, 78: { w: 143 } }),
  'blade.ko': dress(KO, { 0: { w: -4, handN: 'grip' }, 6: { w: -16 }, 11: { w: -2 }, 16: { w: -14 } }),
  // The bow keeps the far hand busy. She has two, and both can point.
  'bow.tumble': dress(TUMBLE, { 0: { twist: 0.3, aN: -2, eN: 1.02, hN: -8, aF: 166, eF: 0.96, hF: 0, w: 72, handN: 'point', handF: 'grip' }, 6: { aN: -12, hN: 18, aF: 168 }, 10: { aN: 2, hN: -12, aF: 170 }, 15: { twist: 0.2, aN: -10, hN: 18, aF: 174, w: 82 }, 20: { aN: 4, hN: -12, aF: 172 }, 25: { aN: -8, hN: 10, aF: 168, w: 74 } }),
  'bow.hurtHeavy': dress(HURT_HEAVY, {
    0: { aF: 30, eF: 0.9, w: -64, handF: 'grip' }, 5: { aF: 56, eF: 0.9, w: -38 }, 11: { aN: 40, eN: 0.7, aF: 96, eF: 0.8, w: 2 }, 16: { twist: -0.2, aN: -22, eN: 0.94, hN: -40, aF: 134, eF: 0.84, hF: 0, w: 40, handN: 'point', handF: 'grip' },
    19: { aN: -8, hN: 10, aF: 136, hF: 0 }, 22: { aN: -24, hN: -30, aF: 130, hF: 0 }, 26: { aN: 96, eN: 0.8, aF: 44, eF: 0.84, hF: 0, w: -46, handF: 'grip' },
  }),
  'bow.wallCling': dress(WALL, { 0: { twist: 0.3, aN: -36, eN: 0.98, hN: -44, aF: 130, eF: 0.8, hF: 0, w: 42, handN: 'open', handF: 'grip' }, 26: { aF: 124, w: 35 }, 52: { aF: 132, w: 45 }, 78: { aF: 126, w: 37 } }),
  'bow.ko': dress(KO, { 0: { w: -112, hF: 0, handF: 'grip' }, 6: { w: -122, hF: 0 }, 11: { w: -110, hF: 0 }, 16: { w: -120, hF: 0 } }),
  walk: WALK,
  hurtLight: HURT_LIGHT,
  'blade.hurtLight': rearm(HURT_LIGHT, [[0, { ...BLADE, aN: 48, eN: 0.78, w: -56, aF: 0, eF: 0.8, handF: 'open' }], [5, { aN: 70, w: -24, aF: 18 }, 'out'], [11, { aN: 92, eN: 0.8, w: 14, aF: 112, eF: 0.84, handF: 'fist' }, 'io'], [18, BLADE, 'io']]),
  'bow.hurtLight': rearm(HURT_LIGHT, [[0, { ...BOW, aF: 26, w: -70, aN: 50 }], [5, { aF: 40, w: -58, aN: 64 }, 'out'], [11, { aF: 54, eF: 0.84, w: -38, aN: 70 }, 'io'], [18, BOW, 'io']]),
};
