// Effects: every effect draws sane numbers and ends, the pools and budgets hold in a storm, and a running match allocates nothing here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Session } from 'node:inspector/promises';
import { fileURLToPath } from 'node:url';
import { Fx, SIGNATURES } from '../src/render/fx/index.js';
import { ELEMENTS } from '../src/render/fx/elements/index.js';
import { SHAPES } from '../src/render/fx/basics.js';
import { CAPACITY } from '../src/render/fx/particles.js';
import { MATERIAL, THEMES, accentOf, playerColor, ramp, shade } from '../src/render/fx/palette.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { EV } from '../src/sim/events.js';
import { ST } from '../src/sim/constants.js';
import { createFighter } from '../src/sim/state.js';
import { SUB, Trail } from '../src/anim/trail.js';

const run = promisify(execFile);

const VERTEX_BUDGET = 2500;

/** Records how much is drawn and whether every coordinate is a finite number of sensible size. */
class FakeContext {
  constructor() {
    this.points = 0; this.paints = 0; this.strokes = 0; this.bad = 0; this.composite = []; this.covers = 0;
    this.globalAlpha = 1; this.fillStyle = '#000000'; this.strokeStyle = '#000000'; this.lineWidth = 1; this.lineJoin = 'miter'; this.lineCap = 'butt'; this.miterLimit = 10;
  }
  set globalCompositeOperation(v) { if (v !== 'source-over') this.composite.push(v); }
  see(a, b) { if (!(a > -1e5 && a < 1e5 && b > -1e5 && b < 1e5)) this.bad++; }
  beginPath() {} closePath() {} save() {} restore() {}
  moveTo(x, y) { this.points++; this.see(x, y); }
  lineTo(x, y) { this.points++; this.see(x, y); }
  quadraticCurveTo(a, b, x, y) { this.points += 2; this.see(a, b); this.see(x, y); }
  fillRect(x, y, w, h) { this.covers++; this.see(x, y); this.see(w, h); }
  fill() { this.paints++; if (typeof this.fillStyle !== 'string') this.bad++; }
  stroke() { this.strokes++; }
  clip() { this.strokes++; }
  drawImage() {}
}

const platforms = () => [{ x0: -600, x1: 600, y: 0, h: 300, solid: true, active: true, surface: 'stone' }, { x0: -300, x1: -100, y: -190, h: 16, solid: false, active: true, surface: 'wood' }];
function fakeMatch(mode = 'ffa') {
  const fighters = [0, 1, 2, 3].map(i => createFighter(i, { charId: ['veyra', 'sorrel', 'tavi', 'maelis'][i], color: i, team: i % 2, control: 'bot' }));
  fighters.forEach((f, i) => { f.x = f.px = -150 + i * 100; f.grounded = true; f.ground = 0; });
  return { tick: 0, config: { mode }, fighters, items: [], projectiles: [], stage: { platforms: platforms() } };
}
const fakeCamera = () => ({ shakes: 0, punches: 0, shake(p) { if (p > 0) this.shakes++; }, punch() { this.punches++; }, view: () => ({ x: 0, y: -150, zoom: 0.7 }),
  rect(a, o) { o.l = -914; o.r = 914; o.t = -664; o.b = 364; return o; }, toScreen(x, y, a, o) { o.x = 640 + x * 0.7; o.y = 465 + y * 0.7; return o; } });

/** One display tick and one or more frames. Returns the vertices of the last frame. */
function frame(fx, m, ctx, views = null, alphas = [0.5]) {
  m.tick++;
  fx.update(m, views);
  for (const a of alphas) { fx.drawBehind(ctx, a); fx.drawFront(ctx, a); fx.drawScreen(ctx, a); }
  return fx.stats.vertices;
}

/** Example payload for every event the effects react to. */
const EXAMPLES = {
  HIT: [0, 1, 2, 3].flatMap(strength => [...Object.keys(MATERIAL), 'nonsense'].map(weapon => ({ attacker: 0, victim: 1, weapon, slot: 'nlight', source: 'move', x: 5, y: -80, angle: -35, strength, charge: 0.5 }))),
  KO: ['l', 'r', 't', 'b'].flatMap(side => [false, true].map(last => ({ id: 1, by: 0, x: side === 'l' ? -1260 : side === 'r' ? 1260 : 80, y: side === 't' ? -1050 : side === 'b' ? 640 : -200, side, damage: 150, last }))),
  JUMP: ['ground', 'air', 'wall'].map(kind => ({ id: 0, x: 0, y: 0, kind, face: -1 })),
  LAND: [2, 9, 21].map(speed => ({ id: 0, x: 0, y: 0, speed, surface: 'metal' })), DASH: [{ id: 0, x: 0, y: 0, dir: -1 }], SKID: [{ id: 0, x: 0, y: 0, dir: 1, surface: 'metal' }],
  BOUNCE: [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([nx, ny]) => [8, 24, 50, 70].map(speed => ({ id: 0, x: 600, y: 60, nx, ny, speed, surface: 'stone' }))),
  FASTFALL: [{ id: 0, x: 0, y: -200 }], WALL_CLING: [{ id: 0, x: 600, y: 80, side: -1 }],
  DODGE: [['spot', 0, 0], ['dir', 1, 0], ['dir', -0.7, -0.7], ['chase', 0, 1]].map(([kind, dx, dy]) => ({ id: 0, x: 0, y: -50, kind, dx, dy, air: dy !== 0 })),
  GRAVITY_CANCEL: [{ id: 0, x: 0, y: -100 }], CHARGE: ['start', 'full'].map(stage => ({ id: 0, moveId: 'x', stage, x: 0, y: 0 })), RESPAWN: [{ id: 0, x: 0, y: -420 }],
  PROJECTILE: [{ uid: 1, owner: 0, kind: 'arrow', x: 0, y: -80, vx: 24, vy: 0 }], PROJECTILE_END: ['hit', 'wall', 'expire'].map(reason => ({ uid: 1, owner: 0, kind: 'arrow', x: 0, y: -80, vx: 24, vy: 3, reason })),
  PICKUP: [true, false].flatMap(caught => [['weapon', 'blade'], ['gadget', 'bomb']].map(([kind, what]) => ({ id: 0, kind, what, x: 0, y: -10, caught }))),
  THROW: [{ id: 0, kind: 'weapon', what: 'blade', x: 0, y: -70, dx: 0.7, dy: -0.7 }], ITEM_SPAWN: [{ uid: 2, kind: 'weapon', what: 'echo', x: 0, y: -620 }, { uid: 3, kind: 'gadget', what: 'mine', x: 2000, y: -620 }],
  ITEM_LAND: [{ uid: 2, kind: 'weapon', what: 'echo', x: 0, y: -14 }], ITEM_END: ['expire', 'taken', 'lost', 'used'].map(reason => ({ uid: 2, kind: 'weapon', what: 'echo', x: 0, y: -14, reason })),
  GADGET: ['bomb', 'orb', 'mine'].flatMap(what => ['stick', 'tick', 'arm', 'trigger', 'explode', 'bounce'].map(phase => ({ uid: 4, what, phase, x: 0, y: -10, r: 80, owner: 0 }))),
  CUE: [{ id: 0, cue: 'footstep', name: '', x: 0, y: 0, face: 1, foot: 'N', surface: 'grass', speed: 9 }, { id: 0, cue: 'sfx', name: 'x' }, { id: 0, cue: 'fx', name: 'no such effect', x: 0, y: 0 }],
};

// ── The storm ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Two thousand ticks of four fighters doing everything at once. Events are prepared up front, so that whatever is allocated later is ours. */
function makeStorm(ticks) {
  let a = 99; const rnd = () => ((a = Math.imul(a, 1103515245) + 12345 >>> 0) / 4294967296), all = Object.keys(EXAMPLES).filter(k => k !== 'CUE');
  const script = Array.from({ length: ticks }, () => {
    const list = [];
    for (let n = Math.floor(rnd() * 3); n > 0; n--) {
      const type = all[Math.floor(rnd() * all.length)], p = EXAMPLES[type][Math.floor(rnd() * EXAMPLES[type].length)], id = Math.floor(rnd() * 4);
      list.push({ type, ...p, id, attacker: id, ...(type === 'KO' ? { last: rnd() < 0.1 } : { x: rnd() * 800 - 400, y: -rnd() * 300 }) });
    }
    if (rnd() < 0.06) { const names = Object.keys(ELEMENTS); list.push({ type: 'CUE', cue: 'fx', name: names[Math.floor(rnd() * names.length)], id: 0, x: rnd() * 600 - 300, y: 0, face: rnd() < 0.5 ? 1 : -1, args: { size: 1 } }); }
    return list;
  });
  const m = fakeMatch(), views = m.fighters.map(f => ({ trail: new Trail(), point: (name, alpha, out) => { out.x = f.x + 40; out.y = f.y - 60; return out; } })), states = [ST.RUN, ST.TUMBLE, ST.ATTACK, ST.SKID, ST.AIR, ST.WALL];
  return {
    m, views,
    play(fx, t) {
      for (let i = 0; i < 4; i++) {
        const f = m.fighters[i], s = states[((t / 37 | 0) + i) % states.length];
        f.px = f.x; f.py = f.y; f.x = 420 * Math.sin(t * 0.02 * (i + 1) + i); f.y = -150 - 140 * Math.sin(t * 0.031 + i); f.vx = f.x - f.px; f.vy = f.y - f.py;
        f.state = s; f.hitstun = s === ST.TUMBLE ? 20 : 0; f.grounded = s === ST.RUN || s === ST.SKID; f.damage = (t + i * 60) % 220; f.dodgeCd = t % 120 < 60 ? 60 - t % 60 : 0; f.hitstop = t % 50 < 3 ? 1 : 0; f.weapon = 'blade';
        const tr = views[i].trail; tr.tick();
        if ((t + i * 11) % 30 < 5) for (let k = SUB - 1; k >= 0; k--) { const q = (t - k / SUB) * 0.6; tr.push(f.x + Math.cos(q) * 40, f.y + Math.sin(q) * 40, f.x + Math.cos(q) * 100, f.y + Math.sin(q) * 100, 40, k / SUB, (t + i * 11) % 30 === 0 && k === SUB - 1); }
      }
      const list = script[t % ticks];
      for (let i = 0; i < list.length; i++) fx.handle(list[i], m);
    },
  };
}

// ── Allocation count, in a process of its own ────────────────────────────────────────────────────────────────────────────────────────────────

const PARTS = 3;
/**
 * Sample every single allocation of the storm and list those made by the effects. V8 boxes numbers that cross a call it did not inline; such a box
 * has a fixed size and is not our doing. Everything larger is an object, array, closure or string, and there must be none of those in a frame.
 * Sampling is slow, so the gallery is dealt out to several processes: this one takes every PARTS-th name, beginning with `part`.
 */
async function listAllocations(part) {
  const mine = names => Object.keys(names).filter((_, i) => i % PARTS === part);
  const BOX = process.config.variables.v8_enable_pointer_compression ? 12 : 16, VIEW = { x: 0, y: -150, zoom: 0.7 };
  const { m, views, play } = makeStorm(2000), fx = new Fx({ camera: { ...fakeCamera(), view: () => VIEW }, settings: { reduceFlash: false } }), ctx = new FakeContext();
  ctx.composite.push = () => 0;
  const draw = () => { fx.drawBehind(ctx, 0.5); fx.drawFront(ctx, 0.5); fx.drawScreen(ctx, 0.5); }, tick = () => { m.tick++; fx.update(m, views); };
  const storm = (n, stride) => { for (let i = 0; i < n; i++) { play(fx, i * stride % 2000); tick(); draw(); } };
  // Every element and every signature composition once, alone with nothing else going on, so that rare ones are seen as well. Every third frame is
  // enough to find a habit.
  const gallery = () => {
    for (const f of m.fighters) f.state = ST.IDLE;
    const watch = life => { for (let t = life; t > 0; t--) { tick(); if (t % 3 === 0) draw(); } };
    for (const name of mine(ELEMENTS)) { fx.clear(); fx.element(name, { x: 0, y: 0 }); watch(ELEMENTS[name].life); }
    for (const name of mine(SIGNATURES)) { fx.clear(); fx.handle({ type: 'CUE', id: 0, cue: 'fx', name, x: 0, y: 0, face: 1, args: null }, m); watch(45); }
  };
  storm(1500, 7); for (let i = 0; i < 4; i++) gallery(); storm(500, 11); // warm up until everything is compiled: unoptimised code allocates what optimised code does not
  const s = new Session(); s.connect();
  await s.post('HeapProfiler.enable');
  await s.post('HeapProfiler.startSampling', { samplingInterval: 1, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  gallery(); storm(30, 49);
  const { profile } = await s.post('HeapProfiler.stopSampling'), from = new Map(), found = {};
  (function walk(n) { from.set(n.id, n.callFrame); n.children.forEach(walk); })(profile.head);
  let boxes = 0;
  for (const q of profile.samples) {
    const f = from.get(q.nodeId);
    if (!f.url.includes('/render/fx/')) continue;
    if (q.size === BOX) boxes++; else { const key = `${f.functionName} ${f.url.split('/render/fx/')[1]}:${f.lineNumber + 1} ${q.size} bytes`; found[key] = (found[key] ?? 0) + 1; }
  }
  return { boxes, found };
}
if (process.env.FX_COUNT_ALLOCATIONS) {
  process.stdout.write(JSON.stringify(await listAllocations(Number(process.env.FX_COUNT_ALLOCATIONS) - 1)));
  process.exit(0);
}

test('every element draws finite shapes for its whole life, mirrored, turned and scaled, and then ends', () => {
  for (const name of Object.keys(ELEMENTS)) {
    for (const o of [{}, { face: -1, angle: -70, size: 1.6, dur: 50 }, { x: 590, size: 0.4, dur: 7, both: true, colors: '#4AA8FF', layer: 'behind' }, { y: -190, x: -200, squash: 1, colors: 'ice', both: false }]) {
      const m = fakeMatch(), fx = new Fx({ camera: fakeCamera() }), ctx = new FakeContext();
      fx.m = m;
      const e = fx.element(name, { x: 0, y: 0, ...o });
      assert.ok(e, name);
      let drawn = 0, first = 0;
      for (let t = 0; t < 400 && (fx.count || fx.parts.n); t++) { const v = frame(fx, m, ctx, null, [0, 0.4, 1]); if (t === 0) first = v; drawn += v; }
      assert.equal(ctx.bad, 0, `${name} produced bad numbers with ${JSON.stringify(o)}`);
      assert.ok(first > 8, `${name} has an empty first frame`);
      assert.ok(drawn > 50, `${name} draws nothing`);
      assert.equal(fx.count, 0, `${name} never ends`);
      assert.equal(fx.parts.n, 0, `${name} leaves particles`);
    }
  }
});

test('every event works in a match, without views, without a match, and with unknown content', () => {
  for (const type of Object.keys(EV)) {
    for (const payload of EXAMPLES[type] ?? [{}]) {
      for (const m of [fakeMatch(), fakeMatch('2v2'), null]) {
        const fx = new Fx({ camera: m ? fakeCamera() : null, light: { ambient: '#8899AA' } }), ctx = new FakeContext();
        fx.handle({ type, ...payload }, m);
        for (let t = 0; t < 130; t++) {
          if (m) { m.tick++; m.fighters[0].hitstop = t < 4 ? 1 : 0; }
          fx.update(m, null); fx.drawBehind(ctx, 0.3); fx.drawFront(ctx, 0.3); fx.drawScreen(ctx, 0.3);
        }
        assert.equal(ctx.bad, 0, `${type} ${JSON.stringify(payload)}`);
      }
    }
  }
  assert.doesNotThrow(() => new Fx().handle({ type: 'SOMETHING_NEW' }, null));
  for (const type of Object.keys(EXAMPLES)) assert.ok(EV[type], `${type} is a real event`);
});

test('fighter states raise their own effects: run start, skid, wall, charge, respawn shard, cooldown arc', () => {
  const m = fakeMatch(), fx = new Fx({ camera: fakeCamera() }), ctx = new FakeContext(), f = m.fighters[0];
  frame(fx, m, ctx);
  f.state = ST.RUN; f.vx = 9; frame(fx, m, ctx);
  assert.ok(fx.count > 0, 'run start raises dust');
  fx.clear();

  f.move = { charging: true, charge: 20 }; f.state = ST.ATTACK;
  fx.handle({ type: 'CHARGE', id: 0, stage: 'start', x: 0, y: 0 }, m);
  for (let i = 0; i < 80; i++) frame(fx, m, ctx);
  assert.equal(fx.count, 1, 'the charge lasts as long as the button is held');
  f.move.charging = false;
  for (let i = 0; i < 12; i++) frame(fx, m, ctx);
  assert.equal(fx.count, 0, 'and ends with it');

  f.state = ST.RESPAWN; f.invuln = 120;
  fx.handle({ type: 'RESPAWN', id: 0, x: f.x, y: f.y }, m);
  for (let i = 0; i < 100; i++) frame(fx, m, ctx);
  assert.equal(fx.count, 1, 'the shard stays while the fighter stands on it');
  f.state = ST.AIR; f.invuln = 0;
  for (let i = 0; i < 90; i++) frame(fx, m, ctx);
  assert.equal(fx.count, 0, 'and breaks when they leave');

  const idle = frame(fx, m, ctx);
  f.dodgeCd = 30; f.dodgeCdMax = 60;
  assert.ok(frame(fx, m, ctx) > idle, 'the cooldown arc shows');
  assert.equal(ctx.bad, 0);
});

test('a slam against a wall grows with its speed and shakes the camera from 25 up', () => {
  const look = speed => {
    const m = fakeMatch(), camera = fakeCamera(), fx = new Fx({ camera }), ctx = new FakeContext();
    fx.handle({ type: 'BOUNCE', id: 0, x: 600, y: 80, nx: 1, ny: 0, speed, surface: 'stone' }, m);
    const particles = fx.parts.n;
    for (let i = 0; i < particles; i++) assert.ok(fx.parts.vx[i] > 0, 'everything flies away from the wall');
    for (let t = 0; t < 60; t++) frame(fx, m, ctx);
    assert.equal(fx.count, 0);
    return { particles, shakes: camera.shakes };
  };
  assert.equal(look(8).shakes, 0); assert.equal(look(24.9).shakes, 0); assert.equal(look(25).shakes, 1); assert.equal(look(50).shakes, 1);
  assert.ok(look(50).particles > look(8).particles);
});

test('weapon trails, launch ribbons and afterimages follow the fighter', () => {
  const m = fakeMatch(), fx = new Fx(), ctx = new FakeContext(), f = m.fighters[0], trail = new Trail();
  let ghosts = 0;
  const views = [{ trail, trails: [trail], point: (n, a, o) => { o.x = f.x; o.y = f.y - 60; return o; }, ghost: () => { ghosts++; return { draw() {} }; } }];
  for (const weapon of ['blade', 'hammer', 'lance', 'fists', 'bow', 'scythe', 'unarmed']) {
    f.weapon = weapon; trail.source = weapon === 'fists' || weapon === 'unarmed' ? 'handN' : 'weapon';
    let drawn = 0;
    for (let t = 0; t < 18; t++) {
      trail.tick();
      if (t < 4) for (let k = SUB - 1; k >= 0; k--) { const a = (t - k / SUB) * 0.7; trail.push(Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a) * 100, Math.sin(a) * 100, 40, k / SUB, t === 0 && k === SUB - 1); }
      drawn = Math.max(drawn, frame(fx, m, ctx, views, [0.01, 0.99]));
    }
    assert.ok(drawn > 20, `${weapon} leaves a smear`);
    assert.equal(frame(fx, m, ctx, views), 0, `${weapon}: the smear is gone afterwards`);
  }
  // A whole move: fast wind-up, strike, fast return to guard. Only the strike may leave a smear.
  const shown = []; trail.clear(); f.weapon = 'blade'; trail.source = 'weapon'; f.state = ST.ATTACK; f.move = { phase: 0, pt: 0, len: [9, 4, 20], charging: false };
  for (let t = 0; t < 33; t++) {
    f.move.phase = t < 9 ? 0 : t < 13 ? 1 : 2; f.move.pt = t < 9 ? t : t < 13 ? t - 9 : t - 13;
    trail.tick();
    const fast = t < 5 || (t >= 9 && t < 13) || t > 24;
    if (fast) for (let k = SUB - 1; k >= 0; k--) { const a = (t - k / SUB) * 0.5; trail.push(Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a) * 100, Math.sin(a) * 100, 40, k / SUB, (t === 0 || t === 9 || t === 25) && k === SUB - 1); }
    if (frame(fx, m, ctx, views, [0.5]) > 0) shown.push(t);
  }
  assert.ok(shown[0] >= 8 && shown[0] <= 10 && shown.at(-1) >= 13 && shown.at(-1) < 24, `the smear shows during the strike only, not at ${shown}`);
  f.move = null; trail.clear();

  f.state = ST.TUMBLE; f.hitstun = 30; f.grounded = false; f.vx = 30; f.vy = -20; f.damage = 160;
  for (let t = 0; t < 12; t++) { f.px = f.x; f.x += f.vx; frame(fx, m, ctx, views); }
  assert.ok(fx.stats.vertices > 40 && fx.parts.n > 0, 'ribbon and smoke');
  f.state = ST.DODGE; f.dodgeKind = 'dir'; f.hitstun = 0;
  for (let t = 0; t < 20; t++) { f.stateT = t; frame(fx, m, ctx, views); }
  assert.equal(ghosts, 4);
  assert.equal(ctx.bad, 0);
});

test('cues start elements and signature compositions by name', async () => {
  const m = fakeMatch(), fx = new Fx();
  fx.handle({ type: 'CUE', id: 0, cue: 'fx', name: 'fireColumn', x: 10, y: 0, face: -1, args: { x: 40, size: 2 } }, m);
  assert.equal(fx.count, 1);
  const e = fx.active[0];
  assert.equal(e.kind, ELEMENTS.fireColumn); assert.equal(e.x, 10 - 40); assert.equal(e.size, 2); assert.equal(e.face, -1);
  assert.deepEqual(e.c, accentOf(m.fighters[0]), 'takes the accent of the fighter unless told otherwise');
  assert.equal(e.owner, 0, 'and belongs to them');
  // Compositions get everything they need to place effects, and the charge of the running move.
  let c = null;
  SIGNATURES['test.probe'] = (f, context) => { c = context; };
  m.fighters[0].move = { charge: 30, charging: false, phase: 1, pt: 0, len: [9, 4, 20] };
  fx.handle({ type: 'CUE', id: 0, cue: 'fx', name: 'test.probe', x: 100, y: -20, face: -1, args: { name: 'test.probe', strong: true } }, m);
  fx.handle({ type: 'CUE', id: 0, cue: 'fx', name: 'splash', x: 0, y: 0, face: 1, args: null }, m);
  delete SIGNATURES['test.probe'];
  assert.equal(c.charge, 0.5); assert.equal(c.args.strong, true); assert.equal(c.f, m.fighters[0]);
  assert.deepEqual(c.at(30, -10, { size: 2 }), { face: -1, owner: 0, colors: accentOf(m.fighters[0]), size: 2, x: 70, y: -30 });
  assert.ok(Math.abs(fx.active[fx.count - 1].size - 1.1) < 1e-9, 'a charged blow is drawn larger');
  m.fighters[0].move = null;
  for (const id of CHARACTER_IDS) {
    const { default: sigs } = await import(`../src/render/fx/sig/${id}.js`);
    for (const name of Object.keys(sigs)) {
      assert.ok(name.startsWith(`${id}.`), `${name} must start with "${id}."`);
      const ctx = new FakeContext(), one = new Fx({ camera: fakeCamera() }), mm = fakeMatch();
      mm.fighters[0].charId = id;
      assert.doesNotThrow(() => one.handle({ type: 'CUE', id: 0, cue: 'fx', name, x: 0, y: 0, face: 1, args: null }, mm), name);
      for (let t = 0; t < 200; t++) assert.ok(frame(one, mm, ctx) <= VERTEX_BUDGET, name);
      assert.equal(ctx.bad, 0, name);
      assert.equal(one.count, 0, `${name} never ends`);
    }
  }
});

test('public helpers: burst, ring, add, delay, follow, hitstop and interruption', () => {
  const m = fakeMatch(), fx = new Fx(), ctx = new FakeContext(), f = m.fighters[2];
  fx.m = m;
  for (const shape of Object.keys(SHAPES)) fx.burst({ x: 0, y: -50, n: 4, shape, colors: 'ghost', gravity: 0.3, ink: 1, floor: true });
  fx.ring({ x: 0, y: 0, r0: 5, r1: 80, squash: 0.3 });
  for (let t = 0; t < 40; t++) frame(fx, m, ctx);
  assert.equal(fx.count + fx.parts.n, 0);

  for (const face of [1, -1]) {
    fx.burst({ x: 0, y: 0, face, n: 6, angle: -20, spread: 30, speed: 10 });
    for (let i = 0; i < fx.parts.n; i++) assert.ok(fx.parts.vx[i] * face > 0, 'sprays mirror with the facing');
    fx.clear(); fx.m = m;
  }

  let started = 0, seen = 0;
  const e = fx.add({ x: f.x + 12, y: f.y, life: 10, delay: 3, follow: 2, start: () => started++, draw(pen, me) { seen++; assert.ok(me.k >= 0 && me.k <= 1); pen.begin(); pen.m(0, 0); pen.l(5, 5); pen.fill(me.c[0]); } });
  frame(fx, m, ctx); assert.equal(started, 0); assert.equal(seen, 0);
  frame(fx, m, ctx); frame(fx, m, ctx); assert.equal(started, 1);
  f.x += 50; frame(fx, m, ctx); assert.equal(e.x, f.x + 12, 'follows its fighter');
  // Stuck to a rig point: the view knows where it is between two ticks.
  const tip = fx.element('lightningRing', { x: f.x, y: f.y, follow: { id: 2, point: 'weaponTip' } }), views = [null, null, { point: (name, alpha, out) => { out.x = name === 'weaponTip' ? 500 + alpha : 0; out.y = -70; return out; } }];
  fx.update(m, views); fx.drawBehind(ctx, 0.25);
  assert.deepEqual([tip.X, tip.Y], [500.25, -70]);
  fx.views = null; fx.cut(2); for (let t = 0; t < 12; t++) frame(fx, m, ctx);
  assert.equal(fx.count, 0);

  const again = fx.add({ x: f.x + 12, y: f.y, life: 10, follow: 2, draw() {} });
  frame(fx, m, ctx);
  const age = again.age; f.hitstop = 5; frame(fx, m, ctx); frame(fx, m, ctx); assert.equal(again.age, age, 'freezes with its owner'); f.hitstop = 0;
  fx.cut(2); for (let t = 0; t < 4; t++) frame(fx, m, ctx); assert.equal(fx.count, 0, 'an interrupted effect leaves early');
  assert.equal(ctx.bad, 0);
});

test('a KO freeze: effects play on, fighters shed nothing new and nothing that hangs on them moves', () => {
  const m = fakeMatch(), fx = new Fx({ camera: fakeCamera() }), f = m.fighters[0], seen = new Set();
  f.state = ST.TUMBLE; f.hitstun = 30; f.grounded = false; f.vx = 30; f.damage = 170; f.dodgeCd = 30;
  for (let t = 0; t < 8; t++) { f.px = f.x; f.x += 30; frame(fx, m, new FakeContext()); }
  fx.handle({ type: 'KO', id: 1, by: 0, x: 1260, y: -100, side: 'r', damage: 120, last: false }, m);
  frame(fx, m, new FakeContext());
  const blast = fx.active[0].age, particles = fx.parts.n;
  for (let t = 0; t < 6; t++) {
    fx.update(m, null);                                     // the tick of the match does not advance
    // Without particles and timed effects, what is left behind the fighters is the cooldown arc and the ribbon.
    const probe = new FakeContext(), parts = fx.parts.draw, layer = fx.layer;
    let trace = ''; probe.lineTo = (x, y) => { trace += `${x.toFixed(3)},${y.toFixed(3)} `; };
    fx.parts.draw = () => {}; fx.layer = ctx => fx.pen.open(ctx);
    fx.drawBehind(probe, t * 0.15);
    fx.parts.draw = parts; fx.layer = layer;
    assert.ok(trace.length > 100); seen.add(trace);
  }
  assert.equal(fx.active[0].age, blast + 6);
  assert.ok(fx.parts.n <= particles, 'no new smoke');
  assert.equal(seen.size, 1, 'arc and ribbon stand still');
});

test('being hit cuts the effects of the running move, but not those that live on their own', () => {
  const m = fakeMatch(), fx = new Fx(), ctx = new FakeContext();
  fx.m = m;
  const own = fx.element('fireColumn', { x: 0, y: 0, owner: 1 }), late = fx.element('splash', { x: 0, y: 0, owner: 1, delay: 20 }), free = fx.element('flare', { x: 0, y: -300, owner: -1 });
  for (let t = 0; t < 5; t++) frame(fx, m, ctx);
  fx.handle({ type: 'HIT', attacker: 0, victim: 1, weapon: 'blade', x: 0, y: -80, angle: 0, strength: 0, charge: 0 }, m);
  assert.ok(own.age > own.life * 0.6); assert.equal(free.age, 5);
  frame(fx, m, ctx);
  assert.notEqual(late.kind?.name === 'splash' && late.age > 0 && late.age < late.life, true);
  for (let t = 0; t < 16; t++) frame(fx, m, ctx);
  assert.ok(![...fx.active.slice(0, fx.count)].some(e => e.kind === ELEMENTS.fireColumn || e.kind === ELEMENTS.splash));
  assert.ok(fx.active.slice(0, fx.count).includes(free));
});

test('flash reduction removes every full-screen flash, and normal play never strobes', () => {
  const hit = { type: 'HIT', attacker: 0, victim: 1, weapon: 'hammer', x: 0, y: -80, angle: -30, strength: 3, charge: 0 }, ko = { type: 'KO', id: 1, by: 0, x: 1260, y: -100, side: 'r', damage: 160, last: true };
  for (const reduceFlash of [true, false]) {
    const m = fakeMatch(), fx = new Fx({ camera: fakeCamera(), settings: { reduceFlash } }), ctx = new FakeContext();
    fx.handle(hit, m); frame(fx, m, ctx); frame(fx, m, ctx); frame(fx, m, ctx);
    fx.handle(ko, m); for (let t = 0; t < 60; t++) frame(fx, m, ctx);
    if (reduceFlash) { assert.equal(ctx.covers, 0); assert.deepEqual(ctx.composite, []); } else { assert.ok(ctx.covers > 0); assert.ok(ctx.composite.includes('difference')); }
  }
  const m = fakeMatch(), fx = new Fx({ camera: fakeCamera(), settings: { reduceFlash: false } }), ctx = new FakeContext();
  for (let t = 0; t < 60; t++) { fx.handle(hit, m); frame(fx, m, ctx); }
  assert.ok(ctx.composite.length <= 3, `at most three negatives per second, got ${ctx.composite.length}`);
});

test('low quality halves the particles; clear() empties everything', () => {
  const count = quality => { const m = fakeMatch(), fx = new Fx({ quality }); for (let i = 0; i < 4; i++) fx.handle({ type: 'HIT', attacker: 0, victim: 1, weapon: 'blade', x: i, y: 0, angle: 0, strength: 3, charge: 0 }, m); return fx.parts.n; };
  const high = count('high'), low = count('low');
  assert.ok(low <= high * 0.56 && low >= high * 0.4, `${low} of ${high}`);
  const m = fakeMatch(), fx = new Fx();
  for (const type of Object.keys(EXAMPLES)) for (const p of EXAMPLES[type]) fx.handle({ type, ...p }, m);
  fx.handle({ type: 'MATCH_START' }, m);
  assert.equal(fx.count + fx.parts.n, 0);
});

test('colours: ramps run from light to dark and exist for every character, weapon and theme', () => {
  const light = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
  const check = (r, what) => { assert.equal(r.length, 4, what); for (const c of r) assert.match(c, /^#[0-9a-f]{6}$/i, what); assert.ok(light(r[0]) > light(r[3]) && light(r[1]) > light(r[3]), what); };
  for (const id of CHARACTER_IDS) for (let color = 0; color < 4; color++) check(accentOf({ charId: id, color }), id);
  for (const [k, r] of Object.entries({ ...MATERIAL, ...THEMES })) if (k !== 'tar') check(r, k);
  assert.equal(ramp('#FFB938'), ramp('#FFB938'), 'ramps are cached');
  assert.notEqual(shade('#FFB938'), '#000000');
  assert.notEqual(playerColor({ id: 0, team: 1 }, { config: { mode: '2v2' } }), playerColor({ id: 0, team: 1 }, { config: { mode: 'ffa' } }));
});

test('a storm of 2000 ticks stays inside every budget', () => {
  const { m, views, play } = makeStorm(2000), fx = new Fx({ camera: fakeCamera(), settings: { reduceFlash: false } }), ctx = new FakeContext();
  let most = 0, particles = 0, effects = 0;
  for (let t = 0; t < 2000; t++) {
    play(fx, t);
    const before = ctx.points, v = frame(fx, m, ctx, views);
    assert.equal(ctx.points - before, v, 'the pen counts every vertex');
    most = Math.max(most, v); particles = Math.max(particles, fx.parts.n); effects = Math.max(effects, fx.count);
  }
  assert.ok(most <= VERTEX_BUDGET, `${most} vertices`);
  assert.ok(particles <= CAPACITY); assert.ok(effects <= 128);
  assert.ok(most > 1200 && effects > 10, 'it was a storm');
  assert.equal(ctx.strokes, 0, 'strokes and clips cost 0.1 ms each on the GPU; edges must be filled shapes');
  assert.equal(ctx.bad, 0);
});

test('a running match allocates no objects here: only events may, never a frame', async () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  // Folding would merge several number boxes into one bigger allocation and look like an object. Compiling in the background would book the
  // compiler's own memory on whatever function happens to run when a batch of them is done.
  const flags = ['--no-turbo-allocation-folding', '--no-maglev', '--no-concurrent-recompilation', fileURLToPath(import.meta.url)];
  const parts = await Promise.all(Array.from({ length: PARTS }, (_, i) => run(process.execPath, flags, { env: { ...env, FX_COUNT_ALLOCATIONS: String(i + 1) }, encoding: 'utf8', maxBuffer: 1e8 })));
  let boxes = 0;
  const found = {};
  for (const { stdout } of parts) {
    const part = JSON.parse(stdout);
    boxes += part.boxes;
    for (const [where, n] of Object.entries(part.found)) found[where] = Math.max(found[where] ?? 0, n); // the storm runs in every part
  }
  assert.ok(boxes > 1000, 'the profiler was recording');
  // Starting an effect may allocate: `cue`, `burst`, the compositions themselves (their names contain a dot) and their helpers. The compiler's own bookkeeping appears as single allocations of odd sizes; an object that
  // belongs to a draw or update would come back with the same size on every frame of an effect's life (15 ticks or more, every third of them sampled).
  const frameWork = Object.entries(found).filter(([where, n]) => !/^((cue|at|element|add|handle|start|burst) |[a-z]+\.)/.test(where) && n >= 5);
  assert.deepEqual(frameWork, [], 'objects allocated while drawing or updating');
});
