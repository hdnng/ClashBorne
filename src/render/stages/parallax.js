// The geometry of depth. Pure maths, shared by the stage painters and the tests.
//
// A layer has a depth factor p: 1 is the plane the fighters stand on, 0 is infinitely far away, more than 1 is in front of them. Layer coordinates
// are screen px at zoom 1, with (0, 0) in the middle of the screen when the camera looks at (0, 0). Zooming behaves like moving a real camera forward: near
// layers grow quickly, far ones hardly at all. With that rule the part of a layer that can ever be seen does not depend on the zoom,
// so every canvas can be cut exactly to size (`layerBounds`).
import { VIEW_H, VIEW_W } from '../camera.js';

/** Scale of a layer at camera zoom `zoom`. */
export const layerZoom = (zoom, p) => 1 / (p / zoom + 1 - p);

/** Everything of a layer that can become visible inside the camera limits of a stage. */
export function layerBounds(limits, p, margin = 3) {
  const w = VIEW_W / 2 * (1 - p), h = VIEW_H / 2 * (1 - p);
  return { x0: limits.l * p - w - margin, x1: limits.r * p + w + margin, y0: limits.t * p - h - margin, y1: limits.b * p + h + margin };
}

/** Save the context and switch it from screen px to the coordinates of layer p. Returns the layer zoom. Pair with ctx.restore(). */
export function enterLayer(ctx, cam, p) {
  const k = layerZoom(cam.zoom, p);
  ctx.save();
  ctx.transform(k, 0, 0, k, VIEW_W / 2 - cam.x * p * k, VIEW_H / 2 - cam.y * p * k);
  return k;
}
