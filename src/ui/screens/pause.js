// Pause menu, opened on top of a match:
//
//   app.open('pause', { device, rows, onResume, onRestart, onQuit, title }, { wipe: false })
//
//   device     who paused ('kb1', 'pad0' ...); their controls are shown on the right
//   rows       extra rows for training, between Resume and Restart. Plain descriptions, so the caller needs no widgets:
//              { type: 'toggle' | 'choice' | 'slider' | 'button', label, value, options, min, max, step, format, onChange, onPress }
//   onRestart  omitted = no such entry. onQuit is asked for confirmation first unless `confirmQuit` is false
// The screen switches the keys to menu mode and back, and quiets the world while it is open.
import { Screen } from '../screen.js';
import { Button, Choice, Slider, Toggle } from '../widgets.js';
import { heading, slab, text } from '../draw.js';
import { bindingOf, glyph, glyphWidth } from '../glyphs.js';
import { C, F, SLANT, clamp01, ease, fade } from '../theme.js';
import { input } from '../../input/index.js';
import { ACTIONS } from '../../input/bindings.js';

const TYPES = { toggle: Toggle, choice: Choice, slider: Slider, button: Button };
const LEFT = 150, TOP = 196;

export class PauseScreen extends Screen {
  constructor(app) { super(app); this.overlay = true; this.hints = [['back', 'Resume']]; }

  enter({ rows = [], onRestart, onQuit, title = 'Paused', device = input.last.device, confirmQuit = true }) {
    this.title = title;
    this.device = device === 'mouse' ? 'kb1' : device;
    this.app.mode('menu');
    this.app.holdAudio('pause', true);
    const list = [
      { type: 'button', label: 'Resume', onPress: () => this.goBack() },
      ...rows,
      onRestart && { type: 'button', label: 'Restart', onPress: () => this.finish(onRestart) },
      { type: 'button', label: 'Controls', onPress: () => this.app.open('controls', { overlay: true }, { wipe: false }) },
      { type: 'button', label: 'Settings', onPress: () => this.app.open('settings', { overlay: true }, { wipe: false }) },
      onQuit && { type: 'button', label: 'Quit', onPress: () => this.quit(onQuit, confirmQuit) },
    ].filter(Boolean);
    const gap = 8, h = Math.min(54, (452 - gap * (list.length - 1)) / list.length);
    let y = TOP;
    for (const { type, ...o } of list) {
      const plain = type === 'button';
      this.add(new TYPES[type]({ ...o, x: LEFT - (y - TOP) * SLANT, y, w: plain ? 360 : 540, h, control: 230 }));
      y += h + gap;
    }
    this.bottom = y;
  }

  leave() { this.app.holdAudio('pause', false); }
  goBack() { this.app.play('ui.back'); this.finish(this.params.onResume); }

  /** Close first, then act: the match underneath is the top screen again when the callback runs. */
  finish(then) {
    if (this.done) return;
    this.done = true;
    this.app.back(undefined, { wipe: false });
    this.app.mode('match');
    then?.();
  }

  async quit(onQuit, confirm) {
    if (confirm && await this.app.ask({ title: 'Leave this match?', tone: 'bad', text: 'It will not be counted.', options: [['stay', 'Keep fighting'], ['leave', 'Leave']] }) !== 'leave') return;
    this.app.mode('menu');
    if (this.done) return;
    this.done = true;
    this.app.back(undefined, { wipe: false });
    onQuit();
  }

  action(a) { if (a.type === 'start' && a.code === 'B9') { this.goBack(); return true; } return super.action(a); }

  drawUi(g, alpha) {
    const t = this.t + alpha, p = ease.outQuint(clamp01(t / 14)), above = this.app.top;
    g.fillStyle = fade(C.ink, 0.5 * clamp01(t / 8));
    g.fillRect(-20, -20, 1320, 760);
    if (above !== this && above.name !== 'dialog') return; // settings or controls took over the view
    // Two slabs shoot in from the left and hold the menu.
    const reach = p * 760;
    g.beginPath(); g.moveTo(-40, -20); g.lineTo(reach + 44, -20); g.lineTo(reach + 44 - 760 * SLANT, 740); g.lineTo(-40, 740); g.closePath(); g.fillStyle = C.coral; g.fill();
    g.beginPath(); g.moveTo(-40, -20); g.lineTo(reach + 20, -20); g.lineTo(reach + 20 - 760 * SLANT, 740); g.lineTo(-40, 740); g.closePath(); g.fillStyle = C.gold; g.fill();
    g.beginPath(); g.moveTo(-40, -20); g.lineTo(reach, -20); g.lineTo(reach - 760 * SLANT, 740); g.lineTo(-40, 740); g.closePath(); g.fillStyle = C.night; g.fill();
    heading(g, this.title, LEFT + 34, 122, { t, size: 64 });
    this.drawControls(g, t);
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }

  /** A reminder of the pausing player's buttons: most pauses are a question about controls. */
  drawControls(g, t) {
    const p = ease.out(clamp01((t - 8) / 14)), x = 838, y = 236;
    if (p <= 0) return;
    const { settings } = this.app, style = input.pads[this.device]?.style ?? 'xbox';
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 120, 0);
    slab(g, x - 8, y + 7, 400, 404, { fill: C.violet });
    slab(g, x, y, 400, 404, { fill: C.ink, lit: true, alpha: 0.96 });
    text(g, 'Your controls', x + 102, y + 42, { size: 24, color: C.gold });
    ACTIONS.forEach((a, i) => {
      const ry = y + 70 + i * 30, rx = x + 92 - i * 30 * SLANT, code = bindingOf(settings.controls, this.device, a.id), gw = glyphWidth(code, 24, style);
      glyph(g, code, rx + 64 - gw, ry, { h: 24, style });
      text(g, a.label, rx + 80, ry + 1, { size: 18, font: s => F.body(s, 600), baseline: 'middle', max: 190 });
    });
    g.restore();
  }
}
