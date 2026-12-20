// Menu keys of one particular device. Where several people use menus at the same time, "Enter" is not good enough: on a shared keyboard it
// belongs to player 2. Also the hint bar for such screens, in the look of Screen.drawHints and clickable in the same way.
import { input } from '../input/index.js';
import { glyph, glyphWidth } from './glyphs.js';
import { slab, text, textWidth } from './draw.js';
import { C, F } from './theme.js';

const PAD = { ok: ['B0'], back: ['B1'], lr: ['B14', 'B15'], ud: ['B12', 'B13'], tabs: ['B4', 'B5'], alt2: ['B2'] };
const CODES = {
  kb1: { ok: ['Space'], back: ['Escape'], lr: ['KeyA', 'KeyD'], ud: ['KeyW', 'KeyS'], tabs: ['KeyQ', 'KeyE'], alt2: ['KeyX'] },
  kb2: { ok: ['Enter'], back: ['Backspace'], lr: ['ArrowLeft', 'ArrowRight'], ud: ['ArrowUp', 'ArrowDown'], tabs: ['PageUp', 'PageDown'], alt2: ['Delete'] },
  mouse: { ok: ['mouse'], back: ['mouseR'], lr: ['mouse'], ud: ['mouse'], tabs: ['mouse'], alt2: ['mouse'] },
};
/** @param {string} device  an id from input.devices(), or 'mouse' @param {'ok'|'back'|'lr'|'ud'|'tabs'|'alt2'} action */
export const menuCodes = (device, action) => (CODES[device] ?? PAD)[action] ?? [];
export const padStyleOf = device => input.pads[device]?.style ?? 'xbox';
/** The device that was used last, with the mouse counted as one of its own. */
export const lastDevice = () => (input.last.type === 'mouse' ? 'mouse' : input.last.device);
/** Who plays when this device is used: a mouse has no buttons for a fight, so it stands for the keyboard. */
export const playingDevice = () => (input.last.type === 'mouse' ? 'kb1' : input.last.device);

const Y = 690, H = 40;
/** Lay out [action, label] pairs for a device. Returns what Screen.hintAt reads: { items, x, w }. */
export function layoutHints(list, device) {
  const items = [], style = padStyleOf(device);
  let x = 0;
  for (const [action, label] of list) {
    const x0 = x, parts = [];
    for (const code of menuCodes(device, action)) { parts.push([code, x]); x += glyphWidth(code, 27, style) + 4; }
    x += 5;
    const tx = x;
    x += textWidth(F.body(17, 600), label) + 24;
    items.push({ action, label, parts, x0, tx, x1: x - 12 });
  }
  return { key: `${device}|${list.flat()}`, items, x: 1280 - 34 - (x + 22), w: x + 22, style };
}

export function drawHintBar(g, bar) {
  slab(g, bar.x, Y - H / 2, bar.w, H, { fill: C.ink, alpha: 0.82 });
  for (const it of bar.items) {
    for (const [code, x] of it.parts) glyph(g, code, bar.x + 24 + x, Y, { h: 27, style: bar.style });
    text(g, it.label, bar.x + 24 + it.tx, Y + 1, { size: 17, font: s => F.body(s, 600), baseline: 'middle' });
  }
}
