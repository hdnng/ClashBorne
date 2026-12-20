// Key caps and gamepad buttons, drawn as little objects. One code in (the same codes as in src/input/bindings.js), one
// picture out, in the style of the device the player is holding.
import { KEY_ICONS, keyLabel } from '../input/labels.js';
import { getAction } from '../input/bindings.js';
import { text, textWidth, fitSize, sprites } from './draw.js';
import { C, F, blend, fade } from './theme.js';

const TAU = Math.PI * 2;
/** Face buttons in the order of the standard mapping: bottom, right, left, top. */
const FACE = {
  xbox: [['A', '#5BD66B'], ['B', '#FF5A4E'], ['X', '#4AA8FF'], ['Y', '#FFB938']],
  switch: [['B', '#FFF4DC'], ['A', '#FFF4DC'], ['Y', '#FFF4DC'], ['X', '#FFF4DC']],
  ps: [['cross', '#7FB2FF'], ['circle', '#FF7A7A'], ['square', '#F29BE0'], ['triangle', '#5FE0B8']],
};
const SHOULDER = { xbox: ['LB', 'RB', 'LT', 'RT'], ps: ['L1', 'R1', 'L2', 'R2'], switch: ['L', 'R', 'ZL', 'ZR'] };
const isPadCode = code => /^(B\d+|A\d[+-])$/.test(code);

function keyWidth(code, h) {
  if (KEY_ICONS[code] && !/Enter|Back/.test(code)) return h;
  const label = capText(code), w = textWidth(F.upright(h * capScale(label)), label) + h * 0.52;
  return Math.max(h, w);
}
const capText = code => keyLabel(code).replace(/^Num /, '');
const capScale = label => (label.length > 1 ? 0.46 : 0.58);

/** Width of the picture for `code` at height `h`. */
export function glyphWidth(code, h, style = 'xbox') {
  if (!code) return h;
  if (code === 'mouse' || code === 'mouseR') return h * 0.74;
  if (!isPadCode(code)) return keyWidth(code, h) + (/^Numpad\d$/.test(code) ? h * 0.26 : 0);
  const i = code[0] === 'B' ? +code.slice(1) : -1;
  return i >= 4 && i <= 7 ? h * 1.3 : h;
}

/**
 * Draw the key or button for `code` with its left edge at x and its vertical centre at y.
 * Every picture is baked once per size and state.
 * @param {Object} [o] @param {number} [o.h] height @param {string} [o.style] 'xbox' | 'ps' | 'switch'
 * @param {number|boolean} [o.down] pressed (from 0.5 on) @param {boolean} [o.dim] greyed out
 * @returns {number} its width
 */
export function glyph(g, code, x, y, { h = 28, style = 'xbox', down = 0, dim = false } = {}) {
  const w = glyphWidth(code, h, style), before = g.globalAlpha, on = down >= 0.5 ? 1 : 0, pad = Math.ceil(h * 0.16);
  if (dim) g.globalAlpha = before * 0.4;
  sprites.draw(g, `glyph|${code}|${h}|${style}|${on}`, x - pad, y - h / 2 - pad, w + pad * 2, h + pad * 2, p => {
    const py = h / 2 + pad;
    if (!code) emptyCap(p, pad, py, w, h);
    else if (code === 'mouse' || code === 'mouseR') mouse(p, pad, py, w, h, code === 'mouseR');
    else if (isPadCode(code)) padButton(p, code, pad, py, w, h, style, on);
    else key(p, code, pad, py, w, h, on);
  });
  g.globalAlpha = before;
  return w;
}

function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/** A cap with a visible front side. Pressing it shortens the side and lights the top. */
function cap(g, x, y, w, h, r, down, face = C.paper, side = '#B59FC9') {
  const lip = h * 0.15 * (1 - down * 0.8), top = y - h / 2 + h * 0.15 * down * 0.8, body = h * 0.85;
  round(g, x, top, w, body + lip, r); g.fillStyle = C.ink; g.fill();
  const b = Math.max(1.2, h * 0.055);
  round(g, x + b, top + b, w - b * 2, body + lip - b * 2, r * 0.8); g.fillStyle = side; g.fill();
  round(g, x + b, top + b, w - b * 2, body - b * 2, r * 0.8); g.fillStyle = down ? blend(face, C.gold, down) : face; g.fill();
  return top + body / 2; // centre of the top face
}

function emptyCap(g, x, y, w, h) {
  round(g, x + 1, y - h / 2 + 1, w - 2, h - 2, h * 0.2);
  g.strokeStyle = fade(C.mute, 0.6); g.lineWidth = 1.5; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
  g.fillStyle = fade(C.mute, 0.6); g.fillRect(x + w / 2 - h * 0.14, y - 1, h * 0.28, 2);
}

function key(g, code, x, y, w, h, down) {
  const numpad = /^Numpad\d$/.test(code);
  if (numpad) { // a small tab that says where the key is
    const tw = h * 0.5;
    round(g, x, y - h * 0.5, tw, h * 0.72, h * 0.12); g.fillStyle = C.ink; g.fill();
    g.save(); g.translate(x + h * 0.17, y - h * 0.14); g.rotate(-Math.PI / 2);
    text(g, 'NUM', 0, 0, { size: h * 0.27, color: C.gold, align: 'center', baseline: 'middle', font: F.upright });
    g.restore();
    x += h * 0.26; w -= h * 0.26;
  }
  const cy = cap(g, x, y, w, h, h * 0.2, down), icon = KEY_ICONS[code], cx = x + w / 2;
  g.fillStyle = C.ink;
  if (icon === 'enter' || icon === 'backspace') {
    const label = capText(code);
    text(g, label, cx, cy + h * 0.02, { size: h * capScale(label), color: C.ink, align: 'center', baseline: 'middle', font: F.upright });
  } else if (icon) arrow(g, cx, cy, h * 0.2, { left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2 }[icon]);
  else {
    const label = capText(code), size = fitSize(F.upright, label, h * capScale(label), w - h * 0.3);
    text(g, label, cx, cy + h * 0.025, { size, color: C.ink, align: 'center', baseline: 'middle', font: F.upright });
  }
}

function arrow(g, x, y, r, a) {
  const at = (d, o) => [x + Math.cos(a + o) * d, y + Math.sin(a + o) * d];
  g.beginPath();
  g.moveTo(...at(r * 1.2, 0)); g.lineTo(...at(r, 2.2)); g.lineTo(...at(r, -2.2));
  g.closePath(); g.fill();
}

function mouse(g, x, y, w, h, right) {
  const r = w / 2, top = y - h / 2;
  round(g, x, top, w, h, r); g.fillStyle = C.ink; g.fill();
  round(g, x + 2, top + 2, w - 4, h - 4, r - 2); g.fillStyle = C.paper; g.fill();
  g.save(); round(g, x + 2, top + 2, w - 4, h - 4, r - 2); g.clip();
  g.fillStyle = C.gold; g.fillRect(right ? x + r : x, top, r, h * 0.44);
  g.fillStyle = C.ink; g.fillRect(x, top + h * 0.42, w, 1.8); g.fillRect(x + r - 0.9, top, 1.8, h * 0.44);
  g.restore();
}

function padButton(g, code, x, y, w, h, style, down) {
  const cx = x + w / 2;
  if (code[0] === 'A') { stick(g, cx, y, h, +code[1] < 2 ? 'L' : 'R', +code[1] % 2 ? (code[2] === '+' ? Math.PI / 2 : -Math.PI / 2) : code[2] === '+' ? 0 : Math.PI, down); return; }
  const i = +code.slice(1);
  if (i < 4) {
    const [name, color] = FACE[style][i], cy = cap(g, x, y, w, h, h / 2, down, C.night, '#120C26');
    const ink = down > 0.5 ? C.ink : color;
    if (style === 'ps') shape(g, name, cx, cy, h * 0.23, ink);
    else text(g, name, cx, cy + h * 0.03, { size: h * 0.62, color: ink, align: 'center', baseline: 'middle', font: F.upright });
  } else if (i < 8) {
    const trigger = i > 5, r = h * 0.28, t = y - h * (trigger ? 0.46 : 0.34), bh = h * (trigger ? 0.9 : 0.68);
    g.beginPath(); g.roundRect(x, t, w, bh, i % 2 ? [r * 0.7, r * 1.6, r * 0.6, r * 0.6] : [r * 1.6, r * 0.7, r * 0.6, r * 0.6]);
    g.fillStyle = C.ink; g.fill();
    const b = Math.max(1.2, h * 0.055);
    g.beginPath(); g.roundRect(x + b, t + b, w - b * 2, bh - b * 2.6, i % 2 ? [r * 0.6, r * 1.4, r * 0.5, r * 0.5] : [r * 1.4, r * 0.6, r * 0.5, r * 0.5]);
    g.fillStyle = down ? blend(C.paper, C.gold, down) : C.paper; g.fill();
    text(g, SHOULDER[style][i - 4], cx, t + bh * 0.5, { size: h * 0.46, color: C.ink, align: 'center', baseline: 'middle', font: F.upright });
  } else if (i === 8 || i === 9) {
    const cy = cap(g, x, y, w, h, h / 2, down, C.night, '#120C26');
    g.strokeStyle = C.paper; g.lineWidth = h * 0.07; g.lineCap = 'round'; g.beginPath();
    const rows = i === 9 ? [-0.13, 0, 0.13] : [-0.08, 0.08];
    for (const r of rows) { g.moveTo(cx - h * 0.15, cy + r * h); g.lineTo(cx + h * 0.15, cy + r * h); }
    g.stroke(); g.lineCap = 'butt';
  } else if (i === 10 || i === 11) stick(g, cx, y, h, i === 10 ? 'L' : 'R', null, down);
  else if (i < 16) dpad(g, cx, y, h, i - 12, down);
  else {
    const cy = cap(g, x, y, w, h, h * 0.3, down, C.night, '#120C26');
    text(g, String(i), cx, cy, { size: h * 0.5, color: C.paper, align: 'center', baseline: 'middle', font: F.upright });
  }
}

/** The four button symbols of pads that use shapes instead of letters. */
function shape(g, name, x, y, r, color) {
  g.strokeStyle = color; g.lineWidth = r * 0.36; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath();
  if (name === 'circle') g.arc(x, y, r, 0, TAU);
  else if (name === 'square') g.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  else if (name === 'triangle') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.05, y + r * 0.75); g.lineTo(x - r * 1.05, y + r * 0.75); g.closePath(); }
  else { g.moveTo(x - r * 0.85, y - r * 0.85); g.lineTo(x + r * 0.85, y + r * 0.85); g.moveTo(x + r * 0.85, y - r * 0.85); g.lineTo(x - r * 0.85, y + r * 0.85); }
  g.stroke();
  g.lineCap = 'butt';
}

/** A thumb stick from above, with an arrow for the direction (null = pressed in). */
function stick(g, x, y, h, side, angle, down) {
  const r = h * 0.5;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = C.ink; g.fill();
  g.beginPath(); g.arc(x, y, r * 0.88, 0, TAU); g.fillStyle = '#3D2D73'; g.fill();
  const ox = angle === null ? 0 : Math.cos(angle) * r * 0.2, oy = angle === null ? 0 : Math.sin(angle) * r * 0.2;
  g.beginPath(); g.arc(x + ox, y + oy, r * 0.6, 0, TAU); g.fillStyle = down ? C.gold : C.paper; g.fill();
  if (angle === null) { text(g, `${side}3`, x, y + h * 0.02, { size: h * 0.34, color: C.ink, align: 'center', baseline: 'middle', font: F.upright }); return; }
  g.fillStyle = C.ink;
  text(g, side, x + ox, y + oy + h * 0.02, { size: h * 0.4, color: C.ink, align: 'center', baseline: 'middle', font: F.upright });
  g.fillStyle = C.gold;
  arrow(g, x + Math.cos(angle) * r * 0.98, y + Math.sin(angle) * r * 0.98, h * 0.13, angle);
}

/** D-pad with one arm lit. `arm`: 0 up, 1 down, 2 left, 3 right, -1 none. */
export function dpad(g, x, y, h, arm, down = 0) {
  const a = h * 0.17, l = h * 0.48;
  const cross = k => { const s = a + k, e = l + k; g.beginPath(); g.moveTo(x - s, y - e); for (const [px, py] of [[s, -e], [s, -s], [e, -s], [e, s], [s, s], [s, e], [-s, e], [-s, s], [-e, s], [-e, -s], [-s, -s]]) g.lineTo(x + px, y + py); g.closePath(); };
  g.lineJoin = 'round';
  cross(0); g.fillStyle = C.ink; g.strokeStyle = C.ink; g.lineWidth = h * 0.08; g.stroke(); g.fill();
  cross(-h * 0.035); g.fillStyle = '#6A58A8'; g.fill();
  if (arm < 0) return;
  const [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][arm], s = a - h * 0.035;
  g.fillStyle = down ? C.gold : C.paper;
  g.fillRect(x + (dx ? (dx > 0 ? s : -l + h * 0.035) : -s), y + (dy ? (dy > 0 ? s : -l + h * 0.035) : -s), dx ? l - s - h * 0.035 : s * 2, dy ? l - s - h * 0.035 : s * 2);
}

// ---- which code to show -----------------------------------------------------------------------------------------------

/** Menu actions per kind of device, for hints. */
const HINT_CODES = {
  keyboard: { ok: ['Enter'], back: ['Escape'], lr: ['ArrowLeft', 'ArrowRight'], ud: ['ArrowUp', 'ArrowDown'], tabs: ['KeyQ', 'KeyE'], alt: ['KeyR'], alt2: ['Delete'], start: ['Enter'] },
  gamepad: { ok: ['B0'], back: ['B1'], lr: ['B14', 'B15'], ud: ['B12', 'B13'], tabs: ['B4', 'B5'], alt: ['B3'], alt2: ['B2'], start: ['B9'] },
  mouse: { ok: ['mouse'], back: ['mouseR'], lr: ['mouse'], ud: ['mouse'], tabs: ['mouse'], alt: ['KeyR'], alt2: ['Delete'], start: ['mouse'] },
};
/** Codes to show for a menu action on the device that was used last. */
export const hintCodes = (type, action) => HINT_CODES[type]?.[action] ?? [];

/**
 * The code a player would press for an in-game action, in the first filled slot.
 * @param {Object} controls  settings.controls @param {string} device @param {string} action  an id from ACTIONS
 */
export function bindingOf(controls, device, action) {
  const pair = getAction(action) ? controls[device]?.[action] : null;
  return pair ? pair[0] || pair[1] : '';
}
