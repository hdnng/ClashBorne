# Character Guide

How Sorrel was built, for whoever builds the next character. Read `ANIMATION_GUIDE`, `SKIN_GUIDE` and `FX_GUIDE` first; this page says in which order to use them, what they do not tell you, and where
the time goes. Reference files: `src/render/skins/sorrel.js`, `src/anim/clips/sorrel.js`, `src/data/moves/sig-sorrel.js`, `src/render/fx/sig/sorrel.js`. Copy the methods, not the character.

Contents: 1 Order of work · 2 Design before code · 3 Proportions and style · 4 Head and face · 5 Body · 6 Cloth that acts · 7 Weapons and props · 8 Personal clips · 9 Signatures · 10 Pitfalls · 11 Checklist

## 1. Order of work

| Step | Until | Share of the time |
|---|---|---|
| 1. Head alone: skull, hair, eyes, neutral face | you like him at 400 px | 15 % |
| 2. Whole figure in idle and run, palette 0 | the black shape at 60 px says who it is | 15 % |
| 3. Five faces, hands, chains that act, three more palettes, both weapons | `--looks` has no weak cell | 15 % |
| 4. Stance, idle, run | 3 passes each | 15 % |
| 5. The shared clips on your body: look at all of them, override what looks wrong | `@jump @turn @stop @double @wall @tumble @dodge` are clean | 10 % |
| 6. airJump, dash, taunt, victory, defeat, intro, respawn, each with all three loadouts | 2 passes each | 10 % |
| 7. Signatures: numbers, clip, effect, KO table | 3 passes each | 20 % |

Render, open the picture, write down what is wrong, fix, render again. A pass takes a minute, so never argue with yourself about a pose: look at it. Judge faces at `--scale 4`, poses at the default scale,
silhouettes in `dev/match.html` on a real stage.

## 2. Design before code

Write one line each before you draw anything:

- **One dominant shape** and where it appears three times. Sorrel: darts and crescents, in ears, feather tips, sabre.
- **One thing that is too big.** Her ears are longer than her head, her scarf is longer than she is. Timid exaggeration disappears at match size.
- **Big, medium, small.** One large calm area per figure (her head), details in two or three clusters (satchel, boots). Everything else stays empty.
- **The emblem of the interface** (`src/ui/crests.js`) comes back on the body: letter, ears and wax seal became her satchel, her flap and the guard of her blade.
- **What the silhouette does in every state**, not only in idle. Cloth, hair or a tail should say how fast he is; posture should say how he feels.

Values matter more than hues. The near sleeve must separate from the chest (her cream cuffs do that), the legs from each other, the head from everything. Do the squint test on `sunspire` and `observatory`.

Four palettes are four moods with a story ("lamps out, collar up"), not four hues. Change which part is light and which is dark. Keep the accent colours of `src/render/fx/palette.js`, because the effects use them.

## 3. Proportions and style

`body` and `style` in the clip file come first, because skin and clips depend on them.

| Factor | What it really does |
|---|---|
| `scale` | Everything. The hurtbox stays 125 wu high and 50 wide: keep crown and shoulders near it. Ears, horns and hats may stick out |
| `leg` | Also scales hips, steps and hops. Above 1.05 he looks fast, below 0.9 heavy |
| `head` | Moves the centre up; you draw the size. Above 1.15 the head **hides arms that go up or across**. Then reach to the side of the face, not behind it |
| `arm` | Below 0.95 two hands on a long weapon get tight, check `wO: 1` poses |
| `shoulder` `hip` | What `twist` shows. Slim bodies need more twist in the keys, not less |

`style` colours the shared walk: Sorrel has `bounce 1.25, lift 1.2`. It also multiplies your own run. For a heavy character go the other way: `lift 0.7, bounce 0.8, lean 1.2, width 1.2`.

## 4. Head and face

Everything sits around the centre of the skull, in this order, all in one group:

```js
ear('earF'), ear('earN'),            // or whatever grows out behind the skull
part('head'),                        // skull: form with `inside` for the face pattern, then nose and muzzle
part('hair'),                        // whatever lies over the forehead
part('face'),                        // below the pupils: eye whites, mouth, blush
eyes({ color: 'iris', r: 6 }), eyes({ color: 'iris2', r: 3.6 }), eyes({ r: 3.4 }),   // dark iris, light lower half, pupil with a shine
part('lids'),                        // above the pupils: lids, lashes, brows
```

- **The lid goes over the pupil.** That is the difference between a doll and a person. A second face part with `variants: 'face'` after the eyes does it. For the angry face cover the cut-off part of the iris with a
  patch of skin colour first.
- Fill lids and lashes as shapes with sharp points (`smooth` with a `1`), lines only for small things.
- **Asymmetry is attitude**: one brow higher, the smirk on one side, one fang.
- Keep the forehead free where the brows move. Hair over the brows kills half of the acting.
- Draw `effort` right after `neutral`: it is on screen for half of the match. `hurt` and `ko` need no pupils; a tear or a tongue reads further than any detail in the eyes.
- `form(..., { rim: 0 })` for hair and for everything inside another shape. The blue rim belongs to the outside.
- Far eye 60 % as wide as the near one, and it nearly touches the edge of the face.

## 5. Body

- Let the costume do the separating: a light cuff, collar or hem between two dark parts.
- **The far side.** The engine darkens it, but dark leather stays as dark as before. Give it its own colour: `bootF: shade(p.boot, 0.42)`, and use it in the far boot, glove and hand (`draw(g, shape, { far })`).
- Boots in one piece from the calf to the toes: `blob` points on `shin`, `foot` and `toe`. A shaft plus a shoe shows a seam in every crouch.
- Fingerless gloves, rings, claws: draw `grip` and `open` first. They are what you see in a fight.
- Use `point` for the gesture your character needs (her two fingers).
- **Budget.** The figure has to stay near 130 filled curves per frame (the mannequin has 95, each layer costs 4 to 5). Layers that lie inside the first one need no outer contour: see `inner()` in her skin. Small parts get `rim: 0`.

## 6. Cloth that acts

Chains know physics, not feelings. An item without a picture can change their rest shape before every step, see `Acting` in her skin. It hooks itself in front of `chain.update`, so it runs once per tick, also in sheets:

```js
const c = f.chain('tail').chain, step = c.update;
c.update = (rx, ry, angle, face, scale, wind, tick) => { change(c.spec, tick, rx - c.x[0], ry - c.y[0]); step.call(c, rx, ry, angle, face, scale, wind, tick); correct(c, face, scale); };
```

What it is good for:

- **Mood** (from `f.face`): ears back for an attack, flat when hurt, limp when knocked out; hair that stands up, a beard that glows, ribbons that droop.
- **Speed** (from the movement of the root): `flow` 0..1 rises fast (0.3 per tick) and falls slowly (0.12). At rest: more `gravity` (0.85), more `drag` (0.2), hanging `angle`. Streaming: gravity 0.13, drag 0.1. While he brakes, add
  gravity and drag, or the cloth overtakes him. Streaming cloth must always mean speed, and it has to settle within a second.
- **Manners** for everything longer than 60 wu: stay behind the back, never bend more than 60 degrees between two segments (or long cloth folds into a knot), do not go through the floor. Where the floor is, tell two chains of one
  segment under the toes (`soleN`, `soleF`): it is where the lower sole has kept its height for a moment. `f` is only filled when he is drawn, chains are updated in every tick: do everything that must not fail in the hook.

Write the `chains` so that they look right even before the hook runs: that is the resting state. Stiff things (ears, horns, plumes): `stiff 0.6, stiffTip 0.38, drag 0.3`. Below 0.45 they wobble like jelly.

## 7. Weapons and props

- Design weapons large on paper, then check them in the hand in idle, run and at the hold of a strike. The guard must still show beside the fist.
- Draw the resonance crack with the outline of the default art, or the charge glow will sit beside it.
- **Props in gestures** (a letter, a sausage, a spyglass, a sea chest): a part with `when`. Poses have no channel for it, so the clips set the stretch of the weapon to a value nobody can see (`wS: 1.002`) and the skin compares
  it. See `PROPS` and `prop()`. Switch it with the ease `hold`. Props on the ground hang on a foot that does not move.
- The string hand of a bow: `bN -0.3` lifts the elbow. That one number is the difference between holding a bow and drawing it.

## 8. Personal clips

**Stance first.** Where is the weight, what do the hands do, what would he rather be doing? Write it as a constant and let every gesture begin and end in it.

**Idle.** A rhythm (bounce, breath, sway), over it a slower shift of weight, over it rare events. Sorrel's loop is 510 ticks long: eleven bounces made by a function, then two and a half seconds of impatience. With a weapon the hold owns
the arms and swallows every gesture. Give the idle its own arms per weapon (`'blade.idle'`, see `rearm` and `carry`); clips with a weapon in their name switch the hold off.

**Run.** Start from hers or the shared one and change the numbers that make the character: `duty` (0.29 flies, 0.4 trudges), `stride`, lean, arm swing. Two rules: keep the swinging foot **at least 20 wu away from the hip**, or the knee
flips in one tick, and let `x` of the free foot run behind -45 and ahead of 40, or the stride looks short.

**Air jump.** `spin` gets keys of its own with the ease `sp`: one smooth turn while the body folds and unfolds. Not faster than 22 degrees per tick. No joint may travel more than 38 wu per tick, the head 24.

**Gestures with weapons.** Check every gesture with both weapons. A blade in front of the face is the usual problem; `dress(clip, { time: { w: ... } })` gives the same clip other arms.

**Hold times.** A gesture needs 8 to 15 ticks of standing still on its best picture. If you cannot point at that picture in the sheet, there is none.

## 9. Signatures

1. **Role in five words**, and no two alike: anti-air, long finisher, launcher, all around, dash finisher, low on both sides.
2. **Two pictures**: the charge pose and the contact pose. They must be opposites: low and closed against long and open. Draw only these two keys until both would make a poster. **The three charge poses of one weapon must differ as
   black shapes**: they are all the opponent gets. Sorrel's first blade signatures all began in the same crouch with the blade behind her; now she stands on one leg, crouches like a sprinter, or hides the blade and points.
3. **Numbers** from DESIGN section 8. Wanted: `power` 90 to 105 in `node tools/ko-table.mjs <id>`.
4. **The way between them**, with this skeleton:

| t | |
|---|---|
| 0 | stance plus hold |
| 0.25 | the opposite of what comes next: up before down, forward before back. Feet step here |
| 0.6 to `chargeAt` | charge pose, reached early, then only 1 or 2 wu deeper |
| 0.9 | a last breath in the same direction |
| 1 | already fast. Body first, weapon late |
| first tick that hits | **contact: this picture freezes for 8 ticks.** The weapon must be in the victim now. If it is not, start the hit a tick later (`from: 1`) |
| 2 to 2.5 | follow-through, then hold with 3 degrees of drift |
| 2.75 | feet step back |

5. **Movement belongs to the simulation.** `vx` and `vy` in `motion`, not `x` and `y` in the clip, or hitbox and picture part ways. A hop is `vy: -9` to `-11`; the clip then uses `gN xN gF xF` until about t 2.4 and foot targets after.
   The linter does not know about the hop and reports feet and blade under the floor: ignore that, and look at the real move with `node tools/fxsheet.mjs --move <id> --dummy 80`.
6. **Hitboxes**: `src: 'weapon'` or a limb where one part does the work. For whirls and dashes `manual` capsules, one hit per side in the same `group`, each with its own angle, or people behind him fly through him. Arrows move once before they can
   hit: place them one step back. Of several hits on the same tick the strongest launch wins and the damage adds up; on later ticks the last one wins. `node tools/reach-check.mjs <id>`
   prints how far the drawn weapon sticks out of the hitboxes on every tick; 0 or less is right. Where a whirl leaves its capsules, add `src: 'weapon'` hits to the same group, as in Tail-Spin.
7. **Turns around the vertical axis** cannot use `spin`. Shorten arm and blade while they point at the viewer (`eN 0.45`, `wS 0.15`), flip `w` there with `hold`, run `twist` and `hipTwist` from side to side, set `trail: []` and let the effect draw the ring.
8. **A planned slide** (recoil): give `contacts` that release the feet, and dust where they scrape.
9. **Effect**: one hero that shows the direction, one supporting gesture, scraps in his own material (hers is paper). Keep big dust and rings `behind`. Look at it with a dummy, in front and behind, and facing left.
10. `node tools/bake-hitboxes.mjs --only <id>`, then the tests.

## 10. Pitfalls

- **The creeping `spin`.** A channel with keys at 0 and 1 moves all the time in between. Repeat `spin: 0` at the end of the charge pose.
- The shared file belongs to everybody: never tune a clip in `common.js` for one body. Override it in your own file.
- Passing the face: when a blade has to go from front to back, turn it over in 3 ticks beside the body (`w` gets keys of its own), not slowly in front of the eyes.
- `STANCE` has arms for empty hands. Begin and end weapon clips with the arms of the hold, or he puts his weapon away between two attacks.
- A head that leans more than 40 degrees hides its own face. Lean the trunk and give half of it back with `head`.
- Sheets play single clips on the spot. A dash, a dodge or a fall looks wrong there because nothing moves; judge them in scenes.
- Effects may not allocate while drawing, and helpers that build arrays count. Write the ramp into the call.
- Long commands and many parallel renders slow everybody down. Two at a time.

## 11. Checklist

- [ ] Recognisable as a black shape at 60 px, standing, running, falling, attacking
- [ ] Five faces plus blink, readable at match size; eyes follow the opponent
- [ ] Four limbs can be counted in every sheet; the far side is darker
- [ ] Cloth streams only with speed, settles within a second, never in the floor, no knots
- [ ] Four palettes, each with its own light and dark plan
- [ ] Idle has a rhythm, a slow layer and a rare event
- [ ] Run: contact, down, passing, up; arms against legs; drift 0 in `--strip`; no knee jumps
- [ ] Every gesture with empty hands and both weapons
- [ ] Six signatures: two poster pictures each, contact picture checked with a dummy, `power` 90 to 105, `reach-check` all ok
- [ ] `node tools/test-all.mjs` passes, `bake-hitboxes --check` is clean, draw cost near the budget
