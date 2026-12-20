// Stages as seen by the rest of the game. See PLAN §7 for the contract.
import { getStage } from '../../data/stages/index.js';
import { VIEW_H, VIEW_W } from '../camera.js';
import { StageView } from './view.js';
import foundry from './foundry.js';
import lantern from './lantern.js';
import observatory from './observatory.js';
import sunspire from './sunspire.js';

const ART = { sunspire, observatory, foundry, lantern };

/**
 * Paint a stage and return its view.
 * Beyond the contract it has `bytes` (memory of the baked art) and `stage` (the StageState it shows; its own one while there is no match).
 * @param {string} stageId
 * @param {{ quality?: 'high'|'low' }} [options]   low: half the resolution and no secondary motion
 */
export function createStageView(stageId, { quality = 'high' } = {}) {
  return new StageView(getStage(stageId), ART[stageId], quality);
}

const thumbs = new Map();

/**
 * A live miniature of a stage in the rectangle 0, 0, w, h. It is the real stage, painted small: the first call per stage takes a moment
 * (`prepareStageThumb` does it ahead of time), later ones are cheap.
 */
export function drawStageThumb(ctx, stageId, w, h, tick) {
  const view = prepareStageThumb(stageId);
  if (tick !== view.seen) { view.seen = tick; view.update(null); }
  const { x, y, zoom } = view.art.thumb, s = Math.max(w / VIEW_W, h / VIEW_H);
  const cam = view.cam;
  cam.x = x + Math.sin(tick * 0.006) * 110; cam.y = y + Math.sin(tick * 0.0043) * 14; cam.zoom = zoom;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.translate(w / 2 - VIEW_W / 2 * s, h / 2 - VIEW_H / 2 * s);
  ctx.scale(s, s);
  view.drawBack(ctx, cam, 1);
  ctx.translate(VIEW_W / 2, VIEW_H / 2); ctx.scale(zoom, zoom); ctx.translate(-cam.x, -cam.y);
  view.drawStage(ctx, cam, 1);
  ctx.restore();
}

/** Paint the miniature of a stage now, for example one per frame behind a loading screen. */
export function prepareStageThumb(stageId) {
  let view = thumbs.get(stageId);
  if (!view) {
    view = new StageView(getStage(stageId), ART[stageId], 'thumb');
    view.cam = { x: 0, y: 0, zoom: 1 };
    thumbs.set(stageId, view);
  }
  return view;
}

/** Free the miniatures, for example when a match starts. They are painted again on demand. */
export function releaseStageThumbs() {
  for (const v of thumbs.values()) v.dispose();
  thumbs.clear();
}
