// Every button press of every player enters the game here.
//
//   input.attach()                 once, at boot
//   input.setControls(controls)    the object described in bindings.js; call it again after every change
//   input.setMode('match'|'menu')  who receives the keys. Buttons held during the switch stay silent until released
//   input.devices()                [{ id, type: 'keyboard'|'gamepad', name, style }], connected ones only
//   input.sample(deviceId)         InputFrame bits for one simulation tick. Call it exactly once per tick and device
//   input.menu()                   [{ type, device, repeat, code }] since the last call. Call it once per frame. Types:
//                                  up down left right ok back tabL tabR alt alt2 start, and in a match only 'pause'
//   input.capture(device, fn)      the next raw press of that device goes to fn(code) and nowhere else (remapping)
//   input.peek(deviceId)           bits held right now, for testers. Does not consume anything
//   input.last                     { device, type: 'keyboard'|'gamepad'|'mouse', style } used last
//
// Works in Node without a DOM: tests call keyDown/keyUp/poll directly and pass a fake `getPads`.
import { IN } from '../sim/constants.js';
import { ACTIONS, DEVICE_IDS, KEYBOARDS, PADS, defaultControls, isPad } from './bindings.js';
import { ActionLatch } from './latch.js';
import { PadReader, StickQuantiser, padName, padStyle } from './gamepad.js';

/** Menu keys are fixed on purpose: no remapping can ever lock a player out of the menus. */
const MENU_KEYS = {
  KeyW: ['up', 'kb1'], KeyS: ['down', 'kb1'], KeyA: ['left', 'kb1'], KeyD: ['right', 'kb1'],
  Space: ['ok', 'kb1'], KeyJ: ['ok', 'kb1'], KeyK: ['back', 'kb1'], KeyQ: ['tabL', 'kb1'], KeyE: ['tabR', 'kb1'], KeyR: ['alt', 'kb1'], KeyX: ['alt2', 'kb1'],
  Escape: ['back', 'kb1'],
  ArrowUp: ['up', 'kb2'], ArrowDown: ['down', 'kb2'], ArrowLeft: ['left', 'kb2'], ArrowRight: ['right', 'kb2'],
  Enter: ['ok', 'kb2'], NumpadEnter: ['ok', 'kb2'], Numpad1: ['ok', 'kb2'], Backspace: ['back', 'kb2'], Numpad2: ['back', 'kb2'],
  PageUp: ['tabL', 'kb2'], PageDown: ['tabR', 'kb2'], Delete: ['alt2', 'kb2'],
};
const MENU_BUTTONS = { B0: 'ok', B1: 'back', B2: 'alt2', B3: 'alt', B4: 'tabL', B5: 'tabR', B9: 'start' };
const NAV = new Set(['up', 'down', 'left', 'right']);
const NAV_OF_BITS = [[IN.UP, 'up'], [IN.DOWN, 'down'], [IN.LEFT, 'left'], [IN.RIGHT, 'right']];

/** Menu key repeat in frames: first repeat, then one step every `rate`, speeding up to `fast` after `ramp` steps. */
const REPEAT = { delay: 22, rate: 6, fast: 3, ramp: 8 };
/** Gamepads have no events. Between frames they are read this often during a match, so that the shortest tap still counts. */
const PAD_POLL_MS = 4;
/** The fake Shift release described at `reviveShift` comes directly before the numpad key. */
const GHOST_MS = 60;

const DIR_INDEX = { left: 0, right: 1, up: 2, down: 3 };
const browserPads = () => (globalThis.navigator?.getGamepads ? navigator.getGamepads() : []);

/** Opposite directions cancel out. */
function cancelOpposites(bits) {
  if ((bits & 3) === 3) bits &= ~3;
  if ((bits & 12) === 12) bits &= ~12;
  return bits;
}

export class Input {
  constructor({ getPads = browserPads } = {}) {
    this.getPads = getPads;
    this.mode = 'menu';
    this.controls = defaultControls();
    this.keys = new Set();                                                   // keyboard codes that are physically down
    this.latches = Object.fromEntries(DEVICE_IDS.map(id => [id, new ActionLatch(ACTIONS.length)]));
    this.pads = {};                                                          // connected pads by device id
    this.last = { device: 'kb1', type: 'keyboard', style: 'key' };
    this.list = null;                                                        // cache of devices()
    this.queue = [];                                                         // menu presses since the last menu()
    this.out = [];
    this.sampled = 0;                                                        // pads read by sample() since the last poll, as bits
    this.nav = Object.fromEntries(DEVICE_IDS.map(id => [id, { held: [], t: 0, steps: 0, locked: false }]));
    this.pending = null;                                                     // running capture
    this.shiftUp = { code: '', at: -1e9 };                                   // last release of a Shift key
    /** Called as (deviceId, connected, name) when a gamepad is plugged in or lost. */
    this.onDevice = null;
    /** Called on the first moments of every press, for example to unlock audio. */
    this.onPress = null;
    this.timer = 0;
    this.setControls(this.controls);
  }

  // ---- wiring -------------------------------------------------------------------------------------------------------

  attach(target = globalThis.window) {
    target.addEventListener('keydown', e => this.keyDown(e));
    target.addEventListener('keyup', e => this.keyUp(e));
    target.addEventListener('blur', () => this.releaseAll());
    target.addEventListener('gamepadconnected', () => this.poll());
    target.addEventListener('gamepaddisconnected', () => this.poll());
    return this;
  }

  setControls(controls) {
    this.controls = controls;
    this.byKey = new Map();                                                  // key code → [{ device, action }]
    for (const device of KEYBOARDS) {
      for (const action of ACTIONS) {
        for (const code of controls[device][action.id]) {
          if (!code) continue;
          if (!this.byKey.has(code)) this.byKey.set(code, []);
          this.byKey.get(code).push({ device, action });
        }
      }
    }
    for (const id of DEVICE_IDS) this.latches[id].release();
    for (const code of this.keys) this.applyKey(code);
  }

  setMode(mode) {
    this.mode = mode;
    this.queue.length = 0;
    for (const id of DEVICE_IDS) {
      this.latches[id].mute();
      const nav = this.nav[id];
      nav.locked = nav.held.length > 0;
    }
    clearInterval(this.timer);
    this.timer = 0;
    if (mode === 'match' && typeof window !== 'undefined') {
      this.timer = setInterval(() => { if (Object.keys(this.pads).length) this.poll(); }, PAD_POLL_MS);
    }
  }

  /** Let go of everything: the window lost focus, so no key-up will ever arrive. */
  releaseAll() {
    this.keys.clear();
    for (const id of DEVICE_IDS) this.latches[id].release();
    for (const id of KEYBOARDS) this.nav[id].held.length = 0;
  }

  devices() {
    this.list ??= [
      { id: 'kb1', type: 'keyboard', name: 'Keyboard 1', style: 'key' },
      { id: 'kb2', type: 'keyboard', name: 'Keyboard 2', style: 'key' },
      ...PADS.filter(id => this.pads[id]).map(id => ({ id, type: 'gamepad', name: this.pads[id].name, style: this.pads[id].style })),
    ];
    return this.list;
  }

  // ---- keyboard ----------------------------------------------------------------------------------------------------

  keyDown(e) {
    const code = e.code;
    if (!code) return;
    if (this.mode === 'match' && this.byKey.has(code)) e.preventDefault?.();
    if (e.repeat || this.keys.has(code)) return;
    this.keys.add(code);
    this.reviveShift(e);
    this.onPress?.();

    if (this.pending && !isPad(this.pending.device)) {
      e.preventDefault?.();
      const { fn } = this.pending;
      this.pending = null;
      fn(code);
      return;
    }
    if (this.byKey.has(code)) this.applyKey(code);
    const menu = MENU_KEYS[code];
    const owner = this.byKey.get(code)?.[0].device ?? menu?.[1] ?? 'kb1';
    this.touch(owner, 'keyboard', 'key');
    if (e.ctrlKey || e.metaKey || e.altKey) return;                          // Alt+Enter and browser shortcuts are not menu input
    if (this.mode === 'match') { if (code === 'Escape') this.push('pause', owner, code); return; }
    if (!menu) { this.push('any', owner, code); return; }
    this.push(menu[0], menu[1], code);
    if (NAV.has(menu[0])) this.navPress(menu[1], menu[0]);
  }

  keyUp(e) {
    const code = e.code;
    if (code === 'MetaLeft' || code === 'MetaRight') { this.releaseAll(); return; } // macOS never reports keys released under Cmd
    if (!this.keys.delete(code)) return;
    if (code === 'ShiftLeft' || code === 'ShiftRight') { this.shiftUp.code = code; this.shiftUp.at = e.timeStamp ?? 0; }
    if (this.byKey.has(code)) this.applyKey(code);
    const menu = MENU_KEYS[code];
    if (menu && NAV.has(menu[0])) this.navRelease(menu[1], menu[0]);
  }

  /** Update the actions this key belongs to. An action is down while any of its keys is. */
  applyKey(code) {
    for (const { device, action } of this.byKey.get(code) ?? []) this.latches[device].set(action.index, this.keyHeld(device, action.id));
  }

  keyHeld(device, actionId) {
    const pair = this.controls[device][actionId];
    return (!!pair[0] && this.keys.has(pair[0])) || (!!pair[1] && this.keys.has(pair[1]));
  }

  /**
   * With NumLock on, Windows fakes a release of Shift around every numpad key: "Shift up, Numpad1 as End, ..., Shift down".
   * Taken literally, player 1 would dash whenever player 2 attacks. A numpad digit that arrives as a navigation key
   * although NumLock is on gives the trick away: Shift is still held, so its release is undone before any tick sees it.
   */
  reviveShift(e) {
    const { code, at } = this.shiftUp;
    if (!code || !/^Numpad[0-9]$/.test(e.code)) return;
    this.shiftUp.code = '';
    if (!e.getModifierState?.('NumLock') || (e.key ?? '').length < 2 || (e.timeStamp ?? 0) - at > GHOST_MS) return;
    this.keys.add(code);
    for (const { device, action } of this.byKey.get(code) ?? []) this.latches[device].held[action.index] = 1;
  }

  // ---- gamepads ----------------------------------------------------------------------------------------------------

  /** Read every pad and turn changes into latched actions and menu presses. Cheap; runs at least once per frame. */
  poll() {
    const raw = this.getPads();
    this.sampled = 0;
    for (let i = 0; i < PADS.length; i++) {
      const id = PADS[i], pad = raw?.[i];
      if (!pad || pad.connected === false) { if (this.pads[id]) this.unplug(id); continue; }
      if (!this.pads[id] || this.pads[id].raw !== pad.id) this.plug(id, pad);
      const { reader } = this.pads[id];
      reader.read(pad);
      if (reader.pressed.length) this.padPresses(id, reader);
      this.applyPad(id, reader);
      this.padNav(id, reader);
    }
  }

  plug(id, pad) {
    this.pads[id] = { raw: pad.id, name: padName(pad.id), style: padStyle(pad.id), reader: new PadReader(), stick: new StickQuantiser() };
    this.list = null;
    this.onDevice?.(id, true, this.pads[id].name);
  }

  unplug(id) {
    const { name } = this.pads[id];
    delete this.pads[id];
    this.list = null;
    this.latches[id].release();
    this.nav[id].held.length = 0;
    if (this.pending?.device === id) this.pending = null;
    if (this.last.device === id) this.last = { device: 'kb1', type: 'keyboard', style: 'key' };
    this.onDevice?.(id, false, name);
  }

  padPresses(id, reader) {
    this.onPress?.();
    this.touch(id, 'gamepad', this.pads[id].style);
    if (this.pending?.device === id) {
      const { fn } = this.pending;
      this.pending = null;
      fn(reader.pressed[0]);
      return;
    }
    for (const code of reader.pressed) {
      if (this.mode === 'match') { if (code === 'B9') this.push('pause', id, code); continue; }
      if (code[0] === 'B' && !(code in MENU_BUTTONS) && !/^B1[2-5]$/.test(code)) this.push('any', id, code);
      else if (code in MENU_BUTTONS) this.push(MENU_BUTTONS[code], id, code);
    }
  }

  applyPad(id, reader) {
    const map = this.controls[id], latch = this.latches[id];
    // Directions bound to axis halves form one vector, so that diagonals and the deadzone are judged on the whole stick.
    let x = 0, y = 0, digital = 0;
    for (const dir of ['left', 'right', 'up', 'down']) {
      for (const code of map[dir]) {
        if (!code) continue;
        if (code[0] === 'B') { if (reader.codes.has(code)) digital |= 1 << DIR_INDEX[dir]; continue; }
        const v = reader.analog(code);
        if (dir === 'left') x -= v; else if (dir === 'right') x += v; else if (dir === 'up') y -= v; else y += v;
      }
    }
    const bits = this.pads[id].stick.read(x, y) | digital;
    for (const action of ACTIONS) {
      latch.set(action.index, action.index < 4
        ? (bits & action.bit) !== 0
        : (!!map[action.id][0] && reader.codes.has(map[action.id][0])) || (!!map[action.id][1] && reader.codes.has(map[action.id][1])));
    }
  }

  /**
   * Menus use the left stick and the D-pad, whatever the player bound. Diagonals keep the direction that was there first.
   * During a match the direction is only tracked, so that a stick held while pausing does not move the pause menu.
   */
  padNav(id, reader) {
    let bits = reader.menuStick.read(reader.axes[0], reader.axes[1]);
    if (reader.codes.has('B12')) bits |= IN.UP;
    if (reader.codes.has('B13')) bits |= IN.DOWN;
    if (reader.codes.has('B14')) bits |= IN.LEFT;
    if (reader.codes.has('B15')) bits |= IN.RIGHT;
    bits = cancelOpposites(bits);
    const nav = this.nav[id];
    if (nav.held.length && (bits & NAV_OF_BITS.find(n => n[1] === nav.held[0])[0])) return;
    nav.held.length = 0;
    if (!bits) { nav.locked = false; return; }
    const dir = NAV_OF_BITS.find(n => bits & n[0])[1];
    if (!nav.locked && this.mode !== 'match') { this.touch(id, 'gamepad', this.pads[id].style); this.push(dir, id, ''); }
    this.navPress(id, dir);
  }

  // ---- menus -------------------------------------------------------------------------------------------------------

  push(type, device, code) { if (this.queue.length < 32) this.queue.push({ type, device, code, repeat: false }); }

  navPress(device, dir) {
    const nav = this.nav[device];
    nav.held.unshift(dir);
    nav.t = 0;
    nav.steps = 0;
  }

  navRelease(device, dir) {
    const nav = this.nav[device], was = nav.held[0];
    nav.held = nav.held.filter(d => d !== dir);
    if (!nav.held.length) nav.locked = false;
    if (was === dir) { nav.t = 0; nav.steps = 0; }
  }

  menu() {
    this.poll();
    const out = this.out;
    out.length = 0;
    for (const a of this.queue) out.push(a);
    this.queue.length = 0;
    if (this.mode !== 'match' && !this.pending) {
      for (const device of DEVICE_IDS) {
        const nav = this.nav[device];
        if (!nav.held.length || nav.locked) continue;
        const wait = nav.steps === 0 ? REPEAT.delay : nav.steps > REPEAT.ramp ? REPEAT.fast : REPEAT.rate;
        if (++nav.t < wait) continue;
        nav.t = 0;
        nav.steps++;
        out.push({ type: nav.held[0], device, code: '', repeat: true });
      }
    }
    return out;
  }

  /** Send the next press of `device` to `fn(code)`. Pass null to stop waiting. */
  capture(device, fn) {
    this.pending = fn ? { device, fn } : null;
    this.queue.length = 0;
  }

  /** Remember what was used last, so that hints can show the right buttons. */
  touch(device, type, style) {
    if (this.last.device === device && this.last.type === type) return;
    this.last = { device, type, style };
  }

  // ---- match -------------------------------------------------------------------------------------------------------

  sample(deviceId) {
    const latch = this.latches[deviceId];
    if (!latch) return 0;
    if (isPad(deviceId)) {
      if (!this.pads[deviceId]) return 0;
      const bit = 1 << PADS.indexOf(deviceId);
      if (!this.sampled || this.sampled & bit) this.poll();                  // the first pad of a tick reads all of them
      this.sampled |= bit;
    }
    return cancelOpposites(latch.take());
  }

  peek(deviceId) {
    const latch = this.latches[deviceId];
    let bits = 0;
    if (latch) for (const a of ACTIONS) if (latch.held[a.index]) bits |= a.bit;
    return cancelOpposites(bits);
  }
}

/** The game's one input service. */
export const input = new Input();
