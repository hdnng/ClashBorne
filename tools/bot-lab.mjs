// Bot laboratory: many bot matches at full speed, in up to 3 worker processes. This is how the bots are tuned.
// Usage: node tools/bot-lab.mjs [--a 3] [--b 3] [--chars all] [--n 24] [--stage sunspire] [--seed 1] [--stocks 3] [--mode 1v1|ffa|2v2]
//        [--weapons auto|on|off] [--gadgets on|off] [--jobs 3] [--json] [--verbose]
//   --a, --b    levels of the two sides, 0 Easy to 3 Expert
//   --chars     "all": mirror matches of all six. "pairs": all 15 pairings. Or a list: "sorrel,veyra" for mirrors, "sorrel:veyra" for a pair
//   --stage     a stage id, a list, or "all" to rotate through them
//   --weapons   "auto" turns drops on as soon as every weapon has move data
// Sides are swapped from one match to the next, so each setup is played an even number of times when --n allows it.
//
// How things are counted:
//   accuracy    attacks that connected / attacks started
//   dodges      defensive ones: without chase dodges and those of somebody on the way back to the stage. "Answers" began while an opponent
//               nearby was already swinging; they succeed if that swing does not hit. The others are guesses
//   strings     runs of 2 or more hits without the victim landing in between. "true" when the second could not be escaped
//   unarmed     share of the time in the arena without a weapon, the first seconds before anything has dropped included
//   recovery    trips beyond the edge, from the moment the fighter can act again: back on a platform without being hit again, or lost.
//               "Avoidable": lost although there was a way home when the trip began. A self-destruct is only what the rules call one:
//               nobody has hit the fighter in the last 8 seconds
import { fork } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireSlot } from './lib/slots.mjs';
import { runHeadless } from '../src/core/headless.js';
import { EV } from '../src/sim/events.js';
import { PHASE, ST, WEAPONS } from '../src/sim/constants.js';
import { getMove } from '../src/sim/moves.js';
import { CHARACTER_IDS, CHARACTERS } from '../src/data/characters.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { LEVEL_NAMES, createBot } from '../src/ai/index.js';
import { arsenalOf } from '../src/ai/arsenal.js';
import { Body } from '../src/ai/body.js';
import { canReturn } from '../src/ai/routes.js';
import { World } from '../src/ai/world.js';

// ------------------------------------------------------------------------------------------------------------ one match

const emptySide = () => ({
  wins: 0, falls: 0, selfDestructs: 0, koDamage: 0, dealt: 0, attacks: 0, hits: 0, dodges: 0, answers: 0, dodged: 0, strings: 0, trueStrings: 0, longest: 0,
  trips: 0, home: 0, lost: 0, avoidable: 0, picked: 0, thrown: 0, taunts: 0, around: 0, bare: 0, thinkMs: 0, ticks: 0, slots: {}, koMoves: {},
});

const isOff = (m, f) => !f.grounded && f.respawnT <= 0 && !m.stage.platforms.some(p => p.active && f.x >= p.x0 && f.x <= p.x1 && p.y >= f.y - 1);

/** Watches one match and keeps the books for every fighter. */
class Observer {
  constructor(match, sideOf) {
    this.sideOf = sideOf;                              // fighter id -> 0 | 1
    this.sides = [emptySide(), emptySide()];
    this.dodge = match.fighters.map(() => null);       // the swing a dodge is meant for: { foe, started, hit }
    this.trip = match.fighters.map(() => null);        // beyond the edge and able to act: { hope }, is there a way home?
    this.world = new World(); this.body = new Body();
    this.lastHit = match.fighters.map(() => '');
  }

  of(id) { return this.sides[this.sideOf[id]]; }

  tick(m) {
    for (const ev of m.events) this.event(ev, m);
    for (const f of m.fighters) {
      if (!f.out && f.state !== ST.KO) { this.of(f.id).around++; if (f.weapon === 'unarmed') this.of(f.id).bare++; }
      const d = this.dodge[f.id], swing = d && m.fighters[d.foe].move;
      if (d && (d.hit || !swing || swing.started !== d.started || swing.phase === 2)) { if (!d.hit) this.of(f.id).dodged++; this.dodge[f.id] = null; }
      const off = isOff(m, f) && f.state !== ST.KO;
      if (off && f.hitstun <= 0 && f.hitstop <= 0 && !this.trip[f.id]) {
        this.world.refresh(m);
        this.trip[f.id] = { hope: canReturn(this.body.load(f), this.world, arsenalOf(f.charId, f.weapon).recovery) };
        this.of(f.id).trips++;
      } else if (this.trip[f.id] && f.grounded && f.hitstun <= 0) { this.trip[f.id] = null; this.of(f.id).home++; }
    }
  }

  /** An opponent nearby who is in the middle of an attack, if there is one. */
  swinging(m, f) { return m.fighters.find(g => g.team !== f.team && g.move && g.move.phase < 2 && Math.abs(g.x - f.x) < 320 && Math.abs(g.y - f.y) < 260); }

  event(ev, m) {
    switch (ev.type) {
      case EV.DODGE: {
        if (ev.kind === 'chase' || isOff(m, m.fighters[ev.id])) break;
        const foe = this.swinging(m, m.fighters[ev.id]);
        this.of(ev.id).dodges++;
        this.dodge[ev.id] = foe ? { foe: foe.id, started: foe.move.started, hit: false } : null;
        if (foe) this.of(ev.id).answers++;
        break;
      }
      case EV.ATTACK: { const { slots } = this.of(ev.id), key = `${ev.weapon}.${ev.slot}`; (slots[key] ??= [0, 0])[0]++; break; }
      case EV.HIT: {
        if (this.dodge[ev.victim]?.foe === ev.attacker) this.dodge[ev.victim].hit = true;
        this.trip[ev.victim] = null;                   // a hit ends the trip: it is not the recovery that failed
        if (ev.attacker < 0 || ev.attacker === ev.victim) break;
        const side = this.of(ev.attacker);
        if (ev.slot && side.slots[`${ev.weapon}.${ev.slot}`]) side.slots[`${ev.weapon}.${ev.slot}`][1]++;
        this.lastHit[ev.victim] = `${ev.weapon}.${ev.slot}`;
        if (ev.combo === 2) { side.strings++; if (ev.trueCombo) side.trueStrings++; }
        side.longest = Math.max(side.longest, ev.combo);
        break;
      }
      case EV.STOCK_LOST: {
        const side = this.of(ev.id);
        side.falls++; side.koDamage += ev.damage;
        if (ev.selfDestruct) side.selfDestructs++; else { const { koMoves } = this.of(ev.by), key = this.lastHit[ev.id]; koMoves[key] = (koMoves[key] ?? 0) + 1; }
        if (this.trip[ev.id]) { side.lost++; if (this.trip[ev.id].hope) side.avoidable++; this.trip[ev.id] = null; }
        break;
      }
      case EV.PICKUP: this.of(ev.id).picked++; break;
      case EV.THROW: this.of(ev.id).thrown++; break;
      case EV.TAUNT: this.of(ev.id).taunts++; break;
    }
  }
}

/** Play one match. @returns {{ sides: Object[], ticks: number, winner: 0|1, reason: string }} */
export function playMatch({ seed, stageId, levels, chars, swap, mode = '1v1', stocks = 3, weapons = false, gadgets = true, maxTicks }) {
  const n = mode === '1v1' ? 2 : 4, sideOf = Array.from({ length: n }, (_, i) => (i % 2) ^ (swap ? 1 : 0));
  const slots = sideOf.map((side, i) => ({ charId: chars[(swap ? 1 - i % 2 : i % 2) % chars.length], team: mode === '2v2' ? i % 2 : i, control: 'bot', level: levels[side] }));
  const sides = [0, 0], bots = slots.map((slot, i) => {
    const bot = createBot({ level: slot.level, slot: i, seed: (Math.imul(seed, 2654435761) ^ ((i + 1) * 7919)) >>> 0 });
    return { think(m) { const t = performance.now(), bits = bot.think(m); sides[sideOf[i]] += performance.now() - t; return bits; } };
  });
  let watch = null;
  const { match, ticks } = runHeadless({
    config: { seed, stageId, mode, stocks, weapons, gadgets, countdown: false, slots }, controllers: bots, maxTicks,
    onTick(m) { watch ??= new Observer(m, sideOf); if (m.phase === PHASE.PLAY || m.phaseT === 0) watch.tick(m); },
  });
  for (const f of match.fighters) {
    const side = watch.of(f.id);
    side.dealt += f.stats.dealt; side.attacks += f.stats.attacks; side.hits += f.stats.hits; side.ticks += ticks;
  }
  const winner = sideOf[match.result ? match.result.winners[0] : 0];
  watch.sides[winner].wins++;
  watch.sides.forEach((s, i) => { s.thinkMs = sides[i]; });
  return { sides: watch.sides, ticks: match.clock, winner, reason: match.result?.reason ?? 'cut' };
}

/** Add the books of one match to the total. */
export function addUp(total, part) {
  for (const key in part) {
    if (key === 'longest') total[key] = Math.max(total[key], part[key]);
    else if (typeof part[key] === 'number') total[key] += part[key];
    else for (const k in part[key]) {
      const v = part[key][k];
      if (Array.isArray(v)) { const t = total[key][k] ??= [0, 0]; t[0] += v[0]; t[1] += v[1]; } else total[key][k] = (total[key][k] ?? 0) + v;
    }
  }
  return total;
}

/** Is there anything to fight with in every weapon? */
export const weaponsReady = () => WEAPONS.every(w => getMove(`${w}.nlight`) && getMove(`${w}.slight`) && getMove(`${w}.nair`));

// ---------------------------------------------------------------------------------------------------------- many matches

/** The list of matches for a set of options. */
export function schedule({ a, b, chars, n, stages, seed, stocks, mode, weapons, gadgets }) {
  const pairs = chars === 'all' ? CHARACTER_IDS.map(c => [c, c])
    : chars === 'pairs' ? CHARACTER_IDS.flatMap((c, i) => CHARACTER_IDS.slice(i + 1).map(d => [c, d]))
    : chars.split(',').map(entry => { const [c, d = c] = entry.split(':'); return [c, d]; });
  return Array.from({ length: n }, (_, i) => {
    const k = i >> 1, stageId = stages[(k + Math.floor(k / pairs.length)) % stages.length]; // shifted once per round, so that every pair sees every stage
    return { seed: seed + i, levels: [a, b], chars: pairs[k % pairs.length], swap: i % 2 === 1, stageId, stocks, mode, weapons, gadgets };
  });
}

/** Play a schedule in worker processes and return the results in order. */
export async function playAll(jobs, workers = 3) {
  const results = new Array(jobs.length);
  const share = Math.max(1, Math.min(workers, 3, jobs.length));
  await Promise.all(Array.from({ length: share }, (_, w) => new Promise((done, fail) => {
    const mine = jobs.map((job, i) => [i, job]).filter(([i]) => i % share === w);
    const child = fork(fileURLToPath(import.meta.url), ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    child.on('message', ({ ready, index, result }) => { if (ready) child.send(mine); else results[index] = result; });
    child.on('error', fail);
    child.on('exit', code => (code ? fail(new Error(`Worker ended with code ${code}`)) : done()));
  })));
  return results;
}

async function work() {
  const release = await acquireSlot('cpu');
  process.once('message', mine => {
    for (const [index, job] of mine) process.send({ index, result: playMatch(job) });
    release();
    process.disconnect();
  });
  process.send({ ready: true });
}

// --------------------------------------------------------------------------------------------------------------- report

const percent = (part, whole, digits = 0) => (whole > 0 ? `${(part / whole * 100).toFixed(digits)}%` : '-');
/** Half width of the 95% interval of a share, in points. */
const spread = (part, whole) => (whole > 0 ? 196 * Math.sqrt(part / whole * (1 - part / whole) / whole) : 0);

export function summarise(results) {
  const total = results.reduce((sum, r) => sum.map((side, i) => addUp(side, r.sides[i])), [emptySide(), emptySide()]);
  const ticks = results.reduce((sum, r) => sum + r.ticks, 0);
  return { n: results.length, total, seconds: ticks / 60 / results.length, timeouts: results.filter(r => r.reason === 'time').length, minutes: ticks / 3600 };
}

function print({ n, total, seconds, timeouts, minutes }, levels, verbose) {
  const [a, b] = total, falls = a.falls + b.falls;
  console.log(`${n} matches, ${LEVEL_NAMES[levels[0]]} (A) against ${LEVEL_NAMES[levels[1]]} (B): A wins ${percent(a.wins, n, 1)} ± ${spread(a.wins, n).toFixed(0)}`);
  const clock = Math.round(seconds);
  console.log(`average match ${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}, time-outs ${timeouts}, stocks lost at ${((a.koDamage + b.koDamage) / falls).toFixed(0)}% on average, ` +
    `self-destructs ${percent(a.selfDestructs + b.selfDestructs, falls, 1)} (${a.selfDestructs + b.selfDestructs} of ${falls})\n`);
  const rows = [
    ['', 'A', 'B'],
    ['level', LEVEL_NAMES[levels[0]], LEVEL_NAMES[levels[1]]],
    ['damage dealt per minute', ...total.map(s => (s.dealt / minutes).toFixed(0))],
    ['stocks lost at', ...total.map(s => `${(s.koDamage / Math.max(1, s.falls)).toFixed(0)}%`)],
    ['self-destructs', ...total.map(s => `${s.selfDestructs} of ${s.falls} (${percent(s.selfDestructs, s.falls, 1)})`)],
    ['attacks per minute', ...total.map(s => (s.attacks / minutes).toFixed(0))],
    ['accuracy', ...total.map(s => percent(s.hits, s.attacks))],
    ['defensive dodges per minute', ...total.map(s => (s.dodges / minutes).toFixed(1))],
    ['  answers, success', ...total.map(s => `${percent(s.answers, s.dodges)}, ${percent(s.dodged, s.answers)}`)],
    ['strings per minute', ...total.map(s => `${(s.strings / minutes).toFixed(1)} (true ${(s.trueStrings / minutes).toFixed(1)}, longest ${s.longest})`)],
    ['recovery', ...total.map(s => `${percent(s.home, s.home + s.lost, 1)} (${s.home} home, ${s.lost} lost, ${s.avoidable} avoidable)`)],
    ['picked up / thrown / taunts per min', ...total.map(s => [s.picked, s.thrown, s.taunts].map(v => (v / minutes).toFixed(1)).join(' / '))],
    ['unarmed', ...total.map(s => percent(s.bare, s.around))],
    ['cost per bot and tick', ...total.map(s => `${(s.thinkMs * 1000 / Math.max(1, s.ticks)).toFixed(0)} us`)],
  ];
  const width = [0, 1, 2].map(c => Math.max(...rows.map(r => r[c].length)));
  for (const r of rows) console.log(r.map((cell, c) => cell.padEnd(width[c])).join('   ').trimEnd());
  if (!verbose) return;
  for (const [i, side] of total.entries()) {
    console.log(`\n${'AB'[i]}: used / hit / KOs per move`);
    const entries = Object.entries(side.slots).sort((p, q) => q[1][0] - p[1][0]);
    for (const [key, [used, hit]] of entries) console.log(`  ${key.padEnd(20)} ${percent(used, side.attacks).padStart(5)} ${percent(hit, used).padStart(6)} ${String(side.koMoves[key] ?? 0).padStart(4)}`);
  }
}

async function main(argv) {
  const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
  const stage = opt('stage', 'sunspire'), weapons = opt('weapons', 'auto'), a = Number(opt('a', 3)), b = Number(opt('b', 3));
  const options = {
    a, b, chars: opt('chars', 'all'), n: Number(opt('n', 24)), stages: stage === 'all' ? STAGE_IDS : stage.split(','), seed: Number(opt('seed', 1)),
    stocks: Number(opt('stocks', 3)), mode: opt('mode', '1v1'), weapons: weapons === 'auto' ? weaponsReady() : weapons === 'on', gadgets: opt('gadgets', 'on') === 'on',
  };
  const unknown = options.stages.find(id => !STAGE_IDS.includes(id));
  if (unknown) throw new Error(`Unknown stage ${unknown}. There are: ${STAGE_IDS.join(', ')}`);
  for (const c of options.chars.split(/[,:]/)) if (c !== 'all' && c !== 'pairs' && !CHARACTERS.some(k => k.id === c)) throw new Error(`Unknown character ${c}`);
  const summary = summarise(await playAll(schedule(options), Number(opt('jobs', 3))));
  if (argv.includes('--json')) console.log(JSON.stringify(summary));
  else {
    console.log(`${options.stages.join(', ')} · ${options.mode} · ${options.stocks} stocks · weapons ${options.weapons ? 'on' : 'off'} · gadgets ${options.gadgets ? 'on' : 'off'} · seeds ${options.seed}..${options.seed + options.n - 1}`);
    print(summary, [a, b], argv.includes('--verbose'));
  }
}

if (process.argv[2] === '--worker') await work();
else if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
