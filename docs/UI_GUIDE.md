# UI guide

How to build a screen that looks, moves and reacts like the rest of Clashborne. Everything is drawn on canvas, in **1280×720 logical units**;
the app takes care of window size, pixel density, input devices, transitions and focus.

See all parts live: `node tools/serve.mjs`, then `dev/ui.html?view=kit`. The HUD on a real match: `dev/ui.html?view=hud&n=4`.

## 1. A complete screen

```js
// src/ui/screens/rules.js: remembers its values, works with keyboard, gamepad and mouse.
import { Screen, Button, Choice, Slider, Toggle, heading, paragraph, slab, C, SLANT, clamp01, ease } from '../kit.js';

const LEFT = 130, TOP = 210, STEP = 58;
const lean = y => LEFT - (y - TOP) * SLANT;                      // lists lean like the type: lower rows start further left
const DEFAULTS = { stocks: 3, minutes: 6, items: true };

export class RulesScreen extends Screen {
  constructor(app) {
    super(app);
    this.sky = 'select';                                          // pose of the shared sky; '' = draw your own world
    this.hints = [['alt', 'Defaults'], ['back', 'Back']];         // added to what the focused widget offers
  }

  enter({ next = 'menu' } = {}) {                                 // params of app.open(name, params)
    this.next = next;
    this.rules = { ...DEFAULTS, ...this.app.settings.recall('rules', {}) };
    const row = (Type, i, key, o) => this.add(new Type({
      x: lean(TOP + i * STEP), y: TOP + i * STEP, key, value: this.rules[key], onChange: v => { this.rules[key] = v; }, ...o,
    }));
    this.rows = [
      row(Slider, 0, 'stocks', { label: 'Stocks', min: 1, max: 9, step: 1, format: v => String(v) }),
      row(Choice, 1, 'minutes', { label: 'Time limit', options: [[0, 'None'], [3, '3 minutes'], [6, '6 minutes']] }),
      row(Toggle, 2, 'items', { label: 'Weapons and gadgets' }),
    ];
    const y = TOP + 3 * STEP + 26;
    this.add(new Button({ x: lean(y), y, w: 340, h: 70, label: 'Start', big: true, sound: 'ui.start', onPress: () => this.start() }));
  }

  start() {
    this.app.settings.remember('rules', this.rules);
    this.app.go(this.next, { rules: this.rules });
  }

  action(a) {                                                     // handle your own buttons, leave the rest to the base class
    if (a.type !== 'alt') return super.action(a);
    for (const w of this.rows) { w.value = this.rules[w.key] = DEFAULTS[w.key]; }
    this.app.play('ui.back');
    this.app.invalidate();
    return true;
  }

  drawUi(g, alpha) {
    const t = this.t + alpha, p = ease.out(clamp01((t - 8) / 14)); // entrance: 14 ticks, 8 ticks after the screen appears
    heading(g, 'Rules', LEFT + 20, 94, { t });
    slab(g, 830 + (1 - p) * 140, 210, 400, 130, { fill: C.night, lit: true, alpha: p });
    if (p === 1) paragraph(g, 'The last fighter standing wins. When time runs out, stocks decide, then damage.', 874, 256, 320);
    this.drawWidgets(g, alpha);
    this.drawHints(g);
  }
}
```

Register it with `app.register({ rules: RulesScreen })`, open it with `app.open('rules', { next: 'menu' })`.

## 2. The app

| Call | What it does |
|---|---|
| `app.open(name, params, { wipe })` | Opens on top; `back` returns here. `wipe: false` for overlays |
| `app.go(name, params)` | Replaces everything that is open |
| `app.back(result)` | Closes the top screen; the one below gets `resume(result)` |
| `await app.ask({ title, text, options: [[value, label], …], tone })` | Question on top. Resolves to a value, or `undefined` for "back" |
| `app.toast(text, 'info'｜'good'｜'warn'｜'bad')` | Short message at the top right |
| `app.play(id, { x })` · `app.shake(px)` | Sound from PLAN §7 · jolt for big menu moments |
| `app.invalidate()` | Redraw the UI canvas. **Nothing is redrawn without it** |
| `app.mode('match'｜'menu')` | Who gets the keys. In a match only `pause` reaches `action()` |
| `app.holdAudio(reason, on)` | Quiets the world, interface sounds stay |
| `app.settings` · `app.input` · `app.backdrop` | `settings.js` · `src/input/index.js` · the shared sky |

A screen class gets `(app)`. Optional methods: `load(params)` (async, runs behind the curtain; `await app.breathe()` between heavy steps keeps the loader moving),
`enter(params)`, `leave()`, `resume(result)`, `update()`, `drawWorld(ctx, alpha)`, `drawUi(g, alpha)`, `action(a)`, `pointer(kind, x, y)`, `resized(scale)` (bake again), `repaint()` (see below),
`suspend(why)` (`'hidden'`, `'blur'`, `'pad'`). Call `super` in `update` and `action`. `overlay = true` keeps the screen below visible and still.

**Lost pictures.** When the browser's GPU process restarts (driver update, sleep, crash), every canvas comes back empty. The app stops the clock, waits for the
canvases, then calls `repaint()` on every open screen. The base class answers with `resized()`; sprites, portraits and glyphs take care of themselves. Override it when
the screen keeps anything else: a `Cast`, an `Actor`, a `FighterView` (all have `repaint()`), a canvas of its own. Paint the same again and change nothing else. Make canvases with
`makeCanvas`, which also reports the loss. Add the screen to `test/e2e/gpu-loss.test.mjs`.

## 3. Widgets

All take `{ x, y, w, h, enabled, info, delay }`. `this.add(w)` puts them on the screen, staggers their entrance and gives the first one the focus. `this.current` has the focus.

| Widget | Own options |
|---|---|
| `Button` | `label, onPress, big` (custom lettering)`, size, note, keep` (free width on the right)`, sound` |
| `Slider` | `label, value, min, max, step, format(v), onChange(v)` |
| `Toggle` | `label, value, onChange(v)` |
| `Choice` | `label, value, options: [[value, label], …], onChange(v)` |
| `Tabs` | `items: [label, …], index, onChange(i), enabledAt(i)`; also moved by Q/E and the shoulder buttons |
| `List` | `items: [{ label, note, color }], rowH, index, onSelect(i), onPress(i)`; scrolls, mouse wheel works |

Own widget: extend `Widget`, implement `draw(g, alpha)` and `action(a)` (return `true` when you used it), set `hints`. `this.focus.at(alpha)` runs 0→1 with the focus. `this.base(g, f)` draws the
standard slab, `this.tone(f)` the matching text colour, `this.hit()` gives press feedback. Focus moves to the nearest box in the pressed direction, so place boxes where the eye expects them.

`a.type` is one of `up down left right ok back tabL tabR alt alt2 start any`. `a.device` tells who pressed (`kb1`, `kb2`, `pad0`…`pad3`): enough for several cursors at once.

## 4. Drawing

| Call | Use |
|---|---|
| `heading(g, 'Title', x, baseline, { t })` | One per screen, baseline at 94 |
| `lettering(g, str, x, baseline, { size, color, outline, drop, align, max })` | Big words and numbers. Capitals, digits, `% ! ? . , ' : - + / & ∞` |
| `text(g, str, x, y, { size, color, align, max, font, baseline })` | Labels. `font: F.body` for sentences. **Always pass `max`** when the string can vary |
| `paragraph(g, str, x, y, width, { size })` | Wrapped body text, returns the next y |
| `slab(g, x, y, w, h, { fill, alpha, edge, edgeW, lit, print, shadow, bolt })` | Every panel. Cut at 12° |
| `glyph(g, code, x, yCentre, { h, style, down })` | Key or button picture, returns its width. `bindingOf(controls, device, 'light')` gives the code a player really uses |
| `drawIcon(g, 'bow', x, y, size, color)` · `crest(g, 'tavi', x, y, size)` · `drawPortrait(...)` | Weapon and gadget icons · emblems · faces |
| `createActor({ charId, color, weapon, detail })` | Live fighter, or `null` while there is no art: draw the crest instead |
| `sprites.draw(g, key, x, y, w, h, paint)` | Draws once, then reuses the picture. The key must contain everything the picture depends on |

Motion: `ease.out`, `ease.back` (overshoot), `phase(t, delay, dur)`, `new Spring(value)` with `.target`, `.update()` per tick and `.at(alpha)` when drawing.

## 5. House rules

1. **Gold means focus.** Coral is the paper under it. Player and team colours (`PLAYER_COLORS`, `TEAM_COLORS`) never decorate anything else.
2. Dark text on light slabs, `C.paper` on dark ones. Over the sky, text needs a slab unless it stands on the clouds (y > 600).
3. Everything leans: slab ends, type, and the left edge of lists (`x -= dy * SLANT`).
4. Entrances are staggered and end within 300 ms. Never make the player wait: input works while things still move.
5. Every press answers with motion and a sound (`ui.move ui.ok ui.back ui.error ui.start ui.join ui.ready`). Widgets do it for you.
6. Write what a button does: "Leave", not "Yes". Sentence case; capitals come from the lettering.
7. **Cost per frame.** `stroke()` on curves and `clip()` are slow on the GPU. Use a larger fill as outline, or `sprites`. No `filter`, no `shadowBlur`, no measuring of text by hand.
8. Nothing may overflow at 1280×720. Check with `?fonts=Arial Black`, the widest fallback.

## 6. The match screen

```js
this.partialUi = true;                       // the HUD repairs its own rectangles; the app does not wipe the canvas every frame
enter() { this.app.mode('match'); }          // menu keys become fighter keys; keys held right now stay silent until released
drawUi(g, alpha) { this.session.drawUi(g, alpha); }            // call app.invalidate() when something else was drawn over the HUD
action(a) { if (a.type === 'pause') this.pause(a.device); }
suspend(why, device) { this.pause(device); }                   // tab hidden, window left, gamepad unplugged
pause(device) { this.app.open('pause', { device, rows, onRestart, onQuit }, { wipe: false }); }   // rows: see screens/pause.js
leave() { this.app.mode('menu'); this.session.dispose(); }
```

`input.sample(deviceId)` must be called exactly once per simulation tick. The pause menu switches the mode back to `'match'` by itself when it closes.

## 7. Testing

`window.__clash.step(n)` runs exactly n ticks and draws; `?manual` starts with the clock stopped, `?screen=settings` starts on a screen.

```
node tools/shot.mjs "index.html?manual&screen=settings" --wait "window.ready" --eval "__clash.step(60)" --out x.png
```

`test/ui.test.mjs` shows how to drive screens without a browser.
