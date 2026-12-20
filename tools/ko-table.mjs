// KO table: at which damage does each move take a stock? The tool to balance knockback with.
// Usage: node tools/ko-table.mjs [filter ...] [--stage sunspire] [--di] [--json]
//   filter   parts of move ids, e.g. "blade", "sig", "sorrel.bow"; a move is listed when any of them matches
//   --di     the victim holds whichever direction keeps it alive longest, instead of nothing
//
// Every number is measured by playing the move in the real Match with average fighters (all stat factors off, no charge): the attacker is
// placed where the move connects best. `angle`, `kb` and `ks` belong to its strongest hit.
//   on hit    ticks by which the attacker is free before the victim, at 0% and at 100%
//   KO        lowest damage before the move at which the victim crosses a blast zone while it still cannot act. `centre` and `edge`: it
//             stands there on the main platform, its back to the void. `off`: it is caught in the air beyond the edge, where spikes count
//   power     centre and edge against the targets of DESIGN section 8 in one number: 100 = on target, 120 = kills about 20% too early.
//             One number, because a flat launch kills early at the edge and late from the centre, and a steep one the same from everywhere.
import { IN, SIG_SLOTS, ST, WEAPON_NAMES } from '../src/sim/constants.js';
import { startMove } from '../src/sim/combat.js';
import { Match } from '../src/sim/match.js';
import { allMoveIds, effectiveLengths, getMove } from '../src/sim/moves.js';
import { getStage } from '../src/data/stages/index.js';
import { T } from '../src/data/tuning.js';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args.splice(i, 2)[1]; };
const flag = name => { const i = args.indexOf(`--${name}`); return i >= 0 && args.splice(i, 1).length > 0; };
const stageId = option('stage', 'sunspire'), withDi = flag('di'), json = flag('json'), filters = args;

for (const factor of ['str', 'strDmg', 'def', 'dexStartup', 'dexRecovery']) T.stats[factor] = 0; // everybody is average

const AVERAGE = { charId: 'veyra' }, MAX_DAMAGE = 600, COARSE = 20;
const solids = getStage(stageId).platforms.filter(p => p.solid), left = Math.min(...solids.map(p => p.x0)), right = Math.max(...solids.map(p => p.x1));
const CENTRE = { x: (left + right) / 2, y: solids[0].y }, EDGE = { x: right - 20, y: solids[0].y }, OFF = { x: right + 150, y: solids[0].y + 40 };
const airborne = { grounded: false, ground: -1, state: ST.AIR };

/** KO targets [centre, edge] of DESIGN section 8. `least`: killing later than that is fine. Plain heavies may come close to hammer lights. */
function targetOf(move) {
  if (move.charId) return { ko: [165, 115], least: false };
  if (move.weapon === 'hammer') return { ko: [200, 145], least: false };
  return { ko: SIG_SLOTS.includes(move.slot) ? [200, 145] : [260, 190], least: true };
}

/**
 * Play one move against a victim at `place`, with the attacker `dx` in front of it and `dy` higher.
 * Returns how it went: damage dealt, whether it killed, and who could act first.
 */
function play(id, place, { dx, dy }, damage, stick = 0) {
  const m = new Match({ stageId, mode: 'training', countdown: false, weapons: false, gadgets: false, stocks: 0, timeLimit: 0, slots: [AVERAGE, AVERAGE] });
  const [a, v] = m.fighters;
  Object.assign(v, { ...place, face: -1, damage }, place === OFF && airborne);
  Object.assign(a, { x: place.x - dx, y: place.y - dy, face: 1 }, dy > 0 && airborne);
  startMove(m, a, id);

  let freeA = 0, freeV = 0;
  for (let i = 0; i < 400; i++) {
    const struck = v.stats.taken > 0;
    m.step([0, struck ? stick : 0]);
    if (v.state === ST.KO) return { dealt: v.stats.taken, ko: true };
    if (!freeA && !a.move && a.lag === 0 && a.hitstop === 0) freeA = m.tick;
    if (v.hitstun > 0) freeV = 0; else if (struck && !freeV) freeV = m.tick;
    if (freeA && m.projectiles.length === 0 && (freeV || v.hitstun === 0)) break;
  }
  return { dealt: v.stats.taken, ko: false, advantage: freeV - freeA };
}

/** Where must the attacker stand? Try a grid around the victim and take the middle of the spots that deal the most damage. */
function bestSpot(move) {
  const heights = move.untilLand ? [60, 100, 140, 180] : move.air ? [4, 20, 40, 60, 80, 100, 120, 140] : [0], spots = [];
  for (const dy of heights) {
    for (let dx = -20; dx <= 420; dx += 10) {
      const { dealt } = play(move.id, CENTRE, { dx, dy }, 0);
      if (dealt > 0) spots.push({ dx, dy, dealt });
    }
  }
  const most = Math.max(0, ...spots.map(s => s.dealt)), good = spots.filter(s => s.dealt > most - 0.01);
  return good[good.length >> 1] ?? null;
}

const STICKS = [0, IN.UP, IN.DOWN, IN.LEFT, IN.RIGHT, IN.UP | IN.LEFT, IN.UP | IN.RIGHT, IN.DOWN | IN.LEFT, IN.DOWN | IN.RIGHT];

/** Lowest damage at which the move kills, or Infinity. Scans upwards, because a multi-hit move may drop its victim at some percentages. */
function koDamage(id, place, spot, stick) {
  const kills = damage => play(id, place, spot, damage, stick).ko;
  for (let hi = 0; hi <= MAX_DAMAGE; hi += COARSE) {
    if (!kills(hi)) continue;
    let lo = Math.max(-1, hi - COARSE);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (kills(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  return Infinity;
}
const survives = (id, place, spot) => (withDi ? Math.max(...STICKS.map(stick => koDamage(id, place, spot, stick))) : koDamage(id, place, spot, 0));

function measure(move) {
  const spot = bestSpot(move), lengths = effectiveLengths(move, T.stats.mid), power150 = hit => hit.kb + 150 * hit.ks;
  const strongest = [...move.hits, ...move.landHits, ...move.projectiles.map(p => p.hit)].sort((a, b) => power150(b) - power150(a))[0];
  const row = { id: move.id, name: move.name, frames: [...lengths, move.recoveryHit], angle: strongest.angle ?? strongest.mode, kb: strongest.kb, ks: strongest.ks, spot };
  if (!spot) return row;
  const clean = play(move.id, CENTRE, spot, 0), later = play(move.id, CENTRE, spot, 100);
  const centre = survives(move.id, CENTRE, spot), edge = survives(move.id, EDGE, spot);
  const off = move.air && play(move.id, OFF, spot, 0).dealt > 0 ? survives(move.id, OFF, spot) : null;
  const { ko, least } = targetOf(move), power = 100 * Math.sqrt((ko[0] / centre) * (ko[1] / edge));
  const advantage = [clean.advantage, later.ko ? null : later.advantage], verdict = power > 115 ? 'strong' : power < 85 && !least ? 'weak' : '';
  return { ...row, damage: clean.dealt, advantage, centre, edge, off, power, verdict };
}

const ids = allMoveIds().filter(id => filters.length === 0 || filters.some(part => id.includes(part)));
const rows = ids.map(id => measure(getMove(id)));

if (json) {
  console.log(JSON.stringify(rows, (key, value) => (value === Infinity ? 'never' : value), 2));
} else {
  const n = (v, digits = 0) => (v === undefined || v === null ? '-' : v === Infinity ? `>${MAX_DAMAGE}` : typeof v === 'number' ? v.toFixed(digits) : v);
  const signed = v => (v === undefined || v === null ? '-' : v > 0 ? `+${v}` : String(v));
  const table = [['move', 'name', 'start', 'act', 'hit', 'whiff', 'dmg', 'angle', 'kb', 'ks', 'on hit 0%', '100%', 'KO centre', 'edge', 'off', 'power', '']];
  let weapon = null;
  for (const [i, r] of rows.entries()) {
    const move = getMove(ids[i]), [s, a, whiff, hit] = r.frames;
    if (move.weapon !== weapon) { weapon = move.weapon; table.push([`-- ${WEAPON_NAMES[weapon]}`]); }
    table.push([r.id, r.name, n(s), move.untilLand ? 'land' : n(a), n(hit), n(whiff), n(r.damage, 1), n(r.angle), n(r.kb, 1), n(r.ks, 3),
      signed(r.advantage?.[0]), signed(r.advantage?.[1]), n(r.centre), n(r.edge), n(r.off), r.power > 0 ? n(r.power) : '-', r.spot ? r.verdict : 'never hits']);
  }
  const width = table[0].map((_, c) => Math.max(...table.map(row => (row.length === 1 && c === 0 ? 0 : (row[c] ?? '').length))));
  console.log(`Stage ${stageId}, average fighters, ${withDi ? 'best DI' : 'no DI'}, no charge\n`);
  for (const row of table) console.log(row.map((cell, c) => (c < 2 ? cell.padEnd(width[c]) : cell.padStart(width[c]))).join('  ').trimEnd());
}
