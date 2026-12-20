// Baking: run a drawing function once into an offscreen canvas, trim it, and derive the flat versions (ink contour, team contour, silhouettes).
import { INK } from './color.js';

/** Outer contour in wu (DESIGN section 3). */
export const OUTLINE = 3;
/** Extra ring outside the ink for team colours. */
export const ACCENT_RING = 2.2;
/** Half size of the scratch area, wu. A drawing that reaches its edge is repeated on a bigger one. */
const EXTENTS = [56, 110, 220];

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

const scratch = new Map();
/** Software canvases: reading pixels back is cheap there. */
function scratchFor(size) {
  let s = scratch.get(size);
  if (!s) { const c = canvas(size, size); scratch.set(size, s = { c, g: c.getContext('2d', { willReadFrequently: true }) }); }
  return s;
}

/** First and last row and column that contain anything. */
function bounds(data, w, h) {
  const a = new Uint32Array(data.buffer); let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (a[i] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}

/** A drawing that has become an image. x, y, w, h place it around its origin, in wu. */
export class Baked {
  constructor(image, x, y, detail) {
    this.image = image; this.x = x; this.y = y; this.w = image.width / detail; this.h = image.height / detail; this.detail = detail;
    this.inkImage = null; this.ringImage = null; this.flats = new Map();
    /** Team colour of the skin this picture belongs to. */
    this.accent = null;
  }

  /** The silhouette grown by the outline width, in ink. */
  get ink() { return this.inkImage ??= this.grown(OUTLINE, INK); }
  /** The silhouette grown further, in the team colour. */
  get ring() { return this.ringImage ??= this.grown(OUTLINE + ACCENT_RING, this.accent); }
  /** 'image', 'ink' or 'ring'. */
  layer(name) { return name === 'image' ? this.image : name === 'ink' ? this.ink : this.ring; }

  /** The silhouette in one colour. */
  flat(color) {
    let c = this.flats.get(color);
    if (!c) {
      c = canvas(this.image.width, this.image.height);
      const g = c.getContext('2d');
      g.drawImage(this.image, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
      this.flats.set(color, c);
    }
    return c;
  }

  grown(by, color) {
    const c = canvas(this.image.width, this.image.height), g = c.getContext('2d'), r = by * this.detail, n = 28;
    for (let i = 0; i < n; i++) g.drawImage(this.image, Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r);
    g.drawImage(this.image, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  /** Bytes of pixel memory. */
  get bytes() { let n = this.image.width * this.image.height * 4, k = 1 + (this.inkImage ? 1 : 0) + (this.ringImage ? 1 : 0) + this.flats.size; return n * k; }
}

/**
 * Run `draw(ctx)` around the origin at `detail` pixels per wu and cut out what it painted.
 * @param {(g: CanvasRenderingContext2D) => void} draw
 * @returns {Baked|null} null when nothing was drawn
 */
export function bake(draw, detail, pad = OUTLINE + ACCENT_RING + 0.6) {
  for (const extent of EXTENTS) {
    const size = Math.ceil(extent * 2 * detail), { c, g } = scratchFor(size);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size);
    g.translate(size / 2, size / 2); g.scale(detail, detail);
    draw(g);
    g.restore();
    const box = bounds(g.getImageData(0, 0, size, size).data, size, size);
    if (!box) return null;
    const [x0, y0, x1, y1] = box;
    if (extent !== EXTENTS[EXTENTS.length - 1] && (x0 === 0 || y0 === 0 || x1 === size || y1 === size)) continue;
    const p = Math.ceil(pad * detail), out = canvas(x1 - x0 + p * 2, y1 - y0 + p * 2);
    out.getContext('2d').drawImage(c, x0, y0, x1 - x0, y1 - y0, p, p, x1 - x0, y1 - y0);
    return new Baked(out, (x0 - p - size / 2) / detail, (y0 - p - size / 2) / detail, detail);
  }
}

/** Free the scratch canvases. They come back when needed. */
export function releaseScratch() { for (const s of scratch.values()) { s.c.width = s.c.height = 1; } scratch.clear(); }
