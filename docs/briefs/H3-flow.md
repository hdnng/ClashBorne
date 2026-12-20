# Brief H3 — Match flow screens, How to Play, training overlay

**You own:** `src/ui/screens/modeSelect.js charSelect.js stageSelect.js results.js howToPlay.js`, `src/ui/trainingPanel.js`, `dev/flow.html`.
**Read first:** `docs/UI_GUIDE.md`, `src/ui/kit.js`, the existing screens in `src/ui/screens/`, `DESIGN.md` §3, 10, 11, 12, 15, `PLAN.md` §4 (MatchConfig in `state.js`), §7, §8, §10, `src/data/characters.js`, `src/data/stages/`.

The kit, the app shell, input, title, menu, settings and HUD exist (agent H1). Characters are drawn and animated by `Actor` (`src/render/fighter/actor.js`), stages by `drawStageThumb`, icons by `icon()` in `src/render/weapons.js`. Match the established style and raise it: these are the screens people screenshot.

## Screens
1. **Mode select**: 1v1, Free-for-all, 2v2, and rules: stocks (1–5), time limit, weapons on/off, gadgets on/off, friendly fire (2v2). Remembers the last choice.
2. **Character select**, the showpiece. A roster of 6 + random; one panel per slot (2–4) with a **live animated preview** (idle, a flourish when locked in), name, title, stat bars that animate, two weapon icons, colour variants (4, with live recolour), the team in 2v2.
   Any slot can be a human (which device), a bot with a level, or (FFA) empty. Up to 4 humans pick at the same time, each with their own cursor; device joins by pressing a button. The first human sets the bots' characters and levels. Duplicate characters get different palettes. Lore, personality and signature names on a details toggle.
   Confirm only when everyone is ready, with a strong "ready" moment.
3. **Stage select**: four live previews, name, blurb, type, random.
4. **Results**: winner's victory animation large, the others in defeat, the win line, and per fighter: damage dealt, KOs, falls, accuracy, longest combo, plus one highlight per fighter ("most damage", "longest string" ...). Numbers count up. Rematch, change characters, main menu.
5. **How to Play**: 8 short pages with **animated mini-demos driven by the real simulation**: a small scripted `Match` plays in a framed window (movement and jumps; damage and knockback; light attacks and strings; signatures and charging; dodges and gravity cancel; weapons, throwing, gadgets; recovery, walls and fast-fall; winning), with the glyphs of the player's current
   controls lighting up in sync with the scripted inputs.
6. **Training overlay** (`trainingPanel.js`, hosted by the match screen): dummy behaviour and DI, opponent character and weapon, damage slider and reset, infinite weapon choice, frame data of the last move (startup, active, recovery, advantage on hit), combo counter with **TRUE / DODGEABLE** per hit, hitbox toggle, slow motion (100, 50, 25%), frame step, reset positions, reload
   move data. Compact, collapsible, usable by gamepad.

Screens hand over plain data: character select and mode select build a `MatchConfig`, results receives `{ config, result, fighters }`. The orchestrator wires them to the match screen; write your entry and exit contract into the header of each file.

## Quality
Everything works by keyboard, gamepad and mouse. Nothing overlaps or overflows at 1280×720. Screens respond within a frame. Motion supports reading: staggered entries below 300 ms, no waiting. UI JS ≤ 3 ms per frame with four live previews.

## Done when
`dev/flow.html` walks through all screens with fake results and zero console problems, a scripted keyboard tour passes, and you have looked at every screen at 1280×720 and 1920×1080, with 2 and 4 players, and improved each at least twice.

## Integration contract (the orchestrator's side exists: `src/game/matchScreen.js`, `training.js`, `session.js`)

- Register your screens in `src/main.js` under the names `modeSelect`, `charSelect`, `stageSelect`, `results`, `howToPlay`, `training` (character and stage choice for training; may reuse your select screens with a
  training flag), and `match: MatchScreen`. You may edit `src/main.js` for that; the menu already opens these names.
- Start a match with `app.go('match', { config })`. `config` is a `MatchConfig` (`src/sim/state.js`): every human slot also carries `device` (an id from `input.devices()`), `seed` is a fresh random uint32. Training:
  `mode: 'training', stocks: 0, timeLimit: 0, countdown: false`, slot 0 human, slot 1 `control: 'dummy'`.
- `results` receives `{ config, result, fighters }`: `result` = `{ winners, team, reason, places, ticks }`, `fighters` = final FighterState objects (`stats`: dealt, taken, kos, falls, selfDestructs, attacks, hits, longestCombo, bestComboDmg, koDamages).
  Rematch = `app.go('match', { config: { ...config, seed: new } })`.
- `new TrainingPanel(app, tools)` where `tools` is `TrainingTools` (`src/game/training.js`: speed, paused, stepFrame, reset, setDamage, holdDamage, setWeapon, weaponsOf, dummy.behavior, dummy.di, move, string, reloadMoves). The match screen calls
  `panel.update()`, `panel.draw(g, alpha)`, `panel.action(a)` (return true when used), `panel.pointer(kind, x, y, d)`, `panel.rows()` (extra rows for the pause menu, see `screens/pause.js`), `panel.dispose()`.
  The player keeps control of the fighter while the panel is visible. Opening it for changes (a key and a gamepad button you choose, shown on screen) switches to `app.mode('menu')` and back.
- The UI canvas is not wiped during a match (`partialUi`). Draw the panel into its own rectangle, clear that rectangle yourself when it changes, or call `app.invalidate()`.
- Debug keys in a match belong to the orchestrator: F1 tuning overlay, F2 hitboxes, F3 slow motion, F4 frame step.
