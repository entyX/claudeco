import { W, D } from './layout.js';

const S = 0.25, PAD = 0.32;
const NX = Math.round(12 / S), NZ = Math.round(10 / S);
const cx = (i) => (i + 0.5) * S;

/** Which parts of a floor can be walked on, given the solid boxes standing on it. */
export function makeGrid(boxes) {
const free = new Uint8Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = cx(i), z = cx(j); const wall = x < 0.4 || z < 0.4 || x > W - 0.35 || z > D - 0.35;
  free[j * NX + i] = !wall && !boxes.some(([a, b, c, d]) => x > a - PAD && x < c + PAD && z > b - PAD && z < d + PAD) ? 1 : 0;
}
const isFree = (x, z) => { const i = Math.floor(x / S), j = Math.floor(z / S); return i >= 0 && j >= 0 && i < NX && j < NZ && !!free[j * NX + i]; };

/** The middle of the closest walkable square. */
function nearestFree(x, z) {
  let best = -1, bd = Infinity;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (free[j * NX + i]) { const d = (cx(i) - x) ** 2 + (cx(j) - z) ** 2; if (d < bd) { bd = d; best = j * NX + i; } }
  return best;
}
const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12); for (let k = 1; k < n; k++) if (!isFree(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false; return true; };

/** Waypoints from one point to another, ending exactly on the target even when it is tucked into furniture. */
function findPath(from, to) {
  const s = nearestFree(from.x, from.z), g = nearestFree(to.x, to.z); if (s < 0 || g < 0) return null; const end = { x: to.x, z: to.z };
  if (s === g) return [end];
  const cost = new Float32Array(NX * NZ).fill(Infinity), prev = new Int32Array(NX * NZ).fill(-1), done = new Uint8Array(NX * NZ);
  const gi = g % NX, gj = (g / NX) | 0; const h = (n) => Math.hypot(n % NX - gi, ((n / NX) | 0) - gj);
  const open = [[h(s), s]]; cost[s] = 0;
  while (open.length) {
    let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
    const n = open[m][1]; open[m] = open[open.length - 1]; open.pop();
    if (n === g) break; if (done[n]) continue; done[n] = 1;
    const i = n % NX, j = (n / NX) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue;
      const q = b * NX + a; if (!free[q] || (di && dj && (!free[j * NX + a] || !free[b * NX + i]))) continue;
      const c = cost[n] + (di && dj ? 1.414 : 1); if (c < cost[q]) { cost[q] = c; prev[q] = n; open.push([c + h(q), q]); }
    }
  }
  if (prev[g] < 0) return null;
  const cells = []; for (let n = g; n >= 0; n = prev[n]) cells.push({ x: cx(n % NX), z: cx((n / NX) | 0) }); cells.reverse();
  const out = []; let at = cells[0];
  if (Math.hypot(at.x - from.x, at.z - from.z) > S) out.push(at);
  for (let k = 0; k < cells.length - 1;) { let far = k + 1; for (let m = cells.length - 1; m > k + 1; m--) if (clear(cells[k], cells[m])) { far = m; break; } out.push(cells[far]); k = far; at = cells[k]; }
  out.push(end); return out;
}
const openSpot = (x, z) => { const n = nearestFree(x, z); return n < 0 ? null : { x: cx(n % NX), z: cx((n / NX) | 0) }; };
return { isFree, openSpot, findPath };
}
