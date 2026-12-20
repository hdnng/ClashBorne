// Animation audit: plays every clip and every move of every fighter in the real simulation, looks at the bones, and writes ANIMATION_AUDIT.md.
// Usage: node tools/anim-audit.mjs [--only clips,moves,hits,feet,cycle,pops] [--chars sorrel,tavi] [--seeds 101,40001] [--jobs 3] [--out ANIMATION_AUDIT.md] [--no-report] [--json raw.json]
//   --seeds   first seeds of the sets of matches for the joint pops, 12 matches each
// Exit code 1 when a check fails.
//
// It measures bones, not intentions: positions come from the solved rig after every layer, in a real Match with the buttons a player would press. The
// only thing that is switched off is the change from walking to running, so that a walk can last longer than 16 ticks.
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireSlot } from './lib/slots.mjs';
import { ROOT } from './lib/serve.mjs';
import { Animator } from '../src/anim/animator.js';
import { CH } from '../src/anim/channels.js';
import { wrapDeg } from '../src/anim/ease.js';
import { animInputFromFighter, makeAnimInput } from '../src/anim/input.js';
import { REQUIRED_CLIPS, clipProblems, findClip, getClip } from '../src/anim/library.js';
import { createBot } from '../src/ai/index.js';
import { CHARACTER_IDS, getCharacter } from '../src/data/characters.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { T } from '../src/data/tuning.js';
import { AIR_SLOTS, IN, SIG_SLOTS, SLOTS, ST, WEAPON_GEO } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';
import { Match } from '../src/sim/match.js';
import { getMove, hitShapes, moveIdFor } from '../src/sim/moves.js';
import { phaseTime } from '../src/sim/state.js';
import { rigPoint } from '../src/anim/rig.js';

/** What counts as a failure. Every number is explained in the section of the report that uses it. */
const LIMIT = {
  drift: 2,           // wu per tick that a planted foot may move over the ground (client's number)
  anticipation: 5,    // mean distance (wu) of the body points between stance and wind-up, wind-up and strike, strike and follow-through
  strike: 9, follow: 5,
  overlap: 2,         // wu between a live hitbox and the drawn part that is supposed to deal it. Above 0 it is named in the report, see ruling 10
  bob: 2,             // wu of vertical hip travel in a run (brief)
  swing: 15,          // wu that each hand has to travel against the legs when it holds nothing
  half: 0.06,         // share of a cycle by which the two legs may miss the half-cycle offset
  pop: 22,            // wu by which a joint may jump within one tick, beyond 1.5 times what it moves on the ticks around it. A head is 34 wu wide
  response: 60,       // the same for the first three ticks of an action that a button starts: the game has to answer at once, and blends within 2 to 3 ticks
};
/** A heel or ball of the foot this close to the ground (wu) stands on it. CLOSE: the same question asked less strictly, to see what TOUCH might hide. */
const TOUCH = 0.35, CLOSE = 0.75;
const { LEFT, RIGHT, UP, DOWN, JUMP, LIGHT, HEAVY } = IN;
const PRESS = { nlight: LIGHT, slight: LIGHT | RIGHT, dlight: LIGHT | DOWN, nsig: HEAVY, ssig: HEAVY | RIGHT, dsig: HEAVY | DOWN, nair: LIGHT, sair: LIGHT | RIGHT, dair: LIGHT | DOWN, recovery: HEAVY | UP, gpound: HEAVY | DOWN };
const BODY_POINTS = ['head', 'chest', 'hips', 'handN', 'handF', 'kneeN', 'kneeF', 'ankleN', 'ankleF'];
const FAR = 1e7;
const mirrored = bits => (bits & LEFT ? (bits & ~LEFT) | RIGHT : bits & RIGHT ? (bits & ~RIGHT) | LEFT : bits);
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const loadoutsOf = charId => ['unarmed', ...getCharacter(charId).weapons];

// ----------------------------------------------------------------------------------------------------------------- the test bench

/** One fighter with its animator in a real match. The floor has no end unless a stage is asked for. */
class Bench {
  constructor({ charId, weapon = 'unarmed', stage = null, foe = null, x = 0, face = 1, seed = 3 }) {
    const other = foe ?? { charId: 'veyra', x: 5000, damage: 0 };
    this.m = new Match({
      seed, stageId: stage ?? 'observatory', mode: 'training', countdown: false, stocks: 0, timeLimit: 0, weapons: false, gadgets: false,
      slots: [{ charId, weapon, control: 'dummy', team: 0 }, { charId: other.charId, weapon: 'unarmed', control: 'dummy', team: 1 }],
    });
    const { m } = this, [floor] = m.stage.platforms;
    if (!stage) { floor.x0 = -FAR; floor.x1 = FAR; m.stage.data = { ...m.stage.data, blast: { l: -FAR, r: FAR, t: -FAR, b: FAR } }; }
    [this.f, this.foe] = m.fighters;
    Object.assign(this.f, { x, px: x, face });
    if (foe) Object.assign(this.foe, { x: other.x, px: other.x, face: -face, damage: other.damage ?? 0 }); else { this.foe.out = true; this.foe.state = ST.KO; }
    this.anim = new Animator({ charId }); this.i = makeAnimInput();
    this.events = [];
  }

  step(bits = 0) {
    this.m.step([bits, 0]); this.events = this.m.events;
    this.anim.update(animInputFromFighter(this.m, this.f, this.i));
    return this;
  }
  rest(n) { for (let k = 0; k < n; k++) this.step(); return this; }
  /** Into the air, without a jump. */
  lift(height) { Object.assign(this.f, { y: this.f.y - height, py: this.f.y - height, vy: 0, grounded: false, ground: -1, state: ST.AIR, stateT: 0 }); return this; }
  point(name) { return rigPoint(this.anim.rig, this.anim.body, name, { x: 0, y: 0 }); }
  points(names) { return Object.fromEntries(names.map(n => [n, this.point(n)])); }
}

/** Run with other stats or tuning, and put everything back. */
function withStats(charId, stats, run) {
  const own = getCharacter(charId).stats, keep = { ...own };
  Object.assign(own, stats);
  try { return run(); } finally { Object.assign(own, keep); }
}
function walking(run) { const keep = T.move.walkToRun; T.move.walkToRun = Infinity; try { return run(); } finally { T.move.walkToRun = keep; } }

// ------------------------------------------------------------------------------------------------------------------------ 1 clips

/** Clips that must belong to the character alone, because the client asked for unique ones. */
const PERSONAL = ['taunt', 'victory'];

function auditClips(charId) {
  const rows = [], bad = [];
  for (const weapon of loadoutsOf(charId)) {
    const from = {};
    for (const name of [...REQUIRED_CLIPS, ...SLOTS]) {
      const clip = getClip(charId, weapon, name), at = findClip(charId, weapon, name);
      from[name] = clip && at ? at[0] : '';
      if (!clip) bad.push(`${charId} with ${weapon}: ${name} is missing`);
      else if (PERSONAL.includes(name) && at[0] !== charId) bad.push(`${charId} with ${weapon}: ${name} is not its own but comes from ${at.join('/')}`);
      else if (weapon !== 'unarmed' && SIG_SLOTS.includes(name) && at[0] !== charId) bad.push(`${charId} with ${weapon}: the signature ${name} comes from ${at.join('/')}`);
      if (SLOTS.includes(name) && !getMove(moveIdFor(charId, weapon, name))) bad.push(`${charId} with ${weapon}: no frame data for ${name}`);
    }
    rows.push({ weapon, from });
  }
  return { rows, bad };
}

// ------------------------------------------------------------------------------------------------------------- 2 and 3 moves, hits

/** The formula of DESIGN section 5, written down a second time on purpose. */
const expected = (move, dex, hit) => [Math.max(3, Math.round(move.startup * (1 - 0.012 * (dex - 5.5)))), move.active, Math.max(4, Math.round((hit ? move.recoveryHit : move.recovery) * (1 - 0.028 * (dex - 5.5))))];

/** Which drawn part deals a hit. */
const PART_POINTS = { weapon: ['weaponBase', 'weaponTip'], handN: ['handN', 'weaponTip'], handF: ['handF', 'weaponTip2'], footN: ['heelN', 'toeN'], footF: ['heelF', 'toeF'], head: ['head', 'head'], body: ['hips', 'neck'] };
const partsOf = src => ({ chain: ['weapon', 'shaft'], hands: ['handN', 'handF'], feet: ['footN', 'footF'] })[src] ?? [src];

/** Drawn part as a capsule in fighter space. */
function drawn(bench, part, weapon) {
  const p = n => bench.point(n), body = bench.anim.body;
  if (part === 'shaft') { const a = p('weapon'), b = p('link'); return [a.x, a.y, b.x, b.y, 4]; }
  const [from, to] = PART_POINTS[part], a = p(from), b = part.startsWith('hand') && weapon !== 'fists' ? a : p(to);
  const r = part === 'weapon' ? WEAPON_GEO[weapon].r : part.startsWith('hand') ? (weapon === 'fists' ? WEAPON_GEO.fists.r : body.hand) : part.startsWith('foot') ? body.ankle : part === 'head' ? body.headR : 14;
  return [a.x, a.y, b.x, b.y, r];
}

const onSegment = (px, py, [x0, y0, x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l)) : 0; return Math.hypot(px - x0 - dx * k, py - y0 - dy * k); };
const crosses = (a, b) => { const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), A = [a[0], a[1]], B = [a[2], a[3]], C = [b[0], b[1]], D = [b[2], b[3]]; return side(A, B, C) !== side(A, B, D) && side(C, D, A) !== side(C, D, B); };
/** Space between two capsules. Negative when they overlap. */
const gapOf = (a, b) => (crosses(a, b) ? 0 : Math.min(onSegment(a[0], a[1], b), onSegment(a[2], a[3], b), onSegment(b[0], b[1], a), onSegment(b[2], b[3], a))) - a[4] - b[4];

/**
 * Perform a move with real buttons and write down every tick of it.
 * @param {{ charId: string, weapon: string, slot: string, dex?: number, face?: 1|-1, charge?: boolean, foe?: Object }} o
 */
function perform({ charId, weapon, slot, dex, face = 1, charge = false, foe = null }) {
  return withStats(charId, dex ? { dex } : {}, () => {
    const b = new Bench({ charId, weapon, face, foe: foe && { ...foe, x: foe.x * face } }), { f, anim } = b, move = getMove(moveIdFor(charId, weapon, slot)), bits = face > 0 ? PRESS[slot] : mirrored(PRESS[slot]);
    b.rest(40);
    if (move.air) { b.lift(slot === 'gpound' ? 300 : 60000); b.rest(3); }
    const names = [...BODY_POINTS, 'weaponTip', 'weaponTip2', 'toeN', 'toeF'], stance = b.points(names), ticks = [];
    let hit = false;
    for (let k = 0, started = false; k < 320; k++) {
      const hold = charge && f.move?.phase === 0 && (k < 2 || f.move.charge < T.combat.chargeTicks);
      b.step(k === 0 || hold ? bits : 0);
      if (b.events.some(e => e.type === EV.HIT && e.attacker === 0 && e.source === 'move')) hit = true;
      const mv = f.move;
      if (started && !mv) break;
      if (!mv) throw new Error(`${charId} ${weapon} ${slot}: the button did not start the move`);
      if (mv.id !== move.id) throw new Error(`${slot} started ${mv.id} instead of ${move.id}`);
      started = true;
      const { clip, name } = anim.sel, own = clip?.kind === 'attack' && name === slot;
      const live = (mv.phase === 1 ? move.hits : mv.phase === 2 && f.grounded ? move.landHits : []).filter(h => mv.pt >= h.from && mv.pt < h.to);
      const gaps = live.filter(h => h.src !== 'manual').map(h => {
        const shapes = hitShapes(h, mv.pt - h.from), parts = partsOf(h.src).map(p => drawn(b, p, weapon));
        return Math.min(...parts.flatMap(p => shapes.map(s => gapOf(p, s))));
      });
      let outside = -Infinity;
      if (live.some(h => h.src === 'weapon' || h.src === 'chain')) { const tip = b.point('weaponTip'), all = live.flatMap(h => hitShapes(h, mv.pt - h.from)); outside = Math.min(...all.map(s => onSegment(tip.x, tip.y, s) - s[4])); }
      ticks.push({
        phase: mv.phase, pt: mv.pt, t: phaseTime(mv), shown: own ? anim.time : NaN, frozen: f.hitstop > 0, charging: mv.charging, len: [...mv.len], live: live.length, gaps, outside,
        x: f.x, y: f.y, pts: b.points(names), swing: b.events.some(e => e.type === EV.SWING && e.id === 0),
      });
    }
    return { move, stance, ticks, hit, stillAttack: anim.sel.clip?.kind === 'attack' && anim.sel.name === slot };
  });
}

const POSE = [...BODY_POINTS, 'weaponTip'];
const apart = (a, b) => POSE.reduce((s, n) => s + Math.hypot(a[n].x - b[n].x, a[n].y - b[n].y), 0) / POSE.length;
/** A run in which the move connects, if any distance will do. */
function connecting(o) {
  const air = AIR_SLOTS.includes(o.slot);
  if (air) return null; // the victim would have to fall along; the recovery after a hit uses the same code as on the ground
  for (const x of [50, 80, 110, 140, 30, 170, 210]) { const r = perform({ ...o, foe: { charId: 'veyra', x } }); if (r.hit) return r; }
  return null;
}

/** Does the animation start, strike and end on the very ticks of the frame data? @returns {string} what is wrong, or '' */
function timing(run, dex, hit = false) {
  const { move, ticks } = run, [s, a, r] = expected(move, dex, hit), live = ticks.filter(t => !t.frozen && !t.charging), count = p => live.filter(t => t.phase === p).length, got = [count(0), count(1), count(2) + 1];
  if (run.stillAttack) return 'the attack clip is still playing when the fighter is free';
  if (got[0] !== s) return `startup takes ${got[0]} ticks, the frame data say ${s}`;
  if (move.slot !== 'gpound' && got[1] !== a) return `active takes ${got[1]} ticks, the frame data say ${a}`;
  // A hit that comes when the recovery has begun (a late blow) shortens what is left in proportion: the total may then lie in between.
  if (got[2] !== r && !(hit && got[2] > r)) return `recovery takes ${got[2]} ticks, the frame data say ${r}`;
  let last = -1;
  for (const [k, t] of ticks.entries()) {
    if (Number.isNaN(t.shown)) return `tick ${k} shows another clip`;
    if (t.frozen) { last = Math.max(last, t.shown); continue; }
    if (Math.abs(t.shown - t.t) > 1e-9) return `tick ${k} shows phase time ${t.shown.toFixed(2)} instead of ${t.t.toFixed(2)}`;
    if (Math.floor(t.shown + 1e-9) !== t.phase) return `tick ${k} shows phase ${Math.floor(t.shown)} while ${t.phase} runs`;
    if (t.shown < last - 1e-9) return `the clip runs backwards at tick ${k}`;
    if (t.swing && t.shown !== 1) return `the first active tick shows ${t.shown.toFixed(2)} instead of 1`;
    last = t.shown;
  }
  return '';
}

const SOURCE_POINTS = { weapon: ['weaponTip'], chain: ['weaponTip'], handN: ['handN', 'weaponTip'], handF: ['handF', 'weaponTip2'], hands: ['handN', 'handF'], footN: ['toeN'], footF: ['toeF'], feet: ['toeN', 'toeF'], head: ['head'], body: ['hips', 'chest'] };

function auditMoves(charId) {
  const out = [];
  for (const weapon of loadoutsOf(charId)) for (const slot of SLOTS) {
    const move = getMove(moveIdFor(charId, weapon, slot)), clip = getClip(charId, weapon, slot), own = getCharacter(charId).stats.dex, bad = [], o = { charId, weapon, slot };
    if (!move || !clip || clip.kind !== 'attack') { out.push({ id: `${charId} ${weapon}.${slot}`, bad: ['no move or no attack clip'] }); continue; }
    // The clip covers the whole axis.
    const times = clip.tracks.flatMap(k => Array.from(k.t)), keyed = p => clip.tracks.some(k => Array.from(k.t).some(t => t > p && t < p + 1) || (Array.from(k.t).includes(p + 1)));
    if (Math.min(...times) > 0 || Math.max(...times) < 3) bad.push(`keys only from ${Math.min(...times)} to ${Math.max(...times)}`);
    for (const p of [0, 1, 2]) if (!keyed(p)) bad.push(`no key in phase ${p}`);
    // Timing: three DEX values and the own one, both sides, charged, and after a hit.
    const right = perform(o), left = perform({ ...o, face: -1 });
    const runs = [[right, own, '', false], [left, own, 'facing left', false], ...[3, 5, 8].filter(d => d !== own).map(dex => [perform({ ...o, dex }), dex, `DEX ${dex}`, false])];
    if (move.chargeAt !== undefined) runs.push([perform({ ...o, charge: true }), own, 'charged', false], [perform({ ...o, charge: true, face: -1 }), own, 'charged, facing left', false]);
    const landed = connecting(o);
    if (landed) runs.push([landed, own, 'on hit', true]);
    for (const [run, dex, what, hit] of runs) { const wrong = timing(run, dex, hit); if (wrong) bad.push(`${what ? `${what}: ` : ''}${wrong}`); }
    const charged = runs.find(r => r[2] === 'charged')?.[0];
    if (charged) { const held = charged.ticks.filter(t => t.charging).length; if (held < T.combat.chargeTicks - 1) bad.push(`full charge holds only ${held} ticks`); }

    // Three different poses.
    const { ticks, stance } = right, of = p => ticks.filter(t => t.phase === p), far = (list, from) => list.reduce((best, t) => { const d = apart(t.pts, from); return d > best.d ? { d, t } : best; }, { d: -1, t: list[0] });
    const A = far(of(0), stance), S = far(of(1), A.t.pts), end = of(2), F = far(end.slice(0, Math.max(2, Math.ceil(end.length * 0.6))), S.t.pts);
    if (A.d < LIMIT.anticipation) bad.push(`wind-up only ${r1(A.d)} wu away from the stance`);
    if (S.d < LIMIT.strike) bad.push(`strike only ${r1(S.d)} wu away from the wind-up`);
    if (F.d < LIMIT.follow) bad.push(`follow-through only ${r1(F.d)} wu away from the strike`);

    // The striking part is fastest around the active phase.
    const srcs = [...new Set(move.hits.map(h => h.src).filter(s => s !== 'manual'))], points = [...new Set(srcs.flatMap(s => SOURCE_POINTS[s]))];
    let peak = null;
    if (points.length) {
      const speed = ticks.map((t, k) => (k ? Math.max(...points.map(p => Math.hypot(t.pts[p].x - ticks[k - 1].pts[p].x, t.pts[p].y - ticks[k - 1].pts[p].y))) : 0));
      const first = ticks.findIndex(t => t.phase === 1), last = ticks.findLastIndex(t => t.phase === 1 || t.live), top = Math.max(...speed), at = speed.indexOf(top), strike = Math.max(...speed.slice(Math.max(0, first - 3), last + 3));
      peak = { speed: r1(strike), at: speed.indexOf(strike) - first, last: last - first };
      if (strike < top * 0.9) bad.push(`${srcs.join(', ')} moves ${r1(top)} wu per tick ${at < first ? `${first - at} ticks before` : `${at - last} ticks after`} the active phase, but only ${r1(strike)} in the strike`);
    }

    // Hitboxes lie on the part that deals the blow.
    const live = [...right.ticks.map(t => ['', t]), ...left.ticks.map(t => ['facing left, ', t])].filter(([, t]) => t.live);
    const worst = Math.max(-Infinity, ...live.flatMap(([, t]) => t.gaps)), outside = Math.max(-Infinity, ...right.ticks.map(t => t.outside));
    for (const [side, t] of live) if (t.gaps.some(g => g > LIMIT.overlap)) { bad.push(`${side}phase ${t.phase} tick ${t.pt}: the hitbox is ${r1(Math.max(...t.gaps))} wu away from the part that deals it`); break; }
    const manual = move.hits.filter(h => h.src === 'manual').length + move.landHits.filter(h => h.src === 'manual').length;
    out.push({
      id: `${charId} ${weapon}.${slot}`, name: move.name, lens: expected(move, own, false), poses: [r1(A.d), r1(S.d), r1(F.d)], peak, gap: Number.isFinite(worst) ? r1(worst) : null, outside: Number.isFinite(outside) ? r1(outside) : null,
      manual, hits: move.hits.length + move.landHits.length, arrows: move.projectiles.length, landed: !!landed, bad,
    });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------------------------- 4 feet

/** What carries the weight. The toes are soft: they bend, and their tips dip a little into the floor while the foot pushes off. */
const SOLE = ['heel', 'ball'];
/** World positions of the soles, above (-) or below (+) the surface the fighter stands on. */
const soles = b => ['N', 'F'].map(s => Object.fromEntries([...SOLE, 'toe', 'ankle'].map(n => { const p = b.point(`${n}${s}`); return [n, { x: b.anim.x + p.x * b.anim.face, y: p.y }]; })));

/**
 * Watches the feet of a bench from tick to tick. A foot that stands on the ground must keep at least one of the points it stands on in place: the heel
 * while the toes come down, the ball while the heel comes up. A foot that is still on its way down (above the ground at the beginning of the tick and
 * in the air before that) does not stand yet, even when the last bit of the way is shorter than TOUCH.
 */
class FootWatch {
  constructor(bench) { this.b = bench; this.restart(); this.max = 0; this.near = 0; this.planted = 0; this.low = 0; this.toe = 0; this.when = null; }
  restart() { this.was = soles(this.b); this.older = this.was; this.face = this.b.anim.face; this.grounded = this.b.f.grounded; }
  step() {
    const { b } = this, now = soles(b), turned = b.anim.face !== this.face, flip = list => (turned ? [list[1], list[0]] : list), was = flip(this.was), older = flip(this.older), ride = b.i.gdx, ok = b.f.grounded && this.grounded;
    const drift = (s, limit) => {
      const touches = (foot, n) => foot[n].y >= -limit, stood = n => touches(was[s], n) && (was[s][n].y >= -0.05 || SOLE.some(q => touches(older[s], q)));
      // A turn mirrors the foot around the ankle: heel and ball change places, and only the ankle can stay.
      const list = turned ? (SOLE.some(n => touches(now[s], n)) && SOLE.some(stood) ? ['ankle'] : []) : SOLE.filter(n => touches(now[s], n) && stood(n));
      return list.length ? Math.min(...list.map(n => Math.abs(now[s][n].x - was[s][n].x - ride))) : NaN;
    };
    for (let s = 0; ok && s < 2; s++) {
      const d = drift(s, TOUCH), wide = drift(s, CLOSE);
      if (!Number.isNaN(d)) { this.planted++; if (d > this.max) { this.max = d; this.when = { tick: b.m.tick, side: s ? 'far' : 'near', turned, state: b.f.state }; } }
      if (!Number.isNaN(wide)) this.near = Math.max(this.near, wide);
      this.low = Math.max(this.low, ...SOLE.map(n => now[s][n].y)); this.toe = Math.max(this.toe, now[s].toe.y);
    }
    this.older = this.was; this.was = now; this.face = b.anim.face; this.grounded = b.f.grounded;
    if (turned) this.older = [this.older[1], this.older[0]];
  }
}

/** Presses of a case, counted from the change. `sweep`: the change comes that many times, one tick later each time. */
const FEET = {
  walk: { walk: true, ticks: 170, from: 25, press: () => 1 },
  run: { ticks: 190, from: 55, press: () => 1 },
  start: { ticks: 50, from: 0, press: () => 1 },
  'walk, stop': { walk: true, sweep: 44, lead: 30, ticks: 36, press: t => (t < 0 ? 1 : 0) },
  'run, stop': { sweep: 30, lead: 45, ticks: 44, press: t => (t < 0 ? 1 : 0) },
  'walk, turn': { walk: true, sweep: 44, lead: 30, ticks: 46, press: t => (t < 0 ? 1 : -1) },
  'run, turn': { sweep: 30, lead: 45, ticks: 54, press: t => (t < 0 ? 1 : -1) },
  'walk, turn twice': { walk: true, sweep: 44, lead: 30, ticks: 50, press: t => (t < 0 || t >= 9 ? 1 : -1) },
};

function auditFeet(charId) {
  const own = getCharacter(charId).stats.spd, cases = {}, bad = [];
  const note = (name, w, where) => {
    const c = cases[name] ??= { max: 0, near: 0, low: 0, toe: 0, planted: 0, where: '' };
    c.planted += w.planted; c.low = Math.max(c.low, w.low); c.toe = Math.max(c.toe, w.toe); c.near = Math.max(c.near, w.near);
    if (w.max > c.max) { c.max = w.max; c.where = `${where}, tick ${w.when.tick}, ${w.when.side} foot${w.when.turned ? ', on the turn itself' : ''}`; }
  };
  for (const weapon of loadoutsOf(charId)) for (const face of [1, -1]) for (const [name, c] of Object.entries(FEET)) {
    for (const spd of name === 'walk' || name === 'run' ? [...new Set([3, own, 9])] : [own]) withStats(charId, { spd }, () => (c.walk ? walking : run => run())(() => {
      for (let k = 0; k < (c.sweep ?? 1); k++) {
        const b = new Bench({ charId, weapon, face }), lead = c.sweep ? c.lead + k : 0, w = new FootWatch(b.rest(30));
        for (let t = -lead; t < c.ticks; t++) {
          const dir = c.press(t) * face;
          b.step(dir > 0 ? RIGHT : dir < 0 ? LEFT : 0);
          if (t < (c.from ?? -2)) w.restart(); else w.step();
        }
        note(name, w, `${weapon}, SPD ${spd}, ${face > 0 ? 'right' : 'left'}${c.sweep ? `, change on tick ${lead}` : ''}`);
      }
    }));
  }
  // Riding: standing, walking and turning on the gantry (sideways) and on the lift (up and down).
  for (const id of ['gantry', 'lift']) for (const what of ['stand', 'walk']) walking(() => {
    const b = new Bench({ charId, stage: 'foundry' }), p = b.m.stage.platforms.find(q => q.id === id);
    b.m.stage.vars.gustAt = 1e9; b.m.stage.vars.gustDir = 0;
    b.step(); Object.assign(b.f, { x: (p.x0 + p.x1) / 2, y: p.y - 2, vx: 0, vy: 1, grounded: false, ground: -1, state: ST.AIR }); b.rest(40);
    const w = new FootWatch(b); let dir = 1, landed = b.f.grounded && b.m.stage.platforms[b.f.ground].id === id;
    if (!landed) bad.push(`could not put ${charId} on the ${id}`);
    for (let t = 0; t < 620; t++) { if (b.f.x > p.x1 - 45) dir = -1; else if (b.f.x < p.x0 + 45) dir = 1; b.step(what === 'stand' ? 0 : dir > 0 ? RIGHT : LEFT); w.step(); }
    note(`${what} on the ${id}`, w, id);
  });
  // Edges: standing anywhere near the end of a soft platform, the soles have to be on it.
  let hang = 0, hangAt = '', lift = 0;
  for (const weapon of loadoutsOf(charId)) for (const face of [1, -1]) for (const end of [-1, 1]) for (let d = 0; d <= 48; d += 4) {
    const b = new Bench({ charId, weapon, stage: 'sunspire', face }), p = b.m.stage.platforms[1], x = end < 0 ? p.x0 + d : p.x1 - d;
    Object.assign(b.f, { x, px: x, y: p.y, py: p.y, ground: 1, grounded: true }); b.f.face = face;
    b.rest(50);
    for (const foot of soles(b)) {
      const over = Math.max(...['heel', 'ball'].map(n => (end < 0 ? p.x0 - foot[n].x : foot[n].x - p.x1)));
      if (over > hang) { hang = over; hangAt = `${weapon}, ${face > 0 ? 'right' : 'left'}, ${d} wu from the ${end < 0 ? 'left' : 'right'} edge`; }
      lift = Math.max(lift, Math.min(...SOLE.map(n => Math.abs(foot[n].y))));
    }
  }
  for (const [name, c] of Object.entries(cases)) {
    if (c.max >= LIMIT.drift) bad.push(`${name}: a planted foot moves ${r2(c.max)} wu in one tick (${c.where})`);
    if (c.planted < 30) bad.push(`${name}: no foot ever stands on the ground`);
  }
  return { cases: Object.fromEntries(Object.entries(cases).map(([n, c]) => [n, { ...c, max: r2(c.max), near: r2(c.near), low: r2(c.low), toe: r2(c.toe) }])), hang: r1(hang), hangAt, lift: r2(lift), bad };
}

// ------------------------------------------------------------------------------------------------------------------------ 5 cycle

/** Correlation of two equally long lists. */
function together(a, b) {
  const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n; let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; }
  return ab / Math.sqrt(aa * bb || 1);
}

function auditCycle(charId) {
  const out = [];
  for (const gait of ['walk', 'run']) for (const weapon of loadoutsOf(charId)) (gait === 'walk' ? walking : run => run())(() => {
    const b = new Bench({ charId, weapon }), rows = [], bad = [], steps = []; let was = jointsOf(b.anim);
    for (let t = 0; t < 400; t++) {
      b.step(RIGHT);
      const now = jointsOf(b.anim); steps.push(Object.fromEntries(Object.keys(now).map(n => [n, Math.hypot(now[n].x - was[n].x, now[n].y - was[n].y)]))); was = now;
      if (t < 90) continue;
      const p = b.points(['hips', 'neck', 'head', 'handN', 'handF', 'shoulderN', 'shoulderF', 'ankleN', 'ankleF', 'kneeN', 'kneeF']), feet = soles(b);
      rows.push({ ...p, lean: Math.atan2(p.neck.x - p.hips.x, p.hips.y - p.neck.y) * 180 / Math.PI, down: feet.map(f => SOLE.some(n => f[n].y >= -TOUCH)) });
    }
    // A contact is a foot that comes down in front of the body. A toe that brushes the floor behind it while pushing off is not one.
    let jump = { d: 0, n: '' };
    for (let k = 91; k < steps.length - 1; k++) for (const n in steps[k]) { const d = steps[k][n] - 1.5 * Math.max(steps[k - 1][n], steps[k + 1][n]); if (d > jump.d) jump = { d: r1(d), n }; }
    if (jump.d > LIMIT.pop) bad.push(`${jump.n} jumps ${jump.d} wu in the middle of the cycle`);
    const ahead = (r, s) => r[s ? 'ankleF' : 'ankleN'].x - r.hips.x, comes = s => (r, k) => k > 0 && r.down[s] && !rows[k - 1].down[s];
    const contacts = [0, 1].map(s => rows.flatMap((r, k) => (comes(s)(r, k) && ahead(r, s) > 0 ? [k] : []))), period = contacts[0].length > 2 ? (contacts[0].at(-1) - contacts[0][0]) / (contacts[0].length - 1) : NaN;
    const offsets = contacts[0].slice(0, -1).map(k => { const other = contacts[1].find(q => q > k); return other === undefined ? NaN : (other - k) / period; }).filter(v => !Number.isNaN(v)), offset = offsets.reduce((s, v) => s + v, 0) / offsets.length;
    // Per step: the foot comes down in front (it may already be on its way back through the body at the end of that tick), the hips sink after the contact (down), then the free foot passes the standing one (passing), and after that the hips are up.
    // The top of the curve is flat, so "up" means: within the highest quarter of the way after the passing, not: the highest tick of all.
    const order = [0, 1].map(s => contacts[s].slice(0, -1).map(k => {
      const part = rows.slice(k, k + Math.round(period / 2) + 1), ys = part.map(r => r.hips.y), low = Math.max(...ys), high = Math.min(...ys), quarter = (low - high) / 4;
      const pass = part.findIndex(r => ahead(r, 1 - s) >= ahead(r, s)), down = ys.findIndex(y => y >= low - quarter);
      return pass > 0 && ahead(rows[k - 1], s) > 8 && down >= 0 && down < pass && ys.slice(pass).some(y => y <= high + quarter);
    }));
    const share = s => order[s].filter(Boolean).length / Math.max(1, order[s].length), hips = rows.map(r => r.hips.y), bob = Math.max(...hips) - Math.min(...hips), lean = rows.reduce((s, r) => s + r.lean, 0) / rows.length;
    const rel = (r, h, s) => r[h].x - r[s].x, near = together(rows.map(r => rel(r, 'handN', 'shoulderN')), rows.map(r => r.ankleN.x - r.hips.x)), far = together(rows.map(r => rel(r, 'handF', 'shoulderF')), rows.map(r => r.ankleF.x - r.hips.x));
    const swing = ['handN', 'handF'].map((h, i) => { const v = rows.map(r => rel(r, h, i ? 'shoulderF' : 'shoulderN')); return Math.max(...v) - Math.min(...v); });
    if (contacts.some(c => c.length < 4)) bad.push('a leg does not come down regularly');
    if (Math.abs(offset - 0.5) > LIMIT.half) bad.push(`the legs are ${r2(offset)} of a cycle apart instead of 0.5`);
    for (const s of [0, 1]) if (share(s) < 0.95) bad.push(`${s ? 'far' : 'near'} leg: contact, down, passing, up in this order in only ${Math.round(share(s) * 100)}% of the steps`);
    if (weapon === 'unarmed' && (near > -0.5 || far > -0.5)) bad.push(`arms do not oppose the legs (correlation ${r2(near)} and ${r2(far)})`);
    for (const s of [0, 1]) if (weapon === 'unarmed' && swing[s] < LIMIT.swing) bad.push(`the ${s ? 'far' : 'near'} hand swings only ${r1(swing[s])} wu, the other one ${r1(swing[1 - s])}`);
    if (gait === 'run' && bob < LIMIT.bob) bad.push(`the hips move only ${r1(bob)} wu up and down`);
    if (gait === 'run' && lean < 4) bad.push(`the torso leans only ${r1(lean)} degrees forward`);
    out.push({ gait, weapon, period: r1(period), offset: r2(offset), order: [share(0), share(1)].map(v => Math.round(v * 100)), bob: r1(bob), lean: r1(lean), arms: [r2(near), r2(far)], swing: swing.map(r1), jump: jump.d, bad });
  });
  return out;
}

// ------------------------------------------------------------------------------------------------------------------------- 6 pops

/** Joints that are watched, with the bone that ends there. A turn makes the near leg the far one; the arms stay where they are. */
const JOINTS = { elbowN: 'armN', handN: 'foreN', elbowF: 'armF', handF: 'foreF', kneeN: 'thighN', ankleN: 'shinN', kneeF: 'thighF', ankleF: 'shinF', chest: 'spine', neck: 'chest', head: 'neck' };
const SWAP = { kneeN: 'kneeF', ankleN: 'ankleF', kneeF: 'kneeN', ankleF: 'ankleN' };
const TRUNK = new Set(['chest', 'neck', 'head']);
const HARD = new Set([ST.HURT, ST.TUMBLE]);
/** Clips that answer a button. */
const ANSWERS = new Set([...SLOTS, 'dodgeSpot', 'dodgeDir', 'dodgeBack', 'dash', 'jumpStart', 'airJump', 'wallJump', 'throw', 'pickup']);
const limitOf = kind => (kind === 'response' ? LIMIT.response : kind === 'transition' || kind === 'motion' ? LIMIT.pop : Infinity);

/** Where every joint is on the screen, seen from the feet, and where its bone points, without the spin of the whole body. */
function jointsOf(a) {
  const out = {}, spin = a.cur.v[CH.spin];
  for (const n in JOINTS) { const p = rigPoint(a.rig, a.body, n, { x: 0, y: 0 }), v = a.rig.b[JOINTS[n]].a - spin; out[n] = { x: p.x * a.face, y: p.y, a: TRUNK.has(n) ? v * a.face : a.face > 0 ? v : 180 - v }; }
  return out;
}

/**
 * One minute of two Expert bots, seen through two animators. A pop is a joint that jumps within one tick although it moves little on the tick before
 * and on the tick after: what is left of its step after taking away 1.5 times the larger neighbour. Fast motion is no pop, a limb that flips is one.
 * Ticks on which hitstop freezes the picture are left out.
 */
function auditPops({ chars, stageId, seed }) {
  const m = new Match({ seed, stageId, mode: '1v1', countdown: false, slots: chars.map((charId, i) => ({ charId, team: i, control: 'bot', level: 3 })), stocks: 9 });
  const bots = chars.map((_, slot) => createBot({ level: 3, slot, seed: seed * 31 + slot })), inputs = [0, 0], list = [], drift = {}, seen = {}, kinds = {};
  const eyes = m.fighters.map((f, i) => ({ f, m, anim: new Animator({ charId: chars[i], seed: i + 1 }), i: makeAnimInput(), point(n) { return rigPoint(this.anim.rig, this.anim.body, n, { x: 0, y: 0 }); }, joints: null, face: 1, serial: -1, clip: '', from: '', since: 99, past: [], feet: null }));
  for (let t = 0; t < 3600; t++) {
    for (let k = 0; k < 2; k++) inputs[k] = bots[k].think(m);
    m.step(inputs);
    for (const [k, e] of eyes.entries()) {
      const { f, anim } = e, x = anim.x, y = anim.y, stop = e.i.hitstop;
      anim.update(animInputFromFighter(m, f, e.i));
      const frozen = f.hitstop > 0 && stop > 0, cut = t < 2 || anim.hidden || Math.hypot(anim.x - x, anim.y - y) > 170, name = anim.sel.mode === 'clip' ? anim.sel.name : anim.sel.mode;
      e.feet ??= new FootWatch(e);
      if (cut) { e.past.length = 0; e.joints = null; e.feet.restart(); }
      if (anim.serial !== e.serial) { e.from = e.clip; e.serial = anim.serial; e.since = 0; seen[`${e.from} > ${name}`] = (seen[`${e.from} > ${name}`] ?? 0) + 1; } else e.since++;
      const now = jointsOf(anim), turned = anim.face !== e.face, held = `${f.weapon} ${f.gadget}`;
      // What else happened on this tick: the name of the new clip alone does not explain a jump in the middle of it.
      const why = [f.fastFall && !e.diving && 'fast-fall begins', held !== e.held && 'hands full or empty', turned && 'turns around', f.grounded !== e.grounded && (f.grounded ? 'lands' : 'leaves the ground')].filter(Boolean).join(', ');
      Object.assign(e, { diving: f.fastFall, held, grounded: f.grounded });
      if (!cut && !frozen && e.joints) {
        const step = {}, mt = f.move ? phaseTime(f.move) : 0;
        for (const n in now) { const was = e.joints[turned ? SWAP[n] ?? n : n]; step[n] = [Math.hypot(now[n].x - was.x, now[n].y - was.y), Math.abs(wrapDeg(now[n].a - was.a))]; }
        // Steps are kept under the names of today, so that three of them in a row belong to the same leg.
        if (turned) for (const old of e.past) for (const [n, o] of [['kneeN', 'kneeF'], ['ankleN', 'ankleF']]) [old.step[n], old.step[o]] = [old.step[o], old.step[n]];
        e.past.push({ step, kind: HARD.has(f.state) && e.since < 2 ? 'impact' : (mt > 0.6 && mt < 2.3) || (name === 'throw' && e.since > 1 && e.since < 8) ? 'strike' : e.since < 3 && ANSWERS.has(name) ? 'response' : e.since < 4 || turned ? 'transition' : 'motion', at: `${chars[k]}, ${f.weapon}, ${e.from || 'start'} > ${name}, tick ${e.since} of the new clip${why ? ` (${why})` : ''}`, why, pair: `${e.from || 'start'} > ${name}`, charId: chars[k], weapon: f.weapon, where: `${stageId}, seed ${seed}, tick ${m.tick}` });
        if (e.past.length > 3) e.past.shift();
        if (e.past.length === 3) {
          const [before, it, after] = e.past, kind = kinds[it.kind] ??= { n: 0, turn: 0, jump: 0, over: 0 }; kind.n++;
          for (const n in it.step) {
            const [way, turn] = it.step[n], rest = way - 1.5 * Math.max(before.step[n][0], after.step[n][0]);
            kind.turn = Math.max(kind.turn, way > 12 ? turn : 0); kind.jump = Math.max(kind.jump, rest);
            if (rest > 8) list.push({ kind: it.kind, jump: r1(rest), way: r1(way), turn: r1(turn), joint: n, at: it.at, why: it.why, pair: it.pair, charId: it.charId, weapon: it.weapon, where: it.where });
          }
        }
      }
      e.joints = now; e.face = anim.face; e.clip = name;
      e.feet.max = 0; if (!cut) e.feet.step();
      if (e.feet.max > 1) { const key = `${chars[k]}|${f.state}`, q = drift[key] ??= { charId: chars[k], state: f.state, max: 0, n: 0, at: '' }; q.n++; if (e.feet.max > q.max) { q.max = r2(e.feet.max); q.at = `${f.weapon}, ${e.from} > ${name}, ${stageId}, seed ${seed}, tick ${m.tick}`; } }
    }
  }
  for (const j of list) if (j.jump > limitOf(j.kind)) kinds[j.kind].over++;
  list.sort((p, q) => q.jump - p.jump);
  const worst = {}; for (const w of list) { (worst[w.kind] ??= []).length < 400 && worst[w.kind].push(w); }
  return { chars, stageId, seed, kinds, worst, drift: Object.values(drift), seen };
}

// ------------------------------------------------------------------------------------------------------------------------ running

const POP_PAIRS = [['brannoc', 'sorrel'], ['maelis', 'veyra'], ['tavi', 'oriane']];
const SECTIONS = { clips: auditClips, moves: auditMoves, feet: auditFeet, cycle: auditCycle, pops: auditPops };

function jobsFor(only, chars, seeds) {
  const jobs = [];
  for (const section of ['feet', 'moves', 'cycle', 'clips']) if (only.includes(section) || (section === 'moves' && only.includes('hits'))) for (const c of chars) jobs.push([section, c]);
  if (only.includes('pops')) for (const first of seeds) for (const [i, pair] of POP_PAIRS.entries()) if (pair.some(c => chars.includes(c))) for (const [k, stageId] of STAGE_IDS.entries()) jobs.push(['pops', { chars: pair, stageId, seed: first + i * 4 + k }]);
  return jobs;
}

async function runAll(jobs, workers) {
  const queue = jobs.map((job, i) => [i, job]), results = new Array(jobs.length), from = performance.now();
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, () => new Promise((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url), ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    child.on('message', ({ i, result, secs }) => {
      if (i !== undefined) { results[i] = result; if (process.stdout.isTTY || secs > 20) console.log(`${((performance.now() - from) / 1000).toFixed(0)} s: ${jobs[i][0]} ${jobs[i][1].stageId ?? jobs[i][1]} (${secs.toFixed(1)} s)`); }
      child.send(queue.shift() ?? null);
    });
    child.on('error', fail); child.on('exit', code => (code ? fail(new Error(`Worker ended with code ${code}`)) : done()));
  })));
  return results;
}

async function work() {
  const release = await acquireSlot('cpu', 1200000);
  process.on('message', msg => {
    if (!msg) { release(); process.disconnect(); return; }
    const [i, [section, arg]] = msg, t = performance.now(), result = SECTIONS[section](arg);
    process.send({ i, result, secs: (performance.now() - t) / 1000 });
  });
  process.send({});
}

// ------------------------------------------------------------------------------------------------------------------------- report

const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '---:' : '---')).join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
const short = id => getCharacter(id).short;
const mark = list => (list.length ? `**${list.length} failed**` : 'passed');

function report(data, only, seeds) {
  const out = [], add = (...lines) => out.push(...lines, ''), fails = [], part = (name, list) => { fails.push(...list.map(f => [name, f])); return mark(list); };
  const summary = [];
  if (data.clips) {
    const bad = [...Object.values(data.clips).flatMap(c => c.bad), ...clipProblems()], rows = Object.entries(data.clips).flatMap(([id, c]) => c.rows.map(r => ({ id, ...r })));
    summary.push(['Required clips', `${rows.length} loadouts, ${REQUIRED_CLIPS.length + SLOTS.length} clips each`, part('clips', bad)]);
    add('## 1. Required clips', '', 'Who provides each clip: **own** = made for this character alone, *weapon* = shared by everybody with this weapon, *shared* = the clip of all fighters. Taunt, victory and the signatures must be the character\'s own.', '',
      table(['Clip', ...rows.map(r => `${short(r.id)} ${r.weapon}`)], [...REQUIRED_CLIPS, ...SLOTS].map(n => [n, ...rows.map(r => (!r.from[n] ? '**MISSING**' : r.from[n] === r.id ? 'own' : r.from[n] === 'common' ? 'shared' : 'weapon'))])));
  }
  if (data.moves) {
    const list = Object.values(data.moves).flat(), bad = list.flatMap(m => m.bad.map(b => `${m.id} ${m.name ?? ''}: ${b}`)), space = b => b.includes('hitbox is');
    summary.push(['Moves: whole phase axis, three poses, fastest while active, ends with the frame data', `${list.length} moves; DEX 3, 5, 8 and the own one, both sides, charged, on hit (${list.filter(m => m.landed).length} could be made to hit)`, part('moves', bad.filter(b => !space(b)))]);
    summary.push(['Hitboxes lie on the weapon or limb on every active tick', `${list.filter(m => m.gap !== null).length} moves with a drawn striking part, both sides`, part('hits', bad.filter(space))]);
    const effects = list.filter(m => m.manual && m.gap === null), min = i => list.filter(m => m.poses).reduce((a, b) => (b.poses[i] < a.poses[i] ? b : a));
    add('## 2. Moves', '', `Every move is thrown with real buttons in a real match. The animation has to show phase time 1 on the first active tick, 2 on the first tick of the recovery, and to be over on the tick on which the fighter is free again, at DEX 3, 5 and 8, facing right and left, fully charged, and after a hit.`,
      `Poses are compared by the mean distance of nine body points and the tip of the weapon: stance to wind-up at least ${LIMIT.anticipation} wu, wind-up to strike at least ${LIMIT.strike}, strike to follow-through at least ${LIMIT.follow}. Smallest values: ${min(0).id} ${min(0).poses[0]}, ${min(1).id} ${min(1).poses[1]}, ${min(2).id} ${min(2).poses[2]}.`,
      '"Peak" is the tick with the highest speed of the striking part, counted from the first active tick; looked for between three ticks before the first and two ticks after the last tick that can hurt. Nothing outside of that window may be more than a tenth faster. "Gap" is the largest space between a live hitbox and the part that deals it (negative: they overlap). "Tip" is how far the tip of the weapon sticks out of everything that hurts. Basic moves share hitboxes made on the standard body, so short and tall fighters differ a little (ruling 10).', '',
      table(['Move', 'Name', 'Ticks', 'Wind-up', 'Strike', 'Follow', 'Peak', 'Gap', 'Tip', 'Result'], list.map(m => [m.id, m.name ?? '', m.lens?.join('+') ?? '', ...(m.poses ?? ['', '', '']), m.peak ? `${m.peak.at} of 0..${m.peak.last} (${m.peak.speed})` : '–', m.gap ?? '–', m.outside ?? '–', m.bad.length ? `**${m.bad.join('; ')}**` : 'ok'])));
    const loose = list.filter(m => m.gap > 0 && m.gap <= LIMIT.overlap);
    if (loose.length) add(`Shared hitboxes that miss the drawn part of this body by less than ${LIMIT.overlap} wu on some tick: ${loose.map(m => `${m.id} (${m.gap})`).join(', ')}.`);
    add(`Moves that hurt with something else than a limb or weapon (fire, water, light, arrows), so that there is nothing to compare: ${effects.map(m => m.id).join(', ') || 'none'}. Their effects have to be checked by eye.`);
  }
  if (data.feet) {
    const bad = Object.entries(data.feet).flatMap(([id, f]) => f.bad.map(b => `${short(id)}, ${b}`)), names = Object.keys(Object.values(data.feet)[0].cases);
    summary.push(['Planted feet do not slide', `limit ${LIMIT.drift} wu per tick; ${Object.keys(FEET).length} movements and 2 moving platforms per fighter, 3 loadouts, both sides, every moment of the cycle`, part('feet', bad)]);
    add('## 3. Feet', '', `Largest movement of a planted foot over the ground within one tick, in wu (= pixels at zoom 1). Walk and run at SPD 3, the own SPD and 9. Turns and stops are repeated with the change on every single tick of a whole cycle. A foot is planted when its heel or ball is within ${TOUCH} wu of the ground at both ends of a tick and the foot is not just coming down; one of the points that touch has to stay where it is (on the tick of a turn: the ankle). In brackets the same within ${CLOSE} wu.`, '',
      table(['', ...Object.keys(data.feet).map(short)], names.map(n => [n, ...Object.values(data.feet).map(f => (f.cases[n] ? `${f.cases[n].max} (${f.cases[n].near})` : '–'))])), '',
      table(['At platform edges', ...Object.keys(data.feet).map(short)], [['Sole beyond the edge, at most', ...Object.values(data.feet).map(f => f.hang)], ['Sole above or below the surface', ...Object.values(data.feet).map(f => f.lift)], ['Heel or ball below the ground while moving', ...Object.values(data.feet).map(f => r2(Math.max(...Object.values(f.cases).map(c => c.low))))], ['Tip of the toes below the ground', ...Object.values(data.feet).map(f => r2(Math.max(...Object.values(f.cases).map(c => c.toe))))]]));
  }
  if (data.cycle) {
    const rows = Object.entries(data.cycle).flatMap(([id, list]) => list.map(c => ({ id, ...c }))), bad = rows.flatMap(r => r.bad.map(b => `${short(r.id)}, ${r.gait} with ${r.weapon}: ${b}`));
    summary.push(['Walk and run cycles', 'contact, down, passing and up for each leg, half a cycle apart, arms against legs, hip bob, lean', part('cycle', bad)]);
    add('## 4. Walk and run cycles', '', `"Apart": share of a cycle between the contacts of the two legs, 0.5 wanted. "Order": steps of the near and far leg in which contact, down, passing and up come in this order. "Bob": vertical way of the hips, at least ${LIMIT.bob} wu in a run. "Arms": correlation between hand and foot of the same side, -1 = exactly opposite. It is only demanded without a weapon: both hands on a hammer cannot swing apart. "Jump": largest sudden step of any joint, see section 5.`, '',
      table(['', 'Ticks', 'Apart', 'Order', 'Bob', 'Lean', 'Arms', 'Hand swing', 'Jump', 'Result'], rows.map(r => [`${short(r.id)} ${r.gait}, ${r.weapon}`, r.period, r.offset, `${r.order[0]}% / ${r.order[1]}%`, r.bob, `${r.lean}°`, r.arms.join(' / '), r.swing.join(' / '), r.jump, r.bad.length ? `**${r.bad.join('; ')}**` : 'ok'])));
  }
  if (data.pops) {
    const kinds = {}, worst = {}, seen = {}, drift = {};
    for (const p of data.pops) {
      for (const [k, v] of Object.entries(p.kinds)) { const q = kinds[k] ??= { n: 0, turn: 0, jump: 0, over: 0 }; q.n += v.n; q.over += v.over; q.turn = Math.max(q.turn, v.turn); q.jump = Math.max(q.jump, v.jump); }
      for (const [k, v] of Object.entries(p.worst)) (worst[k] ??= []).push(...v);
      for (const [k, v] of Object.entries(p.seen)) seen[k] = (seen[k] ?? 0) + v;
      for (const d of p.drift) { const q = drift[`${d.charId}|${d.state}`]; if (!q || d.max > q.max) drift[`${d.charId}|${d.state}`] = { ...d, n: d.n + (q?.n ?? 0) }; else q.n += d.n; }
    }
    for (const k in worst) worst[k].sort((a, b) => b.jump - a.jump);
    // The same jump again and again is one finding: grouped by what happens on that tick, or by the change of clip.
    const groups = {};
    for (const w of Object.values(worst).flat().filter(v => v.jump > limitOf(v.kind))) { const g = groups[w.why.split(', ')[0] || w.pair] ??= { w, times: 0, who: new Set(), joints: new Set() }; g.times++; g.who.add(short(w.charId)); g.joints.add(w.joint); if (w.jump > g.w.jump) g.w = w; }
    const bad = Object.entries(groups).sort((a, b) => b[1].w.jump - a[1].w.jump).map(([key, { w, times, who, joints }]) => `${key}: ${times} jumps of ${[...joints].join(', ')} (${[...who].join(', ')}). Largest: ${w.joint} moves ${w.way} wu in one tick, ${w.jump} more than the motion around it: ${w.at} (${w.where})`);
    const slips = Object.values(drift).filter(d => d.max >= LIMIT.drift && [ST.WALK, ST.RUN, ST.IDLE].includes(d.state)), LABEL = { motion: 'Within a clip', transition: 'Changing from one clip to another', response: 'First ticks of an action that a button starts', strike: 'Strikes (late startup to early recovery)', impact: 'The moment of being hit' };
    summary.push(['No joint pops', `${data.pops.length} matches of 60 s between Expert bots on all stages, ${Object.keys(seen).length} different changes of clip`, part('pops', bad)]);
    summary.push(['No foot slides in these matches (idle, walk, run)', `limit ${LIMIT.drift} wu per tick, moving platforms included`, part('slides', slips.map(d => `${short(d.charId)}, ${d.state}: ${d.max} wu in one tick, ${d.n} ticks above 1 wu (${d.at})`))]);
    add('## 5. Joint pops in real matches', '', `A joint pops when it jumps within one tick although it hardly moves on the ticks before and after. "Jump" is its step minus 1.5 times the larger of the two steps around it; the limit is ${LIMIT.pop} wu, and ${LIMIT.response} wu in the first three ticks of an action that a button starts, because the game must answer at once. "Turn" is the largest change of direction of any bone within one tick, the spin of the whole body taken out, counted when its end moves more than 12 wu. Strikes and the moment of being hit are meant to be sudden and are listed without a limit.`, '',
      table(['', 'Ticks', 'Largest jump', 'Limit', 'Jumps above it', 'Largest turn'], Object.keys(LABEL).filter(k => kinds[k]).map(k => [LABEL[k], kinds[k].n, r1(kinds[k].jump), Number.isFinite(limitOf(k)) ? limitOf(k) : '–', kinds[k].over, `${r1(kinds[k].turn)}°`])));
    for (const k of Object.keys(LABEL)) if (worst[k]) add(`**${LABEL[k]}**`, '', ...worst[k].slice(0, 6).map(w => `- ${w.jump} wu, ${w.joint} (moves ${w.way}, turns ${w.turn}°): ${w.at} (${w.where})`));
    add('**Feet in the same matches**, largest movement of a planted foot in one tick, by state. Only idle, walk and run have a limit: after a landing, a hit or a dash the whole body may slide.', '',
      table(['State', ...CHARACTER_IDS.map(short)], [...new Set(Object.values(drift).map(d => d.state))].sort().map(st => [st, ...CHARACTER_IDS.map(id => drift[`${id}|${st}`]?.max ?? '< 1')])));
  }
  const head = ['# Animation audit', '', `Reproduce with \`node tools/anim-audit.mjs${only.length === 6 ? '' : ` --only ${only.join(',')}`}${seeds.join() === '101' ? '' : ` --seeds ${seeds.join(',')}`}\`. Everything is measured on the solved bones of fighters in the real simulation.`, '',
    `**${fails.length ? `${fails.length} findings.` : 'Everything passed.'}**`, '', table(['Check', 'Covers', 'Result'], summary), ''];
  if (fails.length) head.push('## Findings', '', ...fails.map(([name, f]) => `- ${name}: ${f}`), '');
  return { text: `${[...head, ...out].join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`, fails, summary };
}

async function main(argv) {
  const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
  const only = opt('only', 'clips,moves,hits,feet,cycle,pops').split(','), chars = opt('chars', CHARACTER_IDS.join(',')).split(','), seeds = opt('seeds', '101').split(',').map(Number), jobs = jobsFor(only, chars, seeds), t0 = performance.now();
  const results = await runAll(jobs, Number(opt('jobs', 3))), data = {};
  jobs.forEach(([section, arg], i) => { if (section === 'pops') (data.pops ??= []).push(results[i]); else (data[section] ??= {})[arg] = results[i]; });
  for (const s of ['clips', 'moves', 'feet', 'cycle']) if (data[s]) data[s] = Object.fromEntries(chars.map(c => [c, data[s][c]]));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(data));
  const { text, fails, summary } = report(data, only, seeds);
  for (const [what, , result] of summary) console.log(`${result.includes('failed') ? 'FAIL' : 'ok  '} ${what}: ${result.replaceAll('*', '')}`);
  for (const [name, f] of fails.slice(0, 40)) console.log(`     ${name}: ${f}`);
  if (fails.length > 40) console.log(`     and ${fails.length - 40} more`);
  if (!argv.includes('--no-report')) { const file = resolve(ROOT, opt('out', 'ANIMATION_AUDIT.md')); writeFileSync(file, text); console.log(file); }
  console.log(`${((performance.now() - t0) / 1000).toFixed(0)} s`);
  return !fails.length;
}

if (process.argv[2] === '--worker') await work(); else process.exitCode = await main(process.argv.slice(2)) ? 0 : 1;
