// Words and colours that the picture, the timeline and the numbers of the Animation Viewer share.
import { C } from '../theme.js';

/** Near and far side of the body, the trunk, and what is in the hand: bones, footprints, phase bars. */
export const SIDES = Object.freeze(['#FF5A4E', '#7A4DFF']);
export const TRUNK = '#12A594', HELD = '#2E8BE6';
/** Where a fighter can be hit, and what hits: the same two colours as the hitbox overlay of a match. */
export const HURT = '#5BD66B', HIT = '#FF3C3C';

/** Blocks of the timeline, by the ids that take.js gives them: [name, colour]. */
export const PARTS = Object.freeze({
  startup: ['Startup', '#58B7FF'], charge: ['Charge', '#1FC8B4'], active: ['Active', '#FF5A4E'], recovery: ['Recovery', '#9A78FF'],
  land: ['Landing', '#C79BE8'], jumpsquat: ['Crouch', '#7C6BC4'], rise: ['Rising', '#6E86E0'], top: ['Top', '#8FA6F0'], fall: ['Falling', '#5F74CC'], dive: ['Diving', '#4DB6E8'],
  idle: ['Ready', '#3B3064'], walk: ['Walk', '#4FC3B4'], run: ['Run', '#1FC8B4'], dash: ['Dash', '#58B7FF'], skid: ['Skid', '#9A78FF'], dodge: ['Dodge', '#7FD4FF'], wall: ['Wall', '#7C6BC4'], throw: ['Throw', '#FFB26B'],
  freeze: ['Hitstop', '#FFF4DC'], hitstun: ['Hitstun', '#FF8A5C'], clip: ['', '#58B7FF'],
});
export const partName = id => PARTS[id]?.[0] ?? '';
export const partColor = id => PARTS[id]?.[1] ?? C.haze;

/** The four poses of a step, in their order within the cycle. */
export const STEP_POSES = Object.freeze([['contact', 'Contact'], ['down', 'Down'], ['passing', 'Passing'], ['up', 'Up']]);

/** Name of the pose a cycle is closest to, and the leg that carries it: 0 near, 1 far. */
export function stepPoseAt(cycle, p) {
  const side = p < 0.5 ? 0 : 1, q = p % 0.5; let best = null, gap = 1;
  for (const [id, label] of STEP_POSES) { const d = Math.abs(q - cycle.poses[id]), e = Math.min(d, 0.5 - d); if (e < gap) { gap = e; best = { id, label, side: id === 'contact' && q > 0.25 ? 1 - side : side }; } }
  return best;
}
