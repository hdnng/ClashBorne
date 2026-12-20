// The channels of a pose. A pose is a Float64Array with one number per channel (index = CH.<name>) plus three words: face and the two
// hand shapes. Clips key any subset; everything else falls back to the REST stance below.
//
// Units: degrees in screen space (0 = forward, -90 = up, 90 = down, 180 = backward), wu, or 0..1. Authored facing right.

const ANGLE = 1;   // wraps around the circle when one clip blends into another
const FLIP = 2;    // changes sign when the fighter turns around
const MIRROR = 4;  // becomes 180 - value when the fighter turns around (directions)
const LEG = 8;     // a length that is scaled with the leg length of the body

/** [name, rest value, flags]. The order is the storage order. */
const TABLE = [
  // whole body
  ['x', 0, FLIP | LEG], ['y', 0, LEG],                                 // root offset: moves everything, feet included
  ['spin', 0, ANGLE | FLIP],                                           // turns the whole figure around its centre, clockwise
  ['sx', 1, 0], ['sy', 1, 0],                                          // squash and stretch
  // trunk. hip tilts the pelvis and everything above it, the others are relative to the part below. Positive leans forward
  ['hipX', 0, FLIP | LEG], ['hipY', 4.5, LEG], ['hip', 2, ANGLE | FLIP],
  ['spine', 4, ANGLE | FLIP], ['chest', 3, ANGLE | FLIP], ['neck', 2, ANGLE | FLIP], ['head', -8, ANGLE | FLIP],
  // fake turn around the vertical axis, -1..1. Negative opens the chest to the viewer (near shoulder back), positive closes it
  ['twist', -0.3, FLIP], ['hipTwist', -0.16, FLIP], ['headTurn', 0, 0],
  // arms: direction from shoulder to hand, extension 0..1, hand bend, elbow swing (1 = natural, 0 = toward the viewer, -1 = the other way)
  ['aN', 70, ANGLE | MIRROR], ['eN', 0.66, 0], ['hN', 0, ANGLE | FLIP], ['bN', 1, FLIP],
  ['aF', 28, ANGLE | MIRROR], ['eF', 0.62, 0], ['hF', 0, ANGLE | FLIP], ['bF', 1, FLIP],
  // legs: sole position from the fighter origin and foot pitch (positive = heel up), knee swing
  ['lNx', -14, FLIP | LEG], ['lNy', 0, LEG], ['lNr', 0, ANGLE], ['kN', 1, FLIP],
  ['lFx', 15, FLIP | LEG], ['lFy', 0, LEG], ['lFr', 0, ANGLE], ['kF', 1, FLIP],
  // legs, other way to say it: direction from hip to ankle and extension 0..1
  ['gN', 100, ANGLE], ['xN', 0.97, 0], ['gF', 78, ANGLE], ['xF', 0.97, 0],
  // weapon
  ['w', -40, ANGLE | MIRROR], ['wG', 0, 0], ['wO', 0, 0], ['wP', 0, 0], ['wZ', 1, 0], ['wS', 1, 0], ['draw', 0, 0],
  ['cL', 0, 0], ['cA', 90, ANGLE | MIRROR], ['cR', 0, ANGLE], ['glow', 0, 0],
  // far arm in front of the body (1), behind it (-1) or automatic (0)
  ['fZ', 0, 0],
  // where elbows and knees are besides where the limb would put them, wu. Not for clips: the animator spreads a jump of the joint over some ticks
  ['jNx', 0, FLIP], ['jNy', 0, 0], ['jFx', 0, FLIP], ['jFy', 0, 0], ['qNx', 0, FLIP], ['qNy', 0, 0], ['qFx', 0, FLIP], ['qFy', 0, 0],
];

/** Number of numeric channels. */
export const NC = TABLE.length;
/** Channel name -> index. */
export const CH = Object.freeze(Object.fromEntries(TABLE.map(([name], i) => [name, i])));
export const CHANNEL_NAMES = Object.freeze(TABLE.map(t => t[0]));
/** Channels that hold a word instead of a number. They switch when a key is reached. */
export const WORDS = Object.freeze(['face', 'handN', 'handF']);
export const FACES = Object.freeze(['neutral', 'effort', 'hurt', 'ko', 'happy']);
export const HANDS = Object.freeze(['grip', 'fist', 'open', 'relaxed', 'point']);

export const isAngle = TABLE.map(t => (t[2] & ANGLE) !== 0);
const FLAGS = TABLE.map(t => t[2]);

/** Arm and weapon channels: what a weapon hold may own. */
export const ARM_CHANNELS = Object.freeze(['aN', 'eN', 'hN', 'bN', 'aF', 'eF', 'hF', 'bF', 'w', 'wG', 'wO', 'wP', 'wZ', 'wS', 'draw', 'cL', 'cA', 'cR', 'fZ'].map(n => CH[n]));
/** Channels of the two feet. The foot system owns them, so ordinary blending leaves them alone. */
export const FOOT_CHANNELS = Object.freeze(['lNx', 'lNy', 'lNr', 'lFx', 'lFy', 'lFr', 'gN', 'xN', 'gF', 'xF'].map(n => CH[n]));
/** The same arm or leg channel on the other side. */
export const OTHER = Object.freeze(CHANNEL_NAMES.map((n, i) => {
  const swap = n.endsWith('N') ? `${n.slice(0, -1)}F` : n.endsWith('F') ? `${n.slice(0, -1)}N` : /^lN/.test(n) ? n.replace('lN', 'lF') : /^lF/.test(n) ? n.replace('lF', 'lN') : n;
  return CH[swap] ?? i;
}));

/**
 * @typedef {Object} Pose
 * @property {Float64Array} v   One number per channel, see CH
 * @property {string} face      neutral | effort | hurt | ko | happy
 * @property {string} handN     grip | fist | open | relaxed | point, '' = chosen automatically
 * @property {string} handF
 */
/** @returns {Pose} */
export const makePose = () => ({ v: Float64Array.from(TABLE, t => t[1]), face: 'neutral', handN: '', handF: '' });
/** The neutral fighting stance. Channels a clip does not key keep these values. */
export const REST = Object.freeze(makePose());

export function copyPose(from, to) {
  to.v.set(from.v); to.face = from.face; to.handN = from.handN; to.handF = from.handF;
  return to;
}

/** out = a + (b - a) * k. Words come from whichever side weighs more. */
export function mixPose(a, b, k, out) {
  const p = a.v, q = b.v, o = out.v;
  for (let i = 0; i < NC; i++) o[i] = p[i] + (q[i] - p[i]) * k;
  const w = k < 0.5 ? a : b;
  out.face = w.face; out.handN = w.handN; out.handF = w.handF;
  return out;
}

/** The same picture, described from the other facing: limbs keep pointing where they point on screen. */
export function mirrorPose(pose) {
  const v = pose.v;
  for (let i = 0; i < NC; i++) {
    if (FLAGS[i] & FLIP) v[i] = -v[i];
    else if (FLAGS[i] & MIRROR) v[i] = 180 - v[i];
  }
  return pose;
}

/** Write a plain object such as { aN: 40, face: 'effort' } into a pose. Unknown names throw, so that typing mistakes surface at once. */
export function setPose(pose, values) {
  for (const name in values) {
    if (CH[name] !== undefined) pose.v[CH[name]] = values[name];
    else if (WORDS.includes(name)) pose[name] = values[name];
    else throw new Error(`Unknown channel "${name}"`);
  }
  return pose;
}
