// Everything the player can change, in one live object that is kept in localStorage.
//
// Read plain fields at the moment of use; they are always valid:
//   settings.audio.master | music | sfx | ambience | ui   0..1
//   settings.shake          0..1     screen shake strength
//   settings.reduceFlash    boolean  replace white flashes with gentle ones
//   settings.showHitboxes   boolean
//   settings.damageNumbers  boolean  small numbers at the point of impact
//   settings.quality        'auto' | 'high' | 'low'
//   settings.showFps        boolean
//   settings.controls       see src/input/bindings.js
// Change them with `set('audio.music', 0.5)`, which validates, notifies `onChange` listeners and saves soon after.
// Screens may keep their own small choices with `remember(key, value)` and `recall(key, fallback)`.
//
// No DOM at import time, so tests run this in Node with a fake storage.
import { defaultControls, resetDevice, sanitizeControls } from '../input/bindings.js';

export const STORAGE_KEY = 'clashborne.settings';
const VERSION = 1;
const SAVE_DELAY_MS = 250;
/** Remembered choices are small; anything bigger than this is a bug or a damaged file. */
const MAX_MEMORY = 20000;

const num = (def, lo, hi) => ({ def, clean: v => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def) });
const flag = def => ({ def, clean: v => (typeof v === 'boolean' ? v : def) });
const oneOf = (def, ...all) => ({ def, clean: v => (all.includes(v) ? v : def) });

/** Path → default and validator. The audio buses sound as their author mixed them at 1; master leaves some headroom. */
const FIELDS = {
  'audio.master': num(0.8, 0, 1), 'audio.music': num(1, 0, 1), 'audio.sfx': num(1, 0, 1), 'audio.ambience': num(1, 0, 1), 'audio.ui': num(1, 0, 1),
  shake: num(1, 0, 1), reduceFlash: flag(false), showHitboxes: flag(false), damageNumbers: flag(true),
  quality: oneOf('auto', 'auto', 'high', 'low'), showFps: flag(false),
};

/** First visit: whoever asked the system for less motion gets less shake and no hard flashes, without having to look for it. */
function wantsCalm() {
  try { return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true; } catch { return false; }
}

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const dig = (o, path) => path.split('.').reduce((v, k) => (isObj(v) && Object.hasOwn(v, k) ? v[k] : undefined), o);

/** localStorage, or null where it is blocked (private windows, sandboxed frames, Node). */
function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export class Settings {
  constructor(storage = browserStorage()) {
    this.storage = storage;
    this.listeners = new Set();
    this.timer = 0;
    this.audio = {};
    this.load();
  }

  /** Read the saved file. Anything missing, damaged or out of range becomes its default; the rest survives. */
  load() {
    let raw = null;
    try { raw = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? 'null'); } catch { /* damaged file: start from the defaults */ }
    if (!isObj(raw)) raw = wantsCalm() ? { shake: 0.3, reduceFlash: true } : {};
    for (const [path, field] of Object.entries(FIELDS)) this.put(path, field.clean(dig(raw, path)));
    this.controls = sanitizeControls(raw.controls);
    this.memory = new Map(isObj(raw.memory) ? Object.entries(raw.memory) : []);
  }

  put(path, value) {
    const [a, b] = path.split('.');
    if (b) this[a][b] = value; else this[a] = value;
  }

  get(path) { return dig({ ...this, audio: this.audio }, path); }

  /** Change one value. Invalid input falls back to the default instead of breaking the game. @returns {any} the stored value */
  set(path, value) {
    const field = FIELDS[path];
    if (!field) throw new Error(`Unknown setting: ${path}`);
    const next = field.clean(value);
    if (this.get(path) === next) return next;
    this.put(path, next);
    this.changed(path, next);
    return next;
  }

  /** Call after editing `settings.controls` in place. */
  controlsChanged() { this.changed('controls', this.controls); }

  changed(path, value) {
    for (const fn of this.listeners) fn(path, value);
    this.saveSoon();
  }

  /** @param {(path: string, value: any) => void} fn @returns {() => void} unsubscribe */
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  /** Back to the defaults. `which` is a list of paths; controls are reset per device with `resetControls`. */
  reset(which = Object.keys(FIELDS)) { for (const path of which) this.set(path, FIELDS[path].def); }

  /** @returns {number} how many keys of the other keyboard scheme had to move */
  resetControls(device) {
    let moved = 0;
    if (device) moved = resetDevice(this.controls, device); else this.controls = defaultControls();
    this.controlsChanged();
    return moved;
  }

  /** Keep a small JSON value for next time, for example the last chosen mode. */
  remember(key, value) { this.memory.set(key, structuredClone(value)); this.saveSoon(); }
  recall(key, fallback) { return this.memory.has(key) ? structuredClone(this.memory.get(key)) : fallback; }

  saveSoon() {
    if (this.timer || !this.storage) return;
    this.timer = setTimeout(() => this.save(), SAVE_DELAY_MS);
    this.timer.unref?.(); // Node only: a pending save must not keep a test run alive
  }

  save() {
    clearTimeout(this.timer);
    this.timer = 0;
    if (!this.storage) return;
    const file = { version: VERSION, audio: this.audio, controls: this.controls, memory: Object.fromEntries(this.memory) };
    for (const path of Object.keys(FIELDS)) if (!path.includes('.')) file[path] = this[path];
    if (JSON.stringify(file.memory).length > MAX_MEMORY) file.memory = {};
    try { this.storage.setItem(STORAGE_KEY, JSON.stringify(file)); } catch { /* storage full or blocked: settings last for this visit */ }
  }
}

/** The game's one settings object. */
export const settings = new Settings();
