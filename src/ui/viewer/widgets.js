// Controls that only the Animation Viewer needs: rows of small cells, a list that leans, transport buttons and switches.
import { List, Widget } from '../widgets.js';
import { slab, text } from '../draw.js';
import { C, F, SLANT, Spring, blend, clamp01, fade } from '../theme.js';

/** A row of cells, one of which is chosen: fighters, loadouts, colours. What is in a cell is up to `paint(g, i, x, y, size, on)`. */
export class Cells extends Widget {
  /** @param {{ count: number, index: number, paint: Function, onChange: (i: number) => void, enabledAt?: (i: number) => boolean, names?: (i: number) => string } & Partial<Widget>} o */
  constructor(o) {
    super({ count: 1, index: 0, h: 44, gap: 4, paint() {}, onChange() {}, enabledAt: () => true, names: () => '', hints: [['lr', 'Choose']], ...o });
    this.mark = new Spring(this.index, 0.42, 0.56);
  }

  get cell() { return (this.w - this.h * SLANT) / this.count; }
  get info() { return this.names(this.index); }
  set info(_v) {} // the name of the chosen cell says more than any fixed text

  update() { this.mark.target = this.index; return this.mark.update() | super.update() ? true : false; }

  choose(i, sound = 'ui.move') {
    if (i === this.index || i < 0 || i >= this.count) return;
    if (!this.enabledAt(i)) { this.play('ui.error'); return; }
    this.index = i; this.press = 4;
    this.screen?.app.play(sound, { x: this.x + (i + 0.5) * this.cell });
    this.onChange(i);
    this.screen?.app.invalidate();
  }

  /** The next usable cell, stopping at the ends. A second press there moves the focus on. */
  action(a) {
    if (a.type !== 'left' && a.type !== 'right') return false;
    const d = a.type === 'right' ? 1 : -1; let i = this.index + d;
    while (i >= 0 && i < this.count && !this.enabledAt(i)) i += d;
    if (i < 0 || i >= this.count) return a.repeat;
    this.choose(i);
    return true;
  }

  pointer(kind, px, py) { if (kind === 'down') this.choose(Math.min(this.count - 1, Math.max(0, Math.floor((px - this.x - (this.y + this.h - py) * SLANT) / this.cell)))); }

  draw(g, alpha) {
    const { x, y, h, cell, gap, count } = this, f = clamp01(this.focus.at(alpha)), m = this.mark.at(alpha), lean = h * SLANT, w = cell - gap + lean;
    for (let i = 0; i < count; i++) slab(g, x + i * cell, y, w, h, { fill: C.ink, alpha: this.enabledAt(i) ? 0.66 : 0.34 });
    if (f > 0.01) slab(g, x + m * cell - 5, y + 5, w, h, { fill: C.coral, alpha: f });
    slab(g, x + m * cell, y - 2, w, h + 4, { fill: blend(C.paper, this.press ? '#FFFFFF' : C.gold, f), lit: true });
    for (let i = 0; i < count; i++) { g.save(); if (!this.enabledAt(i)) g.globalAlpha *= 0.35; this.paint(g, i, x + i * cell + w / 2, y + h / 2, Math.min(cell - gap, h), clamp01(1 - Math.abs(m - i))); g.restore(); }
  }
}

/** The list of clips. Its rows follow the slant of everything around them. */
export class LeanList extends List {
  contains(px, py) { const x = this.x + (this.y + this.h - py) * SLANT; return px >= x && px < x + this.w && py >= this.y && py < this.y + this.h; }

  draw(g, alpha) {
    const { x, y, w, h, rowH } = this, f = clamp01(this.focus.at(alpha)), top = this.scroll.at(alpha), bar = this.items.length > this.rows, rw = w - (bar ? 14 : 0), rh = rowH - 3, at = ry => x + (y + h - ry - rh) * SLANT;
    g.save();
    g.beginPath(); g.rect(0, y - 1, 640, h + 4); g.clip(); // only top and bottom matter: rows glide in and out there
    const first = Math.max(0, Math.floor(top)), last = Math.min(this.items.length, Math.ceil(top + h / rowH)), mark = this.mark.at(alpha), my = y + (mark - top) * rowH;
    for (let i = first; i < last; i++) { const ry = y + (i - top) * rowH; slab(g, at(ry), ry, rw, rh, { fill: C.ink, alpha: 0.66 }); }
    if (f > 0.01) slab(g, at(my) - 6, my + 4, rw, rh, { fill: C.coral, alpha: f });
    slab(g, at(my), my, rw, rh, { fill: blend(C.paper, this.press ? '#FFFFFF' : C.gold, f), print: 0.4 * f, lit: true });
    for (let i = first; i < last; i++) {
      const it = this.items[i], ry = y + (i - top) * rowH, on = clamp01(1 - Math.abs(mark - i)), bx = at(ry);
      text(g, it.label, bx + 18, ry + rh / 2 + 1, { size: rowH * 0.62, color: blend(it.dim ? C.mute : C.paper, C.ink, on), baseline: 'middle', max: rw - (it.note ? 112 : 40) });
      if (it.note) text(g, it.note, bx + rw - 18, ry + rh / 2 + 1, { size: rowH * 0.46, color: blend(C.mute, C.ink, on), align: 'right', baseline: 'middle', font: F.body, max: 82 });
    }
    g.restore();
    if (!bar) return;
    const bh = h * this.rows / this.items.length, by = y + (h - bh) * clamp01(top / (this.items.length - this.rows)), side = ry => x + w - 8 + (y + h - ry) * SLANT;
    for (const [a, b, color, o] of [[y, y + h, C.ink, 0.5], [by, by + bh, blend(C.mute, C.gold, f), 1]]) {
      g.beginPath(); g.moveTo(side(a), a); g.lineTo(side(a) + 5, a); g.lineTo(side(b) + 5, b); g.lineTo(side(b), b); g.closePath(); g.fillStyle = fade(color, o); g.fill();
    }
  }
}

/** Pictures on the transport buttons, in a 20×20 box around the origin. */
const ICONS = {
  play(g) { g.moveTo(-7, -10); g.lineTo(11, 0); g.lineTo(-7, 10); },
  pause(g) { g.rect(-8, -9, 5.6, 18); g.rect(2.4, -9, 5.6, 18); },
  start(g) { g.rect(-9, -8, 3.4, 16); g.moveTo(9, -8); g.lineTo(-4, 0); g.lineTo(9, 8); },
  back(g) { g.moveTo(2, -8); g.lineTo(-9, 0); g.lineTo(2, 8); g.rect(4.4, -8, 3.8, 16); },
  next(g) { g.moveTo(-2, -8); g.lineTo(9, 0); g.lineTo(-2, 8); g.rect(-8.2, -8, 3.8, 16); },
  loop(g) {
    for (const s of [1, -1]) { // two arrows that chase each other
      g.moveTo(-9 * s, 1 * s); g.lineTo(-9 * s, -3 * s); g.quadraticCurveTo(-9 * s, -7 * s, -5 * s, -7 * s); g.lineTo(3 * s, -7 * s); g.lineTo(3 * s, -10.5 * s); g.lineTo(9.5 * s, -5.4 * s); g.lineTo(3 * s, -0.4 * s); g.lineTo(3 * s, -3.8 * s);
      g.lineTo(-4.4 * s, -3.8 * s); g.quadraticCurveTo(-5.8 * s, -3.8 * s, -5.8 * s, -2.4 * s); g.lineTo(-5.8 * s, 1 * s); g.closePath();
    }
  },
};

/** A button with a picture. `on()` makes it a switch that glows while it is on. */
export class IconButton extends Widget {
  /** @param {{ icon: () => string, onPress: () => void, on?: () => boolean, repeats?: boolean } & Partial<Widget>} o  `repeats`: holding it down keeps pressing */
  constructor(o) { super({ icon: () => 'play', onPress() {}, on: null, repeats: false, sound: 'ui.move', size: 1, ...o }); }

  action(a) {
    if (a.type !== 'ok') return false;
    if (!a.repeat || this.repeats) this.fire();
    return true;
  }
  fire() { this.hit(this.sound); this.onPress(); this.screen?.app.invalidate(); }
  pointer(kind) { if (kind === 'down') this.fire(); }

  draw(g, alpha) {
    const { x, y, w, h } = this, f = clamp01(this.focus.at(alpha)), lit = this.on?.();
    this.base(g, f, { rest: 0.66 });
    g.save();
    g.translate(this.cx, this.cy); g.scale(this.size * (1 - 0.1 * (this.press ? 1 : 0)), this.size);
    g.beginPath(); ICONS[this.icon()](g); g.closePath();
    g.fillStyle = blend(lit === false ? C.haze : C.paper, C.ink, f); g.fill();
    g.restore();
    if (lit) slab(g, x + 8, y + h - 5, w - 16 - 5 * SLANT, 3, { fill: f > 0.5 ? C.ink : C.teal, slant: 0 });
  }
}

/** A switch small enough to stand in a row with eight others. `digit` is the key that flips it from anywhere. */
export class Chip extends Widget {
  /** @param {{ label: string, digit?: string, value: boolean, onChange: (v: boolean) => void } & Partial<Widget>} o */
  constructor(o) { super({ label: '', digit: '', value: false, onChange() {}, hints: [['ok', 'Switch']], ...o }); this.lamp = new Spring(this.value ? 1 : 0, 0.4, 0.55); }

  update() { this.lamp.target = this.value ? 1 : 0; return this.lamp.update() | super.update() ? true : false; }
  flip() { this.value = !this.value; this.hit('ui.ok'); this.onChange(this.value); this.screen?.app.invalidate(); }
  action(a) { if (a.type !== 'ok') return false; if (!a.repeat) this.flip(); return true; }
  pointer(kind) { if (kind === 'down') this.flip(); }

  draw(g, alpha) {
    const { x, y, w, h } = this, f = clamp01(this.focus.at(alpha)), k = clamp01(this.lamp.at(alpha));
    this.base(g, f, { rest: 0.8 });
    const tone = this.enabled ? blend(blend(C.mute, C.paper, k), C.ink, f) : fade(C.mute, 0.45), lean = h * SLANT;
    if (this.enabled) slab(g, x + 8, y + h - 6, w - 8 - lean, 3.4, { fill: f > 0.5 ? blend('#D9962F', C.ink, k) : blend('#54458A', C.teal, k) }); // a lamp along the lower edge
    if (this.digit) text(g, this.digit, x + lean + 5, y + 9, { size: 10, font: s => F.body(s, 600), color: tone, baseline: 'middle' });
    text(g, this.label, this.cx + 3, y + h / 2, { size: 16, color: tone, align: 'center', baseline: 'middle', max: w - lean - 24 });
  }
}
