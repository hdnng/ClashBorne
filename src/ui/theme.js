// Colours, type and motion shared by everything in the interface. Values from DESIGN.md section 3.

/** The palette. `ink` is the darkest dark and `paper` the lightest light of the whole game. */
export const C = Object.freeze({
  ink: '#1A1333', paper: '#FFF4DC',
  gold: '#FFB938', coral: '#FF5A4E', teal: '#1FC8B4', violet: '#7A4DFF', sky: '#58B7FF',
  /** Panels: ink lifted a little, for surfaces on top of ink. */
  night: '#2A1F52', dusk: '#3D2D73', haze: '#6A58A8',
  /** Secondary text on dark surfaces; passes 4.5:1 on `ink` and `night`. */
  mute: '#B9ABD9',
  goldDeep: '#E08A1E', coralDeep: '#C22F3F', tealDeep: '#0E8A86',
});

/** One accent per player slot, and the two team colours. */
export const PLAYER_COLORS = Object.freeze(['#FF5A4E', '#4AA8FF', '#FFB938', '#5BD66B']);
export const TEAM_COLORS = Object.freeze(['#FF6A3D', '#2FB4FF']);
export const TEAM_NAMES = Object.freeze(['Ember', 'Tide']);

/** Panels are cut and type leans at the same angle. */
export const SLANT = Math.tan(12 * Math.PI / 180);

// `condensed` keeps the text as narrow as the fallbacks (Arial Narrow, Impact), so a missing font never breaks a layout.
const DISPLAY = '"Bahnschrift","Avenir Next Condensed","Arial Narrow",Impact,sans-serif';
const BODY = '"Bahnschrift","Avenir Next","Segoe UI",system-ui,sans-serif';
let display = DISPLAY, body = BODY;
/** CSS font strings: `F.display(34)` for labels, `F.body(18)` for sentences. */
export const F = {
  display: size => `italic 700 condensed ${size}px ${display}`,
  upright: size => `700 condensed ${size}px ${display}`,
  body: (size, weight = 400) => `${weight} ${size}px ${body}`,
};
/** Force other fonts, to check that every layout survives them (`?fonts=Impact`). */
export function overrideFonts(family) { display = body = family ? `${family},sans-serif` : DISPLAY; }

// ---- motion ---------------------------------------------------------------------------------------------------------

export const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = {
  out: t => 1 - (1 - t) ** 3,
  in: t => t ** 3,
  io: t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
  outQuint: t => 1 - (1 - t) ** 5,
  /** Shoots about 10% past the target, then settles. */
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};
/** Progress of something that starts `delay` ticks in and takes `dur` ticks. */
export const phase = (t, delay, dur) => clamp01((t - delay) / dur);

/** A damped spring advanced once per tick. Keeps the previous value so that drawing can interpolate. */
export class Spring {
  constructor(value = 0, stiffness = 0.22, damping = 0.62) {
    this.value = this.prev = this.target = value;
    this.velocity = 0;
    this.k = stiffness;
    this.d = damping;
  }

  /** @returns {boolean} still moving */
  update() {
    this.prev = this.value;
    this.velocity = (this.velocity + (this.target - this.value) * this.k) * this.d;
    this.value += this.velocity;
    if (Math.abs(this.velocity) < 0.0005 && Math.abs(this.target - this.value) < 0.0005) { this.value = this.target; this.velocity = 0; }
    return this.value !== this.prev;
  }

  at(alpha) { return this.prev + (this.value - this.prev) * alpha; }
  snap(value) { this.value = this.prev = this.target = value; this.velocity = 0; }
}

// ---- colour ---------------------------------------------------------------------------------------------------------

const rgbCache = new Map();
/** '#RRGGBB' → [r, g, b] */
export function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); rgbCache.set(hex, c = [n >> 16, (n >> 8) & 255, n & 255]); }
  return c;
}
const alphaCache = new Map();
/** The colour with an opacity, e.g. fade(C.ink, 0.6). Opacity is rounded to 1/100 so that results can be cached. */
export function fade(hex, a) {
  const pct = Math.round(clamp01(a) * 100), key = hex + pct;
  let s = alphaCache.get(key);
  if (!s) {
    const [r, g, b] = rgb(hex);
    if (alphaCache.size > 4000) alphaCache.clear();
    alphaCache.set(key, s = `rgba(${r},${g},${b},${pct / 100})`);
  }
  return s;
}
export function blend(a, b, t) {
  const p = rgb(a), q = rgb(b);
  return `#${[0, 1, 2].map(i => Math.round(p[i] + (q[i] - p[i]) * clamp01(t)).toString(16).padStart(2, '0')).join('')}`;
}
/** Darker, and pulled toward indigo: shadows in this game are never just black on top. */
export const shade = (hex, t) => blend(hex, '#2B1A5C', t);
export const tint = (hex, t) => blend(hex, C.paper, t);

// ---- shared helpers ---------------------------------------------------------------------------------------------------

/** Small seeded random source for decoration, so that art looks the same on every visit. */
export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

let onReturn = null;
const returned = () => onReturn?.();
/**
 * When the browser's GPU process restarts (driver update, sleep, crash), every canvas comes back empty and with its transform gone. `fn` hears of each
 * canvas made here that comes back. Only the app listens; whoever keeps pictures has a method `repaint()`, see docs/UI_GUIDE.md.
 */
export function watchCanvases(fn) { onReturn = fn; }

/** An offscreen canvas whose context already speaks logical units at `scale` device pixels each. */
export function makeCanvas(w, h, scale = 1) {
  const c = document.createElement('canvas');
  c.addEventListener?.('contextrestored', returned);
  c.width = Math.max(1, Math.ceil(w * scale));
  c.height = Math.max(1, Math.ceil(h * scale));
  const g = c.getContext('2d');
  g.scale(scale, scale);
  return { canvas: c, g, w, h, scale };
}
