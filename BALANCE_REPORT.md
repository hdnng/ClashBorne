# Balance report
300 matches, Expert against Expert, one on one, 3 stocks, 6 minutes, weapons and gadgets on, all four stages, sides swapped, seeds 1 to 300.
Reproduce with `node tools/sim.mjs --n 300 --seed 1` or in the browser with `index.html?sim=300`. Digest of all final states: `5452a107` (the same in Node and in the browser).

**1 of 12 targets missed: Win rate Veyra.**

State of src/sim, src/data and src/ai: `6748866cfb`. The confirmation run is `node tools/sim.mjs --n 1200 --seed 80001`.

## Targets

| Metric | Target | Result (95% interval) | Verdict | Beyond doubt |
|---|---:|---:|---:|---:|
| Win rate Brannoc | 42–58% | 55.0% (45%–64%) | met | no |
| Win rate Sorrel | 42–58% | 51.0% (41%–61%) | met | no |
| Win rate Maelis | 42–58% | 49.0% (39%–59%) | met | no |
| Win rate Veyra | 42–58% | 40.0% (31%–50%) | **MISSED** | no |
| Win rate Tavi | 42–58% | 52.0% (42%–62%) | met | no |
| Win rate Oriane | 42–58% | 53.0% (43%–62%) | met | no |
| Average match length | 1.5–4 min | 1.87 min | met | yes |
| Average damage when a stock is lost | 120–200% | 172% | met | yes |
| Self-destructs, share of lost stocks | < 3% | 0.1% (2 of 1367; by the rules alone 1) | met | yes |
| Stuck or soft-locked | 0 | 0 | met | yes |
| Out of bounds | 0 | 0 | met | yes |
| Not a number | 0 | 0 | met | yes |

"Beyond doubt" means that the whole 95% interval lies inside the target. A character plays a third of all matches, so after 300 matches the interval of a win rate is still about ±10 points wide.
Chance alone throws a perfectly even fighter out of 42–58% in 9% of all runs with 100 matches per fighter, and in 0.1% with 400.

## Confirmation

A second, larger run of the same state: 1200 matches, seeds 80001 to 81200, digest `c142413c`.

| Metric | Target | First run | Larger run | Verdict of the larger run | Beyond doubt |
|---|---:|---:|---:|---:|---:|
| Win rate Brannoc | 42–58% | 55.0% (45%–64%) | 51.5% (47%–56%) | met | yes |
| Win rate Sorrel | 42–58% | 51.0% (41%–61%) | 48.3% (43%–53%) | met | yes |
| Win rate Maelis | 42–58% | 49.0% (39%–59%) | 51.0% (46%–56%) | met | yes |
| Win rate Veyra | 42–58% | 40.0% (31%–50%) | 50.0% (45%–55%) | met | yes |
| Win rate Tavi | 42–58% | 52.0% (42%–62%) | 49.3% (44%–54%) | met | yes |
| Win rate Oriane | 42–58% | 53.0% (43%–62%) | 50.0% (45%–55%) | met | yes |
| Average match length | 1.5–4 min | 1.87 min | 1.93 min | met | yes |
| Average damage when a stock is lost | 120–200% | 172% | 172% | met | yes |
| Self-destructs, share of lost stocks | < 3% | 0.1% (2 of 1367; by the rules alone 1) | 0.0% (0 of 5517; by the rules alone 0) | met | yes |
| Stuck or soft-locked | 0 | 0 | 0 | met | yes |
| Out of bounds | 0 | 0 | 0 | met | yes |
| Not a number | 0 | 0 | 0 | met | yes |

## Rounds: before and after

Win rates in percent, target 42 to 58. A number in bold misses the target. "O" = measured by the orchestrator, "QA" = measured by QA, all with `tools/sim.mjs`.

| Round | By | Matches | Brannoc | Sorrel | Maelis | Veyra | Tavi | Oriane | What was changed before it |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| before | QA | 300 | **59** | 51 | **40** | **71** | **32** | 47 | first run on complete content |
| 0 | O | 300 | 50 | **72** | **40** | **62** | **33** | 43 | defects that distorted everything: bots left weapons lying, one opening weapon for two fighters, an orb that hit on every tick. Defense factor 0.030 to 0.018 |
| 1 | O | 300 | 56 | 56 | 53 | **41** | 53 | **41** | blade weaker, fists and scythe stronger, Express Delivery weaker |
| 2 | O | 600 | 55 | 56 | 43.5 | 55 | 49 | **41.5** | signatures of Veyra and Oriane scale more |
| 3 | O | 600 | 49.5 | **58.5** | 48 | 49.5 | 48.5 | 46 | lance stronger, two signatures of Maelis stronger, two of Sorrel weaker |
| 4 | O | 900 | 54.3 | 53.7 | **39.3** | 57 | 51.7 | 44 | two signatures of Sorrel weaker, Ramming Speed scales more |
| 5 | O | 900 | 49 | 55 | 44.3 | 52.3 | 48.3 | 51 | lance and two signatures of Maelis stronger, hammer side air and two signatures of Veyra slightly weaker |
| 6 | O | 1200 | 45.5 | 51.5 | 49.5 | 53.3 | 46.3 | 54 | Tail-Spin weaker, scythe signatures and side air slightly stronger |
| 6, again | QA | 300 | 49 | 49 | 50 | **60** | 52 | **40** | no tuning. Corrected animations had moved some hitboxes since round 6; how much that did was not traced |
| 6, again | QA | 1200 | 54.8 | 56 | 44 | 53 | 47 | 45.3 | the same state, fresh seeds |
| 7 | O | 1200 | 47.5 | 49.3 | 55.3 | 51.5 | 50.5 | 46 | a few numbers in a private copy; the more even of the two states was to become final, by a rule fixed beforehand |
| **final, official** | QA | 300 | 55 | 51 | 49 | **40** | 52 | 53 | the state of round 7, seed 1, played once |
| **final, independent** | QA | 1200 | 51.5 | 48.3 | 51 | 50 | 49.3 | 50 | the same state, seeds fixed before playing and never used before |

**How the rounds really went.** The client allows up to four rounds; there were eight passes of tuning, counted 0 to 7. Round 0 repaired defects rather than balance. Rounds 2 and 3 were judged on the same matches that had been used to choose the changes, so they looked better than they were; round 4, the first one on fresh seeds, showed Maelis at 39%. Two small rounds followed. The official run then missed two targets, and one last round was played under rules fixed in advance: one attempt, 1200 fresh matches, the more even state wins, then the official 300 once, reported as it comes.

**The official run misses one target, and the large one misses none. Both are true.** Veyra won 40 of her 100 matches in the official run and 200 of 400 in the independent one. 100 matches per fighter are too few to judge a range of 42 to 58%: with the rates that the independent 1200 matches show, about 57% of all runs of 300 would have all six fighters inside, and with a perfectly even cast about 60% (simulated, 40,000 runs each). In other words, four of ten official runs would miss something even if the balance were perfect. The 1200 matches are the better measurement, and there every 95% interval lies completely inside the target. No other seeds were tried to find a run of 300 that passes. Seed 1, with which the official run starts, had also been used while tuning; the 1200 seeds had not.

## Characters

|  | Won | On the left | Damage per match | Accuracy | Loses a stock at | Self-destructs |
|---|---:|---:|---:|---:|---:|---:|
| Brannoc | 55 of 100 (55%) | 58% | 422 | 49% | 183% | 1 of 218 |
| Sorrel | 51 of 100 (51%) | 48% | 445 | 53% | 166% | 0 of 225 |
| Maelis | 49 of 100 (49%) | 52% | 429 | 51% | 166% | 0 of 227 |
| Veyra | 40 of 100 (40%) | 38% | 429 | 49% | 180% | 0 of 241 |
| Tavi | 52 of 100 (52%) | 54% | 461 | 53% | 161% | 1 of 228 |
| Oriane | 53 of 100 (53%) | 42% | 443 | 50% | 173% | 0 of 228 |

## Pairings

Share of matches that the fighter in the row won against the one in the column.

|  | Brannoc | Sorrel | Maelis | Veyra | Tavi | Oriane |
|---|---:|---:|---:|---:|---:|---:|
| **Brannoc** |  | 50% | 60% | 65% | 55% | 45% |
| **Sorrel** | 50% |  | 45% | 60% | 55% | 45% |
| **Maelis** | 40% | 55% |  | 55% | 55% | 40% |
| **Veyra** | 35% | 40% | 45% |  | 45% | 35% |
| **Tavi** | 45% | 45% | 45% | 55% |  | 70% |
| **Oriane** | 55% | 55% | 60% | 65% | 30% |  |

About 20 matches per pairing: the interval of a single cell is ±22 points.

## Matches

| Length | 10% shorter than | Median | 90% shorter than | Longest | Time-outs |
|---|---:|---:|---:|---:|---:|
| 1:52 | 1:26 | 1:51 | 2:21 | 2:58 | 0 (0.0%) |

| Stocks lost at | 10% below | Median | 90% below | Without self-destructs |
|---|---:|---:|---:|---:|
| 172% | 116% | 173% | 225% | 172% |

Longest time without a hit: 12.9 s. Longest time in which a fighter could not act: 5.1 s.
Strongest strings without a gap: 7 hits, 59% by Tavi (seed 202, tick 5782) · 7 hits, 56% by Brannoc (seed 273, tick 2153) · 7 hits, 55% by Brannoc (seed 37, tick 5153) · 4 hits, 50% by Maelis (seed 83, tick 1770) · 5 hits, 47% by Brannoc (seed 32, tick 2110).

## Stages

|  | Matches | Length | Time-outs | Stocks lost | Self-destructs |
|---|---:|---:|---:|---:|---:|
| Sunspire Terrace | 74 | 1:51 | 0 | 337 | 0 (0.0%) |
| Drowned Observatory | 76 | 1:42 | 0 | 345 | 0 (0.0%) |
| Gale Foundry | 76 | 2:00 | 0 | 351 | 1 (0.3%) |
| Lantern Bridge | 74 | 1:55 | 0 | 334 | 1 (0.3%) |

## Damage by source

|  | Damage | Knock-outs |
|---|---:|---:|
| Weapon lights and airs | 61% | 61% |
| Signatures | 19% | 33% |
| Unarmed lights and airs | 12% | 4% |
| Recoveries and ground pounds | 3% | 0% |
| Unarmed heavies | 2% | 2% |
| Thrown weapons | 1% | 1% |
| Gadgets | 1% | 0% |

## Weapons in each hand

|  | Time held | Share of damage | Damage per minute held | Knock-outs |
|---|---:|---:|---:|---:|
| Brannoc, fists | 40% | 44% | 238 | 105 |
| Brannoc, hammer | 39% | 40% | 218 | 117 |
| Brannoc, unarmed | 21% | 14% | 140 | 14 |
| Sorrel, bow | 40% | 40% | 223 | 114 |
| Sorrel, blade | 37% | 43% | 262 | 92 |
| Sorrel, unarmed | 23% | 15% | 143 | 11 |
| Maelis, lance | 40% | 45% | 257 | 113 |
| Maelis, scythe | 37% | 38% | 240 | 105 |
| Maelis, unarmed | 23% | 15% | 146 | 11 |
| Veyra, blade | 41% | 48% | 247 | 99 |
| Veyra, hammer | 36% | 35% | 207 | 106 |
| Veyra, unarmed | 23% | 14% | 134 | 10 |
| Tavi, scythe | 38% | 40% | 247 | 115 |
| Tavi, fists | 37% | 41% | 261 | 89 |
| Tavi, unarmed | 24% | 16% | 149 | 18 |
| Oriane, lance | 41% | 48% | 263 | 119 |
| Oriane, bow | 39% | 38% | 217 | 101 |
| Oriane, unarmed | 20% | 11% | 128 | 11 |

## Moves

Share of all attacks of this fighter, how often they connect, share of the damage, knock-outs.

### Brannoc

| Move | Used | Share | Connects | Damage | Knock-outs |
|---|---:|---:|---:|---:|---:|
| Fruit Punch (fists.sair) | 648 | 8.6% | 51% | 8.2% | 38 |
| Swing Shift (hammer.sair) | 594 | 7.9% | 47% | 9.2% | 64 |
| Nail on the Head (hammer.nlight) | 493 | 6.6% | 44% | 6.3% | 0 |
| Knuckle Sandwich (fists.slight) | 456 | 6.1% | 66% | 8.2% | 20 |
| Egg Beater (fists.nair) | 439 | 5.8% | 61% | 5.9% | 0 |
| Piston Line (fists.ssig) | 383 | 5.1% | 36% | 7.1% | 29 |
| Cement Mixer (hammer.nair) | 374 | 5.0% | 38% | 4.5% | 16 |
| Quick Bite (fists.nlight) | 374 | 5.0% | 60% | 3.9% | 1 |
| Wrecking Ball (hammer.slight) | 351 | 4.7% | 56% | 7.1% | 25 |
| Doorknock (unarmed.nlight) | 263 | 3.5% | 65% | 2.1% | 0 |
| Upper Crust (fists.dlight) | 259 | 3.4% | 67% | 3.3% | 0 |
| Boot Print (unarmed.slight) | 257 | 3.4% | 67% | 3.4% | 2 |
| Skylight (hammer.recovery) | 254 | 3.4% | 1% | 0.1% | 0 |
| Pressure Cooker (fists.recovery) | 234 | 3.1% | 2% | 0.1% | 0 |
| Kite Kick (unarmed.sair) | 220 | 2.9% | 59% | 2.5% | 6 |
| Pinwheel (unarmed.nair) | 214 | 2.8% | 68% | 2.1% | 0 |
| Anvil Express (hammer.ssig) | 173 | 2.3% | 37% | 3.6% | 1 |
| Trapdoor (hammer.dair) | 158 | 2.1% | 55% | 3.0% | 2 |
| Tremor Clap (fists.dsig) | 136 | 1.8% | 31% | 2.0% | 9 |
| Knead to Know (fists.dair) | 131 | 1.7% | 61% | 1.7% | 1 |
| Rug Pull (unarmed.dlight) | 127 | 1.7% | 54% | 1.0% | 0 |
| Jackhammer (hammer.gpound) | 111 | 1.5% | 67% | 2.4% | 1 |
| Pound Cake (fists.gpound) | 102 | 1.4% | 68% | 1.6% | 1 |
| Rivet Rain (fists.nsig) | 93 | 1.2% | 42% | 2.2% | 6 |
| Raise the Roof (hammer.dlight) | 91 | 1.2% | 56% | 1.5% | 0 |
| Quench (hammer.dsig) | 87 | 1.2% | 38% | 1.7% | 7 |
| Payday (unarmed.ssig) | 84 | 1.1% | 31% | 1.0% | 6 |
| thrown hammer | 59 | 0.8% | 59% | 0.8% | 3 |
| Doormat (unarmed.dair) | 58 | 0.8% | 64% | 0.6% | 0 |
| thrown fists | 52 | 0.7% | 63% | 0.7% | 0 |
| Beanstalk (unarmed.recovery) | 51 | 0.7% | 8% | 0.1% | 0 |
| gadget mine | 36 | 0.5% | 25% | 0.3% | 0 |
| Bellows Burst (hammer.nsig) | 29 | 0.4% | 17% | 0.3% | 1 |
| Sack of Bricks (unarmed.gpound) | 28 | 0.4% | 68% | 0.3% | 0 |
| gadget bomb | 28 | 0.4% | 25% | 0.3% | 0 |
| Good Morning (unarmed.nsig) | 24 | 0.3% | 38% | 0.3% | 0 |
| gadget orb | 20 | 0.3% | 100% | 0.5% | 0 |
| Both Neighbours (unarmed.dsig) | 20 | 0.3% | 35% | 0.2% | 0 |

### Sorrel

| Move | Used | Share | Connects | Damage | Knock-outs |
|---|---:|---:|---:|---:|---:|
| High Note (bow.sair) | 852 | 9.3% | 36% | 6.0% | 34 |
| Open String (bow.slight) | 657 | 7.1% | 68% | 9.9% | 27 |
| Page Turner (blade.sair) | 655 | 7.1% | 56% | 8.1% | 36 |
| Letter Opener (blade.nlight) | 551 | 6.0% | 64% | 5.4% | 0 |
| Capital O (blade.nair) | 515 | 5.6% | 60% | 5.4% | 1 |
| Pluck (bow.nlight) | 463 | 5.0% | 51% | 4.2% | 0 |
| Bass Line (bow.dlight) | 416 | 4.5% | 52% | 3.7% | 0 |
| Underline (blade.slight) | 375 | 4.1% | 69% | 5.7% | 15 |
| Footnote (blade.dlight) | 367 | 4.0% | 65% | 3.5% | 0 |
| Doorknock (unarmed.nlight) | 336 | 3.6% | 64% | 2.4% | 0 |
| Fiddlesticks (bow.nair) | 312 | 3.4% | 47% | 3.2% | 0 |
| Express Delivery (bow.ssig) | 301 | 3.3% | 69% | 6.4% | 27 |
| Boot Print (unarmed.slight) | 279 | 3.0% | 68% | 3.3% | 3 |
| Pinwheel (unarmed.nair) | 279 | 3.0% | 68% | 2.5% | 0 |
| Kite Kick (unarmed.sair) | 277 | 3.0% | 59% | 2.9% | 6 |
| Priority Dash (blade.ssig) | 258 | 2.8% | 47% | 4.5% | 10 |
| Crescendo (bow.recovery) | 257 | 2.8% | 2% | 0.1% | 0 |
| Upper Case (blade.recovery) | 250 | 2.7% | 5% | 0.2% | 0 |
| Drop Cap (blade.dair) | 221 | 2.4% | 63% | 2.8% | 4 |
| Paper Cuts (blade.dsig) | 220 | 2.4% | 46% | 3.8% | 13 |
| Return to Sender (bow.dsig) | 213 | 2.3% | 48% | 3.8% | 19 |
| Rug Pull (unarmed.dlight) | 194 | 2.1% | 47% | 1.2% | 0 |
| Tail-Spin (blade.nsig) | 140 | 1.5% | 54% | 2.6% | 13 |
| Beanstalk (unarmed.recovery) | 121 | 1.3% | 2% | 0.0% | 0 |
| Drop D (bow.dair) | 111 | 1.2% | 53% | 1.3% | 0 |
| Payday (unarmed.ssig) | 91 | 1.0% | 31% | 0.9% | 2 |
| Doormat (unarmed.dair) | 89 | 1.0% | 67% | 0.9% | 0 |
| Full Stop (blade.gpound) | 80 | 0.9% | 70% | 1.3% | 0 |
| thrown blade | 59 | 0.6% | 56% | 0.7% | 2 |
| thrown bow | 54 | 0.6% | 57% | 0.6% | 0 |
| Bass Drop (bow.gpound) | 40 | 0.4% | 83% | 0.7% | 0 |
| gadget mine | 31 | 0.3% | 16% | 0.2% | 0 |
| Skyletter (bow.nsig) | 29 | 0.3% | 83% | 0.6% | 7 |
| Good Morning (unarmed.nsig) | 25 | 0.3% | 36% | 0.3% | 0 |
| gadget orb | 24 | 0.3% | 75% | 0.4% | 0 |
| Sack of Bricks (unarmed.gpound) | 24 | 0.3% | 75% | 0.3% | 0 |
| Both Neighbours (unarmed.dsig) | 21 | 0.2% | 14% | 0.1% | 0 |
| gadget bomb | 20 | 0.2% | 25% | 0.2% | 0 |

### Maelis

| Move | Used | Share | Connects | Damage | Knock-outs |
|---|---:|---:|---:|---:|---:|
| Slingshot (scythe.sair) | 920 | 12.0% | 52% | 13.8% | 58 |
| Tangent (lance.sair) | 695 | 9.0% | 52% | 9.7% | 45 |
| Fine Point (lance.nlight) | 566 | 7.4% | 59% | 7.3% | 0 |
| Beeline (lance.slight) | 512 | 6.7% | 64% | 9.7% | 38 |
| Tidal Pull (scythe.slight) | 434 | 5.7% | 47% | 4.8% | 0 |
| Procession (lance.ssig) | 330 | 4.3% | 47% | 7.1% | 13 |
| Hypotenuse (lance.recovery) | 319 | 4.2% | 5% | 0.3% | 0 |
| Toll the Hour (scythe.ssig) | 295 | 3.8% | 45% | 6.0% | 25 |
| Doorknock (unarmed.nlight) | 295 | 3.8% | 62% | 2.2% | 1 |
| Boot Print (unarmed.slight) | 286 | 3.7% | 70% | 3.7% | 3 |
| Gravity Assist (scythe.recovery) | 248 | 3.2% | 4% | 0.2% | 0 |
| Pinwheel (unarmed.nair) | 243 | 3.2% | 60% | 2.1% | 0 |
| Protractor (lance.nair) | 239 | 3.1% | 56% | 3.2% | 1 |
| Kite Kick (unarmed.sair) | 222 | 2.9% | 51% | 2.1% | 5 |
| Right Angle (lance.dlight) | 196 | 2.6% | 48% | 1.9% | 0 |
| Quarter Moon (scythe.nlight) | 188 | 2.4% | 54% | 2.4% | 0 |
| Grave Pendulum (scythe.dsig) | 174 | 2.3% | 47% | 3.4% | 12 |
| Rug Pull (unarmed.dlight) | 167 | 2.2% | 54% | 1.3% | 0 |
| Orbit (scythe.nair) | 155 | 2.0% | 39% | 1.4% | 0 |
| Spring Tide (scythe.dair) | 150 | 2.0% | 59% | 2.1% | 0 |
| Steep Slope (lance.dair) | 133 | 1.7% | 52% | 1.8% | 3 |
| Last Rites (lance.dsig) | 101 | 1.3% | 46% | 2.0% | 6 |
| Doormat (unarmed.dair) | 91 | 1.2% | 66% | 1.0% | 0 |
| Payday (unarmed.ssig) | 83 | 1.1% | 47% | 1.4% | 1 |
| Moonrise (scythe.dlight) | 81 | 1.1% | 73% | 1.2% | 0 |
| Moonfall (scythe.gpound) | 73 | 1.0% | 75% | 1.3% | 0 |
| Baseline (lance.gpound) | 72 | 0.9% | 79% | 1.5% | 0 |
| Beanstalk (unarmed.recovery) | 70 | 0.9% | 1% | 0.0% | 0 |
| Evensong (scythe.nsig) | 61 | 0.8% | 57% | 1.5% | 10 |
| thrown scythe | 53 | 0.7% | 49% | 0.6% | 1 |
| thrown lance | 45 | 0.6% | 51% | 0.5% | 0 |
| Steeple (lance.nsig) | 36 | 0.5% | 44% | 0.7% | 7 |
| gadget bomb | 35 | 0.5% | 29% | 0.4% | 0 |
| Sack of Bricks (unarmed.gpound) | 32 | 0.4% | 75% | 0.4% | 0 |
| Good Morning (unarmed.nsig) | 27 | 0.4% | 30% | 0.3% | 1 |
| gadget mine | 21 | 0.3% | 29% | 0.2% | 0 |
| gadget orb | 17 | 0.2% | 118% | 0.5% | 0 |
| Both Neighbours (unarmed.dsig) | 15 | 0.2% | 60% | 0.3% | 0 |

### Veyra

| Move | Used | Share | Connects | Damage | Knock-outs |
|---|---:|---:|---:|---:|---:|
| Page Turner (blade.sair) | 688 | 8.5% | 55% | 8.9% | 26 |
| Letter Opener (blade.nlight) | 603 | 7.4% | 62% | 6.1% | 0 |
| Swing Shift (hammer.sair) | 566 | 7.0% | 44% | 7.9% | 41 |
| Capital O (blade.nair) | 490 | 6.0% | 57% | 5.3% | 0 |
| Underline (blade.slight) | 475 | 5.8% | 69% | 7.7% | 20 |
| Nail on the Head (hammer.nlight) | 408 | 5.0% | 35% | 4.0% | 1 |
| Cement Mixer (hammer.nair) | 358 | 4.4% | 37% | 4.1% | 21 |
| Broken Oath (blade.ssig) | 344 | 4.2% | 40% | 6.5% | 27 |
| Footnote (blade.dlight) | 301 | 3.7% | 64% | 3.0% | 0 |
| Wrecking Ball (hammer.slight) | 300 | 3.7% | 51% | 5.2% | 19 |
| Boot Print (unarmed.slight) | 297 | 3.7% | 63% | 3.5% | 4 |
| Doorknock (unarmed.nlight) | 288 | 3.5% | 58% | 2.0% | 0 |
| Upper Case (blade.recovery) | 284 | 3.5% | 7% | 0.4% | 0 |
| Kite Kick (unarmed.sair) | 270 | 3.3% | 56% | 2.8% | 3 |
| Pinwheel (unarmed.nair) | 257 | 3.2% | 61% | 2.2% | 0 |
| Skylight (hammer.recovery) | 219 | 2.7% | 2% | 0.1% | 0 |
| Drop Cap (blade.dair) | 209 | 2.6% | 56% | 2.4% | 1 |
| Sundial (blade.nsig) | 205 | 2.5% | 49% | 4.5% | 17 |
| Gavel (hammer.dsig) | 162 | 2.0% | 44% | 3.6% | 14 |
| Trapdoor (hammer.dair) | 161 | 2.0% | 49% | 2.6% | 6 |
| Verdict (hammer.ssig) | 151 | 1.9% | 45% | 3.4% | 1 |
| Rug Pull (unarmed.dlight) | 149 | 1.8% | 55% | 1.2% | 0 |
| Jackhammer (hammer.gpound) | 112 | 1.4% | 64% | 2.3% | 0 |
| Raise the Roof (hammer.dlight) | 105 | 1.3% | 46% | 1.3% | 0 |
| Full Stop (blade.gpound) | 102 | 1.3% | 69% | 1.8% | 0 |
| Beanstalk (unarmed.recovery) | 89 | 1.1% | 2% | 0.0% | 0 |
| Payday (unarmed.ssig) | 83 | 1.0% | 36% | 1.1% | 3 |
| Kneel (blade.dsig) | 77 | 0.9% | 43% | 1.4% | 8 |
| thrown blade | 70 | 0.9% | 50% | 0.7% | 2 |
| Doormat (unarmed.dair) | 69 | 0.8% | 65% | 0.7% | 0 |
| thrown hammer | 52 | 0.6% | 56% | 0.6% | 0 |
| gadget orb | 36 | 0.4% | 86% | 0.8% | 0 |
| gadget mine | 31 | 0.4% | 6% | 0.1% | 0 |
| Good Morning (unarmed.nsig) | 29 | 0.4% | 59% | 0.6% | 0 |
| Sack of Bricks (unarmed.gpound) | 26 | 0.3% | 69% | 0.3% | 0 |
| High Noon (hammer.nsig) | 25 | 0.3% | 52% | 0.6% | 3 |
| gadget bomb | 25 | 0.3% | 40% | 0.4% | 0 |
| Both Neighbours (unarmed.dsig) | 15 | 0.2% | 27% | 0.1% | 0 |

### Tavi

| Move | Used | Share | Connects | Damage | Knock-outs |
|---|---:|---:|---:|---:|---:|
| Slingshot (scythe.sair) | 1012 | 11.8% | 52% | 13.9% | 60 |
| Fruit Punch (fists.sair) | 735 | 8.6% | 53% | 8.4% | 38 |
| Tidal Pull (scythe.slight) | 573 | 6.7% | 47% | 5.8% | 0 |
| Egg Beater (fists.nair) | 521 | 6.1% | 63% | 6.4% | 1 |
| Knuckle Sandwich (fists.slight) | 506 | 5.9% | 74% | 8.9% | 23 |
| Upper Crust (fists.dlight) | 406 | 4.7% | 68% | 4.6% | 0 |
| Quick Bite (fists.nlight) | 384 | 4.5% | 53% | 3.1% | 0 |
| Boot Print (unarmed.slight) | 340 | 4.0% | 64% | 3.7% | 1 |
| Doorknock (unarmed.nlight) | 313 | 3.6% | 62% | 2.1% | 0 |
| Pressure Cooker (fists.recovery) | 293 | 3.4% | 2% | 0.1% | 0 |
| Kite Kick (unarmed.sair) | 288 | 3.4% | 55% | 2.7% | 11 |
| Quarter Moon (scythe.nlight) | 270 | 3.1% | 61% | 3.5% | 1 |
| Pinwheel (unarmed.nair) | 266 | 3.1% | 65% | 2.2% | 0 |
| Gravity Assist (scythe.recovery) | 245 | 2.9% | 2% | 0.1% | 0 |
| Yo-Yo Storm (scythe.ssig) | 197 | 2.3% | 54% | 4.2% | 11 |
| Spring Tide (scythe.dair) | 183 | 2.1% | 60% | 2.3% | 0 |
| Knead to Know (fists.dair) | 183 | 2.1% | 61% | 2.1% | 1 |
| Static Crown (fists.nsig) | 174 | 2.0% | 47% | 3.2% | 20 |
| Jump Rope (scythe.dsig) | 169 | 2.0% | 52% | 3.3% | 24 |
| Orbit (scythe.nair) | 161 | 1.9% | 39% | 1.4% | 0 |
| Rug Pull (unarmed.dlight) | 160 | 1.9% | 47% | 1.0% | 0 |
| Moonrise (scythe.dlight) | 148 | 1.7% | 66% | 1.9% | 0 |
| Skipping Bolt (fists.ssig) | 136 | 1.6% | 46% | 2.4% | 1 |
| Payday (unarmed.ssig) | 106 | 1.2% | 54% | 1.8% | 6 |
| Kite String (scythe.nsig) | 101 | 1.2% | 77% | 2.9% | 19 |
| Doormat (unarmed.dair) | 101 | 1.2% | 64% | 1.0% | 0 |
| Beanstalk (unarmed.recovery) | 93 | 1.1% | 0% | 0.0% | 0 |
| thrown fists | 88 | 1.0% | 65% | 1.1% | 3 |
| Pound Cake (fists.gpound) | 83 | 1.0% | 66% | 1.1% | 0 |
| Moonfall (scythe.gpound) | 74 | 0.9% | 65% | 1.0% | 0 |
| thrown scythe | 60 | 0.7% | 58% | 0.7% | 1 |
| Grounded! (fists.dsig) | 58 | 0.7% | 53% | 1.1% | 5 |
| Good Morning (unarmed.nsig) | 34 | 0.4% | 47% | 0.5% | 0 |
| gadget mine | 30 | 0.3% | 23% | 0.2% | 0 |
| Sack of Bricks (unarmed.gpound) | 29 | 0.3% | 79% | 0.3% | 0 |
| gadget orb | 28 | 0.3% | 89% | 0.6% | 0 |
| gadget bomb | 26 | 0.3% | 35% | 0.3% | 0 |
| Both Neighbours (unarmed.dsig) | 19 | 0.2% | 26% | 0.1% | 0 |

### Oriane

| Move | Used | Share | Connects | Damage | Knock-outs |
|---|---:|---:|---:|---:|---:|
| High Note (bow.sair) | 937 | 11.1% | 38% | 7.3% | 37 |
| Tangent (lance.sair) | 711 | 8.4% | 50% | 9.3% | 40 |
| Open String (bow.slight) | 684 | 8.1% | 68% | 10.3% | 26 |
| Fine Point (lance.nlight) | 653 | 7.7% | 57% | 7.6% | 0 |
| Beeline (lance.slight) | 540 | 6.4% | 68% | 10.5% | 36 |
| Pluck (bow.nlight) | 417 | 4.9% | 47% | 3.5% | 0 |
| Bass Line (bow.dlight) | 366 | 4.3% | 51% | 3.2% | 0 |
| Fiddlesticks (bow.nair) | 327 | 3.9% | 41% | 3.0% | 0 |
| Ramming Speed (lance.ssig) | 323 | 3.8% | 41% | 5.9% | 19 |
| Depth Charge (bow.dsig) | 298 | 3.5% | 50% | 6.0% | 22 |
| Hypotenuse (lance.recovery) | 277 | 3.3% | 8% | 0.4% | 0 |
| Protractor (lance.nair) | 250 | 2.9% | 53% | 3.0% | 1 |
| Doorknock (unarmed.nlight) | 248 | 2.9% | 58% | 1.6% | 0 |
| Crescendo (bow.recovery) | 240 | 2.8% | 1% | 0.0% | 0 |
| Right Angle (lance.dlight) | 239 | 2.8% | 51% | 2.4% | 0 |
| Boot Print (unarmed.slight) | 235 | 2.8% | 66% | 2.8% | 0 |
| Pinwheel (unarmed.nair) | 216 | 2.5% | 62% | 1.8% | 1 |
| Kite Kick (unarmed.sair) | 215 | 2.5% | 55% | 2.1% | 5 |
| Steep Slope (lance.dair) | 145 | 1.7% | 58% | 2.2% | 0 |
| Rug Pull (unarmed.dlight) | 136 | 1.6% | 48% | 0.9% | 0 |
| Drop Anchor (lance.dsig) | 134 | 1.6% | 55% | 3.6% | 7 |
| Drop D (bow.dair) | 114 | 1.3% | 58% | 1.5% | 0 |
| Baseline (lance.gpound) | 90 | 1.1% | 78% | 1.7% | 0 |
| Breach (lance.nsig) | 87 | 1.0% | 39% | 1.6% | 16 |
| Doormat (unarmed.dair) | 76 | 0.9% | 74% | 0.9% | 1 |
| Payday (unarmed.ssig) | 72 | 0.8% | 35% | 0.8% | 4 |
| Beanstalk (unarmed.recovery) | 63 | 0.7% | 3% | 0.0% | 0 |
| Broadside (bow.ssig) | 60 | 0.7% | 77% | 1.6% | 13 |
| Bass Drop (bow.gpound) | 55 | 0.6% | 76% | 0.9% | 0 |
| thrown lance | 47 | 0.6% | 55% | 0.5% | 1 |
| thrown bow | 47 | 0.6% | 38% | 0.4% | 0 |
| Flare (bow.nsig) | 39 | 0.5% | 49% | 0.8% | 3 |
| gadget bomb | 30 | 0.4% | 40% | 0.4% | 1 |
| gadget mine | 30 | 0.4% | 37% | 0.4% | 0 |
| gadget orb | 28 | 0.3% | 82% | 0.6% | 1 |
| Sack of Bricks (unarmed.gpound) | 25 | 0.3% | 80% | 0.3% | 0 |
| Good Morning (unarmed.nsig) | 12 | 0.1% | 58% | 0.2% | 0 |
| Both Neighbours (unarmed.dsig) | 9 | 0.1% | 22% | 0.1% | 0 |

## Self-destructs one by one

- Tavi at 0%, not hit in this stock (match 170, seed 171)
- Brannoc at 33%, 7.4 s after the last hit, credited to the opponent by the rules (match 180, seed 181)

## Faults

None.

## Definitions

- **Self-destruct**: a stock lost by the fighter's own mistake. Either no opponent hit the fighter in the last 8 s (what the rules call a self-destruct), or the fighter had already stood on solid ground, free to act, since the last hit.
- **Stuck**: no damage and no lost stock for 45 s, or a fighter who cannot act for more than 10 s, or a match that does not end.
- **Out of bounds**: a fighter beyond a blast line without being knocked out, or more than 2 wu inside a solid block; an item or arrow more than 600 wu beyond the blast lines.
