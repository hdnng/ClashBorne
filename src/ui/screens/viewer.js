// Animation Viewer: any fighter, loadout, colour and animation on a light table, with the timeline and the numbers of the real game.
//
// The screen owns time and choice. The picture is drawn by viewer/table.js, the ticks by viewer/timeline.js, the numbers by viewer/panel.js, and
// everything that is shown was recorded by src/anim/take.js beforehand, so it can be watched in both directions and at any speed.
//
// Those modules bring the whole fighter renderer with them. They are loaded when the screen opens, so a broken skin cannot keep the game from starting.
//
// URL switches for tools and screenshots, together with ?screen=viewer:
//   &char=sorrel &weapon=blade &clip=slight &color=1   what to show        &t=12      stand still on this tick (counted from the start of the recording)
//   &show=bones,hits,ground,onion,trail,place          exactly these       &bare      without panels          &speed=0.25
import { Screen } from '../screen.js';
import { Slider, Tabs } from '../widgets.js';
import { heading, slab, sprites, text, textWidth } from '../draw.js';
import { glyph, glyphWidth } from '../glyphs.js';
import { crest } from '../crests.js';
import { drawIcon } from '../links.js';
import { C, F, SLANT, clamp01, ease, makeCanvas } from '../theme.js';
import { Cells, Chip, IconButton, LeanList } from '../viewer/widgets.js';
import { input } from '../../input/index.js';
import { CHARACTERS, getCharacter } from '../../data/characters.js';
import { T } from '../../data/tuning.js';
import { WEAPONS, WEAPON_NAMES } from '../../sim/constants.js';

const MANNEQUIN = 'mannequin';
/** Left column, above the list. Every row ends at the same distance from the slanted edge of the sheet. */
const COLUMN = 272, edge = y => 306 + (490 - y) * SLANT;
const PANEL = { x: 944, y: 76, w: 322, h: 404 }, LINE = { x: 36, y: 544, w: 1210, h: 122 };
const FIRST = { char: '', weapon: 'unarmed', color: 0, group: 'movement', clip: 'run', speed: 1, loop: true, bones: false, hits: false, ground: true, onion: false, trail: true, sound: true, charge: false, placeGait: true, placeMove: false };
/** Ticks a new choice has to stand before it is recorded, so that running through the list stays smooth. */
const PATIENCE = 4;
/** Holding a step key: ticks until it repeats, and between repetitions. */
const HOLD = 18, AGAIN = 4;
const SLOWEST = 0.05, FASTEST = 2;
const STEP_KEYS = [['Comma', -1], ['Period', 1]], STEP_BUTTONS = [['B6', -1], ['B7', 1]];
/** Sounds that belong to a match and not to a performance: a held charge would hum on after a pause. */
const QUIET = new Set(['CHARGE', 'ATTACK']);

export class ViewerScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'select';
    this.partialUi = true;                // while only the playhead moves, only the timeline is painted again
    this.hints = [['alt', 'Play'], ['alt2', 'Full view'], ['tabs', 'Group'], ['back', 'Back']];
    this.time = this.before = 0;          // ticks since the first repetition began, now and one display tick ago
    this.playing = true;
    this.bare = false;
    this.wait = 0;                        // ticks until the new choice is recorded
    this.dressing = false;                // a new fighter has to be baked first
    this.drag = null;
    this.stepHold = 0;
    this.epoch = -1; this.shownAt = -1;
    this.visited = {};                    // last entry looked at, per group
  }

  async load(params) {
    const [table, timeline, panel, catalogue, skins] = await Promise.all([import('../viewer/table.js'), import('../viewer/timeline.js'), import('../viewer/panel.js'), import('../../anim/catalogue.js'), import('../../render/fighter/skins.js')]);
    this.lib = { ...table, ...timeline, ...panel, ...catalogue, ...skins };
    const query = new URLSearchParams(globalThis.location?.search ?? ''), s = this.state = { ...FIRST, ...this.app.settings.recall('viewer', {}), ...params };
    for (const key of ['char', 'weapon', 'clip']) if (query.has(key)) s[key] = query.get(key);
    for (const key of ['color', 'speed']) if (query.has(key)) s[key] = Number(query.get(key));
    if (query.has('show')) { const on = query.get('show').split(','); for (const key of ['bones', 'hits', 'ground', 'onion', 'trail']) s[key] = on.includes(key); s.placeGait = s.placeMove = on.includes('place'); }
    // The mannequin stands in as long as somebody has no art yet, and for whoever works on clips.
    const { hasSkin } = skins, ids = CHARACTERS.map(c => c.id);
    this.roster = ids.every(hasSkin) && !query.has('dev') && s.char !== MANNEQUIN ? ids : [...ids, MANNEQUIN];
    if (!this.roster.includes(s.char)) s.char = ids.find(hasSkin) ?? ids[0];
    if (!this.weapons().includes(s.weapon)) s.weapon = this.weapons()[query.has('weapon') ? 0 : 1];
    const group = catalogue.CATALOGUE.find(g => g.entries.some(e => e.id === s.clip));
    if (group) s.group = group.id;
    await this.app.breathe();
    this.table = new table.LightTable(this.app.scale);
    this.table.dress(s.char, s.color);
    await this.app.breathe();
    this.still = query.has('t') ? Number(query.get('t')) : NaN;
    this.startBare = query.has('bare');
  }

  enter() {
    const { state: s, lib } = this, groups = lib.CATALOGUE;
    this.add(this.list = new LeanList({ x: edge(464) - COLUMN, y: 174, w: COLUMN, h: 312, rowH: 26, hints: [['ud', 'Choose']], onSelect: () => this.choose(this.entries[this.list.index]), onPress: () => this.toggle() }), 8);
    this.add(this.crests = new Cells({ x: edge(76) - COLUMN, y: 76, w: COLUMN, h: 46, count: this.roster.length, index: this.roster.indexOf(s.char), names: i => this.nameOf(this.roster[i]), paint: (g, i, x, y, size) => this.paintCrest(g, this.roster[i], x, y, size), onChange: i => this.cast(this.roster[i]) }), 2);
    this.add(this.loadout = new Cells({ x: edge(130) - COLUMN, y: 130, w: 152, h: 34, names: i => WEAPON_NAMES[this.weapons()[i]], paint: (g, i, x, y, size, on) => drawIcon(g, this.weapons()[i], x, y, size * 0.8, on > 0.5 ? C.ink : C.paper), onChange: i => this.equip(this.weapons()[i]) }), 4);
    this.add(this.colors = new Cells({ x: edge(130) - 116, y: 130, w: 116, h: 34, count: 4, index: s.color, gap: 3, names: i => this.colorName(i), enabledAt: i => i < lib.skinOf(s.char).palettes.length, paint: (g, i, x, y, size) => this.paintSwatch(g, i, x, y, size), onChange: i => { s.color = i; this.dressing = true; this.ask(1); } }), 5);
    this.add(this.tabs = new Tabs({ x: 428, y: 20, w: 822, h: 38, items: groups.map(g => g.label), index: Math.max(0, groups.findIndex(g => g.id === s.group)), enabledAt: i => lib.entriesOf(s.char, s.weapon, groups[i].id).length > 0, onChange: i => { s.group = groups[i].id; this.fill(); } }), 6);

    const y = 498, h = 34, button = (x, w, o) => this.add(new IconButton({ x, y, w, h, ...o }), 10);
    button(36, 46, { icon: () => 'start', hints: [['ok', 'To the beginning']], onPress: () => this.rewind() });
    button(80, 46, { icon: () => 'back', repeats: true, hints: [['ok', 'One tick back']], onPress: () => this.step(-1) });
    button(124, 70, { icon: () => (this.playing ? 'pause' : 'play'), size: 1.1, hints: [['ok', 'Play or pause']], onPress: () => this.toggle(false) });
    button(192, 46, { icon: () => 'next', repeats: true, hints: [['ok', 'One tick forward']], onPress: () => this.step(1) });
    button(236, 46, { icon: () => 'loop', on: () => s.loop, hints: [['ok', 'Repeat']], onPress: () => { s.loop = !s.loop; } });
    this.add(this.speed = new Slider({ x: 290, y, w: 252, h, label: 'Speed', control: 158, min: SLOWEST, max: FASTEST, step: 0.05, value: s.speed, onChange: v => { s.speed = v; } }), 11);
    const chips = [['bones', 'Bones'], ['hits', 'Hitboxes'], ['ground', 'Ground'], ['onion', 'Onion skin'], ['trail', 'Trail'], ['place', 'In place'], ['sound', 'Sound'], ['charge', 'Charge']], w = 94, gap = (1246 - 548 - w) / (chips.length - 1);
    this.chips = Object.fromEntries(chips.map(([key, label], i) => [key, this.add(new Chip({ x: 548 + i * gap, y, w, h, label, digit: String(i + 1), value: !!s[key], onChange: v => this.flip(key, v) }), 12 + i)]));
    this.add(this.line = new lib.Timeline({ ...LINE, onSeek: t => this.seek(t), onStep: d => this.step(d), onToggle: () => this.toggle() }), 14);

    this.refit();
    this.fill(s.clip, true);
    if (this.startBare) { this.setBare(true); this.table.open.snap(0); this.table.frame(this.inPlace, true); }
    if (Number.isFinite(this.still)) { this.playing = false; this.seek(this.still); }
  }

  /** The browser has lost everything that was painted: the table, the timeline and, with the next frame, all panels anew. */
  repaint() { this.table?.repaint(); this.line?.repaint(); this.sheet = null; this.app.invalidate(); }
  leave() { this.save(); this.table?.dispose(); }
  save() { if (this.state) this.app.settings.remember('viewer', this.state); }
  suspend() { this.save(); }

  // ── What to show ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  weapons() { return this.state.char === MANNEQUIN ? ['unarmed', ...WEAPONS] : ['unarmed', ...getCharacter(this.state.char).weapons]; }
  nameOf(id) { return id === MANNEQUIN ? 'Mannequin' : getCharacter(id).name; }
  colorName(i) { return this.state.char === MANNEQUIN ? `Colour ${i + 1}` : getCharacter(this.state.char).palettes[i]; }
  get inPlace() { return this.entry?.by === 'gait' ? this.state.placeGait : this.state.placeMove; }
  get take() { return this.table.take; }

  /** Another fighter: same weapon if both know it, else the one in the same hand, and the same clip. */
  cast(id) {
    const { state: s } = this, at = Math.min(this.weapons().indexOf(s.weapon), 2);
    s.char = id;
    if (!this.weapons().includes(s.weapon)) s.weapon = this.weapons()[Math.max(0, at)];
    if (s.color >= this.lib.skinOf(id).palettes.length) s.color = 0;
    this.dressing = true; this.refit(); this.fill();
  }

  equip(weapon) { this.state.weapon = weapon; this.fill(); }

  /** Loadout and colours of the fighter that was chosen. */
  refit() {
    const { state: s, loadout, colors } = this;
    loadout.count = this.weapons().length; loadout.index = this.weapons().indexOf(s.weapon); loadout.mark.snap(loadout.index);
    colors.index = s.color; colors.mark.snap(s.color);
  }

  /** The list for this group and loadout. Keeps the entry if it still exists. */
  fill(want = this.visited[this.state.group] ?? this.state.clip, now = false) {
    const { state: s, lib, list } = this, groups = lib.CATALOGUE;
    if (!lib.entriesOf(s.char, s.weapon, s.group).length) { s.group = groups[0].id; this.tabs.index = 0; }
    this.entries = lib.entriesOf(s.char, s.weapon, s.group);
    list.items = this.entries.map(e => { const missing = lib.entryStatus(s.char, s.weapon, e) === 'data'; return { label: lib.labelOf(e, s.weapon), note: missing ? 'no clip yet' : '', dim: missing }; });
    list.index = Math.max(0, this.entries.findIndex(e => e.id === want));
    list.scroll.snap(list.wanted()); list.mark.snap(list.index);
    this.choose(this.entries[list.index], now);
  }

  choose(entry, now = false) {
    this.entry = entry; this.state.clip = this.visited[this.state.group] = entry.id;
    this.ask(now ? 0 : PATIENCE);
    if (now) this.record();
  }

  ask(ticks) { this.wait = Math.max(1, ticks); this.app.invalidate(); }

  /** Record what was chosen and start it from the beginning. */
  record() {
    const { state: s, table, entry, lib } = this;
    this.wait = 0;
    if (this.dressing) { this.dressing = false; table.dress(s.char, s.color); }
    const take = table.record({ weapon: s.weapon, entry, charge: s.charge ? T.combat.chargeTicks : 0 }), facts = lib.factsOf(take, { charId: s.char, weapon: s.weapon, entry });
    this.chips.charge.enabled = take.move?.chargeAt !== undefined; this.chips.place.value = this.inPlace;
    table.frame(this.inPlace, this.t < 2);
    this.line.show(take, lib.labelOf(entry, s.weapon)); table.title = this.nameOf(s.char).split(' ')[0]; table.label = `${WEAPON_NAMES[s.weapon]}, ${this.colorName(s.color)}`; this.facts = facts; this.sheet = null;
    this.time = this.before = 0; this.playing = true;
    this.save(); this.app.invalidate();
  }

  flip(key, v) {
    const { state: s } = this;
    if (key === 'place') s[this.entry.by === 'gait' ? 'placeGait' : 'placeMove'] = v; else s[key] = v;
    if (key === 'charge') this.record();
    if (key === 'place') this.table.frame(this.inPlace);
    this.save();
  }

  // ── Time ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  toggle(sound = true) {
    this.playing = !this.playing;
    if (sound) this.app.play('ui.move');
    if (this.playing && !this.state.loop && this.time >= this.end()) this.time = this.before = this.start();
    if (!this.playing) this.hold(Math.round(this.time));
    this.app.invalidate();
  }

  start() { return Math.floor(this.time / this.take.total) * this.take.total; }
  /** Last tick of the repetition that is running. */
  end() { return this.start() + Math.ceil(this.take.total) - 1; }
  hold(t) { this.time = this.before = t; this.playing = false; this.app.invalidate(); }
  seek(t) { this.hold(t); }
  rewind() { this.time = this.before = 0; this.app.invalidate(); }

  step(d) {
    const t = Math.round(this.time) + d;
    this.hold(t);
    if (d > 0) this.hear(t - 1, t);
  }

  advance() {
    this.before = this.time;
    if (!this.playing || this.drag === this.line) return;
    let next = this.time + this.state.speed;
    if (!this.state.loop && next >= this.end()) { next = this.end(); this.playing = false; this.before = next; this.app.invalidate(); }
    this.hear(this.time, next);
    this.time = next;
  }

  /** Play what the recording heard on the ticks between two moments. */
  hear(from, to) {
    if (!this.state.sound) return;
    const { take } = this, spot = { i: 0, alpha: 0, lap: 0 };
    for (let k = Math.floor(from) + 1; k <= to; k++) {
      take.at(k, spot);
      for (const ev of take.frames[spot.i].events) if (!QUIET.has(ev.type)) this.app.audio.handle?.({ ...ev, x: undefined }, null);
    }
  }

  // ── Input ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  get shift() { return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'); }

  setBare(on) {
    this.bare = on;
    this.table.look(!on); this.table.frame(this.inPlace);
    this.hints[1][1] = on ? 'Show panels' : 'Full view';
    this.app.invalidate();
  }

  action(a) {
    const arrow = a.type === 'up' || a.type === 'down' || a.type === 'left' || a.type === 'right';
    if (a.type === 'any') return this.shortcut(a.code);
    if (arrow && this.shift) return true; // the picture is being moved, see `roam`
    if (a.type === 'alt') { if (!a.repeat) this.toggle(); return true; }
    if (a.type === 'start') { this.rewind(); this.app.play('ui.move'); return true; }
    if (a.type === 'alt2' || (a.type === 'back' && this.bare)) { this.app.play(this.bare ? 'ui.back' : 'ui.ok'); this.setBare(!this.bare); return true; }
    if (this.bare) { // without panels there is nothing to focus: the arrows step and leaf through the list
      if (a.type === 'left' || a.type === 'right') { this.step(a.type === 'right' ? 1 : -1); return true; }
      if (a.type === 'up' || a.type === 'down') { this.list.select(this.list.index + (a.type === 'down' ? 1 : -1)); return true; }
      if (a.type === 'ok') { if (!a.repeat) this.toggle(); return true; }
    }
    return super.action(a);
  }

  shortcut(code) {
    const { table } = this, digit = /^Digit([1-8])$/.exec(code), step = [...STEP_KEYS, ...STEP_BUTTONS].find(k => k[0] === code);
    if (digit) { const chip = Object.values(this.chips)[digit[1] - 1]; if (chip.enabled) chip.flip(); else this.app.play('ui.error'); return true; }
    if (step) { this.stepHold = 0; this.step(step[1]); return true; }
    if (code === 'Equal' || code === 'NumpadAdd') table.zoomBy(1.25); else if (code === 'Minus' || code === 'NumpadSubtract') table.zoomBy(0.8);
    else if (code === 'B10') { if (table.zoom.target >= 2.4) table.resetLook(); else table.zoomBy(1.4); } else if (code === 'Digit0' || code === 'Numpad0' || code === 'B11') table.resetLook();
    else if (code === 'KeyL') this.reload(); else return false;
    return true;
  }

  /** For whoever writes clips and moves: read all of them again without leaving the screen. */
  async reload() {
    const [{ reloadClips, clipProblems }, { reloadMoves }] = await Promise.all([import('../../anim/library.js'), import('../../data/moves/index.js')]);
    const [problem = clipProblems()[0]] = await Promise.all([reloadMoves(Date.now()), reloadClips()]).then(r => r[0]);
    if (this.app.top !== this) return;
    this.app.toast(problem ?? 'Clips and moves are up to date.', problem ? 'bad' : 'good');
    const { time, playing } = this;
    this.fill(this.state.clip, true); this.time = this.before = time; this.playing = playing;
  }

  /** Keys and sticks that are held: stepping on and on, and moving the picture. */
  roam() {
    const pads = Object.values(input.pads ?? {}), held = [...STEP_KEYS.filter(k => input.keys.has(k[0])), ...STEP_BUTTONS.filter(k => pads.some(p => p.reader.codes.has(k[0])))][0];
    if (!held) this.stepHold = 0; else if (++this.stepHold >= HOLD && (this.stepHold - HOLD) % AGAIN === 0) this.step(held[1]);
    let x = 0, y = 0;
    if (this.shift) { const on = (...codes) => (codes.some(c => input.keys.has(c)) ? 1 : 0); x = on('ArrowLeft', 'KeyA') - on('ArrowRight', 'KeyD'); y = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'); }
    for (const { reader: { axes } } of pads) { const [, , ax, ay] = axes; if (Math.hypot(ax, ay) > 0.24) { x -= ax; y -= ay; } }
    if (x || y) this.table.pan(x * 11, y * 11);
  }

  pointer(kind, x, y, d) {
    const { drag, table } = this;
    if (drag === table) {
      if (kind === 'move') { const dx = x - drag.x, dy = y - drag.y; if (Math.hypot(x - drag.x0, y - drag.y0) > 5) drag.moved = true; if (drag.moved) { table.pan(dx, dy); table.panX.snap(table.panX.target); table.panY.snap(table.panY.target); } drag.x = x; drag.y = y; return; }
      if (kind === 'up') { this.drag = null; if (!drag.moved) this.toggle(); return; }
    }
    const onPaper = table.contains(x, y) && (this.bare || !this.at(x, y)) && !this.hintAt(x, y);
    if (onPaper && kind === 'wheel') { table.zoomBy(d < 0 ? 1.15 : 1 / 1.15, x, y); return; }
    if (onPaper && kind === 'down') { Object.assign(table, { x, y, x0: x, y0: y, moved: false }); this.drag = table; return; }
    if (this.bare && kind !== 'menu' && !this.hintAt(x, y)) return;
    if (kind === 'down' && this.line.contains(x, y)) this.drag = this.line; else if (kind === 'up') this.drag = null;
    super.pointer(kind, x, y, d);
  }

  // ── Frame ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  update() {
    super.update();
    this.roam();
    this.advance();
    this.table.update();
    if (this.wait && --this.wait === 0) this.record();
  }

  resized(scale) { if (this.table) { this.table.scale = scale; this.dressing = true; this.ask(1); this.sheet = null; } }

  now(alpha) { return this.before + (this.time - this.before) * alpha; }

  drawWorld(ctx, alpha) {
    super.drawWorld(ctx, alpha);
    const { state: s } = this;
    this.table.draw(ctx, this.now(alpha), { bones: s.bones, hits: s.hits, ground: s.ground, onion: s.onion, trail: s.trail, inPlace: this.inPlace, slow: !this.playing || s.speed <= 0.35 }, alpha);
  }

  drawUi(g, alpha) {
    const { line } = this;
    line.t = this.now(alpha);
    if (g.epoch === this.epoch) { // nobody wiped the canvas: only the playhead has moved
      if (this.bare || line.t === this.shownAt) return;
      g.clearRect(LINE.x - 10, LINE.y - 13, LINE.w + 20, LINE.h + 20);
      this.drawWidget(g, line, alpha); this.shownAt = line.t;
      return;
    }
    this.epoch = g.epoch; this.shownAt = line.t;
    const t = this.t + alpha;
    if (!this.bare) {
      heading(g, 'Animation', 58, 54, { size: 34, t });
      this.drawPanel(g, t);
      this.drawWidgets(g, alpha);
    }
    this.drawHints(g);
    this.drawKeys(g, t);
  }

  drawPanel(g, t) {
    const p = ease.out(clamp01((t - 8) / 14)), { x, y, w, h } = PANEL, { scale } = this.app, pad = 14;
    if (p <= 0 || !this.facts) return;
    if (!this.sheet || this.sheet.scale !== scale) { this.sheet = makeCanvas(w + pad * 2, h + pad * 2, scale); this.lib.drawPanel(this.sheet.g, { x: pad, y: pad, w, h }, this.facts, (...a) => this.table.pose(...a), -this.take.local[1]); }
    g.globalAlpha = p; g.drawImage(this.sheet.canvas, x - pad + (1 - p) * 140, y - pad, w + pad * 2, h + pad * 2); g.globalAlpha = 1;
  }

  /** What the hint bar has no word for: keys that only this screen knows, as many as fit beside it. */
  drawKeys(g, t) {
    const { type, style } = input.last, font = s => F.body(s, 600);
    const list = type === 'gamepad' ? [[['B6', 'B7'], 'Step'], [['A2+'], 'Move'], [['B10'], 'Zoom'], [['B11'], 'Reset']] : type === 'mouse' ? [[['mouse'], 'Drag the sheet to move it, turn the wheel to zoom']]
      : [[['Comma', 'Period'], 'Step'], [['NumpadAdd', 'NumpadSubtract'], 'Zoom'], [['ShiftLeft', 'ArrowLeft', 'ArrowRight'], 'Move'], [['Digit0'], 'Reset']];
    let x = 60; const placed = [];
    for (const [codes, label] of list) {
      const tx = codes.reduce((w, c) => w + glyphWidth(c, 23, style) + 3, x) + 3, end = tx + textWidth(font(15), label) + 20;
      if (end > this.hintBar.x - 8) break;
      placed.push({ codes, label, at: x, tx }); x = end;
    }
    if (!placed.length) return;
    g.save(); g.globalAlpha *= clamp01((t - 16) / 12);
    slab(g, 36, 672, x - 36 + 4, 36, { fill: C.ink, alpha: 0.7 });
    for (const { codes, label, at, tx } of placed) { let cx = at; for (const c of codes) cx += glyph(g, c, cx, 690, { h: 23, style }) + 3; text(g, label, tx, 691, { size: 15, font, color: C.mute, baseline: 'middle' }); }
    g.restore();
  }

  paintCrest(g, id, x, y, size) {
    if (id === MANNEQUIN) { text(g, 'M', x - 1, y + 1, { size: size * 0.72, color: C.haze, align: 'center', baseline: 'middle' }); return; }
    const s = sprites.get(`viewer-crest-${id}`, 64, 64, c => crest(c, id, 32, 32, 54, { line: 5 }));
    g.drawImage(s.canvas, x - size / 2, y - size / 2, size, size);
  }

  /** The three colours that tell the variants of this fighter apart best. */
  paintSwatch(g, i, x, y, size) {
    const { palettes } = this.lib.skinOf(this.state.char), own = palettes[i] ?? palettes[0], keys = Object.keys(palettes[0]).filter(k => typeof palettes[0][k] === 'string' && /^#/.test(palettes[0][k]));
    const spread = k => { const list = palettes.map(p => parseInt(p[k].slice(1), 16)); return [16, 8, 0].reduce((sum, s) => { const v = list.map(c => (c >> s) & 255); return sum + Math.max(...v) - Math.min(...v); }, 0); };
    const best = palettes.length > 1 ? [...keys].sort((a, b) => spread(b) - spread(a)) : keys, h = size * 0.74, w = size * 0.8;
    best.slice(0, 3).forEach((k, n) => slab(g, x - w / 2 + n * w * 0.27 - 1, y - h / 2, w * 0.46, h, { fill: own[k] }));
  }
}
