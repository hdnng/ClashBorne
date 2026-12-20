// What is printed on a key or button. The UI draws the caps (src/ui/glyphs.js); this file only knows names.

/** Keys whose cap shows a symbol that the UI draws itself. */
export const KEY_ICONS = Object.freeze({
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'enter', NumpadEnter: 'enter', Backspace: 'backspace',
});

const NAMED = {
  Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt',
  Escape: 'Esc', Tab: 'Tab', CapsLock: 'Caps', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=',
  IntlBackslash: '<', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', Enter: 'Enter', Backspace: 'Bksp',
  NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
  ScrollLock: 'ScrLk', Pause: 'Pause', NumLock: 'NumLk',
};

/** Keys that print a character, so their cap depends on the keyboard layout. */
const PRINTING = /^(Key[A-Z]|Digit[0-9]|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Backslash|Backquote|Minus|Equal|IntlBackslash)$/;
/** Letters as printed on this player's keyboard ('KeyQ' shows "A" on AZERTY). Filled by `loadKeyboardLayout`. */
let layout = null;

/** Ask the browser for the real key caps. Optional: without it the US names are shown. Resolves to true when labels changed. */
export async function loadKeyboardLayout() {
  try {
    layout = (await globalThis.navigator?.keyboard?.getLayoutMap?.()) ?? null;
  } catch {
    layout = null; // not available in this browser or frame
  }
  return !!layout;
}

/** Short text for a keyboard code, e.g. 'KeyJ' → 'J', 'Numpad1' → 'Num 1'. */
export function keyLabel(code) {
  if (!code) return '';
  if (/^Numpad[0-9]$/.test(code)) return `Num ${code[6]}`;
  const printed = PRINTING.test(code) && layout?.get(code);
  if (printed) return printed.toUpperCase();
  if (NAMED[code]) return NAMED[code];
  if (/^Key[A-Z]$/.test(code)) return code[3];
  if (/^Digit[0-9]$/.test(code)) return code[5];
  return code;
}

const BUTTONS = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'],
  ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'LS', 'RS', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'],
};
const AXES = ['Left stick', 'Left stick', 'Right stick', 'Right stick'];

/** Text for a gamepad code in the words of that pad, e.g. ('B0', 'ps') → 'Cross', 'A0-' → 'Left stick left'. */
export function padLabel(code, style = 'xbox') {
  if (!code) return '';
  if (code[0] === 'B') return BUTTONS[style]?.[+code.slice(1)] ?? `Button ${code.slice(1)}`;
  const axis = +code[1], plus = code[2] === '+';
  const dir = axis % 2 ? (plus ? 'down' : 'up') : plus ? 'right' : 'left';
  return AXES[axis] ? `${AXES[axis]} ${dir}` : `Axis ${axis} ${plus ? '+' : '-'}`;
}

/** Text for any code, whatever device it belongs to. */
export const codeLabel = (code, style) => (/^(B\d+|A\d[+-])$/.test(code) ? padLabel(code, style) : keyLabel(code));
