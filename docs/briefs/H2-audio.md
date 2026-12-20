# Brief H2 — Audio

**You own:** `src/audio/`, `dev/audio.html`, `tools/audio-check.mjs`, `test/audio.test.mjs`.
**Read first:** `DESIGN.md` §2, 11, 14, `PLAN.md` §7 (SFX ids, audio API), §8, §10, `src/sim/events.js`.

Everything is synthesised with WebAudio. No files. It should sound produced, not like beeps.

## Requirements
1. **Engine** (`index.js`, singleton `audio`): buses master → music, sfx, ambience, ui, each with gain from settings; a gentle limiter on the master so that four fighters never clip;
   `unlock()` on the first gesture; a safe no-op before that, in Node, and when WebAudio is missing. `pause()` and `resume()`, also when the tab is hidden.
2. **SFX**: every id in PLAN §7. Each is a recipe rendered once through `OfflineAudioContext` into 2–4 variation buffers (lazy or in idle time; the first hit of a match must not stall:
   pre-render the combat set during loading). Layers as in DESIGN §14: click, body, tail, by weapon material. Three hit strengths that clearly grow: level 3 has sub weight, a crack and a
   short room tail. Per play: pitch ±6%, volume ±2 dB, stereo pan from screen x. Voice limit per id (3) and overall (28) with oldest-quietest stealing; identical sounds in one tick merge.
3. **Event mapping** (`handle(ev, m)`): from sim events and `CUE` events to sounds, including weapon and strength, surfaces for steps and landings, gadget phases, stage events,
   countdown. Hit sounds scale with damage. KO: the world ducks, a deep hit, then a rising rip and boom; the final KO is longer and grander.
4. **Music**: a small sequencer with look-ahead scheduling and real composition: chord progressions, a melody with a hook, bass that follows, drum patterns with fills, A/B sections and a
   breakdown, at least 48 bars before it repeats, slight humanising. Synth instruments: kick, snare, hats, toms, taiko, plucked string, bell, brass-like lead, choir-like pad, sub bass,
   organ. One track per id: `menu`, `sunspire`, `observatory`, `foundry`, `lantern`, `results` (short). Moods in DESIGN §14. Cross-fade between tracks, an intensity layer that comes in
   when someone is on the last stock, `duck(depth, ms)` on KOs.
5. **Ambience** loops per stage: wind, birds and distant chimes; water and night insects; howling wind, rain and metal groans; crowd murmur, wood creaks, lantern chains.

## Checking sound without ears
`tools/audio-check.mjs` renders sounds and 30-second music excerpts in headless Chrome and reports duration, peak, RMS, spectral centroid, DC offset and silence, and fails on NaN,
clipping above −0.3 dBFS, clicks at start or end, or anything quieter than −40 dB RMS.
Render spectrograms (ffmpeg is installed: `showspectrumpic`) and look at them: compare hit levels 1–3, weapon swings against each other, and each music section. Loudness must be balanced:
SFX of the same class within 3 dB, music about 9 dB below strong hits.

## Budget
Combat set ready in under 1.5 s, all buffers ≤ 25 MB, scheduler ≤ 0.3 ms per frame average, no growing node count over time (test it).

## Done when
Every id of PLAN §7 exists (a test compares the list), the checker passes, and you have looked at spectrograms of all categories and tuned them at least once.
