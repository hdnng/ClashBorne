# Brief J — Visual effects and juice

**You own:** `src/render/fx/` (except `sig/`), `dev/fx.html`, `tools/fxsheet.mjs`, `docs/FX_GUIDE.md`, `test/fx.test.mjs`.
**Read first:** `DESIGN.md` §3 (effects language), 5, 9, 10 (signature descriptions), `PLAN.md` §7, §8, §10, `src/sim/events.js`.

Effects are hand-cut paper shapes: triangles, crescents, shards, tapering rays, in 2–3 flat tones with an ink edge where it helps. Strong first frame, fast decay. No soft round glow blobs
as the main shape.

## Requirements
1. **Engine**: pooled particles (fixed capacity 1200, no allocation while running) and pooled timed effects; updates at 60 Hz, interpolated drawing; `drawBehind`, `drawFront` (world
   space) and `drawScreen` (screen space). Batch by colour and blend mode. `quality: 'low'` halves counts.
2. **Hits by strength 0–3**, oriented along the launch angle: contact flash, impact star, directional shards, ring or crescent, impact lines, debris; strength 3 adds a one-frame inverted
   flash, a screen-space speed-line burst, a white flash (honours the flash-reduction setting), camera shake and a tiny punch. Coloured by weapon material and the attacker's accent.
3. **Movement**: dust on run start, skid, dash, jump, landing (scaled by speed, coloured by surface), air-jump ring, wall-jump puff, fast-fall streak, dodge afterimages (uses
   `view.drawGhost` from C when available), chase-dodge streak, wind-trail ribbon behind launched fighters that fades with speed, tumble smoke from 100% damage.
4. **Weapon trails** from `view.trail` (samples of weapon base and tip, 4 per tick): a tapered smear with a bright leading edge and 2 tones that breaks into slivers as it fades. Heavier
   for hammers, thin for lances, double for fists.
5. **Charge** build-up and full-charge burst; gravity-cancel halo; respawn shard platform (drawn by you from fighter state `respawn`) with invulnerability sparkle; dodge-cooldown arc at
   the feet.
6. **Echo and gadgets**: spawn sparkle and light column, landing ring, pickup burst, catch flash, throw lines, tar explosion (sticky splats), bramble hits, snapbloom petals.
7. **KO**: at the crossing point a layered beam blasts inward from the blast zone in the KO'd player's colour, with rays, shards, a ring and confetti-like debris that drifts for a second;
   camera shake and punch; the final KO freezes, inverts for 2 frames, then blooms into a full-screen colour sweep.
8. **Element library for signatures**. Other agents compose the 36 signatures from these, so make them parametric (position, direction, size, duration, colours) and beautiful:
   `fireColumn fireJet steamJet groundCrack shockwave lightning lightningRing waterSpout wave splash ghostBell ghostSpire ghostThrust sunArc sunPillar lightShards paperSwirl windCone
   speedCut anchor flare chainSpark dustWave`. API: `fx.element(name, { x, y, face, angle, size, dur, colors, follow })`, plus `fx.add({ life, layer, update, draw })`, `fx.burst(...)`,
   `fx.ring(...)`. Documented with a picture index in `docs/FX_GUIDE.md`.

`fx.handle(ev, m)` reacts to sim events and to `CUE` events with `cue: 'fx'` (looks up `name` in the element library, then in the `src/render/fx/sig/*.js` registries of the form
`{ 'brannoc.bellows': (fx, c) => {...} }`).

## Tools
`dev/fx.html` + `node tools/fxsheet.mjs --fx hit3,ko,fireColumn --frames 10 --out x.png`: rows of frames on a mid-tone stage-like background with a 129 wu silhouette for scale.

## Budget
≤ 1.2 ms of JS per frame with 4 fighters in a worst-case brawl, at most 2500 path vertices per frame, zero allocation per frame after warm-up (test with a 2000-tick random event storm).

## Done when
Tests pass, the guide is complete, and you have looked at a sheet of **every** effect and improved the weak ones at least twice. Ask of each: would this look at home in a commercial
fighter?
