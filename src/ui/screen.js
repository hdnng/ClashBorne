// Base class of every screen: a list of widgets, one of which has the focus, plus the hint bar.
//
// Life of a screen:  new → load(params)? (async, behind the wipe) → enter(params) → update / draw / action ... → leave()
//   sky          name of a backdrop pose; the shared sky is then updated and drawn for you. '' = draw your own world
//   overlay      true: the screen below stays visible and stands still (pause menu, dialogs)
//   resume(r)    called when the screen on top of this one closed with back(r)
//   suspend(why) the window was hidden or lost focus ('hidden', 'blur') or a gamepad was unplugged ('pad', deviceId)
//   resized()    the resolution changed: bake again whatever the screen keeps on canvases of its own
//   repaint()    the browser has lost all pictures. Does the same as resized(); override it when there is more to do
import { input } from '../input/index.js';
import { glyph, glyphWidth, hintCodes } from './glyphs.js';
import { slab, text, textWidth } from './draw.js';
import { enterTransform } from './widgets.js';
import { C, F } from './theme.js';

const HINT_Y = 690, HINT_H = 40;

export class Screen {
  /** @param {import('./app.js').App} app */
  constructor(app) {
    this.app = app;
    this.widgets = [];
    this.current = null;        // the widget with the focus
    this.t = 0;                 // age in ticks
    this.sky = '';
    this.overlay = false;
    this.hints = [['back', 'Back']];
    this.grabbed = null;        // widget under a held mouse button
    this.hintBar = { key: '', items: [], x: 0, w: 0 };
  }

  enter(_params) {}
  leave() {}
  resume(_result) {}
  suspend(_why, _detail) {}
  repaint() { this.resized?.(this.app.scale); }

  // ---- widgets -----------------------------------------------------------------------------------------------------

  /** Put a widget on the screen. The first enabled one gets the focus. @template T @param {T} widget @returns {T} */
  add(widget, delay = 4 + this.widgets.length * 2) {
    widget.screen = this;
    widget.delay = this.t + Math.min(delay, 18);
    this.widgets.push(widget);
    if (!this.current && widget.enabled) { this.current = widget; widget.focus.snap(1); }
    this.app.invalidate();
    return widget;
  }

  /** Remove widgets, for example when a page changes. The focus is dropped if it was on one of them. */
  remove(list) {
    this.widgets = this.widgets.filter(w => !list.includes(w));
    if (list.includes(this.current)) this.current = null;
    if (list.includes(this.grabbed)) this.grabbed = null;
    this.app.invalidate();
  }

  /** Give the focus to `widget`. Silent unless the player caused it. */
  focus(widget, silent = true) {
    if (!widget || !widget.enabled || widget === this.current) return;
    this.current = widget;
    if (!silent) this.app.play('ui.move', { x: widget.cx });
    this.app.invalidate();
  }

  /**
   * Move the focus to the nearest widget in a direction. Distance along the direction counts once, sideways distance
   * between the boxes three times, so columns and rows feel natural; among equals the one whose left edge or centre lines
   * up wins. Without a target the focus wraps around.
   */
  moveFocus(dir, wrap = true) {
    const from = this.current, list = this.widgets.filter(w => w.enabled && w !== from);
    if (!from) { this.focus(list[0], false); return; }
    const vertical = dir === 'up' || dir === 'down', sign = dir === 'down' || dir === 'right' ? 1 : -1;
    const gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
    let best = null, bestScore = Infinity, far = null, farScore = -Infinity;
    for (const w of list) {
      const along = (vertical ? w.cy - from.cy : w.cx - from.cx) * sign;
      const side = vertical ? gap(from.x, from.x + from.w, w.x, w.x + w.w) : gap(from.y, from.y + from.h, w.y, w.y + w.h);
      const off = vertical ? Math.min(Math.abs(w.cx - from.cx), Math.abs(w.x - from.x)) : Math.abs(w.cy - from.cy);
      if (along > 4) {
        const score = along + side * 3 + off * 0.2;
        if (score < bestScore) { best = w; bestScore = score; }
      } else if (side === 0 && -along > farScore) { far = w; farScore = -along; }
    }
    // A sideways press must not jump to a widget that lies mostly above or below.
    if (best && !vertical && gap(from.y, from.y + from.h, best.y, best.y + best.h) > Math.max(60, Math.abs(best.cx - from.cx))) best = null;
    const next = best ?? (wrap && vertical ? far : null);
    if (next) this.focus(next, false);
  }

  // ---- input -------------------------------------------------------------------------------------------------------

  /** One menu action. Override to add your own, and call super for the rest. */
  action(a) {
    if ((a.type === 'tabL' || a.type === 'tabR')) {
      const tabs = this.widgets.find(w => 'go' in w && 'items' in w);
      if (tabs) { tabs.go(a.type === 'tabR' ? 1 : -1); return true; }
      return false;
    }
    if (this.current?.enabled && this.current.action(a)) return true;
    if (a.type === 'back') { this.goBack(); return true; }
    if (a.type === 'up' || a.type === 'down' || a.type === 'left' || a.type === 'right') { this.moveFocus(a.type, !a.repeat); return true; }
    return false;
  }

  /** What "back" does. */
  goBack() { this.app.play('ui.back'); this.app.back(); }

  /** Mouse in logical coordinates. `kind`: 'move' | 'down' | 'up' | 'wheel' | 'menu' (right button) */
  pointer(kind, x, y, d = 0) {
    if (kind === 'menu') { this.action({ type: 'back', device: 'kb1', repeat: false }); return; }
    if (kind === 'wheel') { const w = this.at(x, y); if (w?.wheel) w.wheel(d); return; }
    if (this.grabbed && kind === 'move') { this.grabbed.pointer('drag', x, y); return; }
    const w = this.at(x, y);
    if (kind === 'down') {
      const hint = this.hintAt(x, y);
      if (hint) { this.action({ type: hint, device: 'kb1', repeat: false }); return; }
      if (w) { this.focus(w, false); this.grabbed = w; w.pointer('down', x, y); }
    } else if (kind === 'up') {
      const g = this.grabbed;
      this.grabbed = null;
      if (g && g.contains(x, y)) g.pointer('up', x, y);
    } else if (w) this.focus(w, false);
  }

  at(x, y) { for (let i = this.widgets.length - 1; i >= 0; i--) if (this.widgets[i].enabled && this.widgets[i].contains(x, y)) return this.widgets[i]; return null; }

  // ---- frame -------------------------------------------------------------------------------------------------------

  update() {
    this.t++;
    if (this.sky) this.app.backdrop.update();
    let moving = this.t < 36;
    for (const w of this.widgets) if (w.update() || this.t < w.delay + 16) moving = true;
    if (moving) this.app.invalidate();
  }

  drawWorld(ctx, alpha) { if (this.sky) this.app.backdrop.draw(ctx, alpha); }

  /** Draw the interface. Override it, draw your headings and panels, then call `drawWidgets` and `drawHints`. */
  drawUi(g, alpha) { this.drawWidgets(g, alpha); this.drawHints(g); }

  drawWidgets(g, alpha) {
    for (const w of this.widgets) if (w !== this.current) this.drawWidget(g, w, alpha);
    if (this.current && this.widgets.includes(this.current)) this.drawWidget(g, this.current, alpha); // the focus is never covered
  }

  drawWidget(g, w, alpha) {
    const t = this.t + alpha - w.delay;
    if (t <= 0) return;
    g.save();
    enterTransform(g, t);
    w.draw(g, alpha);
    g.restore();
  }

  /** The strip at the bottom that shows what the buttons do, with the pictures of the device used last. */
  drawHints(g, extra = []) {
    if (this.app.top !== this) return; // something is open on top and shows its own
    const { type, style } = input.last, list = [...(this.current?.hints ?? []), ...extra, ...this.hints];
    const key = `${type}|${style}|${list.flat()}`, bar = this.hintBar;
    if (key !== bar.key) {
      bar.key = key;
      bar.items = [];
      let x = 0;
      for (const [action, label] of list) {
        const codes = hintCodes(type, action), start = x, parts = [];
        for (const code of codes) { parts.push([code, x]); x += glyphWidth(code, 27, style) + 4; }
        x += 5;
        bar.items.push({ action, label, parts, x0: start, tx: x });
        x += textWidth(F.body(17, 600), label) + 24;
        bar.items.at(-1).x1 = x - 12;
      }
      bar.w = x + 22;
      bar.x = 1280 - 34 - bar.w;
    }
    slab(g, bar.x, HINT_Y - HINT_H / 2, bar.w, HINT_H, { fill: C.ink, alpha: 0.82 });
    for (const it of bar.items) {
      for (const [code, x] of it.parts) glyph(g, code, bar.x + 24 + x, HINT_Y, { h: 27, style });
      text(g, it.label, bar.x + 24 + it.tx, HINT_Y + 1, { size: 17, font: s => F.body(s, 600), baseline: 'middle' });
    }
  }

  /** The hint under the mouse: hints are buttons too, so a screen can be left without a keyboard. */
  hintAt(x, y) {
    if (Math.abs(y - HINT_Y) > HINT_H / 2) return '';
    return this.hintBar.items.find(i => x >= this.hintBar.x + 18 + i.x0 && x < this.hintBar.x + 24 + i.x1)?.action ?? '';
  }
}
