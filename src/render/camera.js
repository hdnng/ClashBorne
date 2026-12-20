// Follows the fight. Pure maths without DOM, so that tests can run it in Node.
//
// The wanted frame is the box around all living fighters, plus a bit of their velocity, with the padding from T.camera. The camera travels there on
// critically damped springs, which are smooth and do not overshoot. The view is clamped last, after shake and punch, so nothing outside
// `stage.camera` can ever be seen.
//
// Beyond PLAN §7: `set(x, y, zoom)` for screens without a match, and `rect(alpha, out)`, the visible world rectangle.
//   shake(power, dx, dy)        power = first swing in screen px (4 light, 10 heavy, 22 KO), (dx, dy) = its direction, any length
//   punch(x, y, zoom, ticks)    zoom = factor on the current zoom (1.1 = 10% closer). The point (x, y) keeps its place on screen
import { T } from '../data/tuning.js';
import { BODY, ST } from '../sim/constants.js';

/** Logical screen size. Every presentation system shares it. */
export const VIEW_W = 1280, VIEW_H = 720;

const LEAD = 8, LEAD_MAX = 140;        // ticks of velocity to look ahead, and its limit in wu
const LINGER = 44;                     // ticks during which the frame still reaches toward a KO point
const EDGE = 170;                      // closer than this to the edge of the view (wu) a fighter makes the camera hurry
const HURRY = 2.2;                     // how much faster the springs get then
const CALM = 0.94;                     // how slowly that haste wears off, per tick
const ZOOM_IN = 0.4;                   // zooming back in is this much slower than zooming out
const STEADY = 1.03;                   // ignore a wish to zoom in by less than this, so that the picture can rest
const MAX_SHAKE = 46;                  // px, all running shakes together

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Speed limit of a spring of stiffness w at distance d from its goal. Above it, a critically damped spring would shoot past. */
const brake = (v, d, w) => (v * d < 0 && Math.abs(v) > w * Math.abs(d) ? -w * d : v);

export class Camera {
  /**
   * @param {{ camera: {l:number, r:number, t:number, b:number} }} stage   Stage data
   * @param {{ shake?: number }} [settings]   Live settings object. `shake` scales every shake, 0..1
   */
  constructor(stage, settings = null) {
    this.limits = stage.camera;
    this.settings = settings;
    this.x = 0; this.y = 0; this.zoom = 1;       // spring positions this tick, and one tick ago
    this.px = 0; this.py = 0; this.pzoom = 1;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.haste = 0;                              // 0..1, see danger()
    this.shakes = Array.from({ length: 6 }, () => ({ power: 0, dx: 0, dy: 0, t: 0, life: 0, seed: 0 }));
    this.punches = Array.from({ length: 3 }, () => ({ x: 0, y: 0, zoom: 1, t: 0, life: 0, w: 0, pw: 0 }));
    this.sx = 0; this.sy = 0; this.psx = 0; this.psy = 0;   // summed shake in px, now and one tick ago
    this.seed = 0;
    this.seen = [];                              // per fighter: last living position and ticks since the KO
    this.goal = { x: 0, y: 0, zoom: 1 };
    this.out = { x: 0, y: 0, zoom: 1 };          // scratch
    this.shown = { x: 0, y: 0, zoom: 1 };        // what view() hands out; nothing else writes to it
    this.set(0, -120, 0.8);
  }

  // ── Control ───────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Put the camera somewhere, at once. For menus; call it every tick for a camera move. */
  set(x, y, zoom) {
    const v = this.fit(x, y, zoom, this.out);
    this.x = this.px = v.x; this.y = this.py = v.y; this.zoom = this.pzoom = v.zoom;
    this.vx = this.vy = this.vz = this.haste = 0;
  }

  /** Jump to the wanted frame without travelling, and forget shakes and punches. For the start of a match. */
  snap(m) {
    this.seen.length = 0;
    for (const s of this.shakes) s.life = 0;
    for (const p of this.punches) { p.life = 0; p.w = p.pw = 0; }
    this.sx = this.sy = this.psx = this.psy = 0;
    this.aim(m);
    this.set(this.goal.x, this.goal.y, this.goal.zoom);
  }

  /** Advance one tick. Without a match only shakes and punches run on. */
  update(m = null) {
    this.px = this.x; this.py = this.y; this.pzoom = this.zoom;
    if (m) {
      this.aim(m);
      this.haste = Math.max(this.danger(m), this.haste * CALM);
      const c = T.camera, g = this.goal, hurry = 1 + HURRY * this.haste;
      // Zoom is sprung on its logarithm: the same factor takes the same time, near or far.
      const from = Math.log(this.zoom), to = g.zoom > this.zoom && g.zoom < this.zoom * STEADY ? from : Math.log(g.zoom);
      const wz = 2 * c.zoomEase * (to < from ? hurry : ZOOM_IN), ez = Math.exp(-wz), dz = from - to, tz = brake(this.vz, dz, wz) + wz * dz;
      this.vz = (tz - wz * dz - wz * tz) * ez;
      this.zoom = Math.exp(to + (dz + tz) * ez);

      const w = 2 * c.ease * hurry, e = Math.exp(-w), dx = this.x - g.x, dy = this.y - g.y;
      const tx = brake(this.vx, dx, w) + w * dx, ty = brake(this.vy, dy, w) + w * dy;
      this.vx = (tx - w * dx - w * tx) * e;
      this.vy = (ty - w * dy - w * ty) * e;
      const x = g.x + (dx + tx) * e, y = g.y + (dy + ty) * e, v = this.fit(x, y, this.zoom, this.out);
      // Against a limit the spring must not keep pushing, or it would stick there on the way back.
      if (v.x !== x) this.vx = 0;
      if (v.y !== y) this.vy = 0;
      this.x = v.x; this.y = v.y; this.zoom = v.zoom;
    }
    this.advanceShakes();
    for (const p of this.punches) {
      p.pw = p.w;
      p.w = p.t < p.life ? envelope(p.t++ / p.life) : 0;
    }
  }

  /** Kick the view. It swings along (dx, dy) and dies away; without a direction it picks one. */
  shake(power, dx = 0, dy = 0) {
    if (!(power > 0)) return;
    let s = this.shakes[0];
    for (const o of this.shakes) if (left(o) < left(s)) s = o;
    const d = Math.hypot(dx, dy), a = ++this.seed * 2.4;
    s.power = Math.min(power, MAX_SHAKE);
    s.dx = d > 0 ? dx / d : Math.cos(a); s.dy = d > 0 ? dy / d : Math.sin(a);
    s.t = 0; s.life = 10 + Math.min(34, power * 1.1); s.seed = a;
  }

  /** Lean in on a point and back out again, for KOs and big hits. */
  punch(x, y, zoom = 1.1, ticks = 36) {
    let p = this.punches[0];
    for (const o of this.punches) if (o.life - o.t < p.life - p.t) p = o;
    p.x = x; p.y = y; p.zoom = zoom; p.t = 0; p.life = Math.max(4, ticks); p.w = p.pw = 0;
  }

  // ── Reading ───────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** The camera between the last two ticks. The object is reused by the next view() call. @returns {{x:number, y:number, zoom:number}} */
  view(alpha = 1) { return this.solve(alpha, this.shown); }

  solve(alpha, out) {
    let x = lerp(this.px, this.x, alpha), y = lerp(this.py, this.y, alpha), zoom = lerp(this.pzoom, this.zoom, alpha);
    for (const p of this.punches) {
      const z = 1 + (p.zoom - 1) * lerp(p.pw, p.w, alpha);
      if (z === 1) continue;
      x = p.x + (x - p.x) / z; y = p.y + (y - p.y) / z; zoom *= z;
    }
    return this.fit(x + lerp(this.psx, this.sx, alpha) / zoom, y + lerp(this.psy, this.sy, alpha) / zoom, zoom, out);
  }

  /** Turn a context in 1280×720 logical px into world units. */
  apply(ctx, alpha = 1) {
    const v = this.view(alpha);
    ctx.translate(VIEW_W / 2, VIEW_H / 2);
    ctx.scale(v.zoom, v.zoom);
    ctx.translate(-v.x, -v.y);
  }

  /** World to logical screen px. */
  toScreen(x, y, alpha = 1, out = { x: 0, y: 0 }) {
    const v = this.solve(alpha, this.out);
    out.x = VIEW_W / 2 + (x - v.x) * v.zoom;
    out.y = VIEW_H / 2 + (y - v.y) * v.zoom;
    return out;
  }

  /** Visible world rectangle. */
  rect(alpha = 1, out = { l: 0, r: 0, t: 0, b: 0 }) {
    const v = this.solve(alpha, this.out), w = VIEW_W / 2 / v.zoom, h = VIEW_H / 2 / v.zoom;
    out.l = v.x - w; out.r = v.x + w; out.t = v.y - h; out.b = v.y + h;
    return out;
  }

  // ── Inside ────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Push a view back into the limits of the stage. This is the only place that decides what may be visible. */
  fit(x, y, zoom, out) {
    const l = this.limits;
    const z = Math.max(zoom, VIEW_W / (l.r - l.l), VIEW_H / (l.b - l.t)), w = VIEW_W / 2 / z, h = VIEW_H / 2 / z;
    out.zoom = z;
    out.x = l.r - l.l <= 2 * w ? (l.l + l.r) / 2 : clamp(x, l.l + w, l.r - w);
    out.y = l.b - l.t <= 2 * h ? (l.t + l.b) / 2 : clamp(y, l.t + h, l.b - h);
    return out;
  }

  /** Work out the wanted frame. Keeps the old one while there is nobody to look at. */
  aim(m) {
    const c = T.camera;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < m.fighters.length; i++) {
      const f = m.fighters[i], s = this.seen[i] ??= { x: f.x, y: f.y, gone: LINGER };
      if (f.out || f.state === ST.KO) { s.gone++; continue; }
      s.x = f.x; s.y = f.y; s.gone = 0;
      const lx = f.x + clamp(f.vx * LEAD, -LEAD_MAX, LEAD_MAX), ly = f.y + clamp(f.vy * LEAD, -LEAD_MAX, LEAD_MAX);
      x0 = Math.min(x0, f.x, lx); x1 = Math.max(x1, f.x, lx);
      y0 = Math.min(y0, f.y - BODY.HEIGHT, ly - BODY.HEIGHT); y1 = Math.max(y1, f.y, ly);
    }
    // A KO point pulls at the frame for a moment. It slides back into the frame of the living instead of vanishing.
    const ax0 = x0, ay0 = y0, ax1 = x1, ay1 = y1, alone = x0 > x1;
    for (const s of this.seen) {
      if (s.gone === 0 || s.gone >= LINGER) continue;
      const k = smooth(s.gone / LINGER), x = alone ? s.x : lerp(s.x, clamp(s.x, ax0, ax1), k), y = alone ? s.y : lerp(s.y, clamp(s.y, ay0, ay1), k);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const g = this.goal;
    if (x0 > x1) return;
    const w = x1 - x0 + 2 * c.padX, h = y1 - y0 + c.padTop + c.padBottom;
    this.fit((x0 + x1) / 2, (y0 - c.padTop + y1 + c.padBottom) / 2, clamp(Math.min(VIEW_W / w, VIEW_H / h), c.minZoom, c.maxZoom), g);
  }

  /** 0 = everybody is comfortably inside the view, 1 = somebody is on its edge or beyond. */
  danger(m) {
    const w = VIEW_W / 2 / this.zoom, h = VIEW_H / 2 / this.zoom;
    let least = EDGE;
    for (const f of m.fighters) {
      if (f.out || f.state === ST.KO) continue;
      const x = f.x + f.vx * 5 - this.x, y = f.y + f.vy * 5 - this.y;
      least = Math.min(least, x + w, w - x, y - BODY.HEIGHT + h, h - y);
    }
    return 1 - Math.max(0, least) / EDGE;
  }

  advanceShakes() {
    this.psx = this.sx; this.psy = this.sy;
    let x = 0, y = 0;
    for (const s of this.shakes) {
      if (s.t >= s.life) continue;
      const k = 1 - s.t / s.life, a = s.power * k * k, along = a * Math.cos(s.t * 2.1), across = a * 0.38 * Math.sin(s.t * 2.9 + s.seed) * (s.t > 0 ? 1 : 0);
      x += s.dx * along - s.dy * across;
      y += s.dy * along + s.dx * across;
      s.t++;
    }
    const scale = clamp(this.settings?.shake ?? 1, 0, 1), d = Math.hypot(x, y), k = d > MAX_SHAKE ? scale * MAX_SHAKE / d : scale;
    this.sx = x * k; this.sy = y * k;
  }
}

const left = s => (s.t < s.life ? s.power * (1 - s.t / s.life) : 0);
/** Fast in, a short hold, slow out. */
const envelope = t => (t < 0.16 ? smooth(t / 0.16) : t < 0.4 ? 1 : 1 - smooth((t - 0.4) / 0.6));
