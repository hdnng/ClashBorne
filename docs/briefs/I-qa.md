# Brief I — QA & Balance

**You own:** `src/core/balance.js`, `src/game/simPage.js`, `tools/sim.mjs`, `tools/anim-audit.mjs`, `tools/tour.mjs`, `test/e2e/`, `test/determinism.test.mjs`, `BALANCE_REPORT.md`, `ANIMATION_AUDIT.md`, `QA_REPORT.md`.
**Read first:** `DESIGN.md`, `PLAN.md`, the original requirements in `docs/REQUIREMENTS.md`, `src/core/headless.js`, `src/core/replay.js`, `src/ai/`, `tools/bot-lab.mjs`, `tools/lib/`.

You are the person who says no. You do not trust reports, you measure. You do not fix other people's code; you find the smallest reproduction, name the owner from PLAN §3 and propose the fix. Never bend a measurement to make a target pass; if a target or its definition is questionable, say so in the report.

## 1. Determinism
Record a 60-second match of four bots as inputs, replay it without bots, compare the state hash at every tick and at the end. Also: the same config twice; Node against Chrome (same final hash in both engines); all four stages; a match with weapons, gadgets and stage events.

## 2. Balance simulation
`src/core/balance.js` runs matches and aggregates; `tools/sim.mjs --n 300` runs it in up to 4 worker processes (under 2 minutes in total) and writes `BALANCE_REPORT.md`; `index.html?sim=300` runs the same code in Web Workers with a progress view, shows the report and offers it as a download.
300 Expert-vs-Expert 1v1 matches: all 15 character pairs 20 times, sides swapped, all stages, different seeds. Report, with targets:

| Metric | Target |
|---|---|
| Win rate per character | 42–58% |
| Average match length | 1.5–4 minutes of game time |
| Average damage at which stocks are lost | 120–200% |
| Self-destruct rate | < 3% of stock losses |
| Stuck or soft-locked matches, out-of-bounds bugs, NaN | 0 |

Also report: the pair matrix, per-weapon and per-move usage and KO share, confidence intervals (with 100 matches per character the 95% interval is about ±10 points, so confirm the final result with a larger run), time-outs, damage by source, per-stage self-destructs. Define "stuck" precisely
(for example: no damage dealt and no stock lost for 45 s, or a fighter in the same state for more than 10 s without input reason).

## 3. Animation audit
`tools/anim-audit.mjs` writes `ANIMATION_AUDIT.md` and exits non-zero on failure:
- every required clip exists for every character × loadout (18 loadouts), and which file provides it;
- every move: the clip spans the whole phase axis, has a distinct anticipation, strike and follow-through pose (measure pose distance), the striking limb or weapon is fastest around the active phase, and, measured by running the move in a real `Match`, the animation ends on the exact tick on which the frame data ends, for DEX 3, 5 and 8;
- hitboxes overlap the weapon or limb on every active tick;
- planted-foot drift during walk and run at three speeds, measured from bone positions: below 2 px per tick, per character;
- run cycle: both legs pass through contact, down, passing and up, half a cycle apart; arms oppose legs; hip bob above 2 wu;
- no joint pops: the largest per-tick change of any bone angle across every transition of a scripted 60-second match, with a limit.

## 4. Whole-session tests (headless Chrome, real key presses)
- `tools/tour.mjs`: title → menu → 1v1 → results → FFA → results → 2v2 → results → training → menu, plus settings, controls, how to play and viewer. **Zero console errors or warnings.** Screenshots at every stop. Use the app's time controls to finish matches quickly.
- Memory: 20 consecutive matches, heap after forced GC following matches 5, 10, 15 and 20 must not grow (limit 3%, and no upward trend); also canvases and audio nodes alive.
- Performance: frame time distribution in a 4-fighter match with items on each stage at 1280×720 and 1920×1080; sim, update and draw cost.
- Input: a scripted human match through the keyboard path.

## 5. Requirement check
`QA_REPORT.md`: one row per MUST item of `docs/REQUIREMENTS.md` with verdict and evidence (test name, command output, screenshot, measured number). A MUST without evidence is a fail. End with a ranked list of defects: severity, reproduction, owner, proposed fix.

Balance runs in rounds (at most 4). After each round the orchestrator sends the misses to the responsible agents; you rerun and append before and after numbers to `BALANCE_REPORT.md`.

## Done when
All tools run from a clean checkout with one command each, the three reports are written from real output, and every claim in them can be reproduced with the command printed next to it.
