# Brief K: Reactions

**Why:** Every fighter idles, walks, runs, attacks, taunts and wins in their own way. As soon as they are hit, launched or cling to a wall, they all
move alike. That is a large part of every fight, and the client grades animation more strictly than anything else.

**Goal:** Cover the picture with your mind, leave only the black shape, and still know who is flying there.

## Scope

Own clips per character for four reactions, in this order of importance:

1. **`tumble`** — launched hard, spinning. The longest reaction and the one seen most.
2. **`hurtHeavy`** — the strong flinch. (Brannoc has one.)
3. **`wallCling`** — holding on to a wall. Held for long, so it needs breathing or a small habit.
4. **`ko`** — the last moment before the blast. Short, big, readable.

Then, if there is time: Sorrel's `walk` (hers is the shared one, and she is a courier who is never late), and `hurtLight` for Sorrel, Maelis, Tavi, Oriane.

Everybody's character is described in `DESIGN.md` section 10 and visible in their clips in `src/anim/clips/<id>.js`. Starting points, not orders:

| | In trouble they are ... |
|---|---|
| Brannoc | a thrown anvil: stiff, round, arms wide, turns slowly and heavily, beard everywhere |
| Sorrel | light and indignant: long limbs, ears and scarf trailing, always looking back at whoever did it |
| Maelis | deadpan even now: arms crossed over the bell or folded, upright like a falling statue, cape around her |
| Veyra | a knight who refuses to fall: guard up, one knee drawn in, crown held |
| Tavi | all arms and legs, hair standing up, mouth open, half enjoying it |
| Oriane | theatre: one hand on the hat, the other one pleading with the heavens, boots in the air |

Weapons stay in the hand and must look held: the two-handed ones have shared variants (`hammer.tumble`, `hammer.hurtHeavy`, `hammer.ko`), so check who wins in
the lookup (`src/anim/library.js`) and provide what is needed.

## Rules

- Read `docs/ANIMATION_GUIDE.md` first (schema, easing, quality checklist), then `docs/CHARACTER_GUIDE.md`, then one finished character file as an example.
- You own only the clips you add in `src/anim/clips/<id>.js`. Do not touch existing clips, `common.js`, the rig, the skins, the data or the simulation.
- The simulation does not know your poses: hurtboxes do not change. Keep the body around the place where the shared clip has it, so that hits look right.
- No pops: every clip is entered from anything and left into anything. `node tools/anim-audit.mjs --no-report` must pass completely; run `--only pops` while you work.
- `node tools/test-all.mjs anim feet viewer fx purity` passes. Foot slide does not change.
- No per-frame cost: poses only, no new skin layers.

## Definition of done

All 24 clips (four for each of six), reviewed by you on contact sheets: `node tools/sheet.mjs --char tavi --weapon fists --clips tumble,hurtHeavy,wallCling,ko`.
One review sheet per character with the silhouettes side by side, in the scratch folder named in your task.

Report in at most 200 words, as PLAN section 10 describes: what is done, what is weaker than you would like, what you did not do.
