// Painters put a figure on a 2D canvas. The skin describes forms (closed curves, brush lines, baked images); a painter turns them into pixels.
//
// Why there are two: rasterising a curved path costs the GPU process of the browser 60 to 160 microseconds on the reference laptop, and a
// fighter has about 120 of them per frame. GlPainter therefore cuts all curves into triangles itself, draws the figure with one call into a
// small shared WebGL canvas and stamps that onto the 2D canvas: about fifteen times cheaper, same picture. PathPainter draws ordinary
// canvas paths and takes over when WebGL is missing or lost.
//
// Both offer the same calls, in fighter space: grow, form, curve, band, sheet, dot, image.
import { canvas } from './bake.js';
import { rgb } from './color.js';

const { ceil, cos, max, min, sin, sqrt, PI } = Math;

// ── Colours ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A colour in both worlds: `css` for paths, `rgba` for vertices (premultiplied, little endian, as a signed integer because engines keep those
 * without a box). `lut` holds a vertical gradient.
 */
export class Paint {
  constructor(css, rgba, lut = null, y0 = 0, y1 = 1) { this.css = css; this.rgba = rgba; this.lut = lut; this.y0 = y0; this.k = lut ? (lut.length - 1) / (y1 - y0) : 0; }
}
const pack = (r, g, b, a) => (Math.round(a * 255) << 24) | (Math.round(b * a) << 16) | (Math.round(g * a) << 8) | Math.round(r * a);
const solids = new Map();
/** @param {string} hex '#RRGGBB'  @param {number} [a] opacity */
export function solid(hex, a = 1) {
  const key = a === 1 ? hex : `${hex}/${a}`; let p = solids.get(key);
  if (!p) { const [r, g, b] = rgb(hex); solids.set(key, p = new Paint(a === 1 ? hex : `rgba(${r},${g},${b},${a})`, pack(r, g, b, a))); }
  return p;
}
let pen = null;
/** Vertical gradient between two heights in fighter space. stops = [[0..1, '#hex'], ...] */
export function vertical(y0, y1, stops) {
  const g = (pen ??= document.createElement('canvas').getContext('2d')).createLinearGradient(0, y0, 0, y1), lut = new Int32Array(64);
  for (const [t, c] of stops) g.addColorStop(t, c);
  for (let i = 0; i < 64; i++) {
    const t = i / 63; let k = 1; while (k < stops.length - 1 && stops[k][0] < t) k++;
    const [t0, c0] = stops[k - 1], [t1, c1] = stops[k], u = max(0, min(1, (t - t0) / (t1 - t0 || 1))), a = rgb(c0), b = rgb(c1);
    lut[i] = pack(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1);
  }
  return new Paint(g, lut[32], lut, y0, y1);
}

// ── Paths ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

class PathPainter {
  begin(ctx, o) {
    this.ctx = ctx; this.flash = o.flash; this.ghost = o.ghost;
    ctx.save(); ctx.translate(o.x, o.y + o.pivotY); ctx.scale(o.face * o.sx, o.sy); ctx.translate(0, -o.pivotY);
  }
  end() { this.ctx.restore(); return true; }
  hold() {}
  flush() {}

  grow(c, width, paint) { this.put(c, null, width, this.ghost ? this.ghost.css : paint.css); }
  form(c, s) {
    if (this.ghost) return;
    if (s.rim) this.put(c, null, 0, s.rim.css);
    this.put(c, s.rim ? c.in0 : null, 0, s.shade.css); this.put(c, c.in1, 0, s.base.css);
    if (this.flash > 0) { const a = this.ctx.globalAlpha; this.ctx.globalAlpha = a * this.flash; this.put(c, null, 0, '#FFFFFF'); this.ctx.globalAlpha = a; }
  }
  put(c, inset, grow, css) {
    const { ctx } = this, { tx, ty, mx, my, sharp, n } = c;
    if (n < 3) return;
    const px = i => c.x[i] + (grow ? mx[i] * grow : inset ? -ty[i] * inset[i] : 0), py = i => c.y[i] + (grow ? my[i] * grow : inset ? tx[i] * inset[i] : 0);
    let ax = px(0), ay = py(0);
    ctx.fillStyle = css; ctx.beginPath(); ctx.moveTo(ax, ay);
    for (let i = 0; i < n; i++) {
      const j = i + 1 < n ? i + 1 : 0, bx = px(j), by = py(j), d = sqrt((bx - ax) ** 2 + (by - ay) ** 2) * 0.36, p = sharp[i] ? 0 : d, q = sharp[j] ? 0 : d;
      ctx.bezierCurveTo(ax + tx[i] * p, ay + ty[i] * p, bx - tx[j] * q, by - ty[j] * q, bx, by); ax = bx; ay = by;
    }
    ctx.fill();
  }
  curve(x0, y0, cx, cy, x1, y1, width, paint) {
    if (this.ghost) return;
    const { ctx } = this, dx = x1 - x0, dy = y1 - y0, d = sqrt(dx * dx + dy * dy) || 1, nx = dy / d * width, ny = -dx / d * width;
    ctx.fillStyle = paint.css; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx + nx, cy + ny, x1, y1); ctx.quadraticCurveTo(cx - nx, cy - ny, x0, y0); ctx.fill();
  }
  band(X, Y, n, w0, w1, paint) {
    const { ctx } = this; ctx.fillStyle = this.ghost ? this.ghost.css : paint.css; ctx.beginPath();
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
      const i = pass ? n - 1 - k : k, a = max(0, i - 1), b = min(n - 1, i + 1), dx = X[b] - X[a], dy = Y[b] - Y[a], d = sqrt(dx * dx + dy * dy) || 1, w = (w0 + (w1 - w0) * i / (n - 1)) / 2 * (pass ? -1 : 1);
      ctx.lineTo(X[i] + dy / d * w, Y[i] - dx / d * w);
    }
    ctx.fill();
  }
  sheet(ax, ay, bx, by, i0, i1, paint) {
    const { ctx } = this; ctx.fillStyle = this.ghost ? this.ghost.css : paint.css; ctx.beginPath(); ctx.moveTo(ax[i0], ay[i0]);
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(ax[i], ay[i]);
    for (let i = i1; i >= i0; i--) ctx.lineTo(bx[i], by[i]);
    ctx.fill();
  }
  dot(x, y, rx, ry, paint, mask = false) { if (this.ghost && !mask) return; const { ctx } = this; ctx.fillStyle = this.ghost ? this.ghost.css : paint.css; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, PI * 2); ctx.fill(); }
  image(b, layer, m, alpha = 1, add = false) {
    const { ctx } = this, img = this.ghost ? b.flat(this.ghost.css) : b.layer(layer);
    if (this.ghost && add) return;
    ctx.save(); ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); ctx.globalAlpha *= alpha; if (add) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(img, b.x, b.y, b.w, b.h);
    if (this.flash > 0 && !this.ghost && !add && layer === 'image') { ctx.globalAlpha *= this.flash; ctx.drawImage(b.flat('#FFFFFF'), b.x, b.y, b.w, b.h); }
    ctx.restore();
  }
}

// ── Triangles ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const VERTEX = `attribute vec2 p; attribute vec2 t; attribute vec4 c; uniform vec2 size; uniform vec2 place; varying vec2 uv; varying vec4 col;
void main() { uv = t; col = c; vec2 q = (p + place) / size; gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0); }`;
// Everything is premultiplied. `flash` whitens light colours more than dark ones, so the ink lines survive a hit. `ghost` is one flat colour,
// or with an alpha of 2 a pencil: dark tones take its colour, light ones turn into paper.
const FRAGMENT = `precision mediump float; uniform sampler2D tex; uniform float flash; uniform vec4 ghost; varying vec2 uv; varying vec4 col;
void main() { vec4 k = texture2D(tex, uv) * col; float l = dot(k.rgb, vec3(0.3, 0.6, 0.1));
  k.rgb = mix(k.rgb, vec3(k.a), flash * clamp(l * 3.6, 0.0, 1.0));
  if (ghost.a > 1.5) k.rgb = mix(ghost.rgb, vec3(1.0, 0.957, 0.863), smoothstep(0.1, 0.42, l / max(k.a, 0.01)) * 0.94) * k.a; else k.rgb = mix(k.rgb, ghost.rgb * k.a, ghost.a);
  gl_FragColor = k; }`;

const STRIDE = 16, MAX_VERTS = 40000, MAX_INDEX = 110000;
/** Supersampling on top of 4x MSAA: thin ink lines stay calm when the camera zooms out. */
const OVERSAMPLE = 1.4;
/** Farthest a curve may lie from the straight pieces that replace it, in pixels of the GL canvas (a third of one on the screen), and the most pieces of one segment. */
const FLAT = 0.5, MOST = 8;

/** The shared WebGL canvas. One for the whole page: browsers only allow a handful of contexts. */
class Surface {
  constructor() {
    this.canvas = canvas(1024, 640);
    /** Largest picture that figures were drawn on so far. */
    this.target = [0, 0];
    const o = { alpha: true, antialias: true, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: false, failIfMajorPerformanceCaveat: true };
    const gl = this.gl = this.canvas.getContext('webgl2', o) ?? this.canvas.getContext('webgl', o);
    if (!gl) throw new Error('no WebGL');
    this.mips = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    this.lost = false;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    const part = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = this.program = gl.createProgram();
    gl.attachShader(p, part(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(p, part(gl.FRAGMENT_SHADER, FRAGMENT));
    ['p', 't', 'c'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader: ${gl.getProgramInfoLog(p)}`);
    gl.useProgram(p);
    this.u = Object.fromEntries(['size', 'place', 'flash', 'ghost'].map(n => [n, gl.getUniformLocation(p, n)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE, 0); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, STRIDE, 8); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 12);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  /**
   * Room for the figures of a picture that is w × h pixels large. Four fighters with capes and weapons rarely need more, and if so they are drawn in
   * two passes. This happens when a picture of that size is drawn for the first time, so in a menu; growing in the middle of a fight would cost a
   * hitch of 30 ms and more.
   */
  reserve(w, h) { this.target = [max(w, this.target[0]), max(h, this.target[1])]; this.fit(min(w * 0.8, 2048), min(h * 0.95, 1280)); }
  /** Make the canvas at least this big, at most as big as a texture may be. */
  fit(w, h) {
    const c = this.canvas, W = max(c.width, min(4096, ceil(w / 64) * 64)), H = max(c.height, min(4096, ceil(h / 64) * 64));
    if (W !== c.width || H !== c.height) { c.width = W; c.height = H; }
  }
}

/** Side of the white corner of every atlas. Plain colours sample its middle, which stays white in the first mip levels. */
const WHITE = 16;
/** Texture atlas of one skin: all its baked images, uploaded when first used. */
export class Atlas {
  constructor() { this.spots = new Map(); this.texture = null; this.surface = null; this.version = 0; this.clear([512, 512]); }
  /** Start packing from scratch. The corner belongs to the white square. */
  clear(size) { this.size = size; this.spots.clear(); this.x = this.row = WHITE; this.y = 0; this.stale = true; this.version++; }

  /** Where a canvas lives, in texture pixels. */
  spot(img) {
    let s = this.spots.get(img);
    if (!s) { s = this.place(img); if (!s) s = this.enlarge(img); }
    return s;
  }
  place(img) {
    const w = img.width + 4, h = img.height + 4, [W, H] = this.size; // two pixels of air on each side, so that smaller mip levels do not bleed
    if (this.x + w > W) { this.x = 0; this.y += this.row; this.row = 0; }
    if (w > W || this.y + h > H) return null;
    const x = this.x + 2, y = this.y + 2, at = (u, v) => Math.round(v / H * 65535) << 16 | Math.round(u / W * 65535);
    const s = { x, y, w: img.width, h: img.height, uv: [at(x, y), at(x + img.width, y), at(x, y + img.height), at(x + img.width, y + img.height)] };
    this.x += w; this.row = max(this.row, h); this.spots.set(img, s); this.upload(img, s);
    return s;
  }
  upload(img, s) { if (!this.texture) return; const { gl } = this.surface; gl.bindTexture(gl.TEXTURE_2D, this.texture); gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, gl.RGBA, gl.UNSIGNED_BYTE, img); this.stale = true; }
  /** Full: double the texture and pack everything again, tall images first. */
  enlarge(img) {
    const all = [...this.spots.keys(), img].sort((a, b) => b.height - a.height);
    for (;;) {
      if (this.size[0] >= 4096 && this.size[1] >= 4096) throw new Error('fighter atlas is full');
      this.drop(); this.clear(this.size[0] > this.size[1] ? [this.size[0], this.size[1] * 2] : [this.size[0] * 2, this.size[1]]);
      if (all.every(i => this.place(i))) return this.spots.get(img);
    }
  }
  /** Make the texture current on a surface and bind it. */
  bind(surface) {
    const { gl } = surface;
    if (this.surface !== surface || !this.texture) {
      this.drop(); this.surface = surface; this.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.size[0], this.size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, surface.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const dot = canvas(WHITE, WHITE), g = dot.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, WHITE, WHITE);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, dot);
      for (const [img, s] of this.spots) gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, gl.RGBA, gl.UNSIGNED_BYTE, img);
      this.stale = true;
    } else gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (this.stale && surface.mips) gl.generateMipmap(gl.TEXTURE_2D);
    this.stale = false;
  }
  drop() { if (this.texture && this.surface && !this.surface.lost) this.surface.gl.deleteTexture(this.texture); this.texture = null; }
  dispose() { this.drop(); this.clear([512, 512]); }
}

/** Weights of a cubic curve at k / n. */
const BASIS = Array.from({ length: MOST + 1 }, (_, n) => Float64Array.from({ length: n * 4 }, (_x, i) => { const t = (i >> 2) / n, u = 1 - t; return [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t][i & 3]; }));
/** Width of a brush line at each of its seven points: thin, full, thin. */
const SWELL = Array.from({ length: 7 }, (_, i) => 0.25 + 0.75 * sin(PI * i / 6));
/** Corners of the polygon that stands for a small ellipse: cosine, sine, in the order of a strip. */
const ROUND = 14, RING = Float64Array.from({ length: ROUND * 2 }, (_, i) => { const n = i >> 1, k = n & 1 ? (n + 1) / 2 : (ROUND - n / 2) % ROUND, a = k / ROUND * PI * 2; return i & 1 ? sin(a) : cos(a); });

/** One figure waiting in the buffers: its triangles, its box in GL pixels and where it goes on the 2D canvas. */
class Figure {
  constructor() { this.i0 = 0; this.i1 = 0; this.x0 = 0.5; this.y0 = 0.5; this.x1 = 0.5; this.y1 = 0.5; this.sx = 0; this.sy = 0; this.w = 0; this.h = 0; this.zoom = 1.5; this.x = 0.5; this.y = 0.5; this.flash = 0.5; this.ghost = null; this.pencil = false; this.alpha = 0.5; this.atlas = null; this.ctx = null; }
}

/** Figures begun so far, by all painters. What a contour keeps for one figure is marked with this number. */
let figures = 0;

/**
 * Everything is drawn as one long triangle strip per figure. Most forms are tubes, and a strip describes those with a third of the indices. Where
 * one strip ends and the next begins, the last index and the first one are repeated: triangles without area, which the graphics chip drops.
 */
export class GlPainter {
  constructor(surface) {
    this.surface = surface;
    this.buffer = new ArrayBuffer(MAX_VERTS * STRIDE); this.f32 = new Float32Array(this.buffer); this.i32 = new Int32Array(this.buffer);
    this.index = new Uint16Array(MAX_INDEX); this.white = 0; this.nv = 0; this.ni = 0;
    this.next = new Int16Array(1024); this.prev = new Int16Array(1024); this.reflex = new Uint8Array(1024); this.cutter = new Uint16Array(3072);
    this.figures = Array.from({ length: 24 }, () => new Figure()); this.count = 0; this.holding = false; this.frame = 0;
  }

  /** Collect figures until flush(): one pass of the graphics card for all of them. */
  hold() { this.holding = true; }

  /** Start a figure. Vertices are computed right away in pixels of the GL canvas, relative to the feet. */
  begin(ctx, o) {
    const m = ctx.getTransform(), g = this.fig = this.figures[this.count], zoom = max(0.4, min(Math.hypot(m.a, m.b) * (o.pencil ? 1 : OVERSAMPLE), 2000 / 320)), { canvas: c } = ctx, { target } = this.surface; // never larger than the canvas can hold
    if (c.width > target[0] || c.height > target[1]) this.surface.reserve(c.width, c.height);
    g.ctx = ctx; g.x = o.x; g.y = o.y; g.flash = o.flash; g.ghost = o.ghost; g.pencil = o.pencil; g.alpha = ctx.globalAlpha; g.atlas = o.atlas; g.zoom = zoom; g.i0 = this.ni; this.from = this.nv;
    this.atlas = o.atlas; this.version = o.atlas.version; this.ghosting = !!o.ghost && !o.pencil; this.frame = ++figures;
    this.a = o.face * o.sx * zoom; this.d = o.sy * zoom; this.f = (o.pivotY - o.pivotY * o.sy) * zoom;
    this.x0 = this.y0 = 1e9; this.x1 = this.y1 = -1e9;
    this.flat = zoom / FLAT;
    const u = Math.round(WHITE / 2 / o.atlas.size[0] * 65535), v = Math.round(WHITE / 2 / o.atlas.size[1] * 65535); this.white = v << 16 | u;
  }

  vert(x, y, uv, color) {
    const i = this.nv++, o = i * 4, X = this.a * x, Y = this.d * y + this.f;
    this.f32[o] = X; this.f32[o + 1] = Y; this.i32[o + 2] = uv; this.i32[o + 3] = color;
    if (X < this.x0) this.x0 = X; if (X > this.x1) this.x1 = X; if (Y < this.y0) this.y0 = Y; if (Y > this.y1) this.y1 = Y;
    return i;
  }
  /** The box of the figure takes in this one, given in fighter space. */
  widen(l, t, r, b) {
    const { a } = this, X0 = a * (a > 0 ? l : r), X1 = a * (a > 0 ? r : l), Y0 = this.d * t + this.f, Y1 = this.d * b + this.f;
    if (X0 < this.x0) this.x0 = X0; if (X1 > this.x1) this.x1 = X1; if (Y0 < this.y0) this.y0 = Y0; if (Y1 > this.y1) this.y1 = Y1;
  }
  /** Begin a new strip at vertex v. */
  join(v) { const n = this.ni; if (n > this.fig.i0) { this.index[n] = this.index[n - 1]; this.index[n + 1] = v; this.ni = n + 2; } }
  /** A strip of n vertices in the order in which they were made. */
  strip(first, n) { this.join(first); let q = this.ni; for (let i = 0; i < n; i++) this.index[q++] = first + i; this.ni = q; }
  tri(a, b, c) { this.join(a); const n = this.ni; this.index[n] = a; this.index[n + 1] = b; this.index[n + 2] = c; this.ni = n + 3; }
  /** Is there no room for v more vertices that need up to i indices? */
  full(v, i) { return this.nv + v > MAX_VERTS || this.ni + i > MAX_INDEX; }

  /** The silhouette grown by `width`, flat. All ink contours are made this way. */
  grow(c, width, paint) {
    const { n } = c;
    if (n < 3) return;
    if (c.splitFrame !== this.frame) this.split(c);
    const { x, y, mx, my, pieces, mid, total } = c, { f32, i32, white } = this, first = this.nv, sx = this.a, sy = this.d, oy = this.f, { rgba } = paint; let o = first * 4, q = 0;
    if (this.full(total, total * 5)) return;
    // Everything else lies inside the ink, so only grown shapes can widen the box of the figure. A corner moves twice the width at most.
    const pad = c.reach + width * 2; this.widen(c.x0 - pad, c.y0 - pad, c.x1 + pad, c.y1 + pad);
    for (let i = 0; i < n; i++) {
      let X = sx * (x[i] + mx[i] * width), Y = sy * (y[i] + my[i] * width) + oy;
      for (let k = pieces[i]; ; q += 8) {
        f32[o] = X; f32[o + 1] = Y; i32[o + 2] = white; i32[o + 3] = rgba; o += 4;
        if (--k < 1) break;
        X = sx * (mid[q] + mid[q + 2] * width); Y = sy * (mid[q + 1] + mid[q + 3] * width) + oy;
      }
    }
    this.nv = first + total;
    this.cover(first, c);
  }
  /** A shaded form: the curve in the colour of the rim, a copy for the shadow and one for the light side. Without any shadow the light side covers the others. */
  form(c, s) {
    const { n } = c;
    if (this.ghosting || n < 3) return;
    if (c.splitFrame !== this.frame) this.split(c);
    const { x, y, tx, ty, in0, in1, pieces, mid, total } = c, { f32, i32, white } = this, first = this.nv, sx = this.a, sy = this.d, oy = this.f;
    const deep = c.deep > 0, rim = deep && s.rim !== null, copies = rim ? 3 : deep ? 2 : 1, { lut, y0, k: ky } = s.base, edge = rim ? s.rim.rgba : 0, dark = s.shade.rgba;
    if (this.full(total * copies, total * copies * 5)) return;
    let light = s.base.rgba, r = first * 4, d = rim ? r + total * 4 : r, o = r + total * (copies - 1) * 4, q = 0;
    for (let i = 0; i < n; i++) {
      const j = i + 1 < n ? i + 1 : 0, a0 = rim ? in0[i] : 0, b0 = rim ? in0[j] : 0, a1 = in1[i], b1 = in1[j];
      let X = x[i], Y = y[i], ax = -ty[i], ay = tx[i], bx = 0, by = 0;
      for (let k = pieces[i]; ; q += 8) {
        if (deep) {
          if (rim) { f32[r] = sx * X; f32[r + 1] = sy * Y + oy; i32[r + 2] = white; i32[r + 3] = edge; r += 4; }
          f32[d] = sx * (X + ax * a0 + bx * b0); f32[d + 1] = sy * (Y + ay * a0 + by * b0) + oy; i32[d + 2] = white; i32[d + 3] = dark; d += 4;
        }
        const V = Y + ay * a1 + by * b1;
        if (lut !== null) { const t = (V - y0) * ky; light = lut[t < 0 ? 0 : t > 63 ? 63 : t | 0]; }
        f32[o] = sx * (X + ax * a1 + bx * b1); f32[o + 1] = sy * V + oy; i32[o + 2] = white; i32[o + 3] = light; o += 4;
        if (--k < 1) break;
        X = mid[q]; Y = mid[q + 1]; ax = mid[q + 4]; ay = mid[q + 5]; bx = mid[q + 6]; by = mid[q + 7];
      }
    }
    this.nv = first + total * copies;
    for (let k = 0; k < copies; k++) this.cover(first + k * total, c);
  }

  /**
   * Prepare a contour for this zoom, once per frame; ink, rim, shadow and light side are then copies of it.
   *
   * Each segment is cut into as many pieces as its own bend needs: a straight shin into one, a round fingertip into three. The two edges of a tube get
   * the same number of teeth, because they are joined like a zip fastener. For every point between two corners of the contour, `mid` holds eight
   * numbers: where it lies (0, 1), how it moves when the form grows by one (2, 3), and how it moves per unit of inset at the start (4, 5) and at the
   * end (6, 7) of its segment. The copies of a curve are curves through the moved ends whose tangents keep their direction and follow the new length.
   */
  split(c) {
    const { x, y, tx, ty, mx, my, sharp, bulge, pieces, at, n } = c, flat = this.flat; let v = 0, q = 0, reach = 0, x0 = x[0], x1 = x0, y0 = y[0], y1 = y0;
    for (let i = 0; i < n; i++) {
      const X = x[i], Y = y[i], b = bulge[i] * flat; if (X < x0) x0 = X; else if (X > x1) x1 = X; if (Y < y0) y0 = Y; else if (Y > y1) y1 = Y; if (bulge[i] > reach) reach = bulge[i];
      pieces[i] = b <= 1 ? 1 : b <= 4 ? 2 : b <= 9 ? 3 : b <= 16 ? 4 : b <= 25 ? 5 : b <= 36 ? 6 : b <= 49 ? 7 : MOST;
    }
    c.x0 = x0; c.y0 = y0; c.x1 = x1; c.y1 = y1; c.reach = reach;
    if (c.zip) for (let i = 0, j = n - 2 + (c.zip & 1); i < j; i++, j--) { if (pieces[i] < pieces[j]) pieces[i] = pieces[j]; else pieces[j] = pieces[i]; }
    for (let i = 0; i < n; i++) { at[i] = v; v += pieces[i]; }
    c.total = v; c.splitFrame = this.frame;
    if (c.mid.length < (v - n) * 8) c.mid = new Float64Array((v - n) * 12);
    const { mid } = c;
    for (let i = 0; i < n; i++) {
      const k = pieces[i];
      if (k < 2) continue;
      const j = i + 1 < n ? i + 1 : 0, dx = x[j] - x[i], dy = y[j] - y[i], d = sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d, p = sharp[i] ? 0 : 0.36, r = sharp[j] ? 0 : 0.36;
      const e = ux * (mx[j] - mx[i]) + uy * (my[j] - my[i]), w = BASIS[k], px = tx[i] * p, py = ty[i] * p, rx = tx[j] * r, ry = ty[j] * r, na = uy * tx[i] - ux * ty[i], nb = uy * tx[j] - ux * ty[j];
      for (let h = 4; h < k * 4; h += 4, q += 8) {
        const w1 = w[h + 1], w2 = w[h + 2], s = w[h] + w1, t = w2 + w[h + 3], gx = w1 * px - w2 * rx, gy = w1 * py - w2 * ry;
        mid[q] = s * x[i] + t * x[j] + d * gx; mid[q + 1] = s * y[i] + t * y[j] + d * gy;
        mid[q + 2] = s * mx[i] + t * mx[j] + e * gx; mid[q + 3] = s * my[i] + t * my[j] + e * gy;
        mid[q + 4] = -s * ty[i] - na * gx; mid[q + 5] = s * tx[i] - na * gy; mid[q + 6] = nb * gx - t * ty[j]; mid[q + 7] = t * tx[j] + nb * gy;
      }
    }
  }

  /** Triangles for one copy of a contour, whose vertices start at `first`. */
  cover(first, c) { if (c.zip) this.zip(first, c); else this.ears(first, c); }

  /**
   * Tubes: the two edges run side by side, so connect them like a zip fastener. c.zip says how the tube begins and ends: 1 = with a round tip,
   * 2 = with a cut, plus 2 when the far end has a notch. c.m is the number of samples along it.
   */
  zip(first, c) {
    const { index } = this, { at, m, zip: kind } = c, round = kind & 1, notch = kind > 2; let a = first + round, b = first + (round ? c.total : at[c.n - 1] + 1) - 1, stop = notch ? first + at[round + m - 2] : b;
    this.join(first); let q = this.ni;
    if (round) index[q++] = first;
    if (!notch) { while (a < b) { index[q++] = a++; index[q++] = b--; } if (a === b) index[q++] = a; this.ni = q; return; }
    // Swallow-tail: from the last full section on, everything hangs on the point of the notch.
    while (a < stop) { index[q++] = a++; index[q++] = b--; }
    const tip = first + at[round + m], end = first + at[round + m - 1], back = first + at[round + m + 1];
    index[q++] = a; index[q++] = b; index[q++] = tip; this.ni = q;
    for (; a < end; a++) this.tri(a, a + 1, tip);
    for (; b > back; b--) this.tri(b - 1, b, tip);
  }

  /**
   * Free forms: cut into triangles once per frame, in general the ink, and reuse the cut for every nested copy. Where a narrow hollow of the form is
   * open in a copy but closed in the ink, the copy covers it as well. The skins are drawn with that in mind: it keeps creases at ankles shut.
   */
  ears(first, c) {
    const { total } = c;
    if (c.cutFrame !== this.frame) {
      this.first = first; this.turn = this.a * this.d < 0 ? -1 : 1; c.cuts = this.clip(total);
      if (c.cut.length < c.cuts) c.cut = new Uint16Array(total * 4);
      for (let i = 0; i < c.cuts; i++) c.cut[i] = this.cutter[i];
      c.cutFrame = this.frame;
    }
    const { index } = this, { cut, cuts } = c, start = this.fig.i0; let q = this.ni;
    for (let i = 0; i < cuts; i += 3) {
      const a = first + cut[i];
      if (q > start) { index[q] = index[q - 1]; index[q + 1] = a; q += 2; }
      index[q] = a; index[q + 1] = first + cut[i + 1]; index[q + 2] = first + cut[i + 2]; q += 3;
    }
    this.ni = q;
  }

  /** Twice the area of the triangle a b c, positive when it runs clockwise on screen. */
  cross(a, b, c) {
    const f = this.f32, o = this.first, A = (o + a) * 4, B = (o + b) * 4, C = (o + c) * 4;
    return ((f[B] - f[A]) * (f[C + 1] - f[A + 1]) - (f[B + 1] - f[A + 1]) * (f[C] - f[A])) * this.turn;
  }
  /** Any simple polygon of n points, by cutting ears. Points run clockwise on screen. Writes triangles into `cutter`. @returns how many indices */
  clip(n) {
    const { next, prev, reflex, cutter } = this; let bent = 0, left = n, i = 0, idle = 0, q = 0;
    for (let j = 0; j < n; j++) { next[j] = j + 1 < n ? j + 1 : 0; prev[j] = j ? j - 1 : n - 1; }
    for (let j = 0; j < n; j++) { reflex[j] = this.cross(prev[j], j, next[j]) < 0 ? 1 : 0; bent += reflex[j]; }
    while (left > 3 && idle <= left) {
      const a = prev[i], b = next[i]; let ear = !reflex[i];
      if (ear && bent) for (let q = next[b]; q !== a; q = next[q]) if (reflex[q] && this.cross(a, i, q) >= 0 && this.cross(i, b, q) >= 0 && this.cross(b, a, q) >= 0) { ear = false; break; }
      if (!ear) { i = b; idle++; continue; }
      cutter[q++] = a; cutter[q++] = i; cutter[q++] = b;
      next[a] = b; prev[b] = a; left--; idle = 0;
      if (reflex[a] && this.cross(prev[a], a, b) >= 0) { reflex[a] = 0; bent--; }
      if (reflex[b] && this.cross(a, b, next[b]) >= 0) { reflex[b] = 0; bent--; }
      i = next[b];
    }
    if (left === 3) { cutter[q++] = prev[i]; cutter[q++] = i; cutter[q++] = next[i]; }
    return q;
  }

  /** Brush line that swells in the middle. */
  curve(x0, y0, cx, cy, x1, y1, width, paint) {
    if (this.ghosting || this.full(14, 16)) return;
    const n = 6, first = this.nv;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, X = u * u * x0 + 2 * u * t * cx + t * t * x1, Y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const dx = u * (cx - x0) + t * (x1 - cx), dy = u * (cy - y0) + t * (y1 - cy), d = sqrt(dx * dx + dy * dy) || 1, w = width / 2 * SWELL[i];
      this.vert(X + dy / d * w, Y - dx / d * w, this.white, paint.rgba); this.vert(X - dy / d * w, Y + dx / d * w, this.white, paint.rgba);
    }
    this.strip(first, 14);
  }
  /** Line of even or tapering width through n points. */
  band(X, Y, n, w0, w1, paint) {
    if (this.full(n * 2, n * 2 + 2)) return;
    const first = this.nv;
    for (let i = 0; i < n; i++) {
      const a = max(0, i - 1), b = min(n - 1, i + 1), dx = X[b] - X[a], dy = Y[b] - Y[a], d = sqrt(dx * dx + dy * dy) || 1, w = (w0 + (w1 - w0) * i / (n - 1)) / 2;
      this.vert(X[i] + dy / d * w, Y[i] - dx / d * w, this.white, paint.rgba); this.vert(X[i] - dy / d * w, Y[i] + dx / d * w, this.white, paint.rgba);
    }
    this.strip(first, n * 2);
  }
  /** Strip of cloth between two lines, from sample i0 to i1. */
  sheet(ax, ay, bx, by, i0, i1, paint) {
    const n = i1 - i0 + 1, first = this.nv;
    if (n < 2 || this.full(n * 2, n * 2 + 2)) return;
    for (let i = i0; i <= i1; i++) { this.vert(ax[i], ay[i], this.white, paint.rgba); this.vert(bx[i], by[i], this.white, paint.rgba); }
    this.strip(first, n * 2);
  }
  /** Small ellipse. `mask`: part of the silhouette, so afterimages show it too. */
  dot(x, y, rx, ry, paint, mask = false) {
    if ((this.ghosting && !mask) || this.full(ROUND, ROUND + 2)) return;
    const first = this.nv;
    for (let i = 0; i < ROUND * 2; i += 2) this.vert(x + RING[i] * rx, y + RING[i + 1] * ry, this.white, paint.rgba);
    this.strip(first, ROUND);
  }
  /** A baked image. `add` makes it light: it brightens what is below instead of covering it. */
  image(b, layer, m, alpha = 1, add = false) {
    if ((this.ghosting && add) || this.full(4, 6)) return;
    const { uv } = this.atlas.spot(b.layer(layer)), first = this.nv, v = alpha === 1 ? 255 : Math.round(alpha * 255), color = (add ? 0 : v) << 24 | v << 16 | v << 8 | v, { x, y, w, h } = b;
    const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], ux = m[0] * w, uy = m[1] * w, vx = m[2] * h, vy = m[3] * h;
    this.vert(X, Y, uv[0], color); this.vert(X + ux, Y + uy, uv[1], color); this.vert(X + vx, Y + vy, uv[2], color); this.vert(X + ux + vx, Y + uy + vy, uv[3], color);
    this.strip(first, 4);
  }

  /** Finish the figure. Returns false when it has to be drawn again: the context is gone, or a new picture made the atlas grow. */
  end() {
    const g = this.fig;
    if (this.surface.lost || this.atlas.version !== this.version) { this.nv = this.from; this.ni = g.i0; return false; }
    g.i1 = this.ni; g.x0 = this.x0; g.y0 = this.y0; g.x1 = this.x1; g.y1 = this.y1;
    if (g.i1 > g.i0) this.count++;
    if (!this.holding || this.count === this.figures.length) this.send();
    return true;
  }
  flush() { this.holding = false; if (this.count) this.send(); }

  /** Draw all waiting figures and stamp them in order: in one pass if they fit on the canvas, else in as many as it takes. */
  send() {
    const { gl } = this.surface;
    gl.bufferData(gl.ARRAY_BUFFER, this.f32.subarray(0, this.nv * 4), gl.STREAM_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index.subarray(0, this.ni), gl.STREAM_DRAW);
    for (let k = 0; k < this.count;) k = this.pass(k);
    this.count = this.nv = this.ni = 0;
  }
  /** Figures from `from` on, until the canvas is full. @returns {number} the first one that is still waiting */
  pass(from) {
    const { surface, figures, count } = this, { gl, u, canvas: c } = surface, gap = 3; let to = from, x = 0, y = 0, row = 0;
    for (; to < count; to++) {
      const g = figures[to]; g.w = min(4096, ceil(g.x1 - g.x0) + 2); g.h = min(4096, ceil(g.y1 - g.y0) + 2);
      if (to === from) surface.fit(g.w, g.h); // only a giant in a menu or a tool is larger than the canvas
      if (x > 0 && x + g.w > c.width) { x = 0; y += row + gap; row = 0; }
      if (y + g.h > c.height) break;
      g.sx = x; g.sy = y; x += g.w + gap; row = max(row, g.h);
    }
    gl.viewport(0, 0, c.width, c.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(u.size, c.width, c.height);
    for (let k = from; k < to; k++) {
      const g = figures[k];
      g.atlas.bind(surface); gl.uniform2f(u.place, g.sx + 1 - g.x0, g.sy + 1 - g.y0); gl.uniform1f(u.flash, g.flash);
      if (g.ghost) { const [r, q, b] = rgb(g.ghost.css); gl.uniform4f(u.ghost, r / 255, q / 255, b / 255, g.pencil ? 2 : 1); } else gl.uniform4f(u.ghost, 0, 0, 0, 0);
      gl.drawElements(gl.TRIANGLE_STRIP, g.i1 - g.i0, gl.UNSIGNED_SHORT, g.i0 * 2);
    }
    for (let k = from; k < to; k++) { const g = figures[k], z = g.zoom, keep = g.ctx.globalAlpha; g.ctx.globalAlpha = g.alpha; g.ctx.drawImage(c, g.sx, g.sy, g.w, g.h, g.x + (g.x0 - 1) / z, g.y + (g.y0 - 1) / z, g.w / z, g.h / z); g.ctx.globalAlpha = keep; g.ctx = null; }
    return to;
  }
}

// ── Choosing one ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

let gl = null, paths = null, refused = false;
/**
 * The browser has lost its graphics and has them back: forget a dead surface, so that the next figure gets a new one. Ask as often as you like, one that
 * works stays. If there is no new one to be had, figures are drawn with paths until somebody asks again.
 */
export function renewPainter() { if (gl ? gl.surface.lost || gl.surface.gl.isContextLost() : refused) { gl = null; refused = false; } }
/** The painter for the next figure. `force` = 'paths' or 'gl' for comparisons in the tools. */
export function painter(force = painter.force) {
  if (force !== 'paths' && !refused) {
    if (gl && !gl.surface.lost) return gl;
    if (gl) refused = true; // do not fight for it, see renewPainter
    else try { return gl = new GlPainter(new Surface()); } catch { refused = true; }
  }
  return paths ??= new PathPainter();
}
painter.force = '';
