// poseAt: where every bone and weapon point is at one moment of a clip. Pure function of its arguments, works in Node.
// The hitbox baker samples it at every active tick, so what you see is what hits.
import { AIR_SLOTS } from '../sim/constants.js';
import { makePose } from './channels.js';
import { gaitFoot, gaitStep, sampleGait, DEFAULT_STYLE } from './gait.js';
import { bodyOf, getClip, styleOf } from './library.js';
import { basePose, sampleOver } from './poses.js';
import { LEG, POINT_NAMES, clearHip, liftCrescent, makeRig, rigPoint, solve } from './rig.js';

const pose = makePose(), base = makePose(), rig = makeRig();
const foot = { x: 0, y: 0, r: 0, planted: false, swing: 0 }, step = { size: 1, stride: 1, duty: 0.5, reach: 1 };

/**
 * @param {Object} q
 * @param {string|null} [q.charId]   null = the standard body (shared moves)
 * @param {string} [q.weapon]        'unarmed', 'blade' ...
 * @param {string} q.clip            Name as in the clip files: 'nlight', 'idle', 'run' ...
 * @param {number} q.t               Phase time 0..3 for attacks, ticks for loops and one-shots, cycle fraction 0..1 for gaits
 * @returns {{ points: Object<string, {x: number, y: number}>, channels: Float64Array, face: string, clip: Object }}
 *   Points in fighter space: origin between the feet, facing right, +y down. Names: see POINT_NAMES in rig.js, for example
 *   handN handF footN footF head chest hips weapon (grip) weaponBase weaponTip weaponBase2 weaponTip2 muzzle kneeN elbowN toeN.
 *   The result is a fresh object, safe to keep.
 */
export function poseAt({ charId = null, weapon = 'unarmed', clip, t }) {
  const c = getClip(charId, weapon, clip);
  if (!c) throw new Error(`No clip "${clip}" for ${charId ?? 'anyone'} with ${weapon}`);
  const body = bodyOf(charId);
  basePose(charId, weapon, base);
  basePose(charId, weapon, pose);
  if (c.kind === 'gait') {
    const style = charId ? styleOf(charId) : DEFAULT_STYLE, p = t - Math.floor(t);
    gaitStep(c, c, 0, c.speed, style, step, body.legK);
    sampleGait(c, c, 0, p, step, style, pose);
    for (let s = 0; s < 2; s++) { const { planted } = gaitFoot(c, c, 0, p, s, step, style, foot); pose.v[LEG[s].x] = foot.x; pose.v[LEG[s].y] = foot.y; pose.v[LEG[s].r] = foot.r; if (!planted) clearHip(pose.v, body, s); }
  } else sampleOver(c, t, pose, base, body, weapon);
  solve(pose.v, body, weapon, rig);
  // Moves on the ground: what the animator does to the crescent has to happen to its hitbox as well.
  if (weapon === 'scythe' && c.kind === 'attack' && !AIR_SLOTS.includes(clip) && liftCrescent(pose.v, rig)) solve(pose.v, body, weapon, rig);
  const points = {};
  for (const name of POINT_NAMES) points[name] = rigPoint(rig, body, name, { x: 0, y: 0 });
  return { points, channels: Float64Array.from(pose.v), face: pose.face, clip: c };
}
