// The shell around everything visible: two stacked canvases, one clock, a stack of screens, transitions, toasts.
//
// Both canvases speak 1280×720 logical units. `#world` is opaque and adapts its resolution; `#ui` is transparent, always
// native, and is redrawn only after `app.invalidate()`.
//
//   app.register({ title: TitleScreen, ... })      classes; a fresh instance is made every time a screen opens
//   app.open(name, params, { wipe })               on top of the current screen; `back` returns
//   app.go(name, params, { wipe })                 instead of everything that is open
//   app.back(result, { wipe })                     close the top screen; the one below gets resume(result)
//   app.toast(text, kind) · app.play(soundId) · app.ask({ title, text, options }) · app.shake(px)
//   app.mode('match' | 'menu')                     who gets the keys; a match also hides the cursor
//   app.holdAudio('pause', true)                   the world falls silent, interface sounds stay
//   await app.breathe()                            inside load(): let the loader animate between two heavy steps
//   app.repaint()                                  paint every kept picture again. Happens by itself after the browser lost them
import { createLoop } from '../core/loop.js';
import { Backdrop } from './backdrop.js';
import { Resolution } from './resolution.js';
import { Wipe } from './wipe.js';
import { slab, sprites, text, textWidth } from './draw.js';
import { C, F, Spring, makeCanvas, watchCanvases } from './theme.js';
import { renewPainter } from '../render/fighter/painter.js';

export const W = 1280, H = 720;
/** Above 2560×1440 the browser scales the interface up. Hardly visible at that density, and far cheaper at 4K. */
const MAX_UI_SCALE = 2;
/** Frames between the return of the canvases and painting them again. They come back one by one, within a few milliseconds. */
const SETTLE = 2;
const TOAST_TICKS = 150;
const TOAST_COLORS = { info: C.sky, good: C.teal, warn: C.gold, bad: C.coral };

export class App {
  /**
   * @param {Object} o
   * @param {HTMLCanvasElement} o.world @param {HTMLCanvasElement} o.ui
   * @param {import('../input/index.js').Input} o.input
   * @param {import('./settings.js').Settings} o.settings
   * @param {Object} o.audio  the audio engine of PLAN section 7
   */
  constructor({ world, ui, input, settings, audio }) {
    this.worldCanvas = world;
    this.uiCanvas = ui;
    this.ctx = world.getContext('2d', { alpha: false });
    this.g = ui.getContext('2d');
    this.input = input;
    this.settings = settings;
    this.audio = audio;

    this.classes = {};
    this.stack = [];
    this.wipe = new Wipe();
    this.backdrop = new Backdrop();
    this.resolution = new Resolution();
    this.toasts = [];
    this.clock = 0;                     // ticks since boot, for idle motion
    this.stats = { fps: 0, tick: 0, draw: 0, scale: 1 };
    this.mouse = { x: -1, y: -1 };
    this.events = [];                   // mouse events waiting for the next tick
    this.waiting = [];                  // resolvers of breathe()
    this.silence = new Set();           // reasons why the world is silent, see holdAudio()
    this.uiDirty = this.worldDirty = true;
    this.jolt = 0;
    this.blind = false;                 // the visible canvases are gone, nothing can be shown
    this.returning = 0;                 // frames until everything is painted again, 0 = all is well
    this.repaints = 0;
    this.uiEpoch = 0;                   // grows whenever the UI canvas was wiped; see drawUi of the HUD
    this.scale = 0;                     // device pixels per logical unit on the UI canvas
    this.loop = createLoop({ tick: () => this.tick(), draw: a => this.draw(a), onFps: (fps, cost) => this.measure(fps, cost) });
    this.listen();
    this.watch();
    this.applySettings();
  }

  // ---- screens -----------------------------------------------------------------------------------------------------

  register(classes) { Object.assign(this.classes, classes); return this; }
  get top() { return this.stack.at(-1) ?? null; }

  open(name, params = {}, { wipe = true } = {}) { return this.change(1, wipe, () => [...this.stack, this.create(name, params)]); }
  go(name, params = {}, { wipe = true } = {}) { return this.change(1, wipe, () => [this.create(name, params)]); }
  back(result, { wipe = !this.top?.overlay } = {}) {
    if (this.stack.length < 2) return false;
    return this.change(-1, wipe, () => this.stack.slice(0, -1), result);
  }

  create(name, params) {
    const Type = this.classes[name];
    if (!Type) throw new Error(`Unknown screen: ${name}`);
    const screen = new Type(this);
    screen.name = name;
    screen.params = params;
    if (params.overlay) { screen.overlay = true; screen.sky = ''; } // any screen can also open on top of a match
    return screen;
  }

  /** Every change of the stack passes through here. Ignored while another one is still closing the curtain. */
  change(dir, wipe, next, result) {
    if (this.wipe.blocks || this.loading) return false;
    if (wipe) this.wipe.start(dir, () => this.swap(next(), result)); else this.swap(next(), result);
    this.invalidate();
    return true;
  }

  swap(stack, result) {
    const was = this.stack, top = stack.at(-1), fresh = !was.includes(top), { repaints } = this;
    for (const s of [...was].reverse()) if (!stack.includes(s)) s.leave();
    const enter = () => {
      this.loading = false;
      this.wipe.hold = false;
      this.stack = stack;
      this.resolution.settle();
      if (top.sky) this.backdrop.go(top.sky, !was.some(s => s.sky));
      if (fresh) top.enter(top.params); else top.resume(result);
      if (this.repaints !== repaints) top.repaint(); // the pictures were lost while it was loading, and nobody could tell it
      this.worldDirty = true;
      this.invalidate();
    };
    const job = fresh && top.load ? top.load(top.params) : null;
    if (!job) { enter(); return; }
    this.loading = true;
    this.wipe.hold = true;
    this.stack = stack.slice(0, -1).filter(s => was.includes(s));
    job.then(enter, err => {
      // A screen that cannot load must not leave the player in front of a closed curtain.
      console.error(err);
      this.loading = false;
      this.wipe.hold = false;
      this.toast('That could not be loaded.', 'bad');
      if (!this.stack.length) this.swap([this.create('menu', {})]);
    });
  }

  /** The stack from the lowest visible screen upward. */
  get visible() {
    let i = this.stack.length - 1;
    while (i > 0 && this.stack[i].overlay) i--;
    return this.stack.slice(Math.max(0, i));
  }

  /** Small question on top of everything. Resolves to the value of the chosen option, or undefined for "back". */
  ask(params) { return new Promise(done => { if (!this.open('dialog', { ...params, done }, { wipe: false })) done(undefined); }); }

  toast(message, kind = 'info') {
    const same = this.toasts.find(t => t.message === message);
    if (same) { same.t = Math.min(same.t, 12); return; }
    this.toasts.push({ message, kind, t: 0, y: new Spring(this.toasts.length, 0.3, 0.6) });
    if (this.toasts.length > 3) this.toasts.shift();
    this.invalidate();
  }

  play(id, opts) { this.audio.play(id, opts); }
  invalidate() { this.uiDirty = true; }

  /** Jolt the whole picture, in logical pixels. Obeys the screen shake setting. For menus; a match has its own camera. */
  shake(power) { this.jolt = Math.max(this.jolt, power * this.settings.shake); }

  /** Offset of the current jolt: alternating, decaying, mostly along the diagonal everything here leans on. */
  joltAt(alpha) {
    const p = this.jolt * 0.84 ** alpha, a = (this.clock + alpha) * 2.4;
    return p < 0.3 ? null : [Math.cos(a) * p, Math.sin(a * 1.31) * p * 0.7];
  }

  mode(mode) { this.input.setMode(mode); this.showCursor(); }

  /** Silence the world for a named reason, for example 'pause'. It comes back when the last reason is gone. */
  holdAudio(reason, on) {
    const before = this.silence.size;
    if (on) this.silence.add(reason); else this.silence.delete(reason);
    if (!before && this.silence.size) this.audio.pause(); else if (before && !this.silence.size) this.audio.resume();
  }

  breathe() { return new Promise(done => this.waiting.push(done)); }

  // ---- clock -------------------------------------------------------------------------------------------------------

  start() { this.fit(); this.loop.start(); return this; }

  tick() {
    this.clock++;
    const top = this.top, actions = this.input.menu();
    if (top && !this.wipe.blocks) {
      for (const a of actions) { if (this.top !== top || this.wipe.blocks) break; top.action(a); }
      for (const e of this.events) { if (this.top !== top || this.wipe.blocks) break; top.pointer(e.kind, e.x, e.y, e.d); }
    }
    this.events.length = 0;
    this.showCursor();
    this.top?.update();
    if (this.top?.overlay && this.visible[0].sky) this.backdrop.update(); // a match freezes below a menu, the sky does not
    if (this.wipe.active) { this.wipe.update(); this.invalidate(); }
    if (this.jolt) { this.jolt = this.jolt < 0.3 ? 0 : this.jolt * 0.84; this.invalidate(); }
    if (this.toasts.length) {
      for (const t of this.toasts) { t.t++; t.y.target = this.toasts.indexOf(t); t.y.update(); }
      this.toasts = this.toasts.filter(t => t.t < TOAST_TICKS);
      this.invalidate();
    }
  }

  draw(alpha) {
    if (this.returning && !this.ctx.isContextLost?.() && !this.g.isContextLost?.() && --this.returning === 0) this.repaint();
    this.fit();
    const visible = this.visible, base = visible[0], g = this.g, jolt = this.jolt ? this.joltAt(alpha) : null;
    if (base && (visible.length === 1 || base.sky || this.worldDirty)) {
      const k = this.worldCanvas.width / W;
      this.ctx.setTransform(k, 0, 0, this.worldCanvas.height / H, 0, 0);
      if (jolt && !base.partialUi) { // enlarge a little, so that no edge shows
        const z = 1 + Math.max(Math.abs(jolt[0]) / W, Math.abs(jolt[1]) / H) * 2;
        this.ctx.transform(z, 0, 0, z, W / 2 * (1 - z) + jolt[0], H / 2 * (1 - z) + jolt[1]);
      }
      base.drawWorld(this.ctx, alpha);
      this.worldDirty = false;
    } else if (!base && this.worldDirty) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.fillStyle = C.ink;
      this.ctx.fillRect(0, 0, this.worldCanvas.width, this.worldCanvas.height);
      this.worldDirty = false;
    }

    // A screen with `partialUi` (the match) repairs its own rectangles, unless something else covered the canvas.
    const own = visible.length === 1 && base.partialUi && !this.uiDirty;
    if (own) base.drawUi(g, alpha);
    else if (this.uiDirty) {
      this.uiDirty = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.uiCanvas.width, this.uiCanvas.height);
      g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      g.epoch = ++this.uiEpoch;
      for (const s of visible) { g.save(); if (jolt) g.translate(jolt[0] * 1.4, jolt[1] * 1.4); s.drawUi(g, alpha); g.restore(); }
      this.drawToasts(g, alpha);
      this.wipe.draw(g, alpha);
      if (this.settings.showFps) this.drawFps(g);
      if (this.wipe.active || this.toasts.length) this.uiDirty = true;
    }
    if (this.waiting.length) { const list = this.waiting; this.waiting = []; for (const done of list) done(); }
  }

  measure(fps, cost) {
    Object.assign(this.stats, { fps: Math.round(fps), tick: cost.tick, draw: cost.draw, scale: this.resolution.scale });
    if (this.settings.showFps) this.invalidate();
    // Loading and covered frames say nothing about how fast the game runs.
    if (!this.wipe.active && !this.loading) this.resolution.report(1000 / fps);
  }

  // ---- canvases ----------------------------------------------------------------------------------------------------

  /** Keep both canvases on whole device pixels, 16:9, centred. Cheap when nothing changed. */
  fit() {
    const dpr = window.devicePixelRatio || 1, dw = Math.round(window.innerWidth * dpr), dh = Math.round(window.innerHeight * dpr);
    const k = Math.max(0.1, Math.min(dw / W, dh / H)), pw = Math.round(W * k), ph = Math.round(H * k);
    const us = Math.min(k, MAX_UI_SCALE), uw = Math.round(W * us), uh = Math.round(H * us);
    const ws = this.resolution.scale, ww = Math.round(pw * ws), wh = Math.round(ph * ws);
    if (dw !== this.dw || dh !== this.dh || dpr !== this.dpr) {
      this.dw = dw; this.dh = dh; this.dpr = dpr;
      const style = `left:${Math.floor((dw - pw) / 2) / dpr}px;top:${Math.floor((dh - ph) / 2) / dpr}px;width:${pw / dpr}px;height:${ph / dpr}px`;
      this.worldCanvas.style.cssText = this.uiCanvas.style.cssText = style;
      this.rect = { x: Math.floor((dw - pw) / 2) / dpr, y: Math.floor((dh - ph) / 2) / dpr, k: pw / dpr / W };
    }
    if (this.uiCanvas.width !== uw || this.uiCanvas.height !== uh) {
      this.uiCanvas.width = uw; this.uiCanvas.height = uh;
      this.scale = uw / W;
      sprites.setScale(this.scale);
      this.backdrop.prepare(this.scale);
      for (const s of this.stack) s.resized?.(this.scale);
      this.invalidate();
    }
    if (this.worldCanvas.width !== ww || this.worldCanvas.height !== wh) {
      this.worldCanvas.width = ww; this.worldCanvas.height = wh;
      this.worldDirty = true;
    }
  }

  /**
   * The browser empties every canvas when its GPU process restarts: after a driver update, sometimes after sleep, or when it crashes. The pictures are
   * gone shortly before `contextlost` says so; half a second to some seconds later the canvases return one by one, empty. Canvases of our own report
   * through theme.js, because the visible ones are not affected when it happens before the first frame.
   */
  watch() {
    const returned = () => { this.returning = SETTLE; };
    watchCanvases(returned);
    for (const c of [this.worldCanvas, this.uiCanvas]) {
      c.addEventListener('contextlost', () => { this.blind = true; this.pause(); });
      c.addEventListener('contextrestored', returned);
    }
  }

  /** Time stands still while nobody can see anything. */
  pause() { this.loop.paused = document.hidden || this.blind; }

  /** Paint every kept picture again, without changing anything else. */
  repaint() {
    this.repaints++;
    renewPainter(); // first, because portraits are painted with it
    sprites.repaint();
    this.backdrop.repaint();
    for (const s of this.stack) s.repaint();
    if (this.blind) { // what was pressed in the dark was not meant for what is there now
      this.blind = false;
      this.input.menu();
      this.events.length = 0;
      this.pause();
    }
    this.worldDirty = true;
    this.invalidate();
  }

  toggleFullscreen(on = !document.fullscreenElement) {
    const done = on ? document.documentElement.requestFullscreen?.() : document.fullscreenElement ? document.exitFullscreen() : null;
    // Browsers only allow this directly after a key or a click, not after a gamepad button.
    done?.catch(() => this.toast('Press Alt + Enter for fullscreen.', 'warn'));
  }

  // ---- outside world -------------------------------------------------------------------------------------------------

  listen() {
    const { input, audio } = this;
    input.onPress = () => audio.unlock();
    input.onDevice = (id, on, name) => {
      this.toast(on ? `${name} connected` : `${name} disconnected`, on ? 'good' : 'warn');
      if (!on) this.top?.suspend('pad', id);
      this.top?.deviceChanged?.(id, on);
      this.invalidate();
    };
    addEventListener('keydown', e => {
      if (e.code === 'Enter' && e.altKey && !e.repeat) { e.preventDefault(); this.toggleFullscreen(); }
    });
    addEventListener('resize', () => { this.worldDirty = true; });
    addEventListener('blur', () => this.top?.suspend('blur'));
    document.addEventListener('visibilitychange', () => {
      this.pause();
      if (document.hidden) { this.top?.suspend('hidden'); this.settings.save(); } // the audio engine falls silent by itself
    });
    addEventListener('pagehide', () => this.settings.save());

    const at = e => [(e.clientX - this.rect.x) / this.rect.k, (e.clientY - this.rect.y) / this.rect.k];
    const push = (kind, e, d) => { const [x, y] = at(e); if (this.events.length < 64) this.events.push({ kind, x, y, d }); };
    addEventListener('pointermove', e => {
      const [x, y] = at(e);
      // A bumped table is not a change of device.
      if (input.last.type !== 'mouse' && Math.hypot(x - this.mouse.x, y - this.mouse.y) < 6 && this.mouse.x >= 0) return;
      this.mouse.x = x; this.mouse.y = y;
      this.useMouse();
      const last = this.events.at(-1);
      if (last?.kind === 'move') { last.x = x; last.y = y; } else push('move', e);
    });
    addEventListener('pointerdown', e => { audio.unlock(); this.useMouse(); if (e.button === 0) push('down', e); });
    addEventListener('pointerup', e => { if (e.button === 0) push('up', e); });
    addEventListener('contextmenu', e => { e.preventDefault(); push('menu', e); });
    addEventListener('wheel', e => push('wheel', e, Math.sign(e.deltaY)), { passive: true });
    this.settings.onChange((path, value) => this.applySettings(path, value));
  }

  useMouse() { if (this.input.last.type !== 'mouse') { this.input.touch('mouse', 'mouse', 'mouse'); this.invalidate(); } }

  showCursor() {
    const { last } = this.input, shown = last.type === 'mouse' && this.input.mode !== 'match';
    if (last.type !== this.lastType) { this.lastType = last.type; this.invalidate(); } // hints change their pictures
    if (shown !== this.cursorShown) { this.cursorShown = shown; document.body.style.cursor = shown ? cursor() : 'none'; }
  }

  applySettings(path = '', _value) {
    const s = this.settings;
    if (!path || path.startsWith('audio.')) for (const [bus, v] of Object.entries(s.audio)) this.audio.setBus(bus, v);
    if (!path || path === 'quality') this.resolution.setQuality(s.quality);
    if (!path || path === 'controls') this.input.setControls(s.controls);
    this.invalidate();
  }

  // ---- things on top of every screen ----------------------------------------------------------------------------------

  drawToasts(g, alpha) {
    for (const t of this.toasts) {
      const inn = Math.min(1, (t.t + alpha) / 10), out = Math.min(1, (TOAST_TICKS - t.t) / 10), slide = (1 - inn) ** 3 + (1 - out) ** 2;
      const w = Math.min(560, textWidth(F.body(18, 600), t.message) + 84), x = W - 30 - w + slide * (w + 60), y = (this.input.mode === 'match' ? 118 : 26) + t.y.at(alpha) * 54;
      slab(g, x - 8, y + 4, w, 44, { fill: TOAST_COLORS[t.kind] });
      slab(g, x, y, w, 44, { fill: C.ink, lit: true });
      text(g, t.message, x + 34, y + 23, { size: 18, font: s => F.body(s, 600), baseline: 'middle', max: w - 62 });
    }
  }

  drawFps(g) {
    const s = this.stats;
    slab(g, 4, 698, 160, 19, { fill: C.ink, alpha: 0.9 });
    text(g, `${s.fps} fps   ${(s.tick + s.draw).toFixed(1)} ms   ${Math.round(s.scale * 100)}%`, 15, 708, { size: 13, font: F.body, baseline: 'middle', max: 138, color: s.fps >= 55 ? C.paper : C.gold });
  }
}

let cursorCss = '';
/** The mouse pointer: a shard of gold, drawn here because the game ships no image files. */
function cursor() {
  if (!cursorCss) {
    const { canvas, g } = makeCanvas(32, 32);
    g.lineJoin = 'round';
    g.beginPath(); g.moveTo(3, 3); g.lineTo(25, 15); g.lineTo(15.5, 17.5); g.lineTo(11, 27); g.closePath();
    g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
    g.fillStyle = C.gold; g.fill();
    g.beginPath(); g.moveTo(3, 3); g.lineTo(15.5, 17.5); g.lineTo(11, 27); g.closePath(); g.fillStyle = C.coral; g.fill();
    cursorCss = `url(${canvas.toDataURL()}) 3 3, default`;
  }
  return cursorCss;
}
