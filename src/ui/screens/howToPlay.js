// How to Play: eight short pages. A window shows the real game doing what the page explains, and the buttons of the player's own controls light up
// with every press of the script.
//
//   in    { page? }   0..7, default 0
//   out   back, or app.open('training')
import { Screen } from '../screen.js';
import { Tabs } from '../widgets.js';
import { Studio } from '../studio.js';
import { LESSONS } from '../lessons.js';
import { playingDevice, padStyleOf } from '../keys.js';
import { bindingOf, glyph } from '../glyphs.js';
import { letterWidth } from '../lettering.js';
import { heading, lettering, slab, slabPath, text, wrap } from '../draw.js';
import { C, F, PLAYER_COLORS, SLANT, clamp01, ease, fade } from '../theme.js';
import { damageRgb } from '../../data/tuning.js';
import { getStage } from '../../data/stages/index.js';
import { STAGE } from '../director.js';

const X = 54, Y = 164, W = 788, H = 440, BOTTOM = Y + H, LEAN = H * SLANT, SCALE = W / 1280;
const left = y => X + (BOTTOM - y) * SLANT;
/** Left edge of the words beside the window, and their width. */
const words = y => left(y) + W - LEAN + 34, WORDS_W = 372;

export class HowToPlayScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'settings';
    this.hints = [['alt', 'Practice'], ['back', 'Back']];
    this.out = { x: 0, y: 0 };
  }

  async load({ page = 0 }) {
    this.page = Math.max(0, Math.min(LESSONS.length - 1, page));
    this.studio = new Studio(this.app.settings);
    await this.app.breathe();
    this.studio.play(LESSONS[this.page]);
    await this.app.breathe();
  }

  enter() {
    this.app.audio.music('menu');
    this.tabs = this.add(new Tabs({ x: 92, y: 104, w: 1136, h: 38, items: LESSONS.map((l, i) => `${i + 1} ${l.tab}`), index: this.page, hints: [['lr', 'Page']], onChange: i => this.turn(i) }), 2);
    this.shownAt = 0;
  }

  leave() { this.studio.dispose(); }
  repaint() { this.studio.repaint(); }

  turn(i) { this.page = i; this.shownAt = this.t; this.studio.play(LESSONS[i]); }

  action(a) {
    if (a.type === 'ok' && !a.repeat) { if (this.page < LESSONS.length - 1) this.tabs.go(1); else this.practice(); return true; }
    if (a.type === 'alt' && !a.repeat) { this.practice(); return true; }
    return super.action(a);
  }
  pointer(kind, x, y, d) {
    if (kind === 'wheel') { const i = this.page + d; if (i >= 0 && i < LESSONS.length) this.tabs.select(i); return; }
    super.pointer(kind, x, y, d);
  }
  practice() { this.app.play('ui.ok'); this.app.open('training'); }

  update() { super.update(); this.studio.update(); this.app.invalidate(); }

  // ---- window ----------------------------------------------------------------------------------------------------------------

  drawWorld(ctx, alpha) {
    super.drawWorld(ctx, alpha);
    const p = ease.out(clamp01((this.t + alpha - 2) / 14)), { studio } = this;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate((p - 1) * 160, 0);
    slab(ctx, X - 11, Y + 9, W, H, { fill: C.violet });
    slab(ctx, X, Y, W, H, { fill: C.ink, edge: C.ink, edgeW: 5 });
    slabPath(ctx, X, Y, W, H); ctx.clip();
    ctx.translate(X, Y + H / 2 - 360 * SCALE); ctx.scale(SCALE, SCALE);
    studio.draw(ctx, alpha);
    ctx.restore();
    if (studio.cut > 0) this.drawCut(ctx, studio.cut);
  }

  /** Between two runs: a slab of ink with a coral edge slides through the window. */
  drawCut(ctx, k) {
    const e = k < 1 ? k * k * (3 - 2 * k) : 1, w = (W - LEAN + 30) * e;
    ctx.save();
    slabPath(ctx, X, Y, W, H); ctx.clip();
    slab(ctx, X - 10, Y, w + LEAN + 22, H, { fill: C.coral });
    slab(ctx, X - 10, Y, w + LEAN, H, { fill: C.ink });
    ctx.restore();
  }

  // ---- interface --------------------------------------------------------------------------------------------------------------------

  drawUi(g, alpha) {
    const t = this.t + alpha;
    heading(g, 'How to play', 84, 70, { t, size: 44 });
    if (this.studio.cut < 0.6) { this.drawNumbers(g, alpha); this.drawCombo(g, alpha); }
    this.drawCaption(g, alpha);
    this.drawWords(g, t);
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }

  /** Damage over the heads, and stocks where they matter. */
  drawNumbers(g, alpha) {
    const { studio } = this, { match, lesson } = studio, marks = [];
    match.fighters.forEach((f, i) => {
      if (!studio.present(i) || (!i && !f.damage && !lesson.stocks)) return;
      const p = studio.toView(f.px + (f.x - f.px) * alpha, f.py + (f.y - f.py) * alpha, alpha, this.out), zoom = studio.camera.zoom * SCALE;
      marks.push({ f, i, x: X + p.x * SCALE, y: Y + H / 2 + (p.y - 360) * SCALE - 160 * zoom - 10 });
    });
    if (marks.length === 2 && Math.abs(marks[0].y - marks[1].y) < 40) { // side by side, not on top of each other
      const [a, b] = marks, gap = 84 - Math.abs(a.x - b.x), way = a.x <= b.x ? 1 : -1;
      if (gap > 0) { a.x -= way * gap / 2; b.x += way * gap / 2; }
    }
    for (const { f, i, x, y } of marks) {
      if (x < left(y) + 30 || x > left(y) + W - LEAN - 30 || y < Y + 18) continue;
      const kick = studio.kick[i] / 14, size = 25 * (1 + 0.5 * kick * kick), color = kick > 0.8 ? '#FFFFFF' : `rgb(${damageRgb(f.damage).join(',')})`;
      lettering(g, `${Math.round(f.damage)}%`, x + Math.sin(studio.kick[i] * 2.4) * kick * 7, y, { size, color, outline: 4, align: 'center', outlineColor: f.damage > 150 ? '#FFE3CC' : C.ink });
      if (lesson.stocks) for (let k = 0; k < lesson.stocks; k++) slab(g, x - lesson.stocks * 10 + k * 20, y + 8, 17, 10, { fill: k < f.stocks ? PLAYER_COLORS[i] : fade(C.ink, 0.5), edge: C.ink, edgeW: 2 });
    }
  }

  /** The string counter, as in training. */
  drawCombo(g, alpha) {
    const { combo } = this.studio.director.foe;
    if (!this.studio.lesson.combo || combo.hits < 2) return;
    const y = Y + 60, x = left(y) + W - LEAN - 40, kick = this.studio.kick[1] / 14, label = combo.true ? 'True combo' : 'Could have dodged';
    lettering(g, `${combo.hits} hits`, x, y, { size: 30 * (1 + 0.3 * kick), align: 'right', outline: 5, color: C.gold });
    const w = letterWidth(label.toUpperCase(), 14) + 34;
    slab(g, x - w + 6, y + 10, w, 26, { fill: combo.true ? C.teal : C.coral, edge: C.ink, edgeW: 3 });
    lettering(g, label, x - w / 2 + 5, y + 30, { size: 14, align: 'center', color: C.ink });
  }

  /** What is happening right now. */
  drawCaption(g, alpha) {
    const { text: str, t } = this.studio.director.caption, k = 1 - this.studio.cut;
    if (!str || k <= 0) return;
    const p = ease.back(clamp01((t + alpha) / 8)), size = 24, w = letterWidth(str.toUpperCase(), size) + 64, h = 48, y = BOTTOM - h - 18, x = left(y + h) + 12;
    g.save();
    g.globalAlpha = Math.min(clamp01(p * 2), k);
    g.translate((1 - p) * -60, 0);
    slab(g, x - 6, y + 5, w, h, { fill: C.gold });
    slab(g, x, y, w, h, { fill: C.ink, lit: true });
    lettering(g, str, x + w / 2, y + h / 2 + size / 2, { size, align: 'center' });
    g.restore();
  }

  drawWords(g, t) {
    const lesson = LESSONS[this.page], p = ease.out(clamp01((t - Math.max(8, this.shownAt)) / 12));
    if (p <= 0) return;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 70, 0);
    // One slab behind everything: the sky is too colourful to read on.
    slab(g, words(BOTTOM) - 22, Y, WORDS_W + 44 + LEAN, H, { fill: C.night, alpha: 0.9, lit: true, print: 0.06 });
    let y = Y + 46;
    lettering(g, lesson.title, words(y), y, { size: 26, max: WORDS_W - 8, color: C.gold });
    y += 33;
    const css = F.body(17);
    for (const line of wrap(css, lesson.text, WORDS_W - 6)) { g.font = css; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = C.paper; g.fillText(line, words(y), y); y += 23.5; }
    y = this.drawKeys(g, lesson, y - 4);
    if (lesson.picture === 'scale') this.drawScale(g, y + 24); else if (lesson.picture === 'arena') this.drawArena(g, y + 8);
    const tip = F.body(15, 600), lines = wrap(tip, lesson.tip, WORDS_W - 40), ty = BOTTOM - 12 - lines.length * 19;
    slab(g, words(BOTTOM - 14) + 2, ty - 8, 7, lines.length * 19 + 8, { fill: C.gold });
    lines.forEach((line, i) => { const yy = ty + 10 + i * 19; g.font = tip; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = C.mute; g.fillText(line, words(yy) + 18, yy); });
    g.restore();
  }

  /** Rows of buttons. The player's own ones, whatever he plays with and wherever he put them. */
  drawKeys(g, lesson, y) {
    const { controls } = this.app.settings, device = playingDevice(), style = padStyleOf(device), bits = this.studio.director.bits[0], h = 40, step = 45;
    lesson.keys.forEach((row, r) => {
      const list = row.all ?? row.any, { studio } = this, codes = list.map(a => [a, bindingOf(controls, device, a === 'side' ? (bits & 1 ? 'left' : 'right') : a)]);
      const glowing = list.map(a => (a === 'side' ? Math.max(studio.held('left'), studio.held('right')) : studio.held(a)));
      const on = this.studio.lesson === lesson && this.studio.rows[r] > 0, x = words(y + h);
      slab(g, x - 8, y, WORDS_W + 6, h, { fill: on ? C.coral : C.ink, alpha: on ? 1 : 0.55, lit: on });
      let cx = words(y + h / 2) + 8;
      codes.forEach(([, code], i) => {
        if (i && row.all) { lettering(g, '+', cx, y + h / 2 + 6, { size: 12, color: on ? C.ink : C.mute }); cx += 17; }
        cx += glyph(g, code, cx, y + h / 2, { h: 29, style, down: glowing[i] > 0 ? 1 : 0 }) + (row.all ? 8 : 4);
      });
      const at = Math.max(cx + 4, words(y + h / 2) + 108);
      text(g, row.label, at, y + h / 2 + 1, { size: 17, font: s => F.body(s, 600), baseline: 'middle', color: on ? C.ink : C.paper, max: words(y + h / 2) + WORDS_W - 14 - at });
      y += step;
    });
    return y;
  }

  /** From white to dark red: the colours of danger, with a pointer at the damage of the partner in the window. */
  drawScale(g, y) {
    const n = 22, h = 34, w = WORDS_W - 26, x = words(y + h), { foe } = this.studio.director, at = Math.min(1, foe.damage / 220);
    for (let i = 0; i < n; i++) slab(g, x + i * (w / n), y, w / n + h * SLANT - 2.5, h, { fill: `rgb(${damageRgb(i / (n - 1) * 220).join(',')})` });
    const px = words(y) + at * (w - 6) + 4;
    g.beginPath(); g.moveTo(px, y - 3); g.lineTo(px - 9, y - 18); g.lineTo(px + 11, y - 18); g.closePath(); g.fillStyle = C.paper; g.fill();
    for (const [v, label] of [[0, '0%'], [0.455, '100%'], [0.91, '200%']]) text(g, label, words(y + h + 18) + 6 + v * (w - 10), y + h + 20, { size: 16, color: C.mute, align: v ? 'center' : 'left' });
  }

  /** The arena from far away: the stage in the middle, and a line on every side. */
  drawArena(g, y) {
    const b = getStage(STAGE).blast, k = 0.066, cx = words(y + 60) + 178, cy = y + 74, l = cx + b.l * k, r = cx + b.r * k, t = cy + b.t * k + 12, d = cy + b.b * k + 12, dash = 9, shift = (this.t * 0.2) % (dash * 2);
    g.fillStyle = fade(C.ink, 0.45); g.fillRect(l, t, r - l, d - t);
    g.fillStyle = C.coral;
    for (let x = l + shift; x < r; x += dash * 2) { g.fillRect(x, t - 1.5, Math.min(dash, r - x), 3); g.fillRect(x, d - 1.5, Math.min(dash, r - x), 3); }
    for (let v = t + shift; v < d; v += dash * 2) { g.fillRect(l - 1.5, v, 3, Math.min(dash, d - v)); g.fillRect(r - 1.5, v, 3, Math.min(dash, d - v)); }
    g.fillStyle = C.paper;
    for (const p of getStage(STAGE).platforms) g.fillRect(cx + p.x0 * k, cy + 12 + p.y * k, (p.x1 - p.x0) * k, p.solid ? 11 : 3);
    const beat = 4 * Math.sin(this.t * 0.12);
    g.fillStyle = C.gold;
    for (const [ax, ay, dx, dy] of [[l - 13 - beat, (t + d) / 2, -1, 0], [r + 13 + beat, (t + d) / 2, 1, 0], [cx, t - 12 - beat, 0, -1], [cx, d + 12 + beat, 0, 1]]) {
      g.beginPath(); g.moveTo(ax + dx * 8, ay + dy * 8); g.lineTo(ax - dx * 4 - dy * 7, ay - dy * 4 + dx * 7); g.lineTo(ax - dx * 4 + dy * 7, ay - dy * 4 - dx * 7); g.closePath();
      g.fill();
    }
  }
}
