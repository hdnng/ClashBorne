// Colour helpers. Shadows drift toward indigo and lights toward warm cream; nothing is ever just darkened or just whitened (DESIGN section 3).

export const INK = '#1A1333';
export const PAPER = '#FFF4DC';
/** Light used when no stage supplies one. */
export const DEFAULT_LIGHT = Object.freeze({ key: '#FFF1CF', ambient: '#5B4BA8', rim: '#9FDCFF' });

const cache = new Map();
/** '#RRGGBB' or '#RGB' -> [r, g, b] */
export function rgb(hex) {
  let c = cache.get(hex);
  if (!c) {
    const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex, n = parseInt(h.slice(1, 7), 16);
    cache.set(hex, c = [n >> 16 & 255, n >> 8 & 255, n & 255]);
  }
  return c;
}
const two = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export const hex = (r, g, b) => `#${two(r)}${two(g)}${two(b)}`;
export function mix(a, b, t) {
  const p = rgb(a), q = rgb(b);
  return hex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
}
/** a times b, channel by channel: b acts as coloured light on a. */
export function multiply(a, b) {
  const p = rgb(a), q = rgb(b);
  return hex(p[0] * q[0] / 255, p[1] * q[1] / 255, p[2] * q[2] / 255);
}
export function alpha(c, a) { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; }

/** The colour in shadow. t = 0 none, 0.45 a normal cel shadow, 1 almost night. */
export const shade = (c, t = 0.45) => mix(c, mix(multiply(c, '#7763B4'), '#2A1A62', 0.24), t);
/** The colour in light. t = 0.15 a lit plane, 0.6 a highlight. */
export const tint = (c, t = 0.3) => mix(c, '#FFF3D2', t);
/** Push a colour away from grey. */
export function vivid(c, t = 0.2) {
  const [r, g, b] = rgb(c), m = (r + g + b) / 3;
  return hex(r + (r - m) * t, g + (g - m) * t, b + (b - m) * t);
}

/**
 * A palette as it looks on a stage: the key light warms it a little, and limbs on the far side sink back.
 * @param {Object<string, string>} palette
 * @param {{key: string, ambient: string}} light
 * @param {number} far   0 for the near side, about 0.3 for the far limbs
 */
export function lightPalette(palette, light, far = 0) {
  const out = {};
  for (const name in palette) {
    const c = palette[name];
    if (typeof c !== 'string' || c[0] !== '#') { out[name] = c; continue; }
    let d = mix(c, multiply(c, light.key), 0.5);
    if (far) d = mix(shade(d, far), light.ambient, far * 0.12);
    out[name] = d;
  }
  return out;
}
