// Which spot each room takes when offices are joined into one building. Rooms sit on a grid, [across, down], and always touch.
import { W, D } from './layout.js';

export const NEXT = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const key = (c) => c.join(), good = (c) => Array.isArray(c) && c.length === 2 && c.every((n) => Number.isInteger(n) && Math.abs(n) < 100);

/** Every room keeps the spot it had, as long as that spot still touches the rest. The others go wherever keeps the building compact.
 * @param want {{[id]: [number, number] | undefined}} @returns {Map<string, [number, number]>} */
export function arrange(ids, want = {}) {
  const at = new Map(), taken = new Set(), left = [...ids]; const put = (id, c) => { at.set(id, c); taken.add(key(c)); left.splice(left.indexOf(id), 1); };
  const touches = (c) => NEXT.filter(([i, j]) => taken.has(key([c[0] + i, c[1] + j]))).length; if (!left.length) return at;
  const first = left.find((id) => good(want[id])); put(first ?? left[0], first ? [...want[first]] : [0, 0]);
  while (left.length) {
    const back = left.find((id) => good(want[id]) && !taken.has(key(want[id])) && touches(want[id])); if (back) { put(back, [...want[back]]); continue; }
    const all = [...at.values()]; let best = null, least = Infinity;
    for (const [x, z] of all) NEXT.forEach(([i, j], n) => { const c = [x + i, z + j]; if (taken.has(key(c))) return; const across = [...all, c].map((q) => q[0]), down = [...all, c].map((q) => q[1]), w = (Math.max(...across) - Math.min(...across) + 1) * W, d = (Math.max(...down) - Math.min(...down) + 1) * D; const cost = Math.max(w, d) * 100 + Math.min(w, d) - touches(c) * 5 + n; if (cost < least) { least = cost; best = c; } });
    put(left[0], best);
  }
  return at;
}
