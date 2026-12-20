// What a bot knows. It feels its own body at once, but everything else it sees late: every tick goes into a short memory, and decisions look
// at the picture from `delay` ticks ago, carried forward the way a person would do it: whoever runs goes on running, whoever falls goes on
// falling, and whoever has started a swing will finish it. Nobody's buttons are ever looked at.
//
// One thing is known without delay: the effect of the bot's own blows. It knows where they send people, so after a hit it imagines the
// flight at once and corrects the picture when its eyes catch up.
import { IN, ST } from '../sim/constants.js';
import { datan2, len } from '../sim/fixed.js';
import { EV } from '../sim/events.js';
import { T } from '../data/tuning.js';
import { Body, launch, travel } from './body.js';

const MEMORY = 48;
const HANDFUL = 16;                                  // items and arrows that fit into one picture

/** A fighter as it looked at one moment: the visible part of FighterState under the same names, so that Body.load() takes it. */
class Glimpse {
  constructor() {
    this.charId = ''; this.team = 0; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.face = 1;
    this.state = ST.IDLE; this.stateT = 0; this.lag = 0; this.grounded = false; this.ground = -1; this.wall = 0; this.respawnT = 0;
    this.airJumps = 0; this.recoveryUsed = false; this.airDodgeUsed = false; this.dodgeCd = 0; this.chaseT = 0; this.wallJumps = 0;
    this.fastFall = false; this.wallLock = 0; this.coyote = 0; this.dropFrom = -1; this.dropT = 0; this.holdT = 0;
    this.dodgeKind = ''; this.dodgeDx = 0; this.dodgeDy = 0; this.invuln = 0; this.hitstop = 0; this.hitstun = 0; this.diUsed = 0;
    this.damage = 0; this.stocks = 0; this.out = false; this.weapon = ''; this.gadget = '';
    this.swing = { id: '', phase: 0, pt: 0, len: [0, 0, 0], nextKey: 0, hanging: false, charging: false, charge: 0, connected: false, started: 0 };
    this.move = null;
  }

  take(f) {
    this.charId = f.charId; this.team = f.team; this.x = f.x; this.y = f.y; this.vx = f.vx; this.vy = f.vy; this.face = f.face;
    this.state = f.state; this.stateT = f.stateT; this.lag = f.lag; this.grounded = f.grounded; this.ground = f.ground; this.wall = f.wall;
    this.respawnT = f.respawnT; this.airJumps = f.airJumps; this.recoveryUsed = f.recoveryUsed; this.airDodgeUsed = f.airDodgeUsed;
    this.dodgeCd = f.dodgeCd; this.chaseT = f.chaseT; this.wallJumps = f.wallJumps;
    this.fastFall = f.fastFall; this.wallLock = f.wallLock; this.coyote = f.coyote; this.dropFrom = f.dropFrom; this.dropT = f.dropT; this.holdT = f.holdT;
    this.dodgeKind = f.dodgeKind; this.dodgeDx = f.dodgeDx; this.dodgeDy = f.dodgeDy; this.invuln = f.invuln;
    this.hitstop = f.hitstop; this.hitstun = f.hitstun; this.diUsed = f.diUsed;
    this.damage = f.damage; this.stocks = f.stocks; this.out = f.out; this.weapon = f.weapon; this.gadget = f.gadget;
    const mv = f.move, s = this.swing;
    this.move = mv ? s : null;
    if (!mv) return;
    s.id = mv.id; s.phase = mv.phase; s.pt = mv.pt; s.len[0] = mv.len[0]; s.len[1] = mv.len[1]; s.len[2] = mv.len[2];
    s.nextKey = mv.nextKey; s.hanging = mv.hanging; s.charging = mv.charging; s.charge = mv.charge; s.connected = mv.connected; s.started = mv.started;
  }
}

/** Something that lies around or flies: item or arrow. `r`, `grav`, `hit`, `moveId` and `len` belong to arrows. */
class Thing {
  constructor() {
    this.uid = 0; this.kind = ''; this.what = ''; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.state = ''; this.t = 0; this.life = 0;
    this.owner = -1; this.team = -1; this.ground = -1; this.stuckTo = -1; this.bounces = 0;
    this.r = 0; this.grav = 0; this.len = 0; this.hit = null; this.moveId = ''; this.spent = false;
  }

  take(p) {
    this.uid = p.uid; this.kind = p.kind; this.what = p.what ?? ''; this.x = p.x; this.y = p.y; this.vx = p.vx; this.vy = p.vy; this.state = p.state ?? '';
    this.t = p.t; this.life = p.life; this.owner = p.owner; this.team = p.team; this.ground = p.ground ?? -1; this.stuckTo = p.stuckTo ?? -1;
    this.bounces = p.bounces ?? 0; this.r = p.r ?? 0; this.grav = p.grav ?? 0; this.len = p.len ?? 0; this.hit = p.hit ?? null;
    this.moveId = p.moveId ?? ''; this.spent = p.stuck ?? false;
  }
}

class Picture {
  constructor(fighters) {
    this.tick = -1;
    this.fighters = Array.from({ length: fighters }, () => new Glimpse());
    this.items = Array.from({ length: HANDFUL }, () => new Thing()); this.itemCount = 0;
    this.arrows = Array.from({ length: HANDFUL }, () => new Thing()); this.arrowCount = 0;
  }

  take(m, self) {
    this.tick = m.tick;
    for (let i = 0; i < this.fighters.length; i++) if (i !== self) this.fighters[i].take(m.fighters[i]);
    this.itemCount = fill(this.items, m.items);
    this.arrowCount = fill(this.arrows, m.projectiles);
  }
}
function fill(pool, list) {
  const n = Math.min(pool.length, list.length);
  for (let i = 0; i < n; i++) pool[i].take(list[i]);
  return n;
}

/** Dodge habits: how often somebody dodged on the spot, toward the bot, away from it, or up, when the bot was close. Old news fades. */
const HABITS = Object.freeze(['spot', 'in', 'away', 'up']);
const FADE = 0.9;

/** Another fighter, as the bot believes it to be right now. */
export class Other {
  constructor(id) {
    this.id = id;
    this.seen = null;              // the glimpse the belief is based on
    this.now = new Body();         // where it should be by now
    this.lean = 0;                 // where its stick seems to point
    this.there = false;            // in the arena: not out, not waiting for the respawn
    this.blow = new Body();        // the bot's own hit, imagined
    this.blowAt = -1;              // tick of that hit, -1: none that the eyes have not caught up with
    this.blowKb = 0;
    this.habits = { spot: 0.6, in: 0.5, away: 0.8, up: 0.3 };
    this.wary = 1.2;               // times it was under pressure and did not dodge, on the same scale
    this.dodging = false; this.pressed = 0;
  }

  /** Share of the moments under pressure in which this one dodges, 0..1. */
  get dodgy() { const h = this.habits, n = h.spot + h.in + h.away + h.up; return n / (n + this.wary); }
}

export class Senses {
  /** @param {number} self  Own fighter index  @param {{ foresight: number, knowsBlows: boolean }} skill */
  constructor(self, skill) {
    this.self = self;
    this.skill = skill;
    this.pictures = null;                            // the memory, a ring of the last ticks
    this.others = [];
    this.items = []; this.arrows = [];               // things from the picture that is looked at, carried forward to now
    this.itemViews = []; this.arrowViews = [];
    this.delay = 0;                                  // age of that picture in ticks
  }

  /** Take in this tick and bring all beliefs up to date. */
  update(m, world, me, delay) {
    if (!this.pictures) {
      this.pictures = Array.from({ length: MEMORY }, () => new Picture(m.fighters.length));
      this.others = m.fighters.filter(f => f.id !== this.self).map(f => new Other(f.id));
      this.itemViews = Array.from({ length: HANDFUL }, () => new Thing());
      this.arrowViews = Array.from({ length: HANDFUL }, () => new Thing());
    }
    this.pictures[m.tick % MEMORY].take(m, this.self);

    const late = Math.min(delay, MEMORY - 2), old = this.pictures[Math.max(m.tick - late, 1) % MEMORY];
    const p = old.tick >= 0 && old.tick <= m.tick ? old : this.pictures[m.tick % MEMORY], before = this.pictures[(p.tick + MEMORY - 1) % MEMORY];
    this.delay = m.tick - p.tick;
    for (const other of this.others) this.believe(other, p, before.tick === p.tick - 1 ? before : null, world, me, m);
    this.carry(p);
  }

  believe(other, p, before, world, me, m) {
    const g = p.fighters[other.id], b = other.now;
    other.seen = g;
    other.there = !g.out && g.state !== ST.KO;
    if (!other.there) { other.blowAt = -1; return; }
    other.lean = leaning(g, before?.fighters[other.id]);
    this.study(other, g, me, m.tick);

    if (other.blowAt >= 0 && p.tick <= other.blowAt) { // the eyes have not seen the hit yet
      travel(other.blow, world, 0, 1, 0);
      b.copy(other.blow);
      return;
    }
    other.blowAt = -1;
    b.load(g);
    if (g.move?.charging) b.hold = T.combat.chargeTicks; // nobody knows when it will let go
    const ticks = Math.round(this.delay * this.skill.foresight);
    if (ticks > 0) travel(b, world, 1 - ticks, ticks, other.lean);
  }

  /** Remember what people do when the bot gets close. */
  study(other, g, me, tick) {
    const dodging = g.state === ST.DODGE, dx = me.x - g.x, close = Math.abs(dx) < 260 && Math.abs(me.y - g.y) < 220;
    if (dodging && !other.dodging && close) {
      const { habits } = other, away = g.dodgeDx === 0 ? 0 : g.dodgeDx * dx > 0 ? 1 : -1;
      for (const h of HABITS) habits[h] *= FADE;
      other.wary *= FADE;
      habits[g.dodgeKind === 'spot' ? 'spot' : away > 0 ? 'in' : away < 0 ? 'away' : 'up']++;
      other.pressed = 0;
    } else if (close && !dodging && g.hitstun <= 0 && ++other.pressed > 40) { other.pressed = 0; other.wary = other.wary * FADE + 1; }
    other.dodging = dodging;
  }

  /** Items and arrows where they should be by now. */
  carry(p) {
    const { items, arrows, delay } = this;
    items.length = p.itemCount; arrows.length = 0;
    for (let i = 0; i < p.itemCount; i++) {
      const it = items[i] = this.itemViews[i];
      it.take(p.items[i]);
      if (it.state === 'fly' || it.state === 'fall') forward(it, delay);
      it.t += delay;
      if (it.what === 'bomb' && it.state === 'stuck') it.life -= delay;
    }
    for (let i = 0; i < p.arrowCount; i++) {
      if (p.arrows[i].spent) continue;
      const a = this.arrowViews[arrows.length];
      a.take(p.arrows[i]);
      for (let t = 0; t < delay; t++) { a.vy += a.grav * T.move.gravity; a.x += a.vx; a.y += a.vy; }
      a.life -= a.t + delay;                          // ticks of flight left
      if (a.life > 0) arrows.push(a);
    }
  }

  /** The bot has just hit somebody, with a swing, an arrow or something it threw: imagine what the blow does. */
  feelHits(m) {
    if (!this.skill.knowsBlows) return;
    for (const ev of m.events) {
      if (ev.type !== EV.HIT || ev.attacker !== this.self) continue;
      const other = this.others.find(o => o.id === ev.victim);
      if (!other?.there || (other.blowAt >= 0 && other.blow.hitstop > 0 && other.blowKb > ev.kb)) continue; // of two blows at once, the harder one counts
      other.blow.copy(other.now);
      launch(other.blow, ev.kb, ev.angle, ev.hitstop, ev.hitstun);
      other.blowAt = m.tick; other.blowKb = ev.kb;
      other.now.copy(other.blow);
    }
  }
}

/** Absolute launch angle of a hit on a body, for all three modes. */
export function angleOf(hit, from, b) {
  if (hit.mode === 'radial' || hit.mode === 'pull') {
    const dx = b.x - from.x, dy = b.y - from.y;
    if (len(dx, dy) < 1) return -90;
    return hit.mode === 'pull' ? datan2(-dy, -dx) : datan2(dy - 50, dx); // shockwaves run along the floor, so they push the chest up as well
  }
  return from.face > 0 ? hit.angle : 180 - hit.angle;
}

/** Which way somebody steers, judged by how the speed changes. */
function leaning(g, before) {
  if (g.grounded) return g.state === ST.RUN || g.state === ST.WALK || g.state === ST.DASH ? g.face : 0;
  if (g.state === ST.WALL) return g.wall;
  const dv = before ? g.vx - before.vx : 0;
  if (Math.abs(dv) > 0.3 && Math.abs(dv) < 1) return dv > 0 ? 1 : -1;
  return Math.abs(g.vx) > 6.5 ? (g.vx > 0 ? 1 : -1) : 0;
}

/** Let a thrown or falling item go on for some ticks, floors aside. */
function forward(it, ticks) {
  const t = T.items;
  for (let i = 0; i < ticks; i++) {
    if (it.state === 'fly') it.vy += it.kind === 'weapon' ? (it.t + i > t.throwGravityAfter ? t.throwGravity : 0) : t.gadgetGravity;
    else if (it.what !== 'echo' && it.kind === 'weapon') it.vy = Math.min(it.vy + t.dropGravity, t.dropMax);
    it.x += it.vx; it.y += it.vy;
  }
}

/** Where the stick of the bot's own fighter was on the last tick. */
export const stickOf = f => ((f.input & IN.RIGHT) !== 0 ? 1 : 0) - ((f.input & IN.LEFT) !== 0 ? 1 : 0);
