# Brief E0 — Items, throwing, gadgets, weapon art

**You own:** `src/sim/items.js`, `src/render/items.js`, `src/render/weapons.js`, `dev/items.html`, `test/items.test.mjs`.
**Read first:** `DESIGN.md` §3, 4, 9, `PLAN.md` §4, §7, §8, §10, all of `src/sim/`, `src/data/tuning.js` (`T.items`), `src/data/characters.js`.

A writes `match.js` and `physics.js`, and B writes `combat.js`, at the same time against PLAN §4. Unit-test with fake matches first, then integrate with the real ones when they land.
Hits go through B's `applyHit`.

## Simulation
1. **Echo drops**: timing from `T.items`, at a random safe x inside the stage's `drops`, never within 120 wu of another item. Cap = number of unarmed living fighters + 1, at least 1, at
   most 3 (4 with 4 fighters). They fall slowly, land on any active platform, ride moving ones, fall if it vanishes, and expire after 720 ticks (blinking for the last 120).
2. **Pick up** (buffered press): the nearest reachable item; gadgets and weapons both count, weapons first when unarmed. Works in the air and while running, with a short `pickup` state
   that keeps momentum. An Echo becomes the fighter's weapon they did not hold last (first time: seeded choice). Thrown weapon forms follow DESIGN §9. Picking up a weapon while armed
   swaps and drops the old one.
3. **Throw** in 8 directions (neutral = facing): `throw` state of 16 ticks, release at tick 4; the gadget first if one is held, else the weapon. A thrown weapon flies straight, then
   arcs, spins, hits once (9 damage, long stun), bounces off the victim and falls, can be caught by anyone (`caught: true`), lands and becomes a ground item. Off-stage it is lost.
4. **Tar Bomb, Bramble Orb, Snapbloom** exactly as DESIGN §9 and `T.items`. The bomb follows the fighter it sticks to. Explosions are radial and can hurt the thrower. Swinging at a loose
   orb or a flying bomb bats it away in the attack's direction and changes its owner.
5. All state lives in `match.items` as plain data (hashable). Deterministic.

## Visuals
- `drawWeapon(g, weapon, palette)` in `weapons.js`: default art for the 6 weapons in weapon space (grip at the origin, along +x, geometry from `WEAPON_GEO`). These are props in a
  commercial game: strong silhouette, ink outline, cel shading, a material highlight, one signature detail each. `palette = { metal, dark, accent, glow, ink }`. Export each weapon's art
  in parts where needed: bow without string, scythe head and handle separately, one gauntlet.
- `icon(g, weapon, size, color)`: flat, instantly readable weapon and gadget icons for HUD and menus.
- `drawItem(ctx, item, tick, alpha)`: an Echo is a glowing crystalline shard that hints at a weapon shape and slowly turns, with a soft column of light while falling; ground items bob;
  expiring ones blink; thrown weapons spin; the bomb's fuse is readable (swelling, faster blinking); the mine is a closed flower that opens when armed.
- `drawProjectile(ctx, p, alpha)` for arrows, including stuck ones that quiver.
- `dev/items.html`: a page that shows everything on light and dark backgrounds at 1× and 3×, for screenshots.

## Tests
Spawn caps and spacing over 10 simulated minutes; loadout alternation; swap; throw hits once, can be caught, gets lost; bomb sticks and follows; explosion radius; mine arming; batting;
determinism.

## Done when
Tests pass, and you have looked at the sheet of all weapons, icons, items and gadgets at both sizes and improved it at least twice.
