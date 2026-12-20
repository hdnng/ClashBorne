// Rig, clips, blending, feet and the audit helpers. Everything here runs the real modules without a DOM.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { T } from '../src/data/tuning.js';
import { IN, ST, WEAPONS } from '../src/sim/constants.js';
import { Match } from '../src/sim/match.js';
import { createFighter } from '../src/sim/state.js';
import { CH, CHANNEL_NAMES, FOOT_CHANNELS, NC, makePose, mirrorPose, setPose } from '../src/anim/channels.js';
import { EASES, EASE_NAMES, wrapDeg } from '../src/anim/ease.js';
import { STANDARD_BODY, makeBody } from '../src/anim/body.js';
import { BOW_STRING, CRESCENT, MAX_STRETCH, SCYTHE_HANDLE, aimToTarget, makeRig, rigPoint, solve } from '../src/anim/rig.js';
import { compileClip, makeTrack, sampleClip } from '../src/anim/clip.js';
import { compileGait, gaitFoot, gaitStep, DEFAULT_STYLE } from '../src/anim/gait.js';
import { allClips, clipProblems, getClip, missingClips } from '../src/anim/library.js';
import { lintClip } from '../src/anim/lint.js';
import { poseAt } from '../src/anim/poseAt.js';
import { basePose, sampleOver } from '../src/anim/poses.js';
import { Animator } from '../src/anim/animator.js';
import { Puppet } from '../src/anim/drive.js';
import { measureFootSlide } from '../src/anim/footslide.js';
import { Chain } from '../src/anim/chains.js';
import { animInputFromFighter, makeAnimInput } from '../src/anim/input.js';

const B = STANDARD_BODY, RAD = Math.PI / 180, rig = makeRig(), out = { x: 0, y: 0 };
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} expected ${b} ± ${eps}, got ${a}`);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const solved = (values, weapon = 'unarmed', body = B) => solve(setPose(makePose(), values).v, body, weapon, rig);
const point = (r, name, body = B) => ({ ...rigPoint(r, body, name, { x: 0, y: 0 }) });

// ── Rig ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the standard figure has the measures of the brief', () => {
  assert.equal(B.hipH, 58); assert.equal(B.height, 129);
  const r = solved({ hipY: 0, hipX: 0, hip: 0, spine: 0, chest: 0, neck: 0, head: 0 });
  near(r.b.hips.y, -58, 1e-9); near(r.b.head.y - B.headR, -129, 1e-9);
});

test('arms reach what they aim at and bend the natural way', () => {
  for (let aim = -180; aim < 180; aim += 15) for (const ext of [0.2, 0.5, 0.8, 0.95]) {
    const r = solved({ aN: aim, eN: ext }), S = r.sides[0], d = dist(S.arm, S.wrist);
    near(d, ext * B.armLen, 0.35, `extension ${ext} at ${aim}`);
    near(wrapDeg(Math.atan2(S.wrist.y - S.arm.y, S.wrist.x - S.arm.x) / RAD - aim), 0, 0.01, 'direction');
    // Elbow on the clockwise side of the line shoulder - wrist: back for a hanging arm, down for a forward one.
    const cross = (S.wrist.x - S.arm.x) * (S.fore.y - S.arm.y) - (S.wrist.y - S.arm.y) * (S.fore.x - S.arm.x);
    assert.ok(cross > 0, `elbow side at ${aim}`);
    near(dist(S.arm, S.fore), B.upper, B.upper * (MAX_STRETCH - 1) + 1e-6); near(dist(S.fore, S.wrist), B.fore, B.fore * (MAX_STRETCH - 1) + 1e-6);
  }
});

test('legs put the sole on the target and bend the knee forward', () => {
  for (const x of [-30, -14, 0, 14, 28]) for (const y of [0, -12, -24]) {
    const r = solved({ lNx: x, lNy: y, lNr: 0, hipY: 10, hipX: 0, hip: 0, hipTwist: 0 }), S = r.sides[0];
    near(S.foot.x, x, 0.02); near(S.foot.y, y - B.ankle, 0.02);
    const cross = (S.foot.x - S.thigh.x) * (S.shin.y - S.thigh.y) - (S.foot.y - S.thigh.y) * (S.shin.x - S.thigh.x);
    assert.ok(cross < 0, `knee side at ${x}, ${y}`);
  }
});

test('a limb eases into full extension without a jump of the joint', () => {
  let last = null, biggest = 0;
  for (let e = 0.8; e <= 1.06; e += 0.002) { const S = solved({ aN: 0, eN: e, twist: 0 }).sides[0], p = { x: S.fore.x - S.arm.x, y: S.fore.y - S.arm.y }; if (last) biggest = Math.max(biggest, dist(p, last)); last = p; }
  assert.ok(biggest < 0.7, `elbow moved ${biggest} wu for 0.2% of extension`);
});

test('a planted foot rolls over ball and heel without leaving its spot', () => {
  for (const r of [0, 10, 25, 45, 60]) { near(point(solved({ lNx: 5, lNr: r }), 'ballN').x, 5 + B.ball, 0.02); near(point(solved({ lNx: 5, lNr: r }), 'ballN').y, 0, 0.02); }
  for (const r of [-8, -20, -35]) { near(point(solved({ lNx: 5, lNr: r }), 'heelN').x, 5 - B.heel, 0.02); near(point(solved({ lNx: 5, lNr: r }), 'heelN').y, 0, 0.02); }
});

test('aim and extension describe the same leg as a foot target', () => {
  for (const g of [40, 75, 95, 130, 170]) for (const x of [0.5, 0.8, 0.95]) {
    const pose = setPose(makePose(), { gN: g, xN: x, lNr: 12, hipY: 0 }); aimToTarget(pose.v, B, 0);
    const S = solve(pose.v, B, 'unarmed', rig).sides[0];
    near(dist(S.thigh, S.foot), x * B.legLen, 0.5); near(wrapDeg(Math.atan2(S.foot.y - S.thigh.y, S.foot.x - S.thigh.x) / RAD - g), 0, 0.5); near(wrapDeg(S.foot.a - (S.shin.a - 90 + 12)), 0, 0.8);
  }
});

test('twist slides the shoulders past each other', () => {
  const back = solved({ twist: -0.9, hip: 0, spine: 0, chest: 0 }), a = back.b.armN.x - back.b.armF.x, front = solved({ twist: 0.9, hip: 0, spine: 0, chest: 0 }), b = front.b.armN.x - front.b.armF.x;
  assert.ok(a < -20 && b > 20, `near shoulder behind (${a}) for a wind-up and in front (${b}) after the strike`);
});

test('the second hand stays on the shaft and the fingers on the string', () => {
  for (const weapon of ['hammer', 'lance']) for (const w of [-120, -60, 0, 40]) {
    const r = solved({ w, wO: 1, aN: 50, eN: 0.6, twist: -0.4 }, weapon), g = r.b.weapon, off = weapon === 'hammer' ? -24 : -28;
    near(dist(r.b.handF, { x: g.x + Math.cos(w * RAD) * off, y: g.y + Math.sin(w * RAD) * off }), 0, 3, `${weapon} at ${w}`);
  }
  const r = solved({ w: -90, wO: 1, draw: 1, aF: 0, eF: 0.98, twist: -0.8 }, 'bow');
  near(r.b.handN.x, r.b.weapon.x + BOW_STRING.restY - BOW_STRING.travel - 2.5, 3); near(r.b.handN.y, r.b.weapon.y, 3);
});

test('geometry shared with the weapon art agrees', async () => {
  const art = await import('../src/render/weapons.js');
  assert.equal(art.BOW.nockY, BOW_STRING.restY); assert.equal(art.BOW.travel, BOW_STRING.travel);
  assert.equal(art.SCYTHE.ring, SCYTHE_HANDLE.ring); assert.equal(art.SCYTHE.dock, SCYTHE_HANDLE.dock);
});

test('feet and hips scale with the legs of a body', () => {
  const short = makeBody({ leg: 0.8 }), r = solved({ lNx: 20, hipY: 5 }, 'unarmed', short);
  near(r.b.footN.x, 16, 0.05); near(r.b.hips.y, -(52 * 0.8 + 6) + 4, 1e-6);
});

// ── Clips ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('every easing starts at 0 and ends at 1, stays finite, and only `back` overshoots', () => {
  for (const name of Object.keys(EASES)) {
    near(EASES[name](0), 0, 1e-9, name); near(EASES[name](1), 1, 1e-9, name);
    for (let t = 0; t <= 1.0001; t += 0.01) { const v = EASES[name](Math.min(1, t)); assert.ok(Number.isFinite(v) && v >= -1e-9 && v <= (name === 'back' ? 1.12 : 1 + 1e-9), `${name}(${t}) = ${v}`); }
    const clip = compileClip({ kind: 'once', frames: 10, keys: [[0, { aN: 0 }], [10, { aN: 100 }, name]] }), p = makePose();
    sampleClip(clip, 10, p, B); near(p.v[CH.aN], 100, 1e-9); sampleClip(clip, 0, p, B); near(p.v[CH.aN], 0, 1e-9);
  }
  assert.ok(EASE_NAMES.includes('sp'));
});

test('spline keys pass through every key, never overshoot, and loops close smoothly', () => {
  const keys = [[0, 0, 'sp'], [4, 0, 'sp'], [8, 10, 'sp'], [12, 40, 'sp'], [16, 40, 'sp'], [22, 5, 'sp']], t = makeTrack(0, keys, { period: 30 });
  for (const [at, v] of keys) near(t.at(at), v, 1e-9);
  for (let s = 0; s < 30; s += 0.05) assert.ok(t.at(s) >= -1e-9 && t.at(s) <= 40 + 1e-9, `overshoot at ${s}: ${t.at(s)}`);
  near(t.at(0), t.at(30), 1e-9); near(t.at(29.99) - t.at(29.98), t.at(0.01) - t.at(0), 0.01);
});

test('a loop may gain a full turn per round', () => {
  const t = makeTrack(0, [[0, 0, 'lin'], [20, 360, 'lin']], { period: 20 });
  near(t.at(5), 90, 1e-9); near(t.at(19), 342, 1e-9); near(t.at(-1), -18, 1e-9);
});

test('lag delays a channel, unkeyed channels keep the base, words switch at their key', () => {
  const clip = compileClip({ kind: 'attack', lag: { head: 0.2 }, keys: [[0, { head: 0, aN: 0, face: 'effort' }], [2, { head: 100, aN: 100, face: 'happy' }, 'lin']] }), p = setPose(makePose(), { hipY: 33 });
  sampleClip(clip, 1, p, B); near(p.v[CH.aN], 50, 1e-9); near(p.v[CH.head], 40, 1e-9); near(p.v[CH.hipY], 33, 1e-9); assert.equal(p.face, 'effort');
  sampleClip(clip, 2, p, B); assert.equal(p.face, 'happy');
});

test('a clip may change a leg from foot target to aim and back without a jump', () => {
  const clip = getClip('mannequin', 'unarmed', 'kick'), p = makePose(); let last = null;
  for (let t = 0; t <= 3; t += 0.01) {
    Object.assign(p, makePose()); sampleClip(clip, t, p, B); const at = { x: p.v[CH.lNx], y: p.v[CH.lNy] };
    if (last) assert.ok(dist(at, last) < 7, `foot jumped ${dist(at, last)} at ${t}`);
    last = at;
  }
});

test('mistakes in clips are reported with their place', () => {
  const bad = [[{ kind: 'once', frames: 5, keys: [[0, { armN: 3 }]] }, /unknown channel "armN"/], [{ kind: 'once', frames: 5, keys: [[6, { aN: 3 }]] }, /outside 0\.\.5/], [{ kind: 'once', frames: 5, keys: [[0, {}], [3, { aN: 1 }, 'bounce']] }, /unknown ease/],
    [{ kind: 'once', frames: 5, keys: [[4, { aN: 1 }], [2, { aN: 1 }]] }, /comes after/], [{ kind: 'once', frames: 5, keys: [[0, { face: 'angry' }]] }, /unknown face/], [{ kind: 'hold', keys: [[0, { spine: 4 }]] }, /hold may only key arms/]];
  for (const [raw, message] of bad) assert.throws(() => compileClip(raw, 'x'), message);
});

test('every clip in the library compiles', () => { assert.deepEqual(clipProblems(), []); assert.ok(allClips().length > 30); assert.deepEqual(missingClips('mannequin', 'blade', []), []); });

// ── poseAt ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('poseAt works in Node for every clip, at every moment, with finite numbers', () => {
  for (const [file, key] of allClips()) {
    const parts = key.split('.'), weapon = file === 'unarmed' || WEAPONS.includes(file) ? file : parts.length > 1 && WEAPONS.includes(parts[0]) ? parts[0] : 'blade', name = parts[parts.length - 1], char = ['common', 'unarmed', ...WEAPONS].includes(file) ? null : file, clip = getClip(char, weapon, name);
    assert.ok(clip, `${file}.${key}`);
    for (let i = 0; i <= 12; i++) { const { points, channels } = poseAt({ charId: char, weapon, clip: name, t: (i / 12) * (clip.kind === 'attack' ? 3 : clip.kind === 'gait' ? 1 : clip.frames) }); for (const n in points) assert.ok(Number.isFinite(points[n].x) && Number.isFinite(points[n].y), `${file}.${key} ${n}`); assert.equal(channels.length, NC); }
  }
});

test('poseAt is pure: the same question gives the same answer', () => {
  const q = { charId: 'mannequin', weapon: 'blade', clip: 'slash', t: 1.3 }, a = poseAt(q); poseAt({ ...q, t: 0.2 }); poseAt({ weapon: 'hammer', clip: 'run', t: 0.4 });
  assert.deepEqual(poseAt(q).points, a.points); assert.throws(() => poseAt({ clip: 'nope', t: 0 }), /No clip "nope"/);
});

test('the example slash winds up behind and strikes in front, along an arc', () => {
  const tip = t => poseAt({ charId: 'mannequin', weapon: 'blade', clip: 'slash', t }).points.weaponTip;
  assert.ok(tip(0.7).x < -40, 'wind-up behind the back'); assert.ok(tip(1.36).x > 95, 'long reach at contact');
  for (let t = 1; t <= 3; t += 0.05) assert.ok(tip(t).y < 4, `tip under the floor at ${t}: ${tip(t).y}`);
});

// ── Gaits and feet ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('walk and run alternate: contact, down, passing and up for each leg, arms against legs', () => {
  for (const name of ['walk', 'run']) {
    const g = getClip(null, 'unarmed', name), at = p => poseAt({ clip: name, t: p }).points, v = p => poseAt({ clip: name, t: p }).channels, half = p => (p + 0.5) % 1;
    const contact = at(0), other = at(0.5);
    assert.ok(contact.ankleN.x > 15 && contact.ankleF.x < -15, 'near leg in front at its contact'); assert.ok(other.ankleF.x > 15 && other.ankleN.x < -15, 'half a cycle later the far leg');
    assert.ok(contact.handN.x < contact.handF.x - 15 && other.handN.x > other.handF.x + 15, 'arms oppose the legs');
    const hips = p => v(p)[CH.hipY]; assert.ok(hips(0.08) > hips(0) && hips(0.08) > hips(0.4) + 5, 'down is the lowest, up the highest point'); near(hips(0.08), hips(half(0.08)), 1e-6);
    assert.ok(at(g.duty * 0.5 + 0.5).kneeN.x > at(g.duty * 0.5 + 0.5).ankleN.x, 'the swinging knee leads');
  }
  const lean = n => poseAt({ clip: n, t: 0.1 }).channels, sum = v => v[CH.hip] + v[CH.spine] + v[CH.chest];
  assert.ok(sum(lean('run')) > sum(lean('walk')) + 5, 'the run leans into it');
});

test('a planted gait foot moves back exactly as fast as the body moves forward', () => {
  const g = getClip(null, 'unarmed', 'run'), step = {}, f = {}; gaitStep(g, g, 0, 7, DEFAULT_STYLE, step);
  const a = gaitFoot(g, g, 0, 0.1, 0, step, DEFAULT_STYLE, { ...f }), b = gaitFoot(g, g, 0, 0.2, 0, step, DEFAULT_STYLE, { ...f });
  near(a.x - b.x, 0.1 * step.stride, 1e-9); assert.ok(a.planted && b.planted && a.y === 0);
});

test('planted feet slide less than 0.5 wu per tick at five speeds, with and without a weapon', () => {
  for (const spd of [3, 4.5, 5.5, 7, 9]) for (const weapon of ['unarmed', 'hammer']) {
    const r = measureFootSlide({ spd, weapon, cases: ['walk', 'run', 'start'] });
    assert.ok(r.max < 0.5, `SPD ${spd} ${weapon}: ${JSON.stringify(r.cases)}`);
    assert.ok(r.cases.walk.grounded === 1 && r.cases.run.grounded > 0.4 && r.cases.run.grounded < 0.95, 'a walk always has a foot down, a run flies in between');
  }
});

test('a turn keeps the ankle where it is, also on a foot that stands on its heel or ball', () => {
  // Turn out of a run in the middle of the brake, when the front foot is braced on its heel.
  const p = new Puppet({ spd: 5.5 }), a = new Animator({ charId: 'brannoc' }); let pitched = 0;
  for (let t = 0; t < 120; t++) {
    const before = [point(a.rig, 'ankleN', a.body), point(a.rig, 'ankleF', a.body)].map(q => a.x + q.x * a.face), face = a.face, flat = a.feet.list.map(f => f.mode === 1 && Math.abs(f.r) > 8);
    a.update(p.step({ dir: t % 60 < 34 ? 1 : -1 }));
    if (a.face === face || t < 10) continue;
    ['ankleF', 'ankleN'].forEach((n, s) => { if (a.feet.list[1 - s].mode === 1) near(a.x + point(a.rig, n, a.body).x * a.face, before[s], 0.5, `tick ${t}, ${n}`); if (flat[s]) pitched++; });
  }
  assert.ok(pitched > 0, 'at least one foot was pitched, or this proves nothing');
});

test('weapons stay above the floor in the hands of a small body, but may be driven into it on purpose', () => {
  const a = new Animator({ charId: 'mannequin' }), p = new Puppet({ weapon: 'blade' }); a.body = makeBody({ scale: 0.85 }); let lowest = -1e9;
  for (let t = 0; t < 45; t++) { a.update(p.step(t === 8 ? { attack: { slot: 'slash', lens: [8, 3, 18] } } : {})); lowest = Math.max(lowest, point(a.rig, 'weaponTip', a.body).y); }
  assert.ok(lowest < 7, `tip ${lowest.toFixed(1)} wu under the floor`);
  a.cur.v[CH.w] = 90; solve(a.cur.v, a.body, 'blade', a.rig); assert.equal(a.clearFloor('blade'), false, 'straight down is left alone');
});

test('the crescent of the chain scythe stays above the floor, keeps its direction and moves without a jump', () => {
  const depth = a => Math.max(...CRESCENT.map(([x, y]) => { const { link } = a.rig.b, c = Math.cos(link.a * RAD), s = Math.sin(link.a * RAD); return link.y + s * x + c * y; }));
  for (const charId of ['maelis', 'tavi']) for (const what of ['land', 'throwUp', 'ssig', 'dsig']) {
    const m = new Match({ seed: 3, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, weapons: false, gadgets: false, slots: [0, 1].map(team => ({ charId, weapon: team ? 'unarmed' : 'scythe', control: 'dummy', team })) });
    const [f] = m.fighters, a = new Animator({ charId }), i = makeAnimInput(), press = { land: IN.JUMP, throwUp: IN.PICKUP | IN.UP, ssig: IN.HEAVY | IN.RIGHT, dsig: IN.HEAVY | IN.DOWN }[what];
    let lifted = 0; const clear = a.clearFloor.bind(a); a.clearFloor = w => { const before = a.rig.b.link.a, did = clear(w); if (did) { lifted++; solve(a.cur.v, a.body, 'scythe', a.rig); near(wrapDeg(a.rig.b.link.a - before), 0, 1e-6, 'direction of the crescent'); } return did; };
    for (let k = 0; k < 110; k++) {
      m.step([k === 30 ? press : 0, 0]); a.update(animInputFromFighter(m, f, i));
      if (f.weapon === 'scythe' && i.grounded) assert.ok(depth(a) < 3.01, `${charId} ${what}, tick ${k - 30}: ${depth(a).toFixed(1)} wu deep`);
      for (const n of ['cA', 'cR', 'w']) assert.ok(Math.abs(a.cur.v[CH[n]] - a.prev.v[CH[n]]) <= 180.01, `${charId} ${what}, tick ${k - 30}: ${n} turns the long way round`);
    }
    if (charId === 'maelis' && what !== 'dsig') assert.ok(lifted > 0, `${what}: nothing to lift, so this proves nothing`);
  }
});

test('the linter compares the end of an air move with the hold in the air', () => {
  for (const slot of ['nair', 'sair', 'dair', 'recovery', 'gpound', 'nlight']) assert.deepEqual(lintClip(null, 'scythe', slot).filter(l => l.includes('ends')), [], slot);
  const home = poseAt({ weapon: 'scythe', clip: 'holdAir', t: 0 }).channels, ground = poseAt({ weapon: 'scythe', clip: 'hold', t: 0 }).channels;
  assert.ok(Math.abs(wrapDeg(home[CH.w] - ground[CH.w])) > 45, 'the two holds differ, so the check means something');
});

/** Run a puppet script and hand every tick to `see`. */
function play(script, ticks, see, o = {}) {
  const p = new Puppet(o), a = new Animator({ charId: null });
  for (let k = 0; k < 30; k++) a.update(p.step({}));
  for (let t = 0; t < ticks; t++) { a.update(p.step(script(t, p) ?? {})); see?.(a, t, p); }
  return a;
}

test('feet stay on the platform, also when the fighter stands with one half beyond the edge', () => {
  const edge = 90;
  play((t, p) => ({ dir: p.i.x < edge - 4 ? 1 : 0, walk: true }), 120, (a, t, p) => {
    if (t < 60) return;
    for (const s of 'NF') for (const n of [`heel${s}`, `ball${s}`]) { const q = point(a.rig, n); assert.ok(a.x + q.x * a.face <= edge + 0.5, `${n} at ${a.x + q.x} beyond ${edge}`); }
    assert.ok(Math.abs(p.i.vx) < 0.01 && a.feet.list.every(f => f.mode === 1), 'both feet planted');
  }, { floor: [-300, edge] });
});

test('planted feet ride a moving platform', () => {
  const i = makeAnimInput(), a = new Animator({}); Object.assign(i, { x: 0, y: 0, vx: 0, vy: 0, gdx: 0, gdy: 0, wind: 0, launchKb: 0, damage: 0 });
  for (let k = 0; k < 40; k++) a.update(i);
  const before = a.feet.list.map(f => f.x - i.x);
  for (let k = 0; k < 200; k++) { const dx = 3 * Math.sin(k / 20); i.x += dx; i.gdx = dx; i.y += 1; i.gdy = 1; a.update(i); }
  a.feet.list.forEach((f, s) => { near(f.x - i.x, before[s], 0.01); near(f.y, i.y, 1e-9); });
});

test('feet step one at a time when the stance moves', () => {
  let both = 0, steps = 0;
  play(t => (t === 3 ? { hit: [-8, 0, 4] } : {}), 70, a => { const n = a.feet.list.filter(f => f.mode === 2).length; if (n === 2) both++; steps += n; });
  assert.ok(steps > 4, 'the stagger takes steps'); assert.ok(both <= 3, `both feet in the air for ${both} ticks`);
});

// ── Blending ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('inertial blending continues from the pose that was shown', () => {
  // Switch from the fall pose to idle. The first tick may only cover a small part of the way, and the rest must shrink every tick.
  const a = new Animator({}), i = makeAnimInput(); Object.assign(i, { x: 0, y: 0, vx: 0, vy: 0, gdx: 0, gdy: 0, wind: 0, launchKb: 0, damage: 0, clipT: 0, clip: 'fall' });
  for (let k = 0; k < 40; k++) { i.clipT = k; a.update(i); }
  const from = Float64Array.from(a.shown.v); i.clip = 'idle'; i.clipT = 0; a.update(i);
  const goal = Float64Array.from(a.target.v), first = Float64Array.from(a.shown.v), free = c => !FOOT_CHANNELS.includes(c);
  for (let c = 0; c < NC; c++) if (free(c)) { const d = Math.abs(wrapDeg(from[c] - goal[c])), s = Math.abs(wrapDeg(first[c] - from[c])); assert.ok(s <= d * 0.3 + 0.6, `${CHANNEL_NAMES[c]} jumped ${s} of ${d}`); }
  let left = Infinity;
  for (let k = 1; k < 8; k++) { i.clipT = k; a.update(i); let sum = 0; for (let c = 0; c < NC; c++) if (free(c)) sum += Math.abs(wrapDeg(a.shown.v[c] - a.target.v[c])); assert.ok(sum <= left + 1e-6, 'the difference only shrinks'); left = sum; }
  near(left, 0, 1e-9, 'nothing is left after the blend');
});

test('no joint pops while moving, jumping, turning or landing', () => {
  const joints = ['head', 'hips', 'elbowN', 'elbowF', 'kneeN', 'kneeF', 'ankleN', 'ankleF'], limit = { head: 24, hips: 16 };
  const scripts = { run: t => ({ dir: t < 70 ? 1 : 0 }), turn: t => ({ dir: t < 40 ? 1 : -1 }), jump: t => ({ jump: t === 5 || t === 30, dir: t > 20 ? 1 : 0 }), walkTurn: t => ({ dir: (t / 25 | 0) % 2 ? 1 : -1, walk: true }) };
  for (const name in scripts) {
    let last = null, face = 1;
    play(scripts[name], 130, (a, t) => {
      const now = Object.fromEntries(joints.map(n => { const q = point(a.rig, n); return [n, { x: q.x * a.face, y: q.y }]; }));
      // A turn swaps the near and the far leg; the one that stood there is still there.
      const was = last && face !== a.face ? { ...last, kneeN: last.kneeF, kneeF: last.kneeN, ankleN: last.ankleF, ankleF: last.ankleN } : last;
      if (was) for (const n of joints) assert.ok(dist(now[n], was[n]) < (limit[n] ?? 38), `${name}: ${n} moved ${dist(now[n], was[n]).toFixed(1)} wu in tick ${t} (${a.clipId})`);
      last = now; face = a.face;
    });
  }
});

/** A fighter in a real match who throws what he holds. `seen(animator, fighter, k, input)` is called on every tick of the throw, k counting from 0. */
function throwInMatch({ weapon, gadget = '', buttons = 0 }, seen) {
  const slots = [0, 1].map(team => ({ charId: 'veyra', weapon: team ? 'unarmed' : weapon, control: 'dummy', team }));
  const m = new Match({ seed: 3, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, weapons: false, gadgets: false, slots }), [f] = m.fighters, a = new Animator({ charId: null }), i = makeAnimInput();
  f.gadget = gadget;
  for (let k = 0; k < 30; k++) { m.step([0, 0]); a.update(animInputFromFighter(m, f, i)); }
  for (let k = 0; k < 24; k++) { m.step([k === 0 ? IN.PICKUP | buttons : 0, 0]); a.update(animInputFromFighter(m, f, i)); if (f.state === ST.THROW) seen(a, f, f.stateT, i); }
}

test('a throw keeps the clip it began with, although the weapon is gone from the release on', () => {
  const { release, throwLag } = T.items;
  for (const weapon of WEAPONS) {
    const clips = new Set(), times = [], weapons = []; let body = null, worst = 0;
    throwInMatch({ weapon }, (a, f, k) => {
      clips.add(a.clipId); times[k] = a.time; weapons[k] = f.weapon;
      // The stance that fills the channels of the clip must not change either: the target before and after the release is one motion.
      if (k === release - 1) body = Float64Array.from(a.base.v); if (k >= release) a.base.v.forEach((v, c) => { worst = Math.max(worst, Math.abs(v - body[c])); });
    });
    assert.equal(weapons[release - 1], weapon); assert.equal(weapons[release], 'unarmed', 'the simulation takes the weapon away in the middle');
    assert.deepEqual([...clips], [getClip(null, weapon, 'throw').id], `${weapon}: its own clip from the first tick to the last`);
    times.forEach((t, k) => assert.equal(t, k, `${weapon}: never restarts`)); assert.ok(times.length >= throwLag); assert.equal(worst, 0, `${weapon}: same stance`);
  }
  // Otherwise the loop above would not notice a switch to the throw of a fighter with empty hands.
  assert.notEqual(getClip(null, 'bow', 'throw').id, getClip(null, 'unarmed', 'throw').id);
});

test('the arm that throws is the one that holds the thing, and a gadget leaves from the free hand', () => {
  const far = { weapon: w => w === 'bow', gadget: w => w !== 'bow' };
  for (const weapon of ['unarmed', ...WEAPONS]) for (const [what, isFar] of Object.entries(far)) {
    if (weapon === 'unarmed' && what === 'weapon') continue;
    const way = [0, 0]; let before = null;
    throwInMatch({ weapon, gadget: what === 'gadget' ? 'bomb' : '' }, (a, f, k) => {
      const now = [point(a.rig, 'handN'), point(a.rig, 'handF')];
      if (k >= 2 && k <= T.items.release + 1) now.forEach((p, s) => { way[s] += dist(p, before[s]); });
      if (what === 'gadget' && weapon !== 'unarmed') assert.equal(f.weapon, weapon, 'keeps the weapon');
      before = now;
    });
    const [N, F] = way; assert.ok(isFar(weapon) ? F > N * 1.5 : N > F * 1.5, `${weapon}, throws the ${what}: near hand ${N.toFixed(0)} wu, far hand ${F.toFixed(0)} wu`);
  }
  // Aimed up, the same arm goes up.
  for (const [weapon, hand] of [['blade', 'handN'], ['bow', 'handF']]) {
    const height = buttons => { let y = 0; throwInMatch({ weapon, buttons }, (a, f, k) => { if (k === 6) y = -point(a.rig, hand).y; }); return y; };
    assert.ok(height(IN.UP) > height(0) + 35, `${weapon}: ${hand} at ${height(IN.UP).toFixed(0)} aiming up, ${height(0).toFixed(0)} straight ahead`);
  }
});

test('a weapon that a clip says nothing about turns with the arm that holds it', () => {
  const silent = compileClip({ kind: 'once', frames: 10, keys: [[0, { aN: 0, aF: 0 }], [10, { aN: 60, aF: -90 }]] });
  for (const weapon of WEAPONS) {
    const base = makePose(), pose = makePose(); basePose(null, weapon, base); basePose(null, weapon, pose); sampleOver(silent, 10, pose, base, B, weapon);
    const arm = weapon === 'bow' ? 'aF' : 'aN';
    near(wrapDeg(pose.v[CH.w] - base.v[CH.w] - (pose.v[CH[arm]] - base.v[CH[arm]])), 0, 1e-9, `${weapon} follows ${arm}`);
  }
});

/**
 * Largest jump of hands, elbows, knees and ankles on the screen within one tick: what is left of a step after 1.5 times the larger one of the ticks
 * around it. Strikes are left out, they have to be sudden.
 */
function worstPop(charId, weapon, script, ticks, from = 0, o = {}) {
  const p = new Puppet({ weapon, ...o }), a = new Animator({ charId }), names = ['handN', 'handF', 'elbowN', 'elbowF', 'kneeN', 'kneeF', 'ankleN', 'ankleF'], past = []; let old = null, worst = [0, ''];
  for (let k = 0; k < 30; k++) a.update(p.step({}));
  for (let t = 0; t < ticks; t++) {
    const face = a.face; a.update(p.step(script(t, p) ?? {})); const now = names.map(n => { const q = point(a.rig, n, a.body); return { x: q.x * a.face, y: q.y }; });
    // After a turn the near leg is the far one.
    if (old && a.face !== face) for (const list of [old, ...past]) for (const j of [4, 6]) [list[j], list[j + 1]] = [list[j + 1], list[j]];
    if (p.i.mt > 0.6 && p.i.mt < 2.3) past.length = 0;
    if (old) { past.push(now.map((q, j) => dist(q, old[j]))); if (past.length > 3) past.shift(); }
    if (past.length === 3 && t > from) names.forEach((n, j) => { const rest = past[1][j] - 1.5 * Math.max(past[0][j], past[2][j]); if (rest > worst[0]) worst = [rest, `${n} at tick ${t - 1}`]; });
    old = now;
  }
  return worst;
}

test('no limb jumps when the speed changes at once: fast-fall and a late jump from an edge', () => {
  for (const c of ['brannoc', 'sorrel', 'maelis', 'veyra', 'tavi', 'oriane']) for (const [name, script] of Object.entries({
    'fast-fall': t => ({ jump: t === 2, down: t > 27 }), 'fast-fall after an air jump': t => ({ jump: t === 2 || t === 20, down: t > 42 }), 'late jump': t => ({ dir: 1, dash: t === 2, drop: t === 7, jump: t === 11 }),
  })) { const [pop, where] = worstPop(c, 'unarmed', script, 70); assert.ok(pop < 22, `${c}, ${name}: ${where} jumps ${pop.toFixed(0)} wu`); }
});

test('the hand on the string of a bow does not jump to the other side when the fighter turns around', () => {
  for (const c of ['sorrel', 'oriane']) for (let at = 20; at < 60; at += 3) for (const walk of [true, false]) {
    const [pop, where] = worstPop(c, 'bow', t => ({ dir: t < at ? 1 : -1, walk }), at + 30, at - 2); assert.ok(pop < 22, `${c}, ${walk ? 'walk' : 'run'}, turn at tick ${at}: ${where} jumps ${pop.toFixed(0)} wu`);
  }
});

test('nothing jumps when the freeze of a hit is over, whatever the victim was doing in the air', () => {
  // The real match: the attacker floats beside the falling victim and hits it at different moments of its attack.
  let hits = 0; const names = ['handN', 'handF', 'elbowN', 'elbowF', 'kneeN', 'kneeF', 'ankleN', 'ankleF'];
  for (const charId of ['sorrel', 'maelis', 'oriane']) for (const face of [1, -1]) for (const damage of [20, 90]) for (let delay = 0; delay < 24; delay += 4) {
    const m = new Match({ seed: 3, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, weapons: false, gadgets: false, slots: [charId, 'brannoc'].map((id, team) => ({ charId: id, control: 'dummy', team })) }), [f, foe] = m.fighters, a = new Animator({ charId }), i = makeAnimInput(), past = [];
    let old = null, hitAt = -1;
    for (let t = 0; t < 90 && (hitAt < 0 || t < hitAt + 30); t++) {
      if (t === 20) for (const q of [f, foe]) Object.assign(q, { x: 0, px: 0, y: foe.y - (q === f ? 420 : 0), vy: -4, grounded: false, ground: -1, state: ST.AIR, stateT: 0, damage });
      if (t === 20) f.face = face;
      if (t >= 20 && hitAt < 0) Object.assign(foe, { x: f.x - 34, y: f.y - 6, vx: 0, vy: 0, face: 1, invuln: 99 });
      m.step([t === 24 ? IN.LIGHT | IN.DOWN : 0, t === 21 + delay ? IN.LIGHT : 0]);
      const stop = i.hitstop, way = a.face; a.update(animInputFromFighter(m, f, i)); if (hitAt < 0 && (f.state === ST.HURT || f.state === ST.TUMBLE)) { hitAt = t; hits++; }
      const now = names.map(n => { const q = point(a.rig, n, a.body); return { x: q.x * a.face, y: q.y }; }); if (old && a.face !== way) for (const j of [4, 6]) [old[j], old[j + 1]] = [old[j + 1], old[j]];
      const step = old?.map((q, j) => dist(q, now[j])); old = now; if (!step || hitAt < 0 || t === hitAt || (f.hitstop > 0 && stop > 0)) continue;
      past.push(step); if (past.length > 3) past.shift();
      // The first step after the freeze has nothing before it.
      const [before, it, after] = past.length === 3 ? past : past.length === 2 ? [step.map(() => 0), ...past] : []; if (it) names.forEach((n, j) => assert.ok(it[j] - 1.5 * Math.max(before[j], after[j]) < 22, `${charId}, hit ${delay} ticks in, facing ${face}: ${n} moves ${it[j].toFixed(0)} wu on tick ${t - hitAt - 1} after the hit`));
    }
  }
  assert.ok(hits > 50, `only ${hits} hits`);
});

test('an elbow turns around slowly when the hand passes the shoulder', () => {
  // The second hand holds the shaft, and the hammer swings up past the shoulder.
  for (const [c, weapon, slot] of [['veyra', 'hammer', 'dair'], ['brannoc', 'hammer', 'dair'], ['oriane', 'lance', 'gpound'], ['maelis', 'lance', 'gpound']]) {
    const [pop, where] = worstPop(c, weapon, t => ({ jump: t === 1, ...(t === 20 ? { attack: { slot, lens: [12, 4, 18] } } : {}) }), 40, 20); assert.ok(pop < 22, `${c}, ${weapon} ${slot}: ${where} jumps ${pop.toFixed(0)} wu`);
  }
  // It may hang back, but the forearm does not stretch for it.
  const p = new Puppet({ weapon: 'hammer' }), a = new Animator({ charId: 'veyra' }); let used = 0;
  for (let t = 0; t < 70; t++) { a.update(p.step({ jump: t === 31, ...(t === 50 ? { attack: { slot: 'dair', lens: [12, 4, 18] } } : {}) })); for (const S of a.rig.sides) assert.ok(dist(S.fore, S.wrist) < a.body.fore * MAX_STRETCH * 1.2, `forearm ${dist(S.fore, S.wrist).toFixed(1)} at tick ${t}`); used += Math.abs(a.cur.v[CH.jFx]) > 1 ? 1 : 0; }
  assert.ok(used > 0, 'nothing was spread, so this proves nothing');
});

test('a turn in the middle of a step does not finish the step on the other side in one leap', async () => {
  const { getCharacter } = await import('../src/data/characters.js');
  // Two random walks, with many short pieces, in which that happened: 58 and 47 wu in one tick.
  for (const [c, ticks] of [['oriane', 1460], ['brannoc', 2790]]) {
    let seed = 7, dir = 0, walk = true, left = 0, steps = 0; const rnd = () => ((seed = Math.imul(seed, 1103515245) + 12345 >>> 0) / 4294967296), p = new Puppet({ spd: getCharacter(c).stats.spd }), a = new Animator({ charId: c });
    for (let t = 0; t < ticks; t++) {
      if (left-- <= 0) { const r = rnd(); dir = r < 0.25 ? 0 : r < 0.62 ? 1 : -1; walk = rnd() < 0.5; left = 2 + Math.floor(rnd() * (rnd() < 0.5 ? 8 : 40)); }
      const stepping = a.feet.list.map(f => (f.mode === 2 ? f.x : NaN)), face = a.face; a.update(p.step({ dir, walk })); if (a.face !== face) stepping.reverse();
      a.feet.list.forEach((f, s) => { if (Number.isNaN(stepping[s])) return; steps++; const way = Math.abs(f.x - stepping[s]); assert.ok(way < 40, `${c}, tick ${t}: a foot moves ${way.toFixed(0)} wu`); });
    }
    assert.ok(steps > 100, `${steps} ticks of steps`);
  }
});

test('in a calm blend a hand goes only so far per tick, however many blends follow each other', async () => {
  const { getCharacter } = await import('../src/data/characters.js'), calm = new Set(['land', 'skid', 'idle', 'gait', 'air']);
  for (const [c, weapon] of [['tavi', 'unarmed'], ['oriane', 'lance'], ['brannoc', 'unarmed'], ['veyra', 'hammer']]) {
    let seed = 11, dir = 0, left = 0, fast = 0; const rnd = () => ((seed = Math.imul(seed, 1103515245) + 12345 >>> 0) / 4294967296), p = new Puppet({ spd: getCharacter(c).stats.spd, weapon }), a = new Animator({ charId: c }), reach = (a.body.armLen + a.body.palm) * RAD;
    for (let t = 0; t < 3000; t++) {
      if (left-- <= 0) { const r = rnd(); dir = r < 0.25 ? 0 : r < 0.62 ? 1 : -1; left = 3 + Math.floor(rnd() * 16); }
      const old = [a.shown.v[CH.aN], a.shown.v[CH.aF], a.shown.v[CH.wO]], face = a.face; a.update(p.step({ dir, jump: rnd() < 0.04, down: rnd() < 0.2 }));
      if (a.face !== face || !calm.has(a.sel.name) || a.inertia.age >= a.inertia.n) continue;
      [CH.aN, CH.aF].forEach((ch, k) => { const way = Math.abs(wrapDeg(a.shown.v[ch] - old[k])) * reach; fast = Math.max(fast, way); assert.ok(way < 27 || a.shown.v[CH.wO] < old[2] - 0.2, `${c}, ${weapon}, tick ${t}, ${a.sel.name}: ${way.toFixed(0)} wu`); });
    }
    assert.ok(fast > 20, `${c}: no arm was in a hurry, so this proves nothing`);
  }
});

test('nothing jumps in the real match when somebody runs, jumps and brakes at random', () => {
  // Landing on the tick of a turn, and turns in the air with a bow in hand.
  for (const [c, weapon, seed, ticks] of [['tavi', 'unarmed', 7, 1200], ['oriane', 'bow', 7, 760], ['sorrel', 'bow', 37, 1660]]) {
    const m = new Match({ seed: 3, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, timeLimit: 0, weapons: false, gadgets: false, slots: [0, 1].map(team => ({ charId: c, weapon: team ? 'unarmed' : weapon, control: 'dummy', team })) }), [f, foe] = m.fighters, [floor] = m.stage.platforms, a = new Animator({ charId: c }), i = makeAnimInput(), past = [], names = ['elbowN', 'elbowF', 'handN', 'handF', 'kneeN', 'kneeF', 'ankleN', 'ankleF'];
    floor.x0 = -1e7; floor.x1 = 1e7; m.stage.data = { ...m.stage.data, blast: { l: -1e7, r: 1e7, t: -1e7, b: 1e7 } }; foe.out = true; foe.state = ST.KO;
    let s = seed, dir = 0, left = 0, old = null, serial = -1, since = 9; const rnd = () => ((s = Math.imul(s, 1103515245) + 12345 >>> 0) / 4294967296);
    for (let t = 0; t < ticks; t++) {
      if (left-- <= 0) { const r = rnd(); dir = r < 0.25 ? 0 : r < 0.62 ? 1 : -1; left = 3 + Math.floor(rnd() * 24); }
      const face = a.face, bits = dir > 0 ? IN.RIGHT : dir < 0 ? IN.LEFT : 0; m.step([rnd() < 0.03 ? bits | IN.JUMP : rnd() < 0.02 ? bits | IN.DOWN : bits, 0]); a.update(animInputFromFighter(m, f, i));
      if (a.serial !== serial) { serial = a.serial; since = 0; } else since++;
      const now = names.map(n => { const q = point(a.rig, n, a.body); return { x: q.x * a.face, y: q.y }; });
      if (old && a.face !== face) for (const list of [old, ...past.map(q => q.way)]) for (const j of [4, 6]) [list[j], list[j + 1]] = [list[j + 1], list[j]];
      if (old) { past.push({ way: now.map((q, j) => dist(q, old[j])), answer: since < 3 && ['jumpStart', 'airJump'].includes(a.sel.name), clip: a.sel.name }); if (past.length > 3) past.shift(); } old = now;
      if (past.length === 3 && !past[1].answer) names.forEach((n, j) => { const way = past[1].way[j]; assert.ok(way - 1.5 * Math.max(past[0].way[j], past[2].way[j]) < 22, `${c}, ${weapon}, tick ${t - 1}, ${past[1].clip}: ${n} moves ${way.toFixed(0)} wu`); });
    }
  }
});

test('landing in the middle of a move beyond the edge takes a step, although the clip goes on', () => {
  // A side signature on the spot in the air, as a spot dodge allows it: far foot on the platform, near foot in front of it.
  for (const c of ['veyra', 'sorrel', 'brannoc']) for (const edge of [16, 30, 44]) {
    const p = new Puppet({ floor: [-edge, 1000] }), a = new Animator({ charId: c }); for (let t = 0; t < 30; t++) a.update(p.step({}));
    Object.assign(p.i, { grounded: false, y: -30, vy: 0 }); p.enter(ST.ATTACK); let old = null, stepped = false;
    for (let t = 0; t < 40; t++) {
      Object.assign(p.i, { slot: 'ssig', move: 'x.ssig', mlen: [20, 8, 30], mt: 2 + t / 60, hitstop: 0 }); const was = p.i.grounded; p.i.y = Math.min(0, p.i.y + 4); p.i.grounded = p.i.y === 0; p.i.vy = p.i.grounded ? 0 : 4; p.i.tick++;
      a.update(p.i); const now = a.feet.list.map(f => f.x); stepped ||= p.i.grounded && a.feet.list.some(f => f.mode === 2); if (old && t > 2) now.forEach((x, s) => assert.ok(Math.abs(x - old[s]) < 16, `${c}, ${edge} wu from the edge, ${was ? 'standing' : 'landing'}: a foot moves ${Math.abs(x - old[s]).toFixed(0)} wu`)); old = now;
    }
    if (edge === 16) assert.ok(stepped, `${c} takes no step`);
  }
});

test('who lands with a foot beyond the edge steps onto the platform, and a seam between platforms is no edge', () => {
  for (const c of ['brannoc', 'sorrel', 'oriane']) for (const edge of [4, 8, 14, 20]) for (const side of [1, -1]) {
    const p = new Puppet({ floor: side > 0 ? [-1000, edge] : [-edge, 1000] }), a = new Animator({ charId: c }); let old = null;
    for (let t = 0; t < 80; t++) { a.update(p.step({ jump: t === 10 })); const now = a.feet.list.map(f => f.x); if (old && t > 30) now.forEach((x, s) => assert.ok(Math.abs(x - old[s]) < 18, `${c}, ${edge} wu from the edge, tick ${t}: foot moves ${Math.abs(x - old[s]).toFixed(0)} wu`)); old = now; }
  }
  const m = new Match({ seed: 1, stageId: 'observatory', mode: 'training', countdown: false, stocks: 0, weapons: false, gadgets: false, slots: [0, 1].map(team => ({ charId: 'veyra', control: 'dummy', team })) }), [f] = m.fighters, [floor] = m.stage.platforms;
  for (let k = 0; k < 30; k++) m.step([0, 0]);
  m.stage.platforms.push({ ...floor, x0: floor.x1, x1: floor.x1 + 300 }, { ...floor, x0: floor.x1 + 300, x1: floor.x1 + 400, y: floor.y + 40 });
  const i = animInputFromFighter(m, f, makeAnimInput()); assert.equal(i.gx1, floor.x1 + 300, 'the one beside it belongs to the ground, the lower one does not');
});

test('knees and elbows do not flip where a limb is folded up', () => {
  // The swinging foot of a run passes the hip joint, and in a dodge with the bow the string comes to the shoulder of the hand that holds it.
  for (const c of ['brannoc', 'sorrel', 'maelis', 'veyra', 'tavi', 'oriane']) { const [pop, where] = worstPop(c, 'unarmed', () => ({ dir: 1 }), 200, 60); assert.ok(pop < 12, `${c} running: ${where} jumps ${pop.toFixed(0)} wu`); }
  for (const c of ['sorrel', 'oriane']) for (const way of [1, -1]) { const [pop, where] = worstPop(c, 'bow', t => (t === 3 ? { dodge: [way, 0] } : {}), 40); assert.ok(pop < 22, `${c}, dodge with the bow: ${where} jumps ${pop.toFixed(0)} wu`); }
});

test('the hitboxes of a scythe move on the ground are lifted with its crescent', () => {
  const { points } = poseAt({ charId: 'maelis', weapon: 'scythe', clip: 'ssig', t: 1.053 }); assert.ok(points.link.y < -15, `crescent at ${points.link.y.toFixed(0)}`);
});

test('turning around mirrors the shown pose before it blends', () => {
  const p = setPose(makePose(), { aN: 30, w: -40, spine: 8, twist: -0.4, lNx: -14, headTurn: 0.2 }); mirrorPose(p);
  near(p.v[CH.aN], 150, 0); near(p.v[CH.w], 220, 0); near(p.v[CH.spine], -8, 0); near(p.v[CH.twist], 0.4, 0); near(p.v[CH.lNx], 14, 0); near(p.v[CH.headTurn], 0.2, 0);
  let handX = NaN;
  play(t => ({ dir: t < 20 ? 1 : -1, walk: true }), 26, (a, t) => { const q = point(a.rig, 'handN'), x = q.x * a.face; if (t === 20) near(x, handX, 14, 'the near hand starts the turn where it was'); handX = x; });
});

test('hitstop freezes the pose and shakes only the victim', () => {
  const seen = [];
  play(t => (t === 4 ? { hit: [-10, -4, 8] } : {}), 14, (a, t) => { if (t >= 4 && t < 12) seen.push([a.rig.b.head.x, a.shakeX]); });
  assert.equal(new Set(seen.map(s => s[0])).size, 1, 'one frozen pose'); assert.ok(new Set(seen.map(s => Math.sign(s[1]))).size === 2, 'alternating shake');
});

test('a tumble spins and comes out upright', () => {
  let most = 0;
  const a = play(t => (t === 2 ? { hit: [-18, -20, 10] } : {}), 110, x => { most = Math.max(most, Math.abs(x.spin)); });
  assert.ok(most > 200, `spun ${most} degrees`); assert.equal(a.spin, 0); near(wrapDeg(a.cur.v[CH.spin]), 0, 1e-6);
});

test('a spin that ends at 360 degrees is not played back between two ticks', () => {
  const p = new Puppet({ weapon: 'blade' }), a = new Animator({ charId: 'mannequin' });
  for (let t = 0; t < 60; t++) {
    a.update(p.step(t === 5 ? { attack: { slot: 'flip', lens: [8, 3, 18] } } : {}));
    for (const c of ['spin', 'w', 'aN', 'aF']) assert.ok(Math.abs(a.cur.v[CH[c]] - a.prev.v[CH[c]]) <= 180, `${c} turns by ${a.cur.v[CH[c]] - a.prev.v[CH[c]]} in tick ${t}`);
    if (t > 34) near(wrapDeg((a.cur.v[CH.spin] + a.prev.v[CH.spin]) / 2), 0, 3, `upright at tick ${t}`);
  }
});

test('the linter finds what it should and the examples are clean', async () => {
  const { lintClip } = await import('../src/anim/lint.js');
  for (const [w, n] of [['blade', 'slash'], ['unarmed', 'kick'], ['blade', 'flip']]) assert.deepEqual(lintClip('mannequin', w, n), [], n);
  for (const n of ['idle', 'land', 'skid', 'pickup', 'throw', 'dodgeSpot', 'victory']) assert.deepEqual(lintClip(null, 'unarmed', n), [], n);
});

// ── Follow-up ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('footsteps are cued once per contact, attacks raise their cues and leave a trail', () => {
  const steps = [];
  play(() => ({ dir: 1 }), 120, (a, t) => { for (const c of a.cues) if (c.cue === 'footstep') steps.push([t, c.foot]); });
  for (let i = 3; i < steps.length; i++) assert.notEqual(steps[i][1], steps[i - 1][1], 'feet take turns');
  assert.ok(steps.length >= 8 && steps.length <= 14, `${steps.length} steps in two seconds`);
  const p = new Puppet({ weapon: 'blade' }), a = new Animator({ charId: 'mannequin' }); let sfx = 0, longest = 0;
  for (let t = 0; t < 60; t++) { a.update(p.step(t === 10 ? { attack: { slot: 'slash', lens: [8, 3, 18] } } : {})); sfx += a.cues.filter(c => c.cue === 'sfx').length; longest = Math.max(longest, a.trails[0].n); if (t === 8) assert.equal(a.trails[0].n, 0); }
  assert.equal(sfx, 1); assert.ok(longest >= 8, `${longest} trail samples`); assert.equal(a.trails[0].n, 0, 'the trail dies out');
});

test('chains keep their length, settle, and survive teleports', () => {
  const c = new Chain({ bone: 'head', n: 6, len: 8, angle: 170, stiff: 0.05 });
  for (let t = 0; t < 300; t++) {
    const x = t < 100 ? t * 18 : t === 150 ? 5000 : t > 150 ? 5000 : 1800; c.update(x, t === 40 ? -80 : 0, 0, t < 60 ? 1 : -1, 1, 0.2, t);
    for (let i = 1; i <= c.n; i++) { near(Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1]), 8, 1e-6); assert.ok(Math.hypot(c.x[i] - x, c.y[i]) < 130, 'stays near its root'); }
  }
  assert.ok(Math.hypot(c.x[6] - c.px[6], c.y[6] - c.py[6]) < 0.6, 'calm at the end');
});

test('a running match can be translated', () => {
  const f = createFighter(0, { charId: 'sorrel', color: 0, team: 0, control: 'bot', weapon: 'blade' }), foe = createFighter(1, { charId: 'veyra', color: 0, team: 1, control: 'bot' });
  Object.assign(f, { x: 10, y: -5, grounded: true, ground: 0, state: ST.ATTACK, move: { id: 'blade.nlight', slot: 'nlight', weapon: 'blade', phase: 1, pt: 2, len: [8, 4, 18], charge: 30, charging: false } }); foe.x = 200;
  const m = { tick: 7, wind: 0.1, fighters: [f, foe], stage: { platforms: [{ x0: -300, x1: 300, y: 0, px0: -302, py: -1.5, surface: 'wood' }] } }, i = animInputFromFighter(m, f, makeAnimInput());
  assert.equal(i.mt, 1.5); assert.deepEqual(i.mlen, [8, 4, 18]); assert.equal(i.charge, 0.5); assert.equal(i.gx1, 300); assert.equal(i.gdx, 2); assert.equal(i.gdy, 1.5); assert.equal(i.surface, 'wood'); assert.equal(i.lookX, 200);
  const a = new Animator({ charId: 'sorrel' }); a.update(i); assert.ok(Number.isFinite(a.rig.b.head.x));
});

test('the guides name everything that exists', async () => {
  const guide = readFileSync(new URL('../docs/ANIMATION_GUIDE.md', import.meta.url), 'utf8'), skin = readFileSync(new URL('../docs/SKIN_GUIDE.md', import.meta.url), 'utf8'), table = guide.slice(guide.indexOf('## 3. Channels'), guide.indexOf('## 4. Clip format'));
  const { SCENES } = await import('../dev/scenes.js'), { REQUIRED_CLIPS } = await import('../src/anim/library.js'), { FACES, HANDS, REST } = await import('../src/anim/channels.js');
  const missing = (text, names) => names.filter(n => !new RegExp(`(^|[^A-Za-z])${n}([^A-Za-z]|$)`, 'm').test(text));
  assert.deepEqual(missing(table, [...CHANNEL_NAMES, 'face', 'handN', 'handF', ...FACES, ...HANDS]), []);
  assert.deepEqual(missing(guide.slice(guide.indexOf('## 6. Easing'), guide.indexOf('## 7.')), [...EASE_NAMES]), []);
  assert.deepEqual(missing(guide, Object.keys(SCENES).filter(n => n !== 'walk').map(n => `@${n}`)), []);
  assert.deepEqual(missing(guide.slice(guide.indexOf('## 15.')), REQUIRED_CLIPS), []);
  // Rest values as printed in the table.
  for (const line of table.split('\n').filter(l => /^\| `/.test(l))) { const [, names, , rest] = line.split('|'), list = [...names.matchAll(/`(\w+)`/g)].map(m => m[1]), values = rest.trim().split(',').map(Number); if (values.length === list.length && values.every(Number.isFinite)) list.forEach((n, i) => assert.equal(REST.v[CH[n]], values[i], `rest value of ${n}`)); }
  assert.deepEqual(missing(skin, ['limb', 'trunk', 'strand', 'cloth', 'blob', 'part', 'eyes', 'smooth', 'poly', 'ellipse', 'taper', 'stroke', 'svg', 'swing', 'wrap', 'turn', 'alpha', 'light', 'inkless', 'when', 'lining', 'inside', 'shine', 'marks', 'panels', 'seams', 'layers', 'yaw', 'stiffTip', ...DEFAULT_ORDER_NAMES]), []);
});
const DEFAULT_ORDER_NAMES = ['back', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'armFront', 'head', 'weapon', 'armN', 'front'];

test('src/anim has no DOM in it', () => {
  const dir = new URL('../src/anim/', import.meta.url), files = [...readdirSync(dir).filter(n => n.endsWith('.js')), ...readdirSync(new URL('clips/', dir)).map(n => `clips/${n}`)];
  for (const n of files) { const code = readFileSync(new URL(n, dir), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.doesNotMatch(code, /\b(document|window|canvas|getContext|Path2D|requestAnimationFrame)\b/i, n); assert.doesNotMatch(code, /from '\.\.\/(\.\.\/)?render/, `${n} must not import from render`); }
});

test('updating a fighter costs well under a quarter of a millisecond', () => {
  const p = new Puppet({ weapon: 'blade' }), a = new Animator({ charId: 'mannequin', chains: Array.from({ length: 6 }, () => ({ bone: 'head', n: 6, len: 6 })) }); let t0 = 0;
  for (let k = 0; k < 9000; k++) { if (k === 3000) t0 = performance.now(); const c = k % 200; a.update(p.step({ dir: c < 120 ? 1 : c < 160 ? -1 : 0, jump: k % 170 === 60, attack: k % 190 === 150 ? { slot: 'slash', lens: [8, 3, 18], motion: 6 } : undefined })); }
  const ms = (performance.now() - t0) / 6000; assert.ok(ms < 0.25, `${ms.toFixed(3)} ms per update`); out.x = ms;
});
