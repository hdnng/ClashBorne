# Brief C — Rig & Animation System  (top-priority gate)

Animation was the main weakness of previous attempts at this game and is graded strictly. You build the system that makes great animation possible. Characters and most clips are
made later by other agents with your tools, so clarity and speed of iteration matter as much as features.

**You own:** `src/anim/*.js`, `src/render/fighter/`, `dev/sheet.html`, `tools/sheet.mjs`, `docs/ANIMATION_GUIDE.md`, `docs/SKIN_GUIDE.md`, `test/anim.test.mjs`, later
`src/ui/screens/viewer.js`. You also write the gaits and first clips in `src/anim/clips/common.js` (D takes that file over afterwards) and a dev-only `src/render/skins/mannequin.js`.
**Read first:** `DESIGN.md` §3, 4, 9, 10, `PLAN.md` §6, §7, §8, §10, `src/sim/constants.js`, `src/sim/state.js`.

## 1. Rig
Bones: hips, spine, chest, neck, head, upper arm, forearm, hand, thigh, shin, foot (near and far), weapon socket. Near limbs are drawn in front, far limbs behind; flipping the
fighter mirrors everything.
Standard proportions in wu: hip joint 58 above ground, spine 13, chest 21, neck 5, head radius 17 (top at 129), upper arm 22, forearm 21, hand 8, thigh 27, shin 25, ankle 6, foot 22
long. Standing legs are slightly bent. Per-character proportions: overall scale, arm, leg and torso length, shoulder and hip width, head size. Shared clips must fit every body, so
scale foot and hip channels with the leg length.
`twist` and `hipTwist` fake a 3D turn: shoulders and hips slide past each other and foreshorten. The near shoulder goes back for a wind-up and comes forward through a strike. This
one trick sells most attacks, so make it look right.
Arms and legs: analytic two-bone IK with natural bend directions (elbows back and down, knees forward), soft near full extension so that joints never pop.

## 2. Clips and blending
- Per-channel tracks from sparse keys; easing per segment (`lin in out io in3 out3 io3 back snap hold`) plus a smooth spline mode for loops. Angles may exceed 360 for spins.
  Optional per-channel `lag` for overlapping action (head, far arm and weapon trail the body by 1–3 ticks).
- `gait` clips for walk and run: four keyed poses per leg, **contact, down, passing, up**; the other leg is half a cycle off; arms oppose legs; hips bob and roll; the torso leans and
  counter-rotates. The cycle advances with the **distance travelled**, and a planted foot moves backwards through the body exactly as fast as the body moves forward, so it cannot
  slide at any speed. Walk blends into run by speed. Style parameters per character (stride, lift, bounce, lean, arm swing, stance width).
- Transitions use **inertial blending**: on a clip change, store the difference between the shown pose and the new clip and let it decay (default 5 ticks; attacks 2; hurt 1). On a
  facing flip, mirror the shown pose into the new facing first, so that limbs swing through the turn.
- Airborne locomotion is a blend space on vertical speed (rise, apex, fall, fast-fall), not a switch.
- Additive layers on top of any state: breathing, look-at (head and eyes follow the nearest opponent), hit flinch (spring impulse on spine, chest, head), lean from acceleration,
  charge tremble.
- Weapon-hold overlay: while moving or standing, `hold.<weapon>` clips own the arms and weapon; the body keeps the character's own motion.

## 3. Feet
Planted feet are locked in world space (platform space on moving platforms) and held by IK. When a clip change leaves a planted foot too far from where the clip wants it, the foot
takes a quick procedural step with a small arc, one foot at a time; it never slides. Feet never leave the platform edge: targets are clamped to the surface, and the hips lower if a leg
cannot reach. Provide `measureFootSlide()` (used by the audit): planted-foot drift per tick measured from bone positions, for walk, run, acceleration and stopping. Target below
0.5 wu, hard limit 2.

## 4. Life
Squash and stretch springs on jump, land and hit, volume preserving. Tumble spin from launch speed, easing upright at the end. Hitstop freezes the pose and shakes the victim.
Secondary chains (hair, capes, scarves, ears, tails): verlet or spring with gravity, drag, stiffness toward a rest shape, stage wind, no explosion on teleports. Blinks, expressions
(neutral, effort, hurt, ko, happy), eyes that track. Weapon trail: 4 sub-samples per tick of weapon base and tip while the weapon is fast.

## 5. Skins
- **Rigid parts** (head, hands, feet, armour, props): drawn once by code into a baked canvas at `detail` pixels per wu, then stamped with the bone transform. Variants for faces and
  hand shapes (grip, fist, open, relaxed, point).
- **Soft parts** (torso, limbs, trousers, coats): closed curves whose control points are weighted to several bones, drawn live, so joints bend without seams. Same for cloth and hair
  on chains.
- Groups get **one continuous ink outline** (draw the group's outline pass first, then its fills), so a limb reads as one shape and separates cleanly from the body behind it.
- `shapes.js` toolkit that makes the DESIGN §3 shading recipe a one-liner: smooth blobs through points, tapered limbs, cel shadow, volume gradient, rim light, highlight, fold lines,
  colour helpers (hue-shifted shade and tint).
- Palettes (4 per character), stage light applied at bake time, optional accent outline for teams, white hit flash, invulnerability shimmer, ghost (afterimage) draw. Draw-order hooks
  so that a weapon can pass in front of or behind the body (`wZ`).
- Weapon art: `src/render/weapons.js` (E) exports `drawWeapon(g, weapon, palette)`; a skin may override it per weapon. Bow string and scythe chain are drawn live from the channels.

## 6. Tools
`node tools/sheet.mjs --char <id> --weapon <w> --clips a,b,c --frames 12 --out x.png [--bones] [--hit] [--palette n] [--scale s] [--strip] [--size WxH]`: rows of evenly spaced frames
on a ground line, with phase colour (startup blue, active red, recovery grey) and frame numbers. `--strip` draws the fighter at successive world positions over one ground line: planted
feet must stack up on the same spot. Keep a run under 10 s. Everyone will judge animation through this tool, so make it crisp and legible.

## 7. Guides
`ANIMATION_GUIDE.md`: channel reference with a sketch of the angle convention, clip schema, easing, how transitions and holds work, worked examples (idle, a slash, a kick, a spin), a
quality checklist (line of action, anticipation, hips lead, arcs, overlap, hold, settle), and common mistakes.
`SKIN_GUIDE.md`: part and chain schema, toolkit reference, one complete small example. Write both for a skilled artist who has never seen the code.

## 8. Quality bar
Walk and run have visible contact, down, passing and up poses with alternating legs and opposing arms. No foot sliding. Feet on the ground in idle and walk, also at platform edges.
Hips bob in the run and the torso leans into it. Nothing pops between states. Check with sheets and strips, look at them, be your own harshest critic, and iterate.

## Budget
`update` ≤ 0.25 ms and `draw` ≤ 0.7 ms of JS per fighter on the reference machine, no per-frame garbage.

## Done when
Tests pass (IK reach and bend, sampling, inertial blending has no jump, gait slide below 0.5 wu at 5 speeds, every easing, `poseAt` in Node), the mannequin walks, runs, jumps, lands and
swings a blade convincingly in sheets you have looked at, and both guides are complete.
Later steps, on message: the Animation Viewer screen, and support for D and E.
