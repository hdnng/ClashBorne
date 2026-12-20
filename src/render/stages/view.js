// What all four stages share: timing, wind, platform positions, events, and the order of layers.
//
// An art module (sunspire.js and friends) has the form
//   { light, thumb: {x, y, zoom}, paint(bakery, v) → sprites, back(ctx, v, cam), stage(ctx, v, cam), front(ctx, v, cam) }
// and is stateless: everything that moves is a function of `v.t`, the wind and the stage script, so any moment can be drawn directly.
import { EV } from '../../sim/events.js';
import { Rng } from '../../sim/rng.js';
import { GUST } from '../../data/stages/foundry.js';
import { VIEW_H, VIEW_W } from '../camera.js';
import { Bakery, blit, clamp, lerp, smooth } from './paint.js';

/** Baked px per unit, relative to what each painting asks for. */
const DETAIL = { high: 1, low: 0.5, thumb: 0.36 };
const NEVER = 1e6;

export class StageView {
  constructor(data, art, quality = 'high') {
    this.data = data;
    this.art = art;
    this.light = art.light;
    this.quality = quality;
    /** Skip secondary motion. */
    this.low = quality !== 'high';
    this.t = 0;                  // ticks with fraction: the moment being drawn
    this.tick = 0;
    this.px = 1;                 // device px per logical px
    this.gust = 0;               // wind as seen by cloth, rain and smoke: -1..1 with a little lag and overshoot
    this.wind = 0; this.windBefore = 0; this.windSpeed = 0;
    this.drift = 0;              // the same wind, summed up over time: how far it has carried rain, smoke and leaves
    this.carried = 0;
    this.koAt = -NEVER;
    this.stage = null;           // StageState of the running match, or a private one
    this.own = null;
    this.fighters = [];
    this.veil = [1, 1];          // opacity of the left and right foreground
    this.stale = false;          // the paintings are gone
    this.retry = 0;              // frames until the next attempt to paint them again
    this.round = null;           // identifies the current painting
    this.at = { x0: 0, x1: 0, y: 0, active: true };
    this.bakery = new Bakery(data.camera, DETAIL[quality]);
    this.s = null;               // the painted sprites
    this.paint();
    this.update(null);
  }

  /**
   * Paint everything. A browser empties all canvases when its GPU process restarts (driver update, sleep, crash) or runs out of memory. That must not
   * leave a match in an empty world, so the stage notices and paints itself again.
   */
  paint() {
    this.bakery.dispose();
    this.s = this.art.paint(this.bakery, this);
    this.stale = !this.bakery.finish(this.s.sky);
    if (this.stale) { this.retry = 20; return; }
    // Canvases of an earlier painting may still report back after they were replaced: only the current ones count.
    const current = this.round = {};
    const again = () => { if (this.round === current) { this.stale = true; this.retry = 0; } };
    for (const c of this.bakery.canvases) c.addEventListener('contextrestored', again, { once: true });
  }

  /** Once per tick, after the match step. Without a match the stage runs by itself. */
  update(m = null) {
    if (m) {
      // While the match holds its breath after a KO, so does the stage.
      if (m.tick === this.tick && m.stage === this.stage) return;
      this.stage = m.stage;
      this.tick = m.tick;
      this.fighters = m.fighters;
      for (const ev of m.events) if (ev.type === EV.KO) this.koAt = m.tick;
    } else this.simulate();
    this.windBefore = this.wind;
    const pull = (this.stage.wind ?? 0) / GUST.force - this.wind;
    this.windSpeed = (this.windSpeed + pull * 0.022) * 0.88;
    this.wind += this.windSpeed;
    this.carried += this.wind;
  }

  /** Menus, thumbnails and the dev page have no match: run the stage script on a private state. */
  simulate() {
    const { data } = this;
    if (!this.own) {
      this.own = { data, platforms: data.platforms.map(p => ({ ...p, active: true, vx: 0, vy: 0, px0: p.x0, py: p.y })), vars: {}, wind: 0 };
      this.rng = new Rng(20);
      this.stage = this.own;
    }
    this.tick++;
    for (const p of this.own.platforms) { p.px0 = p.x0; p.py = p.y; }
    data.step?.(this.own, this.tick, this.rng, () => {});
  }

  /** Set the moment to draw. */
  at0(alpha) {
    this.t = this.tick - 1 + alpha;
    this.gust = lerp(this.windBefore, this.wind, alpha);
    this.drift = this.carried - this.wind * (1 - alpha);
  }

  /** Platform i between the last two ticks. The object is reused by the next call. */
  platform(i) {
    const p = this.stage.platforms[i], a = this.t - this.tick + 1, o = this.at;
    o.x0 = lerp(p.px0, p.x0, a); o.x1 = o.x0 + p.x1 - p.x0; o.y = lerp(p.py, p.y, a); o.active = p.active;
    return o;
  }

  /** Ticks since the last KO. */
  get sinceKo() { return this.t - this.koAt; }

  drawBack(ctx, cam, alpha = 1) {
    if (this.stale && --this.retry < 0) this.paint();
    const m = ctx.getTransform();
    this.px = Math.hypot(m.a, m.b);
    this.at0(alpha);
    this.art.back(ctx, this, cam);
  }

  drawStage(ctx, cam, alpha = 1) {
    this.at0(alpha);
    this.art.stage(ctx, this, cam);
  }

  drawFront(ctx, cam, alpha = 1) {
    this.at0(alpha);
    this.art.front(ctx, this, cam);
  }

  /**
   * Dark framing pieces in the lower corners of the screen. They lag a little behind the camera, and they step aside when a fighter comes near:
   * a foreground must never cover the fight.
   */
  corners(ctx, cam, left, right) {
    const grow = lerp(0.9, 1.12, smooth((cam.zoom - 0.5) / 0.7)), { l, r } = this.data.camera, pan = clamp(cam.x / Math.min(-l, r), -1, 1);
    for (let side = 0; side < 2; side++) {
      const s = side ? right : left, w = s.w * grow, h = s.h * grow;
      // Half of a piece usually stays outside. Look left and the left one comes in, up to its own edge; look right and it goes.
      const hidden = w * 0.34 * (1 + (side ? -pan : pan)), x = side ? VIEW_W - w + hidden : -hidden, y = VIEW_H - h + 4 + clamp(cam.y * 0.05, 0, 22);
      let want = 1;
      for (const f of this.fighters) {
        if (f.out) continue;
        const fx = VIEW_W / 2 + (f.x - cam.x) * cam.zoom, fy = VIEW_H / 2 + (f.y - 60 - cam.y) * cam.zoom;
        const dx = side ? x - fx : fx - x - w, dy = y - fy;
        want = Math.min(want, clamp(Math.max(dx, dy) / 70, 0.12, 1));
      }
      this.veil[side] += (want - this.veil[side]) * 0.18;
      ctx.globalAlpha = this.veil[side];
      ctx.drawImage(s.c, x, y, w, h);
    }
    ctx.globalAlpha = 1;
  }

  /** Bytes of baked art. */
  get bytes() { return this.bakery.bytes; }

  /** Give all canvases back. The view cannot be used afterwards. */
  dispose() {
    this.stale = false;
    this.round = null;
    this.bakery.dispose();
    this.s = null;
    this.fighters = [];
    this.stage = this.own = null;
  }
}

export { blit };
