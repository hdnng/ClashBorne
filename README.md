# Clashborne

A 2D platform fighter for the browser. Six fighters, six weapons, four arenas in the sky. No health bars: every hit makes you fly further, and
whoever leaves the screen loses a stock.

Everything is made in code: all characters, stages and effects are drawn as vector shapes, all sounds and music are synthesized. There are no
image, font or audio files, no dependencies, and there is no build step.

![A knock-out: Veyra sends Oriane off the screen](docs/media/knock-out.gif)

| | |
|---|---|
| ![Breach](docs/media/signature-breach.gif) | ![Grounded!](docs/media/signature-grounded.gif) |
| ![Last Rites](docs/media/signature-last-rites.gif) | ![Bellows Burst](docs/media/signature-bellows-burst.gif) |

More: [all six running](docs/media/run-all.gif), [the run cycle in the animation viewer](docs/media/run-cycle.gif), [character select](docs/media/character-select.gif), [Tail-Spin](docs/media/signature-tail-spin.gif).

## Run it

The game is a folder of static files. Any web server will do; opening `index.html` directly from the disk will not, because browsers do not load
ES modules from `file://`.

```
npm start                 with Node 22 or newer, then open the address it prints (http://localhost:8080)
python -m http.server     or any other static server, then open http://localhost:8000
```

Use a current Chrome or Edge with hardware acceleration switched on. Alt + Enter toggles full screen.

## Controls

Every key and button can be changed under **Settings → Controls**; changes are kept in the browser.

| Action | Player 1 | Player 2 | Player 2 without a numpad | Gamepad (Xbox / PlayStation) |
|---|---|---|---|---|
| Move, aim | A D W S | Arrow keys | Arrow keys | Left stick or D-pad |
| Jump | Space | Numpad 0 | M | A / ✕ |
| Light attack | J | Numpad 1 | , | X / □ |
| Heavy attack, signature | K | Numpad 2 | . | Y / △ |
| Dodge | L | Numpad 3 | / | RT or RB / R2 or R1 |
| Pick up, throw | H | Numpad 5 | N | B / ○ |
| Dash | Left Shift | Numpad 4 | Right Shift | LT or LB / L2 or L1 |
| Taunt | T | Numpad 6 | | View / Share, or right stick pressed |
| Pause | Esc | Esc | Esc | Menu / Options |

Up to four play at once: two on the keyboard, the others on gamepads. Every free slot can be a bot.

### What the buttons do

- **Run:** tap a direction twice, or keep walking. **Fast fall:** tap down at the top of a jump. **Drop** through a thin platform: down.
- **Three jumps:** one from the ground, two in the air. After that, **heavy in the air** is a recovery that carries you up once per airtime.
- **Walls:** hold towards a wall to cling to it, jump to leap off. That gives the recovery back, but not the jumps.
- **Light** has six versions: neutral, side and down, each on the ground and in the air. **Heavy on the ground** is a signature; every fighter has
  three per weapon. Hold the button to charge it. **Down + heavy in the air** is a ground pound.
- **Dodge** without a direction to let an attack pass through you, with one to move. After a hit of yours, a quick **chase dodge** is ready for a second.
- **Gravity cancel:** attack during a dodge on the spot in the air, and the ground attack comes out up there.
- **Weapons** fall from the sky. Pick one up with Pick up, throw it with the same button in one of eight directions, catch it again in flight.
- While you are flying, hold a direction to bend the launch by up to 15°.

*How to Play* in the main menu shows all of this in motion.

### Menus

Arrow keys or WASD move, Enter or Space confirms, Esc goes back, Q and E change tabs. The mouse works everywhere. On character select each player
uses their own keys: player 1 confirms with Space, player 2 with Enter.

## Modes

- **1v1**, **free-for-all** (up to four) and **2v2** with team colours; friendly fire is an option.
- **Training:** a dummy that stands, jumps, dodges, attacks or steers its flight, a counter that tells true combos from ones that could have been
  dodged, frame data of every move, hitboxes, slow motion, and *Reload moves*: edit a file in `src/data/moves/`, press the button, and the new numbers
  are live. Tab opens the panel, R puts everybody back.
- **Animation viewer:** every fighter, weapon and animation, frame by frame, with bones, hitboxes and the timeline of startup, active and recovery.

## Keys for developers

| Key | During a match |
|---|---|
| F1 | Tuning overlay: every global value of the simulation, adjustable while you play, with frame times |
| F2 | Hitboxes and hurtboxes |
| F3 | Slow motion: full, half, quarter speed |
| F4 | Pause and advance one tick |

| Address | |
|---|---|
| `index.html?sim=300` | 300 Expert bot matches at full speed, then the balance report |
| `index.html?screen=viewer` | Start on a screen: `menu`, `viewer`, `training`, `charSelect`, `stageSelect`, `howToPlay`, `settings` |
| `dev/match.html?stage=foundry&chars=tavi,veyra` | One match without menus |

| Command | |
|---|---|
| `node tools/test-all.mjs [names]` | All tests, in parallel |
| `npm run sim` | Balance simulation, writes `BALANCE_REPORT.md` |
| `npm run audit` | Animation audit, writes `ANIMATION_AUDIT.md` |
| `npm run bake` | Recompute the hitboxes from the animations. Run it after changing an attack clip or a hitbox |
| `node tools/perf.mjs` | Frame times of the real game in Chrome: four bots, one of every item on the stage |
| `node tools/tour.mjs --out <folder>` | Walks through the whole game with keys and takes pictures |
| `node tools/sheet.mjs`, `fxsheet.mjs`, `record.mjs` | Contact sheets of animations and effects, GIFs (needs ffmpeg) |

The tools that need a browser use the installed Chrome or Edge.

## How it is built

`DESIGN.md` holds the rules of the game, the formulas, the art direction and the fighters. `PLAN.md` holds the architecture, the contracts between
the modules and the budgets. In short:

- `src/sim/` is the game: fixed 60 ticks per second, plain data, no browser, no clock, its own random numbers. The same inputs give the same match.
- `src/data/` is everything one may want to tune: global values, fighters, moves, stages. The hitboxes are computed from the animations, so a
  weapon hits where it is drawn.
- `src/anim/` poses the skeletons: keyframed clips, blending, foot planting, springs for hair and cloth.
- `src/render/`, `src/audio/`, `src/ui/`, `src/input/` show it, play it and steer it. `src/ai/` presses the same buttons as a player.

## Known issues

- **60 frames per second are not confirmed.** On battery, with the processor slowed down, the reference laptop (i7-8650U, UHD 620) reached 46 to 51 fps at
  1920×1080 on three stages with four bots and every kind of item. One earlier run showed 60 fps on all four, but its power source was not written down.
  To check: connect the charger, close other programs, run `node tools/perf.mjs`.
- **On that laptop the driver of the Intel graphics can reset in mid-match**, rarely (1 of 24 runs of the worst scene known). The game stands still for 1 to 4
  seconds, paints everything again and goes on. Windows names the driver (`igdkmd64.sys`) as the cause; what provokes it is not known. See `QA_REPORT.md`.
- **One of twelve balance targets was missed in the official 300 matches:** Veyra won 40% of them, the target is 42 to 58%. In 1200 further matches of the
  same version everybody won between 48 and 52%. Both runs are in `BALANCE_REPORT.md`.
- **Nobody has listened to the sound yet.** All effects, ambiences and music were checked by measurement (levels, lengths, variation, ducking), which says
  nothing about whether they are pleasant. `dev/audio.html` plays every one of them.
- **Gamepads were tested with simulated ones only**, and the game was tested in Chrome on Windows. Edge uses the same engine; Firefox and Safari have not
  been tried.
- The animation for being knocked out is seen in the viewer and on the portraits only: in a match the blast hides the fighter at once.
- Fighters turn around within a single frame while walking. A pivot was tried and removed, because it caused arms to jump in other movements.
- Oriane's Ramming Speed can overtake its victim at low damage, and her Flare misses somebody who stands right beside her.
- The bots hardly ever use Veyra's High Noon, and they do not guard a weapon from an unarmed opponent.
- The lettering uses fonts of the operating system, so it looks a little different on every one.

## Trade-offs

- **Canvas 2D for the world, WebGL only for the fighters.** Canvas gives full control over the look and needs no library. The fighters are stamped from baked
  pieces by one small WebGL canvas, because drawing their curves live was too slow on integrated graphics. Without WebGL they are drawn as paths: the
  same picture, but slower.
- **Hits are measured against simple body shapes, not against the pose.** A fighter who ducks in an animation is not smaller for it. That keeps matches fair
  between characters and independent of art, and the hitboxes of weapons do follow the animation.
- **Balance was tuned for one on one between Expert bots**, because that can be measured in thousands of matches. People, teams and free-for-all will find
  other strengths.
- **Fewer pixels before fewer frames.** If the graphics chip cannot keep up, the world is drawn at down to 60% of the resolution; text and HUD stay sharp.
  Settings can switch that off.
- **The simulation is deterministic, but there is no online play and no replay menu.** Both would build on it; inputs can be recorded and replayed in
  `src/core/replay.js`.

