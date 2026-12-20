// One running match together with everything that makes it visible and audible. The simulation knows nothing about this
// file: events flow out of `match.events` into the bus, and the presentation systems subscribe.
//
//   const session = await MatchSession.create({ config, settings, input }, breathe);     heavy steps, one per breath
//   session.start()      music on, first tick is next        session.tick()        once per display tick
//   session.drawWorld(ctx, alpha)   session.drawUi(g, alpha)                           session.dispose()
import { Match } from '../sim/match.js';
import { EV, EventBus } from '../sim/events.js';
import { PHASE, ST } from '../sim/constants.js';
import { FighterView, animInputFromFighter, drawFighters } from '../render/fighter/view.js';
import { createStageView } from '../render/stages/index.js';
import { Camera } from '../render/camera.js';
import { Fx } from '../render/fx/index.js';
import { drawItem, drawProjectile, itemInFront, setItemLooks } from '../render/items.js';
import { Hud, playerColor } from '../ui/hud.js';
import { TEAM_COLORS } from '../ui/theme.js';
import { audio } from '../audio/index.js';
import { makeController } from './controllers.js';
import { drawDebugShapes } from './debugDraw.js';
import { TrainingTools } from './training.js';

// How long the world holds its breath on a KO, in display ticks, and how the final one plays out.
const KO_FREEZE = 7, FINAL_FREEZE = 24, FINAL_SLOW_TICKS = 70, FINAL_SLOW = 0.35;

export class MatchSession {
  /**
   * @param {Object} o
   * @param {Partial<import('../sim/state.js').MatchConfig>} o.config   Human slots also carry `device`
   * @param {Object} o.settings      Live settings object (screen shake, hitbox display, quality ...)
   * @param {{ sample(deviceId: string): number }} o.input
   * @param {() => Promise<void>} [breathe]   Awaited between heavy steps, so that a loading screen can move
   */
  static async create(o, breathe = async () => {}) {
    const s = new MatchSession(o), { config, settings } = s, low = settings.quality === 'low';
    s.stageView = createStageView(config.stageId, { quality: low ? 'low' : 'high' });
    await breathe();
    for (const [i, slot] of config.slots.entries()) {
      s.views.push(new FighterView({
        charId: slot.charId, color: slot.color, detail: low ? 1.5 : 2, light: s.stageView.light, seed: i + 1,
        accent: config.mode === '2v2' ? TEAM_COLORS[slot.team % 2] : null,
      }));
      await breathe();
    }
    s.dressItems();
    s.fx = new Fx({ camera: s.camera, light: s.stageView.light, settings, quality: low ? 'low' : 'high' });
    s.hud = new Hud(config);
    await breathe();
    await audio.preload(config.stageId).catch(() => {}); // a match without sound beats no match
    s.syncViews();
    s.camera.snap(s.match);
    return s;
  }

  constructor({ config, settings, input }) {
    this.match = new Match(config);
    this.config = this.match.config;
    this.settings = settings;
    this.bus = new EventBus();
    this.camera = new Camera(this.match.stage.data, settings);
    this.stageView = null; this.fx = null; this.hud = null;
    this.views = [];
    this.controllers = this.config.slots.map((slot, i) => makeController(slot, i, this.config.seed, input));
    this.inputs = new Array(this.config.slots.length).fill(0);
    this.anim = this.config.slots.map(() => ({}));
    this.order = [];         // fighters in drawing order, rebuilt every frame
    this.training = this.config.mode === 'training' ? new TrainingTools(this) : null;

    this.speed = 1;          // training slow motion
    this.paused = false;     // training frame step
    this.freeze = 0;         // display ticks during which the simulation stands still
    this.slow = 0;           // display ticks of slow motion left
    this.acc = 0;
    this.simMs = 0;

    this.bus.on('*', (ev, m) => { this.fx.handle(ev, m); audio.handle(ev, m); this.hud.handle(ev, m); this.training?.handle(ev, m); });
    this.bus.on(EV.KO, ev => {
      this.freeze = ev.last ? FINAL_FREEZE : KO_FREEZE;
      if (ev.last) this.slow = FINAL_SLOW_TICKS;
    });
  }

  start() {
    audio.music(this.config.stageId);
    audio.ambience(this.config.stageId);
  }

  get over() { return this.match.phase === PHASE.OVER; }

  /** One display tick (60 Hz). Runs zero or more simulation ticks depending on freeze and slow motion. */
  tick() {
    if (this.paused) return;
    if (this.freeze > 0) {
      this.freeze--;
      this.updatePresentation();
      return;
    }
    this.acc += this.pace;
    if (this.slow > 0) this.slow--;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.step();
      if (this.freeze > 0) { this.acc = 0; break; }
    }
  }

  /** Simulation ticks per display tick. */
  get pace() { return this.slow > 0 ? FINAL_SLOW : this.speed; }

  /** Exactly one simulation tick with its presentation. */
  step() {
    const m = this.match, t0 = performance.now();
    for (let i = 0; i < this.controllers.length; i++) this.inputs[i] = this.controllers[i].think(m);
    m.step(this.inputs);
    this.simMs += (performance.now() - t0 - this.simMs) * 0.05;
    for (const ev of m.events) this.bus.emit(ev, m);
    this.training?.update(m);
    this.syncViews();
    this.updatePresentation();
  }

  syncViews() {
    const m = this.match;
    for (let i = 0; i < this.views.length; i++) {
      const view = this.views[i];
      view.update(animInputFromFighter(m, m.fighters[i], this.anim[i]));
      for (const cue of view.cues) this.bus.emit(cue, m);
    }
  }

  updatePresentation() {
    const m = this.match;
    this.stageView.update(m);
    this.camera.update(m);
    this.fx.update(m, this.views);
    this.hud.update(m);
  }

  /** Interpolation factor between the last two simulation ticks, given the display's own factor. */
  simAlpha(alpha) {
    return this.freeze > 0 || this.paused ? 1 : Math.min(1, this.acc + alpha * this.pace);
  }

  /** @param {CanvasRenderingContext2D} ctx in 1280×720 logical units */
  drawWorld(ctx, alpha) {
    const m = this.match, a = this.simAlpha(alpha);
    const p = this.freeze > 0 ? alpha : a; // camera and effects keep moving while the fighters stand still
    const cam = this.camera.view(p);
    audio.listen(cam);
    this.stageView.drawBack(ctx, cam, a);
    ctx.save();
    this.camera.apply(ctx, p);
    this.stageView.drawStage(ctx, cam, a);
    for (const it of m.items) if (!itemInFront(it)) drawItem(ctx, it, m.tick, a);
    this.fx.drawBehind(ctx, p);
    drawFighters(ctx, this.inDrawingOrder(), a);
    for (const it of m.items) if (itemInFront(it)) drawItem(ctx, it, m.tick, a);
    for (const pr of m.projectiles) drawProjectile(ctx, pr, a);
    this.fx.drawFront(ctx, p);
    if (this.settings.showHitboxes) drawDebugShapes(ctx, m, a);
    ctx.restore();
    this.stageView.drawFront(ctx, cam, a);
    this.fx.drawScreen(ctx, p);
  }

  /** Whoever is attacking is drawn last: a weapon must never hide behind its target. */
  inDrawingOrder() {
    const { order, views } = this, { fighters } = this.match;
    order.length = 0;
    for (const attacking of [false, true]) {
      for (const f of fighters) if (!f.out && f.state !== ST.KO && (f.state === ST.ATTACK) === attacking) order.push(views[f.id]);
    }
    return order;
  }

  /** @param {CanvasRenderingContext2D} g UI context in 1280×720 logical units */
  drawUi(g, alpha) {
    this.hud.draw(g, this.match, { camera: this.camera, views: this.views, alpha: this.simAlpha(alpha) });
  }

  /** Thrown weapons keep their owner's design, and gadgets show whose they are. Also throws away all pictures of items. */
  dressItems() { setItemLooks(this.views.map((v, i) => ({ art: v.skin.weapons, color: playerColor(this.config, i) }))); }

  /** The browser has lost all canvases (GPU process restarted): paint everything again that is kept as a picture. The stage does it by itself. */
  repaint() {
    for (const v of this.views) v.repaint?.();
    this.dressItems();
    this.hud?.repaint?.();
  }

  /** Release baked art and sound. The session is unusable afterwards. */
  dispose() {
    this.bus.clear();
    this.fx?.clear();
    setItemLooks([]);
    for (const v of this.views) v.dispose();
    this.stageView?.dispose();
    audio.ambience(null);
  }
}
