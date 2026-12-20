// One match: the order of a tick, the phases, stocks and the result. Everything else happens in the modules it calls.
//
//   const m = new Match(config);      then, 60 times per second:      m.step(inputs)      inputs[i] = InputFrame bits of fighter i
//
// The same config and the same inputs give the same state, tick for tick: no clock, no Math.random, and every tick ends with all positions
// and velocities on the 1/1024 wu grid. `m.hash()` proves it.
//
// All fields are read-only outside src/sim. On top of the contract in PLAN section 4:
//   clock              ticks of PLAY so far. It stops when the match is decided, so a HUD can go on showing it
//   result             null, then { winners, team, reason, places }. places[id] is the final rank, 1 for the winners; allies share theirs
//   fighter.buf.dash   buffered dash request, from the Dash button or a double-tap
//   drops              item timers, written by items.js

import { T } from '../data/tuning.js';
import { IN_MASK, PHASE, ST } from './constants.js';
import { EV } from './events.js';
import { clamp, q } from './fixed.js';
import { Rng } from './rng.js';
import { createFighter, matchConfig } from './state.js';
import { hashMatch } from './hash.js';
import { createStage, stepStage } from './stagesim.js';
import { enterPlatform, latchInput, refreshAirOptions, setState, tickTimers, updateFighter } from './fighter.js';
import { groundUnder, holdFrozen, moveFighter, separateFighters } from './physics.js';
import { cancelMove, resolveHits, updateHitstun, updateMove } from './combat.js';
import { updateProjectiles } from './projectiles.js';
import { dropHeld, updateItems } from './items.js';

export class Match {
  /** @param {Partial<import('./state.js').MatchConfig>} config  Missing fields get the defaults of matchConfig() */
  constructor(config) {
    this.config = matchConfig(config);
    this.rng = new Rng(this.config.seed);
    this.tick = 0;
    this.phase = this.config.countdown ? PHASE.COUNTDOWN : PHASE.PLAY;
    this.phaseT = 0; // ticks since the phase began, 0 on its first tick
    this.clock = 0;
    this.stage = createStage(this.config.stageId);
    this.wind = 0;
    this.items = [];
    this.projectiles = [];
    this.events = [];
    this.result = null;
    this.lastUid = 0;
    this.outAt = this.config.slots.map(() => 0); // tick on which a fighter lost the last stock, 0 = still in
    this.emit = this.emit.bind(this); // stage scripts receive it as a plain function
    this.fighters = this.config.slots.map((slot, id) => this.enterFighter(slot, id));
  }

  /** Advance one tick. `inputs` may be missing while the phase ignores it. */
  step(inputs = []) {
    const { fighters } = this;
    this.events.length = 0;
    this.tick++;
    remember(fighters); remember(this.items); remember(this.projectiles);

    this.stepPhase();
    stepStage(this);
    const listening = this.phase === PHASE.PLAY;
    for (const f of fighters) latchInput(f, listening ? inputs[f.id] & IN_MASK : 0);
    separateFighters(this);
    for (const f of fighters) stepFighter(this, f);
    updateProjectiles(this);
    updateItems(this);
    resolveHits(this);
    this.stepStocks();

    snap(fighters); snap(this.items); snap(this.projectiles);
  }

  /** Append an event. The payload's fields are listed in events.js. */
  emit(type, payload) { this.events.push({ type, ...payload }); }

  nextUid() { return ++this.lastUid; }

  /** 32-bit hash of everything that can influence a later tick. */
  hash() { return hashMatch(this); }

  // ---------------------------------------------------------------------------------------------------------------- phases

  stepPhase() {
    const { countdown, finish } = T.match, beat = Math.round(countdown / 3);
    if (this.tick === 1) this.emit(EV.MATCH_START, {}); else this.phaseT++;

    if (this.phase === PHASE.COUNTDOWN) {
      if (this.phaseT >= countdown) {
        this.enterPhase(PHASE.PLAY);
        for (const f of this.fighters) if (f.state === ST.INTRO) setState(f, ST.IDLE);
        this.emit(EV.COUNTDOWN, { n: 0 });
      } else if (this.phaseT % beat === 0) this.emit(EV.COUNTDOWN, { n: 3 - this.phaseT / beat });
    } else if (this.phase === PHASE.FINISH && this.phaseT >= finish) this.enterPhase(PHASE.OVER);

    if (this.phase === PHASE.PLAY) this.clock++;
  }

  enterPhase(phase) { this.phase = phase; this.phaseT = 0; }

  // ---------------------------------------------------------------------------------------------------------------- stocks

  /** Step 8: who left the arena, who comes back, and is it over? */
  stepStocks() {
    const { l, r, t, b } = this.stage.data.blast, { timeLimit } = this.config;
    let falls = null;
    for (const f of this.fighters) {
      if (f.state === ST.KO) {
        if (!f.out && --f.koT <= 0) this.respawn(f);
      } else if (f.x < l || f.x > r || f.y < t || f.y > b) {
        // Once the match is decided nobody can lose anything: a winner who tumbles off is simply brought back.
        if (this.result) this.respawn(f); else (falls ??= []).push(this.knockOut(f));
      }
    }
    if (falls) this.reportFalls(falls);
    if (this.phase === PHASE.PLAY && timeLimit > 0 && this.clock >= timeLimit) this.finish('time');
  }

  /** All stocks of the tick are counted by now, so every event can tell whether the match is decided, even when two fall at once. */
  reportFalls(falls) {
    const decided = this.sidesLeft() < Math.min(2, this.teams().length);
    for (const { id, by, x, y, side, damage, selfDestruct } of falls) {
      this.emit(EV.KO, { id, by, x, y, side, damage, selfDestruct, last: decided });
      this.emit(EV.STOCK_LOST, { id, by, stocksLeft: this.fighters[id].stocks, damage, selfDestruct });
    }
    if (decided) this.finish('stocks');
  }

  /** Take a stock and put the fighter out of the game until the respawn. Returns what the events have to say about it. */
  knockOut(f) {
    const { l, r, t, b } = this.stage.data.blast, hitter = this.fighters[f.lastHitBy];
    const credited = hitter !== undefined && hitter.team !== f.team && this.tick - f.lastHitT < T.match.creditTicks;
    const fall = {
      id: f.id, by: credited ? hitter.id : -1, selfDestruct: !credited, damage: f.damage,
      x: clamp(f.x, l, r), y: clamp(f.y, t, b), side: f.y > b ? 'b' : f.y < t ? 't' : f.x < l ? 'l' : 'r',
    };

    dropHeld(this, f);
    this.clearCombat(f);
    f.x = fall.x; f.y = fall.y; f.vx = f.vy = 0;
    f.grounded = false; f.ground = -1; f.wall = 0;
    setState(f, ST.KO);
    f.koT = T.match.koDelay;
    f.stats.falls++;
    f.stats.koDamages.push(f.damage);
    if (credited) hitter.stats.kos++; else f.stats.selfDestructs++;
    if (this.config.stocks > 0 && --f.stocks <= 0) { f.out = true; this.outAt[f.id] = this.tick; }
    return fall;
  }

  /** Bring a fighter back on the personal platform, fresh and untouchable for a moment. */
  respawn(f) {
    this.clearCombat(f);
    refreshAirOptions(f);
    f.damage = f.dodgeCd = f.chaseT = 0;
    enterPlatform(f, this.stage.data.respawns[f.id]);
    f.invuln = T.match.respawnInvuln;
    this.emit(EV.RESPAWN, { id: f.id, x: f.x, y: f.y });
  }

  /** End everything combat had going on with this fighter. */
  clearCombat(f) {
    cancelMove(f);
    f.hitstop = f.hitstun = f.hitstunMax = f.launchKb = f.launchAngle = f.diUsed = 0;
    f.lastHitBy = -1;
    Object.assign(f.combo, { hits: 0, dmg: 0, by: -1, gap: 0, free: 0, true: true, air: false });
  }

  // ---------------------------------------------------------------------------------------------------------------- result

  teams() { return [...new Set(this.fighters.map(f => f.team))]; }
  sidesLeft() { return new Set(this.fighters.filter(f => !f.out).map(f => f.team)).size; }

  finish(reason) {
    const sides = this.teams().map(team => this.standing(team)).sort(bySuccess);
    const { team } = sides[0], winners = this.fighters.filter(f => f.team === team).map(f => f.id);
    const places = this.fighters.map(f => 1 + sides.findIndex(side => side.team === f.team));
    this.result = { winners, team, reason, places };
    this.enterPhase(PHASE.FINISH);
    this.emit(EV.MATCH_END, { winners, team, reason });
  }

  /** What a side has to show for itself when the match ends. */
  standing(team) {
    const members = this.fighters.filter(f => f.team === team), fell = Math.max(...members.map(f => this.outAt[f.id]));
    const side = { team, id: members[0].id, stocks: 0, fell: 0, damage: 0 };
    for (const f of members) {
      side.stocks += this.config.stocks > 0 ? f.stocks : -f.stats.falls; // with infinite stocks, falls are what counts
      if (f.state !== ST.KO) side.damage += f.damage; // whoever waits for the respawn will come back at zero
    }
    if (members.every(f => f.out)) {
      side.fell = fell;
      for (const f of members) if (this.outAt[f.id] === fell) side.damage += f.damage;
    }
    return side;
  }

  // ----------------------------------------------------------------------------------------------------------------- setup

  enterFighter(slot, id) {
    const f = createFighter(id, slot), at = this.stage.data.spawns[startingMark(this.config.slots, id)];
    f.x = f.px = at.x; f.y = f.py = at.y; f.face = at.face;
    f.ground = groundUnder(this, at.x, at.y);
    f.grounded = f.ground >= 0;
    f.stocks = this.config.stocks;
    f.buf.dash = 0;
    if (this.config.countdown) setState(f, ST.INTRO);
    return f;
  }
}

/** Best side first: stocks, then who lasted longer, then less damage, then the lowest id, so that there is always one winner. */
const bySuccess = (a, b) => b.stocks - a.stocks || b.fell - a.fell || a.damage - b.damage || a.id - b.id;

/** Which of the stage's four marks a slot starts on. Marks alternate between left and right, so allies take every other one. */
function startingMark(slots, id) {
  const teams = [...new Set(slots.map(s => s.team))];
  if (teams.length !== 2 || slots.length === 2) return id;
  const alliesBefore = slots.slice(0, id).filter(s => s.team === slots[id].team).length;
  return Math.min(teams.indexOf(slots[id].team) + 2 * alliesBefore, 3); // three against one: the third ally takes the mark that is left
}

/** Step 5 for one fighter. Hitstop freezes everything about a fighter except the buttons. */
function stepFighter(m, f) {
  if (f.hitstop > 0) { f.hitstop--; holdFrozen(m, f); return; }
  tickTimers(f);
  updateFighter(m, f);
  updateMove(m, f);
  updateHitstun(m, f);
  moveFighter(m, f);
}

function remember(bodies) { for (const b of bodies) { b.px = b.x; b.py = b.y; } }
function snap(bodies) { for (const b of bodies) { b.x = q(b.x); b.y = q(b.y); b.vx = q(b.vx); b.vy = q(b.vy); } }
