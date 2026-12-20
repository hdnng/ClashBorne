// Live fighters for menus. Builds them when somebody is asked for, keeps a few, and shares the cost of drawing between frames.
//
//   const cast = new Cast(detail, 'intro')       detail: baked pixels per world unit, about zoom * app.scale; then what newcomers play first
//   const stand = cast.stand()                   one place on the screen
//   stand.show('sorrel', 1, 'bow')               who should stand there. Answers at once; the fighter may follow a moment later
//   stand.actor                                  the live fighter, or null: draw `emblem()` in his place
//   stand.late = 12                              ticks until he may come in   ·   stand.height, stand.sounds     how far off the ground, what to hear
//   await cast.prepare(stands, breathe)          build now, behind the curtain
//   cast.update()                                once per tick
//   cast.draw(ctx, px, alpha, [{ stand, x, y, zoom }, ...])      feet at (x, y); px = device pixels per logical pixel of ctx
//
//   still(id, w, h, { clip, tick, ... })  ·  drawBust(g, id, color, x, y, w, h)  ·  emblem(g, id, x, y, size, t)      pictures without a cast
//
// A fighter without art never gets an actor, and pictures show his crest. The moment a skin exists, the same code shows him alive.
import { CREST_COLORS, crest } from './crests.js';
import { createActor } from './links.js';
import { painter } from '../render/fighter/painter.js';
import { lettering, sprites } from './draw.js';
import { C, clamp01, ease, makeCanvas } from './theme.js';

/** Fighters kept for later. A turned page is turned back quickly, and everybody has four colours. */
const KEEP = 9;
/** Time for painting figures in one frame, in ms. When not everybody fits in, they take turns, but at least half of them get a new picture in
 *  every frame: breathing at 30 frames per second still looks alive. Two are large and the whole show, so they may cost more. */
const BUDGET = 2.4, PAIR_BUDGET = 6;
/** Somebody racing through the roster does not want to wait for everyone on the way: build only once the cursor rests this long. */
const RACING = 14, REST = 6;
/** Ticks until asking again for a fighter that has no art, for the moments after start when modules are still on their way. */
const RETRY = 40;
/** Room around the feet that a figure may fill, in wu. Some sink into the ground when they have lost. */
const BOX = { x: 176, up: 214, down: 48 };
/** An entrance may begin far above the picture. Nobody should wait for that: it begins when the hips are this close to the ground, in wu. */
const SIGHT = 190;

const hips = { x: 0, y: 0 };
const height = actor => -actor.view.point('hips', 1, hips).y;

class Stand {
  constructor(cast) {
    this.cast = cast; this.key = ''; this.want = null; this.since = -99; this.wait = 0; this.face = 1; this.cell = null; this.painted = -1; this.late = 0;
    this.before = '';                // the same person in other colours, who stays until the new clothes are ready
    this.doing = null;               // [clip, tick] to go on with in them, null for a newcomer
  }

  /** Whoever can be seen here. */
  get entry() { const { actors } = this.cast, now = actors.get(this.key); return now?.actor ? now : actors.get(this.before); }
  get actor() { return this.entry?.actor ?? null; }
  get height() { const a = this.actor; return a ? height(a) : 0; }
  /** What the clip wants to be heard in this tick: ids of src/audio. */
  get sounds() { return this.late || !this.actor ? [] : this.actor.view.cues.filter(c => c.cue === 'sfx').map(c => c.name); }

  /** @param {string} charId  an unknown id, such as the wild card, leaves the place empty */
  show(charId, color, weapon) {
    const key = `${charId}|${color}`, { t, actors } = this.cast, { actor } = this, same = this.want?.charId === charId;
    if (key === this.key) return;
    if (!same) { this.before = ''; this.doing = null; } else if (actor) { this.doing = [actor.name, actor.t]; if (actors.get(this.key)?.actor) this.before = this.key; }
    this.wait = t + (t - this.since < RACING ? REST : 1); // the first frame belongs to the interface: it answers before anything is built
    this.key = key; this.since = t; this.want = { charId, color, weapon };
    this.late = 0;
    this.wear();
  }

  /** Step in as soon as he exists: look the right way, weapon in hand. Newcomers make their entrance. */
  wear() {
    const actor = this.cast.actors.get(this.key)?.actor;
    if (!actor) return;
    const [clip, t] = this.doing ?? [this.cast.entrance, 0];
    actor.setFace(this.face).setWeapon(this.want.weapon).play(clip);
    actor.t = t;
    if (clip !== 'idle') do actor.update(); while (!this.doing && actor.t < 40 && height(actor) > SIGHT); // also lets the sounds of the skipped part go by unheard
    this.before = '';
    this.painted = -1;
  }
  turn(face) { if (face !== this.face) { this.face = face; this.actor?.setFace(face); } }
  play(clip, options) { this.late = 0; this.actor?.play(clip, options); }
}

export class Cast {
  constructor(detail, entrance = 'idle') { this.detail = Math.min(4, detail); this.entrance = entrance; this.actors = new Map(); this.stands = []; this.t = 0; this.turn = 0; this.cost = 1; }

  stand() { const s = new Stand(this); this.stands.push(s); return s; }

  /** Build the fighters of these stands now, one per frame. @param {() => Promise<void>} breathe */
  async prepare(stands, breathe) { for (const s of stands) { if (s.want && this.build(s)) await breathe(); } }

  /** @returns {boolean} something heavy happened */
  build(stand) {
    const known = this.actors.get(stand.key);
    if (known?.actor || (known && this.t < known.retry)) return false;
    const actor = createActor({ ...stand.want, detail: this.detail, lazy: true, seed: this.stands.indexOf(stand) + 1 });
    this.actors.set(stand.key, { actor, retry: this.t + RETRY, used: this.t });
    if (!actor) return false;
    stand.wear();
    this.forget();
    return true;
  }

  /** Let go of whoever was not on stage for the longest time. */
  forget() {
    while (this.actors.size > KEEP) {
      let old = null;
      for (const [key, a] of this.actors) if (!this.stands.some(s => s.key === key || s.before === key) && (!old || a.used < this.actors.get(old).used)) old = key;
      if (!old) return;
      this.actors.get(old).actor?.dispose();
      this.actors.delete(old);
    }
  }

  update() {
    this.t++;
    const next = this.stands.find(s => { const known = this.actors.get(s.key); return s.want && !known?.actor && this.t >= s.wait && this.t >= (known?.retry ?? 0); });
    if (next) this.build(next); // one per tick
    for (const s of this.stands) {
      const { entry } = s;
      if (!entry?.actor) continue;
      entry.used = this.t;
      if (s.late > 0) s.late--; else entry.actor.update();
    }
  }

  /**
   * Several figures are painted side by side in one pass of the graphics card, each on a canvas of its own, because a pass costs as much as a figure.
   * @param {{ stand: Stand, x: number, y: number, zoom: number }[]} figures  in drawing order
   * @param {number} [most]  how many may be painted per frame, for figures in the background
   */
  draw(ctx, px, alpha, figures, most = Infinity) {
    const live = figures.filter(f => f.stand.actor), brush = painter(), t0 = performance.now();
    if (live.length === 1) { const { stand, x, y, zoom } = live[0]; stand.actor.draw(ctx, x, y, zoom, alpha); return; }
    if (!live.length) return;
    // New faces first, then whoever has waited longest, as many as there is time for.
    const waiting = [...live].sort((a, b) => a.stand.painted - b.stand.painted), room = Math.min(most, Math.max(live.length / 2, (live.length > 2 ? BUDGET : PAIR_BUDGET) / this.cost - 0.5));
    let n = 0;
    this.turn++;
    brush.hold();
    while (n < waiting.length && (n < room || waiting[n].stand.painted < 0)) this.paint(waiting[n++], px, alpha);
    brush.flush();
    this.cost += (Math.min(6, (performance.now() - t0) / n) - this.cost) * 0.04;
    for (const { stand, x, y, zoom } of live) {
      const { canvas, w, h, zoom: was } = stand.cell, snap = v => Math.round(v * px) / px, k = zoom / was / px; // pixel for pixel, unless his size has just changed
      ctx.drawImage(canvas, 0, 0, w, h, snap(x - BOX.x * zoom), snap(y - BOX.up * zoom), w * k, h * k);
    }
  }

  /** Nothing may touch the transform of the cell before the pass is over. */
  paint({ stand, zoom }, px, alpha) {
    const k = px * zoom, w = Math.ceil(BOX.x * 2 * k), h = Math.ceil((BOX.up + BOX.down) * k), old = stand.cell;
    if (!old || old.canvas.width < w || old.canvas.height < h) { if (old) old.canvas.width = 0; stand.cell = makeCanvas(w, h); } // it may be larger than needed: figures pop in size when they arrive
    const { cell } = stand, { g } = cell, { view } = stand.actor, { px: was, x } = view.anim;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cell.canvas.width, cell.canvas.height);
    g.setTransform(k, 0, 0, k, (BOX.x - was - (x - was) * alpha) * k, BOX.up * k); // whoever runs, runs on the spot
    view.draw(g, alpha);
    cell.w = w; cell.h = h; cell.zoom = zoom;
    stand.painted = this.turn;
  }

  /** The browser has lost all pictures. Everybody stays and goes on with what he was doing. */
  repaint() {
    for (const { actor } of this.actors.values()) actor?.repaint();
    for (const s of this.stands) { if (s.cell) s.cell.canvas.width = 0; s.cell = null; s.painted = -1; }
  }

  dispose() {
    for (const { actor } of this.actors.values()) actor?.dispose();
    this.actors.clear();
    for (const s of this.stands) { if (s.cell) s.cell.canvas.width = 0; s.cell = null; s.want = null; s.key = s.before = ''; }
    this.stands.length = 0;
  }
}

// ---- still pictures ------------------------------------------------------------------------------------------------------
// Made once per size and kept with the other pictures of the interface. The first time costs a moment, so ask for them behind the curtain.

/** Let a fighter pose once. `draw(actor)` paints; without art `instead()` does. */
function pose(options, clip, tick, draw, instead) {
  const actor = createActor({ lazy: true, ...options });
  if (!actor) { instead(); return; }
  actor.setFace(options.face ?? 1).play(clip);
  for (let i = 0; i < tick; i++) actor.update();
  draw(actor);
  actor.dispose();
}

/**
 * A fighter frozen in the middle of something, feet at the middle of the lower edge minus `floor`. The crest, if he has no art yet.
 * @param {{ clip?: string, tick?: number, color?: number, weapon?: string, face?: 1|-1, zoom?: number, floor?: number }} o
 * @returns {{ canvas: HTMLCanvasElement, w: number, h: number }}
 */
export function still(charId, w, h, { clip = 'idle', tick = 12, color = 0, weapon = 'unarmed', face = 1, zoom = 1.5, floor = 14 } = {}) {
  return sprites.get(`still-${charId}-${color}-${weapon}-${clip}-${tick}-${face}-${zoom}-${w}x${h}-${floor}`, w, h, g => pose(
    { charId, color, weapon, face, detail: Math.min(4, zoom * sprites.scale) }, clip, tick,
    actor => actor.draw(g, w / 2, h - floor, zoom, 1),
    () => crest(g, charId, w / 2, h - floor - 66 * zoom, 118 * zoom, { line: 4.5 }),
  ));
}

/** How much of a fighter a bust shows: down to this height, at no less and no more than this many pixels per wu in a box 88 high. */
const CHEST = -66, TIGHT = [0.88, 1.42];
/** Ears and hats may stick out at the top, by this share of the height of the box. */
const STICK_OUT = 0.2;
let scout = null;
/** Height of the tallest thing on the head, in wu: hats and ears differ too much for a table. */
function crown(actor) {
  const k = 0.5, w = 130, h = 130;
  scout ??= makeCanvas(w, h);
  const { g } = scout;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  actor.draw(g, w / 2, h - 5, k, 1);
  const px = g.getImageData(37, 0, 56, h).data;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 60) return (Math.floor(i / 4 / 56) - h + 5) / k;
  return -130;
}

/** Head and shoulders for a box of w × h, with room above it. Call it behind the curtain, and `drawBust` later. */
export function bust(charId, color, w, h) {
  const up = Math.round(h * STICK_OUT), unit = h / 88;
  return sprites.get(`bust-${charId}-${color}-${w}x${h}`, w, h + up, g => pose({ charId, color, weapon: 'unarmed', detail: Math.min(4, 1.5 * sprites.scale) }, 'idle', 12, actor => {
    const k = Math.min(TIGHT[1], Math.max(TIGHT[0], (84 + 88 * STICK_OUT) / (CHEST - crown(actor)))) * unit, head = actor.view.point('head', 1, { x: 0, y: 0 });
    actor.draw(g, w / 2 - (head.x - actor.view.x) * k - 2 * unit, up + h - CHEST * k, k, 1);
  }, () => crest(g, charId, w / 2, up + h / 2, Math.min(w, h) * 0.9, { line: 5 })));
}
/** For tiles and tables: fills the box, and what is tall sticks out at the top. Clip the other sides yourself. */
export function drawBust(g, charId, color, x, y, w, h) {
  const s = bust(charId, color, w, h);
  g.drawImage(s.canvas, x, y + h - s.h, s.w, s.h);
}

// ---- crests ----------------------------------------------------------------------------------------------------------------

/** Star of cut paper around (0, 0). */
function burst(g, n, r0, r1) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? r0 : r1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath();
}

/**
 * A fighter's crest on a turning paper star: who stands here while there is no figure. `id` may be 'random', which shows a question mark.
 * @param {number} size   diameter of the star  @param {number} t  running ticks  @param {number} [born]  ticks since it appeared, for the entrance
 */
export function emblem(g, id, x, y, size, t, born = 99) {
  const r = size / 2, p = ease.back(clamp01(born / 12)), color = CREST_COLORS[id] ?? C.violet;
  if (p <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(p, p);
  g.rotate(t * 0.003);
  for (const [grow, fill] of [[r * 0.095, C.ink], [r * 0.055, color], [-r * 0.03, '#3A2470']]) { burst(g, 14, r * 0.85 + grow, r + grow); g.fillStyle = fill; g.fill(); }
  g.rotate(-t * 0.003 + Math.sin(t * 0.02) * 0.05);
  const w = size * 0.86, s = sprites.get(`emblem-${id}-${Math.round(size)}`, w, w, c => {
    if (id in CREST_COLORS) crest(c, id, w / 2, w / 2, w * 0.9, { line: 4.5 });
    else lettering(c, '?', w / 2, w * 0.79, { size: w * 0.58, color: C.paper, align: 'center', outline: w * 0.035, drop: C.gold, depth: w * 0.05 });
  });
  g.drawImage(s.canvas, -w / 2, -w / 2, w, w);
  g.restore();
}
