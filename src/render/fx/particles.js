// Fixed-capacity particle pool: splinters, scraps, puffs, drops, sparks. Structure of arrays, kept dense, no allocation after construction.
//
// Particles never fade through transparency. Paper does not fade: it shrinks, dissolves into a sickle or is cut away. That keeps the look crisp
// and lets everything of one colour share a single path.
import { INK, luma } from './palette.js';
import { RAD } from './pen.js';

export const CAPACITY = 1200;

/** Particle shapes. */
export const SHARD = 0, TRI = 1, SCRAP = 2, PUFF = 3, SPARK = 4, DROP = 5, PETAL = 6, GLINT = 7, SHEET = 8, ROCK = 9, EMBER = 10, THORN = 11, STREAK = 12;
/** Layers: behind the fighters, in front of them. */
export const BEHIND = 0, FRONT = 1;

/** Vertices per shape, used to stay inside the frame budget before anything is drawn. */
const COST = [4, 3, 4, 9, 4, 7, 5, 8, 4, 5, 4, 5, 4];
const COST2 = [3, 2, 0, 4, 0, 0, 3, 0, 3, 3, 0, 0, 0];
const NONE = 255, MAX_COLORS = 250, NO_FLOOR = 1e6;
const { sin, cos, abs, sqrt, atan2, min, max } = Math;

export class Particles {
  constructor() {
    const f = () => new Float32Array(CAPACITY), b = () => new Uint8Array(CAPACITY);
    this.n = 0;
    this.cursor = 0;
    this.x = f(); this.y = f(); this.px = f(); this.py = f(); this.vx = f(); this.vy = f();
    this.grav = f(); this.drag = f(); this.rot = f(); this.vr = f();
    this.size = f(); this.len = f(); this.t = f(); this.life = f(); this.seed = f(); this.floor = f(); this.ink = f();
    this.shape = b(); this.layer = b(); this.col = b(); this.col2 = b(); this.col3 = b();
    this.next = new Int16Array(CAPACITY); this.next2 = new Int16Array(CAPACITY); this.next3 = new Int16Array(CAPACITY);
    this.head = new Int16Array(256); this.head2 = new Int16Array(256); this.head3 = new Int16Array(256);
    // Colours are interned once. `order` lists them dark to light: the brightest bits always end up on top.
    this.colors = []; this.byColor = new Map(); this.order = new Uint8Array(256);
    this.noise = 0x2545f491;
    this.inkId = this.colorId(INK);
  }

  clear() { this.n = 0; }

  /** Visual randomness. Never touches the match generator. */
  rand() {
    let s = this.noise;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    this.noise = s;
    return (s >>> 0) / 4294967296;
  }

  colorId(color) {
    const id = this.byColor.get(color);
    if (id !== undefined) return id;
    if (this.colors.length >= MAX_COLORS) return 0;
    const n = this.colors.length;
    this.colors.push(color);
    this.byColor.set(color, n);
    const l = luma(color);
    let at = n;
    while (at > 0 && luma(this.colors[this.order[at - 1]]) > l) { this.order[at] = this.order[at - 1]; at--; }
    this.order[at] = n;
    return n;
  }

  /**
   * Add one particle and return its slot, so that the caller can set the optional fields:
   * grav, drag (velocity kept per tick), rot, vr, len (aspect), floor (y it bounces on), and edge(), facet(), wait().
   */
  add(layer, shape, x, y, vx, vy, size, life, color) {
    let i = this.n;
    if (i >= CAPACITY) i = this.cursor = (this.cursor + 1) % CAPACITY; else this.n++;
    this.layer[i] = layer; this.shape[i] = shape; this.col[i] = this.colorId(color); this.col2[i] = NONE; this.col3[i] = this.inkId;
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.vx[i] = vx; this.vy[i] = vy;
    this.grav[i] = 0; this.drag[i] = 0.9; this.rot[i] = this.rand() * 360; this.vr[i] = (this.rand() - 0.5) * 24;
    this.size[i] = size; this.len[i] = 1; this.t[i] = 0; this.life[i] = life; this.seed[i] = this.rand(); this.floor[i] = NO_FLOOR; this.ink[i] = 0;
    return i;
  }
  /** Second tone: the folded side of a splinter, the back of a scrap, the lit side of a puff. */
  facet(i, color) { this.col2[i] = this.colorId(color); }
  /** Cut edge of `width` wu, in ink or in a tone of the particle's own. */
  edge(i, width, color = INK) { this.ink[i] = width; this.col3[i] = color === INK ? this.inkId : this.colorId(color); }
  /** Hold the particle back for some ticks, so that a burst does not clutter the first frames of the shape it comes from. */
  wait(i, ticks) { this.t[i] = -ticks; }

  update() {
    const { x, y, px, py, vx, vy, grav, drag, rot, vr, t, life, floor } = this;
    for (let i = 0; i < this.n; i++) {
      if (t[i] >= life[i]) { this.remove(i--); continue; }
      if (t[i]++ < 0) continue;              // not born yet, see `wait`
      px[i] = x[i]; py[i] = y[i];
      const d = drag[i];
      vx[i] *= d; vy[i] = vy[i] * d + grav[i];
      x[i] += vx[i]; y[i] += vy[i]; rot[i] += vr[i];
      if (y[i] > floor[i] && vy[i] > 0) {
        y[i] = floor[i]; vy[i] *= -0.38; vx[i] *= 0.6; vr[i] *= 0.4;
        if (vy[i] > -1.2) { vy[i] = 0; grav[i] = 0; vr[i] = 0; vx[i] *= 0.5; }
      }
    }
  }

  remove(i) {
    const j = --this.n;
    if (i === j) return;
    this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.px[i] = this.px[j]; this.py[i] = this.py[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j];
    this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j]; this.rot[i] = this.rot[j]; this.vr[i] = this.vr[j];
    this.size[i] = this.size[j]; this.len[i] = this.len[j]; this.t[i] = this.t[j]; this.life[i] = this.life[j]; this.seed[i] = this.seed[j];
    this.floor[i] = this.floor[j]; this.ink[i] = this.ink[j];
    this.shape[i] = this.shape[j]; this.layer[i] = this.layer[j]; this.col[i] = this.col[j]; this.col2[i] = this.col2[j]; this.col3[i] = this.col3[j];
  }

  /** Vertices the given layer would like to use. */
  demand(layer) {
    let sum = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.layer[i] !== layer) continue;
      const s = this.shape[i];
      sum += COST[s] * (this.ink[i] > 0 ? 2 : 1) + (this.col2[i] !== NONE ? COST2[s] : 0);
    }
    return sum;
  }

  /** Draw one layer with at most `room` vertices. When crowded, a stable random subset is left out, so nothing flickers. */
  draw(pen, layer, alpha, room) {
    if (this.n === 0 || room <= 0) return;
    const want = this.demand(layer);
    if (want === 0) return;
    const keep = want > room ? room / want * 0.94 : 2;
    const { head, head2, head3, next, next2, next3, col, col2, col3, colors, order } = this, count = colors.length;
    head.fill(-1); head2.fill(-1); head3.fill(-1);
    for (let i = 0; i < this.n; i++) {
      if (this.layer[i] !== layer || this.seed[i] > keep) continue;
      let c = col[i];
      const c2 = col2[i];
      if (c2 !== NONE) {
        // A scrap shows its second tone as its back side, everything else wears it on top.
        if (this.shape[i] === SCRAP) { if (this.flip(i, alpha) < 0) c = c2; } else { next2[i] = head2[c2]; head2[c2] = i; }
      }
      next[i] = head[c]; head[c] = i;
      if (this.ink[i] > 0) { const c3 = col3[i]; next3[i] = head3[c3]; head3[c3] = i; }
    }
    pen.put(0, 0);
    for (let k = 0; k < count; k++) {
      const c = order[k];
      if (head3[c] < 0) continue;
      pen.begin();
      for (let i = head3[c]; i >= 0; i = next3[i]) { this.cut(pen, i, alpha, this.ink[i], false); if (pen.far()) { pen.fill(colors[c]); pen.begin(); } }
      pen.fill(colors[c]);
    }
    for (let k = 0; k < count; k++) {
      const c = order[k];
      if (head[c] < 0) continue;
      pen.begin();
      for (let i = head[c]; i >= 0; i = next[i]) { this.cut(pen, i, alpha, 0, false); if (pen.far()) { pen.fill(colors[c]); pen.begin(); } }
      pen.fill(colors[c]);
    }
    for (let k = 0; k < count; k++) {
      const c = order[k];
      if (head2[c] < 0) continue;
      pen.begin();
      for (let i = head2[c]; i >= 0; i = next2[i]) { this.cut(pen, i, alpha, 0, true); if (pen.far()) { pen.fill(colors[c]); pen.begin(); } }
      pen.fill(colors[c]);
    }
  }

  /** Which way a tumbling scrap faces, -1..1. */
  flip(i, alpha) { return cos((this.t[i] - 1 + alpha) * 0.31 + this.seed[i] * 40); }

  /** Append the outline of particle i. `grow` widens it for the ink edge, `half` draws only the second tone. */
  cut(pen, i, alpha, grow, half) {
    const life = this.life[i], t = this.t[i] - 1 + alpha, k = t <= 0 ? 0 : t / life;
    if (k >= 1 || this.t[i] < 1) return;          // over, or still waiting for its first tick
    const x = this.px[i] + (this.x[i] - this.px[i]) * alpha, y = this.py[i] + (this.y[i] - this.py[i]) * alpha;
    const deg = this.rot[i] - this.vr[i] * (1 - alpha), size = this.size[i], stretch = this.len[i], r = deg * RAD, c = cos(r), s = sin(r);
    const k2 = k * k, left = 1 - k2 * k;     // holds its size, then goes quickly
    switch (this.shape[i]) {
      case SHARD: {                          // a splinter: the width goes first, so that it dies as a needle
        const len = size * stretch * (1 - k2 * k2) + grow * 3.2, w = size * 0.3 * (1 - k) ** 0.8 + grow;
        if (half) pen.fold(x - c * len * 0.4, y - s * len * 0.4, deg, len, w); else pen.shard(x - c * len * 0.4, y - s * len * 0.4, deg, len, w);
        break;
      }
      case TRI: {
        const g = size * left + grow * 1.6, g2 = g * 0.8;
        if (half) { pen.m(x + c * g, y + s * g); pen.l(x - c * g * 0.5 - s * g2, y - s * g * 0.5 + c * g2); pen.l(x, y); pen.z(); break; }
        pen.m(x + c * g, y + s * g); pen.l(x - c * g * 0.5 - s * g2, y - s * g * 0.5 + c * g2); pen.l(x - c * g * 0.65 + s * g2 * 0.8, y - s * g * 0.65 - c * g2 * 0.8); pen.z();
        break;
      }
      case SCRAP: {                          // confetti that tumbles: one axis opens and closes
        const g = size * left, u = g * stretch + grow, v = g * max(0.14, abs(this.flip(i, alpha))) * 0.62 + grow;
        const ux = c * u, uy = s * u, wx = -s * v, wy = c * v;
        pen.m(x - ux - wx, y - uy - wy); pen.l(x + ux * 0.86 - wx, y + uy * 0.86 - wy); pen.l(x + ux + wx * 0.8, y + uy + wy * 0.8); pen.l(x - ux * 0.9 + wx, y - uy * 0.9 + wy); pen.z();
        break;
      }
      case PUFF: {
        const g = size * (0.62 + 0.5 * (1 - (1 - k) * (1 - k))) * (1 - 0.45 * k2 * k2);
        if (half) { if (k < 0.5) pen.shine(x, y, g, g * 0.52 * (1 - k * 1.7)); } else pen.puff(x, y, g + grow, deg, k < 0.3 ? 0 : (k - 0.3) * 0.9 + 0.37);
        break;
      }
      case SPARK: case STREAK: {             // stretches along its own speed
        const vx = this.vx[i], vy = this.vy[i], v = sqrt(vx * vx + vy * vy);
        if (v < 0.05) break;
        const a = atan2(vy, vx) / RAD, len = min(v * stretch * 2.6, size * 9) * (1 - k2) + size + grow * 3, w = size * 0.42 * (1 - k2) + grow;
        pen.shard(x + vx / v * size * 0.6, y + vy / v * size * 0.6, a + 180, len, w, this.shape[i] === SPARK ? 0.16 : 0.5);
        break;
      }
      case DROP: {
        const vx = this.vx[i], vy = this.vy[i], v = sqrt(vx * vx + vy * vy), g = size * left + grow;
        pen.drop(x, y, atan2(vy, vx) / RAD, g * (2 + min(2.4, v * 0.16)), g * 0.72);
        break;
      }
      case PETAL: {
        const flip = 0.35 + 0.65 * abs(cos(t * 0.16 + this.seed[i] * 20)), g = size * left * stretch + grow * 1.5, w = size * left * 0.62 * flip + grow;
        pen.m(x - c * g, y - s * g);
        pen.q(x + s * w * 1.9, y - c * w * 1.9, x + c * g, y + s * g);
        if (half) pen.z(); else { pen.q(x - s * w * 1.5, y + c * w * 1.5, x - c * g, y - s * g); pen.z(); }
        break;
      }
      case GLINT: {
        const tw = k < 0.25 ? k * 4 : 1 - (k - 0.25) / 0.75;
        if (tw > 0.04) pen.glint(x, y, size * tw + grow * 2.4, this.rot[i] * 0.06, 0.17 + grow * 0.02);
        break;
      }
      case SHEET: {                          // a letter: the flap shows while the front faces us
        const flip = cos(t * 0.14 + this.seed[i] * 12), g = size * left, v = max(0.16, abs(flip)) * 0.68;
        const ux = c * (g + grow), uy = s * (g + grow), wx = -s * (g * v + grow), wy = c * (g * v + grow);
        if (half) { if (flip > 0.1) { pen.m(x - ux * 0.94 - wx * 0.9, y - uy * 0.94 - wy * 0.9); pen.l(x + ux * 0.94 - wx * 0.9, y + uy * 0.94 - wy * 0.9); pen.l(x, y + wy * 0.16); pen.z(); } break; }
        pen.m(x - ux - wx, y - uy - wy); pen.l(x + ux - wx, y + uy - wy); pen.l(x + ux + wx, y + uy + wy); pen.l(x - ux + wx, y - uy + wy); pen.z();
        break;
      }
      case ROCK: {
        const g = size * (1 - k2 * k2 * k2) + grow;
        if (half) { pen.m(x + c * g, y + s * g); pen.l(x - s * g * 0.82, y + c * g * 0.82); pen.l(x + c * g * 0.1, y + s * g * 0.1); pen.z(); break; }
        pen.m(x + c * g, y + s * g);
        pen.l(x + c * g * 0.2 - s * g * 0.84, y + s * g * 0.2 + c * g * 0.84);
        pen.l(x - c * g * 0.82 - s * g * 0.42, y - s * g * 0.82 + c * g * 0.42);
        pen.l(x - c * g * 0.7 + s * g * 0.5, y - s * g * 0.7 - c * g * 0.5);
        pen.l(x + c * g * 0.36 + s * g * 0.86, y + s * g * 0.36 - c * g * 0.86);
        pen.z();
        break;
      }
      case EMBER: {
        const g = size * left + grow * 1.3;
        pen.m(x + c * g, y + s * g); pen.l(x - s * g * 0.7, y + c * g * 0.7); pen.l(x - c * g, y - s * g); pen.l(x + s * g * 0.7, y - c * g * 0.7); pen.z();
        break;
      }
      case THORN: pen.thorn(x - c * size * stretch * 0.4, y - s * size * stretch * 0.4, deg, size * stretch * left + grow * 3, size * 0.3 * left + grow, 0.12); break;
    }
  }
}
