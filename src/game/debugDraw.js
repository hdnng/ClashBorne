// Collision overlay: hurt capsules, hit capsules, platforms and blast zones, in world space.
import { ST } from '../sim/constants.js';
import { activeHitShapes, hurtShape } from '../sim/combat.js';

const hurt = [], hits = [];

function capsule(ctx, x0, y0, x1, y1, r) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.arc(x0, y0, r, a + Math.PI / 2, a + Math.PI * 1.5);
  ctx.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2);
  ctx.closePath();
}

export function drawDebugShapes(ctx, m, alpha) {
  ctx.save();
  ctx.lineWidth = 2;
  for (const p of m.stage.platforms) {
    if (!p.active) continue;
    ctx.strokeStyle = p.solid ? 'rgba(88,183,255,.9)' : 'rgba(31,200,180,.9)';
    ctx.strokeRect(p.x0, p.y, p.x1 - p.x0, p.solid ? p.h : 4);
  }
  const b = m.stage.data.blast;
  ctx.strokeStyle = 'rgba(255,90,78,.8)';
  ctx.setLineDash([18, 12]);
  ctx.strokeRect(b.l, b.t, b.r - b.l, b.b - b.t);
  ctx.setLineDash([]);
  for (const f of m.fighters) {
    if (f.out || f.state === ST.KO) continue;
    ctx.save();
    ctx.translate((f.px - f.x) * (1 - alpha), (f.py - f.y) * (1 - alpha));
    hurtShape(f, hurt);
    capsule(ctx, hurt[0], hurt[1], hurt[2], hurt[3], hurt[4]);
    ctx.fillStyle = f.invuln > 0 ? 'rgba(88,183,255,.30)' : f.hitstun > 0 ? 'rgba(255,184,56,.35)' : 'rgba(91,214,107,.28)';
    ctx.strokeStyle = f.invuln > 0 ? '#58B7FF' : f.hitstun > 0 ? '#FFB938' : '#5BD66B';
    ctx.fill(); ctx.stroke();
    activeHitShapes(m, f, hits);
    ctx.fillStyle = 'rgba(255,60,60,.40)'; ctx.strokeStyle = '#FF3C3C';
    for (const h of hits) { capsule(ctx, h[0], h[1], h[2], h[3], h[4]); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,60,60,.40)'; ctx.strokeStyle = '#FF3C3C';
  for (const p of m.projectiles) {
    if (p.dead || p.stuck) continue;
    const s = Math.hypot(p.vx, p.vy) || 1;
    capsule(ctx, p.x - p.vx / s * p.len, p.y - p.vy / s * p.len, p.x, p.y, p.r);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
