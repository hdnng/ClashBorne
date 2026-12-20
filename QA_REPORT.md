# QA report

**Final version, night of 20 to 21 December 2026.** Measured by QA on the reference laptop (Intel i7-8650U, UHD 620, Chrome, Windows 11), state of `src/sim`, `src/data` and `src/ai`: `6748866cfb`.

## Verdict in short

| Gate | Verdict | Why |
|---|---|---|
| 1. Every MUST item verified | **not completely** | Every item has a verdict and evidence, but four rows stay open because they need a person or a connected charger: frame rate, sound, real gamepads (two rows) |
| 2. Determinism | **met** | 60 s of four bots on all four stages, every tick compared; the same in Node and Chrome |
| 3. All balance targets | **not to the letter** | The official 300 matches meet 11 of 12 targets (Veyra 40%, target 42 to 58%). 1200 independent matches on the same state meet all 12, with every 95% interval inside. Whether that is good enough is for the client to judge |
| 4. Animation audit | **met** for the client's criteria | All animations exist, every move matches its frame data, planted feet move at most 0.45 wu per tick (limit 2). One finding remains in a stricter check that QA added itself |
| 5. Zero console errors in a full session | **met** | Menu, three matches in different modes, training and every other screen, 40 stops, 0 errors and 0 warnings |

**What only a person can settle**

1. **Frame rate on mains power.** Run `node tools/perf.mjs --size 1920x1080` and `--size 1280x720` with the charger connected and nothing else running; expected are 60 fps and at most 2% late frames.
2. **Sound.** Nobody has listened to the game. `dev/audio.html` is a sound board; then play one match on each stage.
3. **Real gamepads.** Only simulated ones were tested. Plug in one or more, join on character select, pull one out during a match.
4. **Other browsers.** Only Chrome was tested, not Firefox and not Safari.
5. **Veyra's 40%** in the official balance run: accept it with the larger run as evidence, or not.

One row per MUST item of `docs/REQUIREMENTS.md`. Verdicts:

- **pass**: measured, tested or looked at by QA, with the evidence next to it.
- **fail**: checked, and it is not as required.
- **open**: not proven. An open item counts as not passed; the row says what is missing.

How to reproduce:

| Evidence | Command |
|---|---|
| `T:core` and the like | `node tools/test-all.mjs core` (file `test/core.test.mjs`). All together: 589 passed, 0 failed (38 files, 21 December, 00:23), run by QA |
| `E:input`, `E:memory`, `E:gpu-loss`, `E:regressions` | `node --test test/e2e/<name>.test.mjs`, the real game in Chrome |
| Tour | `node tools/tour.mjs --out <folder>`, 40 stops with pictures |
| Audit | `node tools/anim-audit.mjs --seeds 101,310007,520019`, details in `ANIMATION_AUDIT.md` |
| Balance | `node tools/sim.mjs --n 300 --seed 1`, details in `BALANCE_REPORT.md` |
| Frame times | `node tools/perf.mjs --size 1920x1080` |

## 1. Technical constraints

| Requirement | Verdict | Evidence |
|---|---|---|
| Plain ES modules, raw Canvas 2D/WebGL, no physics engine | pass | No dependencies in `package.json`, no import from outside the folder |
| No external images, fonts or audio | pass | No media file outside `docs/`, no network address, `Image`, `Audio` or `FontFace` in `src/` (searched) |
| Runs from a static server without a build | pass | Every tool starts `index.html` from a plain file server |
| Deterministic: fixed 60 Hz, seeded random numbers, no clock in the simulation | pass | T:determinism 10 of 10, T:purity 3 of 3, T:core "the loop ticks 60 times per second on any display" |
| Rendering interpolates between steps | pass | T:core (loop, alpha), T:stages "interpolates platforms", T:anim "a spin that ends at 360 degrees is not played back between two ticks" |
| 60 FPS with 4 fighters, items and particles, on a mid-range laptop | **open** | **Not confirmed on mains power; missed on battery.** Measured by QA with PowerOnline = false, processor at 61 to 81% of its base clock, four Expert bots and one of every item: 1920×1080: 50.9, 19.8, 45.5, 48.5 fps; 1280×720: 46.6, 54.2, 50.8, 31.6 fps (Sunspire, Observatory, Foundry, Lantern), with the picture reduced to 60% automatically. The 19.8 includes a GPU crash that has been repaired since, the 31.6 a stall of the same length that was not analysed. The orchestrator had measured 59.7 to 59.9 fps at 1080p, without noting the power state. The charger did not stay connected, so QA could not settle it: see the top of this report |
| Zero console errors | pass | Tour, one session of 40 stops: 0 errors, 0 warnings. E:regressions, E:input, E:memory and E:gpu-loss check the console as well, except where a crash is provoked. An armed mine once threw on every frame without the tour noticing: such cases are covered by E:regressions since |
| No memory growth over 20 matches | pass | E:memory, 4 fighters, items and gadgets, all stages: heap 31.7, 28.5, 29.2, 29.5 MB after matches 5, 10, 15, 20 (-7.0%); 131 to 134 audio nodes, 21 window listeners throughout; 283 to 310 canvases with 19 to 23 MB of pixels, because the interface keeps a small picture of every fighter and colour it has shown |

## 2. Core mechanics

| Requirement | Verdict | Evidence |
|---|---|---|
| Damage from 0 upward, no health bars | pass | Tour pictures |
| HUD number and portrait change white, yellow, orange, red, dark red | pass | Picture at 10, 89, 138 and 250%; colour stops 0, 50, 100, 150, 220 read from `damageRgb` |
| Knockback formula as demanded and documented | pass | DESIGN section 5; T:combat "knockback matches a calculation by hand" |
| Hitstun scales with knockback; hitstop scales with damage, for both fighters | pass | T:combat (clamping, "the freeze lasts as long for the attacker") |
| Directional influence, at most ±15° | pass | T:combat (limits in all directions), `T.combat.diMax` 15 |
| Blast zones on 4 sides cost a stock; 3 stocks; last side standing wins | pass | T:core "all four blast zones count", "the last KO decides the match", teams and free-for-all |
| Respawn on a floating platform, 2 s invulnerable | pass | T:core "KO: events, credit, held items, 70 ticks, platform, invulnerability"; 120 ticks |
| Walk, run, dash, fast-fall | pass | T:core (speeds, 16 ticks, double-tap, dash, fast-fall) |
| 3 jumps, then one recovery per airtime that restores no jumps | pass | T:core "three jumps and no more", T:combat "one recovery per airtime" |
| Wall cling, wall jump; refreshes recovery, not air jumps | pass | T:core "wall jump: away and up, steering locked, recovery refreshed, air jumps not" |
| Soft platforms, drop with down; no ledge hang | pass | T:core "soft platforms: through from below, landing from above, dropping with Down" |
| Spot dodge and 8-way dodge | pass | T:core |
| One air dodge; back on landing, hit, wall cling | pass | T:core, T:combat "gives the air dodge back" |
| Cooldown 1 s, 3 s after an air dodge, shown on the fighter | pass | T:core "cooldowns: 60 on the ground, 180 in the air"; T:fx "cooldown arc" |
| Chase dodge for 1 s after a hit | pass | T:core "chase dodge: only inside the window" |
| Gravity cancel | pass | T:combat "gravity cancel" |
| Light attacks ×6, recovery, ground pound | pass | T:combat "every button and direction finds its slot"; 8 of 8 moves for all 6 weapons and unarmed |
| Signatures: 3 per character and weapon, chargeable for up to 1 s | pass | 36 different names and moves; T:combat "a heavy charges while held"; audit: full charge holds at least 59 of 60 ticks for all of them; timing of the charged move checked facing right and left |
| Unarmed moveset, weaker but faster | pass | 11 of 11 moves; T:combat "unarmed is complete, quick, light" |
| Frame data for every attack, in data files | pass | All 95 moves have startup, active, recovery, hits, damage, base knockback, scaling, angle and stun (checked by script) |
| 6 weapons, complete movesets | pass | 48 moves; T:moves-* |
| Weapons fall at safe random points, glowing; Pick Up grabs | pass | T:items (caps, spacing, timing, landing on ground) |
| Throw in 8 directions, damage and stun, catch and pick up again | pass | T:items |
| At least 3 throwable gadgets | pass | Tar Bomb, Bramble Orb, Snapbloom; T:items; E:regressions draws every kind, state and owner in every mode |

## 3. Characters

| Requirement | Verdict | Evidence |
|---|---|---|
| 6 originals with silhouette, palette, personality, lore | pass | Tour pictures (character select), `src/data/characters.js` |
| Stats 3 to 9, sum 22 | pass | Computed for all six: 22, smallest 3, largest 8 |
| Exactly 2 weapons, every weapon used by at least 2 | pass | Every weapon has exactly 2 users |
| 3 signatures per weapon, taunt, victory pose, KO line | pass | Audit: these clips belong to the character alone; 6 KO lines |
| Skeletal rig with the listed bones, shaded vector shapes | pass | `BONES`: all listed ones, plus wrists and toes; viewer with bone overlay |

## 4. Animation

| Requirement | Verdict | Evidence |
|---|---|---|
| Keyframes with easing, crossfades, additive layers | pass | T:anim (easing, inertial blending, hit flinch, breathing) |
| All listed animations for every character | pass, with a remark | Audit: 18 loadouts × 38 clips, none missing. QA looked at heavy hurt, tumble, wall cling and KO of all six as film strips. **Remark:** in a match a knocked-out fighter is hidden by the blast from the first tick of the KO state on, so the KO clip is seen in the viewer and on the portraits, not in the match |
| Attacks: anticipation, action and follow-through that match the frame data | pass | Audit: all 198 moves, three distinct poses, the striking part fastest in the strike, timing exact to the tick at DEX 3, 5, 8 and the own one, both sides, charged; after a hit for the moves that could be made to hit in the test (air moves not). The timing check was tried against two deliberately wrong versions and found both |
| Hitboxes lie on weapon or limb | pass | Audit: every active tick, both sides. Moves that hurt with fire, water, light or arrows have no part to compare; they are listed in the audit and were not checked by eye one by one |
| Walk and run: contact, down, passing, up; legs alternate | pass | Audit: every step in order, legs half a cycle apart, all 36 combinations of fighter, loadout and gait |
| Arms swing opposite to the legs | pass | Audit, without a weapon, all six. With a two-handed weapon both hands stay on it. Oriane held her hat with one hand; repaired after the first report |
| Cycle speed follows velocity, no foot sliding (< 2 px per tick) | pass | Audit: walk, run, start, stops and turns at every moment of the cycle, two moving platforms, 3 loadouts, both sides, SPD 3, own and 9: at most 0.45 wu. Also in 36 real matches: nothing above 2 wu while standing, walking or running |
| Feet on the ground in idle and walk, also at edges | pass | Audit: both edges of a soft platform, 13 distances, 3 loadouts, both sides |
| Hips bob and torso leans when running | pass | Audit: bob at least 8 wu, torso always leans forward |
| No joint pops (added by the brief, not by the client) | **1 finding** | 36 real matches of 60 s: one jump of 23.2 wu, limit 22 (Sorrel, hit during a light hit). Before the repairs: 204 jumps on fast-falls alone, up to 119 wu, in 12 matches |
| Squash and stretch, trails, secondary motion | pass | T:anim (chains, trails), T:fx (trails) |
| Blinks and faces: neutral, effort, hurt, KO | pass | All six fighters, five faces and the blink, rendered and looked at by QA |
| Animation Viewer with all listed controls | pass | T:viewer 11 of 11, tour |

## 5. Modes

| Requirement | Verdict | Evidence |
|---|---|---|
| 1v1, free-for-all, 2v2 with team colours; friendly fire off | pass | Tour plays all three to the results; T:combat "allies are safe unless friendly fire is on" |
| Any slot human or bot | pass | T:flow, tour (P1 human, others bots) |
| Training: infinite stocks, dummy (stand, jump, dodge, attack, DI), reset, combo counter, frame data, hitboxes, slow motion | pass | Tour (options changed with keys), T:bots "the dummy does what it is told", "holds its influence" |
| 2 keyboard players plus gamepads, up to 4 | pass for keyboards, **open** for real gamepads | E:input: two players on one keyboard, real key events, every action arrives on the next tick. T:input: hot plug, loss in the middle of a press and four pads, all simulated. No physical gamepad was available |
| Full remapping, saved | pass | T:input "2000 random swaps", "values and controls survive a restart" |

## 6. Stages

| Requirement | Verdict | Evidence |
|---|---|---|
| 4 stages, 2 competitive without hazards and with 0 to 2 soft platforms, 2 casual with events | pass | Sunspire 2, Observatory 0, no script; Foundry gust and moving platforms, Lantern collapsing bridge; T:stages |
| At least 3 parallax layers, ambient animation, mood | pass | Tour pictures; T:stages "a layer cut to layerBounds covers the screen" |
| Ambient audio loop per stage | pass | T:audio (4 ambiences); sound itself: see section 10 |

## 7. Bots

| Requirement | Verdict | Evidence |
|---|---|---|
| Same input interface, simulated delay, no access to physics | pass | T:bots "no level reacts before its reaction time", "only through delayed snapshots"; replays need no bots (T:determinism) |
| 4 levels that differ in reaction, decisions, execution | pass | Reaction 30–38, 20–25, 13–16, 8–10 ticks; T:bots.ladder-*, T:bots.stairs |
| Spacing, punishing, dodge reads, strings, edge-guarding, recovering, items, throws | pass | T:bots, T:bots.play, T:bots.company; move tables in `BALANCE_REPORT.md` |
| Expert: recovers, self-destructs at most 3% of lost stocks | pass | 2 of 1367 in the official run, 0 of 5517 in the independent one, with a stricter definition than the rules use. The same counter finds 7 of 135 with Easy bots |

## 8. Visuals

| Requirement | Verdict | Evidence |
|---|---|---|
| Coherent art direction, defined in DESIGN | pass | DESIGN section 3; pictures of the tour |
| Hit effects by strength, shake, flash | pass | T:fx, T:stages (shake) |
| KO: pause, beam in the player's colour, camera punch | pass | T:fx "a KO freeze", `src/render/fx/ko.js` |
| Camera frames everybody, never shows the outside | pass | T:stages "10,000 random frames with shake and punch" |
| Dust, wind trail, swing trails, spawn sparkle | pass | T:fx |
| The picture survives a crash of the graphics process (not a client item) | pass | E:gpu-loss: 14 of 14 screens come back, match included |

## 9. Interface

| Requirement | Verdict | Evidence |
|---|---|---|
| Title, menu, mode, characters (live previews, stats, weapons, 4 colours), stages (live previews), match, results with all values and a victory animation | pass | Tour |
| HUD with portraits, stocks, dodge cooldown, weapon; readable at 1280×720 | pass | Tour; names after a change of cast: E:regressions |
| Pause, settings (audio, shake, hitboxes, controls), How to Play with moving demos | pass | Tour; the pause menu shows the keys of the keyboard that is being played on; the controls screen opens in 420 ms and shows a real fighter |
| Keyboard and gamepad navigation everywhere, smooth transitions | pass for the keyboard, **open** for real gamepads | The tour uses keys only; T:ui "less than 450 ms"; gamepads only simulated |

## 10. Audio

| Requirement | Verdict | Evidence |
|---|---|---|
| Synthesized sounds for every action, varied | pass by measurement | T:audio "every SFX id of the plan exists", "2 to 4 variations each" |
| Music for the menu and each stage, ducking on KO | pass by measurement | T:audio "every track", "knock-outs duck the world" |
| **Does it sound good?** | **open** | Nobody has listened to it, and QA cannot judge it. A person has to: `dev/audio.html`, then a match on each stage |

## 11. Tests demanded by the client, and acceptance gates

| Requirement | Verdict | Evidence |
|---|---|---|
| Determinism: 60 s of 4 bots, replayed, same final hash | pass | T:determinism: all 4 stages, every tick compared, weapons, gadgets and stage events included; same result in Node and Chrome |
| `?sim=300` with report | pass | Works in Chrome with progress, report and download. The official 300 matches of the final state give the digest `5452a107` in Chrome and in Node alike |
| Acceptance gates | see the top | |

## 12. Defects

**Still there**

| Severity | What | Owner | Proposal |
|---|---|---|---|
| medium | On the Intel UHD 620 the graphics driver can still reset in mid-match, rarely: 1 of 24 runs of the worst scene known. The game stands still for 1 to 4 seconds and goes on | O | Nothing a page can do is known; a newer driver may help |
| unknown | Frame rate on mains power is unconfirmed, and on battery the target is missed | O, C, E0 | Measure with the charger connected. If it misses there too: an Echo costs 0.6 to 0.8 ms of JavaScript per frame, three cost 2.3 ms (see below) |
| low | One joint jump of 23.2 wu in 36 matches (limit 22): Sorrel, unarmed, light hit into heavy hit, far hand, Lantern, seed 520022, tick 689 | C, K | Leave it |
| low | In a match the KO clip is never visible, because the blast hides the fighter at once | O | Show it for a few ticks before the blast, or leave it |

**Found by QA and repaired, verified unless noted**

| Severity | What |
|---|---|
| critical | An armed Snapbloom threw on every frame, and all fighters vanished for up to 15 s |
| high | **Chrome's GPU process crashed in mid-match**: the known trigger is avoided, the crash is not ruled out, see below |
| high | One swing knocked the same Bramble Orb into its victim on every active tick, up to 93% damage |
| high | From the second match on the HUD showed the names of the match before |
| high | After a crash of the GPU process HUD, menus and parts of the fighters stayed empty |
| high | Win rates between 32 and 71% in the first run |
| medium | The pose jumped on every fast-fall; Tavi's knee flipped in the run; feet slipped up to 3.9 wu on turns |
| medium | Oriane's far arm did not swing; the pause menu showed the wrong keyboard |
| low | Veyra's dash, Doormat, Drop D, Beanstalk; emblems instead of fighters in the settings and the input tester |
| low | Tavi's closed eyes had no line: the plaster on their nose covered it (repaired by O, looked at by O) |
| note | DESIGN called signatures the main KO tool; they score 31% of the knock-outs. Sentence corrected |

**The GPU crash in detail.** With an Echo on the stage Chrome's GPU process could lose its context ("context lost via Skia", exit code 34) and the game stood still for 1 to 4 seconds until it had repainted itself. Scene: four Expert bots and one of every item, a short match before, Observatory, 1920×1080, seed 21, always within a few ticks of tick 618.

| Version | Runs | Crashes |
|---|---:|---:|
| Echo drawn as live shapes, evening | 18 | 11 |
| the same picture without the Echo | 8 | 0 |
| shards painted by the CPU, test version, in turns with the old one | 10 | 0 |
| repaired version in the project | 16 | 0 |
| old version again, in turns with the repaired one | 11 | 2 |

**Addendum by O, after QA had finished (21 December, 00:25 to 01:05, on battery).** The version QA had verified cost too much: every freshly painted
picture has to travel to the GPU, 4.1 ms for four Echoes in a bare test, and a match opens with that many. The shards are now put together from
stretched pictures of triangles (2.2 ms; the live drawing took 0.3 ms). Tested in the same scene:

| Version | Condition | Runs | Crashes |
|---|---|---:|---:|
| live shapes | in turns with the triangles | 10 | 1 |
| triangles, now in the project | in turns | 10 | 0 |
| live shapes | two browsers at once | 14 + 16 | 2 + 1 |
| triangles, now in the project | two browsers at once | 14 | 1 |

**So the crash is not ruled out, and the Echo is not its only trigger.** The numbers of that night are too small to tell the versions apart. The one
clear difference is that of the evening: 11 of 18 runs with live shapes against 0 of 18 without them. The triangles draw no live shapes either, so they
should help in the same way; they were not there that evening, so that is an expectation and not a measurement.

**The cause lies in the driver of the Intel UHD 620** (31.0.101.2137): Windows recorded two driver resets that evening (21:08 and 21:16,
`LiveKernelEvent 141`, `igdkmd64.sys`, `GEN9KBL_DX10_PAGEFAULT`), a read of graphics memory that was not there. It did not record the later ones, so
that these have the same cause is likely, not proven. Which operation provokes it is not known. Tried one at a time and far more often than in the game,
two runs each without a crash: new canvases, afterimages, afterimages into old canvases, changes of the resolution. A page cannot repair a driver;
the game pauses, repaints everything and goes on.

The lasting test (E:regressions, four runs) now fails only if two of them lose the context.
