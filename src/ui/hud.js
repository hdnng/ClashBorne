// The in-match display: one card per fighter, timer, announcer, KO banner, player tags and off-screen bubbles.
//
//   const hud = new Hud(config)                    baking happens here: create it while the curtain is closed
//   hud.handle(ev, m)                              every sim event
//   hud.update(m)                                  once per display tick, also while the world is frozen
//   hud.draw(g, m, { camera, views, alpha })       every frame, on the UI canvas
//
// Drawing is incremental. Everything that stands still lives in cells with rectangles of their own; a cell is cleared and
// drawn again only when its content changed. Moving things (tags, bubbles, numbers, words) are erased and redrawn every
// frame, and cells they touched are repaired. The app wipes the whole canvas now and then (resize, pause, curtain) and
// then raises `g.epoch`; the HUD notices and redraws everything. A context without `epoch` is redrawn completely each time.
//
// No strokes and no clips in here (PLAN section 8): outlines are larger fills or come from baked pictures.
import { EV } from '../sim/events.js';
import { PHASE, ST, TICK_RATE } from '../sim/constants.js';
import { matchConfig } from '../sim/state.js';
import { damageRgb } from '../data/tuning.js';
import { getCharacter } from '../data/characters.js';
import { getStage } from '../data/stages/index.js';
import { MEET, PART, Word, sweep } from './announce.js';
import { drawPortrait, preparePortraits } from './portraits.js';
import { drawIcon, iconsReady } from './links.js';
import { letterPens, letterWidth } from './lettering.js';
import { fitSize, lettering, slab, slabPath, sprites, text, textWidth } from './draw.js';
import { C, F, PLAYER_COLORS, SLANT, Spring, TEAM_COLORS, TEAM_NAMES, blend, clamp01, ease, fade, makeCanvas } from './theme.js';
import { settings } from './settings.js';

const W = 1280, TOP = 10;
/** Size of a card in its own units; `scale` in LAYOUTS turns them into logical pixels. */
const CARD_W = 262, MAIN_H = 72, FOOT_Y = 72, FOOT_H = 20;
const LAYOUTS = {
  1: { scale: 1.2, x: [24], flip: [false] },
  2: { scale: 1.2, x: [24, W - 24 - CARD_W * 1.2], flip: [false, true] },
  3: { scale: 1.08, x: [20, (W - CARD_W * 1.08) / 2, W - 20 - CARD_W * 1.08], flip: [false, false, true] },
  4: { scale: 1, x: [14, 286, 732, 1004], flip: [false, false, true, true] },
};
/** Slow idle motion is drawn every few ticks only: the pip of the last stock, and a number in the danger zone. */
const BLINK = 6, TREMBLE = 5;
const ALERT_TICKS = 130, SHATTER_TICKS = 30, BANNER_TICKS = 150, NUMBER_TICKS = 48;
const WU_PER_M = 72;                      // a fighter is 129 wu and about 1.8 m tall
const LAST_SECONDS = 30;

/** The colour of every damage value. From CRITICAL on, the reds are too dark for ink, so the number gets a glowing edge instead. */
const CRITICAL = 150, CRITICAL_EDGE = '#FFE3CC';
const NUMBER_SIZE = 37, PERCENT_SIZE = 16;
/** Floating damage numbers by strength of the hit: size and colour. */
const POPS = [[15, C.paper], [18.5, C.gold], [22, '#FF9A2E'], [25.5, C.coral]];
const DAMAGE_COLOR = [], DAMAGE_EDGE = [];
for (let d = 0; d <= 300; d++) {
  DAMAGE_COLOR.push(`rgb(${damageRgb(d).join(',')})`);
  DAMAGE_EDGE.push(d < CRITICAL ? C.ink : CRITICAL_EDGE);
}
const ofDamage = (table, d) => table[Math.max(0, Math.min(300, Math.round(d)))];

/** Everything the display remembers about one fighter. */
class Card {
  constructor(slot, id, color) {
    const char = getCharacter(slot.charId);
    this.id = id;
    this.charId = slot.charId;
    this.palette = slot.color;
    this.name = char.short;
    this.human = slot.control === 'human';
    this.tag = this.human ? `P${id + 1}` : 'CPU';
    this.color = color;
    this.shown = 0; this.target = 0;      // damage on display, and the real one it is counting up to
    this.kick = 0; this.kickPower = 0;    // ticks of number shake left
    this.stocks = -1;
    this.weapon = 'unarmed'; this.gadget = ''; this.pop = 0;
    this.meter = 1; this.ready = 0;       // dodge: 0..1 refilled, ticks of the "ready" flash
    this.down = false; this.out = false;
    this.alert = 0; this.mood = 'neutral'; this.moodT = 0;
    this.veil = new Spring(1, 0.16, 0.6); // transparent while somebody fights behind the card
    this.cells = { main: null, pips: null, meter: null };
    this.sx = 0; this.sy = 0; this.seen = false; // head on screen, this frame
  }

  soil() { for (const c of Object.values(this.cells)) c.dirty = true; }
}

const byHeight = (a, b) => b.sy - a.sy;
const overlap = (a, b) => a[0] < b.x + b.w && a[0] + a[2] > b.x && a[1] < b.y + b.h && a[1] + a[3] > b.y;

export class Hud {
  /** @param {Partial<import('../sim/state.js').MatchConfig>} partial  the config the match was made from */
  constructor(partial) {
    const config = this.config = matchConfig(partial);
    this.teams = config.mode === '2v2';
    const n = config.slots.length, layout = this.layout = LAYOUTS[n];
    this.cards = config.slots.map((slot, i) => new Card(slot, i, this.teams ? TEAM_COLORS[slot.team % 2] : PLAYER_COLORS[i]));
    // Team mates stand next to each other: Ember on the left, Tide on the right.
    const order = this.cards.map(c => c.id);
    if (this.teams) order.sort((a, b) => config.slots[a].team - config.slots[b].team || a - b);
    this.cells = [];
    order.forEach((id, place) => {
      const c = this.cards[id], s = layout.scale, x = layout.x[place];
      c.x = x; c.flip = layout.flip[place];
      const cell = (name, cx, cy, w, h) => { const r = { card: c, name, x: x + (c.flip ? CARD_W - cx - w : cx) * s, y: TOP + cy * s, w: w * s, h: h * s, dirty: true }; c.cells[name] = r; this.cells.push(r); };
      cell('main', -4, -4, CARD_W + 8, MAIN_H + 4);
      cell('pips', 66, FOOT_Y, 112, FOOT_H);
      cell('meter', 178, FOOT_Y, 84, FOOT_H);
    });
    this.timerY = n === 3 ? TOP + (MAIN_H + FOOT_H) * layout.scale + 2 : TOP;
    this.bannerY = n === 2 ? this.timerY + 52 : Math.max(this.timerY + 52, TOP + (MAIN_H + FOOT_H) * layout.scale + 8);
    this.timer = { card: null, name: 'timer', x: 566, y: this.timerY, w: 148, h: 52, dirty: true, label: '' };
    this.cells.push(this.timer);

    this.old = Array.from({ length: 40 }, () => [0, 0, 0, 0]); // rectangles drawn by moving things in the last frame, reused
    this.oldCount = 0;
    this.k = 1;                           // screen pixels per logical pixel
    this.wordY = n === 3 ? 306 : 264;     // with three cards the timer hangs lower
    this.tagged = [];
    this.epoch = -1;
    this.t = 0;
    this.word = null;                     // { word, t, hold, y, band }
    this.next = null;                     // word that waits for its moment: { in, ... }
    this.banner = null;
    this.queue = [];
    this.shards = [];                     // breaking stock pips
    this.numbers = Array.from({ length: 14 }, () => ({ t: NUMBER_TICKS, x: 0, y: 0, dmg: 0, power: 0, victim: -1 }));
    this.intro = config.countdown !== false;
    this.point = { x: 0, y: 0 };
    this.words = {};
    this.bake();
  }

  /** Announcer words for this resolution. */
  bake() {
    this.bakedAt = sprites.scale;
    const add = (key, size, paint) => { this.words[key] = new Word(key, size, paint, Math.min(2, sprites.scale)); };
    if (this.config.countdown !== false) { add('3', 196, 'coral'); add('2', 196, 'gold'); add('1', 196, 'cream'); }
    add('GO!', 190, 'teal');
    add('GAME!', 168, 'gold');
    if (this.config.timeLimit) add('TIME!', 168, 'coral');
    // Everything the first hit will need, so that it does not have to be painted in the middle of the fight.
    const { g } = makeCanvas(4, 4);
    for (const c of this.cards) preparePortraits(c.charId, c.palette);
    for (const edge of [C.ink, CRITICAL_EDGE]) { this.drawDigits(g, '0123456789', 0, 0, NUMBER_SIZE, C.ink, edge, 3); this.drawDigits(g, '%', 0, 0, PERCENT_SIZE, C.ink, edge, 2.4); }
    if (settings.damageNumbers) for (const [size, color] of POPS) this.drawDigits(g, '0123456789', 0, 0, size, color, C.ink, 3);
  }

  /** The browser has lost all pictures. Digits, names and portraits are with the sprites, which the app has thrown away before. */
  repaint() { this.bake(); for (const c of this.cells) c.dirty = true; }

  // ---- events --------------------------------------------------------------------------------------------------------

  handle(ev) {
    const { cards } = this;
    switch (ev.type) {
      case EV.COUNTDOWN:
        if (ev.n === 0) { this.say('GO!', 24, this.wordY - 12, C.teal); this.intro = false; } else this.say(String(ev.n), 40, this.wordY);
        break;
      case EV.HIT: {
        const c = cards[ev.victim];
        c.kick = 10 + ev.strength * 5;
        c.kickPower = 3 + ev.strength * 2.4;
        c.mood = 'hurt'; c.moodT = Math.max(24, ev.hitstun ?? 0);
        c.cells.main.dirty = true;
        if (settings.damageNumbers) this.number(ev);
        break;
      }
      case EV.PICKUP: cards[ev.id].pop = 14; cards[ev.id].cells.main.dirty = true; break;
      case EV.STOCK_LOST: {
        const c = cards[ev.id];
        if (this.config.stocks) {
          this.shards.push({ card: c, index: ev.stocksLeft, t: 0 });
          if (ev.stocksLeft === 1) c.alert = ALERT_TICKS;
        }
        c.soil();
        break;
      }
      case EV.KO: this.knockout(ev); break;
      case EV.RESPAWN: cards[ev.id].shown = 0; cards[ev.id].soil(); break;
      case EV.MATCH_END: this.finish(ev); break;
      default:
    }
  }

  say(key, hold, y, band = '') { if (this.words[key]) this.word = { word: this.words[key], t: 0, hold, y, band }; }

  /** Floating damage number. Hits of one flurry add up in the same number instead of covering each other. */
  number(ev) {
    let n = this.numbers.find(k => k.victim === ev.victim && k.t < 14);
    if (n) { n.dmg += ev.dmg; n.power = Math.max(n.power, ev.strength); } else {
      n = this.numbers.reduce((a, b) => (b.t > a.t ? b : a));
      n.dmg = ev.dmg; n.power = ev.strength;
    }
    // It jumps out sideways, away from the attacker, so that it covers neither the impact nor the name tag.
    n.victim = ev.victim; n.t = 0; n.x = ev.x; n.y = ev.y; n.side = Math.cos((ev.angle ?? 0) * Math.PI / 180) < 0 ? -1 : 1;
  }

  knockout(ev) {
    const victim = this.cards[ev.id], by = ev.by >= 0 && !ev.selfDestruct ? this.cards[ev.by] : null;
    const item = { t: 0, victim, by, line: by ? getCharacter(by.charId).koLine : 'Nobody else to blame.' };
    if (ev.last) { this.queue.length = 0; this.banner = item; } else if (this.banner) this.queue.push(item); else this.banner = item;
    if (this.banner !== item) this.banner.t = Math.max(this.banner.t, BANNER_TICKS - 90); // make room, but leave time to read
  }

  finish(ev) {
    const { winners } = ev, names = winners.map(i => this.cards[i]);
    const label = this.teams && names.length ? `${TEAM_NAMES[this.config.slots[winners[0]].team % 2]} wins` : names.length === 1 ? `${names[0].name} wins` : '';
    // The final blow has the stage first; the word arrives while its dust settles.
    this.next = { in: ev.reason === 'time' ? 1 : 34, key: ev.reason === 'time' ? 'TIME!' : 'GAME!', winner: label, color: names[0]?.color ?? C.gold };
  }

  // ---- once per tick --------------------------------------------------------------------------------------------------

  update(m) {
    this.t++;
    for (const c of this.cards) this.updateCard(c, m.fighters[c.id]);
    this.updateTimer(m);
    if (this.next && --this.next.in <= 0) {
      this.say(this.next.key, 400, this.wordY + 26, C.coral);
      if (this.word) { this.word.winner = this.next.winner; this.word.color = this.next.color; }
      this.next = null;
    }
    if (this.word && ++this.word.t > this.word.hold + PART) this.word = null;
    if (this.banner && ++this.banner.t >= BANNER_TICKS) this.banner = this.queue.shift() ?? null;
    if (this.shards.length) { for (const s of this.shards) s.t++; this.shards = this.shards.filter(s => s.t < SHATTER_TICKS); }
    for (const n of this.numbers) if (n.t < NUMBER_TICKS) n.t++;
  }

  updateCard(c, f) {
    const { main, pips, meter } = c.cells;
    if (f.damage !== c.target) { c.target = f.damage; if (f.damage < c.shown) c.shown = f.damage; main.dirty = true; }
    if (c.shown !== c.target) { // count up quickly: the number runs while it shakes
      const d = c.target - c.shown;
      c.shown = Math.abs(d) < 0.6 ? c.target : c.shown + d * 0.28;
      main.dirty = true;
    }
    if (c.kick) { c.kick--; main.dirty = true; } else if (c.shown >= CRITICAL && !c.out && this.t % TREMBLE === 0) main.dirty = true; // trembles when a hit could be the last
    if (c.pop) { c.pop--; main.dirty = true; }
    if (c.moodT && --c.moodT === 0) { c.mood = 'neutral'; main.dirty = true; }
    if (f.weapon !== c.weapon || f.gadget !== c.gadget) { c.weapon = f.weapon; c.gadget = f.gadget; main.dirty = true; }
    if (f.stocks !== c.stocks) { c.stocks = f.stocks; pips.dirty = true; }
    const down = f.state === ST.KO && !f.out;
    if (down !== c.down || f.out !== c.out) { c.down = down; c.out = f.out; c.soil(); }
    if (c.alert) { c.alert--; if (c.alert % 4 === 3 || !c.alert) c.soil(); } else if (c.stocks === 1 && this.config.stocks > 1 && !c.out && this.t % BLINK === 0) pips.dirty = true;
    const level = f.dodgeCd > 0 ? 1 - f.dodgeCd / Math.max(1, f.dodgeCdMax) : 1;
    if (level !== c.meter) { if (level === 1) c.ready = 12; c.meter = level; meter.dirty = true; }
    if (c.ready) { c.ready--; meter.dirty = true; }
    if (c.veil.update()) c.soil();
  }

  updateTimer(m) {
    const { timer } = this, limit = this.config.timeLimit;
    let label = '';
    if (this.config.mode === 'training') label = 'TRAINING';
    else if (limit) {
      const s = Math.ceil(Math.max(0, limit - m.clock) / TICK_RATE);
      label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      timer.seconds = s;
    }
    if (label !== timer.label) { timer.label = label; timer.beat = 8; timer.dirty = true; }
    if (timer.beat) { timer.beat--; if (timer.seconds <= LAST_SECONDS) timer.dirty = true; }
  }

  // ---- once per frame ---------------------------------------------------------------------------------------------------

  /** @param {{ camera?: Object, views?: Object[], alpha?: number }} [view] */
  draw(g, m, { camera = null, alpha = 1 } = {}) {
    if (this.bakedAt !== sprites.scale) this.bake();
    const full = g.epoch === undefined || g.epoch !== this.epoch;
    if (full) this.k = g.getTransform().a;
    this.epoch = g.epoch;
    const { k, old } = this;
    if (camera) this.locate(m, camera, alpha);
    if (full) for (const c of this.cells) c.dirty = true;
    else for (let i = 0; i < this.oldCount; i++) {
      const r = old[i];
      this.erase(g, r[0], r[1], r[2], r[3], k);
      for (const c of this.cells) if (!c.dirty && overlap(r, c)) c.dirty = true;
    }
    this.oldCount = 0;
    for (const c of this.cells) if (c.dirty && !full) this.erase(g, c.x, c.y, c.w, c.h, k);
    for (const c of this.cells) if (c.dirty) { c.dirty = false; this.drawCell(g, c, alpha); }

    if (camera) { this.drawTags(g); this.drawBubbles(g, m); this.drawNumbers(g, camera, alpha); }
    for (const s of this.shards) this.drawShards(g, s, alpha);
    if (this.banner) this.drawBanner(g, this.banner, this.banner.t + alpha);
    if (this.word) this.drawWord(g, this.word, this.word.t + alpha);
    else if (this.intro && m.phase === PHASE.COUNTDOWN) this.drawStageName(g, m.phaseT + alpha);
  }

  erase(g, x, y, w, h, k) {
    const x0 = Math.floor(x * k) / k, y0 = Math.floor(y * k) / k;
    g.clearRect(x0, y0, Math.ceil((x + w) * k) / k - x0, Math.ceil((y + h) * k) / k - y0);
  }

  /** Register the box of something that moves. It is erased before the next frame. */
  touch(x, y, w, h) {
    const r = this.old[this.oldCount] ?? (this.old[this.oldCount] = [0, 0, 0, 0]);
    r[0] = x - 2; r[1] = y - 2; r[2] = w + 4; r[3] = h + 4;
    this.oldCount++;
  }

  /** Where everybody is on screen, and whose card is in the way. */
  locate(m, camera, alpha) {
    for (const c of this.cards) {
      const f = m.fighters[c.id], p = camera.toScreen(f.px + (f.x - f.px) * alpha, f.py + (f.y - f.py) * alpha, alpha, this.point);
      const zoom = camera.zoom ?? 1;
      c.sx = p.x; c.sy = p.y; c.zoom = zoom;
      c.seen = !f.out && f.state !== ST.KO;
      c.away = c.seen && (p.x < -18 || p.x > W + 18 || p.y < 0 || p.y - 120 * zoom > 728);
    }
    for (const c of this.cards) {
      const { x } = c, w = CARD_W * this.layout.scale, h = (MAIN_H + FOOT_H) * this.layout.scale + TOP;
      const hidden = this.cards.some(o => o.seen && !o.away && o.sx > x - 18 && o.sx < x + w + 18 && o.sy - 130 * o.zoom < h && o.sy > 0);
      c.veil.target = hidden ? 0.3 : 1;
    }
  }

  // ---- cards -------------------------------------------------------------------------------------------------------------

  drawCell(g, cell, alpha) {
    if (!cell.card) { this.drawTimer(g); return; }
    const c = cell.card, s = this.layout.scale;
    g.save();
    g.translate(c.x, TOP);
    g.scale(s, s);
    g.globalAlpha = c.veil.at(alpha) * (c.out ? 0.5 : 1);
    if (cell.name === 'main') this.drawMain(g, c); else if (cell.name === 'pips') this.drawPips(g, c); else this.drawMeter(g, c);
    g.restore();
  }

  /** Blinking of the last-stock alarm. With reduced flashes it lights up once and stays on. */
  beat(c) { return c.alert > 0 && (settings.reduceFlash || (c.alert >> 2) % 2 === 0); }

  drawMain(g, c) {
    const { flip } = c, bx = (x, w) => (flip ? CARD_W - x - w : x), ax = x => (flip ? CARD_W - x : x), align = flip ? 'right' : 'left';
    const loud = this.beat(c), base = g.globalAlpha;
    slab(g, bx(26, 230), 24, 230, 47, { fill: loud ? C.paper : c.color });
    slab(g, bx(34, 226), 18, 226, 48, { fill: loud ? blend(C.ink, C.coralDeep, 0.6) : C.ink, alpha: 0.94, lit: true });

    // Portrait on a slab in the colour of the danger.
    const px = bx(2, 80), hot = ofDamage(DAMAGE_COLOR, c.shown);
    slab(g, px, 4, 80, 63, { fill: c.out ? C.haze : hot, edge: C.ink, edgeW: 3 });
    drawPortrait(g, c.charId, c.palette, c.down || c.out ? 'ko' : c.mood, px + 40, 35, 62, flip);
    if (c.down || c.out) { slab(g, px, 4, 80, 63, { fill: C.ink, alpha: 0.55 }); g.globalAlpha = base; }

    // Who it is.
    if (c.alert) {
      slab(g, bx(88, 110), 0, 110, 16, { fill: C.coral });
      text(g, 'Last stock!', ax(143), 8.5, { size: 13, align: 'center', baseline: 'middle', color: C.paper });
    } else {
      this.stamp(g, c, `name-${c.name}-${c.tag}-${c.color}-${flip ? 1 : 0}`, bx(84, 170), -2, 170, 24, p => {
        const tw = c.human ? 28 : 34, lx = x => (flip ? 170 - x : x);
        slab(p, flip ? 166 - tw : 4, 2, tw, 16, { fill: c.color });
        text(p, c.tag, lx(4 + tw / 2), 10.5, { size: 13, align: 'center', baseline: 'middle', color: C.ink });
        text(p, c.name, lx(10 + tw), 15, { size: 15, align, outline: 2.5, max: 110 });
      });
    }

    this.drawDamage(g, c, ax(89), flip);
    this.drawGear(g, c, bx);
  }

  /** Put a baked picture into the card, on whole screen pixels. Box in card units. */
  stamp(g, c, key, x, y, w, h, paint) {
    const s = this.layout.scale, { canvas } = sprites.get(`hud-${key}-${s}`, w * s, h * s, p => { p.scale(s, s); paint(p); }), k = this.k;
    const px = (Math.round((c.x + x * s) * k) / k - c.x) / s, py = (Math.round((TOP + y * s) * k) / k - TOP) / s;
    g.drawImage(canvas, px, py, canvas.width / (k * s), canvas.height / (k * s));
  }

  /** A number with an outline: baked outlines first, then all faces in one fill, in whatever colour the moment asks for. */
  drawDigits(g, str, x, y, size, color, edge, line) {
    const s = this.layout.scale, pens = letterPens(str, size), h = size + line * 2 + 2;
    for (let i = 0; i < str.length; i++) {
      const w = letterWidth(str[i], size) + size * SLANT + line * 2 + 4;
      const { canvas } = sprites.get(`digit-${str[i]}-${size}-${edge}-${s}`, w * s, h * s, p => { p.scale(s, s); lettering(p, str[i], line + 2, size + line + 1, { size, color: edge, outline: line, outlineColor: edge }); });
      g.drawImage(canvas, x + pens[i] - line - 2, y - size - line - 1, w, h);
    }
    lettering(g, str, x, y, { size, color });
  }

  drawDamage(g, c, x, flip) {
    if (c.out) { lettering(g, 'OUT', x, 56, { size: 27, color: C.mute, align: flip ? 'right' : 'left' }); return; }
    const value = Math.min(999, Math.round(c.shown)), digits = String(value), size = NUMBER_SIZE, wd = letterWidth(digits, size), wp = letterWidth('%', PERCENT_SIZE);
    const total = wd + wp + 8, left = flip ? x - total - size * SLANT : x, kick = c.kick / 25;
    // The number jumps on the first frames of a hit, shakes, and settles.
    const grow = 1 + 0.42 * Math.max(0, kick) ** 1.6, sway = c.kick ? Math.sin(c.kick * 2.6) * c.kickPower * Math.min(1, kick * 1.5) : value >= CRITICAL ? Math.sin(Math.floor(this.t / TREMBLE) * 2.2) * 0.8 : 0;
    const mx = left + total / 2, my = 43;
    g.save();
    if (c.down) g.globalAlpha *= 0.4;
    g.translate(mx + sway, my - kick * 5 + sway * 0.4);
    g.scale(grow, grow);
    g.translate(-mx, -my);
    const flash = c.kick > 9 && !settings.reduceFlash, color = flash ? '#FFFFFF' : ofDamage(DAMAGE_COLOR, value), outlineColor = flash ? C.ink : ofDamage(DAMAGE_EDGE, value);
    this.drawDigits(g, digits, left, 61, size, color, outlineColor, 3);
    this.drawDigits(g, '%', left + wd + 6, 61, PERCENT_SIZE, color, outlineColor, 2.4);
    g.restore();
  }

  drawGear(g, c, bx) {
    if (c.out) return;
    const x = bx(205, 50), armed = c.weapon !== 'unarmed', pop = c.pop / 14;
    slab(g, x, 22, 50, 40, { fill: pop > 0.5 ? C.gold : fade(C.paper, armed ? 0.16 : 0.07) });
    const ready = iconsReady() ? '' : '?';
    const put = (what, cx, cy, size, color) => {
      const s = sprites.get(`hud-${what}-${size}-${color}${ready}`, size + 8, size + 8, p => drawIcon(p, what, size / 2 + 4, size / 2 + 4, size, color));
      const z = (size + 8) * (1 + pop * 0.45);
      g.drawImage(s.canvas, cx - z / 2, cy - z / 2, z, z);
    };
    put(c.weapon, x + 25, 42, 34, pop > 0.5 ? C.ink : armed ? C.paper : C.haze);
    if (c.gadget) { const gx = bx(230, 30); slab(g, gx, 5, 30, 24, { fill: C.gold, edge: C.ink, edgeW: 2 }); put(c.gadget, gx + 15, 17, 20, C.ink); } // a badge on the corner
  }

  pipX(c, i) { const x = 84 + i * (this.config.stocks > 4 ? 18 : 20); return c.flip ? CARD_W - x - 17 : x; } // five still fit beside the dodge meter

  drawPips(g, c) {
    const total = this.config.stocks;
    if (!total) { this.stamp(g, c, `endless-${c.color}`, c.flip ? CARD_W - 106 : 82, FOOT_Y, 24, 18, p => lettering(p, '∞', 4, 14, { size: 11, color: c.color, outline: 2.4 })); return; }
    const blink = c.alert ? this.beat(c) : c.stocks === 1 && total > 1 && Math.sin(Math.floor(this.t / BLINK) * 0.66) > 0.35;
    if (total > 5) {
      const bx = c.flip ? CARD_W - 84 - 62 : 84;
      slab(g, bx, FOOT_Y + 1, 62, 16, { fill: C.ink, alpha: 0.94 });
      slab(g, bx + 7, FOOT_Y + 4, 16, 10, { fill: blink ? C.paper : c.color });
      text(g, `× ${c.stocks}`, bx + 30, FOOT_Y + 9.5, { size: 14, baseline: 'middle' });
      return;
    }
    for (let i = 0; i < total; i++) {
      const on = i < c.stocks;
      slab(g, this.pipX(c, i), FOOT_Y + 3, 17, 11, { fill: on ? (blink ? C.paper : c.color) : C.ink, alpha: on ? 1 : 0.5, edge: C.ink, edgeW: 2 });
    }
  }

  /** Dodge: full and teal when ready, a filling bar while it recovers. */
  drawMeter(g, c) {
    if (c.out) return;
    const x = c.flip ? CARD_W - 184 - 70 : 184, y = FOOT_Y + 4, full = c.meter >= 1;
    slab(g, x, y, 70, 8, { fill: C.ink, alpha: 0.7, edge: C.ink, edgeW: 2 });
    const w = 70 * c.meter;
    if (w > 3) slab(g, c.flip ? x + 70 - w : x, y, w, 8, { fill: c.ready > 4 ? '#FFFFFF' : full ? C.teal : '#8D79C4' });
  }

  drawTimer(g) {
    const { label, seconds, beat = 0 } = this.timer, y = this.timerY;
    if (!label) return;
    const late = this.config.timeLimit && seconds <= LAST_SECONDS, wide = label.length > 5, size = wide ? 17 : 25, w = wide ? 146 : 112;
    slab(g, 640 - w / 2 - 4, y + 5, w, 38, { fill: late ? C.gold : C.violet });
    slab(g, 640 - w / 2, y, w, 38, { fill: late ? C.coral : C.ink, alpha: 0.94, lit: true });
    const k = late ? 1 + beat * 0.03 : 1;
    g.save();
    g.translate(640, y + 19); g.scale(k, k);
    lettering(g, label, 0, size / 2, { size, align: 'center', color: C.paper });
    g.restore();
  }

  // ---- things that move -----------------------------------------------------------------------------------------------------

  /** Name tags over the heads. When two would overlap, the one further up moves on top. */
  drawTags(g) {
    const list = this.tagged;
    list.length = 0;
    for (const c of this.cards) if (c.seen && !c.away) list.push(c);
    list.sort(byHeight);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const w = c.human ? 40 : 38, h = c.human ? 27 : 22;
      c.tx = c.sx; c.ty = c.sy - 146 * c.zoom - 6;
      for (let j = 0; j < i; j++) { const o = list[j]; if (Math.abs(o.tx - c.tx) < 38 && Math.abs(o.ty - c.ty) < 22) c.ty = o.ty - 23; }
      c.ty = Math.max(c.ty, h + 2);
      const s = sprites.get(`tag-${c.tag}-${c.color}`, w, h, p => {
        const bh = h - 8;
        p.beginPath(); p.moveTo(w / 2 - 8, bh - 2); p.lineTo(w / 2 + 8, bh - 2); p.lineTo(w / 2 - 1, h - 1); p.closePath();
        p.fillStyle = C.ink; p.strokeStyle = C.ink; p.lineWidth = 3; p.lineJoin = 'round'; p.stroke();
        slab(p, 3, 2, w - 6, bh - 3, { fill: c.color, edge: C.ink, edgeW: 2 });
        p.beginPath(); p.moveTo(w / 2 - 6, bh - 2); p.lineTo(w / 2 + 6, bh - 2); p.lineTo(w / 2 - 1, h - 3); p.closePath(); p.fillStyle = c.color; p.fill();
        text(p, c.tag, w / 2, bh / 2 + 1.5, { size: c.human ? 16 : 12.5, color: C.ink, align: 'center', baseline: 'middle' });
      });
      const x = Math.round((c.tx - w / 2) * this.k) / this.k, y = Math.round((c.ty - h) * this.k) / this.k;
      g.drawImage(s.canvas, x, y, w, h);
      this.touch(x, y, w, h);
    }
  }

  /** Fighters outside the view: a portrait at the edge, an arrow, and how far away they are. */
  drawBubbles(g, m) {
    for (const c of this.cards) {
      if (!c.away) continue;
      const f = m.fighters[c.id], low = TOP + (MAIN_H + FOOT_H) * this.layout.scale + 44;
      const px = c.sx, py = c.sy - 62 * c.zoom;
      const x = Math.max(50, Math.min(W - 50, px)), y = Math.max(low, Math.min(650, py));
      const gone = Math.hypot(Math.max(0, -px, px - W), Math.max(0, -py, py - 720)) / c.zoom, r = 33 - Math.min(9, gone * 0.016), a = Math.atan2(py - y, px - x);
      const hit = f.hitstun > 0 && !settings.reduceFlash && (this.t >> 2) % 2 === 0;
      g.save();
      g.translate(x, y);
      for (const [grow, color] of [[3, C.ink], [0, c.color]]) { // arrow and disc as one shape, with the ink as a larger copy below
        const tip = r + 17 + grow * 1.7, side = r + 1, spread = 0.62 + grow * 0.035;
        g.beginPath();
        g.moveTo(Math.cos(a) * tip, Math.sin(a) * tip); g.lineTo(Math.cos(a + spread) * side, Math.sin(a + spread) * side); g.lineTo(Math.cos(a - spread) * side, Math.sin(a - spread) * side); g.closePath();
        g.moveTo(r + grow, 0); g.arc(0, 0, r + grow, 0, Math.PI * 2);
        g.fillStyle = color; g.fill();
      }
      g.beginPath(); g.arc(0, 0, r - 4, 0, Math.PI * 2); g.fillStyle = hit ? '#FFFFFF' : ofDamage(DAMAGE_COLOR, c.shown); g.fill();
      drawPortrait(g, c.charId, c.palette, c.mood, 0, 1, r * 1.5, px > W / 2);
      const label = `${Math.max(1, Math.round(gone / WU_PER_M))} m`;
      slab(g, -24, r - 3, 48, 18, { fill: C.ink });
      text(g, label, 0, r + 6.5, { size: 14, align: 'center', baseline: 'middle' });
      g.restore();
      this.touch(x - r - 24, y - r - 24, r * 2 + 48, r * 2 + 48);
    }
  }

  drawNumbers(g, camera, alpha) {
    for (const n of this.numbers) {
      if (n.t >= NUMBER_TICKS) continue;
      const t = n.t + alpha, p = t / NUMBER_TICKS, at = camera.toScreen(n.x, n.y, alpha, this.point), x = at.x + n.side * (34 + ease.outQuint(p) * 26);
      if (x < -40 || x > W + 40) continue;
      const [size, color] = POPS[n.power], pop = t < 7 ? 1.55 - t * 0.079 : 1, y = at.y - size / 2 + 8 - ease.out(p) * 34, label = String(Math.max(1, Math.round(n.dmg)));
      const w = letterWidth(label, size) + size * SLANT + 10, h = size + 10;
      g.save();
      g.globalAlpha = clamp01((1 - p) * 3.2);
      g.translate(x, y); g.scale(pop, pop);
      this.drawDigits(g, label, 5 - w / 2, size / 2, size, color, C.ink, 3);
      g.restore();
      this.touch(x - w * pop / 2, y - h * pop / 2, w * pop, h * pop);
    }
  }

  /** A lost stock bursts into four splinters that fall out of the card. */
  drawShards(g, { card: c, index, t: ticks }, alpha) {
    const s = this.layout.scale, t = ticks + alpha, p = t / SHATTER_TICKS, x = c.x + (this.pipX(c, index) + 9) * s, y = TOP + (FOOT_Y + 9) * s;
    const flash = clamp01(1 - t / 7);
    if (flash > 0) { slabPath(g, x - 20 * s * (1 + flash * 0.4), y - 12 * s, 40 * s * (1 + flash * 0.4), 24 * s); g.fillStyle = fade('#FFFFFF', flash); g.fill(); }
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1, fx = x + side * (2 + (i + 1) * 0.5 * t) * s, fy = y + ((i < 2 ? -1.7 : -0.5) * t + 0.11 * t * t) * s, a = side * t * (0.12 + i * 0.03), r = (7 + (i % 3)) * s * (1 - p * 0.5);
      g.globalAlpha = clamp01((1 - p) * 2.5);
      for (const [grow, color] of [[2.6 * s, C.ink], [0, i === 0 ? C.paper : c.color]]) {
        g.beginPath();
        for (let q = 0; q < 3; q++) { const b = a + i + q * 2.2, d = (q ? r * 0.75 : r * 1.35) + grow; g.lineTo(fx + Math.cos(b) * d, fy + Math.sin(b) * d); }
        g.closePath();
        g.fillStyle = color; g.fill();
      }
      g.globalAlpha = 1;
    }
    this.touch(x - 80 * s, y - 28 * s, 160 * s, 130 * s);
  }

  drawBanner(g, b, t) {
    const line = `“${b.line}”`, font = s => F.body(s, 600), size = fitSize(font, line, 21, 420), tw = textWidth(font(size), line);
    const who = b.by ?? b.victim, w = Math.max(330, tw + 136), h = 58, y = this.bannerY;
    const inn = ease.outQuint(clamp01(t / 13)), out = ease.in(clamp01((t - BANNER_TICKS + 14) / 14)), x = 640 - w / 2 + (1 - inn) * -240 + out * 300;
    const a = Math.min(clamp01(t / 5), 1 - out);
    if (a <= 0) return;
    g.save();
    g.globalAlpha = a;
    slab(g, x - 8, y + 6, w, h, { fill: who.color });
    slab(g, x, y, w, h, { fill: C.ink, lit: true, print: 0.08 });
    slab(g, x - 10, y - 5, 78, h + 10, { fill: who.color, edge: C.ink, edgeW: 3 });
    drawPortrait(g, who.charId, who.palette, b.by ? 'happy' : 'ko', x + 29, y + h / 2, 62, false);
    let nx = x + 86;
    const put = (str, color) => { nx += text(g, str, nx, y + 22, { size: 18, color }) + 8; };
    if (b.by) { put(b.by.name, b.by.color); put('knocked out', C.mute); put(b.victim.name, b.victim.color); } else { put(b.victim.name, b.victim.color); put('fell', C.mute); }
    text(g, line, x + 80, y + 46, { size, font });
    g.restore();
    this.touch(x - 20, y - 12, w + 44, h + 26);
  }

  drawWord(g, o, t) {
    const { word, hold, y } = o;
    if (o.band) { // two slabs race across behind the word
      const life = hold + PART, long = hold > 100;
      sweep(g, y - 62, 136, t, life + (long ? 999 : 2), o.band);
      sweep(g, y - 50, 112, t - 2, life + (long ? 999 : 0), C.ink);
      this.touch(0, y - 66, W, 146);
    }
    word.draw(g, 640, y, t, hold);
    this.touch(640 - word.reach.w / 2, y - word.reach.h / 2, word.reach.w, word.reach.h);
    if (o.winner && t > MEET + 26) {
      const p = ease.out(clamp01((t - MEET - 26) / 14)), w = letterWidth(o.winner.toUpperCase(), 34) + 110, x = 640 - w / 2 + (1 - p) * 160;
      g.save();
      g.globalAlpha = p;
      slab(g, x - 8, y + 116, w, 58, { fill: o.color });
      slab(g, x, y + 110, w, 58, { fill: C.ink, lit: true });
      lettering(g, o.winner, 640 + (1 - p) * 160, y + 156, { size: 34, align: 'center' });
      g.restore();
      this.touch(x - 16, y + 106, w + 24, 72);
    }
    if (this.intro && word.size > 190) this.drawStageName(g, 60);
  }

  /** Where the fight takes place, under the countdown. */
  drawStageName(g, t) {
    this.place ??= getStage(this.config.stageId).name;
    const p = ease.out(clamp01((t - 6) / 16)), w = letterWidth(this.place.toUpperCase(), 25) + 96, y = this.wordY + 146;
    if (p <= 0) return;
    g.save();
    g.globalAlpha = p;
    slab(g, 640 - w / 2 - 6, y + 5, w, 46, { fill: C.gold });
    slab(g, 640 - w / 2, y, w, 46, { fill: C.ink, lit: true });
    lettering(g, this.place, 640, y + 35.5, { size: 25, align: 'center', color: C.paper });
    g.restore();
    this.touch(640 - w / 2 - 12, y - 4, w + 20, 60);
  }
}

/** Tiny helper for other overlays that want the same colours as the cards. */
export const damageColor = d => ofDamage(DAMAGE_COLOR, d);
export const playerColor = (config, i) => (config.mode === '2v2' ? TEAM_COLORS[config.slots[i].team % 2] : PLAYER_COLORS[i]);
export const cardGeometry = n => ({ ...LAYOUTS[n], w: CARD_W * LAYOUTS[n].scale, bottom: TOP + (MAIN_H + FOOT_H) * LAYOUTS[n].scale });
