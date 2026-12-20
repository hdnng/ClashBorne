# Animation Guide

How to make a clip for Clashborne. You need no knowledge of the engine: a clip is a short list of poses in a text file, and one command shows it to you.

Contents: 1 First clip · 2 Angles · 3 Channels · 4 Clip format · 5 Attacks and phase time · 6 Easing · 7 Walk and run · 8 What you get for free · 9 Feet · 10 Weapons ·
11 Worked examples · 12 The sheet tool · 13 Quality checklist · 14 Common mistakes · 15 Files and lookup

## 1. Your first clip in five minutes

Open `src/anim/clips/blade.js` (or any clip file) and add an entry:

```js
export default {
  nlight: {
    kind: 'attack',
    keys: [
      [0,    { aN: 64,   eN: 0.66, w: -34,  twist: -0.34 }],
      [0.6,  { aN: -126, eN: 0.7,  w: -192, twist: -0.9 }, 'io'],     // wind-up
      [1.3,  { aN: 0,    eN: 1,    w: 0,    twist: 0.6 },  'in'],     // strike
      [2,    { aN: 36,   w: 24,    twist: 0.9 },           'out'],    // follow-through
      [3,    { aN: 64,   eN: 0.66, w: -34,  twist: -0.34 }, 'io'],    // back to the hold
    ],
  },
};
```

Look at it:

```
node tools/sheet.mjs --weapon blade --clips nlight --out C:/.../scratchpad/x.png
```

Open the PNG, criticise it, change numbers, repeat. Each round takes three seconds. Red text above a row is the linter: it found a blade in the floor, a leg that is too short, a foot that is
dragged. Fix those first.

A key only names the channels that matter at that moment. Everything else keeps moving from its previous key to its next one.

## 2. Angles

You always draw the fighter facing **right**. The engine mirrors everything when he turns. All directions are screen degrees:

```
                    -90  up
                      |
          -135        |        -45
                 \    |    /
   180  back ------ shoulder ------ 0  forward
                 /    |    \
           135        |         45
                      |
                     90  down
```

- **Arms, legs and weapons** use these directions: `aN: 0` points the near arm straight ahead, `w: -90` holds the blade straight up.
- **The trunk** uses *lean*: `hip` is the tilt of the pelvis, and `spine`, `chest`, `neck`, `head` are each relative to the part below. Positive leans **forward**, so `spine: 10, chest: 8`
  curls him over, `chest: -12` throws him back. If the trunk leans 20 in total, give `head` about -15 to keep the eyes on the opponent.
- Angles may go past 360. `w: -192` is the same picture as `168`, but the way there is different: a blade that travels from `-34` to `-192` goes up and over the shoulder, one that travels to
  `168` goes down past the knee. **You choose the arc by choosing the number.**
- Lengths are in wu (world units). The standard body is 129 wu tall. **+y is down**: `hipY: 10` lowers the hips, `lNy: -8` lifts a foot.
- **N** is the near side (toward the viewer, weapon hand), **F** the far side.

## 3. Channels

| Channel | Unit | Rest | What it does |
|---|---|---|---|
| `x` `y` | wu | 0, 0 | Moves the whole figure, feet included. For hops. |
| `spin` | deg | 0 | Turns the whole figure around its middle, clockwise. Somersaults. |
| `sx` `sy` | factor | 1, 1 | Squash and stretch. Keep `sx * sy` near 1. Jumps, landings and hits already do this. |
| `hipX` `hipY` | wu | 0, 4.5 | Pelvis offset. `hipY` up to about 24 is a deep crouch. |
| `hip` | deg | 2 | Pelvis tilt. Carries everything above it. |
| `spine` `chest` `neck` `head` | deg | 4, 3, 2, -8 | Lean of each part relative to the one below. |
| `twist` | -1..1 | -0.3 | Turn of the **chest**. Negative: near shoulder back, chest open to the viewer (wind-up). Positive: near shoulder forward, back to the viewer (after a strike). |
| `hipTwist` | -1..1 | -0.16 | The same for the **hips**. Let it run ahead of `twist` by about 0.1 to 0.2 t. |
| `headTurn` | -1..1 | 0 | -1 looks at the viewer, 1 looks away. |
| `aN` `aF` | deg | 70, 28 | Direction from the shoulder to the hand. |
| `eN` `eF` | 0..1 | .66, .62 | Extension: how far the hand is from the shoulder. 1 = straight. The elbow follows by itself, back and down. |
| `hN` `hF` | deg | 0 | Bend of the hand against the forearm. |
| `bN` `bF` | -1..1 | 1 | Elbow swing: 0 points the elbow at the viewer, -1 flips it. Rarely needed. |
| `lNx` `lNy` `lNr` | wu, wu, deg | -14, 0, 0 | Foot target: the sole under the ankle, measured from the fighter's origin, and foot pitch. **Positive pitch lifts the heel**, negative lifts the toes. |
| `lFx` `lFy` `lFr` | | 15, 0, 0 | The far foot. |
| `gN` `xN` · `gF` `xF` | deg, 0..1 | | The other way to place a leg: direction from hip to ankle and extension. For kicks and everything in the air. `lNr` is then the pitch against the shin (45 = pointed toes). A clip may change between both, see the kick in section 11. |
| `kN` `kF` | -1..1 | 1 | Knee swing, like `bN`. |
| `jNx` `jNy` `jFx` `jFy` `qNx` `qNy` `qFx` `qFy` | wu | 0 | Elbows and knees out of their place. **Not for clips:** the engine uses them to spread the jump of a joint over a few ticks. |
| `w` | deg | -40 | Direction of the weapon. |
| `wG` | wu | 0 | Slides the main hand along the weapon, positive toward the tip. |
| `wO` | 0..1 | 0 | How firmly the second hand holds on (shaft, bow string). 1 = attached, IK does the rest. |
| `wP` | wu | 0 | Slides the second hand along the shaft from its standard place. |
| `wZ` | | 1 | Below 0: the weapon is drawn behind the body. |
| `wS` | factor | 1 | Stretches the weapon lengthwise. 1.15 for one tick makes a fast thrust feel faster. |
| `draw` | 0..1 | 0 | Bow string. |
| `cL` `cA` `cR` | wu, deg, deg | 0, 90, 0 | Chain scythe: chain length (0 = head docked on the handle), direction of the chain, extra rotation of the head. |
| `glow` | 0..1 | 0 | Light in the weapon's crack. |
| `fZ` | -1..1 | 0 | Far arm in front of the body (1) or behind it (-1). 0 decides by itself for two-handed weapons. |
| `face` | word | neutral | `neutral effort hurt ko happy`. Switches when the key is reached. |
| `handN` `handF` | word | automatic | `grip fist open relaxed point`. |

`twist` is the most valuable channel you have. Shoulders that slide past each other turn a flat puppet into a body. Use the full range on strikes.

## 4. Clip format

```js
name: {
  kind: 'attack',                       // attack | once | loop | hold | gait
  frames: 24,                           // length in ticks (60 per second). Attacks have none
  keys: [[time, { channels }, ease], ...],   // the ease shapes the way that ARRIVES at this key
  events: [[0.95, 'sfx', 'swing.blade'], [1.3, 'fx', { name: 'sparks', at: 'weaponTip' }]],
  lag: { head: 0.05, armF: 0.08 },
  ...
}
```

| Field | Meaning |
|---|---|
| `kind` | `once` plays through and holds its last pose. `loop` repeats (do not repeat the first key at the end, the engine closes the curve). `hold` is a weapon hold, section 10. `gait` is section 7. |
| `lag` | Delays channels so that they trail the rest: overlapping action for free. Single channels or groups: `head trunk armN armF arms legs weapon`. In ticks, in attacks in phase units (0.05 to 0.1). |
| `events` | `[time, type, name or object]`. Types: `sfx` (ids in PLAN section 7), `fx` (element or signature effect; `at` = a rig point such as `weaponTip handN footF head`), `footstep`, `hitbox_on`. Steps of walking and automatic steps raise their own footsteps. |
| `blend` | Ticks to blend into this clip. Default 5, attacks 2, being hit 1. |
| `linger: true` | A `once` clip that may finish although the fighter is already idle again: landings, skids, pickups. Any action interrupts it. |
| `contacts` | When a foot carries weight: `{ N: [[0, 1.2], [2.6, 3]] }`. Default: whenever its sole is on the floor. |
| `look` | 0..1, how much the head follows the opponent. `look: 0` for clips whose head acting must not change. |
| `hold` | 0..1, share of the weapon hold on top of a shared clip. `hold: 0` when the clip owns the arms (throw, taunt). |
| `trail` | What draws a smear: `'weapon'` (default), `'footN'`, `'handN'`, or a list of two. Unarmed attacks need it. |
| `breath` | 0..1, strength of the breathing layer. |
| `ease` | Default ease of the clip: `io`, in loops `sp`. |

Channels that a clip never mentions stay in the rest stance, and arms and weapon stay as the weapon is held.

## 5. Attacks and phase time

Attack clips do not run on ticks but on **phase time t from 0 to 3**:

```
t   0 ----------------------- 1 ------------ 2 ------------------------------- 3
    startup: wind-up            active: hits    recovery: follow-through, hold, return
```

However long the phases are in ticks, your key at `1` is the first tick that can hurt. Balance can change every number in the move file and your animation still fits.

A pattern that works for almost every strike:

| t | Pose |
|---|---|
| 0 | The hold. The blend from whatever came before is done for you. |
| 0.5 to 0.6 | **Anticipation**: everything goes the opposite way. `twist` -0.9, weight on the back foot (`hipX` -8), weapon far back. |
| 0.75 | Hips already turn forward (`hipTwist`), the arm is still going back, the front foot is in the air. |
| 1 | The weapon comes into the danger zone. Already fast. |
| 1.3 | **Contact**: the longest line of the whole clip. `eN` 1, weight forward, shoulder thrown forward. |
| 2 | Past the target, slowing down. |
| 2.1 to 2.5 | Overshoot a little, then **hold**. This is what the player remembers. |
| 2.75 | Feet step back. |
| 3 | The hold again. |

In real time startup is 5 to 14 ticks, active only 3 or 4. So the strike crosses the screen in two or three pictures: make each of them readable as a silhouette.

**Signatures** are held at `chargeAt` (in the move file) while the button is down. Put your strongest wind-up pose exactly there. The engine adds the tremble and the glow.
**Ground pounds** stay in the active phase until they land, at most 90 ticks: reach the falling pose by t 1.05 and keep it until 2 (or add `spin` in turns, `lin`). Key the impact at t 2.
**Aerials** use `gN xN gF xF` for the legs.

## 6. Easing

| Ease | Shape | Use it for |
|---|---|---|
| `lin` | constant speed | the middle of a strike, spins |
| `in` `in3` | slow start, arrives fast | into an impact |
| `out` `out3` | fast start, settles | out of an impact, into a hold |
| `io` `io3` | slow at both ends | wind-ups, returns |
| `back` | shoots past by 10 percent and returns | gestures, raising something, heavy stops |
| `snap` | 88 percent of the way in the first third | hits, mechanical parts |
| `hold` | stays, then jumps | switches such as `wZ` |
| `sp` | smooth curve through the neighbouring keys | loops (default there), long flowing motions. Passes through a key without stopping, never overshoots it |

`in` followed by `out` goes through the key at full speed: wind-up `io`, strike `in`, follow-through `out`. `io` followed by `io` stops dead at the key. Stopping at every key is what makes
animation look robotic.

## 7. Walk and run

Gaits run on **distance**, not on time: the faster the fighter, the faster the cycle, and a planted foot can never slide. Phase p goes from 0 to 1 over two steps.

```js
run: {
  kind: 'gait',
  speed: 8.2,     // wu per tick this cycle was drawn for
  stride: 204,    // distance covered by one full cycle (two steps)
  duty: 0.34,     // share of the cycle a foot is on the ground. Walk about 0.6, run below 0.5: then there is a moment of flight
  reach: 25,      // how far ahead the foot lands
  leg: [          // one foot from its own contact to the next. The other foot does the same half a cycle later
    [0,     { r: -16 }],                  // contact: heel first
    [0.045, { r: 0 }],                    // down
    [0.19,  { r: 6 }],                    // passing
    [0.34,  { r: 58 }],                   // up: push-off. Until here x is automatic, you only give the pitch
    [0.5,   { x: -42, y: -30, r: 98 }],   // in the air you place the foot: heel kicks up
    [0.7,   { x: 1,   y: -26, r: 48 }],   // folded, knee leads
    [0.91,  { x: 36,  y: -8,  r: -12 }],  // reaches for the next contact
  ],
  arm: [[0, { a: 138, e: 0.64 }], [0.5, { a: 4, e: 0.62 }], ...],   // near arm: back when the near foot lands
  body: [                                 // one step, p 0 to 0.5. The second step repeats it
    [0,    { hipY: 7,  hip: 8, spine: 8, chest: 6, head: -15 }],    // contact
    [0.08, { hipY: 11 }],                 // down: the lowest point
    [0.22, { hipY: 6 }],                  // passing
    [0.4,  { hipY: 0.5 }],                // up: the highest point
  ],
  sway: { twist: -0.52, hipTwist: 0.42 }, // swings once per cycle: this value at the near contact, the opposite at the far one
},
```

The four poses of every step are **contact** (legs widest), **down** (weight lands, hips lowest), **passing** (the free foot passes the standing knee) and **up** (push-off, hips highest). Judge them
with `--strip`.

Most characters do not need gaits of their own. Export a `style` from the character's clip file and the shared ones change their personality:

```js
export const style = { stride: 1.1, lift: 1.2, bounce: 1.3, lean: 0.8, arms: 1.2, width: 1.1, twist: 1 };   // 1 = as authored
```

`stride` step length · `lift` height of the feet · `bounce` travel of the hips · `lean` trunk lean · `arms` size of the arm swing · `width` distance between the feet when standing ·
`twist` counter-rotation.

## 8. What you get for free

Do not animate these, the engine adds them on top of every clip:

- **Transitions.** When the clip changes, the picture stays where it was and the difference fades out, speed included. You never need a "blend back" clip, and the first key of a clip need not match
  anything.
- **Turning around.** The limbs swing through, the feet stay on their spots.
- **Breathing**, blinking, and eyes and head that follow the opponent.
- **Hits**: the flinch through spine and head, hitstop with shake, white flash, the spin of a tumble and its landing on the feet.
- **Squash and stretch** on jumps, landings, hits and wall slams. Lean when speeding up and braking.
- **Charging**: a growing tremble and the glow of the weapon.
- **Weapons stay out of the floor.** On a small body a low cut would end in the ground; blade, hammer and lance are then raised a little. Anything pointing steeply down counts as intended. The crescent of the chain scythe is lifted straight up
  and slides along the floor; only a ground pound may drive it in.
- **Cloth and hair.**
- **Flying** is a blend of `jumpRise`, `apex`, `fall` and `fastFall` by vertical speed. Draw one strong pose for each (a small loop is enough).
- **Dodges and throws** tilt and aim by themselves. Draw them straight ahead. A throw is decided when it begins: the weapon leaves the hand on tick 4, the clip plays to its end. `throw` is the
  throw of the near arm, `bow.throw` the one of the far arm, which holds the bow. Gadgets leave from the free hand, so every fighter uses both; do not key `w` in them.

## 9. Feet

- A foot on the floor is **locked to its spot in the world**. When the body lunges forward, the back foot stays behind until it has to step. Do not try to compensate for movement.
- To move a foot, **lift it**: key `lFy: -8` halfway. If you only change `lFx`, the engine notices and takes a quick step by itself, which is fine for small corrections.
- On the floor the foot rolls over the ball (`r` > 0) or the heel (`r` < 0) and the contact point stays. Toes bend by themselves.
- When the fighter **turns around**, both ankles stay where they are and the feet swing around them, whatever the pitch. A standing foot travels only after it has lifted.
- **What touches the floor stands.** That holds in every clip: a foot that comes down early waits, one that does not lift does not travel, and one that falls too far behind in a run
  takes a step. If a clip is meant to slide its feet, say so with `contacts`.
- `measureFootSlide` plays every turn and stop at each moment of the cycle (the test allows 1 wu per tick), `test/feet-lab.mjs` walks at random (2 wu).
- Hips sink automatically if a leg cannot reach, but the linter tells you: lower `hipY` yourself for a better pose.
- In the air nothing is locked.

## 10. Weapons

The weapon direction `w` is independent of the arm. The lazy default "blade in line with the arm" looks stiff: let the blade **lag** behind the arm on the way in and **overtake** it on the way out.

| Weapon | Hands | Notes |
|---|---|---|
| Blade | near | Tip 70 wu from the hand. |
| Warhammer | both, `wO: 1` | The second hand sits 24 wu behind the first. Slide hands with `wG`, `wP`. Move the hips *before* the hammer and let it drag the body. |
| Lance | both, `wO: 1` | Second hand 28 wu behind, butt 52 behind, tip 96 ahead. Thrusts: keep `w` constant, move `aN eN hipX`. |
| Twin Fists | each hand | No `w`. The gauntlets follow the hands, `hN` bends them. |
| Longbow | **far** hand holds, near hand draws | `w` is the direction of the upper limb: `-90` is an upright bow shooting forward (the arrow leaves 90 degrees clockwise of `w`). `wO: 1` puts the near hand on the string, `draw` 0..1 pulls it. Keep `aF` near the shooting direction and `eF` about 0.95. |
| Chain Scythe | near | `cL: 0` = head on the handle. With `cL` above 16 the head flies on its chain in direction `cA`. `wO` above 0.5 leads the chain through the far hand. `cR` spins the head. |
| Unarmed | | Name the limb in `trail`. |

**Holds.** `hold` in a weapon file (`kind: 'hold'`) says how the weapon is carried. While the fighter stands, walks, jumps or lands it owns arms and weapon, and the body keeps the character's own
motion. It may only key arm and weapon channels. Optional variants: `holdRun` (blends in with speed) and `holdAir`. If there is a `holdAir`, air moves should end there. `sway` (default 0.3) is the share of the walking arm swing that still shows.

```js
hold:    { kind: 'hold', frames: 80, sway: 0.25, keys: [[0, { aN: 64, eN: 0.66, w: -34 }], [40, { aN: 68, w: -30 }]] },
holdRun: { kind: 'hold', keys: [[0, { aN: 128, eN: 0.8, w: 168 }]] },     // trailing behind
```

In clips that never mention `w` (hurt, taunt ...) the weapon swings along with the arm.

## 11. Worked examples

All of them live in `src/anim/clips/mannequin.js` and `common.js`. Open a sheet next to this page:
`node tools/sheet.mjs --char mannequin --weapon blade --clips slash,flip` and `--weapon unarmed --clips kick,idle`.

### Idle: two poses are enough

```js
idle: { kind: 'loop', frames: 68, lag: { armF: 3, armN: 2, head: 2 },
  keys: [[0, { ...STANCE, face: 'neutral' }],
         [34, { hipX: 0.5, hipY: 8.5, hip: 4, spine: 7, chest: 6, head: -13, twist: -0.28, aN: 82, eN: 0.57, aF: 24, eF: 0.57 }]] }
```
Down on the second key, up again by the loop. The hips move 3 wu, the arms a little, and `lag` makes the arms and head arrive later. That delay is what makes it look alive. The stance itself does
the character work: where is the weight, how wide are the feet, is the chest open or closed?

### A slash: the body throws the arm

```js
[0.52, { hipX: -8, hipY: 11, hip: -6, spine: -4, chest: -6, head: 6, twist: -0.9, hipTwist: -0.55, aN: -128, eN: 0.7, w: -196, aF: 2, eF: 0.88, lFx: 14, lFy: 0 }, 'io'],
[0.74, { hipX: -5, twist: -0.96, hipTwist: -0.1, aN: -136, w: -208, lFx: 22, lFy: -8, lFr: -18 }, 'io'],
[1,    { hipX: 3, twist: -0.25, hipTwist: 0.32, aN: -66, eN: 0.94, w: -112, lFx: 31, lFy: -1 }, 'in'],
[1.36, { hipX: 9, hipY: 13, hip: 10, spine: 10, chest: 7, head: -18, twist: 0.5, hipTwist: 0.46, aN: -2, eN: 1.02, w: -6, lFx: 32, lFy: 0 }, 'lin'],
[2,    { hipX: 12, hipY: 16, twist: 0.88, aN: 33, eN: 1, w: 20, aF: 152, lNr: 28 }, 'out'],
[2.14, { hipY: 17, aN: 38, w: 27, twist: 0.95 }, 'out'],
[2.5,  { hipX: 11, hipY: 15.5, aN: 36, w: 24, twist: 0.9, lNr: 24, lFx: 32, lFy: 0 }, 'io'],
```
Read the columns, not the rows. `hipTwist` turns from -0.55 to -0.1 while `twist` still goes further back: **hips lead**. At t 1 the blade (-112) is 46 degrees behind the arm (-66), at 1.36 it has
caught up, at the end it hangs lower than the arm wants: **lag and overtake**. The front foot is in the air at 0.74 and lands just before contact. The far arm is thrown back as a counterweight. At
2.5 the pose is almost the same as at 2.14: that is the **hold**. And `lFx: 32` is repeated there, see mistake 1 below.

### A kick: from standing leg to flying leg and back

```js
[0,    { ...STANCE }],                                        // near foot stands: lNx, lNy
[0.76, { hip: -10, hipTwist: -0.35, gN: 34, xN: 0.46, lNr: 24 }, 'io'],   // chamber: from here the leg is aim + extension
[1.12, { hipX: 8, hip: -24, twist: -0.45, hipTwist: 0.85, gN: -12, xN: 1, lNr: 46 }, 'in'],
[2,    { hip: -22, gN: -9, xN: 0.98 }, 'io'],
[2.4,  { gN: 36, xN: 0.56, lNr: 24 }, 'io'],                  // pull the shin back first
[3,    { ...STANCE }, 'io'],                                  // the foot comes down on its target
```
The hip turns over (`hipTwist` 0.85) and the shoulders go the other way (`twist` -0.45), otherwise the figure would spin. `lNr: 46` points the toes.

### A spin: one channel turns the body

```js
[0.7, { spin: -26, hip: -6, spine: -10, chest: -8, twist: -0.8, aN: -120, w: -170, gN: 112, xN: 0.6, gF: 54, xF: 0.5 }, 'io'],
[1.5, { spin: 190, hip: 14, spine: 14, chest: 10, aN: -6, eN: 1, w: 8 }, 'in'],
[2,   { spin: 318, aN: 22, w: 34 }, 'lin'],
[2.4, { spin: 360, aN: 60, w: 80, gN: 106, xN: 0.84, gF: 66, xF: 0.76 }, 'out'],
```
It starts with 26 degrees the wrong way. The arm only has to stay long; `spin` carries it around. Arm and weapon directions are relative to the turned figure. End at 360: the engine knows that it is
the same as 0. For a turn on the ground around the vertical axis, do not use `spin`: run `twist` and `hipTwist` from one side to the other.

## 12. The sheet tool

```
node tools/sheet.mjs --char sorrel --weapon bow --clips nlight,nsig,@jump --frames 12 --out <png>
```

| Option | |
|---|---|
| `--frames n`, `--scale s`, `--size WxH` | Fewer frames and a bigger scale to look at details. |
| `--bones` | Skeleton. Pink is near, purple is far. |
| `--hit` | What hurts: the shapes the game uses, tick by tick. Run `node tools/bake-hitboxes.mjs --only <weapon or character>` first, the sheet shows what was baked last. All pictures are whole ticks then. |
| `--strip` | Walk and run over one piece of ground. Below, the legs of every tick: the lines of a planted foot must meet in one point, like the ribs of a fan. |
| `--from a --to b` | Only these ticks, for slow motion on two or three ticks. |
| `--looks` | Faces, hands, palettes, flashes of a skin. |
| `--lens 8/3/18` | Frame data for attacks that have none yet. |
| `@scene` | What happens between clips: `@jump @runjump @double @fastfall @start @stop @walkstop @turn @walkturn @flip @dash @hit @launch @tumble @dodge @dodgeback @spot @wall @lunge @runslash @throw @throwup @bomb @edge`. |

The numbers under the frames are ticks. Attacks always show at least three frames of their active phase. Everything runs through the real animator, so blends, steps, hair and squash are in the picture.

### Watch it move: the Animation Viewer

A sheet shows poses, not rhythm. The viewer in the main menu plays every clip with the real match behind it: forward, backward, at 5% speed, with bones, hitboxes, onion skins, the path of the weapon tip
and a timeline of phases, hits, key poses, motion keys and cues. New clips, moves and skins appear in it by themselves; an attack with frame data but no clip is marked "no clip yet".

```
node tools/serve.mjs        then open   index.html?screen=viewer&char=sorrel&weapon=blade&clip=slight
node tools/shot.mjs "index.html?manual&screen=viewer&char=sorrel&weapon=blade&clip=slight&t=12&show=hits,trail,onion" --wait "window.ready && __clash.app.top?.name==='viewer' || (__clash.step(1), false)" --eval "__clash.step(60)" --out <png>
```

| Switch | |
|---|---|
| `char` `weapon` `clip` `color` | What to show. `clip` is the id of the entry, see `src/anim/catalogue.js`. `char=mannequin` knows every weapon and the examples of this guide. |
| `t=12` | Stand still on this tick of the recording. Attacks begin on tick 1, air attacks after the way up (18, recovery 10). |
| `show=` | Exactly these: `bones hits ground onion trail place`. |
| `bare` `speed=0.25` | Only the sheet. Playback speed. |

Keys: `R` play and pause, `,` `.` one tick, `1` to `8` the switches, `X` full view, `+` `-` `0` zoom, Shift and arrows move the sheet, **`L` reads all clips, moves and hitboxes again**, so you can keep the viewer open while you write.

What to look for: dots on the path far apart right before contact and close together in the holds, the footprint exactly under a planted foot, red capsules on the weapon on every active tick, and no pop where the
timeline runs from the last tick into the first.

## 13. Quality checklist

Go through it for every clip, with the sheet open.

1. **Silhouette.** Cover the inside with your mind: does the black shape alone say what is happening? Weapon and hands outside the body.
2. **Line of action.** One curve from the back foot through the spine to the weapon tip. At contact it is the longest of the clip, in the wind-up it bends the other way.
3. **Anticipation.** The opposite direction first, even if it is only two ticks. The heavier the weapon, the bigger.
4. **Hips lead.** Hips, then chest, then shoulder, then hand, then weapon. Never everything on the same key.
5. **Arcs.** Follow the tip from frame to frame: a curve, with the widest gaps right before contact.
6. **Overlap.** Head, far arm, weapon and cloth arrive one to three ticks late.
7. **Hold.** A pose that stands for 4 to 8 ticks after the strike, drifting by a few degrees.
8. **Settle.** The return ends in the hold, without a jump, with feet that step.
9. **Weight.** `hipX` and `hipY` move in every clip. Feet push, the body does not float.
10. **Face.** `effort` from the start of an attack.

## 14. Common mistakes

1. **The creeping channel.** A channel moves from its last key to its next one, however far away that is. Foot at 32 at t 1.36 and at 18 at t 3 means it slides back during your whole hold. Repeat the
   value where the hold ends (`lFx: 32` at 2.5), then move it.
2. **The long way round.** An arm that swings through the head or the wrong way over the top: the numbers are right but 360 degrees off. From -120 to 60 is forward and down, from -120 to -300 is
   backward. Both end in the same place.
3. **Everything on the same keys.** The figure moves like a hinge. Give hips and arm different times, or use `lag`.
4. **Timid poses.** If it looks right in one frame, it looks weak at 60 per second. Push `twist`, `hipX` and the extension further than feels comfortable.
5. **The blade in the floor.** Low strikes end near `w: 20`, not 70. The engine corrects small errors, the linter reports the big ones.
6. **Straight-line punches from a still body.** Extension alone is a mechanical arm. Add `twist` and `hipX`.
7. **A frozen hold.** Exactly repeated numbers look like a bug. Drift by 3 degrees.
8. **`face` forgotten.** The mouth smiles while the hammer falls.
9. **Knees and arms at full stretch while standing.** `hipY` below 2 locks the knees. Resting arms look best with `eN` between 0.55 and 0.7.
10. **Copying the pose of the other facing.** You only ever draw facing right.

## 15. Files and lookup

| File | Contains |
|---|---|
| `src/anim/clips/common.js` | Movement, reactions and gestures for everybody |
| `src/anim/clips/<weapon>.js` | `nlight slight dlight nair sair dair recovery gpound` and `hold` (`unarmed.js` also has `nsig ssig dsig`) |
| `src/anim/clips/<character>.js` | Own versions: `idle`, `taunt`, `'blade.nsig'`, `'bow.hold'` ..., plus the exports `body` and `style` |

For Sorrel with a blade, `nlight` is looked up as: Sorrel's `'blade.nlight'`, Sorrel's `nlight`, `nlight` in `blade.js`, then `common.js`. The first hit wins.

Every character needs, with every loadout: `idle walk run dash skid jumpStart jumpRise airJump apex fall fastFall land wallCling wallJump dodgeSpot dodgeDir hurtLight hurtHeavy tumble ko respawn
taunt victory defeat pickup throw intro`, plus the 11 attack slots. `dodgeBack` (optional, else `dodgeDir`) plays when a fighter dodges away from where they look: only a chase dodge turns the fighter. Fixed timings: `jumpStart` 3 ticks, `land` up to 12, `throw` 16 with the release at tick 4, `taunt` up to 120
(a shorter clip returns to idle). `hurt` clips are stretched over the hitstun, dodges over the dodge. In `wallCling` he faces the wall, which is 20 wu ahead.

`body` holds the proportions, all factors relative to the standard body: `scale leg torso arm shoulder hip head neck foot hand`. Clips fit every body, because hips and feet scale with the legs and arms
are given as a share of their reach.

```js
export const body = { scale: 1.06, leg: 0.82, torso: 1.12, arm: 1.15, shoulder: 1.5, hip: 1.2, head: 0.86, hand: 1.5 };
```

In code: `poseAt({ charId, weapon, clip, t }).points.weaponTip` gives exact positions (`src/anim/poseAt.js`), `lintClip(charId, weapon, name)` the linter's findings, `measureFootSlide({ charId, weapon,
spd })` the foot slide, `reloadClips()` loads all clip files again while the game runs.
