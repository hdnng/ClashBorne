// What you see must be what hits: on every active tick, how far is the drawn weapon tip outside everything that hurts?
// Usage: node tools/reach-check.mjs [move id or prefix ...] [--limit 18]      e.g.  sorrel.blade  hammer  brannoc.fists.nsig
// Prints one number per active tick: wu outside the union of all live hit shapes (negative = inside, '.' = nothing live yet).
// Ticks before the first and after the last live hit may be outside: the weapon is still arriving or already passing through.
// Moves that strike with a limb and not with the weapon are skipped, and so are moves that only shoot.
import { poseAt } from '../src/anim/poseAt.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { MOVES } from '../src/data/moves/index.js';
import { getMove, hitShapes } from '../src/sim/moves.js';

const argv = process.argv.slice(2), at = argv.indexOf('--limit');
const limit = at < 0 ? 18 : Number(argv[at + 1]), wanted = at < 0 ? argv : argv.filter((_, i) => i !== at && i !== at + 1);
const ids = (MOVES instanceof Map ? [...MOVES.keys()] : Object.keys(MOVES)).filter(id => !wanted.length || wanted.some(w => id === w || id.startsWith(`${w}.`)));

const outside = (p, [x0, y0, x1, y1, r]) => {
  const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / l)) : 0;
  return Math.hypot(p.x - x0 - dx * t, p.y - y0 - dy * t) - r;
};

let bad = 0;
for (const id of ids) {
  const mv = getMove(id), parts = id.split('.'), slot = parts.pop(), weapon = parts.pop(), charId = CHARACTER_IDS.includes(parts[0]) ? parts[0] : null;
  const limb = mv.hits.some(h => /hand|foot|feet|body|head/.test(h.src)), swing = mv.hits.some(h => h.src === 'weapon' || h.src === 'chain');
  if (weapon === 'unarmed' || weapon === 'fists' || !mv.hits.length || (limb && !swing)) continue;
  const ticks = [], last = Math.max(...mv.hits.map(h => h.to));
  for (let k = 0; k < Math.min(mv.active, 24); k++) {
    const live = mv.hits.filter(h => k >= h.from && k < h.to).flatMap(h => hitShapes(h, k - h.from));
    const { weaponTip } = poseAt({ charId, weapon, clip: slot, t: 1 + k / mv.active }).points;
    ticks.push(live.length ? Math.round(Math.min(...live.map(s => outside(weaponTip, s)))) : null);
  }
  const off = ticks.filter((d, k) => d !== null && d > limit && k < last - 1).length; // the very last tick already belongs to the follow-through
  if (off) bad++;
  console.log(`${off ? 'CHECK' : 'ok   '} ${id.padEnd(22)} ${ticks.map(d => (d === null ? '.' : d)).join(' ')}`);
}
console.log(bad ? `\n${bad} move(s) draw the weapon more than ${limit} wu outside the hitbox. Intended (a whirl, a thrown blade)? Say so in the data file.` : '\nEvery weapon tip is inside its hitbox.');
process.exit(bad ? 1 : 0);
