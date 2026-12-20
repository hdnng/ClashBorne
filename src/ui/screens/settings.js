// Settings: three pages of rows on the left, an explanation and a live preview of the focused one on the right.
// Also opens on top of a paused match with `app.open('settings', { overlay: true }, { wipe: false })`.
import { Screen } from '../screen.js';
import { Button, Choice, Slider, Tabs, Toggle } from '../widgets.js';
import { heading, paragraph, slab, text } from '../draw.js';
import { ClashPreview, SoundPreview } from '../preview.js';
import { C, SLANT, clamp01, ease, fade } from '../theme.js';

const LEFT = 124, TOP = 206, ROW = 48, GAP = 10;
/** Every list on this screen leans: a row that stands lower starts further left. */
const lean = y => LEFT - (y - TOP) * SLANT;

const PAGES = [
  {
    tab: 'Sound',
    rows: [
      { type: Slider, path: 'audio.master', label: 'Master volume', bus: 'master', info: 'Everything you hear.' },
      { type: Slider, path: 'audio.music', label: 'Music', bus: 'music', info: 'Menu music and one theme for every stage.' },
      { type: Slider, path: 'audio.sfx', label: 'Fight sounds', bus: 'sfx', info: 'Swings, hits, steps, knockouts.' },
      { type: Slider, path: 'audio.ambience', label: 'Surroundings', bus: 'ambience', info: 'Wind, water, rain, the crowd at the night market.' },
      { type: Slider, path: 'audio.ui', label: 'Menu sounds', bus: 'ui', info: 'Clicks and confirmations in menus.' },
    ],
  },
  {
    tab: 'Picture',
    rows: [
      { type: Toggle, path: 'fullscreen', label: 'Fullscreen', info: 'Alt + Enter does the same from anywhere.' },
      { type: Choice, path: 'quality', label: 'Quality', options: [['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']], info: 'Automatic lowers the resolution of the world while your computer is too busy for 60 frames per second. Menus and numbers always stay sharp.' },
      { type: Slider, path: 'shake', label: 'Screen shake', info: 'How hard the camera reacts to heavy hits and knockouts. Zero keeps it still.' },
      { type: Toggle, path: 'reduceFlash', label: 'Reduce flashes', info: 'Replaces bright white flashes with a soft glow. Recommended if flashing light bothers you.' },
      { type: Toggle, path: 'showFps', label: 'Frame counter', info: 'Frames per second, time per frame and resolution, in the lower left corner.' },
    ],
  },
  {
    tab: 'Fight',
    rows: [
      { type: Toggle, path: 'damageNumbers', label: 'Damage numbers', info: 'Shows how much every hit was worth, right where it landed.' },
      { type: Toggle, path: 'showHitboxes', label: 'Show hitboxes', info: 'Green is where a fighter can be hit, red is what hits. Useful in training.' },
    ],
  },
];

export class SettingsScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'settings';
    this.hints = [['tabs', 'Page'], ['back', 'Back']];
    this.clash = new ClashPreview(app);
    this.sound = new SoundPreview(app.settings);
    this.shownAt = 0;
  }

  enter() {
    this.rows = [];
    this.tabs = this.add(new Tabs({ x: LEFT + 12, y: 138, w: 520, items: PAGES.map(p => p.tab), onChange: i => this.showPage(i) }), 2);
    this.showPage(0);
    const y = 566;
    this.controls = this.add(new Button({ x: lean(y), y, w: 300, h: 50, label: 'Controls', info: 'Keys and buttons for every player, with a live test.', onPress: () => this.app.open('controls', { overlay: this.overlay }, { wipe: !this.overlay }) }), 14);
    this.add(new Button({ x: lean(y) + 316, y, w: 270, h: 50, label: 'Reset this page', info: 'Puts everything on this page back to its original value.', onPress: () => this.resetPage() }), 16);
    this.focus(this.rows[0]);
    this.rows[0].focus.snap(1);
  }

  leave() { this.clash.dispose(); }
  resized() { this.clash.dispose(); } // sharper figures, built with the next tick
  repaint() { this.clash.repaint(); }

  showPage(i) {
    const { settings } = this.app, had = this.rows.includes(this.current);
    this.remove(this.rows);
    this.page = i;
    this.rows = PAGES[i].rows.map((row, n) => {
      const { type: Type, path, ...rest } = row, y = TOP + n * (ROW + GAP);
      return this.add(new Type({
        ...rest, path, x: lean(y), y, w: 640, h: ROW,
        value: path === 'fullscreen' ? !!document.fullscreenElement : settings.get(path),
        onChange: v => this.change(path, v, row),
      }), 2 + n * 2);
    });
    this.focus(had ? this.rows[0] : this.current ?? this.rows[0]);
    this.shownAt = this.t;
  }

  change(path, value, row) {
    if (path === 'fullscreen') { this.app.toggleFullscreen(value); return; }
    this.app.settings.set(path, value);
    if (path === 'shake') this.app.shake(16);
    if (row.bus === 'sfx') this.app.play('hit.blade.2');
    if (row.bus === 'ambience') this.app.play('bridge.build', { vol: 0.5 });
  }

  resetPage() {
    this.app.settings.reset(PAGES[this.page].rows.map(r => r.path).filter(p => p !== 'fullscreen'));
    for (const w of this.rows) if (w.path !== 'fullscreen') w.value = this.app.settings.get(w.path);
    this.app.toast(`${PAGES[this.page].tab} settings are back to their original values.`, 'good');
  }

  update() {
    super.update();
    const full = this.rows.find(w => w.path === 'fullscreen');
    if (full) full.value = !!document.fullscreenElement; // it can also change through the browser
    if (this.page === 0) this.sound.update(); else this.clash.update();
    if (this.current !== this.was) { this.was = this.current; this.shownAt = this.t; }
    this.app.invalidate(); // the preview is always moving
  }

  drawUi(g, alpha) {
    const t = this.t + alpha;
    if (this.overlay) { g.fillStyle = fade(C.night, 0.94 * clamp01(t / 8)); g.fillRect(-20, -20, 1320, 760); }
    heading(g, 'Settings', LEFT + 22, 94, { t });
    this.drawPanel(g, t, alpha);
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }

  drawPanel(g, t, alpha) {
    const p = ease.out(clamp01((t - 8) / 14)), x = 776, y = 190, w = 470, h = 426, w0 = this.current, q = clamp01((t - this.shownAt) / 8);
    if (p <= 0) return;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 140, 0);
    slab(g, x - 10, y + 8, w, h, { fill: C.violet });
    slab(g, x, y, w, h, { fill: this.overlay ? C.ink : C.night, lit: true, print: 0.08 });
    g.globalAlpha = p * q;
    const title = w0?.label ?? PAGES[this.page].tab;
    text(g, title, x + 104, y + 50, { size: 28, max: 320, color: C.gold });
    paragraph(g, w0?.info ?? '', x + 98, y + 80, 340, { size: 17 });
    g.globalAlpha = p;
    const px = x + 30, py = y + 172, pw = 388, ph = 226;
    if (this.page === 0) this.sound.draw(g, px, py, pw, ph, w0?.bus ?? 'master');
    else this.clash.draw(g, px, py, pw, ph, alpha);
    g.restore();
  }
}
