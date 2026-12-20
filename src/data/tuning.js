// Every global tuning value. Read these at the moment of use (T.move.gravity), never cache them in module constants:
// the F1 debug overlay edits this object while the game runs. Lengths in wu, times in ticks, speeds in wu/tick.

export const T = {
  move: {
    walk: 4.4, walkPer: 0.12, run: 8.2, runPer: 0.38, dash: 13.6, dashPer: 0.35, air: 7.9, airPer: 0.30, // base + per * (SPD - 5.5)
    walkToRun: 16, dashTicks: 11, dashCancel: 4, doubleTap: 12,
    accel: 1.15, friction: 0.95, skid: 1.3, skidTicks: 7, skidSpeed: 5.5,
    airAccel: 0.66, airFriction: 0.10,
    gravity: 0.82, maxFall: 13.5, fastFall: 21, fastFallFrom: -2.5, // fast-fall allowed once vy is above this
    landLag: 3, hardLandLag: 7, hardLandSpeed: 18, dropDelay: 3, dropIgnore: 10,
    landPose: 12, // LAND lasts this long if nothing else happens; only the lag restricts the fighter
  },
  physics: {
    groundBounce: 0.55, groundBounceFrom: 8, wallBounce: 0.6, // fighters in hitstun bounce: off the ground from that speed on, off walls always
    personalSpace: 34, push: 0.12, pushMax: 1.1,              // grounded fighters closer than this drift apart
  },
  wind: { ground: 0.4, carry: 12 }, // share felt while standing; the push levels off at `carry` times the strength of the wind
  taunt: { ticks: 120, lock: 10 },  // any action cancels a taunt after `lock`
  jump: { squat: 3, ground: 18.6, air: 17.2, airJumps: 2, shortHop: 0.55, shortHopWindow: 7, coyote: 5 },
  wall: { slide: 2.2, jumpX: 10.5, jumpY: 16.8, lock: 7, freeJumps: 4, fatigueSlide: 1.1, fatigueJump: 0.9 },
  buffer: { jump: 6, attack: 7, dodge: 6, pickup: 6 },
  dodge: {
    spot: 24, spotFrom: 2, spotTo: 18, gcFrom: 3,
    dir: 20, dirFrom: 1, dirTo: 14, dirSpeed: 15.5, dirDecay: 0.88,
    chase: 14, chaseFrom: 1, chaseTo: 9, chaseSpeed: 20, chaseWindow: 60,
    cooldown: 60, airCooldown: 180, chaseCooldown: 24,
  },
  stats: { mid: 5.5, str: 0.030, strDmg: 0.015, def: 0.018, dexStartup: 0.012, dexRecovery: 0.028 },
  combat: {
    chargeTicks: 60, chargeDmg: 0.35, chargeKb: 0.25,
    hitstopBase: 3, hitstopPer: 0.28, hitstopMin: 4, hitstopMax: 14,
    hitstunBase: 9, hitstunPer: 1.15, hitstunMin: 8, hitstunMax: 78,
    drag: 0.962, hitGravity: 0.55, tumbleKb: 17,
    diPerTick: 1.25, diMax: 15,
    airSteer: 0.35, floorBounce: 0.7,
    strength: [9, 17, 27], // knockback at which a hit counts as strength 1, 2 and 3
    comboGap: 45, // a later hit within this many ticks still counts as the same (dodgeable) string
  },
  items: {
    firstWeapon: 60, openingGap: 50, openingSpread: 360, weaponMin: 420, weaponMax: 600, gadgetMin: 900, gadgetMax: 1320, gadgetCap: 2,
    fallSpeed: 6, life: 720, blink: 120, pickupRange: 62, catchRange: 74, spawnY: -620,
    throwSpeed: 19, throwGravityAfter: 12, throwGravity: 0.55, throwDmg: 9, throwKb: 7, throwKs: 0.02, throwStun: 1.5, throwLag: 16, pickupLag: 6,
    bombFuse: 110, bombRadius: 90, bombDmg: 16, bombKb: 12, bombKs: 0.08,
    orbBounces: 4, orbDmg: 11, orbKb: 9, orbKs: 0.05,
    mineArm: 45, mineRange: 70, mineDelay: 8, mineDmg: 15, mineKb: 13, mineKs: 0.07, mineLife: 900,
    radius: { weapon: 14, bomb: 13, orb: 15, mine: 11 },
    spacing: 120, retry: 30,                                  // drops: distance to other items, ticks until the next try
    release: 4, reaim: 2, hitRadius: 20, ownCatch: 16, dropLock: 30,
    dropGravity: 0.55, dropMax: 13, slide: 0.82,
    toss: { bomb: [17, 5.5], orb: [14, 4], mine: [11, 5] },   // gadgets: speed, extra lift of a level throw
    gadgetGravity: 0.62, gadgetMax: 17, windShare: 0.6,
    bombSelf: 14, bombTicks: [88, 68, 51, 37, 26, 17, 10, 5], // ticks before the thrower can be stuck; fuse values that go 'tick'
    orbLife: 420, orbBounce: 0.78, orbHop: 8.6, orbRoll: 0.986, orbStop: 0.6,
    batSpeed: 13, batPerKb: 0.6, batMax: 24, batLock: 14, batAgain: 30, // batAgain: ticks until a gadget that is batted on may hit the same victim once more
  },
  match: {
    stocks: 3, timeLimit: 6 * 60 * 60, countdown: 180, finish: 150,
    koDelay: 70, respawnInvuln: 120, respawnPlatform: 120, respawnY: -420,
    respawnHold: 10,   // ticks before a fighter may leave the respawn platform, so that a button held since the KO does not waste it
    creditTicks: 480,  // a KO is credited to the last opponent who hit the victim less than this many ticks ago
  },
  camera: { minZoom: 0.52, maxZoom: 1.12, padX: 260, padTop: 220, padBottom: 190, ease: 0.085, zoomEase: 0.06 },
};

/** Damage to colour, shared by HUD, effects and results. Returns [r, g, b]. */
const STOPS = [[0, 255, 255, 255], [50, 255, 225, 77], [100, 255, 154, 46], [150, 242, 56, 44], [220, 122, 12, 24]];
export function damageRgb(damage) {
  for (let i = 1; i < STOPS.length; i++) {
    const a = STOPS[i - 1], b = STOPS[i];
    if (damage <= b[0]) {
      const t = Math.max(0, (damage - a[0]) / (b[0] - a[0]));
      return [1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * t));
    }
  }
  return STOPS[STOPS.length - 1].slice(1);
}
