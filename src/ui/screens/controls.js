// Remapping for both keyboard schemes and four gamepads, with a live tester. Two slots per action. A key that is already
// taken is never stolen silently: the player decides whether the two actions swap.
import { Screen } from '../screen.js';
import { Button, Tabs, Widget } from '../widgets.js';
import { heading, slab, text } from '../draw.js';
import { glyph, glyphWidth } from '../glyphs.js';
import { Figure, drawDevice } from '../tester.js';
import { C, F, SLANT, blend, clamp01, ease, fade } from '../theme.js';
import { input } from '../../input/index.js';
import { ACTIONS, DEVICE_IDS, bind, getAction, isDefault, isPad } from '../../input/bindings.js';
import { codeLabel } from '../../input/labels.js';

const LEFT = 112, TOP = 212, ROW_H = 32, STEP = 35, SLOT_W = 132;
const CAPTURE_TICKS = 300;
const NAMES = { kb1: 'Keyboard 1', kb2: 'Keyboard 2', pad0: 'Gamepad 1', pad1: 'Gamepad 2', pad2: 'Gamepad 3', pad3: 'Gamepad 4' };
const lean = y => LEFT - (y - TOP) * SLANT;

/** One of the two key slots of an action. */
class KeySlot extends Widget {
  constructor(o) { super({ w: SLOT_W, h: ROW_H, hints: [['ok', 'Change'], ['alt2', 'Clear']], ...o }); this.flash = 0; }

  get code() { return this.screen.app.settings.controls[this.screen.device][this.action_][this.slot]; }

  update() { if (this.flash) this.flash--; return super.update() || this.flash > 0 || this.screen.waiting?.widget === this; }

  action(a) {
    if (a.type === 'ok') { if (!a.repeat) { this.hit(); this.screen.listen(this); } return true; }
    if (a.type === 'alt2') { if (this.code) this.screen.clear(this); return true; }
    return false;
  }

  pointer(kind) { if (kind === 'up') { this.hit(); this.screen.listen(this); } }

  draw(g, alpha) {
    const f = clamp01(this.focus.at(alpha)), { x, y, w, h, screen } = this, wait = screen.waiting?.widget === this;
    if (f > 0.01) slab(g, x - 6 * f, y + 4 * f, w, h, { fill: C.coral });
    slab(g, x, y, w, h, { fill: wait ? C.paper : this.flash ? blend(C.gold, '#FFFFFF', this.flash / 12) : blend('#3A2B6B', C.gold, f), lit: true });
    if (wait) {
      const left = 1 - (screen.waiting.t + alpha) / CAPTURE_TICKS;
      slab(g, x + 4, y + h - 5, (w - 10) * left, 4, { fill: C.coral });
      text(g, isPad(screen.device) ? 'Press a button' : 'Press a key', x + w / 2, y + h / 2 - 1, { size: 17, color: C.ink, align: 'center', baseline: 'middle', max: w - 26 });
      return;
    }
    const style = input.pads[screen.device]?.style ?? 'xbox', gw = glyphWidth(this.code, 25, style);
    glyph(g, this.code, x + w / 2 - gw / 2, y + h / 2, { h: 25, style });
  }
}

export class ControlsScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'settings';
    this.waiting = null;         // { widget, t } while a slot listens for a key
    this.trying = false;         // the whole keyboard or pad belongs to the tester
    this.figure = new Figure(app);
    this.bits = 0;
  }

  get hints() {
    if (this.trying) return [];
    if (this.waiting) return [['back', 'Cancel']];
    return [['tabs', 'Device'], ['back', 'Back']];
  }
  set hints(_v) {}

  enter() {
    const at = Math.max(0, DEVICE_IDS.indexOf(input.last.device));
    this.device = this.connected(at) ? DEVICE_IDS[at] : 'kb1';
    this.tabs = this.add(new Tabs({ x: LEFT + 14, y: 136, w: 900, h: 40, items: DEVICE_IDS.map(d => NAMES[d]), index: DEVICE_IDS.indexOf(this.device), enabledAt: i => this.connected(i), onChange: i => this.show(DEVICE_IDS[i]) }), 2);
    this.slots = ACTIONS.flatMap((a, i) => [0, 1].map(slot => this.add(new KeySlot({ action_: a.id, slot, x: lean(TOP + i * STEP) + 236 + slot * (SLOT_W + 8), y: TOP + i * STEP }), 3 + i)));
    const y = 610;
    this.resetButton = this.add(new Button({ x: lean(y), y, w: 290, h: 46, label: 'Reset this device', onPress: () => this.reset() }), 15);
    this.tryButton = this.add(new Button({ x: 728, y, w: 330, h: 46, label: 'Try it out', onPress: () => this.tryOut(true) }), 16);
    this.focus(this.slots[0]);
    this.slots[0].focus.snap(1);
  }

  leave() {
    input.capture('', null);
    if (this.trying) this.app.mode('menu');
    this.figure.dispose();
    for (const s of this.app.stack) s.session?.dressItems(); // the looks of items are shared: give them back to the match that is paused below
  }

  resized() { this.figure.dispose(); } // comes back in the new size with the next tick
  repaint() { this.figure.repaint(); }

  connected(i) { return i < 2 || !!input.pads[DEVICE_IDS[i]]; }
  deviceChanged(id, on) { if (!on && this.device === id) { this.tryOut(false); this.stopListening(); this.tabs.select(0); } }
  suspend(why) { if (why !== 'pad' && this.trying) this.tryOut(false); }

  show(device) {
    this.device = device;
    this.figure.reset();
    this.app.invalidate();
  }

  // ---- remapping -----------------------------------------------------------------------------------------------------

  listen(widget) {
    this.waiting = { widget, t: 0 };
    input.capture(this.device, code => this.received(widget, code));
    this.app.invalidate();
  }

  stopListening() { if (!this.waiting) return; this.waiting = null; input.capture('', null); this.app.invalidate(); }

  async received(widget, code) {
    this.waiting = null;
    this.app.invalidate();
    if (code === 'Escape' || code === 'B9') { this.app.play('ui.back'); return; }
    const { controls } = this.app.settings, { device } = this, args = [controls, device, widget.action_, widget.slot, code];
    let result = bind(...args);
    if (result.reason) {
      this.app.play('ui.error');
      this.app.toast('This one is reserved for the browser or the pause menu.', 'bad');
      return;
    }
    if (result.conflict) {
      const c = result.conflict, style = input.pads[device]?.style, name = codeLabel(code, style), old = codeLabel(widget.code, style);
      if (c.device === device && c.action === widget.action_) { result = bind(...args, true); this.saved(widget); return; } // the same action's other slot
      this.app.play('ui.error');
      const other = getAction(c.action).label.toLowerCase(), owner = `${name} is already ${other} on ${NAMES[c.device]}.`;
      const answer = await this.app.ask({
        title: `${name} is taken`, tone: 'bad',
        text: old ? `${owner} Swap the two? Then ${other} moves to ${old}.` : `${owner} Use it here instead? Then ${other} loses this key.`,
        options: [['swap', old ? 'Swap them' : 'Use it here'], ['keep', 'Leave it']],
      });
      if (answer !== 'swap') return;
      bind(...args, true);
    }
    this.saved(widget);
  }

  saved(widget) {
    widget.flash = 12;
    this.app.play('ui.ready');
    this.app.settings.controlsChanged();
  }

  clear(widget) {
    this.app.settings.controls[this.device][widget.action_][widget.slot] = '';
    widget.flash = 12;
    this.app.play('ui.back');
    this.app.settings.controlsChanged();
  }

  reset() {
    const moved = this.app.settings.resetControls(this.device);
    this.app.toast(moved ? `${NAMES[this.device]} is back to its original keys. ${moved} on the other keyboard moved.` : `${NAMES[this.device]} is back to its original keys.`, 'good');
  }

  // ---- trying --------------------------------------------------------------------------------------------------------

  /** Hand the device to the tester. It runs in match mode, so it feels and samples exactly like a fight. */
  tryOut(on) {
    if (on === this.trying) return;
    this.trying = on;
    this.figure.reset();
    this.app.mode(on ? 'match' : 'menu');
    this.app.invalidate();
  }

  action(a) {
    if (this.trying) { if (a.type === 'pause' || a.type === 'back') { this.app.play('ui.back'); this.tryOut(false); } return true; }
    if (this.waiting) { if (a.type === 'back' && a.code !== 'KeyK' && a.code !== 'Backspace') { this.app.play('ui.back'); this.stopListening(); } return true; }
    return super.action(a);
  }

  pointer(kind, x, y, d) {
    if (this.trying) { if (kind === 'down') this.tryOut(false); return; }
    if (this.waiting) { if (kind === 'down' || kind === 'menu') this.stopListening(); return; }
    super.pointer(kind, x, y, d);
  }

  update() {
    super.update();
    if (this.waiting && ++this.waiting.t >= CAPTURE_TICKS) this.stopListening();
    this.resetButton.enabled = !isDefault(this.app.settings.controls, this.device);
    if (!this.resetButton.enabled && this.current === this.resetButton) this.focus(this.tryButton);
    const bits = this.trying ? input.sample(this.device) : input.peek(this.device);
    if (this.figure.update(this.waiting ? 0 : bits, this.trying) || bits !== this.bits || isPad(this.device)) this.app.invalidate();
    this.bits = bits;
  }

  // ---- drawing -------------------------------------------------------------------------------------------------------

  drawUi(g, alpha) {
    const t = this.t + alpha;
    if (this.overlay) { g.fillStyle = fade(C.night, 0.94 * clamp01(t / 8)); g.fillRect(-20, -20, 1320, 760); }
    heading(g, 'Controls', LEFT + 32, 94, { t });
    if (input.devices().length < 3) { // browsers hide gamepads until a button was pressed
      g.save(); g.globalAlpha = clamp01((t - 12) / 12);
      text(g, 'Gamepad not listed? Press one of its buttons.', 524, 639, { size: 16, font: F.body, align: 'center', max: 380 });
      g.restore();
    }
    this.drawTable(g, t);
    this.drawWidgets(g, alpha);
    this.drawTester(g, t, alpha);
    if (!this.trying) this.drawHints(g);
  }

  drawTable(g, t) {
    const x0 = lean(TOP - 26);
    g.save();
    g.globalAlpha = clamp01((t - 4) / 10);
    text(g, 'Main', x0 + 236 + SLOT_W / 2 + 2, TOP - 12, { size: 15, font: F.body, color: C.paper, align: 'center' });
    text(g, 'Second', x0 + 244 + SLOT_W * 1.5 + 2, TOP - 12, { size: 15, font: F.body, color: C.paper, align: 'center' });
    g.restore();
    ACTIONS.forEach((a, i) => {
      const y = TOP + i * STEP, x = lean(y), p = ease.out(clamp01((t - 3 - i) / 12)), on = (this.bits & a.bit) !== 0 && !this.waiting;
      if (p <= 0) return;
      const row = this.current?.action_ === a.id;
      g.save();
      g.globalAlpha = p;
      g.translate((1 - p) * -90, 0);
      slab(g, x, y, 236 + SLOT_W * 2 + 22, ROW_H, { fill: C.ink, alpha: row ? 0.86 : 0.58 });
      if (on) slab(g, x, y, 14, ROW_H, { fill: C.gold });
      text(g, a.label, x + 30, y + ROW_H / 2 + 1, { size: 20, color: on ? C.gold : C.paper, baseline: 'middle', max: 190 });
      g.restore();
    });
  }

  drawTester(g, t, alpha) {
    const p = ease.out(clamp01((t - 8) / 14)), x = 722, y = 200, w = 524, h = 392;
    if (p <= 0) { this.figure.prepare(g); return; }
    if (this.trying) { g.fillStyle = fade(C.ink, 0.66); g.fillRect(-20, -20, 1320, 760); }
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 140, 0);
    slab(g, x - 10, y + 8, w, h, { fill: this.trying ? C.gold : C.violet });
    slab(g, x, y, w, h, { fill: this.overlay ? C.ink : C.night, lit: true, print: 0.08 });
    this.figure.draw(g, x + 56, y + 14, alpha);
    drawDevice(g, x + 22, y + 226, { controls: this.app.settings.controls, device: this.device, bits: this.bits, pad: input.pads[this.device] });
    g.restore();
    if (this.trying) { // takes the place of the button that started it
      const b = this.tryButton, style = input.pads[this.device]?.style ?? 'xbox', code = isPad(this.device) ? 'B9' : 'Escape';
      slab(g, b.x - 9, b.y + 5, b.w + 12, b.h, { fill: C.coral });
      slab(g, b.x, b.y, b.w + 12, b.h, { fill: C.gold, print: 0.4, lit: true });
      const gw = glyph(g, code, b.x + 34, b.y + b.h / 2, { h: 30, style });
      text(g, 'ends the test', b.x + 46 + gw, b.y + b.h / 2 + 1, { size: 24, color: C.ink, baseline: 'middle' });
    }
  }
}
