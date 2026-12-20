// Mode select: three posters (1v1, free-for-all, 2v2) and the rules below them. The last choice is remembered.
//
//   in    { config? }   rules to start from, for example those of the last match. Default: what was chosen last time
//   out   opens 'charSelect' with { config }: the fields of a MatchConfig that are decided here
//                       (mode, stocks, timeLimit in ticks, weapons, gadgets, friendlyFire)
import { Screen } from '../screen.js';
import { Button, Choice, Slider, Toggle, Widget } from '../widgets.js';
import { still } from '../cast.js';
import { MODES, cleanRules } from '../lineup.js';
import { drawIcon, iconsReady } from '../links.js';
import { heading, lettering, paragraph, slab, slabPath, sprites, text } from '../draw.js';
import { C, F, PLAYER_COLORS, SLANT, Spring, TEAM_COLORS, blend, clamp01, ease, fade, mix, seeded, tint } from '../theme.js';
import { GADGETS, WEAPONS } from '../../sim/constants.js';

const TOP = 120, H = 292, LEFT = 46, WIDTH = 1126, GAP = 12, WIDE = 510;
/** Posters are painted this wide and shown through a window of the current width. */
const ART_W = 640, ART_H = H;
const RULES_Y = 438, ROW = 37, STEP = 43;
const MINUTES = [0, 2, 3, 4, 5, 6, 8, 10];
const lean = y => 118 - (y - RULES_Y) * SLANT;

const MODE_LIST = ['1v1', 'ffa', '2v2'];
const TEXTS = {
  '1v1': ['One on one. No excuses.', 'Two fighters, one shard. Whoever still has a stock when the dust settles wins.'],
  ffa: ['Up to four. Nobody is your friend.', 'Everybody against everybody, for three or four fighters. The last one standing wins, and staying out of trouble is a plan, too.'],
  '2v2': ['Ember against Tide.', 'Two teams of two. A team is out when both of its fighters are. Stay close: a partner can break up the strings you are caught in.'],
};

/** Six fighters, caught in the middle of something. The posters share them. */
const CAST = {
  sorrel: { weapon: 'blade', clip: 'sair', tick: 11, face: 1 },
  veyra: { weapon: 'blade', clip: 'nlight', tick: 10, face: -1 },
  tavi: { weapon: 'fists', clip: 'run', tick: 10, face: 1 },
  brannoc: { weapon: 'hammer', clip: 'slight', tick: 8, face: -1 },
  maelis: { weapon: 'scythe', clip: 'jumpRise', tick: 8, face: 1 },
  oriane: { weapon: 'lance', clip: 'throw', tick: 7, face: -1 },
};
const PIC = { w: 460, h: 340, floor: 40 };
const picture = id => still(id, PIC.w, PIC.h, { ...CAST[id], color: 0, zoom: 1.6, floor: PIC.floor });
/** Who stands where: id, distance from the middle as a share of the width, height of the feet above the poster's lower edge, size. */
const SCENES = {
  '1v1': [['veyra', 0.27, 42, 0.98], ['sorrel', -0.21, 52, 0.98]],
  ffa: [['maelis', -0.13, 128, 0.74], ['oriane', 0.31, 92, 0.8], ['tavi', -0.33, 48, 0.9], ['brannoc', 0.12, 40, 0.94]],
  '2v2': [['maelis', -0.36, 84, 0.82], ['brannoc', 0.36, 70, 0.86], ['sorrel', -0.17, 48, 0.9], ['veyra', 0.18, 42, 0.9]],
};
/** Ears and weapons may stick out of the frame at the top. */
const BREAKOUT = 90;

// ---- poster art --------------------------------------------------------------------------------------------------------

/** Field of colour with rays from one point, inside the current clip. */
function field(g, color, x, y, seed) {
  g.fillStyle = blend(color, '#2B1A5C', 0.12); g.fillRect(0, 0, ART_W, ART_H);
  const rnd = seeded(seed);
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i + rnd() * 0.5) / 16 * Math.PI * 2, d = 0.07 + rnd() * 0.06;
    g.moveTo(x, y); g.lineTo(x + Math.cos(a - d) * 900, y + Math.sin(a - d) * 900); g.lineTo(x + Math.cos(a + d) * 900, y + Math.sin(a + d) * 900); g.closePath();
  }
  g.fillStyle = fade(C.paper, 0.17); g.fill();
}
/** A jagged line through the middle, with the lean of everything else. */
const JAG = [[0, 0], [0.2, 16], [0.25, -14], [0.5, 12], [0.56, -18], [0.8, 14], [0.84, -10], [1, 0]];
const crackAt = side => JAG.map(([t, o]) => [ART_W / 2 + (0.5 - t) * ART_H * SLANT + o + side, t * ART_H]);

const ART = {
  halves(g, left, right) {
    for (const [side, color] of [[-1, left], [1, right]]) {
      g.save(); g.beginPath();
      const edge = side < 0 ? ART_W * -1 : ART_W * 2;
      g.moveTo(edge, 0); for (const p of crackAt(0)) g.lineTo(...p); g.lineTo(edge, ART_H); g.closePath(); g.clip();
      field(g, color, ART_W / 2 + side * 120, ART_H * 0.55, side + 5);
      g.restore();
    }
    g.beginPath(); // the crack glows like the one in the logo
    crackAt(-5).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    crackAt(5).reverse().forEach(p => g.lineTo(...p));
    g.closePath(); g.lineJoin = 'miter'; g.strokeStyle = C.violet; g.lineWidth = 9; g.stroke(); g.fillStyle = C.paper; g.fill();
  },
  '1v1'(g) { ART.halves(g, PLAYER_COLORS[0], PLAYER_COLORS[1]); },
  '2v2'(g) { ART.halves(g, TEAM_COLORS[0], TEAM_COLORS[1]); },
  ffa(g) {
    const cx = ART_W / 2, cy = ART_H * 0.5, far = 900, at = [[-2.62, 0], [-1.2, 1], [0.52, 3], [1.92, 2]]; // where the cuts between the colours lie
    at.forEach(([a, slot], i) => {
      const b = i < 3 ? at[i + 1][0] : at[0][0] + Math.PI * 2, bend = (q, r, o) => [cx + Math.cos(q) * r - Math.sin(q) * o, cy + Math.sin(q) * r + Math.cos(q) * o];
      const cut = q => [[60, 12], [74, -8], [170, 10], [184, -12], [far, 0]].map(([r, o]) => bend(q, r, o));
      g.save(); g.beginPath(); g.moveTo(cx, cy);
      for (const p of [...cut(a), bend((a + b) / 2, far * 1.6, 0), ...cut(b).reverse()]) g.lineTo(...p);
      g.closePath(); g.clip();
      field(g, PLAYER_COLORS[slot], cx, cy, 20 + i);
      g.restore();
    });
    for (const [a] of at) {
      g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath();
      g.moveTo(0, -3); for (const [x, y] of [[60, 8], [74, -12], [170, 6], [184, -16], [far, -4], [far, 4], [184, -7], [170, 15], [74, -3], [60, 17]]) g.lineTo(x, y);
      g.closePath(); g.strokeStyle = C.violet; g.lineWidth = 7; g.stroke(); g.fillStyle = C.paper; g.fill(); g.restore();
    }
  },
};

// ---- widgets -------------------------------------------------------------------------------------------------------------

/** Three posters side by side. The chosen one is wide and awake, the others wait. One widget, so that leaving it downward keeps the choice. */
class Posters extends Widget {
  constructor(o) {
    super({ x: LEFT, y: TOP, w: WIDTH + H * SLANT, h: H, hints: [['lr', 'Mode'], ['ok', 'Fighters']], items: MODE_LIST, ...o });
    this.on = MODE_LIST.map((_, i) => new Spring(i === this.index ? 1 : 0, 0.22, 0.64));
    this.chosen = -99;
  }

  go(d) { this.select((this.index + d + MODE_LIST.length) % MODE_LIST.length); }
  select(i) {
    if (i === this.index) return false;
    this.index = i;
    this.chosen = this.screen.t;
    this.screen.app.play('ui.move', { x: this.boxes()[i].x + 200 });
    this.onChange(MODE_LIST[i]);
    return true;
  }

  update() { let moving = super.update(); this.on.forEach((s, i) => { s.target = i === this.index ? 1 : 0; if (s.update()) moving = true; }); return moving; }

  action(a) {
    if (a.type === 'left' || a.type === 'right') { this.go(a.type === 'right' ? 1 : -1); return true; }
    if (a.type === 'ok' || a.type === 'start') { if (!a.repeat) { this.hit('ui.ok'); this.onPress(); } return true; }
    return false;
  }

  /** Where the posters stand. `x` is the lower left corner of the slab. */
  boxes(alpha = 1) {
    const on = this.on.map(s => Math.max(0, s.at(alpha))), sum = on.reduce((a, b) => a + b, 0) || 1, free = WIDTH - GAP * 2, narrow = (free - WIDE) / 2;
    let x = this.x;
    return on.map(k => { const vis = narrow + (WIDE - narrow) * k / sum, box = { x, vis }; x += vis + GAP; return box; });
  }
  indexAt(px, py) { const l = px - (this.y + H - py) * SLANT; return this.boxes().findIndex(b => l >= b.x && l < b.x + b.vis); }

  pointer(kind, px, py) {
    const i = this.indexAt(px, py);
    if (i < 0) return;
    if (kind === 'down') this.fresh = this.select(i);
    else if (kind === 'up' && !this.fresh) { this.hit('ui.ok'); this.onPress(); }
  }

  draw(g, alpha) {
    const f = clamp01(this.focus.at(alpha)), t = this.screen.t + alpha, boxes = this.boxes(alpha);
    MODE_LIST.forEach((mode, i) => { if (i !== this.index) this.poster(g, mode, i, boxes[i], alpha, f, t); });
    this.poster(g, MODE_LIST[this.index], this.index, boxes[this.index], alpha, f, t);
  }

  poster(g, mode, i, { x, vis }, alpha, f, t) {
    const k = clamp01(this.on[i].at(alpha)), p = ease.back(clamp01((t - this.delay - i * 3) / 14)), y = this.y, w = vis + H * SLANT, press = i === this.index ? this.press / 9 : 0;
    if (p <= 0) return;
    g.save();
    g.globalAlpha *= clamp01(p * 2);
    g.translate(0, (1 - p) * 150);
    if (k > 0.02) {
      const before = g.globalAlpha;
      g.globalAlpha = before * k;
      slab(g, x - 11, y + 8, w, H, { fill: blend(C.paper, C.coral, f) });
      slab(g, x, y, w, H, { fill: C.ink, edge: blend(C.paper, C.gold, f), edgeW: 5 });
      g.globalAlpha = before;
    }
    slabPath(g, x, y, w, H);
    g.save(); g.clip();
    const cx = x + w / 2, art = sprites.get(`poster-${mode}`, ART_W, ART_H, ART[mode]);
    g.drawImage(art.canvas, cx - ART_W / 2, y, ART_W, ART_H);
    g.restore();
    g.save();
    slabPath(g, x, y - BREAKOUT, w + BREAKOUT * SLANT, H + BREAKOUT); g.clip();
    const since = t - this.chosen, kick = since < 16 && i === this.index ? Math.sin(since / 16 * Math.PI) * (1 - since / 16) : 0;
    for (const [id, side, up, size] of SCENES[mode]) {
      const s = picture(id), z = size * (0.94 + 0.1 * k + kick * 0.05), bob = Math.sin(t * 0.045 + side * 9) * 2.5 * k, d = side * vis * (0.96 + kick * 0.1), fy = y + H - up + bob;
      g.drawImage(s.canvas, cx + d + up * SLANT * 0.4 - PIC.w / 2 * z, fy - (PIC.h - PIC.floor) * z, PIC.w * z, PIC.h * z);
    }
    g.restore();
    g.save(); slabPath(g, x, y, w, H); g.clip();
    const veil = sprites.get('poster-veil', 8, H, q => {
      const s = q.createLinearGradient(0, H * 0.42, 0, H);
      s.addColorStop(0, fade(C.ink, 0)); s.addColorStop(0.62, fade(C.ink, 0.82)); s.addColorStop(1, C.ink);
      q.fillStyle = s; q.fillRect(0, 0, 8, H);
    });
    g.drawImage(veil.canvas, x - 10, y, w + 20, H);
    if (k < 0.99) { g.fillStyle = fade('#1F1446', 0.55 * (1 - k)); g.fillRect(x - 10, y, w + 20, H); }
    if (press) { g.fillStyle = fade('#FFFFFF', press * 0.5); g.fillRect(x - 10, y, w + 20, H); }
    g.restore();
    slab(g, x, y, w, H, { fill: fade(C.ink, 0), lit: true });
    const ty = y + H - 22 - 20 * k, size = mix(27, 40, k);
    lettering(g, MODES[mode].label, x + 28 + (y + H - ty) * SLANT, ty, { size, color: k > 0.5 ? C.paper : tint(C.mute, 0.3), max: vis - 50, outline: 5 });
    if (k > 0.3) { g.globalAlpha *= (k - 0.3) / 0.7; text(g, TEXTS[mode][0], x + 30, y + H - 16, { size: 18, font: s => F.body(s, 600), color: C.paper, max: vis - 60 }); }
    g.restore();
  }
}

/** Stocks as the pips that the HUD shows. */
class Stocks extends Slider {
  constructor(o) { super({ min: 1, max: 5, step: 1, hints: [['lr', 'Adjust']], ...o }); }
  draw(g, alpha) {
    this.drawRow(g, alpha, (g, x, y, w, f) => {
      const v = this.shown.at(alpha), on = blend(C.gold, C.ink, f), off = f > 0.5 ? fade(C.ink, 0.22) : fade(C.paper, 0.16), step = (w - 66) / 5;
      for (let i = 0; i < 5; i++) {
        slab(g, x + i * step, y - 8, step - 2, 16, { fill: off });
        const part = clamp01(v - i);
        if (part > 0.02) slab(g, x + i * step, y - 8, (step - 2) * Math.max(0.3, part), 16, { fill: on });
      }
      text(g, String(this.value), x + w, y + 1, { size: 21, color: this.tone(f), align: 'right', baseline: 'middle' });
    });
  }
}

/** A switch that shows what it switches. */
class Items extends Toggle {
  draw(g, alpha) {
    super.draw(g, alpha);
    if (!iconsReady()) return;
    const f = clamp01(this.focus.at(alpha)), k = clamp01(this.knob.at(alpha)), size = 25, color = f > 0.5 ? C.ink : C.paper;
    g.save();
    this.nudge(g, f);
    this.icons.forEach((what, i) => {
      const pop = ease.back(clamp01(k * 2.2 - i * 0.16)), s = sprites.get(`rule-${what}-${color}`, size + 6, size + 6, p => drawIcon(p, what, size / 2 + 3, size / 2 + 3, size, color)), z = (size + 6) * (0.78 + 0.22 * pop);
      const before = g.globalAlpha;
      g.globalAlpha = before * (0.25 + 0.75 * clamp01(pop));
      g.drawImage(s.canvas, this.x + 166 + i * 31 - z / 2, this.cy - z / 2, z, z);
      g.globalAlpha = before;
    });
    g.restore();
  }
}

// ---- screen -----------------------------------------------------------------------------------------------------------------

export class ModeSelectScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'select';
    this.hints = [['back', 'Back']];
  }

  async load() {
    for (const id of Object.keys(CAST)) { const known = sprites.map.size; picture(id); if (sprites.map.size > known) await this.app.breathe(); }
  }

  enter({ config }) {
    const { settings } = this.app, rules = this.rules = cleanRules(config ?? settings.recall('rules', {}));
    this.app.audio.music('menu');
    this.posters = this.add(new Posters({ index: MODE_LIST.indexOf(rules.mode), onChange: mode => this.change('mode', mode), onPress: () => this.next() }), 1);
    const row = (Type, i, key, o) => { const y = RULES_Y + i * STEP; return this.add(new Type({ x: lean(y), y, w: 610, h: ROW, control: 224, value: rules[key], onChange: v => this.change(key, v), ...o }), 8 + i * 2); };
    row(Stocks, 0, 'stocks', { label: 'Stocks', info: 'How many knockouts a fighter can take. Three is the classic.' });
    const limits = [...new Set([...MINUTES.map(m => m * 3600), rules.timeLimit])].map(t => [t, t ? `${t / 3600} minutes` : 'No limit']);
    row(Choice, 1, 'timeLimit', { label: 'Time limit', options: limits, info: 'When time runs out, the side with more stocks wins, then the one with less damage.' });
    row(Items, 2, 'weapons', { label: 'Weapons', icons: WEAPONS, info: 'Echoes fall from the sky and become one of your two weapons when you pick them up. Without them everybody fights bare-handed.' });
    row(Items, 3, 'gadgets', { label: 'Gadgets', icons: GADGETS, info: 'Tar bombs, bramble orbs and snapblooms to throw at people.' });
    this.friendly = row(Toggle, 4, 'friendlyFire', { label: 'Friendly fire', info: 'Partners can hurt each other. For old friends only.', enabled: rules.mode === '2v2' });
    this.cta = this.add(new Button({ x: 770, y: 582, w: 440, h: 66, label: 'Choose fighters', big: true, size: 28, sound: 'ui.ok', info: '', onPress: () => this.next() }), 14);
    this.shownAt = 0;
  }

  change(key, value) {
    this.rules[key] = value;
    if (key === 'mode') this.friendly.enabled = value === '2v2';
    this.app.invalidate();
  }

  next() {
    this.app.settings.remember('rules', this.rules);
    this.app.open('charSelect', { config: { ...this.rules } });
  }

  goBack() {
    this.app.settings.remember('rules', this.rules);
    this.app.play('ui.back');
    if (this.app.stack.length > 1) this.app.back(); else this.app.go('menu');
  }

  action(a) {
    if (a.type === 'start' && this.current !== this.cta) { this.posters.hit('ui.ok'); this.next(); return true; }
    if (a.type === 'up' && this.current === this.cta) { this.focus(this.posters, false); return true; }
    return super.action(a);
  }

  update() {
    super.update();
    if (this.current !== this.was || this.rules.mode !== this.wasMode) { this.was = this.current; this.wasMode = this.rules.mode; this.shownAt = this.t; }
    this.app.invalidate(); // the chosen poster breathes
  }

  drawUi(g, alpha) {
    const t = this.t + alpha;
    heading(g, 'Versus', 84, 78, { t, size: 46 });
    this.drawInfo(g, t);
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }

  /** What the focused thing means. */
  drawInfo(g, t) {
    const p = ease.out(clamp01((t - 10) / 14)), q = clamp01((t - this.shownAt) / 8), w = this.current, rule = w?.info, x = 776, y = 438;
    if (p <= 0) return;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 140, 0);
    slab(g, x - 8, y + 6, 462, 126, { fill: C.violet });
    slab(g, x, y, 462, 126, { fill: C.night, lit: true, print: 0.1 });
    g.globalAlpha = p * q;
    text(g, rule ? w.label : MODES[this.rules.mode].label, x + 46, y + 35, { size: 23, color: C.gold, max: 380 });
    paragraph(g, rule || TEXTS[this.rules.mode][1], x + 41, y + 61, 386, { size: 16.5, line: 1.34 });
    g.restore();
  }
}
