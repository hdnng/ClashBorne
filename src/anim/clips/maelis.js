// Maelis's own clips. She moves as if somebody held her on a string from above: upright, level, never in a hurry, and then one thing happens very fast.
// Hood tips, cloak, ribbons and the bell at her throat are not animated here: they act by themselves, see `Acting` in src/render/skins/maelis.js. Owner: D.

export const body = { scale: 0.92, leg: 1.12, torso: 0.94, arm: 1.04, shoulder: 0.8, hip: 0.82, head: 0.94, neck: 1.1, foot: 0.92, hand: 1.05 };
/** Her gaits are her own, so these only calm them down a little more. */
export const style = { stride: 0.94, lift: 0.9, bounce: 0.8, lean: 0.8, arms: 0.8, width: 1, twist: 0.8 };

/**
 * Cues for the skin. While `wS` (stretch of the weapon, nobody can see a fifth of a percent) has exactly this value: `ring` strikes the bell at her throat,
 * `mute` holds it still, `rope` puts the rope of the last bell into her far hand, `aloft` says that there is no floor under her. Key it with the ease
 * 'hold', so that it switches instead of sliding.
 */
export const PROPS = Object.freeze({ ring: 1.002, mute: 1.004, rope: 0.998, aloft: 0.996 });

// ── Standing ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Hung up by the crown of her head: on the tips of her toes, one hand limp, the other one open under the bell, in case it says something. */
const LEGS = { lNx: -14, lNy: 0, lNr: 57, lFx: 8, lFy: 0, lFr: 53 };
const TRUNK = { hipX: -1, hipY: -3.6, hip: -2, spine: 2, chest: -1, neck: 3, head: -1, twist: -0.4, hipTwist: -0.3 };
const ARMS = { aN: 74, eN: 0.8, hN: 30, aF: 50, eF: 0.72, hF: -24, handN: 'relaxed', handF: 'relaxed' };
const STANCE = { ...TRUNK, ...LEGS, ...ARMS };
/** Arms and weapon as they are held, so that signatures begin and end there: her own hold of the scythe, and that of lance.js. */
const SCYTHE = { aN: 100, eN: 0.62, hN: 0, w: -24, aF: -8, eF: 0.82, hF: 0, wO: 1, cL: 33, cA: 28, cR: 56, wZ: 1, handN: 'grip', handF: 'grip' };
const LANCE = { aN: 112, eN: 0.6, hN: 0, w: -16, wG: -28, hF: 0, wO: 1, wP: 48, wZ: 1, handN: 'grip', handF: 'grip' };
/** No second hand on the shaft: gestures need both. */
const FREE = { wO: 0 };

/** One slow swing of the clapper: the head keeps its place, the hips go from one side to the other under it. [tick, hipX, how high on the toes, twist] */
const swing = (t, x, up, twist) => [t, { hipX: x, hipY: -3 - 1.6 * up, hip: -2.4 - x * 0.9, spine: 1.6, chest: -1 - up * 0.8, lNr: 56 + 6 * up, lFr: 52 + 6 * up, twist, aN: 74 - 2 * up, aF: 50 - 3 * up }];

// Stillness, and then the bell speaks without being asked. She looks at it. She puts a hand on it. She looks at you. Nothing happened. And then she strikes
// it once more, because she wanted to.
const IDLE = {
  kind: 'loop', frames: 640, lag: { armN: 5, armF: 7 },
  keys: [
    [0, { ...STANCE, ...FREE, wS: 1, headTurn: 0, face: 'neutral' }],
    swing(60, 1.6, 1, -0.43), swing(120, -1.8, 0, -0.39), swing(180, 1.3, 0.9, -0.36), swing(240, -2, 0.1, -0.4), swing(300, 1.5, 1, -0.44),
    [352, { hipX: -0.6, hipY: -3.6, hip: -2, neck: 3, head: -1, twist: -0.4, aF: 50, eF: 0.72, hF: -24 }, 'io'],
    [358, { wS: PROPS.ring }, 'hold'],
    [362, { wS: 1, neck: 2, head: -5, hipY: -4.4 }, 'hold'],                                                   // "ting"
    [384, { hipX: -1.4, hipY: -3.6, neck: 9, head: 15, aF: 52 }, 'io'],                                        // slowly: a look down at it
    [400, { neck: 10, head: 16, aF: 24, eF: 0.62, hF: 20 }, 'io'],
    [412, { aF: 36, eF: 0.5, hF: 62, handF: 'fist' }, 'io'],                                                 // and a hand on it
    [413, { wS: PROPS.mute }, 'hold'],
    [430, { neck: 8, head: 12, aF: 37 }, 'io'],
    [446, { neck: 3, head: 0, headTurn: -1, twist: -0.5, chest: -2 }, 'io'],                                 // did you hear something?
    [498, { neck: 2, head: -1, headTurn: -1, twist: -0.5, aF: 36, eF: 0.5, hF: 60 }, 'io'],
    [512, { headTurn: -0.3, aF: 22, eF: 0.64, hF: 10, handF: 'point' }, 'io'],
    [518, { wS: 1, aF: 18, eF: 0.68, hF: -20 }, 'hold'],
    [523, { wS: PROPS.ring, aF: 34, eF: 0.56, hF: 36, hipY: -4.2, head: -6, face: 'happy' }, 'in'],            // ting!
    [530, { wS: 1, aF: 12, eF: 0.74, hF: -30, headTurn: 0 }, 'out'],
    [552, { hipY: -4, head: -7, aF: 14, face: 'neutral' }, 'io'],
    [580, { ...TRUNK, aF: 50, eF: 0.72, hF: -24, handF: 'relaxed' }, 'io'],
    swing(612, 1, 0.5, -0.42),
  ],
  events: [[358, 'sfx', { name: 'sig.bell', vol: 0.12, rate: 2.2 }], [358, 'fx', { name: 'maelis.ting', at: 'neck' }], [523, 'sfx', { name: 'sig.bell', vol: 0.2, rate: 1.9 }], [523, 'fx', { name: 'maelis.ting', at: 'neck' }]],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// "One moment, please." One small ring. Then she tilts her head and waits for it to sink in. It is allowed to take a while.
const TAUNT = {
  kind: 'once', frames: 118, look: 0, hold: 0,
  keys: [
    [0, { ...STANCE, ...FREE, wS: 1, headTurn: 0, face: 'neutral' }],
    [12, { hipY: -3.8, chest: -3, neck: 2, head: -5, twist: -0.5, aF: -8, eF: 0.8, hF: -40, aN: 82, handF: 'point' }, 'back'],       // a finger: attention
    [22, { aF: -11, hF: -46 }, 'io'],
    [26, { hipY: -2.4, chest: 1, neck: 4, head: 2, aF: 30, eF: 0.6, hF: -52 }, 'in'],                                              // ting
    [27, { wS: PROPS.ring }, 'hold'],
    [32, { wS: 1, hipY: -3.8, aF: 4, eF: 0.84, hF: -36 }, 'out'],
    [44, { hipY: -3.4, neck: 4, head: 0, aF: 10, eF: 0.82, hF: -40 }, 'io'],
    [60, { hipX: -3, hipY: -2, hip: -5, spine: 2, chest: 2, neck: 11, head: 24, headTurn: -1, twist: -0.6, aF: 34, eF: 0.78, hF: -30, handF: 'relaxed' }, 'io'],   // a tilt of the head
    [92, { hipX: -3.2, neck: 12, head: 26, aF: 36 }, 'io'],                                                                        // waits
    [99, { hipX: -1, neck: 3, head: -2, headTurn: -0.2, hipY: -3.8, aF: 46, face: 'happy' }, 'back'],                              // yes. That was it
    [109, { hipY: -3.6, head: -3, headTurn: 0, face: 'happy' }, 'io'],
    [118, { ...STANCE, face: 'neutral' }, 'io'],
  ],
  events: [[27, 'sfx', { name: 'sig.bell', vol: 0.8, rate: 1.25 }], [27, 'fx', { name: 'maelis.ring', at: 'neck' }]],
};

// She sits down on nothing, crosses her legs, and lets it toll.
const LOTUS = { gN: 68, xN: 0.56, kN: -1, lNr: 62, gF: 112, xF: 0.54, kF: 1, lFr: 62 };
const VICTORY = {
  kind: 'loop', frames: 150, look: 0, hold: 0, breath: 0.4, lag: { armN: 5, armF: 7, head: 3 },
  keys: [
    [0, { ...FREE, ...LOTUS, wS: PROPS.aloft, y: -46, hipX: 0, hipY: 8, hip: -4, spine: 3, chest: -2, neck: 3, head: 1, twist: -0.5, hipTwist: -0.62, aN: 122, eN: 0.82, hN: -30, aF: 54, eF: 0.8, hF: -50, face: 'happy', handN: 'open', handF: 'open' }],
    [6, { wS: PROPS.ring }, 'hold'], [12, { wS: PROPS.aloft }, 'hold'],
    [38, { y: -53, chest: -4, head: -4, aN: 118, aF: 49 }],
    [75, { y: -45, chest: -1, head: 3, aN: 123, aF: 55 }],
    [81, { wS: PROPS.ring }, 'hold'], [87, { wS: PROPS.aloft }, 'hold'],
    [112, { y: -52, chest: -4, head: -3, aN: 119, aF: 50 }],
  ],
  events: [[6, 'sfx', { name: 'sig.bell', vol: 0.5 }], [81, 'sfx', { name: 'sig.bell', vol: 0.4, rate: 0.89 }]],
};

// Somebody has let go of the strings. She sits the way dolls sit. One string still twitches.
const DEFEAT = {
  kind: 'loop', frames: 170, look: 0, hold: 0, blend: 8, breath: 0.15, lag: { head: 2 },
  keys: [
    [0, { ...FREE, wS: 1, hipX: -14, hipY: 48, hip: -10, spine: 22, chest: 18, neck: 10, head: 14, twist: -0.4, hipTwist: -0.3, aN: 146, eN: 0.92, hN: 30, aF: 50, eF: 0.9, hF: -30, lNx: 36, lNy: -2, lNr: -62, lFx: 44, lFy: 0, lFr: -40, face: 'hurt', handN: 'open', handF: 'open' }],
    [60, { spine: 23, chest: 19, head: 16 }, 'io'],
    [72, { spine: 17, chest: 12, neck: 5, head: 4, aF: -4, eF: 0.8, hF: 64, handF: 'relaxed' }, 'io'],        // the string of one wrist goes tight
    [96, { spine: 16, chest: 11, neck: 4, head: 2, aF: -9, eF: 0.79, hF: 70 }, 'io'],
    [103, { spine: 24, chest: 22, neck: 12, head: 22, aF: 52, eF: 0.94, hF: -20, handF: 'open' }, 'in'],      // and snaps
    [108, { spine: 21, chest: 17, neck: 10, head: 12 }, 'out'],
    [114, { spine: 22, chest: 18, head: 15 }, 'io'],
  ],
};

// Down the rope of the last bell, in her own time. It tolls once when she lets go: you have been announced.
const INTRO = {
  kind: 'once', frames: 118, look: 0.2, hold: 0.25, blend: 1, lag: { armN: 2 },
  keys: [
    [0, { ...FREE, wS: PROPS.rope, y: -236, hipX: 0, hipY: 0, hip: 2, spine: 0, chest: -3, neck: 2, head: -2, twist: -0.3, hipTwist: -0.2, aF: -84, eF: 0.94, hF: 0, aN: 84, eN: 0.9, hN: 24, gN: 103, xN: 1, lNr: 50, gF: 80, xF: 0.96, lFr: 46, face: 'neutral', handF: 'grip', handN: 'relaxed' }],
    [34, { y: -20, chest: -2, aF: -86 }, 'lin'],
    [40, { y: -2, gN: 104, gF: 79, xF: 0.97 }, 'out'],
    [42, { y: 0, hipY: -3, lNx: -14, lNy: 0, lNr: 60, lFx: 8, lFy: 0, lFr: 56 }, 'lin'],
    [50, { hipY: -4.4, hip: -2, spine: 1, aF: -84, eF: 1 }, 'io'],
    [58, { hipX: 1, hipY: 12, hip: 8, spine: 7, chest: 6, neck: 4, head: 2, twist: -0.1, aF: -50, eF: 0.66, hF: 0, lNr: 34, lFr: 26 }, 'in'],      // one pull
    [60, { hipY: 13, wS: PROPS.rope }, 'hold'],
    [61, { wS: 1, handF: 'open' }, 'hold'],                                                                                                       // and the rope is gone
    [72, { hipX: -1, hipY: -3.2, hip: -3, spine: 0, chest: -4, neck: 1, head: -8, twist: -0.45, aF: -46, eF: 0.96, hF: -10, lNr: 60, lFr: 54 }, 'out'],  // follows it with one hand
    [84, { hipY: -3, head: -6, aF: -34, eF: 0.9 }, 'io'],
    [98, { hipX: -6, hipY: 4, hip: 22, spine: 16, chest: 10, neck: 8, head: 6, aF: 78, eF: 0.62, hF: 30, aN: 96, lNr: 46, lFr: 40, handF: 'relaxed' }, 'io'],     // a bow. Manners first
    [105, { hipY: 4.6, hip: 23, head: 8 }, 'io'],
    [118, { ...STANCE }, 'io'],
  ],
  events: [[42, 'footstep', { foot: 'N' }], [59, 'sfx', { name: 'sig.bell', rate: 0.62 }], [60, 'fx', 'maelis.announced']],
};

// A puppet on its hook, turning a little. Then it remembers that there is a performance.
const RESPAWN = {
  kind: 'loop', frames: 120, look: 0, hold: 0.5, breath: 0.2, lag: { armN: 4, armF: 6, head: 3 },
  keys: [
    [0, { wS: PROPS.aloft, y: -10, hipX: 0, hipY: -2, hip: 3, spine: 9, chest: 12, neck: 14, head: 24, twist: -0.1, hipTwist: 0, aN: 92, eN: 0.97, hN: 10, aF: 80, eF: 0.96, hF: 12, gN: 97, xN: 0.98, lNr: 50, gF: 84, xF: 0.95, lFr: 46, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
    [28, { y: -12, twist: -0.62, hipTwist: -0.55, head: 21, aN: 95, aF: 78, gN: 95, gF: 86 }],
    [54, { y: -10, twist: -0.2, hipTwist: -0.2, head: 24 }],
    [66, { y: -13, hip: 0, spine: 0, chest: -4, neck: 2, head: -4, twist: -0.4, hipTwist: -0.3, aN: 78, eN: 0.8, hN: 34, aF: 54, eF: 0.74, hF: -10 }, 'back'],   // up
    [96, { y: -11, spine: 1, chest: -2, neck: 3, head: 0 }],
  ],
};

// She does not grab things. She dips, and then she has them.
const PICKUP = {
  kind: 'once', frames: 16, blend: 2, linger: true, look: 0, lag: { head: 0.8, armF: 1 },
  keys: [
    [0, { ...FREE, hipX: 0, hipY: 10, hip: 6, spine: 6, chest: 4, neck: 4, head: -2, twist: 0, aN: 62, eN: 0.92, aF: 110, eF: 0.84, hF: 10, lNx: -18, lNr: 54, lFx: 12, lFr: 24, handN: 'open', handF: 'relaxed', face: 'neutral' }],
    [3, { hipX: 3, hipY: 24, hip: 20, spine: 14, chest: 8, neck: 4, head: -10, twist: 0.4, hipTwist: 0.1, aN: 52, eN: 1, hN: 0, aF: 158, eF: 0.94, lNx: -24, lNr: 62, lFx: 14, lFr: 4, handN: 'grip' }, 'out'],
    [8, { hipX: -1, hipY: -2, hip: -2, spine: 0, chest: -4, neck: 2, head: -4, twist: -0.45, hipTwist: -0.25, aN: 8, eN: 0.92, aF: 70, eF: 0.78, lNx: -14, lNr: 60, lFx: 8, lFr: 54 }, 'out'],
    [11, { hipY: -2.6, aN: 12, eN: 0.88 }, 'io'],
    [16, { ...STANCE, handN: 'grip' }, 'io'],
  ],
};

/**
 * Evensong: the crescent on a level circle over her head. Seen from the side a circle is a narrow ellipse, so the chain shortens while it points at the viewer;
 * in front it hangs lower than behind. Two turns, as keys for the chain. `ahead`: the middle of the circle is over her head, not over the hand. It always
 * passes behind her hood, or it would cut through her face.
 */
const HALO = { from: 1.04, to: 2.12, turns: 2.25, R: 78, near: 8, far: 22, tilt: 10, ahead: 26 };
const halo = () => Array.from({ length: 37 }, (_, i) => {
  const { from, to, turns, R, near, far, tilt, ahead } = HALO, u = i / 36, deg = 180 + 360 * turns * u, a = deg * Math.PI / 180, r = R * Math.min(1, 0.45 + u * 3), x = r * Math.cos(a) + ahead, y = (Math.sin(a) > 0 ? near : far) * Math.sin(a) + tilt * (x - ahead) / R + 5;
  const way = Math.atan2(y, x) * 180 / Math.PI, turn = way + 360 * Math.round((deg - way) / 360);
  return [from + (to - from) * u, { cL: Math.hypot(x, y), cA: turn, cR: 0, wZ: -1 }, 'lin'];
});
/** Several lists of keys as one. */
const weave = (...lists) => lists.flat().sort((a, b) => a[0] - b[0]);

// ── The same gestures with something in her hand. The far hand acts, the near one keeps hold of the weapon ─────────────────────────────────

/** A clip with other values at some of its times: `at` merges channels into the keys there. */
const dress = (clip, at) => ({ ...clip, keys: clip.keys.map(([t, v, ...ease]) => [t, { ...v, ...at[t] }, ...ease]) });
/** A clip with arms of its own: whatever its keys say about the arms in `drop` goes, the keys in `arms` come instead. */
const rearm = (clip, drop, arms) => ({ ...clip, keys: weave(clip.keys.map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => !drop.test(k))), ...ease]), arms) });
const NEAR = /^([aehb]N|handN)$/;
/** The scythe carried low behind her, the lance stood upright beside her like the staff of a verger. */
const BEHIND = { aN: 114, eN: 0.94, hN: 0, w: 178, cL: 0, cA: 178, cR: 0, wO: 0, handN: 'grip' };
const STAFF = { aN: 120, eN: 0.9, hN: 0, w: -91, wG: -6, wO: 0, wZ: -1, handN: 'grip' };

/** Both arms of the idle belong to the weapon until the bell speaks. `far`: what the free hand does is taken from IDLE. */
const ARMS_BOTH = /^([aehb][NF]|hand[NF]|wO)$/, QUIET = 352;
const acts = IDLE.keys.filter(([t]) => t >= 400 && t <= 552).map(([t, v, ...ease]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => /^([aeh]F|handF)$/.test(k))), ...ease]).filter(([, v]) => Object.keys(v).length);
/** The hold rocks gently while she swings: two poses, one swing each. */
const rock = (low, high) => [0, 1, 2, 3, 4, 5].map(i => [i * 60, i % 2 ? high : low]);

// ── Being hit, and holding on ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Hands crossed on her chest, legs together, toes pointed: the lid of a tomb. */
const EFFIGY = { hipX: 0, hipY: -3, hip: 0, spine: 1, chest: -2, neck: 2, head: -2, twist: -0.12, hipTwist: -0.1, aN: 34, eN: 0.42, hN: -84, aF: 138, eF: 0.4, hF: 70, fZ: 1, wO: 0, gN: 92, xN: 1, lNr: 60, gF: 89, xF: 1, lFr: 58 };

// Launched. She does not see why that should change her posture.
const TUMBLE = {
  kind: 'loop', frames: 48, blend: 1, look: 0, lag: { head: 3 },
  keys: [
    [0, { ...EFFIGY, face: 'hurt', handN: 'open', handF: 'open' }],
    [10, { face: 'neutral' }],
    [24, { hip: 2, chest: 0, neck: 3, head: 3, gN: 90, gF: 92 }],
  ],
};

// Struck like a bell: the blow goes through her, and she tips over in one piece. The one at her throat will not stop swinging, so she puts a hand on it.
const HURT_HEAVY = {
  kind: 'once', frames: 26, blend: 1, look: 0, lag: { head: 0.6 },
  keys: [
    [0, { hipX: -4, hipY: -2, hip: -14, spine: -3, chest: -6, neck: -8, head: -18, twist: -0.4, hipTwist: -0.2, aN: 78, eN: 1, hN: 10, aF: 70, eF: 1, hF: 10, wO: 0, gN: 82, xN: 1, lNr: 46, gF: 74, xF: 1, lFr: 44, face: 'hurt', handN: 'open', handF: 'open' }],
    [6, { hipX: -8, hip: -36, spine: 0, chest: -1, neck: 0, head: 2, aN: 56, eN: 1, aF: 48, gN: 56, lNr: 56, gF: 52, lFr: 54 }, 'out'],
    [12, { hip: -32, neck: 6, head: 18, aN: 58, aF: 34, eF: 0.56, hF: 40, gN: 59, gF: 55 }, 'io'],
    [17, { hipX: -5, hip: -16, neck: 5, head: 12, aN: 70, aF: 40, eF: 0.5, hF: 60, gN: 76, gF: 70, face: 'neutral', handF: 'fist' }, 'io'],
    [26, { hipX: 0, hipY: 0, hip: 0, spine: 3, chest: 2, neck: 4, head: 2, twist: -0.46, hipTwist: -0.3, aN: 150, eN: 0.94, hN: -16, aF: 8, eF: 0.94, hF: -20, gN: 97, xN: 0.96, lNr: 52, gF: 82, xF: 0.88, lFr: 48, handF: 'open' }, 'io'],
  ],
};

// Other people hang on to walls. She has merely stopped beside this one, with two fingers on it, and hangs from above like always.
const WALL = {
  kind: 'loop', frames: 132, look: 0, hold: 0, breath: 0.3, lag: { head: 3, armN: 5 },
  keys: [
    [0, { hipX: -10, hipY: -4, hip: -3, spine: 2, chest: -2, neck: 3, head: 0, headTurn: 0, twist: -0.46, hipTwist: -0.3, aN: 112, eN: 0.92, hN: 10, aF: -2, eF: 0.8, hF: -16, wO: 0, lNx: 11, lNy: -34, lNr: 10, gF: 96, xF: 0.98, lFr: 60, face: 'neutral', handN: 'relaxed', handF: 'point' }],
    [33, { hipX: -12, hipY: -3, hip: -6, neck: 5, head: 5, aN: 106, aF: -4, eF: 0.85, gF: 90 }],
    [66, { hipX: -9.4, hipY: -4, hip: -2, neck: 3, head: 0, aN: 115, aF: -1, eF: 0.79, gF: 99 }],
    [78, { head: 2, headTurn: -1 }], [104, { hipX: -11.6, hipY: -3.2, hip: -5, neck: 5, head: 9, headTurn: -1, aN: 108, aF: -4, eF: 0.84, gF: 92 }], [116, { head: 2, headTurn: 0 }],
  ],
};

// Goodbye. It was a pleasure.
const KO = {
  kind: 'loop', frames: 26, blend: 1, look: 0,
  keys: [
    [0, { hipX: 0, hipY: -4, hip: -22, spine: 0, chest: -3, neck: 2, head: 6, twist: -0.5, hipTwist: -0.3, aN: 60, eN: 0.5, hN: -40, aF: -46, eF: 0.96, hF: -34, wO: 0, gN: 70, xN: 1, lNr: 60, gF: 66, xF: 1, lFr: 58, face: 'ko', handN: 'open', handF: 'open' }],
    [6, { aF: -60, hF: 24 }], [13, { hip: -24, head: 9, aF: -44, hF: -34, gN: 67, gF: 64 }], [19, { aF: -60, hF: 24 }],
  ],
};

// The same bell, struck more softly. She swings once, and comes to rest.
const HURT_LIGHT = {
  kind: 'once', frames: 18, blend: 1, look: 0, lag: { armN: 1.5, armF: 2 },
  keys: [
    [0, { ...FREE, hipX: -2, hipY: -2, hip: -6, spine: -3, chest: -6, neck: -6, head: -15, twist: -0.4, hipTwist: -0.26, aN: 66, eN: 0.86, hN: 24, aF: 36, eF: 0.8, hF: -10, ...LEGS, face: 'hurt', handN: 'open', handF: 'open' }],
    [5, { hipX: -7, hipY: -2.6, hip: -12, spine: -2, chest: -3, neck: 4, head: 14, aN: 62, aF: 34, lNr: 50, lFr: 44 }, 'out'],
    [12, { hipX: 1.6, hipY: -4.2, hip: 2, spine: 2, chest: 0, neck: 2, head: -3, aN: 79, aF: 55, lNr: 60, lFr: 57, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }, 'io'],
    [18, { ...STANCE, ...FREE }, 'io'],
  ],
};

export default {
  idle: IDLE,
  // She has to let go of the chain, or of the shaft, before she can put a hand on the bell.
  'scythe.idle': rearm(IDLE, ARMS_BOTH, weave(rock(SCYTHE, { aN: 103, w: -21, aF: -5, cL: 31, cA: 38, cR: 60 }), [
    [QUIET, { ...SCYTHE, cA: 32 }, 'io'], [384, { aN: 100, w: -24, aF: -2, cL: 30, cA: 40 }, 'io'], [394, { wO: 0, handF: 'relaxed' }, 'hold'], [402, { cL: 12, cA: 78, cR: 14 }, 'in'], [416, { cA: 96, cR: 4 }, 'out'], [436, { cA: 86 }, 'io'],
    [552, { aN: 101, w: -22, cL: 12, cA: 88, cR: 6 }, 'io'], [574, { aF: 10, eF: 0.8, hF: 0, cL: 14, cA: 70 }, 'io'], [580, { wO: 1, handF: 'grip' }, 'hold'], [600, { ...SCYTHE }, 'io'],
  ], acts)),
  'lance.idle': rearm(IDLE, ARMS_BOTH, weave(rock(LANCE, { aN: 108, w: -12 }), [
    [QUIET, { ...LANCE }, 'io'], [384, { aN: 110, w: -14 }, 'io'], [392, { handF: 'relaxed' }, 'hold'], [402, { wO: 0, w: -8 }, 'io'], [552, { aN: 111, w: -9, wO: 0 }, 'io'], [574, { aF: 20, eF: 0.9, hF: 0, wO: 0.4 }, 'io'], [580, { wO: 1, w: -14, handF: 'grip' }, 'io'], [600, { ...LANCE }, 'io'],
  ], acts)),

  // The shared hold hangs the crescent in front of her bell. She keeps it lower, on a short chain from the far hand, where it swings like a pendulum.
  'scythe.hold': {
    kind: 'hold', frames: 132, sway: 0.2,
    keys: [
      [0, { aN: 100, eN: 0.62, w: -24, aF: -8, eF: 0.82, wO: 1, cL: 33, cA: 28, cR: 56, handN: 'grip', handF: 'grip' }],
      [66, { aN: 103, w: -21, aF: -5, cL: 31, cA: 38, cR: 60 }],
    ],
  },

  // ── On the ground ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Never off her toes. Quick small steps, and above them a figure that slides past like something on wheels.
  walk: {
    kind: 'gait', speed: 4.46, stride: 100, duty: 0.62, reach: 26,
    leg: [
      [0, { r: 30 }],                            // contact: on the ball of the foot
      [0.08, { r: 20 }],                         // down
      [0.33, { r: 22 }],                         // passing
      [0.5, { r: 40 }],                          // up
      [0.62, { r: 62 }],
      [0.69, { x: -30, y: -10, r: 73 }],
      [0.81, { x: -3, y: -11, r: 56 }],
      [0.91, { x: 22, y: -9, r: 36 }],
    ],
    arm: [[0, { a: 116, e: 0.84, h: 18 }], [0.25, { a: 92, e: 0.84, h: 24 }], [0.5, { a: 62, e: 0.78, h: 36 }], [0.75, { a: 88, e: 0.82, h: 28 }]],
    body: [
      [0, { hipX: 0, hipY: 1.4, hip: 1, spine: 2, chest: 0, neck: 3, head: -4, twist: -0.3, hipTwist: -0.16, handN: 'relaxed', handF: 'relaxed' }],
      [0.08, { hipY: 3 }], [0.3, { hipY: -1.6 }], [0.4, { hipY: -2 }],
    ],
    sway: { twist: -0.2, hipTwist: 0.2 },
  },

  // Upright and level: a dancer's leaps, legs long behind her, while the hands hang and follow. The cloak does the rest.
  run: {
    kind: 'gait', speed: 8.4, stride: 236, duty: 0.3, reach: 31,
    leg: [
      [0, { r: 6 }],                             // contact: toes first, leg long
      [0.05, { r: 0 }],                          // down
      [0.15, { r: 10 }],                         // passing
      [0.3, { r: 68 }],                          // up: rolls off the toes
      [0.38, { x: -54, y: -9, r: 98 }],          // the leg stays long behind her
      [0.48, { x: -54, y: -18, r: 112 }],
      [0.6, { x: -28, y: -17, r: 92 }],          // passes low, knee under the skirt
      [0.72, { x: 8, y: -12, r: 52 }],
      [0.85, { x: 40, y: -13, r: 18 }],          // unfolds forward, toes pointed
    ],
    arm: [[0, { a: 128, e: 0.82, h: 20 }], [0.25, { a: 94, e: 0.84, h: 30 }], [0.5, { a: 44, e: 0.78, h: 44 }], [0.75, { a: 84, e: 0.82, h: 34 }]],
    body: [
      [0, { hipX: 0, hipY: 4, hip: 8, spine: 4, chest: 2, neck: 2, head: -11, twist: -0.16, hipTwist: -0.06, handN: 'relaxed', handF: 'relaxed' }],     // contact
      [0.07, { hipY: 7.6 }],                                                                                       // down
      [0.18, { hipY: 3 }],                                                                                         // passing
      [0.3, { hipY: -1.6 }],                                                                                       // up
      [0.4, { hipY: -2 }],                                                                                         // afloat
    ],
    sway: { twist: -0.5, hipTwist: 0.4 },
  },

  // Somebody pulls at the bell, and she goes where it goes: the throat first, everything else hangs behind, toes just over the floor.
  dash: {
    kind: 'once', frames: 11, blend: 3, lag: { head: 0.8 },
    keys: [
      [0, { hipX: -4, hipY: 1, hip: -12, spine: -2, chest: 3, neck: 4, head: 8, twist: -0.4, hipTwist: -0.3, aN: 70, eN: 0.74, hN: 20, aF: 40, eF: 0.74, hF: 10, lNx: -10, lNy: 0, lNr: 50, lFx: 8, lFy: -3, lFr: 40, face: 'effort', handN: 'relaxed', handF: 'relaxed' }],
      [2.5, { hipX: 6, hipY: 17, hip: 46, spine: -14, chest: -15, neck: -6, head: -10, twist: -0.5, hipTwist: 0.2, aN: 170, eN: 1, hN: 14, aF: 158, eF: 0.98, hF: 14, gN: 156, xN: 1, lNr: 52, gF: 146, xF: 0.97, lFr: 50 }, 'out'],
      [8, { hipX: 6, hipY: 15, hip: 41, spine: -12, chest: -13, head: -8, aN: 174, aF: 162, gN: 152, xN: 1, gF: 141, xF: 0.95 }, 'lin'],
      [11, { hipX: 0, hipY: 4, hip: 8, spine: 2, chest: -1, neck: 2, head: -6, twist: -0.3, hipTwist: -0.1, aN: 118, eN: 0.86, aF: 84, eF: 0.8, lNx: -36, lNy: -12, lNr: 82, lFx: 20, lFy: 0, lFr: 26 }, 'io'],
    ],
  },
  // She stops the way a bell stops: the body swings on, the toes do not. Nothing is thrown about.
  skid: {
    kind: 'once', frames: 18, linger: true, blend: 3, lag: { armN: 2, armF: 3, head: 1 },
    keys: [
      [0, { hipX: -5, hipY: 7, hip: -13, spine: -3, chest: 1, neck: 4, head: 8, twist: -0.45, hipTwist: -0.35, aN: 92, eN: 0.9, hN: 10, aF: 40, eF: 0.84, hF: 0, lNx: -14, lNy: 0, lNr: 40, lFx: 23, lFy: 0, lFr: 22, handN: 'relaxed', handF: 'relaxed', face: 'neutral' }],
      [4, { hipX: -7, hipY: 9, hip: -17, aN: 84, aF: 26, lNr: 34, lFr: 16 }, 'out'],
      [8, { hipX: -4, hipY: 6, hip: -10, aN: 78, aF: 24, lFx: 23, lFy: 0 }, 'io'],
      [12, { hipX: 3, hipY: -2, hip: 5, spine: 3, chest: 0, head: -5, aN: 92, aF: 62, lFx: 18, lFy: -5, lFr: 40, lNr: 60 }, 'io'],
      [18, STANCE, 'io'],
    ],
  },
  jumpStart: {
    kind: 'once', frames: 3, blend: 2,
    keys: [
      [0, { hipY: 8, hip: 5, spine: 4, chest: 2, neck: 3, head: -4, twist: -0.3, aN: 92, eN: 0.9, hN: 10, aF: 72, eF: 0.88, hF: 10, lNx: -12, lNr: 44, lFx: 10, lFr: 36 }],
      [3, { hipY: 20, hip: 9, spine: 7, chest: 4, neck: 4, head: -6, aN: 112, eN: 0.96, aF: 90, eF: 0.94, lNx: -12, lNr: 40, lFx: 10, lFr: 30, face: 'neutral' }, 'out'],
    ],
  },
  // A landing is a curtsy: toes first, one foot slides behind the other, the knees give, the head goes down last, and up she comes.
  land: {
    kind: 'once', frames: 17, linger: true, blend: 3, lag: { armN: 1.5, armF: 2, head: 1.5 },
    keys: [
      [0, { hipX: 0, hipY: -1, hip: 0, spine: 2, chest: 0, neck: 3, head: 0, twist: -0.4, hipTwist: -0.3, aN: 152, eN: 0.94, hN: -14, aF: 18, eF: 0.94, hF: -14, lNx: -13, lNy: 0, lNr: 62, lFx: 11, lFy: 0, lFr: 54, handN: 'open', handF: 'open', face: 'neutral' }],
      [2, { hipY: 12, hip: 3, spine: 4, chest: 2, lNr: 58, lFr: 30 }, 'lin'],
      [4.5, { hipX: -2, hipY: 23, hip: 8, spine: 9, chest: 6, neck: 6, head: 6, aN: 132, aF: 36, lNx: -20, lNr: 58, lFx: 12, lFr: 10 }, 'out'],
      [7, { hipY: 22, hip: 7, head: 9, aN: 128, aF: 40, lNx: -20 }, 'io'],
      [13, { hipX: -0.5, hipY: -4.6, hip: -2, spine: 1, chest: -2, neck: 2, head: -3, aN: 84, eN: 0.84, hN: 20, aF: 54, eF: 0.76, hF: -10, lNx: -12, lNr: 60, lFx: 8, lFr: 56, handN: 'relaxed', handF: 'relaxed' }, 'io'],
      [17, STANCE, 'io'],
    ],
  },
  // The bell swings away from the clapper: stiff as a post, all of her leans out of the way, hangs there for a moment, and comes back.
  dodgeSpot: {
    kind: 'once', frames: 24, blend: 2, look: 0.3, lag: { armN: 2, armF: 3 },
    keys: [
      [0, { hipX: 2, hipY: -1, hip: 5, spine: 2, chest: 1, neck: 3, head: -4, twist: -0.4, aN: 76, eN: 0.84, aF: 58, eF: 0.8, lNx: -9, lNr: 54, lFx: 7, lFr: 48, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [5, { hipX: -13, hipY: 3, hip: -27, spine: -4, chest: -4, neck: 4, head: 12, twist: -0.8, hipTwist: -0.5, aN: 106, eN: 0.94, aF: 80, eF: 0.92, lNx: -14, lNr: 40, lFr: 34 }, 'out'],
      [14, { hipX: -15, hipY: 3.6, hip: -31, spine: -5, chest: -5, head: 15, twist: -0.86, aN: 112, aF: 86 }, 'io'],
      [20, { hipX: 2, hipY: -3, hip: 3, spine: 2, chest: 0, neck: 3, head: -4, twist: -0.36, hipTwist: -0.3, aN: 82, aF: 58, lNx: -12, lNr: 58, lFr: 54 }, 'io'],
      [24, STANCE, 'io'],
    ],
  },
  // Wherever she has to go, the bell goes first, and quickly; arms, legs and cloak find out later. The animator tilts her toward the direction.
  dodgeDir: {
    kind: 'once', frames: 20, blend: 3, look: 0, lag: { head: 0.6 },
    keys: [
      [0, { hipX: 0, hipY: 1, hip: 10, spine: 0, chest: -2, neck: 2, head: -4, twist: -0.4, aN: 100, eN: 0.86, hN: 14, aF: 70, eF: 0.8, hF: 14, lNx: -14, lNy: -2, lNr: 62, lFx: 2, lFy: -4, lFr: 58, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [5, { hipX: 3, hipY: 8, hip: 38, spine: -8, chest: -12, neck: -2, head: -8, twist: -0.6, hipTwist: 0.1, aN: 160, eN: 0.98, aF: 146, eF: 0.94, gN: 146, xN: 1, lNr: 54, gF: 132, xF: 0.9, lFr: 52 }, 'out'],
      [13, { hipX: 2, hipY: 8, hip: 32, spine: -7, chest: -10, aN: 154, aF: 138, gN: 138, xN: 0.98, gF: 122, xF: 0.86 }, 'io'],
      [20, { ...STANCE, hipY: -1, hip: 3, aN: 92 }, 'io'],
    ],
  },
  // Withdrawn. Somebody takes the puppet off the stage by its collar, and whatever was in front stays in front a little longer.
  dodgeBack: {
    kind: 'once', frames: 20, blend: 3, look: 0.4, lag: { head: 0.8 },
    keys: [
      [0, { y: 0, hipX: -2, hipY: 0, hip: -8, spine: 4, chest: 4, neck: 4, head: 0, twist: -0.45, aN: 66, eN: 0.84, hN: 10, aF: 40, eF: 0.8, hF: 6, lNx: -9, lNy: -1, lNr: 54, lFx: 11, lFy: 0, lFr: 46, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [5, { y: -4, hipX: -7, hipY: 2, hip: -25, spine: 9, chest: 11, neck: 8, head: 6, twist: -0.3, aN: 34, eN: 0.98, hN: 24, aF: 14, eF: 0.98, hF: 26, gN: 74, xN: 0.9, lNr: 50, gF: 58, xF: 0.96, lFr: 46 }, 'out'],
      [13, { y: -3, hipX: -5, hip: -20, spine: 8, chest: 9, head: 5, aN: 42, aF: 22, gN: 79, gF: 64 }, 'io'],
      [20, { ...STANCE, y: 0, hipY: -1.5 }, 'io'],
    ],
  },

  // ── In the air ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Lifted by the crown: everything below it simply hangs.
  jumpRise: {
    kind: 'loop', frames: 24,
    keys: [
      [0, { hipX: 0, hipY: -2, hip: 4, spine: 0, chest: -5, neck: 1, head: -2, twist: -0.1, hipTwist: -0.3, aN: 106, eN: 0.98, hN: 12, aF: 84, eF: 0.94, hF: 18, gN: 100, xN: 1, lNr: 52, gF: 74, xF: 0.78, lFr: 44, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [12, { aN: 109, aF: 87, gN: 102, gF: 71, xF: 0.76 }],
    ],
  },
  // A bell at the top of its swing: for a moment it does not know which way it will go.
  apex: {
    kind: 'loop', frames: 30,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 0, spine: 2, chest: 0, neck: 3, head: 0, twist: -0.4, hipTwist: -0.3, aN: 128, eN: 0.88, hN: -8, aF: 44, eF: 0.88, hF: -12, gN: 104, xN: 0.9, lNr: 50, gF: 76, xF: 0.72, lFr: 46, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [15, { aN: 134, aF: 38, gN: 101, gF: 72 }],
    ],
  },
  // Both hands hold the cloak open. Down she comes like an umbrella.
  fall: {
    kind: 'loop', frames: 30,
    keys: [
      [0, { hipX: 0, hipY: 0, hip: 0, spine: 3, chest: 2, neck: 4, head: 2, twist: -0.46, hipTwist: -0.3, aN: 168, eN: 0.96, hN: -22, aF: 2, eF: 0.96, hF: -20, gN: 97, xN: 0.96, lNr: 52, gF: 82, xF: 0.86, lFr: 48, face: 'neutral', handN: 'open', handF: 'open' }],
      [15, { aN: 174, aF: -5, gN: 94, gF: 79, xF: 0.84 }],
    ],
  },
  // The clapper drops: one line, feet first, arms at her sides. The cloak comes after.
  fastFall: {
    kind: 'loop', frames: 12,
    keys: [
      [0, { hipX: 0, hipY: -2, hip: 3, spine: 2, chest: 2, neck: 5, head: 8, twist: -0.4, hipTwist: -0.2, aN: 108, eN: 0.98, hN: 16, aF: 76, eF: 0.96, hF: 20, gN: 94, xN: 1, lNr: 54, gF: 88, xF: 0.95, lFr: 52, face: 'effort', handN: 'relaxed', handF: 'relaxed' }],
      [6, { aN: 111, aF: 79, gN: 96 }],
    ],
  },
  // Full circle, the way a bell is rung up: stiff as a board, arms folded, over the top and down again. Her face has no opinion about it.
  airJump: {
    kind: 'once', frames: 27, blend: 3, lag: { head: 0.6 },
    keys: [
      [0, { spin: 6, hipX: 0, hipY: 4, hip: 8, spine: 6, chest: 4, neck: 3, head: -4, twist: -0.1, hipTwist: -0.2, aN: 96, eN: 0.8, aF: 70, eF: 0.76, gN: 74, xN: 0.62, lNr: 26, gF: 58, xF: 0.6, lFr: 22, face: 'neutral', handN: 'relaxed', handF: 'relaxed' }],
      [4, { spin: -8, hipY: -4, hip: -2, spine: -3, chest: -5, neck: 0, head: 0, aN: 62, eN: 0.66, hN: -30, aF: 34, eF: 0.62, hF: -50, gN: 93, xN: 1, lNr: 56, gF: 87, xF: 1, lFr: 54 }, 'out'],
      [9, { spin: -78 }, 'sp'],
      [10, { hip: 0, spine: -4, chest: -6, neck: -2, head: 4, twist: -0.5, aN: 46, eN: 0.5, hN: -60, aF: 22, eF: 0.5, hF: -76 }, 'io'],   // arms folded
      [15.5, { spin: -204 }, 'sp'],
      [18, { aN: 48, aF: 24, gN: 92, gF: 88 }, 'io'],
      [21, { spin: -314 }, 'sp'],
      [23, { hip: 2, spine: 0, chest: -3, neck: 1, head: 0, twist: -0.3, aN: 110, eN: 0.9, hN: 0, aF: 60, eF: 0.88, hF: 0, gN: 98, xN: 0.98, gF: 78, xF: 0.84, lFr: 48 }, 'io'],
      [27, { spin: -360, aN: 124, aF: 48 }, 'out'],
    ],
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  taunt: TAUNT,
  'scythe.taunt': rearm(TAUNT, NEAR, [[0, { ...SCYTHE, wO: 0 }], [12, BEHIND, 'io'], [109, { ...BEHIND, w: 176, cA: 176 }, 'io'], [118, SCYTHE, 'io']]),
  'lance.taunt': rearm(TAUNT, NEAR, [[0, { ...LANCE, wO: 0 }], [4, { wZ: -1 }, 'hold'], [12, STAFF, 'io'], [109, { ...STAFF, w: -90 }, 'io'], [114, { wZ: 1 }, 'hold'], [118, LANCE, 'io']]),

  victory: VICTORY,
  // The crescent hangs under her and keeps the time.
  'scythe.victory': rearm(VICTORY, NEAR, [
    [0, { aN: 118, eN: 0.84, hN: 0, w: 96, cL: 34, cA: 112, cR: 0, wO: 0, handN: 'grip' }], [37, { aN: 115, w: 84, cA: 68 }], [75, { aN: 119, w: 96, cA: 112 }], [112, { aN: 116, w: 84, cA: 68 }],
  ]),
  'lance.victory': rearm(VICTORY, NEAR, [[0, { ...STAFF, aN: 128, eN: 0.9, wG: -6 }], [75, { aN: 125, w: -89 }]]),

  defeat: DEFEAT,
  'scythe.defeat': rearm(DEFEAT, NEAR, [[0, { aN: 150, eN: 0.94, hN: 0, w: 196, cL: 14, cA: 186, cR: 0, wO: 0, handN: 'grip' }], [85, { aN: 151, w: 197 }]]),
  'lance.defeat': rearm(DEFEAT, NEAR, [[0, { aN: 146, eN: 0.92, hN: 0, w: -3, wG: -10, wO: 0, wZ: -1, handN: 'grip' }], [85, { aN: 147, w: -4 }]]),

  intro: INTRO,
  'scythe.intro': rearm(INTRO, NEAR, [[0, { aN: 100, eN: 0.92, hN: 0, w: 92, cL: 30, cA: 96, cR: 0, wO: 0, handN: 'grip' }], [24, { w: 92, cL: 30, cA: 84 }, 'io'], [40, { ...BEHIND, w: 176, cA: 176 }, 'io'], [105, BEHIND, 'io'], [118, SCYTHE, 'io']]),
  'lance.intro': rearm(INTRO, NEAR, [[0, STAFF], [50, STAFF, 'io'], [58, { ...STAFF, wG: -24 }, 'in'], [72, STAFF, 'out'], [84, STAFF, 'io'], [98, { ...STAFF, aN: 112, wG: -28 }, 'io'], [105, { ...STAFF, aN: 112, wG: -29 }, 'io'], [112, { wZ: 1 }, 'hold'], [118, LANCE, 'io']]),

  pickup: PICKUP,
  'scythe.pickup': dress(PICKUP, { 0: { w: -20, cL: 0, cA: -20, cR: 0 }, 3: { w: -14, cL: 0, cA: -14 }, 8: { w: -70, cL: 0, cA: -70 }, 11: { w: -62, cL: 4, cA: -50 }, 16: SCYTHE }),
  'lance.pickup': dress(PICKUP, { 0: { w: -6, wG: 0 }, 3: { w: -2, wG: 0 }, 8: { w: -64, wG: -10 }, 11: { w: -58, wG: -14 }, 16: LANCE }),

  respawn: RESPAWN,
  'scythe.respawn': rearm(RESPAWN, NEAR, [[0, { ...BEHIND, aN: 108 }], [60, { aN: 110, w: 172, cA: 172 }]]),
  'lance.respawn': rearm(RESPAWN, NEAR, [[0, { ...STAFF, wG: 2 }], [60, { aN: 118, w: -90 }]]),

  // ── Signatures, Chain Scythe ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Evensong: a curtsy to the floor, as one does. Then she stands, one arm up, the other one open, and there is a halo over her head.
  'scythe.nsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: weave([
      [0, { ...STANCE, ...SCYTHE, face: 'neutral' }],
      [0.2, { hipX: 0, hipY: -4, hip: -3, spine: 0, chest: -4, neck: 1, head: -7, twist: -0.3, aN: 84, eN: 0.6, w: -50, aF: 30, eF: 0.56, hF: 10, wO: 0, cL: 22, cA: 70, cR: 20, lNr: 64, lFr: 58, handF: 'relaxed' }, 'io'],
      [0.4, { lNy: -9, lNr: 70 }, 'io'],
      [0.6, { hipX: -5, hipY: 25, hip: 8, spine: 12, chest: 9, neck: 9, head: 13, twist: -0.6, hipTwist: -0.4, aN: 160, eN: 1, w: 178, cL: 0, cA: 180, cR: 0, aF: 20, eF: 1, hF: -22, lNx: -32, lNy: 0, lNr: 62, lFx: 10, lFy: 0, lFr: 6, handF: 'open' }, 'io'],
      [0.66, { hipY: 26 }, 'io'],
      [0.9, { hipX: -6, hipY: 28, spine: 14, head: 16, aN: 156, w: 174, lNx: -32, lFx: 10 }, 'io'],
      [1, { hipX: -2, hipY: 10, hip: 2, spine: 2, chest: 0, neck: 3, head: -2, twist: -0.75, hipTwist: -0.3, aN: 204, eN: 1, w: 210, aF: 10, eF: 0.94, lNx: -24, lNy: -3, lNr: 66, lFr: 40, face: 'effort' }, 'in'],
      [1.1, { hipX: 0, hipY: -4.4, hip: -2, spine: -2, chest: -6, neck: 0, head: -4, twist: -0.9, hipTwist: -0.4, aN: 248, eN: 1.05, w: 262, aF: 2, eF: 1, hF: -26, lNx: -12, lNy: 0, lNr: 68, lFx: 6, lFr: 66 }, 'out'],
      [1.55, { hipX: 0.6, twist: -0.94, aN: 251, w: 266, aF: -2 }, 'io'],
      [2.12, { hipX: -0.6, hipY: -4.8, twist: -0.88, aN: 248, eN: 1.04, w: 268, aF: 4 }, 'io'],
      // The chain comes home by itself. She does not move until it has.
      [2.36, { hipY: -4.4, chest: -6, head: -3, aN: 246, eN: 1, w: 280, cL: 0, cA: 990, cR: 0, wZ: 1, aF: 8, lNx: -12, lNr: 66, lFx: 6, lFr: 64 }, 'out'],
      [2.52, { hipY: -4, twist: -0.86, aN: 243, w: 284, aF: 14, wO: 0, face: 'neutral' }, 'io'],
      [2.78, { hipY: 1, hip: 0, spine: 3, chest: 1, neck: 4, head: 2, twist: -0.6, aN: 170, eN: 0.8, w: 320, aF: 6, eF: 0.86, hF: 0, wO: 0.2, cL: 18, cA: 1060, cR: 30, lNr: 54, lFr: 50 }, 'io'],
      [3, { ...STANCE, ...SCYTHE, w: 336, cA: 1108 }, 'io'],
    ], halo()),
    events: [[0.3, 'sfx', { name: 'sig.spirit', vol: 0.4 }], [1, 'sfx', 'swing.scythe.heavy'], [1.04, 'sfx', { name: 'sig.bell', rate: 1.5 }], [1.5, 'sfx', 'swing.scythe'], [1.04, 'fx', 'maelis.evensong']],
  },

  // Toll the Hour: "after you", says the hand. The crescent goes out along the floor as far as the chain allows, hooks somebody, and she pulls the way one
  // pulls the rope of a bell, with the whole back. Then the other end of the scythe arrives. It is a bell.
  'scythe.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.03 },
    keys: [
      [0, { ...STANCE, ...SCYTHE, wS: 1, face: 'neutral' }],
      [0.22, { hipX: 5, hipY: 2, hip: 7, spine: 5, chest: 4, head: -8, twist: -0.1, hipTwist: -0.1, aN: 72, eN: 0.76, w: 10, aF: 60, eF: 0.6, wO: 0, cL: 30, cA: 64, cR: 20, lFx: 12, lFy: -5, lFr: 40, handF: 'relaxed' }, 'io'],
      [0.6, { hipX: -6, hipY: 10, hip: -8, spine: -4, chest: -4, neck: 4, head: 10, twist: -0.95, hipTwist: -0.55, aN: 176, eN: 1, w: 160, cL: 42, cA: 104, cR: 0, aF: 2, eF: 1, hF: -18, lNx: -14, lNy: 0, lNr: 48, lFx: 25, lFy: 0, lFr: 56, handF: 'open' }, 'io'],
      [0.68, { hipX: -8 }, 'io'],
      [0.9, { hipX: -9, hipY: 11, hip: -10, head: 12, aN: 184, w: 170, cL: 46, cA: 132, lNx: -14, lFx: 25 }, 'io'],
      // The crescent flies straight through her hand, along the floor and away.
      [1, { hipX: -4, hipY: 7, hip: 4, spine: 3, chest: 1, head: -4, twist: -0.4, hipTwist: 0.3, aN: 138, eN: 1, w: 128, cL: 34, cA: 164, aF: 60, eF: 0.8, lNr: 52, lFx: 40, lFy: -8, lFr: 10, face: 'effort' }, 'in'],
      [1.053, { hipX: 7, hipY: 16, hip: 16, spine: 7, chest: 4, head: -18, twist: 0.35, hipTwist: 0.5, aN: 62, eN: 0.98, w: 24, cL: 10, cA: 22, lFx: 43, lFy: -3, lFr: 0 }, 'lin'],
      [1.105, { hipX: 14, hipY: 21, hip: 24, spine: 10, chest: 6, neck: 2, head: -28, twist: 0.8, hipTwist: 0.55, aN: 30, eN: 1.04, w: 18, cL: 96, cA: 14, aF: 168, eF: 0.94, hF: 0, lNx: -28, lNy: -2, lNr: 66, lFx: 43, lFy: 0 }, 'lin'],
      [1.158, { hipX: 17, hipY: 23, aN: 21, w: 12, cL: 150, cA: 9, aF: 176, lNr: 70 }, 'lin'],
      [1.2, { cL: 158, cA: 8 }, 'out'],
      [1.3, { hipX: 18, hipY: 23.5, aN: 18, eN: 1.05, w: 9, cL: 160, cA: 8, lNx: -28, lNy: 0, lNr: 72, lFx: 43 }, 'io'],      // it bites
      // The pull: hips first, then the back, then the arm, and the chain runs home over the floor.
      [1.42, { hipX: 6, hipY: 20, hip: 2, spine: 4, chest: 2, head: -6, twist: 0.2, hipTwist: -0.3, aN: 30, eN: 0.96, w: 14, cL: 120, cA: 12, lNx: -28, lNr: 44, lFx: 40, lFy: -7, lFr: -14 }, 'in'],
      [1.63, { hipX: -8, hipY: 19, hip: -22, spine: -6, chest: -5, neck: 2, head: 20, twist: -0.9, hipTwist: -0.6, aN: 150, eN: 0.84, w: 30, cL: 46, cA: 36, aF: 24, eF: 0.94, lNr: 20, lFx: 30, lFy: 0, lFr: -18 }, 'lin'],
      [1.69, { hipX: -8, hipY: 19, twist: -0.95, hipTwist: -0.2, aN: 170, eN: 0.8, w: 76, cL: 14, cA: 100, wZ: 1 }, 'out'],
      [1.7, { wZ: -1 }, 'hold'],
      // And the bell.
      [1.74, { hipX: 8, hipY: 18, hip: 12, spine: 8, chest: 6, head: -18, twist: 0.4, hipTwist: 0.5, aN: 70, eN: 0.8, w: 146, cL: 4, cA: 150, aF: 130, eF: 0.8, lNr: 56, lFx: 38, lFy: -6, lFr: -8 }, 'in'],
      [1.789, { hipX: 17, hipY: 20, hip: 18, spine: 10, chest: 7, head: -24, twist: 0.9, hipTwist: 0.6, aN: -2, eN: 1.05, w: 182, cL: 20, cA: 168, aF: 172, eF: 1, lNx: -28, lNr: 70, lFx: 43, lFy: 0, lFr: 0 }, 'lin'],
      [1.85, { w: 190 }, 'out'], [1.91, { w: 176 }, 'io'], [1.97, { w: 186, aN: 2 }, 'io'], [2.05, { w: 180, cL: 26, cA: 150 }, 'io'],   // it rings
      [2.5, { hipX: 15, hipY: 18.5, hip: 16, head: -20, twist: 0.85, aN: 4, w: 183, cL: 28, cA: 132, wO: 0, aF: 168, lNx: -28, lNy: 0, lNr: 64, lFx: 43, lFy: 0, face: 'neutral' }, 'io'],
      [2.72, { hipX: 6, hipY: 14, hip: 4, spine: 4, chest: 1, head: -6, twist: 0, hipTwist: 0, aN: 60, eN: 0.74, w: 264, wZ: -1, cL: 16, cA: 80, cR: 10, aF: 60, eF: 0.74, lNx: -20, lNy: -8, lNr: 70, lFx: 40, lFy: 0, lFr: 20 }, 'io'],
      [2.74, { wZ: 1 }, 'hold'],
      [2.86, { hipY: 5, lNx: -12, lNy: 0, lNr: 58, lFx: 24, lFy: -8, lFr: 50 }, 'io'],
      [3, { ...STANCE, ...SCYTHE, w: 336 }, 'io'],
    ],
    events: [[0.3, 'sfx', { name: 'sig.spirit', vol: 0.35 }], [1, 'sfx', 'swing.scythe.heavy'], [1.1, 'fx', 'maelis.cast'], [1.36, 'sfx', 'swing.scythe'], [1.78, 'sfx', 'sig.bell'], [1.78, 'fx', 'maelis.toll']],
  },

  // Grave Pendulum: both arms up to a rope that only she can see, and one knee with them. Then the weight falls. She is the clock, so she stays where she is:
  // only the arm goes past her, along the floor, and lifts the moon in front of her.
  'scythe.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...SCYTHE, face: 'neutral' }],
      [0.14, { hipX: 2, hipY: 3, hip: 4, spine: 4, chest: 3, head: -3, twist: -0.2, aN: 92, eN: 0.7, w: -14, aF: 20, eF: 0.8, cL: 28, cA: 40, lNr: 48, lFr: 42 }, 'io'],
      [0.15, { wO: 0, handF: 'relaxed' }, 'hold'],
      // The crescent stays on a short chain until the arm is up there, then it runs out to its full length and stops, as if somebody had stopped the time.
      [0.36, { lNy: -5, aN: 150, eN: 0.86, w: 62, cL: 10, cA: 112, cR: 0, aF: -30, eF: 0.9 }, 'io'],
      [0.62, { hipX: -2, hipY: -4, hip: -2, spine: -5, chest: -8, neck: 0, head: 8, twist: -1, hipTwist: -0.4, aN: 232, eN: 1.02, w: 118, cL: 50, cA: 174, cR: 0, aF: -80, eF: 1, hF: 6, lNx: -5, lNy: 0, lNr: 68, lFx: 15, lFy: -33, lFr: 58, handF: 'open' }, 'io'],
      [0.66, { hipY: -4.4 }, 'io'],
      [0.92, { hipX: -4, hipY: -4.8, hip: -4, chest: -10, head: 10, aN: 226, w: 112, cL: 56, cA: 162, lNx: -5, lFy: -35 }, 'io'],
      [1, { hipX: -2, hipY: -2, hip: -1, spine: -2, chest: -4, head: 4, twist: -0.8, hipTwist: 0, aN: 180, eN: 1.02, w: 120, cL: 46, cA: 132, aF: -60, eF: 0.96, lNr: 64, lFx: 19, lFy: -20, lFr: 50, face: 'effort' }, 'in'],
      [1.12, { hipX: 1, hipY: 0, hip: 2, spine: 2, chest: 1, head: -1, twist: -0.4, hipTwist: 0.3, aN: 128, eN: 0.96, w: 106, cL: 20, cA: 112, aF: -20, lNr: 56, lFx: 21, lFy: -3, lFr: 46 }, 'lin'],
      [1.22, { hipX: 4, hipY: 1, hip: 4, spine: 3, chest: 2, head: -4, twist: 0, aN: 88, eN: 0.8, w: 82, cL: 2, cA: 84, aF: 40, lNx: -10, lFx: 21, lFy: 0 }, 'lin'],
      [1.36, { hipX: 8, hipY: 0, hip: 6, spine: 2, chest: 1, head: -4, twist: 0.5, hipTwist: 0.5, aN: 38, eN: 1, w: 36, cL: 34, cA: 42, aF: 120, lNx: -18, lNy: -5, lNr: 78, lFr: 52 }, 'lin'],
      [1.56, { hipX: 11, hipY: 0, hip: 6, spine: 0, chest: -3, head: -5, twist: 0.75, aN: 0, eN: 1.05, w: 0, cL: 52, cA: 4, aF: 160, eF: 0.96, lNx: -34, lNy: -12, lNr: 94, lFr: 58 }, 'lin'],
      [2, { hipX: 13, hipY: -2.4, hip: 5, spine: -2, chest: -7, neck: -2, head: -7, twist: 0.6, aN: -32, eN: 1.05, w: -40, cL: 50, cA: -38, aF: 172, hF: 12, lNx: -46, lNy: -19, lNr: 106, lFx: 21, lFy: 0, lFr: 64 }, 'out'],
      [2.16, { hipY: -3, aN: -38, w: -50, cL: 48, cA: -50, aF: 174 }, 'out'],
      [2.48, { hipX: 12, hipY: -2.4, chest: -7, head: -6, aN: -35, eN: 1.02, w: -44, wO: 0, cL: 44, cA: -40, cR: 0, aF: 168, lNx: -44, lNy: -17, lNr: 102, lFx: 21, lFr: 61, face: 'neutral' }, 'io'],
      [2.74, { hipX: 2, hipY: 2, hip: 2, spine: 3, chest: 1, neck: 3, head: -2, twist: 0, aN: 30, eN: 0.84, w: -20, wO: 0.1, cL: 28, cA: 4, cR: 26, aF: 60, eF: 0.8, lNx: -13, lNy: 0, lNr: 60, lFx: 18, lFy: -2, lFr: 52 }, 'io'],
      [3, { ...STANCE, ...SCYTHE }, 'io'],
    ],
    events: [[0.3, 'sfx', { name: 'sig.spirit', vol: 0.35 }], [1, 'sfx', 'swing.scythe.heavy'], [1.22, 'sfx', { name: 'sig.bell', vol: 0.8, rate: 0.75 }], [1, 'fx', 'maelis.pendulum']],
  },

  // ── Signatures, Lance ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  // Steeple: knees bent, head bowed to the shaft, a quiet word. Then there is a tower. The lance goes up beside her face, not in front of it.
  'lance.nsig': {
    kind: 'attack', look: 0, trail: [], lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...LANCE, wS: 1, face: 'neutral' }],
      [0.2, { hipX: 0, hipY: -4, hip: -3, spine: -1, chest: -4, head: -5, twist: -0.3, aN: 50, eN: 0.62, w: -56, wP: 40, lNr: 64, lFr: 58 }, 'io'],
      [0.4, { lNy: -8, lNr: 70 }, 'io'],
      [0.6, { hipX: -5, hipY: 25, hip: 4, spine: 8, chest: 6, neck: 9, head: 12, twist: -0.1, hipTwist: -0.2, aN: 26, eN: 0.86, w: -90, wG: -22, wP: 22, lNx: -24, lNy: 0, lNr: 60, lFx: 14, lFy: 0, lFr: 30 }, 'io'],
      [0.66, { hipY: 26 }, 'io'],
      [0.9, { hipY: 28, spine: 10, head: 16, aN: 30, eN: 0.84, w: -91, lNx: -24, lFx: 14 }, 'io'],
      [1, { hipX: -1, hipY: 8, hip: 0, spine: 0, chest: -2, neck: 2, head: -2, twist: -0.6, aN: -40, eN: 0.66, w: -92, wG: -24, wP: 18, lNx: -15, lNy: -2, lNr: 64, lFx: 9, lFr: 50, face: 'effort' }, 'in'],
      [1.14, { hipX: 1, hipY: -5, hip: 2, spine: -2, chest: -7, neck: 0, head: -6, twist: -1, hipTwist: -0.5, aN: -100, eN: 1.05, w: -88, wS: 1.1, wG: -28, wP: 12, lNx: -7, lNy: 0, lNr: 74, lFx: 5, lFr: 72 }, 'out'],
      [1.4, { wS: 1 }, 'out'],
      [2, { hipY: -5.4, head: -8, aN: -102, w: -87 }, 'io'],
      [2.44, { hipX: 1, hipY: -4.8, chest: -6, head: -5, twist: -0.95, aN: -99, eN: 1.02, w: -89, wG: -28, wP: 14, lNx: -7, lNr: 72, lFx: 5, lFr: 70, face: 'neutral' }, 'io'],
      [2.74, { hipX: 0, hipY: 1, hip: 0, spine: 3, chest: 1, neck: 4, head: 2, twist: -0.4, aN: 20, eN: 0.62, w: -60, wP: 36, lNr: 56, lFr: 50 }, 'io'],
      [3, { ...STANCE, ...LANCE }, 'io'],
    ],
    events: [[0.3, 'sfx', { name: 'sig.spirit', vol: 0.4 }], [1, 'sfx', 'swing.lance.heavy'], [1, 'sfx', 'sig.spirit'], [1.02, 'fx', 'maelis.steeple'], [1.12, 'sfx', { name: 'sig.bell', rate: 1.2, vol: 0.7 }]],
  },

  // Procession: ankles together, she is carried forward an inch above the floor. One. Two. And the last one with the whole body.
  'lance.ssig': {
    kind: 'attack', look: 0, lag: { head: 0.04 },
    keys: [
      [0, { ...STANCE, ...LANCE, y: 0, wS: 1, face: 'neutral' }],
      [0.24, { hipX: 4, hipY: 4, hip: 8, spine: 5, chest: 4, head: -10, twist: 0, aN: 80, eN: 0.66, w: -4, wP: 48 }, 'io'],
      [0.6, { hipX: -8, hipY: -3, hip: -7, spine: -3, chest: -3, neck: 4, head: 8, twist: -0.95, hipTwist: -0.5, aN: 172, eN: 0.92, w: -1, wP: 62, lNx: -10, lNy: 0, lNr: 60, lFx: 12, lFy: -20, lFr: 58 }, 'io'],
      [0.68, { hipX: -10 }, 'io'],
      [0.9, { hipX: -10, hipY: -3.6, hip: -9, head: 10, aN: 175, eN: 0.97, w: 0, lNx: -10, lFy: -22 }, 'io'],
      [1, { y: -3, hipX: 0, hipY: 0, hip: 4, spine: 0, chest: 0, head: -4, twist: -0.2, hipTwist: 0.2, aN: 96, eN: 0.6, w: -4, wP: 40, gN: 112, xN: 0.98, lNr: 54, gF: 98, xF: 0.96, lFr: 52, face: 'effort' }, 'in'],
      [1.08, { y: -7, hipX: 6, hip: 10, spine: 2, chest: 0, head: -10, twist: 0.6, aN: -4, eN: 1.04, w: -7, wP: 26 }, 'lin'],                    // one
      [1.16, { aN: -2, eN: 1.02, w: -5, gN: 118, gF: 104 }, 'io'],
      [1.3, { y: -8, hipX: -2, hip: 2, spine: -1, head: -2, twist: -0.8, aN: 160, eN: 0.66, w: 3, wP: 56 }, 'io'],
      [1.4, { hipX: 6, hip: 12, spine: 3, head: -12, twist: 0.7, aN: 14, eN: 1.04, w: 9, wP: 26, gN: 122, gF: 108 }, 'in'],                       // two
      [1.48, { aN: 16, eN: 1.02, w: 10 }, 'io'],
      [1.62, { y: -7, hipX: -6, hipY: 2, hip: -6, spine: -4, chest: -4, head: 6, twist: -1, hipTwist: -0.4, aN: 172, eN: 0.9, w: 0, wP: 62, gN: 100, xN: 0.9, gF: 70, xF: 0.7, lFr: 40 }, 'io'],
      [1.73, { y: -2, hipX: 15, hipY: 19, hip: 26, spine: 8, chest: 4, neck: 2, head: -30, twist: 0.95, hipTwist: 0.6, aN: 2, eN: 1.05, w: 0, wS: 1.1, wP: 24, lNx: -50, lNy: -8, lNr: 88, lFx: 36, lFy: -2, lFr: 6 }, 'in'],   // three
      [1.85, { y: 0, hipX: 16, hipY: 22, wS: 1, w: 2, lNx: -44, lNy: -4, lNr: 84, lFx: 38, lFy: 0, lFr: 0 }, 'out'],
      [2.1, { hipX: 14, hipY: 24, hip: 24, aN: 4, w: 3, lNx: -36, lNy: 0, lNr: 72 }, 'out'],
      [2.48, { hipX: 12, hipY: 22.6, hip: 21, head: -25, twist: 0.9, aN: 6, eN: 1.02, w: 2, lNx: -36, lNy: 0, lNr: 68, lFx: 38, lFy: 0, face: 'neutral' }, 'io'],
      [2.72, { hipX: 6, hipY: 13, hip: 8, spine: 4, chest: 2, head: -10, twist: 0.1, hipTwist: 0, aN: 70, eN: 0.6, w: -8, wP: 44, lNx: -26, lNy: -9, lNr: 74, lFx: 32, lFr: 20 }, 'io'],
      [2.86, { hipY: 5, lNx: -13, lNy: 0, lNr: 58, lFx: 20, lFy: -7, lFr: 50 }, 'io'],
      [3, { ...STANCE, ...LANCE }, 'io'],
    ],
    events: [[0.3, 'sfx', { name: 'sig.spirit', vol: 0.35 }], [1, 'sfx', 'swing.lance'], [1, 'sfx', { name: 'sig.spirit', vol: 0.7 }], [1.34, 'sfx', 'swing.lance'], [1.66, 'sfx', 'swing.lance.heavy'], [1.73, 'sfx', { name: 'sig.bell', rate: 1.1, vol: 0.8 }], [1.02, 'fx', 'maelis.procession']],
  },

  // Last Rites: the lance stands on its head in front of her, as high as she can hold it, and she bows to it. Then she is on one knee, and what she was holding
  // up there has arrived.
  'lance.dsig': {
    kind: 'attack', look: 0, lag: { head: 0.05 },
    keys: [
      [0, { ...STANCE, ...LANCE, face: 'neutral' }],
      [0.26, { hipX: 2, hipY: 5, hip: 5, spine: 6, chest: 4, neck: 4, head: 0, twist: -0.2, aN: 92, eN: 0.6, w: 6, wG: -16, wP: 50, lNr: 46, lFr: 40 }, 'io'],
      [0.42, { hipY: 2, aN: 2, eN: 0.84, w: 58, wG: 14, wP: 60, lNy: -5 }, 'io'],
      [0.6, { hipX: -2, hipY: -0.6, hip: -4, spine: -3, chest: -5, neck: 7, head: 13, twist: 0.1, hipTwist: -0.1, aN: -34, eN: 0.96, w: 90, wG: 40, wP: 84, lNx: -9, lNy: 0, lNr: 70, lFx: 5, lFy: 0, lFr: 68 }, 'io'],
      [0.66, { hipY: -1 }, 'io'],
      [0.9, { hipX: -3, hipY: -1.2, hip: -6, chest: -6, head: 16, aN: -42, eN: 1, w: 90, wG: 40 }, 'io'],
      [1, { hipX: 3, hipY: 14, hip: 6, spine: 6, chest: 4, neck: 4, head: 2, twist: 0, aN: -18, eN: 0.96, w: 91, wG: 42, wP: 78, lNx: -18, lNy: -2, lNr: 68, lFx: 18, lFy: 0, lFr: 20, face: 'effort' }, 'in'],
      [1.1, { hipX: -2, hipY: 30, hip: 0, spine: 3, chest: 2, neck: 8, head: 10, twist: 0, hipTwist: -0.1, aN: 14, eN: 0.86, w: 91, wG: 50, wP: 64, lNx: -28, lNy: 0, lNr: 66, lFx: 18, lFr: 0 }, 'out'],
      [1.3, { hipY: 31, chest: 3, neck: 11, head: 15, aN: 15 }, 'out'],
      [2, { hipY: 30.6, head: 17, lNx: -28, lFx: 18 }, 'io'],
      [2.48, { hipX: -2, hipY: 30, hip: 0, spine: 3, chest: 2, neck: 9, head: 13, twist: 0, aN: 14, eN: 0.86, w: 91, wG: 50, wP: 64, lNx: -28, lNy: 0, lNr: 64, lFx: 18, lFy: 0, lFr: 0, face: 'neutral' }, 'io'],
      [2.62, { hipY: 20, aN: 4, eN: 0.84, w: 62, wG: 30, wP: 60 }, 'io'],
      [2.78, { hipX: -1, hipY: 6, hip: 2, spine: 4, chest: 1, neck: 4, head: 2, twist: -0.3, aN: 60, eN: 0.66, w: 20, wG: -16, wP: 50, lNx: -14, lNy: -5, lNr: 60, lFx: 14, lFr: 40 }, 'io'],
      [3, { ...STANCE, ...LANCE }, 'io'],
    ],
    events: [[0.3, 'sfx', { name: 'sig.spirit', vol: 0.4 }], [1, 'sfx', 'swing.lance.heavy'], [1.16, 'sfx', 'sig.bell'], [0.7, 'fx', 'maelis.lastrites']],
  },

  // ── Being hit, and holding on ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

  tumble: TUMBLE,
  hurtHeavy: HURT_HEAVY,
  wallCling: WALL,
  ko: KO,
  // The crescent lies against her skirts like an anchor, the lance in both hands before her like a candle.
  'scythe.tumble': dress(TUMBLE, { 0: { w: 88, wZ: 1, cL: 0, cA: 88, cR: 0, aN: 58, eN: 0.5, hN: 0, handN: 'grip' }, 24: { w: 92, cA: 92 } }),
  'lance.tumble': dress(TUMBLE, { 0: { w: -90, wZ: 1, wG: 0, wO: 1, wP: 0, aN: 22, eN: 0.5, hN: 0, handN: 'grip', handF: 'grip' }, 24: { w: -87 } }),
  'scythe.hurtHeavy': dress(HURT_HEAVY, { 0: { w: 70, wZ: 1, cL: 6, cA: 60, cR: 0, handN: 'grip' }, 6: { w: 44, cL: 16, cA: 36 }, 12: { w: 52, cL: 6, cA: 70 }, 17: { w: 80, cL: 0, cA: 96 }, 26: { w: 170, wZ: -3, cL: 12, cA: 158, cR: -20 } }),
  'lance.hurtHeavy': dress(HURT_HEAVY, { 0: { w: -86, wZ: 1, wG: -6, wO: 0, wP: 0, handN: 'grip' }, 6: { w: -58 }, 12: { w: -56 }, 17: { w: -46 }, 26: { aN: 124, eN: 0.8, w: -30, wG: -20 } }),
  // The crescent bites into the wall and she hangs under it; the lance stands beside her as it always does.
  'scythe.wallCling': rearm(WALL, NEAR, [[0, { aN: 4, eN: 0.56, hN: 0, w: -20, wZ: 1, cL: 0, cA: -20, cR: 0, aF: 74, eF: 0.8, hF: 10, handN: 'grip', handF: 'relaxed' }], [33, { aN: 2, eN: 0.62, w: -23, cA: -23 }], [66, { aN: 5, eN: 0.54, w: -19, cA: -19 }], [104, { aN: 2, eN: 0.61, w: -22, cA: -22 }]]),
  'lance.wallCling': dress(WALL, { 0: STAFF, 33: { aN: 117, w: -93 }, 66: { aN: 121, w: -90 }, 104: { aN: 118, w: -92 } }),
  'scythe.ko': dress(KO, { 0: { aN: 122, eN: 0.92, hN: 0, w: 146, wZ: 1, cL: 0, cA: 146, cR: 0, handN: 'grip' }, 13: { aN: 118, w: 141, cA: 141 } }),
  'lance.ko': dress(KO, { 0: { aN: 72, eN: 0.66, hN: 0, w: -112, wZ: -1, wG: -6, wO: 0, wP: 0, handN: 'grip' }, 13: { w: -115 } }),
  hurtLight: HURT_LIGHT,
  'scythe.hurtLight': rearm(HURT_LIGHT, ARMS_BOTH, [[0, { ...SCYTHE, aN: 92, w: -34, aF: -14 }], [5, { aN: 86, w: -38, aF: -18, cA: 34 }, 'out'], [12, { aN: 106, w: -18, aF: -4, cA: 24 }, 'io'], [18, SCYTHE, 'io']]),
  'lance.hurtLight': rearm(HURT_LIGHT, ARMS_BOTH, [[0, { ...LANCE, aN: 104, w: -25 }], [5, { aN: 100, w: -29 }, 'out'], [12, { aN: 115, w: -12 }, 'io'], [18, LANCE, 'io']]),
};
