// The controls every screen is built from. A widget is a plain object with a box; the Screen it lives on decides which one
// has the focus, routes input to it and draws it. Focus is always gold, whatever the device.
import { C, F, SLANT, Spring, blend, clamp01, ease, fade, mix } from './theme.js';
import { lettering, slab, text } from './draw.js';

const PRESS_TICKS = 9;

/**
 * Base of all widgets.
 * @property {number} x @property {number} y @property {number} w @property {number} h   the box, also used for focus and mouse
 * @property {boolean} enabled
 * @property {string} [info]     one sentence about this setting; screens show it next to the list
 * @property {[string, string][]} hints   what the hint bar offers while this widget has the focus
 */
export class Widget {
  constructor(o) {
    this.x = 0; this.y = 0; this.w = 320; this.h = 48;
    this.enabled = true;
    this.info = '';
    this.screen = null;              // set by Screen.add
    this.delay = 0;                  // entrance delay in ticks, set by Screen.add
    this.focus = new Spring(0, 0.34, 0.6);
    this.press = 0;
    this.hints = [['ok', 'Select']];
    Object.assign(this, o);
  }

  get focused() { return this.screen?.current === this; }
  /** Centre of the box, for focus movement and stereo position of sounds. */
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  /** Once per tick. @returns {boolean} true while something is still moving, so the canvas must be redrawn */
  update() {
    this.focus.target = this.focused ? 1 : 0;
    let moving = this.focus.update();
    if (this.press > 0) { this.press--; moving = true; }
    return moving;
  }

  /** Hit test that follows the slanted ends. */
  contains(px, py) {
    const lean = (this.y + this.h - py) * SLANT;
    return py >= this.y && py < this.y + this.h && px >= this.x + lean && px < this.x + this.w - this.h * SLANT + lean;
  }

  /** @param {{type: string, repeat: boolean}} a @returns {boolean} true when the widget used it */
  action(_a) { return false; }
  /** Mouse on the widget: 'down', 'drag' or 'up' in logical coordinates. */
  pointer(_kind, _x, _y) {}
  draw(_g, _alpha) {}

  play(id, opts) { this.screen?.app.play(id, { x: this.cx, ...opts }); }
  /** Press feedback: flash, squash, sound. */
  hit(sound = 'ui.ok') { this.press = PRESS_TICKS; this.play(sound); }

  /** The slab behind a widget: ink at rest, a gold one that shoots in from the left on focus, a white flash on press. */
  base(g, f, { rest = 0.7, under = true } = {}) {
    const { x, y, w, h } = this, flash = this.press > 0 ? this.press / PRESS_TICKS : 0;
    slab(g, x, y, w, h, { fill: C.ink, alpha: rest });
    if (f <= 0.01) return;
    const k = Math.min(1, f), before = g.globalAlpha;
    g.globalAlpha = before * Math.min(1, k * 2.5);
    if (under) slab(g, x - 9 * k, y + 5 * k, w * k, h, { fill: C.coral });
    slab(g, x, y, Math.max(h * SLANT + 6, w * k), h, { fill: flash ? blend(C.gold, '#FFFFFF', flash * 0.9) : C.gold, print: 0.5 * k, lit: true, bolt: k > 0.96 ? 9 : 0 });
    g.globalAlpha = before;
  }

  /** Text colour on `base`: paper at rest, ink on gold. */
  tone(f) { return this.enabled ? blend(C.paper, C.ink, clamp01(f * 1.4 - 0.2)) : fade(C.mute, 0.55); }

  /** How far the whole widget is pushed: to the right on focus, inward while pressed. */
  nudge(g, f) {
    const p = this.press / PRESS_TICKS, s = 1 - 0.035 * Math.sin(p * Math.PI);
    g.translate(f * 12, 0);
    if (p) { g.translate(this.cx, this.cy); g.scale(s, s); g.translate(-this.cx, -this.cy); }
  }
}

/** A button. `big: true` sets the label in the Clashborne alphabet. */
export class Button extends Widget {
  /** @param {{ label: string, onPress: () => void, size?: number, big?: boolean, note?: string, keep?: number, sound?: string } & Partial<Widget>} o  `keep`: width kept free on the right */
  constructor(o) { super({ label: '', note: '', size: 0, big: false, keep: 0, sound: 'ui.ok', onPress() {}, ...o }); }

  action(a) {
    if (a.type !== 'ok' && a.type !== 'start') return false;
    if (!a.repeat) this.trigger();
    return true;
  }

  trigger() {
    if (!this.enabled) { this.play('ui.error'); return; }
    this.hit(this.sound);
    this.onPress(this);
  }

  pointer(kind) { if (kind === 'up') this.trigger(); }

  draw(g, alpha) {
    const f = this.focus.at(alpha), { x, y, w, h } = this, pad = h * SLANT + h * 0.28;
    g.save();
    this.nudge(g, f);
    this.base(g, f);
    const color = this.tone(f), room = w - pad * 2 - (this.note ? 90 : 0) - this.keep;
    if (this.big) { const s = this.size || h * 0.52; lettering(g, this.label, x + pad, y + h / 2 + s / 2, { size: s, color, max: room }); }
    else text(g, this.label, x + pad, y + h / 2 + h * 0.02, { size: this.size || h * 0.52, color, max: room, baseline: 'middle' });
    if (this.note) text(g, this.note, x + w - pad, y + h / 2, { size: h * 0.36, color: blend(C.mute, C.ink, clamp01(f)), align: 'right', baseline: 'middle', font: F.body, max: 120 });
    g.restore();
  }
}

/** Shared look of the rows on settings pages: label on the left, control in the right part. */
class Row extends Widget {
  constructor(o) { super({ label: '', w: 620, h: 48, control: 270, onChange() {}, ...o }); }

  /** Draws base and label, then calls `control(g, x, y, w, f)` with the control's box (vertical centre in y). */
  drawRow(g, alpha, control) {
    const f = this.focus.at(alpha), { x, y, w, h } = this, pad = h * SLANT + 14;
    g.save();
    this.nudge(g, f);
    this.base(g, f);
    text(g, this.label, x + pad, y + h / 2 + 1, { size: 23, color: this.tone(f), baseline: 'middle', max: w - this.control - pad * 2 - 10 });
    control(g, x + w - this.control - pad, y + h / 2, this.control, clamp01(f));
    g.restore();
  }

  changed(value, sound = 'ui.move') {
    this.value = value;
    this.play(sound);
    this.onChange(value, this);
    this.screen?.app.invalidate();
  }
}

/** A value between `min` and `max`, shown as a row of cut segments. Mouse: click or drag. */
export class Slider extends Row {
  /** @param {{ label: string, value: number, min?: number, max?: number, step?: number, format?: (v: number) => string, onChange: (v: number) => void } & Partial<Widget>} o */
  constructor(o) {
    super({ min: 0, max: 1, step: 0.05, format: v => `${Math.round(v * 100)}%`, hints: [['lr', 'Adjust']], ...o });
    this.shown = new Spring(this.value, 0.4, 0.55);
  }

  get track() { return { x: this.x + this.w - this.control - (this.h * SLANT + 14), w: this.control - 66 }; }

  update() { this.shown.target = this.value; return this.shown.update() | super.update() ? true : false; }

  set(v) {
    const n = Math.round((Math.min(this.max, Math.max(this.min, v)) - this.min) / this.step) * this.step + this.min;
    const next = +n.toFixed(6);
    if (next !== this.value) this.changed(next);
  }

  action(a) {
    if (a.type === 'left' || a.type === 'right') {
      const next = this.value + (a.type === 'right' ? this.step : -this.step);
      if ((next < this.min - 1e-6 || next > this.max + 1e-6) && !a.repeat) this.press = 4;
      this.set(next);
      return true;
    }
    return a.type === 'ok';
  }

  pointer(kind, px) {
    if (kind === 'up') return;
    const t = this.track;
    this.set(this.min + (this.max - this.min) * clamp01((px - t.x) / t.w));
  }

  draw(g, alpha) {
    this.drawRow(g, alpha, (g, x, y, w, f) => {
      const n = 20, tw = w - 66, sw = tw / n, v = (this.shown.at(alpha) - this.min) / (this.max - this.min) * n;
      const on = blend(C.gold, C.ink, f), off = f > 0.5 ? fade(C.ink, 0.22) : fade(C.paper, 0.16), last = Math.ceil(v) - 1;
      for (const lit of [false, true]) { // all segments of one colour in one path
        g.beginPath();
        for (let i = 0; i < n; i++) {
          const part = lit ? clamp01(v - i) : 1;
          if (part <= 0) continue;
          const up = lit && i === last ? 3 * Math.min(1, Math.abs(this.shown.velocity) * 30) : 0; // the last one jumps while the value moves
          const hgt = 12 + i * 0.5 + up * 2, x0 = x + i * sw, w0 = (sw - 1.5) * Math.max(0.45, part), c = hgt * SLANT, t = y - hgt / 2;
          g.moveTo(x0 + c, t); g.lineTo(x0 + Math.max(w0, c + 1), t); g.lineTo(x0 + Math.max(w0, c + 1) - c, t + hgt); g.lineTo(x0, t + hgt); g.closePath();
        }
        g.fillStyle = lit ? on : off;
        g.fill();
      }
      text(g, this.format(this.value), x + w, y + 1, { size: 21, color: this.tone(f), align: 'right', baseline: 'middle', max: 58 });
    });
  }
}

/** On or off. */
export class Toggle extends Row {
  /** @param {{ label: string, value: boolean, onChange: (v: boolean) => void } & Partial<Widget>} o */
  constructor(o) {
    super({ hints: [['ok', 'Switch']], ...o });
    this.knob = new Spring(this.value ? 1 : 0, 0.36, 0.6);
  }

  update() { this.knob.target = this.value ? 1 : 0; return this.knob.update() | super.update() ? true : false; }

  flip() { this.press = 5; this.changed(!this.value, 'ui.ok'); }

  action(a) {
    if (a.type === 'ok') { if (!a.repeat) this.flip(); return true; }
    if (a.type === 'left' || a.type === 'right') { if (this.value !== (a.type === 'right')) this.flip(); return true; }
    return false;
  }

  pointer(kind) { if (kind === 'up') this.flip(); }

  draw(g, alpha) {
    this.drawRow(g, alpha, (g, x, y, w, f) => {
      const k = this.knob.at(alpha), tw = 74, h = 26, tx = x + w - tw;
      slab(g, tx, y - h / 2, tw, h, { fill: blend(blend('#54448A', '#B9852E', f), f > 0.5 ? C.tealDeep : C.teal, clamp01(k)) });
      slab(g, tx + 3 + clamp01(k) * (tw - 42), y - h / 2 + 3, 36, h - 6, { fill: C.paper });
      text(g, this.value ? 'On' : 'Off', tx - 16, y + 1, { size: 21, color: this.tone(f), align: 'right', baseline: 'middle' });
    });
  }
}

/** One of several named values. `options` is a list of [value, label]. */
export class Choice extends Row {
  /** @param {{ label: string, value: any, options: [any, string][], onChange: (v: any) => void } & Partial<Widget>} o */
  constructor(o) {
    super({ options: [], hints: [['lr', 'Change']], ...o });
    this.slide = new Spring(0, 0.34, 0.6);
  }

  get index() { return Math.max(0, this.options.findIndex(o => o[0] === this.value)); }

  update() { return this.slide.update() | super.update() ? true : false; }

  turn(d) {
    const n = this.options.length;
    this.slide.value = this.slide.prev = d;
    this.slide.target = 0;
    this.changed(this.options[(this.index + d + n) % n][0]);
  }

  action(a) {
    if (a.type === 'left' || a.type === 'right') { this.turn(a.type === 'right' ? 1 : -1); return true; }
    if (a.type === 'ok') { if (!a.repeat) this.turn(1); return true; }
    return false;
  }

  pointer(kind, px) { if (kind === 'up') this.turn(px < this.x + this.w - this.control / 2 - (this.h * SLANT + 14) ? -1 : 1); }

  draw(g, alpha) {
    this.drawRow(g, alpha, (g, x, y, w, f) => {
      const s = this.slide.at(alpha), color = this.tone(f), reach = 5 * Math.abs(s);
      g.fillStyle = f > 0.5 ? C.ink : C.gold;
      for (const d of [-1, 1]) {
        const ax = d < 0 ? x + 8 - (s < 0 ? reach : 0) : x + w - 8 + (s > 0 ? reach : 0);
        g.beginPath(); g.moveTo(ax + d * 8, y); g.lineTo(ax - d * 5 + 1.5, y - 9); g.lineTo(ax - d * 5 - 1.5, y + 9); g.closePath(); g.fill();
      }
      g.save();
      g.globalAlpha *= 1 - Math.min(1, Math.abs(s)) * 0.7;
      text(g, this.options[this.index]?.[1] ?? '', x + w / 2 + s * 46, y + 1, { size: 22, color, align: 'center', baseline: 'middle', max: w - 56 });
      g.restore();
    });
  }
}

/** A bar of pages. Reacts to the shoulder buttons (Q and E) from anywhere on the screen. */
export class Tabs extends Widget {
  /** @param {{ items: string[], index?: number, onChange: (i: number) => void } & Partial<Widget>} o  `enabledAt(i)` may disable pages */
  constructor(o) {
    super({ items: [], index: 0, h: 42, onChange() {}, enabledAt: () => true, hints: [['lr', 'Change page']], ...o });
    this.mark = new Spring(this.index, 0.3, 0.62);
  }

  get tabW() { return this.w / this.items.length; }

  update() { this.mark.target = this.index; return this.mark.update() | super.update() ? true : false; }

  go(d) {
    const n = this.items.length;
    let i = this.index;
    do i = (i + d + n) % n; while (i !== this.index && !this.enabledAt(i));
    this.select(i);
  }

  select(i) {
    if (i === this.index) return;
    if (!this.enabledAt(i)) { this.play('ui.error'); return; }
    this.index = i;
    this.screen?.app.play('ui.move', { x: this.x + (i + 0.5) * this.tabW });
    this.onChange(i);
    this.screen?.app.invalidate();
  }

  action(a) {
    if (a.type === 'left' || a.type === 'right') { this.go(a.type === 'right' ? 1 : -1); return true; }
    return false;
  }

  pointer(kind, px) { if (kind === 'up') this.select(Math.min(this.items.length - 1, Math.max(0, Math.floor((px - this.x) / this.tabW)))); }

  draw(g, alpha) {
    const f = clamp01(this.focus.at(alpha)), m = this.mark.at(alpha), { x, y, w, h, tabW } = this;
    slab(g, x, y, w, h, { fill: C.ink, alpha: 0.62 });
    if (f > 0.01) slab(g, x + m * tabW - 5, y + 5, tabW, h, { fill: C.coral, alpha: f });
    slab(g, x + m * tabW, y - 3, tabW, h + 6, { fill: blend(C.paper, C.gold, f), lit: true, print: 0.3 });
    this.items.forEach((label, i) => {
      const near = clamp01(1 - Math.abs(m - i)), on = this.enabledAt(i);
      text(g, label, x + (i + 0.5) * tabW, y + h / 2 + 1, { size: 21, color: on ? blend(C.paper, C.ink, near) : fade(C.mute, 0.45), align: 'center', baseline: 'middle', max: tabW - 34 });
    });
  }
}

/**
 * A scrolling list. Up and down move inside it; at its ends the focus leaves to the neighbouring widget.
 * Items are { label, note?, color? }.
 */
export class List extends Widget {
  /** @param {{ items: {label: string, note?: string, color?: string}[], index?: number, rowH?: number, onSelect?: (i: number) => void, onPress?: (i: number) => void } & Partial<Widget>} o */
  constructor(o) {
    super({ items: [], index: 0, rowH: 36, onSelect() {}, onPress() {}, ...o });
    this.scroll = new Spring(0, 0.3, 0.6);
    this.mark = new Spring(this.index, 0.42, 0.56);
    this.scroll.snap(this.wanted());
  }

  get rows() { return Math.floor(this.h / this.rowH); }
  contains(px, py) { return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h; }

  /** Scroll position that keeps the selection away from the edges. */
  wanted() {
    const max = Math.max(0, this.items.length - this.rows);
    return Math.min(max, Math.max(0, Math.min(this.index - 1, Math.max(this.index + 2 - this.rows, this.scroll?.target ?? 0))));
  }

  update() {
    this.scroll.target = this.wanted();
    this.mark.target = this.index;
    return this.scroll.update() | this.mark.update() | super.update() ? true : false;
  }

  select(i) {
    if (i === this.index || i < 0 || i >= this.items.length) return;
    this.index = i;
    this.play('ui.move');
    this.onSelect(i);
  }

  action(a) {
    if (a.type === 'up' || a.type === 'down') {
      const i = this.index + (a.type === 'down' ? 1 : -1);
      if (i < 0 || i >= this.items.length) return a.repeat;
      this.select(i);
      return true;
    }
    if (a.type === 'ok') { if (!a.repeat && this.items.length) { this.hit(); this.onPress(this.index); } return true; }
    return false;
  }

  wheel(d) { this.select(Math.min(this.items.length - 1, Math.max(0, this.index + d))); }
  pointer(kind, px, py) {
    const i = Math.floor((py - this.y) / this.rowH + this.scroll.value);
    if (kind === 'down') this.select(i); else if (kind === 'up' && i === this.index && this.items[i]) { this.hit(); this.onPress(i); }
  }

  draw(g, alpha) {
    const f = clamp01(this.focus.at(alpha)), { x, y, w, h, rowH } = this, top = this.scroll.at(alpha), bar = this.items.length > this.rows;
    const rw = w - (bar ? 16 : 0);
    g.save();
    g.beginPath(); g.rect(x - 14, y, w + 28, h); g.clip();
    const first = Math.max(0, Math.floor(top)), last = Math.min(this.items.length, Math.ceil(top + h / rowH));
    for (let i = first; i < last; i++) slab(g, x, y + (i - top) * rowH + 1, rw, rowH - 4, { fill: C.ink, alpha: 0.7 });
    const my = y + (this.mark.at(alpha) - top) * rowH;
    if (f > 0.01) slab(g, x - 6, my + 4, rw, rowH - 4, { fill: C.coral, alpha: f });
    slab(g, x, my + 1, rw, rowH - 4, { fill: blend(C.dusk, this.press ? '#FFFFFF' : C.gold, f), print: 0.4 * f, lit: true });
    for (let i = first; i < last; i++) {
      const it = this.items[i], ry = y + (i - top) * rowH + rowH / 2 - 1, on = clamp01(1 - Math.abs(this.mark.at(alpha) - i)) * f;
      if (it.color) slab(g, x + 16, ry - 7, 12, 14, { fill: it.color });
      text(g, it.label, x + (it.color ? 38 : 20), ry + 1, { size: rowH * 0.56, color: blend(C.paper, C.ink, on), baseline: 'middle', max: rw - (it.note ? 120 : 46) });
      if (it.note) text(g, it.note, x + rw - 18, ry + 1, { size: rowH * 0.44, color: blend(C.mute, C.ink, on), align: 'right', baseline: 'middle', font: F.body, max: 92 });
    }
    g.restore();
    if (!bar) return;
    const bh = h * this.rows / this.items.length;
    slab(g, x + w - 8, y, 6, h, { fill: C.ink, alpha: 0.5, slant: 0 });
    slab(g, x + w - 8, y + (h - bh) * clamp01(top / (this.items.length - this.rows)), 6, bh, { fill: blend(C.mute, C.gold, f), slant: 0 });
  }
}

/** Entrance of a widget: slides in from the left with a small overshoot. `t` counts from its own start. */
export function enterTransform(g, t) {
  const p = clamp01(t / 13);
  g.globalAlpha *= clamp01(p * 2.2);
  if (p < 1) g.translate(mix(-90, 0, ease.back(p)), 0);
}
