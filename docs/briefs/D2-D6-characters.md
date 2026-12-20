# Brief D2–D6 — The other five characters

Released only after the orchestrator accepted Sorrel (D1).

| Agent | Character | Weapons |
|---|---|---|
| D2 | Brannoc Kilnheart | Warhammer, Twin Fists |
| D3 | Maelis Hollowbell | Chain Scythe, Lance |
| D4 | Veyra Sundergard | Blade, Warhammer |
| D5 | Tavi Sparkstep | Twin Fists, Chain Scythe |
| D6 | Oriane Saltmere | Lance, Longbow |

**You own, for your character:** `src/render/skins/<id>.js`, `src/anim/clips/<id>.js`, `src/data/moves/sig-<id>.js`, `src/render/fx/sig/<id>.js`.
**Read first:** `docs/CHARACTER_GUIDE.md`, `docs/ANIMATION_GUIDE.md`, `docs/SKIN_GUIDE.md`, `docs/FX_GUIDE.md`, then Sorrel's four files as the reference, your sheet in `DESIGN.md` §10 plus §1, 3, 4, 5, 8, 9, `PLAN.md` §5, §6, §8, §10.

Sorrel sets the standard. Meet it, and do not copy her: your character must differ in silhouette, rhythm, weight and attitude. Someone who sees only the idle and the run, as black shapes, should know who it is.

## Deliver
1. **Skin**: proportions, soft body parts, head with neutral, effort, hurt, ko, happy and blink, hands, feet, costume with at least two secondary-motion chains, four palettes with their own moods, custom art for both weapons (geometry fixed by `WEAPON_GEO`).
2. **Acting**: own versions of `idle run airJump dash taunt victory defeat intro respawn`, gait style parameters for walk, and a personal stance. Where a shared clip looks wrong on your body, override it. The shared weapon movesets come from E; check that they sit well on your proportions, and adjust your rig or hold if not.
3. **Six signatures** as described in DESIGN §10: frame data within budget, clips with real anticipation, strike and follow-through, hitboxes that match what is drawn, sounds, effects composed from the element library. Every signature needs its own idea, pose and silhouette.
   Knockback follows the KO targets and your STR. Give each a role: anti-air, horizontal finisher, both-sides cover, and so on. Tag them for the bots.
4. Run `node tools/bake-hitboxes.mjs` and `node --test` at the end.

## Quality checklist, per clip
Line of action in every key pose · readable silhouette · anticipation opposite to the action · hips lead, then chest, arm, weapon · arcs · overlap (head, far arm, cloth, hair arrive late) · a hold of 2–3 ticks on the strongest pose · settle · feet planted or clearly airborne, no sliding · elbows and knees bend the natural way · weight that fits the character.

**Work loop:** render the sheet, open it, write down what is wrong, fix, render again. Two passes minimum per clip, more for idle, run and signatures. Compare side by side with Sorrel.

## Done when
Every required clip of your character resolves for unarmed and both weapons, tests pass, and these sheets are in your scratch folder, looked at and improved: `review-palettes.png review-faces.png review-locomotion.png review-run-strip.png review-acting.png review-sigs-<weapon1>.png review-sigs-<weapon2>.png review-weapons.png` (one key pose of each basic weapon move).

## Context for all five (added when Sorrel passed the gate)

Sorrel was accepted after a review of every clip. What made her pass, and what I look for in yours: a face with real appeal and clear emotions; a silhouette with one thing that is boldly too big; poses with a line of action; cloth that streams only with speed and settles when she stands; six
signatures that are six different ideas with two poster pictures each; small acting moments (she checks a watch that does not exist, stamps a letter, salutes from a stack of parcels). Your character needs moments like these, from their own personality.

- **Order**, so that something complete exists at every point: skin → stance, idle, run → other personal clips → signatures (numbers, clip, effect) → review sheets. Put files on disk early and often.
- **Weapon movesets and holds** for Warhammer, Twin Fists, Lance and Chain Scythe are being made by E2 and E3 at the same time (`src/anim/clips/<weapon>.js`). They land the `hold` clips first. Until yours is there, the fallback holds of `common.js` apply; re-check your idle, run and the first and last keys of
  your signatures once the real hold has landed. Blade, Longbow and Unarmed are done.
- **See your work**: `node tools/sheet.mjs --char <id> ...` (also `--looks`, `--strip`, scenes such as `@jump @turn @tumble`), the Animation Viewer (`index.html?screen=viewer`, L reloads), real moves with effects (`node tools/fxsheet.mjs --move <id>.<weapon>.nsig --dummy 80`), real matches
  (`dev/match.html?chars=<id>,sorrel&weapons=<w>,blade&stage=observatory&seed=3` with `__clash.step(n)` and `__clash.until(test, max)`).
- **What you see must be what hits**: `node tools/reach-check.mjs <id>` prints, per active tick, how far the drawn weapon tip is outside the live hitboxes. Then bake, then `node tools/ko-table.mjs <id>`.
- The emblem of your character in `src/ui/crests.js` (Brannoc: furnace, Maelis: bell with eyes and ribbons, Veyra: broken sun, Tavi: lightning star, Oriane: anchor and wave) should come back somewhere on the body.
- Edit only your four files. Shared clips belong to D1, weapon clips to E1–E3, the rig to C. If one of them is wrong for your body, override it in your own clip file, and mention it in your report.
- Windows: create files with the Write tool, very long shell commands are rejected. Keep single commands under about a minute; two renders at a time at most; the browser slots are shared with a dozen agents. Temporary images go to
  a scratch folder named after you, outside of the project. Do the work yourself, do not start further agents.
