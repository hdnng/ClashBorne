// Clip linter: looks at what a clip really does on the standard body and reports the mistakes that are hard to see in single frames.
// The sheet tool prints the findings above each row; the audit can run it over everything. Pure function, works in Node.
import { AIR_SLOTS, SLOTS } from '../sim/constants.js';
import { CH, copyPose, makePose } from './channels.js';
import { isContact, sampleClip } from './clip.js';
import { wrapDeg } from './ease.js';
import { bodyOf, getClip } from './library.js';
import { basePose, sampleOver } from './poses.js';
import { LEG, makeRig, reachDeficit, rigPoint, solve } from './rig.js';

const STEP = 0.05;
const AIRBORNE = new Set([...AIR_SLOTS, 'jumpRise', 'airJump', 'apex', 'fall', 'fastFall', 'wallCling', 'wallJump', 'tumble', 'ko', 'hurtHeavy']);

/** Join times that belong together: [0.1, 0.15, 0.2] -> '0.1 to 0.2'. */
function span(list, digits) { const f = v => Number(v.toFixed(digits)); return list.length > 1 ? `${f(list[0])} to ${f(list[list.length - 1])}` : `${f(list[0])}`; }

/**
 * @param {string|null} charId @param {string} weapon @param {string} name
 * @returns {string[]} findings in plain words, empty when all is well
 */
export function lintClip(charId, weapon, name) {
  const clip = getClip(charId, weapon, name), out = [];
  if (!clip || clip.kind === 'gait' || clip.kind === 'hold') return out;
  const body = bodyOf(charId), base = makePose(), pose = makePose(), rig = makeRig(), attack = clip.kind === 'attack', end = attack ? 3 : clip.frames, dt = attack ? STEP : 1, digits = attack ? 2 : 0, unit = attack ? 't' : 'tick';
  const air = AIRBORNE.has(name) || (attack && !SLOTS.includes(name) && clip.modes.every(m => m === 1));
  basePose(charId, weapon, base);
  const tip = { x: 0, y: 0 }, spot = { x: 0, y: 0 }, below = [], deep = [0, 0], feet = [[], []], sunk = [[], []], short = [0, 0], slides = [null, null], dragged = [], last = [null, null]; let fastest = [0, 0], before = null, longest = 0;
  for (let t = 0; t <= end + 1e-9; t += dt) {
    Object.assign(pose, { v: Float64Array.from(base.v), face: base.face, handN: base.handN, handF: base.handF }); sampleOver(clip, t, pose, base, body, weapon); solve(pose.v, body, weapon, rig);
    if (attack) {
      const source = clip.trail?.[0] ?? (weapon === 'unarmed' ? 'handN' : 'weapon'); rigPoint(rig, body, source === 'weapon' ? 'weaponTip' : source, tip);
      if (before) { const v = Math.hypot(tip.x - before.x, tip.y - before.y); if (v > fastest[0]) fastest = [v, t]; }
      before = { ...tip };
      if (!air && source === 'weapon' && weapon !== 'scythe' && tip.y > 5) { below.push(t); deep[0] = Math.max(deep[0], tip.y); }
      if (t >= 1 && t <= 2) longest = Math.max(longest, pose.v[CH.eN], pose.v[CH.eF], pose.v[CH.xN] * (clip.modes[0] ? 1 : 0), pose.v[CH.xF] * (clip.modes[1] ? 1 : 0));
    }
    if (air || Math.abs(wrapDeg(pose.v[CH.spin])) > 5) { last[0] = last[1] = null; continue; }
    for (let s = 0; s < 2; s++) {
      const side = s ? 'F' : 'N', L = LEG[s], down = isContact(clip, s, t, pose.v[L.y] + pose.v[CH.y]);
      for (const p of [`heel${side}`, `ball${side}`]) { rigPoint(rig, body, p, spot); if (spot.y > 1.5) { sunk[s].push(t); deep[1] = Math.max(deep[1], spot.y); } }
      if (down) { const d = reachDeficit(pose.v, body, s); if (d > 2) { feet[s].push(t); short[s] = Math.max(short[s], d); } }
      const x = pose.v[L.x], now = slides[s];
      if (down && last[s] !== null && Math.abs(x - last[s]) > 0.25) { if (now) { now.to = t; now.way += x - last[s]; } else slides[s] = { from: t - dt, to: t, way: x - last[s] }; }
      if (!down || t + dt > end) { if (now && Math.abs(now.way) > 8) dragged.push([s, now]); slides[s] = null; }
      last[s] = down ? x : null;
    }
  }
  const foot = s => (s ? 'far' : 'near');
  if (below.length * dt > 0.12) out.push(`weapon tip up to ${Math.round(deep[0])} wu under the floor, ${unit} ${span(below, digits)}`);
  for (let s = 0; s < 2; s++) {
    const side = s ? 'F' : 'N';
    if (sunk[s].length > 1) out.push(`${foot(s)} foot ${Math.round(deep[1])} wu under the floor, ${unit} ${span(sunk[s], digits)}`);
    if (feet[s].length > 1) out.push(`${foot(s)} leg too short by ${Math.round(short[s])} wu, ${unit} ${span(feet[s], digits)}: raise hipY or bring l${side}x closer`);
    for (const [q, d] of dragged) if (q === s) out.push(`${foot(s)} foot moves ${Math.round(Math.abs(d.way))} wu along the floor, ${unit} ${span([d.from, d.to], digits)}: key a lift (l${side}y -8) in between, or it takes an automatic step`);
  }
  if (attack) {
    const keyed = clip.tracks.flatMap(k => Array.from(k.t)); if (Math.min(...keyed) > 0) out.push('no key at t 0'); if (Math.max(...keyed) < 3) out.push('no key at t 3: the pose freezes before the end');
    if (fastest[1] < 0.8 || fastest[1] > 2.15) out.push(`fastest at t ${fastest[1].toFixed(2)}: the strike should peak between 0.8 and 2`);
    if (longest < 0.82 && weapon !== 'bow') out.push(`arm stays bent while active (extension ${longest.toFixed(2)})`);
    // Where do arm and weapon go afterwards? In the air that is the hold for the air, if there is one. A ground pound has landed by then.
    const home = makePose(), hold = AIR_SLOTS.includes(name) && name !== 'gpound' && weapon !== 'unarmed' ? getClip(charId, weapon, 'holdAir') : null, called = hold ? 'holdAir' : 'the hold';
    copyPose(base, home); if (hold) sampleClip(hold, 0, home, body);
    const w = Math.abs(wrapDeg(pose.v[CH.w] - home.v[CH.w])), a = Math.abs(wrapDeg(pose.v[CH.aN] - home.v[CH.aN]));
    if (weapon !== 'unarmed' && weapon !== 'fists' && w > 45) out.push(`weapon ends ${Math.round(w)} degrees away from ${called}`); else if (a > 60) out.push(`near arm ends ${Math.round(a)} degrees away from ${called}`);
  }
  return out;
}
