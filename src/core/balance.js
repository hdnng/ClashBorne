// Balance runs: many bot matches without a screen, watched tick by tick, added up, and written down as a report.
//
//   const jobs = schedule({ n: 300, seed: 1 });        plain data, ready to be sent to a worker
//   const record = playJob(jobs[0]);                   one match, plain data again
//   const sum = addUp(records);                        any order; the same records always give the same numbers
//   const text = reportOf(sum);                        Markdown
//
// tools/sim.mjs runs this in worker processes, src/game/simPage.js in Web Workers. Both play exactly the matches that the game plays with the
// same config and seed, countdown included, so every odd match can be watched:
//   dev/match.html?run&countdown&chars=<a>,<b>&levels=3,3&stage=<stage>&seed=<seed>
//
// How things are counted
//   self-destruct   What the client asked about: a stock lost by the fighter's own mistake. That is every loss the rules call a self-destruct
//                   (no opponent hit the fighter in the last 8 s), and also every loss of a fighter who had stood on solid ground, free to act,
//                   since the last hit. The rules still credit the latter to the opponent, which would hide mistakes.
//   stuck           No damage and no lost stock for 45 s of play (`quiet`), or a fighter who could not act for more than 10 s in a row (`locked`),
//                   or a match that does not end (`endless`).
//   out of bounds   A fighter beyond a blast line without being knocked out, more than 2 wu inside a solid block, or a position, speed or
//                   damage that is not a finite number. The same for items and arrows, with 600 wu of tolerance outside the blast zones.
import { CHARACTER_IDS, getCharacter } from '../data/characters.js';
import { STAGE_IDS, getStage } from '../data/stages/index.js';
import { PHASE, ST } from '../sim/constants.js';
import { EV } from '../sim/events.js';
import { canAct } from '../sim/fighter.js';
import { hashValue } from '../sim/hash.js';
import { getMove } from '../sim/moves.js';
import { LEVEL_NAMES, createBot } from '../ai/index.js';
import { runHeadless } from './headless.js';

const EXPERT = 3;
const QUIET = 45 * 60, LOCKED = 10 * 60;
/** Depth inside a solid (wu) that a pushed-out fighter may still have at the end of a tick. */
const SUNK = 2;
const STRAY = 600;

export const TARGETS = Object.freeze({ winRate: [0.42, 0.58], minutes: [1.5, 4], koDamage: [120, 200], selfDestructs: 0.03 });

// ----------------------------------------------------------------------------------------------------------------- what is played

/** All 15 pairings of the six characters. */
export const PAIRS = Object.freeze(CHARACTER_IDS.flatMap((a, i) => CHARACTER_IDS.slice(i + 1).map(b => Object.freeze([a, b]))));

/**
 * @typedef {Object} Job
 * @property {number} index @property {number} seed @property {string} stageId @property {[string, string]} chars @property {number} level
 */
/**
 * Every pairing equally often. Each is played twice in a row with the sides swapped, then moves on to the next stage.
 * @param {{ n?: number, seed?: number, level?: number, stages?: string[], pairs?: [string, string][] }} [o]
 * @returns {Job[]}
 */
export function schedule({ n = 300, seed = 1, level = EXPERT, stages = STAGE_IDS, pairs = PAIRS } = {}) {
  return Array.from({ length: n }, (_, index) => {
    const pair = (index >> 1) % pairs.length, round = Math.floor((index >> 1) / pairs.length), [a, b] = pairs[pair];
    return { index, seed: seed + index, stageId: stages[(pair + round) % stages.length], chars: index % 2 ? [b, a] : [a, b], level };
  });
}

/** The seed a bot gets in the real game, see src/game/controllers.js. */
const botSeed = (seed, slot) => (Math.imul(seed, 2654435761) ^ ((slot + 1) * 7919)) >>> 0;

// ------------------------------------------------------------------------------------------------------------------- one match

const emptySide = charId => ({
  charId, won: false, dealt: 0, hits: 0, attacks: 0, chase: 0, dodges: 0, pickups: 0, throws: 0,
  /** Ticks with each weapon in the hand. */ held: {},
  /** Per move id, or 'throw.<weapon>' and 'gadget.<what>': [started, connected, damage, knock-outs]. */ moves: {},
  /** Lost stocks: { damage, own, rules, by: key of the last blow, side, after: ticks since the last hit, or -1 } */ falls: [],
});

class Watcher {
  constructor(m, chars) {
    this.sides = chars.map(emptySide);
    this.odd = [];                              // [kind, tick, fighter, detail]
    this.lastHit = chars.map(() => ({ key: '', tick: -1 }));
    this.footing = chars.map(() => true);       // stood free on solid ground since the last hit
    this.locked = chars.map(() => 0);
    this.started = chars.map(() => new Map());  // tick on which an attack began -> its id
    this.credited = chars.map(() => 0);         // attacks that are already counted as connected
    this.calm = 0; this.longestCalm = 0; this.longestLock = 0;
    this.longestTrue = { hits: 0, dmg: 0, tick: 0, by: '' };
    this.solids = m.stage.platforms.filter(p => p.solid);
  }

  move(id, key) { return this.sides[id].moves[key] ??= [0, 0, 0, 0]; }
  oddity(kind, m, id, detail) { if (this.odd.length < 20) this.odd.push([kind, m.tick, id, detail]); }

  tick(m) {
    this.calm++;
    for (const ev of m.events) this.event(ev, m);
    if (this.calm === QUIET && m.phase === PHASE.PLAY) this.oddity('quiet', m, -1, `nothing happened for ${QUIET / 60} s`);
    if (m.phase === PHASE.PLAY) this.longestCalm = Math.max(this.longestCalm, this.calm); else this.calm = 0;
    for (const f of m.fighters) this.fighter(m, f);
    this.strays(m, m.items, it => `${it.kind} ${it.what}`);
    this.strays(m, m.projectiles, p => p.moveId);
  }

  fighter(m, f) {
    const side = this.sides[f.id], { l, r, t, b } = m.stage.data.blast;
    side.held[f.weapon] = (side.held[f.weapon] ?? 0) + 1;
    if (f.grounded && f.hitstun <= 0 && f.hitstop <= 0) this.footing[f.id] = true;
    if (f.stats.hits > this.credited[f.id]) { // once per attack, however many blows it has
      this.credited[f.id] = f.stats.hits;
      const key = this.started[f.id].get(f.stats.lastHitMove);
      if (key) this.move(f.id, key)[1]++;
    }
    if (m.phase === PHASE.PLAY && !f.out && !canAct(f)) {
      if (++this.locked[f.id] === LOCKED) this.oddity('locked', m, f.id, `could not act for ${LOCKED / 60} s, now ${f.state}`);
      this.longestLock = Math.max(this.longestLock, this.locked[f.id]);
    } else this.locked[f.id] = 0;

    if (![f.x, f.y, f.vx, f.vy, f.damage].every(Number.isFinite)) { this.oddity('nan', m, f.id, `${f.x} ${f.y} ${f.vx} ${f.vy} ${f.damage}`); return; }
    if (f.state === ST.KO) return;
    if (f.x < l || f.x > r || f.y < t || f.y > b) this.oddity('outside', m, f.id, `at ${f.x.toFixed(0)}, ${f.y.toFixed(0)}`);
    for (const p of this.solids) {
      const deep = Math.min(f.x - p.x0, p.x1 - f.x, f.y - p.y, p.y + p.h - f.y);
      if (p.active && deep > SUNK) this.oddity('sunk', m, f.id, `${deep.toFixed(1)} wu inside ${p.id}`);
    }
  }

  strays(m, list, name) {
    const { l, r, t, b } = m.stage.data.blast;
    for (const o of list) {
      if (!Number.isFinite(o.x + o.y + o.vx + o.vy)) this.oddity('nan', m, -1, name(o));
      else if (o.x < l - STRAY || o.x > r + STRAY || o.y < t - STRAY || o.y > b + STRAY) this.oddity('outside', m, -1, `${name(o)} at ${o.x.toFixed(0)}, ${o.y.toFixed(0)}`);
    }
  }

  event(ev, m) {
    switch (ev.type) {
      case EV.ATTACK: this.move(ev.id, ev.moveId)[0]++; this.started[ev.id].set(m.tick, ev.moveId); break;
      case EV.HIT: {
        this.calm = 0;
        const key = ev.moveId; // thrown things have one too: 'throw.blade', 'gadget.orb'
        this.footing[ev.victim] = false;
        this.lastHit[ev.victim] = { key, tick: m.tick };
        if (ev.attacker < 0 || ev.attacker === ev.victim) break;
        const row = this.move(ev.attacker, key);
        row[2] += ev.dmg;
        if (!getMove(key)) row[1]++; // attacks are counted in fighter(): once, however many blows they have
        const { combo } = m.fighters[ev.victim];
        if (combo.true && combo.hits > this.longestTrue.hits) this.longestTrue = { hits: combo.hits, dmg: combo.dmg, tick: m.tick, by: this.sides[ev.attacker].charId };
        break;
      }
      case EV.STOCK_LOST: {
        this.calm = 0;
        const last = this.lastHit[ev.id], own = ev.selfDestruct || this.footing[ev.id];
        this.sides[ev.id].falls.push({ damage: ev.damage, own, rules: ev.selfDestruct, by: ev.selfDestruct ? '' : last.key, after: last.tick < 0 ? -1 : m.tick - last.tick });
        if (!own && ev.by >= 0) this.move(ev.by, last.key)[3]++;
        this.lastHit[ev.id] = { key: '', tick: -1 };
        break;
      }
      case EV.KO: this.sides[ev.id].side = ev.side; break;
      case EV.RESPAWN: this.footing[ev.id] = true; break;
      case EV.THROW: this.move(ev.id, `${ev.kind === 'weapon' ? 'throw' : 'gadget'}.${ev.what}`)[0]++; this.sides[ev.id].throws++; break;
      case EV.PICKUP: this.sides[ev.id].pickups++; break;
      case EV.DODGE: this.sides[ev.id][ev.kind === 'chase' ? 'chase' : 'dodges']++; break;
    }
  }
}

/** The config of a job, as the game would build it. */
export const configOf = job => ({
  seed: job.seed, stageId: job.stageId, mode: '1v1', slots: job.chars.map((charId, i) => ({ charId, color: 0, team: i, control: 'bot', level: job.level })),
});

/**
 * Play one match to the end and write down what happened.
 * @param {Job} job
 * @param {(match: import('../sim/match.js').Match) => void} [onTick]
 */
export function playJob(job, onTick) {
  const controllers = job.chars.map((_, slot) => createBot({ level: job.level, slot, seed: botSeed(job.seed, slot) }));
  let watch = null;
  const { match, ticks, hash } = runHeadless({
    config: configOf(job), controllers,
    onTick(m) { (watch ??= new Watcher(m, job.chars)).tick(m); onTick?.(m); },
  });
  const { result } = match;
  if (!result) watch.oddity('endless', match, -1, `still ${match.phase} after ${ticks} ticks`);
  for (const f of match.fighters) Object.assign(watch.sides[f.id], { won: !!result?.winners.includes(f.id), dealt: f.stats.dealt, hits: f.stats.hits, attacks: f.stats.attacks });
  return {
    ...job, clock: match.clock, reason: result?.reason ?? 'endless', hash, sides: watch.sides, odd: watch.odd,
    quiet: watch.longestCalm, lock: watch.longestLock, string: watch.longestTrue,
  };
}

// ---------------------------------------------------------------------------------------------------------------------- adding up

/** 95% interval of a share after Wilson: honest for small numbers and near 0 and 1. @returns {[number, number]} */
export function interval(part, whole) {
  if (!whole) return [0, 1];
  const z = 1.96, p = part / whole, d = 1 + z * z / whole, mid = p + z * z / (2 * whole), half = z * Math.sqrt(p * (1 - p) / whole + z * z / (4 * whole * whole));
  return [Math.max(0, (mid - half) / d), Math.min(1, (mid + half) / d)];
}

/** How often does a truly even fighter end up outside the target by chance alone, after n matches? Exact, from the binomial distribution. */
export function unlucky(n) {
  const [lo, hi] = TARGETS.winRate; let out = 0, ways = 1;
  for (let i = 0; i < n; i++) ways /= 2;             // the probability of 0 wins, and from there one win after the other
  for (let wins = 0; wins <= n; wins++) { if (wins / n < lo || wins / n > hi) out += ways; ways *= (n - wins) / (wins + 1); }
  return out;
}

const sumOf = (list, get) => list.reduce((s, v) => s + get(v), 0);
const mean = (list, get = v => v) => (list.length ? sumOf(list, get) / list.length : 0);
/** @param {number[]} sorted */
const at = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : 0);
const ascending = list => [...list].sort((a, b) => a - b);

/** @param {ReturnType<typeof playJob>[]} records */
export function addUp(records) {
  const list = [...records].sort((a, b) => a.index - b.index), chars = {}, pairs = {}, stages = {}, moves = {}, weapons = {};
  const count = (book, key, make) => book[key] ??= make();
  const falls = [];
  for (const r of list) {
    const stage = count(stages, r.stageId, () => ({ n: 0, clock: 0, falls: 0, own: 0, timeouts: 0 }));
    stage.n++; stage.clock += r.clock; if (r.reason === 'time') stage.timeouts++;
    r.sides.forEach((s, i) => {
      const foe = r.sides[1 - i], c = count(chars, s.charId, () => ({ n: 0, wins: 0, left: 0, leftWins: 0, dealt: 0, taken: 0, attacks: 0, hits: 0, falls: 0, own: 0, koDamage: 0 }));
      c.n++; c.dealt += s.dealt; c.taken += foe.dealt; c.attacks += s.attacks; c.hits += s.hits;
      if (s.won) c.wins++;
      if (i === 0) { c.left++; if (s.won) c.leftWins++; }
      const p = count(pairs, `${s.charId}:${foe.charId}`, () => ({ n: 0, wins: 0 }));
      p.n++; if (s.won) p.wins++;
      for (const f of s.falls) {
        c.falls++; c.koDamage += f.damage; stage.falls++;
        if (f.own) { c.own++; stage.own++; }
        falls.push({ ...f, charId: s.charId, foe: foe.charId, index: r.index });
      }
      for (const w in s.held) count(weapons, `${s.charId}.${w}`, () => ({ ticks: 0, dealt: 0, kos: 0 })).ticks += s.held[w];
      for (const key in s.moves) {
        const [used, hit, dmg, kos] = s.moves[key], slot = key.split('.'), weapon = getMove(key) ? slot.at(-2) : slot[0];
        const m = count(moves, `${s.charId}|${key}`, () => ({ charId: s.charId, key, used: 0, hit: 0, dmg: 0, kos: 0 }));
        m.used += used; m.hit += hit; m.dmg += dmg; m.kos += kos;
        const w = count(weapons, `${s.charId}.${weapon}`, () => ({ ticks: 0, dealt: 0, kos: 0 }));
        w.dealt += dmg; w.kos += kos;
      }
    });
  }
  const clocks = ascending(list.map(r => r.clock)), damages = ascending(falls.map(f => f.damage)), own = falls.filter(f => f.own);
  return {
    n: list.length, first: list[0]?.seed ?? 0, level: list[0]?.level ?? EXPERT, chars, pairs, stages, moves: Object.values(moves), weapons, falls: falls.length,
    clock: { mean: mean(clocks), p10: at(clocks, 0.1), p50: at(clocks, 0.5), p90: at(clocks, 0.9), max: at(clocks, 1) },
    damage: { mean: mean(damages), p10: at(damages, 0.1), p50: at(damages, 0.5), p90: at(damages, 0.9), clean: mean(falls.filter(f => !f.own), f => f.damage) },
    own: own.length, rules: falls.filter(f => f.rules).length, ownList: own.slice(0, 40),
    timeouts: list.filter(r => r.reason === 'time').length,
    odd: list.flatMap(r => r.odd.map(o => ({ index: r.index, seed: r.seed, stageId: r.stageId, chars: r.chars, odd: o }))),
    quiet: Math.max(0, ...list.map(r => r.quiet)), lock: Math.max(0, ...list.map(r => r.lock)),
    strings: [...list].sort((a, b) => b.string.dmg - a.string.dmg).slice(0, 5).map(r => ({ ...r.string, seed: r.seed, index: r.index })),
    digest: list.reduce((h, r) => hashValue(h, r.hash), 0) >>> 0,
  };
}

const within = (v, [lo, hi]) => v >= lo && v <= hi;

/** Every target with its result. `ok` is judged on the measured value; `sure` says that its whole 95% interval lies inside the target. */
export function verdicts(sum) {
  const rows = CHARACTER_IDS.filter(id => sum.chars[id]).map(id => {
    const { wins, n } = sum.chars[id], rate = wins / n, ci = interval(wins, n);
    return { what: `Win rate ${getCharacter(id).short}`, target: '42–58%', value: `${pc(rate, 1)} (${pc(ci[0])}–${pc(ci[1])})`, ok: within(rate, TARGETS.winRate), sure: ci[0] >= 0.42 && ci[1] <= 0.58 };
  });
  const minutes = sum.clock.mean / 3600, ownCi = interval(sum.own, sum.falls), odd = k => sum.odd.filter(o => k.includes(o.odd[0])).length;
  const stuck = odd(['quiet', 'locked', 'endless']), outside = odd(['outside', 'sunk']), nan = odd(['nan']);
  rows.push(
    { what: 'Average match length', target: '1.5–4 min', value: `${minutes.toFixed(2)} min`, ok: within(minutes, TARGETS.minutes), sure: true },
    { what: 'Average damage when a stock is lost', target: '120–200%', value: `${sum.damage.mean.toFixed(0)}%`, ok: within(sum.damage.mean, TARGETS.koDamage), sure: true },
    { what: 'Self-destructs, share of lost stocks', target: '< 3%', value: `${pc(sum.own / Math.max(1, sum.falls), 1)} (${sum.own} of ${sum.falls}; by the rules alone ${sum.rules})`, ok: sum.own < TARGETS.selfDestructs * sum.falls, sure: ownCi[1] < TARGETS.selfDestructs },
    { what: 'Stuck or soft-locked', target: '0', value: String(stuck), ok: stuck === 0, sure: true },
    { what: 'Out of bounds', target: '0', value: String(outside), ok: outside === 0, sure: true },
    { what: 'Not a number', target: '0', value: String(nan), ok: nan === 0, sure: true },
  );
  return rows;
}

// ------------------------------------------------------------------------------------------------------------------------ report

const pc = (v, digits = 0) => `${(v * 100).toFixed(digits)}%`;
const share = (part, whole, digits = 0) => (whole > 0 ? pc(part / whole, digits) : '–');
const clock = ticks => `${Math.floor(ticks / 3600)}:${String(Math.floor(ticks / 60) % 60).padStart(2, '0')}`;
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '---:' : '---')).join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
const nameOf = id => getCharacter(id).short;
const moveName = (key, charId) => (getMove(key) ? `${getMove(key).name} (${key.replace(`${charId}.`, '')})` : key.replace('throw.', 'thrown ').replace('gadget.', 'gadget '));

/**
 * @param {ReturnType<typeof addUp>} sum
 * @param {{ command?: string, notes?: string[], rounds?: string, also?: ReturnType<typeof addUp> }} [o]   rounds: what happened before this run, Markdown without a heading.
 *   also: a larger run with other seeds, which confirms the first one
 * @returns {string} Markdown
 */
export function reportOf(sum, { command = '', notes = [], rounds = '', also = null } = {}) {
  const ids = CHARACTER_IDS.filter(id => sum.chars[id]), rows = verdicts(sum), missed = rows.filter(v => !v.ok), out = [];
  const add = (...lines) => out.push(...lines, '');
  add('# Balance report', `${sum.n} matches, ${LEVEL_NAMES[sum.level]} against ${LEVEL_NAMES[sum.level]}, one on one, 3 stocks, 6 minutes, weapons and gadgets on, all four stages, sides swapped, seeds ${sum.first} to ${sum.first + sum.n - 1}.`,
    command ? `Reproduce with \`${command}\` or in the browser with \`index.html?sim=${sum.n}\`. Digest of all final states: \`${sum.digest.toString(16).padStart(8, '0')}\` (the same in Node and in the browser).` : `Digest of all final states: \`${sum.digest.toString(16).padStart(8, '0')}\`.`);
  add(`**${missed.length ? `${missed.length} of ${rows.length} targets missed: ${missed.map(v => v.what).join(', ')}.` : `All ${rows.length} targets met.`}**`);
  for (const note of notes) add(note);
  add('## Targets', '', table(['Metric', 'Target', 'Result (95% interval)', 'Verdict', 'Beyond doubt'], rows.map(v => [v.what, v.target, v.value, v.ok ? 'met' : '**MISSED**', v.sure ? 'yes' : 'no'])));
  add('"Beyond doubt" means that the whole 95% interval lies inside the target. A character plays a third of all matches, so after 300 matches the interval of a win rate is still about ±10 points wide.',
    `Chance alone throws a perfectly even fighter out of 42–58% in ${pc(unlucky(Math.round(sum.n / 3)), 0)} of all runs with ${Math.round(sum.n / 3)} matches per fighter${also ? `, and in ${pc(unlucky(Math.round(also.n / 3)), 1)} with ${Math.round(also.n / 3)}` : ''}.`);
  if (also) add('## Confirmation', '', `A second, larger run of the same state: ${also.n} matches, seeds ${also.first} to ${also.first + also.n - 1}, digest \`${also.digest.toString(16).padStart(8, '0')}\`.`, '',
    table(['Metric', 'Target', 'First run', 'Larger run', 'Verdict of the larger run', 'Beyond doubt'], verdicts(also).map((v, i) => [v.what, v.target, rows[i].value, v.value, v.ok ? 'met' : '**MISSED**', v.sure ? 'yes' : 'no'])));
  if (rounds) add('## Rounds: before and after', '', rounds.trim());

  add('## Characters', '', table(['', 'Won', 'On the left', 'Damage per match', 'Accuracy', 'Loses a stock at', 'Self-destructs'], ids.map(id => {
    const c = sum.chars[id];
    return [nameOf(id), `${c.wins} of ${c.n} (${share(c.wins, c.n)})`, share(c.leftWins, c.left), (c.dealt / c.n).toFixed(0), share(c.hits, c.attacks), `${(c.koDamage / Math.max(1, c.falls)).toFixed(0)}%`, `${c.own} of ${c.falls}`];
  })));
  add('## Pairings', '', 'Share of matches that the fighter in the row won against the one in the column.', '', table(['', ...ids.map(nameOf)], ids.map(a => [`**${nameOf(a)}**`, ...ids.map(b => (a === b ? '' : share(sum.pairs[`${a}:${b}`]?.wins ?? 0, sum.pairs[`${a}:${b}`]?.n ?? 0)))])));
  const perPair = Math.round(sum.n / PAIRS.length);
  add(`About ${perPair} matches per pairing: the interval of a single cell is ±${(98 / Math.sqrt(Math.max(1, perPair))).toFixed(0)} points.`);
  add('## Matches', '', table(['Length', '10% shorter than', 'Median', '90% shorter than', 'Longest', 'Time-outs'], [[clock(sum.clock.mean), clock(sum.clock.p10), clock(sum.clock.p50), clock(sum.clock.p90), clock(sum.clock.max), `${sum.timeouts} (${share(sum.timeouts, sum.n, 1)})`]]), '',
    table(['Stocks lost at', '10% below', 'Median', '90% below', 'Without self-destructs'], [[`${sum.damage.mean.toFixed(0)}%`, `${sum.damage.p10.toFixed(0)}%`, `${sum.damage.p50.toFixed(0)}%`, `${sum.damage.p90.toFixed(0)}%`, `${sum.damage.clean.toFixed(0)}%`]]), '',
    `Longest time without a hit: ${(sum.quiet / 60).toFixed(1)} s. Longest time in which a fighter could not act: ${(sum.lock / 60).toFixed(1)} s.`,
    `Strongest strings without a gap: ${sum.strings.map(s => `${s.hits} hits, ${s.dmg.toFixed(0)}% by ${nameOf(s.by)} (seed ${s.seed}, tick ${s.tick})`).join(' · ')}.`);
  add('## Stages', '', table(['', 'Matches', 'Length', 'Time-outs', 'Stocks lost', 'Self-destructs'], STAGE_IDS.filter(id => sum.stages[id]).map(id => {
    const s = sum.stages[id];
    return [getStage(id).name, s.n, clock(s.clock / s.n), s.timeouts, s.falls, `${s.own} (${share(s.own, s.falls, 1)})`];
  })));

  add('## Damage by source', '', bySource(sum));
  add('## Weapons in each hand', '', weaponTable(sum, ids));
  add('## Moves', '', 'Share of all attacks of this fighter, how often they connect, share of the damage, knock-outs.');
  for (const id of ids) add(`### ${nameOf(id)}`, '', moveTable(sum, id));
  add('## Self-destructs one by one', '', sum.ownList.length ? sum.ownList.map(f => `- ${nameOf(f.charId)} at ${f.damage.toFixed(0)}%, ${f.after < 0 ? 'not hit in this stock' : `${(f.after / 60).toFixed(1)} s after the last hit`}${f.rules ? '' : ', credited to the opponent by the rules'} (match ${f.index}, seed ${sum.first + f.index})`).join('\n') : 'None.');
  add('## Faults', '', sum.odd.length ? sum.odd.map(o => `- ${o.odd[0]}: match ${o.index}, seed ${o.seed}, ${o.stageId}, ${o.chars.join(' against ')}, tick ${o.odd[1]}, fighter ${o.odd[2]}: ${o.odd[3]}`).join('\n') : 'None.');
  add('## Definitions', '',
    '- **Self-destruct**: a stock lost by the fighter\'s own mistake. Either no opponent hit the fighter in the last 8 s (what the rules call a self-destruct), or the fighter had already stood on solid ground, free to act, since the last hit.',
    '- **Stuck**: no damage and no lost stock for 45 s, or a fighter who cannot act for more than 10 s, or a match that does not end.',
    '- **Out of bounds**: a fighter beyond a blast line without being knocked out, or more than 2 wu inside a solid block; an item or arrow more than 600 wu beyond the blast lines.');
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

const KIND = { throw: 'Thrown weapons', gadget: 'Gadgets' };
function bySource(sum) {
  const kinds = {}, total = sumOf(sum.moves, m => m.dmg), kos = sumOf(sum.moves, m => m.kos);
  for (const m of sum.moves) {
    const move = getMove(m.key), kind = move ? (move.slot.endsWith('sig') ? (move.weapon === 'unarmed' ? 'Unarmed heavies' : 'Signatures') : move.weapon === 'unarmed' ? 'Unarmed lights and airs' : move.slot === 'recovery' || move.slot === 'gpound' ? 'Recoveries and ground pounds' : 'Weapon lights and airs') : KIND[m.key.split('.')[0]] ?? 'Other';
    const k = kinds[kind] ??= { dmg: 0, kos: 0 };
    k.dmg += m.dmg; k.kos += m.kos;
  }
  return table(['', 'Damage', 'Knock-outs'], Object.entries(kinds).sort((a, b) => b[1].dmg - a[1].dmg).map(([name, k]) => [name, share(k.dmg, total), share(k.kos, kos)]));
}

function weaponTable(sum, ids) {
  const rows = [];
  for (const id of ids) {
    const mine = Object.entries(sum.weapons).filter(([k]) => k.startsWith(`${id}.`)), total = sumOf(mine, ([, w]) => w.ticks), dealt = sumOf(mine, ([, w]) => w.dealt);
    for (const [key, w] of mine.filter(([, v]) => v.ticks > 0).sort((a, b) => b[1].ticks - a[1].ticks)) {
      rows.push([`${nameOf(id)}, ${key.split('.')[1]}`, share(w.ticks, total), share(w.dealt, dealt), (w.dealt / (w.ticks / 3600)).toFixed(0), w.kos]);
    }
  }
  return table(['', 'Time held', 'Share of damage', 'Damage per minute held', 'Knock-outs'], rows);
}

function moveTable(sum, id) {
  const mine = sum.moves.filter(m => m.charId === id).sort((a, b) => b.used - a.used || b.dmg - a.dmg), used = sumOf(mine, m => m.used), dmg = sumOf(mine, m => m.dmg);
  return table(['Move', 'Used', 'Share', 'Connects', 'Damage', 'Knock-outs'], mine.map(m => [moveName(m.key, id), m.used, share(m.used, used, 1), share(m.hit, m.used), share(m.dmg, dmg, 1), m.kos]));
}
