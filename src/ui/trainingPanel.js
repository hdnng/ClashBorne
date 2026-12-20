// The face of training mode (src/game/training.js does the work). Two parts:
//
//   readouts   always there, on the left below the player's card: frame data of the last move, and the last string hit by hit. Painted into a picture
//              when something changes; a frame costs one drawImage. The player keeps control of the fighter.
//   options    opened with a key or button that is shown on screen. The menu keys belong to them until they are closed; the fighter stands still
//              meanwhile, everybody else goes on, so every change can be seen at once.
//
// The match screen calls: new TrainingPanel(app, tools) · update() once per tick · draw(g, alpha) after the HUD · action(a) → true when used ·
// pointer(kind, x, y, d) · rows() for the pause menu · dispose().
import { Screen } from './screen.js';
import { Button, Choice, Slider, Toggle } from './widgets.js';
import { drawHintBar, lastDevice, layoutHints, padStyleOf } from './keys.js';
import { glyph, glyphWidth } from './glyphs.js';
import { letterWidth } from './lettering.js';
import { lettering, slab, text, textWidth, wrap } from './draw.js';
import { C, F, PLAYER_COLORS, SLANT, Spring, clamp01, ease, fade, makeCanvas } from './theme.js';
import { BEHAVIORS, INFLUENCES } from '../ai/dummy.js';
import { CHARACTERS } from '../data/characters.js';
import { damageRgb } from '../data/tuning.js';
import { input } from '../input/index.js';
import { isPad } from '../input/bindings.js';
import { WEAPON_NAMES } from '../sim/constants.js';

/** The first of these that the player has not bound to anything opens the options, or puts everybody back. */
const OPEN = { key: ['Tab', 'Backquote', 'KeyG', 'KeyB'], pad: ['B10', 'B8', 'B11'] }, RESET = ['KeyR', 'KeyF', 'KeyC', 'KeyV'];
/** Holding the open button this long resets the positions: a gamepad has no buttons to spare. */
const HOLD = 22;
const GIVE_BACK = 50;                                            // ticks until a thrown or lost weapon returns to the hand
const BOARD = { x: 10, y: 136, w: 312, h: 430 }, HITS = 8;
const TOP = 142, ROW = 34, STEP = 37, HEADER = 22, ROW_W = 396;
const lean = y => 112 - (y - TOP) * SLANT;

const NAMES = { stand: 'Stands', jump: 'Jumps', dodge: 'Dodges', attack: 'Attacks', walk: 'Walks' };
const DI = { none: 'None', in: 'Toward you', out: 'Away', up: 'Up', down: 'Down', left: 'Left', right: 'Right' };
const SPEEDS = [[1, '100%'], [0.5, '50%'], [0.25, '25%']];
const GROUPS = { dummy: ['Dummy', PLAYER_COLORS[1]], you: ['You', PLAYER_COLORS[0]], lab: ['Laboratory', C.gold] };

/** What was set up last time. It survives a new opponent and a restart, which both begin a new match. */
const memory = { behavior: 'stand', di: 'none', damage: 0, hold: true, weapon: null, readouts: true };

/** Time, frame by frame: confirm stops and starts it, right goes one tick further. */
class Stepper extends Toggle {
  constructor(o) { super({ hints: [['ok', 'Stop, go on'], ['lr', 'One frame']], ...o }); }
  action(a) {
    if (a.type === 'right') { this.press = 4; this.onStep(); return true; }
    if (a.type === 'left') { if (this.value) this.flip(); return true; }
    return super.action(a);
  }
  draw(g, alpha) {
    this.drawRow(g, alpha, (g, x, y, w, f) => {
      const color = this.tone(f), right = x + w;
      text(g, this.value ? 'Stopped' : 'Running', right - 46, y + 1, { size: 20, color, align: 'right', baseline: 'middle', max: w - 60 });
      slab(g, right - 34, y - 12, 34, 24, { fill: f > 0.5 ? C.ink : fade(C.paper, 0.16) });
      g.fillStyle = C.paper;
      g.beginPath(); g.moveTo(right - 23, y - 6); g.lineTo(right - 13, y); g.lineTo(right - 23, y + 6); g.closePath(); g.fill();
      g.fillRect(right - 12, y - 6, 3, 12);
    });
  }
  pointer(kind, px) { if (kind === 'up') { if (px > this.x + this.w - 70) this.action({ type: 'right' }); else this.flip(); } }
}

/** Damage as a bar in the colour that the HUD gives it. */
class DamageBar extends Slider {
  draw(g, alpha) {
    this.drawRow(g, alpha, (g, x, y, w, f) => {
      const tw = w - 66, k = this.shown.at(alpha) / this.max, pw = Math.max(5, tw * k);
      slab(g, x, y - 9, tw, 18, { fill: f > 0.5 ? fade(C.ink, 0.35) : fade(C.paper, 0.14) });
      slab(g, x, y - 9, pw, 18, { fill: `rgb(${damageRgb(this.shown.at(alpha)).join(',')})`, edge: f > 0.5 ? C.ink : '', edgeW: 1.5 });
      text(g, this.format(this.value), x + w, y + 1, { size: 21, color: this.tone(f), align: 'right', baseline: 'middle', max: 58 });
    });
  }
}

/** The list of options. A screen of its own, so that it has focus, mouse and hints like every other list; the panel decides when it is there. */
class Options extends Screen {
  constructor(panel) { super(panel.app); this.panel = panel; }
  goBack() { this.panel.show(false); }
  action(a) { return a.type === 'start' && a.code === 'B9' ? (this.goBack(), true) : super.action(a) || true; } // nothing goes on to the match
}

export class TrainingPanel {
  /** @param {import('./app.js').App} app @param {import('../game/training.js').TrainingTools} tools */
  constructor(app, tools) {
    this.app = app;
    this.tools = tools;
    this.options = null;                                         // the open list, or null
    this.slide = new Spring(0, 0.3, 0.66);
    this.board = null; this.shown = '';                          // the readouts as a picture, and what it shows
    this.strip = [0, 0];                                         // where 'Reset' begins and ends on it
    this.bump = 0;                                               // ticks of excitement after a hit
    this.held = 0;                                               // ticks the open button has been down, for the gamepad and the keyboard alike
    this.down = false;
    this.empty = [0, 0];                                         // ticks with empty hands
    this.hands = null;                                           // the player's controller while the options have the keys
    this.onKey = e => this.key(e);
    addEventListener('keydown', this.onKey);
    addEventListener('keyup', this.onKey);
    this.setup();
  }

  dispose() {
    removeEventListener('keydown', this.onKey);
    removeEventListener('keyup', this.onKey);
    if (this.board) this.board.canvas.width = 0;
  }

  /** Bring a new match into the state the last one had. */
  setup() {
    const { tools } = this;
    memory.weapon ??= [0, 1].map(id => Math.max(0, tools.weaponsOf(id).indexOf(tools.match.fighters[id].weapon)));
    tools.dummy.behavior = memory.behavior;
    tools.dummy.di = memory.di;
    tools.holdDamage = memory.hold ? memory.damage : null;
    if (memory.damage) tools.setDamage(1, memory.damage);
    for (const id of [0, 1]) tools.setWeapon(id, this.weapon(id));
  }

  weapon(id) { return this.tools.weaponsOf(id)[memory.weapon[id]]; }
  /** The match is on top and runs. */
  get active() { return this.app.top?.panel === this; }
  get device() { return this.tools.session.config.slots[0].device ?? 'kb1'; }

  // ---- buttons -----------------------------------------------------------------------------------------------------------------

  /** A button that does nothing else for this player. */
  spare(list) {
    const { controls } = this.app.settings, used = new Set((isPad(this.device) ? [this.device] : ['kb1', 'kb2']).flatMap(d => Object.values(controls[d]).flat()));
    return list.find(c => !used.has(c)) ?? list[0];
  }
  get openCode() { return this.spare(isPad(this.device) ? OPEN.pad : OPEN.key); }
  get resetCode() { return isPad(this.device) ? '' : this.spare(RESET); }

  key(e) {
    if (!this.active) return;
    const open = this.spare(OPEN.key);                           // the keyboard works, too, when somebody plays with a gamepad
    if (e.code === open) { e.preventDefault(); if (!e.repeat) this.button(e.type === 'keydown'); }
    if (e.type === 'keydown' && !e.repeat && !this.options && !isPad(this.device) && e.code === this.resetCode) this.reset();
  }

  /** Tap: options. Hold: back to the marks. */
  button(down) {
    if (down === this.down) return;
    this.down = down;
    if (down) { this.held = 1; return; }
    if (this.held && this.held < HOLD) this.show(!this.options);
    this.held = 0;
  }

  reset() { this.tools.reset(); this.app.play('ui.ok'); this.app.invalidate(); }

  show(on) {
    if (on === !!this.options) return;
    const { controllers } = this.tools.session;
    if (on) {
      this.options = this.build();
      this.hands = controllers[0]; controllers[0] = { think: () => 0 };
      this.app.mode('menu');
    } else {
      this.options = null;
      this.giveBack();
      this.app.mode('match');
    }
    this.app.play(on ? 'ui.ok' : 'ui.back');
    this.app.invalidate();
  }
  giveBack() { if (this.hands) this.tools.session.controllers[0] = this.hands; this.hands = null; }

  action(a) { return this.options ? this.options.action(a) : false; }
  pointer(kind, x, y, d) {
    if (this.options) { this.options.pointer(kind, x, y, d); return; }
    const at = x - BOARD.x, [reset, end] = this.strip;           // the strip with the two keys works as two buttons
    if (kind !== 'up' || Math.abs(y - BOARD.y - 17) > 15 || at < 8 || at > end) return;
    if (at < reset) this.show(true); else this.reset();
  }

  // ---- options -----------------------------------------------------------------------------------------------------------------

  /** Everything that can be changed, as plain rows. The pause menu shows some of them, too. */
  list() {
    const { tools, app } = this, name = id => tools.weaponsOf(id).map((w, i) => [i, WEAPON_NAMES[w]]);
    const arm = id => ({ value: memory.weapon[id], options: name(id), onChange: i => { memory.weapon[id] = i; this.empty[id] = GIVE_BACK; } });
    const keep = () => { tools.holdDamage = memory.hold ? memory.damage : null; };
    return {
      behavior: {
        type: Choice, group: 'dummy', label: 'Behaviour', value: memory.behavior, options: BEHAVIORS.map(b => [b, NAMES[b]]),
        onChange: v => { tools.dummy.behavior = memory.behavior = v; }, info: 'What your partner does, over and over.',
      },
      di: {
        type: Choice, group: 'dummy', label: 'Influence', value: memory.di, options: INFLUENCES.map(d => [d, DI[d]]),
        onChange: v => { tools.dummy.di = memory.di = v; }, info: 'Which way it leans while it flies. Good players do this, so test your strings against it.',
      },
      fighter: {
        type: Choice, group: 'dummy', label: 'Fighter', value: tools.session.config.slots[1].charId, options: CHARACTERS.map(c => [c.id, c.short]),
        hints: [['lr', 'Choose'], ['ok', 'Bring in']], info: 'Confirm to bring in the chosen fighter. The match starts anew.',
      },
      foeWeapon: { type: Choice, group: 'dummy', label: 'Weapon', ...arm(1), info: 'What it holds. It matters when it attacks.' },
      damage: {
        type: DamageBar, group: 'dummy', label: 'Damage', value: memory.damage, min: 0, max: 300, step: 10, format: v => `${v}%`,
        onChange: v => { memory.damage = v; tools.setDamage(1, v); keep(); }, info: 'Where it starts from. Knockouts begin around 120%.',
      },
      hold: {
        type: Choice, group: 'dummy', label: 'After a string', value: memory.hold, options: [[true, 'Heals'], [false, 'Adds up']],
        onChange: v => { memory.hold = v; keep(); }, info: 'Go back to the damage above after every string, or let it add up as in a real match.',
      },
      weapon: { type: Choice, group: 'you', label: 'Your weapon', ...arm(0), info: 'Comes back to your hand when you throw it.' },
      speed: { type: Choice, group: 'lab', label: 'Speed', value: tools.speed, options: SPEEDS, read: () => tools.speed, onChange: v => { tools.speed = v; }, info: 'Slow motion for everything.' },
      step: {
        type: Stepper, group: 'lab', label: 'Time', value: tools.paused, read: () => tools.paused,
        onChange: v => { tools.paused = v; }, onStep: () => tools.stepFrame(), info: 'Stop the world, then go on one frame at a time.',
      },
      boxes: {
        type: Toggle, group: 'lab', label: 'Hitboxes', value: app.settings.showHitboxes, read: () => app.settings.showHitboxes,
        onChange: v => app.settings.set('showHitboxes', v), info: 'Red hits, green can be hit, blue cannot be touched.',
      },
      readouts: { type: Toggle, group: 'lab', label: 'Readouts', value: memory.readouts, onChange: v => { memory.readouts = v; }, info: 'Frame data and strings on the left while you fight.' },
      reset: { type: Button, group: 'lab', label: 'Reset positions', onPress: () => this.reset(), info: 'Everybody back to the starting marks.' },
      reload: { type: Button, group: 'lab', label: 'Reload moves', beside: true, onPress: () => this.reload(), info: 'Reads the move files again, for whoever is balancing them.' },
    };
  }

  build() {
    const list = new Options(this);
    let y = TOP, group = '';
    this.headers = [];
    for (const { type: Type, beside, ...o } of Object.values(this.list())) {
      if (o.group !== group) { group = o.group; this.headers.push({ y, group }); y += HEADER; }
      if (beside) y -= STEP;
      const half = Type === Button, w = half ? ROW_W / 2 + 2 : ROW_W;
      list.add(new Type({ ...o, x: lean(y) + (beside ? ROW_W / 2 - 2 : 0), y, w, h: ROW, control: 192 }));
      y += STEP;
    }
    const fighter = list.widgets.find(w => w.label === 'Fighter'), change = fighter.action.bind(fighter);
    fighter.action = a => { if (a.type !== 'ok') return change(a); if (!a.repeat) this.bringIn(fighter.value); return true; };
    return list;
  }

  /** @returns {Object[]} rows for src/ui/screens/pause.js */
  rows() {
    const all = this.list(), names = new Map([[Choice, 'choice'], [DamageBar, 'slider'], [Toggle, 'toggle']]);
    const wanted = { behavior: 'Dummy', di: 'Dummy influence', damage: 'Dummy damage', weapon: 'Your weapon', speed: 'Speed', boxes: 'Hitboxes' }; // there are no headings there
    return Object.entries(wanted).map(([k, label]) => {
      const { type, value, options, min, max, step, format, onChange } = all[k];
      return { type: names.get(type), label, value, options, min, max, step, format, onChange };
    });
  }

  bringIn(charId) {
    const { config } = this.tools.session, [me, foe] = config.slots;
    if (charId === foe.charId) { this.show(false); return; }
    this.app.play('ui.start');
    this.giveBack();
    const color = charId === me.charId && foe.color === me.color ? (me.color + 1) % 4 : foe.color;
    this.app.go('match', { config: { ...config, seed: (Math.random() * 2 ** 32) >>> 0, slots: [me, { charId, color, team: foe.team, control: foe.control, level: foe.level }] } });
  }

  async reload() {
    const problems = await this.tools.reloadMoves();
    if (problems.length) this.app.toast(`Not reloaded. ${problems[0]}${problems.length > 1 ? ` And ${problems.length - 1} more.` : ''}`, 'bad'); else this.app.toast('Move data reloaded.', 'good');
  }

  // ---- clock -------------------------------------------------------------------------------------------------------------------------

  update() {
    const { tools, options } = this, pad = input.pads[this.device];
    if (isPad(this.device)) this.button(!!pad?.reader.codes.has(this.openCode));
    if (this.held && ++this.held === HOLD) { this.reset(); this.held = 0; this.down = true; }
    if (options && input.mode === 'match') { this.options = null; this.giveBack(); } // the pause menu took the keys and gave them back to the match
    if (options) {
      options.update();
      for (const w of options.widgets) if (w.read) w.value = w.read();               // F2 and F3 change the same things
      this.app.invalidate();
    }
    this.slide.target = this.options ? 1 : 0;
    if (this.slide.update()) this.app.invalidate();
    if (this.bump) this.bump--;
    this.rearm();
  }

  /** Weapons are endless here: whoever has empty hands gets the chosen one back. */
  rearm() {
    for (const id of [0, 1]) {
      const want = this.weapon(id), { weapon } = this.tools.match.fighters[id];
      if (weapon === want) { this.empty[id] = 0; continue; }
      // Another weapon was picked up: that is a choice, too.
      if (weapon !== 'unarmed' && this.empty[id] < GIVE_BACK && want !== 'unarmed') { memory.weapon[id] = this.tools.weaponsOf(id).indexOf(weapon); continue; }
      if (++this.empty[id] > GIVE_BACK) this.tools.setWeapon(id, want);
    }
  }

  // ---- drawing -----------------------------------------------------------------------------------------------------------------------

  draw(g, alpha) {
    const k = clamp01(this.slide.at(alpha));
    if (this.active || !this.options) this.drawBoard(g, k);
    if (k > 0.005 && this.app.top?.panel === this) this.drawOptions(g, alpha, k);
  }

  /** The browser has lost all pictures: the readouts are painted again with the next frame. */
  repaint() { this.board = null; }

  /** The HUD wipes its own moving parts, which may cross this area, so the picture is put back every frame. */
  drawBoard(g, k) {
    const { x, y, w, h } = BOARD, scale = this.app.scale, key = this.boardKey();
    if (key !== this.shown || this.board?.scale !== scale) {
      if (this.board?.scale !== scale) this.board = makeCanvas(w, h, scale);
      this.shown = key;
      const b = this.board.g;
      b.clearRect(0, 0, w, h);
      this.paintBoard(b);
    }
    const snap = v => Math.round(v * scale) / scale;
    if (!this.app.uiDirty) g.clearRect(snap(x), snap(y), w, h);
    g.save();
    g.globalAlpha = 1 - k;
    if (k < 1) g.drawImage(this.board.canvas, snap(x - k * 60), snap(y), this.board.canvas.width / scale, this.board.canvas.height / scale);
    g.restore();
  }

  boardKey() {
    const { move, string, speed, paused } = this.tools, n = string.hits.length;
    if (string !== this.lastString || n !== this.lastHits) { if (n && n !== this.lastHits) this.bump = 9; this.lastString = string; this.lastHits = n; }
    return `${move?.id}|${move?.advantage}|${n}|${string.dmg}|${string.live}|${this.bump}|${speed}|${paused}|${memory.readouts}|${this.openCode}|${this.resetCode}|${memory.behavior}|${memory.di}`;
  }

  paintBoard(g) {
    const { tools } = this, style = padStyleOf(this.device), font = s => F.body(s, 600);
    // How to get at the options, and whatever is not as usual.
    let x = 8;
    const extra = [tools.paused ? 'Stopped' : '', tools.speed < 1 ? `${tools.speed * 100}%` : ''].filter(Boolean).join(', '), pad = isPad(this.device);
    const tw = s => textWidth(font(15), s), second = pad ? tw('hold: reset') : glyphWidth(this.resetCode, 22, style) + 6 + tw('Reset');
    const w = 22 + glyphWidth(this.openCode, 22, style) + tw('Options') + 14 + second + 26 + (extra ? tw(extra) + 22 : 0);
    slab(g, x, 2, w, 30, { fill: C.ink, alpha: 0.8 });
    x += 16;
    x += glyph(g, this.openCode, x, 17, { h: 22, style }) + 6;
    x += text(g, 'Options', x, 18, { size: 15, font, baseline: 'middle' }) + 14;
    this.strip = [x - 7, w];
    if (pad) x += text(g, 'hold: reset', x, 18, { size: 15, font, baseline: 'middle', color: C.mute }) + 16;
    else { x += glyph(g, this.resetCode, x, 17, { h: 22, style }) + 6; x += text(g, 'Reset', x, 18, { size: 15, font, baseline: 'middle' }) + 16; }
    if (extra) text(g, extra, x, 18, { size: 15, font, baseline: 'middle', color: C.gold });
    if (!memory.readouts) return;
    if (tools.move) this.paintMove(g, tools.move, 42);
    if (tools.string.hits.length) this.paintString(g, tools.string, tools.move ? 142 : 42);
  }

  /** Startup, active, recovery to scale, and who may move first after a hit. */
  paintMove(g, move, y) {
    const w = 292, h = 92, font = s => F.body(s, 600), parts = [[move.startup, C.teal, 'Startup'], [move.active, C.coral, 'Active'], [move.recoveryHit, C.violet, 'Recovery']];
    const whiff = move.recovery - move.recoveryHit, total = move.startup + move.active + move.recovery, bx = 22, bw = 194, unit = bw / Math.max(total, 24);
    slab(g, 4, y, w, h, { fill: C.ink, alpha: 0.84, lit: true });
    text(g, move.name, 32, y + 22, { size: 19, color: C.gold, max: 176 });
    let x = bx + 4;
    const part = (label, pw, color, o) => { slab(g, x, y + 32, pw + 3, 17, { fill: color }); if (pw > o.from) text(g, label, x + pw / 2 + 1, y + 41, { align: 'center', baseline: 'middle', ...o }); };
    for (const [n, color] of parts) { const pw = Math.max(4, n * unit); part(String(n), pw, color, { from: 15, size: 14, color: C.ink }); x += pw; }
    if (whiff > 0) part(`+${whiff}`, whiff * unit, fade(C.violet, 0.4), { from: 18, size: 13, color: C.paper });
    let lx = bx - 4;
    for (const [, color, label] of parts) { slab(g, lx, y + 60, 9, 10, { fill: color }); lx += 12; lx += text(g, label, lx, y + 70, { size: 13, font: F.body, color: C.mute }) + 8; }
    text(g, whiff > 0 ? `+${whiff} when it misses` : '', bx - 8, y + 85, { size: 13, font: F.body, color: C.mute });
    const adv = move.advantage, known = adv !== null, label = known ? `${adv > 0 ? '+' : ''}${adv}` : '-';
    lettering(g, label, 252, y + 44, { size: 27, align: 'center', color: !known ? C.mute : adv >= 0 ? C.teal : C.coral });
    text(g, 'on hit', 244, y + 66, { size: 14, font, color: C.mute, align: 'center' });
  }

  /** The string, hit by hit: could the victim have got away before this one? */
  paintString(g, s, y) {
    const all = s.hits, n = all.length, list = all.slice(-HITS), rows = list.length, font = v => F.body(v, 600), h = n > 1 ? 82 + rows * 21 : 46, size = 25 * (1 + 0.22 * this.bump / 9), L = yy => 26 - (yy - y) * 0.06;
    slab(g, 0, y, 292, h, { fill: C.ink, alpha: 0.84, lit: true });
    lettering(g, `${n} ${n === 1 ? 'hit' : 'hits'}`, 28, y + 23 + size / 2, { size, color: s.live ? C.gold : C.paper });
    lettering(g, `${Math.round(s.dmg)}%`, 270, y + 32, { size: 18, color: C.mute, align: 'right' });
    if (n < 2) return;
    const label = s.true ? 'True combo' : 'Dodgeable', w = letterWidth(label.toUpperCase(), 13) + 30;
    slab(g, L(y + 60), y + 42, w, 24, { fill: s.true ? C.teal : C.coral });
    lettering(g, label, L(y + 60) + w / 2, y + 60.5, { size: 13, color: C.ink, align: 'center' });
    list.forEach((hit, i) => {
      const yy = y + 84 + i * 21, first = n - rows + i === 0, color = first ? C.mute : hit.true ? C.teal : C.coral, x = L(yy);
      slab(g, x - 4, yy - 8, 8, 16, { fill: color });
      text(g, hit.name, x + 11, yy + 1, { size: 15, font, baseline: 'middle', max: 126 });
      text(g, String(Math.round(hit.dmg)), x + 162, yy + 1, { size: 15, font, baseline: 'middle', align: 'right', color: C.mute });
      text(g, first ? 'opens' : hit.true ? 'true' : 'dodgeable', x + 171, yy + 1, { size: 14.5, font, baseline: 'middle', color });
    });
  }

  drawOptions(g, alpha, k) {
    const list = this.options, p = ease.out(k), reach = p * 566, y0 = 124;
    const edge = (x, fill) => { g.beginPath(); g.moveTo(-40, y0); g.lineTo(x, y0); g.lineTo(x - (740 - y0) * SLANT, 740); g.lineTo(-40, 740); g.closePath(); g.fillStyle = fill; g.fill(); };
    edge(reach + 22, C.coral); edge(reach + 10, C.gold); edge(reach - 6, fade(C.night, 0.97));
    if (!list) return;
    g.save();
    g.globalAlpha = clamp01((k - 0.3) / 0.5);
    for (const { y, group } of this.headers) { // small words that say whom the rows below are about
      const [word, color] = GROUPS[group];
      slab(g, lean(y + 16) + 4, y + 3, 8, 12, { fill: color });
      text(g, word, lean(y + 14) + 18, y + 14.5, { size: 16, color });
    }
    list.drawWidgets(g, alpha);
    const info = list.current?.info, device = lastDevice(), hints = [...(list.current?.hints ?? []), ['back', 'Close']];
    if (info) { // two lines at most, smaller with a wide font
      let size = 15, lines = wrap(F.body(size), info, 372);
      while (lines.length > 2 && size > 11) lines = wrap(F.body(--size), info, 372);
      lines.forEach((l, i) => text(g, l, 30 - i * 19 * SLANT, 672 + i * 19, { size, font: F.body, color: C.mute }));
    }
    const key = `${device}|${hints.flat()}`;
    if (list.hintBar.key !== key) { list.hintBar = layoutHints(hints, device); list.hintBar.key = key; }
    drawHintBar(g, list.hintBar);
    g.restore();
  }
}
