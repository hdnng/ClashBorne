// Character select, for matches ('charSelect') and for training ('training').
//
//   in    { config? }   a MatchConfig with or without slots: mode and rules from the mode select, or the whole config of the last match.
//                       Training takes nothing
//   out   opens 'stageSelect' with { config }: the same rules plus `slots`. Human slots carry `device`
//
// Everybody picks at the same time. A device joins by pressing its confirm button; the first player also sets up the computer opponents. On a
// shared keyboard the half that nobody plays with still steers for the first player, so it does not matter which keys a lone player prefers.
// What may be chosen is decided by src/ui/lineup.js; a slot is drawn by src/ui/fighterCard.js.
import { Screen } from '../screen.js';
import { Cast, bust, drawBust } from '../cast.js';
import { CARD_H, CARD_Y, FighterCard } from '../fighterCard.js';
import { Lineup, MODES, RANDOM, ROSTER, cleanRules } from '../lineup.js';
import { drawHintBar, lastDevice, layoutHints, menuCodes, padStyleOf, playingDevice } from '../keys.js';
import { Word, sweep } from '../announce.js';
import { CREST_COLORS } from '../crests.js';
import { glyph, glyphWidth } from '../glyphs.js';
import { letterWidth } from '../lettering.js';
import { heading, lettering, slab, slabPath, sprites, text, textWidth } from '../draw.js';
import { C, F, PLAYER_COLORS, SLANT, Spring, TEAM_COLORS, TEAM_NAMES, blend, clamp01, ease, shade } from '../theme.js';
import { getCharacter } from '../../data/characters.js';
import { input } from '../../input/index.js';
import { isPad } from '../../input/bindings.js';

const EDGE = 30, SPAN = 1225;                                  // bounding box of all cards together
const TILE_W = 140, TILE_H = 94, TILE_Y = 548, PITCH = 126;
const ROW_X = 640 - (ROSTER.length * PITCH + TILE_W - PITCH) / 2;
const BAND_Y = 540, BAND_H = 118;
/** Ticks during which READY has the stage before a button may go on: the last player's double tap must not skip it. */
const HOLD = 12;
const ROLL = 26;                                               // ticks the wild card spins
const LATE = 10;                                               // ticks until the first fighter drops in: the cards have to be there before anybody lands on them
const FACE = [TILE_W - 8, TILE_H - 6];                         // picture inside a tile
const deviceName = id => (isPad(id) ? `Gamepad ${+id.slice(3) + 1}` : `Keyboard ${id.slice(2)}`);
const tileX = i => ROW_X + i * PITCH;

export class CharSelectScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'select';
    this.training = false;
    this.hover = ROSTER.map(() => new Spring(0, 0.34, 0.58));
    this.readyAt = 0;                                          // tick since which everybody is ready, 0 = not yet
    this.band = new Spring(0, 0.3, 0.64);
    this.rolling = [];                                         // cards whose wild card spins: { card, left }
  }

  // ---- coming and going ---------------------------------------------------------------------------------------------

  async load({ config = {} }) {
    const { app } = this, { settings } = app;
    this.rules = this.training ? { mode: 'training' } : cleanRules(config);
    const { mode } = this.rules, line = this.line = new Lineup(mode, config.slots ?? settings.recall(`lineup.${mode}`, []));
    // Whoever played the last match still sits in the same place. Otherwise the device that came here is player 1.
    config.slots?.forEach((s, i) => { if (s.control === 'human' && this.connected(s.device)) line.seat(i, s.device); });
    if (line.lead < 0) line.seat(0, playingDevice());

    const n = line.slots.length, wide = n === 2, middle = this.rules.mode === '2v2' || wide, gap = 8, split = wide ? 20 : 34, c = CARD_H * SLANT;
    const vis = (SPAN - c - (n - 1) * gap - (middle ? split - gap : 0)) / n;
    this.places = Array.from({ length: n }, (_, i) => EDGE + i * (vis + gap) + (middle && i >= n / 2 ? split - gap : 0));
    this.cast = new Cast((wide ? 2.4 : 1.8) * app.scale, 'intro');
    this.cards = line.slots.map(slot => new FighterCard(slot, this.cast, { w: vis + c, wide, flip: false, crack: 0, x: 0 }));
    this.arrange(true);
    await app.breathe();
    for (const id of ROSTER) if (id !== RANDOM) { const known = sprites.map.size; bust(id, 0, ...FACE); if (sprites.map.size > known) await app.breathe(); }
    await this.cast.prepare(this.cards.map(card => card.stand), () => app.breathe());
    this.order.forEach((slot, at) => { const { stand } = this.cards[slot]; if (stand.actor) stand.late = LATE + at * 4; });
    this.resized();
    await app.breathe();
  }

  enter() { this.app.audio.music('menu'); this.look(); }

  /** Back from the stage select: everybody is still ready. */
  resume() { this.app.invalidate(); }
  leave() { this.cast.dispose(); }
  resized(scale) {
    const k = Math.min(2, this.app.scale);
    this.words = { ready: new Word('READY!', 78, 'gold', k), vs: new Word('VS', this.rules.mode === '2v2' ? 40 : 64, 'cream', k) };
    if (scale) { // the window changed: sharper figures
      this.cast.dispose();
      this.cast.detail = Math.min(4, this.cards[0].zoom * scale);
      for (const card of this.cards) card.adopt(this.cast);
    }
  }
  repaint() { this.resized(); this.cast.repaint(); }

  connected(device) { return input.devices().some(d => d.id === device); }
  deviceChanged(id, on) {
    if (on) return;
    const i = this.line.unplug(id);
    if (i >= 0) { this.cards[i].release(); this.settle(); }
  }

  /** Put every card where it belongs now. Team mates stand next to each other, the two halves face each other. */
  arrange(now = false) {
    const n = this.cards.length, { order } = this, faced = this.rules.mode !== 'training' && (n === 2 || MODES[this.rules.mode].teams);
    order.forEach((slot, at) => {
      const card = this.cards[slot], right = at >= n / 2;
      card.flip = right; card.home = this.places[at];
      card.crack = faced && at === n / 2 - 1 ? 1 : faced && at === n / 2 ? -1 : 0;
      card.stand.turn(right ? -1 : 1);
      if (now) card.at.snap(card.home);
    });
  }
  get order() { return this.line.order(); }

  // ---- input --------------------------------------------------------------------------------------------------------------

  action(a) {
    const { line } = this;
    let i = line.ownedBy(a.device);
    if (i < 0 && this.training) { line.slots[0].device = a.device; i = 0; }      // one player only: whatever he picks up is his
    if (i < 0) {
      const lead = line.lead, half = !isPad(a.device) && !isPad(line.slots[lead].device), ok = a.type === 'ok' || a.type === 'start';
      if (ok && !(half && this.readyAt)) { if (!a.repeat) this.join(a.device); return true; }
      if (!half) return true;
      i = lead;
    }
    this.act(i, a.type, a.repeat);
    return true;
  }

  /** One button of the player in slot `i`. */
  act(i, type, repeat = false) {
    const { line } = this, target = line.target(i), card = this.cards[target], at = { x: this.cursorX(target) };
    const move = changed => { this.app.play(changed ? 'ui.move' : 'ui.error', at); this.settle(); };
    switch (type) {
      case 'left': case 'right':
        if (target < 0 || line.slots[target].kind === 'none') { if (!repeat && target >= 0) this.app.play('ui.error', at); return; }
        line.steer(target, type === 'right' ? 1 : -1);
        this.app.play('ui.move', { x: this.cursorX(target) });
        this.settle();
        return;
      case 'up': case 'down': if (target >= 0 && !repeat) move(line.recolor(target, type === 'down' ? 1 : -1)); return;
      case 'tabL': case 'tabR':
        if (target < 0) return;
        if (target !== i) move(line.tune(target, type === 'tabR' ? 1 : -1));
        else if (this.training) this.app.play('ui.error', at);
        else move(MODES[this.rules.mode].teams ? line.swapTeam(i) >= 0 : line.swapKeys(i));
        return;
      case 'alt': case 'alt2': { const c = card ?? this.cards[i]; c.details = !c.details; this.app.play(c.details ? 'ui.ok' : 'ui.back', at); return; }
      case 'ok': case 'start':
        if (repeat) return;
        if (target >= 0) this.lockIn(target); else if (this.readyAt && this.t - this.readyAt >= HOLD) this.proceed();
        return;
      case 'back': if (!repeat) this.stepBack(i, target); return;
      default:
    }
  }

  join(device) {
    const i = this.line.join(device);
    if (i < 0) { this.app.play('ui.error'); this.app.toast('All places are taken.', 'warn'); return; }
    this.cards[i].greet();
    this.cards[i].details = false;
    this.app.play('ui.join', { x: this.cards[i].home + 200 });
    this.settle();
  }

  lockIn(i) {
    const slot = this.line.slots[i], card = this.cards[i], wild = slot.pick === RANDOM && slot.kind !== 'none', empty = slot.kind === 'none';
    this.line.lock(i);
    if (empty) { this.app.play('ui.ok'); this.follow(); this.settle(); return; }
    card.details = false;
    if (wild) { this.rolling.push({ card, left: ROLL }); card.roll(ROLL); this.app.play('ui.ok', { x: 640 }); } else this.stamped(card);
    this.settle();
  }

  /** The choice is made: stamp, sound, and the weapon has its say. */
  stamped(card) {
    card.stamp();
    const x = (card.home + card.w / 2);
    this.app.play('ui.ready', { x });
    this.app.play(`swing.${getCharacter(card.slot.pick).weapons[0]}`, { vol: 0.5 });
    this.app.shake(3);
  }

  stepBack(i, target) {
    const { line } = this;
    this.app.play('ui.back');
    if (target === i) {
      if (i === line.lead) { this.exit(); return; }
      line.leave(i);                                           // his place goes back to the computer
      this.cards[i].release();
      this.settle();
      return;
    }
    const k = line.back(i);
    if (k >= 0) { this.cards[k].release(); this.rolling = this.rolling.filter(r => r.card !== this.cards[k]); }
    this.settle();
  }

  exit() {
    this.remember();
    if (this.app.stack.length > 1) this.app.back(); else this.app.go(this.training ? 'menu' : 'modeSelect');
  }

  /** Cards follow their slots: an empty place moves behind the fighters. */
  follow() { this.cards.sort((a, b) => this.line.slots.indexOf(a.slot) - this.line.slots.indexOf(b.slot)); }

  /** After every change: who stands where, and is everybody ready? */
  settle() {
    this.arrange();
    const ready = this.line.ready && !this.rolling.length;
    if (ready && !this.readyAt) {
      this.readyAt = this.t;
      this.app.shake(12);
      this.app.backdrop.strike(1);
      this.app.play('hit.hammer.3', { vol: 0.55 });
      for (const card of this.cards) card.cheer();
    } else if (!ready) this.readyAt = 0;
    this.app.invalidate();
  }

  remember() { this.app.settings.remember(`lineup.${this.rules.mode}`, this.line.save()); }

  proceed() {
    this.remember();
    this.app.play('ui.start');
    this.app.open('stageSelect', { config: { ...this.rules, slots: this.line.toSlots() } });
  }

  // ---- mouse: it speaks for the first player ----------------------------------------------------------------------------------

  pointer(kind, x, y) {
    const { line } = this, lead = line.lead, target = line.target(lead), tile = this.tileAt(x, y);
    if (kind === 'menu') { this.act(lead, 'back'); return; }
    if (kind === 'move') {
      if (tile !== this.pointed) { this.pointed = tile; if (tile >= 0 && target >= 0 && line.choose(target, ROSTER[tile])) { this.app.play('ui.move', { x }); this.settle(); } }
      return;
    }
    if (kind === 'down') { this.pressed = tile; return; }
    if (kind !== 'up') return;
    const hint = this.hintAt(x, y);
    if (hint) { this.act(lead, { lr: 'right', ud: 'down', tabs: 'tabR' }[hint] ?? hint); return; }
    if (this.readyAt && y > BAND_Y && y < BAND_Y + BAND_H) { this.act(lead, 'ok'); return; }
    if (tile >= 0 && tile === this.pressed && target >= 0) { line.choose(target, ROSTER[tile]); this.lockIn(target); return; }
    const card = this.cards.find(c => c.hit(x, y)), hit = card?.hit(x, y), i = this.cards.indexOf(card);
    if (!hit) return;
    if (hit.details) { card.details = !card.details; this.app.play(card.details ? 'ui.ok' : 'ui.back', { x }); this.app.invalidate(); } else if (i === target) {
      const changed = 'color' in hit ? line.setColor(i, hit.color) : hit.tune ? line.tune(i, hit.tune) : MODES[this.rules.mode].teams ? line.swapTeam(i) >= 0 : line.swapKeys(i);
      this.app.play(changed ? 'ui.move' : 'ui.error', { x });
      this.settle();
    }
  }

  tileAt(x, y) {
    if (this.readyAt || y < TILE_Y || y >= TILE_Y + TILE_H) return -1;
    const i = Math.floor((x - ROW_X - (TILE_Y + TILE_H - y) * SLANT) / PITCH);
    return i >= 0 && i < ROSTER.length ? i : -1;
  }

  // ---- clock -----------------------------------------------------------------------------------------------------------------

  cursorX(i) { return i < 0 ? 640 : tileX(ROSTER.indexOf(this.cards[i].id)) + TILE_W / 2; }

  accent(i) {
    const s = this.line.slots[i];
    return s.kind === 'none' ? C.haze : MODES[this.rules.mode].teams ? TEAM_COLORS[s.team] : PLAYER_COLORS[this.line.place(i)];
  }

  /** Fighters may be heard while they drop in and show off, but not while they only stand there. */
  hear(card) {
    const { stand, home, w } = card;
    if (!card.figure || stand.actor.name === 'idle') return;
    for (const id of stand.sounds) {
      this.app.play(id, { x: home + w / 2, vol: 0.5 });
      if (id.startsWith('land')) { card.thump(); this.app.shake(3); }
    }
  }

  /** Tell every card what to show: who sits there, in which colour, and whether somebody is choosing there right now. */
  look() {
    const { line } = this, { controls } = this.app.settings, last = lastDevice(), boss = line.slots[line.lead].device;
    this.working = line.slots.map((s, i) => (s.kind === 'human' ? line.target(i) : -1));
    this.cards.forEach((card, i) => {
      const s = card.slot, human = s.kind === 'human', device = human ? s.device : boss;
      card.cursor ??= new Spring(this.cursorX(i), 0.36, 0.6);
      card.view = {
        x: card.home, accent: this.accent(i), active: this.working.includes(i), device: human ? deviceName(s.device) : '', controls, style: padStyleOf(device),
        tag: human ? `P${line.place(i) + 1}` : s.kind === 'none' ? '+' : 'CPU', tune: last === 'mouse' ? [] : menuCodes(device, 'tabs'), worn: c => line.worn(s, c),
      };
    });
  }

  update() {
    super.update();
    const { line, cast } = this, n = line.slots.length;
    cast.update();
    for (const card of this.cards) this.hear(card);
    for (const r of this.rolling) if (--r.left <= 0) { r.done = true; this.stamped(r.card); }
    if (this.rolling.some(r => r.done)) { this.rolling = this.rolling.filter(r => !r.done); this.settle(); }

    let moving = this.t < 40;
    this.look();
    for (let i = 0; i < n; i++) {
      const card = this.cards[i];
      card.cursor.target = this.cursorX(i);
      if (card.update() | card.cursor.update()) moving = true;
    }
    ROSTER.forEach((id, i) => {
      this.hover[i].target = this.working.some(w => w >= 0 && line.slots[w].kind !== 'none' && line.slots[w].pick === id) ? 1 : 0;
      if (this.hover[i].update()) moving = true;
    });
    this.band.target = this.readyAt ? 1 : 0;
    if (this.band.update() || (this.readyAt && this.t - this.readyAt < 90)) moving = true;
    if (moving) this.app.invalidate();
  }

  // ---- drawing --------------------------------------------------------------------------------------------------------------------

  /** Cards come up from below, one after the other. */
  rise(at, t) { return (1 - ease.back(clamp01((t - 2 - at * 2.5) / 15))) * 190; }

  drawWorld(ctx, alpha) {
    super.drawWorld(ctx, alpha);
    const t = this.t + alpha, figures = [];
    this.order.forEach((slot, at) => {
      const card = this.cards[slot], rise = this.rise(at, t), f = card.figure;
      ctx.globalAlpha = clamp01((t - at * 2.5) / 6);
      card.drawBack(ctx, alpha, rise);
      if (f) { f.x += card.at.at(alpha) - card.at.value; f.y += rise; f.zoom *= card.pop(t); figures.push(f); }
    });
    ctx.globalAlpha = 1;
    this.cast.draw(ctx, this.app.worldCanvas.width / 1280, alpha, figures);
  }

  drawUi(g, alpha) {
    const t = this.t + alpha;
    heading(g, this.training ? 'Training' : 'Fighters', 70, 52, { t, size: 36 });
    this.drawRules(g, t);
    if (this.rules.mode === '2v2') this.drawTeams(g, t);
    if (this.cards.some(c => c.crack)) this.words.vs.draw(g, ...(this.rules.mode === '2v2' ? [635, CARD_Y + 1] : [648, CARD_Y + 74]), t - 16, 1e9); // above the colours of tall cards
    this.order.forEach((slot, at) => { g.globalAlpha = clamp01((t - at * 2.5) / 6); this.cards[slot].drawFront(g, alpha, this.rise(at, t)); });
    g.globalAlpha = 1;
    this.drawRoster(g, t, alpha);
    if (this.band.at(alpha) > 0.01) this.drawBand(g, t, alpha);
    if (this.app.top !== this) return;
    this.drawKeys(g);
    this.drawJoin(g, t);
  }

  /** What will be played, at the top right. */
  drawRules(g, t) {
    const { rules } = this, p = ease.out(clamp01((t - 6) / 14));
    if (p <= 0 || this.training) return;
    const parts = [MODES[rules.mode].label, rules.stocks === 1 ? '1 stock' : `${rules.stocks} stocks`, rules.timeLimit ? `${rules.timeLimit / 3600} min` : 'No time limit'];
    if (!rules.weapons) parts.push('No weapons');
    if (!rules.gadgets) parts.push('No gadgets');
    if (rules.mode === '2v2' && rules.friendlyFire) parts.push('Friendly fire');
    const font = s => F.body(s, 600), w = parts.reduce((sum, s) => sum + textWidth(font(17), s) + 26, 26), x = 1250 - w + (1 - p) * 120;
    g.globalAlpha = p;
    slab(g, x, 22, w, 34, { fill: C.ink, alpha: 0.8 });
    let cx = x + 26;
    parts.forEach((s, i) => {
      text(g, s, cx, 40, { size: 17, font, baseline: 'middle', color: i ? C.paper : C.gold });
      cx += textWidth(font(17), s) + 26;
      if (i < parts.length - 1) slab(g, cx - 18, 34, 7, 12, { fill: C.haze });
    });
    g.globalAlpha = 1;
  }

  /** The two sides by name, meeting above the crack. */
  drawTeams(g, t) {
    const p = ease.back(clamp01((t - 12) / 13)), h = 38, y = 20, w = 170, mid = 668;
    if (p <= 0) return;
    g.save();
    g.globalAlpha = clamp01(p * 2);
    TEAM_NAMES.forEach((name, i) => {
      const x = i ? mid + 2 + (1 - p) * 220 : mid - w - (1 - p) * 220 + h * SLANT - 2;
      slab(g, x + (i ? 5 : -5), y + 5, w, h, { fill: shade(TEAM_COLORS[i], 0.45) });
      slab(g, x, y, w, h, { fill: TEAM_COLORS[i], edge: C.ink, edgeW: 3, lit: true, print: 0.4 });
      lettering(g, name, x + w / 2, y + h / 2 + 9.5, { size: 19, color: C.ink, align: 'center' });
    });
    g.restore();
  }

  drawRoster(g, t, alpha) {
    const hide = clamp01(this.band.at(alpha)), order = ROSTER.map((_, i) => i).sort((a, b) => this.hover[a].value - this.hover[b].value);
    if (hide > 0.99) return;
    g.save();
    g.translate(0, hide * 190);
    g.globalAlpha = 1 - hide;
    // Frames glide below the tiles; several on one tile stand around each other.
    const marks = this.marks(), depth = new Map();
    for (const m of marks) { const k = depth.get(m.pick) ?? 0; depth.set(m.pick, k + 1); m.ring = k; }
    for (const m of [...marks].reverse()) {
      const x = m.card.cursor.at(alpha) - TILE_W / 2, e = 5 + m.ring * 5, up = 7 * this.hover[ROSTER.indexOf(m.pick)].at(alpha), p = clamp01((t - 14) / 8);
      if (p > 0) slab(g, x - e * 1.25, TILE_Y - e - up, TILE_W + e * 2.5, TILE_H + e * 2, { fill: m.color, alpha: p });
    }
    for (const i of order) this.drawTile(g, i, t, alpha);
    for (const m of marks) this.drawMark(g, m, t, alpha);
    g.restore();
  }

  /** Cursors, in the order of the slots: every player, and the computer slot that the first player works on. */
  marks() {
    const { line } = this, out = [];
    line.slots.forEach((s, i) => {
      if (s.kind === 'none' || (s.kind !== 'human' && !this.working?.includes(i))) return;
      out.push({ card: this.cards[i], pick: s.pick, color: this.accent(i), tag: s.kind === 'human' ? `P${line.place(i) + 1}` : 'CPU', locked: s.locked, at: line.place(i) });
    });
    return out;
  }

  drawTile(g, i, t, alpha) {
    const id = ROSTER[i], p = ease.back(clamp01((t - 8 - i * 1.4) / 13)), f = clamp01(this.hover[i].at(alpha));
    if (p <= 0) return;
    const x = tileX(i), y = TILE_Y + (1 - p) * 120 - f * 7, color = CREST_COLORS[id] ?? C.violet, pad = 4, up = 20; // ears stick out
    g.save();
    g.globalAlpha *= clamp01(p * 2);
    for (const [on, a] of [[false, 1], [true, f]]) { // a quiet picture, and a bright one that fades in
      if (a <= 0.01) continue;
      const s = sprites.get(`tile-${id}-${on}`, TILE_W + pad * 2, TILE_H + pad + up, p => { p.translate(pad, up); this.paintTile(p, id, color, on); });
      const before = g.globalAlpha;
      g.globalAlpha = before * a;
      g.drawImage(s.canvas, x - pad, y - up, s.w, s.h);
      g.globalAlpha = before;
    }
    g.restore();
  }

  paintTile(g, id, color, on) {
    slab(g, 0, 0, TILE_W, TILE_H, { fill: C.ink });
    const sky = g.createLinearGradient(0, 0, 0, TILE_H);
    for (const [at, c] of on ? [[0, blend(color, C.paper, 0.35)], [1, shade(color, 0.25)]] : [[0, blend(color, C.night, 0.55)], [1, blend(color, C.ink, 0.72)]]) sky.addColorStop(at, c);
    slab(g, 3.6, 3, TILE_W - 7.2, TILE_H - 6, { fill: sky, print: on ? 0.8 : 0.3, lit: true });
    if (id === RANDOM) lettering(g, '?', TILE_W / 2 + 2, TILE_H / 2 + 17, { size: 46, color: on ? C.ink : C.paper, align: 'center', outline: on ? 0 : 4 });
    else {
      g.save(); slabPath(g, 3.6, -20, TILE_W + 18 * SLANT, TILE_H + 17); g.clip();
      drawBust(g, id, 0, 4, 3, ...FACE);
      g.restore();
    }
    const name = id === RANDOM ? 'Random' : getCharacter(id).short;
    slab(g, 3.6, TILE_H - 23, TILE_W - 7.2 - (TILE_H - 26) * SLANT, 20, { fill: C.ink, alpha: on ? 0.95 : 0.8 });
    text(g, name, TILE_W / 2 - 8, TILE_H - 12.5, { size: 15.5, color: on ? C.paper : C.mute, align: 'center', baseline: 'middle', max: 100 });
  }

  drawMark(g, m, t, alpha) {
    const p = ease.back(clamp01((t - 18 - m.at * 2) / 10)), w = m.tag.length > 2 ? 46 : 38, h = 23;
    if (p <= 0) return;
    const x = m.card.cursor.at(alpha) + 14 + (m.at - 1.5) * 43, y = TILE_Y - 24 + (m.locked ? 5 : Math.sin(t * 0.11 + m.at) * 2) - (1 - p) * 30;
    const s = sprites.get(`mark-${m.tag}-${m.color}-${m.locked}`, w + 10, h + 16, q => {
      q.translate(5, 4);
      for (const [grow, color] of [[3, C.ink], [0, m.color]]) {
        q.beginPath(); q.moveTo(w / 2 - 8 - grow, h - 2); q.lineTo(w / 2 + 6 + grow, h - 2); q.lineTo(w / 2 - 3, h + 7 + grow * 0.9); q.closePath();
        q.fillStyle = color; q.fill();
      }
      slab(q, 0, 0, w, h, { fill: m.color, edge: C.ink, edgeW: 3 });
      lettering(q, m.tag, w / 2 - 1, h / 2 + 6.5, { size: 13, color: C.ink, align: 'center' });
    });
    g.drawImage(s.canvas, Math.round(x - w / 2 - 5), Math.round(y - 4), w + 10, h + 16);
  }

  /** Everybody is ready: the roster drops away, two slabs race across, and the word lands on them. */
  drawBand(g, t, alpha) {
    const since = this.readyAt ? t - this.readyAt : 999, fade1 = clamp01(this.band.at(alpha)), y = BAND_Y, gone = !this.readyAt;
    g.save();
    if (gone) g.globalAlpha = fade1;
    sweep(g, y - 7, BAND_H + 14, gone ? 99 : since, 1e6, C.coral);
    sweep(g, y, BAND_H, gone ? 99 : since - 2, 1e6, C.ink);
    if (!gone) this.words.ready.draw(g, 420, y + BAND_H / 2 - 3, since - 3, 1e9);
    const p = ease.back(clamp01((since - 9) / 12));
    if (p > 0) {
      const { line } = this, last = lastDevice(), device = last === 'mouse' || line.ownedBy(last) >= 0 ? last : line.slots[line.lead].device;
      const style = padStyleOf(device), code = menuCodes(device, 'ok')[0], label = 'Choose a stage', size = 27;
      const gw = glyphWidth(code, 36, style), w = gw + letterWidth(label.toUpperCase(), size) + 96, x = 690 + (1 - p) * 200, yy = y + 28, beat = 0.5 + 0.5 * Math.sin(t * 0.1);
      g.globalAlpha *= clamp01(p * 2);
      slab(g, x - 9, yy + 6, w, 60, { fill: C.coral });
      slab(g, x, yy, w, 60, { fill: C.gold, print: 0.5, lit: true, bolt: 10 });
      glyph(g, code, x + 30, yy + 31 - beat * 2, { h: 36, style });
      lettering(g, label, x + 44 + gw, yy + 44, { size, color: C.ink });
    }
    g.restore();
  }

  /** Who could still join, and with which button. */
  drawJoin(g, t) {
    if (this.training || this.readyAt || this.line.slots.every(s => s.kind === 'human')) return;
    const free = input.devices().filter(d => this.line.ownedBy(d.id) < 0), p = ease.out(clamp01((t - 16) / 12)), font = s => F.body(s, 600);
    const list = free.map(d => ({ code: menuCodes(d.id, 'ok')[0], style: padStyleOf(d.id), name: deviceName(d.id) })), pads = input.devices().some(d => d.type === 'gamepad');
    if (!pads) list.push({ code: 'B0', style: 'xbox', name: 'Gamepad' });
    if (p <= 0) return;
    const lead = 'Join in:', room = this.hintBar.x - 34 - 14, width = () => list.reduce((sum, d) => sum + glyphWidth(d.code, 25, d.style) + textWidth(font(16), d.name) + 26, textWidth(F.display(18), lead) + 44);
    while (list.length > 1 && width() > room) list.pop(); // the hints on the right go first
    const w = width();
    if (w > room) return;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * -80, 0);
    slab(g, 34, 670, w, 40, { fill: C.ink, alpha: 0.82 });
    let x = 34 + 24 + text(g, lead, 58, 691, { size: 18, color: C.gold, baseline: 'middle' }) + 14;
    for (const d of list) { x += glyph(g, d.code, x, 690, { h: 25, style: d.style }) + 7; x += text(g, d.name, x, 691, { size: 16, font, baseline: 'middle' }) + 19; }
    g.restore();
  }

  /** The buttons of whoever moved last, for what he can do now. */
  drawKeys(g) {
    const { line } = this, last = lastDevice(), own = last === 'mouse' ? line.lead : line.ownedBy(last), i = own >= 0 ? own : line.lead, device = own >= 0 ? last : line.slots[i].device, target = line.target(i), list = [];
    const mine = line.slots[i].device, otherHalf = !isPad(mine) && line.ownedBy(mine === 'kb1' ? 'kb2' : 'kb1') < 0; // nobody plays with the other half of the keyboard
    const tab = this.training ? '' : target !== i ? 'Level' : MODES[this.rules.mode].teams ? 'Team' : otherHalf ? 'Other keys' : '';
    if (target >= 0) {
      if (line.slots[target].kind !== 'none') list.push(['lr', 'Fighter'], ['ud', 'Colour']);
      if (tab) list.push(['tabs', tab]);
      if (line.slots[target].kind !== 'none') list.push(['alt2', 'About']);
      list.push(['ok', line.slots[target].kind === 'none' ? 'Leave it empty' : 'Ready']);
    } else if (!this.readyAt) list.push(['alt2', 'About']);
    list.push(['back', target === i ? (i === line.lead ? 'Back' : 'Leave') : 'Change']);
    const key = `${device}|${list.flat()}`;
    if (key !== this.hintBar.key) this.hintBar = layoutHints(last === 'mouse' ? list.filter(([a]) => a === 'back' || a === 'alt2') : list, device);
    this.hintBar.key = key;
    drawHintBar(g, this.hintBar);
  }
}

/** Character choice for training: one player and a dummy. */
export class TrainingSelectScreen extends CharSelectScreen {
  constructor(app) { super(app); this.training = true; }
}
