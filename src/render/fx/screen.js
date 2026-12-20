// Screen-space effects in 1280×720 logical pixels: inversion, flash, speed lines, the sweep after the final KO.
// Full-screen fills are the most expensive thing an effect can do, so each of them lives for a few frames only.
import { PAPER, WHITE } from './palette.js';
import { RAD, cos, inCubic, inQuad, lerp, max, outCubic, outQuint, rnd, rnd2, sin, span } from './pen.js';

const W = 1280, H = 720, PAD = 24;
const point = { x: 0.5, y: 0.5 };

function cover(pen, color, alpha) {
  const ctx = pen.ctx;
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.fillRect(-PAD, -PAD, W + PAD * 2, H + PAD * 2);
  ctx.globalAlpha = 1;
  pen.style = ''; pen.paths++;
}

/** Negative of the whole picture for `life` ticks. */
export const INVERT = {
  name: 'invert', life: 1, layer: 'screen',
  draw(pen) {
    pen.ctx.globalCompositeOperation = 'difference';
    cover(pen, WHITE, 1);
    pen.ctx.globalCompositeOperation = 'source-over';
  },
};

/** Cream flash. a: opacity of the first frame. */
export const FLASH = {
  name: 'flash', life: 6, layer: 'screen',
  draw(pen, e) { const o = e.a * (1 - e.k) ** 2; if (o > 0.01) cover(pen, e.c ? e.c[1] : PAPER, o); },
};

/** Comic speed lines that point at a world position. a: inner radius, b: strength 0..1, angle: the axis along which they crowd. */
export const SPEED_LINES = {
  name: 'speedLines', life: 11, layer: 'screen',
  draw(pen, e, fx) {
    const cam = fx.camera;
    let cx = W / 2, cy = H / 2;
    if (cam?.toScreen) { const p = cam.toScreen(e.X, e.Y, 1, point) ?? point; cx = p.x; cy = p.y; }
    // Redrawn on twos with a new cut, like hand-made frames.
    const seed = e.seed + Math.floor(e.t / 2) * 77, n = 22 + Math.round(16 * e.b), out = inQuad(e.k), r0 = e.a * (1 + out * 1.6), far = 1500;
    pen.put(cx, cy);
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = pass; i < n; i += 2) {
        const a = 360 / n * (i + 0.8 * rnd2(seed, i)), lean = a - e.angle, r = (a - 14 * sin(2 * lean * RAD)) * RAD, inner = r0 * (0.8 + 0.75 * rnd(seed, i + 50)), w = (0.5 + 1.6 * rnd(seed, i + 90) ** 2) * (0.5 + e.b) * (1 - out) * RAD;
        pen.m(cos(r) * inner, sin(r) * inner);
        pen.l(cos(r + w) * far, sin(r + w) * far); pen.l(cos(r - w) * far, sin(r - w) * far); pen.z();
      }
      pen.fill(pass ? e.c[1] : PAPER, pass ? 0.9 : 0.8);
    }
  },
};

/**
 * Final KO: a jagged bloom grows from the blast point until it fills the screen, then the paper is pulled away in slanted strips.
 * angle: the direction of the sweep in degrees. With reduced flashes only the strips cross the screen.
 */
export const SWEEP = {
  name: 'sweep', life: 40, layer: 'screen',
  draw(pen, e, fx) {
    const { t, c, seed } = e, calm = e.n === 1, cam = fx.camera;
    if (!calm && t < 13) {
      let cx = W / 2, cy = H / 2;
      if (cam?.toScreen) { const p = cam.toScreen(e.X, e.Y, 1, point) ?? point; cx = max(-60, Math.min(W + 60, p.x)); cy = max(-60, Math.min(H + 60, p.y)); }
      pen.put(cx, cy);
      // Three sheets of paper, each a little later than the one below. The player's colour comes last and stays: HUD text must read on it.
      for (let i = 0; i < 3; i++) {
        const p = span(t, i * 1.7, i * 1.7 + 9);
        if (p <= 0) continue;
        const r = 1750 * inCubic(0.35 + 0.65 * p) * (0.4 + 0.6 * p);
        pen.begin(); pen.crown(0, 0, 13, r * 1.25, r * 0.8, seed + i, t * (i & 1 ? 1.4 : -1.4));
        if (i === 2) pen.edge(9);
        pen.fill(c[i]);
      }
      return;
    }
    // The strips. Slanted by 12° like every panel in the game: the coloured sheet goes first, a light and a dark one are dragged along behind it.
    const dir = cos(e.angle * RAD) < -0.2 ? -1 : 1, tan = 0.2126, strips = 3;
    const start = calm ? 2 : 12, span0 = calm ? 18 : 17;
    pen.put(W / 2, H / 2, dir, 1);
    for (let i = strips - 1; i >= 0; i--) {
      const late = start + i * (i > 1 ? 1.5 : 2.4), p = span(t, late, late + span0);
      if (p >= 1) continue;
      const tail = lerp(-W * 0.5 - 200, W * 0.5 + 460, inQuad(p) * 0.35 + outCubic(p) * 0.65), tone = c[i === 0 ? 2 : i === 1 ? 0 : 3];
      const head = calm ? tail + 90 + 70 * i : W;
      if (calm && p <= 0) continue;
      pen.begin();
      pen.m(tail + tan * 380, -380); pen.l(head + tan * 380, -380); pen.l(head - tan * 380, 380); pen.l(tail - tan * 380, 380);
      // a torn, hand-cut trailing edge
      for (let k = 5; k > 0; k--) { const y = -380 + 760 * k / 6; pen.l(tail - tan * y + 34 * rnd2(seed + i, k), y); }
      pen.z(); pen.edge(5); pen.fill(tone);
    }
    if (!calm && t > 13) glints(pen, e, dir);
  },
};

/** A few shards that ride on the edge of the strips. */
function glints(pen, e, dir) {
  const p = span(e.t, 13, 34);
  if (p >= 1) return;
  pen.begin();
  for (let i = 0; i < 9; i++) {
    const y = -330 + 660 * rnd(e.seed, i + 10), x = lerp(-640, 760, outQuint(span(p, 0.04 * i, 1))) + 220 * rnd2(e.seed, i + 30);
    pen.shard(x - 0.2126 * y, y, 4 * rnd2(e.seed, i) * dir, 220 * (1 - p) + 20, 7 * (1 - p) + 1, 0.8);
  }
  pen.fill(e.c[0]);
}
