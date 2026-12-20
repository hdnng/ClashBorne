// Proportions of a figure. One set of clips fits every body, because hips and feet scale with the legs and arms are authored as a share of
// their reach.

/** Measures of the standard body in wu. A figure with all factors at 1 stands 129 wu tall. */
const STD = {
  thigh: 27, shin: 25, ankle: 6, heel: 6.5, ball: 10.5, toe: 15.5,
  spine: 13, chest: 21, neck: 5, headR: 17, headUp: 15, upper: 22, fore: 21, palm: 4.5, hand: 8,
  shoulder: 14, shoulderDrop: 4.5, hip: 7.5, hipDrop: 1.5,
};

/**
 * @typedef {Object} BodyConfig   Factors relative to the standard body, all optional
 * @property {number} [scale]     Whole figure
 * @property {number} [leg]       Leg length
 * @property {number} [torso]     Spine and chest length
 * @property {number} [arm]       Arm length
 * @property {number} [shoulder]  Shoulder width
 * @property {number} [hip]       Hip width
 * @property {number} [head]      Head size
 * @property {number} [neck]      Neck length
 * @property {number} [foot]      Foot length
 * @property {number} [hand]      Hand size
 */
/**
 * @param {BodyConfig} [c]
 * @returns {Body}
 * @typedef {ReturnType<typeof makeBody>} Body
 */
export function makeBody(c = {}) {
  const s = c.scale ?? 1, leg = s * (c.leg ?? 1), torso = s * (c.torso ?? 1), arm = s * (c.arm ?? 1), head = s * (c.head ?? 1), foot = s * (c.foot ?? 1);
  const b = {
    scale: s,
    /** Factor for every length on the hip and leg channels. */
    legK: leg,
    thigh: STD.thigh * leg, shin: STD.shin * leg,
    ankle: STD.ankle * s, heel: STD.heel * foot, ball: STD.ball * foot, toe: STD.toe * foot,
    spine: STD.spine * torso, chest: STD.chest * torso, neck: STD.neck * s * (c.neck ?? 1),
    headR: STD.headR * head, headUp: STD.headUp * head, headK: c.head ?? 1,
    upper: STD.upper * arm, fore: STD.fore * arm, handK: c.hand ?? 1, palm: STD.palm * s * (c.hand ?? 1), hand: STD.hand * s * (c.hand ?? 1),
    /** Half distance between the shoulder joints and between the hip joints, seen from the front. */
    shoulder: STD.shoulder * s * (c.shoulder ?? 1), shoulderDrop: STD.shoulderDrop * s,
    hip: STD.hip * s * (c.hip ?? 1), hipDrop: STD.hipDrop * s,
    hipH: 0, legLen: 0, armLen: 0, height: 0,
  };
  b.legLen = b.thigh + b.shin;
  b.armLen = b.upper + b.fore;
  /** Height of the pelvis centre above the ground with straight legs. */
  b.hipH = b.legLen + b.ankle;
  b.height = b.hipH + b.spine + b.chest + b.neck + b.headUp + b.headR;
  return Object.freeze(b);
}

export const STANDARD_BODY = makeBody();
