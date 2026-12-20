// Default art for the six weapons, plus the flat icons used by HUD and menus.
//
// Weapon space: the main grip is the origin, the weapon runs along +x, +y is down, 1 unit = 1 wu (geometry: WEAPON_GEO).
//   blade, hammer, lance   cutting edge, front hammer face and pennon are on the +y side: the side that leads a downward swing.
//   fists                  one gauntlet. The origin is the middle of the hand, +x is the punch, -y is the back of the hand. Draw it twice.
//   bow                    limbs along +x and -x. Arrows leave toward +y, the string is on the -y side, so `w = -90` holds it upright while
//                          aiming right. drawWeapon leaves the string out: draw it live with drawBowString(g, draw, palette).
//   scythe                 two parts. 'scytheHandle' is held at the origin and ends in a ring at SCYTHE.ring. 'scytheHead' has its own origin
//                          at the socket where the chain ends. drawWeapon(g, 'scythe') shows the head docked on the handle, at SCYTHE.dock.
// The art is static: bake it. Only the string and the chain are cheap enough to draw live.
//
// palette = { metal, dark, accent, glow, ink }, all '#RRGGBB': striking parts, grip and shaft, trim, resonance crack, outline. What is missing
// comes from WEAPON_PALETTES.

const INK = '#1A1333';

/** Colours of a weapon nobody has claimed. Each weapon owns one hue, the same one its hit sparks use. */
export const WEAPON_PALETTES = Object.freeze({
  blade: { metal: '#C3D4F0', dark: '#46366F', accent: '#FFB938', glow: '#58CFFF', ink: INK },
  hammer: { metal: '#8C93B8', dark: '#7A4534', accent: '#FFA53C', glow: '#FF8A2B', ink: INK },
  lance: { metal: '#DCE3F4', dark: '#2C5B78', accent: '#F0453F', glow: '#FFC23A', ink: INK },
  fists: { metal: '#E0914A', dark: '#43306E', accent: '#FFE39A', glow: '#FF5A4E', ink: INK },
  bow: { metal: '#F0E6C4', dark: '#6B3F35', accent: '#1FB58F', glow: '#8BF06A', ink: INK },
  scythe: { metal: '#C2C8EE', dark: '#3C2A68', accent: '#A46BFF', glow: '#E08CFF', ink: INK },
});

/** Bow string geometry in weapon space: the two nocks and how far the middle travels at full draw. */
export const BOW = Object.freeze({ nockX: 35, nockY: -13.6, travel: 27 });
/** Scythe geometry: chain ring on the handle, and where the head sits when it is docked (both in handle space). */
export const SCYTHE = Object.freeze({ ring: 15, dock: 17 });

/** Parts of each weapon in draw order: [name, place on the x axis when the weapon is at rest]. */
export const WEAPON_PARTS = Object.freeze({
  blade: [['blade', 0]], hammer: [['hammer', 0]], lance: [['lance', 0]], fists: [['gauntlet', 0]], bow: [['bow', 0]],
  scythe: [['scytheHandle', 0], ['scytheHead', SCYTHE.dock]],
});

// ---------------------------------------------------------------------------------------------------------------- toolkit

const paths = new Map();
/** Path from an SVG string. Built on first use, because the module is also loaded where Path2D does not exist. */
function P(d) {
  let p = paths.get(d);
  if (!p) paths.set(d, p = new Path2D(d));
  return p;
}

const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** Mix two '#RRGGBB' colours. */
function mix(a, b, t) {
  const p = rgb(a), q = rgb(b);
  return `#${[0, 1, 2].map(i => Math.round(p[i] + (q[i] - p[i]) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** Shadows drift toward indigo and lights toward cream, never just darker or whiter. */
const shade = (c, t) => mix(c, '#20154F', t);
const tint = (c, t) => mix(c, '#FFF9E8', t);

function tones(palette, weapon) {
  const p = { ...WEAPON_PALETTES[weapon], ...palette };
  const c = { ink: p.ink, glow: p.glow, glowHi: tint(p.glow, 0.72), glowLo: shade(p.glow, 0.45) };
  for (const k of ['metal', 'dark', 'accent']) {
    c[k] = p[k];
    c[`${k}Hi`] = tint(p[k], k === 'dark' ? 0.28 : 0.6);
    c[`${k}Lit`] = tint(p[k], k === 'dark' ? 0.12 : 0.28);
    c[`${k}Lo`] = shade(p[k], k === 'dark' ? 0.42 : 0.36);
    c[`${k}Deep`] = shade(p[k], k === 'dark' ? 0.66 : 0.62);
  }
  return c;
}

/** One continuous contour around a group of shapes: stroked first, so that the fills cover its inner half. Mitred, so that points stay sharp. */
function contour(g, c, shapes, width = 5.6) {
  g.strokeStyle = c.ink; g.lineWidth = width; g.lineJoin = 'miter'; g.miterLimit = 3.8; g.lineCap = 'round';
  for (const d of shapes) g.stroke(P(d));
}
/** Fill a shape, paint its inside clipped to it, and close it with the thin inner contour. */
function part(g, c, d, color, inside, edge = 1.5) {
  const p = P(d);
  g.fillStyle = color; g.fill(p);
  if (inside) { g.save(); g.clip(p); inside(); g.restore(); }
  if (edge) { g.strokeStyle = c.ink; g.lineWidth = edge; g.lineJoin = 'round'; g.stroke(p); }
}
function fill(g, d, color, alpha = 1) {
  const before = g.globalAlpha;
  g.globalAlpha = before * alpha; g.fillStyle = color; g.fill(P(d)); g.globalAlpha = before;
}
function line(g, d, color, width, alpha = 1) {
  const before = g.globalAlpha;
  g.globalAlpha = before * alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(P(d)); g.globalAlpha = before;
}
/** Soft volume on top of the hard cel shapes: one colour fading out from (x0, y0) to (x1, y1). */
function fade(g, color, alpha, x0, y0, x1, y1) {
  const [r, gr, b] = rgb(color), grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, `rgba(${r},${gr},${b},${alpha})`); grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
  g.fillStyle = grad; g.fillRect(-70, -40, 180, 80);
}
/** The resonance crack every Echo weapon carries: an ink slot with light inside. */
function inlay(g, c, name) {
  for (const d of GLOW[name]) {
    g.strokeStyle = c.ink; g.lineWidth = 2.8; g.lineJoin = 'round'; g.stroke(P(d));
    fill(g, d, c.glow);
    g.save(); g.clip(P(d)); line(g, d, c.glowLo, 0.9, 0.7); g.restore();
  }
}
/** Grip wrapping between x0 and x1 on a shaft of half width h: slanted bands, lit from above. */
function wrap(g, c, x0, x1, h, base, hi, deep, step = 4) {
  g.save(); g.beginPath(); g.rect(x0, -h - 2, x1 - x0, 2 * h + 4); g.clip();
  fill(g, `M${x0} ${-h - 2} H${x1} V${h + 2} H${x0} Z`, base);
  fill(g, `M${x0} ${h * 0.25} H${x1} V${h + 2} H${x0} Z`, deep, 0.55);
  for (let x = x0 - 2 * h; x < x1 + 2 * h; x += step) {
    line(g, `M${x} ${h + 1} L${x + h} ${-h - 1}`, deep, 1.3);
    line(g, `M${x + 1.7 + h * 0.55} ${-h * 0.1} L${x + 1.7 + h * 0.95} ${-h * 0.9}`, hi, 1.1);
  }
  g.restore();
  line(g, `M${x0} ${-h} V${h} M${x1} ${-h} V${h}`, c.ink, 1.2);
}
const GLINT = '#FFFDF4';

/** Shapes of the resonance crack per part. Also used on their own by drawWeaponGlow. */
const GLOW = {
  blade: ['M12.4 1 L30 -2.9 L28.4 -0.8 L49 -1.5 L27 2.7 L28.6 0.6 Z'],
  hammer: ['M49.5 -5.6 L61 -7.6 L59.2 -1.8 L67.4 -3.4 L76 5.4 L64 4.4 L66 -0.2 L54.4 2.6 L57.2 -3.2 Z'],
  lance: ['M56.6 -2.4 L79 -1.1 L84.5 0 L79 1.1 L56.6 2.4 L60 0 Z'],
  gauntlet: ['M-5.6 -6.2 L7.2 -9.2 L6.6 -6.4 L-4.8 -3.4 Z'],
  bow: ['M13 3.4 Q21 3.6 27.4 -1 Q23.6 4.8 13 5.6 Z', 'M-13 3.4 Q-21 3.6 -27.4 -1 Q-23.6 4.8 -13 5.6 Z'],
  scytheHandle: ['M9.6 -1.3 L14 -1.3 L14 1.3 L9.6 1.3 Z'],
  scytheHead: ['M15.6 -21.4 Q29.8 -15 30.4 0 Q30 13 19.6 20.2 Q26 10.8 26 0 Q25.2 -13 15.6 -21.4 Z'],
};

// ---------------------------------------------------------------------------------------------------------------- weapons

const PAINT = {
  blade(g, c) {
    const steel = 'M6 -4.6 L36 -5.8 L42.4 -9.6 Q55 -5.6 72 0.8 Q61 8.4 45 8 L18 6 L6 4.8 Z';
    const guard = 'M2 -4.6 Q3 -12.6 14.4 -17.6 Q11.4 -10.6 11.4 -4.8 L11 5 Q9 12 -4.4 14.8 Q2 10 2 4.6 Z';
    const grip = 'M-13 -3.1 Q-5 -4.1 4 -3.4 L4 3.4 Q-5 3.5 -13 3.2 Z';
    const pommel = 'M-11.6 -4.2 L-16.4 -5.4 L-21 0 L-16.4 5.4 L-11.6 4.2 Z';
    contour(g, c, [steel, guard, grip, pommel]);
    part(g, c, steel, c.metal, () => {
      fill(g, 'M4 -12 H46 L74 0.8 L46 3 L4 1.2 Z', c.metalLit);
      fill(g, 'M4 1.2 L46 3 L74 0.8 L60 12 H4 Z', c.metalLo, 0.8);
      fill(g, 'M8 3.9 L45 5.6 Q60 6 72.6 0.2 L75 4 L60 13 L8 12 Z', c.metalHi);
      fill(g, 'M36 -6 L42.4 -10 Q56 -6 73 0.8 Q56 -2.8 44 -5 Z', GLINT, 0.9);
      fade(g, c.metalDeep, 0.7, 10, 0, 24, 0);
      fill(g, 'M52 -12 L57 -12 L46 14 L41 14 Z M60 -12 L61.8 -12 L50.8 14 L49 14 Z', GLINT, 0.55);
    });
    inlay(g, c, 'blade');
    part(g, c, grip, c.dark, () => wrap(g, c, -12.5, 3.6, 3.5, c.dark, c.darkHi, c.darkDeep));
    part(g, c, pommel, c.accent, () => {
      fill(g, 'M-24 0.4 H-10 V8 H-24 Z', c.accentLo);
      fill(g, 'M-19.4 -0.8 L-16 -4.4 L-13.4 -3.8 L-14.8 -0.8 Z', c.accentHi);
    });
    part(g, c, guard, c.accent, () => {
      fill(g, 'M8.4 -20 H20 V10 L4 16 L-8 18 Q4 12 6.6 4 Q8 -6 12.8 -17 Z', c.accentLo);
      fill(g, 'M3.4 -4.4 Q4.4 -11.4 11.4 -15.6 Q7 -9.8 6.2 -4 Z M3.4 5 L5.6 4.6 Q4.6 9.4 0.6 12 Q3.4 8.6 3.4 5 Z', c.accentHi);
    });
    part(g, c, 'M6.6 -4 L10.4 0 L6.6 4 L2.8 0 Z', c.glow, () => fill(g, 'M2 0.4 L6.6 -4.6 L8 -1.4 L5 0.8 Z', c.glowHi));
  },

  hammer(g, c) {
    const shaft = 'M-30 -3.3 L50 -3.8 L50 3.8 L-30 3.3 Z';
    const butt = 'M-27 -5 L-32.6 -6 L-37.6 0 L-32.6 6 L-27 5 Z';
    const collar = 'M36 -6 L48 -9.8 L48 9.8 L36 6 Z';
    const cheek = 'M47 -12 L78 -12 L80 0 L78 12 L47 12 L45 0 Z';
    const faceA = 'M47.5 10.5 L77.5 10.5 L82 19 L79 25 L46 25 L43 19 Z';
    const faceB = 'M47.5 -10.5 L77.5 -10.5 L82 -19 L79 -25 L46 -25 L43 -19 Z';
    const cap = 'M77 -6 L84.6 -4 L86.6 0 L84.6 4 L77 6 Z';
    contour(g, c, [shaft, butt, collar, cheek, faceA, faceB, cap], 6);
    part(g, c, shaft, c.dark, () => {
      fill(g, 'M-32 0.6 H52 V6 H-32 Z', c.darkLo); fill(g, 'M8 -2.9 L37 -3.2 L37 -1.7 L8 -1.5 Z', c.darkHi);
      wrap(g, c, -26, -13, 3.6, c.accent, c.accentHi, c.accentDeep); wrap(g, c, -6, 7, 3.7, c.accent, c.accentHi, c.accentDeep);
    });
    part(g, c, butt, c.metal, () => {
      fill(g, 'M-40 0.5 H-24 V8 H-40 Z', c.metalLo); fill(g, 'M-35.6 -1 L-32.4 -5 L-28.6 -4.4 L-30.4 -1 Z', c.metalHi);
    });
    part(g, c, cap, c.accent, () => { fill(g, 'M74 0.8 H90 V8 H74 Z', c.accentLo); fill(g, 'M78 -4.4 L83.4 -3 L84.2 -1.2 L78 -1.6 Z', c.accentHi); });
    part(g, c, cheek, c.metalLo, () => {
      fill(g, 'M44 -13 H82 V-5 L44 -1 Z', c.metal, 0.8); fill(g, 'M44 8 L82 5 V14 H44 Z', c.metalDeep, 0.8);
    });
    part(g, c, faceB, c.metal, () => {
      fill(g, 'M66 -8 L71 -26 H86 V-8 Z', c.metalLo);
      fill(g, 'M42 -26 H68.6 L67 -19.2 H42 Z', c.metalHi); fill(g, 'M70.6 -26 H86 V-19.2 H69 Z', c.metalLit, 0.7);
      fill(g, 'M47 -17.8 L57 -17.8 L54.4 -11.4 L50 -11.4 Z M59.6 -17.8 L61.6 -17.8 L59 -11.4 L57 -11.4 Z', c.metalHi, 0.85);
    });
    line(g, 'M43.2 -19.2 L81.8 -19.2', c.ink, 1.5);
    part(g, c, faceA, c.metal, () => {
      fill(g, 'M42 10 H84 V13.4 H42 Z', c.metalLo, 0.7); fill(g, 'M70 8 L64 26 H86 V8 Z', c.metalLo);
      fill(g, 'M42 19.2 H66 L64 26 H42 Z', c.metalLit); fill(g, 'M66.4 19.2 H86 V26 H64 Z', c.metalDeep, 0.55);
      fill(g, 'M47 13.4 L53 13.4 L50.6 18 L45 18 Z', c.metalHi, 0.7);
    });
    line(g, 'M43.2 19.2 L81.8 19.2 M55 25 L57.6 21.8 L60 25', c.ink, 1.5);
    inlay(g, c, 'hammer');
    part(g, c, collar, c.accent, () => { fill(g, 'M34 1 H50 V12 H34 Z', c.accentLo); fill(g, 'M38.4 -4.8 L46 -7.2 L46 -3.2 L38.4 -2 Z', c.accentHi); });
  },

  lance(g, c) {
    const shaft = 'M-49 -2.5 L52 -3.2 L52 3.2 L-49 2.5 Z';
    const butt = 'M-45 -4 L-50 -4.6 L-57 0 L-50 4.6 L-45 4 Z';
    const collar = 'M39 -4.4 L49.6 -6.4 L52.6 0 L49.6 6.4 L39 4.4 Z';
    const lugA = 'M46 -4 Q46.6 -10.6 57.6 -15 Q54 -9.4 56 -4 Z', lugB = 'M46 4 Q46.6 10.6 57.6 15 Q54 9.4 56 4 Z';
    const head = 'M50 -4.4 Q57 -9.8 67 -8 L91 0 L67 8 Q57 9.8 50 4.4 Z';
    const tailA = 'M41 1.6 Q35 8.6 26 7.2 Q19 6.2 12.6 10.4 L17 13 L14 18.2 Q22 13.4 29 13.6 Q40 13.6 46 2 Z';
    const tailB = 'M40 2 Q39 13 30 17.4 Q25.6 19.6 24.6 25 L29.6 23.8 L32.6 28 Q34 22.6 38.6 19 Q46.6 12.6 46 2 Z';
    contour(g, c, [tailB, tailA, shaft, butt, collar, lugA, lugB, head]);
    part(g, c, tailB, c.accentLo, () => fill(g, 'M46 0 Q47 13 36 20 L33 30 H53 V0 Z', c.accentDeep, 0.7));
    part(g, c, tailA, c.accent, () => {
      fill(g, 'M47 0 Q40 11.4 29 11.4 Q21 11.6 11 18 V24 H51 V0 Z', c.accentLo); line(g, 'M38 5.4 Q33 9 26.6 8.6 Q22 8.4 18 9.8', c.accentHi, 1.3);
    });
    part(g, c, shaft, c.dark, () => {
      fill(g, 'M-50 0.5 L56 0.6 V5 H-50 Z', c.darkLo); fill(g, 'M9 -2.4 L39 -2.7 L39 -1.3 L9 -1.1 Z M-20 -2.2 L-9 -2.3 L-9 -1 L-20 -1 Z', c.darkHi);
      wrap(g, c, -35, -21, 3, c.accent, c.accentHi, c.accentDeep); wrap(g, c, -8, 8, 3.1, c.accent, c.accentHi, c.accentDeep);
    });
    part(g, c, butt, c.metal, () => { fill(g, 'M-60 0.4 H-44 V6 H-60 Z', c.metalLo); fill(g, 'M-54 -0.8 L-50 -3.6 L-47 -3.2 L-48.4 -0.8 Z', c.metalHi); });
    part(g, c, lugA, c.metal, () => { fill(g, 'M52.6 -18 H66 V0 H51 Z', c.metalLo); fill(g, 'M47.4 -5 Q48.6 -9.6 54 -12.6 Q50.8 -9 50.4 -5 Z', c.metalHi); });
    part(g, c, lugB, c.metalLo, () => fill(g, 'M50.6 3 H66 V18 H54 Z', c.metalDeep, 0.7));
    part(g, c, head, c.metal, () => {
      fill(g, 'M50 -13 H100 V0 H50 Z', c.metalLit); fill(g, 'M50 0 H100 V13 H50 Z', c.metalLo, 0.85);
      fill(g, 'M53 4.8 Q59 7.6 67 5.8 L97 -1.2 V4 L67 12 L54 12 Z', c.metalHi);
      fill(g, 'M54 -6 Q60 -8.4 67 -6.6 L92 -0.2 L67 -4.6 Q60 -6 54 -4.2 Z', GLINT, 0.85);
      fill(g, 'M75 -12 L79 -12 L70 12 L66 12 Z M81 -12 L82.4 -12 L73.4 12 L72 12 Z', GLINT, 0.5);
    });
    inlay(g, c, 'lance');
    part(g, c, collar, c.accent, () => { fill(g, 'M37 0.8 H57 V8 H37 Z', c.accentLo); fill(g, 'M40.6 -3.4 L49.2 -5 L50.4 -2.2 L40.6 -1.4 Z', c.accentHi); });
  },

  gauntlet(g, c) {
    const cuff = 'M-7 -8.6 L-13 -10.6 L-21 -14.4 Q-24.4 0 -21 14.4 L-13 11.4 L-7 10 Z';
    const palm = 'M-10 -5 L9 -8 L12.4 8.4 L7.4 13.6 L-4 14.4 L-10 10 Z';
    const back = 'M-11.4 -8 L-6.6 -14.2 L7 -15.6 L9.6 -7 L-3.2 -3 L-11.4 -1.6 Z';
    const knuckle = 'M7 -15.6 L13.4 -14.6 L17.4 -9.8 L15.6 -5.8 L18.4 -2 L16.2 1.8 L17.4 6 L13.2 9.4 L8.4 8.2 L9.8 -3 Z';
    const thumb = 'M-8.6 2.8 L0.4 0 L8.8 2 L11.6 6.4 L7.4 10.6 L-3 10.2 L-8.6 8.8 Z';
    contour(g, c, [cuff, 'M-11.4 -8 L-6.6 -14.2 L7 -15.6 L13.4 -14.6 L17.4 -9.8 L15.8 -5.8 L18.4 -2 L16.4 1.8 L17.4 6 L12.6 10 L7.4 13.6 L-4 14.4 L-10.6 10.4 Z']);
    part(g, c, cuff, c.dark, () => {
      fill(g, 'M-26 2.6 L-4 2 V16 H-26 Z', c.darkLo); fill(g, 'M-15.4 -9.6 L-9 -7.4 V-4.2 L-15.6 -5.8 Z', c.darkHi);
      fill(g, 'M-26 -17 H-17 Q-20 0 -17 17 H-26 Z', c.accent); fill(g, 'M-26 3 H-19 Q-18.6 10 -17 17 H-26 Z', c.accentLo);
      fill(g, 'M-21.4 -11.6 L-18.6 -11 L-20 -3 L-21.8 -3 Z', c.accentHi);
    });
    line(g, 'M-17 -12.6 Q-20 0 -17 12.8', c.ink, 1.5);
    part(g, c, palm, c.metalLo, () => {
      fill(g, 'M-12 10.6 H14 V16 H-12 Z', c.metalDeep, 0.7); line(g, 'M-1 11 L-0.6 14.4 M4.4 11 L5 14', c.ink, 1.4);
    });
    part(g, c, back, c.metal, () => {
      fill(g, 'M-12 -5.4 L10 -10.6 V0 H-12 Z', c.metalLo); fill(g, 'M-10 -8.4 L-6 -13.4 L7 -15 L7.6 -12.4 L-4.6 -10.8 L-8 -7 Z', c.metalHi);
    });
    inlay(g, c, 'gauntlet');
    part(g, c, knuckle, c.accent, () => {
      fill(g, 'M13.4 -16 H20 V12 H12 L13.6 2 L14.4 -6 L12.4 -12 Z', c.accentLo, 0.85); fill(g, 'M6 1 H20 V12 H6 Z', c.accentLo, 0.75);
      fill(g, 'M7.6 -14.6 L12.4 -13.2 L13.4 -11 L8.6 -11.4 Z', c.accentHi);
    });
    line(g, 'M10 -5.4 L15.6 -5.8 M9.6 1.8 L16.2 1.8', c.ink, 1.5);
    part(g, c, thumb, c.metalLit, () => {
      fill(g, 'M-10 6.4 L2 6 L13 4.4 V13 H-10 Z', c.metalLo); fill(g, 'M-6.6 3.6 L0.6 1.4 L7 2.8 L6.4 4.4 L0.4 3.4 L-6.6 5.2 Z', GLINT, 0.85);
    });
    line(g, 'M1.6 1 L2.8 5.6 L1.4 10', c.ink, 1.3);
  },

  bow(g, c) {
    const limb = 'M5 -2.2 Q16 1.4 24 -3 Q30.6 -7 32 -15.4 L39.4 -20 Q41.4 -5.6 30.4 2.6 Q19 9.4 5 7.2 Z';
    const fin = 'M10 6.4 Q20 6.6 28.6 1.4 L38 -6.4 Q36.4 7.6 23 13.6 Q24.6 10.6 22.4 9.2 Q17 12.4 9.6 11.6 Z';
    const tip = 'M31.6 -11.6 L39.6 -8.6 L40.2 -20.4 L31.8 -15.6 Z';
    const riser = 'M-8.6 -3 Q0 -5 8.6 -3 L10.4 8 Q0 11.4 -10.4 8 Z';
    const half = fn => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); fn(); g.restore(); } };
    half(() => contour(g, c, [fin, limb])); contour(g, c, [riser]);
    half(() => {
      part(g, c, fin, c.accent, () => { fill(g, 'M8 9.6 Q24 10.4 36 -2 L40 -8 V18 H8 Z', c.accentLo); });
      part(g, c, limb, c.metal, () => {
        fill(g, 'M3 3.4 Q18 6.4 27 -0.4 Q34.6 -6 35.6 -18 L44 -22 Q44 2 28 10 Q16 14 3 10 Z', c.metalLo);
        line(g, 'M9 0 Q17.6 2 24.4 -1.6 Q30.4 -5 32.8 -11', c.metalHi, 2.2);
        fade(g, c.metalDeep, 0.6, 9, 0, 17, 0);
      });
      part(g, c, tip, c.accent, () => { fill(g, 'M35.8 -20 L44 -22 V-4 L35.4 -8 Z', c.accentLo); });
    });
    inlay(g, c, 'bow');
    part(g, c, riser, c.dark, () => {
      wrap(g, c, -6.6, 6.6, 9, c.dark, c.darkHi, c.darkDeep, 4.4);
      fill(g, 'M-14 -6 H-6.6 V14 H-14 Z M14 -6 H6.6 V14 H14 Z', c.accent); fill(g, 'M-14 3.6 H-6.6 V14 H-14 Z M14 3.6 H6.6 V14 H14 Z', c.accentLo);
      line(g, 'M-6.6 -6 V12 M6.6 -6 V12', c.ink, 1.3);
    });
  },

  scytheHandle(g, c) {
    const haft = 'M-22 -3.4 Q-4 -4.6 11 -3.8 L11 3.8 Q-4 3.8 -22 3.4 Z';
    const pommel = 'M-19 -4.8 L-25 -5.8 L-30 0 L-25 5.8 L-19 4.8 Z';
    const cap = 'M7 -5.6 L13.4 -6.6 L18 -3 V3 L13.4 6.6 L7 5.6 Z';
    contour(g, c, [haft, pommel, cap]);
    part(g, c, haft, c.dark, () => wrap(g, c, -18.6, 7, 4.1, c.dark, c.darkHi, c.darkDeep));
    part(g, c, pommel, c.metal, () => { fill(g, 'M-32 0.4 H-16 V8 H-32 Z', c.metalLo); fill(g, 'M-28 -0.8 L-24.6 -4.6 L-20.6 -3.8 L-22.4 -0.8 Z', c.metalHi); });
    part(g, c, cap, c.accent, () => { fill(g, 'M5 0.6 H20 V8 H5 Z', c.accentLo); fill(g, 'M8.6 -4.2 L13 -5 L16.2 -2.6 L8.6 -2.2 Z', c.accentHi); });
    inlay(g, c, 'scytheHandle');
  },

  scytheHead(g, c) {
    const moon = 'M-13 -15.4 Q0 -29 17 -25.6 Q36 -19.6 36 1 Q35 21 17 27 Q6 29.6 -5 24.8 L-2 13.4 Q7 16.6 14 12.4 Q22.4 7 20.8 -3.4 Q18.4 -13.6 6 -15.6 Q-3 -17 -13 -15.4 Z';
    const arm = 'M-4.6 -5 L4.8 -4.6 Q9.6 6 6.4 19.6 L-4.6 19.4 Q-1.6 8 -6 2 Z';
    const barbs = 'M27.4 -17.4 L40 -22.6 L35.2 -6 Z M33.6 9.4 L42 17 L28 20.6 Z';
    contour(g, c, [barbs, moon, arm]);
    part(g, c, barbs, c.accent, () => fill(g, 'M28 -14 L42 -21 V30 H24 Z', c.accentLo));
    part(g, c, moon, c.metal, () => {
      fill(g, 'M-12 -30 H40 V32 H-8 V24 Q8 28 18 22 Q31 14 30 -1 Q28 -18 12 -22.4 Q0 -24.6 -14 -14.6 Z', c.metalLo);
      fill(g, 'M6 -30 H40 V-2 H30 Q28 -18 12 -22.6 Q8 -23.6 2 -23 Z', c.metalLit, 0.75);
      fill(g, 'M-16 -14 Q4 -22.6 16.2 -12 Q26.4 2 17.4 13.4 Q10 20 -3 17.4 L-2 12 Q8 16 14 12 Q22 6 20.6 -3.6 Q18 -14 6 -16.6 Q-4 -18 -14 -13 Z', c.metalHi);
      fill(g, 'M9 -30 L14 -30 L27 8 L22 10 Z M16.4 -30 L18 -30 L31 8 L29.4 9 Z', GLINT, 0.5);
    });
    inlay(g, c, 'scytheHead');
    part(g, c, arm, c.accent, () => { fill(g, 'M2.6 -6 H14 V22 H1.6 Q5 8 2.6 -6 Z', c.accentLo); fill(g, 'M-2.6 5 L0 4.6 Q0.8 11 -0.8 17 L-3 17 Q-1.4 10 -2.6 5 Z', c.accentHi); });
    part(g, c, 'M0 -5.6 A5.6 5.6 0 1 1 -0.01 -5.6 Z', c.metal, () => { fill(g, 'M-6 0.8 H6 V7 H-6 Z', c.metalLo); });
    fill(g, 'M0 -2.3 A2.3 2.3 0 1 1 -0.01 -2.3 Z', c.ink);
  },
};

const OWNER = { gauntlet: 'fists', scytheHandle: 'scythe', scytheHead: 'scythe' };

/** Draw one part in its own space. `name` as in WEAPON_PARTS. */
export function drawWeaponPart(g, name, palette) {
  g.save();
  PAINT[name](g, tones(palette, OWNER[name] ?? name));
  g.restore();
}

/**
 * Draw a whole weapon at rest in weapon space. 'unarmed' draws nothing.
 * @param {CanvasRenderingContext2D} g
 * @param {string} weapon
 * @param {{ metal?: string, dark?: string, accent?: string, glow?: string, ink?: string }} [palette]
 */
export function drawWeapon(g, weapon, palette) {
  for (const [name, x] of WEAPON_PARTS[weapon] ?? []) {
    g.save(); g.translate(x, 0); drawWeaponPart(g, name, palette); g.restore();
  }
}

/**
 * Only the light of the resonance crack, for charge build-up: bake it next to the part and stamp it on top with an alpha that follows the
 * charge. It reaches up to 12 wu beyond the crack.
 */
export function drawWeaponGlow(g, name, palette) {
  const c = tones(palette, OWNER[name] ?? name), m = g.getTransform(), px = Math.hypot(m.a, m.b);
  g.save();
  g.shadowColor = c.glow; // shadows ignore the transform, hence `px`
  for (const blur of [12, 7, 3]) { g.shadowBlur = blur * px; for (const d of GLOW[name]) line(g, d, c.glow, 1.5); }
  for (const d of GLOW[name]) fill(g, d, c.glowHi);
  g.restore();
}

// ------------------------------------------------------------------------------------------------------------- live parts

/** Bow string, in weapon space. `draw` is 0 (rest) to 1 (full draw). */
export function drawBowString(g, draw = 0, palette) {
  const p = { ...WEAPON_PALETTES.bow, ...palette };
  const y = BOW.nockY - draw * BOW.travel;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, col] of [[3.4, p.ink], [1.4, p.glow]]) {
    g.lineWidth = w; g.strokeStyle = col;
    g.beginPath(); g.moveTo(-BOW.nockX, BOW.nockY); g.lineTo(0, y); g.lineTo(BOW.nockX, BOW.nockY); g.stroke();
  }
}

/** Arrow pointing along +x with its tip at the origin. */
export function drawArrow(g, palette, length = 46) {
  const c = tones(palette, 'bow'), L = -length;
  const head = 'M1 0 L-13 -6.6 L-9.6 0 L-13 6.6 Z', shaft = `M${L + 4} -1.5 L-9 -1.5 L-9 1.5 L${L + 4} 1.5 Z`;
  const vanes = `M${L + 17} -1 L${L + 10} -7 L${L - 2} -7 L${L + 4} 0 L${L - 2} 7 L${L + 10} 7 L${L + 17} 1 Z`;
  g.save();
  contour(g, c, [vanes, shaft, head], 4.4);
  part(g, c, vanes, c.accent, () => fill(g, `M${L - 4} 0 H${L + 20} V9 H${L - 4} Z`, c.accentLo), 1.2);
  part(g, c, shaft, c.darkHi, null, 0);
  part(g, c, head, c.metal, () => fill(g, 'M2 0 H-14 V8 H2 Z', c.metalLo), 1.2);
  g.restore();
}

/** Chain along a quadratic curve from (x0, y0) to (x1, y1) with control point (cx, cy). Three strokes, whatever the length. */
export function drawChain(g, x0, y0, cx, cy, x1, y1, palette) {
  const p = { ...WEAPON_PALETTES.scythe, ...palette };
  g.save();
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1);
  g.lineCap = 'round';
  g.strokeStyle = p.ink; g.lineWidth = 6.4; g.stroke();
  g.lineCap = 'butt';
  g.setLineDash([5, 2]); g.strokeStyle = p.metal; g.lineWidth = 3.2; g.stroke();
  g.setLineDash([2.4, 4.6]); g.lineDashOffset = -1.3; g.strokeStyle = p.ink; g.lineWidth = 1.2; g.stroke();
  g.restore();
}

// ------------------------------------------------------------------------------------------------------------------ icons

/**
 * Stencil icons: flat pieces with gaps between them, so one colour is enough and they stay crisp at any size.
 * [rotation, scale, dx, dy, path]. After the transform an icon fills a 100 x 100 box centred on the origin.
 */
const ICONS = {
  unarmed: [0, 1, 0, 0, 'M-30 6 L-41 -13 Q-44 -20 -38 -23 Q-32 -25 -28 -19 L-21 -8 V-34 Q-21 -41 -14.5 -41 Q-8 -41 -8 -34 V-12 H-4.5 V-41 Q-4.5 -48 2 -48 Q8.5 -48 8.5 -41 V-12 H12 V-36 Q12 -43 18 -43 Q24.5 -43 24.5 -36 V-8 H28 V-24 Q28 -30 34 -30 Q40 -30 40 -24 V8 Q40 24 28 31 H-12 Q-22 24 -30 6 Z M-13 37 H29 V48 H-13 Z'],
  blade: [-45, 0.8, 0, 0, 'M-17 -13 L24 -15 L33 -24 Q53 -15 66 1 L30 -3 H-17 Z M-17 3 H30 L62 6 Q50 19 28 17 L-17 13 Z M-24 -31 Q-22 -14 -23 0 Q-22 17 -39 32 Q-36 15 -37 0 Q-37 -18 -24 -31 Z M-42 -7.5 V7.5 H-60 V-7.5 Z M-64 -10 V10 L-74 0 Z'],
  hammer: [-45, 0.72, -5, 5, 'M9 -44 H49 L55 -33 L51 -19 H7 L3 -33 Z M8 -13 H30 L22 1 L32 -2 L20 13 H8 Z M38 -13 H51 V13 H28 L46 -8 L34 -5 Z M9 44 H49 L55 33 L51 19 H7 L3 33 Z M2 -7 V7 H-62 V-7 Z M-67 -11 V11 L-80 0 Z'],
  lance: [-45, 0.74, 1, -1, 'M28 -3 V-13 Q38 -22 52 -16 L84 -3 Z M28 3 V13 Q38 22 52 16 L84 3 Z M22 -15 V15 L11 12 V-12 Z M6 -5.5 V5.5 H-72 V-5.5 Z M10 -16 Q12 -29 30 -35 Q24 -27 25 -20 L20 -20 Z M6 11 Q-2 27 -26 23 L-19 32 L-28 43 Q4 41 18 19 Z'],
  fists: [-20, 2.3, 4, 1, 'M-25 -15.5 L-20.6 -14.2 Q-23 0 -20.6 14.2 L-25 15.5 Q-28 0 -25 -15.5 Z M-18 -12.8 L-12.8 -10.6 V10.8 L-18 12.8 Q-20.2 0 -18 -12.8 Z M-10.6 -8.2 L-6.2 -14.2 L5.6 -15.6 L7.6 -8.4 L-3.2 -4.8 L-10.6 -3.4 Z M7.8 -15.4 L13.4 -14.6 L17.4 -9.8 L16.2 -7.4 L9.8 -7.4 Z M9.8 -5.2 L16.4 -5.2 L18.6 -1.8 L17 0.8 L9.8 0.8 Z M9.8 3 L17.2 3 L17.8 6.2 L13.2 9.6 L11.4 8.6 Z M-10.6 -1 L0.4 -3.2 L7.4 -1.4 L9.4 4.6 L6 8.8 L-10.6 8.8 Z M-10.6 11 L9 11 L6 14.8 L-5 14.8 Z'],
  bow: [-45, 0.74, 2, -2, 'M-16 -62 L-4 -62 Q34 -38 37 -6 H24 Q20 -32 -12 -50 Z M-16 62 L-4 62 Q34 38 37 6 H24 Q20 32 -12 50 Z M-17 -55 L-11 -51 L-36 -5 H-43 Z M-17 55 L-11 51 L-36 5 H-43 Z M-44 -3.5 H46 V3.5 H-44 Z M48 -13 L74 0 L48 13 L52 0 Z'],
  scythe: [0, 1, 0, 0, 'M-15.9 -33 Q1 -50.7 23.1 -46.3 Q47.8 -38.5 47.8 -11.7 Q46.5 14.3 23.1 22.1 Q8.8 25.5 -5.5 19.2 L-1.6 4.4 Q10.1 8.6 19.2 3.1 Q30.1 -3.9 28 -17.4 Q24.9 -30.7 8.8 -33.3 Q-2.9 -35.1 -15.9 -33 Z M42 -44 L50 -50 L48 -36 Z M-3.5 -15 Q6 -15 6 -5.5 Q6 4 -3.5 4 Q-13 4 -13 -5.5 Q-13 -15 -3.5 -15 Z M-3.5 -9 Q0 -9 0 -5.5 Q0 -2 -3.5 -2 Q-7 -2 -7 -5.5 Q-7 -9 -3.5 -9 Z M-15 1 L-9 7 L-17 15 L-23 9 Z M-27 11 L-19 19 L-41 41 L-49 33 Z M-51 37 L-45 43 L-50 50 L-52 48 Z'],
  echo: [0, 1, 0, 0, 'M-2 -14 L-13 -6 L-2 48 Z M2 -14 L13 -6 L2 48 Z M-16 -10 L-27 -19 L-48 -14 L-30 -5 Z M16 -10 L27 -19 L48 -14 L30 -5 Z M0 -20 L7 -28 L0 -44 L-7 -28 Z M0 -47 L3 -49 L0 -52 L-3 -49 Z'],
  bomb: [0, 1, 0, 0, 'M-20 -14 Q-14 -19 -6 -20 V-28 H14 V-19 Q34 -12 35 12 Q35 47 1 47 Q-33 47 -33 12 Q-33 -4 -24 -11 Z M-24 12 H-16 Q-16 -1 -6 -6 L-9 -13 Q-24 -6 -24 12 Z M1 -33 Q2 -43 13 -44 L12 -38 Q8 -37 7.5 -33 Z M26 -52 L28.5 -44 L37 -46 L31.5 -39.5 L38 -34 L29 -34.5 L26 -26 L23 -34.5 L15 -35 L21 -40 L17 -47 L24 -44.5 Z'],
  orb: [0, 1, 0, 0, 'M-6.1 -26.3 Q-4.2 -39.8 11.2 -48.7 Q5 -35.6 5.6 -26.4 L12.3 -24.1 Q22.4 -33.2 35.1 -26.5 Q26.8 -24.1 21.3 -16.6 L24.9 -10.5 Q38.5 -11 49.9 2.6 Q36 -1.3 27 0.9 L25.8 7.9 Q36.5 16.3 36.6 34.1 Q28.4 22.2 20.1 18.1 L14.7 22.6 Q17.5 36 5.4 43.7 Q7.5 35.2 3.8 26.7 L-3.3 26.8 Q-9.7 38.8 -27.2 41.9 Q-16.9 31.8 -14.3 22.9 L-19.7 18.4 Q-32.4 23.5 -47.8 14.6 Q-33.4 13.5 -25.7 8.3 L-27 1.4 Q-39.9 -2.8 -40.5 -17.2 Q-34.2 -11.1 -25 -10.1 L-21.6 -16.2 Q-28.8 -27.8 -22.7 -44.6 Q-19.1 -30.5 -12.7 -23.8 Z M-21 -11 Q0 -22 20.5 -9 L21.5 -3 Q0 -15 -22.5 -5 Z M-22 4.5 Q-2 -5.5 21 7 L18 12.5 Q-2 0.5 -20 11 Z M-12 17 Q-2 9.5 11 17 L5 21.5 Q-2 17.5 -7 21 Z'],
  mine: [0, 1, 0, 0, 'M-5 30 Q-45 26 -48 -24 L-38 -17 L-35 -33 L-26 -19 L-19 -31 L-14 -14 Q-8 4 -5 30 Z M5 30 Q45 26 48 -24 L38 -17 L35 -33 L26 -19 L19 -31 L14 -14 Q8 4 5 30 Z M0 -30 Q8 -18 8 -12 Q8 -4 0 -4 Q-8 -4 -8 -12 Q-8 -18 0 -30 Z M-2 35 Q-24 38 -36 28 Q-32 46 -2 46 Z M2 35 Q24 38 36 28 Q32 46 2 46 Z'],
};
export const ICON_IDS = Object.freeze(Object.keys(ICONS));

/**
 * Flat one-colour icon centred on the origin, inside a size x size box.
 * `what` is a weapon id, 'unarmed', 'echo', or a gadget id ('bomb', 'orb', 'mine').
 */
export function icon(g, what, size, color = '#FFF4DC') {
  const [rot, scale, dx, dy, d] = ICONS[what];
  g.save();
  g.scale(size / 100, size / 100); g.translate(dx, dy); g.rotate(rot * Math.PI / 180); g.scale(scale, scale);
  g.fillStyle = color; g.fill(P(d), 'evenodd');
  g.restore();
}
