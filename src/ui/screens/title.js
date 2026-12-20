// Title: the two halves of the logo slam together in front of the cracked sun, then the game waits for any key.
import { Screen } from '../screen.js';
import { IMPACT, LOGO_H, LOGO_W, Logo } from '../logo.js';
import { lettering, slab, text, textWidth } from '../draw.js';
import { glyph, glyphWidth } from '../glyphs.js';
import { letterWidth } from '../lettering.js';
import { C, F, clamp01, ease, fade, phase } from '../theme.js';
import { input } from '../../input/index.js';

const SCALE = 0.85, X = 640 - LOGO_W * SCALE / 2 + 6, Y = 62;
/** The logo starts when the curtain is open; PROMPT is when the player is asked for a key. */
const START = 12, HIT = START + IMPACT, PROMPT = HIT + 34;

export class TitleScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'title';
    this.hints = [];
    this.flash = 0;
    this.left = 0;              // ticks since a key was pressed
    this.heard = 0;             // ticks since then during which sound was running
    this.gone = false;
  }

  enter() { this.resized(); this.app.audio.music('menu'); }
  resume() { this.t = PROMPT + 40; this.left = 0; this.gone = false; } // back from the menu: no second show

  resized() { this.logo = new Logo(this.app.scale * SCALE); }

  action(a) {
    if (a.repeat || this.left) return true;
    if (['up', 'down', 'left', 'right'].includes(a.type)) return true; // a drifting stick must not start the game
    this.start();
    return true;
  }

  pointer(kind) { if (kind === 'down' && !this.left) this.start(); }

  start() {
    this.left = 1;
    this.t = Math.max(this.t, HIT + 60);
    this.app.play('ui.start');
    this.app.backdrop.strike(1);
    this.app.shake(7);
  }

  update() {
    super.update();
    if (this.t === HIT) {
      this.flash = 1;
      this.app.shake(20);
      this.app.backdrop.strike(1);
      this.app.play('hit.hammer.3', { vol: 0.8 });
    }
    this.flash = this.flash > 0.03 ? this.flash * 0.72 : 0;
    // The first key press also starts the sound engine, which stalls the page for a moment. The curtain waits for that behind
    // the blinking prompt, so that it never stutters; without any sound device it goes on after half a second.
    if (this.left && ++this.left >= 10 && !this.gone && (this.left > 30 || this.heard > 5)) this.gone = this.app.open('menu');
    this.heard = this.left && this.app.audio.ready ? this.heard + 1 : 0;
    if (this.t > HIT && this.app.clock % 170 < 14 && this.app.clock % 170 === 1) this.app.backdrop.strike(0.55);
    this.app.invalidate(); // the logo is alive all the time
  }

  drawUi(g, alpha) {
    const t = this.t + alpha - START, hit = t - IMPACT;
    g.save();
    g.translate(X, Y);
    g.scale(SCALE, SCALE);
    if (hit >= 0 && hit < 22) this.drawShock(g, hit);
    if (this.left) { const k = 1 + 0.03 * Math.sin(clamp01(this.left / 10) * Math.PI); g.translate(LOGO_W / 2 * (1 - k), LOGO_H / 2 * (1 - k)); g.scale(k, k); }
    this.logo.draw(g, t, this.left ? this.left : this.app.clock + alpha);
    g.restore();

    this.drawTagline(g, hit - 14);
    this.drawPrompt(g, this.t + alpha - PROMPT);
    if (this.flash) {
      // With reduced flashes the same moment is a soft warm veil instead of a white frame.
      g.fillStyle = this.app.settings.reduceFlash ? fade('#FFD58A', this.flash * 0.22) : fade('#FFFFFF', this.flash * 0.85);
      g.fillRect(-20, -20, 1320, 760);
    }
  }

  /** Hand-cut shock ring that bursts from the crack. */
  drawShock(g, t) {
    const p = t / 22, r = 60 + ease.outQuint(p) * 760, w = (1 - p) ** 1.5 * 70;
    g.save();
    g.translate(LOGO_W * 0.5, LOGO_H * 0.5);
    g.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = r + (i % 2 ? 16 : -12); g.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.8); }
    for (let i = 48; i >= 0; i--) { const a = i / 48 * Math.PI * 2, q = r - w + (i % 2 ? -8 : 10); g.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.8); }
    g.fillStyle = fade(C.paper, 0.9 * (1 - p));
    g.fill('evenodd');
    g.restore();
  }

  drawTagline(g, t) {
    const p = ease.out(clamp01(t / 16));
    if (p <= 0) return;
    const str = 'Every hit makes the next one hit harder', font = F.display(25), w = textWidth(font, str) + 92;
    g.save();
    g.globalAlpha = p;
    slab(g, 640 - w / 2 - (1 - p) * 160, 487, w, 40, { fill: C.ink, alpha: 0.86, print: 0.25 });
    text(g, str, 640 - (1 - p) * 90, 508, { size: 25, align: 'center', baseline: 'middle', color: C.paper });
    g.restore();
  }

  drawPrompt(g, t) {
    if (t <= 0) return;
    const p = ease.back(phase(t, 0, 14)), beat = 0.5 + 0.5 * Math.sin(t * 0.085), go = this.left > 0;
    const { type, style } = input.last, code = type === 'gamepad' ? 'B0' : type === 'mouse' ? 'mouse' : 'Space';
    const str = type === 'gamepad' ? 'PRESS ANY BUTTON' : type === 'mouse' ? 'CLICK TO START' : 'PRESS ANY KEY';
    const size = 30, tw = letterWidth(str, size), gw = glyphWidth(code, 38, style), w = tw + gw + 104, x = 640 - w / 2, y = 572;
    if (go && !this.app.settings.reduceFlash && this.left % 4 < 2) return; // blinks when accepted
    g.save();
    g.globalAlpha = clamp01(t / 8);
    g.translate(640, y + 30); g.scale(p, p); g.translate(-640, -y - 30);
    slab(g, x - 8, y + 6, w, 60, { fill: C.coral });
    slab(g, x, y, w, 60, { fill: go ? '#FFFFFF' : C.gold, print: 0.5, lit: true, bolt: 10 });
    glyph(g, code, x + 36, y + 31 - beat * 2, { h: 38, style, down: go ? 1 : beat > 0.96 ? 1 : 0 });
    lettering(g, str, x + 54 + gw, y + 45, { size, color: C.ink });
    g.restore();

    text(g, 'Alt + Enter', 34, 694, { size: 16, color: C.gold });
    text(g, 'Fullscreen', 34 + textWidth(F.display(16), 'Alt + Enter') + 8, 694, { size: 16, font: F.body, color: C.paper });
    text(g, 'One to four players, keyboard and gamepads', 1246, 694, { size: 16, font: F.body, color: C.paper, align: 'right' });
  }
}
