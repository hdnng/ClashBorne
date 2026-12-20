# CLASHBORNE — Technical Plan

`DESIGN.md` says what the game is. This file says how it is built, who owns which file, and the contracts
between systems. Code that is already written (`src/sim/constants.js`, `state.js`, `events.js`, `fixed.js`, `rng.js`,
`src/data/tuning.js`, `src/data/characters.js`) **is** the contract: read it before you write anything.

## 1. Decisions

| Decision | Why |
|---|---|
| Plain JS ES modules with JSDoc types, no build, no dependencies | Runs from any static server; the same files run in Node for tests and sims |
| Raw Canvas 2D, body parts pre-rendered ("baked") to offscreen canvases | Offline, no CDN, full control of the look; cheap on weak GPUs |
| Simulation is pure data + functions with no DOM | Deterministic, headless, replayable |
| Attack animation and frame data share one **phase time** axis (0–3) | They cannot drift apart when balance changes a number |
| Hitboxes are **baked from the rig** into a data file | What you see is what hits |

## 2. Layers

```
input devices ─┐                         ┌─> FighterView (anim + skin) ─┐
bots ──────────┼─> InputFrame ─> Match ──┤                              ├─> canvas
replay ────────┘                (sim)    └─> events ─> EventBus ─> fx, audio, camera, HUD, stats
```

Import rules (a test enforces the first two):
- `src/sim`, `src/data`, `src/ai`, `src/core` never touch the DOM and never call `Math.random`, `Date`, `performance`, or
  `Math.sin/cos/tan/atan2/pow/exp/log/hypot`. Use `fixed.js` and the match `Rng`.
- `src/sim` imports only `src/sim` and `src/data`. `src/ai` imports `src/sim`, `src/data`, read-only.
- `src/anim` is DOM-free too (the baker and the audit run it in Node) but may use `Math.sin` and friends.
- `src/render`, `src/audio`, `src/ui`, `src/game` may import anything below them. Nothing in the sim reads them.

## 3. Folder tree and ownership

One owner per file. Do not edit files you do not own; ask the orchestrator (O).

```
index.html, src/main.js             H1   boot until M4, then O (URL switches: see the head of main.js)
src/game/                           O    match screen, controllers, results stats, debug overlay
src/sim/constants|state|events|fixed|rng.js   O   contracts (done)
src/data/tuning.js, characters.js   O    (done)
src/sim/match|fighter|physics|dodge|stagesim|hash.js        A
src/core/loop|replay|headless.js    A    fixed-step loop, input recording, headless runner
src/sim/combat|moves|projectiles.js B    hit detection, knockback, hitstun, DI, charge, arrows
src/data/moves/index.js             B    move registry and lookups
src/data/hitboxes.baked.js, tools/bake-hitboxes.mjs   B   generated hitboxes
src/sim/items.js, src/render/items.js   E   Echoes, throwing, gadgets, and how they look
src/data/moves/<weapon>.js, src/anim/clips/<weapon>.js      E   unarmed + 6 weapon movesets
src/render/weapons.js               E    default weapon art
src/anim/*.js                       C    rig, clips, blending, IK, secondary motion, library
src/render/fighter/                 C    skin renderer, shape toolkit, FighterView, Actor
dev/sheet.html, tools/sheet.mjs     C    contact sheets
src/ui/screens/viewer.js            C    Animation Viewer
src/anim/clips/common.js            D    shared idle, walk, run, hurt ...
src/render/skins/<char>.js, src/data/moves/sig-<char>.js, src/anim/clips/<char>.js, src/render/fx/sig/<char>.js   D
src/data/stages/, src/render/stages/, src/render/camera.js  F
src/render/fx/ (except sig/)        J    particles, hit effects, trails, KO, screen effects
src/ai/                             G
src/ui/ (except viewer), src/input/ H1   kit, menus, HUD, remapping, gamepad
src/audio/                          H2   SFX, music, ambience
test/<area>.test.mjs                each owner for their area
src/core/balance.js, src/game/simPage.js, tools/sim|anim-audit|tour.mjs, test/e2e/, test/determinism, *_REPORT.md, ANIMATION_AUDIT.md   I
tumble, hurtHeavy, wallCling, ko in src/anim/clips/<char>.js   K
tools/perf|record|shot|ko-table|reach-check|test-all.mjs, dev/match.html   O
docs/ANIMATION_GUIDE.md C · docs/SKIN_GUIDE.md C · docs/FX_GUIDE.md J · docs/UI_GUIDE.md H1
```

## 4. Simulation contract

`new Match(config)` then `match.step(inputs)` once per tick, where `inputs[i]` is the InputFrame bitmask of fighter `i`.

Public fields (read-only outside `src/sim`): `config, tick, phase, phaseT, fighters[], items[], projectiles[], stage, events[],
result, rng, wind`. Methods: `step(inputs)`, `hash()`, `emit(type, payload)`, `nextUid()`.

**Tick order**
```
1  events.length = 0; tick++; copy x,y to px,py for fighters, items, projectiles
2  phase machine. Outside PLAY every input is treated as 0
3  stage step: moving platforms, stage events, wind. Grounded fighters and items ride their platform
4  latchInput(f, bits) for every fighter, hitstop or not: edges, buffers, double-tap
5  for each fighter:  hitstop > 0 ? hitstop-- and skip : timers → updateFighter → updateMove → updateHitstun → moveFighter
6  updateProjectiles, updateItems
7  resolveHits: collect every overlap first, then apply in fighter order, so trades happen
8  blast zones → KO, STOCK_LOST, respawn; then win check
9  snap every position and velocity with q()
```

**Module interfaces** (exact names; stubs exist so that everything imports today)
```js
// fighter.js (A)
latchInput(f, bits)                updateFighter(m, f)            setState(f, state, lag = 0)
canAct(f)                          // may start a new action this tick
held(f, IN.X) · pressed(f, IN.X)   dirX(f) → -1|0|1 · dirY(f) → -1|0|1
takeBuffer(f, 'light') → boolean   // consumes a buffered press
// physics.js (A)
moveFighter(m, f)                  isSupported(m, f)
groundUnder(m, x, y) → platform index or -1 (used by items and bots)
// dodge.js (A)
tryDodge(m, f) → boolean           updateDodge(m, f)             onLandedHit(f) // opens the chase window
// combat.js (B)
tryAttack(m, f) → boolean          // reads buffers and direction, picks the slot, starts the move
startMove(m, f, moveId)            updateMove(m, f)              cancelMove(f)
landMove(m, f, speed) → lag | -1   // physics calls it when an attacking fighter touches ground; -1 = the move carries on (ground pound)
resolveHits(m)                     updateHitstun(m, f)           applyHit(m, hitInfo)
hurtShape(f, out) → [x0,y0,x1,y1,r]    activeHitShapes(m, f, out) → world capsules (overlays, bots)
knockback({ kb, ks, dmg, damage, charge, attacker, victim }) → { dealt, kb, hitstun, hitstop }
// moves.js (B)
getMove(id)  moveIdFor(charId, weapon, slot)  allMoveIds()  effectiveLengths(move, dex, connected) → [s, a, r]
moveReach(moveId) → { x0, y0, x1, y1 }   // union box of all hit shapes, facing right
// projectiles.js (B)
spawnProjectile(m, f, spec, move)  updateProjectiles(m)
// items.js (E)
updateItems(m)   tryPickupOrThrow(m, f) → boolean   dropHeld(m, f)   updateThrow(m, f)
// stagesim.js (A)
createStage(stageId) → StageState   stepStage(m)
```
Who writes which fighter fields: A owns kinematics, state, dodge and input fields; B owns `move, hitstop, hitstun, launch*, diUsed, combo, damage,
flinch*` and combat stats; E owns `weapon, lastWeapon, gadget, aimX, aimY`.

**Stage data** (`src/data/stages/<id>.js`, F)
```js
{ id, name, kind: 'competitive'|'casual', blurb,
  platforms: [{ id, x0, x1, y, h, solid: true|false, surface: 'stone'|'wood'|'metal'|'grass' }],  // solid: a block h tall with walls. soft: one-way
  blast: { l, r, t, b }, camera: { l, r, t, b },      // camera: limits of what may ever be visible
  spawns: [{ x, y, face } ×4], respawns: [{ x, y } ×4], drops: [{ x0, x1 }],                   // drops: safe x ranges for items
  step?(stage, tick, rng, emit) }                      // deterministic; sets platform x0,x1,y,active and stage.wind
```
`StageState.platforms[i]` adds `active, vx, vy, px0, py` (previous tick). `stage.vars` is free for stage scripts and is hashed.

## 5. MoveData

```js
// src/data/moves/blade.js → export default { nlight: {...}, slight: {...}, ... }
{
  name: 'Crosscut',
  startup: 8, active: 3, recovery: 18, recoveryHit: 12,      // ticks, before DEX
  hits: [{ from: 0, to: 3,                                   // active-relative ticks, [from, to)
    dmg: 10, kb: 7, ks: 0.045, angle: -38, stun: 1,          // angle: 0 forward, -90 up
    src: 'weapon', pad: 8,                                   // baked from the rig: 'weapon' | 'handN' | 'handF' | 'hands' | 'footN' | 'footF' | 'feet' | 'head' | 'body'
    // or: src: 'manual', shapes: [[x0, y0, x1, y1, r], ...]  // capsules relative to the feet, facing right
    group: 0,                                                // a victim is hit once per group (default: index)
    mode: 'fixed' }],                                        // 'fixed' | 'radial' (away from the shape) | 'pull' (toward the attacker)
  motion: [{ t: 0.8, vx: 7 }, { t: 2, mul: 0.4 }],           // phase time. vx/vy set, mul scales, grav = gravity factor, steer = air control 0..1
  projectiles: [{ t: 1, kind: 'arrow', x: 40, y: -84, angle: 0, speed: 24, life: 34, grav: 0, r: 6, len: 34, pierce: 0, hit: {...} }],
  chargeAt: 0.7,                                             // signatures: the pose holds here while charging
  landLag: 8,                                                // air moves: lag when landing during the move
  untilLand: true,                                           // ground pound: active phase lasts until landing (max 90 ticks), then recovery
  landHits: [{...}],                                         // optional shockwave on that landing, shapes like `hits`
  ai: { tags: ['launcher', 'poke', 'antiair', 'kill', 'multihit', 'low'] }
}
```
Ids: `unarmed.nlight`, `blade.sair`, and for signatures `sorrel.bow.nsig`. Unarmed heavies are `unarmed.nsig` and so on.

## 6. Animation contract

**Phase time.** Attack clips are keyed on `t ∈ [0, 3]`: 0–1 startup, 1–2 active, 2–3 recovery. `phaseTime(move)` in `state.js` maps the running move onto it, so a
clip always fits its frame data, whatever DEX or balance does.

**Clip**
```js
{ kind: 'loop' | 'once' | 'attack' | 'gait' | 'hold',
  frames: 22,                        // loop/once/gait length in ticks (ignored for attack)
  keys: [[t, pose, ease], ...],      // pose = only the channels that matter at that key; ease applies to the segment arriving at it
  events: [[t, 'footstep'|'sfx'|'fx'|'hitbox_on', args], ...],
  contacts, lag, ... }               // see docs/ANIMATION_GUIDE.md
```

**Channels** (degrees in screen space, wu, or 0..1). Arms are authored as *aim + extension*, so swings travel on arcs; legs as ground targets or aim + extension.

| Group | Channels |
|---|---|
| Body | `x y` root offset · `hipX hipY hip` · `spine chest neck head` (relative degrees) · `twist hipTwist headTurn` (−1..1 fake yaw) · `spin` whole body · `sx sy` squash |
| Arms | `aN eN hN` near arm aim, extension 0..1, hand bend · `aF eF hF` far arm |
| Legs | `lNx lNy lNr` foot target from the fighter origin and foot pitch · `lF…` far. Or `gN xN` = aim + extension for airborne clips |
| Weapon | `w` world angle · `wG` grip slide · `wO` off-hand grip weight · `wZ` in front/behind · `wS` stretch · `draw` bow · `cL cA` chain length and angle · `glow` |
| Face | `face`: neutral, effort, hurt, ko, happy |

**Required clips** for every character × loadout (unarmed, weapon 1, weapon 2). Lookup order: `char.weapon.name` → `char.name` → `weapon.name` → `name`.
`idle walk run dash skid jumpStart jumpRise airJump apex fall fastFall land wallCling wallJump dodgeSpot dodgeDir hurtLight hurtHeavy tumble ko respawn
taunt victory defeat pickup throw intro` + 8 basic slots + 3 heavy slots.

**FighterView** (`src/render/fighter/view.js`)
```js
new FighterView({ charId, color, detail = 2, light = null, accent = null })   // detail: baked pixels per wu
view.update(animInput)                 // exactly once per tick
view.draw(ctx, alpha)                  // ctx in world units; alpha 0..1 between the last two ticks
view.point('handN'|'weaponTip'|'head'|..., alpha, out)      view.trail      view.cues   // CUE events raised by the last update
animInputFromFighter(m, f, out) → AnimInput
// src/render/fighter/actor.js, for menus
new Actor({ charId, color, weapon, detail })  .play(clipName)  .setFace(1)  .update()  .draw(ctx, x, y, scale, alpha)
```
**poseAt** (`src/anim/poseAt.js`, Node-safe): `poseAt({ charId = null, weapon, clip, t }) → { points }` in fighter space, used by the baker and the audit.

## 7. Presentation contracts

```js
// src/render/stages/index.js (F)      cam = { x, y, zoom }, screen = 1280×720 logical px
createStageView(stageId, { quality }) → { light: { key, ambient, rim }, update(m|null), drawBack(ctx, cam, alpha), drawStage(ctx, cam, alpha), drawFront(ctx, cam, alpha), dispose() }
drawStageThumb(ctx, stageId, w, h, tick)
// drawBack and drawFront receive a screen-space ctx and do their own parallax; drawStage receives a world-space ctx.
// src/render/camera.js (F)
new Camera(stageData)  .snap(m)  .update(m)  .view(alpha) → cam  .apply(ctx, alpha)  .shake(power, dx, dy)  .punch(x, y, zoom, ticks)  .toScreen(x, y, alpha, out)
// src/render/fx/index.js (J)
new Fx({ camera, light, settings })  .handle(ev, m)  .update(m, views)  .drawBehind(ctx, alpha)  .drawFront(ctx, alpha)  .drawScreen(ctx, alpha)  .clear()
// src/audio/index.js (H2)
audio.unlock()  .handle(ev, m)  .play(id, { x, vol, rate })  .music(trackId|null)  .ambience(stageId|null)  .duck(depth, ms)  .setBus(name, 0..1)  .pause()  .resume()
// src/ui/hud.js (H1)
new Hud(config)  .handle(ev, m)  .update(m)  .draw(g, m)
// src/ai/index.js (G)
createBot({ level, slot, seed })  .think(m) → bits          createDummy({ slot, behavior, di })  .think(m) → bits
// src/input/index.js (H1)
input.devices()  .sample(deviceId) → bits      .menu() → actions of this frame
```

**Draw order of a match:** stage back → [world] stage → items → fx behind → fighters → projectiles → fx front → [screen] stage front → fx screen → HUD.

**Screen** (`src/ui/app.js`, H1): `{ enter(params), leave(), update(), drawWorld(ctx, alpha), drawUi(g, alpha), action(a) }`. Two stacked canvases share a 1280×720 logical space:
`#world` (opaque, adaptive resolution) and `#ui` (transparent, native resolution, redrawn only when something changed).

**SFX ids** (H2 provides, everyone may reference): `step.<surface>` `jump` `jump.air` `jump.wall` `land.soft` `land.hard` `dash` `skid` `dodge` `dodge.chase` `cling` `fastfall`
`swing.<weapon>` `swing.<weapon>.heavy` `hit.<weapon>.1|2|3` `charge.start` `charge.full` `throw` `pickup` `catch` `drop` `arrow.shoot` `arrow.hit` `bomb.stick` `bomb.tick` `bomb.boom` `orb.bounce`
`mine.arm` `mine.snap` `ko` `ko.final` `respawn` `count` `go` `gust.warn` `gust` `bridge.crack` `bridge.fall` `bridge.build`
`sig.fire|steam|thunder|water|bell|sun|paper|wind|stone|spirit|ice` `ui.move` `ui.ok` `ui.back` `ui.error` `ui.start` `ui.join` `ui.ready`. `<weapon>` includes `unarmed`.

## 8. Budgets

Reference machine: Intel i7-8650U, UHD 620 (a 2018 mid-range laptop).

| | Budget |
|---|---|
| Sim step, 4 fighters + items | ≤ 0.25 ms average in Node (300 matches between Expert bots take 2 to 2.5 minutes on 4 cores) |
| Bots | ≤ 0.10 ms per bot per tick average |
| JS per rendered frame | ≤ 6 ms |
| Full-screen overdraw | ≤ 3 opaque-equivalent layers. No `ctx.filter`, no per-frame `shadowBlur`, no full-canvas `getImageData` |
| World canvas | Adaptive: 100% → 60% of native, stepped down when the frame time exceeds 17.5 ms |
| Live strokes and clips | `stroke()` on curves and `clip()` cost about 0.1 ms each **on the GPU**, invisible to `performance.now()` (measured: 100 per frame fit, 300 take 37–45 ms). Whole frame ≤ 40: fighters 0, effects ≤ 15, stage ≤ 10, items and weapons ≤ 12, UI only when redrawn. Fill a shape or bake it instead; short straight lines are cheap |
| Smoothing | Never `imageSmoothingQuality` 'medium' or 'high' for what is drawn every frame: the GPU then computes smaller versions of every stamped picture each time. Twelve stamps took the game from 60 to 47 fps, invisible in the JS time. Bake a half-size copy instead (a test enforces it) |
| How to measure | `node tools/perf.mjs`: frame times from `requestAnimationFrame` in the real game, at least 14 s per stage, with one of every item on the stage. JS time alone says little |
| Allocation | No per-frame garbage in hot loops: pool particles, reuse arrays and `out` objects |
| Baked art | ≤ 90 MB per match, released when the match ends |
| Load | Title visible in under 1.5 s from localhost |

## 9. Milestones

| | Content | Exit test |
|---|---|---|
| M0 | Contracts, tools | Tools run (done) |
| M1 | A, B, C, E-items, F, H1, H2, J in parallel | Unit tests pass, each system demonstrated in a screenshot |
| M2 | D: Sorrel complete + shared clips. E: unarmed, Blade, Longbow. G starts | **Orchestrator reviews every clip of Sorrel against the animation rules. Nobody starts M3 before it passes** |
| M3 | D ×5 characters, E ×4 weapons, G | Every required clip exists |
| M4 | Integration | Full session with zero console errors |
| M5 | I: tests, 300-match sim, audit, balance rounds | All gates green |
| M6 | Playtest, GIFs, polish, re-test | Ratings recorded, gates still green |

## 10. Rules for every agent

1. Read `DESIGN.md`, this file, and the contract modules named in your brief before writing.
2. Edit only files you own. If a contract is wrong or missing something, say so in your report; additive optional fields are fine if you document them in your module header.
3. Nothing half-done: no TODOs, stubs, placeholder art or dead code. Comments explain *why*, briefly.
4. ES modules, relative imports with `.js`, 2-space indent, single quotes, JSDoc on exports.
5. **Look at your work.** Anything visual is done only after you rendered it, opened the PNG with the Read tool, listed what is wrong, and fixed it, at least twice.
   `node tools/shot.mjs "<path?query>" --out <png> [--size WxH] [--wait "expr"] [--eval "expr"]`. Exit code 1 means the page logged a problem.
6. Temporary output goes to a scratch folder outside of the project, one per agent.
7. The machine is shared (4 cores, 16 GB). The tools queue for browser and CPU slots by themselves. Keep any single command under about a minute: split long ones into independent parts and
   run those in one go. Never run more than 2 heavy processes at once.
8. No network access, no installs, no git commands. Stop only processes you started.
9. Finish with a report of at most 300 words: what exists, evidence (test output, screenshot paths), deviations from the contract, known issues.
