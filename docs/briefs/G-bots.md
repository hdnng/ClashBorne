# Brief G — Bot AI and training dummy

**You own:** `src/ai/`, `test/bots.test.mjs`, `tools/bot-lab.mjs`.
**Read first:** `DESIGN.md` §5–9, 12, 13, `PLAN.md` §2, §4, §5, §7 (API), §8, §10, all of `src/sim/`, `src/data/moves/`, `src/data/stages/`.

Bots use exactly the same interface as players: `think(m) → InputFrame bits`, once per tick. They read the match but never write to it. They see it late. They should feel like people: they commit, hesitate, get impatient, and make the mistakes of their level.

## Requirements
1. **Senses**: a ring buffer of compact snapshots. Decisions about *other* fighters, items and projectiles use the snapshot from `reaction` ticks ago (DESIGN §13), extrapolated with their velocity the way a person would. A bot knows its own state without delay, but not its opponent's inputs.
2. **Virtual pad**: bots press buttons for realistic durations (2–5 ticks), tap for double-taps and fast-falls, release before pressing again. Lower levels drop or delay inputs. No input that a human could not make.
3. **Brain**: utility scoring over behaviours at a decision rate per level, with commitment times so they do not jitter: approach, space, bait, attack, whiff punish, anti-air, retreat, get weapon, get gadget, throw, edge-guard, recover, land safely, avoid hazards (collapsing bridge, gusts, bombs, mines), taunt after a KO (rarely).
4. **Attack choice** from data: `moveReach`, startup, active, angle, `ai.tags` and the predicted position of the target at the active frames. Nothing hard-coded per character, so new moves work at once. Prefer KO moves when the target is near its KO damage (estimate with `knockback()`), launchers into follow-ups when it is low.
   Charge signatures when there is time. Know each weapon's good range.
5. **Strings**: after a hit, look up follow-ups by testing which moves can reach the victim's predicted path before hitstun ends (down light → side air, and whatever the data allows). Chase dodge to stay close.
6. **Defence**: dodge on reading a startup in range (probability and timing per level), dodge direction that leads somewhere safe, DI toward survival, punish predictable landings, avoid spamming the same option, occasionally read the opponent's dodge habits (count spot, in, away) and wait it out.
7. **Recovery is a planner, not a reflex**: know the resources left (air jumps, recovery, dodge, wall), simulate simple trajectories with the values from `T`, choose the cheapest route to the stage or its wall, keep something in reserve, mix timings at high levels. Wall cling and wall jump up the side. On stages with moving platforms and gaps, predict where the platform will be.
8. **Expert must not kill itself**: before any off-stage action or attack with motion near an edge, check that it can still get back. Self-destructs at Expert below 3% of stock losses, on every stage. Edge-guard off-stage only with a planned way home.
9. **Levels** Easy, Medium, Hard, Expert as in DESIGN §13: reaction, decision quality, execution. No stat changes. Easy should be fun for a beginner and win sometimes.
10. **Team play** in 2v2: pick targets sensibly, do not both chase the same one all the time, do not stand inside the ally.
11. **Training dummy**: `createDummy({ slot, behavior: 'stand'|'jump'|'dodge'|'attack'|'walk', di: 'none'|'in'|'out'|'up'|'down'|'left'|'right' })`, settable at runtime.
12. **Determinism**: own `Rng(seed)`, no Math.random, plain arithmetic and `fixed.js` only.

## Tools and tests
`tools/bot-lab.mjs --a 3 --b 1 --chars all --n 24 --stage sunspire`: matches at full speed in up to 3 worker processes, printing win rate, length, KO damage, self-destruct rate, accuracy, dodge success, strings per minute, recovery success. This is how you tune.
Tests: each level beats the one below in at least 65% of 24 matches (same characters, sides swapped); Expert recovers in at least 90% of scripted launches (typical directions and strengths, with a full set of resources) on each stage; self-destruct rate; no input patterns impossible for humans; determinism; cost per tick.

Weapon movesets and signatures are still being made by other agents while you work: use what exists in `src/data/moves/` and make sure everything improves automatically as data arrives.

## Budget
≤ 0.10 ms per bot per tick on average in Node.

## Done when
Tests pass, the level ladder holds, and you report the bot-lab numbers for Expert mirror matches on all four stages.
