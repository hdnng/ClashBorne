# CLASHBORNE — Game Design

> Two to four fighters. One floating shard. Every hit makes the next one hit harder.

Clashborne is a 2D platform fighter for the browser. There are no health bars: damage makes you
fly further, and you lose a stock when you leave the arena. This document is the source of truth for
**what** the game is. `PLAN.md` is the source of truth for **how** it is built. Numbers quoted here
are the launch values; the live values are in `src/data/tuning.js` and the move files.

## 1. Pillars

1. **Weight.** Every action has anticipation, impact and follow-through. If it does not feel heavy, it is not done.
2. **Readable chaos.** With four fighters on screen you always know where you are, what hit you, and why.
3. **Commitment.** Attacks are promises. Whiffing is punishable, dodging is limited, weapons are worth fighting over.
4. **Character first.** You can recognise every fighter from a black silhouette, and from how they stand.

## 2. World and tone

When the sky-continent of Aurel broke, the pieces did not fall. They kept drifting upward, each still
ringing with the one sound that broke it. People who can hear that sound are called **Clashborne**. They
meet on the shards and fight, and whoever is left standing decides what that shard becomes. Weapons are
**Echoes**: pieces of the first clash that drop out of the sky and take the shape of whatever the hand that
grabs them knows best.

Tone: mythic, warm, a little silly. Saturday-morning adventure, not grimdark.

## 3. Art direction: "cut-paper thunder"

| Rule | Value |
|---|---|
| Ink (outline, darkest dark) | `#1A1333` deep indigo. **Never pure black.** |
| Paper (lightest light, text) | `#FFF4DC` warm cream. Never pure white except on hit flashes. |
| Accent gold / coral / teal / violet / sky | `#FFB938` / `#FF5A4E` / `#1FC8B4` / `#7A4DFF` / `#58B7FF` |
| Outer contour | 3.0 wu, one continuous line around each limb group |
| Inner contour | 1.4–1.8 wu, same ink at 85% opacity |
| Key light | Warm, from upper-left-front. Shadows are hue-shifted toward indigo, never just darkened |
| Rim light | Thin cool edge on the side away from the key light, coloured by the stage |
| Shading recipe | Base fill → one hard-edged shadow shape (cel) → soft gradient for volume → rim → 1–2 crisp highlights |

**Shape language.** Each fighter is built from one dominant shape (see the sheets). Silhouettes are
exaggerated: big hands, big feet, big heads (about 4.5 heads tall), tapered limbs, no parallel edges.
Straight lines oppose curves on every limb. Details are grouped in clusters with empty space between them.

**Value rule.** Backgrounds live in the middle third of the value range with low contrast and reduced
saturation. Fighters and weapons own the darkest darks, lightest lights and highest saturation. Squint test: the
fighters must pop on every stage.

**Effects.** Geometric and hand-cut: triangles, crescents, shards, thick tapering rays. Not soft round blobs.
Two or three flat tones each, short life, strong first frame.

**UI.** Diagonal slabs cut at 12°, thick ink edges, cream type, one accent colour per player:
P1 coral `#FF5A4E`, P2 sky `#4AA8FF`, P3 gold `#FFB938`, P4 green `#5BD66B`.
Teams: Ember `#FF6A3D` and Tide `#2FB4FF`.
Display type is the system stack `"Bahnschrift","Avenir Next Condensed","Arial Narrow",Impact,sans-serif`, heavy
and italic. The CLASHBORNE logo is custom lettering drawn in code.

## 4. Conventions

- 1 world unit (**wu**) = 1 px at zoom 1.0 on a 1280×720 view. `+x` is right, **`+y` is down**.
- Fighter position is the point between the feet. A standard fighter is 129 wu tall.
- **Every angle in the game** (knockback, bones, weapons) is in degrees in screen space, authored facing right:
  `0` = forward, **`-90` = up**, `90` = down, `180` = backward. Negative means up, everywhere.
- 60 ticks per second. All frame data is in ticks.

## 5. Core formulas

Stats run from 3 to 9. `n(stat) = stat − 5.5`.

```
StrF   = 1 + 0.030 · n(STR)          damage factor  StrD = 1 + 0.015 · n(STR)
DefF   = 1 + 0.018 · n(DEF)
DexS   = 1 − 0.012 · n(DEX)          multiplies startup   (result rounded, minimum 3 ticks)
DexR   = 1 − 0.028 · n(DEX)          multiplies recovery  (result rounded, minimum 4 ticks)

c      = charge, 0..1 (1 = held for 60 ticks)
dealt  = dmg · StrD · (1 + 0.35·c)                    added to the victim first
D      = the victim's damage after adding `dealt`

KB     = (kb + D · ks) · (1 + 0.25·c) · StrF / DefF   ← the knockback formula
```

`kb` (base) and `ks` (scaling) come from the move. `KB` is the launch speed in wu/tick.

```
launch velocity  = KB · (cos angle · facing, sin angle)
hitstop          = clamp(round(3 + 0.28·dealt), 4, 14)     both fighters freeze
hitstun          = clamp(floor((9 + 1.15·KB) · stunMod), 8, 78)
flight           while in hitstun: v ← v · 0.962 per tick, gravity × 0.55
tumble           if KB ≥ 17 the victim spins (tumble) instead of reeling (hurt)
DI               while in hitstun, holding a direction rotates the velocity toward it by up to
                 1.25° per tick; the total correction is clamped to ±15°
```

**Damage colour** (HUD number, portrait ring): 0 white `#FFFFFF` → 50 yellow `#FFE14D` → 100 orange
`#FF9A2E` → 150 red `#F2382C` → 220+ dark red `#7A0C18`, linearly interpolated.

**Stocks.** 3 by default. Crossing any of the four blast zones loses one. The last fighter or team standing wins.
Time limit 6:00; on time-out the side with more stocks wins, then the side with less damage.
**Respawn:** 70 ticks after the KO, on a floating shard, with 120 ticks of invulnerability. The shard dissolves
after 120 ticks or as soon as the fighter leaves it.

## 6. Movement

| Value | Amount |
|---|---|
| Walk / run / air speed | `4.4 + 0.12·n` / `8.2 + 0.38·n` / `7.9 + 0.30·n` wu per tick, n = n(SPD) |
| Walk becomes run | after 16 ticks of holding, or at once from a double-tap |
| Dash | double-tap or the Dash button. `13.6 + 0.35·n`, 11 ticks, cancellable into jump or attack from tick 4 |
| Ground accel / friction / skid | 1.15 / 0.95 / 1.3 |
| Air accel / air friction | 0.66 / 0.10 |
| Gravity / max fall / fast-fall | 0.82 / 13.5 / 21.0 |
| Ground jump | 3 ticks of squat, then −18.6. Releasing early (within 7 ticks) multiplies the rise by 0.55 |
| Air jumps | 2, −17.2 each |
| Wall cling | Hold toward a stage wall while airborne. Slides at 2.2; gets slipperier after 4 wall jumps without landing |
| Wall jump | 10.5 away, −16.8 up. Refreshes **recovery**, not air jumps |
| Soft platforms | Pass through from below. Press down to drop through |
| Fast-fall | Tap down at the peak or while falling |
| Forgiveness | Coyote time 5, jump buffer 6, attack buffer 7, dodge buffer 6 ticks |

There is no ledge hang. Wall cling on the stage sides is the safety net.

## 7. Dodges

| | Total | Invulnerable | Movement | Cooldown |
|---|---|---|---|---|
| Spot dodge | 24 | 2–18 | none; hovers in the air | 60 |
| Directional dodge (8 ways) | 20 | 1–14 | starts at 15.5, decays ×0.88 | 60 |
| Air dodge (either kind) | as above | as above | as above | **180**, reduced to at most 60 on landing |
| Chase dodge | 14 | 1–9 | starts at 20 | 24 |

- A directional dodge keeps the facing, so dodging away from someone is a backstep. Only a chase dodge turns the fighter.
- One air dodge per airtime. It refreshes on landing, on being hit, and on a wall cling.
- **Chase dodge:** landing a hit opens a 60-tick window. A directional dodge in that window is a chase dodge, even if
  the normal dodge is on cooldown.
- **Gravity cancel:** during an airborne spot dodge (ticks 3–24), light and heavy perform *grounded* attacks in the air.
- The cooldown shows as a thin arc that refills at the fighter's feet.

## 8. Attacks

| Input | Ground | Air |
|---|---|---|
| Light | neutral / side / down light | neutral / side / down air |
| Heavy | neutral / side / down **signature** (chargeable) | **recovery** (any direction but down, once per airtime) / **ground pound** (down) |
| Pick Up | grab the nearest item, else throw what you hold in one of 8 directions | same |

- An attack has three phases: **startup → active → recovery**. A move that connects uses its shorter `recoveryHit`.
  That gap is where whiff punishing lives.
- Signatures are unique to a character × weapon pair. Holding Heavy charges for up to 60 ticks.
- Unarmed has a full set: 8 light/air moves plus 3 plain heavies. It is faster and weaker than any weapon.

### Frame-data budget

| | Startup | Active | Recovery on hit / whiff | Damage | Role |
|---|---|---|---|---|---|
| Unarmed | 5–7 | 3 | 9–11 / 14–17 | 5–9 | Scramble, never helpless |
| Twin Fists | 5–8 | 3–4 | 9–12 / 15–18 | 7–11 | Short, fast, long strings |
| Blade | 7–9 | 3–4 | 11–13 / 17–20 | 7–11 | Balanced, best combo starter |
| Lance | 9–12 | 3–4 | 13–16 / 20–23 | 9–13 | Longest poke, weak point-blank |
| Longbow | 9–12 | 3 | 14–17 / 20–23 | 8–12 | Space control, weak up close |
| Chain Scythe | 10–13 | 5–6 | 13–16 / 20–23 | 9–13 | Mid-range, pulls inward, odd angles |
| Warhammer | 11–14 | 4 | 15–18 / 23–27 | 12–17 | Slow, huge knockback |
| Signatures | 14–22 | 4–20 | 20–26 / 28–36 | 16–28 | Commitment; the hardest single hits, 31% of all knock-outs between Expert bots |

**KO targets (equal stats, no charge, from stage centre / from the edge):** signatures about 165% / 115%, Warhammer
lights about 200% / 145%, other lights 260%+ / 190%. Average stock lost between 120% and 200%.

**Strings.** Every weapon's down light launches at −70° to −80° with low knockback and long stun so that it truly
combos into side air or neutral air at 0–70%.

## 9. Weapon archetypes

Grip is the origin, the weapon points along +x. These lengths are fixed so hitboxes fit every skin.

| Weapon | Hands | Geometry (wu from the grip) | Feel |
|---|---|---|---|
| **Blade** | near hand | guard 6, tip 70 | Crisp cuts, clean arcs, wrist flicks |
| **Warhammer** | both | butt −30, head centre 62, head ±20×16 | The hammer moves the body, not the other way round |
| **Lance** | both | butt −52, tip 96 | Straight lines, spins for transitions |
| **Twin Fists** | a gauntlet on each hand | radius 13 | Boxing: hips first, alternating hands, guard up |
| **Longbow** | far hand holds, near hand draws | limbs ±38 | Draw, hold, release; limbs used as a club up close |
| **Chain Scythe** | near hand; far hand feeds chain | head reach 0–170 on the chain, crescent radius 22 | Momentum, circles, whip-crack at full extension |

**Echo rule.** A fresh drop is a formless Echo. When picked up it becomes one of that fighter's two weapons, whichever
they did not hold last. A thrown weapon keeps its form; someone who cannot wield it turns it into their own.

**Throwing.** 8 directions, 9 damage, light launch, long stun (stunMod 1.5). Press Pick Up near a flying weapon to catch it.

**Gadgets.** Held in a separate slot, thrown with Pick Up.

| Gadget | Behaviour |
|---|---|
| **Tar Bomb** | Arcs, sticks to the first fighter or surface it touches, 110-tick fuse, 90 wu blast, 16 damage |
| **Bramble Orb** | Bounces up to 4 times, 11 damage per fighter per bounce, rolls off edges |
| **Snapbloom** | Plants where it lands, arms after 45 ticks, snaps shut on anyone within 70 wu, launches upward for 15 |

**Spawning.** About 1 s after GO one Echo per fighter falls, a moment apart and spread out, then one every 7–10 s while below the cap. Gadgets every
15–22 s, at most 2. Everything falls from above at points with ground beneath.

## 10. Characters

Stats are STR / DEX / DEF / SPD and always total 22.

### BRANNOC KILNHEART — The Walking Forge · 8 / 3 / 7 / 4 · Warhammer, Twin Fists
- **Shape:** square. A slab of a torso on short legs, enormous forearms, small bald head.
- **Look:** coal-dark skin with ember cracks, welding goggles on the forehead, a great copper beard in two braids with glowing tips,
  leather apron, an iron grate in his chest with a fire that brightens when he breathes in.
- **Personality:** booming, gentle, hugs people after beating them. Names his hammers. The current one is Marta.
- **Lore:** The sky broke over his workshop and took his heart with it. He built another one out of the furnace.
- **Colours:** Ember (coal, rust, orange fire) · Verdigris (patina, cyan fire) · Glacier (slate, white beard, ice fire) · Sovereign (plum, gold, violet fire)
- **Warhammer:** *N* **Bellows Burst**, plants the head, the grate opens, a column of fire erupts overhead. *S* **Anvil Express**, shoulder
  charge dragging the hammer, ends in a rising swing. *D* **Quench**, slam; steam jets burst out on both sides.
- **Twin Fists:** *N* **Rivet Rain**, piston flurry straight up with a final uppercut. *S* **Piston Line**, a gauntlet rockets out on a flame
  jet and snaps back. *D* **Tremor Clap**, both palms strike the floor and crack it left and right.
- **Taunt:** toasts a sausage on his chest fire. **Victory:** sits on Marta and laughs until his beard sparks.
- **KO line:** "Back to the anvil with ya!"

### SORREL WINDEAR — Courier of the Upside-Down Roads · 4 / 7 / 3 / 8 · Longbow, Blade
- **Shape:** darts and crescents. Small and slim under enormous fennec ears.
- **Look:** sand fur, cream muzzle, dark-tipped ears, two-tailed scarf longer than she is tall, brush tail, satchel stuffed with letters, short jacket.
- **Personality:** cheeky, impatient, professionally offended by delays.
- **Lore:** The roads between shards only exist for a few minutes a day. She has never been late.
- **Colours:** Dune Post (sand, teal scarf, red satchel) · Night Mail (charcoal, crimson) · Snowfall (white, indigo) · Bramble (russet, mustard)
- **Longbow:** *N* **Skyletter**, three arrows fanned upward. *S* **Express Delivery**, one piercing arrow in a cone of wind; the recoil
  slides her back. *D* **Return to Sender**, backflip kick that pins an arrow in the floor and pops foes up.
- **Blade:** *N* **Tail-Spin**, handstand spin, blade all around. *S* **Priority Dash**, a blurred cut straight through the target.
  *D* **Paper Cuts**, low spin in a whirl of letters, both sides.
- **Taunt:** stamps a letter and flicks it over her shoulder. **Victory:** two-finger salute on a stack of parcels, tail wagging.
- **KO line:** "Delivered. Sign here."

### MAELIS HOLLOWBELL — The Last Bell-Ringer · 6 / 6 / 4 / 6 · Chain Scythe, Lance
- **Shape:** bell. Tall and narrow, flaring at the hem.
- **Look:** split-tipped hood, porcelain face with glowing violet eyes and a small painted mouth, cloak short in front and long behind (legs stay readable),
  brass bell at the throat, two long ribbons.
- **Personality:** deadpan and unfailingly polite. Apologises before hitting you.
- **Lore:** Every bell in Aurel rang once when it broke. She was holding the rope of the last one and has not let go.
- **Colours:** Vesper (midnight violet, brass) · Requiem (bone white, crimson lining) · Mossgrave (deep green, copper) · Dawnmass (rose, cream, gold)
- **Chain Scythe:** *N* **Evensong**, a full halo overhead. *S* **Toll the Hour**, casts the blade far along the floor and drags foes back.
  *D* **Grave Pendulum**, the blade swings low from behind to front.
- **Lance:** *N* **Steeple**, upward thrust; a spectral spire erupts. *S* **Procession**, glides through three ghostly thrusts.
  *D* **Last Rites**, plants the lance; a phantom bell drops just ahead.
- **Taunt:** rings the bell once, tilts her head, waits. **Victory:** floats cross-legged while the bell tolls.
- **KO line:** "It tolled for you. Sorry."

### VEYRA SUNDERGARD — Knight of the Broken Sun · 6 / 5 / 7 / 4 · Blade, Warhammer
- **Shape:** inverted triangle, deliberately lopsided.
- **Look:** a huge round sun-disc pauldron on the near shoulder, ivory and gold plate, narrow waist, crimson half-cape, pale hair in a long
  braid, a circlet with three sun rays (one snapped), scar through one brow.
- **Personality:** haughty, dry, hides romance novels in her breastplate.
- **Lore:** She swore to guard the sun. It broke anyway. She is still deciding whose fault that was.
- **Colours:** Oathgold (ivory, gold, crimson) · Eclipse (black, silver, magenta) · Seaguard (teal steel, white) · Rosethorn (burgundy, pale pink)
- **Blade:** *N* **Sundial**, rising half-moon slash that leaves an arc of light. *S* **Broken Oath**, two-step lunge into a heavy cut that throws
  shards of light. *D* **Kneel**, drops to one knee and drives the blade down; light pillars on both sides.
- **Warhammer:** *N* **High Noon**, tosses the hammer up into a sunburst and catches it. *S* **Verdict**, one full turn, stepping into the
  swing. *D* **Gavel**, overhead slam; a shockwave rolls forward.
- **Taunt:** reads a page of her novel, snaps it shut. **Victory:** plants her weapon, cape lifting, crest alight.
- **KO line:** "Oath kept. This time."

### TAVI SPARKSTEP — The Thunder's Apprentice · 5 / 8 / 4 / 5 · Twin Fists, Chain Scythe
- **Shape:** star and zigzag. Short, big head, bigger hair.
- **Look:** lightning-bolt hair swept back in three spikes, headband with two tails, copper coils on the forearms, puffy shorts, wrapped bare feet,
  plaster on the nose.
- **Personality:** hyperactive. Narrates their own combos. Always mid-snack.
- **Lore:** Struck by lightning nine times. After the fourth they started waving.
- **Colours:** Static (navy, yellow) · Magenta Arc (black, magenta) · Copperline (teal, copper) · Cloudburst (white, sky)
- **Twin Fists:** *N* **Static Crown**, leaping uppercut under a ring of lightning. *S* **Skipping Bolt**, three zigzag flash-steps into a double palm.
  *D* **Grounded!**, elbow drop; current races along the floor both ways.
- **Chain Scythe:** *N* **Kite String**, whirls the blade overhead and lifts off a little. *S* **Yo-Yo Storm**, the blade spins in place at range, then recoils.
  *D* **Jump Rope**, the chain sweeps under and around while they hop it.
- **Taunt:** eats a dumpling, offers you one, eats that too. **Victory:** backflip, lightning strikes behind, hair puffs up.
- **KO line:** "Did you SEE that?!"

### ORIANE SALTMERE — Captain of the Ship That Sank Upward · 5 / 5 / 6 / 6 · Lance, Longbow
- **Shape:** wave. Wide hat, long S-curve body, split coat-tails.
- **Look:** teal skin with freckles, tentacle braids with gold rings, broad tricorne with coral and a feather, long coat with epaulettes, one brass diving boot.
- **Personality:** grand and theatrical. Insists the ship is "merely elsewhere".
- **Lore:** Her ship went down in the wrong direction. She intends to be aboard when it lands.
- **Colours:** High Tide (teal, navy, gold) · Red Tide (coral, crimson) · Abyss (lavender, black, cyan glow) · Lagoon (mint, white, orange)
- **Lance:** *N* **Breach**, drives the lance down and a waterspout throws everything up. *S* **Ramming Speed**, rides a wave behind the point.
  *D* **Drop Anchor**, hauls a phantom anchor down in front.
- **Longbow:** *N* **Flare**, a shot straight up that bursts. *S* **Broadside**, three harpoon-arrows in a tight spread. *D* **Depth Charge**, fires into the
  floor; water erupts on both sides.
- **Taunt:** scans the horizon with a spyglass, shrugs. **Victory:** boot on a sea chest, sweeping bow with the hat.
- **KO line:** "Mind the gangplank, darling."

## 11. Stages

| Stage | Type | Layout | Mood and motion |
|---|---|---|---|
| **Sunspire Terrace** | Competitive | Ground 1240 wide, two soft platforms at −190 | Golden hour. Floating ruins, waving banners, a flock of birds, drifting pollen |
| **Drowned Observatory** | Competitive | Ground 1340 wide, no platforms | Moonlit teal. Broken orrery turning slowly, rippling water with reflections, fireflies |
| **Gale Foundry** | Casual | Ground 960 wide, one platform sliding sideways, one lifting vertically | Storm blue against furnace orange. Rain, sparks, windsocks. A telegraphed **gust** pushes everyone every ~25 s |
| **Lantern Bridge** | Casual | Two islands joined by a rope bridge, one hanging raft above | Night market in red and violet. Paper lanterns, stall lights. The **bridge collapses** every ~36 s after a 2 s warning and rebuilds 9 s later |

Every stage has at least 3 parallax layers, its own ambient loop and its own music.

## 12. Modes

1v1, free-for-all (up to 4), 2v2 (friendly fire off by default), and Training. Any slot can be a human or a bot.
**Training:** infinite stocks; the dummy can stand, jump, dodge, attack or hold DI in a direction; damage reset; combo counter that marks each
hit **TRUE** (the victim never left hitstun) or **DODGEABLE**; frame data, hitboxes, slow motion; move-data reload.

## 13. Bots

Bots press virtual buttons on the same `InputFrame` as players and see the world late.

| | Reaction (ticks) | Decision quality | Execution |
|---|---|---|---|
| Easy | 30–38 | Wanders, attacks at random moments, often forgets to dodge | Drops inputs, no strings |
| Medium | 20–25 | Approaches sensibly but repeats itself, lets openings pass, basic recovery | Two-hit strings sometimes, clumsy hands |
| Hard | 13–16 | Spacing, whiff punishes, edge-guards from the stage, still has habits | Strings most of the time, some dodge reads |
| Expert | 8–10 | Mixes approaches, reads dodge habits, edge-guards off-stage when safe, throws weapons at recovering foes | Clean strings, optimal recovery |

No level changes stats, damage or physics.

**The ladder is a staircase.** A scripted human of modest skill (sees the match 12 ticks late, decides every 4 ticks) wins about 85% against Easy, 55%
against Medium and 20% against Hard; `test/bots.stairs.test.mjs` keeps it that way. Every level beats the one below in more than 80% of matches.

## 14. Audio direction

Everything is synthesised. Hits are layered: a **click** (attack), a **body** (pitched thump by weapon material) and a **tail**
(noise, ring or rattle). Blade rings, hammer booms, lance thuds, fists slap, bow twangs, scythe rattles. Pitch ±6% and volume ±2 dB vary on every play.
Music: driving 4/4 hybrid percussion with one lead colour per place. Menu is proud and mid-tempo; Sunspire is heroic and bright, Observatory is
mysterious with bells, Foundry is industrial, Lantern Bridge is bouncy with plucked strings. Music ducks on KOs.

## 15. Flow

Title → Main menu (Versus, Training, How to Play, Animation Viewer, Settings) → Mode → Characters → Stage → Match → Results → back to Characters.
Every screen works with keyboard, gamepad and mouse. Transitions are diagonal ink wipes under 450 ms.
