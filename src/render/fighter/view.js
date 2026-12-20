// FighterView: the animated, drawn fighter. Feed it one AnimInput per tick and draw it as often as you like in between.
//
//   const view = new FighterView({ charId: 'sorrel', color: 0, light: stageView.light });
//   view.update(animInputFromFighter(m, f, input));      exactly once per tick, also during hitstop
//   view.draw(ctx, alpha);                               ctx in world units, alpha 0..1 between the last two ticks
//
// For effects:
//   view.point(name, alpha, out)   world position of a rig point (names: POINT_NAMES in src/anim/rig.js). Returns out
//   view.trail, view.trails        weapon trail samples, see src/anim/trail.js. trails[1] is the second gauntlet
//   view.cues                      CUE events of the last update (footstep, sfx, fx, hitbox_on). Read them before the next update
//   view.ghost(color)              an afterimage: a flat picture of the fighter as it stands now. ghost.draw(ctx, alpha) paints it where it was taken.
//                                  Eight per fighter, the oldest is reused
//   view.drawGhost(ctx, alpha, color)   flat silhouette of the current pose, straight onto ctx
//   view.repaint()                 the browser has lost all pictures (see App): bake them again, everything else stays as it is
//   view.flash                     0..1, white. Set by hits; effects may raise it
//
// For tools:
//   view.show(frame)               a recorded tick of src/anim/take.js instead of a live one
//   view.drawPencil(ctx, alpha, color)  line art in one colour on paper, for onion skins
import { Animator } from '../../anim/animator.js';
import { CH, makePose, mixPose } from '../../anim/channels.js';
import { makeRig, rigPoint, solve } from '../../anim/rig.js';
import { animInputFromFighter, makeAnimInput } from '../../anim/input.js';
import { getCharacter } from '../../data/characters.js';
import { Skin } from './skin.js';
import { canvas } from './bake.js';
import { painter, renewPainter, solid } from './painter.js';
import { hasSkin, skinOf } from './skins.js';

export { animInputFromFighter, makeAnimInput };

const { cos, sin } = Math;
const RAD = Math.PI / 180;
const GHOSTS = 8, GHOST_DETAIL = 1.25, GHOST_W = 300, GHOST_H = 280;

const loadout = charId => (hasSkin(charId) && charId !== 'mannequin' ? getCharacter(charId).weapons : []);

/**
 * Draw several fighters in this order. Same picture as calling draw() on each, but in one pass of the graphics card: use it for matches.
 * @param {CanvasRenderingContext2D} ctx @param {FighterView[]} views @param {number} alpha
 */
export function drawFighters(ctx, views, alpha) {
  const p = painter(); p.hold();
  for (let i = 0; i < views.length; i++) views[i].draw(ctx, alpha);
  p.flush();
}

class Ghost {
  constructor() { this.c = null; this.x = 0.5; this.y = 0.5; }
  /** Paint the afterimage where it was taken. @param {number} a Opacity */
  draw(ctx, a) {
    if (!this.c) return;
    const keep = ctx.globalAlpha; ctx.globalAlpha = keep * a;
    ctx.drawImage(this.c, this.x - GHOST_W / 2, this.y - GHOST_H * 0.72, GHOST_W, GHOST_H);
    ctx.globalAlpha = keep;
  }
}

export class FighterView {
  /**
   * @param {Object} o
   * @param {string} o.charId
   * @param {number} [o.color]      Palette index 0..3
   * @param {number} [o.detail]     Baked pixels per wu. 2 for matches, 3 to 4 for big portraits
   * @param {Object} [o.light]      Stage light { key, ambient, rim }
   * @param {string} [o.accent]     Team colour: a thin ring outside the ink contour
   * @param {string[]} [o.weapons]  Weapons to bake in advance (default: the two of the character)
   * @param {number} [o.seed]       Desynchronises blinking and flutter between fighters
   * @param {boolean} [o.lazy]      Bake each picture on first use instead of all of them now. For menus: a match must not hitch
   */
  constructor({ charId, color = 0, detail = 2, light = null, accent = null, weapons = loadout(charId), seed = 1, lazy = false }) {
    const def = skinOf(charId);
    this.charId = charId;
    /** Pose, clips and physics. No DOM inside. */
    this.anim = new Animator({ charId, chains: Object.values(def.chains ?? {}), seed });
    this.skin = new Skin(def, { color, body: this.anim.body, detail, light, accent });
    if (!lazy) this.skin.warm(weapons);
    this.trails = this.anim.trails; this.trail = this.trails[0]; this.cues = this.anim.cues;
    this.flash = 0; this.invuln = 0; this.tick = 0; this.weapon = 'unarmed'; this.gadget = ''; this.charge = 0; this.damage = 0; this.flinch = -1;
    this.pose = makePose(); this.rig = makeRig(); this.solvedAt = -1;
    this.ghosts = Array.from({ length: GHOSTS }, () => new Ghost()); this.ghostAt = 0;
    const { anim } = this;
    this.lines = Object.fromEntries(this.skin.chainNames.map((n, i) => { const c = anim.chains[i]; return [n, { x: new Float64Array(c.n + 1), y: new Float64Array(c.n + 1), n: c.n, chain: c }]; }));
    /** What the skin sees of this frame. Skins may read every field. */
    this.f = {
      rig: this.rig, body: anim.body, scale: anim.body.scale, sun: { x: 0.5, y: 0.5 }, flip: false, gadget: '',
      face: 'neutral', eyeless: false, blink: 0, eyeX: 0.5, eyeY: 0.5, handN: 'fist', handF: 'fist',
      weapon: 'unarmed', weaponZ: 1, offHand: 0.5, farArm: 0.5, draw: 0.5, stretch: 1.5, glow: 0.5, ghost: false, tick: 0,
      /** -1..1 with every breath, 0..1 charge of a signature, damage in percent: for furnaces, runes and cracks. */
      breath: 0.5, charge: 0.5, damage: 0.5, spot: { x: 0.5, y: 0.5 },
      /** Points of a chain in fighter space: { x: [], y: [], n } */
      chain: n => this.lines[n],
      /** Position of (x, y) in the frame of a bone, or of point x of chain '~name'. Writes into out. */
      place: (at, x, y, out) => this.place(at, x, y, out),
    };
    /** What the painter needs to know about this figure. */
    this.o = { x: 0.5, y: 0.5, face: 1, sx: 1.5, sy: 1.5, pivotY: 0.5, flash: 0.5, ghost: null, pencil: false, atlas: this.skin.atlas };
  }

  get hidden() { return this.anim.hidden; }
  get x() { return this.anim.x; }
  get y() { return this.anim.y; }

  /** Exactly once per tick. @param {import('../../anim/input.js').AnimInput} i */
  update(i) {
    if (this.flinch >= 0 && i.flinch !== this.flinch) this.flash = 1; else this.flash = this.flash > 0.05 ? this.flash * 0.62 : 0;
    this.flinch = i.flinch;
    this.anim.update(i);
    this.weapon = i.weapon; this.gadget = i.gadget; this.invuln = i.invuln; this.charge = i.charging ? i.charge : 0; this.damage = i.damage; this.tick = i.tick; this.solvedAt = -1;
  }

  /**
   * Put a recorded tick on stage (src/anim/take.js). Everything but the events then works as if it had just happened. The view borrows the arrays
   * of the recording, so one that shows takes must not be updated with live input any more.
   */
  show(s) {
    const a = this.anim;
    a.prev = s.prev; a.cur = s.cur; a.px = s.px; a.py = s.py; a.x = s.x; a.y = s.y; a.face = s.face; a.hidden = s.hidden;
    a.shakeX = s.shakeX; a.shakeY = s.shakeY; a.eyeX = s.eyeX; a.eyeY = s.eyeY; a.blink = s.blink; a.breathT = s.breathT;
    for (let i = 0; i < a.chains.length; i++) { const c = a.chains[i], k = s.chains[i]; c.x = k.x; c.y = k.y; c.px = k.px; c.py = k.py; }
    this.weapon = s.weapon; this.gadget = s.gadget; this.invuln = s.invuln; this.charge = s.charge; this.damage = s.damage; this.flash = s.flash; this.tick = s.tick; this.solvedAt = -1;
  }

  /** Bones between the last two ticks. */
  solveAt(alpha) {
    if (this.solvedAt === alpha) return;
    this.solvedAt = alpha;
    mixPose(this.anim.prev, this.anim.cur, alpha, this.pose);
    solve(this.pose.v, this.anim.body, this.weapon, this.rig);
  }

  /** @param {CanvasRenderingContext2D} ctx World units  @param {number} alpha */
  draw(ctx, alpha = 1) {
    if (this.anim.hidden) return;
    const a = this.anim;
    this.paint(ctx, alpha, a.px + (a.x - a.px) * alpha + a.shakeX, a.py + (a.y - a.py) * alpha + a.shakeY, '');
  }

  /** Flat silhouette of the current pose. */
  drawGhost(ctx, alpha, color) {
    const a = this.anim, keep = ctx.globalAlpha;
    ctx.globalAlpha = keep * alpha; this.paint(ctx, 1, a.x, a.y, color); ctx.globalAlpha = keep;
  }

  /** Line art of the pose between two ticks: contours in `color` on cream paper, (dx, dy) beside its place. Without WebGL it is a flat silhouette. */
  drawPencil(ctx, alpha, color, dx = 0, dy = 0) {
    const a = this.anim;
    if (a.hidden) return;
    this.o.pencil = true; this.paint(ctx, alpha, a.px + (a.x - a.px) * alpha + dx, a.py + (a.y - a.py) * alpha + dy, color); this.o.pencil = false;
  }

  /** Take an afterimage. */
  ghost(color) {
    const g = this.ghosts[this.ghostAt]; this.ghostAt = (this.ghostAt + 1) % GHOSTS;
    g.c ??= canvas(GHOST_W * GHOST_DETAIL, GHOST_H * GHOST_DETAIL);
    const ctx = g.c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, g.c.width, g.c.height);
    ctx.scale(GHOST_DETAIL, GHOST_DETAIL);
    g.x = this.anim.x; g.y = this.anim.y;
    if (!this.anim.hidden) this.paint(ctx, 1, GHOST_W / 2, GHOST_H * 0.72, color);
    return g;
  }

  paint(ctx, alpha, x, y, ghost) {
    const { anim, f, rig, pose, o } = this, face = anim.face;
    this.solveAt(alpha);
    const v = pose.v, ax = anim.px + (anim.x - anim.px) * alpha, ay = anim.py + (anim.y - anim.py) * alpha;
    for (const n in this.lines) {
      const l = this.lines[n], c = l.chain, s = c.spec, b = rig.b[s.bone], yaw = s.bone === 'hips' ? rig.hipYaw : rig.yaw;
      for (let i = 0; i <= l.n; i++) {
        l.x[i] = ((c.px[i] + (c.x[i] - c.px[i]) * alpha - ax) * face) / rig.sx;
        l.y[i] = rig.pivotY + (c.py[i] + (c.y[i] - c.py[i]) * alpha - ay - rig.pivotY) / rig.sy;
      }
      // The root follows the bone exactly; the rest of the chain may trail behind.
      const k = f.scale, rx = s.x * k + (s.yaw ? sin(yaw * RAD) * s.yaw * k : 0), ry = s.y * k, co = cos(b.a * RAD), si = sin(b.a * RAD);
      l.x[0] = b.x + co * rx - si * ry; l.y[0] = b.y + si * rx + co * ry;
    }
    f.flip = face < 0; f.sun.x = -0.5219 * face; f.sun.y = -0.8530;
    f.face = pose.face; f.blink = anim.blink; f.eyeX = anim.eyeX; f.eyeY = anim.eyeY; f.eyeless = anim.blink > 0.45 && (pose.face === 'neutral' || pose.face === 'effort');
    f.weapon = this.weapon; f.gadget = this.gadget; f.weaponZ = v[CH.wZ]; f.offHand = v[CH.wO]; f.farArm = v[CH.fZ]; f.draw = v[CH.draw]; f.stretch = v[CH.wS]; f.glow = v[CH.glow]; f.tick = this.tick; f.ghost = !!ghost;
    f.breath = sin(anim.breathT * 0.062); f.charge = this.charge; f.damage = this.damage;
    const armed = this.weapon !== 'unarmed', main = this.weapon === 'bow' ? 'F' : 'N';
    f.handN = pose.handN || (!armed ? 'fist' : main === 'N' || f.offHand > 0.5 ? 'grip' : 'relaxed');
    f.handF = pose.handF || (!armed && !f.gadget ? 'fist' : armed && (main === 'F' || (f.offHand > 0.5 && this.weapon !== 'scythe')) ? 'grip' : 'relaxed');
    o.x = x; o.y = y; o.face = face; o.sx = rig.sx; o.sy = rig.sy; o.pivotY = rig.pivotY; o.ghost = ghost ? solid(ghost) : null;
    // Invulnerable fighters shimmer.
    o.flash = ghost ? 0 : Math.max(this.flash, this.invuln > 0 ? 0.22 + 0.2 * sin((this.tick + alpha) * 0.55) : 0);
    // A painter may ask for a second try: a picture was baked just now, or the graphics context went away.
    for (let i = 0; i < 3; i++) { const p = painter(); p.begin(ctx, o); this.skin.draw(p, f); if (p.end()) break; }
  }

  place(at, x, y, out) {
    if (at[0] === '~') { const l = this.lines[at.slice(1)]; out.x = l.x[x] + y; out.y = l.y[x]; return out; }
    const b = this.rig.b[at], c = cos(b.a * RAD) * this.f.scale, s = sin(b.a * RAD) * this.f.scale;
    out.x = b.x + c * x - s * y; out.y = b.y + s * x + c * y;
    return out;
  }

  /** World position of a rig point between the last two ticks. */
  point(name, alpha, out) {
    const a = this.anim;
    this.solveAt(alpha);
    rigPoint(this.rig, a.body, name, out);
    out.x = a.px + (a.x - a.px) * alpha + out.x * a.face; out.y = a.py + (a.y - a.py) * alpha + out.y;
    return out;
  }

  /**
   * The browser has lost everything that was painted (its GPU process was restarted): paint the baked pictures again and get a new surface if the
   * shared one is dead. Nothing else changes. Afterimages of poses that are over cannot be taken again; they end a few ticks early.
   */
  repaint() { renewPainter(); this.skin.repaint(); this.dropGhosts(); }

  /** Release the baked pixels. Call it when the match ends. */
  dispose() { this.skin.dispose(); this.dropGhosts(); }
  dropGhosts() { for (const g of this.ghosts) if (g.c) { g.c.width = 0; g.c = null; } }
}
