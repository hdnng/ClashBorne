// Small pictures of fighters for HUD cards, bubbles and banners. Shows the real face as soon as characters can be drawn
// (src/render/fighter/actor.js), and the fighter's crest before that. Every picture is drawn once and then reused.
import { createActor } from './links.js';
import { crest } from './crests.js';
import { sprites } from './draw.js';

/** What a portrait shows: the middle of the picture relative to the centre of the skull, and the height of the cut-out, all in wu. */
const FRAME = {
  default: { x: 1, y: 7, size: 68 },
  sorrel: { x: 0, y: -8, size: 88 },          // room for the ears
  maelis: { x: 0, y: 2, size: 74 },
  tavi: { x: -2, y: -2, size: 78 },
  oriane: { x: 1, y: -2, size: 80 },
};
const head = { x: 0, y: 0 };
/** Clip that gives each mood, and the tick at which its expression is strongest. */
// The four pictures of a fighter lie side by side on one canvas.
const MOODS = { neutral: ['idle', 12], hurt: ['hurtLight', 3], ko: ['ko', 10], happy: ['taunt', 40] };
const ORDER = Object.keys(MOODS), SIZE = 96;

/** Paint all moods of one fighter. Takes a moment, so do it behind the curtain; one actor poses for every picture. */
export const preparePortraits = (charId, color) => sprites.get(`portrait-${charId}-${color}`, SIZE * ORDER.length, SIZE, g => {
  const frame = FRAME[charId] ?? FRAME.default, k = SIZE / frame.size, actor = createActor({ charId, color, weapon: 'unarmed', detail: Math.min(4, k * sprites.scale), lazy: true });
  ORDER.forEach((mood, n) => {
    const [clip, ticks] = MOODS[mood], mid = (n + 0.5) * SIZE;
    if (!actor) { crest(g, charId, mid, SIZE / 2, SIZE * 0.9, { line: 5.5 }); return; }
    actor.setFace(1);
    actor.play(clip);
    for (let i = 0; i < ticks; i++) actor.update();
    actor.view.point('head', 1, head);
    const { x, y } = actor.view.anim;
    g.save();
    g.beginPath(); g.rect(n * SIZE, 0, SIZE, SIZE); g.clip(); // an elbow must not reach into the next picture
    actor.draw(g, mid - (head.x - x + frame.x) * k, SIZE / 2 - (head.y - y + frame.y) * k, k, 1);
    g.restore();
  });
  actor?.dispose();
});

/**
 * Draw a portrait centred on (x, y).
 * @param {CanvasRenderingContext2D} g @param {string} charId @param {number} color palette index
 * @param {'neutral'|'hurt'|'ko'|'happy'} mood @param {number} size @param {boolean} [flip] look to the left
 */
export function drawPortrait(g, charId, color, mood, x, y, size, flip = false) {
  const { canvas } = preparePortraits(charId, color), w = canvas.width / ORDER.length, sx = ORDER.indexOf(mood) * w;
  if (!flip) { g.drawImage(canvas, sx, 0, w, canvas.height, x - size / 2, y - size / 2, size, size); return; }
  g.save();
  g.translate(x, y);
  g.scale(-1, 1);
  g.drawImage(canvas, sx, 0, w, canvas.height, -size / 2, -size / 2, size, size);
  g.restore();
}
