// What a bot may be up to while it is not attacking, defending or coming home. Every intent tells how much it appeals right now, in points
// that compare with expected damage, and what to do about it on each tick. The bot weighs them every few ticks and sticks with its choice
// for a moment, so it neither dithers nor runs on rails.
//
//   score(bot, target)   appeal; 0 or less: out of the question
//   begin(bot, memo)     once, when it is chosen. `memo` is an empty object that belongs to it
//   run(bot, memo)       every tick while it lasts. Sets the stick, may press
import { IN } from '../sim/constants.js';
import { clamp, sign } from '../sim/fixed.js';
import { T } from '../data/tuning.js';
import { arsenalOf } from './arsenal.js';
import { Body, DO, step, travel } from './body.js';
import { aimThrow, inReach, itemValue, trouble } from './gear.js';
import { reaches } from './routes.js';

const there = t => t !== null && t.there;
const scout = new Body();

/** Is somebody off the stage, with nothing below? */
const isOut = (bot, o) => !o.now.grounded && !o.now.pinned && bot.world.below(1, o.now.x, o.now.y) < 0;

// ------------------------------------------------------------------------------------------------------- away from trouble

const leave = {
  name: 'leave',
  score(bot) {
    const { me, world: w, senses, hostile } = bot;
    if (!me.grounded) return 0;
    if (!w.stands(80, me.ground)) return 40;
    if (trouble(senses, hostile, me.x, me.y, 6) > 0) return 30;
    const wind = w.windAt(45);
    return Math.abs(wind) > 0.05 && w.room(me, sign(wind)) < 220 ? 5 : 0;
  },
  begin(bot, memo) {
    const { me, world: w, senses, hostile, target } = bot, wind = w.windAt(45);
    let best = -Infinity;
    const offer = (x, y, extra) => {
      const value = extra - Math.abs(x - me.x) / 100 - trouble(senses, hostile, x, y, 30) * 20 - (there(target) ? Math.abs(x - target.now.x) / 900 : 0);
      if (value > best) { best = value; memo.x = x; memo.y = y; }
    };
    for (let i = 0; i < w.n; i++) {
      if (!w.stands(100, i)) continue;
      const x0 = w.left(30, i) + 60, x1 = w.right(30, i) - 60, y = w.top(30, i);
      if (x1 < x0) continue;
      for (const x of [clamp(me.x, x0, x1), clamp(me.x - 230, x0, x1), clamp(me.x + 230, x0, x1)]) offer(x, y, (i === me.ground ? 1 : 0) - sign(wind) * sign(x - me.x) * 2);
    }
    memo.x ??= me.x; memo.y ??= me.y;
  },
  run(bot, memo) { if (travelTo(bot, memo.x, memo.y) === 'there') bot.intent = null; },
};

/** goTo(), and across gaps if that is safe. */
function travelTo(bot, x, y) {
  const { legs, me, world: w, arsenal } = bot, how = legs.goTo(x, y);
  if (how !== 'gap' || !me.grounded || me.busy > 0) return how;
  const goal = w.below(1, x, y - 30), dir = sign(x - me.x);
  if (goal < 0 || !w.stands(90, goal)) return how;
  if (w.room(me, dir) > 30) { bot.pad.stick(dir); return 'going'; } // up to the very edge first
  if (bot.tick < bot.leapAt) return how;                          // it was too far a moment ago
  bot.leapAt = bot.tick + 8;
  scout.copy(me);
  step(scout, w, 1, dir, DO.JUMP);
  travel(scout, w, 2, T.jump.squat + 1, dir);
  if (!reaches(scout, w, arsenal.recovery, goal, 1)) { bot.pad.stick(0); return how; }
  bot.goal = goal;
  bot.pad.stick(dir);
  legs.jump();
  return 'going';
}

/** With a bomb on its back a bot runs at the others: either they get their share of the blast, or they run. */
const share = {
  name: 'share',
  score: (bot, target) => (bot.fuse < 100 && there(target) ? 6 * bot.skill.gadgets : 0),
  run(bot) {
    const { target, me, legs, pad } = bot;
    if (bot.fuse === Infinity || !there(target)) { bot.intent = null; return; }
    if (Math.abs(target.now.x - me.x) > 45) travelTo(bot, target.now.x, target.now.y); else if (me.grounded) pad.stick(0); else legs.goTo(me.x, me.y);
  },
};

// ---------------------------------------------------------------------------------------------------------- things to pick up

/** Platform to stand on to get at an item, or -1. Things may hang over the edge of theirs. */
const shelf = (w, it) => (it.ground >= 0 ? it.ground : w.below(1, it.x, it.y - 10));

/** How much the best weapon or gadget around appeals, 0 for nothing. Leaves it in `bot.wants`. */
export function wanted(bot, kind) {
  const { senses, me, f, skill, world: w } = bot;
  let best = null, value = 0;
  for (const it of senses.items) {
    if (it.kind !== kind || it.uid === bot.spurned) continue;
    const floor = shelf(w, it);
    if (floor < 0 || !w.stands(60, floor)) continue;
    let v = itemValue(it, f, kind === 'gadget' ? skill.gadgets : skill.arms);
    if (v <= 0) continue;
    const d = Math.abs(it.x - me.x) + Math.abs(w.top(1, floor) - me.y) * 0.7;
    v -= d / 190 + trouble(senses, bot.hostile, it.x, w.top(1, floor), 30) * 6;
    for (const o of senses.others) if (o.there && bot.hostile(o.seen.team) && Math.abs(o.now.x - it.x) < Math.min(d, 160) && o.now.busy < 10) v -= 1.6;
    if (v > value) { value = v; best = it; }
  }
  bot.wants = best;
  return best ? value : 0;
}

const collect = kind => ({
  name: kind === 'weapon' ? 'arm' : 'loot',
  score: bot => (bot.me.busy > 4 ? 0 : wanted(bot, kind)),
  begin(bot, memo) { wanted(bot, kind); memo.uid = bot.wants?.uid; memo.until = bot.tick + 240; memo.tryAt = 0; },
  run(bot, memo) {
    const { me, senses, world: w, pad, tick } = bot, it = senses.items.find(i => i.uid === memo.uid);
    if (tick > memo.until) bot.spurned = memo.uid;                   // it has had its chance
    if (!it || tick > memo.until) { bot.intent = null; return; }
    const floor = shelf(w, it), y = floor < 0 ? me.y : w.top(1, floor);
    if (inReach(me, it) && me.busy <= 2) {
      pad.stick(0);
      if (tick >= memo.tryAt) { pad.press(IN.PICKUP); memo.tryAt = tick + 16; bot.grabbing = it.uid; }
      return;
    }
    const x = floor < 0 ? it.x : clamp(it.x, w.left(1, floor) + 12, w.right(1, floor) - 12);
    if (travelTo(bot, x, y) === 'gap') bot.intent = null;
  },
});

// --------------------------------------------------------------------------------------------------------- things to throw

const aim = { dx: 0, dy: 0, p: 0, at: 0 };

const hurl = {
  name: 'hurl',
  score(bot, target) {
    const { f, me, skill, rng, planner, world: w, senses } = bot, gadget = f.gadget, armed = f.weapon !== 'unarmed';
    if (me.busy > 2 || !there(target) || (!gadget && !armed) || !rng.chance(skill.gadgets)) return 0;
    if (senses.items.some(it => it.state !== 'stuck' && it.state !== 'armed' && Math.abs(it.x - me.x) < 75 && Math.abs(it.y - me.y + 50) < 110)) return 0; // the press would pick that up instead
    const out = isOut(bot, target), gap = target.now.x - me.x;
    if (gadget === 'mine') { // planted between the two, or where somebody has to come back, as long as nobody is close enough to interfere
      aim.dx = sign(gap); aim.dy = 0;
      return out ? 3.4 * skill.gadgets : Math.abs(gap) > 240 && Math.abs(gap) < 700 ? 2.6 * skill.gadgets : 0;
    }
    planner.look.imagine(target, me, w, skill);
    aimThrow(aim, planner.look, me, gadget || f.weapon, w);
    if (gadget) return aim.p > 0.3 ? aim.p * 9 + 1 : 0;
    if (arsenalOf(f.charId, f.weapon).worth <= 0) return aim.p * 6 + 3;                            // useless in the hand
    // Bare hands are a high price: only with the next weapon at hand, or to finish somebody who is off the stage
    const spare = senses.items.some(it => it.kind === 'weapon' && it.uid !== bot.spurned && it.state === 'ground' && Math.abs(it.x - me.x) < Math.min(170, Math.abs(it.x - target.now.x)) && Math.abs(it.y - me.y) < 120);
    if (aim.p <= 0.55 || !(spare || (out && target.seen.damage > 90))) return 0;
    return aim.p * (out ? 11 : 8) - (spare ? 0.5 : 3.5);
  },
  begin(_bot, memo) { memo.dx = aim.dx; memo.dy = aim.dy; },          // score() has just taken aim
  run(bot, memo) {
    if (memo.done) { if (bot.me.busy === 0 && bot.tick > memo.done + 6) bot.intent = null; return; }
    bot.pad.press(IN.PICKUP, 0, memo.dx, memo.dy);
    memo.done = bot.tick;
  },
};

// ------------------------------------------------------------------------------------------------------------ the dance

/** Going around obstacles to where the target is: another island, a platform, down from one. */
const cross = {
  name: 'cross',
  score(bot, target) {
    const { me, world: w } = bot;
    if (!there(target) || !me.grounded || target.now.pinned || isOut(bot, target)) return 0;
    const t = target.now, floor = t.grounded ? t.ground : w.below(1, t.x, t.y), dy = (floor < 0 ? me.y : w.top(1, floor)) - me.y;
    const gap = Math.abs(dy) < 30 && w.room(me, sign(t.x - me.x)) < Math.abs(t.x - me.x) - 40;
    if (!gap && Math.abs(dy) < 60) return 0;
    return 1.6 + bot.urge * 2.4;
  },
  begin(bot, memo) { memo.until = bot.tick + 120; },
  run(bot, memo) {
    const { target } = bot;
    if (!there(target) || bot.tick > memo.until || isOut(bot, target)) { bot.intent = null; return; }
    const how = travelTo(bot, target.now.x, target.now.y);
    if (how === 'there' || (how === 'gap' && bot.urge < 0.5)) bot.intent = null;
  },
};

/** Wait at the edge for somebody who has to come back. */
const guardEdge = {
  name: 'guard',
  score: (bot, target) => (there(target) && bot.me.grounded && isOut(bot, target) ? 3.2 * (bot.skill.hunts > 0 ? 1 : 0.4) : 0),
  begin(bot, memo) { memo.off = bot.rng.range(40, 130); memo.shift = bot.tick + bot.rng.between(20, 50); },
  run(bot, memo) {
    const { me, target, world: w, legs, rng, tick, pad } = bot;
    if (!there(target) || !isOut(bot, target)) { bot.intent = null; return; }
    if (tick > memo.shift) { memo.off = rng.range(40, 150); memo.shift = tick + rng.between(26, 70); memo.ready = false; }
    const side = sign(target.now.x - me.x) || 1, edge = me.x + side * w.room(me, side), way = edge - side * memo.off - me.x;
    if (!memo.ready && Math.abs(way) > 14 + Math.abs(me.vx) * 2) { legs.walk(sign(way)); return; }
    if (!memo.ready) { memo.ready = true; memo.turned = tick; memo.wound = rng.chance(bot.skill.charges * 0.6); }
    if (memo.wound && bot.windUp(side)) { bot.intent = null; return; }
    pad.stick(me.face !== side && tick - memo.turned < 3 ? side : 0); // a short tap to face whoever is coming
  },
};

/** Footsies: keep the distance at which the own attacks reach and the others' do not, and never stand still for long. */
const space = {
  name: 'space',
  score: (bot, target) => (there(target) ? 2 : 0),
  begin(bot, memo) { memo.until = 0; },
  run(bot, memo) {
    const { me, target, pad, legs, world: w, rng } = bot;
    if (!there(target)) { bot.intent = null; return; }
    if (!me.grounded) { glideDown(bot, memo); return; }
    if (bot.tick >= memo.until || memo.dir === undefined) nextStep(bot, memo);
    if (memo.jump) { memo.jump = false; legs.jump(memo.full); }
    if (!legs.walk(memo.dir, 46) && memo.dir !== 0) { memo.until = bot.tick + rng.between(4, 14); memo.dir = 0; }
    if (memo.dir === 0) pad.stick(0);
  },
};

/** What a step may come with. BAIT: in, to provoke a swing, and out again. */
const WALK = 0, JUMP = 1, HOP = 2, DASH = 3, BAIT = 4;

/** Just back from the dead: it cannot be hurt, the bot can. */
const guarded = b => b.pinned || b.invuln > 20;

/** The next step of the dance. The weights only matter relative to each other. */
function nextStep(bot, memo) {
  const { me, target, rng, temper, legs, world: w, urge, skill, f } = bot, side = sign(target.now.x - me.x) || me.face, gap = Math.abs(target.now.x - me.x);
  const mine = bot.arsenal.reach, theirs = arsenalOf(target.seen.charId, target.seen.weapon).reach;
  const hurt = clamp(f.damage / 150, 0, 1), home = (Math.max(mine, theirs) + 70 + hurt * 30) * temper.roam * (1 - 0.45 * urge), far = gap - home - (guarded(target.now) ? 170 : 0);
  const behind = w.room(me, -side), options = memo.options ??= [];
  options.length = 0;
  const add = (weight, dir, ticks, extra = WALK) => { if (weight > 0) options.push({ weight, dir, ticks, extra }); };
  const cornered = behind < 170 ? 0.25 : 1, bounce = temper.bounce, crowd = partnerSide(bot);
  if (memo.baiting) { // the second half of a bait: out again, and see whether the other has swung at thin air
    memo.baiting = false;
    memo.dir = -side; memo.until = bot.tick + 12;
    if (behind > 190) legs.dash(-side);
    return;
  }
  if (crowd !== 0) { add(4, crowd, 14); add(1, crowd, 20, JUMP); }  // do not stand inside the partner
  if (far > 120) {
    add(3, side, 22); add(1.4, side, 34); add(0.8 * bounce, side, 26, JUMP);
    if (gap > 300) add(1.8, side, 24, DASH);
    add(0.5, 0, 10);
  } else if (far > -35) {
    add(1.1 * temper.drive + urge, side, 8); add(1.0 * temper.caution * cornered, -side, 9); add(0.9, 0, 11); add(0.45 * bounce, 0, 12, HOP);
    add(0.4 * bounce, side, 18, JUMP); add(0.35 * bounce * cornered, -side, 18, JUMP); add(0.35 * skill.hunts * cornered, -side, 12, DASH);
    add((skill.hunts + 0.3) * cornered, side, 9, BAIT);
  } else {
    add(1.5 * temper.caution * cornered, -side, 16); add(0.9 * cornered, -side, 14, DASH); add(0.7 * bounce * cornered, -side, 22, JUMP); add(0.5, 0, 7);
    add(behind < 170 ? 1.6 : 0.2, side, 30, JUMP); // out of the corner, over the head of the other
  }
  let r = rng.next() * options.reduce((sum, o) => sum + o.weight, 0), pick = options[0];
  for (const o of options) { pick = o; if ((r -= o.weight) <= 0) break; }
  memo.dir = pick.dir; memo.until = bot.tick + Math.round(pick.ticks * rng.range(0.6, 1.4));
  memo.jump = pick.extra === JUMP || pick.extra === HOP; memo.full = pick.extra === JUMP || rng.chance(0.4);
  memo.baiting = pick.extra === BAIT;
  if (pick.extra === DASH) legs.dash(pick.dir);
}

/** The side on which there is more room, if the bot stands inside its partner, else 0. */
function partnerSide(bot) {
  const { me, senses, world: w } = bot;
  for (const o of senses.others) {
    if (!o.there || bot.hostile(o.seen.team) || Math.abs(o.now.x - me.x) > 55 || Math.abs(o.now.y - me.y) > 60) continue;
    const away = sign(me.x - o.now.x) || (o.id > bot.slot ? -1 : 1);
    return w.room(me, away) > 120 ? away : -away;
  }
  return 0;
}

/** In the air with nothing special to do: choose where to come down. */
function glideDown(bot, memo) {
  const { me, rng, pad, world: w, tick } = bot;
  if (tick >= (memo.airUntil ?? 0)) {
    memo.airUntil = tick + rng.between(6, 14);
    let best = -Infinity;
    for (const dir of [-1, 0, 1]) {
      scout.copy(me);
      let k = 1;
      while (!scout.grounded && k < 50) { travel(scout, w, k, 5, dir); k += 5; }
      const value = bot.place(scout, k) + rng.next() * (1 + bot.skill.noise * 0.3) + (dir !== 0 && dir === sign(bot.target.now.x - me.x) ? bot.urge : 0);
      if (value > best) { best = value; memo.airDir = dir; }
    }
    memo.drop = me.vy > -2 && me.y < -60 && rng.chance(0.25);
  }
  pad.stick(bot.homeward(memo.airDir));
  if (memo.drop) { memo.drop = false; bot.legs.dive(); }
}

// ------------------------------------------------------------------------------------------------------- nothing in particular

/** Easy bots do this a lot, the others when nobody is around. */
const stroll = {
  name: 'stroll',
  score: (bot, target) => (there(target) ? (bot.rng.chance(bot.skill.idles) ? 3 : 0) : 1),
  begin(bot, memo) { memo.until = 0; },
  run(bot, memo) {
    const { me, rng, tick, pad, legs } = bot;
    if (!me.grounded) { pad.stick(bot.homeward(memo.dir ?? 0)); return; }
    if (tick >= memo.until) {
      const home = Math.abs(me.x) > 260 ? -sign(me.x) : 0;
      memo.dir = rng.chance(0.35) ? 0 : home !== 0 && rng.chance(0.6) ? home : rng.chance(0.5) ? 1 : -1;
      memo.until = tick + rng.between(16, 60);
      if (rng.chance(0.18)) legs.jump(rng.chance(0.5));
      if (rng.chance(0.3)) legs.dive();                             // down from a platform
    }
    if (!legs.walk(memo.dir, 50)) memo.dir = 0;
  },
};

/** Rarely, after a KO, when nobody is near. */
const taunt = {
  name: 'taunt',
  score(bot) {
    const { gloat, tick, me, temper, senses, hostile } = bot;
    if (gloat === 0 || tick - gloat < 14 || tick - gloat > 70 || !me.grounded || bot.taunted === gloat) return 0;
    if (senses.others.some(o => o.there && hostile(o.seen.team) && !o.now.pinned && Math.abs(o.now.x - me.x) < 520)) return 0;
    bot.taunted = gloat;
    return bot.rng.chance(0.1 + 0.35 * temper.flair) ? 20 : 0;
  },
  begin(bot, memo) { memo.until = bot.tick + bot.rng.between(50, 110); bot.pad.press(IN.TAUNT); },
  run(bot, memo) { bot.pad.stick(0); if (bot.tick > memo.until) bot.intent = null; },
};

export const INTENTS = [leave, share, collect('weapon'), collect('gadget'), hurl, cross, guardEdge, space, stroll, taunt];
