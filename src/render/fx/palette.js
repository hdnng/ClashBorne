// Colours of everything that flashes, burns, splashes or kicks up dust.
// A ramp is always four flat tones, light to dark: [core, light, mid, dark]. Effects never blend colours at run time; every string here is built once
// and reused, because a new colour string per frame would be garbage.

export const INK = '#1A1333';
export const PAPER = '#FFF4DC';
export const WHITE = '#FFFFFF';

const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex2 = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');

/** Mix two '#RRGGBB' colours. Call it at spawn time, never per frame. */
export function mix(a, b, t) {
  const p = rgb(a), q = rgb(b);
  return `#${hex2(p[0] + (q[0] - p[0]) * t)}${hex2(p[1] + (q[1] - p[1]) * t)}${hex2(p[2] + (q[2] - p[2]) * t)}`;
}

/** Perceived brightness 0..1. Particles are painted dark to light with it. */
export function luma(color) {
  const c = rgb(color);
  return (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;
}

/**
 * Shadow tone of a colour: the hue turns toward indigo by at most 30° while the saturation stays up. Plain mixing would turn gold into mud.
 * Gold becomes burnt orange, coral crimson, teal a deep blue.
 */
export function shade(color, depth = 0.5) {
  const [r, g, b] = rgb(color).map(v => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 250 : hi === r ? 60 * (((g - b) / d + 6) % 6) : hi === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  const turn = ((250 - h + 540) % 360) - 180;
  h += Math.max(-30, Math.min(30, turn));
  // Pure blue screams; every other hue may stay rich.
  const cap = h > 185 && h < 275 ? 0.6 : 0.84, l2 = l * depth + 0.03, s2 = Math.max(0.32, Math.min(cap, s)), c = (1 - Math.abs(2 * l2 - 1)) * s2;
  const f = n => { const k = (n + h / 30 + 12) % 12; return l2 - c / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${hex2(f(0) * 255)}${hex2(f(8) * 255)}${hex2(f(4) * 255)}`;
}

const ramps = new Map();
/** Four tones from one colour. Lights drift toward cream, darks toward indigo, as everywhere in the game. Cached. */
export function ramp(color) {
  let r = ramps.get(color);
  if (!r) {
    r = Object.freeze([mix(color, '#FFFDF2', 0.88), mix(color, '#FFF6D8', 0.52), color, shade(color)]);
    ramps.set(color, r);
  }
  return r;
}

/** Effect themes. Use them by name: `colors: 'fire'`. */
export const THEMES = Object.freeze({
  fire: ['#FFF9DC', '#FFD34A', '#FF7A1F', '#C2281F'],
  ice: ['#FFFFFF', '#C9F4FF', '#5FB8F5', '#3550B4'],
  thunder: ['#FFFFFF', '#FFF27A', '#FFC61A', '#7A4DFF'],
  water: ['#F3FFFA', '#92F0E3', '#22B5C2', '#15568F'],
  ghost: ['#FFF4FF', '#CFB6FF', '#8B5CF0', '#3B2190'],
  sun: ['#FFFDEE', '#FFE67E', '#FFB326', '#DB4F20'],
  paper: ['#FFFFFF', '#FFF4DC', '#EBCFA0', '#B0705A'],
  wind: ['#FFFFFF', '#DDFBF2', '#83E2D3', '#2F8CA6'],
  stone: ['#FFEFCF', '#D8BF9E', '#9C7B74', '#4F3B5B'],
  steam: ['#FFFFFF', '#E9F4F6', '#B5CFDF', '#6B82AE'],
  metal: ['#FFFFFF', '#D5E4EF', '#8FA8C4', '#48507F'],
  tar: ['#FFB938', '#6A4A86', '#33224F', '#1A1333'],
  bramble: ['#F4FFC9', '#A9DB5A', '#4B9A4E', '#1F4E57'],
  bloom: ['#FFF3F7', '#FFB3CF', '#F2548F', '#8A1F62'],
  echo: ['#FFFFFF', '#FFF0B8', '#FFC94D', '#E0762B'],
});

/** Sparks by weapon material, one hue each, so that you know what hit you. */
export const MATERIAL = Object.freeze({
  unarmed: ['#FFFFFF', '#FFF3CF', '#FFD98C', '#C07A48'],
  blade: ['#FFFFFF', '#C9F2FF', '#4DB2FF', '#2A46B8'],
  hammer: ['#FFFAE4', '#FFD257', '#FF8121', '#B42C20'],
  lance: ['#FFFDEE', '#FFEA8C', '#FFB01C', '#A44E1C'],
  fists: ['#FFF9F0', '#FFC6A8', '#FF584C', '#9E1C4C'],
  bow: ['#FBFFE8', '#C8F7AE', '#3CCB8C', '#13706E'],
  scythe: ['#FFF6FF', '#DCBCFF', '#9857FF', '#46229F'],
  bomb: THEMES.fire, orb: THEMES.bramble, mine: THEMES.bloom, echo: THEMES.echo,
});

/** Dust by surface: [light, mid, dark]. */
export const SURFACE = Object.freeze({
  stone: ['#FBEBD0', '#D6BFA4', '#8F7886'],
  wood: ['#F9E2B6', '#D6A877', '#8D5D50'],
  metal: ['#E6F0F5', '#A6BACD', '#616D92'],
  grass: ['#EDF6BA', '#AECB6C', '#518759'],
  air: ['#FFFFFF', '#E4F3F2', '#9DC0D6'],
});

export const PLAYER = Object.freeze(['#FF5A4E', '#4AA8FF', '#FFB938', '#5BD66B']);
export const TEAM = Object.freeze(['#FF6A3D', '#2FB4FF']);

/** The magic colour of each character, per palette variant (DESIGN §10). */
const ACCENT = Object.freeze({
  brannoc: ['#FF7A24', '#2FD9C6', '#7CCBFF', '#A868FF'],
  sorrel: ['#1FC8B4', '#EE3A52', '#6672FF', '#E8AC2C'],
  maelis: ['#9B68FF', '#E8415A', '#49C28A', '#FF8FA6'],
  veyra: ['#FFC03C', '#FF4FC2', '#2FC6C0', '#FF8FB0'],
  tavi: ['#FFD91F', '#FF4FD6', '#2FD6B6', '#5FC0FF'],
  oriane: ['#22C2C0', '#FF6656', '#4ADCFF', '#FFA03C'],
});
const accentRamps = {};
for (const id of Object.keys(ACCENT)) accentRamps[id] = ACCENT[id].map(ramp);

/** Accent ramp of a fighter ({ charId, color }). Unknown characters glow gold. */
export function accentOf(f) {
  const list = f && accentRamps[f.charId];
  return list ? list[f.color & 3] : ramp('#FFB938');
}

/** Identification colour: the team's in 2v2, otherwise the player slot's. */
export function playerColor(f, m) {
  if (!f) return PLAYER[0];
  return m?.config?.mode === '2v2' ? TEAM[f.team & 1] : PLAYER[f.id & 3];
}

/** Accept a theme name, a '#RRGGBB' colour or a ready ramp. */
export function toRamp(colors, fallback = THEMES.sun) {
  if (!colors) return fallback;
  if (typeof colors === 'string') return THEMES[colors] ?? MATERIAL[colors] ?? ramp(colors);
  return colors.length >= 4 ? colors : ramp(colors[0]);
}

/** Dust takes a little of the stage's ambient light so that it sits in the scene. */
export function tintSurfaces(light) {
  const ambient = typeof light?.ambient === 'string' && light.ambient[0] === '#' && light.ambient.length === 7 ? light.ambient : null;
  if (!ambient) return SURFACE;
  const out = {};
  for (const [id, tones] of Object.entries(SURFACE)) out[id] = tones.map((c, i) => mix(c, ambient, [0.08, 0.16, 0.26][i]));
  return out;
}
