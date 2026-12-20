import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, STAGE_IDS, getStage } from '../src/data/stages/index.js';
import { GUST } from '../src/data/stages/foundry.js';
import { BRIDGE } from '../src/data/stages/lantern.js';
import { T } from '../src/data/tuning.js';
import { BODY, ST } from '../src/sim/constants.js';
import { Rng } from '../src/sim/rng.js';
import { Camera, VIEW_H, VIEW_W } from '../src/render/camera.js';
import { layerBounds, layerZoom } from '../src/render/stages/parallax.js';
import { createStageView, drawStageThumb, releaseStageThumbs } from '../src/render/stages/index.js';

// ── Helpers ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The same shape that src/sim/stagesim.js creates, as far as stage scripts may look. */
const freshStage = data => ({ data, platforms: data.platforms.map(p => ({ ...p, active: true, vx: 0, vy: 0, px0: p.x0, py: p.y })), vars: {}, wind: 0 });

/** Run a script for `ticks` ticks. `look(stage, tick)` is called after each one. */
function run(id, seed, ticks, look = () => {}) {
  const data = getStage(id), stage = freshStage(data), rng = new Rng(seed), events = [];
  for (let tick = 1; tick <= ticks; tick++) {
    data.step?.(stage, tick, rng, (type, payload) => events.push({ tick, type, ...payload }));
    look(stage, tick);
  }
  return { stage, events, rng };
}

const snapshot = s => JSON.stringify([s.platforms, s.vars, s.wind]);

function fighter(x, y, over = {}) { return { x, y, vx: 0, vy: 0, state: ST.IDLE, stateT: 0, out: false, ...over }; }
const matchOf = (...fighters) => ({ tick: 0, fighters, events: [] });

function assertInside(cam, limits, alpha, what) {
  const r = cam.rect(alpha), e = 1e-6;
  assert.ok(r.l >= limits.l - e && r.r <= limits.r + e && r.t >= limits.t - e && r.b <= limits.b + e, `${what}: ${JSON.stringify(r)} leaves ${JSON.stringify(limits)}`);
}

// ── Stage data ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('stage data is complete and makes sense', () => {
  assert.equal(STAGES.length, 4);
  assert.deepEqual(STAGE_IDS, ['sunspire', 'observatory', 'foundry', 'lantern']);
  assert.throws(() => getStage('nowhere'));
  for (const s of STAGES) {
    assert.ok(s.name && s.blurb && ['competitive', 'casual'].includes(s.kind), s.id);
    for (const p of s.platforms) {
      assert.ok(p.x1 > p.x0 && p.h > 0 && typeof p.solid === 'boolean' && ['stone', 'wood', 'metal', 'grass'].includes(p.surface), `${s.id}.${p.id}`);
    }
    const { blast: b, camera: c } = s;
    assert.ok(c.l <= b.l && c.r >= b.r && c.t <= b.t && c.b >= b.b, `${s.id}: KOs must happen in view`);
    assert.equal(s.spawns.length, 4);
    assert.equal(s.respawns.length, 4);
    const ground = s.platforms.filter(p => p.solid);
    for (const at of s.spawns) assert.ok(ground.some(p => p.y === at.y && at.x >= p.x0 + BODY.HALF_W && at.x <= p.x1 - BODY.HALF_W), `${s.id}: spawn ${at.x} has ground`);
    for (const at of s.respawns) assert.ok(at.x > b.l && at.x < b.r && at.y > b.t && at.y - BODY.HEIGHT > b.t && at.y < 0, `${s.id}: respawn ${at.x}`);
    for (const d of s.drops) assert.ok(ground.some(p => d.x0 >= p.x0 && d.x1 <= p.x1 && d.x1 > d.x0), `${s.id}: items drop on solid ground`);
  }
});

// ── Scripts ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('scripts are deterministic and keep all state in stage.vars', () => {
  for (const id of ['foundry', 'lantern']) {
    for (const seed of [1, 77, 4096]) {
      const a = [], b = [];
      const ra = run(id, seed, 6000, s => a.push(snapshot(s))), rb = run(id, seed, 6000, s => b.push(snapshot(s)));
      assert.deepEqual(a, b);
      assert.deepEqual(ra.events, rb.events);
      assert.ok(ra.events.length >= 6, 'something happens');
    }
    // A copied stage must continue exactly like the original: nothing may hide in closures or module variables.
    const data = getStage(id), one = freshStage(data), rng1 = new Rng(5);
    for (let t = 1; t <= 2400; t++) data.step(one, t, rng1, () => {});
    const two = JSON.parse(JSON.stringify(one)), rng2 = new Rng(5);
    Object.assign(rng2, rng1);
    run(id, 99, 1234); // a third stage in between must not disturb either
    for (let t = 2401; t <= 5000; t++) {
      data.step(one, t, rng1, () => {});
      data.step(two, t, rng2, () => {});
      assert.equal(snapshot(one), snapshot(two));
    }
  }
});

test('events come in order and on time', () => {
  const plan = {
    foundry: { name: 'gust', every: GUST.every, vary: GUST.vary, start: GUST.warn, end: GUST.warn + GUST.blow },
    lantern: { name: 'bridge', every: BRIDGE.every, vary: BRIDGE.vary, start: BRIDGE.warn, end: BRIDGE.warn + BRIDGE.down },
  };
  for (const [id, want] of Object.entries(plan)) {
    const dirs = new Set();
    for (let seed = 1; seed <= 12; seed++) {
      const { events } = run(id, seed, 30000);
      let last = 0;
      for (let i = 0; i + 2 < events.length; i += 3) {
        const [w, s, e] = events.slice(i, i + 3);
        assert.deepEqual([w, s, e].map(v => [v.type, v.name, v.phase]), ['warn', 'start', 'end'].map(p => ['STAGE', want.name, p]));
        assert.equal(s.tick - w.tick, want.start);
        assert.equal(e.tick - w.tick, want.end);
        const gap = w.tick - last;
        assert.ok(gap >= want.every - want.vary && gap <= want.every + want.vary + 1, `${id} gap ${gap}`);
        last = w.tick;
        assert.ok(w.dir === s.dir && s.dir === e.dir, 'one direction per event');
        dirs.add(w.dir);
      }
      assert.ok(events.length >= 30000 / (want.every + want.vary) * 3 - 3);
    }
    assert.deepEqual([...dirs].sort(), id === 'foundry' ? [-1, 1] : [0]);
  }
  assert.deepEqual([GUST.warn, GUST.blow, GUST.force], [75, 200, 0.24]);
  assert.deepEqual([BRIDGE.warn, BRIDGE.down], [120, 540]);
});

test('the gust ramps up, holds and ramps down', () => {
  let before = 0, peak = 0, blowing = 0;
  const { events } = run('foundry', 3, 9000, (s, tick) => {
    assert.ok(Math.abs(s.wind) <= GUST.force + 1e-3);
    assert.ok(Math.abs(s.wind - before) < 0.02, `wind jumps at ${tick}`);
    if (s.wind !== 0) { blowing++; assert.equal(Math.sign(s.wind), s.vars.gustDir); }
    before = s.wind;
    peak = Math.max(peak, Math.abs(s.wind));
  });
  assert.ok(peak > GUST.force - 2e-3);
  const gusts = events.filter(e => e.phase === 'end').length;
  assert.ok(blowing <= gusts * GUST.blow + GUST.blow && blowing >= gusts * (GUST.blow - 2));
});

test('platforms stay below 4 wu per tick and keep their size', () => {
  for (const id of STAGE_IDS) {
    const data = getStage(id);
    let prev = data.platforms.map(p => [p.x0, p.y]);
    run(id, 11, 5000, (s, tick) => {
      s.platforms.forEach((p, i) => {
        const speed = Math.hypot(p.x0 - prev[i][0], p.y - prev[i][1]);
        assert.ok(speed < 4, `${id}.${p.id} moves ${speed} at tick ${tick}`);
        assert.equal(p.x1 - p.x0, data.platforms[i].x1 - data.platforms[i].x0);
        assert.ok(Number.isInteger(p.x0 * 1024) && Number.isInteger(p.y * 1024), 'on the fixed-point grid');
      });
      prev = s.platforms.map(p => [p.x0, p.y]);
    });
  }
});

test('the gantry and the lift cover the distances of the design', () => {
  let g0 = 1e9, g1 = -1e9, l0 = 1e9, l1 = -1e9;
  run('foundry', 1, 600, s => {
    const gx = (s.platforms[1].x0 + s.platforms[1].x1) / 2, ly = s.platforms[2].y;
    g0 = Math.min(g0, gx); g1 = Math.max(g1, gx); l0 = Math.min(l0, ly); l1 = Math.max(l1, ly);
  });
  for (const [got, want] of [[g0, -250], [g1, 250], [l0, -340], [l1, -40]]) assert.ok(Math.abs(got - want) < 0.5, `${got} vs ${want}`);
});

test('the bridge is gone for exactly 540 ticks; everything else is always there', () => {
  let gone = 0;
  const { events } = run('lantern', 8, 20000, s => {
    s.platforms.forEach(p => { if (!p.active) { assert.equal(p.id, 'bridge'); gone++; } });
  });
  const last = events.at(-1), cut = last.phase === 'start' ? 20000 - last.tick + 1 : 0; // the run may stop in the middle of a collapse
  const ends = events.filter(e => e.phase === 'end').length;
  assert.ok(ends >= 7);
  assert.equal(gone - cut, ends * BRIDGE.down);
});

// ── Camera ────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the view never leaves the painted area: 10,000 random frames with shake and punch', () => {
  const rng = new Rng(2024);
  for (const stage of STAGES) {
    const cam = new Camera(stage), { blast: b, camera: limits } = stage;
    const m = matchOf(fighter(0, 0), fighter(0, 0), fighter(0, 0), fighter(0, 0));
    cam.snap(m);
    for (let i = 0; i < 2500; i++) {
      for (const f of m.fighters) {
        if (rng.chance(0.3)) { f.x = rng.range(b.l - 80, b.r + 80); f.y = rng.range(b.t - 80, b.b + 80); f.vx = rng.range(-70, 70); f.vy = rng.range(-70, 70); }
        f.state = rng.chance(0.15) ? ST.KO : ST.AIR;
        f.out = rng.chance(0.05);
      }
      if (rng.chance(0.1)) cam.shake(rng.range(0, 60), rng.range(-1, 1), rng.range(-1, 1));
      if (rng.chance(0.03)) cam.punch(rng.range(b.l, b.r), rng.range(b.t, b.b), rng.range(0.7, 1.8), rng.between(1, 90));
      cam.update(m);
      for (const alpha of [0, rng.next(), 1]) assertInside(cam, limits, alpha, `${stage.id} frame ${i}`);
      const v = cam.view(1);
      assert.ok(Number.isFinite(v.x + v.y + v.zoom));
    }
    for (const [x, y, z] of [[9999, 9999, 1], [-9999, 0, 0.1], [0, -9999, 5], [0, 0, 0.52]]) { cam.set(x, y, z); assertInside(cam, limits, 1, stage.id); }
  }
});

test('springs arrive without overshooting', () => {
  const stage = getStage('sunspire'), cam = new Camera(stage);
  cam.snap(matchOf(fighter(-300, 0), fighter(-200, 0)));
  const from = { ...cam.view(1) }, m = matchOf(fighter(-380, -260), fighter(640, 0));
  let last = { ...from };
  for (let i = 0; i < 400; i++) {
    cam.update(m);
    const v = { ...cam.view(1) };
    assert.ok(v.x >= last.x - 1e-9 && v.zoom <= last.zoom + 1e-9, `turned back at tick ${i}`);
    last = v;
  }
  assert.ok(Math.abs(last.x - cam.goal.x) < 0.5 && Math.abs(last.y - cam.goal.y) < 0.5 && Math.abs(last.zoom - cam.goal.zoom) < 0.002);
  assert.ok(last.x > from.x + 100 && last.zoom < from.zoom);
});

test('all fighters are framed with room to spare once the camera has settled', () => {
  const rng = new Rng(9);
  for (const stage of STAGES) {
    for (let i = 0; i < 60; i++) {
      const fs = Array.from({ length: rng.between(2, 4) }, () => fighter(rng.range(-800, 800), rng.range(-420, 60)));
      const cam = new Camera(stage), m = matchOf(...fs);
      cam.snap(matchOf(fighter(0, 0)));
      for (let k = 0; k < 500; k++) cam.update(m);
      for (const f of fs) {
        const a = cam.toScreen(f.x, f.y - BODY.HEIGHT), b = cam.toScreen(f.x, f.y);
        assert.ok(a.x > 60 && a.x < VIEW_W - 60 && a.y > 40 && b.y < VIEW_H - 40, `${stage.id} ${JSON.stringify([f.x, f.y, a, b])}`);
      }
      const { zoom } = cam.view(1);
      assert.ok(zoom >= T.camera.minZoom - 1e-9 && zoom <= T.camera.maxZoom + 1e-9);
    }
  }
});

test('zooms out fast and back in slowly', () => {
  const near = matchOf(fighter(-60, 0), fighter(60, 0)), wide = matchOf(fighter(-700, 0), fighter(700, 0)), cam = new Camera(getStage('sunspire'));
  const ticksTo = (m, z) => { let n = 0; while (Math.abs(cam.view(1).zoom - z) > 0.02 && n < 1000) { cam.update(m); n++; } return n; };
  cam.snap(wide);
  const far = cam.view(1).zoom;
  cam.snap(near);
  const close = cam.view(1).zoom, out = ticksTo(wide, far), back = ticksTo(near, close);
  assert.ok(out < 50, `zooming out takes ${out} ticks`);
  assert.ok(back > out * 1.8 && back < 260, `zooming in takes ${back} ticks, out ${out}`);
});

test('a launched fighter stays in view as long as the limits allow', () => {
  const stage = getStage('foundry'), cam = new Camera(stage), victim = fighter(200, 0), m = matchOf(fighter(0, 0), victim);
  cam.snap(m);
  Object.assign(victim, { vx: 30, vy: -14, state: ST.HURT });
  const p = { x: 0, y: 0 };
  while (victim.x < stage.blast.r) {
    victim.x += victim.vx; victim.y += victim.vy; victim.vx *= 0.985;
    cam.update(m);
    cam.toScreen(victim.x, victim.y - 60, 1, p);
    assert.ok(p.x > 0 && p.x < VIEW_W && p.y > 0 && p.y < VIEW_H, `lost at ${victim.x.toFixed(0)}, ${victim.y.toFixed(0)}: ${JSON.stringify(p)}`);
  }
});

test('looks toward a KO for a moment, then returns to the living', () => {
  const stage = getStage('sunspire'), cam = new Camera(stage), victim = fighter(500, 0), m = matchOf(fighter(-100, 0), victim);
  cam.snap(m);
  victim.x = 1240; victim.y = -100;
  cam.update(m);
  const start = cam.view(1).x;
  victim.state = ST.KO;
  victim.x = -5000; victim.y = 5000; // wherever the simulation parks the body, the camera must not care
  let far = start;
  for (let i = 0; i < 400; i++) { cam.update(m); far = Math.max(far, cam.view(1).x); if (i === 1) assert.ok(cam.view(1).x > start); }
  assert.ok(far > start + 60, `lingers (${start.toFixed(0)} → ${far.toFixed(0)})`);
  assert.ok(Math.abs(cam.view(1).x - cam.goal.x) < 2 && cam.goal.x < 0, 'comes back');
  m.fighters[0].state = ST.KO; // nobody left: hold still instead of jumping to the origin
  for (let i = 0; i < 200; i++) { cam.update(m); assert.ok(Number.isFinite(cam.view(1).x)); }
});

test('shake is directional, decays, and obeys the setting', () => {
  const stage = getStage('sunspire'), settings = { shake: 1 }, cam = new Camera(stage, settings);
  const reach = () => {
    cam.set(0, -100, 1);
    cam.shake(20, 1, 0);
    let most = 0, first = null, last = 0;
    for (let i = 0; i < 60; i++) { cam.update(null); const v = cam.view(1); first ??= { x: v.x, y: v.y + 100 }; last = Math.hypot(v.x, v.y + 100); most = Math.max(most, last); }
    return { most, first, last };
  };
  const full = reach();
  assert.ok(full.first.x > 18 && Math.abs(full.first.y) < 1, 'the first frame is the strongest and points the right way');
  assert.ok(full.most <= 21 && full.last < 1e-6, 'it ends');
  settings.shake = 0.5;
  assert.ok(Math.abs(reach().most - full.most / 2) < 1);
  settings.shake = 0;
  assert.ok(reach().most < 1e-9);
});

test('a punch keeps its point in place, closes in, and lets go again', () => {
  const cam = new Camera(getStage('observatory')), at = { x: 260, y: -220 };
  cam.set(0, -100, 0.8);
  const before = { ...cam.toScreen(at.x, at.y) };
  cam.punch(at.x, at.y, 1.2, 40);
  let most = 0;
  for (let i = 0; i < 60; i++) {
    cam.update(null);
    const p = cam.toScreen(at.x, at.y);
    assert.ok(Math.hypot(p.x - before.x, p.y - before.y) < 0.01);
    most = Math.max(most, cam.view(1).zoom);
  }
  assert.ok(Math.abs(most - 0.96) < 1e-9);
  assert.ok(Math.abs(cam.view(1).zoom - 0.8) < 1e-9);
});

test('apply, toScreen and rect agree, and view() is not disturbed by them', () => {
  const cam = new Camera(getStage('lantern')), m = matchOf(fighter(-500, 0), fighter(300, -200));
  cam.snap(m);
  m.fighters[1].x = 700;
  cam.shake(12, 0.3, -1);
  for (let i = 0; i < 5; i++) cam.update(m);
  const held = cam.view(0.4), copy = { ...held };
  let a = 1, e = 0, f = 0;
  const ctx = { translate(x, y) { e += a * x; f += a * y; }, scale(s) { a *= s; } };
  cam.apply(ctx, 0.4);
  const p = cam.toScreen(123, -45, 0.4), r = cam.rect(0.4);
  cam.toScreen(0, 0, 1);
  assert.deepEqual({ ...held }, copy);
  assert.ok(Math.abs(p.x - (a * 123 + e)) < 1e-9 && Math.abs(p.y - (a * -45 + f)) < 1e-9);
  assert.ok(Math.abs((r.r - r.l) * a - VIEW_W) < 1e-9 && Math.abs((r.b - r.t) * a - VIEW_H) < 1e-9);
});

// ── Parallax ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('a layer cut to layerBounds covers the screen from every allowed camera', () => {
  const rng = new Rng(31);
  for (const { id, camera: l } of STAGES) {
    for (const p of [0, 0.05, 0.2, 0.5, 0.85, 1]) {
      const b = layerBounds(l, p, 0);
      let touched = 0;
      for (let i = 0; i < 400; i++) {
        const zoom = i === 0 ? T.camera.minZoom : rng.range(T.camera.minZoom, 1.8), hw = VIEW_W / 2 / zoom, hh = VIEW_H / 2 / zoom;
        const x = i % 4 === 0 ? l.l + hw : rng.range(l.l + hw, l.r - hw), y = i % 5 === 0 ? l.b - hh : rng.range(l.t + hh, l.b - hh);
        const k = layerZoom(zoom, p), x0 = x * p - VIEW_W / 2 / k, x1 = x * p + VIEW_W / 2 / k, y0 = y * p - VIEW_H / 2 / k, y1 = y * p + VIEW_H / 2 / k;
        assert.ok(x0 >= b.x0 - 1e-6 && x1 <= b.x1 + 1e-6 && y0 >= b.y0 - 1e-6 && y1 <= b.y1 + 1e-6, `${id} p=${p}`);
        if (Math.abs(x0 - b.x0) < 1e-6) touched++;
      }
      assert.ok(touched > 0, 'and it is not larger than necessary');
    }
    assert.ok(Math.abs(layerZoom(0.7, 1) - 0.7) < 1e-12 && layerZoom(0.7, 0) === 1);
  }
});

// ── Stage views ───────────────────────────────────────────────────────────────────────────────────────────────────────
//
// The painters run in Node on a canvas that draws nothing, but follows every transform and counts what reaches the screen.

const canvases = [];
let pictureLost = false; // what a browser does when its GPU process has crashed: canvases are there, but empty

class FakeContext {
  constructor(canvas) {
    this.canvas = canvas; this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.count = {}; this.images = [];
    this.alpha = 1; this.blend = 'source-over';
  }
  tally(k) { this.count[k] = (this.count[k] ?? 0) + 1; }
  // State
  save() { this.stack.push([...this.m]); }
  restore() { assert.ok(this.stack.length, 'restore without save'); this.m = this.stack.pop(); }
  set globalCompositeOperation(v) { if (v !== this.blend) this.tally('blend'); this.blend = v; }
  get globalCompositeOperation() { return this.blend; }
  set globalAlpha(v) { assert.ok(Number.isFinite(v), `globalAlpha = ${v}`); this.alpha = v; }
  get globalAlpha() { return this.alpha; }
  setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; assert.ok(this.m.every(Number.isFinite), `transform ${this.m}`); }
  getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  transform(a, b, c, d, e, f) { const m = this.m; this.setTransform(m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]); }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scale(x, y = x) { this.transform(x, 0, 0, y, 0, 0); }
  rotate(a) { this.transform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0); }
  // Paths
  beginPath() { this.curved = false; this.lines = 0; this.boxes = 0; }
  moveTo(x, y) { assert.ok(Number.isFinite(x + y), 'moveTo'); }
  lineTo(x, y) { assert.ok(Number.isFinite(x + y), 'lineTo'); this.lines++; }
  quadraticCurveTo() { this.curved = true; }
  bezierCurveTo() { this.curved = true; }
  arc() { this.curved = true; }
  ellipse() { this.curved = true; }
  roundRect() { this.curved = true; }
  rect() { this.boxes++; }
  closePath() {}
  stroke(path) { this.tally(path || this.curved || this.lines > 1 ? 'costlyStroke' : 'line'); }
  fill() { this.tally('fill'); }
  clip() { this.tally(this.boxes === 1 && !this.curved && !this.lines ? 'boxClip' : 'clip'); }
  // Pictures
  fillRect(x, y, w, h) { assert.ok(Number.isFinite(x + y + w + h), 'fillRect'); this.tally('rect'); }
  clearRect() {}
  drawImage(img, ...v) {
    assert.ok(img.width > 0 && img.height > 0, 'draws a canvas that has been released');
    assert.ok(v.every(Number.isFinite), `drawImage ${v}`);
    if (v.length === 8) assert.ok(v[0] >= -0.01 && v[1] >= -0.01 && v[0] + v[2] <= img.width + 0.01 && v[1] + v[3] <= img.height + 0.01, `source ${v.slice(0, 4)} outside ${img.width}x${img.height}`);
    this.tally('image');
    const [x, y, w, h] = v.length === 8 ? v.slice(4) : v.length === 4 ? v : [...v, img.width, img.height], m = this.m;
    this.images.push([m[0] * x + m[4], m[3] * y + m[5], m[0] * (x + w) + m[4], m[3] * (y + h) + m[5]]);
  }
  createLinearGradient() { return { addColorStop(t, c) { assert.ok(t >= 0 && t <= 1 && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(c), `${t} ${c}`); } }; }
  createRadialGradient() { return this.createLinearGradient(); }
  createPattern() { return {}; }
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; }
  putImageData() {}
  getImageData() { return { data: pictureLost ? [0, 0, 0, 255] : [120, 90, 140, 255] }; } // a canvas without alpha loses its picture to opaque black
}
class FakeCanvas {
  constructor() { this.width = 300; this.height = 150; this.listeners = {}; canvases.push(this); }
  getContext() { return this.ctx ??= new FakeContext(this); }
  addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); }
  emit(name) { for (const fn of this.listeners[name]?.splice(0) ?? []) fn(); }
}
globalThis.document = { createElement: () => new FakeCanvas() };
globalThis.Path2D = class { constructor() { return new Proxy(this, { get: () => () => {} }); } };
globalThis.DOMMatrix = class {};

const screen = () => { const c = new FakeCanvas(); c.width = 1920; c.height = 1080; return c.getContext(); };
const SCALE = 1.5;

/** Draw one frame like the match screen does and check the rules that every frame has to keep. */
function drawFrame(view, cam, what) {
  const ctx = screen();
  ctx.scale(SCALE);
  const before = [...ctx.m].join(), c = cam.view(0.6);
  view.drawBack(ctx, c, 0.6);
  assert.equal(ctx.m.join(), before, `${what}: drawBack leaves the context as it was`);
  const [x0, y0, x1, y1] = ctx.images[0];
  assert.ok(x0 <= 0.5 && y0 <= 0.5 && x1 >= 1919.5 && y1 >= 1079.5, `${what}: the sky covers the screen, not just ${[x0, y0, x1, y1]}`);
  ctx.save();
  cam.apply(ctx, 0.6);
  const world = [...ctx.m].join();
  view.drawStage(ctx, c, 0.6);
  assert.equal(ctx.m.join(), world, `${what}: drawStage leaves the context as it was`);
  ctx.restore();
  view.drawFront(ctx, c, 0.6);
  assert.equal(ctx.m.join(), before, `${what}: drawFront leaves the context as it was`);
  assert.equal(ctx.stack.length, 0, `${what}: save and restore balance`);
  assert.equal(ctx.alpha, 1, `${what}: opacity is reset`);
  assert.equal(ctx.blend, 'source-over', `${what}: blend mode is reset`);
  // PLAN §8, measured on the reference machine: these are what costs the GPU.
  const n = ctx.count;
  assert.equal(n.costlyStroke ?? 0, 0, `${what}: strokes a curve or a long path`);
  assert.equal((n.clip ?? 0) + (n.boxClip ?? 0), 0, `${what}: clips`);
  assert.ok((n.fill ?? 0) <= 4 && (n.line ?? 0) <= 90 && n.image <= 230 && (n.blend ?? 0) <= 8, `${what}: ${JSON.stringify(n)}`);
  return n;
}

test('every stage draws its whole life inside the GPU budget', () => {
  const rng = new Rng(77);
  for (const id of STAGE_IDS) {
    for (const quality of ['high', 'low']) {
      const view = createStageView(id, { quality }), cam = new Camera(getStage(id)), l = getStage(id).camera;
      for (const key of ['key', 'ambient', 'rim']) assert.match(view.light[key], /^#[0-9A-F]{6}$/i);
      // Quiet moments, then every part of the stage event: warning, middle, end, aftermath.
      const at = { foundry: [0, 40, 90, 180, 270, 290], lantern: [0, 60, 119, 121, 160, 300, 520, 600, 659, 661, 670] }[id] ?? [];
      const look = what => {
        for (let i = 0; i < 4; i++) {
          cam.set(rng.range(l.l, l.r), rng.range(l.t, l.b), [T.camera.minZoom, 0.8, T.camera.maxZoom, 1.4][i]);
          drawFrame(view, cam, `${id} ${quality} ${what}`);
        }
      };
      for (let t = 0; t < 120; t++) view.update(null);
      look('calm');
      view.koAt = view.tick - 25;
      look('after a KO');
      const { vars } = view.stage, start = vars.gustAt ?? vars.bridgeAt;
      for (const after of at) { while (view.tick < start + after) view.update(null); look(`event +${after}`); }
      view.dispose();
    }
  }
});

test('baked art stays below 50 MB per stage and is all given back', () => {
  for (const id of STAGE_IDS) {
    canvases.length = 0;
    const high = createStageView(id), low = createStageView(id, { quality: 'low' }), mb = v => v.bytes / 1048576;
    assert.ok(mb(high) < 50, `${id} uses ${mb(high).toFixed(1)} MB`);
    assert.ok(mb(low) < mb(high) * 0.35, `${id} low uses ${mb(low).toFixed(1)} of ${mb(high).toFixed(1)} MB`);
    for (const c of canvases) assert.ok(c.width <= 3000 && c.height <= 1900, `${c.width}x${c.height}`);
    high.dispose(); low.dispose();
    const left = canvases.reduce((n, c) => n + c.width * c.height * 4, 0);
    assert.ok(left <= 256 * 256 * 4 + 64, `${id} keeps ${left} bytes`); // the paper grain is shared by all stages
    assert.equal(high.bytes, 0);
  }
});

test('a stage paints itself again when the browser has lost its pictures', () => {
  const view = createStageView('foundry'), cam = new Camera(getStage('foundry')), first = view.s.sky.c;
  first.emit('contextrestored');
  drawFrame(view, cam, 'after a lost context');
  assert.notEqual(view.s.sky.c, first, 'painted again');
  const second = view.s.sky.c;
  first.emit('contextrestored'); // late news from a canvas that has been replaced
  drawFrame(view, cam, 'later');
  assert.equal(view.s.sky.c, second, 'only once');
  // The GPU process dies in the middle of painting: try again until it is back.
  pictureLost = true;
  second.emit('contextrestored');
  drawFrame(view, cam, 'while the GPU is gone');
  assert.ok(view.stale);
  pictureLost = false;
  for (let i = 0; i < 30 && view.stale; i++) drawFrame(view, cam, 'waiting');
  assert.ok(!view.stale);
  view.dispose();
  view.round = null;
});

test('the view follows the match: freezes with it, interpolates platforms, notices a KO', () => {
  const data = getStage('foundry'), stage = freshStage(data), rng = new Rng(4), view = createStageView('foundry');
  const m = { tick: 0, stage, fighters: [fighter(0, 0)], events: [] };
  const step = () => { for (const p of stage.platforms) { p.px0 = p.x0; p.py = p.y; } data.step(stage, ++m.tick, rng, () => {}); view.update(m); };
  for (let i = 0; i < 40; i++) step();
  view.at0(0.25);
  const lift = stage.platforms[2], t = view.t;
  assert.equal(t, 39.25);
  assert.ok(Math.abs(view.platform(2).y - (lift.py + (lift.y - lift.py) * 0.25)) < 1e-9);
  const { wind, carried } = view;
  view.update(m); view.update(m); // the match holds its breath: same tick, nothing moves
  assert.deepEqual([view.tick, view.wind, view.carried], [40, wind, carried]);
  m.events = [{ type: 'KO', id: 0, x: 1300, y: 0 }];
  step();
  assert.equal(view.koAt, 41);
  view.dispose();
});

test('thumbnails are the real stages, small, and can be released', () => {
  canvases.length = 0;
  const ctx = screen();
  for (let tick = 1; tick <= 40; tick++) for (const id of STAGE_IDS) drawStageThumb(ctx, id, 300, 170, tick);
  const bytes = () => canvases.filter(c => c !== ctx.canvas).reduce((sum, c) => sum + c.width * c.height * 4, 0); // without the test's own screen
  const n = ctx.count, calls = STAGE_IDS.length * 40, painted = bytes() / 1048576;
  assert.equal(n.boxClip, calls);
  assert.equal((n.costlyStroke ?? 0) + (n.clip ?? 0), 0);
  assert.ok(painted < 20, `four thumbnails use ${painted.toFixed(1)} MB`);
  assert.deepEqual(ctx.m, [1, 0, 0, 1, 0, 0]);
  releaseStageThumbs();
  assert.ok(bytes() <= 256 * 256 * 4 + 64, `${bytes()} bytes left`);
});
