// A short question on top of everything. Opened by `app.ask({ title, text, options })`:
//   options   [[value, label], ...]; the first one has the focus. "Back" answers undefined.
//   tone      'warn' (gold) or 'bad' (coral) bar on the left
import { Screen } from '../screen.js';
import { Button } from '../widgets.js';
import { lettering, paragraph, slab, text, wrap } from '../draw.js';
import { C, F, clamp01, ease, fade } from '../theme.js';

const W = 640;

export class DialogScreen extends Screen {
  constructor(app) { super(app); this.overlay = true; this.hints = [['back', 'Cancel']]; this.answered = false; }

  enter({ title, text: body = '', options }) {
    this.title = title;
    this.body = body;
    this.bodyLines = body ? wrap(F.body(19), body, W - 130).length : 0;
    this.h = 148 + this.bodyLines * 27 + (this.bodyLines ? 18 : 0);
    this.y = Math.round(360 - this.h / 2);
    this.x = (1280 - W) / 2;
    const bw = (W - 110 - (options.length - 1) * 14) / options.length;
    options.forEach(([value, label], i) => this.add(new Button({
      x: this.x + 46 + i * (bw + 14), y: this.y + this.h - 70, w: bw, h: 46, label, onPress: () => this.answer(value),
    }), 2 + i * 2));
  }

  answer(value) {
    if (this.answered) return;
    this.answered = true;
    this.app.back(undefined, { wipe: false });
    this.params.done(value);
  }

  leave() { if (!this.answered) { this.answered = true; this.params.done(undefined); } }
  goBack() { this.app.play('ui.back'); this.answer(undefined); }

  drawUi(g, alpha) {
    const t = this.t + alpha, p = clamp01(t / 9), k = ease.back(p), { x, y, h } = this;
    g.fillStyle = fade(C.ink, 0.62 * p);
    g.fillRect(-20, -20, 1320, 760);
    g.save();
    g.globalAlpha = clamp01(p * 2);
    g.translate((1 - k) * -80, 0);
    slab(g, x - 14, y + 10, W, h, { fill: this.params.tone === 'bad' ? C.coral : C.gold });
    slab(g, x, y, W, h, { fill: C.night, edge: C.ink, edgeW: 3, lit: true, print: 0.1 });
    if (this.title.length < 26) lettering(g, this.title, x + 66, y + 58, { size: 28, max: W - 150 });
    else text(g, this.title, x + 66, y + 56, { size: 30, max: W - 140 });
    if (this.body) paragraph(g, this.body, x + 60, y + 94, W - 130, { size: 19, color: C.paper, line: 27 / 19 });
    g.restore();
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }
}
