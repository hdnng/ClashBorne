// Determinism of whole matches: the same config and the same buttons give the same match, tick for tick, however and wherever it is played.
// Four Expert bots, weapons, gadgets and stage events, one minute, on every stage. The random brawls of core.test.mjs cover odd inputs; these
// cover what really happens in a match, and the bots themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runHeadless } from '../src/core/headless.js';
import { playReplay } from '../src/core/replay.js';
import { playJob, schedule } from '../src/core/balance.js';
import { createBot } from '../src/ai/index.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { launch } from '../tools/lib/chrome.mjs';
import { startServer } from '../tools/lib/serve.mjs';

const MINUTE = 3600;
const CAST = [['sorrel', 'brannoc', 'tavi', 'oriane'], ['maelis', 'veyra', 'sorrel', 'tavi'], ['oriane', 'tavi', 'brannoc', 'maelis'], ['veyra', 'sorrel', 'maelis', 'brannoc']];
const configFor = (stageId, i, seed) => ({
  seed, stageId, mode: i % 2 ? '2v2' : 'ffa', stocks: 9, friendlyFire: i === 3,
  slots: CAST[i].map((charId, slot) => ({ charId, color: slot, team: i % 2 ? slot % 2 : slot, control: 'bot', level: 3 })),
});
const botsFor = config => config.slots.map((s, slot) => createBot({ level: s.level, slot, seed: config.seed * 17 + slot }));

/** A minute in which nothing happens would prove nothing. */
const NEEDED = stageId => ['HIT', 'KO', 'PICKUP', 'THROW', 'DODGE', 'ITEM_SPAWN', ...(stageId === 'foundry' || stageId === 'lantern' ? ['STAGE'] : [])];

const kept = new Map();
/**
 * One recorded minute per stage, with everything that happened in it. What the bots do in a given minute changes with every number of the balance, so
 * this takes the first of a few seeds in which everything occurs.
 */
function recording(stageId) {
  if (!kept.has(stageId)) {
    const i = STAGE_IDS.indexOf(stageId);
    for (let k = 0; k < 6; k++) {
      const config = configFor(stageId, i, 900 + i + k * 10), seen = {};
      const run = runHeadless({ config, controllers: botsFor(config), maxTicks: 180 + MINUTE, record: { hashEvery: 1 }, onTick(m) { for (const e of m.events) seen[e.type] = (seen[e.type] ?? 0) + 1; } });
      kept.set(stageId, { ...run, config, seen });
      if (NEEDED(stageId).every(type => seen[type] > 0)) break;
    }
  }
  return kept.get(stageId);
}

for (const stageId of STAGE_IDS) {
  test(`${stageId}: one minute of four bots plays back from its buttons alone, identical on every tick`, () => {
    const { replay, hash, seen, ticks } = recording(stageId);
    assert.equal(ticks, 180 + MINUTE);
    const copy = JSON.parse(JSON.stringify(replay)), played = playReplay(copy);
    assert.ok(played.ok, `diverges at tick ${played.divergedAt}`);
    assert.equal(played.match.hash(), hash);
    assert.equal(copy.hashes.length, ticks, 'every tick was compared');
    assert.ok(new Set(copy.hashes).size > ticks * 0.97, 'the hash follows the match');
    for (const type of NEEDED(stageId)) assert.ok(seen[type] > 0, `no ${type} in any of the minutes`);
  });

  test(`${stageId}: the same config again gives the same match, bots included`, () => {
    const { config, hash, replay } = recording(stageId);
    const other = createBot({ level: 3, slot: 0, seed: 5 }), noise = runHeadless({ config: { seed: 4, stageId }, controllers: [other], maxTicks: 200 }); // nothing may stay behind in the modules
    assert.ok(noise.ticks > 0);
    const again = runHeadless({ config, controllers: botsFor(config), maxTicks: 180 + MINUTE, record: { hashEvery: 60 } });
    assert.equal(again.hash, hash);
    assert.deepEqual(again.replay.tracks, replay.tracks);
  });
}

test('one changed button changes the match', () => {
  const { replay } = recording('sunspire'), copy = JSON.parse(JSON.stringify(replay)), track = copy.tracks[0];
  const at = track.findIndex((bits, i) => i % 2 === 0 && i > track.length / 4 && bits !== 0);
  track[at] ^= 16;
  const played = playReplay(copy);
  assert.equal(played.ok, false);
  assert.ok(played.divergedAt > 180);
});

test('Node and Chrome play the same matches', async () => {
  const recorded = STAGE_IDS.map(id => recording(id).replay), jobs = schedule({ n: 300, seed: 1 }).filter(j => [0, 101, 202, 299].includes(j.index));
  const server = await startServer(), browser = await launch({ width: 320, height: 180 });
  try {
    const page = await browser.newPage();
    await page.goto(`${server.url}docs/REQUIREMENTS.md`); // any page of this origin
    const there = await page.eval(`(async () => {
      const { playReplay } = await import('/src/core/replay.js'), { playJob } = await import('/src/core/balance.js');
      const replays = ${JSON.stringify(recorded)}.map(r => { const p = playReplay(r); return { ok: p.ok, divergedAt: p.divergedAt, hash: p.match.hash() }; });
      return { replays, jobs: ${JSON.stringify(jobs)}.map(j => { const r = playJob(j); return { hash: r.hash, clock: r.clock }; }) };
    })()`);
    there.replays.forEach((r, i) => assert.deepEqual(r, { ok: true, divergedAt: 0, hash: recorded[i].finalHash }, `${STAGE_IDS[i]} differs in Chrome`));
    // Here the bots think in both engines, so this covers their arithmetic too.
    assert.deepEqual(there.jobs, jobs.map(j => { const r = playJob(j); return { hash: r.hash, clock: r.clock }; }));
  } finally { await browser.close(); await server.close(); }
});
