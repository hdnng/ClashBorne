// Announcer words: 3, 2, 1, GO!, GAME!, TIME!. Like the logo, every word is a slab of chiselled letters with a crack: its
// halves fly in, collide, hold, and break apart again when the word is done.
import { letterPath, letterWidth } from './lettering.js';
import { chisel, splitMask } from './chisel.js';
import { C, clamp01, ease, fade, makeCanvas, mix, seeded } from './theme.js';

const PAD = 34;
/** Ticks until the halves meet, and how long they need to leave. */
export const MEET = 7, PART = 12;

/** Face ramps, top to bottom, with the hard cel step at 55%. */
const PAINTS = {
  cream: [['#FFFDF4', '#FFEBB8'], ['#FFD873', '#FFB938'], '#E9A83C'],
  gold: [['#FFE9A8', '#FFD05A'], ['#FFB52F', '#FF8A3A'], '#D9701F'],
  coral: [['#FFC18F', '#FF8A5C'], ['#FF6A4E', '#EE3F4C'], '#A92540'],
  teal: [['#D9FFF2', '#8FF0DC'], ['#2FD3BE', '#12A79D'], '#0B7C7C'],
};

export class Word {
  /** @param {string} text @param {number} size cap height in logical px @param {keyof typeof PAINTS} paint @param {number} scale device px per logical px */
  constructor(text, size, paint, scale) {
    const w = letterWidth(text, size) + size * 0.22;
    this.w = w; this.h = size; this.size = size;
    const W = w + PAD * 2, H = size + PAD * 2 + size * 0.16;
    // The crack enters at the top right third and leaves at the bottom left third, with two teeth on the way.
    const at = (tx, ty, gap) => [PAD + w * tx, PAD + size * ty, gap * size / 180];
    const lean = Math.min(0.5, size * 0.62 / w);
    const crack = [at(0.5 + lean * 0.62, -0.2, 1), at(0.5 + lean * 0.3, 0.26, 4), at(0.5 + lean * 0.52, 0.36, 5), at(0.5 - lean * 0.34, 0.62, 6), at(0.5 - lean * 0.06, 0.73, 5), at(0.5 - lean * 0.62, 1.25, 1)];
    const [[a, b], [c, d], facet] = PAINTS[paint];
    this.halves = [-1, 1].map(side => {
      const mask = makeCanvas(W, H, scale);
      mask.g.beginPath();
      letterPath(mask.g, text, PAD, PAD + size, size);
      mask.g.fillStyle = '#fff';
      mask.g.fill('nonzero');
      splitMask(mask, crack, side, side + text.length * 5 + 9, size / 190);
      const face = mask.g.createLinearGradient(0, PAD, 0, PAD + size);
      for (const [t, color] of [[0, a], [0.55, b], [0.553, c], [1, d]]) face.addColorStop(t, color);
      return chisel(mask, { face, facet, depth: size * 0.13, edge: Math.max(5, size * 0.055), cut: size * 0.028 });
    });
    const bolt = side => crack.map(([x, y, gap]) => [x + side * gap * 0.45, y + side * gap * 0.3]);
    this.bolt = [...bolt(-1), ...bolt(1).reverse()];
    const rnd = seeded(text.length * 13 + size);
    this.chips = Array.from({ length: 16 }, (_, i) => {
      const p = crack[1 + i % 4], q = rnd() * Math.PI * 2, v = size * (0.02 + rnd() * 0.05);
      return { x: p[0], y: p[1], vx: Math.cos(q) * v * 1.6, vy: Math.sin(q) * v, r: size * (0.03 + rnd() * 0.08), a: q, c: [C.paper, C.gold, C.coral][i % 3] };
    });
    /** Box around everything that is ever drawn, relative to the centre. */
    this.reach = { w: w + size * 2.9, h: size * 2.6 };
  }

  /**
   * Draw centred on (x, y).
   * @param {number} t  ticks since it appeared @param {number} hold  ticks until it breaks apart again
   */
  draw(g, x, y, t, hold) {
    if (t < 0 || t > hold + PART) return;
    const inn = t < MEET ? 1 - (t / MEET) ** 2 : 0, since = t - MEET, out = clamp01((t - hold) / PART);
    const recoil = since >= 0 && since < 14 ? Math.sin(since / 14 * Math.PI) * (1 - since / 14) * this.size * 0.07 : 0;
    const dx = inn * this.size * 1.1 + recoil + ease.in(out) * this.size * 1.2, dy = dx * 0.36, grow = since >= 0 && since < 9 ? 1 + 0.09 * (1 - since / 9) : 1;
    g.save();
    g.translate(x, y);
    g.scale(grow, grow);
    g.globalAlpha = Math.min(1, t / 3) * (1 - out);
    const ox = -this.w / 2 - PAD, oy = -this.h / 2 - PAD;
    if (since >= 0 && since < 14) this.ring(g, since);
    const [left, right] = this.halves;
    g.drawImage(right.canvas, ox + dx + 2, oy + dy + 3, right.w, right.h);
    g.drawImage(left.canvas, ox - dx, oy - dy, left.w, left.h);
    if (since >= 0 && !out) {
      const hot = Math.max(0, 1 - since / 12);
      g.beginPath();
      this.bolt.forEach(([px, py], i) => (i ? g.lineTo(ox + px, oy + py) : g.moveTo(ox + px, oy + py)));
      g.closePath();
      g.lineJoin = 'miter';
      g.strokeStyle = hot > 0.1 ? C.sky : C.violet; g.lineWidth = this.size * (0.014 + hot * 0.06); g.globalAlpha *= 0.85; g.stroke();
      g.fillStyle = C.paper; g.globalAlpha = 1; g.fill();
      if (since < 18) for (const c of this.chips) {
        const k = 1 - since / 18, travel = (1 - 0.88 ** since) / 0.12, r = c.r * k;
        g.beginPath();
        for (let i = 0; i < 3; i++) { const q = c.a + since * 0.2 + i * 2.1, d = i ? r * 0.7 : r * 1.7; g.lineTo(ox + c.x + c.vx * travel + Math.cos(q) * d, oy + c.y + c.vy * travel + Math.sin(q) * d); }
        g.closePath(); g.fillStyle = c.c; g.fill();
      }
    }
    g.restore();
  }

  ring(g, t) {
    const p = t / 14, r = this.size * (0.5 + ease.out(p) * 0.7), w = (1 - p) * this.size * 0.16;
    g.beginPath();
    for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2, q = r + (i % 2 ? 5 : -4); g.lineTo(Math.cos(a) * q * 1.35, Math.sin(a) * q * 0.8); }
    for (let i = 30; i >= 0; i--) { const a = i / 30 * Math.PI * 2, q = r - w + (i % 2 ? -3 : 4); g.lineTo(Math.cos(a) * q * 1.35, Math.sin(a) * q * 0.8); }
    g.fillStyle = fade(C.paper, 0.75 * (1 - p));
    g.fill('evenodd');
  }
}

/** Slab that shoots across the view behind a word. `t` in ticks, `life` in ticks. */
export function sweep(g, y, h, t, life, color) {
  const a = ease.outQuint(clamp01(t / 12)), b = ease.in(clamp01((t - life + 12) / 12)), x0 = mix(-200, 1480, b), x1 = mix(-200, 1480, a), c = h * 0.2126;
  if (x1 - x0 < 4) return;
  g.beginPath(); g.moveTo(x0 + c, y); g.lineTo(x1 + c, y); g.lineTo(x1, y + h); g.lineTo(x0, y + h); g.closePath();
  g.fillStyle = color;
  g.fill();
}
