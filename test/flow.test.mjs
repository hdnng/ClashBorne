// The way into a match and out of it, as far as it is plain logic: who sits where, what the config says, what the results praise, and whether every
// lesson of How to Play still shows what it talks about. The screens themselves are toured in dev/flow.html?tour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, DEFAULT_RULES, Lineup, MODES, RANDOM, ROSTER, cleanRules } from '../src/ui/lineup.js';
import { CONSOLATIONS, ROWS, awards, leaders } from '../src/ui/awards.js';
import { LESSONS, lit } from '../src/ui/lessons.js';
import { Director } from '../src/ui/director.js';
import { hasGlyphs } from '../src/ui/lettering.js';
import { CHARACTERS, CHARACTER_IDS } from '../src/data/characters.js';
import { Match } from '../src/sim/match.js';
import { createBot } from '../src/ai/index.js';
import { runHeadless } from '../src/core/headless.js';
import { Rng } from '../src/sim/rng.js';
import { IN } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';

// ---- lineup --------------------------------------------------------------------------------------------------------------------

/** Player 1 settles on everything that is still open. */
function lockAll(line, random = () => 0.4) { for (let n = 0; n < 12 && !line.ready; n++) { const t = line.target(line.lead); if (t < 0) break; line.lock(t, random); } }

test('a lone player settles the own fighter first, then every opponent', () => {
  const line = new Lineup('ffa');
  line.seat(0, 'kb1');
  const order = [];
  while (!line.ready) { const t = line.target(0); order.push(t); line.lock(t); }
  assert.deepEqual(order, [0, 1, 2, 3]);
  assert.equal(line.back(0), 3, 'back opens the last one again');
  assert.equal(line.target(0), 3);
  for (const want of [2, 1, 0]) assert.equal(line.back(0), want);
  assert.equal(line.back(0), -1, 'and then there is nothing left to take back');
});

test('devices join the first place without a player, and give it back', () => {
  const line = new Lineup('ffa');
  line.seat(0, 'kb1');
  assert.equal(line.join('kb1'), -1, 'nobody sits twice');
  assert.deepEqual(['kb2', 'pad0', 'pad1', 'pad2'].map(d => line.join(d)), [1, 2, 3, -1]);
  assert.equal(line.target(2), 2);
  line.lock(2);
  assert.equal(line.target(2), -1, 'only the first player looks after the computer');
  line.leave(2);
  assert.equal(line.slots[2].kind, 'bot');
  assert.equal(line.slots[2].locked, false);
  assert.equal(new Lineup('1v1').join('pad3'), 0);
});

test('two players may pick at the same time, and all have to be ready', () => {
  const line = new Lineup('1v1');
  line.seat(0, 'kb1'); line.join('pad0');
  line.lock(1);
  assert.equal(line.ready, false);
  line.lock(0);
  assert.equal(line.ready, true);
  assert.equal(line.back(1), 1);
  assert.equal(line.ready, false);
});

test('the same fighter never appears twice in the same colours', () => {
  const rng = new Rng(4);
  for (let round = 0; round < 300; round++) {
    const line = new Lineup(['1v1', 'ffa', '2v2'][round % 3]), n = line.slots.length;
    line.seat(0, 'kb1'); line.join('kb2');
    for (let i = 0; i < 40; i++) {
      const s = rng.int(n);
      [() => line.steer(s, rng.chance(0.5) ? 1 : -1), () => line.recolor(s, rng.chance(0.5) ? 1 : -1), () => line.tune(s, 1), () => line.lock(s, () => rng.next()), () => line.back(0), () => line.swapTeam(s), () => line.choose(s, 'sorrel'), () => line.setColor(s, rng.int(COLORS))][rng.int(8)]();
      const worn = line.slots.filter(o => o.kind !== 'none' && o.pick !== RANDOM).map(o => `${o.pick}${o.color}`);
      assert.equal(new Set(worn).size, worn.length, worn.join(' '));
      assert.ok(line.fighters >= 2);
      const gap = line.slots.findIndex(o => o.kind === 'none' && o.locked);
      assert.ok(gap < 0 || line.slots.slice(gap).every(o => o.kind === 'none'), 'settled empty places stand last');
      if (line.info.teams) assert.equal(line.slots.filter(o => o.team === 0).length, 2, 'teams stay even');
    }
    lockAll(line, () => rng.next());
  }
});

test('places may be emptied in a free-for-all only, and never below two fighters', () => {
  const duel = new Lineup('1v1');
  for (let i = 0; i < 4; i++) { duel.tune(1, 1); assert.equal(duel.slots[1].kind, 'bot'); }
  const line = new Lineup('ffa');
  line.seat(0, 'kb1');
  for (const i of [1, 2, 3]) { const s = line.slots[i]; for (let n = 0; n < 5 && s.kind !== 'none'; n++) line.tune(i, -1); }
  assert.equal(line.fighters, 2, 'the last opponent stays');
  lockAll(line);
  assert.ok(line.ready);
  const slots = line.toSlots();
  assert.equal(slots.length, 2);
  assert.deepEqual(slots.map(s => s.team), [0, 1], 'numbers without gaps');
});

test('the wild card becomes a real fighter that is still free', () => {
  for (let i = 0; i < 20; i++) {
    const line = new Lineup('ffa'), rng = new Rng(i);
    line.seat(0, 'kb1');
    for (const s of line.slots) s.pick = RANDOM;
    lockAll(line, () => rng.next());
    assert.ok(line.ready);
    for (const s of line.toSlots()) assert.ok(CHARACTER_IDS.includes(s.charId));
  }
});

test('changing sides swaps with a computer player first', () => {
  const line = new Lineup('2v2');
  line.seat(0, 'kb1'); line.join('kb2');
  assert.notEqual(line.slots[0].team, line.slots[1].team);
  line.swapTeam(1);
  assert.equal(line.slots[0].team, line.slots[1].team, 'now they are partners');
  assert.deepEqual(line.order().map(i => line.slots[i].team), [0, 0, 1, 1], 'team mates stand next to each other');
});

test('an unplugged gamepad: the place goes back, the last player falls back to the keyboard', () => {
  const line = new Lineup('1v1');
  line.seat(0, 'pad0'); line.join('kb2');
  assert.equal(line.unplug('pad0'), 0);
  assert.equal(line.lead, 1);
  const alone = new Lineup('1v1');
  alone.seat(0, 'pad1');
  alone.unplug('pad1');
  assert.equal(alone.slots[0].device, 'kb1');
  assert.equal(alone.unplug('pad3'), -1);
});

test('what comes out is a config the simulation accepts, in every mode', () => {
  for (const mode of Object.keys(MODES)) {
    const line = new Lineup(mode);
    line.seat(0, 'kb1');
    lockAll(line);
    const slots = line.toSlots(), m = new Match({ ...DEFAULT_RULES, mode, slots, seed: 3, countdown: false });
    assert.equal(slots[0].device, 'kb1');
    assert.equal(slots[1].control, mode === 'training' ? 'dummy' : 'bot');
    assert.equal('device' in slots[1], false);
    for (let i = 0; i < 120; i++) m.step(slots.map(() => 0));
    assert.equal(new Set(m.fighters.map(f => f.team)).size, mode === '2v2' ? 2 : slots.length);
  }
});

test('a lineup survives being saved, a finished match, and nonsense', () => {
  const line = new Lineup('ffa');
  line.seat(0, 'kb1');
  line.tune(3, -1); line.tune(3, -1);                                   // medium, easy, nobody
  line.slots[1].pick = 'oriane'; line.slots[2].level = 3;
  const copy = new Lineup('ffa', JSON.parse(JSON.stringify(line.save())));
  assert.deepEqual(copy.slots.map(s => s.kind), ['bot', 'bot', 'bot', 'none']);
  assert.equal(copy.slots[1].pick, 'oriane');
  assert.equal(copy.slots[2].level, 3);
  lockAll(copy);
  const again = new Lineup('ffa', copy.toSlots());
  assert.equal(again.fighters, 3, 'three fought, so one place is empty');
  for (const junk of [null, 5, 'x', [null, 7, { pick: 'nobody', color: 99, level: -1, team: 5 }], [{ charId: 'sorrel', color: 0 }, { charId: 'sorrel', color: 0 }]]) {
    for (const mode of Object.keys(MODES)) { const l = new Lineup(mode, junk); assert.ok(l.slots.every(s => ROSTER.includes(s.pick))); assert.ok(l.fighters >= 2); }
  }
});

test('rules: anything invalid becomes the default', () => {
  assert.deepEqual(cleanRules(), { ...DEFAULT_RULES });
  assert.deepEqual(cleanRules(null), { ...DEFAULT_RULES });
  assert.deepEqual(cleanRules({ mode: 'training', stocks: 9, timeLimit: -3, weapons: 'yes' }), { ...DEFAULT_RULES });
  assert.deepEqual(cleanRules({ mode: '2v2', stocks: 1, timeLimit: 0, weapons: false, gadgets: false, friendlyFire: true }), { mode: '2v2', stocks: 1, timeLimit: 0, weapons: false, gadgets: false, friendlyFire: true });
});

// ---- results ----------------------------------------------------------------------------------------------------------------------

const person = (o = {}) => ({ stats: { dealt: 0, taken: 0, kos: 0, falls: 0, selfDestructs: 0, attacks: 0, hits: 0, longestCombo: 0, bestComboDmg: 0, koDamages: [], ...o } });

test('everybody gets one award, nobody gets the same one, and it is deserved', () => {
  const slots = CHARACTER_IDS.slice(0, 4).map((charId, i) => ({ charId, team: i, control: 'bot' }));
  for (let seed = 1; seed <= 3; seed++) {
    const { match } = runHeadless({ config: { seed, mode: 'ffa', slots, stocks: 2, timeLimit: 3600 }, controllers: slots.map((_, i) => createBot({ level: 2, slot: i, seed: seed + i })) });
    const list = awards(match.fighters);
    assert.equal(list.length, 4);
    assert.equal(new Set(list).size, 4, `everybody gets something of his own: ${list}`);
    const top = match.fighters.reduce((a, b) => (b.stats.dealt > a.stats.dealt ? b : a));
    assert.equal(list[top.id], 'Most damage');
  }
  assert.deepEqual(awards([person(), person(), person(), person()]), [...CONSOLATIONS], 'a match in which nothing happened');
});

test('the table marks the best values, the fewest falls, and nothing when all are equal', () => {
  const [dealt, , falls, aim] = ROWS, list = [person({ dealt: 90.4, falls: 2, attacks: 10, hits: 4 }), person({ dealt: 120, falls: 0 }), person({ dealt: 120, falls: 2, attacks: 4, hits: 3 })];
  assert.deepEqual(leaders(dealt, list), [1, 2]);
  assert.deepEqual(leaders(falls, list), [1]);
  assert.deepEqual(leaders(aim, list), [2], 'someone who never attacked has no accuracy');
  assert.deepEqual(leaders(dealt, [person(), person()]), []);
});

// ---- how to play ----------------------------------------------------------------------------------------------------------------------

/** Run a lesson to its end and collect everything that happened. */
function run(lesson) {
  const d = new Director(lesson), events = [], bits = new Set();
  let ticks = 0;
  for (; !d.done && ticks < 2400; ticks++) { d.step(); bits.add(d.bits[0]); for (const e of d.seen) events.push({ ...e, tick: ticks }); }
  return { d, events, ticks, bits, of: (type, test = () => true) => events.filter(e => e.type === type && test(e)) };
}
const runs = LESSONS.map(run);

test('every lesson ends by itself in good time and never waits in vain', () => {
  runs.forEach(({ d, ticks }, i) => {
    assert.ok(d.done, LESSONS[i].tab);
    assert.deepEqual(d.late, [], LESSONS[i].tab);
    assert.ok(ticks > 180 && ticks < 900, `${LESSONS[i].tab}: ${ticks} ticks`);
  });
});

test('every button that a page shows is pressed by its script', () => {
  LESSONS.forEach((lesson, i) => { for (const row of lesson.keys) assert.ok([...runs[i].bits].some(b => lit(row, b)), `${lesson.tab}: ${row.label}`); });
});

test('the lessons show what they talk about', () => {
  const [move, damage, strings, sigs, dodge, items, recover, win] = runs, mine = e => e.attacker === 0;
  assert.equal(move.of(EV.JUMP, e => e.kind === 'air').length, 2, 'both air jumps');
  assert.ok(move.of(EV.DASH).length && move.of(EV.FASTFALL).length);
  const kb = damage.of(EV.HIT, mine).map(e => e.kb);
  assert.ok(kb.length === 3 && kb[1] > kb[0] * 1.5 && kb[2] > kb[1] * 1.3, `the same attack goes further each time: ${kb}`);
  assert.ok(strings.of(EV.HIT, e => mine(e) && e.combo >= 2 && e.trueCombo).length >= 2, 'two true combos');
  assert.ok(sigs.of(EV.CHARGE, e => e.stage === 'full').length === 1 && sigs.of(EV.HIT, mine).length >= 4);
  assert.ok(new Set(sigs.of(EV.ATTACK, e => e.id === 0).map(e => e.slot)).size === 3, 'all three signatures');
  assert.deepEqual([...new Set(dodge.of(EV.DODGE).map(e => e.kind))].sort(), ['chase', 'dir', 'spot']);
  assert.ok(dodge.of(EV.GRAVITY_CANCEL).length === 1 && dodge.of(EV.HIT, e => e.victim === 0).length === 0, 'nobody touches the hero');
  assert.ok(items.of(EV.PICKUP, e => e.kind === 'weapon').length >= 1 && items.of(EV.HIT, e => e.source === 'throw').length === 1 && items.of(EV.GADGET, e => e.phase === 'explode').length === 1);
  assert.ok(recover.of(EV.WALL_CLING).length && recover.of(EV.JUMP, e => e.kind === 'wall').length && recover.of(EV.KO).length === 0);
  assert.ok(recover.d.hero.grounded, 'home');
  assert.ok(win.of(EV.KO, e => e.id === 1).length === 2 && win.of(EV.RESPAWN).length === 1 && win.of(EV.MATCH_END, e => e.winners[0] === 0).length === 1);
});

test('button rows: combinations need every button, a neutral one no direction', () => {
  assert.ok(lit({ all: ['side', 'light'] }, IN.LEFT | IN.LIGHT) && !lit({ all: ['side', 'light'] }, IN.LIGHT));
  assert.ok(lit({ all: ['light'], neutral: true }, IN.LIGHT) && !lit({ all: ['light'], neutral: true }, IN.LIGHT | IN.DOWN));
  assert.ok(lit({ any: ['left', 'right'] }, IN.RIGHT) && !lit({ any: ['left', 'right'] }, IN.JUMP));
});

// ---- words --------------------------------------------------------------------------------------------------------------------------------

test('everything that is set in the custom alphabet can be set in it', () => {
  const captions = [];
  for (const lesson of LESSONS) { const d = new Director(lesson); d.say = text => { captions.push(text); d.caption = { text, t: 0 }; }; for (let i = 0; i < 2400 && !d.done; i++) d.step(); }
  const words = [...captions, ...LESSONS.map(l => l.title), ...Object.values(MODES).map(m => m.label), ...CHARACTERS.map(c => `${c.short} wins!`), 'Choose fighters', 'Choose a stage', 'Ready!', 'Rematch', 'Fighters', 'Stages', 'Versus', 'How to play', 'Competitive', 'Casual', 'Wild card', 'Fight!', 'True combo', 'Could have dodged'];
  for (const w of words) assert.ok(hasGlyphs(w.toUpperCase()), w);
});
