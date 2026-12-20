// Which key or button does what. Pure data and functions, no DOM: the remapping screen, the settings file and the tests
// all work on the same plain object
//
//   controls = { kb1: { left: ['KeyA', ''], ... }, kb2: {...}, pad0: {...}, ... pad3: {...} }
//
// Every action has exactly two slots; '' means "nothing bound". Keyboard codes are `KeyboardEvent.code` (physical keys,
// so WASD stays in place on every layout). Gamepad codes are 'B0'..'B31' for buttons and 'A0-' / 'A0+' for the two
// halves of an axis.
import { IN } from '../sim/constants.js';

/** Every remappable action in display order. `index` is the bit number inside the InputFrame. */
export const ACTIONS = Object.freeze([
  { id: 'left', label: 'Move left', bit: IN.LEFT },
  { id: 'right', label: 'Move right', bit: IN.RIGHT },
  { id: 'up', label: 'Aim up', bit: IN.UP },
  { id: 'down', label: 'Down / drop', bit: IN.DOWN },
  { id: 'jump', label: 'Jump', bit: IN.JUMP },
  { id: 'light', label: 'Light attack', bit: IN.LIGHT },
  { id: 'heavy', label: 'Heavy attack', bit: IN.HEAVY },
  { id: 'dodge', label: 'Dodge', bit: IN.DODGE },
  { id: 'pickup', label: 'Pick up / throw', bit: IN.PICKUP },
  { id: 'dash', label: 'Dash', bit: IN.DASH },
  { id: 'taunt', label: 'Taunt', bit: IN.TAUNT },
].map(a => Object.freeze({ ...a, index: Math.log2(a.bit) })));

export const ACTION_IDS = Object.freeze(ACTIONS.map(a => a.id));
const actionById = new Map(ACTIONS.map(a => [a.id, a]));
export const getAction = id => actionById.get(id);

export const KEYBOARDS = Object.freeze(['kb1', 'kb2']);
export const PADS = Object.freeze(['pad0', 'pad1', 'pad2', 'pad3']);
export const DEVICE_IDS = Object.freeze([...KEYBOARDS, ...PADS]);
export const isPad = device => device.startsWith('pad');

const PAD_DEFAULTS = {
  left: ['A0-', 'B14'], right: ['A0+', 'B15'], up: ['A1-', 'B12'], down: ['A1+', 'B13'],
  jump: ['B0', ''], light: ['B2', ''], heavy: ['B3', ''], dodge: ['B7', 'B5'], pickup: ['B1', ''], dash: ['B6', 'B4'], taunt: ['B8', 'B11'],
};

const DEFAULTS = {
  kb1: {
    left: ['KeyA', ''], right: ['KeyD', ''], up: ['KeyW', ''], down: ['KeyS', ''],
    jump: ['Space', ''], light: ['KeyJ', ''], heavy: ['KeyK', ''], dodge: ['KeyL', ''], pickup: ['KeyH', ''], dash: ['ShiftLeft', ''], taunt: ['KeyT', ''],
  },
  // The second column mirrors player 1's right hand (J K L H, Shift) on the bottom row, for laptops without a numpad.
  kb2: {
    left: ['ArrowLeft', ''], right: ['ArrowRight', ''], up: ['ArrowUp', ''], down: ['ArrowDown', ''],
    jump: ['Numpad0', 'KeyM'], light: ['Numpad1', 'Comma'], heavy: ['Numpad2', 'Period'], dodge: ['Numpad3', 'Slash'],
    pickup: ['Numpad5', 'KeyN'], dash: ['Numpad4', 'ShiftRight'], taunt: ['Numpad6', ''],
  },
  pad0: PAD_DEFAULTS, pad1: PAD_DEFAULTS, pad2: PAD_DEFAULTS, pad3: PAD_DEFAULTS,
};

const copyDevice = d => Object.fromEntries(ACTION_IDS.map(id => [id, [...d[id]]]));
/** A fresh, editable copy of the default controls of one device. */
export const defaultDevice = device => copyDevice(DEFAULTS[device]);
/** A fresh, editable copy of all default controls. */
export const defaultControls = () => Object.fromEntries(DEVICE_IDS.map(d => [d, defaultDevice(d)]));

// Escape is the one key that always works; the others belong to the browser or the system.
const RESERVED = new Set(['Escape', 'F1', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu', 'PrintScreen', 'BrowserBack', 'BrowserForward']);
/** Codes that can never be bound: Escape and the Start button pause the game, the rest is taken by the browser. */
export const isReserved = code => RESERVED.has(code) || code === 'B9' || code === 'B16';

const KEY_CODE = /^[A-Z][A-Za-z0-9]{1,24}$/;
const PAD_CODE = /^(B([0-9]|[12][0-9]|3[01])|A[0-9][+-])$/;
/** Is `code` something this kind of device can send and a player may bind? */
export function isValidCode(device, code) {
  if (typeof code !== 'string' || isReserved(code)) return false;
  return isPad(device) ? PAD_CODE.test(code) : KEY_CODE.test(code) && !PAD_CODE.test(code);
}

/** Devices that share hardware with `device`: both keyboard schemes live on one keyboard, every pad stands alone. */
const sharedWith = device => (isPad(device) ? [device] : KEYBOARDS);

/**
 * Who already uses `code`? Looks at every scheme on the same hardware and ignores the slot being edited.
 * @returns {{ device: string, action: string, slot: number } | null}
 */
export function findConflict(controls, device, action, slot, code) {
  if (!code) return null;
  for (const d of sharedWith(device)) {
    for (const a of ACTION_IDS) {
      for (let s = 0; s < 2; s++) {
        if (controls[d][a][s] === code && !(d === device && a === action && s === slot)) return { device: d, action: a, slot: s };
      }
    }
  }
  return null;
}

/**
 * Bind `code`. Without `swap` a key that is already taken is refused and the conflict returned; with `swap` the other
 * action receives whatever this slot held before, so no key is ever bound twice.
 * @returns {{ ok: boolean, conflict: ReturnType<typeof findConflict>, reason?: 'reserved'|'invalid' }}
 */
export function bind(controls, device, action, slot, code, swap = false) {
  if (code && isReserved(code)) return { ok: false, conflict: null, reason: 'reserved' };
  if (code && !isValidCode(device, code)) return { ok: false, conflict: null, reason: 'invalid' };
  const conflict = findConflict(controls, device, action, slot, code);
  if (conflict && !swap) return { ok: false, conflict };
  if (conflict) controls[conflict.device][conflict.action][conflict.slot] = controls[device][action][slot];
  controls[device][action][slot] = code;
  return { ok: true, conflict };
}

/**
 * Put one device back to its defaults. If the other keyboard scheme had taken one of those keys, that slot goes back to
 * its own default, or is cleared when even that is in use.
 * @returns {number} how many bindings of other schemes had to change
 */
export function resetDevice(controls, device) {
  controls[device] = defaultDevice(device);
  let changed = 0;
  for (const d of sharedWith(device)) {
    if (d === device) continue;
    for (const a of ACTION_IDS) {
      for (let s = 0; s < 2; s++) {
        const code = controls[d][a][s];
        if (!code || !usedBy(controls[device], code)) continue;
        const own = DEFAULTS[d][a][s];
        controls[d][a][s] = own && !findConflict(controls, d, a, s, own) ? own : '';
        changed++;
      }
    }
  }
  return changed;
}

const usedBy = (map, code) => ACTION_IDS.some(a => map[a].includes(code));

/** Is every action of this device at its default? */
export const isDefault = (controls, device) => ACTION_IDS.every(a => [0, 1].every(s => controls[device][a][s] === DEFAULTS[device][a][s]));

/**
 * Turn anything (a damaged save file, an older version, a hand-edited string) into valid controls. Unknown codes fall back
 * to the default, duplicates keep their first owner, a deliberately empty slot stays empty.
 */
export function sanitizeControls(raw) {
  const out = {};
  const isObj = v => v !== null && typeof v === 'object';
  for (const d of DEVICE_IDS) {
    out[d] = {};
    const src = isObj(raw) && Object.hasOwn(raw, d) && isObj(raw[d]) ? raw[d] : {};
    for (const a of ACTION_IDS) {
      const pair = Object.hasOwn(src, a) && Array.isArray(src[a]) ? src[a] : null;
      out[d][a] = [0, 1].map(s => {
        const code = pair ? pair[s] : undefined;
        return code === '' || isValidCode(d, code) ? code : DEFAULTS[d][a][s];
      });
    }
  }
  for (const d of DEVICE_IDS) {
    for (const a of ACTION_IDS) {
      for (let s = 0; s < 2; s++) {
        const first = out[d][a][s] && findConflict(out, d, a, s, out[d][a][s]);
        if (first && isEarlier(first, d, a, s)) out[d][a][s] = '';
      }
    }
  }
  return out;
}

const order = (d, a, s) => DEVICE_IDS.indexOf(d) * 100 + ACTION_IDS.indexOf(a) * 2 + s;
const isEarlier = (ref, d, a, s) => order(ref.device, ref.action, ref.slot) < order(d, a, s);
