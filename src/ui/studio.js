// Draws a lesson with everything a real match has: stage, animated fighters, items, effects and a moving camera. The match itself is run by
// director.js. Only the stage takes time to paint, so it is made once and shared by all pages.
//
//   const studio = new Studio(settings);      studio.play(lesson)      a lesson runs over and over, with a cut in between
//   new Studio(settings, { stage, detail })    in front of something simpler than a painted stage, and for another size: see tester.js
//   studio.update()                            once per tick
//   studio.draw(ctx, alpha)                    fills 1280×720 units; the caller scales and clips
//   studio.toView(x, y, alpha)                 world to these units
//   studio.held(action)                        0..1: is this button pressed, with a short afterglow so that taps can be seen
//   studio.rows                                0..1 for every row of buttons of the lesson, with the same afterglow
//   studio.cut                                 0..1: how far the curtain between two runs is closed
import { ACTIONS } from '../input/bindings.js';
import { ST } from '../sim/constants.js';
import { EV } from '../sim/events.js';
import { FighterView, animInputFromFighter, drawFighters } from '../render/fighter/view.js';
import { drawItem, drawProjectile, itemInFront, setItemLooks } from '../render/items.js';
import { createStageView } from '../render/stages/index.js';
import { Camera } from '../render/camera.js';
import { Fx } from '../render/fx/index.js';
import { getStage } from '../data/stages/index.js';
import { Director, STAGE } from './director.js';
import { lit } from './lessons.js';
import { C, PLAYER_COLORS } from './theme.js';

const GLOW = 9;                  // ticks a button stays lit after a tap
const REST = 14, CUT = 9;        // ticks of peace at the end of a run, and for closing or opening the curtain
const KO_FREEZE = 7;

/** A camera that looks where the lesson says instead of framing everybody. */
class LessonCamera extends Camera {
  constructor(stage, settings) { super(stage, settings); this.look = () => [0, -150, 1]; }
  aim() { const [x, y, zoom] = this.look(); this.fit(x, y, zoom, this.goal); }
}

export class Studio {
  constructor(settings, { stage = createStageView(STAGE, { quality: settings.quality === 'low' ? 'low' : 'high' }), detail = 2 } = {}) {
    this.stage = stage;
    this.detail = detail;                    // baked pixels of the fighters per world unit
    this.camera = new LessonCamera(getStage(STAGE), settings);
    this.fx = new Fx({ camera: this.camera, light: this.stage.light, settings });
    this.views = new Map();
    this.cast = [];
    this.anim = [{}, {}];
    this.glow = new Float32Array(ACTIONS.length);
    this.rows = [];
    this.acc = 0; this.freeze = 0; this.resting = 0;
    this.cut = 1; this.next = null;          // the curtain, and the lesson that waits behind it
    this.kick = [0, 0];                      // ticks of shaking left for the damage numbers
  }

  get match() { return this.director.match; }

  /** Show a lesson. The first one is there when the curtain opens, later ones come after a cut. */
  play(lesson) { if (this.director) { this.next = lesson; return; } this.begin(lesson); }

  begin(lesson) {
    this.lesson = lesson;
    this.director = new Director(lesson);
    const view = (who, seed) => {
      if (!this.views.has(who.charId)) this.views.set(who.charId, new FighterView({ charId: who.charId, color: who.color ?? 0, detail: this.detail, light: this.stage.light, seed, lazy: true }));
      return this.views.get(who.charId);
    };
    this.cast = [view(lesson.hero, 1), view(lesson.foe, 2)];
    this.restart();
  }

  restart() {
    const { director, camera } = this;
    if (director.match.tick) director.restart();
    this.fx.clear();
    this.glow.fill(0); this.kick.fill(0); this.rows = this.lesson.keys.map(() => 0);
    this.acc = this.freeze = this.resting = 0;
    this.dressItems();
    for (const v of this.cast) v.anim.reset();
    this.tick();                             // the first step of the script puts everybody in place
    for (const v of this.cast) v.anim.reset();
    this.pose();
    camera.look = () => (this.lesson.view ?? middle)(director);
    camera.snap(this.match);
  }

  /** Thrown weapons look like those in the hand. Also throws away all pictures of items. */
  dressItems() { setItemLooks(this.cast.map((v, i) => ({ art: v.skin.weapons, color: PLAYER_COLORS[i] }))); }

  /** The browser has lost all pictures. The stage notices that by itself. */
  repaint() { for (const v of this.views.values()) v.repaint(); this.dressItems(); }

  update() {
    const { director } = this, closing = this.next || (director.done && this.resting > REST);
    for (let i = 0; i < ACTIONS.length; i++) this.glow[i] = director.bits[0] & ACTIONS[i].bit ? GLOW : Math.max(0, this.glow[i] - 1);
    this.lesson.keys.forEach((row, i) => { this.rows[i] = lit(row, director.bits[0]) ? 1 : Math.max(0, this.rows[i] - 1 / GLOW); });
    for (let i = 0; i < 2; i++) if (this.kick[i]) this.kick[i]--;
    if (closing) {
      this.cut = Math.min(1, this.cut + 1 / CUT);
      if (this.cut === 1) { if (this.next) { this.begin(this.next); this.next = null; } else this.restart(); }
    } else this.cut = Math.max(0, this.cut - 1 / CUT);
    if (director.done) this.resting++;
    if (this.freeze > 0) this.freeze--;
    else for (this.acc += director.pace; this.acc >= 1 && !this.freeze; this.acc--) { this.tick(); this.pose(); }
    this.stage.update(this.match);
    this.camera.update(this.match);
    this.fx.update(this.match, this.cast);
  }

  /** One tick of the simulation, with its events. */
  tick() {
    this.director.step();
    const m = this.match;
    for (const ev of m.events) {
      this.fx.handle(ev, m);
      if (ev.type === EV.HIT) this.kick[ev.victim] = 14;
      if (ev.type === EV.KO) this.freeze = KO_FREEZE;
    }
  }

  pose() {
    const m = this.match;
    this.cast.forEach((view, i) => {
      view.update(animInputFromFighter(m, m.fighters[i], this.anim[i]));
      for (const cue of view.cues) this.fx.handle(cue, m);
    });
  }

  held(action) { return this.glow[ACTIONS.findIndex(a => a.id === action)] / GLOW; }
  toView(x, y, alpha, out) { return this.camera.toScreen(x, y, alpha, out); }
  present(i) { const f = this.match.fighters[i]; return !f.out && f.state !== ST.KO; }

  draw(ctx, alpha) {
    const m = this.match, a = this.freeze ? 1 : Math.min(1, this.acc + alpha * this.director.pace), cam = this.camera.view(alpha);
    this.stage.drawBack(ctx, cam, a);
    ctx.save();
    this.camera.apply(ctx, alpha);
    this.stage.drawStage(ctx, cam, a);
    if (this.lesson.zones) this.drawZones(ctx, m.stage.data.blast, m.tick + a);
    for (const it of m.items) if (!itemInFront(it)) drawItem(ctx, it, m.tick, a);
    this.fx.drawBehind(ctx, alpha);
    const order = [1, 0].filter(i => this.present(i)).sort((p, q) => (m.fighters[p].state === ST.ATTACK) - (m.fighters[q].state === ST.ATTACK));
    drawFighters(ctx, order.map(i => this.cast[i]), a);
    for (const it of m.items) if (itemInFront(it)) drawItem(ctx, it, m.tick, a);
    for (const p of m.projectiles) drawProjectile(ctx, p, a);
    this.fx.drawFront(ctx, alpha);
    ctx.restore();
    this.stage.drawFront(ctx, cam, a);
    this.fx.drawScreen(ctx, alpha);
  }

  /** The lines behind which a stock is lost: marching stripes just inside the edge of the world. */
  drawZones(ctx, b, t) {
    const step = 64, shift = (t * 0.6) % step;
    ctx.fillStyle = C.coral;
    ctx.globalAlpha = 0.85;
    for (const x of [b.l, b.r]) for (let y = b.t + shift; y < b.b; y += step) ctx.fillRect(x - 4, y, 8, step * 0.6);
    for (const y of [b.t, b.b]) for (let x = b.l + shift; x < b.r; x += step) ctx.fillRect(x, y - 4, step * 0.6, 8);
    ctx.globalAlpha = 1;
  }

  dispose() {
    this.fx.clear();
    setItemLooks([]);
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    this.stage.dispose();
  }
}

const middle = d => [(d.hero.x + d.foe.x) / 2, -150, 1.25];
