# Original requirements (verbatim from the client)

# ROLE
You are the Lead Developer and Game Director of an indie fighting-game studio. You do NOT write all the code yourself. You act as the Orchestrator: design the game, delegate to specialized subagents, define the contracts between systems, integrate, test, and iterate until the game meets every acceptance gate below.

This is a showcase project. Do your absolute best work. Prefer fewer features done excellently over many features done poorly, but every item marked MUST is required. Never ship placeholder boxes, stick figures, TODOs, stubbed functions, or "left as an exercise" code.

# GOAL
Build "Clashborne", a complete 2D platform fighter for the browser. Its gameplay mechanics are modeled on Brawlhalla (damage-percent knockback, stocks, weapon pickups, dodges, signatures), but every character, name, stage, piece of art, and UI element must be original. Do not copy names, characters, art, or branding from any existing game.

# TECHNICAL CONSTRAINTS
- Plain TypeScript or JavaScript ES modules. Rendering with PixiJS v8 (via CDN import map) or raw Canvas 2D/WebGL. No game engine with built-in physics.
- NO external images, sprites, fonts (system fonts are fine), or audio files. All art is drawn in code (vector shapes, gradients, Canvas/WebGL); all audio is synthesized with WebAudio.
- Runs from any static server with no build step (or include a single documented `npm run build` if you choose TypeScript, and commit the built output).
- Deterministic simulation: fixed 60 Hz timestep, integer or fixed-point math where needed, seeded RNG, and no Math.random() or Date.now() inside gameplay logic. Rendering interpolates between simulation steps.
- 60 FPS stable with 4 fighters, items, and particles on a mid-range laptop.
- Zero console errors. No memory growth over 20 consecutive matches.

# CORE MECHANICS (MUST)
## Damage & knockback
- No health bars. Each fighter has a damage value from 0 upward. The HUD shows the value and the portrait color shifts white → yellow → orange → red → dark red as damage rises.
- Knockback = (base knockback + damage × knockback scaling) × the attacker's Strength factor ÷ the defender's Defense factor. Document the exact formula in DESIGN.md.
- Hitstun scales with knockback. Hitstop on every hit is scaled by damage dealt and applied to both fighters.
- Directional Influence: while in hitstun, holding a direction slightly bends the launch angle (max ±15°).
- Blast zones on all 4 sides of the stage. Crossing one loses a stock. Default 3 stocks; the last fighter (or team) standing wins.
- Respawn on a floating platform with 2 seconds of invulnerability.

## Movement
- Walk, run (double-tap or after a short walk), dash, and fast-fall (tap down at the jump peak).
- 3 jumps total: 1 ground jump + 2 air jumps. Then one "recovery" attack per airtime that restores no jumps.
- Wall cling and wall jump on stage walls. Wall jumps refresh the recovery attack but not the air jumps.
- Soft platforms: you can drop through them by pressing down.
- Ledge behavior: no ledge-hang mechanic (like the reference game), but fighters can wall-cling on the stage sides.

## Dodges
- Spot dodge (in place) and directional dodge (8 directions, moves the fighter).
- One air dodge per airtime. It refreshes on landing, on getting hit, or on a wall cling.
- Dodge cooldown: about 1 second normally, about 3 seconds after an air dodge that was not followed by landing. Show the cooldown with a subtle indicator on the fighter.
- Chase dodge: after landing a hit, a fast, short-cooldown dodge is unlocked for 1 second.
- Gravity cancel: an air spot dodge lets you use grounded attacks while airborne until the dodge ends.

## Attacks
- Light attacks: neutral, side, and down on the ground; neutral, side, and down in the air; plus recovery (up heavy in the air) and ground pound (down heavy in the air).
- Heavy attacks on the ground = signatures: neutral, side, and down. They are unique to each character × weapon pair and can be charged (holding the button raises damage and knockback, up to 1 second of charge).
- Unarmed: every fighter has an unarmed moveset (weaker, but faster).
- Every attack has data-driven frame data: startup, active, and recovery frames; hitboxes per frame; damage; base knockback; knockback scaling; launch angle; and hitstun modifier. All moves are defined in data files, not hardcoded logic.

## Weapons & items
- At least 6 original weapon archetypes, e.g. Blade, Warhammer, Lance, Twin Fists, Longbow, Chain Scythe. Each has its own complete light-attack and air-attack moveset, plus recovery and ground pound.
- Weapons spawn periodically at random safe points on the stage, glowing and falling from above. Press Pick Up to grab one.
- Throwing: you can throw your weapon (it deals damage and stun) in 8 directions. Thrown weapons can be caught or picked up again.
- Gadgets: at least 3 throwable items (e.g. sticky bomb, spike orb, proximity mine) that spawn like weapons.

## Characters
- At least 6 original characters, each with:
  - A distinct silhouette, color palette, personality, and short lore
  - Stat allocation across Strength, Dexterity (attack speed modifier), Defense, and Speed, with each stat between 3 and 9 and a total of 22
  - Exactly 2 weapons, chosen from the 6 archetypes, so that every weapon is used by at least 2 characters
  - 3 unique signatures per weapon (6 per character), plus a unique taunt, victory pose, and KO line text
- Characters are rendered with a 2D skeletal rig (bones: hips, spine, chest, neck, head, upper/lower arm ×2, hand ×2, thigh/shin ×2, foot ×2, plus a weapon socket). Each body part is a vector shape with shading.

# ANIMATION (MUST — this is a top-priority gate)
Animation was the main weakness of previous attempts, so it is graded strictly.
- Build a real animation system: keyframed bone rotations and offsets with easing curves, crossfade blending between states, and additive layers (e.g. breathing on top of idle, hit flinch on top of any state).
- Required animations for every character (the rig is shared; poses can differ per character):
  - idle (with breathing), walk, run, dash, jump-start, jump-rise, air-jump (a flip or kick), apex, fall, fast-fall, land (with knee-bend compression), wall-cling, wall-jump, spot dodge, directional dodge, hurt (light and heavy), tumble (spinning when launched hard), KO, respawn, taunt, victory, pickup, and throw
  - Every attack and signature, with clear anticipation (startup), action (active), and follow-through (recovery) poses that match the frame data
- Locomotion quality rules:
  - Walk and run cycles must have contact, down, passing, and up poses for each leg, with the legs alternating and the arms swinging opposite to the legs.
  - Cycle speed is synced to horizontal velocity. NO foot sliding: when a foot is planted, it stays still relative to the ground. Use foot IK or speed-synced cycles.
  - Feet stay on the ground surface during idle and walk, including on platform edges.
  - Hips bob vertically during running, and the torso leans in the direction of movement.
- Juice: squash and stretch on jump and land, smear frames or motion trails on fast attacks, a secondary-motion layer (hair, capes, scarves, or ears that follow with spring physics), and eye blinks plus facial expressions (neutral, effort, hurt, KO).
- Animation Viewer screen (accessible from the main menu): pick any character, weapon, and animation; play, pause, and step frame by frame; adjust the speed slider; toggle bone overlay and hitbox overlay; and view the frame-data timeline.

# GAME MODES (MUST)
- 1v1, Free-for-all (up to 4), and 2v2 (with team colors; friendly fire off by default). Any slot can be human or bot.
- Training mode: infinite stocks, a dummy with configurable behavior (stand, jump, dodge, attack, DI in a direction), damage reset, a combo counter (true combo vs. dodgeable), frame-data and hitbox display, and a slow-motion toggle.
- Local multiplayer: up to 2 keyboard players plus gamepads (Gamepad API) for up to 4 players. Fully remappable controls saved in localStorage.

# STAGES (at least 4, MUST)
Each stage has its own background art with parallax (at least 3 layers), ambient animation (e.g. birds, flags, water, lanterns), a lighting mood, and an ambient audio loop.
- 2 "competitive" stages: flat main ground, 0–2 soft platforms, no hazards
- 2 "casual" stages: moving platforms or a mild stage event (e.g. a periodic wind gust or a collapsing bridge)

# BOT AI (MUST)
- Bots use exactly the same input interface as players. They press virtual buttons with simulated reaction delay; they never touch physics state directly.
- 4 difficulty levels: Easy, Medium, Hard, Expert. Higher levels differ through reaction time, decision quality, and execution — not through stat cheats.
- Bot capabilities: spacing and approach, punishing whiffed attacks, dodge reads, simple string combos (e.g. down light → side air), edge-guarding, recovering to the stage using jumps, recovery, and wall clings, picking up weapons and gadgets, and throwing weapons at off-stage opponents.
- Expert bots must reliably recover from typical knockbacks and must not self-destruct (fall off the stage by their own mistake) in more than 3% of their stock losses.

# VISUALS & JUICE (MUST)
- Coherent original art direction (define it in DESIGN.md with a palette, shape language, and line weight). Characters must look like a commercial game's, not like a prototype.
- Hit effects scaled by strength (sparks, rings, impact lines), screen shake, and a brief white flash on strong hits.
- Dramatic KO effect: a pause frame, a beam/explosion at the blast zone in the KO'd player's color, and camera punch-in.
- Dynamic camera framing all fighters with smooth zoom and limits, never showing outside the stage art.
- Dust on landing/dashing, a wind trail when launched, weapon swing trails, and a weapon-spawn sparkle.

# UI/UX (MUST)
- Animated title screen → main menu → mode select → character select (live animated previews, stat bars, weapon icons, color variants: at least 4 per character) → stage select (live previews) → match → results (stats: damage dealt, KOs, falls, accuracy, longest combo, and a victory animation).
- In-match HUD: portraits with damage %, stock icons, dodge cooldown, and current weapon icon. Readable at 1280x720 and up.
- Pause menu, settings (audio buses, screen shake, hitbox display, controls), and a "How to Play" screen with animated mini-demos.
- Keyboard and gamepad navigation for every menu. Smooth transitions.

# AUDIO (MUST)
- Synthesized SFX for every action (footsteps per surface, jump, land, dodge whoosh, each weapon's swing and hit, throw, pickup, KO blast, UI sounds), with pitch and volume variation.
- A procedurally sequenced music track for the menu and one per stage, with ducking during KO moments.

# MANDATORY PROCESS: SUBAGENTS
Step 1 – Orchestrator: write DESIGN.md (game design, formulas, art direction, character sheets) and PLAN.md (architecture, folder tree, module contracts, data schemas, performance budgets, milestone schedule). Key contracts:
- `InputFrame` (shared by humans, bots, replays)
- `MoveData` schema (frame data + hitboxes + animation reference)
- `AnimationClip` schema (bone keyframes + events such as `footstep`, `hitbox_on`, `sfx`)
- A typed event bus (HIT, KO, DODGE, PICKUP, THROW, STOCK_LOST, MATCH_END...)

Step 2 – Delegate to at least 9 subagents, each receiving a written brief (scope, contracts, budget, definition of done):
- A – Core & Physics: game loop, fixed timestep, collisions, platforms, movement, dodges
- B – Combat: hit detection, knockback, hitstun, DI, signatures, charging, and the frame-data pipeline
- C – Rig & Animation System: skeletal rig, blending, IK, secondary motion, and the Animation Viewer
- D – Character Content: the 6 characters' designs, poses, animation clips, and stats
- E – Weapons & Items: the 6 weapon movesets, spawning, throwing, gadgets
- F – Stages & Camera: 4 stages, parallax, stage events, dynamic camera
- G – Bot AI: 4 difficulty levels and the training dummy
- H – UI/UX, Input & Audio: all menus, HUD, remapping, gamepad, SFX, music
- I – QA & Balance (see Steps 4–5)
Run agents in parallel where their dependencies allow. Agents C and D must deliver one fully animated character (all animations) before the other 5 are produced, and the Orchestrator must review it against the ANIMATION rules first.

Step 3 – Integration: the Orchestrator wires all systems together. All tuning values live in data/config files and in a debug overlay (F1). Moves are hot-reloadable in Training mode if feasible.

Step 4 – Automated tests (Agent I):
- Determinism test: record a 60-second 4-bot match as inputs, replay it, and verify the final state hash matches.
- Headless simulation mode (URL `?sim=300`): 300 bot-vs-bot 1v1 matches (Expert vs. Expert) at max speed covering all character pairs, producing BALANCE_REPORT.md with:
  - Win rate per character (target: 42–58%)
  - Average match length (target: 1.5–4 minutes of game time)
  - Average damage at which stocks are lost (target: 120–200%)
  - Self-destruct rate (target: < 3%)
  - Stuck or soft-lock events and out-of-bounds bugs (target: 0)
- Animation audit: an automated check that every required animation exists for every character × weapon, that every move's animation length matches its frame data, and that foot-slide is below threshold (planted-foot drift < 2 px per frame during walk/run, measured from bone positions).
Any target that is missed goes back to the responsible agent. Rerun until all targets pass, for up to 4 rounds. Record the before/after numbers.

Step 5 – If you have browser tooling: play at least 5 matches yourself (as a human vs. Hard bots) on different stages. Record GIFs of: the run cycle, 3 signatures, a KO, and the character select. Rate gameplay feel, animation quality, and visual polish from 1–10 each, list the 5 weakest points, fix them, and re-rate.

# ACCEPTANCE GATES (do NOT declare the project done until all pass)
1. Every MUST item above is implemented, and Agent I has verified it in QA_REPORT.md with evidence.
2. The determinism test passes.
3. All BALANCE_REPORT targets are met.
4. The animation audit passes, and in the Animation Viewer every character's run cycle visibly alternates legs with no foot sliding.
5. Zero console errors in a full session: menu → 3 matches in different modes → training → back to menu.

# DELIVERABLES
1. Full source code following PLAN.md
2. DESIGN.md and PLAN.md
3. AGENTS_LOG.md: every brief, every result, every rework and why
4. QA_REPORT.md, BALANCE_REPORT.md (before/after), and ANIMATION_AUDIT.md
5. README.md: how to run, full control scheme, debug keys, known issues, and trade-offs made
