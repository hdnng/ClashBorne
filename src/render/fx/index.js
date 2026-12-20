// Fx: everything that is neither a fighter nor scenery. Reacts to simulation events, watches fighter states, and owns two fixed pools
// (timed effects and particles) so that a running match allocates nothing here.
//
//   const fx = new Fx({ camera, light, settings, quality });
//   fx.handle(ev, m)          for every simulation event and every CUE event of the tick
//   fx.update(m, views)       once per display tick, also while the simulation is frozen (hit effects play on during a KO freeze)
//   fx.drawBehind(ctx, a) → fighters → fx.drawFront(ctx, a)   in world space,   fx.drawScreen(ctx, a)   in 1280×720 logical pixels
//
// Other modules compose signature effects from `element`, `add`, `burst` and `ring`. See docs/FX_GUIDE.md.
import { T } from '../../data/tuning.js';
import { EV } from '../../sim/events.js';
import { Pen } from './pen.js';
import { BEHIND, FRONT, Particles } from './particles.js';
import { accentOf, tintSurfaces, toRamp } from './palette.js';
import { Trails } from './trails.js';
import * as hits from './hits.js';
import * as moves from './movement.js';
import * as items from './items.js';
import * as ko from './ko.js';
import { ELEMENTS } from './elements/index.js';
import { burst, RING } from './basics.js';
import brannoc from './sig/brannoc.js';
import sorrel from './sig/sorrel.js';
import maelis from './sig/maelis.js';
import veyra from './sig/veyra.js';
import tavi from './sig/tavi.js';
import oriane from './sig/oriane.js';

export { BEHIND, FRONT };
/** Screen space, above the stage front. */
export const SCREEN = 2;
/** Drawn twice, behind and in front of the fighters; the effect looks at `e.back`. */
export const BOTH = 3;
const LAYERS = { behind: BEHIND, front: FRONT, screen: SCREEN, both: BOTH };

const MAX_EFFECTS = 128;
const VERTEX_LIMIT = 2500;
/** Share of the vertex budget that particles behind the fighters may use at most, and what is kept back for the screen layer. */
const BEHIND_ROOM = 560, SCREEN_ROOM = 170;
/** Above this many vertices in the last frame, new effects start plain: no ink edges and half the particles. */
const CROWDED = 1700;

/** Signature compositions of all characters by cue name: `(fx, c) => {...}`, see Fx.cue. */
export const SIGNATURES = { ...brannoc, ...sorrel, ...maelis, ...veyra, ...tavi, ...oriane };

/** One running timed effect. Pooled: never keep a reference beyond its life. */
export class Effect {
  constructor() {
    this.kind = null; this.uid = 0; this.layer = 0;
    this.age = 0; this.life = 1; this.delay = 0; this.held = false;
    /** Ticks since the start with the fraction of the running frame, and the same as progress 0..1. Valid inside draw(). */
    this.t = 0.5; this.k = 0.5;
    this.x = 0.5; this.y = 0.5; this.px = 0.5; this.py = 0.5; this.ox = 0.5; this.oy = 0.5;
    /** Where it began, for effects that stretch from there to a moving fighter. */
    this.ox2 = 0.5; this.oy2 = 0.5;
    /** Interpolated position. Valid inside draw(). */
    this.X = 0.5; this.Y = 0.5;
    this.face = 1; this.angle = 0.5; this.size = 1.5; this.len = 0.5; this.seed = 1;
    /** Colour ramps [core, light, mid, dark]. */
    this.c = null; this.c2 = null;
    /** Free numbers for the kind's own use. */
    this.a = 0.5; this.b = 0.5; this.g = 0.5; this.h = 0.5; this.n = 0;
    /** Shared constant table of the kind (never a fresh object). */
    this.style = null;
    this.follow = -1; this.point = ''; this.owner = -1; this.sync = false; this.back = false;
    /** Started in a crowded frame: drawn without ink edges. Decided once, so that it never flickers. */
    this.plain = false;
  }
}

export class Fx {
  /**
   * @param {Object} o
   * @param {import('../camera.js').Camera} [o.camera]   Used for shake, punch, the visible area and world-to-screen
   * @param {{ambient?: string}} [o.light]               Stage light; tints the dust
   * @param {Object} [o.settings]                        Live settings: `reduceFlash` is honoured at every flash
   * @param {'high'|'low'} [o.quality]                   'low' halves particle counts
   */
  constructor({ camera = null, light = null, settings = null, quality = null } = {}) {
    this.camera = camera;
    this.settings = settings;
    this.low = (quality ?? settings?.quality) === 'low';
    this.pen = new Pen(VERTEX_LIMIT);
    this.parts = new Particles();
    this.surfaces = tintSurfaces(light);
    this.trails = new Trails(this);
    this.pool = []; this.active = []; this.count = 0;
    for (let i = 0; i < MAX_EFFECTS; i++) { this.pool.push(new Effect()); this.active.push(null); }
    this.free = MAX_EFFECTS;
    this.uid = 0;
    this.m = null; this.views = null; this.lastTick = -1;
    /** Display ticks since the start, when the screen flashed last, and when it last turned negative. */
    this.clock = 0; this.flashed = this.negated = -1000;
    /** The simulation stood still during the last update (KO freeze): whatever hangs on a fighter must not be interpolated. */
    this.frozen = false;
    this.out = { x: 0.5, y: 0.5 };
    /** Vertices and paths of the last complete frame, for the debug overlay and the tests. */
    this.stats = { vertices: 0, paths: 0, particles: 0, effects: 0 };
  }

  // ── Events ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** React to one simulation or cue event. Unknown types are ignored. */
  handle(ev, m) {
    this.m = m;
    switch (ev.type) {
      case EV.MATCH_START: this.clear(); break;
      case EV.HIT: hits.onHit(this, ev, m); break;
      case EV.KO: ko.onKo(this, ev, m); break;
      case EV.JUMP: moves.onJump(this, ev, m); break;
      case EV.LAND: moves.onLand(this, ev, m); break;
      case EV.BOUNCE: moves.onBounce(this, ev, m); break;
      case EV.DASH: moves.onDash(this, ev, m); break;
      case EV.SKID: moves.onSkid(this, ev, m); break;
      case EV.FASTFALL: moves.onFastFall(this, ev, m); break;
      case EV.WALL_CLING: moves.onCling(this, ev, m); break;
      case EV.DODGE: moves.onDodge(this, ev, m); break;
      case EV.GRAVITY_CANCEL: moves.onGravityCancel(this, ev, m); break;
      case EV.CHARGE: moves.onCharge(this, ev, m); break;
      case EV.RESPAWN: moves.onRespawn(this, ev, m); break;
      case EV.PROJECTILE: items.onProjectile(this, ev, m); break;
      case EV.PROJECTILE_END: items.onProjectileEnd(this, ev, m); break;
      case EV.PICKUP: items.onPickup(this, ev, m); break;
      case EV.THROW: items.onThrow(this, ev, m); break;
      case EV.ITEM_SPAWN: items.onSpawn(this, ev, m); break;
      case EV.ITEM_LAND: items.onItemLand(this, ev, m); break;
      case EV.ITEM_END: items.onItemEnd(this, ev, m); break;
      case EV.GADGET: items.onGadget(this, ev, m); break;
      case EV.CUE: this.cue(ev, m); break;
      default: break;
    }
  }

  /**
   * CUE events from animation clips: footsteps raise dust, 'fx' cues start an element or a signature composition by name.
   *
   * A composition is `(fx, c) => {...}` with c = { x, y, face, id, f, m, view, accent, charge, args, at }. `c.at(dx, dy, more)` returns placement options
   * for `element`, `burst`, `ring` and `add`: an offset in front of and above the cue point, the facing, the owner and the fighter's accent colours.
   */
  cue(ev, m) {
    if (ev.cue === 'footstep') { moves.onFootstep(this, ev, m); return; }
    if (ev.cue !== 'fx') return;
    const f = m?.fighters?.[ev.id] ?? null, args = ev.args && typeof ev.args === 'object' ? ev.args : null;
    const x = ev.x ?? f?.x ?? 0, y = ev.y ?? f?.y ?? 0, face = ev.face || f?.face || 1, accent = accentOf(f), id = ev.id ?? -1;
    const charge = Math.min(1, (f?.move?.charge ?? 0) / T.combat.chargeTicks);
    const at = (dx = 0, dy = 0, more = null) => ({ face, owner: id, colors: accent, ...more, x: x + dx * face, y: y + dy });
    if (ELEMENTS[ev.name]) {
      const o = at(args?.x, args?.y, args);
      o.size = (o.size ?? 1) * (1 + 0.2 * charge);          // a charged blow looks like one
      this.element(ev.name, o);
    } else if (SIGNATURES[ev.name]) SIGNATURES[ev.name](this, { x, y, face, id, f, m, view: this.views?.[id] ?? null, accent, charge, args, at });
  }

  // ── Public composition API ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * Start an effect from the element library.
   * @param {string} name    See ELEMENTS or the picture index in docs/FX_GUIDE.md
   * @param {Object} o
   * @param {number} o.x @param {number} o.y        Origin in world units. What it means (foot, centre, muzzle) is listed per element
   * @param {1|-1} [o.face]                         Mirrors the element, angle included
   * @param {number} [o.angle]                      Degrees, authored facing right, -90 = up
   * @param {number} [o.size]                       1 = the standard size in the guide
   * @param {number} [o.len]                        Length in wu, for elements that reach somewhere
   * @param {number} [o.dur]                        Life in ticks
   * @param {string|string[]} [o.colors]            Theme name, '#RRGGBB', or a ramp [core, light, mid, dark]
   * @param {boolean} [o.both]                      Ground effects: run both ways instead of only forward
   * @param {number} [o.squash]                     Ring elements: 1 = circle, smaller = lying flat
   * @param {number|{id: number, point?: string}} [o.follow]   Fighter to stick to, optionally at a rig point
   * @param {number} [o.owner]                      Fighter whose hitstop freezes the element
   * @param {number} [o.delay]                      Ticks before it starts
   * @param {'behind'|'front'|'both'} [o.layer]
   * @returns {Effect|null}
   */
  element(name, o) {
    const kind = ELEMENTS[name];
    if (!kind) return null;
    return this.start(kind, o);
  }

  /**
   * Add a custom effect: `{ life, layer, start?(e, fx), update?(e, fx), draw(pen, e, fx) }` plus the placement options of `element`.
   * @returns {Effect|null}
   */
  add(o) { return this.start(o, o); }

  /** Spray particles: `{ x, y, face, n, angle, spread, speed, shape, size, life, colors, gravity, drag, ink, layer, floor, r0, delay }`. */
  burst(o) { burst(this, o); }

  /** An expanding ring of cut crescents: `{ x, y, r0, r1, width, dur, colors, squash, parts, ink, layer, delay, follow, owner }`. */
  ring(o) {
    const e = this.start(RING, o);
    if (e) { e.a = o.r0 ?? 10; e.b = o.r1 ?? 90; e.g = o.width ?? 12; e.h = o.squash ?? 1; e.n = o.parts ?? 5; e.len = o.ink ?? 2; }
    return e;
  }

  /** Directional camera shake. `power` is the first swing in screen pixels: 4 light, 10 heavy, 22 a KO. */
  shake(power, dx = 0, dy = 0) { this.camera?.shake?.(power, dx, dy); }
  punch(x, y, zoom, ticks) { this.camera?.punch?.(x, y, zoom, ticks); }

  start(kind, o) {
    const e = this.play(kind, o.x ?? 0, o.y ?? 0, o.face ?? 1, o.angle ?? kind.angle ?? 0, false);
    e.size = o.size ?? 1;
    e.len = o.len ?? kind.len ?? 0;
    e.life = o.dur ?? o.life ?? kind.life ?? 20;
    e.delay = o.delay ?? 0;
    e.c = toRamp(o.colors, toRamp(kind.colors));
    e.c2 = o.colors2 || kind.colors2 ? toRamp(o.colors2 ?? kind.colors2) : e.c;
    e.h = o.squash ?? kind.squash ?? 1;
    e.n = (o.both ?? kind.both) ? 1 : 0;
    if (o.layer !== undefined) e.layer = LAYERS[o.layer] ?? o.layer;
    const follow = o.follow;
    if (follow !== undefined && follow !== null) {
      e.follow = typeof follow === 'object' ? follow.id : follow;
      e.point = typeof follow === 'object' ? follow.point ?? '' : '';
      const f = this.m?.fighters?.[e.follow];
      if (f) { e.ox = e.x - f.x; e.oy = e.y - f.y; }
    }
    e.owner = o.owner ?? e.follow;
    e.sync = e.owner >= 0;
    if (e.delay <= 0) kind.start?.(e, this);
    return e;
  }

  /** Allocation-free way to run a timed effect, for the modules of this folder. Fill in the fields, they are read from the next tick on. */
  play(kind, x, y, face = 1, angle = 0, begin = true) {
    let e;
    if (this.free > 0) { e = this.pool[--this.free]; this.active[this.count++] = e; } else {
      // Full: the effect that is furthest through its life makes room.
      e = this.active[0];
      for (let i = 1; i < this.count; i++) { const o = this.active[i]; if (o.age * e.life > e.age * o.life) e = o; }
    }
    e.kind = kind; e.uid = ++this.uid;
    e.layer = typeof kind.layer === 'string' ? LAYERS[kind.layer] : kind.layer ?? FRONT;
    e.age = 0; e.life = kind.life ?? 20; e.delay = 0; e.held = false;
    e.x = e.px = x; e.y = e.py = y; e.ox = 0; e.oy = 0;
    e.face = face < 0 ? -1 : 1; e.angle = angle; e.size = 1; e.len = 0; e.seed = (this.parts.rand() * 0x7fffffff) | 0;
    e.c = e.c2 = null; e.a = 0; e.b = 0; e.g = 0; e.h = 0; e.n = 0; e.style = null;
    e.follow = -1; e.point = ''; e.owner = -1; e.sync = false; e.back = false; e.plain = this.stats.vertices > CROWDED;
    if (begin) kind.start?.(e, this);
    return e;
  }

  // ── Helpers for effects ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Visual randomness, 0..1 and lo..hi. Independent of the match generator. */
  rand() { return this.parts.rand(); }
  range(lo, hi) { return lo + (hi - lo) * this.parts.rand(); }
  /** Particle count after quality and crowding. */
  many(n) {
    const crowd = this.stats.vertices > CROWDED || this.parts.n > 520 ? 0.5 : 1;
    return Math.max(1, Math.round(n * (this.low ? 0.5 : 1) * crowd));
  }
  /** The player asked for gentle flashes. */
  get calm() { return !!this.settings?.reduceFlash; }
  /** May the whole screen flash now? True at most once per `gap` ticks. */
  mayFlash(gap) {
    if (this.clock - this.flashed < gap) return false;
    this.flashed = this.clock;
    return true;
  }

  /** The platform at or below a point, or null when there is nothing but sky. */
  platformAt(x, y) {
    const list = this.m?.stage?.platforms;
    let best = null;
    if (list) for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.active !== false && x >= p.x0 && x <= p.x1 && p.y >= y - 6 && (!best || p.y < best.y)) best = p;
    }
    return best;
  }
  /** Height of the floor below a point, 1e6 over the void. Particles bounce on it. */
  floorAt(x, y) { return this.platformAt(x, y)?.y ?? 1e6; }
  /** Dust tones at a point: [light, mid, dark]. */
  surfaceTones(surface) { return this.surfaces[surface] ?? this.surfaces.stone; }

  // ── Ticking ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  update(m = this.m, views = this.views) {
    this.m = m; this.views = views; this.clock++;
    let w = 0;
    for (let i = 0; i < this.count; i++) {
      const e = this.active[i];
      if (this.advance(e, m)) { this.active[i] = this.active[w]; this.active[w++] = e; } else this.pool[this.free++] = e;
    }
    this.count = w;
    this.parts.update();
    // While the world is frozen for a KO the effects move on, but fighters neither move nor shed new dust.
    this.frozen = !!m && m.tick === this.lastTick;
    if (m?.fighters && !this.frozen) {
      this.lastTick = m.tick;
      for (let i = 0; i < m.fighters.length; i++) {
        const f = m.fighters[i], view = views?.[i] ?? null;
        moves.watch(this, m, f);
        this.trails.watch(m, f, view);
      }
      items.watch(this, m);
    }
    this.stats.particles = this.parts.n; this.stats.effects = this.count;
  }

  advance(e, m) {
    const f = e.follow >= 0 ? m?.fighters?.[e.follow] : null;
    if (e.follow >= 0) { e.px = e.x; e.py = e.y; if (f) { e.x = f.x + e.ox; e.y = f.y + e.oy; } }
    // Whatever belongs to a move freezes together with the fighter who performs it.
    e.held = e.sync && (m?.fighters?.[e.owner]?.hitstop ?? 0) > 0;
    if (e.held) return true;
    if (e.delay > 0) { if (--e.delay <= 0) e.kind.start?.(e, this); else return true; }
    if (++e.age > e.life) return false;
    e.kind.update?.(e, this);
    return true;
  }

  /**
   * End every effect tied to a fighter early: their move was interrupted. Elements play their exit instead of vanishing, what has not started yet never
   * will. Effects with `owner: -1` live on their own.
   */
  cut(id) {
    for (let i = 0; i < this.count; i++) {
      const e = this.active[i];
      if (e.owner !== id || !e.sync) continue;
      if (e.delay > 0) { e.delay = 0; e.age = e.life; } else e.age = Math.max(e.age, Math.floor(e.life * 0.72));
      e.sync = false;
    }
  }

  clear() {
    for (let i = 0; i < this.count; i++) this.pool[this.free++] = this.active[i];
    this.count = 0;
    this.parts.clear();
    this.trails.clear();
    this.lastTick = -1;
  }

  // ── Drawing ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** World space, under the fighters. Also starts the frame's vertex count. */
  drawBehind(ctx, alpha) {
    this.pen.reset();
    const still = this.frozen ? 1 : alpha;
    this.pen.zoom(this.camera?.view ? this.camera.view(alpha).zoom : 1);
    this.layer(ctx, alpha, BEHIND);
    moves.drawFeet(this.pen, this, still);
    this.trails.drawBehind(this.pen, still);
    this.parts.draw(this.pen, BEHIND, alpha, Math.max(0, Math.min(BEHIND_ROOM, VERTEX_LIMIT * 0.6 - this.pen.used)));
  }

  /** World space, over the fighters. */
  drawFront(ctx, alpha) {
    this.layer(ctx, alpha, FRONT);
    this.trails.drawFront(this.pen, this.frozen ? 1 : alpha);
    this.parts.draw(this.pen, FRONT, alpha, Math.max(0, VERTEX_LIMIT - SCREEN_ROOM - this.pen.used));
  }

  /** Screen space: speed lines, flashes, the final sweep. */
  drawScreen(ctx, alpha) {
    this.pen.zoom(1);
    this.layer(ctx, alpha, SCREEN);
    this.stats.vertices = this.pen.used; this.stats.paths = this.pen.paths;
  }

  layer(ctx, alpha, layer) {
    const pen = this.pen;
    pen.open(ctx);
    for (let i = 0; i < this.count; i++) {
      const e = this.active[i];
      if (e.delay > 0 || (e.layer !== layer && !(e.layer === BOTH && layer !== SCREEN))) continue;
      e.t = e.held ? e.age : Math.max(0, e.age - 1 + alpha);
      e.k = Math.min(1, e.t / e.life);
      e.X = e.px + (e.x - e.px) * alpha; e.Y = e.py + (e.y - e.py) * alpha;
      if (e.point) this.atPoint(e, alpha);
      e.back = layer === BEHIND;
      pen.inked = !e.plain;
      pen.at(e.X, e.Y, 0, e.face, e.size, e.size);
      e.kind.draw(pen, e, this);
    }
  }

  /** Move an effect to a rig point of the fighter it follows ('weaponTip', 'handN' ...). */
  atPoint(e, alpha) {
    const view = this.views?.[e.follow];
    if (!view?.point) return;
    const p = view.point(e.point, alpha, this.out) ?? this.out;
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) { e.X = p.x; e.Y = p.y; }
  }
}
