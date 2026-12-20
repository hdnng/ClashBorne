// Results: the winner celebrates on a shard in front of the sun, the others take it as they can, and the numbers count up.
//
//   in    { config, result, fighters }   from the match. result = { winners, team, reason, places, ticks }, fighters = final FighterState objects
//   out   rematch          app.go('match', { config })        the same config with a fresh seed
//         new fighters     app.go('charSelect', { config })   everybody keeps the place
//         main menu        app.go('menu')
//
// The first press while the numbers still count only finishes the counting: people are still hammering buttons when a match ends.
import { Screen } from '../screen.js';
import { Button } from '../widgets.js';
import { Cast, bust, drawBust, emblem } from '../cast.js';
import { ROWS, awards, leaders } from '../awards.js';
import { bakeShard } from '../backdrop.js';
import { Word } from '../announce.js';
import { letterWidth } from '../lettering.js';
import { fitSize, lettering, slab, slabPath, text, textWidth, wrap } from '../draw.js';
import { C, F, PLAYER_COLORS, SLANT, TEAM_COLORS, TEAM_NAMES, blend, clamp01, ease, fade, seeded, shade } from '../theme.js';
import { getCharacter } from '../../data/characters.js';
import { getStage } from '../../data/stages/index.js';

/** Feet, size of the figure, width of the shard. Everybody else stands lower and smaller, in the order of the places. */
const SOLO = [{ x: 372, y: 582, zoom: 2.45, shard: 420 }];
const PAIR = [{ x: 254, y: 582, zoom: 2.1, shard: 0 }, { x: 474, y: 582, zoom: 2.1, shard: 0 }];
const OTHERS = [{ x: 614, y: 622, zoom: 1.28, shard: 184, face: -1 }, { x: 84, y: 430, zoom: 1.14, shard: 168, face: 1 }, { x: 96, y: 620, zoom: 1.14, shard: 176, face: 1 }];
/** Two winners need a wider shard; the other team floats on both sides of it. */
const OTHER_PAIR = [{ x: 664, y: 452, zoom: 1.06, shard: 130, face: -1 }, { x: 62, y: 440, zoom: 1.06, shard: 130, face: 1 }];
const PX = 704, PY = 108, PW = 542, PH = 400, HEAD = 78, LABELS = 138, ROW_H = 47;
const COUNT_FROM = 26, ROW_GAP = 8, COUNT = 34, ROWS_END = COUNT_FROM + ROWS.length * ROW_GAP + COUNT, AWARD_AT = ROWS_END + 4, DONE = AWARD_AT + 14;
const clock = ticks => `${Math.floor(ticks / 3600)}:${String(Math.floor(ticks / 60) % 60).padStart(2, '0')}`;
const ORDINAL = ['1st', '2nd', '3rd', '4th'];

export class ResultsScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'results';
    this.hints = [['back', 'New fighters']];
    this.skipped = false;
  }

  async load({ config, result, fighters }) {
    const { app } = this, teams = config.mode === '2v2';
    Object.assign(this, { config, result, teams });
    /** Best place first. */
    this.all = fighters.map((f, i) => ({
      id: i, charId: f.charId, color: f.color, stats: f.stats, place: result.places[i], won: result.winners.includes(i), char: getCharacter(f.charId),
      accent: teams ? TEAM_COLORS[config.slots[i].team % 2] : PLAYER_COLORS[i], tag: config.slots[i].control === 'human' ? `P${i + 1}` : 'CPU',
    })).sort((a, b) => a.place - b.place || a.id - b.id);
    this.rows = ROWS.map(row => ({ ...row, values: this.all.map(f => row.value(f.stats)), top: leaders(row, this.all) }));
    this.awards = awards(this.all);

    this.cast = new Cast(SOLO[0].zoom * app.scale);
    const winners = this.all.filter(f => f.won), losers = this.all.filter(f => !f.won), spots = winners.length > 1 ? PAIR : SOLO, rest = winners.length > 1 ? OTHER_PAIR : OTHERS;
    const put = (f, spot, face, clip) => { const stand = this.cast.stand(); stand.turn(face); stand.show(f.charId, f.color, this.config.weapons === false ? 'unarmed' : f.char.weapons[0]); return { f, ...spot, stand, clip }; };
    this.heroes = winners.slice(0, 2).map((f, i) => put(f, spots[i], i ? -1 : 1, 'victory'));
    this.losers = losers.slice(0, 3).map((f, i) => put(f, rest[i], rest[i].face, 'defeat'));
    await this.cast.prepare(this.cast.stands, () => app.breathe());
    for (const s of [...this.heroes, ...this.losers]) s.stand.play(s.clip, { then: s.clip });
    const n = this.all.length;
    this.colW = (PW - PH * SLANT - LABELS - 18) / n;
    for (const f of this.all) { bust(f.charId, f.color, ...this.face); await app.breathe(); }

    const best = winners.reduce((a, b) => (b.stats.dealt > a.stats.dealt ? b : a));
    this.speaker = best;
    this.line = best.char.winLines[Math.floor(Math.random() * best.char.winLines.length)];
    this.sigh = n === 2 && losers.length ? losers[0].char.loseLines[0] : '';
    this.title = `${teams ? TEAM_NAMES[config.slots[winners[0].id].team % 2] : winners[0].char.short} wins!`;
    this.resized();
  }

  /** Size of the pictures above the columns. */
  get face() { return [Math.round(Math.min(118, this.colW - 12)), HEAD - 12]; }

  resized(scale) {
    const [name, wins] = this.title.toUpperCase().split(' '), size = Math.min(60, 60 * 610 / letterWidth(`${name} ${wins}`, 60)), k = Math.min(1.5, this.app.scale);
    // The crack of an announcer word runs through its middle. Spaces on the shorter side bring the gap between the two words there.
    const space = letterWidth('  ', size) - letterWidth(' ', size), pad = Math.round((letterWidth(name, size) - letterWidth(wins, size)) / space);
    this.word = new Word(`${' '.repeat(Math.max(0, -pad))}${name} ${wins}${' '.repeat(Math.max(0, pad))}`, size, 'gold', Math.min(2, this.app.scale));
    this.wordX = 362 + pad * space / 2;
    this.ground = bakeShard({ w: this.heroes.length > 1 ? 590 : SOLO[0].shard, seed: 64, tone: 2, ruin: '' }, k);
    for (const s of this.losers) s.ground = bakeShard({ w: s.shard, seed: 12 + s.f.place * 7, tone: 2, ruin: '' }, k);
    if (scale) this.cast.detail = Math.min(4, SOLO[0].zoom * scale);
  }
  repaint() { this.resized(); this.cast.repaint(); }

  enter() {
    this.app.audio.music('results');
    const y = 524;
    this.add(new Button({ x: PX - (y - PY - PH) * SLANT, y, w: 520, h: 56, label: 'Rematch', big: true, sound: 'ui.start', onPress: () => this.rematch() }), 14);
    const y2 = y + 66, x2 = PX - (y2 - PY - PH) * SLANT;
    this.add(new Button({ x: x2, y: y2, w: 266, h: 46, label: 'New fighters', onPress: () => this.reselect() }), 16);
    this.add(new Button({ x: x2 + 264, y: y2, w: 244, h: 46, label: 'Main menu', onPress: () => this.app.go('menu') }), 18);
    const rnd = seeded(this.result.ticks + 3);
    this.paper = Array.from({ length: 72 }, (_, i) => { // confetti in the colours of the winners
      const a = -Math.PI / 2 + (rnd() - 0.5) * 1.9, v = 9 + rnd() * 17;
      return { x: 372 + (rnd() - 0.5) * 120, y: 500, vx: Math.cos(a) * v * 1.25, vy: Math.sin(a) * v, r: 4 + rnd() * 6, a: rnd() * 7, s: (rnd() - 0.5) * 0.4, c: [this.heroes[0].f.accent, C.gold, C.paper, this.heroes.at(-1).f.accent][i % 4] };
    });
  }

  leave() { this.cast.dispose(); }

  rematch() { this.app.go('match', { config: { ...this.config, seed: (Math.random() * 2 ** 32) >>> 0 } }); }
  reselect() { this.app.go('charSelect', { config: this.config }); }
  goBack() { this.app.play('ui.back'); this.reselect(); }

  get counting() { return !this.skipped && this.t < ROWS_END; }
  action(a) {
    if (this.counting && (a.type === 'ok' || a.type === 'start' || a.type === 'back')) {
      if (a.repeat || this.t < 10) return true;
      this.skipped = true; this.skipAt = this.t;
      this.app.play('ui.ok');
      return true;
    }
    return super.action(a);
  }

  /** Time of the table: runs with the screen, or jumps ahead when somebody is in a hurry. */
  clock(alpha = 0) { return this.skipped ? ROWS_END + this.t - this.skipAt + alpha : this.t + alpha; }

  update() {
    super.update();
    this.cast.update();
    for (const { stand, x } of this.heroes) if (stand.actor?.t < stand.actor?.clip.frames) for (const id of stand.sounds) this.app.play(id, { x, vol: 0.6 }); // only in the first round of the loop
    if (this.t === 10) { this.app.shake(13); this.app.backdrop.strike(1); this.app.play('hit.hammer.3', { vol: 0.5 }); }
    const c = this.clock();
    if (!this.skipped) for (let i = 0; i < ROWS.length; i++) if (c === COUNT_FROM + i * ROW_GAP + COUNT) this.app.play('ui.move', { x: 980, vol: 0.7 });
    if (c === AWARD_AT) this.app.play('ui.ready', { x: 980 });
    if (c < DONE + 20) this.app.invalidate();
    for (const p of this.paper) { p.x += p.vx; p.y += p.vy; p.vx *= 0.965; p.vy = Math.min(2.2, p.vy * 0.965 + 0.3); p.a += p.s; if (p.y > 740) { p.y = -20; p.x = 40 + (p.x * 7.3) % 640; p.vy = 1; } }
  }

  // ---- world ---------------------------------------------------------------------------------------------------------------

  bob(i, t) { return Math.sin(t * 0.016 + i * 1.7) * (i ? 4 : 5); }

  drawWorld(ctx, alpha) {
    super.drawWorld(ctx, alpha);
    const t = this.t + alpha, px = this.app.worldCanvas.width / 1280, rise = (1 - ease.out(clamp01(t / 16))) * 120;
    this.drawPaper(ctx, alpha, 1);
    const figures = (list, shardOf) => list.map((s, i) => ({ ...s, y: s.y + this.bob(shardOf(i), t) + rise * (shardOf(i) ? 1.6 : 1) }));
    const back = figures(this.losers, i => i + 1), front = figures(this.heroes, () => 0);
    for (const s of back) this.drawGround(ctx, s.ground, s.x, s.y, s);
    this.cast.draw(ctx, px, alpha, back, 1);
    this.drawGround(ctx, this.ground, this.heroes.length > 1 ? 365 : SOLO[0].x, front[0].y, null);
    for (const s of front) if (!s.stand.actor) emblem(ctx, s.f.charId, s.x, s.y - 72 * s.zoom, 124 * s.zoom, t * 2, t - 4);
    this.cast.draw(ctx, px, alpha, front);
    this.drawPaper(ctx, alpha, 0);
  }

  drawGround(ctx, art, x, y, loser) {
    ctx.drawImage(art.canvas, x - art.ox, y - art.oy, art.w, art.h);
    if (!loser || loser.stand.actor) return;
    emblem(ctx, loser.f.charId, loser.x, loser.y - 62 * loser.zoom, 106 * loser.zoom, this.t * 0.4, this.t - 8);
  }

  /** Half of the confetti falls behind the figures, half in front of them. */
  drawPaper(ctx, alpha, half) {
    for (let c = 0; c < 4; c++) {
      ctx.beginPath();
      let color = '';
      for (let i = c; i < this.paper.length; i += 4) {
        if ((i >> 2) % 2 !== half) continue;
        const p = this.paper[i], x = p.x + p.vx * alpha, y = p.y + p.vy * alpha, f = Math.cos(p.a * 2.3), co = Math.cos(p.a) * p.r, si = Math.sin(p.a) * p.r;
        color = p.c;
        ctx.moveTo(x + co, y + si); ctx.lineTo(x - si * f, y + co * f); ctx.lineTo(x - co, y - si); ctx.lineTo(x + si * f, y - co * f); ctx.closePath();
      }
      ctx.fillStyle = color; ctx.fill();
    }
  }

  // ---- interface -------------------------------------------------------------------------------------------------------------

  drawUi(g, alpha) {
    const t = this.t + alpha;
    this.word.draw(g, this.wordX, 60, t - 3, 1e9);
    this.drawLine(g, t);
    this.drawMeta(g, t);
    this.drawTable(g, t, this.clock(alpha));
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }

  /** What the winner has to say, and who says it. All of it below the feet of the others, however long the words are. */
  drawLine(g, t) {
    const p = ease.out(clamp01((t - 18) / 14)), { speaker } = this, line = `“${this.line}”`, name = `${speaker.char.name}, ${speaker.char.title}`, font = s => F.body(s, 600), y = 654;
    const w = Math.min(500, textWidth(font(19), line) + 70), nw = Math.min(430, textWidth(font(15), name) + 40), all = Math.max(w, nw + 12), x = 372 - all / 2;
    if (p <= 0) return;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * -80, 0);
    slab(g, x - 7, y + 5, w, 44, { fill: speaker.accent });
    slab(g, x, y, w, 44, { fill: C.paper, lit: true });
    text(g, line, x + w / 2, y + 23, { size: 19, font, color: C.ink, align: 'center', baseline: 'middle', max: w - 50 });
    slab(g, x + 12, y - 22, nw, 25, { fill: C.ink });
    text(g, name, x + 12 + nw / 2, y - 9, { size: 15, font, align: 'center', baseline: 'middle', max: nw - 28, color: C.paper });
    g.restore();
    if (!this.sigh) return;
    const q = ease.out(clamp01((t - 34) / 12)), sigh = `“${this.sigh}”`, sx = Math.max(636, x + all + 14), sw = Math.min(286, textWidth(font(15), sigh) + 40);
    g.save();
    g.globalAlpha = q;
    g.translate((1 - q) * 50, 0);
    slab(g, sx, y + 7, sw, 29, { fill: C.ink, alpha: 0.9 });
    text(g, sigh, sx + sw / 2, y + 22, { size: 15, font, color: C.mute, align: 'center', baseline: 'middle', max: sw - 26 });
    g.restore();
  }

  /** Where, how long, and what decided it. */
  drawMeta(g, t) {
    const p = ease.out(clamp01((t - 10) / 14)), { result, config } = this, parts = [getStage(config.stageId).name, clock(result.ticks ?? 0), result.reason === 'time' ? 'Time ran out' : ''].filter(Boolean), font = s => F.body(s, 600);
    if (p <= 0) return;
    const w = parts.reduce((sum, s) => sum + textWidth(font(17), s) + 26, 26), x = 1250 - w + (1 - p) * 140;
    g.save();
    g.globalAlpha = p;
    slab(g, x, 44, w, 34, { fill: C.ink, alpha: 0.8 });
    let cx = x + 26;
    parts.forEach((s, i) => { cx += text(g, s, cx, 62, { size: 17, font, baseline: 'middle', color: i === 1 ? C.gold : C.paper }) + 26; if (i < parts.length - 1) slab(g, cx - 18, 56, 7, 12, { fill: C.haze }); });
    g.restore();
  }

  drawTable(g, t, c) {
    const p = ease.out(clamp01((t - 8) / 15)), L = y => PX + (PY + PH - y) * SLANT, { all, colW } = this, cols = L => L + LABELS;
    if (p <= 0) return;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 180, 0);
    slab(g, PX - 10, PY + 8, PW, PH, { fill: C.violet });
    slab(g, PX, PY, PW, PH, { fill: C.night, lit: true, print: 0.06 });
    all.forEach((f, i) => this.drawHead(g, f, i, cols(L(PY + HEAD + 12)) + i * colW, t));
    const y0 = PY + HEAD + 24;
    this.rows.forEach((row, r) => {
      const y = y0 + r * ROW_H, mid = y + ROW_H / 2 - 2, x = L(y + ROW_H - 4), since = c - COUNT_FROM - r * ROW_GAP, k = ease.out(clamp01(since / COUNT)), landed = since >= COUNT;
      slab(g, x + 8, y, PW - PH * SLANT - 16 + (ROW_H - 4) * SLANT, ROW_H - 4, { fill: C.ink, alpha: r % 2 ? 0.35 : 0.6 });
      text(g, row.label, L(mid) + 22, mid, { size: 16.5, font: s => F.body(s, 600), baseline: 'middle', max: LABELS - 18 });
      all.forEach((_, i) => {
        const v = row.values[i], best = landed && row.top.includes(i), cx = cols(L(mid)) + (i + 0.5) * colW, size = all.length > 2 ? 19 : 24, pop = best ? 1 + 0.35 * Math.max(0, 1 - (since - COUNT) / 10) : 1;
        if (since <= 0 && !this.skipped) return;
        const str = v === null ? '-' : `${Math.round(v * k)}${row.unit ?? ''}`;
        g.save();
        g.translate(cx, mid); g.scale(pop, pop);
        if (best) { const w = letterWidth(str, size) + (all.length > 2 ? 21 : 28); slab(g, -w / 2 - 2, -size * 0.78, w, size * 1.56, { fill: C.gold }); }
        lettering(g, str, 0, size / 2, { size, align: 'center', color: best ? C.ink : C.paper });
        g.restore();
      });
    });
    const ay = y0 + ROWS.length * ROW_H + 6;
    all.forEach((f, i) => this.drawAward(g, f, this.awards[i], cols(L(ay + 44)) + i * colW, ay, c - AWARD_AT - i * 3));
    g.restore();
  }

  /** Picture, place and tag above a column. */
  drawHead(g, f, i, x, t) {
    const [fw, fh] = this.face, w = fw + 10, h = HEAD - 6, y = PY + 14, p = ease.back(clamp01((t - 14 - i * 2) / 12)), left = x + (this.colW - w) / 2 - 2;
    if (p <= 0) return;
    g.save();
    g.globalAlpha *= clamp01(p * 2);
    g.translate(0, (1 - p) * -50);
    slab(g, left, y, w, h, { fill: f.accent, edge: C.ink, edgeW: 3 });
    slab(g, left + 3, y + 3, w - 6, h - 6, { fill: f.won ? blend(f.accent, C.paper, 0.35) : shade(f.accent, 0.5), print: 0.5 });
    g.save();
    slabPath(g, left + 3, y - 18, w - 6 + 18 * SLANT, h + 15); g.clip();
    drawBust(g, f.charId, f.color, left + 5, y + h - 3 - fh, fw, fh);
    if (!f.won) { g.fillStyle = fade(C.ink, 0.28); g.fillRect(left - 10, y + 3, w + 40, h); }
    g.restore();
    const tw = f.tag.length > 2 ? 38 : 30;
    slab(g, left - 4, y + h - 12, tw, 18, { fill: f.accent, edge: C.ink, edgeW: 2.5 });
    text(g, f.tag, left - 4 + tw / 2, y + h - 2.5, { size: 14, color: C.ink, align: 'center', baseline: 'middle' });
    if (!this.teams || f.won) {
      const place = this.teams ? 'Won' : ORDINAL[f.place - 1], pw = this.teams ? 40 : 34;
      slab(g, left + w - pw + 6, y - 7, pw, 20, { fill: f.won ? C.gold : C.paper, edge: C.ink, edgeW: 2.5 });
      text(g, place, left + w - pw / 2 + 5, y + 3.5, { size: 15, color: C.ink, align: 'center', baseline: 'middle' });
    }
    g.restore();
  }

  /** The nice word, on a ribbon in the colour of the player. */
  drawAward(g, f, label, x, y, since) {
    const p = ease.back(clamp01(since / 11));
    if (since <= 0) return;
    const w = Math.min(150, this.colW - 4), h = 42, left = x + (this.colW - w) / 2;
    const lines = wrap(F.display(15), label, w - 22), step = Math.min(16, (h - 4) / lines.length), size = Math.min(step - 1, ...lines.map(l => fitSize(F.display, l, 15, w - 18)));
    g.save();
    g.globalAlpha *= clamp01(p * 2);
    g.translate(left + w / 2, y + h / 2); g.scale(p, p); g.translate(-left - w / 2, -y - h / 2);
    slab(g, left, y, w, h, { fill: f.accent, lit: true, print: 0.4 });
    lines.forEach((l, i) => text(g, l, left + w / 2, y + h / 2 + 1 + (i - (lines.length - 1) / 2) * step, { size, color: C.ink, align: 'center', baseline: 'middle' }));
    g.restore();
  }
}
