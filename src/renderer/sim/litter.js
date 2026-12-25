// The trash on the floor: the fuller the chat, the more of it. Pieces keep their place as the pile grows.
import { W, D, KEEP } from './layout.js';
/** How solid the trash on the floor looks, from a saved setting. It never goes below a faint 10%: hiding it is what the switch is for. */
export const solidity = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0.1, v)) : 0.2);
export const MOST = 48;
const rng = (n) => () => ((n = (Math.imul(n ^ (n >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296);

export class Litter {
  constructor(seed = 1) { this.random = rng(seed); this.bits = []; this.n = 0; this.v = -1; this.base = 0; this.fresh = null; }
  #free(plan, x, z) { return plan.grid.isFree(x, z) && !KEEP.some(([a, b, c, d]) => x > a - 0.2 && x < c + 0.2 && z > b - 0.2 && z < d + 0.2); }
  #spot(plan, i) {
    const r = this.random, id = plan.first('trash'), can = id && plan.items[id]; let best = null, far = -1;
    for (let k = 0; k < 24; k++) { let x, z; if (can && i < 14) { const a = r() * 6.283, d = 0.7 + r() * 2.6; x = can.x + Math.sin(a) * d; z = can.z + Math.cos(a) * d; } else { x = 0.6 + r() * (W - 1.2); z = 0.6 + r() * (D - 1.2); } if (!this.#free(plan, x, z)) continue; const d = Math.min(9, ...this.bits.filter((b, j) => b && j !== i).map((b) => Math.hypot(b.x - x, b.z - z))); if (d > far) { far = d; best = { x, z }; } if (d > 0.75) break; }
    return best;
  }
  /** @param n how many pieces there should be */
  sync(plan, n) {
    if (!plan.first('trash')) n = 0;
    if (this.v !== plan.v) { this.v = plan.v; for (let i = 0; i < MOST; i++) { const b = this.bits[i]; if (b && this.#free(plan, b.x, b.z)) continue; const p = this.#spot(plan, i); this.bits[i] = p ? { ...(b || { kind: Math.floor(this.random() * 5), rot: this.random() * 6.283, size: 0.85 + this.random() * 0.4 }), ...p } : null; } }
    // What a chat still holds right after compacting counts as a clean floor. The first reply afterwards settles how much that is.
    if (this.fresh) { if (this.fresh.n != null && this.fresh.n !== n) this.fresh = null; else this.fresh.n = n; this.base = n; }
    this.base = Math.min(this.base, n); this.n = Math.max(0, Math.min(MOST, Math.round((n - this.base) / Math.max(1, MOST - this.base) * MOST)));
  }
  get lying() { return this.bits.slice(0, this.n).filter((b) => b && !b.swept); }
  /** Stops for the cleaner that between them reach every piece, each the closest to the one before. */
  round(from, reach = 1.6) { const left = [...this.lying], out = []; let at = from; while (left.length) { left.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)); at = { x: left[0].x, z: left[0].z }; out.push(at); for (let i = left.length; i--;) if (Math.hypot(left[i].x - at.x, left[i].z - at.z) < reach) left.splice(i, 1); } return out; }
  sweep(x, z, reach = 1.6) { for (const b of this.lying) if (Math.hypot(b.x - x, b.z - z) < reach + 0.05) b.swept = true; }
  clear() { for (const b of this.bits) if (b) b.swept = false; this.n = 0; this.fresh = {}; }
}
