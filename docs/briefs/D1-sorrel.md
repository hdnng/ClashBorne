# Brief D1 — Shared clips and the first complete character: Sorrel Windear

This is the gate of the whole project. Five more characters will be built to the standard you set here, and none of them starts before the orchestrator has reviewed every clip of yours.

**You own:** `src/anim/clips/common.js` (from C: keep the gait maths, raise the acting), `src/anim/clips/sorrel.js`, `src/render/skins/sorrel.js`, `src/data/moves/sig-sorrel.js`,
`src/render/fx/sig/sorrel.js`, `docs/CHARACTER_GUIDE.md`.
**Read first:** `docs/ANIMATION_GUIDE.md`, `docs/SKIN_GUIDE.md`, `docs/FX_GUIDE.md`, then `DESIGN.md` §1, 3, 4, 8, 9, 10 (Sorrel), `PLAN.md` §5, §6, §8, §10, `src/data/characters.js`.
Agent E1 animates and tunes the unarmed, Blade and Longbow movesets at the same time (`src/anim/clips/unarmed.js`, `blade.js`, `bow.js`).

## 1. Sorrel's art
A fennec courier: small, slim, quick. Enormous ears (chains, they lag and perk), cream muzzle, big expressive eyes, a two-tailed scarf longer than she is tall, brush tail, satchel with letters sticking out, short jacket, fingerless gloves. Build her from darts and
crescents. She must read from a black silhouette at 60 px height, look appealing at 600 px, and stay on model in every pose. Four palettes (DESIGN §10), each with its own mood, not a hue rotation. Faces for neutral, effort, hurt, ko, happy, plus blink. Her own Longbow
("Airmail", feathered limb tips) and Blade (a courier's sabre shaped like a letter opener).

## 2. Shared clips (every character uses these unless they override them)
`idle walk run dash skid jumpStart jumpRise airJump apex fall fastFall land wallCling wallJump dodgeSpot dodgeDir hurtLight hurtHeavy tumble ko respawn taunt victory defeat pickup throw intro`.
- **idle**: a fighting stance with weight on both feet, breathing that starts in the chest and travels to shoulders and head, a slow weight shift. Never symmetrical.
- **walk, run**: contact, down, passing, up for each leg; arms oppose legs; hips bob; shoulders counter the hips; torso leans forward in the run; hands have drag. Feet do not slide.
- **dash**: explosive low lean, trailing arm, one big push-off. **skid**: weight back, heels dig in, arms catch balance.
- **jumpStart** crouches and loads; **jumpRise** stretches; **airJump** is a flip or a kick, clearly different from the first jump; **apex** floats; **fall** reaches for the ground; **fastFall** dives; **land** absorbs through ankles, knees, hips, spine, then recovers.
- **wallCling** grips with one hand and one foot, head turned to the fight; **wallJump** pushes off.
- **dodgeSpot** slips aside; **dodgeDir** tucks into the direction of travel (use `dodgeDx, dodgeDy`).
- **hurtLight** and **hurtHeavy** snap in 1 tick, then unwind; **tumble** spins with loose limbs; **ko** goes limp.
- **pickup**, **throw** (wind-up, release exactly at tick 4, follow-through), **respawn**, **intro**, **defeat**.

## 3. Sorrel's own acting
Override at least: idle (bouncy, ears scanning, tail swishing), run (light, long strides, ears and scarf streaming), airJump, dash, taunt, victory, defeat, intro, respawn. She is impatient: she taps her foot and glances at an invisible watch if left idle for 6 seconds (an `idle2` clip, if the animator supports it; otherwise put it into a long idle loop).

## 4. Six signatures (DESIGN §10)
Frame data within the budget of DESIGN §8, knockback toward the KO targets, clip, sounds (`sig.paper`, `sig.wind`, weapon swings) and effects composed from the fx element library. Each has a pose you could print on a poster. Anticipation must telegraph the move (it is the opponent's chance to
dodge), the active frames must look like the hitbox, and the recovery must show the commitment. The charge pose holds and trembles.

## 5. Quality checklist, per clip
Line of action in every key pose · silhouette readable with no interior detail · anticipation opposite to the action · hips lead, then chest, arm, weapon · arcs, not straight lines · overlap: head, far arm, ears, scarf, tail arrive late · a hold of 2–3 ticks on the strongest
pose · settle, no dead stop · feet planted or clearly airborne, no sliding · both elbows and both knees bend the natural way · far limbs visible enough to count four limbs.

**Work loop for every clip:** render the sheet with `tools/sheet.mjs`, open it, write down what is wrong against the checklist, fix, render again. Two passes minimum, more for run, idle, land and the six signatures.

## 6. Character guide
When Sorrel stands, write `docs/CHARACTER_GUIDE.md` (under 200 lines) for the five agents who build the other characters: the workflow that worked, how to set proportions and style parameters, how to build a head, torso, cloth chain and weapon skin, how to choreograph a signature from phase
times, pitfalls you hit, and a checklist. This guide decides how good the other five will be.

## Done when
Every required clip of Sorrel exists for unarmed, bow and blade (E1 delivers the weapon movesets), four palettes look good, `node --test` still passes, the frame cost stays within budget, and you deliver review sheets in the scratch folder:
`review-locomotion.png review-air.png review-reactions.png review-acting.png review-sigs-bow.png review-sigs-blade.png review-palettes.png review-run-strip.png`.
