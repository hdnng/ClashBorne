// The numbers beside the picture: frame data of a move as this fighter gets it, what its hits do, and for walk and run how still the feet stand.
import { lettering, slab, text, wrap } from '../draw.js';
import { C, F, SLANT, blend, fade } from '../theme.js';
import { getCharacter, CHARACTERS } from '../../data/characters.js';
import { labelOf } from '../../anim/catalogue.js';
import { findClip } from '../../anim/library.js';
import { WEAPON_NAMES } from '../../sim/constants.js';
import { knockback } from '../../sim/combat.js';
import { HIT, STEP_POSES, partColor, partName } from './looks.js';
import { ALLOWED } from './timeline.js';

const { abs, ceil, cos, floor, max, min, round, sin, PI } = Math;
const bold = s => F.body(s, 600), num = (v, digits = 2) => String(+v.toFixed(digits));

/** A launch angle in words. Screen degrees: 0 forward, -90 up. */
function angleText({ mode, angle }) {
  if (mode === 'radial') return 'outward';
  if (mode === 'pull') return 'inward';
  const back = abs(angle) > 90, steep = round(back ? 180 - abs(angle) : abs(angle));
  if (steep === 90) return angle < 0 ? 'straight up' : 'straight down';
  if (steep === 0) return back ? 'backward' : 'forward';
  return `${steep}° ${angle < 0 ? 'up' : 'down'}${back ? ', back' : ''}`;
}

/** Who made this clip, in the words of somebody who plays the game. */
function sourceOf(charId, weapon, name) {
  const file = findClip(charId, weapon, name)?.[0];
  if (!file) return '';
  if (file === 'common') return 'Shared by all fighters';
  if (file in WEAPON_NAMES) return file === 'unarmed' ? 'Bare-handed moveset' : `${WEAPON_NAMES[file]} moveset`;
  return file === 'mannequin' ? 'Example from the guide' : `${CHARACTERS.find(c => c.id === file).short}’s own`;
}

/** Most pictures that fit below the numbers. */
const CARDS = 6;
/** The moments worth a picture: the four poses of a step, the stages of a scene, or an even choice. @returns {{ t: number, label: string }[]} */
function momentsOf(take) {
  const { kind, cycle, origin } = take;
  if (kind === 'gait') return STEP_POSES.map(([id, label]) => ({ t: cycle.poses[id] * take.lap, label }));
  const busy = take.parts.filter(p => !['idle', 'freeze'].includes(p.id));
  if (kind === 'scene' && busy.length > 2) return busy.slice(0, CARDS).map(p => ({ t: floor((p.from + p.to - 1) / 2), label: partName(p.id) }));
  const [from, to] = kind === 'scene' ? [busy[0]?.from ?? 0, min(take.total - 1, (busy.at(-1)?.to ?? take.total) + 6)] : kind === 'loop' ? [0, take.lap * (1 - 1 / CARDS)] : [origin, origin + take.clip.frames - 1];
  return Array.from({ length: CARDS }, (_, i) => round(from + (to - from) * i / (CARDS - 1))).map(t => ({ t, label: String(t - origin) }));
}

/**
 * Everything the panel says about a take.
 * @param {import('../../anim/take.js').Take} take
 * @param {{ charId: string, weapon: string, entry: import('../../anim/catalogue.js').Entry }} o
 */
export function factsOf(take, { charId, weapon, entry }) {
  const char = CHARACTERS.some(c => c.id === charId) ? getCharacter(charId) : null, name = entry.clip ?? entry.id, { move, clip, kind } = take;
  const facts = { kind, title: labelOf(entry, weapon), sub: sourceOf(charId, weapon, name), tiles: [], rows: [], hits: [], cards: [], note: entry.note ?? '', warning: '', attacker: char ? { charId } : null, drift: null };
  if (kind === 'gait') {
    facts.tiles = [[num(take.lap, 1), 'ticks a cycle', partColor('run')], [num(take.speed, 1), 'speed', partColor('dash')], [`${round(take.cycle.duty * 100)}%`, 'foot down', partColor('skid')]];
    facts.drift = take.drift;
  } else if (kind === 'move') {
    const [s, a, r] = take.lens, sig = char?.signatures[weapon]?.[entry.id];
    if (move || sig) { facts.title = sig ?? move.name; facts.sub = [labelOf(entry, weapon), facts.sub].filter(Boolean).join(', '); }
    facts.tiles = [[s, 'startup', partColor('startup')], [move?.untilLand ? '∞' : a, move?.untilLand ? 'until it lands' : 'active', partColor('active')], [r, 'recovery', partColor('recovery')]];
    if (move) {
      facts.hits = [...move.hits, ...move.projectiles.map(p => p.hit), ...move.landHits];
      facts.rows.push(['Recovery after a hit', `${take.recoveryHit} ticks`]);
      if (move.air && !move.untilLand) facts.rows.push(['Landing lag', `${move.landLag} ticks`]);
    }
    if (!clip) facts.warning = 'Nobody has animated this move yet. Numbers, hitboxes and movement are the real ones.';
    else if (take.guessed) facts.warning = 'No frame data yet. Shown with typical lengths.';
  } else {
    const ticks = kind === 'loop' ? take.lap : kind === 'once' ? clip.frames : take.total;
    facts.tiles = [[num(ticks, 1), 'ticks', partColor('startup')], [num(ticks / 60), 'seconds', partColor('run')]];
    if (kind === 'scene') {
      const high = round(-min(...take.frames.map(f => f.y))), far = round(max(...take.frames.map(f => abs(f.x - take.frames[0].x))));
      facts.sub = 'Played by the real match';
      if (high > 20 || far > 20) facts.tiles.push(high > 20 ? [high, 'height', partColor('top')] : [far, 'distance', partColor('skid')]);
    }
  }
  if (!facts.hits.length) facts.cards = momentsOf(take);
  return facts;
}

/**
 * @param {CanvasRenderingContext2D} g @param {{ x: number, y: number, w: number, h: number }} box @param {ReturnType<typeof factsOf>} facts
 * @param {(g: CanvasRenderingContext2D, t: number, x: number, y: number, scale: number) => void} pose  draws the fighter at a moment of the take
 * @param {number} size   height of the tallest pose, wu
 */
export function drawPanel(g, { x, y, w, h }, facts, pose, size) {
  slab(g, x - 9, y + 8, w, h, { fill: C.violet }); slab(g, x, y, w, h, { fill: C.night, lit: true, print: 0.08 });
  const inner = w - h * SLANT - 44, left = py => x + (y + h - py) * SLANT + 24, right = py => left(py) + inner, line = py => { g.beginPath(); g.moveTo(left(py), py); g.lineTo(right(py), py); g.lineTo(right(py) - 0.3, py + 1.4); g.lineTo(left(py) - 0.3, py + 1.4); g.closePath(); g.fillStyle = fade(C.paper, 0.16); g.fill(); };
  text(g, facts.title, left(y + 34), y + 36, { size: 26, color: C.gold, max: inner });
  if (facts.sub) text(g, facts.sub, left(y + 56), y + 57, { size: 14, font: bold, color: C.mute, max: inner });

  // Three big numbers.
  let py = y + 72; const n = facts.tiles.length, tw = (inner + 8) / max(n, 2), th = 54;
  facts.tiles.forEach(([value, label, color], i) => {
    const tx = left(py + th) + i * tw, tww = tw - 8 + th * SLANT;
    slab(g, tx, py, tww, th, { fill: C.ink, alpha: 0.75 }); slab(g, tx, py + th - 4, tww - (th - 4) * SLANT, 4, { fill: color });
    lettering(g, String(value), tx + tww / 2 + 2, py + 29, { size: 21, color: C.paper, align: 'center', max: tw - 24 });
    text(g, label, tx + tww / 2 - 3, py + 43, { size: 12, font: bold, color: C.mute, align: 'center', max: tw - 14 });
  });
  py += th + 20;

  if (facts.drift !== null) py = drawDrift(g, facts.drift, left, inner, py);
  for (const [label, value] of facts.rows) { text(g, label, left(py), py, { size: 14, font: bold, color: C.mute, max: inner - 74 }); text(g, value, right(py), py, { size: 14, font: bold, align: 'right', max: 70 }); py += 19; }
  if (facts.hits.length) { line(py - 8); py = drawHits(g, facts, left, inner, py + 9); }
  const words = facts.warning || (facts.drift === null && !facts.hits.length ? facts.note : '');
  if (words) {
    const lines = wrap(F.body(15, 400), words, inner - 8); // each line starts where the slant of the panel is by then
    if (facts.hits.length) py += 4;
    lines.forEach((str, i) => text(g, str, left(py + i * 20), py + i * 20, { size: 15, font: F.body, color: facts.warning ? blend(C.coral, '#FFFFFF', 0.45) : C.paper, max: inner }));
    py += lines.length * 20 + 2;
  }
  if (facts.hits.length && y + h - py > 118) drawLaunch(g, facts, left, right, y + h - 66);
  if (facts.cards.length) drawCards(g, facts.cards, left, inner, py, y + h - 12, pose, size);
}

/** Small cels with the moments that matter, like the thumbnails at the edge of a storyboard. */
function drawCards(g, cards, left, inner, top, bottom, pose, size) {
  const columns = cards.length > 4 ? 3 : 2, rows = ceil(cards.length / columns), ch = min(96, (bottom - top - (rows - 1) * 6) / rows), cw = (inner + 6) / columns;
  if (ch < 48) return;
  const scale = min((ch - 20) / size, 0.62);
  cards.forEach(({ t, label }, i) => {
    const cy = top + floor(i / columns) * (ch + 6), cx = left(cy + ch) + (i % columns) * cw, wide = cw - 6 + ch * SLANT;
    slab(g, cx, cy, wide, ch, { fill: '#FBF0D9' }); slab(g, cx, cy + ch - 15, wide - (ch - 15) * SLANT, 15, { fill: C.ink, alpha: 0.8 });
    pose(g, t, cx + wide / 2 - 4, cy + ch - 16, scale);
    text(g, label, cx + wide / 2 - ch * SLANT / 2 + 2, cy + ch - 7, { size: 11, font: bold, align: 'center', baseline: 'middle', max: cw - 16 });
  });
}

function drawDrift(g, drift, left, inner, py) {
  const str = drift < 0.005 ? '0' : drift.toFixed(2), color = drift <= ALLOWED ? '#4FE0CB' : HIT;
  const w = lettering(g, str, left(py + 34), py + 36, { size: 40, color }); text(g, 'px', left(py + 34) + w + 16, py + 36, { size: 22, color });
  text(g, 'Largest slip of a planted foot', left(py + 58), py + 59, { size: 14, font: bold, color: C.paper, max: inner }); text(g, `per tick. The limit is ${ALLOWED} px.`, left(py + 77), py + 77, { size: 14, font: bold, color: C.paper, max: inner });
  return py + 92;
}

/** Hits that do the same are one line: a swing is often cut into several windows. @returns {Object[]} */
function distinctHits(hits) {
  const same = (a, b) => ['dmg', 'kb', 'ks', 'stun', 'angle', 'mode'].every(k => a[k] === b[k]);
  return hits.filter((hit, i) => !hits.slice(0, i).some(h => same(h, hit)));
}

/** An arrow from the point (x, y) in the direction `a` (radians), between two distances. Backward when `to` is the smaller one. */
function arrow(g, x, y, a, from, to, k = 1) {
  const c = cos(a), s = sin(a), p = (d, o) => [x + c * d - s * o, y + s * d + c * o], neck = to - (to > from ? 11 : -11) * k;
  g.moveTo(...p(from, -2.6 * k)); g.lineTo(...p(neck, -2.6 * k)); g.lineTo(...p(neck, -8 * k)); g.lineTo(...p(to, 0)); g.lineTo(...p(neck, 8 * k)); g.lineTo(...p(neck, 2.6 * k)); g.lineTo(...p(from, 2.6 * k)); g.closePath();
}
/** Where a hit sends its victim: one arrow, or four for blows that push outward or pull inward. */
function launchArrow(g, { mode, angle }, x, y, r, k) {
  g.beginPath();
  if (mode === 'fixed') arrow(g, x, y, angle * PI / 180, k === 1 ? 2 : -r, r, k);
  else for (let i = 0; i < 4; i++) arrow(g, x, y, i * PI / 2 + PI / 4, mode === 'pull' ? r : r * 0.22, mode === 'pull' ? r * 0.22 : r, k * (k === 1 ? 1 : 0.7));
  g.fillStyle = HIT; g.fill();
}

const COLUMNS = [['Angle', 0.07], ['Damage', 0.3], ['Base', 0.53], ['Scaling', 0.74], ['Stun', 0.95]];
/** What each hit does. */
function drawHits(g, { hits }, left, inner, py) {
  const list = distinctHits(hits), shown = list.slice(0, 4), size = shown.length > 1 ? 16 : 20;
  for (const [label, at] of COLUMNS) text(g, label, left(py) + at * inner, py, { size: 12, font: bold, color: C.mute, align: 'center', max: 52 });
  py += 20;
  for (const hit of shown) {
    launchArrow(g, hit, left(py) + COLUMNS[0][1] * inner, py - size * 0.36, 9, 0.62);
    [num(hit.dmg), num(hit.kb), num(hit.ks, 3), `×${num(hit.stun)}`].forEach((v, c) => text(g, v, left(py) + COLUMNS[c + 1][1] * inner, py, { size, align: 'center', max: 37 }));
    py += shown.length > 1 ? 19 : 24;
  }
  if (list.length > shown.length) { text(g, `and ${list.length - shown.length} more`, left(py), py, { size: 13, font: bold, color: C.mute }); py += 17; }
  return py;
}

/** Where the first hit sends its victim, and how fast the victim goes the more damage it has taken already. */
function drawLaunch(g, { hits: [hit], attacker }, left, right, cy) {
  const r = 34, cx = left(cy) + r + 2;
  g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.fillStyle = fade(C.ink, 0.8); g.fill();
  g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * PI / 12, q = i % 6 ? r - 4 : r - 8; g.rect(cx + cos(a) * q - 0.9, cy + sin(a) * q - 0.9, 1.8, 1.8); } g.fillStyle = C.haze; g.fill();
  launchArrow(g, hit, cx, cy, r - 3, 1);
  text(g, angleText(hit), cx - 1, cy + r + 17, { size: 14, font: bold, align: 'center', max: r * 2 + 22 });

  const ends = [0, 50, 100, 150].map(damage => [damage, knockback({ ...hit, damage, attacker })]), x0 = cx + r + 46, full = right(cy) - x0 - 4, peak = max(30, ends.at(-1)[1].kb);
  text(g, 'Launch speed', x0 - 32 + 60 * SLANT, cy - 42, { size: 12, font: bold, color: C.mute, max: full + 30 });
  ends.forEach(([damage, { kb }], i) => {
    const ly = cy - 24 + i * 19, o = (cy - ly) * SLANT;
    text(g, `${damage}%`, x0 + o - 6, ly, { size: 12, font: bold, color: C.mute, align: 'right', baseline: 'middle' });
    slab(g, x0 + o - 1, ly - 6, full, 12, { fill: C.ink, alpha: 0.7 }); slab(g, x0 + o - 1, ly - 6, max(26, full * min(1, kb / peak)), 12, { fill: blend('#FFD2A6', HIT, i / 3) });
    text(g, kb.toFixed(0), x0 + o + 8, ly + 0.5, { size: 11, font: s => F.body(s, 700), color: C.ink, baseline: 'middle' });
  });
}
