// Gaits: walk and run cycles driven by distance, not by time.
//
// Phase p runs from 0 to 1 over two steps. p = 0 is the contact of the near foot, p = 0.5 the contact of the far foot. While a foot is planted
// it moves back through the body exactly as fast as the body moves forward, so nobody authors that part: keys before `duty` only set the pitch
// of the planted foot, keys after it place the foot in the air.
//
//   run: { kind: 'gait', speed: 8.2, stride: 200, duty: 0.34, reach: 25,
//     leg:  [[p, { x, y, r }, ease?], ...]   one foot, from its own contact to the next
//     arm:  [[p, { a, e, h }, ease?], ...]   near arm over the whole cycle; the far arm does the same half a cycle later
//     body: [[p, { hipY, spine, ... }], ...] one step, p from 0 to 0.5; the second step repeats it
//     sway: { twist: -0.4 } }                swings once per cycle: this value at the near contact, the opposite at the far contact
import { CH, NC, WORDS } from './channels.js';
import { makeEvents, makeTrack } from './clip.js';
import { EASES, clamp, smooth } from './ease.js';

const { cos, sqrt, PI } = Math;
const ARMS = ['aN', 'eN', 'hN', 'aF', 'eF', 'hF'];

/** Multipliers a character applies to the shared gaits. All 1 = as authored. */
export const DEFAULT_STYLE = Object.freeze({
  stride: 1,   // step length (the steps get slower, not the fighter)
  lift: 1,     // how high the feet swing
  bounce: 1,   // vertical travel of the hips
  lean: 1,     // forward lean of the trunk
  arms: 1,     // size of the arm swing
  width: 1,    // distance between the feet when standing
  twist: 1,    // counter-rotation of shoulders and hips
});

/** Stance covers q 0..0.5 and swing 0.5..1, so gaits with a different duty can be blended. */
const warp = (p, duty) => (p < duty ? (p / duty) * 0.5 : 0.5 + ((p - duty) / (1 - duty)) * 0.5);

/** @typedef {ReturnType<typeof compileGait>} Gait */
export function compileGait(raw, id = 'gait') {
  const fail = msg => { throw new Error(`Gait "${id}": ${msg}`); };
  for (const k of ['speed', 'stride', 'duty', 'reach']) if (!(raw[k] > 0)) fail(`needs a positive \`${k}\``);
  if (!raw.leg?.length || !raw.body?.length) fail('needs `leg` and `body` keys');
  const { speed, stride, duty, reach } = raw;
  const check = (keys, allowed, max) => {
    for (const [p, values, ease = 'sp'] of keys) {
      if (!(p >= 0 && p <= max)) fail(`key at ${p} lies outside 0..${max}`);
      if (ease !== 'sp' && !EASES[ease]) fail(`unknown ease "${ease}"`);
      for (const n in values) if (!(allowed ? allowed.includes(n) : CH[n] !== undefined || WORDS.includes(n))) fail(`unknown channel "${n}" at ${p}`);
    }
  };
  check(raw.leg, ['x', 'y', 'r'], 1);
  check(raw.body, null, 0.5);
  if (raw.arm) check(raw.arm, ['a', 'e', 'h'], 1);
  if (raw.armF) check(raw.armF, ['a', 'e', 'h'], 1);

  const pick = (keys, name, map = p => p) => keys.filter(k => k[1][name] !== undefined).map(([p, v, ease = 'sp']) => [map(p), v[name], ease]);
  const q = p => warp(p, duty), air = raw.leg.filter(k => k[0] > duty), lift = reach - duty * stride;
  // The foot leaves the ground and comes back to it with the speed of the ground: no jerk at lift-off, no skid at contact.
  const x = makeTrack(-1, [[0.5, lift, 'sp'], ...pick(air, 'x', q), [1, reach, 'sp']]), ground = -stride * 2 * (1 - duty);
  x.m0[1] = ground; x.m1[x.n - 1] = ground;
  // It also goes up and comes down like a step, not like a plane: no skimming along the floor.
  const y = makeTrack(-1, [[0.5, 0, 'sp'], ...pick(air, 'y', q), [1, 0, 'sp']]), end = y.n - 1;
  y.m0[1] = 1.4 * (y.v[1] - y.v[0]) / (y.t[1] - y.t[0]);
  y.m1[end] = 1.5 * (y.v[end] - y.v[end - 1]) / (y.t[end] - y.t[end - 1]);
  const periodic = (keys, name, period, map) => { const list = pick(keys, name, map); return list.length ? makeTrack(-1, list, { period }) : null; };
  const limb = keys => (keys ? { a: periodic(keys, 'a', 1), e: periodic(keys, 'e', 1), h: periodic(keys, 'h', 1) } : null);
  const arm = limb(raw.arm), names = new Set(raw.body.flatMap(k => Object.keys(k[1])).filter(n => CH[n] !== undefined));
  const words = raw.body.reduce((all, k) => { for (const w of WORDS) if (k[1][w]) all[w] = k[1][w]; return all; }, {});
  const body = [...names].map(n => makeTrack(CH[n], pick(raw.body, n), { period: 0.5 }));
  /** Channels this gait writes. */
  const has = new Uint8Array(NC);
  for (const n of [...names, ...Object.keys(raw.sway ?? {}), ...(arm ? ARMS : [])]) has[CH[n]] = 1;
  return {
    id, kind: 'gait', speed, stride, duty, reach, has,
    x, y, r: makeTrack(-1, pick(raw.leg, 'r', q), { period: 1 }),
    body, means: body.map(t => mean(t, 0.5)), words,
    sway: Object.entries(raw.sway ?? {}).map(([n, v]) => { if (CH[n] === undefined) fail(`unknown channel "${n}" in sway`); return { c: CH[n], amp: [].concat(v)[0], at: [].concat(v)[1] ?? 0 }; }),
    armN: arm, armF: limb(raw.armF) ?? arm, armMeans: arm ? { a: mean(arm.a, 1), e: mean(arm.e, 1) } : null,
    events: makeEvents(raw.events, fail), blend: raw.blend ?? null, look: raw.look ?? null, breath: 0, trail: null,
  };
}

/** Average of a periodic track. */
function mean(track, period) {
  let sum = 0;
  for (let i = 0; i < 32; i++) sum += track.at((i / 32) * period);
  return sum / 32;
}

/**
 * Step geometry for a speed. `k` is the share of the run in the blend, `legK` the leg length of the body: short legs take shorter, quicker steps.
 * Writes { stride, duty, reach, size } into out, in lengths of the standard body; the rig scales them with the legs.
 */
export function gaitStep(walk, run, k, speed, style, out, legK = 1) {
  const ref = (walk.speed + (run.speed - walk.speed) * k) * legK;
  // Slower than the drawing: shorter and slower steps. Faster: mostly quicker steps.
  out.size = clamp(sqrt(speed / ref), 0.42, 1.14) * style.stride;
  out.stride = (walk.stride + (run.stride - walk.stride) * k) * out.size;
  out.duty = walk.duty + (run.duty - walk.duty) * k;
  out.reach = (walk.reach + (run.reach - walk.reach) * k) * out.size;
  return out;
}

/** Nominal foot of one side (0 near, 1 far) at phase p: sole position, pitch, and whether it is planted. */
export function gaitFoot(walk, run, k, p, side, step, style, out) {
  let ph = side ? p + 0.5 : p;
  ph -= Math.floor(ph);
  const q = warp(ph, step.duty), r = walk.r.at(q) + (run.r.at(q) - walk.r.at(q)) * k;
  out.planted = ph < step.duty;
  if (out.planted) { out.x = step.reach - ph * step.stride; out.y = 0; } else {
    const size = step.size;
    out.x = (walk.x.at(q) + (run.x.at(q) - walk.x.at(q)) * k) * size;
    out.y = (walk.y.at(q) + (run.y.at(q) - walk.y.at(q)) * k) * style.lift * Math.min(1, 0.35 + 0.65 * size);
  }
  out.r = r;
  /** Progress through the swing, 0 at lift-off. */
  out.swing = out.planted ? 0 : (ph - step.duty) / (1 - step.duty);
  return out;
}

const BODY_LEAN = new Set([CH.hip, CH.spine, CH.chest]), NECK = CH.neck, HEAD = CH.head, HIPY = CH.hipY, TWISTS = new Set([CH.twist, CH.hipTwist]);

/** Body and arms of the cycle at phase p, written into `pose` with weight `share` (used to blend walk and run). */
function layGait(g, p, share, size, style, pose) {
  const v = pose.v, calm = Math.min(1, size);
  for (let i = 0; i < g.body.length; i++) {
    const t = g.body[i], raw = t.at(p % 0.5), mid = g.means[i];
    let value = raw;
    if (t.c === HIPY) value = mid + (raw - mid) * style.bounce * calm;
    else if (BODY_LEAN.has(t.c)) value = raw * style.lean;
    else if (t.c === NECK || t.c === HEAD) value = raw * (0.5 + 0.5 * style.lean);
    v[t.c] += value * share;
  }
  for (const s of g.sway) v[s.c] += s.amp * cos(2 * PI * (p - s.at)) * share * calm * (TWISTS.has(s.c) ? style.twist : 1);
  if (g.armN) {
    const arms = style.arms * calm, m = g.armMeans, far = (p + 0.5) % 1;
    v[CH.aN] += (m.a + (g.armN.a.at(p) - m.a) * arms) * share; v[CH.eN] += g.armN.e.at(p) * share; v[CH.hN] += (g.armN.h?.at(p) ?? 0) * share;
    v[CH.aF] += (m.a + (g.armF.a.at(far) - m.a) * arms) * share; v[CH.eF] += g.armF.e.at(far) * share; v[CH.hF] += (g.armF.h?.at(far) ?? 0) * share;
  }
}

/** Pose of the blended gait. Channels that neither gait writes keep what `pose` already holds. Feet are written by the foot system. */
export function sampleGait(walk, run, k, p, step, style, pose) {
  const v = pose.v;
  // A channel only one of the two keys blends against the base pose, not against zero.
  for (let i = 0; i < NC; i++) if (walk.has[i] | run.has[i]) v[i] *= (walk.has[i] ? 0 : 1 - k) + (run.has[i] ? 0 : k);
  if (k < 1) layGait(walk, p, 1 - k, step.size, style, pose);
  if (k > 0) layGait(run, p, k, step.size, style, pose);
  Object.assign(pose, k < 0.5 ? walk.words : run.words);
  return pose;
}

/** Share of the run at a speed. */
export const runShare = (walk, run, speed) => smooth((speed - walk.speed * 1.12) / (run.speed * 0.86 - walk.speed * 1.12));

const probe = { x: 0, y: 0, r: 0, planted: false, swing: 0 };
/**
 * Phase whose legs come closest to the current ones, so that a gait starts with the foot that is already behind.
 * @param {{x: number, y: number}} near  Sole positions relative to the fighter
 */
export function matchPhase(walk, run, k, step, style, near, far) {
  let best = 0, cost = Infinity;
  for (let i = 0; i < 32; i++) {
    const p = i / 32;
    let c = 0;
    for (let s = 0; s < 2; s++) {
      const foot = s ? far : near, f = gaitFoot(walk, run, k, p, s, step, style, probe);
      c += (f.x - foot.x) ** 2 + 3 * (f.y - foot.y) ** 2;
      // Standing on a foot that should be in the first half of its swing is fine: it lifts off now. Landing a lifted one is not.
      if (f.planted && foot.y < -6) c += 500;
    }
    if (c < cost) { cost = c; best = p; }
  }
  return best;
}
