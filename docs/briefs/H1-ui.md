# Brief H1 — UI kit, input, menus, HUD

**You own:** `index.html`, `src/main.js` (until integration), `src/ui/` (except `screens/viewer.js`), `src/input/`, `docs/UI_GUIDE.md`, `test/input.test.mjs`, `dev/ui.html`.
**Read first:** `DESIGN.md` §2, 3, 5 (damage colour), 12, 15, `PLAN.md` §7, §8, §10, `src/sim/constants.js`, `events.js`, `state.js`, `src/data/characters.js`.

Everything is drawn on canvas. It should look like the front end of a commercial fighter: bold, diagonal, animated, fast. Not a web page.

## 1. App shell
`index.html` with the stacked canvases `#world` (opaque, adaptive resolution 60–100%) and `#ui` (transparent, native resolution, redrawn only when dirty), 1280×720 logical space,
letterboxed in ink colour, crisp at any window size and DPR, fullscreen toggle.
`app.js`: screen stack, fixed 60 Hz updates with interpolation (A delivers `src/core/loop.js`; until it lands keep a tiny loop inside `app.js`, then switch), diagonal ink-wipe transitions
below 450 ms, a short loading step, pausing when the tab is hidden.
`settings.js`: one persisted object (localStorage, versioned, survives corrupt data): audio buses (master, music, sfx, ambience, ui), screen shake 0–100%, flash reduction, show hitboxes,
damage numbers, render quality (auto, high, low), FPS counter, controls.

## 2. Kit (`src/ui/kit.js`) and guide
Slanted panels, headings, body text, buttons with idle, focus and press motion, sliders, toggles, choice rows, tabs, lists, key and gamepad glyphs drawn as caps, toasts, a hint bar that
shows the right glyphs for the device last used. Focus moves spatially with keyboard, gamepad and mouse alike; focus is always obvious; every action gives feedback (sound id through
`audio.play`, motion). Text never overflows. Measure text once, not per frame. `docs/UI_GUIDE.md` explains how to build a screen in 60 lines; other agents will use it.

## 3. Input (`src/input/`)
Two keyboard schemes plus up to 4 gamepads → `InputFrame` bits. `sample(deviceId)` must never miss a tap shorter than one tick. Opposite directions cancel out. Stick deadzone and 8-way
quantising with hysteresis, D-pad, standard mapping, hot plug. Menu navigation from all devices with key repeat. Fully remappable, two bindings per action, conflict warning with swap,
reset, saved. Prevent browser defaults only for bound keys during a match.
`P1`: WASD, Space jump, J light, K heavy, L dodge, H pick up/throw, Left Shift dash, T taunt. `P2`: arrows, Numpad 0 jump, Numpad 1 light, Numpad 2 heavy, Numpad 3 dodge, Numpad 5 pick
up, Numpad 4 dash, Numpad 6 taunt, with laptop alternatives on `,` `.` `/` `M` `N` `Right Shift`. Escape pauses.

## 4. Screens in this step
- **Title**: the CLASHBORNE logo as custom lettering drawn in code (split by a lightning-like crack, pieces slam together on entry), living background, "press any key".
- **Main menu**: Versus, Training, How to Play, Animation Viewer, Settings. Strong composition with room for a live character on one side (C delivers `Actor`; leave the slot and a short
  integration note).
- **Settings** and **Controls** (remapping for all devices, live input tester).
- **Pause menu**: resume, restart, controls, settings, quit. In training it hosts extra rows supplied by the caller.
- **HUD** (`hud.js`): one compact card per fighter: portrait slot, name, big damage number in the damage colour that jumps and shakes on hits and settles, stock pips that shatter, current
  weapon and gadget icon (E delivers `icon()`), dodge cooldown, team colour. Layouts for 2, 3 and 4 fighters along the top edge. Countdown, GO, last-stock warning, KO banner with the KO
  line, GAME. Off-screen fighter bubbles at the edges with distance. Player tags above heads. Timer. Must be readable at 1280×720 in half a second.

Later step, on message: mode, character and stage select, results, How to Play, training overlay.

## Performance
UI JS ≤ 1 ms per frame in a match; the HUD redraws only changed cards. No DOM widgets.

## Done when
Input tests pass (quick taps, opposite directions, remap conflicts, corrupt storage, gamepad quantising with a fake gamepad). `index.html` runs with zero console problems from title to
settings and back by keyboard only. You have looked at each screen at 1280×720 and 1920×1080 plus mid-transition, and improved each at least twice.
