// The parts of the interface that are plain logic: adaptive resolution, the custom alphabet, focus movement, the curtain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Resolution, SCALES } from '../src/ui/resolution.js';
import { hasGlyphs, letterWidth } from '../src/ui/lettering.js';
import { CLOSED, COVER, REVEAL, Wipe } from '../src/ui/wipe.js';
import { Screen } from '../src/ui/screen.js';
import { Button, Choice, List, Slider, Tabs, Toggle } from '../src/ui/widgets.js';
import { CHARACTERS } from '../src/data/characters.js';
import { STAGES } from '../src/data/stages/index.js';
import { BODY, IN, ST } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';

// ---- adaptive resolution ----------------------------------------------------------------------------------------------

/** A machine whose frame time follows the pixel count, rounded up to whole display frames. */
const machine = (cpu, gpu, hz = 60) => scale => Math.ceil(Math.max(cpu, gpu * scale * scale) / (1000 / hz)) * (1000 / hz);
function settle(ms, reports = 400) {
  const r = new Resolution(), seen = [];
  for (let i = 0; i < reports; i++) { r.report(ms(r.scale)); seen.push(r.scale); }
  return { r, seen, changes: seen.filter((s, i) => i && s !== seen[i - 1]).length };
}

test('resolution: a fast machine keeps every pixel', () => {
  const { changes, r } = settle(machine(4, 12));
  assert.equal(changes, 0);
  assert.equal(r.scale, 1);
});

test('resolution: a weak graphics chip gets exactly as few pixels as it needs', () => {
  const { r, seen } = settle(machine(4, 28), 60);
  assert.equal(r.scale, 0.72, '28 ms of pixel work fits into 16.7 ms at 72%');
  assert.ok(seen.indexOf(0.72) <= 8, 'within four seconds');
});

test('resolution: steps up are tried, and less and less often when they fail', () => {
  const { changes } = settle(machine(4, 28), 2400);       // 20 minutes
  assert.ok(changes > 4 && changes < 40, `${changes} changes`);
});

test('resolution: when pixels are not the problem they come back', () => {
  for (const ms of [machine(30, 5), machine(4, 8, 50)]) { // slow processor; a 50 Hz display
    const { r, seen } = settle(ms);
    assert.equal(r.scale, 1);
    assert.ok(seen.slice(40).every(s => s === 1), 'and it does not try again and again');
  }
});

test('resolution: recovers after a heavy scene, and quality overrides it', () => {
  const r = new Resolution();
  for (let i = 0; i < 20; i++) r.report(machine(4, 40)(r.scale));
  assert.equal(r.scale, SCALES.at(-1));
  for (let i = 0; i < 400; i++) r.report(machine(4, 8)(r.scale));
  assert.equal(r.scale, 1);
  r.setQuality('low');
  assert.equal(r.scale, SCALES.at(-1));
  assert.equal(r.report(100), false);
  r.setQuality('high');
  assert.equal(r.scale, 1);
});

// ---- alphabet -----------------------------------------------------------------------------------------------------------

test('the custom alphabet covers everything that is set in it', () => {
  const strings = ['0123456789%', 'PRESS ANY KEY', 'CLICK TO START', 'LEAVE THIS MATCH?', 'GO! GAME! TIME!', '5:59', '∞', 'TRAINING', 'OUT',
    ...CHARACTERS.flatMap(c => [c.short, c.name, `${c.short} wins`]), ...STAGES.map(s => s.name)];
  for (const s of strings) assert.ok(hasGlyphs(s.toUpperCase()), s);
  assert.ok(letterWidth('WIDE') > letterWidth('TILT'));
  assert.equal(letterWidth('AB', 50), letterWidth('AB', 100) / 2);
});

// ---- curtain --------------------------------------------------------------------------------------------------------------

test('a transition takes less than 450 ms and swaps exactly once, fully covered', () => {
  const w = new Wipe();
  let swaps = 0, at = -1, t = 0;
  w.start(1, () => { swaps++; at = t; assert.equal(w.state, 'closed'); });
  while (w.active) { t++; w.update(); assert.ok(t < 100); }
  assert.equal(swaps, 1);
  assert.equal(at, COVER);
  assert.ok(t * 1000 / 60 < 450, `${t} ticks`);
  assert.equal(t, COVER + CLOSED + REVEAL);
});

test('the curtain stays closed while the next screen loads', () => {
  const w = new Wipe();
  w.start(1, () => { w.hold = true; });
  for (let i = 0; i < 300; i++) w.update();
  assert.equal(w.state, 'closed');
  assert.ok(w.blocks);
  w.hold = false;
  for (let i = 0; i < CLOSED + REVEAL + 1; i++) w.update();
  assert.equal(w.active, false);
});

// ---- widgets and focus ------------------------------------------------------------------------------------------------------

/** Just enough of an app for a screen without a canvas. */
const fakeApp = () => { const app = { sounds: [], backs: 0, play: id => app.sounds.push(id), invalidate() {}, back: () => app.backs++, backdrop: { update() {} } }; return app; };
const press = (screen, type, repeat = false) => screen.action({ type, repeat, device: 'kb1', code: '' });

test('focus moves to the neighbour you would point at, and wraps vertically', () => {
  const s = new Screen(fakeApp()), at = (x, y, o = {}) => s.add(new Button({ x, y, w: 100, h: 30, ...o }));
  const a = at(0, 0), b = at(0, 50), off = at(0, 100, { enabled: false }), c = at(0, 150), right = at(200, 50);
  assert.equal(s.current, a);
  press(s, 'down'); assert.equal(s.current, b);
  press(s, 'down'); assert.equal(s.current, c, 'skips a disabled one');
  assert.notEqual(s.current, off);
  press(s, 'down', true); assert.equal(s.current, c, 'holding the key stops at the end');
  press(s, 'down'); assert.equal(s.current, a, 'a fresh press wraps');
  press(s, 'down'); press(s, 'right'); assert.equal(s.current, right);
  press(s, 'right'); assert.equal(s.current, right, 'no sideways wrap');
  press(s, 'left'); assert.equal(s.current, b);
});

test('every widget reacts to the buttons it advertises', () => {
  const app = fakeApp(), s = new Screen(app), log = [];
  const only = w => { s.remove(s.widgets); return s.add(w); };
  only(new Button({ onPress: () => log.push('pressed') }));
  press(s, 'ok'); press(s, 'ok', true);
  assert.deepEqual(log, ['pressed'], 'holding the key presses once');

  const slider = only(new Slider({ value: 0.5, onChange: v => log.push(v) }));
  press(s, 'right'); press(s, 'left'); press(s, 'left');
  assert.deepEqual(log.slice(1), [0.55, 0.5, 0.45]);
  for (let i = 0; i < 30; i++) press(s, 'left', true);
  assert.equal(slider.value, 0);

  const toggle = only(new Toggle({ value: false }));
  press(s, 'ok'); assert.equal(toggle.value, true);
  press(s, 'right'); assert.equal(toggle.value, true, 'right means on');
  press(s, 'left'); assert.equal(toggle.value, false);

  const choice = only(new Choice({ value: 'b', options: [['a', 'A'], ['b', 'B'], ['c', 'C']] }));
  press(s, 'right'); press(s, 'right'); assert.equal(choice.value, 'a');
  press(s, 'left'); assert.equal(choice.value, 'c');

  const tabs = only(new Tabs({ items: ['1', '2', '3'], enabledAt: i => i !== 1 }));
  press(s, 'tabR'); assert.equal(tabs.index, 2, 'skips a disabled page');
  press(s, 'tabR'); assert.equal(tabs.index, 0);

  const list = only(new List({ h: 72, rowH: 36, items: [{ label: 'a' }, { label: 'b' }, { label: 'c' }], onPress: i => log.push(`row ${i}`) }));
  press(s, 'down'); press(s, 'down'); press(s, 'ok');
  assert.equal(list.index, 2);
  assert.equal(log.at(-1), 'row 2');
  for (let i = 0; i < 60; i++) list.update();
  assert.equal(list.scroll.value, 1, 'the selection is scrolled into view');
  press(s, 'back');
  assert.equal(app.backs, 1);
  assert.ok(app.sounds.includes('ui.back') && app.sounds.includes('ui.ok') && app.sounds.includes('ui.move'));
});

test('a mouse click needs press and release on the same widget; dragging a slider follows the mouse', () => {
  const s = new Screen(fakeApp());
  let hits = 0;
  s.add(new Button({ x: 0, y: 0, w: 100, h: 40, onPress: () => hits++ }));
  s.pointer('down', 50, 20); s.pointer('up', 300, 300);
  assert.equal(hits, 0);
  s.pointer('down', 50, 20); s.pointer('up', 52, 22);
  assert.equal(hits, 1);
  const slider = s.add(new Slider({ x: 0, y: 100, w: 600, h: 48, value: 0 })), { x, w } = slider.track;
  s.pointer('down', x + w / 2, 120);
  assert.ok(Math.abs(slider.value - 0.5) < 0.03);
  s.pointer('move', x + w * 2, 500);
  assert.equal(slider.value, 1);
  s.pointer('up', x + w * 2, 500);
});

// ---- HUD over a real match --------------------------------------------------------------------------------------------------

/** A canvas context that only counts what is asked of it. */
function countingContext(calls) {
  return new Proxy({}, {
    get(own, key) {
      if (key in own) return own[key];
      if (key === 'measureText') return s => ({ width: s.length * 9 });
      if (key === 'getImageData') return (_x, _y, width, height) => { // one dot in the middle: pictures are cut to what is on them
        const data = new Uint8ClampedArray(width * height * 4);
        data[(width * (height >> 1) + (width >> 1)) * 4 + 3] = 255;
        return { width, height, data };
      };
      if (key === 'getTransform') return () => ({ a: 1, d: 1, e: 0, f: 0 });
      if (String(key).startsWith('create')) return () => ({ addColorStop() {}, setTransform() {} });
      return () => { calls[key] = (calls[key] ?? 0) + 1; };
    },
    set(own, key, value) { own[key] = value; return true; },
  });
}

/** Run `body` where canvases exist but nothing is painted on them. */
async function withCanvas(body) {
  const before = { document: globalThis.document, Path2D: globalThis.Path2D, DOMMatrix: globalThis.DOMMatrix }, path = countingContext({}), matrix = new Proxy({}, { get: () => () => matrix });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: kind => (kind === '2d' ? countingContext({}) : null) }) };
  globalThis.Path2D = class { constructor() { return path; } };
  globalThis.DOMMatrix = class { constructor() { return matrix; } };
  try { await body(); } finally { Object.assign(globalThis, before); }
}

test('the HUD survives whole matches, redraws little, and stays inside the GPU budget', () => withCanvas(async () => {
  const { Hud } = await import('../src/ui/hud.js');
  const { Match } = await import('../src/sim/match.js');
  const { PHASE } = await import('../src/sim/constants.js');
  const { Rng } = await import('../src/sim/rng.js');
  const camera = { zoom: 0.7, toScreen: (x, y, _a, out) => { out.x = 640 + x * 0.7; out.y = 430 + y * 0.7; return out; } };
  for (const [n, mode, stocks, timeLimit] of [[2, '1v1', 3, 1500], [3, 'ffa', 7, 1500], [4, '2v2', 2, 0], [2, 'training', 0, 0]]) {
    const match = new Match({ seed: n, mode, stocks, timeLimit, slots: Array.from({ length: n }, (_, i) => ({ charId: CHARACTERS[i].id, team: mode === '2v2' ? i % 2 : i, control: i ? 'bot' : 'human' })) });
    const hud = new Hud(match.config), rng = new Rng(n), calls = {}, g = countingContext(calls);
    g.epoch = 1;
    let fills = 0, frames = 0, worst = 0, over = 0;
    for (let t = 0; t < 2400 && over < 60; t++) {
      match.step(match.fighters.map(() => rng.int(2048) & rng.int(2048)));
      for (const ev of match.events) hud.handle(ev, match);
      if (rng.chance(0.06)) { // more punches than random buttons would land
        const victim = rng.int(n), f = match.fighters[victim];
        f.damage += 9;
        hud.handle({ type: 'HIT', attacker: (victim + 1) % n, victim, dmg: 9, strength: rng.int(4), hitstun: 20, angle: rng.range(-180, 180), x: f.x, y: f.y - 60 }, match);
      }
      hud.update(match);
      calls.stroke = calls.strokeText = calls.clip = calls.fill = 0;
      hud.draw(g, match, { camera, alpha: 0.5 });
      worst = Math.max(worst, calls.stroke + calls.strokeText + calls.clip);
      fills += calls.fill; frames++;
      if (match.phase === PHASE.OVER) over++;
    }
    // After the browser lost all pictures everything is drawn again, and nothing else changes.
    const state = () => JSON.stringify([hud.t, hud.cards.map(c => [c.shown, c.target, c.stocks, c.mood, c.alert]), hud.word?.t, hud.banner?.t, hud.timer.label]), was = state();
    hud.repaint();
    assert.equal(state(), was);
    assert.ok(hud.cells.every(c => c.dirty));
    assert.ok(worst <= 1, `${mode}: ${worst} strokes and clips in one frame`); // the bolt inside an announcer word
    assert.ok(fills / frames < 60, `${mode}: ${(fills / frames).toFixed(1)} fills per frame`);
    // Nothing changed and nothing moves on an empty screen: nothing is drawn.
    const quiet = new Hud({ ...match.config, countdown: false });
    const still = { ...match, phase: PHASE.PLAY, clock: 0, fighters: match.fighters.map(f => ({ ...f, damage: 0, dodgeCd: 0, out: true, stocks: 2 })) };
    for (let i = 0; i < 40; i++) { quiet.update(still); quiet.draw(g, still, { camera }); }
    calls.fill = calls.drawImage = 0;
    for (let i = 0; i < 20; i++) { quiet.update(still); quiet.draw(g, still, { camera }); }
    assert.equal(calls.fill + calls.drawImage, 0, `${mode}: an unchanged HUD must cost nothing`);
  }
}));

// ---- the input tester --------------------------------------------------------------------------------------------------------

const KEY = { left: IN.LEFT, right: IN.RIGHT, up: IN.UP, down: IN.DOWN, jump: IN.JUMP, light: IN.LIGHT, heavy: IN.HEAVY, dodge: IN.DODGE, pickup: IN.PICKUP, dash: IN.DASH, taunt: IN.TAUNT };

test('the input tester: whatever is pressed happens, for every character, and there is always something to pick up', () => withCanvas(async () => {
  const { Director } = await import('../src/ui/director.js');
  const { ROOM, drill } = await import('../src/ui/tester.js');
  for (const [i, { id, weapons }] of CHARACTERS.entries()) {
    const d = new Director(drill(id, weapons.find(w => w !== 'bow'), CHARACTERS[(i + 1) % CHARACTERS.length].id)), { hero } = d;
    const press = (keys, ticks = 5, then = 100) => {
      const seen = [];
      for (let t = 0; t < ticks + then; t++) { d.bits[0] = t < ticks ? keys.reduce((b, k) => b | KEY[k], 0) : 0; d.step(); seen.push(...d.seen); }
      return type => seen.filter(e => e.type === type);
    };
    press([], 0, 2);
    assert.ok(hero.weapon !== 'unarmed', `${id} begins armed`);
    press(['right'], 30); assert.ok(hero.x > 60 && hero.face === 1, `${id} runs`);
    assert.equal(press(['jump'])(EV.JUMP).length, 1);
    assert.equal(press(['light'])(EV.ATTACK).length, 1);
    const heavy = press(['heavy'], 40, 120);
    assert.ok(heavy(EV.ATTACK).length === 1 && heavy(EV.CHARGE).length > 0, `${id} charges and lets go`);
    assert.equal(press(['dodge'])(EV.DODGE).length, 1);
    assert.equal(press(['left', 'dash'], 4)(EV.DASH).length, 1);
    press(['taunt'], 4, 1); assert.equal(hero.state, ST.TAUNT);
    press([], 0, 240);
    for (let n = 0; n < 6; n++) { // the same button again and again, from wherever he stands
      assert.equal(press(['pickup'])(EV.THROW).length, 1, `${id} throws, round ${n}`);
      assert.equal(hero.weapon, 'unarmed');
      assert.equal(press(['pickup'])(EV.PICKUP).length, 1, `${id} picks up, round ${n}`);
      assert.ok(d.match.items.length <= 4 && d.match.items.every(it => Math.abs(it.x) < ROOM.half));
      press(n & 1 ? ['left'] : ['right'], 12 * n);
    }
    assert.equal(d.news.length < 20, true, 'what happened is forgotten again');
  }
}));

test('the input tester: nobody leaves the picture, and at rest nothing is simulated', () => withCanvas(async () => {
  const { FRAME, Figure, ROOM } = await import('../src/ui/tester.js');
  const { Rng } = await import('../src/sim/rng.js');
  const figure = new Figure({ settings: { shake: 1, quality: 'high' }, scale: 1 }, 0), rng = new Rng(5), calls = {}, g = countingContext(calls), at = { x: 0, y: 0 }, k = FRAME.w / 1280;
  assert.equal(figure.studio, null, 'opening the screen builds nothing yet');
  figure.draw(g, 0, 0, 1);
  let bits = 0, top = 0, knocked = 0;
  for (let t = 0; t < 8000; t++) {
    // Long, wild and one-sided: also straight up the walls with every jump there is.
    if (t % (4 + t % 23) === 0) bits = rng.int(2048) & rng.int(2048) | (t % 4000 > 2600 ? IN.UP | (t & 8 ? IN.JUMP : IN.HEAVY) | (t % 400 < 200 ? IN.LEFT : IN.RIGHT) : 0);
    assert.equal(figure.update(bits), true);
    if (!t) { const { anim } = figure.studio.cast[0], { face } = anim; figure.prepare(g); assert.equal(anim.face, face, 'painting him ahead does not turn him'); }
    if (t % 40 === 0) figure.draw(g, 0, 0, 0.5);
    const { studio } = figure, f = studio.match.fighters[0];
    for (const e of studio.match.events) if (e.type === EV.KO) knocked++;
    top = Math.min(top, f.y);
    assert.ok(Math.abs(f.x) <= ROOM.half - BODY.HALF_W + 1 && f.y <= 1 && f.y > ROOM.lid, `tick ${t}: in the room at ${f.x}, ${f.y}`);
    for (const y of [f.y, f.y - BODY.HEIGHT]) {
      studio.toView(f.x, y, 1, at);
      const px = at.x * k, py = (at.y - 360) * k + FRAME.h / 2;
      assert.ok(px > 45 && px < FRAME.w - 45 && py > 0 && py < FRAME.h, `tick ${t}: in the picture at ${px.toFixed()}, ${py.toFixed()}`);
    }
  }
  assert.equal(knocked, 0);
  assert.ok(top < -500, `he has been high up: ${top}`);

  const settle = live => { let n = 0; while (figure.update(0, live) && n < 900) n++; return n; };
  assert.ok(settle(false) < 700, 'he comes to rest');
  const { tick } = figure.studio.match;
  for (let i = 0; i < 50; i++) assert.equal(figure.update(0), false);
  assert.equal(figure.studio.match.tick, tick, 'no tick without a button');
  figure.repaint();
  assert.equal(figure.studio.match.tick, tick, 'new pictures of the same moment');
  assert.equal(figure.update(IN.LIGHT), true);
  assert.equal(figure.word, 'Light attack');
  assert.equal(settle(true), 900, 'while somebody tries a device he goes on breathing');
  figure.dispose();
  assert.equal(figure.studio, null);
  figure.dispose(); figure.repaint(); figure.reset(); figure.prepare(g);

  // Opened from the pause menu: the match below gets the looks of its thrown weapons back.
  const { ControlsScreen } = await import('../src/ui/screens/controls.js');
  let dressed = 0;
  const below = { session: { dressItems: () => dressed++ } }, app = { settings: { shake: 1, quality: 'high' }, scale: 1, stack: [below, {}], mode() {} }, screen = new ControlsScreen(app);
  app.stack.push(screen);
  screen.figure.update(IN.JUMP);
  assert.ok(screen.figure.studio);
  screen.leave();
  assert.equal(screen.figure.studio, null);
  assert.equal(dressed, 1);
}));
