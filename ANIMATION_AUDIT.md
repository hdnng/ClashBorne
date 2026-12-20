# Animation audit

Reproduce with `node tools/anim-audit.mjs --seeds 101,310007,520019`. Everything is measured on the solved bones of fighters in the real simulation.

**1 findings.**

| Check | Covers | Result |
|---|---:|---:|
| Required clips | 18 loadouts, 38 clips each | passed |
| Moves: whole phase axis, three poses, fastest while active, ends with the frame data | 198 moves; DEX 3, 5, 8 and the own one, both sides, charged, on hit (103 could be made to hit) | passed |
| Hitboxes lie on the weapon or limb on every active tick | 176 moves with a drawn striking part, both sides | passed |
| Planted feet do not slide | limit 2 wu per tick; 8 movements and 2 moving platforms per fighter, 3 loadouts, both sides, every moment of the cycle | passed |
| Walk and run cycles | contact, down, passing and up for each leg, half a cycle apart, arms against legs, hip bob, lean | passed |
| No joint pops | 36 matches of 60 s between Expert bots on all stages, 292 different changes of clip | **1 failed** |
| No foot slides in these matches (idle, walk, run) | limit 2 wu per tick, moving platforms included | passed |

## Findings

- pops: hurtLight > hurtHeavy: 1 jumps of handF (Sorrel). Largest: handF moves 58.2 wu in one tick, 23.2 more than the motion around it: sorrel, unarmed, hurtLight > hurtHeavy, tick 6 of the new clip (lantern, seed 520022, tick 689)

## 1. Required clips

Who provides each clip: **own** = made for this character alone, *weapon* = shared by everybody with this weapon, *shared* = the clip of all fighters. Taunt, victory and the signatures must be the character's own.

| Clip | Brannoc unarmed | Brannoc hammer | Brannoc fists | Sorrel unarmed | Sorrel bow | Sorrel blade | Maelis unarmed | Maelis scythe | Maelis lance | Veyra unarmed | Veyra blade | Veyra hammer | Tavi unarmed | Tavi fists | Tavi scythe | Oriane unarmed | Oriane lance | Oriane bow |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| idle | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| walk | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| run | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| dash | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| skid | own | own | own | shared | shared | shared | own | own | own | shared | shared | shared | own | own | own | own | shared | shared |
| jumpStart | shared | shared | shared | shared | shared | shared | own | own | own | own | own | own | shared | shared | shared | shared | shared | shared |
| jumpRise | own | own | own | shared | shared | shared | own | own | own | own | own | own | shared | shared | shared | shared | shared | shared |
| airJump | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| apex | shared | shared | shared | shared | shared | shared | own | own | own | own | own | own | shared | shared | shared | shared | shared | shared |
| fall | own | own | own | shared | shared | shared | own | own | own | own | own | own | shared | shared | shared | own | own | own |
| fastFall | own | own | own | shared | shared | shared | own | own | own | shared | shared | shared | shared | shared | shared | shared | shared | shared |
| land | own | own | own | shared | shared | shared | own | own | own | own | own | own | own | own | own | own | shared | shared |
| wallCling | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| wallJump | shared | weapon | shared | shared | shared | shared | shared | shared | shared | shared | shared | weapon | shared | shared | shared | shared | shared | shared |
| dodgeSpot | own | own | own | shared | shared | shared | own | own | own | shared | shared | weapon | shared | shared | shared | shared | shared | shared |
| dodgeDir | own | own | own | shared | shared | shared | own | own | own | own | own | own | shared | shared | shared | shared | shared | shared |
| hurtLight | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| hurtHeavy | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| tumble | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| ko | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| respawn | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| taunt | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| victory | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| defeat | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| pickup | shared | weapon | shared | shared | shared | shared | own | own | own | shared | shared | weapon | shared | shared | shared | shared | shared | shared |
| throw | shared | weapon | shared | shared | shared | shared | shared | shared | shared | shared | shared | weapon | shared | shared | shared | shared | shared | shared |
| intro | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own | own |
| nlight | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| slight | weapon | own | own | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| dlight | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| nair | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| sair | weapon | own | own | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| dair | weapon | own | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | own | weapon | weapon | weapon | weapon | weapon | weapon |
| recovery | weapon | own | own | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| gpound | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon | weapon |
| nsig | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own |
| ssig | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own |
| dsig | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own | weapon | own | own |

## 2. Moves

Every move is thrown with real buttons in a real match. The animation has to show phase time 1 on the first active tick, 2 on the first tick of the recovery, and to be over on the tick on which the fighter is free again, at DEX 3, 5 and 8, facing right and left, fully charged, and after a hit.
Poses are compared by the mean distance of nine body points and the tip of the weapon: stance to wind-up at least 5 wu, wind-up to strike at least 9, strike to follow-through at least 5. Smallest values: tavi unarmed.recovery 9.5, sorrel bow.slight 12.5, maelis lance.sair 5.4.
"Peak" is the tick with the highest speed of the striking part, counted from the first active tick; looked for between three ticks before the first and two ticks after the last tick that can hurt. Nothing outside of that window may be more than a tenth faster. "Gap" is the largest space between a live hitbox and the part that deals it (negative: they overlap). "Tip" is how far the tip of the weapon sticks out of everything that hurts. Basic moves share hitboxes made on the standard body, so short and tall fighters differ a little (ruling 10).

| Move | Name | Ticks | Wind-up | Strike | Follow | Peak | Gap | Tip | Result |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| brannoc unarmed.nlight | Doorknock | 5+3+15 | 31.5 | 21.2 | 10.3 | 0 of 0..2 (81.3) | -3.1 | – | ok |
| brannoc unarmed.slight | Boot Print | 6+3+18 | 32.6 | 31.6 | 26.8 | 0 of 0..2 (39.2) | -13.9 | – | ok |
| brannoc unarmed.dlight | Rug Pull | 6+3+17 | 26.9 | 32.9 | 21.8 | 0 of 0..2 (58.2) | -15.7 | – | ok |
| brannoc unarmed.nair | Pinwheel | 5+3+16 | 45.5 | 49.6 | 16.2 | 2 of 0..2 (116.1) | -5.6 | – | ok |
| brannoc unarmed.sair | Kite Kick | 6+3+17 | 31.2 | 53.2 | 21.1 | 0 of 0..2 (51.8) | -18.9 | – | ok |
| brannoc unarmed.dair | Doormat | 7+3+18 | 32.5 | 45.4 | 10.2 | 0 of 0..2 (62.8) | -15.3 | – | ok |
| brannoc unarmed.recovery | Beanstalk | 7+8+17 | 23.2 | 64.2 | 27.5 | 1 of 0..7 (82.3) | 1.2 | – | ok |
| brannoc unarmed.gpound | Sack of Bricks | 7+90+18 | 43.6 | 47.7 | 33.4 | 0 of 0..19 (17.4) | -24.5 | – | ok |
| brannoc unarmed.nsig | Good Morning | 19+4+30 | 42 | 39.2 | 13.7 | 1 of 0..3 (56.4) | -11.7 | – | ok |
| brannoc unarmed.ssig | Payday | 20+4+32 | 32.7 | 84.8 | 16.9 | 0 of 0..3 (115.1) | -5.3 | – | ok |
| brannoc unarmed.dsig | Both Neighbours | 19+4+31 | 43.9 | 58.4 | 10.4 | 0 of 0..3 (104.8) | -7.5 | – | ok |
| brannoc hammer.nlight | Nail on the Head | 11+4+25 | 36 | 43.8 | 15.1 | 0 of 0..3 (182.3) | -9.1 | 11.9 | ok |
| brannoc hammer.slight | Wrecking Ball | 13+4+28 | 40.1 | 51 | 20.3 | 0 of 0..3 (183.1) | -7.8 | 14.8 | ok |
| brannoc hammer.dlight | Raise the Roof | 12+4+26 | 35.1 | 39.6 | 56.8 | 0 of 0..3 (144.8) | -11.6 | 11 | ok |
| brannoc hammer.nair | Cement Mixer | 11+4+26 | 29.7 | 50.6 | 64.8 | 0 of 0..3 (185.1) | -9.1 | 10.2 | ok |
| brannoc hammer.sair | Swing Shift | 11+4+26 | 41.7 | 88.3 | 26.7 | 0 of 0..3 (213) | -7.8 | 14.7 | ok |
| brannoc hammer.dair | Trapdoor | 13+4+28 | 40.1 | 86.1 | 92.7 | 0 of 0..3 (180.7) | -9.7 | 12.6 | ok |
| brannoc hammer.recovery | Skylight | 12+9+26 | 26.7 | 47.2 | 28.9 | 0 of 0..8 (130.8) | 0.6 | 30.5 | ok |
| brannoc hammer.gpound | Jackhammer | 14+90+29 | 39.5 | 66.6 | 25.5 | -1 of 0..19 (126.4) | -14.3 | -1.9 | ok |
| brannoc hammer.nsig | Bellows Burst | 21+10+36 | 29.5 | 24.2 | 21.1 | – | – | – | ok |
| brannoc hammer.ssig | Anvil Express | 21+15+39 | 28 | 66.8 | 39.4 | 11 of 0..14 (147.3) | -36.4 | -10.2 | ok |
| brannoc hammer.dsig | Quench | 22+8+36 | 37.5 | 56.3 | 16.7 | – | – | – | ok |
| brannoc fists.nlight | Quick Bite | 6+4+16 | 27.3 | 38.4 | 11.8 | 2 of 0..3 (96.2) | -12.3 | – | ok |
| brannoc fists.slight | Knuckle Sandwich | 7+4+19 | 25.5 | 63.2 | 27.6 | 0 of 0..3 (144.9) | -10.8 | – | ok |
| brannoc fists.dlight | Upper Crust | 7+3+18 | 24.5 | 57.9 | 22.3 | 1 of 0..2 (109.3) | -17.6 | – | ok |
| brannoc fists.nair | Egg Beater | 6+4+17 | 50.2 | 56 | 50.1 | 0 of 0..3 (175.6) | -13.4 | – | ok |
| brannoc fists.sair | Fruit Punch | 7+3+18 | 46 | 55.8 | 10.2 | 0 of 0..2 (169.1) | -13.6 | – | ok |
| brannoc fists.dair | Knead to Know | 7+4+19 | 38.5 | 45.2 | 51.9 | 0 of 0..3 (183.6) | -7 | – | ok |
| brannoc fists.recovery | Pressure Cooker | 7+9+17 | 33.9 | 43.2 | 19.1 | 0 of 0..8 (124.1) | -9.4 | – | ok |
| brannoc fists.gpound | Pound Cake | 8+90+19 | 62 | 92.5 | 61.1 | 0 of 0..18 (197.7) | 0.5 | – | ok |
| brannoc fists.nsig | Rivet Rain | 19+20+35 | 24.7 | 39.1 | 46.4 | – | – | – | ok |
| brannoc fists.ssig | Piston Line | 21+8+36 | 20 | 52.7 | 42.2 | 0 of 0..7 (151.1) | -35.3 | -16.5 | ok |
| brannoc fists.dsig | Tremor Clap | 20+9+34 | 42.2 | 60.6 | 8.8 | – | – | – | ok |
| sorrel unarmed.nlight | Doorknock | 5+3+13 | 11.7 | 21.8 | 8.6 | 0 of 0..2 (51.1) | -13.8 | – | ok |
| sorrel unarmed.slight | Boot Print | 6+3+16 | 19.1 | 21.6 | 16.9 | -2 of 0..2 (39.7) | -19.4 | – | ok |
| sorrel unarmed.dlight | Rug Pull | 6+3+15 | 22.1 | 23.5 | 16.6 | 0 of 0..2 (73.6) | -20.3 | – | ok |
| sorrel unarmed.nair | Pinwheel | 5+3+14 | 26.9 | 32.7 | 10.8 | 2 of 0..2 (71.5) | -16.8 | – | ok |
| sorrel unarmed.sair | Kite Kick | 6+3+15 | 23 | 37.6 | 15.1 | 0 of 0..2 (44.7) | -19.5 | – | ok |
| sorrel unarmed.dair | Doormat | 7+3+16 | 30.2 | 37.9 | 6.6 | 0 of 0..2 (71.5) | -21.6 | – | ok |
| sorrel unarmed.recovery | Beanstalk | 7+8+15 | 14.1 | 45.6 | 23.5 | 1 of 0..7 (57.1) | -17.6 | – | ok |
| sorrel unarmed.gpound | Sack of Bricks | 7+90+16 | 32.5 | 63.4 | 25.1 | 0 of 0..19 (28.9) | -31.5 | – | ok |
| sorrel unarmed.nsig | Good Morning | 18+4+27 | 21.3 | 50.9 | 14.3 | 0 of 0..3 (42.8) | -18.6 | – | ok |
| sorrel unarmed.ssig | Payday | 19+4+29 | 31.2 | 64.5 | 10.4 | 0 of 0..3 (76.4) | -17.8 | – | ok |
| sorrel unarmed.dsig | Both Neighbours | 18+4+28 | 31.7 | 52.7 | 9.5 | 0 of 0..3 (81.6) | -19.6 | – | ok |
| sorrel bow.nlight | Pluck | 9+3+19 | 25.6 | 52.4 | 9.4 | 0 of 0..2 (101.5) | -14.5 | -5.4 | ok |
| sorrel bow.slight | Open String | 12+3+21 | 17.9 | 12.5 | 11.6 | – | – | – | ok |
| sorrel bow.dlight | Bass Line | 10+3+20 | 29.4 | 54.5 | 16.3 | 1 of 0..2 (97.5) | -15 | -10.6 | ok |
| sorrel bow.nair | Fiddlesticks | 9+3+19 | 17 | 30.4 | 6.7 | 2 of 0..2 (113.1) | -13.3 | -5.9 | ok |
| sorrel bow.sair | High Note | 10+3+20 | 18.5 | 26.5 | 8.8 | – | – | – | ok |
| sorrel bow.dair | Drop D | 10+3+21 | 30.6 | 47.3 | 19.7 | 0 of 0..2 (95.9) | -15.2 | -7.7 | ok |
| sorrel bow.recovery | Crescendo | 9+9+20 | 23.1 | 30.9 | 10.9 | – | – | – | ok |
| sorrel bow.gpound | Bass Drop | 12+90+21 | 55.3 | 19.1 | 63.1 | -1 of 0..20 (78.4) | -13.8 | 1 | ok |
| sorrel bow.nsig | Skyletter | 18+4+29 | 28.7 | 24.5 | 15.6 | – | – | – | ok |
| sorrel bow.ssig | Express Delivery | 19+4+32 | 18.5 | 19.7 | 21.8 | – | – | – | ok |
| sorrel bow.dsig | Return to Sender | 16+9+29 | 24.4 | 79.5 | 78.4 | 2 of 0..8 (41.8) | -11 | – | ok |
| sorrel blade.nlight | Letter Opener | 7+3+16 | 32 | 58.7 | 10.5 | 0 of 0..2 (156.4) | -15.8 | -10.4 | ok |
| sorrel blade.slight | Underline | 8+4+19 | 37.9 | 72 | 6.6 | 0 of 0..3 (172.6) | -13.9 | -2.6 | ok |
| sorrel blade.dlight | Footnote | 8+4+17 | 31.8 | 54.3 | 11.6 | 0 of 0..3 (125) | -14.6 | -9.4 | ok |
| sorrel blade.nair | Capital O | 8+4+17 | 49.7 | 61.7 | 66.2 | 1 of 0..3 (230.4) | -11.8 | -10.4 | ok |
| sorrel blade.sair | Page Turner | 8+3+17 | 30.4 | 45.1 | 24.3 | 0 of 0..2 (132.8) | -16.3 | -9 | ok |
| sorrel blade.dair | Drop Cap | 9+4+18 | 39.8 | 57.4 | 24 | 0 of 0..3 (176) | -15.4 | -8.4 | ok |
| sorrel blade.recovery | Upper Case | 8+9+17 | 35.9 | 54 | 15 | 0 of 0..8 (137.1) | -13.7 | -1.2 | ok |
| sorrel blade.gpound | Full Stop | 10+90+19 | 34.5 | 40.5 | 26.7 | 0 of 0..19 (64.7) | -16 | -3.2 | ok |
| sorrel blade.nsig | Tail-Spin | 17+12+30 | 48.1 | 94.4 | 88.7 | 0 of 0..11 (98.4) | -12.7 | 3.4 | ok |
| sorrel blade.ssig | Priority Dash | 19+5+33 | 42.7 | 59.9 | 13.8 | 1 of 0..4 (209.5) | -19.6 | -7.3 | ok |
| sorrel blade.dsig | Paper Cuts | 15+8+29 | 26.1 | 37.8 | 8.2 | – | – | – | ok |
| maelis unarmed.nlight | Doorknock | 5+3+14 | 15.2 | 17.6 | 7.2 | 0 of 0..2 (52.9) | -17.2 | – | ok |
| maelis unarmed.slight | Boot Print | 6+3+17 | 15 | 22 | 18.3 | -2 of 0..2 (40.1) | -19.9 | – | ok |
| maelis unarmed.dlight | Rug Pull | 6+3+16 | 31.5 | 24.5 | 16 | 0 of 0..2 (76.1) | -19.6 | – | ok |
| maelis unarmed.nair | Pinwheel | 5+3+15 | 29 | 33.6 | 11.3 | 2 of 0..2 (73.9) | -20.4 | – | ok |
| maelis unarmed.sair | Kite Kick | 6+3+16 | 24.7 | 39.9 | 13.3 | 0 of 0..2 (42.6) | -19.3 | – | ok |
| maelis unarmed.dair | Doormat | 7+3+17 | 28.3 | 39.1 | 7.7 | 0 of 0..2 (72.5) | -22 | – | ok |
| maelis unarmed.recovery | Beanstalk | 7+8+16 | 17.1 | 53 | 21 | 1 of 0..7 (59.7) | -15.6 | – | ok |
| maelis unarmed.gpound | Sack of Bricks | 7+90+17 | 37.6 | 66.8 | 27 | 0 of 0..19 (32) | -29.3 | – | ok |
| maelis unarmed.nsig | Good Morning | 18+4+28 | 28.7 | 53.6 | 15 | 0 of 0..3 (45.2) | -21.9 | – | ok |
| maelis unarmed.ssig | Payday | 19+4+30 | 36.1 | 66.5 | 11.5 | 0 of 0..3 (78.1) | -21.3 | – | ok |
| maelis unarmed.dsig | Both Neighbours | 18+4+29 | 27.4 | 55 | 8 | 0 of 0..3 (84.9) | -21.6 | – | ok |
| maelis scythe.nlight | Quarter Moon | 10+5+20 | 32.7 | 55 | 19.8 | 0 of 0..4 (121.5) | -46.7 | -17.1 | ok |
| maelis scythe.slight | Tidal Pull | 12+6+23 | 41.1 | 44.5 | 34.8 | 0 of 0..5 (127.8) | -32.8 | -16 | ok |
| maelis scythe.dlight | Moonrise | 13+5+21 | 27.4 | 53.1 | 29.2 | 2 of 0..4 (78.4) | -48.6 | -16.6 | ok |
| maelis scythe.nair | Orbit | 10+6+21 | 26.6 | 23.1 | 34.5 | -1 of 0..5 (126.7) | -47.1 | -16.6 | ok |
| maelis scythe.sair | Slingshot | 10+5+21 | 29.8 | 38.5 | 33.5 | -1 of 0..4 (144.8) | -20.2 | -20 | ok |
| maelis scythe.dair | Spring Tide | 11+6+22 | 29.9 | 52.8 | 54.6 | 0 of 0..5 (185.4) | -48.1 | -13.8 | ok |
| maelis scythe.recovery | Gravity Assist | 10+9+21 | 34.5 | 31.4 | 37.2 | -1 of 0..8 (207.6) | -32.9 | -0.1 | ok |
| maelis scythe.gpound | Moonfall | 11+90+22 | 43 | 59.7 | 75.1 | 19 of 0..21 (128.2) | -20.6 | 8.6 | ok |
| maelis scythe.nsig | Evensong | 17+12+31 | 39.2 | 53.5 | 20.8 | – | – | – | ok |
| maelis scythe.ssig | Toll the Hour | 19+19+33 | 34.7 | 81.7 | 33.9 | 1 of 0..18 (189.6) | -51.6 | -18.7 | ok |
| maelis scythe.dsig | Grave Pendulum | 16+9+30 | 40 | 68.1 | 20 | 2 of 0..8 (93.8) | -50.6 | -18.1 | ok |
| maelis lance.nlight | Fine Point | 9+3+20 | 23.3 | 45.7 | 9.4 | -1 of 0..2 (44.9) | -18 | -9 | ok |
| maelis lance.slight | Beeline | 10+4+23 | 24.5 | 55.6 | 14.4 | 1 of 0..3 (72.6) | -19.3 | -10.6 | ok |
| maelis lance.dlight | Right Angle | 10+4+21 | 33.8 | 41.2 | 8.2 | 1 of 0..3 (72.7) | -19.1 | -6.8 | ok |
| maelis lance.nair | Protractor | 9+4+21 | 43.3 | 62 | 8 | 0 of 0..3 (120.5) | -19.2 | -10.3 | ok |
| maelis lance.sair | Tangent | 10+3+21 | 21.1 | 48.9 | 5.4 | 0 of 0..2 (80.9) | -18.8 | -11.7 | ok |
| maelis lance.dair | Steep Slope | 11+4+22 | 32.5 | 68.5 | 23.7 | 0 of 0..3 (58.5) | -16.9 | -11.4 | ok |
| maelis lance.recovery | Hypotenuse | 9+9+21 | 24.1 | 45.3 | 53 | 0 of 0..8 (119.3) | -3.7 | 12.7 | ok |
| maelis lance.gpound | Baseline | 11+90+22 | 31.4 | 80.3 | 29.5 | 0 of 0..19 (69.5) | -18.1 | 1.7 | ok |
| maelis lance.nsig | Steeple | 18+8+32 | 33.1 | 48.8 | 13.6 | 0 of 0..7 (51.4) | -25.5 | -12.7 | ok |
| maelis lance.ssig | Procession | 18+19+32 | 26 | 68.5 | 10.1 | 14 of 0..18 (108.1) | -21.6 | -8.9 | ok |
| maelis lance.dsig | Last Rites | 18+10+33 | 22.9 | 34.3 | 9.4 | – | – | – | ok |
| veyra unarmed.nlight | Doorknock | 5+3+14 | 20.2 | 18.8 | 7.3 | 0 of 0..2 (61) | -23 | – | ok |
| veyra unarmed.slight | Boot Print | 6+3+17 | 22.2 | 24.5 | 19.8 | -2 of 0..2 (43.2) | -19 | – | ok |
| veyra unarmed.dlight | Rug Pull | 6+3+16 | 27.7 | 29.3 | 17 | 0 of 0..2 (77.4) | -19.7 | – | ok |
| veyra unarmed.nair | Pinwheel | 5+3+15 | 33.8 | 37.5 | 12.1 | 2 of 0..2 (82.7) | -24 | – | ok |
| veyra unarmed.sair | Kite Kick | 6+3+16 | 26.2 | 43.2 | 14.8 | 0 of 0..2 (45.1) | -21 | – | ok |
| veyra unarmed.dair | Doormat | 7+3+17 | 29.4 | 41.4 | 8.2 | 0 of 0..2 (74.3) | -21.2 | – | ok |
| veyra unarmed.recovery | Beanstalk | 7+8+16 | 19.6 | 55.9 | 22.3 | 1 of 0..7 (62.6) | -14.9 | – | ok |
| veyra unarmed.gpound | Sack of Bricks | 7+90+17 | 35.7 | 69.8 | 28.2 | 0 of 0..19 (32.2) | -31.4 | – | ok |
| veyra unarmed.nsig | Good Morning | 18+4+28 | 31.8 | 53.5 | 15.8 | 0 of 0..3 (46.7) | -27.3 | – | ok |
| veyra unarmed.ssig | Payday | 19+4+30 | 31.4 | 71.7 | 12.3 | 0 of 0..3 (85.4) | -25.8 | – | ok |
| veyra unarmed.dsig | Both Neighbours | 18+4+29 | 33.3 | 57.4 | 8.7 | 0 of 0..3 (88.5) | -26 | – | ok |
| veyra blade.nlight | Letter Opener | 7+3+17 | 38.8 | 65.4 | 11.9 | 0 of 0..2 (166.1) | -21.8 | -6.1 | ok |
| veyra blade.slight | Underline | 8+4+20 | 45.1 | 80.1 | 8.2 | 0 of 0..3 (184.5) | -20.9 | -5.8 | ok |
| veyra blade.dlight | Footnote | 8+4+18 | 42.8 | 59.1 | 13.1 | 0 of 0..3 (132.5) | -20.1 | -6.3 | ok |
| veyra blade.nair | Capital O | 8+4+18 | 53.3 | 67.3 | 73 | 1 of 0..3 (245.6) | -16.8 | -4 | ok |
| veyra blade.sair | Page Turner | 8+3+18 | 34.7 | 48.7 | 25.8 | 0 of 0..2 (134.5) | -20.2 | -7.4 | ok |
| veyra blade.dair | Drop Cap | 9+4+19 | 43.8 | 63.6 | 26 | 0 of 0..3 (186.8) | -21.7 | -7.4 | ok |
| veyra blade.recovery | Upper Case | 8+9+18 | 40.8 | 56.8 | 16 | 0 of 0..8 (144.8) | -11.3 | 9.1 | ok |
| veyra blade.gpound | Full Stop | 10+90+20 | 34.4 | 44.4 | 28.3 | 0 of 0..19 (71.6) | -18.7 | -8.8 | ok |
| veyra blade.nsig | Sundial | 17+7+30 | 43.6 | 58.5 | 39.2 | 0 of 0..6 (186.6) | -19.3 | -1.9 | ok |
| veyra blade.ssig | Broken Oath | 20+5+34 | 40.4 | 87.3 | 17 | 1 of 0..4 (150.9) | -21.5 | -7.8 | ok |
| veyra blade.dsig | Kneel | 19+10+30 | 27 | 45 | 13.4 | – | – | – | ok |
| veyra hammer.nlight | Nail on the Head | 11+4+23 | 29.1 | 38.8 | 15 | 0 of 0..3 (165.1) | -23.6 | -7.1 | ok |
| veyra hammer.slight | Wrecking Ball | 13+4+26 | 37.1 | 48.4 | 21.3 | 0 of 0..3 (167.6) | -16 | -2.4 | ok |
| veyra hammer.dlight | Raise the Roof | 12+4+24 | 31.8 | 54.9 | 45.2 | 0 of 0..3 (125.9) | -23.9 | -6.1 | ok |
| veyra hammer.nair | Cement Mixer | 11+4+24 | 29.1 | 42.8 | 54.8 | 0 of 0..3 (168.6) | -23.5 | -7.1 | ok |
| veyra hammer.sair | Swing Shift | 11+4+24 | 40.2 | 53.9 | 29.7 | 0 of 0..3 (193.9) | -24.1 | -7.3 | ok |
| veyra hammer.dair | Trapdoor | 13+4+26 | 36.4 | 73.4 | 77.1 | 0 of 0..3 (161) | -21.9 | -6.7 | ok |
| veyra hammer.recovery | Skylight | 12+9+24 | 28.2 | 45.8 | 29.2 | 0 of 0..8 (112.2) | -11.3 | 13.6 | ok |
| veyra hammer.gpound | Jackhammer | 14+90+27 | 39 | 62.7 | 29.3 | -1 of 0..19 (115.1) | -19.2 | -7.3 | ok |
| veyra hammer.nsig | High Noon | 18+14+30 | 36 | 51.9 | 28.8 | 2 of 0..13 (119.6) | -41.4 | -8.4 | ok |
| veyra hammer.ssig | Verdict | 19+13+34 | 37.7 | 77.3 | 34.4 | -1 of 0..12 (140.4) | -20 | 20.9 | ok |
| veyra hammer.dsig | Gavel | 19+13+32 | 28.6 | 47.4 | 23.2 | 1 of 0..12 (144.9) | -41.6 | -7.8 | ok |
| tavi unarmed.nlight | Doorknock | 5+3+13 | 16 | 20.6 | 8.6 | 0 of 0..2 (54.3) | -16.3 | – | ok |
| tavi unarmed.slight | Boot Print | 6+3+16 | 25.2 | 22.3 | 17.9 | 0 of 0..2 (35.5) | -12.3 | – | ok |
| tavi unarmed.dlight | Rug Pull | 6+3+15 | 31.1 | 21.1 | 16.7 | 0 of 0..2 (65.1) | -17.7 | – | ok |
| tavi unarmed.nair | Pinwheel | 5+3+14 | 21.9 | 34.8 | 11.6 | 2 of 0..2 (77.5) | -17.4 | – | ok |
| tavi unarmed.sair | Kite Kick | 6+3+15 | 15.8 | 38.5 | 15.6 | 0 of 0..2 (43.2) | -15.9 | – | ok |
| tavi unarmed.dair | Doormat | 7+3+16 | 35.7 | 37.6 | 6.3 | 0 of 0..2 (64.8) | -15.5 | – | ok |
| tavi unarmed.recovery | Beanstalk | 7+8+15 | 9.5 | 46.1 | 23.1 | 1 of 0..7 (61.1) | -15.5 | – | ok |
| tavi unarmed.gpound | Sack of Bricks | 7+90+16 | 37.9 | 60 | 24.2 | 0 of 0..19 (23.4) | -34.1 | – | ok |
| tavi unarmed.nsig | Good Morning | 17+4+26 | 24.6 | 52.5 | 12.7 | 0 of 0..3 (47.1) | -19.9 | – | ok |
| tavi unarmed.ssig | Payday | 18+4+28 | 46.3 | 65.2 | 11.8 | 0 of 0..3 (84.4) | -19.9 | – | ok |
| tavi unarmed.dsig | Both Neighbours | 17+4+27 | 28.3 | 50.9 | 8.2 | 0 of 0..3 (86.6) | -23 | – | ok |
| tavi fists.nlight | Quick Bite | 6+4+14 | 20.8 | 33.9 | 9.6 | 0 of 0..3 (65.7) | -27.5 | – | ok |
| tavi fists.slight | Knuckle Sandwich | 7+4+17 | 32 | 50.5 | 30.9 | 0 of 0..3 (111.8) | -25.7 | – | ok |
| tavi fists.dlight | Upper Crust | 7+3+16 | 31 | 44.9 | 10.7 | 1 of 0..2 (88.3) | -23.6 | – | ok |
| tavi fists.nair | Egg Beater | 6+4+15 | 24.2 | 39.8 | 38.3 | 0 of 0..3 (133.2) | -24.9 | – | ok |
| tavi fists.sair | Fruit Punch | 7+3+16 | 25.6 | 41.7 | 6.4 | 0 of 0..2 (127.3) | -26.9 | – | ok |
| tavi fists.dair | Knead to Know | 7+4+17 | 29.2 | 33.6 | 36.4 | 0 of 0..3 (136.7) | -30.5 | – | ok |
| tavi fists.recovery | Pressure Cooker | 7+9+15 | 15.4 | 37.5 | 37.8 | 0 of 0..8 (95.9) | -29.8 | – | ok |
| tavi fists.gpound | Pound Cake | 8+90+17 | 58.6 | 74.8 | 59 | 0 of 0..18 (139.7) | -29.5 | – | ok |
| tavi fists.nsig | Static Crown | 16+8+29 | 43.2 | 64 | 57 | 0 of 0..7 (94.4) | -26.7 | – | ok |
| tavi fists.ssig | Skipping Bolt | 17+12+31 | 51.7 | 72.6 | 18.6 | 9 of 0..11 (81.1) | -28.6 | – | ok |
| tavi fists.dsig | Grounded! | 17+8+29 | 43.7 | 66.6 | 35.2 | – | – | – | ok |
| tavi scythe.nlight | Quarter Moon | 10+5+19 | 38 | 54.5 | 18.8 | 0 of 0..4 (122.4) | -45.6 | -13.5 | ok |
| tavi scythe.slight | Tidal Pull | 12+6+21 | 42 | 59.3 | 38 | 0 of 0..5 (128.4) | -31.9 | -16 | ok |
| tavi scythe.dlight | Moonrise | 13+5+20 | 24.3 | 50.9 | 27.5 | 2 of 0..4 (78) | -43.7 | -13 | ok |
| tavi scythe.nair | Orbit | 10+6+20 | 23.5 | 24 | 35.2 | -1 of 0..5 (127.4) | -43.8 | -11.4 | ok |
| tavi scythe.sair | Slingshot | 10+5+20 | 36.5 | 38.7 | 36.2 | -1 of 0..4 (146.6) | -19.3 | -13.8 | ok |
| tavi scythe.dair | Spring Tide | 11+6+20 | 26.2 | 57.2 | 54.8 | 0 of 0..5 (186.9) | -50.4 | -9.5 | ok |
| tavi scythe.recovery | Gravity Assist | 10+9+20 | 28.2 | 57 | 36.4 | -1 of 0..8 (208) | -32.7 | -5.7 | ok |
| tavi scythe.gpound | Moonfall | 11+90+20 | 37.9 | 61.7 | 80.6 | 19 of 0..21 (137.3) | 1.1 | 35.8 | ok |
| tavi scythe.nsig | Kite String | 16+14+28 | 38.9 | 37.9 | 43 | 0 of 0..13 (11.8) | -35.1 | – | ok |
| tavi scythe.ssig | Yo-Yo Storm | 18+16+32 | 49.3 | 75.5 | 63.2 | 0 of 0..15 (136.9) | -51.8 | -18.6 | ok |
| tavi scythe.dsig | Jump Rope | 16+12+28 | 41.7 | 48.9 | 50.6 | 11 of 0..11 (98) | -16.5 | 27.3 | ok |
| oriane unarmed.nlight | Doorknock | 5+3+14 | 17.9 | 23.8 | 7.4 | 0 of 0..2 (58.4) | -21 | – | ok |
| oriane unarmed.slight | Boot Print | 6+3+17 | 23.8 | 24.7 | 20.8 | -2 of 0..2 (41.3) | -17.7 | – | ok |
| oriane unarmed.dlight | Rug Pull | 6+3+16 | 26.3 | 30 | 18.1 | 0 of 0..2 (78.2) | -19.7 | – | ok |
| oriane unarmed.nair | Pinwheel | 5+3+15 | 33.3 | 37.5 | 12.2 | 2 of 0..2 (81.3) | -22.5 | – | ok |
| oriane unarmed.sair | Kite Kick | 6+3+16 | 26.9 | 45.5 | 15 | 0 of 0..2 (47) | -20.9 | – | ok |
| oriane unarmed.dair | Doormat | 7+3+17 | 33.3 | 42.2 | 8.3 | 0 of 0..2 (75.5) | -20.2 | – | ok |
| oriane unarmed.recovery | Beanstalk | 7+8+16 | 19.3 | 57.5 | 22.8 | 1 of 0..7 (64.3) | -11 | – | ok |
| oriane unarmed.gpound | Sack of Bricks | 7+90+17 | 35.2 | 72.6 | 28.6 | 0 of 0..19 (33.8) | -31.1 | – | ok |
| oriane unarmed.nsig | Good Morning | 18+4+28 | 30.8 | 54.9 | 16.3 | 0 of 0..3 (48.5) | -24 | – | ok |
| oriane unarmed.ssig | Payday | 19+4+30 | 29.4 | 72.5 | 13.2 | 0 of 0..3 (86.1) | -25.7 | – | ok |
| oriane unarmed.dsig | Both Neighbours | 18+4+29 | 37.2 | 57.6 | 8.6 | 0 of 0..3 (90.2) | -25.9 | – | ok |
| oriane lance.nlight | Fine Point | 9+3+20 | 15.1 | 27.1 | 10.2 | -1 of 0..2 (49.1) | -16.8 | -3.8 | ok |
| oriane lance.slight | Beeline | 10+4+23 | 17.7 | 58.7 | 15.4 | 1 of 0..3 (77.8) | -16.4 | -2.8 | ok |
| oriane lance.dlight | Right Angle | 10+4+21 | 25.3 | 43.4 | 8.5 | 1 of 0..3 (73.7) | -19 | -2.3 | ok |
| oriane lance.nair | Protractor | 9+4+21 | 47.6 | 66.5 | 8.4 | 0 of 0..3 (122.2) | -15.5 | -0.7 | ok |
| oriane lance.sair | Tangent | 10+3+21 | 21.4 | 54 | 5.8 | 0 of 0..2 (91.3) | -15.5 | -3.4 | ok |
| oriane lance.dair | Steep Slope | 11+4+22 | 34 | 62.2 | 25.1 | 0 of 0..3 (68) | -16.1 | -7.1 | ok |
| oriane lance.recovery | Hypotenuse | 9+9+21 | 22.1 | 47.5 | 54.2 | 0 of 0..8 (125.9) | -4.8 | 20.6 | ok |
| oriane lance.gpound | Baseline | 11+90+22 | 33.5 | 86.2 | 30 | 0 of 0..19 (74.9) | -17 | 6.6 | ok |
| oriane lance.nsig | Breach | 19+10+31 | 33.9 | 64 | 33.6 | – | – | – | ok |
| oriane lance.ssig | Ramming Speed | 20+12+34 | 34.7 | 67.5 | 54.2 | 0 of 0..11 (85.8) | -20.8 | -6 | ok |
| oriane lance.dsig | Drop Anchor | 19+5+33 | 32.9 | 59.2 | 34.5 | – | – | – | ok |
| oriane bow.nlight | Pluck | 9+3+20 | 29.4 | 58 | 12.5 | 0 of 0..2 (108.7) | -18.8 | -2.9 | ok |
| oriane bow.slight | Open String | 12+3+22 | 17.1 | 14 | 14.2 | – | – | – | ok |
| oriane bow.dlight | Bass Line | 10+3+21 | 36.6 | 60.9 | 18 | 1 of 0..2 (106.3) | -19 | -3.3 | ok |
| oriane bow.nair | Fiddlesticks | 9+3+20 | 18.7 | 34.4 | 8.7 | 2 of 0..2 (122) | -19.7 | -2.1 | ok |
| oriane bow.sair | High Note | 10+3+21 | 19 | 31.1 | 9.3 | – | – | – | ok |
| oriane bow.dair | Drop D | 10+3+22 | 32.5 | 52.6 | 22 | 0 of 0..2 (102.9) | -19.5 | -3.8 | ok |
| oriane bow.recovery | Crescendo | 9+9+21 | 27.2 | 35.8 | 10.6 | – | – | – | ok |
| oriane bow.gpound | Bass Drop | 12+90+22 | 64.9 | 21.8 | 71.6 | -1 of 0..20 (90) | -12 | -1.5 | ok |
| oriane bow.nsig | Flare | 18+12+30 | 29.7 | 23.7 | 15.5 | – | – | – | ok |
| oriane bow.ssig | Broadside | 20+4+33 | 43.6 | 21.5 | 43.8 | – | – | – | ok |
| oriane bow.dsig | Depth Charge | 17+8+31 | 21.3 | 39.7 | 31.1 | – | – | – | ok |

Shared hitboxes that miss the drawn part of this body by less than 2 wu on some tick: brannoc unarmed.recovery (1.2), brannoc hammer.recovery (0.6), brannoc fists.gpound (0.5), tavi scythe.gpound (1.1).

Moves that hurt with something else than a limb or weapon (fire, water, light, arrows), so that there is nothing to compare: brannoc hammer.nsig, brannoc hammer.dsig, brannoc fists.nsig, brannoc fists.dsig, sorrel blade.dsig, maelis scythe.nsig, maelis lance.dsig, veyra blade.dsig, tavi fists.dsig, oriane lance.nsig, oriane lance.dsig, oriane bow.nsig, oriane bow.dsig. Their effects have to be checked by eye.

## 3. Feet

Largest movement of a planted foot over the ground within one tick, in wu (= pixels at zoom 1). Walk and run at SPD 3, the own SPD and 9. Turns and stops are repeated with the change on every single tick of a whole cycle. A foot is planted when its heel or ball is within 0.35 wu of the ground at both ends of a tick and the foot is not just coming down; one of the points that touch has to stay where it is (on the tick of a turn: the ankle). In brackets the same within 0.75 wu.

|  | Brannoc | Sorrel | Maelis | Veyra | Tavi | Oriane |
|---|---:|---:|---:|---:|---:|---:|
| walk | 0.11 (0.86) | 0 (0) | 0.07 (0.07) | 0.11 (0.58) | 0 (0) | 0 (0) |
| run | 0.1 (0.94) | 0.2 (0.47) | 0.17 (0.44) | 0.16 (0.51) | 0.11 (0.4) | 0 (0.01) |
| start | 0.05 (0.03) | 0.17 (0.17) | 0.17 (0.53) | 0.04 (0.04) | 0 (0.31) | 0 (0) |
| walk, stop | 0.04 (0.03) | 0 (0) | 0 (0) | 0 (0) | 0 (0) | 0 (0) |
| run, stop | 0.08 (0.04) | 0.16 (0.42) | 0.12 (0.31) | 0.04 (0.04) | 0 (0.31) | 0 (0.01) |
| walk, turn | 0.06 (0.54) | 0 (0.01) | 0 (11.23) | 0.13 (0.37) | 0.15 (0.99) | 0.04 (0.78) |
| run, turn | 0.09 (0.05) | 0.18 (1.07) | 0.2 (0.52) | 0.23 (0.73) | 0.2 (1.09) | 0.45 (1.03) |
| walk, turn twice | 0.42 (9.78) | 0.33 (0.88) | 0.32 (11.23) | 0.18 (0.62) | 0.12 (0.12) | 0.26 (0.58) |
| stand on the gantry | 0.01 (0.01) | 0 (0) | 0 (0) | 0 (0) | 0 (0.01) | 0 (0) |
| walk on the gantry | 0.05 (0.05) | 0 (0.01) | 0 (0.55) | 0 (0) | 0 (0) | 0.37 (0.37) |
| stand on the lift | 0.01 (0.01) | 0 (0) | 0 (0) | 0 (0) | 0 (0.01) | 0 (0) |
| walk on the lift | 0.06 (0.06) | 0 (0) | 0.04 (0.54) | 0.15 (0.15) | 0 (1) | 0.02 (0.86) |

| At platform edges | Brannoc | Sorrel | Maelis | Veyra | Tavi | Oriane |
|---|---:|---:|---:|---:|---:|---:|
| Sole beyond the edge, at most | 0 | 0 | 0 | 0 | 0 | 0 |
| Sole above or below the surface | 0 | 0 | 0 | 0 | 0 | 0 |
| Heel or ball below the ground while moving | 0 | 0 | 0 | 0 | 0 | 0 |
| Tip of the toes below the ground | 4.11 | 1.95 | 2.25 | 1.46 | 2.54 | 1.76 |

## 4. Walk and run cycles

"Apart": share of a cycle between the contacts of the two legs, 0.5 wanted. "Order": steps of the near and far leg in which contact, down, passing and up come in this order. "Bob": vertical way of the hips, at least 2 wu in a run. "Arms": correlation between hand and foot of the same side, -1 = exactly opposite. It is only demanded without a weapon: both hands on a hammer cannot swing apart. "Jump": largest sudden step of any joint, see section 5.

|  | Ticks | Apart | Order | Bob | Lean | Arms | Hand swing | Jump | Result |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Brannoc walk, unarmed | 23.9 | 0.51 | 100% / 100% | 5.7 | 4.2° | -0.95 / -0.95 | 57.3 / 57.3 | 1.7 | ok |
| Brannoc walk, hammer | 23.9 | 0.51 | 100% / 100% | 5.7 | 4.2° | -0.92 / -0.91 | 7.4 / 11.9 | 1.7 | ok |
| Brannoc walk, fists | 23.9 | 0.51 | 100% / 100% | 5.7 | 4.2° | -0.92 / -0.93 | 29.5 / 19.4 | 1.7 | ok |
| Brannoc run, unarmed | 24.2 | 0.5 | 100% / 100% | 10.1 | 27.6° | -0.82 / -0.82 | 69 / 69 | 4.4 | ok |
| Brannoc run, hammer | 24.2 | 0.5 | 100% / 100% | 10.1 | 27.6° | -0.84 / -0.84 | 11.8 / 14.6 | 4.4 | ok |
| Brannoc run, fists | 24.2 | 0.5 | 100% / 100% | 10.1 | 27.6° | -0.83 / -0.83 | 36.5 / 26.2 | 4.4 | ok |
| Sorrel walk, unarmed | 22.6 | 0.49 | 100% / 100% | 8 | 14.1° | -0.95 / -0.94 | 45.2 / 45.2 | 1.9 | ok |
| Sorrel walk, bow | 22.6 | 0.49 | 100% / 100% | 8 | 14.1° | 0.93 / -0.93 | 47.3 / 15.6 | 2.1 | ok |
| Sorrel walk, blade | 22.6 | 0.49 | 100% / 100% | 8 | 14.1° | -0.92 / -0.93 | 16.6 / 7.1 | 1.9 | ok |
| Sorrel run, unarmed | 24.7 | 0.5 | 100% / 100% | 18 | 21.5° | -0.73 / -0.73 | 51.5 / 51.5 | 1.4 | ok |
| Sorrel run, bow | 24.7 | 0.5 | 100% / 100% | 18 | 21.5° | -0.75 / -0.76 | 17.3 / 25.7 | 1.4 | ok |
| Sorrel run, blade | 24.7 | 0.5 | 100% / 100% | 18 | 21.5° | -0.76 / -0.63 | 21.7 / 3.8 | 1.4 | ok |
| Maelis walk, unarmed | 21.4 | 0.5 | 100% / 100% | 4.7 | 2.4° | -0.92 / -0.92 | 24.8 / 24.8 | 3.1 | ok |
| Maelis walk, scythe | 21.4 | 0.5 | 100% / 100% | 4.7 | 2.4° | -0.85 / 0.83 | 5.4 / 1.3 | 3.1 | ok |
| Maelis walk, lance | 21.4 | 0.5 | 100% / 100% | 4.7 | 2.4° | -0.68 / 0.88 | 4 / 11.5 | 3.1 | ok |
| Maelis run, unarmed | 26.8 | 0.5 | 100% / 100% | 8.4 | 10.6° | -0.8 / -0.8 | 36.9 / 36.9 | 1.8 | ok |
| Maelis run, scythe | 26.8 | 0.5 | 100% / 100% | 8.4 | 10.6° | -0.75 / -0.8 | 1.5 / 2.3 | 1.8 | ok |
| Maelis run, lance | 26.8 | 0.5 | 100% / 100% | 8.4 | 10.6° | -0.81 / -0.8 | 2.8 / 1.4 | 1.8 | ok |
| Veyra walk, unarmed | 26.6 | 0.5 | 100% / 100% | 6.7 | -3.2° | -0.94 / -0.95 | 36.9 / 36.9 | 1.4 | ok |
| Veyra walk, blade | 26.6 | 0.5 | 100% / 100% | 6.7 | -3.2° | -0.77 / -0.89 | 7.3 / 3.1 | 1.4 | ok |
| Veyra walk, hammer | 26.6 | 0.5 | 100% / 100% | 6.7 | -3.2° | -0.61 / 0.95 | 3.4 / 30.3 | 1.4 | ok |
| Veyra run, unarmed | 26.5 | 0.5 | 100% / 100% | 12.5 | 10.2° | -0.8 / -0.8 | 44.2 / 44.2 | 2.4 | ok |
| Veyra run, blade | 26.5 | 0.5 | 100% / 100% | 12.5 | 10.2° | -0.81 / -0.77 | 13.3 / 2.4 | 2.4 | ok |
| Veyra run, hammer | 26.5 | 0.5 | 100% / 100% | 12.5 | 10.2° | -0.8 / 0.81 | 4.5 / 31.1 | 2.4 | ok |
| Tavi walk, unarmed | 21.2 | 0.5 | 100% / 100% | 10.3 | 6.7° | -0.95 / -0.95 | 58.4 / 58.4 | 2 | ok |
| Tavi walk, fists | 21.2 | 0.5 | 100% / 100% | 10.3 | 6.7° | -0.73 / 0.58 | 16.3 / 25.8 | 2 | ok |
| Tavi walk, scythe | 21.2 | 0.5 | 100% / 100% | 10.3 | 6.7° | -0.91 / 0.85 | 11.9 / 3.9 | 2 | ok |
| Tavi run, unarmed | 19.7 | 0.5 | 100% / 100% | 21.2 | 12.4° | -0.63 / -0.64 | 57.2 / 57.2 | 8.2 | ok |
| Tavi run, fists | 19.7 | 0.5 | 100% / 100% | 21.2 | 12.4° | -0.54 / -0.11 | 45 / 38 | 8.2 | ok |
| Tavi run, scythe | 19.7 | 0.5 | 100% / 100% | 21.2 | 12.4° | -0.59 / -0.61 | 6.3 / 7.9 | 8.2 | ok |
| Oriane walk, unarmed | 26.6 | 0.5 | 100% / 100% | 8.2 | -8.2° | -0.96 / -0.95 | 64.4 / 70.1 | 2.9 | ok |
| Oriane walk, lance | 26.6 | 0.5 | 100% / 100% | 8.2 | -8.2° | -0.9 / 0.94 | 8.7 / 30.2 | 2.9 | ok |
| Oriane walk, bow | 26.6 | 0.5 | 100% / 100% | 8.2 | -8.2° | 0.94 / -0.93 | 42.9 / 14.7 | 2.9 | ok |
| Oriane run, unarmed | 26.2 | 0.5 | 100% / 100% | 14.4 | 7.9° | -0.8 / -0.79 | 77.3 / 81.6 | 3.4 | ok |
| Oriane run, lance | 26.2 | 0.5 | 100% / 100% | 14.4 | 7.9° | -0.81 / 0.8 | 7.2 / 12.9 | 3.4 | ok |
| Oriane run, bow | 26.2 | 0.5 | 100% / 100% | 14.4 | 7.9° | -0.8 / -0.8 | 17.6 / 28.5 | 3.4 | ok |

## 5. Joint pops in real matches

A joint pops when it jumps within one tick although it hardly moves on the ticks before and after. "Jump" is its step minus 1.5 times the larger of the two steps around it; the limit is 22 wu, and 60 wu in the first three ticks of an action that a button starts, because the game must answer at once. "Turn" is the largest change of direction of any bone within one tick, the spin of the whole body taken out, counted when its end moves more than 12 wu. Strikes and the moment of being hit are meant to be sudden and are listed without a limit.

|  | Ticks | Largest jump | Limit | Jumps above it | Largest turn |
|---|---:|---:|---:|---:|---:|
| Within a clip | 150105 | 23.2 | 22 | 1 | 179.8° |
| Changing from one clip to another | 29808 | 20.6 | 22 | 0 | 179.7° |
| First ticks of an action that a button starts | 18671 | 51.2 | 60 | 0 | 179.9° |
| Strikes (late startup to early recovery) | 36795 | 135.4 | – | 0 | 179.9° |
| The moment of being hit | 1797 | 172.7 | – | 0 | 179.9° |

**Within a clip**

- 23.2 wu, handF (moves 58.2, turns 55.5°): sorrel, unarmed, hurtLight > hurtHeavy, tick 6 of the new clip (lantern, seed 520022, tick 689)
- 21.5 wu, kneeF (moves 24.9, turns 61.3°): maelis, lance, land > dash, tick 10 of the new clip (foundry, seed 107, tick 2580)
- 21.5 wu, kneeF (moves 25, turns 61.5°): maelis, scythe, idle > dash, tick 10 of the new clip (lantern, seed 108, tick 1788)
- 21.5 wu, kneeF (moves 24.9, turns 61.3°): maelis, scythe, land > dash, tick 10 of the new clip (lantern, seed 310014, tick 2526)
- 21.5 wu, kneeF (moves 24.9, turns 61.3°): maelis, unarmed, gait > dash, tick 10 of the new clip (lantern, seed 520026, tick 146)
- 21.5 wu, kneeF (moves 25, turns 61.3°): maelis, scythe, dash > dash, tick 10 of the new clip (lantern, seed 520026, tick 2512)

**Changing from one clip to another**

- 20.6 wu, ankleF (moves 22.3, turns 39.9°): sorrel, bow, dash > gait, tick 1 of the new clip (observatory, seed 310008, tick 207)
- 20.4 wu, handF (moves 33.3, turns 81.7°): oriane, lance, gait > skid, tick 1 of the new clip (lantern, seed 112, tick 2074)
- 19.9 wu, ankleF (moves 24.1, turns 80.8°): oriane, unarmed, gait > dash, tick 3 of the new clip (lantern, seed 112, tick 68)
- 19.2 wu, handF (moves 50.9, turns 133.3°): veyra, hammer, air > land, tick 1 of the new clip (foundry, seed 310013, tick 2020)
- 18.8 wu, ankleF (moves 21, turns 55.2°): oriane, bow, dash > dash, tick 3 of the new clip (sunspire, seed 109, tick 3221)
- 18.8 wu, elbowN (moves 27, turns 27.4°): tavi, fists, gait > skid, tick 1 of the new clip (observatory, seed 520028, tick 3072)

**First ticks of an action that a button starts**

- 51.2 wu, handF (moves 77, turns 47.6°): brannoc, unarmed, land > nlight, tick 1 of the new clip (observatory, seed 520020, tick 55)
- 46.5 wu, handF (moves 108.9, turns 98.6°): brannoc, fists, air > nair, tick 1 of the new clip (observatory, seed 310008, tick 2713)
- 43.5 wu, handN (moves 60.2, turns 111.7°): oriane, bow, pickup > jumpStart, tick 0 of the new clip (lantern, seed 310018, tick 417)
- 42.8 wu, handN (moves 64.5, turns 38.2°): brannoc, unarmed, air > nair, tick 0 of the new clip (lantern, seed 104, tick 1843)
- 42.7 wu, handF (moves 106.9, turns 99°): brannoc, fists, air > nair, tick 1 of the new clip (observatory, seed 102, tick 2616)
- 42 wu, handF (moves 106.1, turns 97.3°): brannoc, fists, air > nair, tick 1 of the new clip (observatory, seed 102, tick 3060)

**Strikes (late startup to early recovery)**

- 135.4 wu, handF (moves 190.6, turns 132.1°): brannoc, fists, airJump > gpound, tick 8 of the new clip (sunspire, seed 520019, tick 198)
- 135.1 wu, handF (moves 190.4, turns 132.1°): brannoc, fists, airJump > gpound, tick 8 of the new clip (lantern, seed 104, tick 752)
- 134.8 wu, handF (moves 190.1, turns 132.1°): brannoc, fists, air > gpound, tick 8 of the new clip (sunspire, seed 520019, tick 1760)
- 134.6 wu, handF (moves 189.8, turns 132.1°): brannoc, fists, air > gpound, tick 8 of the new clip (observatory, seed 310008, tick 3186)
- 130.3 wu, handN (moves 197.5, turns 157.9°): brannoc, fists, air > gpound, tick 8 of the new clip (observatory, seed 310008, tick 3186)
- 128.7 wu, handN (moves 197.9, turns 157.9°): brannoc, fists, airJump > gpound, tick 8 of the new clip (lantern, seed 104, tick 752)

**The moment of being hit**

- 172.7 wu, handN (moves 175.6, turns 97.8°): brannoc, fists, ssig > hurtLight, tick 0 of the new clip (leaves the ground) (sunspire, seed 101, tick 731)
- 154.7 wu, handN (moves 201, turns 138.5°): brannoc, hammer, slight > tumble, tick 0 of the new clip (leaves the ground) (foundry, seed 310009, tick 927)
- 151.3 wu, handN (moves 172.2, turns 98.4°): brannoc, fists, slight > hurtHeavy, tick 0 of the new clip (leaves the ground) (lantern, seed 104, tick 921)
- 142.7 wu, handN (moves 145.1, turns 162.5°): brannoc, hammer, sair > hurtHeavy, tick 0 of the new clip (lantern, seed 310010, tick 904)
- 131 wu, elbowN (moves 134, turns 130.6°): brannoc, fists, ssig > hurtLight, tick 0 of the new clip (leaves the ground) (sunspire, seed 101, tick 731)
- 128.6 wu, handN (moves 138.6, turns 81.7°): brannoc, fists, nair > hurtLight, tick 0 of the new clip (sunspire, seed 310007, tick 2725)

**Feet in the same matches**, largest movement of a planted foot in one tick, by state. Only idle, walk and run have a limit: after a landing, a hit or a dash the whole body may slide.

| State | Brannoc | Sorrel | Maelis | Veyra | Tavi | Oriane |
|---|---:|---:|---:|---:|---:|---:|
| attack | 28.99 | 33.89 | < 1 | < 1 | 10.69 | 34.73 |
| dash | < 1 | < 1 | < 1 | < 1 | 36.46 | 44.57 |
| hurt | 1.13 | < 1 | < 1 | 18.41 | < 1 | 2.4 |
| land | 14.7 | < 1 | < 1 | 4.67 | < 1 | < 1 |
