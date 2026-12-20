// The skeleton: turns a pose (channel values) into bone transforms for one body. No state, no DOM, no allocation after makeRig().
//
// Space: the fighter's own, facing right. The origin is the point between the feet, +x forward, +y down, wu and degrees.
//
// Bones. Trunk, head and feet are upright frames: `a` is the lean (0 = upright, positive = clockwise = forward), their +x is forward and
// their +y is down. Limb bones point along the limb: `a` is the direction of the bone (0 = forward, 90 = down).
//
//   hips     centre of the pelvis                      armN   shoulder, along the upper arm      thighN  hip joint, along the thigh
//   spine    same place, angle of the lower back       foreN  elbow, along the forearm           shinN   knee, along the shin
//   chest    top of the lower back                     wristN wrist, along the forearm           footN   ankle, pitch of the foot
//   neck     top of the chest                          handN  middle of the hand, along fingers  toeN    ball of the foot, pitch of the toes
//   head     centre of the skull                       (…F for the far side)
//   weapon   main grip, along the weapon               head of the chain scythe: `link`
import { WEAPON_GEO } from '../sim/constants.js';
import { CH } from './channels.js';
import { clamp, clamp01, smooth, wrapDeg } from './ease.js';

const { sin, cos, sqrt, exp, atan2, abs, min, max } = Math;
const RAD = Math.PI / 180, DEG = 180 / Math.PI;

/** Degrees of turn at twist = 1. */
export const YAW = 78;
/** The camera looks down a little, so whatever is nearer sits lower on screen. */
const TILT = 0.13;
/** Longest allowed bone stretch. It hides in fast poses and lets hands and feet reach their targets exactly. */
export const MAX_STRETCH = 1.05;
/** Share of the limb over which it eases into full extension. */
const SOFT = 0.05;
/** Centre of the whole-body spin above the origin, in wu of the standard body. */
const SPIN_Y = -62;
/** Where the near hand holds the string, in bow space (see BOW in src/render/weapons.js). */
export const BOW_STRING = Object.freeze({ restY: -13.6, travel: 27 });
/** Chain scythe: ring where the chain starts and place of the docked head, both along the handle. */
export const SCYTHE_HANDLE = Object.freeze({ ring: 15, dock: 17 });
/** Outline of its crescent around `link`, as the skins draw it, from horn to horn. For keeping it off the floor. */
export const CRESCENT = Object.freeze([[-12, 31], [8, 33], [20, 29], [31, 20], [37, 9], [40, -1], [36, -11], [30, -20], [19, -28], [8, -32], [-12, -31]]);

/** From this length on the crescent hangs freely on the chain instead of sitting on the handle. */
const CHAIN_OUT = 16;

export const BONES = Object.freeze(['hips', 'spine', 'chest', 'neck', 'head', 'armN', 'foreN', 'wristN', 'handN', 'armF', 'foreF', 'wristF', 'handF',
  'thighN', 'shinN', 'footN', 'toeN', 'thighF', 'shinF', 'footF', 'toeF', 'weapon', 'link']);

const { x: X, y: Y, spin: SPIN, sx: SX, sy: SY, hipX: HX, hipY: HY, hip: HIP, spine: SPINE, chest: CHEST, neck: NECK, head: HEAD, twist: TWIST, hipTwist: HTWIST,
  headTurn: HTURN, w: W, wG: WG, wO: WO, wP: WP, draw: DRAW, cL: CL, cA: CA, cR: CR } = CH;
/** Channel indices per side: 0 near, 1 far. */
export const ARM = Object.freeze([{ aim: CH.aN, ext: CH.eN, bend: CH.hN, swing: CH.bN, jx: CH.jNx, jy: CH.jNy }, { aim: CH.aF, ext: CH.eF, bend: CH.hF, swing: CH.bF, jx: CH.jFx, jy: CH.jFy }]);
export const LEG = Object.freeze([{ x: CH.lNx, y: CH.lNy, r: CH.lNr, swing: CH.kN, aim: CH.gN, ext: CH.xN, jx: CH.qNx, jy: CH.qNy }, { x: CH.lFx, y: CH.lFy, r: CH.lFr, swing: CH.kF, aim: CH.gF, ext: CH.xF, jx: CH.qFx, jy: CH.qFy }]);

/**
 * @typedef {Object} Rig
 * @property {Object<string, {x: number, y: number, a: number}>} b   Bones by name
 * @property {number} yaw       Turn of the chest in degrees, hipYaw of the pelvis, headTurn -1..1
 * @property {number} sx sy pivotY   Squash, applied around (0, pivotY) when drawing
 */
/** @returns {Rig} */
export function makeRig() {
  const b = {};
  for (const n of BONES) b[n] = { x: 0.5, y: 0.5, a: 0.5 };
  const side = s => ({ arm: b[`arm${s}`], fore: b[`fore${s}`], wrist: b[`wrist${s}`], hand: b[`hand${s}`], thigh: b[`thigh${s}`], shin: b[`shin${s}`], foot: b[`foot${s}`], toe: b[`toe${s}`] });
  return { b, sides: [side('N'), side('F')], yaw: 0.5, hipYaw: 0.5, headTurn: 0.5, sx: 1.5, sy: 1.5, pivotY: 0.5, spin: 0.5, weapon: 'unarmed' };
}

// ── Two-bone IK ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

let midX = 0, midY = 0, endX = 0, endY = 0;
/**
 * Bend a limb from (ax, ay) toward (tx, ty). Results in midX/midY (elbow or knee) and endX/endY.
 * @param {number} side   1 = the joint sits clockwise of the limb direction (elbows: back and down), -1 = the other side (knees: forward)
 * @param {number} swing  1..-1 turns the bending plane around the limb: 0 points the joint at the viewer, -1 flips it
 */
function ik(ax, ay, tx, ty, l1, l2, side, swing) {
  let dx = tx - ax, dy = ty - ay, d = sqrt(dx * dx + dy * dy);
  if (d < 1e-3) { dx = 0; dy = 1e-3; d = 1e-3; }
  const ux = dx / d, uy = dy / d, len = l1 + l2, soft = len * SOFT, knee = len - soft;
  let reach = d, stretch = 1;
  if (d > knee) {
    reach = len - soft * exp((knee - d) / soft);      // approaches full length but never gets there: the joint cannot snap straight
    stretch = min(MAX_STRETCH, d / reach);
  }
  reach = max(reach, abs(l1 - l2) + 1);
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const off = sqrt(max(0, l1 * l1 - along * along)) * side * swing * stretch;
  midX = ax + ux * along * stretch - uy * off;
  midY = ay + uy * along * stretch + ux * off;
  endX = ax + ux * reach * stretch;
  endY = ay + uy * reach * stretch;
}

// ── Feet ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

let rollX = 0, rollY = 0;
/** Height above the ground (wu) over which a foot stops rolling and simply hangs from its ankle. */
const ROLL_H = 16;
/**
 * Ankle position relative to the sole point for a foot pitched by `r` whose sole is at height `h` (0 = on the ground, negative = above).
 * On the ground the foot rolls over the ball when the heel lifts and over the heel when the toes lift, so whatever touches the floor stays
 * where it is. In the air the ankle is simply above the sole point, whatever the pitch.
 */
function roll(B, r, h) {
  const px = r > 0 ? B.ball : -B.heel, c = cos(r * RAD), s = sin(r * RAD), k = clamp01(1 + h / ROLL_H);
  rollX = (px - px * c + B.ankle * s) * k;
  rollY = -B.ankle + (B.ankle - px * s - B.ankle * c) * k;
}

/** How far the ankle is in front of the sole point when the foot has the pitch r at the height h (0 = on the ground, negative = above it). */
export function ankleAhead(B, r, h) { roll(B, r, h); return rollX; }

let hipJX = 0, hipJY = 0;
/** Hip joint of one side (0 near, 1 far). */
function hipJoint(v, B, side) {
  const a = v[HIP] * RAD, off = B.hip * sin(v[HTWIST] * YAW * RAD) * (side ? -1 : 1), depth = B.hip * cos(v[HTWIST] * YAW * RAD) * TILT * (side ? -1 : 1);
  hipJX = (v[X] + v[HX]) * B.legK + cos(a) * off - sin(a) * B.hipDrop;
  hipJY = (v[Y] + v[HY]) * B.legK - B.hipH + sin(a) * off + cos(a) * B.hipDrop + depth;
}

/** Rewrite a leg given as aim and extension (gN, xN) into the equivalent foot target (lNx, lNy, lNr), so that both kinds can be blended. */
export function aimToTarget(v, B, side, out = v) {
  const L = LEG[side], a = v[L.aim] * RAD, d = clamp(v[L.ext], 0.12, 1) * B.legLen;
  hipJoint(v, B, side);
  ik(hipJX, hipJY, hipJX + cos(a) * d, hipJY + sin(a) * d, B.thigh, B.shin, -1, v[L.swing]);
  const pitch = wrapDeg(atan2(endY - midY, endX - midX) * DEG - 90 + v[L.r]);
  // Undo the roll. How much the foot rolls depends on the height we are looking for; three rounds settle it.
  let h = endY + B.ankle;
  for (let i = 0; i < 3; i++) { roll(B, pitch, min(0, h)); h = endY - rollY; }
  out[L.x] = (endX - rollX) / B.legK - v[X];
  out[L.y] = h / B.legK - v[Y];
  out[L.r] = pitch;
}

/** How far the hips have to sink (wu on the hipY channel) so that the leg reaches its foot target. 0 when it already does. */
export function reachDeficit(v, B, side) {
  const L = LEG[side];
  hipJoint(v, B, side);
  roll(B, v[L.r], (v[L.y] + v[Y]) * B.legK);
  const dx = (v[L.x] + v[X]) * B.legK + rollX - hipJX, dy = (v[L.y] + v[Y]) * B.legK + rollY - hipJY, len = B.legLen * 0.995;
  return max(0, dy - sqrt(max(0, len * len - dx * dx))) / B.legK;
}

/** How far the hips have to move along x (wu on the hipX channel) so that a leg that is too short at this height reaches its foot target, 0 when it does. */
export function reachGap(v, B, side) {
  const L = LEG[side];
  hipJoint(v, B, side);
  roll(B, v[L.r], (v[L.y] + v[Y]) * B.legK);
  const dx = (v[L.x] + v[X]) * B.legK + rollX - hipJX, dy = (v[L.y] + v[Y]) * B.legK + rollY - hipJY, len = B.legLen * 0.995, span = sqrt(max(0, len * len - dy * dy));
  return (dx - clamp(dx, -span, span)) / B.legK;
}

/** Second hand on a weapon: share of the arm below which the grip counts as right at the shoulder. */
const NEAR_GRIP = 0.26;
/** A swinging foot passes at least this share of the leg below the hip joint. */
const HIP_ROOM = 0.36;
/**
 * Keep the swinging foot of a walk or run below the hip joint when it comes through underneath. Pulled up right to the joint the leg has no direction,
 * and the knee flips from one side to the other. Behind and in front of the body the heel and the foot may come up as high as they like.
 */
export function clearHip(v, B, side) {
  const L = LEG[side], h = (v[L.y] + v[Y]) * B.legK, room = B.legLen * HIP_ROOM;
  hipJoint(v, B, side); roll(B, v[L.r], h);
  const dx = abs((v[L.x] + v[X]) * B.legK + rollX - hipJX), low = hipJY + (dx < room ? sqrt(room * room - dx * dx) : room - dx) - h - rollY;
  if (low > 0) v[L.y] += low / B.legK;
}

// ── Solve ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function set(bone, x, y, a) { bone.x = x; bone.y = y; bone.a = a; }

/** Move an elbow or knee out of its place. Shoulder, hand and the turn of the hand stay. */
function nudge(root, mid, end, x, y) {
  mid.x += x; mid.y += y;
  root.a = atan2(mid.y - root.y, mid.x - root.x) * DEG; mid.a = atan2(end.y - mid.y, end.x - mid.x) * DEG;
}

/** Place an arm so that the wrist goes to (tx, ty). */
function placeArm(S, B, sx, sy, tx, ty, bend, swing) {
  ik(sx, sy, tx, ty, B.upper, B.fore, 1, swing);
  const fore = atan2(endY - midY, endX - midX) * DEG, hand = (fore + bend) * RAD;
  set(S.arm, sx, sy, atan2(midY - sy, midX - sx) * DEG);
  set(S.fore, midX, midY, fore);
  set(S.wrist, endX, endY, fore);
  set(S.hand, endX + cos(hand) * B.palm, endY + sin(hand) * B.palm, fore + bend);
}

/**
 * @param {Float64Array} v   Pose values
 * @param {import('./body.js').Body} B
 * @param {string} weapon    Weapon id or 'unarmed'
 * @param {Rig} rig          Receives the result
 */
export function solve(v, B, weapon, rig) {
  const b = rig.b, K = B.legK, ox = v[X] * K, oy = v[Y] * K;
  // Trunk, from the pelvis up.
  const hx = ox + v[HX] * K, hy = oy - B.hipH + v[HY] * K;
  const a1 = v[HIP], a2 = a1 + v[SPINE], a3 = a2 + v[CHEST], a4 = a3 + v[NECK], a5 = a4 + v[HEAD];
  set(b.hips, hx, hy, a1);
  set(b.spine, hx, hy, a2);
  let x = hx + sin(a2 * RAD) * B.spine, y = hy - cos(a2 * RAD) * B.spine;
  set(b.chest, x, y, a3);
  const c3 = cos(a3 * RAD), s3 = sin(a3 * RAD);
  x += s3 * B.chest; y -= c3 * B.chest;
  set(b.neck, x, y, a4);
  const shx = x - s3 * B.shoulderDrop, shy = y + c3 * B.shoulderDrop;
  x += sin(a4 * RAD) * B.neck; y -= cos(a4 * RAD) * B.neck;
  set(b.head, x + sin(a5 * RAD) * B.headUp, y - cos(a5 * RAD) * B.headUp, a5);
  rig.yaw = v[TWIST] * YAW; rig.hipYaw = v[HTWIST] * YAW; rig.headTurn = v[HTURN];
  rig.sx = v[SX]; rig.sy = v[SY]; rig.weapon = weapon;

  // Arms. The hand that carries the weapon comes first, the other one may have to follow it.
  const sy3 = sin(rig.yaw * RAD) * B.shoulder, cy3 = cos(rig.yaw * RAD) * B.shoulder * TILT;
  const main = weapon === 'bow' ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) {
    const side = pass ? 1 - main : main, m = side ? -1 : 1, S = rig.sides[side], A = ARM[side];
    const dirX = cos(v[A.aim] * RAD), dirY = sin(v[A.aim] * RAD), ext = clamp(v[A.ext], 0.1, 1.06);
    // A reaching arm takes its shoulder along; that is what makes a punch look thrown instead of extended.
    const push = max(0, ext - 0.6) * 7 * B.scale, sx = shx + c3 * sy3 * m + dirX * push, sy = shy + s3 * sy3 * m + cy3 * m + dirY * push * 0.8;
    let tx = sx + dirX * ext * B.armLen, ty = sy + dirY * ext * B.armLen;
    const geo = WEAPON_GEO[weapon], hold = v[WO];
    if (pass === 0 || hold <= 0.001 || !geo || (geo.off === null && weapon !== 'bow')) placeArm(S, B, sx, sy, tx, ty, v[A.bend], v[A.swing]);
    else {
      // The second hand: grip on the shaft, or fingers on the bow string.
      const wp = b.weapon, c = cos(wp.a * RAD), s = sin(wp.a * RAD);
      const gx = weapon === 'bow' ? 0 : geo.off + v[WP], gy = weapon === 'bow' ? BOW_STRING.restY - 2.5 - v[DRAW] * BOW_STRING.travel : 0;
      const px = wp.x + c * gx - s * gy, py = wp.y + s * gx + c * gy;
      let dx = px - sx, dy = py - sy; const d = sqrt(dx * dx + dy * dy) || 1;
      dx /= d; dy /= d;
      // Aim the palm, not the wrist. The forearm direction depends on the result, so refine it once.
      for (let i = 0; i < 2; i++) {
        let gripX = px - dx * B.palm - sx, gripY = py - dy * B.palm - sy; const near = NEAR_GRIP * B.armLen - sqrt(gripX * gripX + gripY * gripY);
        // A grip right at the shoulder gives the arm no direction, and the elbow would jump from side to side. Then the aim of the clip gives it.
        if (near > 0) { const ax = tx - sx, ay = ty - sy, k = near * near / (NEAR_GRIP * B.armLen) / (sqrt(ax * ax + ay * ay) || 1); gripX += ax * k; gripY += ay * k; }
        placeArm(S, B, sx, sy, tx + (sx + gripX - tx) * hold, ty + (sy + gripY - ty) * hold, v[A.bend] * (1 - hold), v[A.swing]);
        dx = cos(S.wrist.a * RAD); dy = sin(S.wrist.a * RAD);
      }
    }
    if (pass === 0) {
      const wa = weapon === 'fists' || weapon === 'unarmed' ? S.hand.a : v[W];
      set(b.weapon, S.hand.x - cos(wa * RAD) * v[WG], S.hand.y - sin(wa * RAD) * v[WG], wa);
    }
  }
  for (let side = 0; side < 2; side++) { const A = ARM[side], S = rig.sides[side]; if (v[A.jx] || v[A.jy]) nudge(S.arm, S.fore, S.wrist, v[A.jx], v[A.jy]); }
  if (weapon === 'scythe') {
    const wp = b.weapon, c = cos(wp.a * RAD), s = sin(wp.a * RAD), free = smooth(v[CL] / CHAIN_OUT), ca = v[CA] * RAD;
    const ex = wp.x + c * SCYTHE_HANDLE.ring + cos(ca) * v[CL], ey = wp.y + s * SCYTHE_HANDLE.ring + sin(ca) * v[CL];
    const dx = wp.x + c * SCYTHE_HANDLE.dock, dy = wp.y + s * SCYTHE_HANDLE.dock;
    set(b.link, dx + (ex - dx) * free, dy + (ey - dy) * free, wp.a + wrapDeg(v[CA] - wp.a) * free + v[CR]);
  } else set(b.link, b.weapon.x, b.weapon.y, b.weapon.a);

  // Legs.
  for (let side = 0; side < 2; side++) {
    const S = rig.sides[side], L = LEG[side], pitch = v[L.r];
    hipJoint(v, B, side);
    const solx = (v[L.x] + v[X]) * K, soly = (v[L.y] + v[Y]) * K, hjx = hipJX, hjy = hipJY;
    roll(B, pitch, soly);
    ik(hjx, hjy, solx + rollX, soly + rollY, B.thigh, B.shin, -1, v[L.swing]);
    set(S.thigh, hjx, hjy, atan2(midY - hjy, midX - hjx) * DEG);
    set(S.shin, midX, midY, atan2(endY - midY, endX - midX) * DEG);
    set(S.foot, endX, endY, pitch);
    if (v[L.jx] || v[L.jy]) nudge(S.thigh, S.shin, S.foot, v[L.jx], v[L.jy]);
    // Toes stay flat on the ground while the heel comes up.
    const c = cos(pitch * RAD), s = sin(pitch * RAD), up = B.ankle * 0.55, flat = clamp(pitch, 0, 58) * clamp01(1 + soly / 5);
    set(S.toe, endX + c * B.ball - s * up, endY + s * B.ball + c * up, pitch - flat);
  }

  rig.spin = v[SPIN];
  const turned = abs(wrapDeg(v[SPIN]));
  rig.pivotY = SPIN_Y * B.scale * clamp01(turned / 60);
  if (turned > 0.01) {
    const c = cos(v[SPIN] * RAD), s = sin(v[SPIN] * RAD), px = ox, py = oy + SPIN_Y * B.scale;
    for (let i = 0; i < BONES.length; i++) {
      const q = b[BONES[i]], rx = q.x - px, ry = q.y - py;
      q.x = px + rx * c - ry * s; q.y = py + rx * s + ry * c; q.a += v[SPIN];
    }
  }
  return rig;
}

// ── Scythe ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Keep the crescent of the chain scythe above the floor. It is lifted straight up and slides along the ground; length and direction of the chain
 * follow. Works on a solved pose of a fighter who stands on the ground. Used for the picture and for the hitboxes, so that both agree.
 * @param {Float64Array} v  Pose values, changed in place  @param {Rig} rig  The same pose, solved
 * @returns {boolean} Has it changed? Then solve() again
 */
export function liftCrescent(v, rig) {
  const { weapon: w, link } = rig.b, c = cos(link.a * RAD), s = sin(link.a * RAD); let low = -1e9;
  for (let i = 0; i < CRESCENT.length; i++) low = max(low, link.y + s * CRESCENT[i][0] + c * CRESCENT[i][1]);
  if (low <= 3 || abs(wrapDeg(v[SPIN])) > 8) return false;
  const y = link.y + 3 - low - w.y - sin(w.a * RAD) * SCYTHE_HANDLE.ring; let x = link.x - w.x - cos(w.a * RAD) * SCYTHE_HANDLE.ring;
  // Docked on a low handle there is no room below the hand: it gives way sideways, just far enough to hang on the chain.
  if (x * x + y * y < CHAIN_OUT * CHAIN_OUT) x = (x < 0 ? -1 : 1) * sqrt(CHAIN_OUT * CHAIN_OUT - y * y);
  const a = atan2(y, x) * DEG;
  // The crescent itself keeps its direction. All angles stay within half a turn of what they were, or the blend to the next tick would spin.
  v[CR] += wrapDeg(link.a - w.a - wrapDeg(a - w.a) - v[CR]); v[CA] += wrapDeg(a - v[CA]); v[CL] = sqrt(x * x + y * y);
  return true;
}

// ── Named points ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const SIMPLE = { chest: 'chest', hips: 'hips', neck: 'neck', head: 'head', handN: 'handN', handF: 'handF', weapon: 'weapon', link: 'link', shoulderN: 'armN', shoulderF: 'armF',
  elbowN: 'foreN', elbowF: 'foreF', wristN: 'wristN', wristF: 'wristF', kneeN: 'shinN', kneeF: 'shinF', ankleN: 'footN', ankleF: 'footF', hipN: 'thighN', hipF: 'thighF' };
/** Names accepted by `rigPoint`, `view.point` and delivered by `poseAt`. */
export const POINT_NAMES = Object.freeze([...Object.keys(SIMPLE), 'footN', 'footF', 'heelN', 'heelF', 'ballN', 'ballF', 'toeN', 'toeF', 'weaponBase', 'weaponTip', 'weaponBase2',
  'weaponTip2', 'muzzle', 'center']);

/** A point given in the frame of a bone, with the squash applied. */
export function boneToFighter(rig, bone, lx, ly, out) {
  const c = cos(bone.a * RAD), s = sin(bone.a * RAD);
  out.x = (bone.x + c * lx - s * ly) * rig.sx;
  out.y = rig.pivotY + (bone.y + s * lx + c * ly - rig.pivotY) * rig.sy;
  return out;
}

/**
 * Position of a named point in fighter space.
 *   handN handF footN footF   middle of the hand or foot          weaponBase weaponTip   ends of the striking part (gauntlet N for fists)
 *   muzzle                    where an arrow leaves the bow        weaponBase2 weaponTip2 the far gauntlet
 *   head chest hips neck center, joints: shoulder elbow wrist hip knee ankle heel ball toe + N or F,  weapon = grip,  link = scythe head
 */
export function rigPoint(rig, B, name, out) {
  const b = rig.b, simple = SIMPLE[name];
  if (simple) return boneToFighter(rig, b[simple], 0, 0, out);
  const geo = WEAPON_GEO[rig.weapon];
  switch (name) {
    case 'footN': return boneToFighter(rig, b.footN, (B.ball - B.heel) * 0.6, B.ankle * 0.4, out);
    case 'footF': return boneToFighter(rig, b.footF, (B.ball - B.heel) * 0.6, B.ankle * 0.4, out);
    case 'heelN': return boneToFighter(rig, b.footN, -B.heel, B.ankle, out);
    case 'heelF': return boneToFighter(rig, b.footF, -B.heel, B.ankle, out);
    case 'ballN': return boneToFighter(rig, b.footN, B.ball, B.ankle, out);
    case 'ballF': return boneToFighter(rig, b.footF, B.ball, B.ankle, out);
    case 'toeN': return boneToFighter(rig, b.toeN, B.toe - B.ball, B.ankle * 0.45, out);
    case 'toeF': return boneToFighter(rig, b.toeF, B.toe - B.ball, B.ankle * 0.45, out);
    case 'weaponBase': return boneToFighter(rig, rig.weapon === 'scythe' ? b.link : b.weapon, geo ? geo.base : 0, 0, out);
    case 'weaponTip': return boneToFighter(rig, rig.weapon === 'scythe' ? b.link : b.weapon, geo ? geo.tip : B.hand, 0, out);
    case 'weaponBase2': return boneToFighter(rig, b.handF, 0, 0, out);
    case 'weaponTip2': return boneToFighter(rig, b.handF, geo ? geo.tip : B.hand, 0, out);
    case 'muzzle': return boneToFighter(rig, b.weapon, 0, 14, out);
    case 'center': return boneToFighter(rig, b.spine, 0, -B.spine * 0.6, out);
    default: throw new Error(`Unknown point "${name}"`);
  }
}
