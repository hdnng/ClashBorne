// F1: live tuning of every global value plus performance readouts. Edits go straight into T, so the next tick uses them.
import { T } from '../data/tuning.js';

const ROWS = 24, ROW_H = 21, X = 24, Y = 92, W = 430;
const DEFAULTS = JSON.parse(JSON.stringify(T));

/** Every number in T with its path, nested objects and lists included: { group: 'items', label: 'toss.bomb.0', holder, key, initial }. */
function flatten(node, group, trail, initial) {
  return Object.keys(node).flatMap(key => {
    const path = trail ? `${trail}.${key}` : key;
    return typeof node[key] === 'object' ? flatten(node[key], group, path, initial[key]) : [{ group, label: path, holder: node, key, initial: initial[key] }];
  });
}
const entries = Object.keys(T).flatMap(group => flatten(T[group], group, '', DEFAULTS[group]));

export class DebugOverlay {
  constructor() {
    this.open = false;
    this.row = 0;
    this.stats = {};
    this.note = '';
    // Capture phase: while the overlay is open it owns the arrow keys, even if a player has them bound.
    addEventListener('keydown', e => this.key(e), true);
    addEventListener('wheel', e => { if (this.open) this.move(Math.sign(e.deltaY)); }, { passive: true });
  }

  move(d) { this.row = (this.row + d + entries.length) % entries.length; }

  key(e) {
    if (e.code === 'F1') { this.open = !this.open; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!this.open) return;
    const { holder, key, initial: d } = entries[this.row], v = holder[key];
    const unit = Math.max(Number.isInteger(d) ? 1 : 0.001, Math.abs(d) >= 20 ? Math.round(Math.abs(d) * 0.02) : Math.abs(d) * 0.02) * (e.shiftKey ? 5 : 1);
    const set = next => { holder[key] = Number.isInteger(d) && Number.isInteger(unit) ? Math.round(next) : +next.toFixed(4); };
    switch (e.code) {
      case 'ArrowUp': this.move(e.shiftKey ? -10 : -1); break;
      case 'ArrowDown': this.move(e.shiftKey ? 10 : 1); break;
      case 'ArrowLeft': set(v - unit); break;
      case 'ArrowRight': set(v + unit); break;
      case 'Backspace': holder[key] = d; break;
      case 'KeyC': if (!e.ctrlKey) return; this.copy(); break;
      default: return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
  }

  /** Put only the changed values on the clipboard, ready to paste into tuning.js. */
  copy() {
    const changed = {};
    for (const { group, label, holder, key, initial } of entries) if (holder[key] !== initial) (changed[group] ??= {})[label] = holder[key];
    const text = JSON.stringify(changed, null, 2);
    navigator.clipboard?.writeText(text).then(() => { this.note = 'Copied'; }, () => { this.note = 'Clipboard blocked'; });
    setTimeout(() => { this.note = ''; }, 1500);
  }

  draw(g) {
    if (!this.open) return;
    const first = Math.max(0, Math.min(entries.length - ROWS, this.row - ROWS / 2 | 0));
    g.save();
    g.fillStyle = 'rgba(26,19,51,.92)';
    g.fillRect(X, Y, W, ROWS * ROW_H + 74);
    g.fillStyle = '#FFB938';
    g.fillRect(X, Y, 5, ROWS * ROW_H + 74);
    g.textBaseline = 'middle';
    g.font = '600 13px Consolas, Menlo, monospace';
    g.fillStyle = '#FFF4DC';
    const s = this.stats;
    g.fillText(`${s.fps ?? 0} fps   sim ${(s.sim ?? 0).toFixed(2)} ms   draw ${(s.draw ?? 0).toFixed(2)} ms   res ${Math.round((s.scale ?? 1) * 100)}%`, X + 18, Y + 18);
    g.fillStyle = 'rgba(255,244,220,.65)';
    g.fillText(this.note || '↑↓ select  ←→ change  Shift ×5  Backspace reset  Ctrl+C copy', X + 18, Y + 38);
    for (let i = 0; i < ROWS && first + i < entries.length; i++) {
      const { group, label, holder, key, initial } = entries[first + i], y = Y + 64 + i * ROW_H, v = holder[key], changed = v !== initial;
      if (first + i === this.row) { g.fillStyle = 'rgba(255,185,56,.25)'; g.fillRect(X + 8, y - ROW_H / 2, W - 16, ROW_H); }
      g.fillStyle = 'rgba(255,244,220,.6)'; g.textAlign = 'left'; g.fillText(group, X + 18, y);
      g.fillStyle = '#FFF4DC'; g.fillText(label, X + 108, y);
      g.fillStyle = changed ? '#FFB938' : '#FFF4DC'; g.textAlign = 'right'; g.fillText(String(v), X + W - 20, y);
      g.textAlign = 'left';
    }
    g.restore();
  }
}
