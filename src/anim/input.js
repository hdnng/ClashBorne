// AnimInput: everything the animator may know about a fighter during one tick. Plain data, refilled every tick, so that the same animator
// serves matches, menus, the viewer and the headless audit.
import { ST } from '../sim/constants.js';
import { phaseTime } from '../sim/state.js';
import { T } from '../data/tuning.js';

/** @typedef {ReturnType<typeof makeAnimInput>} AnimInput */
export function makeAnimInput() {
  return {
    id: 0, tick: 0,
    // movement
    x: 0.5, y: 0.5, vx: 0.5, vy: 0.5, face: 1, grounded: true, wall: 0, fastFall: false, airJumps: 2,
    gx0: -1e6 + 0.5, gx1: 1e6 + 0.5,              // extent of the surface below
    gdx: 0.5, gdy: 0.5,                           // how far that surface moved during this tick
    surface: 'stone', wind: 0.5,
    state: ST.IDLE, stateT: 0,
    weapon: 'unarmed', gadget: '',
    // attack: move id, slot, weapon of the move, phase time 0..3, ticks per phase, charge 0..1
    move: '', slot: '', moveWeapon: '', mt: 0.5, mlen: [8, 3, 16], charge: 0.5, charging: false,
    // being hit
    hitstop: 0, hitstun: 0, hitstunMax: 0, launchKb: 0.5, flinch: 0, flinchDir: 1, damage: 0.5,
    dodgeKind: '', dodgeDx: 0.5, dodgeDy: 0.5,
    aimX: 1, aimY: 0,                             // throw direction
    invuln: 0,
    lookX: NaN, lookY: NaN,                       // what the fighter looks at, NaN = straight ahead
    // Menus and tools: play this clip instead of what the state asks for. clipT is its time, in ticks or phase time
    clip: '', clipT: 0.5,
  };
}

/**
 * Translate a fighter of a running match.
 * @param {import('../sim/match.js').Match} m
 * @param {import('../sim/state.js').FighterState} f
 * @param {AnimInput} out   Reused every tick. An empty object is fine too
 */
export function animInputFromFighter(m, f, out) {
  if (out.mlen === undefined) Object.assign(out, makeAnimInput());
  const ground = f.grounded ? m.stage?.platforms?.[f.ground] : null, mv = f.move;
  out.id = f.id; out.tick = m.tick;
  out.x = f.x; out.y = f.y; out.vx = f.vx; out.vy = f.vy; out.face = f.face; out.wall = f.wall; out.fastFall = f.fastFall; out.airJumps = f.airJumps;
  // The respawn shard is not a platform of the stage, but it carries the fighter like one.
  const shard = f.state === ST.RESPAWN;
  out.grounded = f.grounded || shard;
  out.gx0 = ground ? ground.x0 : shard ? f.x - 46 : -1e6; out.gx1 = ground ? ground.x1 : shard ? f.x + 46 : 1e6;
  // Where platforms adjoin without a step the ground goes on: the seam between them is no edge for the feet.
  if (ground) for (const p of m.stage.platforms) if (p !== ground && p.active !== false && p.y === ground.y) { if (p.x0 <= out.gx1 + 1 && p.x1 > out.gx1) out.gx1 = p.x1; if (p.x1 >= out.gx0 - 1 && p.x0 < out.gx0) out.gx0 = p.x0; }
  out.gdx = ground ? ground.x0 - (ground.px0 ?? ground.x0) : 0;
  out.gdy = ground ? ground.y - (ground.py ?? ground.y) : 0;
  out.surface = ground?.surface ?? 'stone'; out.wind = m.wind || m.stage?.wind || 0;
  out.state = f.state; out.stateT = f.stateT; out.weapon = f.weapon; out.gadget = f.gadget;
  if (mv) {
    out.move = mv.id; out.slot = mv.slot; out.moveWeapon = mv.weapon; out.mt = phaseTime(mv); out.charge = mv.charge / T.combat.chargeTicks; out.charging = mv.charging;
    for (let i = 0; i < 3; i++) out.mlen[i] = mv.len[i];
  } else { out.move = ''; out.slot = ''; out.charge = 0; out.charging = false; }
  out.hitstop = f.hitstop; out.hitstun = f.hitstun; out.hitstunMax = f.hitstunMax; out.launchKb = f.launchKb; out.flinch = f.flinch; out.flinchDir = f.flinchDir;
  out.damage = f.damage; out.dodgeKind = f.dodgeKind; out.dodgeDx = f.dodgeDx; out.dodgeDy = f.dodgeDy; out.aimX = f.aimX; out.aimY = f.aimY; out.invuln = f.invuln;
  let best = Infinity; out.lookX = NaN; out.lookY = NaN;
  for (const o of m.fighters) {
    if (o === f || o.out || o.team === f.team || o.state === ST.KO) continue;
    const d = (o.x - f.x) ** 2 + (o.y - f.y) ** 2;
    if (d < best) { best = d; out.lookX = o.x; out.lookY = o.y - 100; }
  }
  return out;
}
