// The stage as the simulation sees it: platforms that may move or vanish, wind, and the script that drives them.
import { getStage } from '../data/stages/index.js';
import { q } from './fixed.js';
import { leftGround } from './fighter.js';

/**
 * @typedef {Object} PlatformState   Everything from the stage data, plus:
 * @property {boolean} active   false = not there at all
 * @property {number} vx        Movement during this tick, in wu
 * @property {number} vy
 * @property {number} px0       x0 and y one tick ago, for interpolation and collision
 * @property {number} py
 */
/**
 * @typedef {Object} StageState
 * @property {string} id
 * @property {Object} data      The stage data file: blast, camera, spawns, respawns, drops ... Never modified
 * @property {PlatformState[]} platforms
 * @property {number} wind      Sideways acceleration in wu per tick²
 * @property {Object} vars      Free for the stage script, and the only place where it may keep state
 */

/** @returns {StageState} */
export function createStage(stageId) {
  const data = getStage(stageId);
  return {
    id: data.id, data, wind: 0, vars: {},
    platforms: data.platforms.map(p => ({ ...p, active: p.active ?? true, vx: 0, vy: 0, px0: p.x0, py: p.y })),
  };
}

/** Step 3 of the tick: run the stage script, measure how far each platform moved, and carry whoever stands on one. Items carry themselves. */
export function stepStage(m) {
  const { stage } = m, { platforms } = stage;
  let wasActive = 0;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    p.px0 = p.x0; p.py = p.y;
    if (p.active) wasActive |= 1 << i;
  }

  stage.data.step?.(stage, m.tick, m.rng, m.emit);

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    p.x0 = q(p.x0); p.x1 = q(p.x1); p.y = q(p.y);
    // A platform that was absent did not travel here, it appeared here.
    if (!p.active || !(wasActive & 1 << i)) { p.px0 = p.x0; p.py = p.y; }
    p.vx = p.x0 - p.px0; p.vy = p.y - p.py;
  }
  m.wind = stage.wind = q(stage.wind);

  for (const f of m.fighters) {
    if (!f.grounded) continue;
    const p = platforms[f.ground];
    if (!p.active) { leftGround(m, f); continue; }
    // The grid makes this exact, so a rider cannot drift, and because the height is copied there is nothing to jitter or bounce.
    f.x += p.vx;
    f.y = p.y;
  }
}
