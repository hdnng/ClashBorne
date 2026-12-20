import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IN, PHASE, ST } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';
import { q } from '../src/sim/fixed.js';
import { Rng } from '../src/sim/rng.js';
import { createFighter, createItem, matchConfig } from '../src/sim/state.js';
import { dropHeld, itemRadius, spawnDrop, tryPickupOrThrow, updateItems, updateThrow, weaponCap } from '../src/sim/items.js';
import { startMove } from '../src/sim/combat.js';
import { Match } from '../src/sim/match.js';
import { getMove } from '../src/sim/moves.js';
import { getStage } from '../src/data/stages/index.js';
import { getCharacter } from '../src/data/characters.js';
import { T } from '../src/data/tuning.js';

// A match reduced to what items need: the tick order of PLAN section 4 without physics, so that every test controls the fighters itself.
class Fake {
  constructor({ seed = 1, stageId = 'sunspire', chars = ['sorrel', 'veyra'], teams, weapons = false, gadgets = false, friendlyFire = false } = {}) {
    this.config = matchConfig({ seed, stageId, weapons, gadgets, friendlyFire, countdown: false, slots: chars.map((charId, i) => ({ charId, team: teams?.[i] ?? i })) });
    const stage = getStage(stageId);
    this.tick = 0; this.phase = PHASE.PLAY; this.phaseT = 0; this.items = []; this.projectiles = []; this.events = []; this.log = [];
    this.rng = new Rng(seed); this.wind = 0; this.uid = 0;
    this.stage = { id: stageId, data: stage, vars: {}, wind: 0, platforms: stage.platforms.map(p => ({ ...p, active: true, vx: 0, vy: 0, px0: p.x0, py: p.y })) };
    this.fighters = this.config.slots.map((s, i) => Object.assign(createFighter(i, s), { x: stage.spawns[i].x, y: 0, px: stage.spawns[i].x, face: stage.spawns[i].face, grounded: true, ground: 0 }));
  }
  nextUid() { return ++this.uid; }
  emit(type, payload) { const e = { type, tick: this.tick, ...payload }; this.events.push(e); this.log.push(e); }
  /** One tick. `move` may shift platforms first. */
  step(move) {
    this.events.length = 0; this.tick++;
    for (const o of [...this.fighters, ...this.items]) { o.px = o.x; o.py = o.y; }
    for (const p of this.stage.platforms) { p.px0 = p.x0; p.py = p.y; }
    move?.(this.stage.platforms);
    for (const p of this.stage.platforms) { p.vx = p.x0 - p.px0; p.vy = p.y - p.py; }
    for (const f of this.fighters) {
      if (f.hitstop > 0) { f.hitstop--; continue; }
      for (const k in f.buf) if (f.buf[k] > 0) f.buf[k]--;
      if (f.lag > 0) f.lag--;
      if (f.hitstun > 0) f.hitstun--;
      f.stateT++;
      if (f.state === ST.THROW) updateThrow(this, f);
      else if (f.state === ST.PICKUP && f.lag <= 0) { f.state = ST.IDLE; f.stateT = 0; }
      tryPickupOrThrow(this, f);
    }
    updateItems(this);
    for (const o of [...this.fighters, ...this.items]) { o.x = q(o.x); o.y = q(o.y); o.vx = q(o.vx); o.vy = q(o.vy); }
    return this;
  }
  run(n, each) { for (let i = 0; i < n; i++) { this.step(); each?.(i); } return this; }
  /** Press Pick Up with directions held, then step once. */
  press(i, dirs = 0) { const f = this.fighters[i]; f.input = dirs | IN.PICKUP; f.buf.pickup = T.buffer.pickup; this.step(); f.input = dirs; return this; }
  /** Put an item somewhere by hand. */
  put(kind, what, x, y, more = {}) { const it = Object.assign(createItem(this.nextUid(), kind, what, x, y), { life: T.items.life, vy: kind === 'weapon' && what !== 'echo' ? 0 : T.items.fallSpeed }, more); this.items.push(it); return it; }
  count(type, where = {}) { return this.log.filter(e => e.type === type && Object.keys(where).every(k => e[k] === where[k])).length; }
  last(type) { return this.log.findLast(e => e.type === type); }
  moveTo(i, x, y = 0, face) { const f = this.fighters[i]; f.x = f.px = x; f.y = f.py = y; if (face) f.face = face; return f; }
}
const arm = (f, weapon) => { f.weapon = weapon; f.lastWeapon = weapon; };
const until = (m, done, max = 600) => { for (let i = 0; i < max; i++) { if (done()) return i; m.step(); } assert.fail('never happened'); };

// ------------------------------------------------------------------------------------------------------------------ drops

test('the first Echo falls one second after GO, and lands where there is ground', () => {
  const m = new Fake({ weapons: true });
  m.run(T.items.firstWeapon - 1);
  assert.equal(m.items.length, 0);
  m.step();
  assert.equal(m.items.length, 1);
  const it = m.items[0];
  assert.deepEqual([it.kind, it.what, it.state, it.y <= T.items.spawnY + T.items.fallSpeed], ['weapon', 'echo', 'fall', true]);
  until(m, () => it.state === 'ground');
  assert.ok([0, -190].includes(it.y + itemRadius(it)), `rests on a surface, at ${it.y}`);
  assert.equal(m.count(EV.ITEM_LAND), 1);
});

test('no drops outside PLAY or when switched off', () => {
  const m = new Fake({ weapons: true, gadgets: true });
  m.phase = PHASE.COUNTDOWN; m.run(3000);
  assert.equal(m.items.length, 0);
  assert.equal(new Fake().run(3000).log.length, 0);
});

for (const [stageId, chars] of [['sunspire', ['sorrel', 'veyra']], ['lantern', ['sorrel', 'veyra', 'tavi', 'oriane']], ['foundry', ['maelis', 'brannoc', 'tavi']]]) {
  test(`caps, spacing and timing hold for 10 minutes on ${stageId} with ${chars.length} fighters`, () => {
    const m = new Fake({ weapons: true, gadgets: true, stageId, chars, seed: 77 }), script = new Rng(5), stage = getStage(stageId);
    const most = chars.length >= 4 ? 4 : 3;
    let lastDrop = 0, drops = 0, atCap = false, gadgetDrops = 0;
    for (let i = 0; i < 36000; i++) {
      // The players keep changing their minds, so that the cap moves all the time.
      if (script.chance(0.004)) { const f = script.pick(m.fighters); f.weapon = f.weapon === 'unarmed' ? getCharacter(f.charId).weapons[0] : 'unarmed'; }
      if (script.chance(0.003) && m.items.length) m.items.splice(script.int(m.items.length), 1);
      const before = m.items.slice(), weapons = before.filter(it => it.kind === 'weapon').length, cap = weaponCap(m);
      assert.ok(cap >= 1 && cap <= most);
      m.step();
      if (weapons >= cap) atCap = true;
      for (const e of m.events) {
        if (e.type !== EV.ITEM_SPAWN) continue;
        assert.ok(stage.drops.some(d => e.x >= d.x0 && e.x <= d.x1), `x = ${e.x} is inside the drop ranges`);
        assert.ok(before.every(it => Math.abs(it.x - e.x) >= T.items.spacing), 'keeps its distance');
        if (e.kind === 'weapon') {
          assert.ok(weapons < cap, 'only below the cap');
          if (drops++ >= chars.length && !atCap) assert.ok(m.tick - lastDrop >= T.items.weaponMin && m.tick - lastDrop <= T.items.weaponMax + 200, `${m.tick - lastDrop} ticks apart`);
          lastDrop = m.tick; atCap = false;
        } else { gadgetDrops++; assert.ok(before.filter(it => it.kind === 'gadget').length < T.items.gadgetCap); }
      }
      assert.ok(m.items.filter(it => it.kind === 'weapon').length <= most && m.items.filter(it => it.kind === 'gadget').length <= T.items.gadgetCap);
    }
    assert.ok(drops > 25 && gadgetDrops > 20, `${drops} weapons and ${gadgetDrops} gadgets fell`);
  });
}

test('items ride a moving platform exactly, and fall when it vanishes', () => {
  const m = new Fake({ stageId: 'foundry' });
  const gantry = m.stage.platforms[1], it = m.put('weapon', 'echo', 40, -300);
  until(m, () => it.state === 'ground');
  const ox = it.x - gantry.x0;
  for (let i = 0; i < 300; i++) {
    m.step(p => { const dx = i < 150 ? 1.7 : -2.3, dy = i % 60 < 30 ? 2 : -2; p[1].x0 += dx; p[1].x1 += dx; p[1].y += dy; });
    assert.ok(Math.abs(it.x - gantry.x0 - ox) < 0.002 && Math.abs(it.y - (gantry.y - itemRadius(it))) < 0.002, 'no drift');
  }
  gantry.active = false;
  m.step();
  assert.equal(it.state, 'fall');
  until(m, () => it.state === 'ground');
  assert.equal(it.y, -itemRadius(it));
});

test('a platform rising into a falling item picks it up', () => {
  const m = new Fake({ stageId: 'foundry' }), it = m.put('weapon', 'echo', 690, -200);
  let i = 0;
  while (it.state !== 'ground') { m.step(p => { p[2].y -= 3.5; }); assert.ok(i++ < 80, 'caught by the lift'); }
  assert.ok(Math.abs(it.y - (m.stage.platforms[2].y - itemRadius(it))) < 0.002);
});

test('a ground item fades after its lifetime', () => {
  const m = new Fake(), it = m.put('weapon', 'echo', 0, -100);
  until(m, () => it.state === 'ground');
  m.run(T.items.life - 1);
  assert.equal(m.items.length, 1);
  m.step();
  assert.equal(m.items.length, 0);
  assert.equal(m.last(EV.ITEM_END).reason, 'expire');
});

// ---------------------------------------------------------------------------------------------------------------- pick up

test('the opening brings one Echo per fighter, soon and far apart', () => {
  for (const chars of [['sorrel', 'brannoc'], ['sorrel', 'brannoc', 'veyra', 'tavi']]) for (const stageId of ['sunspire', 'observatory', 'foundry', 'lantern']) for (let seed = 1; seed <= 6; seed++) {
    const m = new Fake({ weapons: true, stageId, seed, chars }), at = [];
    for (let i = 0; i < 480; i++) { m.step(); for (const ev of m.events) if (ev.type === EV.ITEM_SPAWN && ev.kind === 'weapon') at.push([i, ev.x]); }
    assert.ok(at.length >= chars.length, `${stageId}, seed ${seed}: ${at.length} for ${chars.length} fighters`);
    if (chars.length === 2) assert.ok(Math.abs(at[0][1] - at[1][1]) >= 250, `${stageId}, seed ${seed}: ${Math.round(Math.abs(at[0][1] - at[1][1]))} wu apart`);
  }
});

test('an Echo alternates between the two weapons, and the first choice depends on the seed', () => {
  const firsts = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const m = new Fake({ seed, chars: ['tavi', 'veyra'] }), f = m.moveTo(0, 0), got = [];
    for (let i = 0; i < 4; i++) {
      f.weapon = 'unarmed';
      m.put('weapon', 'echo', 10, -14, { state: 'ground', ground: 0, ox: 630, oy: -14 });
      m.press(0);
      got.push(f.weapon);
      assert.equal(m.last(EV.PICKUP).what, f.weapon);
      assert.deepEqual([f.state, f.lag, m.items.length], [ST.PICKUP, T.items.pickupLag, 0]);
      m.run(12);
    }
    assert.ok(getCharacter('tavi').weapons.includes(got[0]));
    assert.ok(got[0] !== got[1] && got[0] === got[2] && got[1] === got[3], got.join());
    firsts.add(got[0]);
    assert.equal(new Fake({ seed }).rng.next(), new Fake({ seed }).rng.next());
  }
  assert.equal(firsts.size, 2, 'both weapons come up as the first choice');
});

test('a weapon form stays for those who can wield it and changes for those who cannot', () => {
  const m = new Fake({ chars: ['veyra', 'tavi'] });
  m.moveTo(0, 0); m.put('weapon', 'blade', 0, -14, { state: 'ground', ground: 0, ox: 620, oy: -14 }); m.press(0);
  assert.equal(m.fighters[0].weapon, 'blade');
  m.moveTo(0, -300); m.moveTo(1, 0); m.fighters[1].lastWeapon = 'fists';
  m.put('weapon', 'blade', 0, -14, { state: 'ground', ground: 0, ox: 620, oy: -14 }); m.press(1);
  assert.equal(m.fighters[1].weapon, 'scythe', 'the one he did not hold last');
});

test('picking up while armed swaps, and the old weapon stays in the world', () => {
  const m = new Fake(), f = m.moveTo(0, 0);
  m.moveTo(1, 500); arm(f, 'bow');
  m.put('weapon', 'echo', 20, -14, { state: 'ground', ground: 0, ox: 640, oy: -14 });
  m.press(0);
  assert.equal(f.weapon, 'blade');
  assert.deepEqual(m.items.map(it => [it.kind, it.what, it.owner]), [['weapon', 'bow', 0]]);
  m.run(8); m.press(0);
  assert.notEqual(m.last(EV.PICKUP).what, 'bow', 'a quick second press does not grab the dropped one again');
  until(m, () => m.items.some(it => it.what === 'bow' && it.state === 'ground'));
});

test('the unarmed take weapons first, the armed take what is nearest', () => {
  const near = { state: 'ground', ground: 0, ox: 625, oy: -14 }, far = { state: 'ground', ground: 0, ox: 660, oy: -14 };
  const m = new Fake();
  m.moveTo(0, 0); m.put('gadget', 'orb', 5, -14, near); m.put('weapon', 'echo', 40, -14, far); m.press(0);
  assert.notEqual(m.fighters[0].weapon, 'unarmed'); assert.equal(m.fighters[0].gadget, '');
  const n = new Fake();
  n.moveTo(0, 0); arm(n.fighters[0], 'bow'); n.put('gadget', 'orb', 5, -14, { ...near }); n.put('weapon', 'echo', 40, -14, { ...far }); n.press(0);
  assert.deepEqual([n.fighters[0].weapon, n.fighters[0].gadget], ['bow', 'orb']);
});

test('reach: in the air, at the edge of the range, and a press that came a little early', () => {
  const m = new Fake(), f = m.moveTo(0, 0, -100);
  f.grounded = false; f.vx = 7;
  const it = m.put('weapon', 'echo', 55, -120, { vy: 0 });
  m.press(0);
  assert.notEqual(f.weapon, 'unarmed'); assert.equal(f.vx, 7, 'keeps its momentum'); assert.equal(it.dead, true);
  const n = new Fake(), g = n.moveTo(0, 0, -300);
  n.put('weapon', 'echo', 5, -14, { state: 'ground', ground: 0, ox: 625, oy: -14 });
  g.grounded = false;
  n.press(0);
  assert.equal(g.weapon, 'unarmed'); assert.ok(g.buf.pickup > 0, 'the press is kept');
  n.moveTo(0, 0, -60); n.step();
  assert.notEqual(g.weapon, 'unarmed');
  const far = new Fake(), h = far.moveTo(0, T.items.pickupRange + 1);
  far.put('weapon', 'echo', 0, -14, { state: 'ground', ground: 0, ox: 620, oy: -14 }); far.press(0);
  assert.equal(h.weapon, 'unarmed', 'just out of range');
});

test('two hands on one item: the nearer fighter gets it, whatever the player number', () => {
  const m = new Fake();
  m.moveTo(0, -50); m.moveTo(1, 12);
  m.put('weapon', 'echo', 0, -14, { state: 'ground', ground: 0, ox: 620, oy: -14 });
  for (const f of m.fighters) f.buf.pickup = T.buffer.pickup;
  m.step();
  assert.deepEqual(m.fighters.map(f => f.weapon !== 'unarmed'), [false, true]);
});

test('nobody can pick up while reeling, attacking or in hitstop', () => {
  for (const change of [{ hitstun: 9, state: ST.HURT }, { state: ST.ATTACK }, { hitstop: 5 }, { lag: 9 }]) {
    const m = new Fake(), f = Object.assign(m.moveTo(0, 0), change);
    m.put('weapon', 'echo', 0, -14, { state: 'ground', ground: 0, ox: 620, oy: -14 });
    m.press(0);
    assert.equal(f.weapon, 'unarmed');
  }
});

// ------------------------------------------------------------------------------------------------------------------ throw

test('throws leave the hand on tick 4 in all 8 directions, the gadget before the weapon', () => {
  const dirs = { [IN.RIGHT]: [1, 0], [IN.LEFT]: [-1, 0], [IN.UP]: [0, -1], [IN.DOWN]: [0, 1], [IN.RIGHT | IN.UP]: [1, -1], [IN.LEFT | IN.UP]: [-1, -1], [IN.RIGHT | IN.DOWN]: [1, 1], [IN.LEFT | IN.DOWN]: [-1, 1], 0: [1, 0] };
  for (const [bits, [dx, dy]] of Object.entries(dirs)) {
    const m = new Fake(), f = m.moveTo(0, 0, -300, 1);
    m.moveTo(1, 560); f.grounded = false; arm(f, 'blade'); f.gadget = 'orb';
    m.press(0, Number(bits));
    assert.equal(f.state, ST.THROW);
    m.run(3); assert.equal(m.items.length, 0); m.step();
    assert.deepEqual(m.items.map(it => it.what), ['orb'], 'gadget first'); assert.deepEqual([f.gadget, f.weapon], ['', 'blade']);
    until(m, () => f.state !== ST.THROW); assert.equal(f.state, ST.AIR); assert.equal(m.tick, 1 + T.items.throwLag);
    m.items.length = 0; f.face = 1;
    m.press(0, Number(bits)); m.run(4);
    const it = m.items[0], s = T.items.throwSpeed * (dx && dy ? Math.SQRT1_2 : 1);
    assert.deepEqual([it.what, it.state, it.owner, f.weapon, f.lastWeapon], ['blade', 'fly', 0, 'unarmed', 'blade']);
    assert.ok(Math.abs(it.vx - dx * s) < 0.01 && Math.abs(it.vy - dy * s) < 0.01, `${it.vx}, ${it.vy}`);
    assert.deepEqual([f.aimX, f.aimY, f.face], [dx, dy, dx || 1]);
  }
});

test('being hit before the release keeps the weapon', () => {
  const m = new Fake(), f = m.moveTo(0, 0);
  arm(f, 'blade'); m.press(0); m.run(2);
  f.state = ST.HURT; f.hitstun = 20; m.run(10);
  assert.deepEqual([f.weapon, m.items.length], ['blade', 0]);
});

test('a thrown weapon flies straight, arcs, hits once, falls, and lies there for anyone', () => {
  const m = new Fake(), f = m.moveTo(0, -300, 0, 1), v = m.moveTo(1, 120);
  arm(f, 'blade'); m.press(0); m.run(4);
  const it = m.items[0], y = it.y;
  m.run(T.items.throwGravityAfter - 1);
  assert.equal(it.y, y, 'level at first');
  until(m, () => m.count(EV.HIT) > 0, 40);
  const hit = m.last(EV.HIT);
  assert.deepEqual([hit.attacker, hit.victim, hit.source], [0, 1, 'throw']);
  assert.ok(Math.abs(v.damage - hit.dmg) < 1e-9 && v.damage > T.items.throwDmg * 0.9 && v.damage < T.items.throwDmg * 1.1, `${v.damage}% damage`);
  assert.equal(it.state, 'fall');
  until(m, () => it.state === 'ground');
  m.run(60);
  assert.equal(m.count(EV.HIT), 1);
  assert.ok(Math.abs(it.x - v.x) < 150, 'lands close to the victim');
  m.moveTo(0, it.x, -200); Object.assign(v, { hitstun: 0, hitstop: 0, state: ST.IDLE }); m.moveTo(1, it.x); m.press(1);
  assert.equal(v.weapon, 'blade'); assert.equal(m.last(EV.PICKUP).caught, false);
});

test('a miss arcs down and becomes a ground item; off the stage it is lost', () => {
  const m = new Fake(), f = m.moveTo(0, -500, 0, 1);
  m.moveTo(1, -500, -600); arm(f, 'bow'); m.press(0); m.run(4);
  const it = m.items[0]; until(m, () => it.state === 'ground');
  assert.ok(it.x > -150 && it.x < 250, `lands at ${it.x}`);
  m.moveTo(0, 560, 0, 1); arm(f, 'blade'); m.press(0); m.run(4);
  until(m, () => m.count(EV.ITEM_END, { what: 'blade', reason: 'lost' }) === 1);
});

test('thrown weapons pass allies, spare the thrower, and respect invulnerability', () => {
  const m = new Fake({ chars: ['sorrel', 'veyra', 'tavi'], teams: [0, 0, 1] }), f = m.moveTo(0, -300, 0, 1);
  m.moveTo(1, -150); m.moveTo(2, 0); m.fighters[2].invuln = 999; arm(f, 'blade'); m.press(0); m.run(60);
  assert.equal(m.count(EV.HIT), 0);
  const n = new Fake({ chars: ['sorrel', 'veyra'], teams: [0, 0], friendlyFire: true }), g = n.moveTo(0, -300, 0, 1);
  n.moveTo(1, -150); arm(g, 'blade'); n.press(0); n.run(30);
  assert.equal(n.count(EV.HIT), 1, 'friendly fire');
});

test('a flying weapon can be caught, even with an early press', () => {
  const m = new Fake(), f = m.moveTo(0, -300, 0, 1), v = m.moveTo(1, 0);
  arm(f, 'blade'); m.press(0); m.run(4);
  until(m, () => Math.abs(m.items[0].x - v.x) < 160);
  m.press(1); m.run(5);
  assert.deepEqual([v.weapon, v.damage, m.count(EV.HIT)], ['blade', 0, 0]);
  assert.equal(m.last(EV.PICKUP).caught, true);
});

test('a weapon thrown against a wall bounces back', () => {
  const m = new Fake(), f = m.moveTo(0, -700, 120, 1);
  f.grounded = false; arm(f, 'blade'); m.press(0); m.run(8);
  const it = m.items[0];
  assert.ok(it.x <= -620 - itemRadius(it) + 0.01 && it.vx < 0 && it.state === 'fall');
});

test('nothing ever enters a solid block, whatever corner it is thrown at', () => {
  const script = new Rng(31);
  for (const stageId of ['sunspire', 'lantern', 'foundry']) {
    const m = new Fake({ stageId }), solids = m.stage.platforms.filter(p => p.solid);
    m.wind = stageId === 'foundry' ? 0.24 : 0;
    m.moveTo(0, 0, -3000); m.moveTo(1, 0, -3000);
    for (let i = 0; i < 1500; i++) {
      // Start close to a corner of a block, outside of it, and aim roughly at it.
      const p = script.pick(solids), left = script.chance(0.5), cx = left ? p.x0 : p.x1, cy = script.chance(0.7) ? p.y : p.y + p.h;
      const x = cx + (left ? -1 : 1) * script.range(16, 90), y = cy + script.range(-90, 90), speed = script.range(1, 20), d = Math.hypot(cx - x, cy - y) + 1;
      const [kind, what, state] = script.pick([['weapon', 'blade', 'fly'], ['weapon', 'blade', 'fall'], ['weapon', 'echo', 'fall'], ['gadget', 'orb', 'fly'], ['gadget', 'bomb', 'fly'], ['gadget', 'mine', 'fly']]);
      const it = m.put(kind, what, x, y, { state, vx: (cx - x) / d * speed + script.range(-2, 2), vy: (cy - y) / d * speed + script.range(-2, 2), owner: 0, team: 0, life: 110 });
      const start = { what, state, x, y, vx: it.vx, vy: it.vy }, r = itemRadius(it);
      for (let k = 0; k < 90 && !it.dead; k++) {
        m.step();
        for (const b of solids) {
          const gap = Math.hypot(it.x - Math.max(b.x0, Math.min(b.x1, it.x)), it.y - Math.max(b.y, Math.min(b.y + b.h, it.y)));
          assert.ok(gap > r - 0.01, `${stageId}, tick ${k}: ${JSON.stringify(start)} is now at ${it.x}, ${it.y} (${it.state}), ${gap.toFixed(2)} from the block`);
        }
      }
      m.items.length = 0;
    }
  }
});

test('dropHeld leaves the things in the arena, or nowhere', () => {
  const m = new Fake(), f = m.moveTo(0, 0, -100);
  arm(f, 'blade'); f.gadget = 'mine'; dropHeld(m, f);
  assert.deepEqual([f.weapon, f.lastWeapon, f.gadget, m.items.length], ['unarmed', 'blade', '', 2]);
  m.items.length = 0; m.moveTo(0, 5000); arm(f, 'blade'); dropHeld(m, f);
  assert.deepEqual([f.weapon, m.items.length], ['unarmed', 0]);
});

// ---------------------------------------------------------------------------------------------------------------- gadgets

const toss = (m, i, what, dirs = 0) => { const f = m.fighters[i]; f.gadget = what; m.press(i, dirs); m.run(4); return m.items.at(-1); };

test('a bomb sticks to the first fighter, follows him and his turns, and explodes after its fuse', () => {
  const m = new Fake(), f = m.moveTo(0, -300, 0, 1), v = m.moveTo(1, -140, 0, -1);
  const it = toss(m, 0, 'bomb');
  until(m, () => it.state === 'stuck');
  assert.equal(it.stuckTo, 1); assert.equal(m.count(EV.GADGET, { phase: 'stick' }), 1);
  const [ox, dy] = [it.x - v.x, it.y - v.y];
  m.moveTo(1, 200, -80, 1); m.step();
  assert.ok(Math.abs(it.x - v.x + ox) < 0.002 && Math.abs(it.y - v.y - dy) < 0.002, 'mirrored with the facing');
  assert.equal(until(m, () => m.count(EV.GADGET, { phase: 'explode' }) === 1), T.items.bombFuse - 1);
  assert.deepEqual([m.items.length, m.count(EV.HIT, { victim: 1, source: 'gadget' }), m.count(EV.HIT, { victim: 0 })], [0, 1, 0]);
  assert.ok(m.count(EV.GADGET, { phase: 'tick' }) >= 6);
  assert.equal(f.damage, 0);
});

test('the blast reaches 90 wu, is radial, and hurts the thrower too', () => {
  for (const [dist, hits] of [[70, 1], [T.items.bombRadius + 24, 1], [T.items.bombRadius + 26, 0]]) {
    const m = new Fake(), f = m.moveTo(0, 0), v = m.moveTo(1, -dist);
    m.put('gadget', 'bomb', 0, -60, { state: 'stuck', stuckTo: -1, ground: 0, ox: 620, oy: -60, life: 1, owner: 0, team: 0 });
    m.step();
    assert.equal(m.count(EV.HIT, { victim: 1 }), hits, `${dist} wu away`);
    if (hits) assert.ok(v.vx < 0 || m.last(EV.HIT).angle > 90 || m.last(EV.HIT).angle < -90, 'thrown away from the blast');
    assert.equal(m.count(EV.HIT, { victim: 0 }), 1, 'the thrower stood in it'); assert.ok(f.damage > 10);
  }
});

test('a bomb sticks to floors, walls and undersides, rides platforms, and falls on with a burning fuse', () => {
  const m = new Fake({ stageId: 'foundry' }), lift = m.stage.platforms[2];
  const it = m.put('gadget', 'bomb', 690, -150, { state: 'fly', life: T.items.bombFuse, owner: 0, team: 0 });
  until(m, () => it.state === 'stuck');
  for (let i = 0; i < 20; i++) m.step(p => { p[2].y -= 3; });
  assert.ok(Math.abs(it.y - (lift.y - itemRadius(it))) < 0.002);
  lift.active = false; m.step();
  assert.equal(it.state, 'fly');
  const left = it.life; m.run(10); assert.equal(it.life, left - 10);
  const wall = m.put('gadget', 'bomb', 520, 100, { state: 'fly', vx: -15, owner: 0, team: 0, life: T.items.bombFuse }); m.run(4);
  assert.deepEqual([wall.state, wall.x], ['stuck', 480 + itemRadius(wall)]);
});

test('an orb bounces 4 times, then rolls off the edge', () => {
  const m = new Fake(), it = (m.moveTo(0, -900, -700), m.moveTo(1, 900, -700), m.put('gadget', 'orb', -150, -300, { state: 'fly', vx: 3, owner: 0, team: 0, life: T.items.orbLife }));
  until(m, () => it.ground >= 0 || it.dead);
  assert.equal(m.count(EV.GADGET, { phase: 'bounce' }), T.items.orbBounces);
  assert.equal(it.bounces, T.items.orbBounces);
  const n = new Fake(); n.moveTo(0, -900, -700); n.moveTo(1, 900, -700);
  const roll = n.put('gadget', 'orb', 560, -15, { state: 'fly', vx: 6, ground: 0, bounces: 4, owner: 0, team: 0, life: T.items.orbLife });
  until(n, () => roll.y > 100);
  until(n, () => roll.dead);
  assert.equal(n.last(EV.ITEM_END).reason, 'lost');
});

test('an orb hurts each fighter once per bounce and breaks when it is spent', () => {
  const m = new Fake(), v = m.moveTo(1, 0);
  m.moveTo(0, -500);
  const it = m.put('gadget', 'orb', -200, -60, { state: 'fly', vx: 12, vy: -3, owner: 0, team: 0, life: T.items.orbLife });
  until(m, () => m.count(EV.HIT) === 1);
  assert.ok(v.damage > T.items.orbDmg * 0.9 && v.damage < T.items.orbDmg * 1.1, `${v.damage}%`);
  assert.ok(it.vx < 0, 'bounces off');
  let log = null;
  for (let i = 0; i < 700 && !it.dead; i++) {
    const bounces = it.bounces, hits = m.count(EV.HIT);
    Object.assign(v, { hitstun: 0, hitstop: 0, state: ST.IDLE, vx: 0, vy: 0 }); m.moveTo(1, it.x, 0); // he cannot get away from it
    m.step();
    if (m.count(EV.HIT) > hits) { assert.notEqual(bounces, log, 'one hit per bounce'); log = bounces; }
  }
  assert.ok(it.dead); assert.ok(m.count(EV.HIT) >= 2 && m.count(EV.HIT) <= T.items.orbBounces + 1, `${m.count(EV.HIT)} hits`);
});

test('a mine plants, arms after 45 ticks, snaps on anyone in range and launches him upward', () => {
  const m = new Fake(), v = m.moveTo(1, 130);
  m.moveTo(0, -500);
  const it = m.put('gadget', 'mine', 0, -100, { state: 'fly', owner: 0, team: 0, life: T.items.mineLife });
  until(m, () => it.state === 'stuck');
  m.moveTo(1, 10);
  assert.equal(until(m, () => it.state === 'armed'), T.items.mineArm, 'standing on it is safe until it is armed');
  m.moveTo(1, T.items.mineRange + 27); m.run(5); assert.equal(it.state, 'armed', 'out of range');
  m.moveTo(1, T.items.mineRange + 20); m.step(); assert.equal(it.state, 'triggered');
  assert.equal(until(m, () => it.dead), T.items.mineDelay);
  const hit = m.last(EV.HIT);
  assert.deepEqual([hit.victim, hit.source], [1, 'gadget']); assert.ok(Math.abs(hit.angle + 90) <= 7, `angle ${hit.angle}`); assert.ok(v.damage > 13);
  assert.deepEqual(m.log.filter(e => e.type === EV.GADGET).map(e => e.phase), ['stick', 'arm', 'trigger', 'explode']);
});

test('a mine ignores allies and the invulnerable, and withers in the end', () => {
  const m = new Fake({ chars: ['sorrel', 'veyra', 'tavi'], teams: [0, 0, 1] });
  m.moveTo(0, -500); m.moveTo(1, 0); m.moveTo(2, 0); m.fighters[2].invuln = 1e6;
  m.put('gadget', 'mine', 0, -20, { state: 'fly', owner: 0, team: 0, life: T.items.mineLife });
  until(m, () => m.items.length === 0, 2000);
  assert.equal(m.count(EV.HIT), 0); assert.equal(m.last(EV.ITEM_END).reason, 'expire');
});

/** Put a fighter into the first active tick of an attack. */
function swing(m, i, id) {
  const f = m.fighters[i];
  startMove(m, f, id);
  f.move.phase = 1; f.move.pt = getMove(id).hits[0].from;
  return f;
}

test('swinging at an orb or a flying bomb knocks it away and changes its owner', () => {
  for (const [what, face] of [['orb', 1], ['orb', -1], ['bomb', 1]]) {
    const m = new Fake(), f = m.moveTo(0, 0, 0, face);
    m.moveTo(1, 500);
    const it = m.put('gadget', what, face * 50, -62, { state: 'fly', vx: -face * 6, vy: 0, owner: 1, team: 1, life: 300 });
    swing(m, 0, 'unarmed.slight');
    m.step();
    assert.deepEqual([it.owner, it.team, Math.sign(it.vx)], [0, 0, face], what); assert.ok(Math.abs(it.vx) > 8);
    assert.equal(m.count(EV.GADGET, { phase: 'bounce', owner: 0 }), 1);
    f.move = null; f.state = ST.IDLE;
    m.run(3); assert.equal(m.count(EV.HIT), 0, 'it does not hurt its new owner');
  }
  const m = new Fake(); m.moveTo(0, 0, 0, 1); m.moveTo(1, 500);
  const loose = m.put('gadget', 'orb', 45, -15, { state: 'ground', ground: 0, ox: 665, oy: -15 });
  swing(m, 0, 'unarmed.dlight'); m.step();
  assert.deepEqual([loose.state, loose.owner], ['fly', 0], 'a sweep also kicks an unclaimed orb off the floor'); assert.ok(loose.vy < -4);
});

// ------------------------------------------------------------------------------------------------------------ determinism

test('the same seed and the same presses give the same items on every tick', () => {
  const play = () => {
    const m = new Fake({ weapons: true, gadgets: true, stageId: 'foundry', chars: ['sorrel', 'veyra', 'tavi', 'oriane'], seed: 4242 }), script = new Rng(9), states = [];
    for (let i = 0; i < 6000; i++) {
      for (const f of m.fighters) {
        if (script.chance(0.05)) f.input = script.int(16);
        if (script.chance(0.08)) f.buf.pickup = T.buffer.pickup;
        if (f.state !== ST.HURT && script.chance(0.3) && m.items.length) { const it = script.pick(m.items); f.x = q(Math.max(-460, Math.min(460, it.x + script.range(-50, 50)))); }
        if (f.hitstun <= 0 && f.hitstop <= 0 && f.state === ST.HURT) f.state = ST.IDLE;
        f.y = 0; f.vx = 0; f.vy = 0;
      }
      m.step(p => { p[1].x0 = -110 + Math.abs(i % 400 - 200); p[1].x1 = p[1].x0 + 220; });
      states.push(JSON.stringify([m.items, m.drops, m.rng, m.fighters.map(f => [f.weapon, f.lastWeapon, f.gadget, f.damage])]));
    }
    return { states, log: m.log };
  };
  const a = play(), b = play();
  for (let i = 0; i < a.states.length; i++) assert.equal(a.states[i], b.states[i], `tick ${i}`);
  for (const type of [EV.PICKUP, EV.THROW, EV.HIT, EV.ITEM_LAND, EV.GADGET]) assert.ok(a.log.some(e => e.type === type), `${type} happened`);
  for (const s of a.states) assert.ok(!s.includes('null'), 'no NaN');
});

// ------------------------------------------------------------------------------------------------------- in the real match

test('real match: walk to the first Echo, pick it up, throw it, and the other one picks it up', () => {
  const m = new Match({ seed: 3, stageId: 'observatory', countdown: false, gadgets: false, slots: [{ charId: 'tavi' }, { charId: 'veyra' }] }), [a, b] = m.fighters, log = [];
  let before = 0;
  const step = (p0, p1 = 0) => { m.step([p0, p1]); before = p0; log.push(...m.events); };
  const toward = (f, x) => (x > f.x ? IN.RIGHT : IN.LEFT);
  for (let i = 0; i < 900 && a.weapon === 'unarmed'; i++) {
    const it = m.items[0];
    step(!it ? 0 : Math.abs(it.x - a.x) > 45 ? toward(a, it.x) : it.state === 'ground' && !(before & IN.PICKUP) ? IN.PICKUP : 0);
  }
  assert.ok(getCharacter('tavi').weapons.includes(a.weapon));
  const thrown = a.weapon;
  while (Math.abs(b.x - a.x) > 300) step(toward(a, b.x));
  step(0); step(IN.PICKUP | toward(a, b.x));
  for (let i = 0; i < 60; i++) step(0);
  const hit = log.find(e => e.type === EV.HIT);
  assert.deepEqual([a.weapon, hit.source, hit.weapon, hit.attacker, hit.victim, b.lastHitBy], ['unarmed', 'throw', thrown, 0, 1, 0]);
  assert.ok(b.damage > 8 && b.damage < 10);
  for (let i = 0; i < 600 && b.weapon === 'unarmed'; i++) { const it = m.items[0]; step(0, Math.abs(it.x - b.x) > 45 ? toward(b, it.x) : i % 8 ? 0 : IN.PICKUP); }
  assert.ok(getCharacter('veyra').weapons.includes(b.weapon), 'it changed into one of hers');
});

for (const stageId of ['sunspire', 'observatory', 'foundry', 'lantern']) {
  test(`real match: 60 seconds of four random players on ${stageId}, twice, hash by hash`, () => {
    const buttons = [[IN.PICKUP, 0.3], [IN.JUMP, 0.2], [IN.LIGHT, 0.25], [IN.HEAVY, 0.1], [IN.DODGE, 0.06], [IN.UP, 0.12], [IN.DOWN, 0.08]];
    const play = check => {
      const script = new Rng(21), hold = [0, 0, 0, 0], hashes = [];
      const m = new Match({ seed: 8, stageId, countdown: false, stocks: 0, timeLimit: 0, slots: ['sorrel', 'brannoc', 'tavi', 'oriane'].map(charId => ({ charId })) });
      for (let i = 0; i < 3600; i++) {
        for (let k = 0; k < 4; k++) {
          if (!script.chance(0.12)) continue;
          hold[k] = script.chance(0.6) ? (script.chance(0.5 - m.fighters[k].x / 2000) ? IN.RIGHT : IN.LEFT) : 0;
          for (const [bit, p] of buttons) if (script.chance(p)) hold[k] |= bit;
        }
        const alive = m.items.map(it => it.uid);
        m.step(hold);
        hashes.push(m.hash());
        if (check) check(m, alive);
      }
      return hashes;
    };
    const { l, r, b } = getStage(stageId).blast, seen = new Set();
    const first = play((m, alive) => {
      for (const it of m.items) {
        for (const k of ['x', 'y', 'vx', 'vy', 'spin', 'life', 'ox', 'oy']) assert.ok(Number.isFinite(it[k]), `${k} of ${JSON.stringify(it)}`);
        assert.ok(it.x >= l && it.x <= r && it.y <= b && it.y > -2500, 'inside the arena');
      }
      const left = new Set(m.items.map(it => it.uid)), ended = new Set(m.events.filter(e => e.type === EV.ITEM_END).map(e => e.uid));
      for (const uid of alive) assert.ok(left.has(uid) !== ended.has(uid), 'nothing vanishes without ITEM_END, nothing ends and stays');
      for (const e of m.events) seen.add(e.type === EV.HIT ? `HIT ${e.source}` : e.type);
    });
    assert.deepEqual(play(), first);
    for (const what of [EV.ITEM_SPAWN, EV.ITEM_LAND, EV.PICKUP, EV.THROW]) assert.ok(seen.has(what), `${what} happened`);
  });
}

test('one swing bats an orb once: no move juggles it into a victim tick after tick', () => {
  let batted = 0, hits = 0;
  for (const charId of ['brannoc', 'sorrel', 'maelis', 'veyra', 'tavi', 'oriane']) for (const weapon of ['unarmed', ...getCharacter(charId).weapons]) for (const slot of ['nlight', 'slight', 'dlight', 'nsig', 'ssig', 'dsig']) {
    for (const orbX of [10, 45, 90]) for (const victimX of [70, 110]) {
      const m = new Match({ seed: 5, stageId: 'observatory', countdown: false, weapons: false, gadgets: false, stocks: 0, timeLimit: 0, slots: [{ charId }, { charId: 'sorrel' }] }), [a, b] = m.fighters;
      arm(a, weapon); Object.assign(a, { x: 0, px: 0, face: 1 }); Object.assign(b, { x: victimX, px: victimX, face: -1 });
      const orb = Object.assign(createItem(m.nextUid(), 'gadget', 'orb', orbX, -15), { state: 'fly', owner: a.id, life: T.items.orbLife, vx: 0.8, ground: 0 });
      m.items.push(orb); startMove(m, a, slot.endsWith('sig') && weapon !== 'unarmed' ? `${charId}.${weapon}.${slot}` : `${weapon}.${slot}`);
      let last = -99, bats = 0;
      for (let i = 0; i < 70; i++) {
        const key = orb.hitLog[`s${a.id}`];
        m.step([0, 0]);
        if (orb.hitLog[`s${a.id}`] !== key) bats++;
        for (const ev of m.events) if (ev.type === EV.HIT && ev.moveId?.includes('orb')) { assert.ok(m.tick - last > 10, `${charId} ${weapon} ${slot}: orb hits ${m.tick - last} ticks apart`); last = m.tick; hits++; }
      }
      assert.ok(bats <= 1, `${charId} ${weapon} ${slot}: one swing batted ${bats} times`); batted += bats;
    }
  }
  assert.ok(batted > 100 && hits > 100, `the test must see something: ${batted} bats, ${hits} hits`);
});
