# Skin Guide

How to draw a character for Clashborne. A skin is one file, `src/render/skins/<id>.js`. It describes what hangs on which bone; the engine draws it in every pose, outlines it, shades it, turns it
around, swings its hair and makes it flash when it is hit.

Contents: 1 Start · 2 How a figure is built · 3 Bones · 4 The skin file · 5 Colours · 6 Baked parts and the Brush · 7 Soft forms · 8 Chains · 9 Faces, eyes, hands · 10 Draw order ·
11 Weapons · 12 A complete character · 13 Checklist · 14 Common mistakes

## 1. Start

Copy the structure of `src/render/skins/mannequin.js`, change one thing, look:

```
node tools/sheet.mjs --char <id> --looks --out x.png                         all palettes, faces, hands, states
node tools/sheet.mjs --char <id> --clips idle,run,@jump,@turn --out x.png    in motion
node tools/sheet.mjs --char <id> --clips idle --frames 3 --scale 4 --out x.png    close up
```

A character that has no skin yet wears the mannequin. Mistakes such as a missing colour or an unknown bone are reported by name.

Proportions are not part of the skin. They live in `src/anim/clips/<id>.js` as `export const body = { scale, leg, torso, arm, shoulder, hip, head, neck, foot, hand }`, because the animation needs them
too. Decide them first. Then draw everything in wu at its **final size for `scale` 1**: the engine multiplies by `scale` only. `head: 1.2` moves the centre of the skull up, but you draw the bigger head.

## 2. How a figure is built

| | Drawn | Good for |
|---|---|---|
| **Baked parts** | Once, by a function, into an image that is then stamped on a bone | Head, face, hands, armour, buckles, props: anything rigid with detail |
| **Soft forms** | Every frame, as curves between bones | Limbs, trunk, boots, hair, cloth: anything that bends |

Both are collected in **groups**. A group first draws the ink contour of all its members and then their colours. So a sleeve, a forearm and a fist in one group read as one arm with **one continuous 3 wu
outline**, and the arm separates cleanly from the body behind it. You never draw an outer outline yourself.

The shading recipe is built in: flat colour, one hard shadow, soft volume, cool rim light on the far edge, crisp highlights. Light comes from the **upper left of the screen**, whichever way the fighter
looks: parts are baked for both facings, soft forms are lit live and their shadows wander when a limb turns.

## 3. Bones

You draw the fighter facing right. +x is forward, +y is **down**.

```
                  head   centre of the skull, upright frame
                   |
                  neck   top of the chest
        armN ------+------ armF      shoulders. Limb bones: +x runs along the limb, toward the hand or foot
        foreN      |      foreF      elbows
        wristN   chest    wristF     chest = top of the lower back, upright frame
        handN      |      handF      middle of the hand, +x along the fingers
                  hips               centre of the pelvis, upright frame (`spine`: same place, angle of the lower back)
            thighN   thighF          hip joints
            shinN    shinF           knees
            footN    footF           ankle, upright frame: the sole is at y = 6, heel at x = -6.5, ball at 10.5, toe at 15.5
            toeN     toeF            ball of the foot: the sole is at y = 2.7. Stays flat while the heel lifts
            weapon                   main grip, +x along the weapon
```

Upright frames (head, neck, chest, hips, feet) are only tilted by the lean, so you draw them as they look on a standing figure. On the standard body the skull has a radius of about 17.

## 4. The skin file

```js
export default {
  palettes: [ {...}, {...}, {...}, {...} ],     // colour names -> '#RRGGBB', four variants, same names in each
  chains:   { ears: {...}, scarf: {...} },      // section 8
  parts:    { head: {...}, face: {...}, hand: {...} },   // section 6
  groups:   [ { id: 'armF', items: [...] }, ... ],       // sections 7 and 10
  order:    [ 'back', 'weaponBack', ... ],      // optional, section 10
  weapons:  { blade: g => {...} },              // optional, section 11
};
```

## 5. Colours

Name colours by role (`skin cloth trim metal`), not by hue. Use the names everywhere; a literal `'#FFB938'` is allowed for things that glow.

- The engine mixes in the key light of the stage, and paints everything on the far side darker and cooler. Do not do this yourself.
- Shadows turn toward indigo, lights toward cream. The helpers `shade(c, t)` and `tint(c, t)` do that. Never use black or pure white.
- Fighters own the strongest contrast on screen. Give every palette one dark, one light and one saturated accent. Check that head, hands and weapon separate from the torso in all four.
- A nested object `weapon: { metal, dark, accent, glow }` in a palette colours the fighter's weapons. Use `weapon: { blade: {...}, bow: {...} }` for different ones.

## 6. Baked parts and the Brush

```js
parts: {
  head:  { bone: 'head', draw: (g) => {...} },
  hand:  { variants: 'hand', draw: (g, shape, { far }) => {...} },
  plate: { bone: 'armN', swing: 0.4, y: 2, draw: (g) => {...} },
}
```

and in a group: `part('plate')`, or with options that override the definition: `part('hand', { bone: 'handN', side: 'N' })`.

| Option | |
|---|---|
| `bone` | Where it rides. `'~ears:1'` = segment 1 of the chain `ears`, +x along the chain: baked ears, satchels and lanterns that swing. |
| `side: 'F'` | Uses the far colours. Give it to everything on the far limbs. |
| `x y rot scale` | Placement in the frame of the bone. |
| `swing` | For parts on limb bones that you draw **as if the limb hung straight down**: the share of the limb's swing they follow. A pauldron with 0.4 tilts a little when the arm goes up. |
| `turn` | Slides along x by this many wu when the head turns (`headTurn`). 4 for a face. |
| `wrap: { r, az }` | Sits on the round of the trunk: radius, and azimuth (0 = front edge, 90 = facing the viewer, 180 = back). It slides and narrows when the body twists, and vanishes behind it. For emblems, buckles, pouches. |
| `variants` | `'hand'` (grip fist open relaxed point), `'face'` (section 9), or a function of the frame that returns a name; then also give `list`, all possible names. |
| `alpha` | 0..1, or a function: `f => 0.5 + 0.3 * f.breath`. |
| `light: true` | Adds light instead of paint: fire, runes, eyes in the dark. |
| `inkless: true` | No outer contour, for things that lie inside another shape. |
| `when` | `f => f.weapon === 'unarmed'`: draw it only then. |

Functions receive the frame `f`: `tick breath charge damage glow weapon gadget face handN handF`, and the rig in `f.rig`.

### The Brush `g`

| Call | |
|---|---|
| `g.form(shape, color, options)` | **The one you use most.** Fills a shape with the whole shading recipe. `cel` width of the hard shadow in wu (default a fifth of the size, 0 = none) · `volume` 0..1 soft gradient · `rim` width of the rim light · `line` ink line around the shape, 1.4 to 1.6 to separate it from the form below · `shadow` other shadow colour · `inside: g => {...}` extra drawing clipped to the shape |
| `g.flat(shape, color, alpha)` | No shading: patterns, eyes, mouths. |
| `g.line(points, width, { ends, color, a })` | Inner ink line, thick in the middle and thin at the ends. Folds, seams, knuckles. `ends: [1, 1]` keeps it even. |
| `g.shine(points, width)` | Crisp highlight, like a brush mark. One or two per form, toward the upper left. |
| `g.within(shape, g => {...})` | Clip to a shape. |
| `g.at(x, y, degrees, g => {...}, scale)` | Draw in a moved and turned frame. |
| `g.P.name` `g.ink` `g.paper` `g.ctx` | Palette colour as hex, ink, cream, and the raw canvas context. |

Shapes come from `../fighter/shapes.js`:

| Shape | |
|---|---|
| `smooth(points)` | Smooth closed curve **through** the points. `[x, y, 1]` is a sharp corner. The workhorse: 6 to 12 points make a good form. |
| `poly(points)` | Straight edges. |
| `ellipse(x, y, rx, ry, degrees)` | |
| `taper(x0, y0, r0, x1, y1, r1, bulge)` | Rounded limb-like form. |
| `stroke(points, width, ends)` | Brush stroke as a shape. |
| `svg('M0 0 L...', [x0, y0, x1, y1])` | Any path, with its box. |

Colour helpers from `../fighter/color.js`: `shade tint mix vivid alpha`.

Style: straight against curve on every form, no parallel edges, details in clusters with empty space between them. A part is seen at 60 to 150 pixels: draw one clear idea, not ten.

## 7. Soft forms

All of them take `color`, `far: true` (limbs know it from their side), `line` (inner contour, 1.4 to 1.6), `cel` (share of the width that lies in shadow, about 0.4), `rim` (wu, 0 = none), `shadow` (other colour)
and `glow: true` (flat and bright). Widths `w` are lists of `[position, width]` or `[position, front, back]`; the curve between them is smooth.

### limb(kind, side, layers)

`limb('arm', 'N', [...])`, `limb('leg', 'F', [...])`. A tube from shoulder to wrist or hip to ankle. Position u: 0 = shoulder, 0.5 = elbow, 1 = wrist. Layers are painted over each other: skin first, then sleeve, then
bracer.

```js
limb('arm', 'N', [
  { color: 'skin',  w: [[0, 7], [0.25, 6, 6.6], [0.5, 5, 5.6], [0.66, 5.6], [1, 4.2]] },        // [u, front, back]
  { color: 'cloth', u: [0, 0.34], w: [[0, 8.4], [0.34, 8.6]], cap: ['round', 'flat'], line: 1.5, shine: [0.05, 0.26, 2.2] },
  { color: 'wrap',  u: [0.62, 1], w: [[0.62, 6.3], [1, 5]], cap: ['flat', 'flat'], line: 1.4, marks: [{ u: 0.72 }, { u: 0.86, sag: -1.4 }] },
])
```

`u` the stretch this layer covers · `cap` how it starts and ends: `round` or `flat` (a cut cuff) · `shine: [from, to, width]` a highlight that follows the light · `marks` lines across the limb: `{ u, width, color, sag }`.

### trunk(layers)

A stack of oval cross-sections from the pelvis (u 0) to the neck (u 1), below the pelvis negative. Each is `[u, front, back, side]`: depth toward the front, depth toward the back, and **half width seen from the
front**. When the body twists, the silhouette widens from the depth to the width, and everything painted on it slides around. That is what makes `twist` work, so give honest numbers: a chest is about 13 deep and 15 wide.

```js
trunk([
  { color: 'cloth', w: [[-0.24, 12, 12, 15.6], [0.24, 9, 8.6, 11.8], [0.6, 12.8, 10.4, 15.4], [1, 7, 7.6, 9.4]], cap: ['flat', 'round'],
    panels: [{ az: [-16, 46], u: [0.6, 1], color: 'shirt', line: 1.4 }],     // open collar: a field between two azimuths
    seams:  [{ az: 74, u: [-0.24, 0.04], width: 1.4 }] },                    // a line down one side
  { color: 'belt', u: [0.02, 0.2], w: [[0.02, 11, 11, 14.2], [0.2, 10, 9.8, 13]], cap: ['flat', 'flat'], line: 1.5 },
])
```
`cap` is [lower end, upper end]. Azimuth 0 is the front edge, 90 faces the viewer, 180 is the back. At rest the chest is turned about 25 degrees toward the viewer.

### strand(chain, options)

A tube along a chain: locks, ribbons, tails. `w` runs from root (0) to tip (1). `cap: ['round', 'notch']`; the tip can be `round flat point` or `notch` (swallow-tail). `layers: [{ u: [0.7, 1], color: 'tip' }]` paint
over a stretch, for dark ear tips. `marks: [{ u: 0.5, color: 'gold', width: 3 }]` are rings on a braid.

### cloth([chains], options)

A sheet between two to four chains with the same number of segments: capes, coat tails, aprons, skirts. Squeezed panels turn dark and draw the folds; where the cloth turns over it shows the `lining`. What you see at rest
is the outer side; `inside: true` swaps that, for a cloak that hangs behind the legs. `foldWidth` is the width of the lines along the inner chains.

### blob({ points, ... })

A closed curve whose points hang on any bones: boots that bend at the toes, necks, odd shapes.

```js
blob({ color: 'boot', far: true, depth: 10, points: [
  { at: 'footF', x: -5.6, y: -9 }, { at: 'footF', x: 6, y: -8.6 }, { at: 'toeF', x: 7, y: -1.4 }, { at: 'toeF', x: 0, y: 2.6 }, { at: 'footF', x: -6.6, y: 6, sharp: 1 },
  { at: 'footF', x: -8, y: 0, to: 'shinF', tx: 24, ty: 3, k: 0.3 } ] })      // 30 percent of the way toward another bone
```
`depth` is the thickness for the shadow. A point on a chain: `{ at: '~scarf', x: 2, y: 0 }` (x = number of the chain point).

## 8. Chains

```js
chains: { scarf: { bone: 'neck', x: -5, y: 3, n: 6, len: 7, angle: 165, stiff: 0.05, gravity: 0.4, drag: 0.12 } }
```

| | |
|---|---|
| `bone x y` | Root. `yaw: 9` slides it sideways with the twist of the body (distance from the spine, positive = near side): use it for everything that hangs from shoulders or belt. |
| `n len` | Number and length (wu) of the segments. 4 to 7 segments are enough. |
| `angle curl` | Rest direction in the frame of the bone (180 = backward) and degrees added per segment. |
| `stiff` `stiffTip` | Pull toward the rest shape. The character of the material. |
| `gravity` `drag` `wind` | Weight, air resistance, how much wind and flutter move it. |

| Material | stiff | gravity | drag |
|---|---|---|---|
| Ribbon, scarf | 0.03 to 0.06 | 0.35 | 0.1 |
| Cape, coat tails | 0.05 | 0.5 | 0.12 |
| Heavy hair, braid | 0.06 to 0.1 | 0.55 | 0.14 |
| Brush tail | 0.12 to 0.2 | 0.2 | 0.16 |
| Big ears | 0.35 to 0.5 | 0.1 | 0.2 |
| Lantern, satchel | 0.03 | 0.6 | 0.06 |

Check chains in motion, not in idle: `--clips run,@jump,@turn,@tumble`.

## 9. Faces, eyes, hands

**Face.** A separate part with `variants: 'face', inkless: true, turn: 4`, drawn around the same centre as the head. `draw(g, mood, { blink })` is called for `neutral effort hurt ko happy`, and for `neutral` and `effort` again with
`blink: true`: draw closed lids then. Draw the eyes without pupils. Features sit right of the centre, because the figure looks to the right at a three-quarter angle: near eye around x = 4, far eye around x = 12 and
narrower, mouth around x = 7.

**Pupils** are live, so that the eyes follow the opponent:

```js
eyes({ turn: 4, list: [{ x: 4.7, y: 0.9, r: 2.2, reach: 1.1 }, { x: 12.1, y: 0.7, r: 2, w: 0.7, reach: 0.9 }] })
```
`reach` is how far they may wander, `w` makes one narrower. `faces: [...]` lists the moods that show them (default neutral and effort). For glowing eyes leave `eyes` out and use a part with `light: true`.

**Hands.** One part with `variants: 'hand'`, used twice. Origin in the middle of the palm, +x along the fingers, the thumb side up (-y). The shape `grip` is different: its +x runs **along the handle** it holds, the fingers close on
the +y side. `{ far }` tells you whether to draw the far hand, whose fingers face the viewer. Big hands act better than small ones: 14 to 18 wu. With Twin Fists the gauntlets replace the hands.

## 10. Draw order

Groups are drawn back to front in `order`. The default:

`back` · **`weaponBack`** · **`belt`** · `armF` · `legF` · `legN` · `body` · **`armFront`** · `head` · **`weapon`** · `armN` · `front`

Bold names are hooks, not groups: the weapon goes to `weapon`, or to `weaponBack` while `wZ` is below 0. `armF` moves to `armFront` when both hands are on a weapon and the chest is open. A carried gadget hangs at `belt` when both
hands are busy. Groups that you do not have are skipped. If you add groups (`apron`, `lamp`, `hat`), write your own `order` with all of them and all hooks.

Put the pelvis (a short `trunk` in the colour of the trousers) into the group `legN`, before the leg: then the near leg grows out of the hips without a seam.

## 11. Weapons

Without `weapons` the fighter uses the default art in his palette colours. To design your own, draw the part in weapon space: grip at the origin, +x along the weapon, and keep the size (`WEAPON_GEO` in `src/sim/constants.js`),
because the hitboxes do not change.

`weapons: { blade: g => {...}, hammer, lance, gauntlet, bow, scytheHandle, scytheHead }`, with a normal Brush `g`. The colours `metal dark accent glow` are available too. The ink contour is added for you. The bow string and the chain are drawn
live.

## 12. A complete character

Pip, a lamplighter: hood with a floppy tip, short cape with a golden lining, and a lantern that swings from the belt and glows. This file is complete and works as it is.

```js
// src/render/skins/pip.js
import { blob, cloth, eyes, limb, part, strand, trunk } from '../fighter/skin.js';
import { ellipse, smooth } from '../fighter/shapes.js';

const head = g => {
  g.form(smooth([[-13, -4], [-10, -14], [1, -17], [12, -12], [15, -2], [13, 8], [5, 14], [-5, 13], [-12, 6]]), 'skin');
  // A pointed hood that leaves the face open. The 1 makes a point sharp.
  g.form(smooth([[16, -9, 1], [8, -20], [-8, -22], [-26, -34, 1], [-19, -12], [-18, 6], [-8, 17, 1], [-7, 4], [-2, -7], [7, -11]]), 'hood', { line: 1.5 });
  g.line([[-14, -20], [-11, -8], [-12, 5]], 1.5);
  g.shine([[-6, -18.5], [1, -18.8], [7, -16.5]], 2.2);
};

const face = (g, mood, { blink }) => {
  const shut = blink || mood === 'hurt' || mood === 'happy';
  for (const x of [3.5, 10.5]) {
    if (mood === 'ko') { g.line([[x - 2, -1], [x + 2, 3]], 1.8, { a: 1 }); g.line([[x + 2, -1], [x - 2, 3]], 1.8, { a: 1 }); }
    else if (shut) g.line([[x - 2.6, mood === 'happy' ? 2 : 0], [x, mood === 'happy' ? -1 : 2], [x + 2.6, mood === 'happy' ? 2 : 0]], 1.9, { a: 1 });
    else { g.flat(ellipse(x, 1, 2.9, 3.8), g.ink); g.flat(ellipse(x, 1.2, 2.2, 3), '#FFFAEC'); }
  }
  if (mood === 'effort') { g.line([[0, -5], [6, -2.6]], 2.2, { a: 1 }); g.line([[8.6, -2.6], [14, -5]], 2.2, { a: 1 }); }
  g.line(mood === 'hurt' || mood === 'ko' ? [[4, 9], [7, 7], [10, 9]] : [[4, 7.4], [7, 9], [10, 7.4]], 1.7, { a: 1 });
};

const hand = (g, shape) => {
  const open = shape === 'open' || shape === 'relaxed';
  g.form(smooth(open ? [[-6, -5], [4, -7], [12, -3], [11, 3], [2, 7], [-6, 5]] : [[-6, -6], [4, -7], [8, 0], [5, 7], [-5, 6]]), 'glove');
  if (shape === 'point') g.form(smooth([[4, -6], [14, -5], [14, -1], [4, 0]]), 'glove', { line: 1.3 });
  if (!open) for (const d of [-2.4, 1, 4]) g.line(shape === 'grip' ? [[d, 2], [d, 6.6]] : [[3.6, d], [7.4, d]], 1.3);
};

const boot = s => blob({ color: 'boot', far: s === 'F', depth: 9, points: [
  { at: `foot${s}`, x: -5, y: -8 }, { at: `foot${s}`, x: 5, y: -8 }, { at: `toe${s}`, x: 3, y: -4 }, { at: `toe${s}`, x: 8, y: 0 }, { at: `toe${s}`, x: 6, y: 3 }, { at: `foot${s}`, x: 0, y: 6 }, { at: `foot${s}`, x: -8, y: 6 }, { at: `foot${s}`, x: -8, y: 0 }] });
const leg = s => limb('leg', s, [{ color: 'cloth', w: [[0, 8.5, 9.5], [0.45, 6.5, 6], [0.7, 6.5, 7.5], [1, 4.4, 4.4]] }]);
const arm = s => limb('arm', s, [
  { color: 'skin', w: [[0, 5.5], [0.5, 4.5], [1, 3.8]] },
  { color: 'cloth', u: [0, 0.72], w: [[0, 7.5], [0.5, 7], [0.72, 9]], cap: ['round', 'flat'], line: 1.5, shine: [0.08, 0.36] }]);

export default {
  palettes: [
    { skin: '#E9A679', hood: '#C8453B', cloth: '#35406E', glove: '#E8D3A6', boot: '#6E3B34', brass: '#E9A63C', flame: '#FFD75A' },
    { skin: '#8F5E4A', hood: '#2F8F83', cloth: '#4A3A63', glove: '#D9C6E8', boot: '#33304F', brass: '#C9CFE2', flame: '#7FE9FF' },
  ],
  chains: {
    capeA: { bone: 'chest', x: 4, y: -19, yaw: 9, n: 5, len: 11, angle: 108, stiff: 0.05, gravity: 0.5 },
    capeB: { bone: 'chest', x: -4, y: -20, yaw: -2, n: 5, len: 12, angle: 122, stiff: 0.05, gravity: 0.46 },
    capeC: { bone: 'chest', x: -8, y: -18, yaw: -9, n: 5, len: 11, angle: 136, stiff: 0.05, gravity: 0.44 },
    tip: { bone: 'head', x: -24, y: -32, n: 4, len: 5.5, angle: 160, curl: -14, stiff: 0.14, gravity: 0.3 },
    lamp: { bone: 'hips', x: 8, y: -2, yaw: 6, n: 2, len: 7, angle: 84, stiff: 0.03, gravity: 0.6, drag: 0.06 },
  },
  parts: {
    head: { bone: 'head', draw: head },
    face: { bone: 'head', variants: 'face', inkless: true, turn: 4, draw: face },
    hand: { variants: 'hand', draw: hand },
    lantern: { bone: '~lamp:1', x: 9, draw: g => { g.form(smooth([[-6, -3], [-3, -6.5], [6, -6.5], [8, 0], [6, 6.5], [-3, 6.5], [-6, 3]]), 'brass', { cel: 3 }); g.flat(ellipse(1.6, 0, 3.6, 4.4), g.ink); g.flat(ellipse(1.6, 0, 2.6, 3.4), 'flame'); } },
    glow: { bone: '~lamp:1', x: 10, light: true, alpha: f => 0.4 + 0.12 * Math.sin(f.tick * 0.21) * Math.sin(f.tick * 0.13), draw: g => { for (const [r, a] of [[20, 0.18], [13, 0.3], [7, 0.5]]) g.flat(ellipse(0, 0, r), 'flame', a); } },
  },
  groups: [
    { id: 'back', items: [cloth(['capeA', 'capeB', 'capeC'], { color: 'hood', lining: 'brass' })] },
    { id: 'armF', items: [arm('F'), part('hand', { bone: 'handF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), boot('F')] },
    { id: 'legN', items: [leg('N'), boot('N')] },
    { id: 'body', items: [trunk([
      { color: 'cloth', w: [[-0.2, 10, 10, 13], [0.1, 9.5, 9.5, 12], [0.6, 11, 9.5, 13], [1, 6, 7, 8]], cap: ['flat', 'round'], panels: [{ az: [-20, 30], u: [0.1, 1], color: 'glove', line: 1.4 }] },
      { color: 'brass', u: [0.02, 0.14], w: [[0.02, 10.4, 10.4, 13], [0.14, 10, 10, 12.6]], cap: ['flat', 'flat'], line: 1.4 }])] },
    { id: 'lamp', items: [part('lantern'), part('glow')] },
    { id: 'head', items: [strand('tip', { color: 'hood', w: [[0, 5], [0.6, 3.4], [1, 1.6]], cap: ['round', 'point'] }), part('head'), part('face'), eyes({ turn: 4, list: [{ x: 3.9, y: 1.4, r: 1.7, reach: 0.8 }, { x: 10.9, y: 1.4, r: 1.7, reach: 0.8 }] })] },
    { id: 'armN', items: [arm('N'), part('hand', { bone: 'handN', side: 'N' })] },
  ],
  order: ['back', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'lamp', 'armFront', 'head', 'weapon', 'armN'],
};
```

What to notice: the hood tip is a strand that grows out of a sharp point of the baked head and lies in the same group, so there is no seam. The lantern rides on a chain segment (`'~lamp:1'`), the glow on the same one. The two eyes are
drawn by the same three lines. The far arm, leg and boot come from the same functions as the near ones.

## 13. Checklist

1. **Silhouette**: recognisable in black, also from behind a weapon? (`--looks`, afterimage)
2. One dominant shape. Big head, hands and feet. No two parallel edges.
3. `twist` -1 and 1 in `--looks`: does the chest turn, do emblem and collar slide?
4. Idle, run, jump, turn, tumble: do joints bend without gaps? Does cloth stay outside the body?
5. All five faces readable at the size of a match (`--scale 1`)? The eyes are the first thing people see.
6. Both facings: light from the upper left in each.
7. Four palettes: different at a glance, skin separates from cloth, team ring visible.
8. The near arm stands out from the torso (value or hue), the legs from each other.
9. All weapons of the character in hand: does anything cover the grip?

## 14. Common mistakes

- **An outline drawn by hand** around a part. The engine adds it; yours makes it twice as thick.
- **Too much detail.** Three clear forms beat twelve lines that turn to noise at match size.
- **Forgetting `side: 'F'`**: the far hand glows in front of a dark arm.
- **A trunk with equal depth and width.** Then the twist cannot be seen.
- **Gaps at joints**: let soft layers overlap the baked parts by 2 to 3 wu (`u` up to 1.02), and put them into the same group.
- **Chains from shoulders or belt without `yaw`**: the cape slides off when the body twists.
- **Too stiff or too long chains**: hair that stands still looks like wood, a scarf of 12 segments ties knots. Test with `@turn` and `@tumble`.
- **Faces in the middle of the head.** He looks to the right.

Performance is handled for you: baked parts cost memory (a whole character about 1.5 MB), soft forms cost time. Up to about 30 soft layers per character are fine.
