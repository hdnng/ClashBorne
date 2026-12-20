// The match as a screen of the app: loading, pausing, training panel, debug keys, and handing over to the results.
//
//   app.go('match', { config })     config: see MatchConfig in src/sim/state.js; human slots also carry `device`
//   → app.go('results', { config, result, fighters })     result: match.result plus `ticks`; fighters: final FighterState objects
import { Screen } from '../ui/screen.js';
import { TrainingPanel } from '../ui/trainingPanel.js';
import { SPEEDS } from './training.js';
import { MatchSession } from './session.js';
import { DebugOverlay } from './debugOverlay.js';

const overlay = new DebugOverlay();

export class MatchScreen extends Screen {
  constructor(app) {
    super(app);
    this.partialUi = true; // the HUD repairs its own rectangles; the app does not wipe the canvas every frame
    this.onKey = e => this.debugKey(e);
  }

  async load({ config }) {
    const { app } = this;
    this.session = await MatchSession.create({ config, settings: app.settings, input: app.input }, () => app.breathe());
  }

  enter() {
    this.app.mode('match');
    this.session.start();
    if (this.session.training) this.panel = new TrainingPanel(this.app, this.session.training);
    addEventListener('keydown', this.onKey);
  }

  leave() {
    removeEventListener('keydown', this.onKey);
    overlay.open = false;
    this.panel?.dispose?.();
    this.session.dispose();
    this.app.mode('menu');
  }

  /** After the browser has lost all canvases. */
  repaint() { this.session.repaint(); this.panel?.repaint?.(); }

  update() {
    this.t++;
    this.session.tick();
    this.panel?.update();
    if (overlay.open || overlay.wasOpen) this.app.invalidate();
    overlay.wasOpen = overlay.open;
    if (this.session.over && !this.ended) { this.ended = true; this.finish(); }
  }

  finish() {
    const { match, config } = this.session;
    this.app.go('results', { config, result: { ...match.result, ticks: match.clock }, fighters: match.fighters });
  }

  // ---------------------------------------------------------------------------------------------------------------- drawing

  drawWorld(ctx, alpha) { this.session.drawWorld(ctx, alpha); }

  drawUi(g, alpha) {
    this.session.drawUi(g, alpha);
    this.panel?.draw(g, alpha);
    if (overlay.open) {
      overlay.stats = { ...this.app.stats, sim: this.session.simMs };
      overlay.draw(g);
    }
  }

  // ------------------------------------------------------------------------------------------------------------------ input

  action(a) {
    if (this.panel?.action(a)) return true;
    if (a.type === 'pause') { this.pause(a.device); return true; }
    return false;
  }
  pointer(kind, x, y, d) { this.panel?.pointer?.(kind, x, y, d); }

  /** Tab hidden, window left, gamepad unplugged. */
  suspend(_why, device) { if (this.session && this.app.top === this) this.pause(device); }

  pause(device) {
    if (this.ended) return;
    // Escape belongs to the whole keyboard, so it says nothing about who pressed it. Whoever plays gets to see their own keys.
    const players = this.session.config.slots.filter(slot => slot.control === 'human').map(slot => slot.device);
    if (!players.includes(device)) device = players.find(d => d?.startsWith('kb')) ?? players[0] ?? device;
    const { config } = this.session, again = { ...config, seed: (Math.random() * 2 ** 32) >>> 0 };
    this.app.open('pause', {
      device, rows: this.panel?.rows?.() ?? [], confirmQuit: !this.session.training,
      onRestart: () => this.app.go('match', { config: again }),
      onQuit: () => this.app.go('menu'),
    }, { wipe: false });
  }

  /** F1 belongs to the overlay itself. F2 hitboxes, F3 slow motion, F4 one frame, F5 stays with the browser. */
  debugKey(e) {
    const { session } = this, { settings } = this.app;
    if (this.app.top !== this || e.repeat && e.code !== 'F4') return;
    if (e.code === 'F2') settings.set('showHitboxes', !settings.showHitboxes);
    else if (e.code === 'F3') { session.paused = false; session.speed = SPEEDS[(SPEEDS.indexOf(session.speed) + 1) % SPEEDS.length]; }
    else if (e.code === 'F4') { if (session.paused) session.step(); session.paused = true; }
    else return;
    e.preventDefault();
    if (e.code !== 'F4') this.app.toast(e.code === 'F2' ? `Hitboxes ${settings.showHitboxes ? 'on' : 'off'}` : `Speed ${session.speed * 100}%`);
  }
}
