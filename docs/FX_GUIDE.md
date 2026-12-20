# Effects guide

How to give a move its effects. For everyone who composes signatures (`src/render/fx/sig/<char>.js`) or weapon moves. You do not need to know the engine.

**You get for free, without doing anything:** hit impacts by weapon and strength, weapon smears, dust, dodge, dash and jump effects, launch ribbons, charge glow, wall slams, KO blasts, items and
gadgets. Do not repeat those. Your job is what only *this* move does.

## 1. Two minutes to the first effect

1. In the clip, put an event where the effect starts. `t` is phase time (1 = first active tick):
   ```js
   events: [[1, 'fx', 'brannoc.bellows']]
   ```
2. In `src/render/fx/sig/brannoc.js`, describe it. The name starts with the character id:
   ```js
   export default {
     'brannoc.bellows': (fx, c) => {
       fx.element('fireColumn', c.at(40, 0, { colors: 'fire' }));
       fx.shake(9, 0, 1);
     },
   };
   ```
3. Look at it:
   ```
   node tools/fxsheet.mjs --fx brannoc.bellows --frames 9 --out x.png                      # the effect alone, next to a 129 wu figure
   node tools/fxsheet.mjs --move brannoc.hammer.nsig --dummy 70 --frames 12 --out x.png    # the real move: clip, trail, hits, cues and effects
   ```

A single element needs no composition at all. Give the event an object: `[1, 'fx', { name: 'fireColumn', x: 40, size: 1.2, colors: 'fire' }]`. `x` and `y` are offsets in front of and below the
fighter's feet. With `at` the effect starts at a rig point instead, for elements and compositions alike: `[1.2, 'fx', { name: 'chainSpark', at: 'weaponTip' }]` (names: `POINT_NAMES` in `src/anim/rig.js`).

## 2. The context `c`

| | |
|---|---|
| `c.at(dx, dy, more)` | **Use this for placement.** Options for a point `dx` in front of and `dy` below the cue point (up is negative), mirrored with the facing, owned by the fighter, in their accent colours. `more` adds or overrides options |
| `c.x c.y c.face c.id` | The cue point (the fighter's feet, or the rig point given with `at`), facing, fighter index |
| `c.accent` | The fighter's colour ramp for their current palette variant |
| `c.charge` | How long the move was charged, 0..1. Let it show: `size: 1 + 0.2 * c.charge`, a stronger shake, more splinters. Single elements started by a clip event grow by themselves |
| `c.f c.m c.view` | Fighter state, match, FighterView (may be `null` in menus). Read only |
| `c.args` | The object of the clip event, if it has one |

Everything is authored **facing right**: angle 0 is forward, -90 up.

## 3. Placement options, the same for every call

| Option | Meaning | Default |
|---|---|---|
| `size` | Scales the whole thing. 1 fits a standard fighter. (Only in `fx.burst` it is the length of one piece in wu) | 1 |
| `len` | Reach or height in wu at size 1, see the table below | per element |
| `angle` | Degrees. Only for elements that point somewhere | per element |
| `dur` | Life in ticks. The entrance always takes the same few ticks, `dur` moves the exit | per element |
| `colors` | Theme name, `'#RRGGBB'`, or a ramp `[core, light, mid, dark]` | accent via `c.at` |
| `delay` | Ticks before it starts. Build sequences with it | 0 |
| `follow` | Fighter index, or `{ id, point: 'weaponTip' }` to stick to a rig point | stays where it was put |
| `owner` | Fighter it belongs to: it **freezes in their hitstop** and is **cut short when they are hit**. `-1` for things that live on their own, like a flare in the sky | `c.id` via `c.at` |
| `layer` | `'behind'`, `'front'`, `'both'` | per element |

**Themes:** `fire ice thunder water ghost sun paper wind stone steam metal tar bramble bloom echo`, and the weapon materials `blade hammer lance fists bow scythe unarmed`.
Prefer `c.accent` (the default of `c.at`) for magic, so that the four palettes of your character really look different, and a theme for real things such as fire, water and stone.

## 4. The library

The red target marks the origin. Sizes are true to the 129 wu figure.

![Elements 1](fx/elements-1.png)
![Elements 2](fx/elements-2.png)
![Elements 3](fx/elements-3.png)

`Full` is the tick when the element has reached its size, `goes` the tick when it visibly starts to leave (measured, at the default `dur`). Put `full` on the first active ticks and `goes` at the end of the active phase.

| Element | Origin | `len` is | Full | Goes | Extra | Good for |
|---|---|---|---|---|---|---|
| `fireColumn` | on the ground | height | 4 | 24 | | Eruptions, anti-airs |
| `fireJet` | nozzle | reach | 3 | 12 | `angle` | Rockets, breath, muzzle flames |
| `steamJet` | vent | reach | 9 | 15 | `angle` | Quenching, exhaust, side cover |
| `groundCrack` | on the ground | reach per side | 7 | 30 | `both` (default true) | Anything that breaks the floor |
| `shockwave` | on the ground | travel | rolls | 12 | `both` (false) | A wall of force rolling away |
| `dustWave` | on the ground | travel | 10 | 17 | `both` (false) | Weight under slams and skids |
| `lightning` | root of the bolt | reach | 1 | 8 | `angle` | Strikes, links between two points |
| `lightningRing` | centre | | 3 | 14 | `squash` (0.42), 1 = circle | Crowns, halos, spins |
| `waterSpout` | on the ground | height | 5 | 29 | | Launchers |
| `wave` | on the ground, under the crest | swell behind it | 5 | 27 | use `follow` | Riding charges |
| `splash` | on the surface | height | 5 | 20 | | Landings, arrows into the floor |
| `anchor` | where it lands | drop height | lands at 7 | 32 | start it 7 ticks early | Heavy drops |
| `ghostBell` | where it lands | drop height | lands at 7 | 27 | start it 7 ticks early | Heavy drops |
| `ghostSpire` | on the ground | height | 5 | 22 | | Eruptions |
| `ghostThrust` | hand | reach | 3 | 10 | `angle` | Pokes, multi-hits with `delay` |
| `sunArc` | centre of the swing | radius | 4 | 14 | `angle` turns it | Rising and round slashes |
| `sunPillar` | on the ground | height | 4 | 23 | | Both-sides cover, place two |
| `lightShards` | where it bursts | reach | 6 | 12 | `angle` | Finishers of a swing |
| `paperSwirl` | centre | radius | 3 | 25 | `colors2` seals, `squash` | Spins, whirls |
| `windCone` | apex | reach | 6 | 13 | `angle` | Arrows, dashes, recoil |
| `speedCut` | **middle** of the cut | full length | 0 | 5 | `angle` | Dashes through a target |
| `chainSpark` | first link | reach | 5 | 10 | `angle` | Chain pulls and whip-cracks |
| `flare` | centre, in the air | radius | 0 | 12 | `owner: -1` | Bursts in the sky |

Try any element in another colour: `--fx sunArc:ghost,sunArc:#FF4FC2`. See them move: `npm start`, then open `dev/fx.html?play=1` (also `?play=sorrel.dash`).

Ground elements look for the platform under them and never leave its edges. On thin platforms cracks stay shallow.

## 5. Smaller bricks

```js
fx.burst(c.at(40, -60, { n: 8, shape: 'shard', angle: 0, spread: 70, speed: 12, size: 14, life: 18, gravity: 0, drag: 0.9, ink: 1.4, floor: true }));
fx.ring(c.at(0, -62, { r0: 20, r1: 120, width: 16, squash: 1, parts: 5, dur: 16, layer: 'behind' }));   // squash 0.22 lies on the floor
fx.shake(power, dx, dy)      // first swing in screen pixels: 4 light, 10 heavy. A signature rarely needs more than 9. KOs use 22
fx.punch(x, y, zoom, ticks)  // camera leans in. Leave it to hits and KOs unless the move is a true finisher
```
Shapes: `shard tri scrap puff spark drop petal glint sheet rock ember thorn streak`. `sheet` is a letter, `floor: true` lets things bounce on the ground, `ink` is the width of the edge.

## 6. Your own shape: `fx.add`

When the library has nothing that fits, draw it. `draw` runs every frame with the pen already placed at the origin, mirrored and scaled.

```js
import { outBack, span } from '../pen.js';

'sorrel.stamp': (fx, c) => {
  fx.add(c.at(70, -70, {
    life: 30, layer: 'front', colors: '#FF5A4E',
    draw(pen, e) {
      const press = 1.7 - 0.7 * outBack(span(e.t, 0, 4)), gone = span(e.t, 18, 30);
      pen.at(e.X, e.Y, -12, e.face, press, press);
      pen.begin(); pen.brokenRing(0, 0, 40, 9 * (1 - gone), 4, 20, e.seed, gone); pen.edge(2.2 * (1 - gone)); pen.fill(e.c[2]);
      pen.begin(); pen.slab(-27, -7, 27, 7, 3); pen.edge(2.2 * (1 - gone)); pen.fill(e.c[0]);
    },
  }));
},
```

- `e.t` ticks since the start (with fraction), `e.k` progress 0..1, `e.X e.Y` position, `e.face e.size e.len e.angle`, `e.seed`, `e.c` ramp `[core, light, mid, dark]`. Optional
  `start(e, fx)` and `update(e, fx)` run once and once per tick.
- `pen.at(x, y, deg, face, sx, sy)` sets a frame. `pen.begin()`, shapes, `pen.edge(width)`, `pen.fill(color)`: several shapes in one begin and fill are one draw call.
- Shapes: `shard fold thorn lens crescent brokenRing band burst crown glint puff disc bolt flame drop slab`, or free paths with `m l q via z`. They are documented in `src/render/fx/pen.js`.
- `span(t, a, b)` is progress inside a window. Easings: `outQuad outCubic outQuint inQuad inCubic smooth outBack bump`. `rnd(seed, i)` gives stable randomness.
- **Never use `ctx.stroke()`, `ctx.clip()`, gradients, shadows or filters.** A stroked curve costs the GPU 0.1 ms. `pen.edge()` is a cheap filled edge.
- **No arrays, objects or closures inside `draw` and `update`.** `[1, 0.6][i]` is garbage 60 times a second; put it into a constant above. A test finds it.
- Randomness from `fx.rand()` and `fx.range(lo, hi)`, never from the match generator.

## 7. Making it look like Clashborne

1. **The first frame is the poster.** The biggest, boldest shape comes at once, then it only gets thinner. If an effect grows politely, start it earlier.
2. **One idea per signature.** One hero element, one supporting gesture (ring, burst, dust), one kick of the camera. Three elements at the same time is the limit.
3. **Direction.** Every effect should point where the victim will fly. Use `angle`; avoid symmetrical bursts for directional moves.
4. **Big, medium, small.** One large shape, two or three medium ones, a handful of scraps. Equal sizes look like noise.
5. **Flat tones and ink.** No soft glows, no fading by transparency: shapes shrink, split and are cut away.
6. **What you see is what hits.** During the active ticks the hero element covers the hitbox, not more. Check it: `node tools/fxsheet.mjs --move sorrel.blade.ssig --hit` draws both.
7. **Leave the fighter visible.** Large bodies go `behind`, or beside the fighter, not over their face.
8. **Let the recovery breathe.** When the recovery starts, the effect is on its way out. A lingering effect lies about the danger.
9. **Anticipation is part of it.** A small cue in the startup (`fx.burst` inward, a `ring` from large to small) tells the opponent what is coming.

## 8. Worked examples

```js
// Bellows Burst: a column of fire overhead. Hero: the column. Support: a ring on the floor and stones that jump. More of everything when charged.
'brannoc.bellows': (fx, c) => {
  fx.element('fireColumn', c.at(40, 0, { colors: 'fire', size: 1 + 0.2 * c.charge }));
  fx.ring(c.at(40, -4, { r0: 30, r1: 160, width: 24, squash: 0.22, colors: 'fire', layer: 'behind' }));
  fx.burst(c.at(40, -10, { n: 7, shape: 'rock', angle: -90, spread: 130, speed: 13, size: 9, life: 34, gravity: 0.6, floor: true, ink: 1.3, colors: 'stone' }));
  fx.shake(7 + 3 * c.charge, 0, 1);
},
// Priority Dash: a cut straight through. The wind blows backwards from where she started, and letters are left in the air.
'sorrel.dash': (fx, c) => {
  fx.element('speedCut', c.at(95, -66, { len: 380 }));
  fx.element('windCone', c.at(-10, -62, { angle: 180, size: 0.75, delay: 1 }));
  fx.burst(c.at(120, -62, { n: 7, shape: 'sheet', angle: 180, spread: 70, speed: 17, size: 11, life: 36, gravity: 0.12, colors: 'paper', ink: 1.4 }));
},
// Procession: three ghostly thrusts. `delay` places the later ones on the second and third hit of the move.
'maelis.procession': (fx, c) => {
  for (let i = 0; i < 3; i++) fx.element('ghostThrust', c.at(30, -80 + i * 14, { angle: -8 + i * 8, delay: i * 5 }));
},
// Ramming Speed: the wave rides along with her until the move ends.
'oriane.ramming': (fx, c) => { fx.element('wave', c.at(10, 0, { follow: c.id, colors: 'water', dur: 30 })); },
```

## 9. Starting points for the 36 signatures

Suggestions, not orders. The hero comes first; keep what serves your animation and drop the rest.

| | Neutral | Side | Down |
|---|---|---|---|
| **Brannoc** hammer | Bellows Burst: `fireColumn` overhead | Anvil Express: `dustWave` under him, `fireJet` at angle 180 behind the hammer, `burst` of sparks on the upswing | Quench: two `steamJet`, the second with `face: -c.face`, small `groundCrack` |
| **Brannoc** fists | Rivet Rain: short `fireJet` at -90, three times with `delay` | Piston Line: `fireJet`, `ring` at the elbow | Tremor Clap: `groundCrack`, `dustWave` with `both` |
| **Sorrel** bow | Skyletter: `windCone` at -90, `burst` of `sheet` | Express Delivery: long `windCone`, thin `speedCut` | Return to Sender: the stamp of section 6, `burst` of `sheet` upward |
| **Sorrel** blade | Tail-Spin: `paperSwirl` with `squash: 1` | Priority Dash: `speedCut`, `windCone` backwards | Paper Cuts: low `paperSwirl`, two `speedCut` near the floor |
| **Maelis** scythe | Evensong: `sunArc` in accent colours, twice, the second turned by 180 | Toll the Hour: `chainSpark`, small `ghostBell` at its end | Grave Pendulum: `sunArc` in accent colours with `angle: 100` |
| **Maelis** lance | Steeple: `ghostSpire` | Procession: three `ghostThrust` | Last Rites: `ghostBell`, 7 ticks before the active phase |
| **Veyra** blade | Sundial: `sunArc` | Broken Oath: `lightShards` on the second step | Kneel: two `sunPillar`, the outer later than the inner |
| **Veyra** hammer | High Noon: `flare` with `colors: 'sun'`, owned by her | Verdict: `sunArc` following her, `lightShards` at the end of the turn | Gavel: `shockwave`, `groundCrack` with `both: false` |
| **Tavi** fists | Static Crown: `lightningRing` | Skipping Bolt: one `lightning` per step, from the last position to the new one | Grounded!: `shockwave` with `both` and `colors: 'thunder'` |
| **Tavi** scythe | Kite String: flat `lightningRing` above, `windCone` downward | Yo-Yo Storm: `lightningRing` with `squash: 1` following `weaponTip` | Jump Rope: `ring` with `squash: 0.25`, `chainSpark` |
| **Oriane** lance | Breach: `waterSpout` | Ramming Speed: `wave` with `follow` | Drop Anchor: `anchor`, 7 ticks before the active phase |
| **Oriane** bow | Flare: `flare` where the arrow bursts | Broadside: `burst` of `drop`, `ring` at the bow | Depth Charge: two `splash`, the outer one later |

An element that must land on the first active tick starts earlier: put its event into the startup (`[0.6, 'fx', ...]`), or use the preview to find the right moment.

## 10. Budget

Cost follows the number of vertices: 0.002 to 0.003 ms each on the reference machine, GPU included. All effects together may use 2500 per frame, and the engine enforces it: when it is crowded, particles thin
out and new effects lose their ink edges. Keep one signature below **900 at its peak**; the sheet prints the number next to the name and turns it red. The heaviest elements (`waterSpout`, `anchor`, `splash`,
`flare`, `fireColumn`) need about 700 alone, so give them light company. `node --test test/fx.test.mjs` runs every composition and fails on broken numbers, effects that never end, and objects created while drawing.

## 11. Checklist

- [ ] The first frame would work as a still picture
- [ ] Looks right facing left as well (`c.at` and `angle` do it for you; raw `x + 40` does not)
- [ ] Reads on the bright and on the dark stage: `--bg day`, `--bg night`
- [ ] All four palettes look intended
- [ ] Looked at with `--move`, with a dummy in range, and improved at least twice
- [ ] Ends by itself, and looks fine when the move is interrupted
