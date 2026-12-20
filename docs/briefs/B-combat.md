# Brief B — Combat

**You own:** `src/sim/combat.js moves.js projectiles.js`, `src/data/moves/index.js`, `src/data/moves/unarmed.js` (first version, later handed to E), `src/data/hitboxes.baked.js`,
`tools/bake-hitboxes.mjs`, `tools/ko-table.mjs`, `test/combat.test.mjs`.
**Read first:** `DESIGN.md` §4, 5, 7, 8, `PLAN.md` §4, §5, §6 (phase time), §8, §10, all of `src/sim/`, `src/data/tuning.js`.

A writes `match.js`, `fighter.js`, `physics.js` at the same time. Unit-test with `createFighter()` objects and a small fake match first; do your integration pass against the real
`Match` once it exists (`src/sim/match.js`). If it has not landed when everything else is finished, say so in your report.

## Requirements
1. **Move registry** (`src/data/moves/index.js`): imports unarmed, the 6 weapons and the 6 `sig-<char>.js` files; builds id → MoveData. `validateMoves()` returns a list of
   problems: missing fields, `to <= from`, hits outside the active phase, unknown `src`, startup below 3. `reloadMoves()` re-imports the files with a cache-busting query, for hot
   reload in Training.
2. **Running a move**: phases with DEX-adjusted lengths (`effectiveLengths`), `recoveryHit` once the move connected, motion keys in phase time, `grav`, `steer` (default 0 on the
   ground, 0.35 in the air), `ATTACK`, `SWING` and `WHIFF` events. Ground moves stop at platform edges instead of sliding off, unless the move defines motion after t = 1. Facing is
   fixed once the move starts; the direction held at the press decides it. Air lights: landing ends the move with `landLag`. `untilLand` moves keep their active phase until they
   land, then go to recovery and fire `landHits`.
3. **Input to slot** (DESIGN §8). Gravity cancel turns air presses into ground slots: the fighter hangs still until the active phase ends, then falls. Recovery only once per airtime.
4. **Charge**: signatures hold at `chargeAt` while Heavy is held, up to 60 ticks, then fire by themselves. `CHARGE` start and full events. Unarmed heavies charge too.
5. **Hit resolution**: capsules against the hurt capsule (`capsulesHit`), all overlaps gathered before any is applied (trades), hit groups, no self or ally hits unless friendly
   fire is on, invulnerability respected, several victims per swing. The hit point in the `HIT` event is the middle of the overlap, so that sparks appear where the weapon touches.
6. **Knockback, hitstop, hitstun, flight, tumble and DI** exactly as DESIGN §5. `mode: 'radial'` and `'pull'`. Downward launches on a grounded victim bounce up (×0.7). Being hit
   cancels the victim's move, refreshes the air dodge, turns the victim to face the attacker and resets fast-fall. `strength`: 0 below 9 KB, 1 below 17, 2 below 27, else 3.
7. **Combo tracking** on the victim: hits, damage, `free` = ticks the victim was actionable since the last hit of this string. `trueCombo` is true when `free` was 0. The string
   ends after `comboGap` ticks, or on a landing without being hit. Update both fighters' stats.
8. **Projectiles**: arrows with gravity, life, length, pierce, and collision with solid platforms (they stop; keep them 20 ticks with `stuck: true` so that they can be drawn).
   Hits are resolved in the same pass as melee.
9. **Unarmed**: complete frame data for all 11 slots within the DESIGN §8 budget, with `manual` shapes that fit a 129 wu tall body. It is the reference for everyone who writes
   moves. Down light must truly combo into side air.
10. `moveReach`, `activeHitShapes`, `hurtShape` for overlays and bots.
11. **Second step, after C delivered the rig** (the orchestrator will message you): `tools/bake-hitboxes.mjs` samples `poseAt()` at every active tick plus 2 sub-samples, writes
    swept capsules for hits with a rig `src`, and has a `--check` mode that fails when the file is stale.

## Tests
The knockback formula with hand-computed values; DI never exceeds 15° and bends the right way for 8 directions × left and right launches; charge scaling; trades; groups; friendly
fire; whiff versus hit recovery; gravity cancel; recovery once per airtime and its refresh; combo counter true versus dodgeable; arrows against platforms; a table test that every
registered move passes `validateMoves()`.
Also build a **KO table** (`node tools/ko-table.mjs`): for each move, the damage at which it KOs an average victim from stage centre and from the edge, without DI. Balance work will
live on this tool.

## Done when
Tests pass, the KO table prints for unarmed, and two scripted fighters can trade hits, combo and KO each other in the real `Match`.
