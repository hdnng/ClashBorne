// The live input tester of the controls screen. A real fighter in a small room does what the buttons say, in a real match on the real simulation,
// and below him the device is drawn with every held button lit. Works on the same InputFrame bits as the game.
//
//   const figure = new Figure(app);             nothing is built before the first update
//   figure.update(bits, live)                   once per tick; false while he rests and nothing has to be drawn. live: he never rests
//   figure.draw(g, x, y, alpha)                 FRAME.w × FRAME.h logical px
//   figure.prepare(g)                           before he is seen: paint him from both sides, leaving no trace on g
//   figure.reset()                              back to the middle of the room, with a weapon in hand
//   figure.repaint(), figure.dispose()          after the browser lost all pictures; when the screen closes
import { CHARACTERS } from '../data/characters.js';
import { T } from '../data/tuning.js';
import { IN, ST } from '../sim/constants.js';
import { spawnDrop } from '../sim/items.js';
import { STICK } from '../input/gamepad.js';
import { ACTIONS, isPad } from '../input/bindings.js';
import { glyph, glyphWidth } from './glyphs.js';
import { lettering, slab, slabPath, text } from './draw.js';
import { Studio } from './studio.js';
import { C, F, SLANT, blend, clamp01, fade } from './theme.js';

const NAMES = Object.fromEntries(ACTIONS.map(a => [a.bit, a.label]));
const SPOKEN = [IN.JUMP, IN.LIGHT, IN.HEAVY, IN.DODGE, IN.PICKUP, IN.DASH, IN.TAUNT];
const dirs = bits => [(bits & IN.RIGHT ? 1 : 0) - (bits & IN.LEFT ? 1 : 0), (bits & IN.DOWN ? 1 : 0) - (bits & IN.UP ? 1 : 0)];

// ---- the room ------------------------------------------------------------------------------------------------------------

/** Size of the picture, and how many of its px one world unit takes: a full jump fits in without moving the camera much. */
export const FRAME = { w: 446, h: 200 };
const PX = 0.54, SCALE = FRAME.w / 1280;
/** Walls and a lid of solid stone, as on any stage. They keep him in the picture, and he can cling to them and jump off them. */
export const ROOM = { half: 315, lid: -860 };
const THICK = 400;
const BLOCKS = [
  { id: 'floor', x0: -ROOM.half - THICK, x1: ROOM.half + THICK, y: 0, h: THICK },
  { id: 'left', x0: -ROOM.half - THICK, x1: -ROOM.half, y: ROOM.lid - THICK, h: THICK - ROOM.lid },
  { id: 'right', x0: ROOM.half, x1: ROOM.half + THICK, y: ROOM.lid - THICK, h: THICK - ROOM.lid },
  { id: 'lid', x0: -ROOM.half, x1: ROOM.half, y: ROOM.lid - THICK, h: THICK },
];
/** Where the camera rests, and the height of his feet from which on it goes up with him: early, so that his head stays below the word. */
const REST = -141, FOLLOW = -70;
const shot = [0, REST, PX / SCALE];

const REACH = 60, DROP_FROM = -330;      // an Echo lands this close to him at most, and begins to fall just above the picture
const PATIENCE = 24, MOST = 3;           // ticks he stands there with empty hands; things that may lie around then
const GOING = 30;                        // ticks in which things fade that nobody needs any more

/**
 * Whoever has thrown his weapon finds the next one at his feet, as often as he likes. Until he has taken one nothing fades, and then everything does:
 * the button goes on alternating between throwing and picking up, wherever he stands. @param {number} waited  ticks so far @returns {number} ticks now
 */
function serve({ match, hero }, waited) {
  const { items } = match, armed = hero.weapon !== 'unarmed';
  let near = armed;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    it.life = armed ? Math.min(it.life, GOING) : Math.max(it.life, T.items.blink + 2);
    if (it.what === 'echo' ? it.state === 'fall' || Math.abs(it.x - hero.x) < REACH : it.state === 'ground' && Math.abs(it.x - hero.x) < REACH) near = true;
  }
  if (near) return 0;
  if (!hero.grounded || Math.abs(hero.vx) > 1 || ++waited < PATIENCE) return waited;
  if (items.length >= MOST) items[0].life = 1;
  const side = Math.abs(hero.x + hero.face * REACH) < ROOM.half - 20 ? hero.face : -hero.face;
  const it = spawnDrop(match, 'weapon', 'echo', hero.x + side * (REACH - 6));
  it.y = it.py = DROP_FROM;
  return 0;
}

/** A lesson (lessons.js) without an end. Its buttons are not pressed by a script but by whoever sits in front of it. */
export const drill = (charId, weapon, otherId) => ({
  hero: { charId, weapon }, foe: { charId: otherId, away: true }, keys: [],
  view({ hero }) { shot[1] = REST + Math.min(0, hero.y - FOLLOW); return shot; },
  * script(d) {
    d.match.stage.platforms = BLOCKS.map(b => ({ ...b, solid: true, surface: 'stone', active: true, vx: 0, vy: 0, px0: b.x0, py: b.y }));
    d.place(d.hero, 0, { face: 1 });
    for (let waited = 0; ; waited = serve(d, waited)) { d.news.length = 0; yield; }
  },
});

/** The room as a picture, in place of a painted stage (render/stages). A few flat shapes, so it costs nothing to open and little to draw. */
class RoomView {
  constructor() { this.light = { key: '#FFDFA6', ambient: '#8A73AE', rim: '#9CC7FF' }; }
  update() {}

  drawBack(g) {
    const h = FRAME.h / SCALE, y = 360 - h / 2, sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#4A2F97'); sky.addColorStop(1, '#C8647F');
    g.fillStyle = sky; g.fillRect(0, y, 1280, h);
  }

  drawStage(g, cam) {
    const { half, lid } = ROOM, far = cam.y * 0.5;
    // Windows in the back wall, cut by a glazing bar. They pass more slowly than the walls, so that going up feels like going up.
    for (const [from, to, light] of [[0, 138, 0.2], [146, 214, 0.13]]) {
      g.fillStyle = fade('#FFB27A', light);
      g.beginPath();
      for (let row = -2; row < 1; row++) for (let i = -1; i <= 1; i++) {
        const x = i * 172 + 24, y = far + row * 330 - 224, lean = v => x - v * SLANT;
        g.moveTo(lean(from) - 46, y + from); g.lineTo(lean(from) + 46, y + from); g.lineTo(lean(to) + 46, y + to); g.lineTo(lean(to) - 46, y + to); g.closePath();
      }
      g.fill();
    }
    g.fillStyle = '#4C2E79';
    g.fillRect(-half, 0, half * 2, THICK);
    for (const x of [-half - THICK, half]) g.fillRect(x, lid - THICK, THICK, THICK * 2 - lid); // down into the floor, or a seam would show
    g.fillRect(-half, lid - THICK, half * 2, THICK);
    g.fillStyle = '#3B2264'; // joints between the stones
    for (let y = -110; y > lid; y -= 110) { g.fillRect(-half - THICK, y, THICK, 7); g.fillRect(half, y, THICK, 7); }
    g.fillStyle = '#8E4A86'; // the edges that catch the light, the floor most of it
    g.fillRect(-half - 8, lid, 8, -lid); g.fillRect(half, lid, 8, -lid);
    g.fillStyle = '#E0705A';
    g.fillRect(-half - 8, 0, half * 2 + 16, 14);
  }

  drawFront() {}
  dispose() {}
}

// ---- the fighter ---------------------------------------------------------------------------------------------------------

/** Ticks of peace after which he rests, and the ticks a word stays. */
const CALM = 90, SAID = 60;

export class Figure {
  /** @param {{ settings: Object, scale: number }} app  @param {number} [i]  which character, else anybody */
  constructor(app, i = Math.floor(Math.random() * CHARACTERS.length)) {
    const { id, weapons } = CHARACTERS[i];
    this.app = app;
    this.lesson = drill(id, weapons.find(w => w !== 'bow'), CHARACTERS[(i + 1) % CHARACTERS.length].id);
    this.studio = null;
    this.prev = 0;
    this.reset();
  }

  reset() { this.word = ''; this.wordT = SAID; this.still = 0; this.studio?.restart(); }

  /** Pictures of him are made when they are needed, no larger than he is on this screen. */
  build() {
    this.studio = new Studio(this.app.settings, { stage: new RoomView(), detail: PX * this.app.scale * 1.25 });
    this.studio.play(this.lesson);
    this.fresh = true;
  }

  /** The first picture of either side takes the longest. Nobody sees it happen while the curtain is closed, but everybody would when he turns around. */
  prepare(g) {
    if (!this.studio || !this.fresh) return;
    this.fresh = false;
    const view = this.studio.cast[0], { anim } = view, { face } = anim;
    g.save();
    g.globalAlpha = 0;
    for (anim.face of [-face, face]) view.draw(g, 1);
    g.restore();
  }

  get resting() { return this.still > CALM; }

  /** Does anything in the room move, apart from his breath? */
  get busy() {
    const { fighters: [hero], items, projectiles } = this.studio.match;
    if (hero.state !== ST.IDLE || hero.vx || projectiles.length) return true;
    for (let i = 0; i < items.length; i++) if (items[i].state !== 'ground' || items[i].vx) return true;
    return false;
  }

  /** One tick with the given InputFrame bits. @param {boolean} [live]  go on breathing when nothing is pressed @returns {boolean} true while there is something new to see */
  update(bits, live = false) {
    const hit = bits & ~this.prev;
    this.prev = bits;
    for (const bit of SPOKEN) if (hit & bit) { this.word = NAMES[bit].replace(' / ', ' - '); this.wordT = 0; }
    if (bits || live) this.still = 0; else if (this.resting) return false;
    if (!this.studio) this.build();
    this.studio.director.bits[0] = bits;
    this.studio.update();
    this.still = bits || this.busy ? 0 : this.still + 1;
    this.wordT++;
    return true;
  }

  draw(g, x, y, alpha) {
    if (!this.studio) return;
    const { w, h } = FRAME;
    g.save();
    slabPath(g, x, y, w, h); g.clip();
    g.save();
    g.translate(x, y + h / 2 - 360 * SCALE); g.scale(SCALE, SCALE);
    this.studio.draw(g, this.resting ? 1 : alpha); // the picture may be asked for again because something else on the screen moves
    g.restore();
    if (this.wordT < SAID) {
      g.globalAlpha *= clamp01((1 - this.wordT / SAID) * 3);
      lettering(g, this.word, x + w / 2 + 12, y + 31, { size: 20 + Math.max(0, 6 - this.wordT), color: C.gold, outline: 4, align: 'center', max: w - 90 });
    }
    g.restore();
  }

  repaint() { this.studio?.repaint(); }
  dispose() { this.studio?.dispose(); this.studio = null; this.still = 0; }
}

// ---- the device ---------------------------------------------------------------------------------------------------------

const KEY_LAYOUT = {
  up: [92, 30], left: [38, 78], down: [86, 78], right: [134, 78],
  jump: [219, 24], light: [287, 24], heavy: [351, 24], dodge: [415, 24], pickup: [204, 96], dash: [292, 96], taunt: [380, 96],
};
const SHORT = { jump: 'Jump', light: 'Light', heavy: 'Heavy', dodge: 'Dodge', pickup: 'Pick up', dash: 'Dash', taunt: 'Taunt' };

/** Both keyboard schemes: the caps of this player, lit while held. */
export function drawKeys(g, x, y, controls, device, bits) {
  for (const a of ACTIONS) {
    const [kx, ky] = KEY_LAYOUT[a.id], pair = controls[device][a.id], code = pair[0] || pair[1], on = (bits & a.bit) !== 0, h = 38;
    const w = glyphWidth(code, h);
    if (on) slab(g, x + kx - w / 2 - 9, y + ky - h / 2 - 6, w + 18, h + 12, { fill: C.coral });
    glyph(g, code, x + kx - w / 2, y + ky, { h, down: on ? 1 : 0 });
    if (SHORT[a.id]) text(g, SHORT[a.id], x + kx, y + ky + 37, { size: 15, font: F.body, color: on ? C.gold : C.mute, align: 'center' });
  }
}

/** A gamepad from above with live sticks and lit buttons, plus a gauge that shows how the stick is read. */
export function drawPad(g, x, y, reader, style, bits) {
  const on = c => (reader?.codes.has(c) ? 1 : 0), ps = style === 'ps';
  g.save();
  g.translate(x + 292, y + 72);
  for (const s of [-1, 1]) { // triggers and shoulders
    const t = on(s < 0 ? 'B6' : 'B7'), b = on(s < 0 ? 'B4' : 'B5');
    g.beginPath(); g.roundRect(s * 74 - 24, -70 + t * 4, 48, 26, 9); g.fillStyle = t ? C.gold : C.haze; g.fill();
    g.beginPath(); g.roundRect(s * 72 - 30, -50 + b * 2, 60, 17, 7); g.fillStyle = b ? C.gold : '#8D79C4'; g.fill();
  }
  g.beginPath();
  g.moveTo(-58, -42); g.bezierCurveTo(-104, -50, -118, -14, -128, 30); g.bezierCurveTo(-136, 74, -100, 92, -76, 56); g.bezierCurveTo(-62, 36, -50, 34, 0, 34);
  g.bezierCurveTo(50, 34, 62, 36, 76, 56); g.bezierCurveTo(100, 92, 136, 74, 128, 30); g.bezierCurveTo(118, -14, 104, -50, 58, -42); g.closePath();
  g.fillStyle = C.ink; g.strokeStyle = C.ink; g.lineWidth = 8; g.lineJoin = 'round'; g.stroke(); g.fillStyle = C.dusk; g.fill();
  const stick = (sx, sy, ax, ay, p) => {
    g.beginPath(); g.arc(sx, sy, 20, 0, 7); g.fillStyle = C.ink; g.fill();
    g.beginPath(); g.arc(sx + ax * 8, sy + ay * 8, 13, 0, 7); g.fillStyle = p ? C.gold : C.paper; g.fill();
  };
  const [lx, ly, dx, dy] = ps ? [-40, 14, -78, -10] : [-78, -10, -40, 14], axes = reader?.axes ?? [0, 0, 0, 0];
  stick(lx, ly, axes[0], axes[1], on('B10')); stick(40, 14, axes[2], axes[3], on('B11'));
  for (const [i, ox, oy] of [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]]) { g.beginPath(); g.roundRect(dx + ox * 10 - 6, dy + oy * 10 - 6, 12, 12, 2); g.fillStyle = on(`B${i}`) ? C.gold : C.ink; g.fill(); }
  for (const [i, ox, oy] of [[0, 0, 1], [1, 1, 0], [2, -1, 0], [3, 0, -1]]) glyph(g, `B${i}`, 78 + ox * 18 - 9, -10 + oy * 18, { h: 18, style, down: on(`B${i}`) });
  for (const [i, ox] of [[8, -16], [9, 16]]) { g.beginPath(); g.arc(ox, -16, 5, 0, 7); g.fillStyle = on(`B${i}`) ? C.gold : C.ink; g.fill(); }
  g.restore();

  // Gauge: deadzone, raw position, and the sector the game reads.
  const gx = x + 74, gy = y + 66, R = 52, [bx, by] = dirs(bits);
  g.beginPath(); g.arc(gx, gy, R, 0, 7); g.fillStyle = C.ink; g.fill();
  if (bx || by) { const a = Math.atan2(by, bx); g.beginPath(); g.moveTo(gx, gy); g.arc(gx, gy, R, a - Math.PI / 8, a + Math.PI / 8); g.closePath(); g.fillStyle = C.coral; g.fill(); }
  g.strokeStyle = fade(C.paper, 0.16); g.lineWidth = 1.5; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; g.moveTo(gx + Math.cos(a) * R * STICK.on, gy + Math.sin(a) * R * STICK.on); g.lineTo(gx + Math.cos(a) * R, gy + Math.sin(a) * R); }
  g.stroke();
  g.beginPath(); g.arc(gx, gy, R * STICK.on, 0, 7); g.fillStyle = blend(C.ink, C.dusk, 0.8); g.fill(); g.strokeStyle = fade(C.gold, 0.5); g.stroke();
  g.beginPath(); g.arc(gx + Math.max(-1, Math.min(1, axes[0])) * R, gy + Math.max(-1, Math.min(1, axes[1])) * R, 7, 0, 7); g.fillStyle = C.paper; g.fill();
  text(g, 'Left stick', gx, gy + R + 22, { size: 15, font: F.body, color: C.mute, align: 'center' });
}

/** Picture of whatever `device` is. */
export function drawDevice(g, x, y, { controls, device, bits, pad }) {
  if (isPad(device)) drawPad(g, x, y, pad?.reader, pad?.style ?? 'xbox', bits); else drawKeys(g, x, y, controls, device, bits);
}
