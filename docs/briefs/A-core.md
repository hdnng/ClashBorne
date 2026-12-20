# Brief A — Core & Physics

**You own:** `src/sim/match.js fighter.js physics.js dodge.js stagesim.js hash.js`, `src/core/loop.js replay.js headless.js`, `test/core.test.mjs`, `test/purity.test.mjs`.
**Read first:** `DESIGN.md` §4–7, `PLAN.md` §2, §4, §8, §10, and every file in `src/sim/` plus `src/data/tuning.js` and `src/data/stages/`.

You build the skeleton every other system hangs on. B (combat) and E (items) are writing their modules at the same time against PLAN §4.
**Land a running `match.js` early** (tick order, fighters that stand, walk and jump), then deepen it, so that they can integrate against it.

## Requirements
1. **Match**: exact tick order from PLAN §4. Phases: COUNTDOWN (180 ticks, `COUNTDOWN` events n = 3, 2, 1, 0; fighters in `intro`), PLAY, FINISH (150 ticks after the
   deciding KO; winners go to `win` once grounded and still, inputs are 0), OVER. `MATCH_END` fires once, when the match is decided. Handles 2–4 fighters, teams, `stocks: 0`
   (infinite), the time limit with the tiebreak from DESIGN §5 (a full tie is decided by least damage, then lowest id), and `countdown: false`.
2. **State machine** for idle, walk, run, dash, skid, jumpsquat, air, land, wall, dodge, taunt, ko, respawn, intro, win, lose. All values from `T`. Responsive: an action
   requested during lag is buffered, never lost. Dash and run cancel into jump and attacks. Turning while walking is instant, while running it skids. Taunt can be cancelled by
   any action after 10 ticks.
3. **Physics**: swept collision so nothing tunnels at 70 wu/tick; one-way soft platforms (land only when the feet cross the surface from above); solid blocks with walls and an
   underside; moving platforms carry riders exactly (including vertical moves: no jitter, no bounce); inactive platforms drop riders. Fighters in hitstun bounce off the ground
   (×0.55 when falling faster than 8), walls and undersides (×0.6). Grounded fighters standing inside each other separate gently and symmetrically. Walking off an edge starts coyote time.
4. **Walls**: cling, slide, fatigue, wall jump (DESIGN §6). A wall cling refreshes the air dodge; a wall jump refreshes recovery, never air jumps.
5. **Dodges** exactly as DESIGN §7: spot, 8-way, chase, air rules, cooldown reduction on landing, the gravity-cancel flag while its window is open. `dodgeCdMax` is the length
   the current cooldown started from.
6. **Blast zones and respawn**: KO → `KO` + `STOCK_LOST` events with credit to `lastHitBy` if that hit was less than 480 ticks ago (else a self-destruct), drop held items,
   70-tick wait, respawn on a personal floating platform at the stage's respawn point with 120 ticks of invulnerability; the platform is gone when the fighter leaves it or after
   120 ticks. Reset damage and air options.
7. **Stage step**: calls `stage.step` when the data defines it, derives platform `vx, vy`, applies `stage.wind` (wu/tick², full strength in the air, 40% on the ground).
8. **hash.js**: 32-bit FNV-1a over everything that affects the future: tick, phase, rng, all fighter fields that matter, items, projectiles, platforms, stage vars. Works on
   strings, booleans, null and nested plain data. Fast enough to run every tick in tests.
9. **loop.js**: `createLoop({ tick, draw, onFps })` with an accumulator, at most 5 catch-up ticks, time scale (slow motion), pause, single step, and a manual mode for test
   harnesses. Calls `draw(alpha)`.
10. **replay.js**: records `{ config, inputs }` compactly (run-length encoded), plays it back, compares hashes and reports the first diverging tick.
    **headless.js**: `runHeadless({ config, controllers, maxTicks, record, onTick })` → match, ticks, hash, replay.

## Tests (node:test, all under 5 s together)
Jump heights and speeds against the formulas for SPD 3 and 9; soft platform from below, from above and drop-through; no tunnelling at 70 wu/tick onto a 16-thick platform and
into walls; riding a moving platform for 600 ticks; wall jump resource rules; every dodge cooldown case; chase window; KO credit and respawn; time-out tiebreak; 4 fighters with
seeded random inputs for 60 s, run twice, with identical hashes at every tick; replay round trip.
`purity.test.mjs` scans `src/sim src/data src/ai src/core` for forbidden calls and DOM globals, and `src/sim` for imports outside `src/sim` and `src/data` (`loop.js` may use
`requestAnimationFrame` and `performance`).

## Budget
≤ 0.08 ms per step with 4 fighters in Node, no per-tick garbage beyond event objects.

## Done when
Tests pass, a 4-fighter random-input match of 5 simulated minutes has no NaN and no fighter left outside the blast zones, and you state the measured step time.
