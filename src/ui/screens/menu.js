// Main menu. Opens screens by these registered names: 'modeSelect', 'training', 'howToPlay', 'viewer', 'settings'.
// A name that is not registered answers with a message instead of failing.
import { Screen } from '../screen.js';
import { Button } from '../widgets.js';
import { Logo } from '../logo.js';
import { Showcase } from '../showcase.js';
import { slab, sprites, text, textWidth } from '../draw.js';
import { C, F, SLANT, clamp01, ease } from '../theme.js';

const LOGO_SCALE = 0.36;
const ITEMS = [
  { label: 'Versus', screen: 'modeSelect', icon: 'swords', info: 'One on one, free-for-all or two against two. Bots take any empty place.' },
  { label: 'Training', screen: 'training', icon: 'target', info: 'A patient dummy, frame data, hitboxes and slow motion.' },
  { label: 'How to play', screen: 'howToPlay', icon: 'book', info: 'Eight short lessons, shown by the real game.' },
  { label: 'Animation viewer', screen: 'viewer', icon: 'film', info: 'Every fighter, every move, frame by frame.' },
  { label: 'Settings', screen: 'settings', icon: 'gear', info: 'Sound, picture, controls.' },
];

/** Flat pictures for the menu slabs, in a 40×40 box around the origin. */
const ICONS = {
  swords(g) {
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1); g.rotate(Math.PI / 4);
      g.beginPath(); g.moveTo(-3.2, 9); g.lineTo(-3.2, -17); g.lineTo(0, -22); g.lineTo(3.2, -17); g.lineTo(3.2, 9); g.closePath(); g.fill();
      g.fillRect(-8, 9.5, 16, 3.6); g.fillRect(-2.2, 13, 4.4, 8);
      g.restore();
    }
  },
  target(g) {
    g.beginPath();
    for (const [r, hole] of [[19, 0], [14, 1], [9, 0], [4, 1]]) { g.moveTo(r, 0); g.arc(0, 0, r, 0, Math.PI * 2, !!hole); }
    g.fill();
  },
  book(g) {
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 1.5, -11); g.quadraticCurveTo(s * 10, -17, s * 19, -13); g.lineTo(s * 19, 12); g.quadraticCurveTo(s * 10, 8, s * 1.5, 15); g.closePath(); g.fill(); }
  },
  film(g) {
    // A running figure on three overlapping cels: bones and joints.
    g.lineCap = 'round'; g.lineWidth = 4;
    const bone = pts => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    bone([[3, -8], [-1, 4], [8, 9], [5, 19]]); bone([[-1, 4], [-8, 10], [-17, 10]]); bone([[3, -7], [12, -2], [17, -8]]); bone([[2, -7], [-8, -5], [-11, 3]]);
    g.beginPath(); g.arc(6, -15, 5, 0, Math.PI * 2); g.fill();
    g.lineCap = 'butt';
  },
  gear(g) {
    g.beginPath();
    for (let i = 0; i < 32; i++) { const a = (i - 0.5) / 32 * Math.PI * 2, r = i % 4 < 2 ? 19 : 14; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.moveTo(6, 0); g.arc(0, 0, 6, 0, Math.PI * 2, true); g.fill();
  },
};

/** A menu slab: custom lettering on the left, its picture on the right. */
class MenuItem extends Button {
  draw(g, alpha) {
    super.draw(g, alpha);
    const f = clamp01(this.focus.at(alpha)), beat = this.focused ? Math.sin(this.screen.t * 0.09) : 0;
    g.save();
    this.nudge(g, f);
    g.translate(this.x + this.w - this.h * SLANT - this.h * 0.52, this.cy);
    const s = this.h / 64 * (1 + 0.12 * f + 0.03 * beat);
    g.scale(s, s);
    g.rotate(beat * 0.05);
    // Two baked pictures, faded over: the icon changes colour with the focus.
    const before = g.globalAlpha;
    for (const [color, a] of [['#8D79C4', 1 - f], [C.ink, f]]) {
      if (a <= 0.01) continue;
      const pic = sprites.get(`menu-${this.icon}-${color}`, 60, 60, p => { p.translate(30, 30); p.scale(1.25, 1.25); p.fillStyle = p.strokeStyle = color; ICONS[this.icon](p); });
      g.globalAlpha = before * a;
      g.drawImage(pic.canvas, -24, -24, 48, 48);
    }
    g.restore();
  }
}

/** The fighter changes with every visit. */
let visit = Math.floor(Math.random() * 6);

export class MenuScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'menu';
    this.hints = [['back', 'Title']];
  }

  enter() {
    this.show = new Showcase(this.app, visit++);
    this.resized();
    this.app.audio.music('menu');
    // The left ends of the slabs form one line that leans like the type: every row starts a little further left.
    let y = 222;
    for (const item of ITEMS) {
      const first = item === ITEMS[0], h = first ? 86 : 60, x = 150 - (y - 222) * SLANT;
      this.add(new MenuItem({ ...item, x, y, w: first ? 480 : 440, h, big: true, size: h * 0.45, keep: h * 0.85, sound: first ? 'ui.start' : 'ui.ok', onPress: () => this.choose(item) }));
      y += h + 12;
    }
  }

  resume() { this.show.pick(visit++); }

  resized() {
    this.logo = new Logo(this.app.scale * LOGO_SCALE);
    this.show.resized();
  }
  repaint() { this.resized(); this.show.repaint(); }

  choose(item) {
    if (!this.app.classes[item.screen]) { this.app.toast(`${item.label} is not part of this build.`, 'warn'); return; }
    this.app.open(item.screen);
  }

  update() { super.update(); this.show.update(); this.app.invalidate(); }

  drawWorld(ctx, alpha) { super.drawWorld(ctx, alpha); this.show.draw(ctx, alpha); }

  drawUi(g, alpha) {
    const t = this.t + alpha, p = ease.out(clamp01((t - 2) / 14));
    g.save();
    g.globalAlpha = p;
    g.translate(92, 34 - (1 - p) * 60);
    g.scale(LOGO_SCALE, LOGO_SCALE);
    this.logo.draw(g, Infinity, this.app.clock + alpha);
    g.restore();
    this.show.drawName(g, t);
    this.drawWidgets(g, alpha);
    if (this.current) {
      const q = ease.out(clamp01((t - 16) / 14)), font = s => F.body(s, 600), w = textWidth(font(17), this.current.info) + 60;
      g.save();
      g.globalAlpha = q;
      slab(g, 52 - (1 - q) * 60, 670, w, 40, { fill: C.ink, alpha: 0.82 });
      text(g, this.current.info, 82 - (1 - q) * 60, 691, { size: 17, font, baseline: 'middle' });
      g.restore();
    }
    this.drawHints(g);
  }
}
