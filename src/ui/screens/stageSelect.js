// Stage select: five diagonal windows across the view, four live stages and the wild card. The chosen window opens, the others make room.
// The pictures behind the windows never change their size, so moving along feels like pulling a curtain aside.
//
//   in    { config }    from character select: rules and `slots`. With mode 'training' a training match is set up
//   out   app.go('match', { config })    a complete MatchConfig: plus stageId and a fresh seed
//
// The miniatures take a moment to paint. They are kept for the whole visit, so only the first time has to wait.
import { Screen } from '../screen.js';
import { bust, drawBust } from '../cast.js';
import { drawHintBar, lastDevice, layoutHints, menuCodes, padStyleOf } from '../keys.js';
import { Word } from '../announce.js';
import { glyph, glyphWidth } from '../glyphs.js';
import { letterWidth } from '../lettering.js';
import { heading, lettering, slab, slabPath, sprites, text } from '../draw.js';
import { C, F, PLAYER_COLORS, SLANT, Spring, TEAM_COLORS, clamp01, ease, fade, makeCanvas, shade } from '../theme.js';
import { getCharacter } from '../../data/characters.js';
import { STAGE_IDS, getStage } from '../../data/stages/index.js';
import { drawStageThumb, prepareStageThumb } from '../../render/stages/index.js';

const RANDOM = 'random', LIST = [...STAGE_IDS, RANDOM];
const TOP = 116, H = 432, LEAN = H * SLANT, GAP = 8, WIDE = 620, PLAY = 30;
/** The windows bleed off both sides of the view. */
const X0 = -LEAN - 6, FREE = 1280 + LEAN + 12 - GAP * (LIST.length - 1), NARROW = (FREE - WIDE) / (LIST.length - 1);
/** Every picture is as large as the widest window, with a little room to grow. */
const PIC_W = WIDE + LEAN + PLAY * 2, PIC_H = H + PLAY;
/** Others than the chosen one are painted again every so many frames, in turns. */
const REST = 3;
const KINDS = { competitive: ['Competitive', C.teal], casual: ['Casual', C.coral], random: ['Wild card', C.violet] };
const TRAITS = {
  sunspire: ['Flat ground', 'Two ledges', 'No surprises'], observatory: ['One long floor', 'No ledges', 'No surprises'],
  foundry: ['Moving platforms', 'Gusts of wind'], lantern: ['Two islands', 'The bridge collapses now and then'], random: ['One of the four', 'Nobody to blame'],
};
const painted = new Set();

export class StageSelectScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'select';
    this.turn = 0;
    this.shownAt = 0;
    this.chosen = 0;                                             // tick of the decision, 0 = still choosing
    this.flash = 0;
  }

  async load({ config }) {
    this.config = config;
    const last = this.app.settings.recall('stage', STAGE_IDS[0]);
    this.index = Math.max(0, LIST.indexOf(last));
    this.on = LIST.map((_, i) => new Spring(i === this.index ? 1 : 0, 0.2, 0.66));
    for (const id of STAGE_IDS) if (!painted.has(id)) { prepareStageThumb(id); painted.add(id); await this.app.breathe(); }
    for (const s of config.slots) { const known = sprites.map.size; bust(s.charId, s.color, 92, 62); if (sprites.map.size > known) await this.app.breathe(); }
    this.resized();
  }

  resized() { this.word = new Word('?', 190, 'gold', Math.min(2, this.app.scale)); this.pics = null; }
  enter() { this.app.audio.music('menu'); }
  leave() { for (const p of this.pics ?? []) p.canvas.width = 0; }

  get id() { return LIST[this.index]; }
  get stage() { return this.id === RANDOM ? null : getStage(this.id); }

  // ---- input --------------------------------------------------------------------------------------------------------------

  action(a) {
    if (this.chosen) return true;
    if (['left', 'right', 'tabL', 'tabR'].includes(a.type)) { this.select((this.index + (a.type === 'right' || a.type === 'tabR' ? 1 : -1) + LIST.length) % LIST.length); return true; }
    if (a.type === 'ok' || a.type === 'start') { if (!a.repeat) this.choose(); return true; }
    if (a.type === 'back' && !a.repeat) this.goBack();
    return true;
  }

  select(i) {
    if (i === this.index) return;
    this.index = i;
    this.shownAt = this.t;
    this.app.play('ui.move', { x: this.boxes()[i].x + 200 });
    this.app.invalidate();
  }

  pointer(kind, x, y) {
    if (this.chosen) return;
    if (kind === 'menu') { this.goBack(); return; }
    const l = x - (TOP + H - y) * SLANT, i = y >= TOP && y < TOP + H ? this.boxes().findIndex(b => l >= b.x && l < b.x + b.vis) : -1, hint = kind === 'up' ? this.hintAt(x, y) : '';
    if (hint) { this.action({ type: { lr: 'right' }[hint] ?? hint, device: 'kb1', repeat: false }); return; }
    if (kind === 'down') { this.fresh = i >= 0 && i !== this.index; if (i >= 0) this.select(i); } else if (kind === 'up' && ((i >= 0 && !this.fresh) || (y > TOP + H + 16 && y < 660 && x > 960))) this.choose();
  }

  goBack() {
    this.app.play('ui.back');
    this.app.settings.remember('stage', this.id);
    if (this.app.stack.length > 1) this.app.back(); else this.app.go('charSelect', { config: this.config });
  }

  choose() {
    this.chosen = this.t;
    this.flash = 1;
    this.app.settings.remember('stage', this.id);
    this.app.play('ui.start');
    this.app.shake(10);
    this.app.backdrop.strike(1);
    this.app.go('match', { config: this.build() });
  }

  build() {
    const { config } = this, training = config.mode === 'training', stageId = this.stage?.id ?? STAGE_IDS[Math.floor(Math.random() * STAGE_IDS.length)], seed = (Math.random() * 2 ** 32) >>> 0;
    if (!training) return { ...config, stageId, seed, countdown: true };
    return {
      ...config, stageId, seed, stocks: 0, timeLimit: 0, countdown: false, weapons: false, gadgets: false, friendlyFire: false,
      slots: config.slots.map((s, i) => (i ? s : { ...s, weapon: getCharacter(s.charId).weapons[0] })), // the player starts armed, the panel changes the rest
    };
  }

  // ---- clock -----------------------------------------------------------------------------------------------------------------

  update() {
    super.update();
    let moving = this.t < 40 || this.t - this.shownAt < 24 || this.id === RANDOM;
    this.on.forEach((s, i) => { s.target = i === this.index ? (this.chosen ? 9 : 1) : 0; if (s.update()) moving = true; });
    if (this.flash) { this.flash = this.flash > 0.03 ? this.flash * 0.82 : 0; moving = true; }
    if (moving) this.app.invalidate();
  }

  boxes(alpha = 1) {
    const on = this.on.map(s => Math.max(0, s.at(alpha))), sum = on.reduce((a, b) => a + b, 0) || 1, most = Math.max(...on), squeeze = clamp01((most - 1) / 8); // after the decision one window takes everything
    let x = X0;
    return on.map(k => {
      const open = NARROW + (WIDE - NARROW) * k / sum, vis = open + (FREE * k / sum - open) * squeeze, box = { x, vis, k: Math.min(1, k / sum), mid: 0 };
      box.mid = (Math.max(0, x + LEAN / 2) + Math.min(1280, x + LEAN / 2 + vis)) / 2; // middle of what can be seen, at half height
      x += vis + GAP;
      return box;
    });
  }

  // ---- drawing ------------------------------------------------------------------------------------------------------------------

  /** Paint the miniatures: the chosen one every frame, the others in turns. */
  refresh(px) {
    if (!this.pics || this.pics[0].scale !== px) this.pics = STAGE_IDS.map(() => ({ ...makeCanvas(PIC_W, PIC_H, px), scale: px, fresh: false }));
    this.turn++;
    const others = STAGE_IDS.map((_, i) => i).filter(i => i !== this.index), next = this.turn % REST === 0 ? others[(this.turn / REST) % others.length] : -1;
    this.pics.forEach((p, i) => {
      if (p.fresh && i !== this.index && i !== next) return;
      drawStageThumb(p.g, STAGE_IDS[i], PIC_W, PIC_H, this.t);
      p.fresh = true;
    });
  }

  drawWorld(ctx, alpha) {
    super.drawWorld(ctx, alpha);
    this.refresh(this.app.worldCanvas.width / 1280);
    const t = this.t + alpha, boxes = this.boxes(alpha);
    LIST.forEach((_, i) => { if (i !== this.index) this.drawWindow(ctx, i, boxes[i], t); });
    this.drawWindow(ctx, this.index, boxes[this.index], t);
  }

  drawWindow(ctx, i, { x, vis, k, mid }, t) {
    const p = ease.out(clamp01((t - 1 - i * 2) / 13)), grow = 9 * k, w = vis + LEAN, y = TOP - grow, h = H + grow * 2, x0 = x - grow * SLANT - grow * 0.5, w0 = w + grow * 2 * SLANT + grow;
    if (p <= 0) return;
    ctx.save();
    ctx.translate((1 - p) * (i < 2 ? -300 : 300), 0);
    ctx.globalAlpha = p;
    if (k > 0.02) {
      ctx.globalAlpha = p * k;
      slab(ctx, x0 - 10, y + 9, w0, h, { fill: C.coral });
      slab(ctx, x0, y, w0, h, { fill: C.gold, edge: C.gold, edgeW: 5 });
      ctx.globalAlpha = p;
    }
    slabPath(ctx, x0, y, w0, h); ctx.clip();
    if (LIST[i] === RANDOM) this.drawWild(ctx, mid, y, t, k);
    else { // after the decision the window grows beyond its picture, which then comes closer
      const z = Math.max(1, (vis + LEAN + 24) / PIC_W), base = TOP + H / 2;
      ctx.drawImage(this.pics[i].canvas, mid - PIC_W / 2 * z, base - PIC_H / 2 * z, PIC_W * z, PIC_H * z);
    }
    if (k < 0.99) { ctx.fillStyle = fade('#1F1446', 0.5 * (1 - k)); ctx.fillRect(x0, y, w0, h); }
    const veil = sprites.get('stage-veil', 8, 240, q => {
      const s = q.createLinearGradient(0, 0, 0, 240);
      s.addColorStop(0, fade(C.ink, 0)); s.addColorStop(0.6, fade(C.ink, 0.62)); s.addColorStop(1, fade(C.ink, 0.92));
      q.fillStyle = s; q.fillRect(0, 0, 8, 240);
    });
    ctx.globalAlpha = p * (0.55 + 0.45 * k) * (this.chosen ? clamp01(1 - (t - this.chosen) / 8) : 1);
    ctx.drawImage(veil.canvas, x0, y + h - 210, w0, 210);
    ctx.restore();
  }

  /** The wild card: all four places at once, cut into each other, behind a turning star. */
  drawWild(ctx, cx, y, t, k) {
    const n = STAGE_IDS.length, strip = 190, loop = strip * n, shift = t * 0.5 * (0.3 + k);
    ctx.save();
    ctx.transform(1, 0, -SLANT, 1, SLANT * (TOP + H / 2), 0); // the cuts between them lean like the window
    for (let i = 0; i < n * 2; i++) {
      const x = cx - loop / 2 - strip + (i * strip + shift) % (loop * 2) - loop / 2, pic = this.pics[i % n];
      if (x < cx + PIC_W / 2 && x + strip > cx - PIC_W / 2) ctx.drawImage(pic.canvas, PIC_W * 0.36 * pic.scale, 0, strip * pic.scale, PIC_H * pic.scale, x, TOP - PLAY / 2, strip + 0.6, PIC_H);
    }
    ctx.restore();
    ctx.fillStyle = fade('#2A1566', 0.5); ctx.fillRect(cx - PIC_W, y, PIC_W * 2, H + 40);
    ctx.save();
    ctx.translate(cx, TOP + H * 0.42); ctx.rotate(t * 0.004);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, d = 0.12; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - d) * 700, Math.sin(a - d) * 700); ctx.lineTo(Math.cos(a + d) * 700, Math.sin(a + d) * 700); ctx.closePath(); }
    ctx.fillStyle = fade(C.paper, 0.1); ctx.fill();
    ctx.restore();
  }

  drawUi(g, alpha) {
    const t = this.t + alpha, boxes = this.boxes(alpha), away = this.chosen ? clamp01((t - this.chosen) / 6) : 0;
    heading(g, 'Stages', 84, 72, { t, size: 46 });
    this.drawTeams(g, t);
    g.save();
    g.globalAlpha = 1 - away;
    LIST.forEach((id, i) => this.drawLabel(g, id, i, boxes[i], t));
    this.drawFacts(g, t);
    g.restore();
    if (this.flash) { g.fillStyle = this.app.settings.reduceFlash ? fade('#FFD58A', this.flash * 0.2) : fade('#FFFFFF', this.flash * 0.6); g.fillRect(-20, -20, 1320, 760); }
    if (this.app.top !== this || this.chosen) return;
    const last = lastDevice(), key = `${last}`;
    if (key !== this.hintBar.key) { this.hintBar = layoutHints([['lr', 'Stage'], ['ok', 'Fight'], ['back', 'Back']], last); this.hintBar.key = key; }
    drawHintBar(g, this.hintBar);
  }

  /** Name of a stage: along the edge of a narrow window, large in the open one. */
  drawLabel(g, id, i, { x, vis, k, mid }, t) {
    const name = id === RANDOM ? 'Random' : getStage(id).name, p = clamp01((t - 8 - i * 2) / 10), [kind, color] = KINDS[this.kindOf(id)], before = g.globalAlpha;
    if (p <= 0) return;
    if (id === RANDOM) { g.globalAlpha = before * p; const z = 0.5 + 0.5 * k; g.save(); g.translate(mid + 8 * k - 3 * (1 - k), TOP + H * 0.4); g.scale(z, z); this.word.draw(g, 0, 0, 60 + t, 1e9); g.restore(); }
    if (k < 0.9) {
      const size = 24, y = TOP + H - 30;
      g.save();
      g.globalAlpha = before * p * (1 - k / 0.9);
      g.translate(mid - (H / 2 - 30) * SLANT + 13 + (i === 0 ? 10 : i === LIST.length - 1 ? -34 : 0), y); g.rotate(-Math.PI / 2 + Math.atan(SLANT)); g.transform(1, 0, SLANT, 1, 0, 0);
      lettering(g, name, 0, 0, { size, max: H - 70, outline: 4, color: C.paper });
      g.restore();
    }
    if (k > 0.35) {
      const a = (k - 0.35) / 0.65, y = TOP + H - 26, at = y => x + (TOP + H - y) * SLANT, size = 45, left = Math.max(at(y) + 34, 66);
      g.globalAlpha = before * p * a;
      lettering(g, name, left - (1 - a) * 40, y, { size, max: Math.min(at(y) + vis, 1250) - left - 34, outline: 6 });
      const tw = letterWidth(kind.toUpperCase(), 15) + 36;
      slab(g, left + size * SLANT + 2 - (1 - a) * 60, y - size - 42, tw, 28, { fill: color, edge: C.ink, edgeW: 3 });
      lettering(g, kind, left + size * SLANT + 2 + tw / 2 - (1 - a) * 60, y - size - 20.5, { size: 15, color: C.ink, align: 'center' });
    }
    g.globalAlpha = before;
  }

  kindOf(id) { return id === RANDOM ? 'random' : getStage(id).kind; }

  /** Below the windows: what the place is like, its floor plan, and the way on. */
  drawFacts(g, t) {
    const p = ease.out(clamp01((t - 12) / 14)), q = ease.out(clamp01((t - this.shownAt) / 9)), y = 572, h = 80, { stage } = this;
    if (p <= 0) return;
    const before = g.globalAlpha;
    g.save();
    g.globalAlpha = before * p;
    g.translate(0, (1 - p) * 60);
    slab(g, 40, y, 880, h, { fill: C.ink, alpha: 0.86, lit: true });
    g.globalAlpha = before * p * q;
    text(g, stage?.blurb ?? 'Let the storm decide.', 84 - (1 - q) * 24, y + 33, { size: 25, max: 560 });
    let x = 78 - (1 - q) * 24;
    for (const trait of TRAITS[this.id]) { slab(g, x, y + 50, 8, 11, { fill: C.gold }); x += 15; x += text(g, trait, x, y + 61, { size: 17, font: F.body, color: C.mute }) + 22; }
    this.drawPlan(g, 620, y + 8, 278, h - 16);
    g.globalAlpha = before * p;
    const device = lastDevice(), style = padStyleOf(device), code = menuCodes(device, 'ok')[0], gw = glyphWidth(code, 40, style);
    const label = this.config.mode === 'training' ? 'Train' : 'Fight!', size = 32, w = 300, bx = 944, beat = 0.5 + 0.5 * Math.sin(t * 0.1);
    slab(g, bx - 10, y + 7, w, h, { fill: C.coral });
    slab(g, bx, y, w, h, { fill: C.gold, print: 0.5, lit: true, bolt: 12 });
    const lw = letterWidth(label.toUpperCase(), size) + gw + 22, lx = bx + (w - lw) / 2;
    glyph(g, code, lx, y + h / 2 - beat * 2, { h: 40, style });
    lettering(g, label, lx + gw + 14, y + h / 2 + size / 2, { size, color: C.ink });
    g.restore();
  }

  /** The floor plan: solid ground, ledges, and which of them move. */
  drawPlan(g, x, y, w, h) {
    const { stage } = this;
    slab(g, x, y, w, h, { fill: C.paper, alpha: 0.08 });
    if (!stage) { lettering(g, '? ? ?', x + w / 2, y + h / 2 + 11, { size: 22, color: C.mute, align: 'center' }); return; }
    const k = (w - 60) / 1840, cx = x + w / 2, floor = y + h * 0.7, moving = { gantry: 1, lift: 0 };
    for (const p of stage.platforms) {
      const px = cx + p.x0 * k, pw = (p.x1 - p.x0) * k, py = floor + p.y * k;
      g.fillStyle = p.solid ? C.paper : p.id === 'bridge' ? C.coral : C.gold;
      if (p.solid) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw, py); g.lineTo(px + pw - 5, py + 12); g.lineTo(px + 5, py + 12); g.closePath(); g.fill(); } else g.fillRect(px, py - 1.5, pw, 4);
      if (!(p.id in moving)) continue;
      const mx = px + pw / 2, my = py; // little arrows along the way it travels
      const arrow = moving[p.id] ? d => [[mx + d * (pw / 2 + 11), my], [mx + d * (pw / 2 + 5), my - 4], [mx + d * (pw / 2 + 5), my + 4]] : d => [[mx, my + d * 13], [mx - 4, my + d * 7], [mx + 4, my + d * 7]];
      for (const d of [-1, 1]) { g.beginPath(); for (const q of arrow(d)) g.lineTo(...q); g.closePath(); g.fill(); }
    }
  }

  /** Who is going to fight here, as small pictures at the top right. */
  drawTeams(g, t) {
    const { slots, mode } = this.config, teams = mode === '2v2', order = slots.map((_, i) => i), w = 104, h = 60, step = 100, y = 30;
    if (teams) order.sort((a, b) => slots[a].team - slots[b].team || a - b);
    const gap = teams ? 34 : 0, total = order.length * step + gap, x0 = 1244 - total;
    order.forEach((i, at) => {
      const s = slots[i], p = ease.back(clamp01((t - 8 - at * 2) / 12)), x = x0 + at * step + (teams && at > 1 ? gap : 0), color = teams ? TEAM_COLORS[s.team] : PLAYER_COLORS[i];
      if (p <= 0) return;
      g.save();
      g.globalAlpha = clamp01(p * 2);
      g.translate(0, (1 - p) * -70);
      slab(g, x, y, w, h, { fill: color, edge: C.ink, edgeW: 3 });
      slab(g, x + 3, y + 3, w - 6, h - 6, { fill: shade(color, 0.42), print: 0.4 });
      slabPath(g, x + 3, y - 14, w - 6 + 14 * SLANT, h + 11); g.clip();
      if (at >= order.length / 2) { g.translate(x * 2 + w, 0); g.scale(-1, 1); }
      drawBust(g, s.charId, s.color, x + 6, y - 5, 92, 62);
      g.restore();
      g.save();
      g.globalAlpha = clamp01(p * 2);
      g.translate(0, (1 - p) * -70);
      const tag = s.control === 'human' ? `P${i + 1}` : 'CPU', tw = s.control === 'human' ? 30 : 38;
      slab(g, x - 4, y + h - 10, tw, 18, { fill: color, edge: C.ink, edgeW: 2.5 });
      text(g, tag, x - 4 + tw / 2, y + h - 0.5, { size: 14, color: C.ink, align: 'center', baseline: 'middle' });
      g.restore();
    });
    if (teams) { g.globalAlpha = clamp01((t - 16) / 8); lettering(g, 'VS', x0 + 2 * step + gap / 2 + 2, y + 40, { size: 20, align: 'center', outline: 4 }); g.globalAlpha = 1; }
  }
}
