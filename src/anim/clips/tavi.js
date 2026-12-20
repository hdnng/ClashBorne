// Tavi's own clips. The fastest rhythm of the cast: no pose lasts long, but every one of them is a pose. They hop into it, stand still for a
// moment, and hop into the next. Owner: D.
//
// Two channels do extra work here, see src/render/skins/tavi.js:
//   glow   static electricity: the hair rises to a star and crackles
//   draw   what they are eating, see SNACK. It belongs to the bow string, and they have no bow

import fists from './fists.js';

export const body = { scale: 0.93, leg: 0.95, torso: 1, arm: 1.04, shoulder: 0.9, hip: 0.92, head: 1.2, neck: 0.75, foot: 1.14, hand: 1.15 };
/** They bounce more than they walk. */
export const style = { stride: 0.95, lift: 1.5, bounce: 1.5, lean: 0.8, arms: 1.4, width: 1, twist: 1.2 };

/**
 * Values of `draw`: a dumpling in the near or the far hand, one on its way from that hand to the mouth (`toss` to `caught`), and cheeks full of it.
 * Key it with the ease 'hold', so that it switches instead of sliding; only the toss slides, with 'lin'.
 */
export const SNACK = Object.freeze({ near: 1, far: 2, toss: 3, caught: 3.01, chew: 4, tossFar: 5, caughtFar: 5.01 });

// ── Standing ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Weight on the back foot, chest open, one fist cocked at the hip and the other one out in front: come here. */
const BACK = { hipX: -7, hipY: 7, hip: -7, spine: 0, chest: 0, neck: 2, head: 7, twist: -0.66, hipTwist: -0.4, headTurn: 0, lNx: -20, lNy: 0, lNr: 0, lFx: 18, lFy: 0, lFr: 22 };
/** Weight on the front foot, chin over the toes, both fists up: here I come. */
const FRONT = { hipX: 6, hipY: 11, hip: 12, spine: 8, chest: 5, neck: 2, head: -20, twist: 0.1, hipTwist: 0, headTurn: 0, lNx: -20, lNy: 0, lNr: 34, lFx: 20, lFy: 0, lFr: 0 };
/** Arms for both, per loadout. The fists change places with the feet. */
const BACK_ARMS = { aN: 122, eN: 0.54, hN: 10, aF: -18, eF: 0.74, hF: -38, handN: 'fist', handF: 'fist' };
const FRONT_ARMS = { aN: 14, eN: 0.7, hN: -46, aF: 84, eF: 0.4, hF: -70 };
const BACK_GUARD = { aN: 31, eN: 0.5, hN: -30, aF: -12, eF: 0.8, hF: -30 };
const FRONT_GUARD = { aN: 0, eN: 0.82, hN: -30, aF: 52, eF: 0.46, hF: -62 };
const STANCE = { ...BACK, ...BACK_ARMS };
/** Arms and chain as the hold of scythe.js carries them, so that gestures and signatures begin and end there. */
const SCYTHE = { aN: 106, eN: 0.56, hN: 0, w: -16, wZ: 1, wS: 1, aF: -10, eF: 0.84, hF: 0, wO: 1, cL: 36, cA: -14.5, cR: 119, handN: 'grip', handF: 'grip' };
/** The crescent sits on the handle and the far hand is free. */
const DOCKED = { wO: 0, cL: 0, cA: 0, cR: 0, handN: 'grip' };

/**
 * A hop that begins at tick t, out of one stance and into another: a dip, four ticks without a foot on the floor, and a landing that gives and then
 * stands still until the next one. The old stance is repeated at t, or everything would creep toward the new one for half a second. `high` is how
 * far it goes up.
 */
const hop = (t, from, to, high = 1) => [
  [t, { ...from, hipY: 13, lNy: 0, lFy: 0 }, 'io'],
  [t + 4, { hipY: 4 - 7 * high, lNy: -5 - 3 * high, lNr: 26, lFy: -6 - 3 * high, lFr: 24 }, 'out'],
  [t + 8, { ...to, hipY: to.hipY + 5 }, 'in'],
  [t + 12, { hipY: to.hipY - 1 }, 'out'],
  [t + 16, { hipY: to.hipY }, 'io'],
];

// ── The idle ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Seven and a half seconds on a beat of 28 ticks. Hops, a combination against nobody, more hops, and then the hair stands up all by itself: there
// is something in the air. Pat it down, look as if nothing had happened, go on.
const standing = (backArms, frontArms) => {
  const back = { ...BACK, ...backArms }, front = { ...FRONT, ...frontArms };
  return {
    kind: 'loop', frames: 452, lag: { head: 2, armF: 1.5 },
    keys: [
      [0, { ...back, glow: 0, face: 'neutral' }],
      ...hop(20, back, front), ...hop(48, front, back), ...hop(76, back, front, 1.2), ...hop(104, front, back, 0.8), ...hop(132, back, front),
      // Jab, jab ...
      [156, { ...front, hipY: 12 }, 'io'],
      [162, { hipX: 9, hipY: 10, hip: 12, twist: -0.7, hipTwist: -0.4, aF: -6, eF: 1.03, hF: 0, aN: 40, eN: 0.46, hN: -60, lFx: 24, face: 'effort' }, 'in'],
      [166, { hipX: 4, twist: -0.1, aF: 24, eF: 0.46, hF: -50 }, 'io'],
      [171, { hipX: 11, hipY: 10, twist: -0.8, aF: -10, eF: 1.05, hF: 0 }, 'in'],
      // ... and the big one, from the back foot. It stands.
      [180, { hipX: 1, hipY: 13, hip: 2, spine: 3, twist: -1, hipTwist: -0.55, aF: 30, eF: 0.5, hF: -50, aN: 156, eN: 0.66, hN: 0, lNr: 12 }, 'io'],
      [186, { hipX: 14, hipY: 14, hip: 15, spine: 9, chest: 6, head: -25, twist: 0.85, hipTwist: 0.55, aN: -4, eN: 1.05, hN: 0, aF: 124, eF: 0.52, lNr: 50 }, 'in'],
      [204, { hipX: 13, hipY: 13, hip: 14, head: -23, twist: 0.78, hipTwist: 0.5, aN: 0, eN: 1.02, aF: 119, lNr: 46 }, 'io'],
      ...hop(210, { lFx: 24 }, { ...back, face: 'neutral' }), ...hop(238, back, front), ...hop(266, front, back),
      // Static. They freeze, eyes up.
      [290, { ...back, glow: 0 }],
      [297, { hipX: -3, hipY: 3.4, hip: -6, spine: -4, chest: -5, neck: -6, head: -10, twist: -0.5, aN: 132, eN: 0.66, hN: -10, aF: 36, eF: 0.7, hF: -10, glow: 0.9, lNr: 0, lFr: 0, handN: 'open', handF: 'open' }, 'out'],
      [316, { hipY: 4.4, head: -13, aN: 136, hN: -10, aF: 33, hF: -10, glow: 1 }, 'io'],
      // Both hands on it: press, press. The near arm goes up behind the shoulder and comes down the same way, so that the face stays free.
      [325, { hipX: -2, hipY: 8, hip: 0, spine: 3, chest: 2, neck: 2, head: 8, aN: 254, eN: 0.94, hN: 60, aF: -84, eF: 0.94, hF: -50 }, 'io'],
      [330, { hipY: 12.5, head: 15, aN: 246, eN: 0.8, aF: -92, eF: 0.82, glow: 0.45 }, 'in'],
      [336, { hipY: 8, head: 10, aN: 254, eN: 0.95, aF: -84, eF: 0.96, glow: 0.6 }, 'out'],
      [341, { hipY: 14, head: 18, aN: 244, eN: 0.76, aF: -94, eF: 0.78, glow: 0 }, 'in'],
      [350, { hipX: -2, hipY: 13, hip: 1, head: 16, twist: -0.5, aN: 245, aF: -93, glow: 0 }, 'io'],
      // What? Nothing.
      [360, { hipX: -8, hipY: 4.5, hip: -9, spine: 2, chest: 3, neck: 0, head: 3, twist: -0.7, hipTwist: -0.45, headTurn: -1, aN: 118, eN: 0.46, hN: 30, aF: 96, eF: 0.5, hF: -60, handN: 'fist', handF: 'fist', lFr: -4 }, 'back'],
      [380, { hipX: -8, hipY: 5.4, hip: -8, head: 7, headTurn: -1, aN: 116, eN: 0.47, hN: 28, aF: 94, eF: 0.5, hF: -60, lFr: -2 }, 'io'],
      ...hop(386, {}, front), ...hop(414, front, back),
    ],
  };
};
const IDLE = standing(BACK_ARMS, FRONT_ARMS);

const ARM = /^(a|e|h|b)[NF]$|^hand[NF]$/;
/** The same clip with arms of its own: whatever its keys say about arms is dropped, the keys in `arms` come instead. */
const rearm = (clip, arms) => ({ ...clip, keys: [...clip.keys.map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => !ARM.test(k))), ...ease]), ...arms].sort((a, b) => a[0] - b[0]) });
/** The same clip with a few channels changed: `at` merges them into the keys of those times. */
const dress = (clip, at) => ({ ...clip, keys: clip.keys.map(([t, v, ...ease]) => [t, { ...v, ...at[t] }, ...ease]) });

/** The same meal with the other hand. */
const OTHER_HAND = { [SNACK.near]: SNACK.far, [SNACK.toss]: SNACK.tossFar, [SNACK.caught]: SNACK.caughtFar };
const farHanded = clip => ({ ...clip, keys: clip.keys.map(([t, v, ...ease]) => [t, v.draw in OTHER_HAND ? { ...v, draw: OTHER_HAND[v.draw] } : v, ...ease]) });

/**
 * The chain runs through the far hand and the crescent hangs below it. Length and direction of the chain count from the handle, so every stance has
 * its own numbers: in the middle, swung toward them, swung away.
 */
const SWING = {
  back: { arms: { aN: 112, eN: 0.58, w: -14, aF: -14, eF: 0.86, hF: 0 }, mid: { cL: 54, cA: -16.4, cR: 106 }, near: { cL: 44, cA: -24.7, cR: 139 }, away: { cL: 64, cA: -16.5, cR: 82 } },
  front: { arms: { aN: 128, eN: 0.56, w: -14, aF: -2, eF: 0.9, hF: 0 }, mid: { cL: 45, cA: -17.4, cR: 107 }, near: { cL: 35, cA: -25, cR: 138 }, away: { cL: 56, cA: -16.6, cR: 82 } },
};
/** The crescent lands a little later than the feet, and swings on when they already stand. */
const swing = (t, { arms, mid, near, away }) => [[t + 8, { ...arms, ...mid, wO: 1 }, 'io'], [t + 12, { ...near }, 'io'], [t + 20, { ...arms, ...away, wO: 1 }, 'io']];
const SCYTHE_IDLE = rearm(IDLE, [
  [0, { ...SWING.back.arms, ...SWING.back.away, wO: 1, handN: 'grip', handF: 'grip' }],
  ...swing(20, SWING.front), ...swing(48, SWING.back), ...swing(76, SWING.front), ...swing(104, SWING.back), ...swing(132, SWING.front),
  // Instead of the combination: the sleeper. Down goes the yo-yo, spins above the floor for as long as it likes, and comes back when called.
  [160, { ...DOCKED, aN: -34, eN: 0.66, w: -76, aF: 120, eF: 0.5, handF: 'fist' }, 'io'],
  [165, { aN: 22, eN: 0.96, w: 30, cL: 8, cA: 80, cR: 0 }, 'in'], [171, { aN: -2, eN: 0.96, w: -10, cL: 35, cA: 84, cR: 330 }, 'out'],
  [184, { aN: 0, w: -8, cL: 27, cA: 92, cR: 1180 }, 'lin'], [198, { aN: -6, eN: 0.94, w: -12, cL: 24, cA: 88, cR: 2070 }, 'lin'],
  [205, { aN: -44, eN: 0.7, w: -62, cL: 0, cA: 0, cR: 2160, wO: 0, aF: 124, eF: 0.5 }, 'in'], [206, { cR: 0 }, 'hold'],
  ...swing(210, SWING.back), ...swing(238, SWING.front), ...swing(266, SWING.back),
  // One hand keeps the rod as far away from the hair as it can. The other one pats.
  [290, { ...SWING.back.arms, ...SWING.back.away, wO: 1 }, 'io'], [294, { ...DOCKED, aN: 4, eN: 0.88, w: 72 }, 'lin'], [296, { aN: 60, eN: 0.64, w: 146 }, 'lin'],
  [298, { aN: 120, eN: 0.96, w: 172, aF: 30, eF: 0.7, hF: -10, handF: 'open' }, 'out'], [316, { aN: 123, w: 170, aF: 26, hF: -10 }, 'io'],
  [325, { aN: 131, w: 170, aF: -82, eF: 0.94, hF: -50 }, 'io'], [330, { aF: -92, eF: 0.8 }, 'in'], [336, { aF: -82, eF: 0.96 }, 'out'], [341, { aF: -94, eF: 0.76 }, 'in'], [350, { aN: 133, w: 168, aF: -93 }, 'io'],
  [360, { aN: 126, eN: 0.8, w: 156, aF: 96, eF: 0.5, hF: -60, handF: 'fist' }, 'back'], [380, { aN: 121, w: 150 }, 'io'], [386, { ...DOCKED, aN: 132, w: 166, aF: 94, eF: 0.5, hF: -60 }, 'io'],
  ...swing(386, SWING.front), ...swing(414, SWING.back),
]);

// ── Chain work ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The crescent on a level circle around the raised hand, like a rotor, from angle `a` to angle `b` (0 = in front, 90 = toward the viewer, 180 = behind)
 * during the time t0 .. t1. Seen from the side that is a flat ellipse: the chain gets short while it points at the viewer, below the hand, and away
 * from them, above it.
 */
const FLAT = 0.2, STEP = 22.5;
function rotor(t0, t1, a, b, length) {
  const keys = [];
  for (let turn = a; turn <= b; turn += STEP) {
    const x = Math.cos(turn * Math.PI / 180), y = Math.sin(turn * Math.PI / 180) * FLAT, flat = Math.atan2(y, x) * 180 / Math.PI;
    keys.push([t0 + (t1 - t0) * (turn - a) / (b - a), { cL: length * Math.hypot(x, y), cA: turn + ((flat - turn) % 360 + 540) % 360 - 180, cR: turn * 0.3 }, 'lin']);
  }
  return keys;
}

// ── Dashing, landing and flying ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Every landing is the end of a routine: down, up on the toes, both arms to the sky, a moment for the judges.
const LAND = {
  kind: 'once', frames: 27, linger: true, blend: 3, hold: 0, lag: { armN: 1, armF: 1.5, head: 1 },
  keys: [
    [0, { hipX: 0, hipY: 4, hip: 4, spine: 5, chest: 3, head: -4, twist: -0.3, hipTwist: -0.15, aN: 200, eN: 0.92, aF: -30, eF: 0.9, lNx: -15, lNy: 0, lNr: 10, lFx: 15, lFy: 0, lFr: 8, face: 'neutral' }],
    [2, { hipY: 18, hip: 13, spine: 11, chest: 6, head: -16, lNr: 4, lFr: 0 }, 'lin'],
    [4, { hipX: -2, hipY: 24, hip: 20, spine: 18, chest: 11, head: -30, aN: 138, eN: 0.96, aF: 48, eF: 0.92, lNr: 18 }, 'out'],
    [6, { hipY: 23, aN: 130, aF: 54 }, 'io'],
    [11, { hipX: -3, hipY: 0.5, hip: -5, spine: -5, chest: -9, neck: -2, head: 2, twist: -0.66, hipTwist: -0.4, lNx: -13, lNr: 12, lFx: 13, lFr: 10, face: 'happy', handN: 'open', handF: 'open' }, 'out'],
    [12, { aN: 224, eN: 1.02, hN: 0, aF: -46, eF: 1.02, hF: 0 }, 'io'], // the arms follow the body up
    [18, { hipY: 2, aN: 220, aF: -42, lNr: 4, lFr: 2 }, 'io'],
    [22, { hipY: 10, hip: 0, spine: 2, chest: 1, head: 0, aN: 160, eN: 0.7, aF: 0, eF: 0.7, face: 'neutral', handN: 'fist', handF: 'fist' }, 'io'],
    [27, { ...STANCE }, 'io'],
  ],
};

// Rolls up into a ball, goes round once, and bursts open: a star, with everything crackling.
const AIR_JUMP = {
  kind: 'once', frames: 26, blend: 3, hold: 0, lag: { head: 0.5 },
  keys: [
    [0, { spin: -6, hipX: 0, hipY: 0, hip: 0, spine: -3, chest: -5, head: 2, twist: 0, hipTwist: -0.1, aN: -70, eN: 0.9, aF: -50, eF: 0.9, gN: 100, xN: 1, lNr: 48, gF: 84, xF: 0.98, lFr: 44, glow: 0, face: 'effort', handN: 'fist', handF: 'fist' }],
    [3, { spin: 8 }, 'sp'],
    [6, { hip: 20, spine: 26, chest: 20, neck: 8, head: 16, aN: 52, eN: 0.52, aF: 48, eF: 0.5, gN: 40, xN: 0.38, lNr: 16, gF: 24, xF: 0.36, lFr: 12 }, 'io'],
    [8, { spin: 100 }, 'sp'],
    [13, { spin: 210 }, 'sp'],
    [15, { hip: 22, spine: 28, chest: 20, neck: 8, head: 16, aN: 56, eN: 0.5, aF: 52, eF: 0.48, gN: 37, xN: 0.36, gF: 22, xF: 0.34, glow: 0.2 }, 'io'],
    [18, { spin: 318 }, 'sp'],
    [19, { hip: -2, spine: -7, chest: -9, neck: -3, head: 4, twist: -0.7, hipTwist: -0.5, aN: 218, eN: 1.02, aF: -38, eF: 1.02, gN: 132, xN: 1, lNr: 30, gF: 46, xF: 1, lFr: 12, glow: 1, face: 'happy', handN: 'open', handF: 'open' }, 'io'],
    [23, { spin: 356, aN: 214, aF: -34, gN: 129, gF: 49, glow: 0.6 }, 'out'],
    [26, { spin: 360, hip: 7, spine: 1, chest: -5, neck: 0, head: -6, twist: 0.1, hipTwist: -0.3, aN: 150, eN: 0.94, aF: -39, eF: 0.95, gN: 120, xN: 0.97, lNr: 46, gF: 38, xF: 0.7, lFr: 24, glow: 0, face: 'effort' }, 'io'],
  ],
  events: [[17, 'fx', { name: 'tavi.starburst', at: 'center' }]],
};

// Barefoot people do not walk on their heels. The ball lands, the heel follows and bounces off again, and on every step they nearly take off.
// (A foot that lands flat or on its ball also stays where it is when they change their mind and turn around on it.)
const WALK = {
  kind: 'gait', speed: 4.4, stride: 104, duty: 0.58, reach: 27,
  leg: [
    [0, { r: 16 }],                            // contact: on the ball
    [0.09, { r: 3 }],                          // down: the heel kisses the floor
    [0.3, { r: 6 }],                           // passing
    [0.46, { r: 28 }],                         // up: already on the toes again
    [0.58, { r: 52 }],
    [0.66, { x: -29, y: -12, r: 60 }],
    [0.79, { x: 0, y: -11, r: 30 }],
    [0.91, { x: 28, y: -8, r: 12 }],           // toes first, as if the floor were hot
  ],
  arm: [[0, { a: 126, e: 0.82, h: -8 }], [0.25, { a: 92, e: 0.84, h: -12 }], [0.5, { a: 44, e: 0.74, h: -26 }], [0.75, { a: 86, e: 0.82, h: -14 }]],
  body: [
    [0, { hipX: 0, hipY: 5, hip: 3, spine: 4, chest: 2, neck: 2, head: -7, twist: -0.14, hipTwist: -0.04 }],
    [0.09, { hipY: 8.6, spine: 7, head: -11 }],
    [0.29, { hipY: 2.4, spine: 3, head: -5 }],
    [0.4, { hipY: 0.8, spine: 2, head: -4 }],
  ],
  sway: { twist: -0.36, hipTwist: 0.28 },
};

// The dash, backward: side on, both soles flat on the floor, hanging back against their own speed, and the hair collects what the friction gives.
const SKID = {
  kind: 'once', frames: 18, linger: true, blend: 3, lag: { armN: 1, armF: 2, head: 1.5 },
  keys: [
    [0, { hipX: -8, hipY: 13, hip: -10, spine: -6, chest: -2, head: 10, twist: -0.6, hipTwist: -0.45, aN: 66, eN: 0.82, aF: -22, eF: 0.88, hF: -20, lNx: -14, lNy: 0, lNr: 26, lFx: 30, lFy: 0, lFr: 2, glow: 0.2, face: 'effort', handN: 'open', handF: 'open' }],
    [4, { hipX: -12, hipY: 19, hip: -18, spine: -9, chest: -2, head: 19, twist: -0.8, aN: 30, eN: 0.94, aF: -42, eF: 0.98, lNx: -19, lNr: 12, lFx: 30, lFr: 0, glow: 0.8 }, 'out'],
    [8, { hipX: -11, hipY: 19, hip: -14, head: 15, aN: 24, aF: -34, lFx: 30, lFy: 0, lFr: 0, glow: 0.5 }, 'io'],
    [12, { hipX: 3, hipY: 9, hip: 7, spine: 9, chest: 7, head: -15, twist: -0.25, aN: 96, eN: 0.66, aF: 34, eF: 0.62, lFx: 28, lFy: -6, lFr: 8, glow: 0, face: 'neutral', handN: 'fist', handF: 'fist' }, 'io'],
    [18, { ...STANCE }, 'io'],
  ],
};

// Like wool socks on a carpet: they ride their own static, side on like a surfer, and both feet stay on the floor. No foot is locked, the slide is meant.
const DASH = {
  kind: 'once', frames: 11, blend: 3, lag: { head: 0.6, armF: 0.6 }, contacts: { N: [], F: [] },
  keys: [
    [0, { hipX: -7, hipY: 17, hip: 14, spine: 13, chest: 8, head: -28, twist: -0.4, hipTwist: 0.1, aN: 118, eN: 0.6, aF: 40, eF: 0.56, lNx: -18, lNy: 0, lNr: 26, lFx: 12, lFy: -5, lFr: 8, glow: 0.3, face: 'effort', handN: 'open', handF: 'open' }],
    [2.5, { hipX: 0, hipY: 20, hip: 16, spine: 3, chest: 0, head: -18, twist: -0.95, hipTwist: -0.7, aN: 206, eN: 0.98, hN: -16, aF: 2, eF: 1.02, hF: -14, lNx: -36, lNy: 0, lNr: 12, lFx: 31, lFy: 0, lFr: 0, glow: 0.8 }, 'out3'],
    [8, { hipX: 2, hipY: 18, hip: 13, head: -15, aN: 200, aF: -3, lNx: -34, lFx: 31, lFy: 0, glow: 0.5, face: 'happy' }, 'lin'],
    [11, { hipX: 0, hipY: 11, hip: 13, spine: 7, chest: 2, head: -16, twist: -0.1, hipTwist: 0, aN: 140, eN: 0.66, hN: 0, aF: 30, eF: 0.7, hF: -20, lNx: -30, lNy: -10, lNr: 50, lFx: 26, lFy: 0, lFr: 0, glow: 0, face: 'neutral', handN: 'fist', handF: 'fist' }, 'io'],
  ],
  events: [[1, 'fx', 'tavi.static']],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Sitting on their heels, a dumpling in one hand, the other arm over the knee. */
const SQUAT = { hipX: -8, hipY: 29, hip: 8, spine: 14, chest: 8, neck: 4, head: -14, twist: -0.4, hipTwist: -0.2, aN: 58, eN: 0.84, hN: -56, aF: 62, eF: 0.84, hF: 10, lNx: -7, lNy: 0, lNr: 30, lFx: 12, lFy: 0, lFr: 24 };
const jiggle = t => [[t, { hipY: 27.4, lNr: 35, lFr: 19 }, 'io'], [t + 4, { hipY: 29.4, lNr: 28, lFr: 25 }, 'io']];

// A good seat, a good view, and time for a bite. The heels do not know that it is a break.
const RESPAWN = {
  kind: 'loop', frames: 128, look: 0.5, hold: 0, lag: { head: 2 }, breath: 0.6,
  keys: [
    [0, { ...SQUAT, draw: SNACK.near, face: 'neutral', handN: 'open', handF: 'relaxed' }],
    ...jiggle(6), ...jiggle(14), ...jiggle(22), [27, { aN: 61, eN: 0.82, hN: -56, head: -12 }, 'io'],
    // A bite, and the hand is out of the way again.
    [34, { hipY: 28, aN: 26, eN: 0.6, hN: -50, head: -4 }, 'io'],
    [36, { draw: SNACK.chew }, 'hold'],
    [41, { hipY: 29, aN: 84, eN: 0.7, hN: 10, head: -12, handN: 'relaxed' }, 'out'],
    ...jiggle(44), ...jiggle(52), ...jiggle(60), [65, { draw: 0, aN: 87, eN: 0.7, aF: 62, eF: 0.84, hF: 10, head: -14, twist: -0.4 }, 'hold'],
    // Ooh, right in the face! Somebody down there has missed a step.
    [72, { hipX: 2, hipY: 20, hip: 18, spine: 16, chest: 8, neck: 4, head: -10, twist: -0.1, aF: 38, eF: 1, hF: 0, aN: 128, eN: 0.6, face: 'happy', handF: 'point', handN: 'fist' }, 'back'],
    [80, { hipY: 23, head: -2, aF: 45 }, 'io'], [88, { hipY: 20.5, head: -10, aF: 37 }, 'io'],
    [100, { ...SQUAT, twist: -0.8, aN: 140, eN: 0.56, hN: 20, head: 2, face: 'neutral', handN: 'open', handF: 'relaxed' }, 'io'],
    [103, { draw: SNACK.near }, 'hold'],
    [116, { ...SQUAT }, 'io'],
  ],
};

// One dumpling goes up in the air and down the hatch. The second one is for you. Is it?
const TAUNT = {
  kind: 'once', frames: 118, look: 0, hold: 0, lag: { head: 1.5 },
  keys: [
    [0, { ...STANCE, draw: 0, glow: 0, face: 'neutral' }],
    [9, { hipX: -3, hipY: 10, hip: 2, spine: 6, chest: 6, neck: 4, head: 6, twist: -0.75, hipTwist: -0.4, aN: 138, eN: 0.56, hN: 30, aF: 14, eF: 0.6, lFr: 0, handN: 'open' }, 'io'],   // into the steamer
    [11, { draw: SNACK.near }, 'hold'],
    [18, { hipX: 0, hipY: 12, hip: 5, spine: 4, chest: 2, head: -6, twist: -0.3, aN: 36, eN: 0.56, hN: -54, aF: 100, eF: 0.5 }, 'io'],
    [22, { hipX: -1, hipY: 2, hip: -4, spine: -5, chest: -7, neck: -6, head: -14, twist: -0.5, aN: -24, eN: 0.8, hN: -30, aF: 112, eF: 0.56, lNr: 18, lFr: 18 }, 'in'],     // up it goes
    [23, { draw: SNACK.toss }, 'hold'],
    [29, { hipX: -4, hipY: 5, spine: -7, chest: -9, neck: -8, head: -20, aN: 60, eN: 0.6, aF: 120, eF: 0.6, lNr: 0, lFr: 0 }, 'io'],                                        // mouth open
    [37, { hipX: -3, hipY: 3, neck: -7, head: -18, draw: SNACK.caught, face: 'effort' }, 'lin'],
    [38, { draw: SNACK.chew }, 'hold'],
    [40, { hipX: 0, hipY: 13, hip: 4, spine: 8, chest: 6, neck: 4, head: 8, twist: -0.3, aN: 78, eN: 0.5, hN: -30, aF: 84, eF: 0.5, face: 'happy' }, 'out'],                // chomp
    [45, { hipY: 8, head: 2 }, 'io'], [50, { hipY: 11, head: 8 }, 'io'], [54, { hipY: 8, head: 4, twist: -0.6 }, 'io'],
    [55, { draw: 0 }, 'hold'],
    [60, { hipX: -3, hipY: 10, hip: 2, spine: 6, chest: 6, head: 4, twist: -0.75, aN: 138, eN: 0.56, hN: 30, aF: 14, eF: 0.6, handN: 'open', face: 'neutral' }, 'io'],       // and another one
    [61, { draw: SNACK.near }, 'hold'],
    [69, { hipX: 7, hipY: 9, hip: 13, spine: 8, chest: 2, neck: 2, head: -10, twist: 0.3, hipTwist: 0.1, aN: 6, eN: 0.96, hN: -36, aF: 148, eF: 0.62, lNr: 26 }, 'back'],     // for you!
    [78, { hipY: 10.4, head: -5, aN: 9 }, 'io'], [86, { hipY: 9, head: -11, aN: 6 }, 'io'],
    [91, { hipX: -4, hipY: 5, hip: -6, spine: -2, chest: 0, neck: 4, head: 10, twist: -0.3, hipTwist: -0.2, aN: 10, eN: 0.5, hN: -40, aF: 120, eF: 0.5, lNr: 0 }, 'in'],      // nope
    [92, { draw: SNACK.chew, face: 'happy' }, 'hold'],
    [97, { hipX: -6, hipY: 8, hip: -7, spine: -1, chest: -2, neck: 0, head: 10, twist: -0.6, aN: 150, eN: 0.62, hN: -70, aF: -12, eF: 0.78, hF: -60, handF: 'open' }, 'out'],   // too slow
    [102, { hipY: 5, head: 5 }, 'io'], [107, { hipY: 8, head: 11 }, 'io'], [110, { hipY: 6, head: 6 }, 'io'],
    [111, { draw: 0 }, 'hold'],
    [118, { ...STANCE, face: 'neutral' }, 'io'],
  ],
  events: [[10, 'sfx', 'pickup'], [10, 'fx', 'tavi.steam'], [22, 'sfx', 'swing.unarmed'], [38, 'sfx', 'catch'], [38, 'fx', { name: 'tavi.crumbs', at: 'head' }], [60, 'sfx', 'pickup'], [60, 'fx', 'tavi.steam'], [92, 'sfx', 'catch'], [92, 'fx', { name: 'tavi.crumbs', at: 'head' }]],
};

// A backflip, and the sky applauds: lightning right behind them, hair on end. Did you SEE that?!
const VICTORY = {
  kind: 'loop', frames: 176, look: 0, hold: 0, lag: { head: 1.5 }, breath: 0.4,
  keys: [
    [0, { y: 0, spin: 0, hipX: -2, hipY: 18, hip: 14, spine: 12, chest: 8, neck: 0, head: -20, twist: -0.3, hipTwist: -0.2, aN: 128, eN: 0.86, hN: 0, aF: 96, eF: 0.8, hF: 0, lNx: -14, lNy: 0, lNr: 10, lFx: 14, lFy: 0, lFr: 8, glow: 0, face: 'effort', handN: 'fist', handF: 'fist' }, 'io'],
    [6, { hipY: 22, hip: 18, spin: 0, y: 0, aN: 136, aF: 106 }, 'io'],
    [10, { y: -22, spin: -24, hipX: 0, hipY: -2, hip: -10, spine: -10, chest: -8, head: 8, aN: -96, eN: 0.98, aF: -70, eF: 0.98, lNx: -16, lNy: -4, lNr: 52, lFx: 6, lFy: -8, lFr: 46 }, 'in'],
    [18, { y: -62, spin: -170, hipY: 0, hip: 18, spine: 18, chest: 14, head: 8, aN: 60, eN: 0.6, aF: 52, eF: 0.6, lNx: 12, lNy: -42, lNr: 20, lFx: 22, lFy: -46, lFr: 14 }, 'lin'],
    [26, { y: -26, spin: -330, hipY: 2, hip: 6, spine: 6, chest: 4, head: -8, aN: 196, eN: 0.9, aF: -26, eF: 0.9, lNx: -10, lNy: -8, lNr: 20, lFx: 16, lFy: -10, lFr: 4 }, 'lin'],
    // Stuck the landing. Nobody moves.
    [30, { y: 0, spin: -360, hipX: 0, hipY: 20, hip: 12, spine: 10, chest: 6, head: -18, twist: -0.4, aN: 174, eN: 0.96, aF: 2, eF: 0.96, lNx: -24, lNy: 0, lNr: 0, lFx: 24, lFy: 0, lFr: 0, handN: 'open', handF: 'open' }, 'in'],
    [39, { hipY: 21, glow: 0 }, 'io'],
    // Now.
    [44, { hipX: -3, hipY: 1.5, hip: -5, spine: -6, chest: -9, neck: -2, head: 3, twist: -0.66, hipTwist: -0.44, aN: 224, eN: 1.02, hN: 0, aF: -48, eF: 1.02, hF: 0, glow: 1, lNx: -18, lFx: 17, face: 'happy' }, 'back'],
    [58, { hipY: 3.6, aN: 219, aF: -44, glow: 1 }, 'io'],
    [66, { hipY: 9, spine: -1, chest: -3, head: 4, aN: 232, eN: 0.84, aF: -56, eF: 0.82 }, 'io'],
    [73, { hipY: 2, spine: -6, chest: -9, head: 0, aN: 222, eN: 1.02, aF: -46, eF: 1.02, glow: 1 }, 'out'],
    [84, { hipY: 3.4, aN: 225, aF: -49 }, 'io'],
    // The finger goes to the sky, the other fist to the hip: that was for me.
    [94, { hipX: -7, hipY: 4, hip: -9, spine: 0, chest: -2, neck: 0, head: -2, twist: -0.72, aN: 480, eN: 0.48, hN: 30, aF: -70, eF: 1.02, hF: 0, glow: 0.8, lFr: 0, handN: 'fist', handF: 'point' }, 'back'],
    [104, { hipY: 6, head: 4, aF: -64 }, 'io'], [112, { hipY: 3.4, head: -3, aF: -72, eF: 1.03 }, 'io'], [122, { hipY: 6, head: 4, aF: -64, glow: 0.3 }, 'io'], [132, { hipY: 3.6, head: -2, aF: -71, glow: 0 }, 'io'],
    [150, { hipY: 5, head: 2, aN: 478, aF: -66, face: 'happy' }, 'io'],
    [160, { hipX: -2, hipY: 8, hip: 2, spine: 4, chest: 2, head: -8, aN: 456, eN: 0.8, hN: 0, aF: 30, eF: 0.7, lNx: -14, lFx: 14, face: 'effort', handF: 'fist' }, 'io'],
    [176, { y: 0, spin: -360, hipX: -2, hipY: 18, hip: 14, spine: 12, chest: 8, neck: 0, head: -20, twist: -0.3, hipTwist: -0.2, aN: 488, eN: 0.86, hN: 0, aF: 96, eF: 0.8, hF: 0, lNx: -14, lNy: 0, lNr: 10, lFx: 14, lFy: 0, lFr: 8, glow: 0 }, 'io'],
  ],
  events: [[8, 'sfx', 'jump'], [30, 'sfx', 'land.hard'], [42, 'sfx', 'sig.thunder'], [42, 'fx', 'tavi.encore']],
};

// Flat on the back like a starfish, hair smoking. A finger goes up: okay, okay, best of five?
const DEFEAT = {
  kind: 'loop', frames: 168, look: 0, hold: 0, blend: 14, lag: { head: 3 }, breath: 1,
  keys: [
    [0, { spin: -90, y: 45, hipX: 0, hipY: 0, hip: 4, spine: 2, chest: 0, neck: 4, head: 8, twist: -0.6, hipTwist: -0.3, aN: 268, eN: 0.98, hN: 0, aF: -84, eF: 0.96, hF: 0, gN: 94, xN: 0.98, lNr: -14, gF: 62, xF: 0.74, lFr: -4, glow: 0, face: 'ko', handN: 'open', handF: 'open' }],
    [30, { chest: -3, hip: 3 }, 'io'], [56, { chest: 1, hip: 4 }, 'io'],
    [66, { aF: -84, eF: 0.96, face: 'ko' }, 'io'],
    [76, { aF: 2, eF: 0.9, hF: 6, neck: 10, head: 16, chest: 4, face: 'neutral', handF: 'point' }, 'back'],
    [86, { aF: -8, hF: -14 }, 'io'], [94, { aF: 10, hF: 16 }, 'io'], [102, { aF: -8, hF: -14 }, 'io'], [110, { aF: 8, hF: 12 }, 'io'], [122, { aF: 2, eF: 0.92, hF: 0 }, 'io'],
    [130, { aF: -84, eF: 0.96, neck: 4, head: 8, chest: 0, face: 'ko', handF: 'open' }, 'in'],
    [134, { aF: -74 }, 'out'], [139, { aF: -85 }, 'in'],
  ],
  events: [[20, 'fx', 'tavi.smoke'], [100, 'fx', 'tavi.smoke']],
};

// Number ten. They wait for it, it comes, they count along.
const INTRO = {
  kind: 'once', frames: 112, look: 0.2, hold: 0, blend: 1, lag: { head: 1 },
  keys: [
    [0, { y: -1200, spin: 0, hipX: 0, hipY: 24, hip: 22, spine: 18, chest: 12, neck: 4, head: -8, twist: 0.1, hipTwist: 0, aN: 72, eN: 0.96, hN: 0, aF: 188, eF: 0.94, hF: 0, lNx: -22, lNy: 0, lNr: 40, lFx: 20, lFy: 0, lFr: 0, glow: 1, face: 'ko', handN: 'open', handF: 'open' }],
    [8, { y: 0 }, 'hold'],
    [9, { hipY: 27, hip: 26, aN: 76 }, 'out'],
    [26, { hipY: 25, hip: 24, aF: 184, glow: 1 }, 'io'],
    // Up, swaying, stars going round.
    [38, { hipX: -4, hipY: 5, hip: -5, spine: 2, chest: 2, neck: 2, head: 6, twist: -0.4, hipTwist: -0.2, aN: 100, eN: 0.9, aF: 70, eF: 0.9, lNx: -16, lNr: 0, lFx: 16, glow: 0.9, handN: 'relaxed', handF: 'relaxed' }, 'io'],
    [46, { hipX: 4, hipY: 6, hip: 4, head: -8, glow: 0.8 }, 'io'],
    // A shake of the head like a wet dog.
    [50, { hipX: 0, head: 14, headTurn: -0.9, glow: 0.5, face: 'hurt' }, 'io'], [53, { head: -12, headTurn: 0.9 }, 'io'], [56, { head: 12, headTurn: -0.9, glow: 0.2 }, 'io'], [59, { head: -8, headTurn: 0.6, glow: 0 }, 'io'],
    [64, { hipX: -1, hipY: 11, hip: 4, spine: 6, chest: 4, head: -6, headTurn: 0, aN: 60, eN: 0.5, aF: 40, eF: 0.5, face: 'neutral', handN: 'fist', handF: 'fist' }, 'io'],
    // TEN!
    [70, { hipX: -4, hipY: 2, hip: -5, spine: -5, chest: -8, neck: -2, head: 2, twist: -0.66, hipTwist: -0.4, aN: 221, eN: 0.98, hN: 10, aF: -42, eF: 0.98, hF: -20, face: 'happy', handN: 'open', handF: 'open' }, 'back'],
    [80, { hipY: 5, aN: 226, aF: -47 }, 'io'], [86, { hipY: 2.4, aN: 219, aF: -41 }, 'io'], [94, { hipY: 4, aN: 223 }, 'io'],
    [101, { hipY: 14, hip: 2, spine: 5, chest: 3, head: -6, aN: 122, eN: 0.7, aF: 30, eF: 0.6, face: 'neutral', handN: 'fist', handF: 'fist' }, 'in'],
    [112, { ...STANCE }, 'out'],
  ],
  events: [[5, 'fx', 'tavi.strike'], [7, 'sfx', 'sig.thunder'], [9, 'sfx', 'land.hard'], [30, 'fx', 'tavi.smoke'], [52, 'sfx', 'swing.unarmed'], [70, 'sfx', 'swing.unarmed']],
};

// ── Being hit, and holding on ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A star with six points, hair included, and all of them are busy. The first half of every round hurts, the second half is rather fun.
const TUMBLE = {
  kind: 'loop', frames: 22, blend: 1, look: 0, lag: { head: 1 },
  keys: [
    [0, { hipX: 0, hipY: -3, hip: 2, spine: -7, chest: -8, neck: -2, head: 2, twist: -0.8, hipTwist: -0.5, aN: 172, eN: 1.02, hN: -10, aF: -24, eF: 1.02, hF: 10, wO: 0, gN: 138, xN: 1, lNr: 10, gF: 34, xF: 0.98, lFr: -10, glow: 1, face: 'hurt', handN: 'open', handF: 'open' }],
    [6, { hip: 8, chest: -3, head: -10, twist: -0.55, aN: 136, eN: 0.96, hN: 24, aF: -64, eF: 0.96, hF: -24, gN: 116, xN: 0.86, lNr: 34, gF: 50, xF: 1, lFr: 8 }],
    [11, { hipY: 0, hip: 0, chest: -10, head: 6, twist: -0.9, aN: 168, eN: 1.02, hN: -10, aF: -36, eF: 1.02, hF: 10, gN: 146, xN: 1, lNr: 10, gF: 22, xF: 0.9, lFr: 0, face: 'happy' }],
    [17, { hip: -4, chest: -8, head: 8, twist: -0.7, aN: 198, eN: 0.96, hN: -34, aF: 4, eF: 0.98, hF: 34, gN: 130, xN: 0.98, gF: 46, xF: 0.92, lFr: 4 }],
  ],
};

// Folded up around the blow like a pocket knife: whatever can point forward points forward. Then they spring open and row with both arms.
const HURT_HEAVY = {
  kind: 'once', frames: 26, blend: 1, look: 0, lag: { head: 0.6 },
  keys: [
    [0, { hipX: -8, hipY: 4, hip: 12, spine: 20, chest: 14, neck: -10, head: -42, twist: -0.3, hipTwist: -0.2, aN: 2, eN: 0.96, hN: 10, aF: -34, eF: 0.98, hF: 10, wO: 0, gN: 56, xN: 0.98, lNr: -14, gF: 34, xF: 1, lFr: -20, glow: 1, face: 'hurt', handN: 'open', handF: 'open' }],
    [6, { hipX: -17, hipY: 0, hip: 14, spine: 25, chest: 18, head: -50, aN: -12, eN: 1.04, aF: -52, eF: 1.04, gN: 34, xN: 1.03, gF: 14, xF: 1.03 }, 'out'],
    [10, { hipX: -16, hip: 10, aN: -18, aF: -56, gN: 38, gF: 18 }, 'io'],
    [16, { hipX: -4, hipY: -2, hip: 0, spine: -9, chest: -10, neck: -2, head: 6, twist: -0.8, hipTwist: -0.5, aN: -120, eN: 1, hN: -20, aF: -70, eF: 1, hF: 0, gN: 132, xN: 0.98, gF: 38, xF: 0.96, lNr: 20, lFr: 0 }, 'io'],
    [21, { hip: 4, spine: -2, chest: -5, head: -4, aN: -206, eN: 0.98, aF: 14, eF: 0.98, hF: -20, gN: 118, xN: 0.8, gF: 58, xF: 0.94, glow: 0.4 }, 'io'],
    [26, { hipX: 0, hipY: 0, hip: 2, spine: 5, chest: 3, neck: 2, head: -2, twist: -0.36, hipTwist: -0.24, aN: -156, eN: 0.9, hN: -16, aF: -27, eF: 0.9, hF: -24, gN: 109, xN: 0.86, lNr: 14, gF: 66, xF: 0.8, lFr: 4, glow: 0 }, 'io'],
  ],
};

// A wall is a floor that somebody has put up. The feet run on and the rest has to follow; then they catch hold, and there is time for a grin.
const WALL = {
  kind: 'loop', frames: 72, look: 0, hold: 0, lag: { head: 1.5 },
  keys: [
    [0, { hipX: -21, hipY: 4, hip: -10, spine: 2, chest: 2, neck: 2, head: 4, headTurn: -1, twist: -0.1, hipTwist: -0.2, aN: 14, eN: 0.82, hN: -50, aF: -30, eF: 1, hF: -30, wO: 0, lNx: 12, lNy: -10, lNr: -80, lFx: 13, lFy: -46, lFr: -84, glow: 0.2, face: 'effort', handN: 'open', handF: 'open' }],
    [5, { hipY: 6, lNx: -2, lNy: -30, lNr: -40, lFx: 13, lFy: -28 }], [10, { hipY: 4, lNx: 13, lNy: -46, lNr: -84, lFx: 12, lFy: -10, lFr: -80 }],
    [15, { hipY: 6, lNx: 13, lNy: -28, lFx: -2, lFy: -30, lFr: -40 }], [20, { hipY: 4, lNx: 12, lNy: -10, lNr: -80, lFx: 13, lFy: -46, lFr: -84 }],
    [25, { hipY: 8, lNx: -2, lNy: -22, lNr: -40, lFx: 13, lFy: -38 }], [31, { hipX: -25, hipY: 14, hip: -18, chest: 6, head: 8, aN: 2, eN: 0.96, aF: -38, eF: 1.04, lNx: 13, lNy: -16, lNr: -84, lFx: 13, lFy: -42, face: 'happy' }, 'out'],
    [40, { hipY: 10, head: 14 }], [50, { hipY: 14, head: 8 }], [60, { hipX: -25, hipY: 10.5, hip: -18, chest: 6, head: 14, aN: 2, eN: 0.96, aF: -38, eF: 1.04, lNx: 13, lNy: -16, lNr: -84, lFx: 13, lFy: -42, face: 'happy' }], [66, { hipY: 14, face: 'effort' }],
  ],
};

// The biggest a small person can be, with the current still on.
const KO = {
  kind: 'loop', frames: 12, blend: 1, look: 0,
  keys: [
    [0, { hipX: 0, hipY: -10, hip: 0, spine: -4, chest: -6, neck: -3, head: 2, twist: -0.95, hipTwist: -0.8, aN: 204, eN: 1.06, hN: 0, aF: -34, eF: 1.06, hF: 0, wO: 0, gN: 152, xN: 1.02, lNr: 10, gF: 26, xF: 1.02, lFr: 10, sx: 1, sy: 1, glow: 1, face: 'ko', handN: 'open', handF: 'open' }],
    [3, { aN: 212, aF: -42, gN: 147, gF: 31, head: 8, sx: 1.05, sy: 1.05 }], [6, { aN: 202, aF: -32, gN: 154, gF: 24, head: -2, sx: 0.99, sy: 0.99 }], [9, { aN: 210, aF: -40, gN: 148, gF: 30, head: 6, sx: 1.05, sy: 1.05 }],
  ],
};

// Zap. Off the floor with both feet, and shake it off like water. Again?
const HURT_LIGHT = {
  kind: 'once', frames: 18, blend: 1, look: 0, lag: { head: 0.5 },
  keys: [
    [0, { hipX: -5, hipY: 4, hip: -6, spine: -9, chest: -11, neck: -7, head: -12, headTurn: 0, twist: -0.5, hipTwist: -0.2, aN: 150, eN: 0.96, hN: -10, aF: -18, eF: 0.96, hF: 10, lNx: -20, lNy: 0, lNr: 14, lFx: 18, lFy: 0, lFr: -10, glow: 0.9, face: 'hurt', handN: 'open', handF: 'open' }],
    [4, { hipX: -9, hipY: -2, hip: -10, chest: -8, neck: 0, head: 6, aN: 170, aF: -36, lNx: -24, lNy: -9, lNr: 34, lFx: 17, lFy: -12, lFr: -16 }, 'out'],
    [8, { hipX: -7, hipY: 13, hip: 0, spine: 4, chest: 4, head: -4, headTurn: -0.8, aN: 138, eN: 0.8, aF: 10, eF: 0.8, lNx: -22, lNy: 0, lNr: 0, lFx: 17, lFy: 0, lFr: 0, glow: 0.4 }, 'in'],
    [11, { hipY: 11, head: 8, headTurn: 0.8 }, 'io'], [14, { hipY: 8, head: -2, headTurn: -0.5, aN: 126, eN: 0.6, aF: -10, glow: 0.1, face: 'neutral', handN: 'fist', handF: 'fist' }, 'io'],
    [18, { ...STANCE, glow: 0 }, 'io'],
  ],
};

export default {
  idle: IDLE,
  walk: WALK,

  // ── Running ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // A sprint that is far too excited for its short legs: knees up to the belt, fists pumping past the ears, chest out.
  run: {
    kind: 'gait', speed: 8, stride: 176, duty: 0.3, reach: 22,
    leg: [
      [0, { r: -8 }],                            // contact, nearly flat: they run on the balls of their feet
      [0.05, { r: 2 }],
      [0.16, { r: 12 }],                         // passing
      [0.3, { r: 66 }],                          // push off
      [0.37, { x: -38, y: -14, r: 86 }],
      [0.46, { x: -36, y: -27, r: 106 }],        // heel to the seat
      [0.56, { x: -16, y: -30, r: 86 }],
      [0.66, { x: 8, y: -28, r: 44 }],
      [0.77, { x: 27, y: -24, r: 8 }],           // the knee comes up high
      [0.9, { x: 33, y: -9, r: -12 }],
    ],
    arm: [
      [0, { a: 158, e: 0.58, h: 8 }], [0.25, { a: 92, e: 0.46, h: -10 }], [0.5, { a: -5, e: 0.82, h: -40 }], [0.75, { a: 70, e: 0.44, h: -16 }],
    ],
    body: [
      [0, { hipX: 0, hipY: 8, hip: 12, spine: 5, chest: -1, neck: 0, head: -12, twist: -0.1, hipTwist: 0, face: 'neutral' }],   // contact
      [0.06, { hipY: 12.5, spine: 8, head: -15 }],                                                         // down
      [0.17, { hipY: 6, spine: 5, head: -12 }],                                                            // passing
      [0.3, { hipY: -2, spine: 2, head: -8 }],                                                             // up
      [0.4, { hipY: -3.5, spine: 2, head: -8 }],                                                           // off the ground
    ],
    sway: { twist: -0.62, hipTwist: 0.44 },
  },

  skid: SKID,
  dash: DASH,

  // ── The same with weapons ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // Gauntlets are hands, so the fists only need a guard of their own while standing. With the scythe the near hand is busy: the crescent docks on
  // its handle and the far hand does the acting.

  land: LAND,
  airJump: AIR_JUMP,
  respawn: RESPAWN,
  taunt: TAUNT,
  victory: VICTORY,
  defeat: DEFEAT,
  intro: INTRO,

  // The guard of fists.js, but it pumps with the legs.
  'fists.hold': { ...fists.hold, sway: 0.9 },
  'fists.idle': standing(BACK_GUARD, FRONT_GUARD),
  'fists.dash': DASH,
  'scythe.idle': SCYTHE_IDLE,

  // The rod goes up to the sky with them.
  'scythe.land': dress(LAND, { 0: { ...DOCKED, w: 178 }, 4: { aN: 156, w: 164 }, 6: { aN: 150, w: 168 }, 11: { w: 266, handN: 'grip' }, 18: { w: 270 }, 22: { ...DOCKED, w: 250 }, 27: { ...SCYTHE, w: 344 } }),
  'scythe.airJump': dress(AIR_JUMP, { 0: { ...DOCKED, w: -90 }, 6: { w: -18 }, 15: { w: -8 }, 19: { w: -140, handN: 'grip' }, 23: { w: -146 }, 26: { w: -176 } }),
  // The scythe lies behind them, lunch is in the other hand.
  'scythe.respawn': rearm(farHanded(RESPAWN), [
    [0, { ...DOCKED, aN: 130, eN: 0.8, hN: 0, w: 212, aF: 46, eF: 0.8, hF: -56, handF: 'open' }],
    [27, { aN: 134, aF: 50, eF: 0.78, hF: -56 }, 'io'], [34, { aF: 14, eF: 0.62, hF: -50 }, 'io'], [41, { aF: 66, eF: 0.8, hF: 10, handF: 'relaxed' }, 'out'], [65, { aN: 134, eN: 0.8, w: 212, aF: 68, eF: 0.8, hF: 10 }, 'io'],
    [72, { aN: 146, eN: 0.9, w: 188, aF: 38, eF: 1, hF: 0, handF: 'point' }, 'back'], [80, { aF: 45 }, 'io'], [88, { aN: 140, w: 186, aF: 37 }, 'io'],
    [100, { aN: 130, eN: 0.8, w: 206, aF: 134, eF: 0.62, hF: 20, handF: 'open' }, 'io'], [116, { aN: 130, w: 212, aF: 46, eF: 0.8, hF: -56 }, 'io'],
  ]),
  'scythe.taunt': rearm(farHanded(TAUNT), [
    [0, { ...SCYTHE }],
    [4, { ...DOCKED, aN: 4, eN: 0.88, w: 68 }, 'lin'], [6, { aN: 62, eN: 0.64, w: 144 }, 'lin'], [9, { aN: 122, eN: 0.86, w: 166, aF: 136, eF: 0.62, hF: 20, handF: 'open' }, 'io'],
    [18, { aF: 24, eF: 0.62, hF: -50 }, 'io'], [22, { aF: -30, eF: 0.84, hF: -30 }, 'in'], [29, { aF: 40, eF: 0.62 }, 'io'], [40, { aN: 130, w: 172, aF: 70, eF: 0.5, hF: -20 }, 'out'], [54, { aN: 127, w: 176, aF: 60 }, 'io'],
    [60, { aF: 136, eF: 0.62, hF: 20 }, 'io'], [69, { aN: 141, eN: 0.9, w: 162, aF: 2, eF: 1, hF: -36 }, 'back'], [78, { aF: 5 }, 'io'], [86, { aF: 1 }, 'io'],
    [91, { aN: 126, eN: 0.84, w: 160, aF: 8, eF: 0.52, hF: -50 }, 'in'], [97, { aN: 134, w: 156, aF: -12, eF: 0.8, hF: -60 }, 'out'], [109, { ...DOCKED, aN: 130, w: 154, aF: -16 }, 'io'], [112, { aN: 62, eN: 0.64, w: 142 }, 'lin'], [114, { aN: 4, eN: 0.88, w: 70 }, 'lin'],
    [118, { ...SCYTHE }, 'io'],
  ]),
  // Who needs thunder to strike somewhere near, when there is a lightning rod at hand?
  'scythe.victory': dress(VICTORY, {
    0: { ...DOCKED, aN: 150, w: 158 }, 6: { aN: 152, w: 168 }, 10: { w: 276 }, 18: { w: 396 }, 26: { w: 538 }, 30: { w: 556, handN: 'grip' }, 44: { w: 632 }, 58: { w: 628 }, 66: { w: 638 }, 73: { w: 630 }, 84: { w: 634 },
    94: { w: 860, handN: 'grip' }, 150: { w: 866 }, 160: { w: 890 }, 176: { aN: 510, w: 878 },
  }),
  'scythe.defeat': dress(DEFEAT, { 0: { ...DOCKED, aN: 50, eN: 0.56, w: 84 } }),
  'scythe.intro': dress(INTRO, {
    0: { ...DOCKED, aN: 30, eN: 0.96, w: -66 }, 9: { aN: 34, w: -62 }, 26: { aN: 32, w: -64 }, 38: { aN: 64, eN: 0.8, w: -28, handN: 'grip' }, 46: { w: -40 }, 64: { w: -70, handN: 'grip' },
    70: { aN: 221, eN: 1, w: 268, handN: 'grip' }, 80: { w: 272 }, 86: { w: 265 }, 94: { w: 269 }, 101: { ...DOCKED, w: 260 }, 112: { ...SCYTHE, w: 344 },
  }),

  // ── Signatures, Twin Fists ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Static Crown: a frog with its hair on end, and then the longest line this short body has, from the toes to the fist. Both feet leave the floor.
  'fists.nsig': {
    kind: 'attack', look: 0, trail: 'handN', lag: { head: 0.04, armF: 0.05 },
    keys: [
      [0, { ...BACK, ...BACK_GUARD, glow: 0, face: 'effort' }],
      // Up on the toes, to have something to fall from.
      [0.22, { hipX: -1, hipY: 0.6, hip: -5, spine: -5, chest: -7, head: 6, twist: -0.4, hipTwist: -0.2, aN: 8, eN: 0.66, hN: -40, aF: -48, eF: 0.8, lNr: 24, lFr: 26 }, 'out'],
      [0.6, { hipX: -4, hipY: 36, hip: 40, spine: 22, chest: 10, neck: 0, head: -64, twist: -0.75, hipTwist: -0.4, aN: 148, eN: 0.94, hN: 0, aF: 37, eF: 0.92, hF: 0, lNx: -21, lNy: 0, lNr: 44, lFx: 19, lFy: 0, lFr: 0, glow: 0.6 }, 'out'],
      [0.66, { hipY: 37, glow: 0.7 }, 'io'],
      [0.88, { hipX: -6, hipY: 38.5, hip: 43, hipTwist: -0.1, aN: 152, glow: 0.8 }, 'io'],
      [0.95, { hipX: 0, hipY: 28, hip: 32, spine: 18, chest: 8, head: -52, twist: -0.6, hipTwist: 0.3, aN: 118, eN: 0.96 }, 'in'],
      // The legs go off first, the fist comes along the floor and up in front of the face.
      [1, { hipX: 7, hipY: 13, hip: 12, spine: 6, chest: 2, head: -28, twist: 0, hipTwist: 0.4, aN: 26, eN: 0.92, aF: 84, eF: 0.7, gN: 114, xN: 0.98, lNr: 48, gF: 60, xF: 0.62, lFr: 20, glow: 1 }, 'in'],
      [1.13, { hipX: 8, hipY: 0, hip: -10, spine: -7, chest: -8, neck: -2, head: 8, twist: 0.8, aN: -40, eN: 1.02, aF: 116, eF: 0.82, gN: 100, xN: 1.02, lNr: 58, gF: 22, xF: 0.46, lFr: 26, sy: 1.05, sx: 0.96 }, 'lin'],
      [1.36, { hipX: 6, hip: -15, spine: -9, chest: -10, neck: -3, head: 12, twist: 1, hipTwist: 0.3, aN: -76, eN: 1.06, hN: 0, aF: 134, eF: 0.94, gN: 97, gF: 10, xF: 0.44, sy: 1.07, sx: 0.95 }, 'out'],
      [2.16, { hip: -14, aN: -79, eN: 1.05, aF: 138, gN: 101, gF: 16, glow: 0.9, sy: 1, sx: 1 }, 'lin'],
      // Down again, legs first.
      [2.42, { hipX: 2, hip: 0, spine: 0, chest: -2, head: -2, twist: 0.1, aN: -30, eN: 0.86, aF: 40, eF: 0.84, gN: 106, xN: 0.92, lNr: 20, gF: 72, xF: 0.88, lFr: 4, glow: 0.4 }, 'io'],
      [2.66, { hipX: 1, hipY: 24, hip: 18, spine: 14, chest: 8, head: -30, twist: -0.2, hipTwist: -0.1, aN: 60, eN: 0.84, aF: 20, eF: 0.9, lNx: -21, lNy: 0, lNr: 18, lFx: 21, lFy: 0, lFr: 0, glow: 0.1 }, 'out'],
      [2.8, { hipY: 16, hip: 8 }, 'io'],
      [3, { ...BACK, ...BACK_GUARD, glow: 0 }, 'io'],
    ],
    events: [[0.5, 'sfx', 'sig.thunder'], [1, 'sfx', 'swing.fists.heavy'], [1.05, 'fx', 'tavi.crown']],
  },

  // Skipping Bolt: leans away from where it wants to go, both fists hidden behind the hip. Zig, zag, and both palms through the door. The zigzag
  // itself is in the motion of the move; the clip changes legs on every corner.
  'fists.ssig': {
    kind: 'attack', look: 0, trail: ['handN', 'handF'], lag: { head: 0.03 },
    keys: [
      [0, { ...BACK, ...BACK_GUARD, glow: 0, fZ: 0, face: 'effort' }],
      [0.26, { hipX: 6, hipY: 11, hip: 14, spine: 9, chest: 5, head: -26, twist: 0.3, hipTwist: 0.2, aN: 30, eN: 0.7, hN: 0, aF: 36, eF: 0.66, hF: 0, lNr: 34, lFr: 0 }, 'io'],
      [0.27, { fZ: 1 }, 'hold'],
      [0.62, { hipX: -14, hipY: 14, hip: -26, spine: -8, chest: 2, neck: 2, head: 28, twist: -1, hipTwist: -0.7, aN: 146, eN: 0.72, hN: 34, aF: 134, eF: 0.82, hF: 34, lNx: -18, lNy: 0, lNr: 0, lFx: 30, lFy: -3, lFr: -38, glow: 0.5 }, 'out'],
      [0.7, { hipX: -14, hipY: 14, glow: 0.6 }, 'io'],
      [0.88, { hipX: -16, hipY: 17, hip: -29, aN: 150, aF: 138, lFy: -6, lFr: -44, glow: 0.8 }, 'io'],
      [0.945, { hipX: -6, hipY: 15, hip: -2, spine: 0, chest: 3, head: -8, twist: -0.9, hipTwist: -0.1, aN: 152, aF: 142, lNr: 34, lFx: 26, lFy: -10, lFr: -10 }, 'in'],
      // Zig.
      [1, { hipX: 5, hipY: 8, hip: 30, spine: 10, chest: 4, head: -40, twist: -0.5, hipTwist: 0.3, aN: 160, eN: 0.86, aF: 150, eF: 0.8, gN: 142, xN: 0.98, lNr: 60, gF: 42, xF: 0.46, lFr: 24, glow: 1 }, 'in'],
      [1.2, { hip: 26, gN: 138 }, 'lin'],
      // Zag.
      [1.27, { hip: 42, spine: 12, head: -50, twist: 0.4, hipTwist: -0.3, aN: 170, aF: 162, gN: 44, xN: 0.46, lNr: 24, gF: 146, xF: 0.98, lFr: 60 }, 'lin'],
      [1.46, { hip: 38, gF: 141 }, 'lin'],
      // And through.
      [1.54, { hipX: 4, hipY: 20, hip: 26, spine: 10, head: -36, twist: -0.8, hipTwist: 0, aN: 148, eN: 0.66, aF: 138, eF: 0.7, lNx: -34, lNy: -6, lNr: 70, lFx: 28, lFy: -8, lFr: 4 }, 'lin'],
      [1.7, { hipX: 2, hipY: 21, hip: 24 }, 'lin'],
      [1.76, { hipX: 22, hipY: 24, hip: 26, spine: 11, chest: 6, head: -40, twist: 0.1, hipTwist: 0.5, aN: 4, eN: 1.06, hN: -24, aF: -9, eF: 1.06, hF: -24, lNx: -48, lNy: -2, lNr: 68, lFx: 52, lFy: 0, lFr: 0 }, 'in'],
      [2, { hipX: 24, hipY: 25, hip: 27, twist: 0.15, aN: 3, aF: -10, lNx: -46, lNy: 0, lNr: 66 }, 'out'],
      [2.44, { hipX: 21, hipY: 23, hip: 24, twist: 0.12, aN: 6, eN: 1.02, aF: -6, eF: 1.02, lNx: -46, lNy: 0, lNr: 60, lFx: 52, lFy: 0, glow: 0.4 }, 'io'],
      [2.46, { fZ: 0 }, 'hold'],
      [2.72, { hipX: 4, hipY: 12, hip: 8, spine: 4, chest: 2, head: -10, twist: -0.3, hipTwist: -0.1, aN: 28, eN: 0.6, aF: 0, eF: 0.8, lNx: -30, lNy: -8, lNr: 30, lFx: 38, lFy: 0 }, 'io'],
      [2.86, { lNx: -20, lNy: 0, lNr: 8, lFx: 24, lFy: -6 }, 'io'],
      [3, { ...BACK, ...BACK_GUARD, glow: 0 }, 'io'],
    ],
    events: [[0.5, 'sfx', 'sig.thunder'], [1, 'sfx', 'dash'], [1, 'fx', 'tavi.skip'], [1.25, 'sfx', 'dash'], [1.5, 'sfx', 'dash'], [1.75, 'sfx', 'swing.fists.heavy'], [1.75, 'fx', 'tavi.palms']],
  },

  // Grounded!: on tiptoe, waving at the clouds. They answer. A hop, and the elbow brings it all down to earth.
  'fists.dsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.03 },
    keys: [
      [0, { ...BACK, ...BACK_GUARD, spin: 0, y: 0, glow: 0, face: 'effort' }],
      [0.2, { hipX: -2, hipY: 16, hip: 9, spine: 9, chest: 6, head: -14, twist: -0.5, aN: 130, eN: 0.6, hN: 0, aF: 60, eF: 0.6, lNx: -14, lNr: 10, lFx: 12, lFr: 8 }, 'io'],
      [0.4, { hipX: -3, hipY: 0, hip: -5, spine: -5, chest: -9, neck: -5, head: -6, twist: -0.66, hipTwist: -0.44, aN: 120, eN: 0.5, hN: 30, aF: -66, eF: 1.05, hF: -30, lNx: -10, lNr: 34, lFx: 9, lFr: 34, glow: 0.4, face: 'happy' }, 'back'],
      [0.5, { aF: -58, hF: 30 }, 'io'],
      [0.6, { hipY: -0.6, aF: -64, hF: -8, glow: 0.8 }, 'io'],
      // Up ...
      [0.72, { spin: -8, hipY: 2, hip: 2, spine: -2, chest: -6, head: -6, aN: 220, eN: 0.8, hN: 0, aF: -70, eF: 1, hF: 0, gN: 96, xN: 0.8, lNr: 40, gF: 62, xF: 0.56, lFr: 24, glow: 1, face: 'effort' }, 'out'],
      [0.84, { spin: 26, y: 0, hip: 2, spine: -4, chest: -6, neck: -6, head: -22, twist: 0.1, hipTwist: 0.1, aN: 284, eN: 0.6, aF: -30, eF: 0.9, gN: 100, xN: 0.94, gF: 66, xF: 0.6 }, 'io'],
      // ... and down, all of it on one elbow.
      [1, { spin: 78, y: 24, hipX: 0, hipY: 0, hip: 4, spine: -5, chest: -7, neck: -8, head: -46, twist: 0.4, hipTwist: 0.2, aN: 304, eN: 0.34, hN: 0, aF: -150, eF: 0.98, hF: 0, gN: 112, xN: 1, lNr: 48, gF: 92, xF: 0.8, lFr: 40 }, 'in'],
      [1.2, { spin: 84, y: 29, gN: 126, gF: 106, xF: 0.9, aF: -164, head: -54 }, 'out'],
      [2, { spin: 82, y: 28, gN: 116, gF: 94, xF: 0.84, aF: -158, glow: 0.8 }, 'io'],
      [2.3, { spin: 80, y: 26, aN: 306, gN: 106, gF: 82, glow: 0.5 }, 'io'],
      // Up again, knees first.
      [2.52, { spin: 44, y: 8, hip: 10, spine: 10, chest: 6, neck: 0, head: -26, twist: 0.1, hipTwist: 0, aN: 384, eN: 0.8, aF: 16, eF: 0.8, gN: 42, xN: 0.44, lNr: 10, gF: 18, xF: 0.44, lFr: 6, glow: 0.2 }, 'in'],
      [2.74, { spin: 0, y: 0, hipX: -3, hipY: 19, hip: 13, spine: 12, chest: 7, neck: 2, head: -22, twist: -0.3, hipTwist: -0.2, aN: 412, eN: 0.7, aF: 22, eF: 0.74, lNx: -20, lNy: 0, lNr: 10, lFx: 18, lFy: 0, lFr: 0, glow: 0 }, 'out'],
      [3, { ...BACK, ...BACK_GUARD, aN: 391, spin: 0, y: 0 }, 'io'],
    ],
    events: [[0.42, 'sfx', 'sig.thunder'], [0.64, 'sfx', 'jump'], [1, 'sfx', 'land.hard'], [1, 'sfx', 'swing.fists.heavy'], [0.44, 'fx', { name: 'tavi.hello', at: 'handF' }], [0.7, 'fx', { name: 'tavi.answer', at: 'handF' }], [1, 'fx', 'tavi.grounded']],
  },

  // ── Signatures, Chain Scythe ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Kite String: running with a kite, one leg in the air, the string taut from the front toes up to the sky behind. Then the kite turns into a rotor,
  // and the string pulls back: off they go.
  'scythe.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.04, armF: 0.05 },
    keys: [
      [0, { ...BACK, ...SCYTHE, glow: 0, face: 'effort' }],
      // The crescent clicks onto its handle, down they go ...
      [0.2, { hipX: -4, hipY: 17, hip: 9, spine: 9, chest: 6, head: -14, twist: -0.3, hipTwist: -0.2, ...DOCKED, aN: 10, eN: 0.6, w: -44, aF: 40, eF: 0.7, lNx: -18, lNr: 12, lFx: 16, lFr: 0, handF: 'open' }, 'io'],
      // ... and up it goes, over the head and away behind the shoulder.
      [0.32, { aN: -78, eN: 0.92, w: -98, cL: 0, cA: -110, cR: 0 }, 'in'],
      [0.44, { hipX: 4, hipY: 5, hip: 12, spine: 3, chest: -4, neck: -3, head: -6, twist: -0.85, aN: -152, eN: 0.98, w: -146, cL: 30, cA: -134 }, 'out'],
      [0.6, { hipX: 9, hipY: 5, hip: 19, spine: 4, chest: -6, neck: -4, head: -12, twist: -0.95, hipTwist: -0.4, aN: -140, eN: 1.02, w: -134, cL: 62, cA: -130, cR: 0, aF: 8, eF: 0.92, hF: -30, lFx: 13, lFy: 0, lFr: 34, lNx: -36, lNy: -15, lNr: 74, glow: 0.4, face: 'happy' }, 'out'],
      [0.66, { cL: 64 }, 'io'],
      [0.9, { hipX: 12, hipY: 7, hip: 22, aN: -144, w: -138, cL: 68, cA: -132, cR: 0, lNy: -18, glow: 0.7 }, 'io'],
      [1, { hipX: 4, hipY: 2, hip: 8, spine: 2, chest: -2, neck: 0, head: -8, twist: -0.95, hipTwist: -0.3, aN: -104, eN: 1.02, w: -94, aF: -50, eF: 0.9, hF: 0, gN: 106, xN: 0.98, lNr: 50, gF: 84, xF: 0.98, lFr: 46, glow: 1, face: 'effort' }, 'in'],
      [1.1, { aN: -102, eN: 1.05, w: -91 }, 'out'],
      // Hanging on. The legs are the only thing that is not flying yet.
      [1.35, { hip: 2, spine: -1, chest: -4, head: -2, twist: -1, aF: -40, eF: 1, gN: 116, xN: 0.92, gF: 78, xF: 0.86, face: 'happy' }, 'io'],
      [1.68, { hip: 10, gN: 98, gF: 100, xF: 0.92, aF: -22 }, 'io'],
      [2, { hip: 3, aN: -100, w: -89, twist: -0.95, gN: 114, gF: 80, aF: -36, glow: 0.9 }, 'io'],
      [2.4, { hip: 4, spine: 0, chest: -3, head: -4, twist: -0.4, aN: -110, eN: 0.96, w: -98, cL: 14, cA: 560, cR: 200, aF: -20, eF: 0.86, gN: 104, xN: 0.9, lNr: 22, gF: 76, xF: 0.88, lFr: 6, glow: 0.4, face: 'effort' }, 'out'],
      [2.48, { cL: 0 }, 'out'],
      [2.6, { hipX: -1, hipY: 23, hip: 15, spine: 13, chest: 8, head: -28, aN: -160, eN: 0.9, w: -160, cR: 280, aF: 24, eF: 0.9, lNx: -21, lNy: 0, lNr: 16, lFx: 21, lFy: 0, lFr: 0, handF: 'open' }, 'out'],
      [2.78, { hipY: 15, hip: 7, aN: -210, eN: 0.8, w: -80, cL: 0, wO: 0, cR: 360, cA: 560 }, 'io'],
      [3, { ...BACK, ...SCYTHE, aN: SCYTHE.aN - 360, cA: SCYTHE.cA + 720, cR: SCYTHE.cR + 360, glow: 0 }, 'io'],
    ].concat(rotor(1.06, 2.06, -45, 540, 88)).sort((a, b) => a[0] - b[0]),
    events: [[0.4, 'sfx', 'sig.wind'], [1, 'sfx', 'swing.scythe.heavy'], [1.5, 'sfx', 'swing.scythe'], [0.6, 'fx', { name: 'tavi.tug', at: 'link' }], [1, 'fx', 'tavi.kite']],
  },

  // Yo-Yo Storm: a pitcher's wind-up, knee to the chin. The blade stays where it was thrown and spins, they lean against the pull, and then it comes
  // home much too fast.
  'scythe.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.04, armF: 0.05 },
    keys: [
      [0, { ...BACK, ...SCYTHE, glow: 0, face: 'effort' }],
      [0.2, { hipX: 4, hipY: 11, hip: 11, spine: 9, chest: 5, head: -22, twist: 0.1, hipTwist: 0.1, ...DOCKED, aN: 0, eN: 0.66, w: -50, aF: 40, eF: 0.7, lNr: 26, lFx: 18, lFr: 0, handF: 'open' }, 'io'],
      [0.38, { aN: -86, eN: 0.9, w: -112 }, 'lin'],
      [0.6, { hipX: -9, hipY: 4, hip: -16, spine: -6, chest: -3, neck: 0, head: 18, twist: -1, hipTwist: -0.7, aN: -174, eN: 0.98, w: -154, aF: -10, eF: 0.94, hF: -20, lNx: -12, lNy: 0, lNr: 0, lFx: 19, lFy: -40, lFr: 2, glow: 0.4 }, 'out'],
      [0.68, { hipX: -10, hipY: 4.6, lFy: -41 }, 'io'],
      [0.86, { hipX: -12, hipY: 7, hip: -19, aN: -170, w: -148, cL: 0, cA: -100, cR: 0, lFx: 24, lFy: -38, glow: 0.7 }, 'io'],
      [0.945, { hipX: -2, hipY: 11, hip: -6, spine: -2, chest: -2, head: 4, twist: -0.6, hipTwist: 0, aN: -116, eN: 0.94, w: -102, cL: 0, cR: 0, aF: 40, eF: 0.86, lNr: 20, lFx: 36, lFy: -16, lFr: -10 }, 'in'],
      // The front foot comes down far out, and the arm goes over the top.
      [1, { hipX: 10, hipY: 18, hip: 12, spine: 6, chest: 2, head: -16, twist: 0.2, hipTwist: 0.5, aN: -48, eN: 0.9, w: -40, cL: 6, cA: -30, aF: 110, eF: 0.8, hF: 0, lNx: -26, lNy: -2, lNr: 50, lFx: 40, lFy: 0, lFr: 0, glow: 1 }, 'in'],
      [1.13, { hipX: 15, hipY: 19, hip: 18, spine: 9, chest: 5, head: -28, twist: 0.8, hipTwist: 0.6, aN: -6, eN: 1.05, w: -8, cL: 90, cA: -3, cR: 160, aF: 158, eF: 0.94, lNx: -28, lNy: 0, lNr: 60 }, 'lin'],
      // It is out there. Lean back, hold on.
      [1.3, { hipX: 8, hipY: 22, hip: 2, spine: 2, chest: 0, head: -4, twist: 0.4, aN: -2, w: -2, cL: 97, cA: 1, cR: 560, aF: 176, lNr: 40 }, 'out'],
      [1.5, { hipX: 10, hipY: 21, hip: 5, aN: -6, w: -5, cL: 94, cA: -1, cR: 1100 }, 'lin'],
      [1.7, { hipX: 7, hipY: 23, hip: 0, aN: 0, w: 0, cL: 98, cA: 1, cR: 1640 }, 'lin'],
      [1.88, { hipX: 9, hipY: 22, hip: 3, aN: -6, w: -6, cL: 95, cA: -1, cR: 2130, glow: 1 }, 'lin'],
      // Home! Both hands full, one leg in the air.
      [2, { hipX: -2, hipY: 14, hip: -12, spine: -4, chest: -4, head: 10, twist: -0.4, hipTwist: -0.3, aN: -34, eN: 0.7, w: -60, cL: 46, cA: -8, cR: 2340, aF: 190, eF: 1, lNx: -24, lNr: 10, lFx: 30, lFy: -14, lFr: -24 }, 'in'],
      [2.08, { cL: 0, cR: 2520, cA: -20 }, 'lin'],
      [2.16, { hipX: -12, hipY: 12, hip: -22, spine: -8, chest: -5, head: 24, twist: -0.8, aN: -98, eN: 0.9, w: -98, aF: -24, eF: 0.96, hF: -30, lNx: -23, lNy: 0, lNr: 0, lFx: 25, lFy: -24, lFr: -30, glow: 0.5 }, 'out'],
      [2.42, { hipX: -10, hipY: 11, hip: -18, head: 19, aN: -102, w: -104, aF: -18, lFx: 24, lFy: -20, lFr: -24, lNx: -23, glow: 0.2 }, 'io'],
      [2.7, { hipX: -6, hipY: 12, hip: -2, spine: 2, chest: 1, head: 0, twist: -0.6, aN: -24, eN: 0.6, w: -56, aF: -6, eF: 0.8, hF: 0, lFx: 19, lFy: 0, lFr: 8, cL: 0, wO: 0, cR: 2520, cA: -20 }, 'in'],
      [3, { ...BACK, ...SCYTHE, cR: SCYTHE.cR + 2520, glow: 0 }, 'io'],
    ],
    events: [[0.5, 'sfx', 'swing.scythe'], [1, 'sfx', 'swing.scythe.heavy'], [1, 'fx', 'tavi.cast'], [1.13, 'sfx', 'sig.thunder'], [1.13, 'fx', { name: 'tavi.storm', at: 'link' }], [2.06, 'sfx', 'catch'], [2.08, 'fx', { name: 'tavi.home', at: 'handN' }]],
  },

  // Jump Rope: once around slowly, over the head, until the blade lies behind the heels. Ready? And then for real: under the feet, up in front and
  // over the head again, and they hop it.
  'scythe.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.03 },
    keys: [
      [0, { ...BACK, ...SCYTHE, glow: 0, face: 'effort' }],
      [0.16, { hipX: -3, hipY: 10, hip: 2, spine: 4, chest: 3, head: -6, twist: -0.4, hipTwist: -0.3, aN: 16, eN: 0.7, w: -20, wO: 0, cL: 27, cA: -38, cR: 28, aF: 40, eF: 0.8, lNx: -12, lNr: 10, lFx: 11, lFr: 8, handF: 'fist' }, 'io'],
      [0.34, { hipX: 0, hipY: 1, hip: -2, spine: -2, chest: -4, neck: 2, head: 4, aN: -84, eN: 0.94, w: -98, cL: 56, cA: -84, cR: 4, aF: 60, eF: 0.9, hF: 20, lNx: -8, lNy: 0, lNr: 30, lFx: 8, lFy: 0, lFr: 30 }, 'lin'],
      [0.45, { hipY: 4, aN: -160, w: -170, cL: 54, cA: -142, cR: -8 }, 'lin'],
      [0.56, { hipX: 0, hipY: 5, hip: 4, spine: 4, chest: 1, neck: 4, head: 4, twist: -0.5, hipTwist: -0.3, aN: -238, eN: 0.94, w: -210, cL: 51, cA: -177, cR: 4, aF: 76, lNr: 20, lFr: 20, glow: 0.3 }, 'lin'],
      [0.64, { hipY: 4, cL: 52, cA: -177, cR: 1 }, 'io'],
      [0.9, { hipX: -2, hipY: 14, hip: 10, spine: 8, chest: 5, neck: 2, head: -10, aN: -230, w: -202, cL: 58, cA: -173, cR: -3, aF: 84, lNr: 20, lFr: 18, glow: 0.7 }, 'io'],
      // Hop. Knees up, and the wrist does the rest.
      [1, { hipX: 0, hipY: 2, hip: 6, spine: 6, chest: 3, head: -10, twist: -0.2, hipTwist: 0, aN: -240, eN: 1, w: -214, cL: 56, cA: -174, cR: -10, aF: 66, eF: 0.94, gN: 92, xN: 0.82, lNr: 30, gF: 76, xF: 0.76, lFr: 26, glow: 1 }, 'in'],
      [1.14, { aN: -252, eN: 0.9, w: -232, cL: 46, cA: -180, cR: -28 }, 'lin'],
      [1.28, { hipY: -2, hip: 12, spine: 12, chest: 7, head: -18, aN: -262, eN: 0.78, w: -252, cL: 27, cA: -212, cR: -24, aF: 54, gN: 66, xN: 0.5, lNr: 16, gF: 46, xF: 0.46, lFr: 12 }, 'lin'],
      [1.42, { aN: -274, eN: 0.68, w: -278, cL: 24, cA: -272, cR: 0 }, 'lin'],
      [1.56, { hip: 10, spine: 8, chest: 3, head: -12, twist: 0.2, aN: -300, eN: 0.9, w: -316, cL: 42, cA: -324, cR: 0, aF: 74, gN: 70, xN: 0.56, gF: 50, xF: 0.5 }, 'lin'],
      [1.7, { hip: 2, spine: 2, chest: -2, head: 0, twist: 0.3, aN: -340, w: -358, cL: 66, cA: -364, aF: 96 }, 'lin'],
      [1.86, { hip: -4, spine: -4, chest: -6, head: 8, twist: 0.1, aN: -408, w: -426, cL: 64, cA: -432, aF: 110, gN: 92, xN: 0.8, lNr: 34, gF: 72, xF: 0.76, lFr: 24, glow: 0.9, face: 'happy' }, 'lin'],
      [2, { hip: 0, spine: 0, chest: -3, head: 2, twist: -0.4, aN: -470, w: -498, cL: 56, cA: -502, cR: 0, aF: 96, gN: 98, xN: 0.92, lNr: 24, gF: 78, xF: 0.9, lFr: 12 }, 'lin'],
      [2.2, { aN: -510, eN: 0.96, w: -546, cL: 40, cA: -560, cR: 20, aF: 70 }, 'out'],
      [2.36, { hipX: 0, hipY: 20, hip: 12, spine: 11, chest: 6, head: -18, twist: -0.7, aN: -546, w: -570, cL: 30, cA: -566, cR: 24, aF: 24, eF: 0.94, lNx: -16, lNy: 0, lNr: 12, lFx: 16, lFy: 0, lFr: 0, glow: 0.4, handF: 'open' }, 'out'],
      // One perfect ten for the landing, please.
      [2.6, { hipY: 7, hip: -3, spine: 1, chest: -2, head: 2, aN: -552, w: -574, cL: 20, cA: -572, cR: 10, aF: -20, eF: 0.96, lNx: -16, lFx: 16, glow: 0.1 }, 'io'],
      [2.69, { aN: -690, eN: 0.56, w: -604, cL: 0, cA: -610, cR: 0 }, 'lin'],
      [2.78, { hipY: 9, aN: -712, eN: 0.56, w: -650, wO: 0, cL: 0, cA: -650, cR: 0, aF: -16, eF: 0.9, face: 'effort', handF: 'fist' }, 'io'],
      [2.87, { aN: -690, w: -704, cA: -704 }, 'lin'],
      [3, { ...BACK, ...SCYTHE, aN: SCYTHE.aN - 720, w: SCYTHE.w - 720, cA: SCYTHE.cA - 720, glow: 0 }, 'io'],
    ],
    events: [[0.56, 'sfx', 'drop'], [1, 'sfx', 'jump'], [1, 'sfx', 'swing.scythe.heavy'], [1.3, 'sfx', 'sig.thunder'], [1.02, 'fx', 'tavi.rope'], [1.7, 'sfx', 'swing.scythe']],
  },

  // ── Being hit, and holding on ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

  tumble: TUMBLE,
  hurtHeavy: HURT_HEAVY,
  wallCling: WALL,
  ko: KO,
  // The crescent comes off its handle and goes around on the chain, always a little behind the hand.
  'scythe.tumble': dress(TUMBLE, { 0: { w: 164, wZ: 1, cL: 34, cA: 148, cR: 0, handN: 'grip' }, 6: { w: 122, cL: 28, cA: 100, cR: -10 }, 11: { w: 166, cL: 34, cA: 176, cR: 10 }, 17: { w: 204, cL: 30, cA: 222, cR: 10 } }),
  'scythe.hurtHeavy': dress(HURT_HEAVY, { 0: { w: 18, wZ: 1, cL: 14, cA: 40, cR: 0, handN: 'grip' }, 6: { w: -10, cL: 34, cA: 8 }, 10: { w: -22, cL: 26, cA: -26 }, 16: { w: -140, cL: 20, cA: -104 }, 21: { w: -204, cL: 24, cA: -184 }, 26: { aN: -138, eN: 0.8, w: -164, cL: 26, cA: -188, cR: -30 } }),
  // One hand for the wall, one for the yo-yo: it hangs down behind and swings.
  'scythe.wallCling': dress(WALL, {
    0: { aN: 138, eN: 0.8, hN: 0, w: 120, wZ: 1, cL: 10, cA: 98, cR: 0, handN: 'grip' }, 10: { cA: 82 }, 20: { cA: 98 }, 31: { aN: 146, eN: 0.9, w: 132, cL: 34, cA: 100 }, 40: { aN: 140, cL: 20, cA: 92 }, 50: { aN: 148, cL: 36, cA: 86 }, 60: { aN: 141, eN: 0.9, w: 130, cL: 20, cA: 92 },
  }),
  'scythe.ko': dress(KO, { 0: { w: 198, wZ: 1, cL: 40, cA: 186, cR: 0, handN: 'grip' }, 3: { w: 204, cA: 196 }, 6: { w: 196, cA: 184 }, 9: { w: 202, cA: 194 } }),
  hurtLight: HURT_LIGHT,
  'fists.hurtLight': dress(HURT_LIGHT, { 18: { ...BACK, ...BACK_GUARD } }),
  'scythe.hurtLight': rearm(HURT_LIGHT, [[0, { ...SCYTHE, aN: 94, w: -30, aF: -20 }], [4, { aN: 88, eN: 0.62, w: -38, aF: -26, eF: 0.9, cL: 44 }, 'out'], [10, { aN: 112, eN: 0.54, w: -8, aF: -4, cL: 34 }, 'io'], [18, SCYTHE, 'io']]),
};
