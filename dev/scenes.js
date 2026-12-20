// Scripted situations for the sheets: what happens between clips matters as much as the clips. Each returns the puppet's command for tick t.
import { T } from '../src/data/tuning.js';

/** Throw what is in the hand. As in a match it is gone from the release on, while the state lasts longer. */
const throwing = (aimX, aimY) => (t, p) => {
  const { i } = p, { release, throwLag } = T.items, k = t - 4;
  if (k < 0 || k >= throwLag) return {};
  if (k === 0) { p.enter('throw'); Object.assign(i, { aimX, aimY, vx: 0 }); } else i.stateT = k;
  if (k === release) { if (i.gadget) i.gadget = ''; else i.weapon = 'unarmed'; }
  return { freeze: true };
};

export const SCENES = {
  jump: { ticks: 62, script: t => ({ jump: t === 4 }) },
  runjump: { ticks: 74, script: t => ({ dir: 1, jump: t === 30 }) },
  double: { ticks: 84, script: t => ({ jump: t === 4 || t === 30 }) },
  fastfall: { ticks: 52, script: t => ({ jump: t === 4, down: t > 30 }) },
  start: { ticks: 40, script: () => ({ dir: 1 }) },
  walk: { ticks: 44, script: () => ({ dir: 1, walk: true }) },
  stop: { ticks: 66, script: t => ({ dir: t < 34 ? 1 : 0 }) },
  walkstop: { ticks: 54, script: t => ({ dir: t < 26 ? 1 : 0, walk: true }) },
  turn: { ticks: 60, script: t => ({ dir: t < 34 ? 1 : -1 }) },
  walkturn: { ticks: 50, script: t => ({ dir: t < 24 ? 1 : -1, walk: true }) },
  flip: { ticks: 24, script: (t, p) => { if (t === 6) p.i.face = -1; return {}; } },
  dash: { ticks: 40, script: t => ({ dash: t === 4, dir: t > 12 ? 1 : 0 }) },
  hit: { ticks: 46, script: t => (t === 5 ? { hit: [-7, 0, 6] } : {}) },
  launch: { ticks: 70, script: t => (t === 5 ? { hit: [-9, -10, 7] } : {}) },
  tumble: { ticks: 90, script: t => (t === 5 ? { hit: [-16, -19, 12] } : {}) },
  dodge: { ticks: 40, script: t => (t === 4 ? { dodge: [1, 0] } : {}) },
  dodgeback: { ticks: 40, script: t => (t === 4 ? { dodge: [-1, 0] } : {}) },
  spot: { ticks: 36, script: t => (t === 4 ? { dodge: [0, 0] } : {}) },
  lunge: { ticks: 46, script: t => (t === 4 ? { attack: { slot: 'slash', lens: [8, 3, 18], motion: 11 } } : {}) },
  runslash: { ticks: 66, script: t => (t === 30 ? { attack: { slot: 'slash', lens: [8, 3, 18], motion: 8 } } : { dir: t < 30 ? 1 : 0 }) },
  wall: { ticks: 44, start: { x: 0 }, script: (t, p) => { const i = p.i; if (t === 0) Object.assign(i, { grounded: false, y: -300, vy: 0 }); if (t < 24) { i.state = 'wall'; i.stateT = t; i.vy = 2.2; i.wall = 1; i.vx = 0; return { freeze: true }; } if (t === 24) { i.wall = 0; i.face = -1; i.state = 'air'; i.stateT = 0; i.vx = -10.5; i.vy = -16.8; } return {}; } },
  throw: { ticks: 30, script: throwing(1, 0) },
  throwup: { ticks: 30, script: throwing(0, -1) },
  bomb: { ticks: 30, script: (t, p) => { if (t === 0) p.i.gadget = 'bomb'; return throwing(1, 0)(t, p); } },
  edge: { ticks: 70, start: { floor: [-200, 96] }, script: (t, p) => ({ dir: p.i.x < 88 ? 1 : 0, walk: true }) },
};
