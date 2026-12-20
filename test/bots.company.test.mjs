// Bots in company: free-for-all, and with a partner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ST } from '../src/sim/constants.js';
import { runHeadless } from '../src/core/headless.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { createBot } from '../src/ai/index.js';
import { HARD } from './bots-lab.mjs';

test('free-for-all and teams end properly, and partners share the work', () => {
  for (const mode of ['ffa', '2v2']) {
    let both = 0, same = 0, inside = 0, ticks = 0;
    for (let seed = 1; seed <= (mode === 'ffa' ? 1 : 2); seed++) {
      const bots = [0, 1, 2, 3].map(slot => createBot({ level: HARD, slot, seed: seed * 10 + slot }));
      const { match } = runHeadless({
        config: { seed, stageId: STAGE_IDS[seed], mode, stocks: 2, weapons: false, countdown: false, slots: bots.map((_, i) => ({ charId: CHARACTER_IDS[(i + seed) % 6], team: mode === '2v2' ? i % 2 : i })) },
        controllers: bots,
        onTick(m) {
          if (mode === 'ffa') return;
          const [a, , c] = m.fighters, foes = m.fighters.filter(f => f.team === 1 && !f.out && f.state !== ST.KO && f.respawnT <= 0);
          if (a.out || c.out || a.state === ST.KO || c.state === ST.KO) return;
          ticks++;
          if (a.grounded && c.grounded && Math.abs(a.x - c.x) < 24 && a.y === c.y) inside++;
          if (foes.length === 2 && bots[0].target?.there && bots[2].target?.there) { both++; if (bots[0].target.id === bots[2].target.id) same++; }
        },
      });
      assert.equal(match.result?.reason, 'stocks', `${mode} ${seed}`);
    }
    if (mode === 'ffa') continue;
    assert.ok(same / both < 0.75, `partners chase the same opponent in ${(same / both * 100).toFixed(0)}% of the time`);
    assert.ok(inside / ticks < 0.08, `partners stand inside each other in ${(inside / ticks * 100).toFixed(1)}% of the time`);
  }
});
