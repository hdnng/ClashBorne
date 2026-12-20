// Brannoc's own clips. He weighs as much as his workshop: slow to start, slower to stop, and everything he does ends in his knees.
// Beard, apron and sausages swing by themselves. The fire in his chest listens to `glow`: 0 burns, 1 roars, -1 is out. With the hammer the same channel
// lights the crack in her cheek, so that Marta breathes with him. Moods add their share, see `Heart` in src/render/skins/brannoc.js. Owner: D.

import common from './common.js';
import fists from './fists.js';
import hammer from './hammer.js';

export const body = { scale: 1.08, leg: 0.74, torso: 1.34, arm: 1.16, shoulder: 1.7, hip: 1.55, head: 0.55, neck: 0.2, foot: 1.3, hand: 1.6 };
/** For the shared walk: flat steps, wide apart, the whole trunk rolling over them. */
export const style = { stride: 1, lift: 0.72, bounce: 0.85, lean: 1.15, arms: 1, width: 1.2, twist: 1.25 };

/**
 * Things he holds or sits on in his gestures, drawn by the skin while `wS` (stretch of the weapon) has exactly this value. Nobody can see a fifth of a
 * percent on a weapon. Key it with the ease 'hold', so that it switches instead of sliding. Near and far hand lie on different sides of 1: when a
 * gesture is interrupted, the value fades back to 1 and must not pass a prop of the other hand. `seat` is Marta herself as a stool: squeezed to nothing
 * in his hand, she stands under him instead.
 */
export const PROPS = Object.freeze({ raw: 0.998, done: 0.997, bitten: 0.996, rawF: 1.002, doneF: 1.003, bittenF: 1.004, seat: 0.0005 });

// ── Standing ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Square to the viewer, feet wide, the arms hanging where gravity wants them, elbows out. The fists are heavier than most people's heads. */
const LEGS = { lNx: -22, lNy: 0, lNr: 0, lFx: 19, lFy: 0, lFr: 0 };
const TRUNK = { hipX: -2, hipY: 7, hip: 0, spine: 4, chest: 1, neck: 4, head: -7, twist: -0.6, hipTwist: -0.4 };
const ARMS = { aN: 127, eN: 0.88, hN: -22, bN: 1, aF: 55, eF: 0.85, hF: 8, bF: -1, handN: 'fist', handF: 'fist' };
const STANCE = { ...TRUNK, ...LEGS, ...ARMS };

/**
 * One breath of 96 ticks. The chest fills like a pair of bellows and the fire behind the grate catches the air; then everything sinks, and the arms
 * arrive last (see `lag`). `w` is where his weight is, -1 back foot .. 1 front foot, `deep` how much air he takes.
 */
const breath = (t, w, deep = 1) => [
  [t, { hipX: -1 + w * 3.4, hipY: 8.6 + 0.5 * deep, hip: 1.5 + w * 1.2, spine: 6, chest: 4, neck: 5, head: -9, twist: -0.57 + w * 0.05, hipTwist: -0.4 - w * 0.06, sx: 1, sy: 1, glow: -0.16, aN: 123, eN: 0.86, aF: 60, eF: 0.83 }],
  [t + 44, { hipX: -1 + w * 4.2, hipY: 5, hip: -0.5 + w, spine: 1.5, chest: -4 - 2 * deep, neck: 2, head: -3, twist: -0.63 + w * 0.05, hipTwist: -0.38 - w * 0.06, sx: 1.012, sy: 1.012, glow: 0.3 * deep, aN: 131, eN: 0.9, aF: 50, eF: 0.87 }],
  [t + 56, { hipY: 5.2, chest: -3.4 - 2 * deep, glow: 0.2 * deep }],
];
const BREATHS = [[0, -1, 1], [96, -0.3, 0.8], [192, 0.9, 1.1], [288, 0.5, 0.9]];

// Four breaths, then the fifth goes down the wrong way: a hiccup, a small explosion in his chest, two pats to make sure that everything is still in
// there, and he has to laugh.
const IDLE = {
  kind: 'loop', frames: 552, breath: 0, lag: { neck: 3, head: 5, armN: 6, armF: 9 },
  keys: [
    [0, { ...STANCE, fZ: 0, face: 'neutral' }],
    ...BREATHS.flatMap(b => breath(...b)),
    [384, { hipX: -1, hipY: 9, hip: 1, spine: 6, chest: 5, head: -9, twist: -0.56, glow: -0.1, aN: 123, aF: 60 }],
    [420, { hipX: -2, hipY: 3.6, hip: -2, spine: -1, chest: -9, neck: 0, head: 4, twist: -0.66, sx: 1.02, sy: 1.02, glow: 0.5, aN: 133, eN: 0.9, aF: 47 }],
    [431, { hipY: 3, chest: -10, head: 7, glow: 0.4 }, 'io'],
    [435, { hipX: -4, hipY: 0.5, hip: -5, spine: -5, chest: -11, neck: -6, head: -8, sx: 0.97, sy: 1.04, glow: 1.5, aN: 146, eN: 0.96, hN: -40, aF: 34, eF: 0.95, hF: 30, lNr: 8, lFr: 12, face: 'hurt', handN: 'open', handF: 'open' }, 'snap'],
    [436, { fZ: 1 }, 'hold'],
    [443, { hipX: -2, hipY: 10, hip: 3, spine: 9, chest: 8, neck: 6, head: 2, sx: 1.01, sy: 0.99, glow: -0.3, aN: 128, eN: 0.88, hN: -24, aF: 74, eF: 0.74, hF: 10, lNr: 0, lFr: 0 }, 'io'],
    // Is it still burning?
    [458, { hipX: -4, hipY: 7, hip: -4, spine: 5, chest: 6, neck: 6, head: 8, twist: -0.6, glow: 0, aF: 106, eF: 0.62, hF: 24, face: 'neutral', handN: 'relaxed' }, 'io'],
    [466, { aF: 110, eF: 0.56, hipY: 8.6, glow: 0.25 }, 'in'], [471, { aF: 102, eF: 0.63, hipY: 7.6, glow: 0.05 }, 'out'], [477, { aF: 110, eF: 0.56, hipY: 8.8, glow: 0.3 }, 'in'], [483, { aF: 100, eF: 0.66 }, 'out'],
    // It is. Ha!
    [490, { hipX: -3, hipY: 5, hip: -4, spine: -2, chest: -6, neck: 0, head: 3, twist: -0.64, glow: 0.35, aN: 130, hN: -22, aF: 84, eF: 0.72, hF: 10, face: 'happy', handN: 'fist' }, 'io'],
    ...[0, 1, 2, 3].flatMap(i => [[495 + i * 9, { hipY: 9 - i * 0.3, spine: 3, chest: 0, head: -1, glow: 0.05 }, 'in'], [499 + i * 9, { hipY: 5.6 + i * 0.4, spine: -1, chest: -5, head: 3, glow: 0.4 - i * 0.07 }, 'out']]),
    [500, { aF: 78, eF: 0.74 }, 'io'], [520, { fZ: 0, handF: 'fist' }, 'hold'],
    [540, { ...STANCE, fZ: 0, hipX: -3, hipY: 8, glow: -0.05, face: 'neutral' }, 'io'],
  ].sort((a, b) => a[0] - b[0]),
  events: [[435, 'fx', 'brannoc.hiccup']],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const NEAR = /^(a|e|h|b)N$|^handN$/, ARM = /^(a|e|h|b)[NF]$|^hand[NF]$|^fZ$/;
/** The same clip with other arms: whatever its keys say about the channels in `drop` is gone, the keys in `arms` come instead. */
const rearm = (clip, drop, arms, more = {}) => ({ ...clip, ...more, keys: [...clip.keys.map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => !drop.test(k))), ...ease]), ...arms].sort((a, b) => a[0] - b[0]) });
/** The near arm with Marta on the shoulder, as 'hammer.hold' carries her, and both arms with the gauntlets. */
const MARTA = { aN: 102, eN: 0.42, hN: 0, bN: 1, w: -115, handN: 'grip' }, GAUNTLETS = { aN: 116, eN: 0.74, hN: -18, bN: 1, aF: 54, eF: 0.74, hF: 0, bF: -1 };

// Dinner. One off the string at his belt, once over the fire, and away with it. 116 ticks.
const TAUNT = {
  kind: 'once', frames: 116, look: 0, hold: 0, lag: { head: 2 },
  keys: [
    [0, { ...STANCE, wS: 1, fZ: 0, glow: 0, face: 'neutral' }],
    [9, { hipX: -4, hipY: 11, hip: 1, spine: 8, chest: 5, neck: 4, head: 2, twist: -0.66, aN: 104, eN: 0.9, hN: 0, handN: 'open' }, 'io'],       // at the string on his belt
    [13, { hipY: 11.6, aN: 102 }, 'io'],
    [14, { wS: PROPS.raw, handN: 'grip' }, 'hold'],
    [26, { hipX: -3, hipY: 5, hip: -3, spine: 2, chest: -1, neck: 4, head: 2, twist: -0.62, aN: 112, eN: 0.5, hN: -34, glow: 0.3, face: 'happy' }, 'back'],
    [36, { hipY: 7.4, spine: 6, chest: 3, neck: 6, head: 6, aN: 106, eN: 0.52, hN: -22, glow: 1.1 }, 'io'],                                       // over the fire
    [44, { hipY: 6.4, aN: 110, hN: -32, glow: 0.9 }, 'io'],
    [45, { wS: PROPS.done }, 'hold'],
    [53, { hipY: 7.4, aN: 105, hN: -20, head: 8, glow: 1.2 }, 'io'],
    [62, { hipX: -4, hipY: 4, hip: -5, spine: -3, chest: -5, neck: -4, head: -4, aN: 90, eN: 0.2, hN: -38, glow: 0.2 }, 'io'],                     // mouth open ...
    [67, { hipX: -1, hipY: 9, hip: 2, spine: 8, chest: 7, neck: 8, head: 10, aN: 88, eN: 0.22, hN: -32, face: 'effort' }, 'in'],                  // ... and shut
    [68, { wS: PROPS.bitten }, 'hold'],
    [73, { hipY: 5, spine: 1, chest: -2, neck: 0, head: 0, aN: 104, eN: 0.42, hN: -18 }, 'out'],
    [75, { face: 'neutral' }],
    ...[0, 1, 2].flatMap(i => [[78 + i * 6, { hipY: 7, head: 6, chest: 0 }, 'io'], [81 + i * 6, { hipY: 6, head: -2, chest: -2 }, 'io']]),       // chewing
    [98, { hipX: -4, hipY: 3.4, hip: -5, spine: -4, chest: -7, neck: -2, head: 4, aN: 152, eN: 0.8, hN: 0, aF: 48, glow: 0.7, face: 'happy' }, 'back'], // magnificent
    [104, { hipY: 4, aN: 148 }, 'io'],
    [109, { aN: 126, eN: 0.8 }, 'io'], [110, { wS: 1, handN: 'fist' }, 'hold'],
    [116, { ...STANCE, glow: 0, face: 'neutral' }, 'io'],
  ],
  events: [[14, 'sfx', 'pickup'], [36, 'sfx', 'sig.fire'], [40, 'fx', { name: 'brannoc.sizzle', at: 'chest' }], [67, 'sfx', 'drop'], [98, 'fx', 'brannoc.hiccup']],
};

// Nothing beats a good joke, and nothing beats Marta as a seat. He laughs until sparks fly out of his beard, gets his breath back, and starts again.
const ha = t => [[t, { hipY: -20.5, hip: -5, spine: 2, chest: 0, head: 2, glow: 0.2, aF: 82, eF: 0.8, hF: 26 }, 'in'], [t + 4, { hipY: -23.5, hip: -9, spine: -4, chest: -8, head: 8, glow: 1, aF: 52, eF: 0.78, hF: 4 }, 'out']];
const VICTORY = {
  kind: 'loop', frames: 104, look: 0, hold: 0, breath: 0, lag: { head: 2, armN: 3 },
  keys: [
    [0, { wS: PROPS.seat, w: 34, wO: 0, fZ: 1, hipX: -6, hipY: -22, hip: -8, spine: -2, chest: -5, neck: -2, head: 5, twist: -0.62, hipTwist: -0.5, aN: 124, eN: 0.9, hN: -30, bN: 1, aF: 62, eF: 0.78, hF: 10, bF: -1, handN: 'relaxed', handF: 'open',
      gN: 64, xN: 0.82, lNr: 4, gF: 40, xF: 0.86, lFr: 2, glow: 0.4, face: 'happy' }],
    ...[8, 17, 26, 35, 44].flatMap(ha),
    [12, { gN: 50, gF: 54 }], [30, { gN: 74, gF: 32 }], [48, { gN: 48, gF: 52 }],
    // Oh, my sides.
    [66, { hipX: -4, hipY: -20, hip: -2, spine: 10, chest: 8, neck: 4, head: 4, glow: -0.1, aF: 86, eF: 0.78, gN: 64, gF: 42 }, 'io'],
    [88, { hipX: -8, hipY: -23, hip: -12, spine: -6, chest: -10, neck: -4, head: 10, glow: 0.5, aF: 58, eF: 0.78, gN: 58, gF: 36 }, 'io'],
  ].sort((a, b) => a[0] - b[0]),
  events: [[0, 'fx', { name: 'brannoc.seat' }], ...[12, 21, 30, 39, 48].map(t => [t, 'fx', { name: 'brannoc.beardspark', at: 'head' }])],
};

// Down on one knee, one fist on the floor, and the fire is nearly out. He bends over it and blows; it glows, he hopes, it dies. A long sigh of smoke.
const DEFEAT = {
  kind: 'loop', frames: 150, look: 0, hold: 0, blend: 10, breath: 0, lag: { head: 4, armN: 3, armF: 4 },
  keys: [
    [0, { wO: 0, hipX: -2, hipY: 21, hip: 4, spine: 13, chest: 9, neck: 5, head: -2, twist: -0.56, hipTwist: -0.3, aN: 112, eN: 0.9, hN: -10, bN: 1, aF: 84, eF: 0.62, hF: 24, bF: -1, lNx: -32, lNy: 0, lNr: 62, lFx: 24, lFy: 0, lFr: 0, glow: -0.62, face: 'hurt', handN: 'fist', handF: 'relaxed' }],
    [30, { hipY: 20, spine: 6, chest: -2, neck: 1, head: -6, glow: -0.6 }, 'io'],        // breath in
    [42, { hipY: 21.6, spine: 16, chest: 13, neck: 7, head: 2, aF: 90 }, 'in'],            // and blow
    [52, { hipY: 22, spine: 17, chest: 14, glow: 0.1 }, 'out'],
    [66, { hipY: 20.6, spine: 11, chest: 6, neck: 3, head: -8, glow: 0.25, aF: 82, face: 'neutral' }, 'io'],
    [84, { hipY: 20, spine: 10, chest: 4, head: -9, glow: -0.1 }, 'io'],
    [88, { glow: -0.7, face: 'hurt' }, 'in'],
    [104, { hipY: 22.4, spine: 18, chest: 14, neck: 8, head: 4, aF: 88 }, 'io'],
    [128, { hipY: 21.6, spine: 15, chest: 11, head: 2 }, 'io'],
  ],
  events: [[44, 'fx', { name: 'brannoc.puff', at: 'chest' }], [96, 'fx', { name: 'brannoc.sigh', at: 'chest' }]],
};

// The forge is cold. One knock on the door: nothing. A bigger one, and everything catches at once, beard included.
const INTRO = {
  kind: 'once', frames: 112, look: 0, hold: 0, blend: 1, breath: 0, lag: { head: 1.5, armN: 2 },
  keys: [
    [0, { ...STANCE, hipY: 10, hip: 3, spine: 12, chest: 10, neck: 8, head: 8, twist: -0.56, aN: 112, eN: 0.92, aF: 68, eF: 0.9, glow: -1, fZ: 0, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
    [14, { hipY: 9, spine: 10, chest: 8, head: 8 }, 'io'],
    [24, { hipX: -3, hipY: 5, hip: -2, spine: 1, chest: -2, neck: 2, head: 2, aF: 10, eF: 0.72, hF: -30, handF: 'fist', handN: 'fist' }, 'io'],
    [25, { fZ: 1 }, 'hold'],
    [30, { hipX: -4, hipY: 9, hip: 1, spine: 6, chest: 4, neck: 6, head: 8, aF: 106, eF: 0.5, hF: 30 }, 'in'],                                                      // knock
    [31, { glow: -0.6 }, 'snap'], [40, { glow: -1 }, 'io'],
    [33, { hipY: 10, aF: 104, eF: 0.54 }, 'out'],
    [44, { hipX: -2, hipY: 8, hip: 0, spine: 8, chest: 8, neck: 8, head: 9, aF: 84, eF: 0.62 }, 'io'],                                                              // hm
    [56, { hipX: -6, hipY: 3, hip: -8, spine: -5, chest: -9, neck: -2, head: 12, twist: -0.8, aF: -24, eF: 0.94, hF: -20, aN: 136, eN: 0.94, face: 'effort' }, 'io'],  // now then
    [62, { hipX: -2, hipY: 11, hip: 4, spine: 8, chest: 7, neck: 4, head: 2, twist: -0.6, aF: 108, eF: 0.48, hF: 34 }, 'in'],
    [63, { glow: -0.9 }, 'hold'],
    [67, { hipX: -7, hipY: 0, hip: -8, spine: -9, chest: -14, neck: -6, head: 4, sx: 1.04, sy: 1.03, aN: 188, eN: 1, hN: -10, aF: -14, eF: 1, hF: -10, glow: 1.9, lNr: 4, lFr: 10, face: 'happy', handN: 'open', handF: 'open' }, 'snap'],
    [68, { fZ: 0 }, 'hold'],
    [84, { hipX: -6, hipY: 2.4, hip: -7, spine: -6, chest: -10, head: 6, sx: 1.01, sy: 1.01, aN: 182, aF: -8, glow: 1, lNr: 0, lFr: 0 }, 'io'],
    [98, { hipX: -1, hipY: 9, hip: 2, spine: 6, chest: 3, neck: 4, head: -6, sx: 1, sy: 1, aN: 130, eN: 0.88, aF: 52, eF: 0.84, glow: 0.2, handN: 'fist', handF: 'fist' }, 'io'],
    [112, { ...STANCE, glow: 0, face: 'neutral' }, 'io'],
  ].sort((a, b) => a[0] - b[0]),
  events: [[30, 'sfx', 'hit.hammer.1'], [30, 'fx', { name: 'brannoc.knock', at: 'chest' }], [62, 'sfx', 'hit.hammer.2'], [64, 'sfx', 'sig.fire'], [64, 'fx', { name: 'brannoc.ignite', at: 'chest' }]],
};

/**
 * The basic moves share the hitboxes of a standard body, and his shoulders and arms are a good deal longer than that. Where a strike would be drawn too far
 * ahead of what it hits, he keeps the elbows a little bent.
 */
const short = (clip, k) => ({ ...clip, keys: clip.keys.map(([t, v, ...ease]) => [t, t < 0.9 || t > 2.5 ? v : { ...v, ...(v.eN > 0.8 && { eN: v.eN * k }), ...(v.eF > 0.8 && { eF: v.eF * k }) }, ...ease]) });

// ── Being hit ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A blow has to travel through a lot of Brannoc before it arrives anywhere. The head knows first, the belly last, and the fire ducks.
const HURT_LIGHT = {
  kind: 'once', frames: 18, blend: 1, look: 0,
  keys: [
    [0, { hipX: -4, hipY: 8, hip: -3, spine: -5, chest: -7, neck: -10, head: -13, twist: -0.72, hipTwist: -0.3, aN: 110, eN: 0.92, hN: 10, aF: 34, eF: 0.92, hF: -10, lNx: -22, lNr: 0, lFx: 19, lFr: -8, glow: -0.3, face: 'hurt', handN: 'open', handF: 'open' }],
    [5, { hipX: -10, hipY: 13, hip: -8, spine: -6, chest: -5, neck: 2, head: 7, twist: -0.66, aN: 132, eN: 0.96, aF: 22, eF: 0.94, lNx: -27, lFx: 13, lFr: -14 }, 'out'],
    [18, { ...STANCE, hipY: 8, glow: -0.1, handN: 'fist', handF: 'fist' }, 'io'],
  ],
};
const HURT_HEAVY = {
  kind: 'once', frames: 26, blend: 1, look: 0,
  keys: [
    [0, { hipX: -6, hipY: 6, hip: -8, spine: -9, chest: -9, neck: -13, head: -16, twist: -0.75, hipTwist: -0.35, aN: 92, eN: 0.96, aF: 14, eF: 0.96, gN: 98, xN: 0.94, lNr: 4, gF: 64, xF: 0.94, lFr: -4, glow: -0.4, face: 'hurt', handN: 'open', handF: 'open' }],
    [6, { hipX: -8, hip: -20, spine: -11, chest: -7, neck: 0, head: 8, aN: 64, eN: 0.96, aF: 2, eF: 0.96, gN: 72, xN: 0.86, lNr: 4, gF: 42, xF: 0.9, lFr: 4 }, 'out'],
    [15, { hip: -17, spine: -8, chest: -3, neck: 4, head: 12, aN: 80, eN: 0.92, aF: 10, eF: 0.92, gN: 78, xN: 0.8, gF: 48, xF: 0.84 }, 'io'],
    [26, { hipX: -4, hipY: 4, hip: -5, spine: -2, chest: 1, neck: 3, head: 3, twist: -0.56, aN: 170, eN: 0.88, aF: -8, eF: 0.88, gN: 104, xN: 0.82, gF: 62, xF: 0.78, glow: -0.2 }, 'io'],
  ],
};

// ── The six pictures everybody should learn to run away from: where his signatures wait while the button is down ─────────────────────────────

/** Bellows Burst: bent over the furnace, one palm on the door, the other hand on Marta, who stands on her head beside him. */
const SHUT = { hipX: 2, hipY: 22, hip: 12, spine: 14, chest: 10, neck: 5, head: -18, twist: -0.56, hipTwist: -0.3, aN: 168, eN: 0.965, w: -270, wG: 26, aF: 134, eF: 0.35, hF: -3, bF: -1, sx: 1, sy: 1, lNx: -24, lNr: 0, lFx: 22, lFr: 0, glow: -0.4, bN: 1 };
/** Anvil Express: a bull with a hammer for a tail. */
const BULL = { hipX: -11, hipY: 20, hip: 18, spine: 14, chest: 8, neck: 2, head: -32, twist: -0.9, hipTwist: -0.5, aN: 172, eN: 0.98, w: -212, aF: 22, eF: 0.5, hF: -70, bF: 1, lNx: -40, lNy: 0, lNr: 34, lFx: 16, lFy: 0, lFr: 0, glow: 0.4 };
/** Quench: Marta as a barbell. `wP` moves the second hand all the way to her head. */
const PRESSED = { hipX: -2, hipY: 0, hip: -3, spine: -4, chest: -9, neck: -4, head: 8, twist: -0.7, hipTwist: -0.46, aN: -92, eN: 1.05, w: -3, wG: -20, wP: 58, wO: 1, aF: -78, eF: 1.05, lNx: -26, lNr: 4, lFx: 24, lFr: 6, glow: 0.7 };
/** Rivet Rain: coiled, elbows low, both fists pointing at the ceiling, and so are his eyes. */
const COILED = { hipX: 0, hipY: 25, hip: 6, spine: 10, chest: 4, neck: -4, head: -30, twist: -0.66, hipTwist: -0.3, aN: 186, eN: 0.5, hN: 28, bN: -1, aF: -6, eF: 0.5, hF: -28, bF: 1, lNx: -29, lFx: 27, glow: 0.5 };
/** Piston Line: an archer without a bow. He aims along the far arm, the near fist waits at his ribs. */
const LOADED = { hipX: -13, hipY: 13, hip: -10, spine: -5, chest: -4, neck: 0, head: 14, twist: -1, hipTwist: -0.6, aN: 124.5, eN: 0.34, hN: -50, bN: 1, aF: -3, eF: 0.98, hF: 0, bF: 1, wG: 0, lNx: -30, lNy: 0, lNr: 0, lFx: 28, lFy: 0, lFr: -14, glow: 0.6 };
/** ... and the long arm. Everything stands still while the gauntlet is out, so that its line stays level. */
const SHOT = { hipX: 13, hipY: 17, hip: 13, spine: 9, chest: 5, neck: 0, head: -24, twist: 0.9, hipTwist: 0.6, aN: 0, eN: 1.05, hN: 8, aF: 150, eF: 0.8, lNx: -30, lNy: 0, lNr: 54, lFx: 33, lFy: 0, lFr: 0 };
/** Tremor Clap: a bear on its hind legs. */
const BEAR = { hipX: -3, hipY: 1, hip: -5, spine: -5, chest: -12, neck: -4, head: 8, twist: -0.76, hipTwist: -0.5, aN: 236, eN: 1, hN: 0, aF: -56, eF: 1, hF: 0, bF: -1, lNx: -22, lNr: 10, lFx: 20, lFr: 14, glow: 0.8 };

// ── Being hit hard, and holding on ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// An anvil does not flail. Arms out, legs out, and around he goes like a millstone. Only the fire in him sputters: every time it wants to catch, it
// is upside down again.
const TUMBLE = {
  kind: 'loop', frames: 54, blend: 1, look: 0, lag: { head: 3, armF: 4, armN: 2 },
  keys: [
    [0, { wO: 0, fZ: 0, hipX: 0, hipY: 2, hip: -4, spine: 2, chest: 0, neck: 0, head: -4, twist: -0.8, hipTwist: -0.6, aN: 190, eN: 1.02, hN: 0, bN: 1, aF: -10, eF: 1.02, hF: 0, bF: -1, gN: 128, xN: 0.94, lNr: 4, gF: 52, xF: 0.94, lFr: -4, glow: -0.6, face: 'hurt', handN: 'fist', handF: 'fist' }],
    [20, { hip: 2, aN: 180, aF: -20, glow: -0.2 }], [26, { glow: 0.7 }], [31, { glow: -0.7, head: 2 }],
    [40, { hip: -6, aN: 194, aF: -4, gN: 124, gF: 56 }],
  ],
};

// He hugs the wall, because that is what he does with everything that holds him. It is slipping through his arms. Again!
const WALL = {
  kind: 'loop', frames: 88, look: 0, hold: 0, breath: 0, lag: { head: 3 },
  keys: [
    [0, { wO: 0, fZ: 0, hipX: -18, hipY: 8, hip: -10, spine: -2, chest: 0, neck: 0, head: 6, headTurn: -0.6, twist: -0.3, hipTwist: -0.3, aN: 36, eN: 0.74, hN: -60, bN: 1, aF: -42, eF: 0.8, hF: -30, bF: -1, lNx: 12, lNy: -8, lNr: -62, lFx: 13, lFy: -30, lFr: -76, glow: -0.2, face: 'effort', handN: 'open', handF: 'open' }],
    [44, { hipY: 18, hip: -16, spine: 2, chest: 4, head: 10, aN: 22, eN: 0.84, aF: -54, eF: 0.92, glow: -0.4 }], [52, { hipY: 20, aN: 19, aF: -57, glow: -0.4 }, 'in'],
    [58, { hipY: 4, hip: -4, spine: -4, chest: -4, head: 2, aN: 42, eN: 0.72, aF: -38, eF: 0.8, glow: 1 }, 'out'], [66, { hipY: 6, glow: 0.4 }],
  ],
};

// Flat on his back with nothing under it. The short legs are the last thing that anybody sees of him.
const KO = {
  kind: 'loop', frames: 30, blend: 1, look: 0, lag: { armN: 2, armF: 3 },
  keys: [
    [0, { wO: 0, fZ: 0, hipX: 4, hipY: 2, hip: -30, spine: -6, chest: -4, neck: 4, head: 18, twist: -0.7, hipTwist: -0.5, aN: 212, eN: 1, hN: 0, bN: 1, aF: -62, eF: 1, hF: 0, bF: -1, gN: 30, xN: 0.9, lNr: 0, gF: -4, xF: 0.94, lFr: 0, glow: -0.9, face: 'ko', handN: 'open', handF: 'open' }],
    [8, { gN: 14, gF: 8 }], [15, { hip: -33, aN: 206, aF: -56, gN: 34, gF: -10 }], [23, { gN: 12, gF: 10 }],
  ],
};

const CLIPS = {
  idle: IDLE,
  // With Marta on his shoulder the near arm is busy. Now and then she has to be put right: a dip in the knees, and she hops back into her place.
  'hammer.idle': rearm(IDLE, NEAR, [
    [0, MARTA], ...BREATHS.flatMap(([t]) => [[t, { aN: 104, eN: 0.41, w: -117 }], [t + 44, { aN: 99, eN: 0.43, w: -112 }]]),
    [160, { aN: 100, eN: 0.44, w: -113 }], [168, { hipY: 12, aN: 96, eN: 0.34, w: -118 }, 'io'], [174, { hipY: 1.5, aN: 92, eN: 0.3, w: -101 }, 'out'], [181, { hipY: 11, aN: 104, eN: 0.42, w: -121 }, 'in'], [188, { hipY: 7.6, w: -114 }, 'out'],
    [384, { aN: 104, w: -117 }], [431, { aN: 98, eN: 0.43, w: -111 }, 'io'], [435, { aN: 92, eN: 0.36, w: -100 }, 'snap'], [443, { aN: 106, eN: 0.42, w: -121 }, 'in'], [452, { w: -114 }, 'out'], [552 - 12, MARTA, 'io'],
  ]),
  // He would rather hear whether they still ring.
  'fists.idle': rearm(IDLE, ARM, [
    [0, { aN: 116, eN: 0.74, hN: -18, bN: 1, aF: 54, eF: 0.74, hF: 0, bF: -1, fZ: 0 }],
    ...BREATHS.flatMap(([t]) => [[t, { aN: 113, eN: 0.73, aF: 57, eF: 0.73 }], [t + 44, { aN: 121, eN: 0.78, aF: 48, eF: 0.78 }]]),
    [384, { aN: 113, aF: 57 }], [420, { aN: 150, eN: 0.86, hN: -10, aF: 24, eF: 0.88, hF: 10 }], [431, { aN: 154, aF: 20, hN: -10, hF: 10 }, 'io'], [432, { fZ: 1 }, 'hold'],
    [436, { aN: 66, eN: 0.36, hN: -16, aF: 116, eF: 0.4, hF: 20 }, 'in'], [441, { aN: 84, eN: 0.5, aF: 98, eF: 0.54 }, 'out'], [456, { aN: 100, eN: 0.6, hN: -20, aF: 80, eF: 0.64, hF: 10 }, 'io'],
    [470, { aN: 112, eN: 0.7, hN: -18, aF: 62, eF: 0.72, hF: 0 }, 'io'], [471, { fZ: 0 }, 'hold'], [540, { aN: 116, eN: 0.74, aF: 54, eF: 0.74, fZ: 0 }, 'io'],
  ], { lag: { neck: 3, head: 5, arms: 3 }, events: [[439, 'sfx', 'hit.fists.1'], [439, 'fx', { name: 'brannoc.clang', at: 'handN' }]] }),

  // ── Carrying ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Marta rides on his shoulder and one hand is enough. The other one is free, and the fire stays in sight.
  'hammer.hold': { kind: 'hold', frames: 96, sway: 0.2, keys: [[0, { aN: 102, eN: 0.42, w: -115, wO: 0, aF: 62, eF: 0.8, hF: 0, handN: 'grip', handF: 'fist' }], [46, { aN: 99, eN: 0.43, w: -112, aF: 58 }]] },
  'hammer.holdRun': { kind: 'hold', keys: [[0, { aN: 90, eN: 0.44, w: -128, wO: 0, aF: 62, eF: 0.66, hF: 0, handN: 'grip', handF: 'fist' }]] },
  'hammer.holdAir': { kind: 'hold', frames: 46, keys: [[0, { aN: 96, eN: 0.6, w: -168, wO: 0, aF: 20, eF: 0.8, hF: 0, handN: 'grip', handF: 'open' }], [23, { aN: 102, w: -162, aF: 14 }]] },
  // Two furnaces hang from his wrists. Nobody has ever seen him put his guard up.
  'fists.hold': { kind: 'hold', frames: 88, sway: 0.5, keys: [[0, { aN: 116, eN: 0.74, hN: -18, aF: 50, eF: 0.72, hF: -14 }], [44, { aN: 110, eN: 0.71, aF: 44, eF: 0.75 }]] },
  'fists.holdRun': { kind: 'hold', keys: [[0, { aN: 92, eN: 0.6, hN: -20, aF: 58, eF: 0.6, hF: -20 }]] },
  'fists.holdAir': { kind: 'hold', frames: 46, keys: [[0, { aN: 150, eN: 0.78, hN: -14, aF: 12, eF: 0.8, hF: -14 }], [23, { aN: 144, aF: 18 }]] },

  // ── Moving ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // A locomotive. Every step is a decision: the sole comes down flat, the whole slab sinks into it and rolls over, and the arms pump it on.
  run: {
    kind: 'gait', speed: 7.63, stride: 206, duty: 0.4, reach: 31,
    leg: [
      [0, { r: -18 }],                          // contact: heel far ahead
      [0.05, { r: 0 }],                         // down: the sole slaps the ground
      [0.22, { r: 3 }],                         // passing
      [0.33, { r: 26 }],
      [0.4, { r: 54 }],                         // up: push off
      [0.48, { x: -46, y: -12, r: 70 }],
      [0.57, { x: -40, y: -20, r: 72 }],
      [0.68, { x: -12, y: -20, r: 44 }],        // passes the standing knee, low
      [0.8, { x: 22, y: -16, r: 4 }],
      [0.92, { x: 40, y: -9, r: -20 }],         // reaches
    ],
    arm: [[0, { a: 142, e: 0.74, h: -6 }], [0.25, { a: 96, e: 0.66, h: -16 }], [0.5, { a: 14, e: 0.66, h: -34 }], [0.75, { a: 70, e: 0.62, h: -20 }]],
    body: [
      [0, { hipX: 0, hipY: 8, hip: 10, spine: 9, chest: 5, neck: 4, head: -20, twist: -0.34, hipTwist: -0.12, sx: 1, sy: 1, face: 'neutral' }],    // contact
      [0.09, { hipX: 1.5, hipY: 14.5, hip: 12, spine: 13, chest: 8, head: -25, sx: 1.015, sy: 0.975 }],  // down
      [0.24, { hipY: 8, spine: 10, chest: 5, head: -20, sx: 1, sy: 1 }],                        // passing
      [0.39, { hipX: 0, hipY: 2, spine: 7, chest: 3, head: -17, sx: 0.995, sy: 1.01 }],         // up
    ],
    sway: { twist: -0.5, hipTwist: 0.4 },
  },

  // Out for a stroll with his belly in front. The weight goes all the way over onto every foot before the next one leaves the ground.
  walk: {
    kind: 'gait', speed: 4.22, stride: 112, duty: 0.62, reach: 29,
    leg: [
      [0, { r: -20 }], [0.07, { r: 0 }], [0.34, { r: 2 }], [0.5, { r: 16 }], [0.62, { r: 40 }],
      [0.7, { x: -27, y: -11, r: 44 }], [0.82, { x: 2, y: -11, r: 14 }], [0.93, { x: 29, y: -8, r: -20 }],
    ],
    arm: [[0, { a: 130, e: 0.86, h: -12 }], [0.25, { a: 102, e: 0.84, h: -16 }], [0.5, { a: 62, e: 0.8, h: -26 }], [0.75, { a: 94, e: 0.84, h: -18 }]],
    body: [
      [0, { hipX: 0, hipY: 7, hip: -2, spine: 4, chest: 1, neck: 4, head: -8, twist: -0.42, hipTwist: -0.2, sx: 1, sy: 1 }],
      [0.09, { hipX: 1, hipY: 11.5, hip: -1, spine: 7, chest: 3, head: -11, sx: 1.01, sy: 0.985 }],
      [0.3, { hipY: 4.5, spine: 3, chest: 0, head: -6, sx: 1, sy: 1 }],
      [0.42, { hipX: 0, hipY: 4, spine: 3, head: -6 }],
    ],
    sway: { twist: -0.3, hipTwist: 0.26, hip: [2.4, 0.18] },
  },

  // Shoulder first, like a door that has come off its hinges. Two steps, and they count.
  dash: {
    kind: 'once', frames: 11, blend: 5, lag: { head: 0.8, armF: 0.6 },
    keys: [
      [0, { hipX: -6, hipY: 17, hip: 14, spine: 14, chest: 9, neck: 2, head: -28, twist: -0.3, hipTwist: 0.3, aN: 118, eN: 0.66, hN: -20, aF: 40, eF: 0.6, lNx: -18, lNy: -1, lNr: 30, lFx: 14, lFy: -7, lFr: 4, glow: 0.4, face: 'effort', handN: 'fist', handF: 'fist' }],
      [4, { hipX: 8, hipY: 14, hip: 28, spine: 15, chest: 8, head: -38, twist: 0.55, hipTwist: -0.3, aN: 74, eN: 0.5, hN: -44, aF: 168, eF: 0.9, lNx: -46, lNy: -3, lNr: 70, lFx: 36, lFy: -12, lFr: -10, glow: 1.1 }, 'io'],
      [6, { hipX: 9, hipY: 17, lNx: -38, lNy: -18, lNr: 70, lFx: 32, lFy: -1, lFr: 0 }, 'lin'],
      [8.5, { hipX: 6, hipY: 13, hip: 24, aN: 62, eN: 0.46, aF: 160, lNx: 10, lNy: -16, lNr: 20, lFx: -20, lFy: -1, lFr: 20 }, 'lin'],
      [11, { hipX: 1, hipY: 12, hip: 13, spine: 11, chest: 7, head: -24, twist: -0.1, hipTwist: 0, aN: 90, eN: 0.64, hN: -20, aF: 80, eF: 0.66, lNx: 32, lNy: 0, lNr: -8, lFx: -40, lFy: -6, lFr: 56, glow: 0.4 }, 'io'],
    ],
  },

  // He brakes on his heels and on the knuckles of one fist, and the rest of him takes a moment to hear about it.
  skid: {
    kind: 'once', frames: 24, linger: true, blend: 6, lag: { armF: 2, head: 1.5 },
    keys: [
      [0, { hipX: -8, hipY: 14, hip: -11, spine: -4, chest: 0, neck: 2, head: 8, twist: -0.75, hipTwist: -0.4, aN: 132, eN: 0.98, hN: 10, aF: -14, eF: 0.9, hF: -24, lNx: -8, lNy: 0, lNr: -14, lFx: 34, lFy: 0, lFr: -30, glow: 0.3, face: 'effort', handN: 'fist', handF: 'open' }],
      [4, { hipX: -13, hipY: 21, hip: -15, spine: -5, chest: 2, head: 11, aN: 128, eN: 1.02, aF: -30, eF: 0.96, lNr: -12, lFr: -20 }, 'out'],
      [9, { hipX: -12, hipY: 20, hip: -13, aN: 126, aF: -24, lNx: -8, lNy: 0, lFx: 34, lFy: 0, lFr: -10 }, 'io'],
      [12, { lNx: -12, lNy: -5 }, 'io'],
      [15, { hipX: 4, hipY: 11, hip: 8, spine: 11, chest: 8, neck: 4, head: -14, twist: -0.5, aN: 112, eN: 0.86, hN: -20, aF: 66, eF: 0.8, hF: 0, lNx: -20, lNy: 0, lNr: 8, lFx: 28, lFy: -5, lFr: 6, handF: 'fist', face: 'neutral' }, 'io'],
      [24, { ...STANCE, glow: 0 }, 'io'],
    ],
  },

  // ── In the air ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Getting this off the ground takes both arms. The short legs are dragged along.
  jumpRise: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 3, spine: -1, chest: -8, neck: -2, head: -2, twist: -0.4, hipTwist: -0.3, aN: 218, eN: 0.94, hN: 10, aF: -50, eF: 0.96, hF: 6, gN: 108, xN: 0.96, lNr: 34, gF: 66, xF: 0.72, lFr: 14, face: 'effort', handN: 'fist', handF: 'fist' }],
      [12, { hipY: 0.8, aN: 222, aF: -46, gN: 110, gF: 69, xF: 0.74 }],
    ],
  },
  // Soles flat, feet wide, arms out: he knows exactly what is coming, and so does the floor.
  fall: {
    kind: 'loop', frames: 20,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: -2, spine: 4, chest: 2, neck: 4, head: 2, twist: -0.56, hipTwist: -0.3, aN: 204, eN: 0.92, hN: -16, aF: -20, eF: 0.94, hF: -24, gN: 112, xN: 0.84, lNr: 6, gF: 64, xF: 0.84, lFr: -4, face: 'neutral', handN: 'open', handF: 'open' }],
      [10, { hipY: 1.2, aN: 196, aF: -12, gN: 109, xN: 0.87, gF: 67, xF: 0.87 }],
    ],
  },
  // A cannonball. Knees up, arms around them, chin on the chest, and may everybody step aside.
  fastFall: {
    kind: 'loop', frames: 12,
    keys: [
      [0, { hipX: 0, hipY: -8, hip: 10, spine: 16, chest: 12, neck: 4, head: -26, twist: -0.3, hipTwist: -0.2, aN: 74, eN: 0.78, hN: -30, aF: 52, eF: 0.72, hF: 10, gN: 34, xN: 0.5, lNr: 10, gF: 20, xF: 0.5, lFr: 6, glow: 0.5, face: 'effort', handN: 'fist', handF: 'fist' }],
      [6, { aN: 76, gN: 36, gF: 22, head: -24 }],
    ],
  },
  // Everything arrives one after the other: soles, knees, belly, beard. The fists go down to the floor and push the rest up again.
  land: {
    kind: 'once', frames: 24, linger: true, blend: 3, lag: { armN: 1, armF: 1.6, head: 1.5 },
    keys: [
      [0, { hipX: 0, hipY: 6, hip: 2, spine: 5, chest: 3, neck: 4, head: -4, twist: -0.54, hipTwist: -0.36, aN: 178, eN: 0.9, hN: 0, aF: 4, eF: 0.9, hF: 0, lNx: -23, lNy: 0, lNr: 0, lFx: 20, lFy: 0, lFr: 0, handN: 'fist', handF: 'fist' }],
      [2, { hipY: 19, hip: 8, spine: 11, chest: 7, head: -16 }, 'lin'],
      [5, { hipX: 1, hipY: 27, hip: 13, spine: 18, chest: 11, neck: 5, head: -28, sx: 1.04, sy: 0.96, aN: 116, eN: 0.86, aF: 62, eF: 0.84, glow: 0.3, face: 'effort' }, 'out'],
      [9, { hipY: 26, hip: 12, spine: 17, head: -26, sx: 1.01, sy: 0.99 }, 'io'],
      [17, { hipX: -2, hipY: 5, hip: 0, spine: 3, chest: -3, neck: 3, head: -4, twist: -0.62, sx: 1, sy: 1, aN: 124, eN: 0.9, aF: 56, eF: 0.86, glow: 0.1, face: 'neutral' }, 'io'],
      [24, { ...STANCE, glow: 0 }, 'io'],
    ],
  },
  // No somersaults. He takes a gulp of air, slams both fists down, and the furnace does the rest.
  airJump: {
    kind: 'once', frames: 26, blend: 3, lag: { head: 1 },
    keys: [
      [0, { hipX: 0, hipY: -6, hip: 8, spine: 10, chest: 6, neck: 2, head: -20, twist: -0.4, hipTwist: -0.2, aN: 214, eN: 0.8, hN: 0, aF: -40, eF: 0.82, hF: 0, gN: 44, xN: 0.52, lNr: 10, gF: 24, xF: 0.5, lFr: 6, sx: 1.05, sy: 0.94, glow: 0.6, face: 'effort', handN: 'fist', handF: 'fist' }],
      [3, { aN: 190, eN: 0.96, aF: -10, eF: 0.96, hip: 12, spine: 14, chest: 10 }, 'io'],
      [7, { hipY: 2, hip: 2, spine: -2, chest: -8, neck: -2, head: -2, aN: 108, eN: 1.02, aF: 72, eF: 1.02, gN: 96, xN: 1, lNr: 10, gF: 80, xF: 1, lFr: 6, sx: 0.95, sy: 1.07, glow: 1.6 }, 'out'],     // both fists down, both legs straight
      [13, { hip: 0, spine: -4, chest: -10, aN: 114, aF: 66, gN: 100, xN: 0.97, gF: 76, sx: 0.99, sy: 1.02, glow: 0.9 }, 'io'],
      [26, { hipY: 0, hip: 3, spine: -1, chest: -8, head: -2, twist: -0.4, aN: 218, eN: 0.94, hN: 10, aF: -50, eF: 0.96, hF: 6, gN: 108, xN: 0.96, lNr: 34, gF: 66, xF: 0.72, lFr: 14, sx: 1, sy: 1, glow: 0.2 }, 'io'],
    ],
    events: [[5, 'fx', 'brannoc.lift']],
  },

  // ── Getting out of the way, and not getting out of the way ───────────────────────────────────────────────────────────────────────────────────

  // He cannot leave, so he makes himself thin: belly in, up on his toes, not a breath. The fire has to wait as well.
  dodgeSpot: {
    kind: 'once', frames: 24, blend: 2, look: 0, lag: { head: 0.8 },
    keys: [
      [0, { hipX: -1, hipY: 13, hip: 4, spine: 8, chest: 5, head: -12, twist: -0.5, hipTwist: -0.3, aN: 116, eN: 0.84, aF: 56, eF: 0.8, hN: 0, hF: 0, sx: 1.03, sy: 0.97, glow: 0.3, face: 'effort' }],
      [5, { hipX: -5, hipY: -1, hip: -5, spine: -6, chest: -8, neck: -4, head: 14, twist: -0.06, hipTwist: -0.04, aN: 98, eN: 1.02, hN: 62, aF: 86, eF: 1.02, hF: -62, lNx: -9, lNy: 0, lNr: 46, lFx: 8, lFy: 0, lFr: 46, sx: 0.88, sy: 1.1, glow: -0.8, handN: 'open', handF: 'open' }, 'out3'],
      [15, { hipY: 0, hip: -6, head: 16, hN: 70, hF: -70, lNx: -9, lNy: 0, lFx: 8, lFy: 0, sx: 0.89, sy: 1.09 }, 'io'],
      [17, { lNx: -15, lNy: -5, lFx: 8, lFy: 0 }, 'io'],
      [19, { hipX: 0, hipY: 13, hip: 4, spine: 10, chest: 8, neck: 4, head: -8, twist: -0.5, hipTwist: -0.3, aN: 118, eN: 0.88, hN: -10, aF: 58, eF: 0.86, hF: 0, lNx: -21, lNy: 0, lNr: 0, lFx: 15, lFy: -5, lFr: 0, sx: 1.04, sy: 0.96, glow: 0.9, handN: 'fist', handF: 'fist' }, 'io'],
      [24, { ...STANCE, sx: 1, sy: 1, glow: 0 }, 'io'],
    ],
  },
  // The dive that everybody has, a little later off the mark: with this trunk the head would jump.
  dodgeDir: { ...common.dodgeDir, blend: 6 }, 'hammer.dodgeDir': { ...hammer.dodgeDir, blend: 6 },
  hurtLight: HURT_LIGHT,
  hurtHeavy: HURT_HEAVY,
  // He would rather lose a tooth than let go of her: the hand stays shut, and she slides off the shoulder and hangs behind him.
  'hammer.hurtLight': rearm(HURT_LIGHT, NEAR, [[0, { ...MARTA, aN: 94, eN: 0.5, w: -98 }], [5, { aN: 116, eN: 0.6, w: -136 }, 'out'], [18, MARTA, 'io']]),
  'hammer.hurtHeavy': rearm(HURT_HEAVY, NEAR, [[0, { ...MARTA, aN: 100, eN: 0.56, w: -118 }], [6, { aN: 126, eN: 0.84, w: -176 }, 'out'], [15, { aN: 122, eN: 0.92, w: -222 }, 'io'], [26, { aN: 104, eN: 0.66, w: -182 }, 'io']]),

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Will it hold? One knee bend, a second one with more feeling. It holds. He has not looked down yet; then he does.
  respawn: {
    kind: 'loop', frames: 150, look: 0.4, hold: 0.9, breath: 0, lag: { head: 3, armN: 2, armF: 3 },
    keys: [
      [0, { ...STANCE, hipY: 6, spine: 2, chest: -2, head: -2, aN: 146, eN: 0.82, hN: -30, aF: 34, eF: 0.82, hF: 30, glow: 0, face: 'neutral', handN: 'open', handF: 'open' }],
      [14, { hipY: 16, spine: 10, chest: 5, neck: 6, head: 6, aN: 152, aF: 28, glow: -0.2 }, 'io'], [22, { hipY: 5, spine: 2, chest: -2, head: 0 }, 'io'],
      [34, { hipY: 21, spine: 12, chest: 6, neck: 6, head: 5, aN: 158, aF: 22 }, 'in'], [43, { hipY: 3.4, hip: -2, spine: -1, chest: -5, neck: 0, head: 0 }, 'back'],
      // Good work, whoever made it.
      [58, { hipX: -4, hipY: 4, hip: -4, spine: 0, chest: -6, neck: 0, head: 3, twist: -0.64, aN: 112, eN: 0.5, hN: 50, aF: 70, eF: 0.5, hF: -50, glow: 0.4, face: 'happy', handN: 'fist', handF: 'fist' }, 'back'],
      [88, { hipY: 5, chest: -4, glow: 0.2 }, 'io'], [92, { face: 'neutral' }],
      [108, { hipX: 4, hipY: 8, hip: 4, spine: 8, chest: 5, neck: 8, head: 8, twist: -0.54, glow: 0 }, 'io'],
      [130, { hipX: 4, hipY: 8.6, head: 9, aN: 114, eN: 0.52, aF: 68 }, 'io'],
    ],
  },

  taunt: TAUNT,
  // Marta stays on the shoulder, so dinner comes from the other side.
  'hammer.taunt': rearm(TAUNT, ARM, [
    [0, { ...MARTA, aF: 55, eF: 0.85, hF: 8, bF: -1, handF: 'fist', fZ: 0 }],
    [9, { aF: 84, eF: 0.94, hF: 0, handF: 'open' }, 'io'], [13, { aF: 86 }, 'io'], [14, { wS: PROPS.rawF, handF: 'fist' }, 'hold'],
    [18, { fZ: 1 }, 'hold'],
    [26, { aF: 47, eF: 0.68, hF: 78, aN: 99, w: -112 }, 'back'], [36, { aF: 51, eF: 0.69, hF: 86 }, 'io'], [44, { aF: 48, hF: 78 }, 'io'], [45, { wS: PROPS.doneF }, 'hold'], [53, { aF: 52, hF: 88, aN: 102, w: -115 }, 'io'],
    [62, { aF: 14, eF: 0.94, hF: 138, aN: 98, w: -110 }, 'io'], [67, { aF: 22, eF: 0.84, hF: 130, aN: 106, w: -119 }, 'in'], [68, { wS: PROPS.bittenF }, 'hold'],
    [73, { aF: 36, eF: 0.8, hF: 92, aN: 102, w: -114 }, 'out'], [98, { aF: 0, eF: 0.9, hF: -70, aN: 98, w: -111 }, 'back'], [104, { aF: 4, hF: -64 }, 'io'], [109, { aF: 60, eF: 0.8, hF: 0 }, 'io'], [110, { wS: 1, fZ: 0 }, 'hold'],
    [116, { ...MARTA, aF: 55, eF: 0.85, hF: 8 }, 'io'],
  ]),

  victory: VICTORY,
  // `glow` would light the crack of a hammer that is not in his hand. Without a bow nobody needs the string, so here the fire listens to `draw`.
  'hammer.victory': { ...VICTORY, keys: VICTORY.keys.map(([t, { glow, ...v }, ...ease]) => [t, glow === undefined ? v : { ...v, draw: glow }, ...ease]) },
  defeat: DEFEAT,
  // She stands on her head next to him, and he holds on to her.
  'hammer.defeat': rearm(DEFEAT, NEAR, [[0, { aN: 168, eN: 0.48, hN: 0, bN: 1, w: 90, wG: 28, handN: 'grip' }], [104, { aN: 160, eN: 0.52, w: 89 }, 'io']]),

  intro: INTRO,
  'hammer.intro': rearm(INTRO, NEAR, [[0, { ...MARTA, aN: 108, eN: 0.44, w: -119 }], [24, { aN: 99, eN: 0.42, w: -111 }, 'io'], [30, { aN: 104, w: -117 }, 'in'], [56, { aN: 96, w: -107 }, 'io'], [62, { aN: 106, w: -119 }, 'in'], [67, { aN: 176, eN: 0.9, w: -100 }, 'snap'], [84, { aN: 172, w: -104 }, 'io'], [98, { aN: 104, eN: 0.42, w: -119 }, 'io'], [112, MARTA, 'io']]),
  // ── Basic weapon moves, see `short` ───────────────────────────────────────────────────────────────────────────────────────────────────────

  'hammer.slight': short(hammer.slight, 0.92), 'hammer.sair': short(hammer.sair, 0.86), 'hammer.dair': short(hammer.dair, 0.92), 'hammer.recovery': short(hammer.recovery, 0.94),
  'fists.slight': short(fists.slight, 0.92), 'fists.sair': short(fists.sair, 0.9), 'fists.recovery': short(fists.recovery, 0.95),

  // ── Signatures, Warhammer ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Bellows Burst: Marta is planted like a tent pole, the far hand slams the furnace door and holds it shut. Pressure. Then he lets go.
  'hammer.nsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...MARTA, wG: 0, fZ: 0, glow: 0.2, face: 'effort' }],
      // She slides off the shoulder and lands head first beside him.
      [0.2, { hipX: -5, hipY: 4, hip: -3, spine: 0, chest: -4, head: 0, twist: -0.66, aN: 150, eN: 0.6, w: -168, aF: 30, eF: 0.86, hF: 0, glow: 0.4 }, 'io'],
      [0.4, { hipX: 0, hipY: 14, hip: 6, spine: 9, chest: 6, head: -10, aN: 159.5, eN: 0.806, w: -270, wG: 26, aF: 60, eF: 0.8, glow: 0.2, handF: 'open' }, 'in'],
      [0.42, { fZ: 1 }, 'hold'],
      // Door shut.
      [0.6, SHUT, 'io'],
      [0.68, { hipY: 22.6, glow: 0.1 }, 'io'],
      [0.9, { ...SHUT, hipX: 3, hipY: 24, chest: 11, aN: 169.5, eN: 0.98, aF: 141, eF: 0.34, hF: -10, sx: 1.02, sy: 0.98, glow: 0.8 }, 'io'],
      // Contact: the longest line he has, from the heels over the belly to the beard.
      [1, { hipX: 15, hipY: 4, hip: -10, spine: -11, chest: -14, neck: -6, head: 4, twist: -0.74, hipTwist: -0.5, aN: 143, eN: 0.38, bN: -1, w: -270, wG: 26, aF: -20, eF: 0.96, hF: -10, sx: 0.98, sy: 1.04, lNr: 8, lFr: 0, glow: 2 }, 'in3'],
      [1.3, { hipX: 18, hipY: 2, hip: -12, spine: -13, chest: -16, neck: -8, head: 5, aN: 148.5, eN: 0.38, aF: -44, eF: 1.02, hF: -20, lNr: 16, glow: 2.2 }, 'out'],
      [2, { hipX: 17, hipY: 3, hip: -11, spine: -12, chest: -14, head: 4, aN: 146, eN: 0.43, aF: -38, sx: 1, sy: 1, glow: 1.7 }, 'io'],
      [2.3, { hipX: 15, hipY: 4, hip: -9, spine: -10, aN: 140, eN: 0.52, bN: -1, aF: -34, lNr: 10, glow: 0.4 }, 'io'],
      // Empty. He sags, coughs up a little smoke, and takes her back on the shoulder.
      [2.52, { hipX: 1, hipY: 12, hip: 4, spine: 10, chest: 9, neck: 6, head: 2, twist: -0.58, aN: 158, eN: 0.85, bN: 1, w: -270, wG: 26, aF: 62, eF: 0.84, hF: 0, lNr: 0, glow: -0.8 }, 'io'],
      [2.53, { fZ: 0 }, 'hold'],
      [2.64, { hipY: 14, aN: 157, eN: 0.82, w: -268, wG: 24 }, 'io'],
      [2.74, { hipY: 4, w: -214 }, 'in'],
      [2.86, { hipX: -4, hipY: 3, hip: -2, spine: 0, chest: -4, neck: 2, head: -2, aN: 124, eN: 0.56, w: -150, wG: 0, glow: -0.3, handF: 'fist' }, 'in'],
      [3, { ...STANCE, ...MARTA, wG: 0, glow: 0 }, 'out'],
    ],
    events: [[0.4, 'sfx', 'hit.hammer.1'], [0.4, 'fx', 'brannoc.plant'], [1, 'sfx', 'swing.hammer.heavy'], [1, 'sfx', 'sig.fire'], [1, 'fx', 'brannoc.bellows'], [2.5, 'fx', { name: 'brannoc.sigh', at: 'chest' }]],
  },

  // Anvil Express: down like a bull, Marta behind him on the floor. He runs through whoever is there, plants the front foot, and she comes past it
  // from below, up and over, straight back onto the shoulder.
  'hammer.ssig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.04 },
    keys: [
      [0, { ...STANCE, ...MARTA, fZ: 0, glow: 0.2, face: 'effort' }],
      [0.24, { hipX: 4, hipY: 5, hip: 4, spine: 0, chest: -4, head: 0, twist: -0.5, aN: 108, eN: 0.5, w: -122, aF: 20, eF: 0.8, lNx: -22, lNy: -7, lNr: 20 }, 'io'],
      [0.62, BULL, 'io'],
      [0.7, { hipX: -12, hipY: 21, glow: 0.6 }, 'io'],
      [0.92, { ...BULL, hipX: -14, hipY: 22.5, hip: 20, lNr: 40, glow: 0.9 }, 'io'],
      // Gone. Three steps, the shoulder in front.
      [1, { hipX: 6, hipY: 18, hip: 30, spine: 15, chest: 7, head: -42, twist: -0.75, hipTwist: 0.1, aN: 182, eN: 1.02, w: -206, aF: 10, eF: 0.46, hF: -80, lNx: -44, lNy: -3, lNr: 66, lFx: 34, lFy: -12, lFr: -8, glow: 1.4 }, 'in'],
      [1.2, { hipX: 10, hipY: 14, hip: 32, lNx: -30, lNy: -20, lNr: 70, lFx: 20, lFy: -1, lFr: 0 }, 'lin'],
      [1.4, { hipX: 11, hipY: 17, hip: 31, aN: 180, w: -204, lNx: 30, lNy: -12, lNr: -6, lFx: -34, lFy: -2, lFr: 50 }, 'lin'],
      [1.55, { hipX: 8, hipY: 18, hip: 24, spine: 12, chest: 5, head: -32, twist: -0.8, hipTwist: 0.3, aN: 174, eN: 1, w: -208, aF: 30, eF: 0.7, hF: -20, lNx: -4, lNy: -3, lNr: 10, lFx: 20, lFy: -12, lFr: -14 }, 'lin'],
      // The front foot stops, the hands go up to the ear so that she can pass below, and everything that was behind him is in front.
      [1.66, { hipX: 6, hipY: 15, hip: 10, spine: 6, chest: 1, head: -12, twist: -0.3, hipTwist: 0.5, aN: 236, eN: 0.62, w: -266, aF: 110, eF: 0.8, hF: 0, lNx: -24, lNy: -2, lNr: 20, lFx: 30, lFy: 0, lFr: -10 }, 'lin'],
      [1.75, { hipX: 8, hipY: 15, hip: 4, spine: 2, chest: -1, head: -4, twist: 0.3, hipTwist: 0.6, aN: 376, eN: 0.9, w: -340, aF: 160, eF: 0.9, lNx: -24, lNy: 0, lNr: 34, lFx: 30, lFr: 0, glow: 1.6 }, 'lin'],
      [1.84, { hipX: 9, hipY: 11, hip: -4, spine: -4, chest: -5, head: 6, twist: 0.7, aN: 354, eN: 1.04, w: -374, aF: 180, eF: 0.98, lNr: 46 }, 'lin'],
      [2, { hipX: 8, hipY: 5, hip: -12, spine: -10, chest: -9, head: 12, twist: 0.6, hipTwist: 0.6, aN: 304, eN: 1.05, w: -438, aF: 192, eF: 1, lNx: -24, lNy: 0, lNr: 54, lFx: 30, lFy: 0, lFr: 8 }, 'out'],
      [2.16, { hipX: 7, hipY: 4, hip: -14, aN: 288, eN: 1, w: -460, aF: 188 }, 'out'],
      [2.46, { hipX: 6, hipY: 5, hip: -12, head: 10, twist: 0.4, aN: 283, eN: 0.96, w: -465, aF: 182, lNx: -24, lNy: 0, lNr: 46, lFx: 30, lFy: 0, glow: 0.8 }, 'io'],
      // Her weight pulls him half a step back, and she is home.
      [2.72, { hipX: -4, hipY: 8, hip: -3, spine: 2, chest: -2, head: 0, twist: -0.3, hipTwist: 0, aN: 206, eN: 0.5, w: -482, aF: 110, eF: 0.8, lNx: -24, lNy: 0, lNr: 8, lFx: 24, lFy: -8, lFr: 4 }, 'io'],
      [2.84, { hipY: 11, aN: 128, eN: 0.36, w: -480, lFx: 20, lFy: 0 }, 'in'],
      [3, { ...STANCE, ...MARTA, w: -475, glow: 0 }, 'io'],
    ],
    events: [[0.55, 'sfx', 'skid'], [1, 'sfx', 'dash'], [1, 'fx', 'brannoc.express'], [1.6, 'sfx', 'swing.hammer.heavy'], [1.62, 'sfx', 'sig.stone'], [1.7, 'fx', 'brannoc.upswing']],
  },

  // Quench: pressed over his head like a barbell, and dropped. Flat, with both hands and all of himself on top.
  'hammer.dsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...MARTA, wG: 0, wO: 0, wP: 0, fZ: 0, y: 0, glow: 0.2, face: 'effort' }],
      // Down to fetch her, the second hand takes hold of the far end ...
      [0.24, { hipX: 1, hipY: 20, hip: 8, spine: 10, chest: 6, head: -16, twist: -0.6, hipTwist: -0.3, aN: 80, eN: 0.36, w: -60, wG: -10, wP: 40, wO: 0.6, aF: 60, eF: 0.5, bF: 1, lNx: -26, lFx: 22, handF: 'grip' }, 'io'],
      // ... and up.
      [0.6, PRESSED, 'back'],
      [0.68, { hipY: 0 }, 'io'],
      [0.88, { ...PRESSED, hipX: -3, hipY: -1, hip: -5, chest: -11, head: 10, aN: -94, eN: 1.06, lNr: 16, lFr: 20, glow: 1 }, 'io'],
      [0.94, { y: -10, aN: -80, eN: 0.8 }, 'in'],
      [1, { y: 0, hipX: 2, hipY: 26, hip: 9, spine: 14, chest: 9, neck: 4, head: -20, twist: -0.6, hipTwist: -0.4, aN: 96, eN: 0.6, w: 0, wG: -20, wP: 58, wO: 1, lNx: -33, lNy: 0, lNr: 0, lFx: 31, lFy: 0, lFr: 0, sx: 1.05, sy: 0.95, glow: 1.4 }, 'in'],
      [1.5, { hipY: 28, hip: 11, spine: 16, chest: 10, head: -23, aN: 98, eN: 0.58, sx: 1, sy: 1 }, 'out'],
      [2, { hipY: 27, glow: 0.2 }, 'io'],
      [2.4, { hipY: 25, hip: 10, aN: 96, w: 0, wG: -20, wP: 58, wO: 1, lNx: -33, lFx: 31, glow: -0.4 }, 'io'],
      [2.7, { hipX: 0, hipY: 16, hip: 4, spine: 8, chest: 4, neck: 4, head: -10, aN: 84, eN: 0.5, w: -50, wG: -6, wP: 30, wO: 0.2, aF: 70, eF: 0.7, lNx: -27, lNy: -6, lNr: 10, lFx: 26 }, 'io'],
      [2.84, { hipY: 4, spine: 2, chest: -3, w: -96, wO: 0, lNx: -22, lNy: 0, lNr: 0, lFx: 22, lFy: -5 }, 'io'],
      [3, { ...STANCE, ...MARTA, wG: 0, wO: 0, wP: 0, glow: 0 }, 'io'],
    ],
    events: [[0.5, 'sfx', 'swing.hammer'], [1, 'sfx', 'hit.hammer.3'], [1, 'sfx', 'sig.steam'], [1, 'fx', 'brannoc.quench']],
  },

  // ── Signatures, Twin Fists ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // `wG` below 0 sends the near gauntlet ahead of the fist, on its piston. The skin draws the rod.

  // Rivet Rain: coiled like a spring with both fists at the hips and his eyes on the ceiling. Left, right, left, right, and then he goes along himself.
  'fists.nsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.03 },
    keys: [
      [0, { ...STANCE, ...GAUNTLETS, fZ: 0, glow: 0.2, face: 'effort' }],
      [0.24, { hipX: -2, hipY: 3, hip: -3, spine: -2, chest: -6, head: 0, twist: -0.6, aN: 130, eN: 0.8, aF: 46, eF: 0.8 }, 'io'],
      [0.6, COILED, 'out'],
      [0.68, { hipY: 26 }, 'io'],
      [0.9, { ...COILED, hipY: 28, spine: 11, glow: 0.9 }, 'io'],
      [1, { hipX: 3, hipY: 9, hip: 0, spine: 0, chest: -4, neck: -6, head: -16, twist: -0.9, hipTwist: -0.4, aN: 186, eN: 0.46, hN: 24, bN: -1, aF: -84, eF: 1.02, hF: 0, glow: 1.2, lNr: 0, lFr: 14 }, 'in'],
      [1.15, { hipX: 5, hipY: 10, twist: -0.1, hipTwist: 0, aN: 276, eN: 1.02, hN: 0, bN: 1, aF: 10, eF: 0.46, hF: -40, lNr: 14, lFr: 0 }, 'lin'],
      [1.3, { hipX: 3, hipY: 8, twist: -0.95, hipTwist: -0.4, aN: 186, eN: 0.46, hN: 24, bN: -1, aF: -84, eF: 1.04, hF: 0, lNr: 0, lFr: 16 }, 'lin'],
      [1.45, { hipX: 5, hipY: 10, hip: 0, spine: 0, chest: -4, head: -16, twist: -0.1, hipTwist: 0, aN: 276, eN: 1.04, hN: 0, bN: 1, aF: 10, eF: 0.46, hF: -40, lNr: 16, lFr: 0 }, 'lin'],
      // One more breath, and now with the legs. The far fist goes: it passes behind his head, and everybody can see how much he enjoys this.
      [1.56, { hipX: 0, hipY: 23, hip: 8, spine: 9, chest: 3, head: -24, twist: -0.5, aN: 216, eN: 0.7, hN: 10, bN: 0.4, aF: 40, eF: 0.6, hF: -20, lNx: -26, lNy: 0, lNr: 0, lFx: 25, lFy: 0, lFr: 0 }, 'lin'],
      [1.64, { hipX: 2, hipY: 0, hip: -5, spine: -6, chest: -9, neck: -4, head: -4, twist: -0.85, hipTwist: -0.3, aN: 128, eN: 0.92, hN: 0, bN: 1, aF: -86, eF: 1.06, hF: 0, gN: 104, xN: 1, lNr: 40, gF: 62, xF: 0.6, lFr: 20, glow: 1.8 }, 'in'],
      [2, { hip: -7, aN: 122, aF: -88, gN: 100, gF: 70, xF: 0.7 }, 'out'],
      [2.3, { hip: -3, spine: 0, chest: -4, neck: 0, head: -4, twist: -0.7, aN: 130, eN: 0.9, aF: -64, eF: 0.94, gN: 106, xN: 0.9, gF: 70, xF: 0.84, lNr: 10, lFr: 4, glow: 0.4 }, 'io'],
      [2.5, { hipX: 0, hipY: 22, hip: 9, spine: 13, chest: 8, neck: 4, head: -20, twist: -0.6, aN: 112, eN: 0.8, hN: 0, aF: 50, eF: 0.8, hF: 0, bF: -1, lNx: -25, lNy: 0, lNr: 0, lFx: 22, lFy: 0, lFr: 0 }, 'in'],
      [2.72, { hipY: 20, aN: 108, aF: 54 }, 'io'],
      [3, { ...STANCE, ...GAUNTLETS, glow: 0 }, 'io'],
    ],
    events: [[0.95, 'sfx', 'swing.fists'], [1, 'fx', { name: 'brannoc.rivet', at: 'handF' }], [1.15, 'fx', { name: 'brannoc.rivet', at: 'handN' }], [1.3, 'fx', { name: 'brannoc.rivet', at: 'handF' }], [1.45, 'fx', { name: 'brannoc.rivet', at: 'handN' }], [1.6, 'sfx', 'swing.fists.heavy'], [1, 'sfx', 'sig.steam'], [1.64, 'fx', { name: 'brannoc.ceiling', at: 'handF' }]],
  },

  // Piston Line: he takes aim along the far arm, the other fist next to his ear, weight on the back foot. The punch is long; what comes out of it is longer.
  'fists.ssig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.04 },
    keys: [
      [0, { ...STANCE, ...GAUNTLETS, wG: 0, fZ: 0, glow: 0.2, face: 'effort' }],
      [0.24, { hipX: 4, hipY: 10, hip: 6, spine: 7, chest: 4, head: -10, twist: -0.2, aN: 98, eN: 0.6, bN: 1, aF: 70, eF: 0.6, bF: 1, lNx: -22, lNy: 0, lFx: 22, lFy: -8, lFr: -10 }, 'io'],
      [0.42, { lNx: -27, lNy: -5 }, 'io'],
      [0.6, LOADED, 'out'],
      [0.7, { hipX: -14, hipY: 14 }, 'io'],
      [0.9, { ...LOADED, hipX: -16, hipY: 15, hip: -12, head: 16, lFr: -18, glow: 1 }, 'io'],
      [1, { hipX: 6, hipY: 16, hip: 8, spine: 6, chest: 3, head: -16, twist: 0.5, hipTwist: 0.5, aN: 0, eN: 0.96, hN: 18, bN: 1, aF: 100, eF: 0.6, wG: -40, lNx: -30, lNy: 0, lNr: 40, lFx: 33, lFy: 0, lFr: 0, glow: 1.6 }, 'in'],
      [1.25, { ...SHOT, wG: -122 }, 'out3'],
      [1.75, { ...SHOT, hipX: 11.5, wG: -126, glow: 1.4 }, 'io'],
      [2.1, { ...SHOT, hipX: 12.4, wG: -50 }, 'in'],
      [2.2, { hipX: 10, hipY: 18, wG: 0, twist: 0.7, aN: 4, eN: 0.92 }, 'lin'],
      // It comes home with a clank, and the arm gives way.
      [2.3, { hipX: 2, hipY: 14, hip: 4, spine: 2, chest: 0, head: -4, twist: 0.2, aN: 24, eN: 0.6, hN: -40, aF: 120, lNx: -30, lNy: 0, lNr: 30, lFx: 33, lFy: 0, glow: 0.4 }, 'out'],
      [2.5, { hipX: 4, hipY: 13, hip: 5, aN: 28, eN: 0.62, hN: -36, lNx: -30, lFx: 33, lFy: 0 }, 'io'],
      [2.76, { hipX: 0, hipY: 10, twist: -0.3, hipTwist: -0.2, aN: 80, eN: 0.7, hN: -20, aF: 80, eF: 0.7, lNx: -26, lNy: -6, lNr: 8, lFx: 28, lFy: -2 }, 'io'],
      [3, { ...STANCE, ...GAUNTLETS, wG: 0, glow: 0 }, 'io'],
    ],
    events: [[0.5, 'sfx', 'charge.start'], [1, 'sfx', 'swing.fists.heavy'], [1, 'sfx', 'sig.fire'], [1, 'fx', { name: 'brannoc.piston', at: 'handN' }], [2.2, 'sfx', 'hit.fists.1'], [2.2, 'fx', { name: 'brannoc.clang', at: 'handN' }]],
  },

  // Tremor Clap: both arms to the sky, as wide as he is tall, and then the floor gets all of it.
  'fists.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...GAUNTLETS, y: 0, fZ: 0, glow: 0.2, face: 'effort' }],
      [0.24, { hipX: 0, hipY: 17, hip: 6, spine: 11, chest: 8, head: -14, twist: -0.6, aN: 106, eN: 0.7, aF: 64, eF: 0.7 }, 'io'],
      [0.6, BEAR, 'back'],
      [0.68, { hipY: 0.6 }, 'io'],
      [0.88, { ...BEAR, hipX: -4, hipY: -0.6, hip: -7, chest: -14, head: 10, aN: 240, aF: -60, lNr: 22, lFr: 26, glow: 1.1 }, 'io'],
      [0.93, { y: -16, hipY: 0 }, 'out'],
      [1, { y: 0, hipX: 1, hipY: 25, hip: 5, spine: 11, chest: 7, neck: 2, head: -17, twist: -0.66, hipTwist: -0.4, aN: 138, eN: 0.96, hN: -30, aF: 42, eF: 0.96, hF: 30, lNx: -34, lNy: 0, lNr: 0, lFx: 33, lFy: 0, lFr: 0, sx: 1.06, sy: 0.94, glow: 1.6 }, 'in'],
      [1.4, { hipY: 28, hip: 6, spine: 12, chest: 8, head: -20, aN: 136, eN: 0.94, aF: 44, eF: 0.94, sx: 1.01, sy: 0.99 }, 'out'],
      [2, { hipY: 27, glow: 0.8 }, 'io'],
      [2.45, { hipY: 25, aN: 134, aF: 46, lNx: -34, lFx: 33, glow: 0 }, 'io'],
      [2.74, { hipY: 12, hip: 1, spine: 5, chest: 2, neck: 4, head: -8, aN: 124, eN: 0.8, hN: -20, aF: 54, eF: 0.8, hF: 10, lNx: -27, lNy: -6, lNr: 8, lFx: 30, lFy: 0 }, 'io'],
      [2.86, { lNx: -22, lNy: 0, lNr: 0, lFx: 23, lFy: -5 }, 'io'],
      [3, { ...STANCE, ...GAUNTLETS, glow: 0 }, 'io'],
    ],
    events: [[0.5, 'sfx', 'swing.fists'], [1, 'sfx', 'hit.fists.3'], [1, 'sfx', 'sig.stone'], [1, 'fx', 'brannoc.tremor']],
  },

  // ── Being launched, and holding on ────────────────────────────────────────────────────────────────────────────────────────────────────────

  tumble: TUMBLE,
  wallCling: WALL,
  ko: KO,
  // Marta comes along, at arm's length. Nobody lets go of anybody.
  'hammer.tumble': rearm(TUMBLE, NEAR, [[0, { ...MARTA, aN: 188, eN: 1.02, w: 194 }], [20, { aN: 179, w: 180 }], [40, { aN: 192, w: 200 }]]),
  'hammer.wallCling': rearm(WALL, NEAR, [[0, { ...MARTA, aN: 122, eN: 0.96, w: 96 }], [44, { aN: 116, w: 88 }], [52, { aN: 114, w: 86 }], [60, { aN: 130, w: 112 }, 'out'], [72, { aN: 120, w: 90 }]]),
  'hammer.ko': rearm(KO, NEAR, [[0, { ...MARTA, aN: 206, eN: 1.02, w: 222 }], [15, { aN: 200, w: 214 }]]),
};

/** In the air Marta hangs over the shoulder and drags behind, also where no hold lies on top of the clip: in menus and in the viewer. */
const overShoulder = (clip, aF, eF) => rearm(clip, ARM, [[0, { ...MARTA, aN: 98, eN: 0.6, w: -152, aF, eF, hF: 0, handF: 'open' }], [clip.frames / 2, { aN: 103, w: -147, aF: aF - 5 }]]);

export default {
  ...CLIPS,
  'hammer.jumpRise': overShoulder(CLIPS.jumpRise, -50, 0.96), 'hammer.fall': overShoulder(CLIPS.fall, -20, 0.94), 'hammer.fastFall': overShoulder(CLIPS.fastFall, 46, 0.76),
};
