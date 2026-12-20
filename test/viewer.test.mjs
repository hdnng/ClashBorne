// The Animation Viewer: recordings must tell the truth about the simulation, and the screen must work with every device. Drawing goes to a canvas
// that swallows everything, which still finds every typing mistake in a drawing path.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, getCharacter } from '../src/data/characters.js';
import { T } from '../src/data/tuning.js';
import { allMoveIds, effectiveLengths, getMove } from '../src/sim/moves.js';
import { CATALOGUE, entriesOf, entryStatus } from '../src/anim/catalogue.js';
import { FOOT_CHANNELS } from '../src/anim/channels.js';
import { recordTake } from '../src/anim/take.js';
import { input } from '../src/input/index.js';

const entry = id => CATALOGUE.flatMap(g => g.entries).find(e => e.id === id);
const record = (charId, weapon, id, more = {}) => recordTake({ charId, weapon, entry: entry(id), ...more });
/** Somebody who can perform a move: the owner of a signature, any fighter with the weapon, or the mannequin. */
const performer = move => move.charId ?? CHARACTERS.find(c => c.weapons.includes(move.weapon))?.id ?? 'sorrel';
const count = (take, phase) => take.frames.filter(f => f.phase === phase && !f.charging).length;

// ── Recordings ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('a recorded attack has exactly the phases and hit windows of its frame data', () => {
  for (const id of allMoveIds()) {
    const move = getMove(id), charId = performer(move), take = record(charId, move.weapon, move.slot), [s, a, r] = effectiveLengths(move, getCharacter(charId).stats.dex);
    assert.deepEqual(take.lens, [s, a, r], id);
    assert.equal(count(take, 0), s, `${id}: startup`);
    assert.equal(take.frames[take.origin].pt, 0, `${id}: begins on its origin`); assert.equal(take.frames[take.origin].phase, 0, id);
    if (!move.untilLand) assert.equal(count(take, 1), a, `${id}: active`);
    if (!move.air) assert.equal(count(take, 2), r, `${id}: recovery`); else assert.ok(count(take, 2) <= r, `${id}: a landing may cut the recovery short`);
    move.hits.forEach((hit, i) => {
      const first = take.frames.findIndex(f => f.phase === 1 && f.live.includes(i));
      if (!move.untilLand) assert.equal(first, take.origin + s + hit.from, `${id}: hit ${i} begins`);
      if (hit.ticks.length) assert.ok(take.frames[first].hits.length > 0, `${id}: hit ${i} has its real shapes`);
    });
    assert.ok(take.parts.every((p, i) => p.to > p.from && p.from === (take.parts[i - 1]?.to ?? 0)) && take.parts.at(-1).to === Math.ceil(take.total), `${id}: the blocks of the timeline cover every tick once`);
  }
});

test('holding the button makes the wind-up longer and nothing else', () => {
  const quick = record('brannoc', 'unarmed', 'ssig'), full = record('brannoc', 'unarmed', 'ssig', { charge: T.combat.chargeTicks });
  assert.equal(full.frames.filter(f => f.charging).length, T.combat.chargeTicks);
  for (const phase of [0, 1, 2]) assert.equal(count(full, phase), count(quick, phase));
});

test('whatever is repeated ends as it began: same pose, same feet', () => {
  const feet = new Set(FOOT_CHANNELS);
  for (const [charId, weapon, id] of [['sorrel', 'unarmed', 'idle'], ['sorrel', 'blade', 'nlight'], ['veyra', 'blade', 'slight'], ['mannequin', 'blade', 'slash'], ['tavi', 'unarmed', 'startStop'], ['oriane', 'unarmed', 'turn'],
    ['brannoc', 'unarmed', 'jump'], ['maelis', 'unarmed', 'tumble'], ['sorrel', 'unarmed', 'taunt'], ['tavi', 'unarmed', 'dash'], ['veyra', 'unarmed', 'dodgeDir']]) {
    const take = record(charId, weapon, id), [first] = take.frames, last = take.frames[take.total], label = `${charId} ${id}`;
    assert.equal(take.cut, false, label);
    first.cur.v.forEach((v, c) => { const d = Math.abs(((last.cur.v[c] - v + 540) % 360) - 180); assert.ok(d < (feet.has(c) ? 1.5 : 0.01), `${label}: channel ${c} is off by ${d.toFixed(2)}`); });
    assert.equal(last.face, first.face, label);
  }
});

test('walk and run: legs alternate, the four poses come in order, and planted feet hardly move', () => {
  for (const { id: charId, weapons } of CHARACTERS) for (const weapon of ['unarmed', ...weapons]) for (const gait of ['walk', 'run']) {
    const take = record(charId, weapon, gait), { poses, duty, lift } = take.cycle, label = `${charId} ${weapon} ${gait}`;
    assert.ok(take.drift < 0.6, `${label}: slips ${take.drift.toFixed(2)} wu in one tick`);
    assert.ok(poses.contact < poses.down && poses.down < poses.passing && poses.passing < poses.up && poses.up < 0.5, `${label}: ${JSON.stringify(poses)}`);
    assert.ok(gait === 'run' ? duty < 0.5 : duty > 0.5, `${label}: a run leaves the ground, a walk never does (${duty.toFixed(2)})`);
    const n = lift[0].length - 1, half = n / 2, worst = Math.max(...Array.from({ length: half }, (_, i) => Math.abs(lift[0][i] - lift[1][i + half])));
    assert.ok(worst < 2.5, `${label}: the far leg does what the near one did half a cycle earlier (off by ${worst.toFixed(1)})`);
    assert.ok(take.plants.length >= take.laps * 2 - 1, `${label}: ${take.plants.length} footprints in ${take.laps} cycles`);
  }
});

test('a take can be watched in any direction', () => {
  for (const id of ['run', 'nlight', 'idle']) {
    const take = record('sorrel', 'blade', id), a = { i: 0, alpha: 0, lap: 0 }, b = { i: 0, alpha: 0, lap: 0 }, place = q => { const f = take.frames[q.i]; return f.px + (f.x - f.px) * q.alpha + q.lap * take.dx; };
    for (const t of [-take.total, -3, 0, 1, 7, Math.floor(take.total), take.total + 2, take.total * 3 + 5]) { take.at(t - 1e-6, a); take.at(t + 1e-6, b); assert.ok(Math.abs(place(a) - place(b)) < 1e-3, `${id}: jumps by ${(place(b) - place(a)).toFixed(3)} at ${t}`); }
  }
  // Standing on a tick shows that tick, also what changes from one moment to the next.
  const thrown = record('sorrel', 'bow', 'throw'), gone = thrown.frames.findIndex(f => f.weapon === 'unarmed'), q = { i: 0, alpha: 0, lap: 0 };
  assert.equal(thrown.frames[gone].items.length, 1, 'the bow flies on the very tick on which it leaves the hand');
  for (const t of [0, gone - 1, gone, gone + 1]) { thrown.at(t, q); assert.equal(q.i, t); assert.equal(q.alpha, 1); }
  const once = record('sorrel', 'blade', 'nlight'), again = record('sorrel', 'blade', 'nlight');
  assert.deepEqual(once.frames.map(f => [f.x, f.y, ...f.cur.v]), again.frames.map(f => [f.x, f.y, ...f.cur.v]), 'the same performance every time');
});

// ── The screen ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A 2D context that accepts everything. The one pixel it knows of keeps the part baker happy. */
const context = canvas => new Proxy({ canvas, globalAlpha: 1, epoch: 0 }, {
  get: (own, key) => {
    if (key in own) return own[key];
    if (key === 'measureText') return str => ({ width: str.length * 7 });
    if (key === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    if (key === 'getImageData') return (_x, _y, w, h) => { const data = new Uint8ClampedArray(w * h * 4); data[(Math.floor(h / 2) * w + Math.floor(w / 2)) * 4 + 3] = 255; return { data }; };
    if (String(key).startsWith('create')) return () => ({ addColorStop() {}, setTransform() {} });
    return (...args) => { for (const v of args) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${String(key)} got ${v}`); };
  },
  set: (own, key, value) => { own[key] = value; return true; },
});
const makeCanvas = () => { const c = { width: 300, height: 150, addEventListener() {} }, g = context(c); c.getContext = kind => (kind === '2d' ? g : null); return c; };
globalThis.document ??= { createElement: makeCanvas };
/** Paths and matrices that take any call. Matrix calls can be chained. */
const stub = chained => class { constructor() { const self = new Proxy(this, { get: (o, k) => (k in o ? o[k] : () => (chained ? self : undefined)) }); return self; } };
globalThis.Path2D ??= stub(false); globalThis.DOMMatrix ??= stub(true);

const { ViewerScreen } = await import('../src/ui/screens/viewer.js');

/** The viewer on a stand-in for the app. @param {Object} [params] as in app.open('viewer', params) */
async function open(params = {}, memory = {}) {
  const heard = [], app = {
    scale: 0.4, backs: 0, memory, heard, toasts: [], play() {}, invalidate() {}, back() { app.backs++; }, toast(m) { app.toasts.push(m); }, breathe: async () => {}, backdrop: { update() {}, draw() {} },
    settings: { recall: (k, d) => memory[k] ?? d, remember: (k, v) => { memory[k] = structuredClone(v); } }, audio: { handle: ev => heard.push(ev.type) },
  };
  const screen = new ViewerScreen(app); app.top = screen;
  await screen.load(params); screen.enter(params);
  const world = context({}), ui = context({});
  const run = (n = 1) => { for (let i = 0; i < n; i++) screen.update(); ui.epoch++; screen.drawWorld(world, 0.5); screen.drawUi(ui, 0.5); screen.drawUi(ui, 0.75); return screen; };
  const press = (type, code = '') => { screen.action({ type, repeat: false, device: 'kb1', code }); return run(); };
  return { app, screen, run, press };
}

test('viewer: every entry of every group can be shown, drawn and stepped through', async () => {
  for (const [char, weapon, everything] of [['sorrel', 'blade', true], ['sorrel', 'bow', false], ['mannequin', 'blade', false], ['brannoc', 'unarmed', false]]) {
    const { screen, run } = await open({ char, weapon, bones: everything, hits: true, onion: everything, trail: true });
    for (const group of CATALOGUE) for (const e of entriesOf(char, weapon, group.id)) {
      if (!everything && !['attacks', 'signatures'].includes(group.id)) continue; // the rest looks the same to the code
      screen.state.group = group.id; screen.fill(e.id, true);
      assert.equal(screen.entry.id, e.id);
      screen.seek(Math.floor(screen.take.total * 0.6)); run();
      const { time } = screen; screen.step(1); screen.step(-1); assert.equal(screen.time, time, `${char} ${weapon} ${e.id}`);
    }
  }
});

test('viewer: play, pause, step, speed and repeat', async () => {
  const { screen, run, press } = await open({ char: 'sorrel', weapon: 'blade', clip: 'nlight' });
  run(10); assert.equal(screen.time, 10, 'plays at once');
  press('alt'); assert.equal(screen.playing, false);
  press('any', 'Period'); assert.equal(screen.time, 11 - 1 + 1); press('any', 'Comma'); press('any', 'Comma'); assert.equal(screen.time, 9);
  press('any', 'B7'); assert.equal(screen.time, 10, 'the right trigger steps too');
  screen.speed.set(0.25); press('alt'); run(8); assert.ok(Math.abs(screen.time - 12.25) < 1e-9, `a quarter of the speed: ${screen.time}`);
  screen.state.loop = false; screen.speed.set(2); run(200);
  assert.equal(screen.playing, false); assert.equal(screen.time, screen.take.total - 1, 'without repeat it stops on the last tick');
  press('alt'); assert.ok(screen.playing && screen.time < 5, 'and starts again from the beginning');
  for (const v of [0.05, 2]) { screen.speed.set(v); assert.equal(screen.state.speed, v); }
  screen.speed.set(0); assert.equal(screen.state.speed, 0.05); screen.speed.set(9); assert.equal(screen.state.speed, 2);
});

test('viewer: the playhead can be dragged, and shows the tick under the mouse', async () => {
  const { screen, run } = await open({ char: 'sorrel', weapon: 'blade', clip: 'nlight' }), { line } = screen;
  run(40);
  for (const tick of [0, 7, 20]) { // put the mouse where the line stands on that tick
    screen.seek(tick); run(); const y = line.y + 40, x = line.left + line.place(tick) + line.lean(y);
    screen.seek(30); screen.pointer('down', x, y); screen.pointer('up', x, y); run();
    assert.equal(screen.time, tick); assert.equal(screen.playing, false);
  }
  const y = line.y + 40, at = t => line.left + line.place(t) + line.lean(y);
  screen.pointer('down', at(5), y); screen.pointer('move', at(12), y); assert.equal(screen.time, 12, 'follows while the button is down'); screen.pointer('up', at(12), y);
  screen.state.group = 'movement'; screen.fill('run', true); run(); screen.seek(20);
  screen.pointer('down', line.left + line.span * 0.5 + line.lean(y), y); screen.pointer('up', 0, 0);
  const { p } = screen.take.frames[screen.time]; assert.ok(Math.abs(p - 0.5) < 0.03, `the middle of a cycle is the contact of the far foot: ${p}`);
});

test('viewer: fighters, loadouts and groups', async () => {
  const { screen, run, press } = await open({ char: 'sorrel', weapon: 'blade', clip: 'slight' });
  run(2); assert.equal(screen.state.group, 'attacks');
  screen.crests.choose(screen.roster.indexOf('veyra')); run(8);
  assert.equal(screen.state.weapon, 'blade', 'keeps a weapon both of them know'); assert.equal(screen.entry.id, 'slight'); assert.equal(screen.take.frames[0].weapon, 'blade');
  screen.loadout.choose(0); run(8); assert.equal(screen.take.frames[0].weapon, 'unarmed');
  press('tabL'); run(6); assert.equal(screen.state.group, 'acting'); press('tabR'); run(6); assert.equal(screen.state.group, 'attacks'); assert.equal(screen.entry.id, 'slight', 'comes back to the last one looked at');
  for (const g of CATALOGUE) assert.ok(g.entries.every(e => entryStatus('sorrel', 'blade', e) || g.id === 'attacks' || g.id === 'signatures'), `${g.id}: everything exists`);
  screen.state.group = 'signatures'; screen.fill('nsig', true); run(); assert.ok(screen.chips.charge.enabled);
  const { total } = screen.take; screen.chips.charge.flip(); run(); assert.equal(screen.take.total, total + T.combat.chargeTicks);
  screen.state.group = 'movement'; screen.fill('run', true); run(); assert.equal(screen.chips.charge.enabled, false);
});

test('viewer: in place or on the move, zoom, pan, full view, and everything is remembered', async () => {
  const memory = {}, { app, screen, run, press } = await open({ char: 'sorrel', weapon: 'blade', clip: 'run' }, memory), { table } = screen;
  run(30);
  const x = () => { table.take.at(screen.time, table.spot); const f = table.take.frames[table.spot.i]; return f.x - table.cam.x; };
  const near = x(); run(5); assert.ok(Math.abs(x() - near) < 12, 'a run is watched in place at first: the ground moves'); press('any', 'Digit6'); assert.equal(screen.state.placeGait, false); run(30);
  const before = x(); run(4); assert.ok(x() - before > 20, 'now the fighter crosses the sheet');
  screen.pointer('wheel', 660, 300, -1); assert.ok(table.zoom.target > 1); screen.pointer('down', 660, 300); screen.pointer('move', 700, 320); screen.pointer('up', 700, 320); assert.ok(screen.playing, 'moving the sheet is not a click');
  screen.pointer('down', 660, 300); screen.pointer('up', 660, 300); assert.equal(screen.playing, false, 'a click is');
  press('any', 'Digit0'); assert.equal(table.looking, false);
  input.keys.add('ShiftLeft').add('ArrowLeft'); screen.action({ type: 'left', repeat: false, device: 'kb2', code: 'ArrowLeft' }); run(5); input.keys.clear(); assert.ok(table.panX.target > 40, 'Shift and an arrow move the picture');
  press('alt2'); assert.ok(screen.bare); const { time } = screen; press('right'); assert.equal(screen.time, Math.round(time) + 1); press('back'); assert.equal(screen.bare, false); assert.equal(app.backs, 0); press('back'); assert.equal(app.backs, 1);
  screen.leave();
  const again = await open({}, memory); assert.equal(again.screen.entry.id, 'run'); assert.equal(again.screen.state.char, 'sorrel'); assert.equal(again.screen.state.placeGait, false);
});

test('viewer: you hear what happens, but only forward and only with sound on', async () => {
  const { app, screen, run } = await open({ char: 'sorrel', weapon: 'blade', clip: 'run' });
  run(50); const steps = app.heard.length; assert.ok(steps >= 3, `${steps} sounds in two cycles`);
  app.heard.length = 0; for (let i = 0; i < 30; i++) screen.step(-1); assert.equal(app.heard.length, 0);
  for (let i = 0; i < 30; i++) screen.step(1); assert.ok(app.heard.length >= 2);
  app.heard.length = 0; screen.chips.sound.flip(); screen.toggle(); run(50); assert.equal(app.heard.length, 0);
});
