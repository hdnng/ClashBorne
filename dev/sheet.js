// Draws contact sheets: rows of evenly spaced frames on a ground line, or a strip of one clip over a single stretch of ground.
// Everything runs through the same Animator and Skin as the game, so blending, feet, hair and squash are in the picture.
import { getMove, hitShapes, moveIdFor } from '../src/sim/moves.js';
import { Animator } from '../src/anim/animator.js';
import { CH } from '../src/anim/channels.js';
import { Puppet } from '../src/anim/drive.js';
import { SCENES } from './scenes.js';
import { clipProblems, getClip } from '../src/anim/library.js';
import { lintClip } from '../src/anim/lint.js';
import { rigPoint } from '../src/anim/rig.js';
import { Actor, SHOW_LENGTHS } from '../src/render/fighter/actor.js';
import { painter } from '../src/render/fighter/painter.js';
import { FighterView } from '../src/render/fighter/view.js';

const PHASES = [['#4C8DFF', 'startup'], ['#F2382C', 'active'], ['#7F8499', 'recovery']];
const INK = '#1A1333', BG = '#A9AEC4', BG2 = '#B3B8CC', FONT = '"Bahnschrift","Segoe UI",sans-serif';

/** Frame data of an attack clip: the real move if it exists, else a typical one. */
function lengthsOf(char, weapon, clip, given) {
  const move = getMove(moveIdFor(char, weapon, clip));
  return { lens: given ?? (move ? [move.startup, move.active, move.recovery] : [...SHOW_LENGTHS]), move };
}

/** One row: something that can advance and be drawn at a fractional tick. */
class Row {
  constructor(o) { Object.assign(this, o); this.tick = 0; }
  /** Draw the state at time t (ticks, may be fractional) with the feet at (x, y). */
  at(t) { while (this.tick < Math.ceil(t - 1e-6)) { this.tick++; this.advance(); } return 1 - (this.tick - t); }
}

async function makeRow(q, name) {
  const charId = q.char, weapon = q.weapon, detail = Math.min(5, Math.max(2, Math.ceil(q.scale * 2)));
  if (name[0] === '@') {
    const scene = SCENES[name.slice(1)];
    if (!scene) throw new Error(`Unknown scene ${name}. Known: ${Object.keys(SCENES).map(s => `@${s}`).join(' ')}`);
    const puppet = new Puppet({ spd: q.spd, weapon, ...scene.start }), view = new FighterView({ charId, color: q.palette, detail, weapons: [weapon] });
    let t = 0;
    for (let k = 0; k < 40; k++) view.update(puppet.step({}));
    const x0 = puppet.i.x;
    return new Row({ name, kind: `scene, ${scene.ticks} ticks`, view, total: scene.ticks, scene, x0, floor: scene.start?.floor, advance: () => view.update(puppet.step(scene.script(t++, puppet) ?? {})), label: () => '', phase: () => -1 });
  }
  const clip = getClip(charId, weapon, name);
  if (!clip) throw new Error(`No clip "${name}" for ${charId} with ${weapon}`);
  const { lens, move } = lengthsOf(charId, weapon, name, q.lens), actor = new Actor({ charId, color: q.palette, weapon, detail }), gait = clip.kind === 'gait', loop = clip.kind === 'loop' || clip.kind === 'hold';
  for (let k = 0; k < 40; k++) actor.update();
  const speed = q.speed || clip.speed;
  actor.play(name, { lens, vx: gait ? speed : undefined, then: 'idle' });
  let total = gait ? clip.stride / speed : loop ? clip.frames : actor.length + 8;
  if (gait || loop) for (let k = 0; k < 90; k++) actor.update(); else actor.update();
  if (gait) { // start the row on a contact of the near foot, and measure the real cycle length
    const a = actor.view.anim; let before = a.p; do { before = a.p; actor.update(); } while (a.p >= before);
    total = (a.step.stride * a.body.legK) / speed;
  }
  const phase = t => (clip.kind !== 'attack' || t >= lens[0] + lens[1] + lens[2] ? -1 : t < lens[0] ? 0 : t < lens[0] + lens[1] ? 1 : 2);
  return new Row({
    name, actor, view: actor.view, total, clip, move, lens, phase, lint: [...lintClip(charId, weapon, name), q.hit && hitProblem({ clip, move })].filter(Boolean),
    kind: clip.kind === 'attack' ? `attack ${lens.join(' / ')}${move ? '' : ' (no frame data yet)'}` : gait ? `gait, ${speed} wu/tick, ${total.toFixed(1)} ticks per cycle` : `${clip.kind}, ${clip.frames} ticks`,
    advance: () => actor.update(), label: t => (gait ? (t / total).toFixed(2) : `${Math.round(t)}`),
  });
}

function bones(g, view, scale) {
  const { rig } = view, b = rig.b, S = rig.sides;
  g.lineCap = 'round';
  for (const [side, color] of [[1, '#7C2B8F'], [0, '#FF2E88']]) {
    const s = S[side]; g.strokeStyle = color; g.lineWidth = 1.6 / scale;
    g.beginPath(); g.moveTo(b.neck.x, b.neck.y); for (const j of [s.arm, s.fore, s.wrist, s.hand]) g.lineTo(j.x, j.y);
    g.moveTo(b.hips.x, b.hips.y); for (const j of [s.thigh, s.shin, s.foot, s.toe]) g.lineTo(j.x, j.y); g.stroke();
    g.fillStyle = color; for (const j of [s.arm, s.fore, s.wrist, s.thigh, s.shin, s.foot]) { g.beginPath(); g.arc(j.x, j.y, 2.2 / scale, 0, 7); g.fill(); }
  }
  g.strokeStyle = '#00E0A4'; g.lineWidth = 2 / scale; g.beginPath(); g.moveTo(b.hips.x, b.hips.y); g.lineTo(b.chest.x, b.chest.y); g.lineTo(b.neck.x, b.neck.y); g.lineTo(b.head.x, b.head.y); g.stroke();
}

/** What hurts on tick `t`: the very capsules of the game, in fighter space. Landing shapes count from the first tick of the recovery. */
function hits(g, { move, lens }, t) {
  g.lineCap = 'round'; g.strokeStyle = 'rgba(255,30,60,0.42)';
  for (const [list, k] of [[move.hits, t - lens[0]], [move.landHits, t - lens[0] - lens[1]]]) {
    for (const h of list) {
      if (k < h.from || k >= h.to) continue;
      for (const [x0, y0, x1, y1, r] of hitShapes(h, k - h.from)) { g.lineWidth = r * 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.01, y1); g.stroke(); }
    }
  }
}
/** Why a row has no red shapes although somebody asked for them. */
function hitProblem({ clip, move }) {
  if (clip?.kind !== 'attack') return '';
  if (!move) return 'no frame data yet, so nothing can hit';
  return [...move.hits, ...move.landHits].some(h => h.ticks.length === 0) ? `not baked yet: node tools/bake-hitboxes.mjs --only ${move.id}` : '';
}

function text(g, s, x, y, size, color = INK, align = 'left', weight = 600) { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); }

/** Everything a skin must look right in: colours, facings, faces, hands, gadgets and the special states. One small figure per cell. */
async function looks(canvas, q) {
  const idle = { clip: 'idle' }, cells = [
    ...[0, 1, 2, 3].flatMap(p => [[`palette ${p}`, { palette: p }], [`palette ${p}, left`, { palette: p, face: -1 }]]),
    ...['neutral', 'effort', 'hurt', 'ko', 'happy'].map(n => [n, { head: true, word: ['face', n] }]), ['blink', { head: true, blink: true }], ['turned to you', { head: true, channel: ['headTurn', -1] }], ['turned away', { head: true, channel: ['headTurn', 1] }],
    ...['grip', 'fist', 'open', 'relaxed', 'point'].map(n => [`hand ${n}`, { hand: true, word: ['handN', n], also: ['handF', n] }]), ['run', { clip: 'run', ticks: 34 }], ['hurtHeavy', { clip: 'hurtHeavy', ticks: 5 }], ['victory', { clip: 'victory', ticks: 30 }],
    ['twist -1', { channel: ['twist', -1] }], ['twist 1', { channel: ['twist', 1] }], ['hit flash', { flash: 1 }], ['fading flash', { flash: 0.4 }], ['afterimage', { ghost: '#58B7FF' }], ['team ring', { accent: '#FF6A3D' }], ['bomb, hand', { gadget: 'bomb', weapon: 'blade' }], ['orb, belt', { gadget: 'orb', weapon: 'hammer' }],
  ];
  const cols = 8, W = innerWidth, cw = (W - 16) / cols, scale = q.scale || Math.min(2.6, cw / 122), ch = 176 * scale, H = 34 + Math.ceil(cells.length / cols) * ch, g = canvas.getContext('2d');
  canvas.width = W; canvas.height = H; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; g.fillStyle = BG; g.fillRect(0, 0, W, H); text(g, `${q.char}  ·  looks`, 10, 20, 14);
  cells.forEach(([name, o], i) => {
    const x = 8 + (i % cols) * cw, y = 30 + Math.floor(i / cols) * ch, weapon = o.weapon ?? q.weapon, zoom = o.head ? 2.3 : o.hand ? 2 : 1;
    const a = new Actor({ charId: q.char, color: o.palette ?? q.palette, weapon, detail: Math.ceil(scale * zoom), accent: o.accent ?? null, light: q.light }), { view } = a, { anim } = view;
    if (o.face) a.setFace(o.face);
    a.input.gadget = o.gadget ?? ''; a.play(o.clip ?? idle.clip, { then: null }); for (let k = 0; k < (o.ticks ?? 50); k++) a.update();
    for (const pose of [anim.prev, anim.cur]) { if (o.word) pose[o.word[0]] = o.word[1]; if (o.also) pose[o.also[0]] = o.also[1]; if (o.channel) pose.v[CH[o.channel[0]]] = o.channel[1]; }
    view.solvedAt = -1; anim.blink = o.blink ? 1 : 0; view.flash = o.flash ?? 0;
    g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.fillStyle = (i + Math.floor(i / cols)) % 2 ? BG2 : BG; g.fillRect(x, y, cw, ch);
    const at = { x: 0, y: 0 }; view.point(o.hand ? 'handN' : 'head', 1, at); const hx = at.x - anim.x, hy = at.y - anim.y, s = scale * zoom;
    const px = zoom > 1 ? x + cw / 2 - hx * s : x + cw / 2, py = zoom > 1 ? y + ch * 0.52 - hy * s : y + ch - 22 * scale;
    if (o.ghost) { const t = view.ghost(o.ghost); g.save(); g.translate(px - anim.x * s, py); g.scale(s, s); t.draw(g, 0.75); g.restore(); } else a.draw(g, px, py, s);
    text(g, name, x + 6, y + 14, 12); g.restore(); a.dispose();
  });
}

export async function drawSheet(canvas, query) {
  const q = {
    char: query.char || 'mannequin', weapon: query.weapon || 'unarmed', clips: (query.clips || 'idle').split(',').filter(Boolean), frames: Number(query.frames || 12), palette: Number(query.palette || 0),
    scale: Number(query.scale || 0), bones: query.bones !== undefined, hit: query.hit !== undefined, strip: query.strip !== undefined, even: query.even !== undefined, speed: Number(query.speed || 0), spd: Number(query.spd || 5.5),
    lens: query.lens ? query.lens.split('/').map(Number) : null, from: Number(query.from || 0), to: Number(query.to || 0),
  };
  const W = innerWidth, dpr = devicePixelRatio || 1, problems = clipProblems();
  for (const p of problems) console.error(p);
  if (query.paths !== undefined) painter.force = 'paths';
  if (query.looks !== undefined) { await looks(canvas, q); return; }
  const cellW = (W - 16) / q.frames;
  // Figures may overlap a little into the next cell; weapons are long.
  q.scale ||= q.strip ? 1 : Math.min(2.2, cellW / (q.weapon === 'unarmed' || q.weapon === 'fists' ? 108 : 138));
  const flying = q.clips.some(c => c[0] === '@') ? 34 : 0, up = Math.round((q.weapon === 'unarmed' ? 168 : 186) * q.scale + flying * q.scale), down = Math.round(34 + 14 * q.scale), rowH = q.strip ? up + FAN + 44 : up + down, H = Math.max(innerHeight, 30 + q.clips.length * rowH);
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const g = canvas.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = BG; g.fillRect(0, 0, W, H);
  text(g, `${q.char}  ·  ${q.weapon}  ·  palette ${q.palette}`, 10, 20, 14);
  PHASES.forEach(([c, n], i) => { g.fillStyle = c; g.fillRect(W - 330 + i * 110, 10, 14, 10); text(g, n, W - 312 + i * 110, 20, 12); });
  let y = 30;
  for (const name of q.clips) {
    let row = null;
    try { row = await makeRow(q, name); } catch (err) {
      // One bad name must not cost the author the other rows.
      console.error(err.message);
      header(g, { name, kind: '', lint: [err.message] }, y, W); y += 34; continue;
    }
    if (q.strip && row.clip?.kind === 'gait') strip(g, q, row, y, W, rowH, up); else frames(g, q, row, y, W, rowH, up, cellW);
    for (const l of row.lint ?? []) console.log(`${name}: ${l}`);
    y += rowH;
  }
  canvas.dataset.used = Math.ceil(y); // rows that failed need no space
}

function header(g, row, y, W) {
  g.fillStyle = INK; g.fillRect(0, y, W, 1.5);
  text(g, row.name, 10, y + 19, 16, INK, 'left', 800); const w = g.measureText(row.name).width;
  text(g, row.kind, 20 + w, y + 19, 12, '#3A3560'); const k = g.measureText(row.kind).width;
  if (row.lint?.length) text(g, row.lint.join('   ·   '), 40 + w + k, y + 19, 12, '#A30E1C');
}

/**
 * When to take the pictures. Attacks get at least 3 frames of their active phase, however short it is; `even` switches that off. Hitboxes exist
 * on whole ticks only, so with `hit` every picture is one.
 */
function times(q, row) {
  const n = q.frames, from = q.from, to = q.to || row.total, loops = row.clip && (row.clip.kind === 'gait' || row.clip.period), whole = t => (q.hit ? Math.round(t) : t);
  const even = (a, b, k, closed) => Array.from({ length: k }, (_, i) => whole(a + (b - a) * (i / (closed ? Math.max(1, k - 1) : k))));
  if (row.clip?.kind !== 'attack' || q.even || q.to || q.from || n < 8) return even(from, to, n, !loops);
  const [s, a, r] = row.lens, hit = q.hit && a <= n - 6 ? a : Math.min(Math.max(3, Math.round(n * a / to)), a + 1, n - 5), lead = Math.max(2, Math.round((n - hit) * s / (s + r + 6)));
  return [...even(0, s, lead), ...even(s, s + a, hit), ...even(s + a, to, n - hit - lead, true)];
}

function frames(g, q, row, y, W, rowH, up, cellW) {
  const ground = y + up, at = times(q, row);
  for (let i = 1; i < q.frames; i += 2) { g.fillStyle = BG2; g.fillRect(8 + i * cellW, y, cellW, rowH); }
  header(g, row, y, W);
  g.fillStyle = INK; g.fillRect(0, ground, W, 2);
  // Frames are simulated from left to right but stacked from right to left, so that a long weapon lies over its neighbour and not under it.
  const layers = [], dpr = g.getTransform().a, side = Math.round(cellW * 1.6 + 110 * q.scale), over = Math.round(60 * q.scale), main = g;
  at.forEach((t, i) => {
    const layer = document.createElement('canvas'); layer.width = side * 2 * dpr; layer.height = Math.ceil(rowH + over) * dpr; layers.push(layer);
    const g = layer.getContext('2d'); g.scale(dpr, dpr); g.translate(side - Math.round(8 + (i + 0.5) * cellW), over - y);
    const cx = Math.round(8 + (i + 0.5) * cellW), a = row.at(t), { view } = row, an = view.anim, phase = row.phase(t), x = an.px + (an.x - an.px) * a, fy = an.py + (an.y - an.py) * a;
    // Scenes may fly high: squeeze the height so that the figure stays in its row, and print the real one.
    const lift = row.scene ? -Math.min(46, -fy * 0.2) : 0, foot = ground + 5 + 10 * q.scale;
    if (fy < -1 && row.scene) { g.fillStyle = 'rgba(26,19,51,0.25)'; g.beginPath(); g.ellipse(cx, ground, 24 * q.scale, 3 * q.scale, 0, 0, 7); g.fill(); text(g, `y ${Math.round(fy)}`, cx, y + rowH - 6, 10, '#3A3560', 'center'); }
    g.save(); g.translate(cx, ground + lift * q.scale); g.scale(q.scale, q.scale); g.translate(-x, -fy);
    view.draw(g, a);
    g.translate(x, fy); g.scale(an.face, 1);
    if (q.hit && row.move) hits(g, row, t);
    if (q.bones) { g.scale(view.rig.sx, view.rig.sy); bones(g, view, q.scale); }
    g.restore();
    g.fillStyle = phase < 0 ? '#5B5F78' : PHASES[phase][0]; g.fillRect(8 + i * cellW + 3, foot, cellW - 6, 6);
    text(g, row.label(t) || `${Math.round(t)}`, cx, foot + 19, 12, phase === 1 ? '#A30E1C' : INK, 'center', 700);
    if (row.scene) text(g, an.clipId || an.sel.mode, cx, y + 34, 10, '#3A3560', 'center');
  });
  for (let i = layers.length - 1; i >= 0; i--) main.drawImage(layers[i], Math.round(8 + (i + 0.5) * cellW) - side, y - over, side * 2, Math.ceil(rowH + over));
}

/**
 * One clip over a single piece of ground. Top: the figure at real distances. Bottom: the leg bones of every tick. While a foot is planted all
 * its lines must meet in one point, like the ribs of a fan.
 */
function strip(g, q, row, y, W, rowH, up) {
  header(g, row, y, W);
  const ground = y + up, { view } = row, an = view.anim, x0 = an.x, left = 56, gap = Math.max(58, (W - 100) / q.scale / q.frames), speed = Math.abs(row.actor.input.vx);
  g.fillStyle = INK; g.fillRect(0, ground, W, 2);
  for (let i = 0; i < q.frames; i++) {
    const a = row.at((i * gap) / speed);
    if (left + (an.x - x0) * q.scale > W - 40) break;
    g.save(); g.translate(left, ground); g.scale(q.scale, q.scale); g.translate(-x0, 0); view.draw(g, a); g.restore();
  }
  legs(g, q, row, ground + FAN, W, left);
}

/** Height of the leg diagram below a strip, px at scale 1. */
const FAN = 118;
function legs(g, q, row, ground, W, left) {
  const anim = new Animator({ charId: q.char }), i = new Puppet({ weapon: q.weapon }).i, speed = Math.abs(row.actor.input.vx), out = { x: 0, y: 0 };
  Object.assign(i, { clip: row.name, vx: speed, face: 1 });
  const tick = () => { i.tick++; i.x += speed; anim.update(i); };
  for (let k = 0; k < 60; k++) tick();
  let before; do { before = anim.p; tick(); } while (anim.p >= before);
  const x0 = i.x, plants = [[], []], px = x => left + (i.x + x - x0) * q.scale, py = v => ground + v * q.scale; let worst = 0;
  g.fillStyle = INK; g.fillRect(0, ground, W, 1.5);
  while (left + (i.x - x0) * q.scale < W - 20) {
    for (let s = 1; s >= 0; s--) {
      const S = anim.rig.sides[s], foot = anim.feet.list[s], planted = foot.mode === 1, side = s ? 'F' : 'N';
      g.strokeStyle = s ? 'rgba(124,43,143,0.75)' : 'rgba(216,27,96,0.9)'; g.globalAlpha = planted ? 1 : 0.3; g.lineWidth = planted ? 1.3 : 1; g.lineJoin = 'round';
      rigPoint(anim.rig, anim.body, `toe${side}`, out);
      g.beginPath(); g.moveTo(px(S.thigh.x), py(S.thigh.y)); g.lineTo(px(S.shin.x), py(S.shin.y)); g.lineTo(px(S.foot.x), py(S.foot.y)); g.lineTo(px(out.x), py(out.y)); g.stroke(); g.globalAlpha = 1;
      // Contact point of this tick: the heel while the toes are up, else the ball.
      rigPoint(anim.rig, anim.body, (foot.r < -1 ? 'heel' : 'ball') + side, out);
      const x = i.x + out.x, list = plants[s], kind = foot.r < -1;
      if (!planted) list.now = null; else if (!list.now || list.now.kind !== kind) { const n = list.now?.n ?? 0; list.now = { x, kind, n: n + 1, at: foot.x }; if (n) list.pop(); list.push(list.now); } else { worst = Math.max(worst, Math.abs(x - list.now.x)); list.now.n++; }
    }
    tick();
  }
  for (let s = 0; s < 2; s++) for (const p of plants[s]) {
    const cx = left + (p.at - x0) * q.scale; g.fillStyle = s ? '#7C2B8F' : '#D81B60'; g.fillRect(cx - 1, ground + 3, 12 * q.scale, 4);
    text(g, `${p.n} ticks`, cx, ground + 19, 11, s ? '#5E1F6D' : '#A4124A');
  }
  text(g, `Legs of every tick, near leg pink, far leg purple. Largest drift of a ground contact: ${worst.toFixed(3)} wu`, W - 14, ground + 34, 11, INK, 'right');
}
