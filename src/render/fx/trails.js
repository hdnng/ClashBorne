// Everything that is dragged behind something fast: weapon smears, the wind ribbon of a launched fighter, the smoke of a battered one,
// afterimages of a dodge.
//
// A smear is cut from the samples of `view.trail` (src/anim/trail.js: base and tip of the striking part, SUB per tick, newest first). It is made of
// lanes between base and tip. While the weapon swings the lanes touch and read as one solid crescent; once it stops they part into slivers.
import { SUB } from '../../anim/trail.js';
import { ST } from '../../sim/constants.js';
import { BEHIND, FRONT, SPARK } from './particles.js';
import { INK, THEMES, accentOf, playerColor, ramp } from './palette.js';
import { RAD, clamp01, lerp, max, min, rnd, sin } from './pen.js';
import { smoke } from './basics.js';

/**
 * Smear per weapon. in: how far toward the grip it reaches (0 = base of the striking part, 1 = tip, below 0 = beyond it), life: ticks until the tail ends, cuts: slivers it breaks into,
 * edge: ink width, needle: width of the streak that replaces the crescent when the weapon moves along its own length.
 */
const SMEAR = {
  blade: { in: 0.22, life: 8, cuts: 3, edge: 1.8, needle: 9, double: false },
  hammer: { in: -0.55, life: 10, cuts: 2, edge: 3.2, needle: 22, double: false },
  lance: { in: 0.5, life: 7, cuts: 2, edge: 1.6, needle: 13, double: false },
  fists: { in: 0, life: 7, cuts: 2, edge: 1.8, needle: 13, double: true },
  bow: { in: 0.4, life: 7, cuts: 3, edge: 1.5, needle: 8, double: false },
  scythe: { in: 0.08, life: 10, cuts: 3, edge: 2, needle: 12, double: false },
  unarmed: { in: 0, life: 6, cuts: 2, edge: 1.4, needle: 11, double: true },
};

/** Launch ribbon: ticks of history, the speed where it starts, and the speed of full width. */
const RIBBON = 18, RIBBON_FROM = 8, RIBBON_FULL = 30;
const MID = 62;
/** A smear belongs to the strike. This many ticks before and after the active phase still count as part of it. */
const STRIKE = 2;
/** Afterimages per dodge, the ticks between them, and how long each one stays. */
const GHOSTS = 4, GHOST_EVERY = 3, GHOST_LIFE = 13;

/** Inner edge of a lane at u = 0 (weapon) .. 1 (tail): it runs into the outer edge. `open` sharpens the front end as well. */
const taper = (u, f0, f1, bend, open) => f0 + (f1 - f0) * min(1, Math.pow(u, bend) + open * max(0, 1 - u * 3.5));

export class Trails {
  constructor(fx) {
    this.fx = fx;
    this.tracks = Array.from({ length: 8 }, () => ({
      f: null, view: null,
      // ring of positions of the launched body: x, y, width
      x: new Float32Array(RIBBON), y: new Float32Array(RIBBON), w: new Float32Array(RIBBON), head: 0, n: 0, seed: 1,
      // afterimages of the running dodge: pictures from view.ghost() and their age
      ghosts: [null, null, null, null], ages: new Float32Array(GHOSTS), g: 0,
    }));
    this.count = 0;
    // results of point() and strike()
    this.px = 0.5; this.py = 0.5; this.from = 0; this.to = 0; this.first = 0.5; this.lo = 0.5; this.hi = 0.5;
  }

  clear() { for (const t of this.tracks) { t.n = 0; t.f = null; t.view = null; t.ghosts.fill(null); } this.count = 0; }

  /** Once per simulation tick and fighter. */
  watch(m, f, view) {
    const t = this.tracks[f.id & 7];
    t.f = f; t.view = view;
    this.shadow(t, f, view);
    if (f.id >= this.count) this.count = f.id + 1;
    if (f.hitstop > 0) return;
    const speed = Math.sqrt(f.vx * f.vx + f.vy * f.vy), flying = f.hitstun > 0 && !f.grounded && speed > RIBBON_FROM && f.state !== ST.KO && !f.out;
    if (flying) {
      if (t.n === 0) t.seed = (this.fx.rand() * 1e6) | 0;
      const i = t.head;
      t.x[i] = f.x; t.y[i] = f.y - MID; t.w[i] = min(1, (speed - RIBBON_FROM) / (RIBBON_FULL - RIBBON_FROM));
      t.head = (i + 1) % RIBBON;
      if (t.n < RIBBON) t.n++;
      this.fumes(m, f, speed);
    } else if (t.n > 0) t.n -= min(t.n, 2);   // the tail catches up
  }

  /** A directional dodge leaves pictures of the fighter behind, cut from coloured paper. */
  shadow(t, f, view) {
    for (let i = 0; i < GHOSTS; i++) if (t.ghosts[i] && ++t.ages[i] > GHOST_LIFE) t.ghosts[i] = null;
    if (f.state !== ST.DODGE || f.dodgeKind === 'spot' || !view?.ghost || f.stateT % GHOST_EVERY || f.stateT >= GHOSTS * GHOST_EVERY) return;
    const c = accentOf(f), i = t.g;
    t.ghosts[i] = view.ghost(c[f.dodgeKind === 'chase' ? 1 + (i & 1) : 2]); t.ages[i] = 0;
    t.g = (i + 1) % GHOSTS;
  }

  /** From 100% damage on, a launched fighter smokes; from 150% the smoke glows. */
  fumes(m, f, speed) {
    if (f.damage < 100 || m.tick % 3) return;
    const fx = this.fx, hot = f.damage >= 150;
    const puff = smoke(fx, BEHIND, f.x + fx.range(-18, 18), f.y - MID + fx.range(-22, 22), f.vx * 0.24, f.vy * 0.24 - 0.8, fx.range(9, 24) + min(6, speed * 0.2), fx.range(20, 34), hot ? FUME_HOT : FUME);
    // All of them are eaten from the side the fighter flew to, so the cloud keeps a direction.
    fx.parts.rot[puff] = Math.atan2(f.vy, f.vx) / RAD + fx.range(-45, 45);
    if (hot && fx.rand() < 0.7) {
      const p = fx.parts, i = p.add(FRONT, SPARK, f.x + fx.range(-16, 16), f.y - MID + fx.range(-20, 20), f.vx * 0.35 + fx.range(-3, 3), f.vy * 0.35 + fx.range(-3, 3), fx.range(2.4, 4), fx.range(12, 22), THEMES.fire[fx.rand() < 0.5 ? 1 : 2]);
      p.drag[i] = 0.93; p.grav[i] = 0.1;
    }
  }

  drawBehind(pen, alpha) {
    for (let i = 0; i < this.count; i++) {
      const t = this.tracks[i], f = t.f;
      if (!f) continue;
      for (let j = 0; j < GHOSTS; j++) if (t.ghosts[j]) { t.ghosts[j].draw(pen.ctx, 0.72 * (1 - (t.ages[j] + alpha - 1) / GHOST_LIFE)); pen.paths++; }
      if (t.n > 2) this.ribbon(pen, t, f, alpha);
      this.smears(pen, t, f, alpha, false);
    }
  }

  drawFront(pen, alpha) {
    for (let i = 0; i < this.count; i++) {
      const t = this.tracks[i];
      if (t.f) this.smears(pen, t, t.f, alpha, true);
    }
  }

  // ── Weapon smear ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Both trails of a view: the weapon or the near fist, and the far fist. */
  smears(pen, t, f, alpha, front) {
    const v = t.view;
    if (!v || f.state === ST.KO || f.out) return;
    if (v.trails) for (let i = 0; i < v.trails.length; i++) this.smear(pen, v.trails[i], f, alpha, front);
    else if (v.trail) this.smear(pen, v.trail, f, alpha, front);
  }

  /**
   * Find the unbroken run of samples that belongs to the strike. Winding up and returning to guard are fast too, but a smear there would lie about
   * when the weapon hurts. Sets from, to (sample indices), first (age of the newest one), and the ages lo..hi that may be shown.
   */
  strike(trail, f) {
    const mv = f.move;
    this.lo = 0; this.hi = 99;
    if (mv) {
      const since = mv.phase === 0 ? mv.pt - mv.len[0] : mv.phase === 1 ? mv.pt : mv.len[1] + mv.pt;   // ticks since the active phase began
      this.hi = since + STRIKE;
      if (mv.phase === 2) this.lo = max(0, mv.pt - STRIKE);
    }
    for (let from = 0; from < trail.n - 2;) {
      let to = from;
      while (to + 1 < trail.n && !trail.at(to).gap) to++;
      const first = trail.at(from).age, last = trail.at(to).age;
      if (first > this.hi) return false;
      if (last > this.lo && to - from >= 2) { this.from = from; this.to = to; this.first = first; this.lo = max(this.lo, first); this.hi = min(this.hi, last); return true; }
      from = to + 1;
    }
    return false;
  }

  /** The body goes behind the fighter, the bright leading edge in front, so the weapon seems to burn through both. */
  smear(pen, trail, f, alpha, front) {
    if (trail.n < 3 || !this.strike(trail, f)) return;
    const style = trail.source === 'weapon' ? SMEAR[f.weapon] ?? SMEAR.blade : f.weapon === 'fists' ? SMEAR.fists : SMEAR.unarmed;
    const c = accentOf(f), now = f.hitstop > 0 ? 0 : 1 - alpha;   // age of the moment that is being drawn
    const start = max(this.lo, now), rest = max(0, this.lo - now);
    if (this.hi - start < 0.5) return;
    const along = this.along(trail), part = clamp01(rest / 3.5), fade = 1 - clamp01((rest - 1) / 5), seed = 7 + f.id;
    if (fade <= 0) return;
    pen.put(0, 0);
    if (along > 0.35) { this.needle(pen, trail, start, style, c, along * fade, front); if (along > 0.8) return; }
    const body = 1 - clamp01((along - 0.35) / 0.45), end = min(this.hi, now + style.life), f0 = lerp(0.72, style.in, body);
    if (front) {
      // leading edge: short, white, right at the weapon
      if (rest < 2.5) { pen.begin(); this.lane(pen, trail, start, min(end, start + 2.6 * (1 - part)), 0.84, 1.03, 1.2, part); pen.fill(c[0]); }
      return;
    }
    pen.begin();
    this.lane(pen, trail, start, end, lerp(1, f0, fade), 1.04, 1.5, part);
    pen.edge(style.edge * fade); pen.fill(c[3]);
    const cuts = style.double ? 2 : style.cuts, split = part > 0 || style.double, gap = split ? ((style.double ? 0.34 : 0.16) + 0.5 * part) * 0.5 : 0;
    pen.begin();
    for (let j = 0; j < cuts; j++) {
      const a = lerp(f0, 1, j / cuts), b = lerp(f0, 1, (j + 1) / cuts), l = lerp(0.55, 0.96, (j + 1) / cuts) * (0.86 + 0.2 * rnd(seed, j));
      this.lane(pen, trail, start, lerp(start, end, l * (0.4 + 0.6 * fade)), a + (j > 0 ? (b - a) * gap : 0), b - (j < cuts - 1 ? (b - a) * gap : 0), 1.15, part);
    }
    pen.fill(c[2]);
    pen.begin(); this.lane(pen, trail, start, lerp(start, end, 0.62 * fade), lerp(f0, 1, 0.58), 1, 1.1, part); pen.fill(c[1]);
  }

  /** How much the weapon moves along its own length, 0 = a clean cut, 1 = a pure thrust. Every small step counts by its length, so a wide arc stays a cut. */
  along(trail) {
    let sum = 0, total = 0;
    for (let i = this.from; i < this.to; i += 2) {
      const a = trail.at(i), b = trail.at(i + 1), mx = a.x1 - b.x1, my = a.y1 - b.y1, dx = a.x1 - a.x0, dy = a.y1 - a.y0, l = Math.sqrt(dx * dx + dy * dy) || 1;
      sum += max(0, (mx * dx + my * dy) / l); total += Math.sqrt(mx * mx + my * my);
    }
    return total > 1 ? (sum / total) ** 3 : 0;
  }

  /** Position between base (0) and tip (1) at a given age, into px, py. */
  point(trail, age, u) {
    const g = max(0, (age - this.first) * SUB), i = min(this.to, this.from + Math.floor(g)), k = min(1, g - (i - this.from)), a = trail.at(i), b = trail.at(min(this.to, i + 1));
    const x0 = lerp(a.x0, b.x0, k), y0 = lerp(a.y0, b.y0, k), x1 = lerp(a.x1, b.x1, k), y1 = lerp(a.y1, b.y1, k);
    this.px = x0 + (x1 - x0) * u; this.py = y0 + (y1 - y0) * u;
  }

  /**
   * One lane of the smear between the fractions f0 and f1, from age `from` back to age `to`, where it ends in a point on its outer side.
   * `bend` shapes the taper, `open` > 0 sharpens the front end too, once the weapon has left it.
   */
  lane(pen, trail, from, to, f0, f1, bend, open) {
    const steps = max(2, min(6, Math.ceil((to - from) / 1.5))), d = (to - from) / steps;
    if (to - from < 0.3 || f1 - f0 < 0.02) return;
    this.point(trail, from, f1);
    pen.m(this.px, this.py);
    for (let i = 0; i < steps; i++) {
      this.point(trail, from + d * (i + 0.5), f1); const mx = this.px, my = this.py;
      this.point(trail, from + d * (i + 1), f1);
      pen.via(mx, my, this.px, this.py);
    }
    for (let i = steps; i > 0; i--) {
      this.point(trail, from + d * (i - 0.5), taper((i - 0.5) / steps, f0, f1, bend, open)); const mx = this.px, my = this.py;
      this.point(trail, from + d * (i - 1), taper((i - 1) / steps, f0, f1, bend, open));
      pen.via(mx, my, this.px, this.py);
    }
    pen.z();
  }

  /** A thrust leaves a needle along the path of the tip, with a splinter on either side. */
  needle(pen, trail, start, style, c, gain, front) {
    const end = min(this.hi, start + style.life * 0.9);
    this.point(trail, start, 1); const x1 = this.px, y1 = this.py;
    this.point(trail, end, 0.6); const dx = x1 - this.px, dy = y1 - this.py, l = Math.sqrt(dx * dx + dy * dy);
    if (l < 14) return;
    const deg = Math.atan2(dy, dx) / RAD, w = style.needle * gain, reach = l * 1.35 + 26;
    pen.at(x1 - dx / l * reach, y1 - dy / l * reach, deg);
    if (front) { pen.begin(); pen.shard(reach * 0.4, 0, 0, reach * 0.66, w * 0.4, 0.86); pen.fill(c[0]); pen.put(0, 0); return; }
    pen.begin();
    pen.shard(0, 0, 0, reach * 1.08, w, 0.84); pen.shard(reach * 0.02, -w * 1.9, 0, reach * 0.74, w * 0.44, 0.7); pen.shard(reach * 0.2, w * 1.8, 0, reach * 0.6, w * 0.38, 0.7);
    pen.edge(style.edge * gain); pen.fill(c[2]);
    pen.begin(); pen.shard(reach * 0.14, 0, 0, reach * 0.92, w * 0.66, 0.85); pen.fill(c[1]);
    pen.put(0, 0);
  }

  // ── Launch ribbon ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Three strands of wind: a broad one in the fighter's colour and two thin ones that wind around it. */
  ribbon(pen, t, f, alpha) {
    const c = ramp(playerColor(f, this.fx.m)), x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha - MID, live = f.hitstun > 0 ? 1 : 0.4;
    pen.put(0, 0);
    pen.begin(); this.strand(pen, t, x, y, 23 * live, 0, 1); pen.edge(1.8); pen.fill(c[2]);
    pen.begin(); this.strand(pen, t, x, y, 13 * live, 0, 0.74); pen.fill(c[1]);
    pen.begin(); this.strand(pen, t, x, y, 4.4 * live, 25, 0.92); this.strand(pen, t, x, y, 3.6 * live, -27, 0.8); pen.fill(THEMES.wind[0]);
  }

  /** One tapering strand. width: full width, off: how far it swings to the side, part: share of the history it covers. Every second sample is enough. */
  strand(pen, t, x, y, width, off, part) {
    const n = max(2, Math.floor(t.n * part / 2)), from = t.head - 1 + RIBBON * 2;
    // There and back again: one flank on the way out, the other on the way home.
    for (let pass = 0; pass < 2; pass++) {
      const side = pass ? -1 : 1;
      for (let s = 0; s < n; s++) {
        const i = (pass ? n - 1 - s : s) * 2, j = (from - i) % RIBBON, a = (from - max(0, i - 1)) % RIBBON, b = (from - min(t.n - 1, i + 1)) % RIBBON;
        const cx = i === 0 ? x : t.x[j], cy = i === 0 ? y : t.y[j];
        let dx = (i === 0 ? x : t.x[a]) - t.x[b], dy = (i === 0 ? y : t.y[a]) - t.y[b];
        const l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
        const u = i / (n * 2 - 2), w = width * t.w[j] * max(0, 1 - u) ** 0.8 * (i === 0 ? 0.5 : 1), sway = off * t.w[j] * sin(i * 0.75 + t.seed + t.head * 0.2) * (0.35 + 0.65 * u), o = side * w + sway;
        const px = cx - dy * o, py = cy + dx * o;
        if (!pass && s === 0) pen.m(px, py); else pen.l(px, py);
      }
    }
    pen.z();
  }
}

/** Smoke of a battered fighter: [lit side, body, edge]. */
const FUME = Object.freeze(['#7C6E9C', '#473A6B', INK]), FUME_HOT = Object.freeze(['#FF9A3C', '#4A3566', INK]);
