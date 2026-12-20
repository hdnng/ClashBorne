// Veyra's own clips. A fencer in armour: chin up, weight in the middle, clean lines, no wasted motion. What moves late is the armour, the braid
// and the cape; they act by themselves, see `Acting` in src/render/skins/veyra.js. Owner: D4.
import common from './common.js';
import hammer from './hammer.js';

export const body = { scale: 0.96, leg: 1.09, torso: 1, arm: 1.04, shoulder: 1.22, hip: 0.9, head: 0.9, neck: 1.6, foot: 1, hand: 1.05 };
/** Walk and run are her own and need no factors. Only the stance is a little narrower than usual. */
export const style = { width: 0.95 };

/**
 * Things the skin shows while `wS` (stretch of the weapon) has exactly this value. Nobody can see a fifth of a percent on a weapon. Key it with
 * the ease 'hold', so that it switches instead of sliding. `book` and `novel` (the same one, open) are in the far hand; `crest` lights the circlet.
 * They lie on different sides of 1: when a gesture is interrupted, the value fades back to 1 and must not pass the other kind.
 */
export const PROPS = Object.freeze({ book: 1.002, novel: 1.003, crest: 0.997 });

// ── Standing ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Side on, knees long, the weight exactly in the middle. One fist rests on the hip; the other hand is held out, as if to be kissed. */
const LEGS = { lNx: -16, lNy: 0, lNr: 0, lFx: 17, lFy: 0, lFr: 0 };
const TRUNK = { hipX: 0, hipY: 1.8, hip: -2, spine: -2, chest: -3, neck: 1, head: 1, twist: -0.5, hipTwist: -0.34, headTurn: 0 };
const ARMS = { aN: 97, eN: 0.68, hN: 30, aF: 6, eF: 0.66, hF: 52, bF: 1, handN: 'fist', handF: 'relaxed' };
const STANCE = { ...TRUNK, ...LEGS, ...ARMS };
/** Blade: the point in line with the opponent's throat, the free hand on the hip. */
const BLADE = { aN: 46, eN: 0.73, hN: 0, w: -14, aF: 103, eF: 0.62, hF: -50, bF: -1, handN: 'grip', handF: 'fist' };
/** Hammer: on the shoulder, as the hold of hammer.js carries it, so that attacks begin and end there. */
const HAMMER = { aN: 30, eN: 0.54, hN: 0, w: -145, wO: 1, wG: 0, aF: 40, eF: 0.8, hF: 0, bF: 1, handN: 'grip', handF: 'grip' };
/**
 * The hammer stands on its head at arm's length, like a staff of office: the shaft is as long as she is and must not stand in front of her face.
 * The floor does not move when she breathes, so every key needs the arm that brings the hand back to the same spot.
 */
const planted = (aN, eN) => ({ aN, eN, hN: 0, w: 90, wG: -8, handN: 'grip' });

const ARM = /^(a|e|h|b)[NF]$|^hand[NF]$|^w|^fZ$/;
/** The same clip with arms of its own: whatever its keys say about arms and weapon is dropped, the keys in `arms` come instead. */
const rearm = (clip, arms) => ({ ...clip, keys: [...clip.keys.map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => !ARM.test(k))), ...ease]), ...arms].sort((a, b) => a[0] - b[0]) });
/** `at` merges channels into the keys of those times. */
const dress = (clip, at) => ({ ...clip, keys: clip.keys.map(([t, v, ...ease]) => [t, { ...v, ...at[t] }, ...ease]) });

/** The clip with more keys between its own. */
const more = (clip, ...keys) => ({ ...clip, keys: [...clip.keys, ...keys].sort((a, b) => a[0] - b[0]) });

/** One slow breath of 84 ticks: out on the first key, in on the second. `x` is where the weight is. Nothing below the ribs takes part. */
const breath = (t, x) => [
  [t, { hipX: x, hipY: 2.6, hip: -2, spine: -1.4, chest: -2, neck: 1.5, head: 1.6, twist: -0.48 - x * 0.02, aN: 99, eN: 0.67, hN: 32, aF: 9, eF: 0.64, hF: 48 }],
  [t + 42, { hipX: x * 0.8, hipY: 1, hip: -2.4, spine: -3, chest: -6, neck: 0.6, head: -0.6, twist: -0.53 - x * 0.02, aN: 95, eN: 0.69, hN: 28, aF: 1, eF: 0.68, hF: 57 }],
];
/** Breathing for a carried weapon: `out` and `up` are the arms at both ends of a breath. */
const carry = (times, out, up) => times.flatMap(t => [[t, out], [t + 42, up]]);

// Three breaths. Then she finds a speck of dust on the sun.
const IDLE = {
  kind: 'loop', frames: 504, lag: { head: 3, armF: 5, armN: 3 },
  keys: [
    ...breath(0, 0), ...breath(84, 1.6), ...breath(168, -0.8),
    [252, { ...STANCE, fZ: 0, face: 'neutral' }],
    [268, { hipX: -0.6, hipY: 2.2, spine: 0, chest: 0, neck: 4, head: 8, headTurn: -0.8, twist: -0.52, aF: 22, eF: 0.56, hF: 20 }, 'io'],
    [269, { fZ: 1 }, 'hold'],
    [284, { hipX: -1.4, hipY: 2.6, spine: 1, chest: 1, neck: 5, head: 10, headTurn: -1, twist: -0.62, aF: 178, eF: 0.66, hF: 10, handF: 'relaxed' }, 'io'],
    // two flicks
    [292, { aF: 190, eF: 0.94, hF: -46 }, 'in'], [300, { aF: 180, eF: 0.7, hF: 14 }, 'io'], [308, { aF: 194, eF: 0.98, hF: -50, head: 9 }, 'in'],
    [324, { hipY: 2, head: 5, headTurn: -0.9, aF: 192, eF: 0.94, hF: -30 }, 'io'],
    [338, { aF: 96, eF: 0.8, hF: 0, headTurn: -0.2 }, 'io'], [339, { fZ: 0 }, 'hold'],
    // and the chin goes up
    [354, { hipX: 0.6, hipY: 0.6, hip: -3, spine: -4, chest: -8, neck: 0, head: -5, headTurn: 0, twist: -0.56, aF: -8, eF: 0.74, hF: 30 }, 'back'],
    [378, { hipY: 1.6, chest: -6, head: -3, aF: -2, eF: 0.7, hF: 46 }, 'io'],
    ...breath(420, 0.6),
  ],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Both hands are needed: the second one lets go of the shaft. */
const FREE = { wO: 0 };

// "The Duke of Thorns", volume nine. Nobody is looking; one page. The duke says something, and then somebody IS looking.
const TAUNT = {
  kind: 'once', frames: 120, look: 0, hold: 0, lag: { head: 1.5 },
  keys: [
    [0, { ...STANCE, ...FREE, wS: 1, fZ: 0, face: 'neutral' }],
    [6, { headTurn: -1, head: 0, neck: 2 }, 'out'], [12, { headTurn: 0.9, head: -2, twist: -0.46 }, 'io'],
    [13, { fZ: 1 }, 'hold'],
    [20, { hipX: -2, hipY: 3.4, hip: 0, spine: 4, chest: 5, neck: 5, head: 8, headTurn: 0, twist: -0.6, aF: 176, eF: 0.3, hF: 64, handF: 'open' }, 'io'],      // into the breastplate
    [23, { hipY: 3.8, aF: 170, eF: 0.26, handF: 'fist' }, 'io'], [24, { wS: PROPS.book }, 'hold'],
    [30, { hipX: -1, hipY: 1.4, hip: -2, spine: -1, chest: -2, neck: 2, head: 0, twist: -0.5, aF: -24, eF: 0.8, hF: -40 }, 'out'], [31, { fZ: 0 }, 'hold'],
    [33, { wS: PROPS.novel }, 'hold'],
    [37, { hipX: -2.5, hipY: 2, hip: -4, spine: 2, chest: 2, neck: 5, head: 5, aF: -6, eF: 0.82, hF: -62, aN: 99 }, 'out'],                                    // reads
    [39, { face: 'happy' }],
    [48, { hipX: -4, hipY: 0.6, hip: -7, spine: -4, chest: -7, neck: -2, head: -3, twist: -0.58, aF: 2, eF: 0.78, hF: -66 }, 'io'],                            // oh!
    [58, { hipX: -3, hipY: 1.4, hip: -6, chest: -6, head: 4, aF: -2 }, 'io'],
    [63, { face: 'neutral' }],
    [68, { hipX: 1, hipY: 4, hip: 2, spine: 7, chest: 8, neck: 9, head: 6, twist: -0.44, aF: -10, eF: 0.76, hF: -56 }, 'io'],                                      // and then?
    [80, { hipX: 1.4, hipY: 4.6, chest: 9, neck: 10, head: 8, aF: -12, eF: 0.74 }, 'io'],
    [84, { hipX: 0, hipY: 2, hip: -2, spine: 0, chest: -2, neck: 2, head: -2, headTurn: -1, aF: -6, eF: 0.82, face: 'effort' }, 'snap'],                          // you.
    [90, { hipY: 2.2, head: -1 }, 'io'],
    [91, { wS: PROPS.book }, 'hold'], [92, { hipY: 5, aF: 4, eF: 0.74, hF: -36 }, 'in'], [94, { hipY: 4, aF: 0 }, 'out'], [95, { fZ: 1 }, 'hold'],             // snap
    [101, { hipX: -1, hipY: 3, spine: 3, chest: 3, head: 2, headTurn: -0.8, aF: 172, eF: 0.3, hF: 60, face: 'neutral' }, 'io'], [102, { wS: 1, handF: 'open' }, 'hold'],
    [106, { aF: 160, eF: 0.38, hF: 30 }, 'out'], [107, { fZ: 0 }, 'hold'],
    [113, { hipX: 0.4, hipY: 0.6, hip: -3, spine: -4, chest: -8, neck: 0, head: -6, headTurn: 0, twist: -0.56, aF: 2, eF: 0.72, hF: 40, handF: 'relaxed' }, 'io'],  // what book?
    [120, { ...STANCE, hipY: 1.2 }, 'io'],
  ],
  events: [[24, 'sfx', 'sig.paper'], [33, 'sfx', 'sig.paper'], [42, 'fx', { name: 'veyra.swoon', at: 'head' }], [72, 'sfx', 'sig.paper'], [91, 'sfx', 'drop'], [91, 'fx', { name: 'veyra.snap', at: 'handF' }]],
};

// Not "ouch" but "I beg your pardon?": a hand on the breastplate, and the chin is up again before the feet are.
const HURT = {
  kind: 'once', frames: 18, blend: 1, look: 0,
  keys: [
    [0, { ...FREE, fZ: 0, hipX: -4, hipY: 7, hip: -5, spine: -8, chest: -10, neck: -8, head: -14, headTurn: 0.5, twist: -0.45, hipTwist: -0.1, aN: 44, eN: 0.8, aF: 4, eF: 0.78, hF: -20, lNx: -20, lNr: 0, lFx: 17, lFr: -8, face: 'hurt', handN: 'open', handF: 'open' }],
    [2, { fZ: 1 }, 'hold'],
    [7, { hipX: -9, hipY: 9, hip: -8, spine: -6, chest: -6, neck: 0, head: 4, headTurn: -0.4, twist: -0.6, aN: 70, eN: 0.8, aF: 162, eF: 0.36, hF: 40, lNx: -24, lFx: 12, lFr: -12 }, 'out'],
    [12, { hipX: -7, hipY: 6, chest: -8, head: -3, headTurn: 0, aF: 160, eF: 0.38 }, 'io'], [13, { fZ: 0 }, 'hold'],
    [18, { ...STANCE, hipY: 3, aN: 80, handN: 'fist' }, 'io'],
  ],
};

// The weapon stands, the cape lifts, and for as long as it lasts the sun on her brow is whole.
const VICTORY = {
  kind: 'loop', frames: 120, look: 0, hold: 0, lag: { head: 4, armN: 2, armF: 3 }, breath: 0.6,
  keys: [
    [0, { ...FREE, wS: PROPS.crest, hipX: 0, hipY: 1.8, hip: -3, spine: -3, chest: -6, neck: 0, head: -3, headTurn: 0, twist: -0.56, hipTwist: -0.36, aN: 8, eN: 0.4, hN: -30, aF: 103, eF: 0.62, hF: -50, bF: -1, lNx: -17, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, face: 'happy', handN: 'fist', handF: 'fist' }],
    [44, { hipY: 0.4, spine: -4, chest: -10, head: -8, aN: 4, eN: 0.42 }],
    [84, { hipX: -1, hipY: 2, spine: -2, chest: -5, head: -1, headTurn: -0.6, aN: 10, eN: 0.39 }],
  ],
};

// The sun was in her eyes. She holds it personally responsible.
const DEFEAT = {
  kind: 'loop', frames: 190, look: 0, hold: 0, blend: 10, lag: { head: 4, armN: 3, armF: 1 }, breath: 0.7,
  keys: [
    [0, { ...FREE, hipX: -3, hipY: 1.6, hip: -5, spine: -3, chest: -5, neck: -4, head: -12, headTurn: 0.2, twist: -0.46, hipTwist: -0.3, aN: 97, eN: 0.68, hN: 30, aF: -56, eF: 0.8, hF: 8, bF: 1, lNx: -15, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, face: 'hurt', handN: 'fist', handF: 'fist' }],
    ...[8, 24, 40].flatMap(t => [[t, { hipY: 0.8, chest: -7, head: -15, aF: -80, eF: 0.94, hF: -8 }, 'out'], [t + 8, { hipY: 2.2, chest: -5, head: -11, aF: -58, eF: 0.78, hF: 12 }, 'io']]),
    [58, { hipY: 1, chest: -7, head: -14, aF: -76, eF: 0.92, hF: 0 }, 'out'], [74, { hipY: 1.6, head: -12, aF: -72 }, 'io'],
    // no answer. The arm drops, and so does she, for one breath
    [75, { face: 'neutral' }],
    [94, { hipX: -2, hipY: 5.4, hip: -1, spine: 8, chest: 10, neck: 6, head: 6, headTurn: 0, aF: 66, eF: 0.94, hF: 12, aN: 94, eN: 0.78, handF: 'relaxed' }, 'io'],
    [122, { hipY: 6.6, spine: 10, chest: 13, neck: 8, head: 10, aF: 72, eF: 0.95 }, 'io'],
    // not in front of people
    [138, { hipX: -3, hipY: 0.8, hip: -5, spine: -4, chest: -9, neck: 0, head: -5, headTurn: 0.9, aF: 24, eF: 0.68, hF: 44, aN: 97, eN: 0.68 }, 'back'],
    [164, { hipY: 1.8, chest: -7, head: -4, headTurn: 0.9, aF: 20 }, 'io'],
  ],
};

// Down a staircase that is not there. Every step appears under her foot, because it would not dare otherwise.
const stair = n => ({ x: -66 + n * 22, y: -78 + n * 26 });
const INTRO = {
  kind: 'once', frames: 112, look: 0, hold: 0, blend: 1, lag: { head: 2, armF: 3, armN: 2 },
  keys: [
    [0, { ...STANCE, ...FREE, hipX: stair(0).x, hipY: stair(0).y + 1, chest: -8, head: -6, lNx: stair(0).x - 9, lNy: stair(0).y, lFx: stair(0).x + 8, lFy: stair(0).y, face: 'neutral' }],
    [12, { hipY: stair(0).y + 2.4, chest: -5, neck: 4, head: 8 }, 'io'],                                        // so these are the ones
    [20, { hipX: stair(0).x + 6, hipY: stair(0).y + 4, hip: 0, head: 2, twist: -0.36, hipTwist: -0.5, lFx: stair(1).x - 4, lFy: stair(0).y - 2, lFr: -10, aF: 20, aN: 100 }, 'io'],
    [28, { hipX: stair(1).x, hipY: stair(1).y + 5, hip: -1, spine: 0, chest: -2, neck: 2, head: 0, twist: -0.56, hipTwist: -0.2, lFx: stair(1).x + 8, lFy: stair(1).y, lFr: 6, lNx: stair(0).x - 9, lNy: stair(0).y, lNr: 40, aF: 0 }, 'in'],
    [32, { hipX: stair(1).x + 4, hipY: stair(1).y + 1.6, lFr: 0, lNx: stair(1).x - 4, lNy: stair(0).y + 6, lNr: 20 }, 'io'],
    [40, { hipX: stair(1).x + 10, hipY: stair(1).y + 4, hip: 0, twist: -0.64, hipTwist: 0, lNx: stair(2).x - 2, lNy: stair(1).y - 1, lNr: -10, lFx: stair(1).x + 8, lFy: stair(1).y, aF: 14 }, 'io'],
    [48, { hipX: stair(2).x + 2, hipY: stair(2).y + 5, hip: -1, twist: -0.4, hipTwist: -0.4, lNx: stair(2).x + 6, lNy: stair(2).y, lNr: 6, lFx: stair(1).x + 8, lFy: stair(1).y, lFr: 40, aF: -4 }, 'in'],
    [52, { hipX: stair(2).x + 6, hipY: stair(2).y + 1.6, lNr: 0, lFx: stair(2).x + 10, lFy: stair(1).y + 6, lFr: 20 }, 'io'],
    [60, { hipX: stair(3).x - 4, hipY: stair(2).y + 5, twist: -0.36, hipTwist: -0.5, lFx: stair(3).x + 14, lFy: stair(2).y + 2, lFr: -10, lNx: stair(2).x + 6, lNy: stair(2).y, aF: 18 }, 'io'],
    [68, { hipX: 4, hipY: 6, hip: 0, chest: 0, head: 2, twist: -0.6, hipTwist: -0.2, lFx: 17, lFy: 0, lFr: 0, lNx: stair(2).x + 6, lNy: stair(2).y, lNr: 44, aF: -6 }, 'in'],
    [74, { hipX: 3, hipY: 2, lNx: -14, lNy: -12, lNr: 20 }, 'io'], [79, { hipX: 0, hipY: 2.6, lNx: -16, lNy: 0, lNr: 0, twist: -0.5, hipTwist: -0.34 }, 'io'],
    // and a small wave for the people. It is expected of her
    [85, { hipY: 2.2, chest: -4, head: 0, aF: -20, eF: 0.6, hF: 20 }, 'io'],
    [91, { hipY: 0.6, hip: -3, spine: -4, chest: -8, neck: 0, head: -5, headTurn: -0.4, twist: -0.58, aF: -58, eF: 0.86, hF: -26, handF: 'open' }, 'out'],
    [95, { hF: 14 }, 'io'], [99, { hF: -24 }, 'io'], [103, { hipY: 1, hF: 12, aF: -54, headTurn: -0.2 }, 'io'],
    [112, { ...STANCE }, 'io'],
  ],
  events: [[0, 'fx', { name: 'veyra.stair', at: 'footF', dx: -9, hold: 20 }], [28, 'fx', { name: 'veyra.stair', at: 'footF', hold: 8 }], [48, 'fx', { name: 'veyra.stair', at: 'footN', hold: 8 }], [28, 'sfx', 'sig.bell'], [48, 'sfx', 'sig.bell'], [68, 'sfx', 'land.soft']],
};

// She comes back on one knee, the fist on her heart, as she once knelt for the oath. Then she stands up and holds out her hand to the sun, and for one
// moment it is whole again: in her palm and on her brow. Whoever leaves the shard early has still seen her rise.
const RESPAWN = {
  kind: 'loop', frames: 150, look: 0, hold: 0, lag: { head: 2, armF: 0.6 }, breath: 0.6,
  keys: [
    [0, { ...FREE, wS: 1, fZ: 1, hipX: -3, hipY: 30, hip: 4, spine: 7, chest: 5, neck: 6, head: 15, headTurn: 0, twist: -0.36, hipTwist: -0.16, aN: 62, eN: 0.7, hN: 0, aF: 164, eF: 0.36, hF: 40, bF: 1, lNx: -28, lNy: 0, lNr: 70, lFx: 16, lFy: 0, lFr: 0, face: 'neutral', handN: 'fist', handF: 'fist' }],
    [12, { hipY: 31, spine: 9, chest: 7, head: 18 }, 'io'], [18, { hipY: 31.6, hip: 7, head: 16 }, 'io'],
    [25, { hipX: 4, hipY: 17, hip: 9, spine: 6, chest: 0, neck: 2, head: -4, aF: 130, eF: 0.4, hF: 10, lNx: -26, lNr: 52 }, 'in'], [26, { fZ: 0 }, 'hold'],
    [30, { hipX: 1, hipY: 5, hip: 0, spine: 0, chest: -6, neck: 0, head: -10, twist: -0.46, hipTwist: -0.3, aF: -10, eF: 0.66, hF: -10, lNx: -20, lNy: -6, lNr: 22, handF: 'open' }, 'lin'],
    [35, { hipX: -1, hipY: -0.6, hip: -4, spine: -5, chest: -10, neck: -3, head: -15, twist: -0.56, hipTwist: -0.34, aN: 95, eN: 0.66, hN: 30, aF: -66, eF: 1, hF: -34, lNx: -15, lNy: 0, lNr: 0 }, 'out'],
    [36, { wS: PROPS.crest }, 'hold'],
    [42, { hipY: 1.4, chest: -8, head: -13, aF: -63, eF: 0.96, hF: -28 }, 'io'],
    [62, { hipY: 0.6, chest: -9, head: -14, aF: -64, eF: 0.98, hF: -30 }, 'io'],
    // Enough. The hand closes over it.
    [69, { hipY: 1.6, aF: -58, eF: 0.84, hF: -6, handF: 'fist' }, 'io'], [70, { wS: 1 }, 'hold'],
    [84, { ...TRUNK, hipY: 1.2, chest: -5, head: -3, aN: 97, eN: 0.68, hN: 30, aF: 4, eF: 0.68, hF: 48 }, 'io'], [85, { handF: 'relaxed' }, 'hold'],
    [104, { hipY: 2.4, chest: -2, head: 1, aF: 8, eF: 0.65, hF: 50 }, 'io'],
    [120, { ...STANCE, hipY: 1.4, chest: -5, head: -2, fZ: 0, lNx: -15, lFx: 16 }, 'io'],
  ],
  events: [[34, 'fx', { name: 'veyra.dawn', at: 'handF' }], [34, 'sfx', 'sig.bell']],
};

/** The same behind a planted weapon: further back and more upright, so that it does not hide her face. `arms`: [tick, aN, eN, wG], which hold the weapon on its spot. */
const BEHIND = { 0: { hipX: -9, hip: -3, spine: 3, chest: 3 }, 12: { hipX: -9, hip: -3, spine: 5, chest: 5 }, 18: { hipX: -8, hip: 0, spine: 5, chest: 5 }, 25: { hipX: -2, hip: 3, spine: 3, chest: -2 }, 30: { hipX: 1 }, 35: { hipX: 2 } };
const behind = (grip, arms) => dress(dress(RESPAWN, BEHIND), Object.fromEntries(arms.map(([t, aN, eN, wG = 0]) => [t, { ...grip, aN, eN, wG }])));

const GLIDE = {
  kind: 'once', frames: 20, blend: 3, look: 0, lag: { head: 1 },
  keys: [
    [0, { hipX: -2, hipY: 8, hip: 4, spine: 4, chest: 2, head: -6, twist: -0.3, aN: 100, eN: 0.6, aF: 60, eF: 0.66, hF: 0, bF: 1, lNx: -22, lNy: -3, lNr: 34, lFx: 6, lFy: -5, lFr: 12, face: 'effort', handF: 'open' }],
    [5, { hipX: 4, hipY: 12, hip: 26, spine: 9, chest: 4, head: -34, twist: 0.8, hipTwist: -0.3, aN: 98, eN: 0.5, aF: 170, eF: 0.96, lNx: -54, lNy: -14, lNr: 86, lFx: -18, lFy: -15, lFr: 60 }, 'out'],
    [13, { hipX: 4, hipY: 12, hip: 22, spine: 8, chest: 3, head: -29, twist: 0.7, aN: 102, eN: 0.52, aF: 164, eF: 0.94, lNx: -52, lNy: -13, lNr: 80, lFx: -6, lFy: -14, lFr: 44 }, 'lin'],
    [20, { hipX: 0, hipY: 6, hip: 3, spine: 2, chest: 0, head: -5, twist: -0.3, hipTwist: -0.3, aN: 97, eN: 0.66, aF: 30, eF: 0.66, lNx: -17, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0 }, 'io'],
  ],
};

// ── Being hit, and holding on ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Knights of the Broken Sun do not tumble. They kneel, wherever the floor may be at the moment: guard up, and one hand on the crown.
const TUMBLE = {
  kind: 'loop', frames: 36, blend: 1, look: 0, lag: { head: 2, armF: 1 },
  keys: [
    [0, { ...FREE, fZ: 1, hipX: 0, hipY: -2, hip: 4, spine: 5, chest: 2, neck: 2, head: -5, headTurn: 0, twist: -0.36, hipTwist: -0.2, aN: 22, eN: 0.84, hN: -80, aF: -62, eF: 0.9, hF: -80, gN: 130, xN: 1.02, lNr: 46, gF: -6, xF: 0.64, lFr: 10, face: 'hurt', handN: 'fist', handF: 'open' }],
    [9, { face: 'effort' }],
    [18, { hip: 8, spine: 7, head: -9, aN: 17, eN: 0.78, aF: -64, eF: 0.88, gN: 124, xN: 0.98, gF: 4, xF: 0.58 }],
  ],
};

// She takes it on the sun on her shoulder, and gives way without giving in: bent forward, heels first, like someone who is pushed across a floor.
const HURT_HEAVY = {
  kind: 'once', frames: 26, blend: 1, look: 0, lag: { head: 0.6 },
  keys: [
    [0, { ...FREE, fZ: 0, hipX: -5, hipY: 6, hip: 4, spine: 8, chest: 8, neck: -4, head: -18, headTurn: 0, twist: 0.6, hipTwist: 0.2, aN: 60, eN: 0.5, hN: -60, aF: 120, eF: 0.7, hF: 0, gN: 92, xN: 0.94, lNr: 0, gF: 60, xF: 0.96, lFr: -10, face: 'hurt', handN: 'fist', handF: 'fist' }],
    [6, { hipX: -14, hipY: 12, hip: 20, spine: 14, chest: 10, neck: 0, head: -32, twist: 0.85, hipTwist: 0.4, aN: 48, eN: 0.46, aF: 150, eF: 0.94, gN: 80, xN: 0.9, lNr: -6, gF: 40, xF: 1, lFr: -22 }, 'out'],
    [14, { hipX: -12, hip: 16, spine: 13, chest: 9, head: -28, twist: 0.7, aN: 52, aF: 154, gN: 92, xN: 0.84, gF: 46, xF: 0.98 }, 'io'],
    [19, { hipX: -5, hipY: 4, hip: 0, spine: 0, chest: -4, neck: 4, head: 2, twist: -0.4, hipTwist: -0.2, aN: 100, eN: 0.7, hN: -10, aF: -84, eF: 0.8, hF: -20, gN: 108, xN: 0.94, lNr: 20, gF: 60, xF: 0.7, lFr: 10, face: 'effort', handF: 'open' }, 'io'],
    [26, { hipX: 0, hipY: 0, hip: 0, spine: 3, chest: 1, neck: 4, head: 4, twist: -0.46, hipTwist: -0.3, aN: 148, eN: 0.86, hN: -34, aF: 20, eF: 0.88, hF: -30, gN: 104, xN: 0.94, lNr: 34, gF: 74, xF: 0.86, lFr: 24, handN: 'open' }, 'io'],
  ],
};

// At ease, at right angles to the rules of this world: one hand and one boot on the stone, a straight back, and the other fist behind it.
const WALL = {
  kind: 'loop', frames: 96, look: 0.2, hold: 0, breath: 0.5, lag: { head: 3 },
  keys: [
    [0, { ...FREE, fZ: 0, hipX: -16, hipY: 0, hip: -11, spine: -2, chest: -4, neck: 3, head: 8, headTurn: -0.7, twist: -0.7, hipTwist: 0, aN: 138, eN: 0.5, hN: 60, aF: -30, eF: 0.94, hF: -56, lNx: 12, lNy: -44, lNr: -84, gF: 92, xF: 1, lFr: 24, face: 'effort', handN: 'fist', handF: 'open' }],
    [40, { hipY: 4, hip: -13, spine: 0, chest: 0, neck: 5, head: 9, aF: -35, eF: 1, gF: 94 }],
    [52, { hipY: 4.6, head: 10 }],
    [62, { hipY: -1, hip: -11, spine: -3, chest: -8, neck: 1, head: 3, headTurn: -1, aF: -28, eF: 0.94, gF: 91 }, 'io'], [84, { hipY: -0.6, chest: -6, head: 5, headTurn: -0.7 }],
  ],
};

// One fist over the heart, the other one up to the sun. Let them see it from all the way down there.
const KO = {
  kind: 'loop', frames: 26, blend: 1, look: 0,
  keys: [
    [0, { ...FREE, fZ: 1, hipX: 0, hipY: -4, hip: -7, spine: -4, chest: -8, neck: 2, head: 4, headTurn: 0, twist: -0.8, hipTwist: -0.4, aN: 230, eN: 1.05, hN: 0, aF: 134, eF: 0.46, hF: 50, gN: 106, xN: 1.02, lNr: 50, gF: 30, xF: 0.56, lFr: 20, face: 'ko', handN: 'fist', handF: 'fist' }],
    [13, { hip: -10, head: 8, aN: 225, gN: 102, gF: 36 }],
  ],
};

export default {
  idle: IDLE,
  // She holds the blade up and looks at herself in what is left of the steel. Acceptable.
  'blade.idle': rearm({ ...IDLE, keys: IDLE.keys.map(([t, v, ...e]) => (t > 252 && t < 420 ? [t, { hipX: v.hipX ?? 0 }, ...e] : [t, v, ...e])) }, [
    ...carry([0, 84, 168, 420], { ...BLADE, aN: 49, eN: 0.72, w: -11 }, { aN: 43, eN: 0.745, w: -17, aF: 101, eF: 0.63 }),
    [252, { ...BLADE, spine: -2, chest: -3, neck: 1, head: 1, hipY: 1.8, hip: -2 }],
    [264, { aN: 56, eN: 0.66, w: 2, hipY: 2.8 }, 'io'],
    [282, { aN: 12, eN: 0.84, w: -94, hipY: 0.8, chest: -5, head: 2 }, 'io'],
    [300, { aN: 14, eN: 0.82, w: -88, chest: -1, neck: 4, head: 9 }, 'io'], [320, { aN: 12, w: -97, head: 6, headTurn: -0.3 }, 'io'], [338, { aN: 13, w: -92, neck: 2, head: 1, headTurn: 0 }, 'io'],
    [346, { aN: 20, eN: 0.84, w: -108, hipY: 1 }, 'io'],
    [355, { aN: 58, eN: 0.8, w: 30, hipY: 3.4, chest: -2, head: 2 }, 'in'], [366, { aN: 42, eN: 0.76, w: -20, hipY: 1.4, chest: -6, head: -3 }, 'out'], [384, { aN: 46, eN: 0.73, w: -13 }, 'io'],
  ]),
  // Standing around with sixty pounds on the shoulder is for recruits: after a while it goes down, and she leans on it.
  'hammer.idle': rearm({ ...IDLE, keys: IDLE.keys.map(([t, v, ...e]) => (t > 168 && t < 420 ? [t, {}, ...e] : [t, v, ...e])) }, [
    ...carry([0, 84, 420], { ...HAMMER, aN: 33, eN: 0.535, w: -143 }, { aN: 27, eN: 0.55, w: -148 }),
    [168, { ...HAMMER, hipX: -0.8, hipY: 2.6, lFx: 17, lFy: 0 }],
    [182, { aN: 8, eN: 0.6, w: -132, hipX: -3, hipY: 3.4, hip: -4, spine: -2, chest: -5, head: 2 }, 'io'],
    [196, { aN: -14, eN: 0.8, w: -60, hipX: 0, hipY: 1, hip: 0, spine: 2, chest: 0, head: 0, twist: -0.36 }, 'in'],
    [207, { ...planted(-3.9, 0.64), wO: 1, hipX: 3, hipY: 5, hip: 4, spine: 5, chest: 4, head: -2 }, 'in'],
    [214, { ...planted(-0.3, 0.685), hipY: 3 }, 'out'],
    // one hand is enough
    [230, { ...planted(-2.1, 0.788), wO: 1, hipX: 4, hipY: 2, hip: 4, spine: -2, chest: -5, neck: 1, head: -2, twist: -0.56, aF: 60, eF: 0.6 }, 'io'],
    [246, { ...planted(-1.8, 0.783), wO: 0, aF: 103, eF: 0.62, hF: -50, bF: -1, handF: 'fist', headTurn: -0.7, head: 2 }, 'io'],
    [286, { ...planted(0.8, 0.713), hipY: 1, chest: -8, head: -2 }, 'io'], [322, { ...planted(0.5, 0.596), hF: -50, hipY: 2.2, chest: -4, head: 3, headTurn: -0.5 }, 'io'],
    [346, { ...planted(-1.1, 0.511), wO: 0, hF: 0, aF: 80, eF: 0.6, bF: 1, headTurn: 0, hipX: 3, hipY: 3 }, 'io'],
    [356, { aN: 8, eN: 0.86, w: 86, wO: 1, wG: -8, handF: 'grip', hipX: 2, hipY: 8, hip: 10, spine: 9, chest: 5, head: -10, twist: -0.3 }, 'io'],
    [372, { aN: -30, eN: 0.8, w: -74, wG: 0, hipX: -2, hipY: 1, hip: -6, spine: -4, chest: -5, head: 8, twist: -0.6 }, 'io'],
    [384, { aN: 36, eN: 0.5, w: -150, hipX: -1, hipY: 5.4, hip: -2, spine: 1, chest: 0, head: 0, twist: -0.5 }, 'in'], [396, { ...HAMMER, hipY: 2.2, spine: -2, chest: -3, head: 1 }, 'out'],
  ]),
// On the move the free hand comes off the hip. The elbow must stay natural (bF 1): the hold is the base of every blade attack.
  'blade.hold': { kind: 'hold', frames: 84, sway: 0.2, keys: [[0, { aN: 52, eN: 0.7, w: -22, aF: 34, eF: 0.6, handN: 'grip' }], [42, { aN: 46, eN: 0.72, w: -28, aF: 30 }]] },

  // ── Moving ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // She does not hurry. Long straight legs, heel first, the shoulders against the hips, the chin carried like something valuable.
  walk: {
    kind: 'gait', speed: 4.22, stride: 110, duty: 0.61, reach: 28,
    leg: [
      [0, { r: -24 }],                           // contact: heel first, the knee straight
      [0.08, { r: 0 }],                          // down
      [0.32, { r: 1 }],                          // passing: this leg carries
      [0.49, { r: 22 }],                         // up: heel comes off
      [0.61, { r: 50 }],                         // toe-off
      [0.69, { x: -27, y: -10, r: 50 }],
      [0.8, { x: 2, y: -8, r: 14 }],             // passes the standing leg
      [0.92, { x: 31, y: -6, r: -22 }],          // the toes are offered to the floor
    ],
    arm: [
      [0, { a: 116, e: 0.84, h: -4 }], [0.25, { a: 92, e: 0.86, h: -8 }], [0.5, { a: 58, e: 0.8, h: -18 }], [0.75, { a: 88, e: 0.85, h: -10 }],
    ],
    body: [
      [0, { hipX: 0, hipY: 3, hip: 0, spine: -1, chest: -3, neck: 1, head: 0, twist: -0.22, hipTwist: -0.06, face: 'neutral' }],
      [0.08, { hipY: 4.4, spine: 0, chest: -2, head: 1 }],
      [0.28, { hipY: -1.8, spine: -2, chest: -4, head: 0 }],
      [0.4, { hipY: -1.6, chest: -4 }],
    ],
    sway: { twist: [-0.36, 0.03], hipTwist: 0.34 },
  },

  // The back stays straight and the chin stays up; the legs do the work, long and clean. The sun on her shoulder comes down a moment after the foot.
  run: {
    kind: 'gait', speed: 7.63, stride: 198, duty: 0.35, reach: 29,
    leg: [
      [0, { r: -20 }],                           // contact: heel first, the leg long
      [0.05, { r: 0 }],                          // down: plate has weight
      [0.19, { r: 4 }],                          // passing
      [0.35, { r: 60 }],                         // up: the whole leg pushes
      [0.43, { x: -46, y: -14, r: 84 }],
      [0.52, { x: -42, y: -23, r: 92 }],
      [0.62, { x: -20, y: -24, r: 70 }],
      [0.73, { x: 8, y: -21, r: 30 }],           // the knee comes up high in front ...
      [0.83, { x: 33, y: -17, r: -2 }],
      [0.92, { x: 41, y: -8, r: -20 }],          // ... and the shin is thrown out, heel leading
    ],
    arm: [
      [0, { a: 136, e: 0.62, h: -6 }], [0.25, { a: 96, e: 0.54, h: -12 }], [0.5, { a: 18, e: 0.6, h: -24 }], [0.75, { a: 72, e: 0.52, h: -14 }],
    ],
    body: [
      [0, { hipX: -1, hipY: 6, hip: 8, spine: 4, chest: -2, neck: 1, head: -7, twist: -0.1, hipTwist: 0, face: 'neutral' }],      // contact
      [0.08, { hipY: 11, spine: 6, chest: 0, head: -10 }],                                                                 // down
      [0.2, { hipY: 5, spine: 4, chest: -2, head: -7 }],                                                                   // passing
      [0.36, { hipY: -0.5, spine: 2, chest: -4, head: -4 }],                                                               // up
      [0.43, { hipY: -1, spine: 2, chest: -4, head: -4 }],
    ],
    sway: { twist: [-0.5, 0.03], hipTwist: 0.42 },
  },

  // A fencer's flèche behind a shield: the near shoulder goes first, and the sun goes first of all.
  dash: {
    kind: 'once', frames: 11, blend: 3, lag: { head: 0.8, armF: 0.6 },
    keys: [
      [0, { hipX: -5, hipY: 7, hip: 1, spine: 2, chest: 0, head: -3, twist: -0.6, hipTwist: 0.3, aN: 116, eN: 0.56, hN: 0, aF: 24, eF: 0.6, hF: 0, lNx: -18, lNy: 0, lNr: 30, lFx: 10, lFy: -9, lFr: 4, face: 'effort', handN: 'fist', handF: 'open' }],
      [3, { hipX: 8, hipY: 14, hip: 17, spine: 8, chest: 4, neck: 0, head: -26, twist: 0.85, hipTwist: -0.3, aN: 96, eN: 0.44, aF: 172, eF: 0.98, lNx: -54, lNy: -3, lNr: 74, lFx: 38, lFy: -12, lFr: -10 }, 'out'],
      // The arm begins to fold while the rest still flies: the run takes it over half way, and on its own it would have to whip.
      [5, { aF: 170, eF: 0.96 }, 'lin'],
      [7, { hipX: 8, hipY: 13.4, hip: 15, spine: 7, chest: 3, head: -23, twist: 0.74, aN: 100, eN: 0.46, lNx: -53, lNy: -8, lNr: 82, lFx: 38, lFy: -4, lFr: -16 }, 'lin'],
      [11, { hipX: 2, hipY: 10, hip: 9, spine: 5, chest: 0, head: -12, twist: 0.1, hipTwist: 0.1, aN: 114, eN: 0.58, aF: 106, eF: 0.72, lNx: -30, lNy: -12, lNr: 52, lFx: 28, lFy: 0, lFr: -8, handF: 'fist' }, 'io'],
    ],
  },

  // A knight does not crouch, she gathers herself: the knees give, the back stays straight.
  jumpStart: {
    kind: 'once', frames: 3, blend: 3,
    keys: [
      [0, { hipY: 8, hip: 3, spine: 4, chest: 2, head: -6, twist: -0.3, aN: 110, eN: 0.8, hN: 0, aF: 70, eF: 0.76, hF: 0, lNx: -14, lNr: 0, lFx: 14, lFr: 0, handN: 'fist', handF: 'fist' }],
      [3, { hipY: 18, hip: 9, spine: 9, chest: 5, head: -17, twist: -0.1, aN: 136, eN: 0.9, aF: 108, eF: 0.88, lNr: 12, lFr: 8, face: 'effort' }, 'out'],
    ],
  },
  // Ankles, knees and hips take all of it, the back stays up; only the armour comes down after her.
  land: {
    kind: 'once', frames: 17, linger: true, blend: 3, lag: { armN: 1.5, armF: 2.5, head: 1 },
    keys: [
      [0, { hipX: 0, hipY: 3, hip: 1, spine: 2, chest: 0, head: 2, twist: -0.4, hipTwist: -0.2, aN: 164, eN: 0.86, hN: -20, aF: 12, eF: 0.86, hF: -20, lNx: -18, lNy: 0, lNr: 12, lFx: 18, lFy: 0, lFr: 8 }],
      [2, { hipY: 14, hip: 6, spine: 5, chest: 3, head: -6, lNr: 6, lFr: 0 }, 'lin'],
      [4, { hipX: -2, hipY: 20, hip: 11, spine: 10, chest: 6, head: -16, twist: -0.24, aN: 118, eN: 0.9, hN: 0, aF: 52, eF: 0.86, hF: 0, lNr: 18 }, 'out'],
      [6, { hipY: 19, hip: 10, aN: 112, aF: 58, lNr: 16 }, 'io'],
      [12, { hipX: 0, hipY: 0.8, hip: -3, spine: -3, chest: -7, head: -3, twist: -0.54, aN: 96, eN: 0.7, hN: 26, aF: 0, eF: 0.7, hF: 40, lNr: 0, handF: 'relaxed' }, 'io'],
      [17, { ...STANCE }, 'io'],
    ],
  },
  // She does not dive out of the way, she glides, the sun held out in front of her like a shield.
  'unarmed.dodgeDir': GLIDE,
  'blade.dodgeDir': GLIDE,
  'hammer.dodgeDir': rearm(GLIDE, [[0, { ...HAMMER }], [5, { aN: 70, eN: 0.5, w: -164 }, 'out'], [13, { aN: 67, w: -168 }, 'lin'], [20, { ...HAMMER }, 'io']]),

  // The grip passes right over her far shoulder on the way up. There the aim of the arm decides where the elbow goes, so it turns along with the shaft.
  'hammer.dair': more(hammer.dair, [0.14, { aF: 20 }], [0.31, { aF: -80 }, 'lin'], [0.42, { aF: -150 }, 'lin'], [0.9, { aF: -150 }, 'lin'], [1.3, { aF: 40 }, 'io']),
  // A gadget, from the far hand: it lets go of whatever it holds before it goes behind the head.
  'bow.throw': more(dress(common['bow.throw'], { 0: { aF: 96, eF: 0.6, twist: 0.3, wO: 0.7 } }), [1, { aF: 150, eF: 0.74, wO: 0 }, 'lin']),

  // ── In the air ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Straight up, one knee raised, the fist pulled down to the hip as if she had climbed a rope.
  jumpRise: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: -1, hip: 5, spine: -1, chest: -6, neck: 0, head: -2, twist: 0.2, hipTwist: -0.4, aN: 122, eN: 0.82, hN: 16, aF: -58, eF: 0.94, hF: 10, gN: 112, xN: 1, lNr: 52, gF: 26, xF: 0.56, lFr: 34, face: 'effort', handN: 'fist', handF: 'open' }],
      [12, { hipY: -0.4, aN: 126, aF: -54, gN: 114, gF: 30, xF: 0.58 }],
    ],
  },
  // For a moment she simply stands there, on nothing.
  apex: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 0, spine: 1, chest: -2, neck: 1, head: -1, twist: -0.4, hipTwist: -0.26, aN: 140, eN: 0.8, hN: -10, aF: 14, eF: 0.82, hF: -14, gN: 104, xN: 0.88, lNr: 44, gF: 62, xF: 0.68, lFr: 34, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [12, { hipY: 1, aN: 135, aF: 19, gN: 102, gF: 65 }],
    ],
  },
  // Coming down the way a lady comes down: upright, palms to the floor, the toes looking for it.
  fall: {
    kind: 'loop', frames: 20,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 0, spine: 3, chest: 1, neck: 4, head: 4, twist: -0.46, hipTwist: -0.3, aN: 152, eN: 0.86, hN: -34, aF: 26, eF: 0.88, hF: -30, gN: 104, xN: 0.94, lNr: 34, gF: 74, xF: 0.86, lFr: 24, face: 'neutral', handN: 'open', handF: 'open' }],
      [10, { hipY: 1, aN: 157, hN: -28, aF: 20, hF: -24, gN: 102, xN: 0.95, gF: 76, xF: 0.88 }],
    ],
  },

  // She does not flip. She sets her foot on a step of light, walks up, and kicks the air aside with the other leg.
  airJump: {
    kind: 'once', frames: 26, blend: 3, lag: { head: 0.8 },
    keys: [
      [0, { hipX: 0, hipY: 4, hip: 8, spine: 9, chest: 5, neck: 2, head: -10, twist: 0.1, hipTwist: -0.2, aN: 128, eN: 0.7, hN: 0, aF: 40, eF: 0.62, hF: 0, gN: 56, xN: 0.46, lNr: -4, gF: 88, xF: 0.66, lFr: 20, face: 'effort', handN: 'fist', handF: 'open' }],
      [3, { hipY: -1, hip: 0, spine: -1, chest: -5, head: 1, twist: -0.3, aN: 150, eN: 0.9, aF: -20, eF: 0.8, gN: 88, xN: 1, lNr: 2, gF: 66, xF: 0.42, lFr: 26 }, 'out'],           // the step
      [6, { gN: 96, lNr: 26, gF: 22, xF: 0.6 }, 'in'],
      [10, { hipX: -1, hipY: -4, hip: -12, spine: -4, chest: -4, neck: 0, head: 10, twist: -0.66, hipTwist: 0.35, aN: 168, eN: 0.98, hN: 10, aF: -104, eF: 0.98, hF: -14, gN: 104, xN: 1.02, lNr: 56, gF: -42, xF: 1.04, lFr: 52 }, 'out'],   // the kick
      [15, { hip: -14, gF: -48, aN: 172, aF: -110 }, 'io'],
      [21, { hip: 0, spine: -1, chest: -5, head: 1, twist: 0.1, hipTwist: -0.2, aN: 140, eN: 0.9, aF: -74, eF: 0.94, hF: 0, gN: 110, xN: 0.98, gF: 22, xF: 0.6, lFr: 34 }, 'io'],
      [26, { hipX: 0, hipY: -1, hip: 5, chest: -6, head: -2, twist: 0.2, hipTwist: -0.4, aN: 122, eN: 0.82, hN: 16, aF: -58, hF: 10, gN: 112, xN: 1, lNr: 52, gF: 26, xF: 0.56 }, 'io'],
    ],
    events: [[3, 'fx', { name: 'veyra.stair', at: 'footN' }]],
  },

  // ── Being hit ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  hurtLight: HURT,
  // Both hands are busy: the hammer slides off the shoulder and drags them back.
  'hammer.hurtLight': dress(HURT, { 0: { aN: 38, eN: 0.6, w: -156, wO: 1, handN: 'grip', handF: 'grip' }, 2: { fZ: 0 }, 7: { aN: 56, eN: 0.66, w: -186, wO: 1 }, 12: { aN: 50, w: -178, wO: 1 }, 18: { ...HAMMER } }),

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  taunt: TAUNT,
  // The near hand keeps the weapon; only the far one reads.
  'blade.taunt': dress(TAUNT, {
    0: { ...BLADE }, 12: { aN: 60, eN: 0.76, w: 14, bF: 1 }, 20: { aN: 70, eN: 0.8, w: 40 }, 37: { aN: 78, eN: 0.82, w: 50 }, 48: { aN: 82, w: 56 }, 68: { aN: 76, w: 48 }, 84: { aN: 72, eN: 0.8, w: 42 },
    106: { aN: 66, eN: 0.78, w: 20, bF: 1 }, 113: { aN: 50, eN: 0.74, w: -10, aF: 80, bF: -1, handF: 'fist' }, 120: { ...BLADE },
  }),
  // Here she reads at arm's length, past the shaft.
  'hammer.taunt': dress(TAUNT, {
    0: { ...HAMMER }, 6: { aN: -6, eN: 0.7, w: -100, wO: 0 }, 12: { aN: 0, eN: 0.86, w: 40, wG: -4, handF: 'relaxed' }, 20: planted(-1.2, 0.843), 30: { aF: -26, eF: 1 }, 37: { ...planted(-2.2, 0.904), aF: -8, eF: 1.04 },
    48: { ...planted(-6.6, 1.05), aF: -4, eF: 1.04 }, 58: { aF: -8, eF: 1.04 }, 68: { ...planted(-2.6, 0.83), hipX: -5, hip: -2, spine: 5, chest: 6, neck: 8, head: 8, aF: -14, eF: 1.02 }, 80: { hipX: -5, chest: 7, neck: 9, aF: -16, eF: 1.02 },
    84: { ...planted(-2.9, 0.86), aF: -8, eF: 1.04 }, 92: { aF: 2, eF: 0.98 }, 94: { aF: -2, eF: 0.98 }, 101: planted(-2.3, 0.853),
    106: { aN: -4, eN: 0.9, w: 84 }, 113: { aN: -20, eN: 0.8, w: -76, wG: 0, wO: 0.5, aF: 40, eF: 0.8, hF: 0, handF: 'grip' }, 120: { ...HAMMER },
  }),

  victory: VICTORY,
  'blade.victory': dress(VICTORY, { 0: { aN: 18.3, eN: 0.83, hN: 0, w: 90, aF: 62, eF: 0.36, hF: 20, bF: 1, handN: 'grip', handF: 'fist' }, 44: { aN: 17.4, eN: 0.865, aF: 58 }, 84: { aN: 18.5, eN: 0.838, aF: 62 } }),
  'hammer.victory': dress(VICTORY, { 0: planted(-5.7, 0.943), 44: planted(-5.9, 0.978), 84: planted(-5.4, 0.949) }),

  defeat: DEFEAT,
  'blade.defeat': dress(DEFEAT, { 0: { aN: 84, eN: 0.84, hN: 0, w: 52, handN: 'grip' }, 94: { aN: 84, eN: 0.92, w: 40 }, 122: { aN: 86, eN: 0.93, w: 38 }, 138: { aN: 84, eN: 0.84, w: 52 } }),
  'hammer.defeat': dress(DEFEAT, { 0: planted(-6, 0.983), 24: planted(-4.7, 0.967), 40: planted(-3.3, 0.94), 58: planted(-2, 0.886), 74: planted(0, 0.815), 94: { ...planted(-5, 0.93), hipX: -8, spine: 5, chest: 8 }, 122: { ...planted(-6.6, 0.95), hipX: -8.4, spine: 6, chest: 10 }, 138: planted(-6.5, 1.009), 164: planted(-7, 0.998) }),

  intro: INTRO,
  'blade.intro': dress(INTRO, {
    0: { ...BLADE, aN: 80, eN: 0.8, w: 48 }, 20: { aN: 84, aF: 100 }, 28: { aN: 78, aF: 104 }, 40: { aN: 84, aF: 100 }, 48: { aN: 78, aF: 104 }, 60: { aN: 84, aF: 100 }, 68: { aN: 76, w: 40, aF: 104, bF: -1 },
    85: { aN: 74, w: 34, bF: 1 }, 91: { aN: 62, eN: 0.76, w: 12 }, 103: { aN: 54, w: -4 }, 112: { ...BLADE },
  }),
  'hammer.intro': dress(INTRO, {
    0: { ...HAMMER }, 20: { aN: 34, aF: 40 }, 28: { aN: 26, aF: 40 }, 40: { aN: 34, aF: 40 }, 48: { aN: 26, aF: 40 }, 60: { aN: 34, aF: 40 }, 68: { aN: 24, aF: 40, w: -140 }, 79: { w: -145, wO: 1 }, 85: { wO: 0 }, 91: { aN: 26 }, 103: { wO: 0 }, 112: { ...HAMMER },
  }),

  respawn: RESPAWN,
  // The weapon stands in front of her from the first tick on and stays where it is: she rises behind it.
  'blade.respawn': behind({ hN: 0, w: 90, handN: 'grip' }, [[0, -18.1, 1.019], [12, -18.8, 1.007], [18, -19.5, 0.969], [25, 0.1, 0.831], [30, 14.5, 0.868], [35, 14.3, 0.979], [42, 12.9, 0.964], [62, 14.7, 0.964], [69, 14.3, 0.954], [84, 16.5, 0.943], [104, 16.3, 0.926], [120, 16.3, 0.942]]),
  'hammer.respawn': behind({ hN: 0, w: 90, handN: 'grip' }, [[0, -13.9, 1.018, 12], [12, -14.5, 1.005, 12], [18, -15, 0.965, 12], [25, -6.3, 0.859, 4], [30, -1, 0.872, -3], [35, -5.3, 0.98, -8], [42, -7, 0.975, -8], [62, -5.3, 0.966, -8], [69, -5.8, 0.959, -8], [84, -3.8, 0.937, -8], [104, -4.5, 0.925, -8], [120, -4.1, 0.938, -8]]),

  // ── Signatures, Blade ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Sundial: coiled low over the blade that lies behind her along the floor, one finger on the hour. Then the hand of the clock goes round.
  'blade.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.05, armF: 0.05 },
    keys: [
      [0, { ...STANCE, ...BLADE, face: 'effort' }],
      // Up a little first; the point sinks past the knee and runs back along the floor.
      [0.2, { hipX: 3, hipY: 0.4, hip: 1, spine: -2, chest: -5, head: 1, twist: -0.3, aN: 52, eN: 0.66, w: 14, aF: 76, eF: 0.56, hF: -20, bF: 0 }, 'io'],
      [0.33, { aN: 122, eN: 0.36, w: 92, bF: 1 }, 'io'],
      [0.6, { hipX: -6, hipY: 20, hip: 14, spine: 12, chest: 6, neck: -4, head: -30, twist: -0.92, hipTwist: -0.5, aN: 156, eN: 0.96, w: 170, aF: -48, eF: 0.92, hF: 0, handF: 'point', lNx: -26, lNy: 0, lNr: 14, lFx: 24, lFy: 0, lFr: 0 }, 'out'],
      [0.66, { hipY: 21 }, 'io'],
      [0.9, { hipX: -8, hipY: 22.6, hip: 15, twist: -0.97, hipTwist: -0.2, aN: 160, w: 175, lNr: 22 }, 'io'],
      // The legs push, the hips turn, and the blade skims the floor far behind them.
      [1, { hipX: 2, hipY: 15, hip: 9, spine: 4, chest: 0, neck: -2, head: -14, twist: -0.3, hipTwist: 0.35, aN: 58, eN: 0.9, w: 44, aF: 10, eF: 0.8, lNr: 34 }, 'in'],
      [1.15, { hipX: 7, hipY: 8, hip: 3, spine: -1, chest: -3, head: -8, twist: 0.2, hipTwist: 0.5, aN: 16, eN: 1.03, w: 4, aF: 80, eF: 0.84, lNr: 48 }, 'lin'],
      [1.43, { hipX: 8, hipY: -2, hip: -3, spine: -5, chest: -8, neck: -3, head: -8, twist: 0.5, aN: -46, eN: 1.05, w: -54, aF: 140, eF: 0.94, lNx: -22, lNr: 58, lFx: 24, lFr: 26, sy: 1.04, sx: 0.96 }, 'lin'],
      [1.72, { hipY: -4, hip: -6, spine: -7, chest: -9, twist: 0.1, hipTwist: 0.2, aN: -88, w: -104, aF: 120 }, 'lin'],
      [2, { hipX: 6, hipY: -3, hip: -9, spine: -8, chest: -11, neck: -3, head: -2, twist: -0.55, hipTwist: -0.1, aN: -124, eN: 1.02, w: -146, aF: 72, eF: 0.94, lFr: 34 }, 'out'],
      [2.16, { aN: -132, w: -160, twist: -0.64 }, 'out'],
      // There it stands: twelve o'clock, and the shadow falls behind her.
      [2.46, { hipX: 4, hipY: 0, hip: -8, chest: -10, head: -3, twist: -0.6, aN: -129, w: -153, aF: 66, lNx: -22, lNy: 0, lNr: 34, lFx: 24, lFy: 0, lFr: 12, sy: 1, sx: 1, handF: 'open' }, 'io'],
      [2.74, { hipX: 1, hipY: 4, hip: -3, spine: -2, chest: -4, neck: 0, head: 0, aN: -40, eN: 0.82, w: -84, aF: 90, eF: 0.66, hF: -20, bF: 0, lNx: -20, lNy: -6, lNr: 14, lFr: 0 }, 'io'],
      [3, { ...STANCE, ...BLADE }, 'io'],
    ],
    events: [[0.97, 'fx', 'veyra.sundial'], [0.62, 'fx', { name: 'veyra.dial' }]],
  },

  // Broken Oath: the hand raised to swear, the blade behind the ear. One step, a second one, and she breaks it over somebody.
  'blade.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...BLADE, face: 'effort' }],
      // The blade swings down and back, in a full circle behind her, and stops over the shoulder.
      [0.12, { hipX: 3, hipY: 5, hip: 4, spine: 3, chest: 2, head: -6, twist: -0.3, aN: 62, eN: 0.7, w: 22, aF: 90, eF: 0.56, bF: 0 }, 'io'],
      [0.25, { aN: 118, eN: 0.4, w: 90, bF: 1, aF: 50 }, 'lin'],
      [0.38, { aN: 178, eN: 0.8, w: 166, hipX: -4 }, 'lin'],
      [0.56, { hipX: -9, hipY: 1.6, hip: -9, spine: -4, chest: -6, neck: 0, head: 12, twist: -0.9, hipTwist: -0.6, aN: 234, eN: 0.72, w: 250, aF: -14, eF: 0.72, hF: -60, handF: 'open', lNx: -17, lNy: 0, lNr: 0, lFx: 17, lFy: -14, lFr: 24 }, 'out'],
      [0.6, { hipY: 1.8 }, 'io'],
      [0.68, { hipX: -10, hipY: 3, aN: 236, w: 254 }, 'io'],
      // First step: the front foot stamps down.
      [0.82, { hipX: 4, hipY: 10, hip: 2, spine: 2, chest: -1, head: 0, twist: -0.8, hipTwist: 0.1, aN: 240, eN: 0.74, w: 264, aF: 6, eF: 0.9, lNx: -32, lNy: 0, lNr: 40, lFx: 27, lFy: 0, lFr: 0 }, 'in'],
      // Second step: the other leg passes it, and the shoulder goes with it.
      [1, { hipX: 13, hipY: 12, hip: 10, spine: 5, chest: 1, head: -12, twist: -0.15, hipTwist: 0.6, aN: 286, eN: 0.94, w: 284, aF: 70, eF: 0.8, hF: 0, lNx: 18, lNy: -12, lNr: -6, lFx: -8, lFy: 0, lFr: 22 }, 'lin'],
      [1.2, { hipX: 15, hipY: 20, hip: 18, spine: 11, chest: 6, neck: 0, head: -30, twist: 0.6, aN: 350, eN: 1.05, w: 342, wS: 1.08, aF: 160, eF: 0.96, lNx: 49, lNy: -3, lNr: -12, lFx: -26, lFy: -3, lFr: 48 }, 'lin'],
      [1.6, { hipX: 16, hipY: 22, hip: 19, twist: 0.88, hipTwist: 0.64, aN: 371, w: 378, wS: 1, aF: 178, eF: 1, lNx: 51, lNy: 0, lNr: 0, lFx: -40, lFy: -2, lFr: 60 }, 'out'],
      [2, { hipX: 16, hipY: 22.6, hip: 20, spine: 12, chest: 7, head: -32, twist: 0.94, aN: 378, w: 390, aF: 184, lNx: 51, lFx: -42, lFy: 0, lFr: 62 }, 'out'],
      [2.46, { hipX: 14, hipY: 20.6, hip: 17, head: -28, twist: 0.88, aN: 375, w: 384, aF: 180, lNx: 51, lNy: 0, lNr: 0, lFx: -42, lFy: 0, lFr: 56 }, 'io'],
      // Back leg first, then the long one; the blade is level again before the feet are.
      [2.62, { hipX: 12, hipY: 12, hip: 8, spine: 4, chest: 2, head: -12, twist: 0.3, hipTwist: 0, aN: 386, eN: 0.84, w: 362, aF: 120, eF: 0.7, lFx: 0, lFy: -10, lFr: 20, lNx: 51 }, 'io'],
      [2.76, { hipX: 10, hipY: 7, hip: 2, spine: 0, chest: -1, head: -4, twist: -0.2, aN: 400, eN: 0.76, w: 350, aF: 106, eF: 0.62, hF: -40, bF: 0, lFx: 19, lFy: 0, lFr: 0, lNx: 36, lNy: -6, lNr: 10, handF: 'fist' }, 'io'],
      [2.9, { hipX: 2, hipY: 3, lNx: -8, lNy: -5, lNr: 6 }, 'io'],
      [3, { ...STANCE, ...BLADE, aN: 406, w: 346 }, 'io'],
    ],
    events: [[0.81, 'footstep', 'F'], [1.14, 'fx', 'veyra.oath']],
  },

  // Kneel: a salute, the blade upright before the bowed head. Then up on the toes, the point comes round, and down on one knee behind it.
  'blade.dsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...BLADE, face: 'effort' }],
      [0.2, { hipX: 1, hipY: 6.4, hip: 4, spine: 5, chest: 4, head: -4, twist: -0.36, aN: 60, eN: 0.66, w: 10, aF: 92, eF: 0.56, bF: 0, lNx: -14, lNy: -4, lFx: 15 }, 'io'],
      [0.44, { hipX: 0, hipY: 0.2, hip: 0, spine: 0, chest: -3, neck: 2, head: 2, twist: -0.4, hipTwist: -0.3, aN: 10, eN: 0.86, w: -92, aF: 30, eF: 0.46, hF: -20, bF: 1, handF: 'fist', lNx: -9, lNy: 0, lNr: 0, lFx: 11, lFy: 0 }, 'out'],
      [0.62, { hipY: 0.8, spine: 1, chest: 1, neck: 6, head: 14, aN: 13, eN: 0.84, w: -90 }, 'io'],
      [0.66, { hipY: 1 }, 'io'],
      [0.78, { hipY: 2, head: 15, w: -88 }, 'io'],
      // Both hands over the head, the point swings forward and down.
      [0.91, { hipX: 1, hipY: -6, hip: -4, spine: -5, chest: -9, neck: -2, head: -4, twist: -0.2, aN: -62, eN: 0.96, w: 36, aF: -56, eF: 0.94, hF: 0, handF: 'grip', lNx: -9, lNr: 36, lFx: 11, lFr: 34, sy: 1.04, sx: 0.97 }, 'in'],
      // Knee and point strike the floor together.
      [1, { hipX: -3, hipY: 29, hip: 4, spine: 6, chest: 3, neck: 3, head: 2, twist: -0.36, hipTwist: -0.16, aN: -9.9, eN: 0.868, w: 90, aF: -36.3, eF: 0.728, lNx: -28, lNy: 0, lNr: 70, lFx: 16, lFy: 0, lFr: 0, sy: 1, sx: 1 }, 'in'],
      [1.12, { hipY: 33, spine: 7, chest: 5, neck: 6, head: 16, aN: -15.5, eN: 0.867, aF: -43.7, eF: 0.777 }, 'out'],
      [2, { hipY: 32, spine: 7, chest: 4, head: 18, aN: -14.1, eN: 0.794, w: 90, aF: -50.2, eF: 0.686, lNx: -28, lNy: 0, lNr: 70 }, 'io'],
      // She looks up before she gets up.
      [2.34, { hipY: 31, spine: 4, chest: 1, neck: 0, head: -8, aN: -12.8, eN: 0.81, w: 90, aF: -48.6, eF: 0.641, lNx: -28, lNy: 0, lNr: 68, lFx: 16, lFy: 0 }, 'io'],
      [2.62, { hipX: 4, hipY: 14, hip: 5, spine: 4, chest: 1, neck: 1, head: -4, aN: 16, eN: 0.84, w: 78, aF: 64, eF: 0.5, lNr: 44 }, 'io'],
      [2.8, { hipX: 2, hipY: 6, hip: 1, spine: 0, chest: -2, aN: 40, eN: 0.76, w: 16, aF: 90, eF: 0.58, hF: -30, bF: 0, handF: 'fist', lNx: -19, lNy: -5, lNr: 14 }, 'io'],
      [3, { ...STANCE, ...BLADE }, 'io'],
    ],
    events: [[0.95, 'fx', 'veyra.kneel'], [1, 'sfx', 'sig.stone']],
  },

  // ── Signatures, Hammer ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // High Noon: up it goes. She does not even look. `wG` slides the hand along the shaft and far beyond its end: that is how the hammer flies.
  'hammer.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...HAMMER, wG: 0, face: 'effort' }],
      [0.16, { hipX: -4, hipY: 0, hip: -4, spine: -3, chest: -7, head: 4, twist: -0.6, aN: 6, eN: 0.64, w: -126 }, 'io'],
      [0.34, { hipX: 2, hipY: 6, hip: 8, spine: 8, chest: 4, neck: 0, head: -12, twist: -0.4, aN: -6, eN: 0.84, w: -36 }, 'lin'],
      // Down into the knees, the head of the hammer on the floor, the eyes already up there.
      [0.56, { hipX: -4, hipY: 23, hip: 20, spine: 15, chest: 8, neck: -8, head: -42, twist: -0.5, hipTwist: -0.2, aN: 26.1, eN: 0.586, w: 20, lNx: -25, lNy: 0, lNr: 12, lFx: 22, lFy: 0, lFr: 0 }, 'out'],
      [0.62, { hipY: 24, aN: 23.8, eN: 0.58 }, 'io'],
      [0.9, { hipX: -6, hipY: 25.4, hip: 22, aN: 15.6, eN: 0.608, w: 20, lNr: 20 }, 'io'],
      [1, { hipX: 2, hipY: 15, hip: 10, spine: 6, chest: 0, neck: -4, head: -24, twist: -0.2, hipTwist: 0.2, aN: 30, eN: 0.96, w: 8, wO: 1, lNr: 34 }, 'in'],
      [1.1, { hipX: 5, hipY: 4, hip: 1, spine: -2, chest: -5, head: -12, twist: 0, aN: -22, eN: 1.04, w: -36, wO: 0.7 }, 'lin'],
      [1.2, { hipX: 4, hipY: -4, hip: -5, spine: -6, chest: -10, neck: -2, head: -4, twist: -0.3, aN: -78, eN: 1.05, w: -90, wG: 0, wO: 0, aF: -50, eF: 1, lNx: -20, lNr: 54, lFx: 20, lFr: 34, handN: 'open', handF: 'open', sy: 1.05, sx: 0.95 }, 'out'],
      // It leaves the hand. From here on `wG` carries the hammer: the values make it rise and fall on its own while the hand goes about its business.
      [1.22, { wG: 0 }, 'lin'], [1.29, { wG: -31 }, 'lin'], [1.36, { wG: -66 }, 'lin'], [1.43, { wG: -106 }, 'lin'], [1.5, { wG: -141 }, 'lin'],
      [1.5, { hipX: 0, hipY: 0.4, hip: -4, spine: -3, chest: -6, neck: 0, head: 1, twist: -0.56, hipTwist: -0.34, aF: 40, eF: 0.7, lNx: -17, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 0, sy: 1, sx: 1 }, 'io'],
      // Waiting is beneath her: a fist on the hip, a glance at whoever is watching ...
      [1.58, { wG: -162 }, 'lin'], [1.66, { wG: -165 }, 'lin'], [1.74, { wG: -167 }, 'lin'],
      [1.74, { hipY: 1.8, chest: -4, head: 1, headTurn: -1, aN: 97, eN: 0.68, hN: 30, handN: 'fist', aF: 8, eF: 0.66, hF: 50, handF: 'relaxed', face: 'neutral' }, 'io'],
      [1.84, { wG: -167 }, 'lin'], [1.94, { wG: -164 }, 'lin'], [2.04, { wG: -160 }, 'lin'], [2.14, { wG: -150 }, 'lin'],
      [2.16, { hipY: 1.2, chest: -6, head: -1, headTurn: -1, aN: 97, eN: 0.68, hN: 30, w: -90 }, 'io'],
      // ... and the hand goes up in time. It does not need her eyes for that.
      [2.2, { wG: -141 }, 'lin'], [2.26, { wG: -112 }, 'lin'], [2.32, { wG: -49 }, 'lin'], [2.38, { wG: -14 }, 'lin'],
      [2.4, { hipY: 0.4, chest: -7, aN: -86, eN: 1, hN: 0, handN: 'open' }, 'io'],
      [2.42, { wG: -6 }, 'lin'], [2.46, { wG: 0 }, 'lin'],
      [2.46, { w: -90 }], [2.47, { handN: 'grip', headTurn: -0.5, face: 'effort' }, 'hold'],
      [2.56, { hipX: -2, hipY: 8, hip: 0, spine: 2, chest: 1, head: -2, aN: -92, eN: 0.72, w: -98, wO: 0, aF: 60, eF: 0.7, hF: 0, handF: 'grip' }, 'out'],
      [2.76, { hipY: 4, aN: -20, eN: 0.6, w: -122, wO: 0.7, aF: 40, eF: 0.8, headTurn: 0 }, 'io'],
      [3, { ...STANCE, ...HAMMER }, 'io'],
    ],
    events: [[1, 'sfx', 'swing.hammer.heavy'], [1.12, 'fx', 'veyra.toss'], [1.48, 'fx', 'veyra.noon'], [1.5, 'sfx', 'sig.sun'], [2.46, 'sfx', 'catch']],
  },

  // Verdict: the hammer drops off the shoulder and is held out behind her like a sentence that has not been read yet. Then one full turn.
  // Seen from the side a level circle is a line: in front of her the hammer passes low and short (wS), behind her high and short, and only at
  // both ends it is as long as it is. `wZ` puts it behind her for the far half.
  'hammer.ssig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.03 },
    keys: [
      [0, { ...STANCE, ...HAMMER, w: 215, wS: 1, wZ: 1, face: 'effort' }],
      [0.18, { hipX: 4, hipY: 4, hip: 3, spine: 2, chest: 0, head: -2, twist: -0.2, hipTwist: -0.1, aN: 14, eN: 0.62, w: 228, lFx: 20 }, 'io'],
      [0.5, { hipX: -12, hipY: 12, hip: -8, spine: -5, chest: -5, neck: 0, head: 12, twist: -1, hipTwist: -0.7, aN: 174, eN: 0.92, w: 177, lNx: -27, lNy: 0, lNr: 0, lFx: 24, lFy: 0, lFr: -10 }, 'out'],
      [0.55, { hipY: 12.6 }, 'io'],
      [0.82, { hipX: -14, hipY: 14, hip: -9, head: 13, twist: -1, hipTwist: -0.5, aN: 177, w: 182, lNr: 10 }, 'io'],
      // Round it goes ...
      [0.93, { hipX: -2, hipY: 14, hip: 2, spine: 2, chest: 0, head: -4, twist: -0.2, hipTwist: 0.5, aN: 104, eN: 0.4, w: 92, wS: 0.46, lNx: -10, lNy: -8, lNr: 20, lFx: 18, lFr: 0 }, 'in'],
      [1, { hipX: 4, hipY: 13, hip: 6, spine: 4, chest: 2, head: -12, twist: 0.6, hipTwist: 0.8, headTurn: 0, aN: 22, eN: 0.94, w: 20, wS: 1, lNx: 14, lNy: -8, lNr: 0, lFx: 6, lFy: 0 }, 'lin'],
      [1.08, { hipX: 6, twist: 0.95, hipTwist: 0.6, headTurn: 0.8, aN: -4, eN: 0.98, w: -6, lNx: 26, lNy: 0, lFx: 0 }, 'lin'],
      [1.2, { hipX: 4, hipY: 11, hip: 2, spine: 0, chest: 0, head: -4, twist: 0.5, hipTwist: -0.2, headTurn: 1, aN: -52, eN: 0.56, w: -74, wS: 0.56, lNx: 18, lFx: -8 }, 'lin'],
      [1.21, { wZ: -1 }, 'hold'],
      // ... behind her ...
      [1.33, { hipX: -2, hipY: 12, hip: -4, spine: -3, chest: -2, head: 4, twist: -0.7, hipTwist: -0.8, headTurn: 0.2, aN: -150, eN: 0.8, w: -148, wS: 0.86, lNx: 8, lFx: -12, lFy: -8, lFr: 20 }, 'lin'],
      [1.42, { hipX: -4, hipY: 13, hip: -6, twist: -1, hipTwist: -0.4, headTurn: 0, aN: -184, eN: 0.98, w: -182, wS: 1, lNx: 0, lFx: 2, lFy: -10, lFr: 10 }, 'lin'],
      [1.43, { wZ: 1 }, 'hold'],
      [1.58, { hipX: 4, hipY: 15, hip: 3, spine: 3, chest: 1, head: -6, twist: -0.4, hipTwist: 0.5, aN: -256, eN: 0.4, w: -264, wS: 0.46, lNx: -12, lNr: 14, lFx: 30, lFy: -8, lFr: -10 }, 'lin'],
      // ... and into it, with both feet on the ground.
      [1.7, { hipX: 12, hipY: 17, hip: 10, spine: 8, chest: 5, head: -20, twist: 0.6, hipTwist: 0.7, aN: -344, eN: 1.02, w: -340, wS: 1.06, lNx: -24, lNr: 44, lFx: 39, lFy: 0, lFr: 0 }, 'lin'],
      [1.85, { hipX: 14, hipY: 17, twist: 0.9, aN: -362, w: -368, wS: 1, lNx: -32, lNr: 56 }, 'out'],
      [2.06, { hipX: 14, hipY: 16, hip: 8, spine: 6, chest: 3, head: -14, twist: 1, aN: -376, w: -390, lNx: -35, lNr: 58 }, 'out'],
      [2.42, { hipX: 13, hipY: 15, twist: 0.95, aN: -373, w: -384, lNx: -35, lNy: 0, lNr: 54, lFx: 39, lFy: 0 }, 'io'],
      // Over the top and back onto the shoulder.
      [2.64, { hipX: 6, hipY: 8, hip: 0, spine: -1, chest: -4, head: 0, twist: 0.1, hipTwist: 0, aN: -398, eN: 0.84, w: -444, lNx: -28, lNy: -8, lNr: 24, lFx: 36 }, 'io'],
      [2.82, { hipX: 0, hipY: 6, hip: -1, chest: -1, twist: -0.5, aN: -330, eN: 0.5, w: -508, lNx: -16, lNy: 0, lNr: 0, lFx: 24, lFy: -5 }, 'io'],
      [3, { ...STANCE, ...HAMMER, aN: -330, w: -505, wS: 1 }, 'io'],
    ],
    events: [[0.95, 'sfx', 'swing.hammer'], [1.6, 'sfx', 'swing.hammer.heavy'], [0.96, 'fx', 'veyra.turn'], [1.66, 'fx', 'veyra.verdict']],
  },

  // Gavel: lifted with one hand, straight up, as if it weighed nothing. One knock.
  'hammer.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...HAMMER, face: 'effort' }],
      [0.18, { hipX: 2, hipY: 7, hip: 6, spine: 5, chest: 4, head: -8, twist: -0.36, aN: 44, eN: 0.48, w: -150 }, 'io'],
      [0.28, { wO: 1, wG: 0 }], [0.4, { wO: 0, aF: 80, eF: 0.6, hF: -20, bF: 0, handF: 'fist' }, 'io'],
      [0.54, { hipX: -2, hipY: -0.6, hip: -5, spine: -4, chest: -7, neck: 0, head: 4, twist: -0.62, hipTwist: -0.4, aN: -102, eN: 1.02, w: -93, wG: 8, aF: 103, eF: 0.62, hF: -50, bF: -1, lNx: -15, lNr: 0, lFx: 16, lFy: 0 }, 'back'],
      [0.66, { hipY: 0 }, 'io'],
      [0.86, { hipX: -5, hipY: 1, hip: -8, chest: -9, head: 8, twist: -0.72, aN: -107, w: -104, lFx: 17, lFy: -10, lFr: 10 }, 'io'],
      [1, { hipX: 8, hipY: 12, hip: 12, spine: 8, chest: 3, head: -18, twist: 0, hipTwist: 0.35, aN: -38, eN: 1.04, w: -62, aF: 140, eF: 0.8, hF: 0, bF: 1, lNx: -20, lNr: 30, lFx: 34, lFy: -4, lFr: -6, handF: 'open' }, 'in'],
      // The sentence falls: one line from the far hand through both shoulders to the head of the hammer.
      [1.08, { hipX: 4, hipY: 19, hip: 18, spine: 13, chest: 7, neck: 0, head: -28, twist: 0.7, hipTwist: 0.45, aN: 14, eN: 0.96, w: 16, aF: 186, eF: 1, lNx: -36, lNy: 0, lNr: 56, lFx: 34, lFy: 0, lFr: 0 }, 'lin'],
      [1.2, { hipY: 21, aN: 8, w: 11 }, 'out'], [1.34, { hipY: 20, aN: 13.3, eN: 0.966, w: 16 }, 'in'],
      [2, { hipX: 4, hipY: 19.4, hip: 18, aN: 14, eN: 0.97, w: 16, aF: 182 }, 'io'],
      [2.26, { hipX: 4, hipY: 18.8, twist: 0.68, aN: 15, eN: 0.975, w: 16, wG: 8, lNx: -36, lNy: 0, lNr: 52, lFx: 34, lFy: 0 }, 'io'],
      // Court is adjourned.
      [2.5, { hipX: 6, hipY: 12, hip: 8, spine: 5, chest: 1, head: -10, twist: -0.1, hipTwist: 0, aN: 20, eN: 0.92, w: 6, wG: 4, wO: 0.5, aF: 60, eF: 0.8, lNx: -26, lNy: -7, lNr: 20, handF: 'grip' }, 'io'],
      [2.74, { hipX: -2, hipY: 2, hip: -5, spine: -4, chest: -5, head: 5, twist: -0.6, aN: -34, eN: 0.76, w: -84, wG: 0, wO: 1, aF: 40, lNx: -17, lNy: 0, lNr: 0, lFx: 27, lFy: -6 }, 'io'],
      [2.9, { hipY: 5, hip: -2, spine: 0, chest: -1, head: 1, aN: 32, eN: 0.5, w: -149, lFx: 17, lFy: 0 }, 'in'],
      [3, { ...STANCE, ...HAMMER }, 'out'],
    ],
    events: [[1, 'sfx', 'swing.hammer.heavy'], [1.06, 'fx', 'veyra.gavel'], [1.08, 'sfx', 'sig.stone']],
  },

  // ── Being hit hard, and holding on ────────────────────────────────────────────────────────────────────────────────────────────────────────

  tumble: TUMBLE,
  hurtHeavy: HURT_HEAVY,
  wallCling: WALL,
  ko: KO,
  'blade.tumble': dress(TUMBLE, { 0: { aN: 26, eN: 0.86, hN: 0, w: -62, handN: 'grip' }, 18: { aN: 20, eN: 0.8, w: -70 } }),
  'blade.hurtHeavy': dress(HURT_HEAVY, { 0: { aN: 96, eN: 0.72, hN: 0, w: 132, handN: 'grip' }, 6: { aN: 112, eN: 0.8, w: 164 }, 14: { aN: 108, eN: 0.78, w: 156 }, 19: { aN: 60, eN: 0.7, hN: 0, w: 20 }, 26: { aN: 34, eN: 0.74, hN: 0, w: -56, handN: 'grip' } }),
  'blade.wallCling': dress(WALL, { 0: { aN: 138, eN: 0.92, hN: 0, w: 118, handN: 'grip' }, 40: { aN: 134, w: 112 }, 62: { aN: 141, w: 122 } }),
  'blade.ko': dress(KO, { 0: { w: 254, handN: 'grip' }, 13: { w: 248 } }),
  // The hammer stays on the shoulder where it belongs, and where it cannot stay it is dragged.
  'hammer.tumble': dress(TUMBLE, { 0: { aN: 34, eN: 0.54, hN: 0, w: -148, handN: 'grip' }, 18: { aN: 28, eN: 0.52, w: -154 } }),
  'hammer.hurtHeavy': dress(HURT_HEAVY, {
    0: { aN: 70, eN: 0.7, hN: 0, w: -186, wO: 1, handN: 'grip', handF: 'grip' }, 6: { aN: 84, eN: 0.74, w: -200 }, 14: { aN: 80, w: -196 }, 19: { aN: 42, eN: 0.56, hN: 0, w: -162, handF: 'grip' }, 26: { aN: 60, eN: 0.64, hN: 0, w: -188, wO: 1, handN: 'grip' },
  }),
  'hammer.wallCling': dress(WALL, { 0: { aN: 124, eN: 0.92, hN: 0, w: 98, handN: 'grip' }, 40: { aN: 119, w: 92 }, 62: { aN: 128, w: 104 } }),
  'hammer.ko': dress(KO, { 0: { w: 250, handN: 'grip' }, 13: { w: 243 } }),
};
