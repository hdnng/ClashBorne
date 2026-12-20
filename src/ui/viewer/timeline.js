// The timeline of the Animation Viewer. One cell per tick, coloured by what the fighter is doing, and below it everything that happens on those
// ticks: hit windows, key poses, speed and motion keys, cues. For walk and run: one cycle with both legs and the measured slip of the feet.
//
// Everything except the playhead is painted once per take into a picture of its own. A running animation then only costs that picture and a line.
import { Widget } from '../widgets.js';
import { slab, text, textWidth } from '../draw.js';
import { C, F, SLANT, blend, clamp01, fade, makeCanvas, mix } from '../theme.js';
import { HIT, SIDES, STEP_POSES, partColor, partName } from './looks.js';

const { abs, ceil, floor, hypot, max, min, round, PI } = Math;
/** Column for the names of the rows, and the widest a tick may get. */
const NAMES = 104, WIDEST = 27;
/** Largest slip of a planted foot that the project allows, in pixels per tick. One wu is one pixel at normal zoom. */
export const ALLOWED = 2;

/** Place of a moment of the move's phase axis (0-1 startup, 1-2 active, 2-3 recovery) on the ticks of a take. Charging stretches the startup. */
function tickOf(take, t) {
  const phase = min(2, floor(t)), list = take.frames, held = (k, p) => list[k].phase === p && !list[k].charging;
  let seen = 0; const want = (t - phase) * (take.lens[phase] ?? 1);
  for (let k = take.origin; k < list.length; k++) if (held(k, phase)) { if (seen >= want - 1e-6) return k; seen++; } else if (list[k].phase > phase) return k;
  return take.origin + seen;
}

/** Runs of ticks on which hit `i` of a list can connect, as the recording shows them. */
function windowOf(take, i, landed) {
  const on = take.frames.map((f, k) => (f.live.includes(i) && (f.phase === 2) === landed ? k : -1)).filter(k => k >= 0 && k < take.total);
  return on.length ? [on[0], on.at(-1) + 1] : null;
}

/** Key poses of a clip on the ticks of a take. */
function poseKeys(take) {
  const { clip } = take;
  if (!clip?.tracks || take.kind === 'scene' || take.kind === 'gait') return [];
  const all = new Set(); for (const k of clip.tracks) for (const t of k.t) if (t >= -1e-9 && t <= clip.frames + 1e-9) all.add(round(t * 1000) / 1000);
  return [...all].sort((a, b) => a - b).map(t => (clip.kind === 'attack' ? tickOf(take, min(t, 2.999)) : take.origin + t)).filter(k => k < take.total);
}

/** What the simulation reports, in one word. Attacks need none of it: their phases say the same. */
const NEWS = Object.freeze({ JUMP: 'jump', LAND: 'land', DASH: 'dash', SKID: 'skid', FASTFALL: 'fast-fall', DODGE: 'dodge', HIT: 'hit', BOUNCE: 'bounce', PROJECTILE: 'arrow', THROW: 'release' });
const sign = v => (v > 0 ? '+' : '') + String(round(v * 10) / 10);
/** A motion key in a few signs: what it sets or scales. */
const keyText = k => [k.vx !== undefined && `x ${sign(k.vx)}`, k.vy !== undefined && `y ${sign(-k.vy)}`, k.mul !== undefined && `×${k.mul}`, k.grav !== undefined && `g ${k.grav}`].filter(Boolean).join(' ');

/** Put texts next to their marks, and leave out those that would lie on top of the one before. */
function labels(g, list, size, y) {
  let free = -1e9;
  for (const { x, str, color } of list) {
    const w = textWidth(F.body(size, 600), str);
    if (x < free) continue;
    text(g, str, x, y, { size, font: s => F.body(s, 600), color, baseline: 'middle' }); free = x + w + 10;
  }
}

export class Timeline extends Widget {
  /** @param {{ onSeek: (t: number) => void, onStep: (d: number) => void, onToggle: () => void } & Partial<Widget>} o */
  constructor(o) { super({ take: null, t: 0, title: '', layer: null, hints: [['lr', 'Step']], ...o }); }

  /** @param {import('../../anim/take.js').Take} take @param {string} title  what the cells of a plain clip are called */
  show(take, title) { this.take = take; this.title = title; this.layer = null; }
  /** The browser has lost everything that was painted: the next frame paints the tracks again. */
  repaint() { this.layer = null; }

  // ── Geometry: time runs along the slant of the slab ───────────────────────────────────────────────────────────────────────────────────────

  get left() { return this.x + NAMES; }
  get span() { return this.w - NAMES - this.h * SLANT - 14; }
  get gait() { return this.take?.kind === 'gait'; }
  /** Ticks shown at once: one repetition. */
  get ticks() { const { take } = this; return take.kind === 'loop' ? take.lap : take.total; }
  get pitch() { return min(WIDEST, this.span / ceil(this.ticks)); }
  lean(y) { return (this.y + this.h - y) * SLANT; }

  /** Where the playhead stands, as a distance from the left end of the track. */
  place(t) {
    const { take } = this;
    if (!this.gait) { const n = this.ticks; return ((((t % n) + n) % n) + 0.5) * this.pitch; }
    const at = take.at(t, { i: 0, alpha: 0, lap: 0 }), f = take.frames[at.i], before = take.frames[at.i - 1]?.p ?? f.p, p = mix(before > f.p ? before - 1 : before, f.p, at.alpha);
    return (p - floor(p)) * this.span;
  }

  /** The tick under a point, in the repetition that is running now. */
  timeAt(px, py) {
    const { take, t } = this, d = px - this.left - this.lean(py);
    if (!this.gait) { const n = this.ticks; return floor(t / n) * n + min(ceil(n) - 1, max(0, floor(d / this.pitch))); }
    const p = clamp01(d / this.span), base = floor(t / take.total) * take.total, lap = floor((t - base) / take.lap), from = ceil(lap * take.lap), to = min(take.frames.length - 2, floor((lap + 1) * take.lap));
    let best = from; for (let k = from; k <= to; k++) if (abs(take.frames[k].p - p) < abs(take.frames[best].p - p)) best = k;
    return base + best;
  }

  contains(px, py) { return py >= this.y && py < this.y + this.h && px >= this.x + this.lean(py) && px < this.x + this.w - this.h * SLANT + this.lean(py); }
  action(a) {
    if (a.type === 'left' || a.type === 'right') { this.onStep(a.type === 'right' ? 1 : -1); return true; }
    if (a.type === 'ok') { if (!a.repeat) this.onToggle(); return true; }
    return false;
  }
  pointer(kind, px, py) { if (kind !== 'up' && this.take) this.onSeek(this.timeAt(px, py)); }

  // ── Drawing ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  draw(g, alpha) {
    const { x, y, w, h, take } = this, f = clamp01(this.focus.at(alpha)), scale = this.screen.app.scale;
    if (f > 0.01) slab(g, x - 5, y + 4, w, h, { fill: C.coral, alpha: f });
    slab(g, x, y, w, h, { fill: C.ink, alpha: 0.9, edge: f > 0.01 ? blend(C.ink, C.gold, f) : '', edgeW: 2 * f });
    if (!take) return;
    if (!this.layer || this.layer.scale !== scale) { this.layer = makeCanvas(w, h, scale); this.layer.g.translate(-x, -y); (this.gait ? this.paintGait : this.paintTicks).call(this, this.layer.g); }
    g.drawImage(this.layer.canvas, x, y, w, h);
    this.drawHead(g, f);
  }

  drawHead(g, f) {
    const d = this.left + this.place(this.t), { y, h } = this, top = y - 5, bottom = y + h + 1, X = py => d + this.lean(py), color = blend(C.paper, C.gold, f);
    const line = (w, c) => { g.beginPath(); g.moveTo(X(top) - w, top); g.lineTo(X(top) + w, top); g.lineTo(X(bottom) + w, bottom); g.lineTo(X(bottom) - w, bottom); g.closePath(); g.fillStyle = c; g.fill(); };
    if (!this.gait && this.pitch > 5) { const a = this.rows.cells, b = a + this.rows.cellH, p = this.pitch / 2 - 0.7; g.beginPath(); g.moveTo(X(a) - p, a); g.lineTo(X(a) + p, a); g.lineTo(X(b) + p, b); g.lineTo(X(b) - p, b); g.closePath(); g.fillStyle = fade('#FFFFFF', 0.5); g.fill(); }
    line(2.6, C.ink); line(1.2, color);
    for (const [r, c] of [[9.5, C.ink], [7, color]]) { g.beginPath(); g.moveTo(X(top) - r, top - r * 0.7); g.lineTo(X(top) + r * 1.1, top - r * 0.7); g.lineTo(X(top) + r * 0.9, top + 3); g.lineTo(X(top), top + r * 1.35); g.lineTo(X(top) - r, top + 3); g.closePath(); g.fillStyle = c; g.fill(); }
  }

  name(g, str, yc) { text(g, str, this.x + this.lean(yc) + 22, yc, { size: 13, font: s => F.body(s, 600), color: C.mute, baseline: 'middle', max: NAMES - 30 }); }

  /** A bar that leans like everything else, from distance a to b along the track. */
  bar(g, a, b, y, h) { const l = this.left, p = this.lean(y), q = this.lean(y + h); g.moveTo(l + a + p, y); g.lineTo(l + b + p, y); g.lineTo(l + b + q, y + h); g.lineTo(l + a + q, y + h); g.closePath(); }

  paintTicks(g) {
    const { take, pitch, ticks, y, h, left } = this, n = ceil(ticks), cells = y + 24, cellH = 23, X = (k, py) => left + k * pitch + this.lean(py);
    this.rows = { cells, cellH };
    this.name(g, 'Phase', cells + cellH / 2);

    // Cells. Ticks that a hit saves are paler.
    const spared = take.kind === 'move' ? take.recoveryHit : Infinity, cut = pitch > 3.4 ? min(1.6, pitch * 0.16) : 0, parts = take.parts.filter(p => p.from < n);
    let free = -1e9;
    for (const [i, { id, from, to }] of parts.entries()) {
      const color = partColor(id), last = min(to, n), next = parts[i + 1];
      for (const pale of [false, true]) {
        g.beginPath();
        for (let k = from; k < last; k++) if ((id === 'recovery' && k - from >= spared) === pale) this.bar(g, k * pitch, (k + 1) * pitch - cut, cells, cellH);
        g.globalAlpha = pale ? 0.55 : 1; g.fillStyle = color; g.fill(); g.globalAlpha = 1;
      }
      // The name if it fits over its block, else only the number of ticks. It may lean over into a long neighbour, whose name then moves to the right.
      if (last - from < 2) continue;
      const name = id === 'clip' ? this.title : partName(id), count = String(last - from), x = max(X(from, y + 14), free), spare = next && (next.to - next.from) * pitch > 150 && id !== 'idle' ? 46 : 12, room = X(last, y + 14) + spare - x, font = s => F.body(s, 600);
      const str = [id === 'recovery' && spared < last - from ? `${name} ${count}, ${spared} after a hit` : '', `${name} ${count}`, id === 'idle' ? '' : count].find(s => s && textWidth(font(13), s) < room);
      if (str) free = x + text(g, str, x, y + 18, { size: 13, font, color: id === 'idle' ? C.mute : blend(color, '#FFFFFF', 0.35) }) + 8;
    }

    // Numbers count from the first tick of the move, so what lies before it is negative.
    const step = [1, 2, 5, 10, 20, 50].find(s => s * pitch >= 25) ?? 100, ry = cells + cellH + 9;
    for (let k = take.origin % step; k < n; k += step) text(g, String(k - take.origin), X(k + 0.5, ry), ry, { size: 11, font: F.body, color: C.mute, align: 'center', baseline: 'middle' });

    const rows = [this.hitsRow(take), this.posesRow(take), this.motionRow(take), this.cuesRow(take, n)].filter(Boolean), y0 = ry + 8, rowH = min(rows.length > 1 ? 24 : 32, (y + h - 5 - y0) / max(1, rows.length));
    rows.forEach(([name, paint], i) => {
      const top = y0 + i * rowH;
      g.beginPath(); this.bar(g, 0, n * pitch, top + rowH - 1.5, 1); g.fillStyle = fade(C.paper, 0.1); g.fill();
      this.name(g, name, top + rowH / 2); paint(g, top, rowH, X, pitch);
    });
  }

  hitsRow(take) {
    const list = [...(take.move?.hits ?? []).map((hit, i) => [hit, windowOf(take, i, false)]), ...(take.move?.landHits ?? []).map((hit, i) => [hit, windowOf(take, i, true)])].filter(h => h[1]);
    const shots = (take.move?.projectiles ?? []).map(p => [p.hit, tickOf(take, p.t)]);
    if (!list.length && !shots.length) return null;
    return ['Hits', (g, top, h, X, pitch) => {
      const ends = []; // hits that overlap share the height
      const placed = list.map(([hit, [a, b]]) => { let lane = ends.findIndex(e => e <= a); if (lane < 0) lane = ends.length; ends[lane] = b; return { hit, a, b, lane }; }), lanes = max(1, ends.length), lh = (h - 5) / lanes;
      g.beginPath(); for (const { a, b, lane } of placed) this.bar(g, a * pitch, b * pitch - 1.6, top + 2 + lane * lh, lh - (lanes > 1 ? 1 : 0)); g.fillStyle = HIT; g.fill();
      const size = min(13, lh + 2), yc = lane => top + 2 + (lane + 0.5) * lh;
      if (lanes === 1) for (const { hit, a, b, lane } of placed) {
        const str = String(hit.dmg), wide = (b - a) * pitch > textWidth(F.body(size, 700), str) + 6;
        text(g, str, wide ? X((a + b) / 2, yc(lane)) : X(b, yc(lane)) + 4, yc(lane) + 0.5, { size, font: s => F.body(s, 700), color: wide ? C.ink : HIT, align: wide ? 'center' : 'left', baseline: 'middle' });
      } else if (placed.length) text(g, [...new Set(placed.map(({ hit }) => hit.dmg))].join(' or '), X(max(...placed.map(q => q.b)), top + h / 2) + 5, top + h / 2, { size: 13, font: s => F.body(s, 700), color: blend(HIT, '#FFFFFF', 0.25), baseline: 'middle' }); // sweet and sour spot
      for (const [hit, k] of shots) { // an arrow leaves the string
        const x = X(k, top + h / 2), yc0 = top + h / 2 - 0.5;
        g.beginPath(); g.rect(x, yc0 - 1, 16, 2); g.moveTo(x + 15, yc0 - 5); g.lineTo(x + 24, yc0); g.lineTo(x + 15, yc0 + 5); g.fillStyle = HIT; g.fill();
        text(g, String(hit.dmg), x + 30, yc0 + 1, { size: 13, font: s => F.body(s, 700), color: HIT, baseline: 'middle' });
      }
    }];
  }

  posesRow(take) {
    const keys = poseKeys(take);
    return keys.length ? ['Key poses', (g, top, h, X) => { const yc = top + h / 2 - 0.5; g.beginPath(); for (const k of keys) { const x = X(k + 0.5, yc); g.moveTo(x, yc - 5); g.lineTo(x + 5, yc); g.lineTo(x, yc + 5); g.lineTo(x - 5, yc); g.closePath(); } g.fillStyle = C.paper; g.fill(); }] : null;
  }

  motionRow(take) {
    const list = take.frames.slice(0, ceil(this.ticks)), speed = list.map(f => hypot(f.vx, f.vy)), top0 = max(...speed), keys = take.move?.motion ?? [];
    if (take.kind === 'loop' || (top0 < 0.05 && !keys.length)) return null;
    return ['Speed', (g, top, h, X) => {
      const base = top + h - 2, peak = max(6, top0), at = k => base - speed[k] / peak * (h - 5);
      g.beginPath(); g.moveTo(X(0, base), base); speed.forEach((_, k) => { g.lineTo(X(k, at(k)), at(k)); g.lineTo(X(k + 1, at(k)), at(k)); }); g.lineTo(X(speed.length, base), base); g.closePath(); g.fillStyle = fade('#7FA4FF', 0.5); g.fill();
      const yc = top + h / 2 - 0.5, marks = keys.map(key => ({ x: X(tickOf(take, key.t) + 0.5, yc), str: keyText(key) }));
      g.beginPath(); for (const { x } of marks) { g.moveTo(x, yc - 5.5); g.lineTo(x + 5.5, yc); g.lineTo(x, yc + 5.5); g.lineTo(x - 5.5, yc); g.closePath(); } g.fillStyle = C.teal; g.fill();
      labels(g, marks.map(m => ({ x: m.x + 10, str: m.str, color: C.paper })), 12, yc + 1);
      if (!marks.length) text(g, `${top0.toFixed(1)} at most`, X(speed.length, yc) - 10, yc - 1, { size: 12, font: s => F.body(s, 600), color: C.paper, align: 'right', baseline: 'middle' });
    }];
  }

  cuesRow(take, n) {
    const list = take.frames.slice(0, n).flatMap((f, k) => f.events.filter(e => e.cue || (NEWS[e.type] && (take.kind === 'scene' || e.type === 'PROJECTILE'))).map(e => ({ k, ...e })));
    if (!list.length) return null;
    return [take.kind === 'scene' ? 'Events' : 'Cues', (g, top, h, X) => {
      const yc = top + h / 2 - 0.5, groups = []; // what happens on the same tick stands side by side and shares one name
      for (const e of list) { const last = groups.at(-1); if (last?.k === e.k) last.list.push(e); else groups.push({ k: e.k, list: [e] }); }
      for (const q of groups) { q.x0 = X(q.k + 0.5, yc); q.x1 = q.x0 + 14 * (q.list.length - 1); q.list.forEach((e, i) => cueMark(g, e, q.x0 + 14 * i, yc)); }
      let free = -1e9; // a name stands behind its marks, or in front of them when the next ones are too close
      groups.forEach((q, i) => {
        const str = cueName(q.list), w = str ? textWidth(F.body(12, 600), str) : 0, next = groups[i + 1]?.x0 ?? 1e9, x = q.x1 + 11 + w < next - 8 ? q.x1 + 11 : q.x0 - 10 - w;
        if (str && x > max(free, (groups[i - 1]?.x1 ?? -1e9) + 8)) { text(g, str, x, yc + 1, { size: 12, font: s => F.body(s, 600), color: q.list.some(e => !e.cue) ? C.paper : C.mute, baseline: 'middle' }); free = x + w + 6; }
      });
    }];
  }

  /** One cycle of walk or run. Near leg above, far leg below: filled while the foot carries weight, a curve of its height while it swings. */
  paintGait(g) {
    const { take, span, y, left } = this, { cycle } = take, X = (p, py) => left + p * span + this.lean(py), highest = max(...cycle.lift[0], ...cycle.lift[1], 1), bar = 23, font = s => F.body(s, 600);
    for (let side = 0; side < 2; side++) {
      const top = y + 20 + side * 40, base = top + bar, color = SIDES[side], light = blend(color, '#FFFFFF', 0.4), lift = cycle.lift[side], shift = side * 0.5, n = lift.length - 1;
      this.name(g, side ? 'Far leg' : 'Near leg', top + bar / 2);
      g.beginPath(); this.bar(g, 0, span, top, bar); g.fillStyle = fade(C.paper, 0.07); g.fill();
      g.beginPath(); for (const a of [shift - 1, shift]) { const from = max(0, a), to = min(1, a + cycle.duty); if (to > from) this.bar(g, from * span, to * span, top, bar); } g.fillStyle = color; g.fill();
      g.beginPath(); g.moveTo(X(0, base), base); for (let i = 0; i <= n; i++) { const h = lift[i] / highest * (bar - 3); g.lineTo(X(i / n, base - h), base - h); } g.lineTo(X(1, base), base); g.closePath(); g.fillStyle = fade(light, 0.75); g.fill();
      // Words go into the widest space between two marks that does not run over the end of the bar.
      const stops = [...STEP_POSES.map(([id]) => cycle.poses[id]).filter(p => p < cycle.duty), cycle.duty].sort((a, b) => a - b), spaces = stops.slice(1).map((to, i) => [(stops[i] + shift) % 1, to - stops[i]]).filter(([from, w]) => from + w <= 1).sort((a, b) => b[1] - a[1]);
      if (spaces.length && spaces[0][1] * span > 104) text(g, 'on the ground', X(spaces[0][0] + spaces[0][1] / 2, top + bar / 2), top + bar / 2 + 1, { size: 13, font: s => F.body(s, 700), color: side ? C.paper : C.ink, align: 'center', baseline: 'middle' });
      const marks = STEP_POSES.map(([id, label]) => ({ p: (cycle.poses[id] + shift) % 1, label }));
      g.beginPath(); for (const { p } of marks) this.bar(g, p * span - 1, p * span + 1, top - 4, bar + 4); g.fillStyle = C.paper; g.fill();
      for (const { p, label } of marks) text(g, label, X(p, top - 10) + 4, top - 8, { size: 13, font, color: light, baseline: 'middle' });
    }
    const ry = y + 91, lap = take.lap, step = [1, 2, 5, 10].find(s => s / lap * span >= 34) ?? 20;
    for (let k = 0; (lap - k) / lap * span > 74; k += step) text(g, String(k), X(k / lap, ry), ry, { size: 11, font: F.body, color: C.mute, align: 'center', baseline: 'middle' });
    text(g, `${lap.toFixed(1)} ticks`, X(1, ry) + 2, ry, { size: 11, font: F.body, color: C.mute, align: 'right', baseline: 'middle' });

    // Slip of the planted feet against the limit. The line is meant to lie on the floor.
    const top = y + 99, h = 17, base = top + h, n = cycle.drift[0].length - 1, worst = i => max(cycle.drift[0][i], cycle.drift[1][i]);
    this.name(g, 'Foot slip', top + h / 2);
    g.beginPath(); this.bar(g, 0, span, top, h); g.fillStyle = fade(C.teal, 0.14); g.fill();
    g.beginPath(); this.bar(g, 0, span, top, 1.4); g.fillStyle = C.coral; g.fill();
    g.beginPath(); g.moveTo(X(0, base), base); for (let i = 0; i <= n; i++) { const d = max(1.2, min(1, worst(i) / ALLOWED) * h); g.lineTo(X(i / n, base - d), base - d); } g.lineTo(X(1, base), base); g.closePath(); g.fillStyle = C.teal; g.fill();
    text(g, `limit ${ALLOWED} px`, X(0, top + 8) + 8, top + 8.5, { size: 12, font, color: blend(C.coral, '#FFFFFF', 0.35), baseline: 'middle' });
    text(g, `measured: ${take.drift.toFixed(2)} px at most`, X(1, top + 8) - 8, top + 8.5, { size: 12, font, color: blend(C.teal, '#FFFFFF', 0.45), align: 'right', baseline: 'middle' });
  }
}

/** The word for a group of cues: what the simulation says, then effects, then sounds. A footprint needs no word. */
function cueName(list) {
  const named = list.filter(e => e.cue && e.cue !== 'footstep' && e.name), rank = e => (e.cue === 'fx' ? 0 : e.name.startsWith('sig.') ? 1 : 2);
  return NEWS[list.find(e => !e.cue)?.type] ?? named.sort((a, b) => rank(a) - rank(b))[0]?.name ?? '';
}

/** One small picture per kind of cue. */
function cueMark(g, e, x, y) {
  g.beginPath();
  if (!e.cue) { g.moveTo(x - 4, y - 6); g.lineTo(x + 6, y); g.lineTo(x - 4, y + 6); g.closePath(); g.fillStyle = C.paper; } else if (e.cue === 'footstep') { g.ellipse(x - 3.4, y, 2.3, 2.6, 0, 0, PI * 2); g.ellipse(x + 2.6, y, 4, 3.2, 0, 0, PI * 2); g.fillStyle = SIDES[/F$/.test(e.foot) ? 1 : 0]; } else if (e.cue === 'sfx') {
    g.moveTo(x - 6, y - 2.4); g.lineTo(x - 3, y - 2.4); g.lineTo(x + 1.5, y - 6); g.lineTo(x + 1.5, y + 6); g.lineTo(x - 3, y + 2.4); g.lineTo(x - 6, y + 2.4); g.closePath(); g.rect(x + 3.6, y - 3, 1.8, 6); g.fillStyle = C.sky;
  } else if (e.cue === 'fx') { for (let i = 0; i < 8; i++) { const r = i & 1 ? 2.4 : 7, a = i * PI / 4; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fillStyle = C.teal; } else { g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); g.fillStyle = HIT; }
  g.fill();
}
