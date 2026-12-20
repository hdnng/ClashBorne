// The mannequin: a development figure that shows everything the skin system can do, on the standard body. It also stands in for characters
// whose own art does not exist yet. Walk-through: docs/SKIN_GUIDE.md.
import { blob, eyes, limb, part, strand, trunk } from '../fighter/skin.js';
import { ellipse, smooth } from '../fighter/shapes.js';

// ── Head ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const SKULL = smooth([[-14, -5], [-11, -14], [0, -18], [11, -14], [16, -4], [16, 4], [12, 11], [5, 15.5], [-3, 14], [-9, 9], [-13, 3]]);

function drawHead(g) {
  g.form(SKULL, 'skin', { cel: 5 });
  // Ear, then the hair that falls around it.
  g.form(smooth([[-9.6, 0.4], [-6.4, -1.8], [-4, 0.4], [-4.8, 4], [-7.6, 6.4], [-9.8, 4]]), 'skin', { cel: 1.4, rim: 0 });
  g.line([[-9.4, 1], [-6.4, -0.8], [-5.2, 1.4], [-7.4, 4.4]], 1.3);
  const hair = smooth([
    [13.5, -8, 1], [15, -15], [7, -20], [9, -27, 1], [-1, -22], [-5, -28, 1], [-9, -20.5], [-19, -23, 1], [-16, -14], [-24, -11, 1], [-17, -5], [-21, 3, 1], [-13, 2.5],
    [-11, 8.5, 1], [-9.6, -0.5], [-6, -2.5, 1], [-4, -8], [0, -5.5, 1], [4, -10], [8, -6.5, 1], [10, -10],
  ]);
  g.form(hair, 'hair', { cel: 5.5, line: 1.5 });
  g.shine([[-8, -17.5], [-1, -18.6], [6, -16.6]], 2.6, { a: 0.5, color: '#FFD9A8' });
  g.line([[-9, -19], [-12, -13], [-13, -7]], 1.3);
  // Headband over the hair, knotted at the back.
  const band = smooth([[16.4, -9.5, 1], [15.8, -5.4, 1], [3, -8.6], [-9, -6.4], [-15.8, -1.4, 1], [-16.6, -6.4, 1], [-9, -11], [4, -13.2]]);
  g.form(band, 'accent', { cel: 1.4, line: 1.4, rim: 0 });
  g.form(ellipse(-16.5, -3.6, 3.2, 3.8, 20), 'accent', { cel: 1.4, line: 1.4, rim: 0 });
}

/** One painted eye. `open` 0..1. */
function eye(g, x, y, rx, ry, open = 1) {
  if (open <= 0.1) { g.line([[x - rx - 0.6, y + 0.6], [x, y + 2], [x + rx + 0.6, y + 0.4]], 1.7, { a: 1 }); return; }
  g.flat(ellipse(x, y, rx + 0.5, ry * open + 0.5), g.ink); g.flat(ellipse(x + 0.2, y + 0.3, rx - 0.5, ry * open - 0.7), '#FFFAEC');
  g.line([[x - rx - 0.9, y - ry * open * 0.55], [x - 0.4, y - ry * open - 0.5], [x + rx + 0.8, y - ry * open * 0.6]], 2, { a: 1 });
}
const X = (g, x, y) => { g.line([[x - 2.6, y - 2.8], [x + 2.6, y + 2.8]], 1.9, { a: 1, ends: [0.6, 0.6] }); g.line([[x + 2.6, y - 2.8], [x - 2.6, y + 2.8]], 1.9, { a: 1, ends: [0.6, 0.6] }); };

/** Faces are drawn around the same centre as the head. `blink` asks for closed lids. */
function drawFace(g, face, { blink }) {
  const open = blink ? 0 : 1;
  g.flat(ellipse(2.4, 7.2, 3, 1.9), 'blush', 0.55);
  g.line([[14.8, 1.8], [16.4, 4.6], [14.2, 5.4]], 1.2);
  if (face === 'neutral') {
    eye(g, 4.4, 0.6, 2.9, 4, open); eye(g, 12, 0.4, 2.2, 3.8, open);
    g.line([[1, -5.4], [4.4, -6.8], [7.6, -5.6]], 2, { a: 1 }); g.line([[10.2, -5.8], [12.6, -6.8], [14.8, -5.6]], 1.8, { a: 1 });
    g.line([[4.4, 8.6], [7.6, 9.8], [10.8, 8.4]], 1.8, { a: 1 });
  } else if (face === 'effort') {
    eye(g, 4.4, 1, 2.9, 3.2, open); eye(g, 12, 0.8, 2.2, 3, open);
    g.line([[0.4, -6.6], [4.4, -4.8], [8, -2.4]], 2.4, { a: 1 }); g.line([[10, -2.4], [12.4, -4.4], [15, -6]], 2.2, { a: 1 });
    const mouth = smooth([[3.6, 7.6, 1], [11.6, 6.8, 1], [11.2, 10.4], [7.6, 11.8], [4.2, 10.6]]);
    g.flat(mouth, '#FFFAEC'); g.line([[3.4, 7.6], [11.8, 6.8], [11.4, 10.6], [7.6, 12], [4, 10.6], [3.4, 7.4]], 1.4, { a: 1, ends: [1, 1] }); g.line([[4, 9.4], [11.4, 8.8]], 1);
  } else if (face === 'hurt') {
    g.line([[1.4, -2], [5.6, 0.6], [1.6, 3]], 2, { a: 1 }); g.line([[14.8, -1.8], [11, 0.6], [14.6, 2.8]], 1.9, { a: 1 });
    g.line([[1, -6], [4.6, -7.4], [8, -5]], 1.8, { a: 1 });
    const mouth = smooth([[4.6, 9.4], [7.6, 6.8], [10.8, 8.8], [9.8, 12.4], [5.8, 12.4]]);
    g.flat(mouth, '#7A2238'); g.line([[4.6, 9.4], [7.6, 6.8], [10.8, 8.8], [9.8, 12.4], [5.8, 12.4], [4.6, 9.4]], 1.4, { a: 1, ends: [1, 1] });
  } else if (face === 'ko') {
    X(g, 4.6, 0.6); X(g, 12.4, 0.4);
    g.flat(ellipse(7.8, 9.6, 2.6, 3), '#7A2238'); g.flat(ellipse(8.2, 11, 1.6, 1.2), '#E86A78');
  } else {
    g.line([[1.2, 1.8], [4.4, -2], [7.6, 1.6]], 2.1, { a: 1 }); g.line([[9.6, 1.6], [12.4, -2], [14.8, 1.4]], 1.9, { a: 1 });
    g.line([[1, -5.6], [4.4, -7.6], [7.8, -6]], 1.8, { a: 1 });
    const mouth = smooth([[3.2, 6.4, 1], [7.8, 7.6], [12.2, 6, 1], [10.6, 11.2], [6.6, 12.2]]);
    g.flat(mouth, '#7A2238'); g.within(mouth, () => { g.flat(ellipse(7.8, 12.2, 4, 2.6), '#E86A78'); g.flat(ellipse(7.8, 5.8, 5, 2), '#FFFAEC'); });
    g.line([[3, 6.2], [7.8, 7.6], [12.4, 5.8]], 1.5, { a: 1 });
  }
}

// ── Hands. +x runs along the fingers, for 'grip' along the handle with the fingers on the +y side ──────────────────────────────────────────

function drawHand(g, shape, { far }) {
  if (shape === 'grip') {
    g.form(smooth([[-6, -7], [3, -7.5], [7.4, -4.5], [8, 2], [7, 7], [0, 8.6], [-6.6, 7.4], [-8, 1]]), 'skin', { cel: 3.4 });
    for (const x of [-3.4, 0.2, 3.8]) g.line([[x - 0.4, 2.6], [x, 5.4], [x - 0.2, 8.2]], 1.3);
    if (far) g.line([[-6.6, 2.4], [0, 1.6], [7, 2.2]], 1.3); else g.form(smooth([[1.4, -6.6], [6, -6], [8.6, -2.6], [7.2, -0.6], [3, -2.2]]), 'skin', { cel: 1.2, line: 1.2, rim: 0 });
  } else if (shape === 'fist') {
    g.form(smooth([[-6.4, -6], [1, -7.6], [7.4, -6], [9.4, -1], [8.6, 4.8], [2, 7.8], [-5.4, 6.4], [-7.6, 0]]), 'skin', { cel: 3.4 });
    for (const y of [-2.6, 1, 4.4]) g.line([[4.2, y - 0.2], [6.8, y], [9, y + 0.5]], 1.3);
    g.form(smooth([[-1, 2], [4, 1.8], [5.6, 4.4], [2.6, 6.8], [-2, 6]]), 'skin', { cel: 1.2, line: 1.2, rim: 0 });
  } else if (shape === 'open') {
    g.form(smooth([
      [-6.4, -5], [0, -6.6], [5, -10.4], [8, -9.6], [6.4, -5.6], [12.6, -6.4], [13.6, -3.8], [7.6, -1.8], [13.8, -0.6], [13.4, 2.2], [7.2, 1.6], [11, 4.8], [9, 6.8], [3.4, 5], [1.2, 9.4], [-1.8, 9], [-2.4, 5.4], [-6.8, 4.6], [-8, 0],
    ]), 'skin', { cel: 2.4 });
  } else if (shape === 'point') {
    g.form(smooth([[-6.4, -6], [1, -7.4], [6, -6.4], [15.4, -5.8], [16.6, -3.6], [15, -1.8], [7.6, -1.6], [8.6, 3.6], [3, 7.4], [-5.4, 6.4], [-7.6, 0]]), 'skin', { cel: 3 });
    for (const y of [1.4, 4.6]) g.line([[3.4, y - 0.2], [6, y], [8, y + 0.4]], 1.3);
  } else {
    g.form(smooth([[-6.4, -5.2], [2, -6.6], [8.6, -4.6], [12.4, 0.4], [11, 4.2], [6.4, 4.8], [1.4, 7.2], [-5.6, 5.4], [-7.6, 0]]), 'skin', { cel: 3 });
    g.line([[4.4, -1], [8, 0.2], [11.4, 1.6]], 1.3); g.line([[3.4, 2], [6.8, 2.6], [10, 4]], 1.2);
  }
  g.ctx.globalCompositeOperation = 'source-atop';
  // Wrapped palm: the strap sits on top of whatever the hand does.
  if (shape !== 'grip') { g.form(smooth([[-9, -9, 1], [-2.6, -9, 1], [-1.8, 0], [-3, 9, 1], [-9, 9, 1]]), 'wrap', { cel: 0, volume: 0.3, rim: 0, line: 1.2 }); }
  g.ctx.globalCompositeOperation = 'source-over';
}

// ── Body ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const foot = side => {
  const f = `foot${side}`, t = `toe${side}`;
  return [
    blob({ color: 'boot', far: side === 'F', depth: 10, points: [
      { at: f, x: -5.6, y: -9 }, { at: f, x: 0.4, y: -10 }, { at: f, x: 6, y: -8.6 }, { at: f, x: 7.4, y: -2.6 }, { at: t, x: 2.4, y: -4.4 }, { at: t, x: 7, y: -1.4 }, { at: t, x: 7.6, y: 2.4 },
      { at: t, x: 0, y: 2.6 }, { at: f, x: 2, y: 6 }, { at: f, x: -6.6, y: 6 }, { at: f, x: -8.6, y: 1 },
    ] }),
    blob({ color: 'sole', far: side === 'F', depth: 3, rim: 0, line: 1.2, points: [
      { at: f, x: -8.4, y: 3.4 }, { at: f, x: 1, y: 3.8 }, { at: t, x: 0, y: 0.6 }, { at: t, x: 8, y: 0.6 }, { at: t, x: 7.8, y: 3.2, sharp: 1 }, { at: t, x: 0, y: 3.2 }, { at: f, x: 2, y: 6.4 }, { at: f, x: -7.6, y: 6.4, sharp: 1 },
    ] }),
  ];
};

const leg = side => limb('leg', side, [
  { color: 'wrap', w: [[0.55, 6.6, 7], [0.72, 6, 7], [0.9, 4.8, 5], [1, 4.8, 4.8]], u: [0.55, 1.02], marks: [{ u: 0.8, sag: 1.6 }, { u: 0.87, sag: -1.4 }, { u: 0.94, sag: 1.6 }] },
  { color: 'cloth2', w: [[0, 10.5, 11.5], [0.2, 11, 11.5], [0.48, 9.4, 8.6], [0.62, 9.6, 10], [0.74, 8.2, 8.6]], u: [0, 0.74], cap: ['round', 'flat'], line: 1.5, shine: [0.1, 0.4, 2.2] },
]);

const arm = side => limb('arm', side, [
  { color: 'skin', w: [[0, 7, 7.4], [0.25, 6, 6.6], [0.5, 5, 5.6], [0.66, 5.6, 5.8], [1, 4.2, 4.2]], u: [0, 1] },
  { color: 'wrap', w: [[0.62, 6.2, 6.4], [0.8, 5.8, 5.6], [0.98, 5, 5]], u: [0.62, 0.99], cap: ['flat', 'flat'], line: 1.4, marks: [{ u: 0.72, sag: 1.4 }, { u: 0.8, sag: -1.4 }, { u: 0.89, sag: 1.4 }] },
  { color: 'cloth', w: [[0, 8.4, 8.6], [0.18, 8.6, 8.8], [0.34, 8.6, 8.6]], u: [0, 0.34], cap: ['round', 'flat'], line: 1.5, shine: [0.05, 0.26, 2.2] },
]);

export default {
  palettes: [
    { skin: '#F2BE8E', blush: '#F07F62', hair: '#A8353A', cloth: '#1FA596', cloth2: '#3B4585', wrap: '#F4E3BF', accent: '#FFB938', boot: '#8B4A36', sole: '#4A2C3E' },
    { skin: '#C98A5E', blush: '#B4553F', hair: '#2C2A4E', cloth: '#E4573F', cloth2: '#57407E', wrap: '#EADFC8', accent: '#58CFEA', boot: '#4B4468', sole: '#2A2246' },
    { skin: '#F6D3B4', blush: '#EE8C86', hair: '#E8C65A', cloth: '#6C58C8', cloth2: '#394A63', wrap: '#E8EEF2', accent: '#FF7A66', boot: '#59617A', sole: '#2E3048' },
    { skin: '#8E5A45', blush: '#A8443C', hair: '#F0EDE2', cloth: '#D9A32E', cloth2: '#7C3650', wrap: '#E6D2B4', accent: '#4FC7A6', boot: '#5C3A2C', sole: '#2E1D2C' },
  ],

  chains: {
    tailA: { bone: 'head', x: -17, y: -3, n: 6, len: 6.2, angle: 160, curl: -6, stiff: 0.05, gravity: 0.34, drag: 0.1 },
    tailB: { bone: 'head', x: -17, y: -2, n: 5, len: 6, angle: 140, curl: -4, stiff: 0.04, gravity: 0.42, drag: 0.12 },
    sash: { bone: 'hips', x: -5, y: -5, yaw: 8, n: 4, len: 6.6, angle: 100, stiff: 0.07, gravity: 0.5, drag: 0.14 },
  },

  parts: {
    head: { bone: 'head', draw: drawHead },
    face: { bone: 'head', variants: 'face', inkless: true, turn: 4, draw: drawFace },
    hand: { variants: 'hand', draw: drawHand },
  },

  // Back to front. Every group gets one continuous contour.
  groups: [
    { id: 'back', items: [strand('tailB', { color: 'accent', far: true, w: [[0, 2.2], [0.5, 3.4], [1, 3]], cap: ['round', 'notch'] }), strand('tailA', { color: 'accent', w: [[0, 2.4], [0.5, 3.8], [1, 3.2]], cap: ['round', 'notch'] })] },
    { id: 'armF', items: [arm('F'), part('hand', { bone: 'handF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), ...foot('F')] },
    { id: 'legN', items: [trunk([{ color: 'cloth2', rim: 0, cel: 0.2, w: [[-0.2, 7.5, 8.5, 10], [-0.06, 10.6, 11.6, 13.6], [0.2, 9.4, 9.4, 12]], cap: ['round', 'flat'] }]), leg('N'), ...foot('N')] },
    { id: 'body', items: [
      blob({ color: 'skin', depth: 8, points: [{ at: 'neck', x: -5.6, y: 4 }, { at: 'neck', x: -5, y: -2 }, { at: 'head', x: -6, y: 10 }, { at: 'head', x: 5, y: 12 }, { at: 'neck', x: 5, y: -1 }, { at: 'neck', x: 6, y: 5 }] }),
      trunk([
        { color: 'cloth', w: [[-0.24, 12.4, 12, 15.6], [0, 10.6, 10.6, 13.6], [0.24, 9, 8.6, 11.8], [0.6, 12.8, 10.4, 15.4], [0.84, 11.6, 10.6, 15], [0.98, 7, 7.6, 9.4]], cap: ['flat', 'round'],
          panels: [{ az: [-16, 46], u: [0.6, 1], color: 'wrap', line: 1.4, cel: 0.2 }], seams: [{ az: 74, u: [-0.24, 0.04], width: 1.4 }] },
        { color: 'accent', u: [0.02, 0.2], w: [[0.02, 11, 11, 14.2], [0.2, 10, 9.8, 13]], cap: ['flat', 'flat'], line: 1.5, cel: 0.3, seams: [{ az: 30, width: 1.2 }] },
      ]),
      strand('sash', { color: 'accent', w: [[0, 2.4], [0.5, 3.6], [1, 4.4]], cap: ['round', 'notch'], line: 1.4 }),
    ] },
    { id: 'head', items: [part('head'), part('face'), eyes({ turn: 4, list: [{ x: 4.7, y: 0.9, r: 2.2, reach: 1.1 }, { x: 12.1, y: 0.7, r: 2, w: 0.7, reach: 0.9 }] })] },
    { id: 'armN', items: [arm('N'), part('hand', { bone: 'handN', side: 'N' })] },
  ],
};
