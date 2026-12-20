// Runs a lesson: a small scripted match on the real simulation. The script presses buttons like a player and waits for things to happen, never for
// fixed ticks of frame data, so it goes on working when moves are balanced. No drawing in here: tests run every lesson in Node.
//
//   const d = new Director(lesson);      then per simulation tick: d.step()      d.match, d.bits[0], d.caption, d.done
//
// A script is a generator. `d` is this object, every `yield` is one tick of the simulation:
//   *script(d) {
//     d.say('Jump');
//     yield* d.tap('jump');                         press and release
//     d.down('right'); yield* d.wait(20); d.up('right');
//     yield* d.until(() => d.hero.grounded);        give up after a while: a lesson must never hang
//     yield* d.hit();                               the hero's next hit
//   }
// Everything a script does to the second fighter starts with `d.foe...`: foePress, foeDown, foeUp.
import { ACTIONS } from '../input/bindings.js';
import { PHASE, ST } from '../sim/constants.js';
import { EV } from '../sim/events.js';
import { canAct, setState } from '../sim/fighter.js';
import { Match } from '../sim/match.js';
import { getMove, moveIdFor } from '../sim/moves.js';
import { groundUnder } from '../sim/physics.js';

const BIT = Object.fromEntries(ACTIONS.map(a => [a.id, a.bit]));
/** Ticks a script waits for something before it goes on without it. */
const PATIENCE = 150;
export const STAGE = 'sunspire';

/** Can this fighter do all of these moves with this weapon, and do they hit? Movesets may still be in the making. */
const knows = (charId, weapon, slots) => slots.every(slot => {
  const move = getMove(moveIdFor(charId, weapon, slot));
  return !!move && (move.projectiles.length > 0 || move.hits.some(h => h.ticks.some(shapes => shapes.length > 0)));
});

export class Director {
  /** @param {Object} lesson  see lessons.js */
  constructor(lesson) { this.lesson = lesson; this.restart(); }

  restart() {
    const { lesson } = this, { hero, foe, needs = [] } = lesson;
    const weaponOf = who => (who.weapon && knows(who.charId, who.weapon, needs) ? who.weapon : 'unarmed');
    this.match = new Match({
      seed: 7, stageId: STAGE, mode: '1v1', stocks: lesson.stocks ?? 0, timeLimit: 0, countdown: false, weapons: false, gadgets: false,
      slots: [hero, foe].map((who, i) => ({ charId: who.charId, color: who.color ?? 0, team: i, control: i ? 'dummy' : 'human', weapon: weaponOf(who) })),
    });
    if (foe.away) { this.foe.out = true; setState(this.foe, ST.KO); } // nobody sees him, nobody looks at him
    this.bits = [0, 0];
    this.pace = 1;                 // simulation ticks per display tick, for slow motion
    this.caption = { text: '', t: 0 };
    this.late = [];                // things a script waited for in vain; tests look here
    this.done = false;
    this.seen = [];                // events of the last tick
    this.news = [];                // events since the last press, so that a quick answer to it is not missed
    this.run = lesson.script(this);
  }

  get hero() { return this.match.fighters[0]; }
  get foe() { return this.match.fighters[1]; }

  /** One tick: first the script decides what is pressed, then the match runs. */
  step() {
    if (!this.done && this.run.next().done) { this.done = true; this.bits[0] = this.bits[1] = 0; }
    this.caption.t++;
    this.match.step(this.bits);
    this.seen = this.match.events;
    for (const e of this.seen) this.news.push(e);
  }

  // ---- words of a script ---------------------------------------------------------------------------------------------------

  say(text) { this.caption = { text, t: 0 }; }
  down(key) { this.bits[0] |= BIT[key]; this.news.length = 0; }
  up(key) { this.bits[0] &= ~BIT[key]; }
  foeDown(key) { this.bits[1] |= BIT[key]; this.news.length = 0; }
  foeUp(key) { this.bits[1] &= ~BIT[key]; }

  * wait(ticks) { for (let i = 0; i < ticks; i++) yield; }
  * tap(key, ticks = 5) { this.down(key); yield* this.wait(ticks); this.up(key); yield; }
  * foePress(key, ticks = 4) { this.foeDown(key); yield* this.wait(ticks); this.foeUp(key); yield; }
  /** Two or more buttons at once. */
  * chord(keys, ticks = 5) {
    for (const k of keys) this.down(k);
    yield* this.wait(ticks);
    for (const k of keys) this.up(k);
    yield;
  }

  /** @param {() => boolean} test @param {string} [what]  for the report of the tests */
  * until(test, what = '', most = PATIENCE) {
    for (let i = 0; i < most; i++) { if (test()) return true; yield; }
    if (what) this.late.push(what);
    return false;
  }
  /** Wait for an event since the last press, for example (EV.HIT, e => e.attacker === 0). */
  * event(type, test = () => true, most = PATIENCE) {
    let at = -1;
    yield* this.until(() => (at = this.news.findIndex(e => e.type === type && test(e))) >= 0, type, most);
    return at < 0 ? null : this.news.splice(0, at + 1).at(-1);
  }
  * hit(by = 0, most = PATIENCE) { return yield* this.event(EV.HIT, e => e.attacker === by, most); }
  /** Until a fighter may act again and stands on the ground. */
  * ready(f = this.hero, most = PATIENCE) { yield* this.until(() => f.grounded && canAct(f), `${f.charId} ready`, most); }
  /** Until both stand still. */
  * calm(most = PATIENCE) { yield* this.until(() => [this.hero, this.foe].every(f => f.grounded && canAct(f) && Math.abs(f.vx) < 0.5), 'calm', most); }

  /** Walk or run until the hero is `gap` away from x, then let go. */
  * reach(x, gap = 0, most = PATIENCE) {
    const dir = x > this.hero.x ? 'right' : 'left', side = dir === 'right' ? 1 : -1;
    this.down(dir);
    yield* this.until(() => (x - this.hero.x) * side <= gap + Math.abs(this.hero.vx) * 3.4, 'reach', most);
    this.up(dir);
    yield* this.until(() => Math.abs(this.hero.vx) < 0.4, 'stop', 40);
  }

  /** Turn the hero toward x. The pause afterwards matters: the same direction again within a moment would be a double-tap, and a dash. */
  * turn(x) {
    const right = x > this.hero.x;
    if (this.hero.face === (right ? 1 : -1)) return;
    yield* this.tap(right ? 'right' : 'left', 2);
    yield* this.wait(13);
  }

  /** Put somebody somewhere, calm. In the air with y other than 0. */
  place(f, x, { y = 0, vx = 0, vy = 0, face = 0, damage = f.damage } = {}) {
    f.x = f.px = x; f.y = f.py = y; f.vx = vx; f.vy = vy; f.damage = damage;
    f.hitstun = f.hitstop = f.lag = f.dodgeCd = 0;
    f.grounded = y === 0; f.ground = f.grounded ? groundUnder(this.match, x, y) : -1;
    if (face) f.face = face;
    setState(f, f.grounded ? ST.IDLE : ST.AIR);
  }

  /** The counter of a fighter climbs, as if time had passed. */
  * age(f, damage, ticks = 34) {
    const from = f.damage;
    for (let i = 1; i <= ticks; i++) { f.damage = from + (damage - from) * i / ticks; yield; }
  }

  get over() { return this.match.phase === PHASE.OVER; }
}
