// Reading gamepads: stick quantising, buttons and axes as codes, and what kind of pad it is (for the button pictures).
import { IN } from '../sim/constants.js';

/** Radial deadzone and angular hysteresis. The stick engages at `on`, lets go below `off`, and has to travel `hyst` degrees past a sector border. */
export const STICK = { on: 0.42, off: 0.30, hyst: 7 };
/** An axis half used as a button (triggers on odd pads, right stick). */
const AXIS_ON = 0.5, AXIS_OFF = 0.35;

// Sector 0 is right, then clockwise in screen space: 2 = down, 4 = left, 6 = up.
const SECTOR_BITS = [IN.RIGHT, IN.RIGHT | IN.DOWN, IN.DOWN, IN.DOWN | IN.LEFT, IN.LEFT, IN.LEFT | IN.UP, IN.UP, IN.UP | IN.RIGHT];

/** 8-way quantiser with memory, one per stick. `read(x, y)` returns direction bits; +y is down, like the Gamepad API. */
export class StickQuantiser {
  constructor() { this.sector = -1; }

  read(x, y) {
    const mag = Math.sqrt(x * x + y * y);
    if (!(mag >= (this.sector < 0 ? STICK.on : STICK.off))) { this.sector = -1; return 0; } // also catches NaN
    const deg = Math.atan2(y, x) * 180 / Math.PI;
    if (this.sector >= 0) {
      let off = deg - this.sector * 45;
      off -= Math.round(off / 360) * 360;
      if (Math.abs(off) <= 22.5 + STICK.hyst) return SECTOR_BITS[this.sector];
    }
    this.sector = (Math.round(deg / 45) + 8) % 8;
    return SECTOR_BITS[this.sector];
  }
}

const buttonDown = b => !!b && (typeof b === 'object' ? b.pressed || b.value > AXIS_ON : b > AXIS_ON);

/**
 * Pads without the standard mapping often report the D-pad as one "hat" axis: -1 is up, then clockwise in steps of 2/7,
 * and a value outside [-1, 1] is neutral.
 */
function hatBits(v) {
  const pos = (v + 1) * 3.5, step = Math.round(pos);   // 0 = up ... 7 = up-left
  // Chrome reports 0 until the hat moves for the first time. That lies between two positions, so it must not count as one.
  if (!(step >= 0 && step <= 7 && Math.abs(pos - step) < 0.2)) return 0;
  return SECTOR_BITS[(step + 6) % 8];
}

/** The live state of one connected pad as a set of codes, plus an edge list for menus and remapping. */
export class PadReader {
  constructor() {
    this.codes = new Set();     // 'B0', 'A2+', ... currently down
    this.axes = [0, 0, 0, 0];   // raw values for the tester
    this.stick = new StickQuantiser();
    this.menuStick = new StickQuantiser();
    this.pressed = [];          // codes that went down in the last read()
  }

  /** @param {{ buttons: any[], axes: number[], mapping?: string }} pad */
  read(pad) {
    this.pressed.length = 0;
    for (let i = 0; i < pad.buttons.length && i < 32; i++) this.mark(`B${i}`, buttonDown(pad.buttons[i]));
    const hat = pad.mapping !== 'standard' && pad.axes.length > 9 ? hatBits(pad.axes[9]) : -1;
    if (hat >= 0) {
      this.mark('B12', !!(hat & IN.UP)); this.mark('B13', !!(hat & IN.DOWN));
      this.mark('B14', !!(hat & IN.LEFT)); this.mark('B15', !!(hat & IN.RIGHT));
    }
    for (let i = 0; i < pad.axes.length && i < 8; i++) {
      const v = Number.isFinite(pad.axes[i]) ? pad.axes[i] : 0;
      if (i < 4) this.axes[i] = v;
      this.markAxis(`A${i}-`, -v); this.markAxis(`A${i}+`, v);
    }
  }

  markAxis(code, v) { this.mark(code, v > (this.codes.has(code) ? AXIS_OFF : AXIS_ON)); }

  mark(code, down) {
    if (down === this.codes.has(code)) return;
    if (down) { this.codes.add(code); this.pressed.push(code); } else this.codes.delete(code);
  }

  /** Analog value 0..1 of an axis code. */
  analog(code) {
    const v = this.axes[+code[1]] ?? 0;
    return Math.max(0, code[2] === '+' ? v : -v);
  }
}

const PLAYSTATION = /054c|playstation|dualshock|dualsense|^wireless controller/i;
const SWITCH = /057e|joy-?con|pro controller|switch/i;

/** Which set of button pictures fits this pad. */
export function padStyle(id = '') {
  if (PLAYSTATION.test(id)) return 'ps';
  if (SWITCH.test(id)) return 'switch';
  return 'xbox';
}

/** "Xbox 360 Controller (XInput STANDARD GAMEPAD)" → "Xbox 360 Controller" */
export function padName(id = '') {
  const name = id.replace(/\(.*?\)/g, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').replace(/\s+/g, ' ').trim();
  return name || 'Gamepad';
}
