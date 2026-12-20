# Brief E1 / E2 / E3 — Weapon movesets

| Agent | Weapons | Milestone |
|---|---|---|
| E1 | Unarmed, Blade, Longbow | M2 |
| E2 | Warhammer, Twin Fists | M3 |
| E3 | Lance, Chain Scythe | M3 |

**You own, for your weapons:** `src/data/moves/<weapon>.js` (frame data) and `src/anim/clips/<weapon>.js` (clips, including the `hold.<weapon>` overlay). `unarmed.js` frame data comes from B as a first version and is E1's from now on.
**Read first:** `docs/ANIMATION_GUIDE.md`, `DESIGN.md` §1, 4, 5, 8, 9, `PLAN.md` §5, §6, §8, §10, `src/data/moves/unarmed.js` as the reference for the schema, `WEAPON_GEO` in `src/sim/constants.js`.

These clips are shared by every character who wields the weapon, so they are seen in every match. One agent owns frame data *and* animation of a move because they are one thing.

## Per weapon
- `hold.<weapon>`: how the weapon is carried while standing, moving and airborne. It says who the weapon is: a hammer weighs on the shoulder, a lance points, a scythe's chain loops through the far hand.
- Eight moves: `nlight slight dlight nair sair dair recovery gpound` (unarmed also `nsig ssig dsig`, plain chargeable heavies).
- Each move has a purpose you can state in five words (fast jab, spacing poke, combo starter, anti-air, landing cover ...). No two moves of a weapon feel the same, and no two weapons share a choreography.
- Frame data inside the budget table of DESIGN §8. Recovery rises about 200 wu with some steering and an attack; ground pound dives with `untilLand` and a landing shockwave in `landHits`.
- `dlight` launches at −70° to −80° with low knockback and long stun, and truly combos into `sair` or `nair` from 0 to about 70%. Write down at least two more strings per weapon.
- Hitboxes come from the rig (`src: 'weapon' | 'hands' | 'footN' | ...`, then `node tools/bake-hitboxes.mjs`), so the reach is what the player sees. Use `manual` only for shockwaves and projectiles.
- `ai` tags for the bots.

## Feel, per weapon
- **Unarmed**: scrappy martial arts: jab, straight, sweep, rising knee, flying kick, axe kick, spinning backfist, elbow drop. Alternate arms and legs.
- **Blade**: the shoulder opens, the wrist finishes. Clean crescents. Lunge on the side light. The weight goes onto the front foot with the cut.
- **Longbow**: draw, hold, release with a string snap; back elbow high. Side light and side air shoot arrows (range-limited), neutral and down lights use the limbs as a staff or a point-blank shot. Recovery: a downward volley that lifts the archer.
- **Warhammer**: the body starts the swing, the hammer arrives late and drags the body along. Long anticipation, a short brutal strike, the head buries itself, then a heave to recover. Two hands on the shaft (`wO`).
- **Twin Fists**: boxing. Hips first, alternating hands, the other fist guards the chin. Short steps. Hooks, crosses, an uppercut, a diving double fist.
- **Lance**: straight lines and full extension, weight behind the point, spins only as transitions. Back foot drives. Two hands (`wO`).
- **Chain Scythe**: circles and whip-cracks: the hand leads, the blade follows 2–4 ticks later on the chain (`cL`, `cA`). Pull moves use `mode: 'pull'`.

## Animation quality
Same checklist as everyone: line of action, anticipation opposite to the strike, hips lead then chest, arm, weapon; arcs; overlap; a 2–3 tick hold on the strongest pose; settle into the hold pose. `twist` turns the shoulders through every swing. Feet pivot, step or stay planted, never slide. During active ticks the
weapon covers real distance: the trail should draw a shape you would put on a logo. Air moves use the legs for counterbalance. Squash and stretch on jumps and landings inside moves.

**Work loop for every move:** frame data → clip → `tools/sheet.mjs ... --hit` → open it, write down what is wrong, fix, repeat at least twice → bake → check that the hitboxes hug the weapon → try the string in a scripted match.

## Done when
All moves exist and pass `validateMoves()`, the baker's `--check` is clean, the promised strings are proven by a test (`test/moves-<weapon>.test.mjs`: scripted inputs in the real `Match`, `trueCombo` at 0, 40 and 70%), `node tools/ko-table.mjs` is within the KO targets of DESIGN §8, and you deliver one review sheet per weapon with every move
(`review-<weapon>.png`) in your scratch folder, looked at and improved at least twice.
