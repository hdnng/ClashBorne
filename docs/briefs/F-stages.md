# Brief F — Stages & Camera

**You own:** `src/data/stages/` (geometry is done, you add scripts), `src/render/stages/`, `src/render/camera.js`, `dev/stage.html`, `test/stages.test.mjs`.
**Read first:** `DESIGN.md` §2, 3, 4, 11, `PLAN.md` §4 (stage data), §7, §8, §10, `src/data/stages/*.js`.

You paint four places people want to fight in. This is a showcase: depth, atmosphere and one clear light source per stage, in the "cut-paper thunder" style. Not gradients with rectangles
on top.

## Art, per stage
- **At least 3 parallax layers** (aim for 4–5 bands of depth baked into at most 3 full-size canvases), each with its own value range: far is light and low-contrast, near is darker and
  crisper. Background contrast and saturation stay below the fighters' (value rule, DESIGN §3).
- A **designed silhouette** for the playable shard: it floats, so its underside matters. The walkable edge is the most readable line on screen: a bright top plane, an ink line, then
  material. Art edges match the collision edges exactly.
- Moving parts drawn live. Sunspire: waving banners, a flock of birds, drifting pollen, light shafts. Observatory: a slowly turning broken orrery, animated water with moon glitter and
  reflections, fireflies. Foundry: rain, sparks, windsocks that show the wind, glowing furnace mouths, a swinging hook. Lantern: bobbing paper lanterns, flickering stall lights, rope
  sway, a few silhouetted spectators who hop when there is a KO.
- `light: { key, ambient, rim }` colours for shading the fighters.
- A few dark foreground accents at the far edges (`drawFront`), never covering the fight.
- `drawStageThumb(ctx, stageId, w, h, tick)`: a live miniature for the stage select, cheap enough to show four at once.

## Scripts (deterministic, in the stage data files, state only in `stage.vars`)
- **Foundry**: the gantry slides horizontally ±250 around the centre (period 560 ticks, eased), the lift travels between y −40 and −340 (period 420). Every 1500 ± 200 ticks a gust:
  `STAGE` event `{ name: 'gust', phase: 'warn', dir }`, 75 ticks later `start` with wind ±0.24 for 200 ticks with a ramp at both ends, then `end`.
- **Lantern**: every 2160 ± 240 ticks the bridge cracks (`warn`, 120 ticks, visibly shaking and shedding planks), falls (`start`, platform inactive for 540 ticks), and is pulled back up
  plank by plank (`end` when solid again).

## Camera
Frames all living fighters (plus a bit of their velocity) with padding, zoom limits from `T.camera`, smooth springs without overshoot, quicker when someone is about to leave the frame,
slow to zoom back in. Ignores fighters in the `ko` state except for a short linger toward the blast point. Respects `stage.camera`: **the view rectangle never shows anything outside the
painted area**, at any zoom, shake or punch. `shake(power, dx, dy)` is a decaying directional shake scaled by the shake setting; `punch(x, y, zoom, ticks)` eases in and out for KOs.
Interpolates with `alpha`. Also usable without a match (menus): `camera.set(x, y, zoom)`.

## Performance
Static art is baked once per stage (largest canvas 3000×1900; release everything in `dispose()`), live parts are cheap. `drawBack + drawStage + drawFront` ≤ 1.5 ms of JS and at most 3
full-screen blends. No `filter`, no live `shadowBlur`. `quality: 'low'` halves the baked resolution and drops secondary motion.

## Tools and tests
`dev/stage.html?stage=foundry&x=0&y=-150&zoom=0.8&t=300` renders one view for screenshots, with an option to draw collision outlines and 129 wu fighter silhouettes for scale. Tests: scripts
are deterministic, events come in order, platform speeds stay below 4 wu/tick, and the camera rectangle stays within limits for 10,000 random fighter positions including shake and punch.

## Done when
Tests pass and you have looked at all four stages at zoom 0.52, 0.8 and 1.1, at the left and right limits, in motion (frames 60 ticks apart) and with silhouettes in front, compared them
with a commercial platform fighter, and improved each at least twice.
