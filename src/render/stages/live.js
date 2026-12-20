// Moving parts. All of them are functions of time, and none of them allocates while the game runs.
//
// What a piece costs per frame on the reference machine (UHD 620, from requestAnimationFrame deltas under full load):
//   a baked sprite, moved and turned  0.01 ms      a straight line or rectangle  0.004 ms      a small filled shape  0.02-0.05 ms
//   an ellipse as a stroke            0.25 ms      one path with pieces scattered over the whole screen  0.9 ms
//   switching to 'lighter' and back   0.03 ms      changing the source canvas breaks the GPU's batches
// So everything that moves is a piece of a baked atlas under one transform. Nothing in here strokes a curve or clips.
import { Rng } from '../../sim/rng.js';
import { VIEW_H, VIEW_W } from '../camera.js';
import { layerZoom } from './parallax.js';

const { sin, cos, abs, floor, PI } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (v, n) => ((v % n) + n) % n;

// ── Stamps ────────────────────────────────────────────────────────────────────────────────────────────────────────────

let A = 1, B = 0, C = 0, D = 1, E = 0, F = 0;
/** Remember the current coordinate system. Every `stamp` until `unpin` is relative to it. */
export function pin(ctx) { const m = ctx.getTransform(); A = m.a; B = m.b; C = m.c; D = m.d; E = m.e; F = m.f; }
/** Back to the pinned coordinate system. */
export function unpin(ctx) { ctx.setTransform(A, B, C, D, E, F); }

/** Move the origin to (x, y), turned and scaled. One call instead of save, translate, rotate, scale. */
export function frame(ctx, x, y, angle = 0, sx = 1, sy = sx) {
  const c = cos(angle), s = sin(angle), a = c * sx, b = s * sx, q = -s * sy, d = c * sy;
  ctx.setTransform(A * a + C * b, B * a + D * b, A * q + C * d, B * q + D * d, A * x + C * y + E, B * x + D * y + F);
}

/** Draw a sprite with its origin at (x, y). */
export function stamp(ctx, s, x, y, angle = 0, sx = 1, sy = sx) {
  frame(ctx, x, y, angle, sx, sy);
  ctx.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
}

/** Draw a sprite upright and stretched, with its middle at (x, y), in the current coordinate system. The fastest way. */
export function put(ctx, s, x, y, w, h) { ctx.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, x - w / 2, y - h / 2, w, h); }

/** Draw a sprite at its natural size with its origin at (x, y), in the current coordinate system. */
export function blitAt(ctx, s, x, y) { ctx.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, x + s.x, y + s.y, s.w, s.h); }

/** A straight line of its own: the browser draws single lines as rectangles, which is almost free. */
export function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }

// ── Cloth ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const SLICES = 7, OX = new Float32Array(SLICES + 1);

/**
 * A hanging banner, painted flat as `s` with its origin at the middle of the upper edge. A slow swell runs down the cloth; wind (-1..1) pushes the
 * free end aside. The cloth is cut into sheared slices. `fold` colours the part that turns away from the light.
 */
export function banner(ctx, s, x, y, t, wind, fold = null) {
  const l = s.h, h = l / SLICES, sh = s.sh / SLICES;
  for (let i = 0; i <= SLICES; i++) { const u = i / SLICES; OX[i] = sin(t * 0.045 - u * 3.4) * u * u * l * 0.07 + wind * u * u * l * 0.32; }
  for (let i = 0; i < SLICES; i++) {
    const shear = (OX[i + 1] - OX[i]) / h, px = x + OX[i], py = y + i * h;
    ctx.setTransform(A, B, A * shear + C, B * shear + D, A * px + C * py + E, B * px + D * py + F);
    ctx.drawImage(s.c, s.sx, s.sy + i * sh, s.sw, sh, s.x, 0, s.w, h + (i < SLICES - 1 ? 0.8 : 0));
  }
  unpin(ctx);
  if (!fold) return;
  const w = s.w * 0.84;
  ctx.beginPath();
  for (let i = 0; i < SLICES; i++) { const u = i / SLICES, k = 0.14 + sin(t * 0.045 - u * 5.2) * 0.16 * (0.3 + u); ctx.lineTo(x + OX[i] + k * w, y + i * h); }
  for (let i = SLICES - 1; i >= 0; i--) ctx.lineTo(x + OX[i] + w * 0.5, y + i * h);
  ctx.closePath(); ctx.fillStyle = fold; ctx.fill();
}

// ── Motes ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const FIELDS = 5;
/** Fixed random numbers for n floating things. Make them while painting the stage. */
export function moteField(n, seed) {
  const r = new Rng(seed), f = new Float32Array(n * FIELDS);
  for (let i = 0; i < f.length; i++) f[i] = r.next();
  return f;
}

/** Paper kites at six angles, for `motes`. Spread the result into the parts of an atlas. */
export function kites(color) {
  const out = {};
  for (let i = 0; i < 6; i++) {
    out[`kite${i}`] = [
      -5, -5, 5, 5,
      g => { g.rotate(i / 6 * PI); g.fillStyle = color; g.beginPath(); g.moveTo(0, -4.6); g.lineTo(2.3, 0); g.lineTo(0, 4.6); g.lineTo(-2.3, 0); g.fill(); },
    ];
  }
  return out;
}

/**
 * Pollen, dust, embers, petals: small paper kites that drift through the whole picture, each at its own depth. They wrap around a field larger than the
 * view, so there are always some on screen. Call it with a screen-space context.
 * @param {{ p0:number, p1:number, vx:number, vy:number, sway:number, size:number, spin:number, carry?:number }} o
 *   Speeds in px per tick. `carry` = how far the wind has taken them so far (see StageView.drift)
 */
export function motes(ctx, atlas, field, cam, t, o) {
  const n = field.length / FIELDS, W = 2700, H = 1600, carry = o.carry ?? 0;
  for (let i = 0; i < n; i++) {
    const j = i * FIELDS, p = lerp(o.p0, o.p1, field[j + 2]), k = layerZoom(cam.zoom, p), own = 0.6 + field[j + 3] * 0.8, ph = field[j + 4] * TAU;
    const sx = VIEW_W / 2 + (mod(field[j] * W + (o.vx * t + carry) * own + sin(t * 0.013 * own + ph) * o.sway - cam.x * p, W) - W / 2) * k;
    const sy = VIEW_H / 2 + (mod(field[j + 1] * H + o.vy * own * t + cos(t * 0.011 * own + ph * 1.7) * o.sway * 0.6 - cam.y * p, H) - H / 2) * k;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    // Turning paper: it is thin when seen from the side.
    const s = o.size * (1.6 + field[j + 3] * 2.4) * k * p, a = t * o.spin * own + ph;
    put(ctx, atlas[KITES[floor(mod(a, PI) / PI * 6)]], sx, sy, s * (0.35 + 0.65 * abs(cos(a * 1.3))), s);
  }
}
const KITES = ['kite0', 'kite1', 'kite2', 'kite3', 'kite4', 'kite5'];
