// Drawing primitives of the interface: text that always fits, slanted slabs, headings, cached sprites.
// Every function takes the 2D context first and works in 1280×720 logical units.
import { letterPath, letterWidth } from './lettering.js';
import { C, F, SLANT, fade, makeCanvas } from './theme.js';

// ---- text -----------------------------------------------------------------------------------------------------------

let ruler = null;
const widths = new Map();
/** Width of `str` in the CSS font `font`. Measured once, then remembered. */
export function textWidth(font, str) {
  const key = `${font}|${str}`;
  let w = widths.get(key);
  if (w === undefined) {
    ruler ??= document.createElement('canvas').getContext('2d');
    ruler.font = font;
    w = ruler.measureText(str).width;
    if (widths.size > 3000) widths.clear();
    widths.set(key, w);
  }
  return w;
}

/** The largest font size up to `size` at which `str` is no wider than `max`. */
export function fitSize(font, str, size, max) {
  const w = textWidth(font(size), str);
  return w <= max ? size : Math.max(8, Math.floor(size * max / w * 4) / 4);
}

/**
 * One line of text. Shrinks to `max` when given, so it can never leave its box.
 * @param {Object} [o]
 * @param {number} [o.size] @param {string} [o.color] @param {CanvasTextAlign} [o.align]
 * @param {number} [o.max]      widest allowed width
 * @param {(size: number) => string} [o.font]   F.display (default), F.upright or F.body
 * @param {number} [o.outline]  width of an ink outline
 * @returns {number} the width that was drawn
 */
export function text(g, str, x, y, { size = 22, color = C.paper, align = 'left', max = 0, font = F.display, outline = 0, outlineColor = C.ink, baseline = 'alphabetic' } = {}) {
  if (max) size = fitSize(font, str, size, max);
  const css = font(size);
  g.font = css;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (outline) {
    g.lineJoin = 'round';
    g.lineWidth = outline * 2;
    g.strokeStyle = outlineColor;
    g.strokeText(str, x, y);
  }
  g.fillStyle = color;
  g.fillText(str, x, y);
  return textWidth(css, str);
}

const wrapped = new Map();
/** Break `str` into lines no wider than `w`. Cached. @returns {string[]} */
export function wrap(font, str, w) {
  const key = `${font}|${w}|${str}`;
  let lines = wrapped.get(key);
  if (!lines) {
    lines = [];
    for (const part of str.split('\n')) {
      let line = '';
      for (const word of part.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && textWidth(font, next) > w) { lines.push(line); line = word; } else line = next;
      }
      lines.push(line);
    }
    if (wrapped.size > 400) wrapped.clear();
    wrapped.set(key, lines);
  }
  return lines;
}

/** A paragraph of body text with its first baseline at `y`. @returns {number} the y below the last line */
export function paragraph(g, str, x, y, w, { size = 18, color = C.paper, line = 1.4, weight = 400, align = 'left' } = {}) {
  const css = F.body(size, weight);
  g.font = css;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  for (const l of wrap(css, str, w)) { g.fillText(l, x, y); y += size * line; }
  return y;
}

// ---- custom lettering -------------------------------------------------------------------------------------------------

const letterPaths = new Map();
/** The outline of a string at the origin, kept for the next frame. */
function letterShape(str, size, shift) {
  const key = shift ? '' : `${str}|${size}`;
  let p = key && letterPaths.get(key);
  if (!p) {
    letterPath(p = new Path2D(), str, 0, 0, size, { shift });
    if (letterPaths.size > 300) letterPaths.clear();
    if (key) letterPaths.set(key, p);
  }
  return p;
}

/**
 * Big type in the Clashborne alphabet (capitals, digits and % ! ? . , ' : - + / & ∞).
 * @param {Object} [o]
 * @param {number} [o.size]     cap height
 * @param {string|CanvasGradient} [o.color]  a gradient is measured from the left end of the baseline
 * @param {number} [o.outline]  ink outline width; 0 for none
 * @param {string} [o.drop]     colour of a hard second layer below the letters, `depth` px down. Costs `depth` fills: cache it when it stays
 * @param {number} [o.max]      widest allowed width
 * @returns {number} width
 */
export function lettering(g, str, x, y, { size = 40, color = C.paper, align = 'left', outline = 0, outlineColor = C.ink, drop = '', depth = 5, max = 0, shift } = {}) {
  str = str.toUpperCase();
  let w = letterWidth(str, size);
  if (max && w > max) { size *= max / w; w = max; }
  if (align === 'center') x -= (w + size * SLANT) / 2; else if (align === 'right') x -= w + size * SLANT;
  const shape = letterShape(str, size, shift), step = 1 / Math.max(1, sprites.scale); // one screen pixel, or the side of the block shows stairs
  g.save();
  g.translate(x, y);
  g.lineJoin = 'miter';
  g.miterLimit = 3;
  if (outline) {
    g.strokeStyle = outlineColor;
    g.lineWidth = outline * 2;
    g.stroke(shape);
    if (drop) { // carry the outline along the whole depth, so that the block has ink on every side
      for (let d = step; d <= depth; d += step) { g.translate(d * 0.4, d); g.stroke(shape); g.translate(-d * 0.4, -d); }
    }
  }
  if (drop) {
    g.fillStyle = drop;
    for (let d = depth; d > 0; d -= step) { g.translate(d * 0.4, d); g.fill(shape, 'nonzero'); g.translate(-d * 0.4, -d); }
  }
  g.fillStyle = color;
  g.fill(shape, 'nonzero');
  g.restore();
  return w;
}

// ---- slabs ----------------------------------------------------------------------------------------------------------

/**
 * Path of a slab: a bar whose ends are cut at 12 degrees, like the type. (x, y) is the top left of its bounding box and
 * `w` the width of the box. `bolt` adds a lightning notch of that size to the right end, `-bolt` to the left one.
 */
export function slabPath(g, x, y, w, h, { slant = SLANT, bolt = 0 } = {}) {
  const c = h * slant;
  g.beginPath();
  g.moveTo(x + c, y);
  g.lineTo(x + w, y);
  if (bolt > 0) {
    const at = t => x + w - c * t;
    g.lineTo(at(0.46) - bolt * 0.35, y + h * 0.46);
    g.lineTo(at(0.4) + bolt, y + h * 0.4);
    g.lineTo(at(1), y + h);
  } else g.lineTo(x + w - c, y + h);
  g.lineTo(x, y + h);
  if (bolt < 0) {
    const at = t => x + c * (1 - t);
    g.lineTo(at(0.54) - bolt * 0.35, y + h * 0.54);
    g.lineTo(at(0.6) + bolt, y + h * 0.6);
  }
  g.closePath();
}

let dots = null;
/** Halftone print texture, as a pattern that follows the current scale. */
function halftone(g) {
  if (!dots) {
    const { canvas, g: p } = makeCanvas(6, 6, 3);
    p.fillStyle = '#fff';
    for (const [x, y] of [[1.5, 1.5], [4.5, 4.5]]) { p.beginPath(); p.arc(x, y, 0.95, 0, Math.PI * 2); p.fill(); }
    dots = g.createPattern(canvas, 'repeat');
    dots.setTransform(new DOMMatrix().scale(1 / 3));
  }
  return dots;
}

/**
 * A finished slab.
 * @param {Object} [o]
 * @param {string|CanvasGradient} [o.fill] @param {number} [o.alpha]
 * @param {string} [o.edge]    outline colour, with `edgeW` as its width
 * @param {number} [o.shadow]  length of the hard paper shadow
 * @param {number} [o.print]   0..1 strength of the halftone that fades in toward the right end
 * @param {boolean} [o.lit]    thin light line along the top edge
 */
export function slab(g, x, y, w, h, { fill = C.ink, alpha = 1, edge = '', edgeW = 3, shadow = 0, print = 0, lit = false, slant = SLANT, bolt = 0 } = {}) {
  const shape = { slant, bolt }, before = g.globalAlpha, c = h * slant;
  if (shadow) {
    slabPath(g, x + shadow * 0.55, y + shadow, w, h, shape);
    g.fillStyle = fade(C.ink, 0.38 * alpha);
    g.fill();
  }
  g.globalAlpha = before * alpha;
  if (edge) { // a larger slab below: strokes are expensive on the GPU, fills are not
    const side = edgeW * (slant + Math.sqrt(1 + slant * slant));
    slabPath(g, x - side, y - edgeW, w + side * 2, h + edgeW * 2, shape);
    g.fillStyle = edge;
    g.fill();
  }
  slabPath(g, x, y, w, h, shape);
  g.fillStyle = fill;
  g.fill();
  if (print) {
    g.fillStyle = halftone(g);
    g.globalAlpha = before * alpha * print * 0.2;
    for (let i = 0; i < 4; i++) { // four steps, each covering less: a printed gradient
      const x0 = x + w * (0.4 + i * 0.15);
      g.beginPath(); g.moveTo(Math.min(x + w, x0 + c), y); g.lineTo(x + w, y); g.lineTo(x + w - c, y + h); g.lineTo(Math.min(x + w - c, x0), y + h); g.closePath();
      g.fill();
    }
  }
  if (lit) {
    g.globalAlpha = before * alpha * 0.28;
    g.fillStyle = C.paper;
    g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w - 2 * slant, y + 2); g.lineTo(x + c - 2 * slant, y + 2); g.closePath();
    g.fill();
  }
  g.globalAlpha = before;
}

/** The lightning stroke that underlines headings: thin, jagged, tapering to a point. */
export function boltLine(g, x, y, w, { color = C.gold, size = 5, progress = 1 } = {}) {
  const pts = [[0, 0], [0.34, 0.1], [0.31, 1.9], [0.62, 1], [0.6, 2.7], [1, 1.6]];
  g.save();
  if (progress < 1) { g.beginPath(); g.rect(x - size, y - size * 2, w * progress + size, size * 9); g.clip(); }
  g.beginPath();
  pts.forEach(([t, o], i) => (i ? g.lineTo(x + w * t, y + o * size) : g.moveTo(x, y)));
  for (let i = pts.length - 2; i >= 0; i--) g.lineTo(x + w * pts[i][0] + size * 0.4, y + pts[i][1] * size + size * (1 - pts[i][0] * 0.75));
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

/** A screen title with its bolt underline. `t` is the screen's age in ticks and drives the entrance. @returns width */
export function heading(g, str, x, y, { size = 58, t = 99, color = C.paper, drop = C.violet } = {}) {
  const w = letterWidth(str.toUpperCase(), size), p = Math.min(1, t / 12), slide = (1 - p) ** 3;
  g.save();
  g.globalAlpha *= p;
  g.translate(-slide * 120, 0);
  const pad = size * 0.3;
  sprites.draw(g, `heading|${str}|${size}|${color}|${drop}`, x - pad, y - size - pad, w + size * SLANT + pad * 2, size + pad * 2,
    p => lettering(p, str, pad, size + pad, { size, color, outline: Math.max(3, size * 0.1), drop, depth: Math.round(size * 0.13) }));
  g.restore();
  boltLine(g, x - 6, y + size * 0.3, Math.max(w * 0.9, 220), { size: size * 0.085, progress: Math.min(1, Math.max(0, (t - 6) / 12)) });
  return w;
}

// ---- cached pictures --------------------------------------------------------------------------------------------------

/**
 * Pictures that are drawn once at the current UI resolution and then reused. The app tells the cache when the resolution
 * changes; every picture is then made again on its next use.
 */
class SpriteCache {
  constructor() { this.map = new Map(); this.scale = 1; this.pixels = 0; }

  setScale(scale) { if (scale !== this.scale) { this.scale = scale; this.clear(); } }
  clear() { this.map.clear(); this.pixels = 0; }
  /** The browser has lost all pictures: every one is made again on its next use. */
  repaint() { this.clear(); dots = null; }

  /** @param {(g: CanvasRenderingContext2D) => void} paint draws into a w × h box with the origin at its top left */
  get(key, w, h, paint) {
    let s = this.map.get(key);
    if (!s) {
      if (this.pixels > 16e6) this.clear(); // far more than any screen needs: something uses unbounded keys
      s = makeCanvas(w, h, this.scale);
      paint(s.g);
      this.pixels += s.canvas.width * s.canvas.height;
      this.map.set(key, s);
    }
    return s;
  }

  /** Get and draw at (x, y). Positions are snapped to device pixels, so text inside stays sharp. */
  draw(g, key, x, y, w, h, paint) {
    const s = this.get(key, w, h, paint), k = this.scale;
    g.drawImage(s.canvas, Math.round(x * k) / k, Math.round(y * k) / k, s.canvas.width / k, s.canvas.height / k);
  }
}
export const sprites = new SpriteCache();
