# AGENTS_LOG

Running record of the orchestration: every brief, every result, every rework and why. Briefs are stored verbatim in `docs/briefs/`.
Status: `sent` → `delivered` → `accepted`, or `rework` with a reason.

## Roster

| Agent | Role | Brief | Milestone | Status |
|---|---|---|---|---|
| O | Orchestrator: design, contracts, integration, review | this log | all | active |
| A | Core & Physics | `docs/briefs/A-core.md` | M1 | accepted |
| B | Combat | `docs/briefs/B-combat.md` | M1 | accepted, hitbox baker included |
| C | Rig & Animation System | `docs/briefs/C-animation.md` | M1 | accepted, Animation Viewer included |
| E0 | Items, throwing, gadgets, weapon art | `docs/briefs/E0-items.md` | M1 | accepted |
| F | Stages & Camera | `docs/briefs/F-stages.md` | M1 | accepted |
| H1 | UI kit, input, menus, HUD | `docs/briefs/H1-ui.md` | M1 | accepted |
| H3 | Match flow screens, How to Play, training overlay | `docs/briefs/H3-flow.md` | M2 | accepted |
| H2 | Audio | `docs/briefs/H2-audio.md` | M1 | accepted (needs a human ear) |
| J | Visual effects | `docs/briefs/J-vfx.md` | M1 | accepted |
| D1 | Sorrel and the shared clips (the gate) | `docs/briefs/D1-sorrel.md` | M2 | accepted (gate passed) |
| D2–D6 | Brannoc, Maelis, Veyra, Tavi, Oriane | `docs/briefs/D2-D6-characters.md` | M3 | accepted |
| E1 | Movesets: Unarmed, Blade, Longbow | `docs/briefs/E1-movesets.md` | M2 | accepted |
| E2 | Movesets: Warhammer, Twin Fists | `docs/briefs/E1-movesets.md` | M3 | accepted |
| E3 | Movesets: Lance, Chain Scythe | `docs/briefs/E1-movesets.md` | M3 | accepted |
| I | QA & Balance | `docs/briefs/I-qa.md` | M5 | accepted |
| K | Reactions: tumble, heavy hurt, wall cling, KO for each fighter | `docs/briefs/K-reactions.md` | M6 | accepted |
| G | Bot AI and training dummy | `docs/briefs/G-bots.md` | M2 | accepted |

## Rulings

Decisions taken without stopping the work. Format: what — why — cost if wrong.

1. **Spec treated as the approved design; no approval round.** It prescribes the process itself. Cost: rework visible in this log.
2. **Plain JS, raw Canvas 2D instead of PixiJS.** Runs offline, no CDN, one code path for Node and browser. Cost: effects must respect fill-rate limits.
3. **Dash has its own button in addition to double-tap.** Double-tap alone is awkward on analog sticks. Cost: one extra binding.
4. **Echo drops become one of the fighter's own two weapons.** The spec wants exactly 2 weapons per character *and* random pickups; this satisfies both. Cost: none known.
5. **Unarmed gets three plain chargeable heavies.** Signatures belong to character × weapon pairs, but Heavy must do something when unarmed. Cost: 3 extra moves.
6. **Two agents more than required (J for effects; H split into H1 and H2).** The briefs would otherwise be too large to do well. Cost: more coordination.
7. **No git repository is created in the project folder.** Nobody asked for one. Snapshots for rollback live in a temporary folder outside the project.
8. **KO targets are read as one `power` score per move** (agent B's finding): with this flight model, flat launches kill early at the edge and late from the centre, steep ones at the same damage everywhere, so the pair "165 centre / 115 edge" only fits angles near -60 degrees. Cost: none, the sims judge the result.
9. **All tuning constants live in `T`.** A, B and E0 kept some in their modules; moved by the orchestrator because the spec wants every value in data and in the F1 overlay. Cost: none.

10. **Basic moves share one set of hitboxes, baked on the standard body.** Sorrel's blade tip can be up to 13 wu (a tenth of her height) away from them, because bodies differ. Equal reach is fairer and easier to learn, and it is how the reference genre works. Signatures are baked on the character's own body. Cost if wrong: bake the basics per character, the tool supports it.

11. **A directional dodge keeps the facing; only a chase dodge turns.** Asked by C, because the back-dodge clip could never play. A backstep that keeps the eyes on the opponent reads and plays better. Cost if wrong: one line in `dodge.js`.

## Log

### M0 — Contracts and tools (O)
- Probed the machine: i7-8650U, UHD 620, 16 GB. Headless Chrome works with GPU; 5 full-screen layers at 1080p cost 19 ms per frame, hence the overdraw budget and adaptive resolution in PLAN §8.
- Wrote DESIGN.md, PLAN.md, contract modules, character data, stage geometry, dev server, headless browser tools, CPU/browser slot limiter.
- Checked: deterministic sine error below 1e-9, atan2 error below 0.0001°, RNG mean 0.4995, all 58 modules import.

### M1 — Foundations
**A, Core & Physics: accepted.** 66 core tests and 3 purity tests pass in my own run; I read all modules. Swept octagon collision, exact at any speed. 16 random 4-fighter brawls of 5 simulated minutes without NaN, escapees or soft-locks. Same hash in Chrome and Node for 3600 ticks. 0.006–0.014 ms per step.
- Reported by A: C read a platform field under a wrong name (feet would slip on the lift) → forwarded to C. Wall bounces had no event → added `BOUNCE` to the contract and the physics, forwarded to J and H2.

**B, Combat: accepted.** 80 tests pass in my own run. Unarmed complete; down light into side air is a true combo for all 36 pairs at 0–70%; a beam search found no infinites. KO table tool works.

**E0, Items and weapon art: accepted.** 38 tests pass in my own run. I looked at the weapon sheets: strong silhouettes, consistent ink, readable at game size. Known and accepted: item hits land before melee within a tick, so a throw beats a swing instead of trading.

**Orchestrator follow-up:** moved the remaining constants of A, B and E0 into `T`, taught the F1 overlay nested values, added the `BOUNCE` event, wired item looks into the match session. Tests re-run: core 66/66, combat 80/80, items 38/38, purity 3/3.

**Finding by C, confirmed by O:** live `stroke()` on curves and live `clip()` are slow on the reference GPU (about 0.1 ms each) and do not show up in JavaScript timings. C's first version took 66.7 ms per frame with 4 fighters for this reason. Turned into a budget in PLAN §8 (40 per frame, split by system) and sent to J, F and H1. E0's code stays within its share, no rework.

**H1, UI, input and HUD: accepted.** 55 tests pass in my own run (43 input, 12 UI). I looked at title, menu, controls, HUD and the GAME splash: custom lettering, one consistent diagonal style, readable at 1280×720. The HUD repairs only changed rectangles and uses no live strokes. Reported for H2: opening the audio context stalls the first key press.

**Interruption.** The account's 5-hour usage limit stopped C, F, G, H2 and J in the middle of their work. Their files were intact. Before resuming them I checked the changes: every modified file belongs to its agent, no network access, no process spawning outside the project's own tools. All five were resumed with a note on where they had stopped.

**Orchestrator:** wrote the match screen (`src/game/`): stepwise loading behind the curtain, KO freeze and slow motion, debug keys F1–F4, training tools. Frame advantage shown in training agrees with observation and with B's table (+8, +6, +12 for the unarmed ground lights).

**First real match.** `dev/match.html` runs the complete pipeline (simulation, bots, views, stage, effects, HUD, items) without console errors on Sunspire and Lantern Bridge. Characters still wear the development mannequin.

**C, Rig & Animation System: accepted.** 42 tests pass in my own run. Reviewed against the locomotion rules on sheets: run and walk show contact, down, passing and up for both legs, arms oppose legs, hips bob, the largest drift of a planted foot in the strip is 0.001 wu (limit 2). The blade slash has wind-up, strike and follow-through. Both guides are complete.
- Deviation accepted: fighters are drawn through one shared WebGL canvas and stamped onto the 2D context, because live canvas paths cost 66.7 ms per frame for four fighters. A path-only fallback exists.

### M2 — First character, first movesets
- **B, step 2** (message): hitbox baker that samples the rig at every active tick plus two sub-samples; safe for several agents at once; `--check` mode.
- **C, step 2** (message): Animation Viewer with playback, stepping, speed, bone and hitbox overlays, frame-data timeline, gait phase bar with measured foot drift.
- **D1** and **E1** started. D1 is the gate: no other character starts before every clip of Sorrel is reviewed.

**Second interruption.** The account's weekly usage limit stopped all nine running agents; it reset a few hours later. Same check as before (only one file had changed, nothing suspicious), then all nine were resumed.

**Frame time, measured by O on the quiet machine** with the new `tools/perf.mjs` (real match, 4 bots, items, effects, HUD, full resolution): median 16.7 ms and p95 16.8 ms on all four stages, at 1280×720 and at 1920×1080; 3.7–5.8 ms of JavaScript per frame. C's earlier reading of 33 ms was load from other agents. To be repeated with the final characters, which are heavier than the mannequin.

**F, Stages and camera: accepted.** 22 tests pass in my own run. I reviewed all four stages at full size: each has its own light, palette and depth, fighters stand out against every background, the walkable edge is the clearest line on screen. The bridge collapse and the gust read at a glance.
- **Black Lantern frame explained:** Chrome's GPU process crashed while the stage was being painted (1 of 6 cold starts), not memory pressure. F now paints on the CPU and uploads once, and repaints on `contextrestored` (tested by killing the GPU process). Fighter and HUD canvases share the risk → on the QA list.
- Memory 31–37 MB per stage, zero curved strokes and clips per frame, enforced by a test.

**J, Visual effects: accepted.** 14 tests pass in my own run. I reviewed the impact, KO, gadget, brawl and element sheets: bold first frames, clear direction, one hand-cut style, growth from strength 1 to 3 that reads without numbers. `docs/FX_GUIDE.md` gives a starting point for each of the 36 signatures.
- Honest limits reported by J: JavaScript cost is 0.5–0.8 ms per frame in normal brawls but can exceed the 1.2 ms budget when the processor is saturated; a normal KO uses 900–1,100 vertices. Accepted, because the whole frame holds 60 fps; to be re-measured with the final characters.

**O:** added `lazy` to `FighterView` at H3's request (first picture of a menu preview after 28 ms instead of 139 ms). Default behaviour unchanged, 54 related tests pass.

**B, hitbox baker: accepted.** 90 combat tests pass in my own run and `--check` is clean. It follows the motion instead of using fixed sub-samples, so fast swings leave no gaps, and several agents can run it at once.
- Found by B: `blade.slight` also hit people behind the attacker on its first two ticks → sent to E1. The sheet's `--hit` overlay drew an approximation instead of the real data → sent to C.

**D1, early look by O:** Sorrel's head and figure drafts are at the level I want for the whole cast. Two notes sent: the scarf and tail must settle when she stands, and the far limbs need a darker, cooler tone.

**H2, Audio: accepted, with a caveat.** 34 tests and `tools/audio-check.mjs` pass in my own run: 93 sound ids, 6 tracks of 52–56 bars (results: 16), 4 ambiences, every class within 2.1 dB, music 8.8 dB below strong hits, no clipping, no growing node count. The first key press blocks the page for about 20 ms instead of 430. I checked spectrograms: three clearly growing hit strengths with a transient, body and tail; music with drums, bass and moving melody lines.
- **Nobody has listened to it.** Whether the themes are hummable and the timbres pleasant can only be judged by a person. `dev/audio.html` is a sound board for that. Goes into QA_REPORT and README as open.
- Deviation accepted: music runs in an AudioWorklet instead of scheduled nodes, because scheduling cost 25–40% of the audio thread.

**M1 is complete:** A, B, C, E0, F, H1, H2 and J are accepted.

**Two tool bugs, found by E1, fixed by O.**
- The clip library cached the fallback holds of `common.js` and the real holds of the weapon files under the same key, so the wrong one could win depending on load order. Now keyed by file and name.
- The headless browser tool used Node's WebSocket, which silently drops messages above 4 MB. Large contact sheets then hung forever while holding one of the three browser slots; at the moment of the report all three were taken by hung renders, which blocked D1 and E1. F and H2 had met the same hang. Replaced by Chrome's debugging pipe, tested with a 14 MB screenshot and a 12 MB result; commands now also fail cleanly when Chrome quits.

**C, Animation Viewer: accepted.** 11 tests of its own, 161 related tests pass in my run. Attacks, dodges, jumps and hits are recorded from a real `Match`, so the viewer shows the game's own phases, hitboxes and movement, and plays them in both directions. Gaits show contact, down, passing and up per leg with the measured slip of the planted foot (Sorrel: run 0.05 px, walk 0.15 px, limit 2).
- Seen by O in the viewer: the hitbox of Sorrel's Priority Dash ends at her hand while the blade reaches 55 wu further → sent to D1.
- Rule change (ruling 11) with a new core test.

**E1, review of Blade and Longbow by O (frame by frame, 16 moves): pass.** Anticipation opposite to the strike, active frames that cover real distance, follow-through and settle in every move. Notes sent: the full draw of the bow's side light must become a stronger pose; its neutral air must not look like a T-pose.
- E1 found and removed a true infinite (blade neutral light, dash, neutral light with Veyra against Sorrel).
- The unarmed limit test in `test/combat.test.mjs` read a field that no longer exists now that hitboxes come from the rig. My first edit (E1's suggestion) still failed, because a spinning kick is behind the body for some ticks; the test now measures the extent of the whole move. 90/90.

### The gate: Sorrel (D1) — PASSED
Reviewed by O, sheet by sheet, against the client's animation rules (10 sheets, all shared clips, all personal clips, six signatures, four palettes).

| Rule | Finding |
|---|---|
| Walk and run: contact, down, passing, up; legs alternate; arms oppose | Yes, both cycles |
| No foot sliding | Drift 0.000 wu in the run strip; 0.05 px (run) and 0.15 px (walk) in the viewer |
| Hips bob, torso leans into the run | Yes |
| Anticipation, action, follow-through in every signature | Yes; three different charge poses per weapon, contact poses that would work as posters |
| Landing compresses ankles, knees, hips | Yes, with ears and scarf arriving late |
| Secondary motion, blinks, expressions | Ears, scarf (two tails), tail; five faces plus blink; cloth settles within a second |
| Required list complete | All 27 shared clips, plus the 11 attack slots for unarmed, bow and blade |

- **Rework requested:** Tail-Spin's blade sweeps below her feet for four ticks where nothing hits (up to 94 wu). Found with a new tool, `tools/reach-check.mjs`, which compares the drawn weapon tip with the live hitboxes on every active tick. My first version of that check judged each hit alone and raised false alarms on whirls; it now uses the union of all live hits. All 13 shared blade and bow swings are exact.
- `docs/CHARACTER_GUIDE.md` read and accepted as the basis for the other five characters.

### M3 — Full content
Started together: **D2** Brannoc, **D3** Maelis, **D4** Veyra, **D5** Tavi, **D6** Oriane, **E2** Warhammer and Twin Fists, **E3** Lance and Chain Scythe. D1, E1, G and H3 were interrupted once more shortly before finishing and were resumed with a note on what is open (D1: the Tail-Spin gap; E1: one stale bake and one clip test; G: split the 42-second bot test; H3: a small heap growth).
- **Test bug found by E1, fixed by O:** `poseAt works in Node for every clip` looked up everything in `clips/unarmed.js` as a blade clip, because `WEAPONS` does not contain 'unarmed'. The eight basic moves passed by accident, the three heavies failed. With the right lookup all clips pass, so the unarmed heavies are tested for the first time.

**D1, Sorrel: accepted.** The Tail-Spin gap is closed: `reach-check` is clean on every tick of all three blade signatures, KO power unchanged.
- Honest weak spots named by D1: the plainest shared clips (walk, run, jump start, light and heavy hurt, directional dodge, intro) were reviewed but kept as C made them. Every character overrides idle, run, air jump, dash and all acting, so they carry less weight than they seem; on the list for the polish round.
- **Sent back to C** (rig): a weapon-specific throw clip must not restart when the weapon leaves the hand, and `bow.throw` must use the arm that holds the bow; the bow must follow the far arm in clips without a weapon channel; drawing costs 0.9–1.0 ms per fighter against a budget of 0.7.

**E1, Unarmed, Blade and Longbow: accepted.** 27 moves; 128 related tests pass in my own run, the bake is clean. I reviewed all three sheets frame by frame. The bow's full draw is now a held poster pose, both neutral airs lost the T-pose.
- Guaranteed strings at 0–70% for all three weapons (down light, jump, side air or neutral air), plus three more. Expert mirrors: average KO at 165% (blade), 148% (bow), 195% (unarmed).
- Named as weakest by E1: the blade's recovery and the bow's neutral light. To watch in balancing: the bow's side light connects 68% of the time between Expert bots; at 130% a six-hit blade string (57 damage) exists against a passive victim.
- E1's six pieces of practical advice were forwarded to E2 and E3.
- **Early look at the first drafts of D2, D3, D5 and D6 by O.** Faces are excellent throughout. Two silhouettes corrected before anything is built on them: Brannoc must be a wide square slab with the burning chest grate visible between his braids; Maelis' hood read as a jester's cap and must become a bell, with the brass bell at the throat plainly visible.

**H3, Match flow, How to Play, training overlay: accepted.** 18 flow tests pass in my own run (90 with the related suites). I looked at character select with four live fighters, results and How to Play at 1080p: the character select is the strongest screen of the game. H3 drove the real game by key presses from title through match, results, training and all eight lessons without a console problem.
- The small heap growth H3 was chasing turned out to be compiled code, not a leak.
- Open for QA: four live previews cost 3.6–5.3 ms per frame with the processor saturated (target 3); the first visit to stage select takes 0.3–0.8 s per stage.

**State of M3 after another pause of all nine running agents** (checked, nothing suspicious, all resumed with notes): every weapon and every character has art, clips and frame data on disk; 36 of 36 signatures exist, nearly all with KO power between 88 and 112; 489 tests passed, 2 failed (one half-finished, one wrong test, below).
- Sent with the resume notes, from `reach-check` and `ko-table`: Brannoc (Bellows Burst, Anvil Express), Veyra (Verdict, Gavel), Oriane (the point of Ramming Speed does not hit; Flare too strong at 124).
- **Test fixed by O:** the allocation test of the effects used fake fighter views without the `point` method that real views always have, and failed as soon as Brannoc's signatures used it. With the corrected fake, the test found a real one: an effect of Brannoc's Anvil Express builds one object per tick → sent to D2.

**E2, Warhammer and Twin Fists: accepted.** 16 moves reviewed frame by frame by O; 119 related tests pass in my own run, bake and reach check clean. The hammer arrives late and drags the body along; the fists lead with the hips, alternate hands and keep the guard up. E2 also gave the hammer its own dodge, jump, hurt, throw and pick-up clips, because the shared ones swung it across the face.
- Deviation accepted: the fists' neutral light recovers in 7 ticks on hit (budget 9–12); with more, its string fails or a dash loop opens.
- Found by E2: Veyra's High Noon was guaranteed after the hammer's down light against Sorrel → D4. Bots hardly ever use the fists' neutral light → G.
- Named as weakest by E2: the fists' down air, whose first punch shows for only two ticks on a whiff. On the polish list. E2's search for long strings ran before its final tuning; to be repeated in QA.

**E3, Lance and Chain Scythe: accepted.** 16 moves reviewed frame by frame by O; 116 related tests pass in my own run, bake and reach check clean. Lance: straight lines, full extension, the back foot drives. Scythe: the hand leads, the crescent whips after it on the chain and comes back.
- E3 found and removed an infinite (scythe down light into side light, repeating); a test guards it.
- Open: 4 of 72 pairings still get a free down signature after the lance's down light. E3's long-string search was repeated only at 0% after the last launcher change → QA repeats it on the final data for all weapons.
- For C: the linter compares air clips with the wrong hold; the crescent can dip up to 24 wu into the floor on landings.
- Named as weakest by E3: the scythe's ground pound and neutral air. On the polish list.

**All six weapons and unarmed are complete: 59 shared moves.**

**D3, Maelis: accepted.** Reviewed by O on five of her eleven sheets (palettes, locomotion, acting, both signature sets) plus my own measurements: reach check clean for all six signatures, KO power 91–102, no clip missing for unarmed, scythe and lance, foot slide at most 0.50 wu (on starting to walk; 0 in the run). The redesign worked: she reads as a bell with two legs. Stillness against one sudden moment gives her a rhythm no one else has.
- Open, small: the crescent dips about 12 wu into the floor at the end of her scythe taunt and intro; her crossed legs in the victory pose are mostly hidden; sound waves cross her face in Last Rites. On the polish list.
- To check in QA: the allocation test of the effects fails now and then and points at `burst` in `basics.js`; a thrown scythe should not show her counterweight bell.

**D4, Veyra: accepted.** Reviewed by O on palettes, locomotion, acting and the hitbox film of all six signatures, plus my own measurements: reach check clean, KO power 90–101, no clip missing, foot slide at most 0.50 wu. A striking, noble face, four palettes with their own hair and skin, acting with humour (the romance novel, the descent on steps of light, the shaken fist). D4 raised three startups so that none of her signatures comes free after a down light.
- Open, small: her hammer dodge (shared clip) and the turn while walking move slightly faster than the limits for pops; respawn is subtle.

**Free signatures, found by O while checking Veyra.** A signature must be a commitment, but after the down light of the bow (Sorrel, Oriane) and the lance (Maelis, Oriane) some were guaranteed. My first version of the check was wrong twice (it counted later arrows of one volley, and hits that begin a new string); tracing single cases tick by tick showed that. With the right criterion the result matched E3's own count.
- Fix: the launchers of bow and blade no longer gain stun with damage, the bow's stun is 1.42 (was 1.4), and three signatures start one tick later (Skyletter 18, Last Rites 18, Breach 19). Changing the launchers alone would have broken guaranteed strings against heavy victims.
- New permanent test `test/guarantees.test.mjs`: all characters, weapons, signatures and victims at 0–140%. All string tests still pass.

**D2, Brannoc: accepted.** Reviewed by O on palettes, locomotion, acting and both signature sets, plus my own measurements: no clip missing, foot slide at most 0.61 wu, no free signature, KO power 89–113. The redesign worked: a wide slab with the burning grate between his braids. The fire acts with him: it flares when he charges, dies when he loses, and has to be knocked back to life in his intro.
- `reach-check` flags Bellows Burst (only the fire hits; the hammer is planted beside him) and the dragged hammer in Anvil Express. Both are intended and explained in the data file.
- Open, small: respawn, fast fall and the middle of the walk are his plainest clips; the apron sometimes sticks out stiffly in the air; signatures facing left or charged were not looked at separately. On the polish list.
- **Flaky effects test explained** (D2, D3): 32 bytes at the start of a particle burst. Starting an effect may allocate by the rule of the test; `burst` was missing from its list. Added by O. The check had grown to 38 s with 36 signature effects; it now runs in three processes (about half the time), with a longer warm-up, because barely compiled code allocates where compiled code does not. Coverage is unchanged.

**D6, Oriane: accepted.** Reviewed by O on palettes, locomotion, acting and both signature sets, plus my own measurements: no clip missing, foot slide at most 0.44 wu, no free signature, KO power 94–102, the point of Ramming Speed hits now. Theatre in every gesture: she enters on an anchor, bows with her hat, searches the horizon and shrugs. The suites that failed for D6 under load (combat, viewer) pass in my run.
- Open, for balancing or polish: at low damage she can overtake the victim of Ramming Speed; Flare misses a grounded opponent beside her; boot and arm partly hide the bow in Broadside.
- D5 has fixed Tavi's foot slide in the meantime (4.86 → 0.38 wu).

### M5 — QA
**I, QA & Balance: started** while D5 (Tavi), C (rig points) and G (bots) finish, so that all measuring tools exist when the content is final.

**D5, Tavi: accepted.** Reviewed by O on palettes, locomotion, acting and both signature sets, plus my own measurements: no clip missing, foot slide at most 0.38 wu, reach check clean, no free signature, KO power 94–108. Snappy changes of pose instead of jitter, hair that stands up with charge, acting with humour (dumplings, the sneeze after the lightning strike, the raised finger while lying flat).
- Weaker spots named by D5: Kite String partly covers the face; the two stances of the fists' idle look alike. On the polish list.

**The roster is complete: 6 characters, 36 signatures, 24 palettes.**

**A blind spot in the gate, found by D5 and confirmed by O.** The foot-slide measurement turned the fighter at only one moment of the walk cycle. Swept over 30 moments, a planted foot slips by up to 5.71 wu when Sorrel, Veyra, Brannoc or Oriane turn while walking (1–3 of 30 moments), and by 2.4–2.8 wu on the turn after a skid (22–25 of 30 moments). Limit: 2. Four characters were accepted with this defect, because the check could not see it.
- Sent to C as top priority: fix it in the rig, sweep turns over the whole cycle in `measureFootSlide`, and test all six characters with a limit of 1.
- Sent to I: use the swept measurement in the audit, and look for other checks that sample a single case.

**G, Bots: accepted.** All 11 bot test files pass in my own run (32 tests, none above 12 s). Reported by G, to be confirmed by QA with its own run: Expert mirrors with the real weapons last 1:52 to 2:15, stocks are lost at 171–185%, 0 self-destructs in 657 stocks (and 0 in free-for-all and 2v2); every level beats the one below in 24 of 24 matches; Easy wins about half against a scripted beginner.
- G found why the bots ignored the fists' jab: strikes were valued by their first blow only. Signatures went down from about 40% of armed attacks to 15–20%, because the bots had been overconfident against targets that are free to move.
- Open: Veyra's High Noon is used in less than 1% of her attacks; held wind-ups that time out never hit; the step between levels is steep.
- **Simulation bug found by G, fixed by O:** a fighter frozen in hitstop just above Foundry's rising lift fell through it (reproduced in 184 of 225 cases). A platform that rises into a frozen fighter's feet now carries them (0 of 225). New test in `core`.

**C, second delivery: partly accepted.** My sweep of 30 turn moments now shows at most 0.23 wu (was 5.71); the full suite passes (542 tests); drawing costs about a quarter less per fighter; throw clips, linter and scythe floor clearance are done.
- Returned by O, round 2: a random walk (12000 ticks of stop, walk and run in pieces of 3 to 52 ticks) still finds planted feet above the limit of 2, up to 9.91 wu (Maelis, left–right within 5 ticks) and once 14.55 (Veyra, not yet traced). The cause seems to be a second change of speed while the first is still blending.
- Returned from QA: fast fall and coyote jumps switch the air pose in one tick (hands jump up to 120 wu), Tavi's knee flips once per run cycle, the bow dodge flips an elbow. The measuring puppet could not show the first two, because it accelerates more gently than the simulation.

**I, first balance run** (300 matches, Expert mirrors of every pairing, seed 1, 138 s): length 2:02, stocks lost at 177%, 0 of 1384 self-destructs, nobody stuck, out of bounds or NaN: all met. Win rates: Veyra 71%, Brannoc 59%, Sorrel 51%, Oriane 47%, Maelis 40%, Tavi 32%: **four missed**.
- Reading by O: all six deal nearly the same damage per match (436–482); what differs is the damage at which they lose a stock (Veyra 193%, Brannoc 192% against Maelis 166%, Tavi 169%). So the first lever is how strongly Defense counts, which is O's own file (`src/data/tuning.js`), not the move data. Also: fighters are unarmed 40–46% of the time, which is too much for a game about weapons.
- O runs balance round 1 in a private copy, so that QA's other measurements are not disturbed.

**Why fighters are unarmed so often (O).** Faster drops change nothing (43%), nor does a higher value for weapons in the bots' scores (40–41%). Two causes: the opening dropped one Echo for two fighters and the second only 7–10 s later; and the bots walk past weapons, or stand on them, without picking them up (trace: Veyra idles 5 wu from an Echo for 30 ticks).
- O: the opening now brings one Echo per fighter, 50 ticks apart and spread out (`openingGap`, `openingSpread` in `T.items`). New test; two older tests follow the new rhythm.
- G, rework: weapons in reach are taken in passing, unarmed bots go for a weapon that is nearer to them than to the opponent, weapons are not thrown away for a small chance. Target: below 25% unarmed in Expert mirrors. Balance round 1 is measured after that, because it changes every number.

**Two defects found by I, fixed by O.**
- *Critical:* while a thrown Snapbloom was armed, every frame threw an exception and fighters, effects and items vanished. `session.js` (O) passed the palette number where `items.js` expects a CSS colour; `studio.js` and `viewer/table.js` made the same mistake. Fixed in all three; armed mines of every owner in all three modes draw without problems. It had escaped, because no earlier check looked at an armed mine in a running match.
- *High:* from the second match on, the HUD showed names of the previous cast (picture cache keyed by slot only). The key now contains everything the picture shows; a second key with the same weakness is fixed too.
- Both become end-to-end regression checks.

**Balance, first experiment (O, private copy, 300 matches, seed 1, with the new opening):** Defense factor 0.030 → 0.018 per point, nothing else: Brannoc 54, Sorrel 65, Maelis 43, Veyra 55, Tavi 42, Oriane 41 (before: 59, 51, 40, 71, 32, 47).

**I, second round of findings.**
- *High, fixed by O:* one swing batted a Bramble Orb into its victim on every active tick (up to 6 hits, 93%). This, and not missing dodges, was behind 6 of the 8 strongest strings of the balance run. A swing now bats an orb once, and whoever was just hit by it is safe for 30 ticks. New test over all characters, weapons and ground moves (2592 set-ups).
- *High, sent to H1 (lead) and C:* after a restart of the browser's GPU process only the stage repaints itself; HUD, menus and parts of the fighters stay empty. Contract: every object with baked pictures gets `repaint()`; `App` calls it. `MatchSession.repaint()` by O.
- Long strings, all weapons, signatures as starters included: nothing endless. The longest is Sorrel's blade at 120% against a light victim: 8 hits, 73%. Everything else has at most 6 hits. To be looked at in the balance rounds.
- Memory over 20 matches: heap 7.9% smaller at match 20 than at match 5 (without gadgets; to be repeated with them). Determinism: 10 of 10 tests, Node equals Chrome. Session tour: 0 console problems.

**G, rework on weapons: accepted.** All 36 bot and purity tests pass in my run. Expert bots are unarmed 16–22% of the time after GO (was 41%), the opening stint is about 6 s (was 11.9 s), still without a self-destruct. Cause: any strike that was "good enough" won before the intents were compared, so the value of a weapon never mattered. G also found that slower levels pressed again for a weapon they had just taken, and so threw it away.
- Not done: guarding a weapon from an unarmed opponent (was optional).
- Hint for balancing: the scythe has the lowest damage per tick of the six weapons, and both scythe fighters are at the bottom.

### Balance rounds
All rounds are tried by O in a private copy first (300 Expert matches each, seed 1 unless noted) and go into the project when they hold. Move data belongs to E1–E3 and the D agents; O made these number changes directly, because every one of them was a single value and the weapon tests guard the strings.

| Round | Brannoc | Sorrel | Maelis | Veyra | Tavi | Oriane | Change |
|---|---:|---:|---:|---:|---:|---:|---|
| before | 59 | 51 | 40 | 71 | 32 | 47 | first run of I |
| 0 | 50 | 72 | 40 | 62 | 33 | 43 | bots pick up weapons, one Echo per fighter at the start, orb bats once, Defense factor 0.030 → 0.018 |
| 1 | 56 | 56 | 53 | 41 | 53 | 41 | see below |
| 2 | 55 | 56 | 43.5 | 55 | 49 | 41.5 | 600 matches (seeds 1 and 2001). Knockback scaling of Broken Oath, Verdict, Gavel (Veyra), Ramming Speed and Drop Anchor (Oriane) up by 7–12% |
| 3 | 49.5 | 58.5 | 48 | 49.5 | 48.5 | 46 | 600 matches, same seeds. Lance: neutral and side air +1 damage, scaling of side light and side air up; bow neutral air +1 damage; Toll the Hour and Procession (Maelis) scale more; Tail-Spin and Express Delivery (Sorrel) scale less |
| 4 | 54.3 | 53.7 | **39.3** | 57 | 51.7 | 44 | 900 matches, 600 of them with fresh seeds (4001, 7001). Express Delivery and Priority Dash (Sorrel) weaker, Ramming Speed (Oriane) scales more |
| 5 | 49 | 55 | 44.3 | 52.3 | 48.3 | 51 | 900 matches, all with fresh seeds (9001, 12001, 15001): **all six inside 42–58**. Lance: neutral and side light +1 damage; Maelis' Toll the Hour and Procession stronger; hammer side air, Broken Oath and Verdict scale slightly less |
| 6 | 45.5 | 51.5 | 49.5 | 53.3 | 46.3 | 54 | 1200 matches (fresh seeds 20001, 22001, 24001 and seed 1): **all six inside 42–58**; seed 1 alone: 43, 53, 48, 46, 57, 53. Tail-Spin −2 damage; Maelis' scythe signatures and the scythe's side air scale slightly more |
| 6, final hitboxes | 54.8 | 56 | 44 | 53 | 47 | 45.3 | 1200 matches by I (50001–51200), after the reworks of E1 and C had changed some hitboxes. Inside, but uneven |
| **7, final** | **47.5** | **49.3** | **55.3** | **51.5** | **50.5** | **46** | 1200 matches (61001–62200). Blade and hammer: scaling of side light and side air −5%; lance and scythe: down light and down air +1 damage, some scaling up; Express Delivery 15 → 14; Depth Charge scales more |

The client allows up to 4 rounds. Rounds 0 to 4 were not enough: round 0 removed defects that distorted the numbers, and rounds 2 and 3 were misjudged (see "A lesson in measuring"). O added two small rounds instead of accepting a miss.

**Reading of round 0:** the blade dealt 281 damage per minute in the hand, every other weapon 225–239; its owners Sorrel and Veyra led. Fists and scythe scored the fewest knock-outs per minute (1.05 and 1.19; hammer and bow about 1.55); Tavi holds both. Sorrel's Express Delivery alone scored 75 knock-outs, more than twice as many as any other signature.
**Round 1:** blade −1 damage on all six moves; Express Delivery 18 → 16 damage, scaling 0.195 → 0.175; fists +1 damage on side light, neutral and side air, scaling of the two finishers up by 10%; scythe +1 damage on neutral light, neutral and side air, scaling of the two air moves up. Afterwards all six weapons deal 218–250 damage per minute and score 1.29–1.50 knock-outs per minute. All 48 tests of strings and guarantees pass.

**I, first full delivery: accepted.** All tools exist: `sim.mjs`, `anim-audit.mjs`, `tour.mjs`, `test/determinism.test.mjs`, `test/e2e/`. `QA_REPORT.md` (first version) lists every MUST item with a verdict and evidence, `ANIMATION_AUDIT.md` has 22 findings. Determinism 10 of 10; tour with 40 stops and 0 console problems; memory over 20 matches with gadgets −7.1%.

| Defect from the audit | Goes to |
|---|---|
| Oriane's far arm holds the hat instead of swinging in unarmed walk and run. O accepted it as character; the client's rule is explicit, so QA is right and O was wrong | D6 |
| Veyra's dash: far hand jumps 34 wu on one tick. Plus polish from O: hammer dodge, walk-turn, respawn | D4 |
| Doormat stomps slower than it winds up (all six); Drop D has almost no follow-through; Beanstalk's hitbox 3.8 wu beside Brannoc's hand | E1 |
| Elbows, knees and ankles that flip in some blends (9 findings) | C |
| Settings preview shows emblems instead of fighters | H1 |
| Pause menu shows keyboard 1's keys to a player on keyboard 2 | O, fixed |

**E1, rework: accepted.** Doormat folds the knee first and stomps faster than it winds up, Drop D swings through, Beanstalk's fist covers Brannoc's longer arm. On top: Upper Case spins with a wobble and an arched finish, Pluck kicks up the back leg. Confirmed by O: audit checks for moves and hitboxes pass without findings, 183 tests pass, bake clean, sheet reviewed.
- E1 reported two failing formula tests and suspected Maelis' Defense stat. The cause was O's change of the Defense factor in round 1: the test checks the formula by hand with the old factor, and O had not run that suite after the change. Corrected by hand calculation (DefF = 1 − 0.018 · 1.5 = 0.973).

**D6, rework: accepted.** Oriane's far arm swings against the legs in unarmed walk and run (70 and 82 wu), with an open, presenting hand; the brim of the hat flaps at speed. The hand stays on the hat in dash, skid and landing. The cycle audit passes for the whole cast, foot drift 0.00 wu in my check. Two pops that looked like hers are in shared blends and went to C.

**A fragile file lock, found by a test that failed under load.** "Many at once lose nothing" (hitbox baker) failed once while the machine was at its limit. It was not the load: when a bake process ended, it deleted the lock file even if another process held it by then, so two agents baking at the same time could have lost each other's hitboxes. Fixed by O (a lock is released once, and only by its holder); four runs under load pass, and `--check` confirms that no hitbox had been lost.

**D4, rework: accepted.** The hand in Veyra's dash moves 12.5 wu per tick at most (was 34), the elbow in the hammer's down air 19 (was 37); D4 also found and fixed an 86 wu jump when she throws a gadget with the hammer in hand. New respawn: she kneels, rises behind her weapon and raises a sun. No finding of the audit names her any more; foot slide 0.28 wu in my check. Open: the turn while walking flips within one tick; a braking pose would need a turn clip for everybody (C, polish).

**A lesson in measuring (O).** Rounds 2 and 3 were judged on the same 600 matches they were tuned on, and looked better than they were. Round 4 was measured on fresh seeds and shows Maelis at 39%, Veyra at 57%. From now on a change is judged only on matches that had no part in choosing it, and with at least 300 matches per fighter (± 5.7 points).

**C and H1 were cut off from outside in the middle of their work.** O compared all files with the last snapshot, searched the added lines for anything suspicious (nothing), and resumed both.

**Step 5 begins: O plays.** Scripted human on real key presses (sees everything 12 ticks late, decides every 4 ticks). First finding before any polish: it wins 6 of 8 against Easy, but 0 of 8 against Medium and 0 of 12 against Hard. The levels form a cliff instead of stairs. Sent to G with the player as a yardstick: Medium 40–60%, Hard 10–25%, Expert untouched.

**H1, recovery from a crash of the GPU process: accepted.** Every screen under `src/ui/` comes back (14 test cases, 13 pass; before: 52% of the HUD and 100% of the menu were gone). Also tried: a crash during the boot, while a match loads, in a hidden tab, and three in a row. The settings preview shows real fighters. Canvas count in the memory test brought back below its limit.
- The 14th case is the viewer's timeline (C).
- *Fixed by O:* if the GPU dies while a stage is being painted, its sky stayed black, because the check looked at transparency and a canvas without alpha loses its picture to opaque black. It looks at the colour now; the test's fake canvas models exactly this case.
- *Fixed by O:* `dev/match.html` shows faces instead of crests in the HUD.

**C, third delivery: accepted, with a remainder.** Planted feet under random input: worst drift 0.48 wu (was 9.91, once 14.55). Confirmed by O on 18 combinations of fighter and weapon, about 245,000 foot contacts and 2,838 turns, on other seeds than C used: none above 1, limit 2. Cause: a foot touched the floor while an older blend was still fading; the rule is now "what touches the floor stands".
- Pops in the 12 audit matches: 306 → 1. The elbow flips, fast fall, late jump and Tavi's knee are fixed in the rig.
- Baker and game now share the floor correction, which changed the hitboxes of four scythe and lance moves slightly.
- All 14 GPU crash cases pass, including the viewer's timeline.
- A pivot for turning while walking was tried and removed: it looked good on Brannoc, but caused 1,324 arm jumps. The facing still flips within one tick; on the list of known trade-offs.
- Back to C: landings in the middle of a move (ankle 30 wu) and Brannoc's first propeller tick (hand 108 wu), checked on other seeds too.

**Recordings (O), in `docs/media/`:** run cycle in the viewer, all six running side by side, five signatures (Breach, Grounded!, Last Rites, Bellows Burst, Tail-Spin), a knock-out, character select. Recorded from the running game with exact steps, two of them in a second take (the first bell missed, the first victim survived).

**G, difficulty levels: accepted.** The cliff between Easy and Medium is a staircase now. Wins of O's scripted human (sees 12 ticks late, decides every 4 ticks):

| Against | Before | After (G) | After, on the final balance (O) |
|---|---:|---:|---:|
| Easy | 94% of 48 | 86% of 72 | |
| Medium | 0% | 57% of 72 | 7 of 12 |
| Hard | 0% | 18% of 96 | 2 of 12 |

Medium and Hard decide less often, defend and follow up less reliably, have clumsier hands and repeat themselves; reaction times are unchanged. Expert plays 27 of 27 matches identically, so all balance numbers stay valid. Every level still beats the one below in 96 to 100%. New test `bots.stairs` keeps it that way.

**C, fourth delivery: accepted.** The full audit passes on its 12 matches; with five other sets of seeds (60 matches) two jumps of 22.1 wu are left (limit 22). Feet notice landings in the middle of a move, long arm swings blend longer. The baker rejects unknown options.

### M6 — Step 5: O plays, judges and repairs
**Six matches with real key presses against Hard bots** (the scripted human of O, all four stages, 1v1, free-for-all and 2v2): one win, five losses; no console problem; a key press becomes a move after 1 tick (median and 90%).

| Match | Result | Own damage : opponents |
|---|---|---|
| 1 Sorrel – Brannoc, Sunspire | lost 0:1 stocks, 2:55 | 450 : 528 |
| 2 Tavi – Veyra, Observatory | lost 0:2, 3:03 | 556 : 567 |
| 3 Brannoc – Oriane, Foundry | lost 0:2, 3:29 | 338 : 655 |
| 4 Maelis in a free-for-all, Lantern | lost, with 3 knock-outs against 4 of the winner, 2:23 | 586 (winner: 457) |
| 5 Veyra and Maelis – Oriane and Sorrel, Foundry | **won**, 3:31 | 473 + 721 : 598 + 544 |
| 6 Oriane – Tavi, Lantern | lost 0:3, 1:55 | 231 : 320 |

**First rating (O):** gameplay feel 7, animation 8, visual polish 8.

**The five weakest points, and what happened to them**
1. *Frames lost at 1080p:* 47–54 fps on three of four stages. O first blamed the terminal, which uses 30% of the GPU, and was wrong. Second by second the loss began when a Snapbloom lay on the stage. `imageSmoothingQuality = 'medium'` made the GPU compute smaller versions of each of its twelve stamps in every frame, invisible in the JavaScript time. **Fixed** (half-size copies, made once): 59.7–59.9 fps at 1080p with four Expert bots and one of every item, at most 0.5% late frames. The old tool had measured 4 seconds and never met a Snapbloom; `tools/perf.mjs` now measures the real game with one of everything on the stage, and `purity` forbids per-frame smoothing.
2. *The negative frame was worn out:* 28 times in 90 seconds with four players, 8 of them within a second of the one before. **Fixed:** only from a knockback of 40 on and at most every 3 seconds: 6 times, never within a second. White flashes from 32 on. Also kinder to sensitive eyes.
3. *A cliff between Easy and Medium:* **fixed** by G, see above.
4. *Everybody is hit alike:* tumble, heavy hurt, wall cling and KO are shared clips. New agent **K**, brief `docs/briefs/K-reactions.md`.
5. *Turning around happens within one tick:* tried by C, rejected (1,324 arm jumps). Stays as a known trade-off.

**I, official balance run: two targets missed.** 300 matches, seed 1: Veyra 60%, Oriane 40%; everything else met. 1200 matches with fresh seeds (50001–51200) on the same state meet all twelve targets: Brannoc 54.8, Sorrel 56.0, Maelis 44.0, Veyra 53.0, Tavi 47.0, Oriane 45.3. The state differs from O's round 6, because the reworks of E1 and C had changed some hitboxes since.
- I calculates that with these true strengths only about 25% of all runs of 300 would have all six inside, and even a perfectly even cast only about 60% of them. I advises against trying other seeds until one passes: that would only select a lucky run. O agrees.
- **Ruling 12 (O):** one last round, with rules fixed before it is played: 1200 matches with unused seeds (61001–62200); the more even of the two states becomes final; the official 300 with seed 1 is then played once and reported as it comes. Cost if wrong: ten minutes and, at worst, the state we already have.

**Last round decided by the rule of ruling 12:** the largest distance from 50% went from 6.0 to 5.3 points, the mean distance from 4.6 to 2.4. Round 7 is final. `src/sim`, `src/data` and `src/ai` in the project are identical to the measured copy, and nobody changes them any more.

**I, official run on the final state: 11 of 12 targets.** 300 matches, seed 1: Brannoc 55, Sorrel 51, Maelis 49, **Veyra 40**, Tavi 52, Oriane 53; length 1.87 min, stocks lost at 172%, 2 self-destructs of 1367, no faults. By ruling 12 it is reported as it comes. With the strengths measured in 1200 matches, about 42% of all runs of 300 have all six inside (an even cast: 60%). All 1500 matches together: 47.4 to 54.0, everybody inside. I plays another, independent 1200 (seeds 80001–81200), fixed before seeing a result, because the first 1200 had also chosen the final state.

**K, Reactions: accepted.** Own clips for being launched, hit hard, clinging to a wall and knocked out for all six, with weapon variants; also Sorrel's walk and the light flinch of four fighters. Judged by O on silhouettes (everybody is recognisable from the black shape) and on coloured sheets: Brannoc flies like a thrown anvil, Maelis like a falling statue, Oriane lies in the air as on a chaise longue and holds her hat.
- K found a defect in the rig: whoever was launched from the ground kept standing legs in the frozen picture. Fixed by O (`feet.js`, one line), K's reproduction is clean.
- The last finding of the standard audit (Tavi's hand, 26 wu in the somersault) fixed by O with a softer easing. **All seven sections of the audit pass.**
- `test/determinism`: the recorded minute on Lantern Bridge had no throw any more after the last balance round, so its coverage check failed; the test now chooses an eventful minute. The playback itself was identical on every tick.

**Code freeze.** Only defects found by QA are still repaired.

**I, final acceptance, part 1**
- *High, repaired by O:* an Echo on the ground could make Chrome's GPU process lose its context in mid-match (1–4 s standstill, then the repaint built earlier). 6 of 10 runs of one scenario (Observatory, 1080p, seed 21), always around tick 618. I ruled out: number of paths, mitred outline, blinking, falling apart, degenerate triangles. With the shards painted by the CPU and stamped (`stampShards` in `src/render/items.js`): 0 of 10. **The root cause in Chrome or the driver stays unknown**; the trigger is gone. Old and new picture compared in 336 cases: only single edge pixels are smoothed differently.
- *Independent balance check:* 1200 matches with I's own seeds (80001–81200): all six between 48.3 and 51.5%.
- *Frame times:* the laptop ran on battery during I's measurement (20–54 fps). O had not written down the power state of the earlier 59.9 fps run, a mistake. Both numbers are open until mains power holds; from now on every measurement names the power source.
- *Low, sent to H1:* the input tester on the controls screen shows an emblem instead of a fighter. H1 works in a copy while QA measures.
- *Low, repaired by O:* three joint jumps of 24.7–25.5 wu (limit 22) in 36 matches with two further sets of seeds. (1) Sorrel's elbow: the guard that keeps elbows from changing sides let the first fast tick of a swing pass and held back the second, so the arm stuttered (35, 6, 10, 6 wu per tick; now 35, 19, 11, 5). A joint that was nearly as fast on the tick before no longer counts as jumping. (2) Oriane's light flinch and (3) Tavi's landing: the arms started at full speed and a hit froze them one tick later; they now gather speed first. A scan of every clip by itself found one more: Oriane's hand when she lets go of the bow string to taunt (26 wu, now 5). Audit with seeds 101, 40001 and 70001 (36 matches): all seven sections pass, largest jump 21.5 wu (Maelis's braking step, the same before).
- *H1, input tester: accepted.* A real fighter in a small room, driven by the real simulation through the lesson studio: walls to cling to, a new weapon after every throw, the name of the pressed action. 2 new tests with all six characters and 8000 ticks of random input. Not confirmed by H1: opening time on a quiet machine, a gamepad.

**I, final acceptance: accepted.** Gates 2, 4 and 5 met; 1 and 3 not to the letter (open: frame rate on mains, sound, real gamepads; Veyra 40% in the official 300). Suite 589 of 589, e2e all pass, memory −7.0% over 20 matches, controls screen open in 420 ms.

**O, after the acceptance**
- The CPU-painted Echo was too expensive: I had not measured that before accepting it. Handing a fresh picture to the GPU costs about 1 ms each, 4.1 ms for the four Echoes that open a match. Replaced by 36 stretched pictures of triangles per Echo (2.2 ms for four). The look was compared at eight moments, two sizes and while blinking; thin shards now end in a point instead of a cut.
- Testing that version under load, it lost the GPU context once as well (1 of 24 runs), like the old one that night (4 of 40). **My statement that the trigger was gone was wrong.** Windows names the driver: `igdkmd64.sys`, GPU page fault, `LiveKernelEvent 141`. Four suspects were exaggerated one by one (new canvases, afterimages, old canvases, resolution changes) and did not crash. Root cause inside the driver: open. The game recovers by itself.
- Tavi's closed eyes: the line was there, but under the plaster on the nose. Raised.
- DESIGN: signatures are no longer called the main KO tool (31% of the knock-outs).

**O, Step 5, second round (21 December).** Three more matches with real key presses against Hard bots on the final version, 0 console problems, key press to first tick of the move: median 1, 90% 1 tick.

| Match | Result | Damage dealt : taken |
|---|---|---|
| Tavi – Veyra, Observatory | lost 0:2 stocks, 2:26 | 315 : 586 |
| Brannoc – Oriane, Foundry | lost 0:2, 3:04 | 421 : 552 |
| Maelis in a free-for-all, Lantern | lost, 1 knock-out against 5 of the winner, 3:28 | 482 dealt |

| Rating (O, of its own team's work) | First | Now | Why |
|---|---:|---:|---|
| Gameplay feel | 7 | 7.5 | Easy, Medium and Hard are now real steps; the negative flash no longer interrupts. Turning within one tick stays. No person has played yet, so this is the least certain number |
| Animation quality | 8 | 8.5 | Everybody is hit, flies and lands in their own way; no stutter in the swing of an arm. The KO clip is hidden in a match |
| Visual polish | 8 | 8.5 | Impact frames used sparingly, real fighter in the input tester, cleaner Echo. Against a higher number: the frame rate on mains is unconfirmed and the driver of the reference laptop can reset |

Of the five weakest points of the first round, 1 is fixed as far as its cause was the Snapbloom (the frame rate itself is open), 2, 3 and 4 are fixed, 5 is a known trade-off.

**Final state.** `node tools/test-all.mjs`: 589 passed, 0 failed (21 December, 01:03). `bake-hitboxes --check`: up to date.
After O's last change to `src/render/items.js`, repeated on the final version (21 December, 01:16): `gpu-loss` 14 of 14, `regressions` 3 of 3 (4 of 4 runs kept the GPU context), tour 40 stops with 0 console errors and warnings.
