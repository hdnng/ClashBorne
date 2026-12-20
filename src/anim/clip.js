// Clips: sparse keys in, smooth channel tracks out. Compiled once, sampled without allocation.
// The authoring format is described in docs/ANIMATION_GUIDE.md.
import { ARM_CHANNELS, CH, CHANNEL_NAMES, FACES, HANDS, WORDS } from './channels.js';
import { EASES, EASE_SLOPE, clamp } from './ease.js';
import { LEG, aimToTarget } from './rig.js';

/**
 * @typedef {Object} RawClip
 * @property {'loop'|'once'|'attack'|'hold'|'gait'} kind
 * @property {number} [frames]   Length in ticks. Attack clips have none: they run on phase time 0..3
 * @property {Array<[number, Object, string?]>} keys   [time, channels, ease of the segment that ARRIVES here]
 * @property {Array<[number, string, (string|Object)?]>} [events]   [time, 'sfx'|'fx'|'footstep'|'hitbox_on', name or { name, ... }]
 * @property {Object<string, number>} [lag]   Delay per channel or group (head, trunk, armN, armF, arms, legs, weapon). Ticks, or phase units in attacks
 * @property {Object<'N'|'F', Array<[number, number]>>} [contacts]   When each foot is planted. Default: whenever its sole is on the ground
 * @property {number} [blend]    Ticks to blend into this clip
 * @property {number} [look]     0..1 how much the head follows the opponent
 * @property {boolean} [linger]  A 'once' clip that plays to its end even when the fighter is already idle again
 * @property {string|string[]} [trail]   What leaves a trail: 'weapon' (default), 'handN', 'footN' ...
 * @property {number} [breath]   0..1 strength of the breathing layer
 * @property {number} [hold]     Shared clips only: how much of the weapon hold goes on top, 0..1 (default depends on the clip name)
 * @property {boolean} [aim]     Turn the near arm toward the throw direction
 * @property {number} [sway]     Holds only: share of the walking arm swing that still shows, 0..1
 */

const GROUPS = {
  head: ['neck', 'head'], trunk: ['hipX', 'hipY', 'hip', 'spine', 'chest', 'twist', 'hipTwist'],
  armN: ['aN', 'eN', 'hN', 'bN'], armF: ['aF', 'eF', 'hF', 'bF'], weapon: ['w', 'wG', 'cL', 'cA', 'cR'],
  legs: ['lNx', 'lNy', 'lNr', 'lFx', 'lFy', 'lFr', 'gN', 'xN', 'gF', 'xF'],
};
GROUPS.arms = [...GROUPS.armN, ...GROUPS.armF];

/** One channel over time. Segment i runs from key i - 1 to key i. */
class Track {
  constructor(channel, t, v, ease, lag) {
    this.c = channel; this.lag = lag; this.n = t.length;
    this.t = Float64Array.from(t); this.v = Float64Array.from(v);
    this.ease = ease.map(e => EASES[e] ?? null); // null = spline
    this.m0 = new Float64Array(this.n); this.m1 = new Float64Array(this.n); // spline slope at the start and end of each segment
    const slope = i => (v[i] - v[i - 1]) / (t[i] - t[i - 1] || 1);
    // Slope of the curve at key i, limited so that it never overshoots a key: an extreme stays an extreme, a foot on the ground stays on it.
    const limit = (m, a, b) => (a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(a), Math.abs(b))));
    for (let i = 1; i < this.n; i++) {
      if (ease[i] !== 'sp') continue;
      const here = slope(i);
      if (i > 1) { const before = slope(i - 1); this.m0[i] = limit(ease[i - 1] === 'sp' ? (before + here) / 2 : before * EASE_SLOPE[ease[i - 1]][1], before, here); }
      if (i < this.n - 1) { const after = slope(i + 1); this.m1[i] = limit(ease[i + 1] === 'sp' ? (after + here) / 2 : after * EASE_SLOPE[ease[i + 1]][0], here, after); }
    }
  }

  at(time) {
    const { t, v, n } = this;
    if (time <= t[0]) return v[0];
    if (time >= t[n - 1]) return v[n - 1];
    let i = 1;
    while (t[i] < time) i++;
    const span = t[i] - t[i - 1], u = (time - t[i - 1]) / span, ease = this.ease[i];
    if (ease) return v[i - 1] + (v[i] - v[i - 1]) * ease(u);
    const u2 = u * u, u3 = u2 * u;
    return v[i - 1] * (2 * u3 - 3 * u2 + 1) + v[i] * (3 * u2 - 2 * u3) + span * (this.m0[i] * (u3 - 2 * u2 + u) + this.m1[i] * (u3 - u2));
  }
}

/**
 * Build a track from [time, value, ease] keys. With a `period` the curve repeats; a key exactly at `period` may differ from the first one,
 * which is how a spin gains 360 degrees per round.
 */
export function makeTrack(channel, keys, { period = 0, lag = 0 } = {}) {
  let list = keys;
  if (period > 0 && keys.length > 1) {
    const first = keys[0], last = keys[keys.length - 1];
    const closes = last[0] - first[0] >= period - 1e-9, gain = closes ? last[1] - first[1] : 0, base = closes ? keys.slice(0, -1) : keys;
    const ease0 = closes ? last[2] : first[2];
    const shifted = k => base.map((b, i) => [b[0] + period * k, b[1] + gain * k, i === 0 ? ease0 : b[2]]);
    list = [...shifted(-1), ...shifted(0), ...shifted(1), ...shifted(2)];
  }
  return new Track(channel, list.map(k => k[0]), list.map(k => k[1]), list.map(k => k[2]), lag);
}

/** Expand { head: 2, w: 1 } into channel -> lag. */
function expandLag(lag = {}, fail) {
  const out = {};
  for (const name in lag) {
    const list = GROUPS[name] ?? (CH[name] !== undefined ? [name] : null);
    if (!list) fail(`unknown lag channel "${name}"`);
    for (const c of list) out[c] = lag[name];
  }
  return out;
}

/** Normalise events to { t, cue, name, args } in time order. */
export function makeEvents(events = [], fail) {
  return events.map(([t, cue, arg]) => {
    if (!['footstep', 'sfx', 'fx', 'hitbox_on'].includes(cue)) fail(`unknown event "${cue}"`);
    const args = typeof arg === 'object' && arg ? arg : null;
    return { t, cue, name: typeof arg === 'string' ? arg : args?.name ?? '', args };
  }).sort((a, b) => a.t - b.t);
}

/**
 * @param {RawClip} raw
 * @param {string} id   For error messages
 * @returns {Clip}
 * @typedef {Object} Clip
 */
export function compileClip(raw, id = 'clip') {
  const fail = msg => { throw new Error(`Clip "${id}": ${msg}`); };
  const kind = raw.kind ?? 'once';
  if (!['loop', 'once', 'attack', 'hold'].includes(kind)) fail(`unknown kind "${kind}"`);
  if (!Array.isArray(raw.keys) || !raw.keys.length) fail('has no keys');
  const frames = kind === 'attack' ? 3 : raw.frames ?? (kind === 'hold' && raw.keys.length === 1 ? 1 : fail('needs `frames`'));
  const period = kind === 'loop' || kind === 'hold' ? frames : 0, normal = raw.ease ?? (period ? 'sp' : 'io');
  const lag = expandLag(raw.lag, fail), byChannel = new Map(), words = { face: [], handN: [], handF: [] }, modes = [[], []];
  let before = -Infinity;
  for (const [t, values, ease = normal] of raw.keys) {
    if (!(t >= 0 && t <= frames + 1e-9)) fail(`key at ${t} lies outside 0..${frames}`);
    if (t < before) fail(`key at ${t} comes after ${before}`);
    if (ease !== 'sp' && !EASES[ease]) fail(`unknown ease "${ease}"`);
    before = t;
    const target = [false, false], aim = [false, false];
    for (const name in values) {
      if (WORDS.includes(name)) {
        if (!(name === 'face' ? FACES : HANDS).includes(values[name])) fail(`unknown ${name} "${values[name]}"`);
        words[name].push([t, values[name]]);
        continue;
      }
      const c = CH[name];
      if (c === undefined) fail(`unknown channel "${name}"`);
      if (!Number.isFinite(values[name])) fail(`channel "${name}" at ${t} is not a number`);
      if (!byChannel.has(c)) byChannel.set(c, []);
      byChannel.get(c).push([t, values[name], ease]);
      for (let s = 0; s < 2; s++) {
        if (c === LEG[s].x || c === LEG[s].y) target[s] = true;
        if (c === LEG[s].aim || c === LEG[s].ext) aim[s] = true;
      }
    }
    for (let s = 0; s < 2; s++) if (target[s] || aim[s]) modes[s].push([t, aim[s] ? 1 : 0, ease]);
  }
  const tracks = [...byChannel].map(([c, keys]) => makeTrack(c, keys, { period, lag: lag[CHANNEL_NAMES[c]] ?? 0 }));
  if (kind === 'hold') for (const c of byChannel.keys()) if (!ARM_CHANNELS.includes(c)) fail(`a hold may only key arms and weapon, not "${CHANNEL_NAMES[c]}"`);
  return {
    id, kind, frames, period, tracks, words,
    /** Per leg: how much it is authored as aim + extension instead of a foot target. */
    modes: modes.map(m => (m.length ? (m.every(k => k[1] === m[0][1]) ? m[0][1] : makeTrack(-1, m, { period })) : 0)),
    events: makeEvents(raw.events, fail), contacts: raw.contacts ?? null, trail: raw.trail === undefined ? null : [].concat(raw.trail),
    blend: raw.blend ?? null, look: raw.look ?? null, linger: !!raw.linger, breath: raw.breath ?? null, sway: raw.sway ?? null,
    hold: raw.hold ?? null, aim: !!raw.aim, keysWeapon: byChannel.has(CH.w),
    /** Made for one weapon: the clip owns arms and weapon, no hold on top. Set by the library. */
    weapon: false,
  };
}

/** Value of a word track: the last key that has been reached. */
function wordAt(list, t, period, fallback) {
  if (!list.length) return fallback;
  let w = period ? list[list.length - 1][1] : list[0][1];
  for (const k of list) { if (k[0] > t + 1e-9) break; w = k[1]; }
  return w;
}

/**
 * Write the clip into `pose` at time t. Channels the clip does not key are left alone, so fill the pose with a base first.
 * Legs authored as aim + extension are converted: afterwards every leg is a foot target.
 */
export function sampleClip(clip, t, pose, body) {
  const v = pose.v, period = clip.period, time = period ? ((t % period) + period) % period : clamp(t, 0, clip.frames);
  for (let i = 0; i < clip.tracks.length; i++) {
    const k = clip.tracks[i];
    v[k.c] = k.at(k.lag === 0 ? time : period ? time - k.lag : clamp(time - k.lag, 0, clip.frames));
  }
  pose.face = wordAt(clip.words.face, time, period, pose.face);
  pose.handN = wordAt(clip.words.handN, time, period, pose.handN);
  pose.handF = wordAt(clip.words.handF, time, period, pose.handF);
  for (let s = 0; s < 2; s++) {
    const m = clip.modes[s], k = typeof m === 'number' ? m : m.at(time);
    if (k <= 0) continue;
    const L = LEG[s], x = v[L.x], y = v[L.y], r = v[L.r];
    aimToTarget(v, body, s);
    if (k < 1) { v[L.x] = x + (v[L.x] - x) * k; v[L.y] = y + (v[L.y] - y) * k; v[L.r] = r + (v[L.r] - r) * k; }
  }
  return pose;
}

/** Is the foot of this side meant to carry weight at time t? `y` is the sampled height of its sole. */
export function isContact(clip, side, t, y) {
  const spans = clip.contacts?.[side ? 'F' : 'N'];
  if (spans) { for (const s of spans) if (t >= s[0] && t <= s[1]) return true; return false; }
  return y > -0.75;
}
