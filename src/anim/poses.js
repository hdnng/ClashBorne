// Stateless poses: what a clip looks like at a time t, before blending, feet and layers. Shared by the animator, the hitbox baker and the audit.
import { CH, REST, copyPose } from './channels.js';
import { sampleClip } from './clip.js';
import { wrapDeg } from './ease.js';
import { bodyOf, getClip } from './library.js';

/** What unkeyed channels fall back to: the rest stance, with arms and weapon as the weapon is held. */
export function basePose(charId, weapon, out) {
  copyPose(REST, out);
  const hold = weapon && weapon !== 'unarmed' ? getClip(charId, weapon, 'hold') : null;
  if (hold) sampleClip(hold, 0, out, bodyOf(charId));
  return out;
}

/** Channel of the arm that holds a weapon: the near one, except for the bow, whose string the near hand draws. */
export const armOf = weapon => (weapon === 'bow' ? CH.aF : CH.aN);

/**
 * Sample a clip over a base pose that is already in `pose`. A clip that never mentions the weapon keeps it at the angle it has in the hand,
 * so that a hurt or a taunt swings it along with the arm that holds it.
 * @param {string} weapon   What the fighter holds
 */
export function sampleOver(clip, t, pose, base, body, weapon) {
  sampleClip(clip, t, pose, body);
  if (!clip.keysWeapon) { const arm = armOf(weapon); pose.v[CH.w] = base.v[CH.w] + wrapDeg(pose.v[arm] - base.v[arm]); }
  return pose;
}
