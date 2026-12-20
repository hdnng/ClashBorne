// The light table of the Animation Viewer: a sheet of animation paper with a measured ground, the fighter on it, and everything that can be laid
// over the picture. Draws on the world canvas in 1280×720 logical units.
//
// The table knows no clock. `draw(ctx, t)` shows the take at time t, whatever was shown before, so that scrubbing backwards gives the same picture
// as playing. Only the user's own zoom and pan glide.
import { Spring, C, F, PLAYER_COLORS, SLANT, fade, mix } from '../theme.js';
import { lettering, slab, sprites, text, textWidth } from '../draw.js';
import { letterWidth } from '../lettering.js';
import { recordTake } from '../../anim/take.js';
import { SUB } from '../../anim/trail.js';
import { WEAPON_GEO } from '../../sim/constants.js';
import { skinOf } from '../../render/fighter/skins.js';
import { FighterView } from '../../render/fighter/view.js';
import { Pen } from '../../render/fx/pen.js';
import { Trails } from '../../render/fx/trails.js';
import { drawItem, drawProjectile, setItemLooks } from '../../render/items.js';
import { HELD, HIT, HURT, SIDES, TRUNK, partColor, partName, stepPoseAt } from './looks.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, PI } = Math;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v), smooth = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

/** The sheet with the panels around it, and alone: box of the paper, space for the figure (left, right, top), ground line, range of the zoom. */
const OPEN = { x: 320, y: 62, w: 1012, h: 428, l: 388, r: 944, t: 84, g: 432, z0: 1.5, z1: 2.3 };
const BARE = { x: -120, y: 22, w: 1520, h: 634, l: 150, r: 1130, t: 60, g: 578, z0: 2, z1: 3.3 };

const PAPER = '#FBF0D9', EDGE = '#E9D5B4', BLUE = '#4F97CF', SOIL = '#DCE6E4';
/** Earlier poses that stay on the sheet, the ticks between them in moves and in everything else, and the colour of the pencil. */
const SKINS = 4, GAP = { move: 2, other: 3 }, PENCIL = '#2F7FC4';
/** Views that stay ready: going back to the previous fighter is instant. */
const KEEP = 3;
/** Ticks at the end of a performance in which the camera catches up with a fighter who has moved on. */
const CATCH_UP = 24;
/** Space that stays free above the body, wu: for ears, hats and raised weapons. */
const HEADROOM = 36;
/** Length of one block of the measuring rod, wu. The fastest run covers less than half a block pair per frame, so it never seems to run backwards. */
const ROD = 25;
/** Without panels the sheet is wider than the screen. What is written on it keeps this distance from the edge of the picture. */
const MARGIN = 22;
/** Height of the corner that belongs to the tick counter. */
const COUNTER = 128;

/** Rises from 0 without a kink: how far something sticks out, with a soft start. */
const soft = (v, s = 24) => (v <= 0 ? 0 : (v * v) / (v + s));

/**
 * One earlier pose in blue pencil. It is drawn once and then stays where the fighter was, like one flash of a multiple exposure, so onion skins cost
 * a picture every few ticks and not four whole fighters per frame.
 */
class Stamp {
  constructor() { this.c = document.createElement('canvas'); this.key = ''; this.x = 0; this.y = 0; this.w = 0; this.h = 0; }

  /** @param {string} key  everything the picture depends on  @param {number} k  pixels per wu */
  make(key, view, take, at, k) {
    const f = take.frames[at.i], [x0, y0, x1, y1] = take.local, pad = 8, w = Math.ceil((x1 - x0 + pad * 2) * k), h = Math.ceil((y1 - y0 + pad * 2) * k), g = this.c.getContext('2d');
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); }
    this.key = key; this.w = w / k; this.h = h / k; this.x = mix(f.px, f.x, at.alpha) + x0 - pad; this.y = mix(f.py, f.y, at.alpha) + y0 - pad;
    g.setTransform(k, 0, 0, k, -this.x * k, -this.y * k);
    view.show(f); view.drawPencil(g, at.alpha, PENCIL);
  }
}

/**
 * Dots, joints and footprints, painted once into one small picture. Drawn as paths they cost the graphics chip milliseconds, because one path with
 * many dots spans half the sheet; as pictures from the same source they are almost free. For the same reason lines are thin rectangles here.
 */
class Marks {
  constructor(scale) { this.k = max(1, scale) * 1.5; this.c = document.createElement('canvas'); this.c.width = this.c.height = ceil(220 * this.k); this.g = this.c.getContext('2d'); this.map = new Map(); this.x = this.y = this.row = 0; }

  /** @param {(g: CanvasRenderingContext2D) => void} paint  draws into a w × h box around the origin */
  get(key, w, h, paint) {
    let m = this.map.get(key);
    if (!m) {
      if (this.x + w > 220) { this.x = 0; this.y += this.row; this.row = 0; }
      const { g, k } = this; m = { x: this.x * k, y: this.y * k, w: w * k, h: h * k };
      g.save(); g.setTransform(k, 0, 0, k, (this.x + w / 2) * k, (this.y + h / 2) * k); paint(g); g.restore();
      this.x += w + 1; this.row = max(this.row, h + 1); this.map.set(key, m);
    }
    return m;
  }
  /** Centred on (x, y), w × h in units of ctx. */
  put(ctx, m, x, y, w, h) { ctx.drawImage(this.c, m.x, m.y, m.w, m.h, x - w / 2, y - h / 2, w, h); }

  /** A dot of radius r (screen units) at (x, y) of a context that is zoomed by z. */
  dot(ctx, x, y, r, z, color, ring = 0) {
    const size = 2 * (r + ring + 1), m = this.get(`${color}|${r}|${ring}`, size, size, g => { for (const [q, c] of ring ? [[r + ring, C.ink], [r, color]] : [[r, color]]) { g.beginPath(); g.arc(0, 0, q, 0, PI * 2); g.fillStyle = c; g.fill(); } });
    this.put(ctx, m, x, y, size / z, size / z);
  }
  /** The print of a sole, w wide, toes toward +x. */
  sole(ctx, x, y, w, h, color) { this.put(ctx, this.get(`sole|${color}`, 60, 12, g => { g.beginPath(); g.ellipse(-17, 0, 12, 4.4, 0, 0, PI * 2); g.ellipse(11, 0, 18.5, 5.4, 0, 0, PI * 2); g.fillStyle = color; g.fill(); }), x, y, w, h); }
}

/**
 * Straight lines of width w in the current fill colour, each one a turned rectangle.
 * @param {{ x: number, y: number }[][]} list  pairs of points
 */
function bars(ctx, list, w) {
  const m = ctx.getTransform();
  for (const [p, q] of list) {
    const dx = q.x - p.x, dy = q.y - p.y, l = hypot(dx, dy), c = dx / l, s = dy / l;
    if (l < 1e-3) continue;
    ctx.setTransform(m.a * c + m.c * s, m.b * c + m.d * s, m.c * c - m.a * s, m.d * c - m.b * s, m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f);
    ctx.fillRect(0, -w / 2, l, w);
  }
  ctx.setTransform(m);
}

export class LightTable {
  /** @param {number} scale  device pixels per logical unit */
  constructor(scale) {
    this.scale = scale;
    this.views = new Map();
    this.view = null; this.take = null; this.who = null;
    /** Title block of the sheet: the name in big letters, and what else belongs on the label. */
    this.title = ''; this.label = '';
    this.spot = { i: 0, alpha: 0, lap: 0 }; this.past = { i: 0, alpha: 0, lap: 0 }; this.cam = { x: 0, y: 0, z: 2, sx: 0, sy: 0 };
    /** 1 = panels around the sheet, 0 = the sheet alone. */
    this.open = new Spring(1, 0.2, 0.6);
    this.zoom = new Spring(1, 0.3, 0.55); this.panX = new Spring(0, 0.4, 0.5); this.panY = new Spring(0, 0.4, 0.5); this.fit = new Spring(2, 0.24, 0.6); this.shift = new Spring(0, 0.24, 0.6);
    this.trails = new Trails(null); this.pen = new Pen(1200);
    this.stamps = Array.from({ length: SKINS + 1 }, () => new Stamp()); this.takes = 0; this.marks = new Marks(scale);
  }

  // ── What is on the table ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Get a fighter ready. Baking takes a moment the first time. */
  dress(charId, color) {
    const detail = min(4.5, OPEN.z1 * this.scale * 1.15), key = `${charId}|${color}|${detail.toFixed(1)}`;
    let view = this.views.get(key);
    if (!view) {
      for (const [old, v] of this.views) if (this.views.size >= KEEP) { v.dispose(); this.views.delete(old); }
      view = new FighterView({ charId, color, detail, lazy: true });
    }
    this.views.delete(key); this.views.set(key, view);
    this.view = view; this.who = { charId, color };
    this.dressItems();
    return view;
  }

  /** Record a performance and put it on the table. @returns {import('../../anim/take.js').Take} */
  record({ weapon, entry, charge }) {
    const { charId } = this.who;
    this.takes++;
    return this.take = recordTake({ charId, weapon, entry, charge, chains: Object.values(skinOf(charId).chains ?? {}) });
  }

  /** @param {boolean} inPlace  the camera is tied to the fighter  @param {boolean} now  jump there */
  frame(inPlace, now = false) {
    const { take } = this, o = this.open.target > 0.5 ? OPEN : BARE, [x0, y0, x1] = take.local, locked = this.locked(inPlace), far = !locked && take.kind !== 'gait' && take.box[2] - take.box[0] < (o.r - o.l) / o.z0 - 20;
    const w = far ? take.box[2] - take.box[0] : x1 - x0, h = -(far || locked ? min(y0, far ? take.box[1] : 0) : y0);
    this.fit.target = clamp(min((o.r - o.l) / (w + 24), (o.g - o.t) / (h + 8)), o.z0, o.z1);
    this.shift.target = clamp((x0 + x1) / 2, -50, 50);
    if (now) { this.fit.snap(this.fit.target); this.shift.snap(this.shift.target); }
  }

  /** Endless falls have no place in the world, so they are always watched from the fighter's side. */
  locked(inPlace) { return inPlace || !this.take.ground; }

  look(open) { this.open.target = open ? 1 : 0; }
  get looking() { return this.zoom.target !== 1 || this.panX.target !== 0 || this.panY.target !== 0; }
  resetLook() { this.zoom.target = 1; this.panX.target = this.panY.target = 0; }
  pan(dx, dy) { this.panX.target = clamp(this.panX.target + dx, -900, 900); this.panY.target = clamp(this.panY.target + dy, -700, 700); }
  /** Zoom by a factor. The point under (x, y) stays where it is; without one, the middle of the fighter. */
  zoomBy(factor, x = NaN, y = NaN) {
    const r = this.room(1), k = clamp(this.zoom.target * factor, 0.4, 4), q = k / this.zoom.target, cx = (r.l + r.r) / 2;
    const mx = Number.isNaN(x) ? cx + this.panX.target : x, my = Number.isNaN(y) ? r.g + this.panY.target - 62 * this.fit.target * this.zoom.target : y;
    this.panX.target = mx - cx - (mx - cx - this.panX.target) * q; this.panY.target = my - r.g - (my - r.g - this.panY.target) * q; this.zoom.target = k;
  }

  /** @returns {boolean} something is still gliding */
  update() { return [this.open, this.zoom, this.panX, this.panY, this.fit, this.shift].map(s => s.update()).includes(true); }

  room(alpha) { const k = this.open.at(alpha); return Object.fromEntries(Object.keys(OPEN).map(n => [n, mix(BARE[n], OPEN[n], k)])); }

  /** Is this point on the paper, and not under a panel? */
  contains(x, y) { const o = this.open.target > 0.5 ? OPEN : BARE, left = o.x + (o.y + o.h - y) * SLANT; return y > o.y && y < o.y + o.h && x > left && (this.open.target < 0.5 || x < 1032 - (y - 78) * SLANT); }

  // ── Camera ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** World point (of this repetition) that lies on the middle of the ground line, as a function of time alone. */
  aim(inPlace, u, f, alpha, room) {
    const { take, cam } = this, z = this.fit.target, shift = this.shift.target, x = mix(f.px, f.x, alpha), y = mix(f.py, f.y, alpha), top = mix((take.frames[this.spot.i - 1] ?? f).top, f.top, alpha);
    const half = (room.r - room.l) / 2 / z, tall = (room.g - room.t) / z, above = from => soft(from - top + HEADROOM - tall); // how far the body would stick out at the top
    if (this.locked(inPlace)) { cam.x = x + shift; cam.y = y + (take.ground ? 0 : 10) - above(y); return; }
    if (take.kind === 'gait') { // crosses the sheet again and again
      const span = 2 * half + 190, far = x + this.spot.lap * take.dx;
      cam.x = round(far / span) * span - this.spot.lap * take.dx; cam.y = 0;
      return;
    }
    const [x0, , x1] = take.box, [l0, , l1] = take.local, still = x1 - x0 <= 2 * half, slack = max(0, half - max(abs(l0 - shift), abs(l1 - shift))), home = take.frames[0].x + shift;
    const follow = at => { if (still) return (x0 + x1) / 2; const d = at + shift - home; return home + Math.sign(d) * soft(abs(d) - slack); };
    cam.x = follow(x);
    cam.y = -above(0);
    if (!take.cut) cam.x += smooth((u - take.total + CATCH_UP) / CATCH_UP) * (follow(take.frames[0].x) + take.dx - follow(take.frames.at(-1).x));
  }

  // ── Drawing ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} t          Time in ticks since the beginning of the first repetition
   * @param {Object} show       { bones, hits, ground, onion, trail, inPlace, slow }, slow: there is time to read the name of every pose
   * @param {number} [alpha]    Of the display frame, for what glides
   */
  draw(ctx, t, show, alpha = 1) {
    const { take, spot, cam } = this, room = this.room(alpha);
    this.sheet(ctx, room);
    if (!take) return;
    take.at(t, spot);
    const f = take.frames[spot.i], u = t - spot.lap * take.total, k = this.zoom.at(alpha), z = this.fit.at(alpha) * k;
    this.aim(show.inPlace, u, f, spot.alpha, room);
    // Until the springs rest, the picture glides from the old framing into the new one.
    cam.x += this.shift.at(alpha) - this.shift.target; cam.z = z; cam.sx = (room.l + room.r) / 2 + this.panX.at(alpha); cam.sy = room.g + this.panY.at(alpha);
    this.grid(ctx, room, show.ground && take.ground);
    if (take.wall) this.wallRod(ctx, room);
    const world = () => { ctx.translate(cam.sx, cam.sy); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y); };
    // Notes and pencil lines stay on the paper. Only the fighter may reach over its edge.
    ctx.save(); this.outline(ctx, room); ctx.clip(); world();
    if (show.ground && take.ground) this.prints(ctx, u);
    if (show.trail) this.arc(ctx, u, z);
    if (show.onion) this.onion(ctx, t);
    ctx.restore();
    ctx.save();
    if (take.kind === 'gait' && !this.locked(show.inPlace)) { this.outline(ctx, room); ctx.clip(); } // runs in from the edge of the paper, not across the list
    world();
    this.figure(ctx, f, show);
    const near = take.frames[min(take.frames.length - 1, round(u))];
    if (show.hits) this.shapes(ctx, f, near, z);
    if (show.bones) this.bones(ctx, z);
    ctx.restore();
    this.counter(ctx, room, u, near, show.slow); this.tag(ctx, room);
  }

  /** Left edge of the sheet at height y. */
  left(room, y) { return room.x + (room.y + room.h - y) * SLANT; }

  outline(ctx, r, dx = 0, dy = 0) {
    const c = r.h * SLANT;
    ctx.beginPath(); ctx.moveTo(r.x + c + dx, r.y + dy); ctx.lineTo(r.x + r.w + dx, r.y + dy); ctx.lineTo(r.x + r.w - c + dx, r.y + r.h + dy); ctx.lineTo(r.x + dx, r.y + r.h + dy); ctx.closePath();
  }

  sheet(ctx, r) {
    const c = r.h * SLANT;
    for (const [dx, dy, color] of [[-10, 9, C.violet], [-4, 4, C.ink], [0, 0, PAPER]]) { this.outline(ctx, r, dx, dy); ctx.fillStyle = color; ctx.fill(); }
    // A fold of shadow along the left edge and the holes of the peg bar.
    ctx.beginPath(); ctx.moveTo(r.x + c, r.y); ctx.lineTo(r.x + c + 7, r.y); ctx.lineTo(r.x + 7, r.y + r.h); ctx.lineTo(r.x, r.y + r.h); ctx.closePath(); ctx.fillStyle = EDGE; ctx.fill();
    const x = (r.l + r.r) / 2 + 24, y = r.y + 15;
    for (const [dy, color] of [[-1.5, '#C9B28E'], [0, C.night]]) {
      ctx.beginPath(); ctx.moveTo(x + 6.5, y + dy); ctx.arc(x, y + dy, 6.5, 0, PI * 2);
      for (const d of [-96, 96]) ctx.roundRect(x + d - 15, y + dy - 4.5, 30, 9, 4.5);
      ctx.fillStyle = color; ctx.fill();
    }
  }

  /** Blue pencil grid that stands still in the world: every 25 wu, stronger every 100. Below it the ground with a measuring rod. */
  grid(ctx, r, ground) {
    const { cam, take, spot } = this, { z } = cam, ox = spot.lap * take.dx, oy = spot.lap * take.dy, top = r.y + 1, bottom = r.y + r.h - 1, edge = y => this.left(r, y), c = r.h * SLANT;
    const X = x => cam.sx + (x - ox - cam.x) * z, Y = y => cam.sy + (y - oy - cam.y) * z, right = y => r.x + r.w - (y - r.y) * SLANT;
    const gy = ground ? clamp(Y(0), top, bottom) : bottom;
    if (ground && gy < bottom) { ctx.beginPath(); ctx.moveTo(edge(gy), gy); ctx.lineTo(right(gy), gy); ctx.lineTo(right(bottom), bottom); ctx.lineTo(edge(bottom), bottom); ctx.closePath(); ctx.fillStyle = SOIL; ctx.fill(); }
    const step = z < 1 ? 50 : 25, x0 = cam.x + ox + (r.x - cam.sx) / z, x1 = cam.x + ox + (r.x + r.w - cam.sx) / z, y0 = cam.y + oy + (top - cam.sy) / z, y1 = cam.y + oy + (gy - cam.sy) / z;
    ctx.fillStyle = BLUE;
    const line = (n, draw) => { const strong = (n * step) % 100 === 0; ctx.globalAlpha = strong ? 0.4 : 0.2; draw(strong ? 1.6 : 1); };
    for (let n = ceil(x0 / step); n * step <= x1; n++) line(n, w => { // upright lines end where the slanted sides of the paper cut them
      const x = X(n * step), a = max(top, top + (r.x + c - x) / SLANT), b = min(gy, top + (r.x + r.w - x) / SLANT);
      if (b > a) ctx.fillRect(x - w / 2, a, w, b - a);
    });
    for (let n = ceil(y0 / step); n * step < y1 - 1; n++) line(n, w => { const y = Y(n * step); ctx.fillRect(edge(y) + 7, y - w / 2, right(y) - edge(y) - 7, w); });
    ctx.globalAlpha = 1;
    const size = 12, label = { size, font: F.upright, color: '#3B78AC' };
    for (let n = ceil(y0 / 100); n * 100 < y1 - 1; n++) if (n && Y(n * 100) > top + COUNTER) text(ctx, String(abs(n * 100)), max(edge(Y(n * 100)), MARGIN) + 16, Y(n * 100) - 4, label);
    if (!ground || gy >= bottom) return;

    const from = edge(gy), to = right(gy);
    ctx.fillStyle = C.ink; ctx.fillRect(from, gy - 1.5, to - from, 3); ctx.globalAlpha = 0.72;
    for (let n = floor(x0 / ROD) | 1; n * ROD < x1; n += 2) { const a = max(from, X(n * ROD)), b = min(to, X((n + 1) * ROD)); if (b > a) ctx.fillRect(a, gy, b - a, 8); }
    ctx.globalAlpha = 1;
    for (let n = ceil(x0 / 100); n * 100 < x1; n++) { const x = X(n * 100); if (x > from + 14 && x < to - 14 && gy + 26 < bottom) text(ctx, String(n * 100), x, gy + 24, { ...label, align: 'center' }); }
  }

  /** The wall somebody clings to, with the same rod standing on end. */
  wallRod(ctx, r) {
    const { cam } = this, x = cam.sx + (20 - cam.x) * cam.z, w = 11, top = r.y + 1, bottom = r.y + r.h - 1, h = ROD * cam.z, start = cam.sy - cam.y * cam.z;
    ctx.fillStyle = SOIL; ctx.fillRect(x, top, 30 * cam.z, bottom - top);
    ctx.globalAlpha = 0.72; ctx.fillStyle = C.ink;
    for (let n = -21; n < 20; n += 2) { const a = max(top, start + n * h), b = min(bottom, start + (n + 1) * h); if (b > a) ctx.fillRect(x, a, w, b - a); }
    ctx.globalAlpha = 1; ctx.fillRect(x - 1.5, top, 3, bottom - top);
  }

  /** Where the feet stood. The print of a planted foot lies exactly under it for as long as it stands there. */
  prints(ctx, u) {
    const { take } = this;
    for (let side = 1; side >= 0; side--) for (const lap of take.cut ? [0] : [-1, 0]) {
      for (const p of take.plants) {
        const age = u - lap * take.total - p.to; // ticks since this foot was lifted
        if (p.side !== side || u - lap * take.total < p.from - 0.5 || age > 46) continue;
        const w = abs(p.x1 - p.x0) * 1.04, x = (p.x0 + p.x1) / 2 + lap * take.dx, left = p.x1 < p.x0;
        ctx.globalAlpha = age <= 0.5 ? 1 : 0.6 * (1 - age / 46);
        if (left) { ctx.save(); ctx.scale(-1, 1); } this.marks.sole(ctx, left ? -x : x, 2.3, w, 4.8, SIDES[side]); if (left) ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** The path of whatever leads the motion. One dot per tick: far apart is fast, close together is slow, and a foot on the ground is a single dot. */
  arc(ctx, u, z) {
    const { take, marks } = this, gait = take.kind === 'gait', reach = gait ? take.lap : take.kind === 'move' ? take.total : 46;
    const from = gait || take.cut || take.kind !== 'move' ? u - reach : 0, to = gait ? u + take.lap * 0.5 : take.kind === 'move' ? take.total - CATCH_UP : u;
    for (const path of take.paths) {
      const at = k => { // one sample; k counts samples and may lie in the repetition before or after
        const n = round(take.total * SUB), lap = floor(k / n), j = (k - lap * n) * 4; return take.cut && lap ? null : { x: path.pts[j + 2] + lap * take.dx, y: path.pts[j + 3] + lap * take.dy };
      };
      const a = max(take.kind === 'move' ? SUB : -1e9, ceil(from * SUB)), b = floor(to * SUB), fine = gait ? SUB : 1, line = [];
      for (let k = ceil(a / fine) * fine, p = null; k <= b; k += fine) { const q = at(k + SUB - 1); if (p && q) line.push([p, q]); p = q; }
      ctx.fillStyle = PENCIL; ctx.globalAlpha = 0.45; bars(ctx, line, 1.4 / z);
      for (let k = ceil(a / SUB); k <= b / SUB; k++) {
        const p = at(k * SUB + SUB - 1), color = gait ? SIDES[path.near ? 0 : 1] : partColor(take.frames[((k % take.total) + take.total) % take.total | 0]?.part);
        if (p) { const done = k <= u + 1e-6; ctx.globalAlpha = done ? 1 : 0.5; marks.dot(ctx, p.x, p.y, done ? 3.1 : 2.1, z, color, done ? 1.1 : 0); }
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Earlier poses in blue pencil, where the fighter really was. They fade with age. */
  onion(ctx, t) {
    const { take, view, past, spot, stamps } = this, gap = GAP[take.kind] ?? GAP.other, keep = ctx.globalAlpha, k = this.cam.z * this.scale, last = Math.ceil(t / gap) - 1;
    for (let n = last - SKINS; n <= last; n++) {
      const then = n * gap, age = (t - then) / (gap * (SKINS + 0.6));
      if (age >= 1 || (then < 0 && take.kind !== 'gait' && take.kind !== 'loop')) continue; // what never moved has no past before its first repetition
      take.at(then, past);
      const lap = past.lap - spot.lap, stamp = stamps[((n % stamps.length) + stamps.length) % stamps.length];
      if (lap && take.cut) continue;
      const key = `${this.takes}|${past.lap}|${past.i}|${past.alpha.toFixed(2)}|${(Math.round(Math.log2(k) * 4) / 4)}`;
      if (stamp.key !== key) stamp.make(key, view, take, past, k);
      ctx.globalAlpha = keep * 0.66 * (1 - age) ** 0.8;
      ctx.drawImage(stamp.c, stamp.x + lap * take.dx, stamp.y + lap * take.dy, stamp.w, stamp.h);
    }
    ctx.globalAlpha = keep;
  }

  figure(ctx, f, show) {
    const { view, spot, pen, trails, who } = this, { alpha } = spot;
    view.show(f);
    const smear = show.trail && f.trails.some(s => s.list.length);
    const track = smear ? { view: { trails: f.trails.map(s => ({ n: s.list.length, source: s.source, at: i => s.list[i] })) } } : null;
    const fighter = { id: 0, ...who, weapon: f.weapon, hitstop: f.hitstop, state: f.state, out: false, move: f.phase >= 0 ? { phase: f.phase, pt: f.pt, len: f.lens } : null };
    if (smear) { pen.reset(); pen.zoom(this.cam.z); pen.open(ctx); trails.smears(pen, track, fighter, alpha, false); }
    for (const it of f.items) drawItem(ctx, it, f.tick, alpha);
    ctx.save(); if (show.bones) ctx.globalAlpha *= 0.55;
    view.draw(ctx, alpha);
    ctx.restore();
    if (smear) { pen.open(ctx); trails.smears(pen, track, fighter, alpha, true); }
    for (const p of f.arrows) drawProjectile(ctx, p, alpha);
  }

  /** What hits and what can be hit on this tick, in the colours of the overlay in a match. */
  shapes(ctx, f, near, z) {
    const { spot } = this, dx = mix(f.px, f.x, spot.alpha) - near.x, dy = mix(f.py, f.y, spot.alpha) - near.y;
    const capsule = ([x0, y0, x1, y1, r], color, fill) => {
      const a = atan2(y1 - y0, x1 - x0);
      ctx.beginPath(); ctx.arc(x0, y0, r, a + PI / 2, a + PI * 1.5); ctx.arc(x1, y1, r, a - PI / 2, a + PI / 2); ctx.closePath();
      ctx.fillStyle = fade(color, fill); ctx.fill(); ctx.lineWidth = 1.8 / z; ctx.strokeStyle = color; ctx.stroke();
    };
    ctx.save(); ctx.translate(dx, dy);
    if (near.hurt) capsule(near.hurt, near.invuln > 0 ? C.sky : HURT, 0.26);
    for (const s of near.hits) capsule(s, HIT, 0.4);
    ctx.restore();
    for (const p of near.arrows) if (!p.stuck) { const s = Math.hypot(p.vx, p.vy) || 1; capsule([p.x - p.vx / s * p.len, p.y - p.vy / s * p.len, p.x, p.y, p.r], HIT, 0.4); }
  }

  /** The skeleton as it stands: coral is the near side, violet the far one. */
  bones(ctx, z) {
    const { view, spot, marks } = this, { rig, anim } = view, { b, sides } = rig, w = 1 / z;
    view.solveAt(spot.alpha);
    const { body } = anim, rad = PI / 180, along = (p, a, l, o = 0) => ({ x: p.x + cos(a * rad) * l - sin(a * rad) * o, y: p.y + sin(a * rad) * l + cos(a * rad) * o });
    const arm = s => [[b.neck, s.arm], [s.arm, s.fore], [s.fore, s.wrist], [s.wrist, s.hand]];
    const leg = ({ thigh, shin, foot, toe }) => { const heel = along(foot, foot.a, -body.heel, body.ankle), ball = along(foot, foot.a, body.ball, body.ankle); return [[b.hips, thigh], [thigh, shin], [shin, foot], [foot, heel], [heel, ball], [ball, foot], [ball, along(ball, toe.a, body.toe - body.ball)]]; };
    const geo = WEAPON_GEO[view.weapon], held = view.weapon === 'scythe' ? [[b.weapon, b.link]] : geo && !['bow', 'fists'].includes(view.weapon) ? [[along(b.weapon, b.weapon.a, geo.butt ?? -12), along(b.weapon, b.weapon.a, geo.tip)]] : [];
    const sets = [[SIDES[1], [...arm(sides[1]), ...leg(sides[1])]], [TRUNK, [[b.hips, b.chest], [b.chest, b.neck], [b.neck, b.head]]], [HELD, held], [SIDES[0], [...arm(sides[0]), ...leg(sides[0])]]];
    ctx.save();
    ctx.translate(mix(anim.px, anim.x, spot.alpha) + anim.shakeX, mix(anim.py, anim.y, spot.alpha) + anim.shakeY + rig.pivotY); ctx.scale(anim.face * rig.sx, rig.sy); ctx.translate(0, -rig.pivotY);
    for (const [color, bones] of sets) for (const [wide, fill] of [[6.4, C.ink], [3.4, color]]) { ctx.fillStyle = fill; bars(ctx, bones, wide * w); }
    for (const j of [b.hips, b.chest, b.neck, b.head, ...sides.flatMap(s => [s.arm, s.fore, s.wrist, s.hand, s.thigh, s.shin, s.foot])]) marks.dot(ctx, j.x, j.y, 2.9, z, C.paper, 1.7);
    ctx.restore();
  }

  /** One moment of the take as a small picture, standing on (x, y), or hanging over it when the head is the lowest part. For the cards beside the numbers. */
  pose(g, t, x, y, scale) {
    const { view, past, take } = this;
    take.at(t, past);
    const f = take.frames[past.i];
    view.show(f);
    g.save(); g.translate(x, y); g.scale(scale, scale); g.translate(-mix(f.px, f.x, past.alpha), -mix(f.py, f.y, past.alpha) - max(0, f.low - f.y - 8)); view.draw(g, past.alpha); g.restore();
  }

  /** The number an animator writes into the corner of the sheet, and what is going on. */
  counter(ctx, r, u, near, slow) {
    const { take } = this, loops = take.kind === 'loop' || take.kind === 'gait', tick = loops ? floor(u % take.lap + 1e-6) : min(take.total - 1, round(u)) - take.origin;
    const count = loops ? take.lap : take.lens && !take.guessed && !take.move.untilLand ? take.lens[0] + take.lens[1] + take.lens[2] : take.clip && take.kind === 'once' ? take.clip.frames : take.total, y = r.y + 70, x = this.left(r, y) + 26;
    const step = slow && take.cycle ? stepPoseAt(take.cycle, near.p) : null, name = step?.label ?? partName(near.part), clear = { outline: 2.5, outlineColor: PAPER }; // readable when a weapon swings through
    lettering(ctx, String(tick), x, y, { size: 40, color: C.ink });
    const of = `of ${Number.isInteger(count) ? count : count.toFixed(1)} ticks`, color = step ? SIDES[step.side] : partColor(near.part);
    sprites.draw(ctx, `viewer-count|${of}|${name}|${color}`, x - 16, y + 5, 200, 44, g => {
      text(g, of, 12, 15, { size: 14, font: s => F.body(s, 600), color: '#5B4B7E', ...clear });
      if (name) { text(g, name, 24, 37, { size: 18, color: C.ink, ...clear }); g.fillStyle = color; g.fillRect(7, 26, 11, 11); }
    });
  }

  /** The label in the lower corner: who this is, with what, in which colours. */
  tag(ctx, r) {
    const { title, label } = this, font = s => F.body(s, 600), wide = letterWidth(title.toUpperCase(), 16), h = 27, y = r.y + r.h - h - 7, x = max(this.left(r, y + h), MARGIN) + 14, w = wide + textWidth(font(13), label) + 58;
    sprites.draw(ctx, `viewer-tag|${title}|${label}`, x, y, w, h, g => {
      slab(g, 0, 0, w, h, { fill: C.ink, alpha: 0.92 });
      lettering(g, title, 18, h / 2 + 8, { size: 16, color: C.paper }); text(g, label, wide + 34, h / 2 + 1, { size: 13, font, color: C.mute, baseline: 'middle' });
    });
  }

  /** Arrows and thrown weapons look as they did in the hand. Also throws away all pictures of items. */
  dressItems() { setItemLooks(this.view ? [{ art: this.view.skin.weapons, color: PLAYER_COLORS[0] }] : []); }

  /** The browser has lost everything that was painted: fighters, pencil drawings and marks anew. */
  repaint() {
    for (const v of this.views.values()) v.repaint();
    for (const s of this.stamps) s.key = '';
    this.marks.c.width = 0; this.marks = new Marks(this.scale);
    this.dressItems();
  }

  dispose() { for (const v of this.views.values()) v.dispose(); this.views.clear(); this.view = null; for (const s of this.stamps) s.c.width = 0; this.marks.c.width = 0; setItemLooks([]); }
}
