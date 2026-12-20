// Input service, remapping rules and the settings file. No browser needed: events and pads are plain objects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../src/sim/constants.js';
import { Input } from '../src/input/index.js';
import { ActionLatch } from '../src/input/latch.js';
import { StickQuantiser, STICK, padStyle, padName } from '../src/input/gamepad.js';
import { ACTION_IDS, DEVICE_IDS, KEYBOARDS, bind, defaultControls, findConflict, isDefault, isReserved, resetDevice, sanitizeControls } from '../src/input/bindings.js';
import { codeLabel } from '../src/input/labels.js';
import { STORAGE_KEY, Settings } from '../src/ui/settings.js';

// ---- helpers --------------------------------------------------------------------------------------------------------

const event = (code, extra = {}) => ({ code, key: code, prevented: 0, preventDefault() { this.prevented++; }, ...extra });
const down = (input, code, extra) => { const e = event(code, extra); input.keyDown(e); return e; };
const up = (input, code, extra) => { const e = event(code, extra); input.keyUp(e); return e; };
const tap = (input, code) => { down(input, code); up(input, code); };
const bits = input => input.sample('kb1');

/** A pad with the standard mapping that the test can press. */
function fakePad(id = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)') {
  const pad = { id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  return {
    pad,
    press: i => { pad.buttons[i] = { pressed: true, value: 1 }; },
    release: i => { pad.buttons[i] = { pressed: false, value: 0 }; },
    stick: (x, y) => { pad.axes[0] = x; pad.axes[1] = y; },
  };
}
const withPads = (...pads) => new Input({ getPads: () => pads.map(p => p?.pad ?? null) });

const memoryStorage = (initial = {}) => {
  const data = { ...initial };
  return { data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); } };
};

// ---- keyboard sampling ----------------------------------------------------------------------------------------------

test('a tap shorter than one tick is reported for exactly one tick', () => {
  const input = new Input();
  tap(input, 'KeyJ');
  assert.equal(bits(input), IN.LIGHT);
  assert.equal(bits(input), 0);
});

test('a held key stays on and a release shows on the next tick', () => {
  const input = new Input();
  down(input, 'Space');
  for (let i = 0; i < 30; i++) assert.equal(bits(input), IN.JUMP);
  up(input, 'Space');
  assert.equal(bits(input), 0);
});

test('release and press between two ticks is seen as a new edge', () => {
  const input = new Input();
  down(input, 'KeyD');
  assert.equal(bits(input), IN.RIGHT);
  up(input, 'KeyD'); down(input, 'KeyD');
  assert.equal(bits(input), 0, 'one tick of release');
  assert.equal(bits(input), IN.RIGHT, 'then the second press');
  assert.equal(bits(input), IN.RIGHT, 'which is still held');
});

test('two quick taps inside one tick give two separate presses', () => {
  const input = new Input();
  tap(input, 'KeyD'); tap(input, 'KeyD');
  assert.deepEqual([bits(input), bits(input), bits(input), bits(input)], [IN.RIGHT, 0, IN.RIGHT, 0]);
});

test('no tap is lost over a long random session at any event timing', () => {
  const input = new Input();
  let seed = 7, taps = 0, edges = 0, prev = 0;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let t = 0; t < 4000; t++) {
    if (rnd() < 0.3) { tap(input, 'KeyJ'); taps++; }
    const b = bits(input);
    if (b & ~prev & IN.LIGHT) edges++;
    prev = b;
    if (!(b & IN.LIGHT) && rnd() < 0.5) { const c = bits(input); if (c & IN.LIGHT) edges++; prev = c; }
  }
  for (let i = 0; i < 6; i++) { const b = bits(input); if (b & ~prev & IN.LIGHT) edges++; prev = b; }
  assert.ok(taps > 1000);
  assert.ok(edges >= taps * 0.97, `${edges} edges from ${taps} taps`); // only a backlog of more than two is dropped, by design
});

test('a backlog is limited, so a long hitch does not replay old presses', () => {
  const input = new Input();
  for (let i = 0; i < 10; i++) tap(input, 'KeyJ');
  let edges = 0, prev = 0;
  for (let i = 0; i < 20; i++) { const b = bits(input); if (b && !prev) edges++; prev = b; }
  assert.equal(edges, 2);
});

test('opposite directions cancel out, per axis', () => {
  const input = new Input();
  down(input, 'KeyA'); down(input, 'KeyD'); down(input, 'KeyW');
  assert.equal(bits(input), IN.UP);
  down(input, 'KeyS');
  assert.equal(bits(input), 0);
  up(input, 'KeyA'); up(input, 'KeyW');
  assert.equal(bits(input), IN.RIGHT | IN.DOWN);
});

test('key repeat from the operating system is ignored', () => {
  const input = new Input();
  down(input, 'KeyJ');
  assert.equal(bits(input), IN.LIGHT);
  for (let i = 0; i < 5; i++) down(input, 'KeyJ', { repeat: true });
  up(input, 'KeyJ');
  assert.equal(bits(input), 0);
});

test('two keys on one action: the action ends when the last one is released', () => {
  const input = new Input();
  down(input, 'Numpad0'); down(input, 'KeyM');
  assert.equal(input.sample('kb2'), IN.JUMP);
  up(input, 'Numpad0');
  assert.equal(input.sample('kb2'), IN.JUMP);
  up(input, 'KeyM');
  assert.equal(input.sample('kb2'), 0);
});

test('both players share the keyboard without touching each other', () => {
  const input = new Input();
  down(input, 'KeyA'); down(input, 'ArrowRight'); down(input, 'Comma');
  assert.equal(input.sample('kb1'), IN.LEFT);
  assert.equal(input.sample('kb2'), IN.RIGHT | IN.LIGHT);
});

test('losing focus releases everything', () => {
  const input = new Input();
  down(input, 'KeyD'); down(input, 'KeyJ');
  bits(input);
  input.releaseAll();
  assert.equal(bits(input), 0);
  down(input, 'KeyD');
  assert.equal(bits(input), IN.RIGHT);
});

test('the button that confirmed a menu does not attack when the match starts', () => {
  const input = new Input();
  down(input, 'KeyJ');
  input.setMode('match');
  assert.equal(bits(input), 0);
  assert.equal(bits(input), 0);
  up(input, 'KeyJ'); down(input, 'KeyJ');
  assert.equal(bits(input), IN.LIGHT);
});

test('browser defaults are prevented for bound keys during a match only', () => {
  const input = new Input();
  assert.equal(down(input, 'Slash').prevented, 0);
  up(input, 'Slash');
  input.setMode('match');
  assert.equal(down(input, 'Slash').prevented, 1);
  assert.equal(down(input, 'Slash', { repeat: true }).prevented, 1, 'repeats would scroll or search as well');
  assert.equal(down(input, 'F5').prevented, 0);
  assert.equal(down(input, 'KeyP').prevented, 0);
  input.setMode('menu');
});

test('Windows numpad ghost: Shift held by player 1 survives numpad taps of player 2', () => {
  const input = new Input();
  const numLock = { getModifierState: m => m === 'NumLock' };
  down(input, 'ShiftLeft', { timeStamp: 100 });
  assert.equal(bits(input), IN.DASH);
  // What Windows sends for "press and release Numpad1" while Shift is down and NumLock is on:
  up(input, 'ShiftLeft', { timeStamp: 500 });
  down(input, 'Numpad1', { ...numLock, key: 'End', timeStamp: 500 });
  assert.equal(input.sample('kb2'), IN.LIGHT);
  assert.equal(bits(input), IN.DASH, 'no gap');
  up(input, 'Numpad1', { key: 'End', timeStamp: 560 });
  down(input, 'ShiftLeft', { timeStamp: 560 });
  assert.equal(bits(input), IN.DASH, 'and no new edge');
  up(input, 'ShiftLeft', { timeStamp: 700 });
  assert.equal(bits(input), 0);
  // A real release directly before a numpad press stays a release.
  down(input, 'ShiftLeft', { timeStamp: 900 }); up(input, 'ShiftLeft', { timeStamp: 950 });
  down(input, 'Numpad2', { ...numLock, key: '2', timeStamp: 951 });
  bits(input);
  assert.equal(bits(input), 0);
});

// ---- menus ----------------------------------------------------------------------------------------------------------

const types = input => input.menu().map(a => a.type);

test('menu presses arrive once, with the device that sent them', () => {
  const input = new Input();
  tap(input, 'Enter'); tap(input, 'KeyJ');
  assert.deepEqual(input.menu().map(a => [a.type, a.device]), [['ok', 'kb2'], ['ok', 'kb1']]);
  assert.deepEqual(types(input), []);
});

test('holding a direction repeats after a pause and then speeds up', () => {
  const input = new Input();
  down(input, 'ArrowDown');
  const at = [];
  for (let f = 0; f < 120; f++) for (const a of input.menu()) { assert.equal(a.type, 'down'); at.push(f); }
  assert.equal(at[0], 0);
  assert.equal(at[1], 21);
  assert.equal(at[2] - at[1], 6);
  assert.equal(at.at(-1) - at.at(-2), 3);
  up(input, 'ArrowDown');
  for (let f = 0; f < 60; f++) assert.equal(input.menu().length, 0);
});

test('in a match only pause reaches the menu queue', () => {
  const input = new Input();
  input.setMode('match');
  tap(input, 'KeyJ'); tap(input, 'ArrowUp');
  assert.deepEqual(types(input), []);
  tap(input, 'Escape');
  assert.deepEqual(types(input), ['pause']);
  input.setMode('menu');
});

// ---- gamepads -------------------------------------------------------------------------------------------------------

test('stick: deadzone with hysteresis', () => {
  const q = new StickQuantiser();
  assert.equal(q.read(STICK.on - 0.02, 0), 0);
  assert.equal(q.read(STICK.on + 0.02, 0), IN.RIGHT);
  assert.equal(q.read(STICK.off + 0.02, 0), IN.RIGHT, 'stays on while it drifts back');
  assert.equal(q.read(STICK.off - 0.02, 0), 0);
  assert.equal(q.read(STICK.off + 0.02, 0), 0, 'and needs a real push to return');
});

test('stick: all eight directions, also from broken axes', () => {
  const want = [IN.RIGHT, IN.RIGHT | IN.DOWN, IN.DOWN, IN.DOWN | IN.LEFT, IN.LEFT, IN.LEFT | IN.UP, IN.UP, IN.UP | IN.RIGHT];
  want.forEach((dir, i) => {
    for (const off of [-20, 0, 20]) {
      const a = (i * 45 + off) * Math.PI / 180;
      assert.equal(new StickQuantiser().read(Math.cos(a), Math.sin(a)), dir, `${i * 45 + off} degrees`);
    }
  });
  assert.equal(new StickQuantiser().read(NaN, 1), 0);
});

test('stick: a shaky thumb on a sector border does not flicker', () => {
  const q = new StickQuantiser();
  const at = deg => q.read(Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180));
  assert.equal(at(10), IN.RIGHT);
  for (let i = 0; i < 50; i++) assert.equal(at(22.5 + (i % 2 ? 4 : -4)), IN.RIGHT);
  assert.equal(at(22.5 + STICK.hyst + 1), IN.RIGHT | IN.DOWN);
  for (let i = 0; i < 50; i++) assert.equal(at(22.5 + (i % 2 ? 4 : -4)), IN.RIGHT | IN.DOWN);
});

test('gamepad: buttons, D-pad, stick and triggers become InputFrame bits', () => {
  const p = fakePad(), input = withPads(p);
  input.poll();
  assert.deepEqual(input.devices().map(d => d.id), ['kb1', 'kb2', 'pad0']);
  p.press(0); p.stick(0.9, 0.05);
  assert.equal(input.sample('pad0'), IN.JUMP | IN.RIGHT);
  p.release(0); p.stick(0, 0); p.press(12);
  input.poll();
  assert.equal(input.sample('pad0'), IN.UP);
  p.release(12); p.pad.buttons[7] = { pressed: false, value: 0.8 };
  input.poll();
  assert.equal(input.sample('pad0'), IN.DODGE, 'an analog trigger counts from half way');
  p.release(7); p.stick(-0.9, 0); p.press(15);
  input.poll();
  assert.equal(input.sample('pad0'), 0, 'stick left against D-pad right cancels');
});

test('gamepad: a tap that only a poll between two ticks saw is still reported', () => {
  const p = fakePad(), input = withPads(p);
  input.poll();
  input.sample('pad0');
  p.press(2); input.poll();
  p.release(2); input.poll();
  assert.equal(input.sample('pad0'), IN.LIGHT);
  assert.equal(input.sample('pad0'), 0);
});

test('gamepad: hot plug, loss in the middle of a press, four pads', () => {
  const list = [null, null, null, null];
  const input = new Input({ getPads: () => list });
  const log = [];
  input.onDevice = (id, on) => log.push([id, on]);
  input.poll();
  assert.equal(input.sample('pad2'), 0);
  const p = fakePad();
  list[2] = p.pad;
  p.press(3); input.poll();
  assert.equal(input.sample('pad2'), IN.HEAVY);
  list[2] = null; input.poll();
  assert.equal(input.sample('pad2'), 0);
  assert.deepEqual(log, [['pad2', true], ['pad2', false]]);
  const four = [fakePad(), fakePad(), fakePad(), fakePad()];
  four.forEach((f, i) => { list[i] = f.pad; f.press([0, 1, 2, 3][i]); });
  input.poll();
  assert.deepEqual(['pad0', 'pad1', 'pad2', 'pad3'].map(id => input.sample(id)), [IN.JUMP, IN.PICKUP, IN.LIGHT, IN.HEAVY]);
});

test('gamepad: a stick that is held while pausing does not move the menu', () => {
  const p = fakePad(), input = withPads(p);
  input.setMode('match');
  p.stick(0, 1); input.poll();
  input.setMode('menu');
  for (let f = 0; f < 60; f++) assert.equal(input.menu().length, 0);
  p.stick(0, 0); input.menu();
  p.stick(0, 1);
  assert.deepEqual(types(input), ['down']);
});

test('gamepad: a pad without standard mapping reports its D-pad as a hat axis', () => {
  const p = fakePad('0079-0006-Generic USB Joystick');
  p.pad.mapping = ''; p.pad.axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const input = withPads(p);
  assert.equal(input.sample('pad0'), 0, 'zero before the first touch is neutral');
  input.poll();
  p.pad.axes[9] = -1; input.poll();
  assert.equal(input.sample('pad0'), IN.UP);
  p.pad.axes[9] = -5 / 7; input.poll();
  assert.equal(input.sample('pad0'), IN.UP | IN.RIGHT);
  p.pad.axes[9] = 9 / 7; input.poll();
  assert.equal(input.sample('pad0'), 0);
  assert.equal(padName(p.pad.id), 'Generic USB Joystick');
});

test('gamepad: the button pictures follow the pad', () => {
  assert.equal(padStyle('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), 'ps');
  assert.equal(padStyle('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'switch');
  assert.equal(padStyle('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)'), 'xbox');
  assert.equal(codeLabel('B0', 'ps'), 'Cross');
  assert.equal(codeLabel('Numpad0'), 'Num 0');
});

// ---- remapping ------------------------------------------------------------------------------------------------------

test('default controls: every action bound, nothing bound twice, nothing reserved', () => {
  const c = defaultControls();
  for (const d of DEVICE_IDS) {
    for (const a of ACTION_IDS) {
      assert.equal(c[d][a].length, 2);
      assert.ok(c[d][a][0], `${d} ${a}`);
      for (let s = 0; s < 2; s++) {
        assert.equal(findConflict(c, d, a, s, c[d][a][s]), null, `${d} ${a} ${s}`);
        assert.ok(!isReserved(c[d][a][s]));
      }
    }
  }
});

test('the defaults are the ones in the brief', () => {
  const c = defaultControls(), first = d => ACTION_IDS.map(a => c[d][a][0]);
  assert.deepEqual(first('kb1'), ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'KeyH', 'ShiftLeft', 'KeyT']);
  assert.deepEqual(first('kb2'), ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Numpad0', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad5', 'Numpad4', 'Numpad6']);
  const laptop = ACTION_IDS.map(a => c.kb2[a][1]).filter(Boolean).sort();
  assert.deepEqual(laptop, ['Comma', 'KeyM', 'KeyN', 'Period', 'ShiftRight', 'Slash']);
});

test('remap: a free key is bound and works at once', () => {
  const input = new Input(), c = defaultControls();
  assert.deepEqual(bind(c, 'kb1', 'light', 1, 'KeyU'), { ok: true, conflict: null });
  input.setControls(c);
  down(input, 'KeyU');
  assert.equal(bits(input), IN.LIGHT);
});

test('remap: a taken key is refused with the name of its owner, also across both keyboard players', () => {
  const c = defaultControls(), before = structuredClone(c);
  const r = bind(c, 'kb1', 'light', 0, 'KeyK');
  assert.deepEqual(r, { ok: false, conflict: { device: 'kb1', action: 'heavy', slot: 0 } });
  assert.deepEqual(bind(c, 'kb1', 'jump', 0, 'Comma').conflict, { device: 'kb2', action: 'light', slot: 1 });
  assert.deepEqual(c, before, 'nothing changed');
});

test('remap: swapping exchanges the keys', () => {
  const c = defaultControls();
  bind(c, 'kb1', 'light', 0, 'KeyK', true);
  assert.equal(c.kb1.light[0], 'KeyK');
  assert.equal(c.kb1.heavy[0], 'KeyJ');
  bind(c, 'kb1', 'taunt', 1, 'Numpad0', true); // swapping into an empty slot leaves the other one unbound
  assert.equal(c.kb1.taunt[1], 'Numpad0');
  assert.equal(c.kb2.jump[0], '');
});

test('remap: 2000 random swaps never bind one key twice', () => {
  const c = defaultControls(), keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(k => `Key${k}`);
  let seed = 3;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) bind(c, KEYBOARDS[rnd(2)], ACTION_IDS[rnd(11)], rnd(2), keys[rnd(26)], true);
  const all = KEYBOARDS.flatMap(d => ACTION_IDS.flatMap(a => c[d][a])).filter(Boolean);
  assert.equal(new Set(all).size, all.length);
});

test('remap: pads are independent of each other', () => {
  const c = defaultControls();
  assert.ok(bind(c, 'pad0', 'jump', 1, 'B10').ok);
  assert.ok(bind(c, 'pad1', 'light', 1, 'B10').ok);
  assert.equal(bind(c, 'pad0', 'taunt', 0, 'B10').conflict.action, 'jump');
});

test('remap: reserved and foreign codes are refused', () => {
  const c = defaultControls();
  assert.equal(bind(c, 'kb1', 'jump', 0, 'Escape', true).reason, 'reserved');
  assert.equal(bind(c, 'pad0', 'jump', 0, 'B9', true).reason, 'reserved');
  assert.equal(bind(c, 'pad0', 'jump', 0, 'KeyJ', true).reason, 'invalid');
  assert.equal(bind(c, 'kb1', 'jump', 0, 'B3', true).reason, 'invalid');
});

test('remap: resetting one scheme takes its keys back and repairs the other', () => {
  const c = defaultControls();
  bind(c, 'kb2', 'light', 0, 'KeyJ', true); // kb1 light now has Numpad1
  assert.equal(c.kb1.light[0], 'Numpad1');
  assert.equal(isDefault(c, 'kb1'), false);
  const changed = resetDevice(c, 'kb1');
  assert.equal(changed, 1);
  assert.ok(isDefault(c, 'kb1') && isDefault(c, 'kb2'));
});

test('remapping listens to one raw press and swallows it', () => {
  const p = fakePad(), input = withPads(p);
  input.poll();
  const got = [];
  down(input, 'Enter');                                   // the press that started the capture
  input.menu();
  input.capture('kb1', code => got.push(code));
  down(input, 'Enter', { repeat: true });
  p.press(0); input.poll();                               // wrong device: ignored
  assert.deepEqual(got, []);
  down(input, 'KeyP');
  assert.deepEqual(got, ['KeyP']);
  assert.ok(!types(input).includes('any'), 'the captured key is not a menu press');
  input.capture('pad0', code => got.push(code));
  p.release(0); input.poll();
  p.press(5); input.poll();
  assert.deepEqual(got, ['KeyP', 'B5']);
  down(input, 'KeyO');
  assert.deepEqual(got, ['KeyP', 'B5'], 'one press only');
});

// ---- settings file --------------------------------------------------------------------------------------------------

test('settings: values and controls survive a restart', () => {
  const store = memoryStorage();
  const a = new Settings(store);
  a.set('audio.music', 0.35); a.set('quality', 'low'); a.set('showHitboxes', true);
  bind(a.controls, 'kb1', 'jump', 1, 'KeyU'); a.controlsChanged();
  a.remember('mode', { stocks: 5 });
  a.save();
  const b = new Settings(store);
  assert.equal(b.audio.music, 0.35);
  assert.equal(b.quality, 'low');
  assert.equal(b.showHitboxes, true);
  assert.equal(b.controls.kb1.jump[1], 'KeyU');
  assert.deepEqual(b.recall('mode'), { stocks: 5 });
  assert.equal(JSON.parse(store.data[STORAGE_KEY]).version, 1);
});

test('settings: corrupt storage never breaks the game', () => {
  const clean = new Settings(memoryStorage());
  const files = ['', '{', 'null', '[]', '42', '"hello"', '{"audio":null}', '{"audio":"loud","shake":{},"controls":[]}', '\u0000\uFFFF', '{"__proto__":{"shake":0}}',
    '{"controls":{"kb1":{"jump":"Space"},"kb2":null,"pad0":{"jump":[1,2]}}}'];
  for (const file of files) {
    const s = new Settings(memoryStorage({ [STORAGE_KEY]: file }));
    assert.equal(s.shake, 1, file);
    assert.deepEqual(s.audio, clean.audio, file);
    assert.deepEqual(s.controls, clean.controls, file);
  }
});

test('settings: one damaged value does not cost the others', () => {
  const s = new Settings(memoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: 99, audio: { master: 7, music: -3, sfx: 'x', ui: 0.25 }, shake: null, quality: 'ultra', showFps: true,
      controls: { kb1: { jump: ['KeyU', 'nonsense!'], light: ['KeyU', ''], heavy: ['', ''] }, pad0: { jump: ['KeyA', 'B30'] } } }),
  }));
  assert.deepEqual(s.audio, { master: 1, music: 0, sfx: 1, ambience: 1, ui: 0.25 });
  assert.equal(s.shake, 1);
  assert.equal(s.quality, 'auto');
  assert.equal(s.showFps, true);
  assert.deepEqual(s.controls.kb1.jump, ['KeyU', '']);
  assert.deepEqual(s.controls.kb1.light, ['', ''], 'a duplicate keeps its first owner');
  assert.deepEqual(s.controls.kb1.heavy, ['', ''], 'deliberately empty stays empty');
  assert.deepEqual(s.controls.pad0.jump, ['B0', 'B30']);
});

test('settings: storage that throws or is missing is tolerated', () => {
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
  for (const store of [broken, null]) {
    const s = new Settings(store);
    s.set('shake', 0.5);
    s.save();
    assert.equal(s.shake, 0.5);
  }
});

test('settings: listeners hear changes once, invalid input is cleaned', () => {
  const s = new Settings(memoryStorage()), heard = [];
  const off = s.onChange((path, v) => heard.push([path, v]));
  s.set('shake', 0.5); s.set('shake', 0.5); s.set('shake', 12); s.set('audio.ui', NaN);
  off();
  s.set('shake', 0);
  assert.deepEqual(heard, [['shake', 0.5], ['shake', 1]]);
  assert.throws(() => s.set('volume', 1));
});

test('sanitizeControls copes with prototype tricks and odd types', () => {
  for (const raw of [undefined, null, 5, 'x', [], Object.create({ kb1: 'evil' }), { kb1: { jump: { length: 2 } } }]) {
    assert.deepEqual(sanitizeControls(raw), defaultControls());
  }
});

test('latch: muted actions come back after a release', () => {
  const l = new ActionLatch(3);
  l.set(1, true); l.mute();
  assert.equal(l.take(), 0);
  l.set(1, true);
  assert.equal(l.take(), 0);
  l.set(1, false); l.set(1, true);
  assert.equal(l.take(), 2);
});
