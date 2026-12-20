// The transition between screens: torn slabs of coral, gold and ink race diagonally across the view. The swap happens
// while the ink covers everything; if the next screen still needs time, the ink stays and shows a small loader.
import { C, F, SLANT, clamp01, mix } from './theme.js';
import { lettering, slab, text } from './draw.js';

/** Ticks to cover, to stay closed, and to open again: 24 in total, 400 ms. */
export const COVER = 10, CLOSED = 2, REVEAL = 12;
/** The loader appears only when the wait becomes noticeable. */
const LOADER_AFTER = 10;
/** One line to read while a fight is being prepared. */
const TIPS = [
  'After you land a hit, a fast chase dodge is ready for one second.',
  'Hold a direction while you fly: it bends your path by up to 15 degrees.',
  'You have two jumps in the air. Keep one for the way back.',
  'Cling to the side of the stage to get your dodge back.',
  'A wall jump refreshes your recovery attack, but not your jumps.',
  'Dodge on the spot in the air, then attack: you get your ground moves up there.',
  'Press down at the top of a jump to fall fast.',
  'A missed attack leaves you open for longer than one that hits.',
  'Throw your weapon at someone who is trying to get back.',
  'Press pick up as a weapon flies at you, and it is yours.',
  'Hold a heavy attack to charge it. The longer, the harder.',
  'A tar bomb sticks to the first thing it touches. The blast hurts its owner, too.',
];

const W = 1280, H = 720;
// The torn edge: horizontal offsets at equal steps from top to bottom. Sharp in, shallow out, like a bolt.
const TEAR = [0, 34, -16, 22, 58, -8, 30, -24, 44, 12, -18, 26, 0];

/** Append one torn edge that crosses the view at `x` (measured at the bottom), top to bottom or back up. */
function edge(g, x, up, first) {
  const n = TEAR.length - 1;
  for (let k = 0; k <= n; k++) {
    const i = up ? n - k : k, y = mix(-12, H + 12, i / n), px = x + (H - y) * SLANT + TEAR[i];
    if (first && k === 0) g.moveTo(px, y); else g.lineTo(px, y);
  }
}

export class Wipe {
  constructor() { this.state = 'idle'; this.t = 0; this.dir = 1; this.wait = 0; this.onClosed = null; this.hold = false; this.tip = 0; }

  get active() { return this.state !== 'idle'; }
  /** True until the new screen becomes visible: the old one no longer takes input. */
  get blocks() { return this.state === 'cover' || this.state === 'closed'; }

  /** @param {1|-1} dir  1 sweeps to the right (forward), -1 to the left (back) @param {() => void} onClosed runs once, fully covered */
  start(dir, onClosed) { this.state = 'cover'; this.t = 0; this.dir = dir; this.onClosed = onClosed; this.hold = false; this.wait = 0; }

  /** Begin fully covered, for the first screen after loading the page. */
  startClosed(dir = 1) { this.state = 'closed'; this.t = 0; this.dir = dir; this.onClosed = null; this.wait = 0; }

  update() {
    if (this.state === 'idle') return;
    this.t++;
    if (this.state === 'cover' && this.t >= COVER) {
      this.state = 'closed'; this.t = 0; this.wait = 0;
      this.tip = Math.floor(Math.random() * TIPS.length);
      const fn = this.onClosed;
      this.onClosed = null;
      fn?.();
    } else if (this.state === 'closed') {
      if (this.hold) { this.t = 0; this.wait++; } else if (this.t >= CLOSED) { this.state = 'reveal'; this.t = 0; }
    } else if (this.state === 'reveal' && this.t >= REVEAL) this.state = 'idle';
  }

  draw(g, alpha) {
    if (this.state === 'idle') return;
    const t = this.t + alpha;
    g.save();
    if (this.dir < 0) { g.translate(W, 0); g.scale(-1, 1); g.translate(0, H); g.scale(1, -1); } // turned by 180 degrees: the slabs keep their lean
    if (this.state === 'closed') { g.fillStyle = C.ink; g.fillRect(0, 0, W, H); }
    else {
      const cover = this.state === 'cover', p = clamp01(t / (cover ? COVER : REVEAL));
      // Speeds match where the two halves meet, so the sweep reads as one motion.
      const k = cover ? p ** 1.7 : 1 - (1 - p) ** 1.7, x = mix(-420, W + 60, k);
      for (const [lead, color] of cover ? [[150, C.coral], [78, C.gold], [0, C.ink]] : [[-150, C.coral], [-78, C.gold], [0, C.ink]]) {
        g.beginPath();
        if (cover) { g.moveTo(-600, H + 12); g.lineTo(-600, -12); edge(g, x + lead, false, false); } else { edge(g, x + lead, false, true); g.lineTo(W + 600, H + 12); g.lineTo(W + 600, -12); }
        g.closePath();
        g.fillStyle = color;
        g.fill();
      }
    }
    g.restore();
    if (this.state === 'closed' && this.wait > LOADER_AFTER) this.drawLoader(g, this.wait + alpha);
  }

  /** The broken sun turning in the corner, its halves opening and closing, and letters that hop in a wave. */
  drawLoader(g, t) {
    const a = clamp01((t - LOADER_AFTER) / 12), gap = 3 + Math.sin(t * 0.14) * 2.5;
    g.save();
    g.globalAlpha = a;
    g.translate(1204, 640);
    g.rotate(t * 0.05);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * gap, 0, 24, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5);
      g.lineTo(s * gap + 6, 8 * s); g.lineTo(s * gap - 6, -4 * s); g.closePath();
      g.fillStyle = s > 0 ? C.gold : C.coral;
      g.fill();
    }
    g.restore();
    g.save();
    g.globalAlpha = a;
    slab(g, 52, 623, 92, 34, { fill: C.gold });
    lettering(g, 'TIP', 79, 651, { size: 22, color: C.ink });
    text(g, TIPS[this.tip], 162, 641, { size: 19, font: F.body, baseline: 'middle', max: 800 });
    lettering(g, 'LOADING', 1160, 652, { size: 24, align: 'right', shift: (_, i) => [0, -Math.max(0, Math.sin(t * 0.13 - i * 0.55)) * 7] });
    g.restore();
  }
}
