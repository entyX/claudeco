// One room. x runs along one wall, z along the other. Furniture can be moved, added and removed, so each room has its own live Plan.
import { makeGrid } from './path.js';
import { KINDS, groupOf, inSeason, calendar } from './catalog.js';
export const W = 12, D = 10, WALL = 3;
/** How wide the room's name sign is. It stands on top of the middle of walls w and e. */
export const SIGN = 4.65;
const Q = Math.PI / 2, N = Math.PI;

/** Where things stand until the person moves them. r counts quarter turns, or picks the wall (see SIDES) for things that hang. */
export const HOME = {
  lead: { x: 6.4, z: 2.4, r: 0 }, d1: { x: 7.25, z: 5.3, r: 0 }, d2: { x: 4.95, z: 6.35, r: 2 }, d3: { x: 4.95, z: 5.3, r: 0 }, d4: { x: 7.25, z: 6.35, r: 2 }, d5: { x: 9.5, z: 5.3, r: 0 }, d6: { x: 9.5, z: 6.35, r: 2 },
  couch: { x: 0.72, z: 7.42, r: 1 }, bag1: { x: 2.75, z: 8.6, r: 0 }, bag2: { x: 4.25, z: 9.1, r: 0 }, rug: { x: 2.08, z: 7.75, r: 0 }, board: { x: 2.3, z: 1.9, r: 0 }, servers: { x: 10.45, z: 0.62, r: 0 }, mail: { x: 11.3, z: 3.3, r: 0 }, bin: { x: 8.5, z: 2.45, r: 0 }, tv: { x: 0.4, z: 0, r: 0 },
  cabinet: { x: 4.36, z: 0.52, r: 0 }, bookshelf: { x: 8.42, z: 0.42, r: 0 }, camera: { x: 2.6, z: 0, r: 0 }, records: { x: 11.3, z: 4.75, r: 1 },
  reports: { x: 4.4, z: 2.65, r: 0 }, deskbell: { x: 7.3, z: 8.45, r: 0 }, led: { x: 0.4, z: 0, r: 0 }, gauge: { x: -1.85, z: 0, r: 0 }, tree: { x: 2.75, z: 5.0, r: 0 },
};
/** Helper desks, in the order they come up through the floor. After these, people use a laptop. */
export const SPARE = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];
export const DOOR = { x: 0.55, z: 4.4, rot: Q };
/** The four walls: which way the inside faces, how long, where the middle is, and how it is turned. */
export const WALLS = { n: { n: [0, 1], len: W, x: W / 2, z: 0, ry: 0 }, w: { n: [1, 0], len: D, x: 0, z: D / 2, ry: Q }, s: { n: [0, -1], len: W, x: W / 2, z: D, ry: N }, e: { n: [-1, 0], len: D, x: W, z: D / 2, ry: -Q } };
export const SIDES = ['n', 'w', 's', 'e'];
/** The door and the windows, as [middle, half width] along their wall. */
export const OPENINGS = { n: [], w: [[D / 2 - DOOR.z, 0.8], [D / 2 - 7.42, 1.16]], s: [[0, 1.16]], e: [] };
/** The controls are floorboards: one plank wide, three along each side of the front corner and one in the corner itself. */
export const TILE = (D + 0.24) / 12, TILES = [...Array.from({ length: 6 }, (_, i) => (i < 3 ? { x: W + 0.12 - TILE * (3.5 - i), z: D + 0.12 - TILE / 2 } : { x: W + 0.12 - TILE / 2, z: D + 0.12 - TILE * (i - 1.5) })), { x: W + 0.12 - TILE / 2, z: D + 0.12 - TILE / 2 }];
export const KEEP = [[0, 3.6, 1.45, 5.2], [W + 0.12 - TILE * 4, D + 0.12 - TILE, W, D], [W + 0.12 - TILE, D + 0.12 - TILE * 4, W, D]];

export const kindOf = (id) => (KINDS[id] ? id : /^d\d$/.test(id) ? 'desk' : /^bag\d$/.test(id) ? 'bag' : id.replace(/-\d+$/, ''));
export const angleOf = (id, r) => r * Q + (kindOf(id) === 'bag' ? Math.PI / 4 : 0);
const onTop = (id) => !!KINDS[kindOf(id)]?.top;
const hangs = (id) => !!KINDS[kindOf(id)]?.wall, flat = (id) => !!KINDS[kindOf(id)]?.flat;
const put = (o, a, lx, lz) => ({ x: o.x + lx * Math.cos(a) + lz * Math.sin(a), z: o.z - lx * Math.sin(a) + lz * Math.cos(a) });
/** A spot on the floor `out` from a wall, `u` along it from its middle. */
export const offWall = (r, u, out) => { const w = WALLS[SIDES[r]]; return put({ x: w.x, z: w.z }, w.ry, u, out); };
function boxOf(id, o, part) { const b = KINDS[kindOf(id)][part]; if (!b) return null; const p = put(o, o.r * Q, b[0], b[1]), q = put(o, o.r * Q, b[2], b[3]); return [Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z)]; }
const apart = (a, b) => a[2] <= b[0] + 0.01 || b[2] <= a[0] + 0.01 || a[3] <= b[1] + 0.01 || b[3] <= a[1] + 0.01;
const quarter = (r) => ((Math.round(r) % 4) + 4) % 4, good = (v) => Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every(Number.isFinite);

export class Plan {
  /** @param saved {{[id]: [x, z, r, kind?] | 0}} what the person has moved or added; 0 for what they removed */
  constructor(saved) { this.v = 0; this.idle = {}; this.chairs = new Map(); this.desks = ['lead', ...SPARE].map((id) => this.#seat(id, id, 'desk')); this.lounge = []; this.spots = { git: [{}, {}], mail: [{}, {}], reports: [{}, {}], bell: [{}, {}], tree: [{}, {}] }; this.places = {}; this.reset(saved); }
  #seat(id, item, type, soft) { let s = this.chairs.get(id); if (!s) this.chairs.set(id, s = { id, item, type, soft, x: 0, z: 0, rot: 0 }); return s; }
  reset(saved) {
    this.out = new Set([...(this.out || [])]); this.out.add('lead'); this.want = {}; this.gone = new Set(); this.items = {}; this.kept = {}; const start = structuredClone(HOME); for (const id in start) if (!inSeason(kindOf(id))) delete start[id];
    for (const [id, v] of Object.entries(saved || {})) {
      // What was done to a seasonal piece is kept for when it's back. Taking it away counts for that year only.
      const K = KINDS[kindOf(id)]; if (K?.month !== undefined) { if (!inSeason(kindOf(id))) { this.kept[id] = v; continue; } if (v === -calendar.now().getFullYear()) { this.gone.add(id); delete start[id]; continue; } }
      if (v === 0 && HOME[id] && !KINDS[kindOf(id)].fixed) { this.gone.add(id); delete start[id]; continue; } if (!good(v)) continue; const kind = kindOf(id); if (!HOME[id] && !(KINDS[kind] && !KINDS[kind].fixed && /^[a-z]+-\d+$/.test(id))) continue;
      this.want[id] = { x: v[0], z: v[1], r: quarter(v[2]) }; start[id] ||= this.want[id];
    }
    // Someone who already picked their own version of a piece keeps just that one.
    for (const id in start) if (HOME[id] && !this.want[id] && groupOf(kindOf(id))?.one && Object.keys(this.want).some((k) => groupOf(kindOf(k)) === groupOf(kindOf(id)))) { delete start[id]; this.gone.add(id); }
    // Put things down one at a time, so an old or odd save can never leave two on the same spot.
    const all = Object.keys(start).filter((id) => !SPARE.includes(id)), order = [...all.filter((id) => this.want[id]), ...all.filter((id) => !this.want[id])]; for (const id of SPARE) this.items[id] = start[id]; this.down = new Set();
    for (const id of order) { const o = this.fit(id, this.want[id] || start[id]); if (!o) { if (HOME[id]) this.gone.add(id); delete this.want[id]; continue; } this.items[id] = o; this.down.add(id); } this.down = null;
    for (const id of this.out) if (SPARE.includes(id)) this.items[id] = this.fit(id, this.want[id] || HOME[id]) || HOME[id]; this.rebuild();
  }
  saved() { return { ...this.kept, ...Object.fromEntries([...this.gone].map((id) => [id, KINDS[kindOf(id)].month === undefined ? 0 : -calendar.now().getFullYear()])), ...Object.fromEntries(Object.entries(this.want).filter(([id]) => this.items[id]).map(([id, o]) => [id, [+o.x.toFixed(2), +o.z.toFixed(2), o.r]])) }; }
  has(id) { return this.down ? this.down.has(id) : !!this.items[id] && (!SPARE.includes(id) || this.out.has(id)); }
  #ok(id, o, others) { const b = boxOf(id, o, 'room'); if (b[0] < 0.08 || b[1] < 0.08 || b[2] > W - 0.05 || b[3] > D - 0.05) return false; return flat(id) || (KEEP.every((k) => apart(b, k)) && others.every((k) => apart(b, k))); }
  /** The closest clear spot to where someone wants to put a thing, or null when there is none. */
  fit(id, to, { spare = false, not = [] } = {}) {
    if (hangs(id)) return this.#hang(id, to); const others = Object.keys(this.items).filter((k) => k !== id && !flat(k) && !hangs(k) && (spare || this.has(k))).map((k) => boxOf(k, this.items[k], 'room')); const o = { x: to.x, z: to.z, r: to.r }; const b = boxOf(id, o, 'room');
    o.x += Math.max(0, 0.1 - b[0]) - Math.max(0, b[2] - W + 0.06); o.z += Math.max(0, 0.1 - b[1]) - Math.max(0, b[3] - D + 0.06); if (!not.length && this.#ok(id, o, others)) return o;
    let best = null, bd = 1e9; for (let x = 0.4; x < W; x += 0.1) for (let z = 0.4; z < D; z += 0.1) { const d = (x - to.x) ** 2 + (z - to.z) ** 2; if (d < bd && !not.some((n) => Math.hypot(n.x - x, n.z - z) < 0.7) && this.#ok(id, { x, z, r: o.r }, others)) { bd = d; best = { x, z, r: o.r }; } }
    return best;
  }
  /** The same for things on walls: slides along the wall, then tries the others. */
  #hang(id, to, walls = [to.r, 0, 1, 3, 2], shy = false) {
    const half = KINDS[kindOf(id)].wall / 2 + 0.06, top = onTop(id); for (const r of walls) {
      const side = SIDES[r], edge = WALLS[side].len / 2 - half - 0.1, taken = [...(top ? (side === 'w' || side === 'e' ? [[0, SIGN / 2 + 0.04]] : []) : OPENINGS[side]), ...Object.keys(this.items).filter((k) => k !== id && hangs(k) && onTop(k) === top && this.has(k) && this.items[k].r === r).map((k) => [this.items[k].x, KINDS[kindOf(k)].wall / 2 + 0.06])]; if (shy && !top) taken.push(...this.#shade(r));
      let best = null; const aim = r === to.r ? to.x : 0; for (const u of [aim, ...Array.from({ length: 121 }, (_, i) => (i - 60) * 0.1)]) if (Math.abs(u) <= edge && taken.every(([c, h]) => Math.abs(u - c) >= h + half - 1e-6) && (best === null || Math.abs(u - aim) < Math.abs(best - aim))) best = u; if (best !== null) return { x: best, z: 0, r };
    } return null;
  }
  /** Stretches of a wall with something tall in front of them. */
  #shade(r) { const { n: [nx, nz] } = WALLS[SIDES[r]]; return Object.keys(this.items).filter((k) => KINDS[kindOf(k)].tall && this.has(k)).map((k) => boxOf(k, this.items[k], 'room')).filter((b) => (nx ? (nx > 0 ? b[0] : W - b[2]) : nz > 0 ? b[1] : D - b[3]) < 1).map((b) => { const [p, q] = nx ? [b[1] - D / 2, b[3] - D / 2] : [b[0] - W / 2, b[2] - W / 2], s = r === 0 || r === 3 ? 1 : -1; return [s * (p + q) / 2, (q - p) / 2]; }); }
  move(id, x, z, r = this.items[id].r) { const o = this.fit(id, { x, z, r: quarter(r) }) || this.items[id]; this.items[id] = o; this.want[id] = { ...o }; this.rebuild(); }
  count(kind) { return Object.keys(this.items).filter((id) => kindOf(id) === kind).length; }
  /** Adds one: seats by the lounge, other pieces along the open side where they hide the least, wall pieces on a wall you can see. @returns its id, or null when there is no space */
  add(kind, walls = [0, 1, 2, 3]) {
    const K = KINDS[kind]; if (!K || K.fixed || !inSeason(kind) || this.count(kind) >= K.max) return null; const old = groupOf(kind).one ? Object.keys(this.items).find((id) => KINDS[kindOf(id)].group === K.group) : null, was = old && this.items[old]; if (old) delete this.items[old];
    let id = Object.keys(HOME).find((k) => this.gone.has(k) && kindOf(k) === kind); if (!id) { let n = 1; while (this.items[`${kind}-${n}`]) n++; id = `${kind}-${n}`; }
    const order = [...walls, ...[0, 1, 2, 3].filter((r) => !walls.includes(r))], back = was && !K.wall && !KINDS[kindOf(old)].wall ? was : null; const o = K.wall ? this.#hang(id, { x: 0, r: order[0] }, order, true) || this.#hang(id, { x: 0, r: order[0] }, order) : this.#roomFor(id, back || (HOME[id] && this.gone.has(id) ? HOME[id] : { ...(K.group === 'seats' ? { x: 3.4, z: 7.4 } : K.flat ? { x: 6.2, z: 4.3 } : { x: 11.2, z: 5.6 }), r: 0 }));
    if (!o) { if (old) this.items[old] = was; return null; } if (old) this.#forget(old); this.gone.delete(id); this.items[id] = o; this.want[id] = { ...o }; this.rebuild(); return id;
  }
  /** A spot for something new that keeps clear of where desks come up, and leaves a way to walk to everything. */
  #roomFor(id, to) { const not = []; for (let i = 0; i < 9; i++) { const o = this.fit(id, to, { spare: true, not }); if (!o) return null; this.items[id] = o; const ok = this.#open(); delete this.items[id]; if (ok) return o; not.push(o); } return null; }
  #open() { const I = this.items, g = makeGrid(Object.keys(I).filter((k) => !hangs(k)).map((k) => boxOf(k, I[k], 'solid')).filter(Boolean)); return Object.keys(I).every((k) => { const K = KINDS[kindOf(k)], a = angleOf(k, I[k].r); return hangs(k) || flat(k) || [...(K.fixed ? [[0, -0.98]] : K.seats || []), ...(K.spots || [])].every(([x, z]) => g.findPath(DOOR, put(I[k], a, x, z))); }); }
  #forget(id) { delete this.items[id]; delete this.want[id]; if (HOME[id]) this.gone.add(id); }
  remove(id) { if (!this.items[id] || KINDS[kindOf(id)].fixed) return false; this.#forget(id); this.rebuild(); return true; }
  /** The one to take away when someone removes "a beanbag": the newest. */
  latest(kind) { return Object.keys(this.items).filter((id) => kindOf(id) === kind).at(-1) || null; }
  first(group) { return Object.keys(this.items).find((id) => KINDS[kindOf(id)].group === group) || null; }
  bringOut(id) { delete this.idle[id]; if (this.out.has(id)) return; this.items[id] = this.fit(id, this.want[id] || HOME[id]) || HOME[id]; this.out.add(id); this.rebuild(); }
  /** Desks nobody has used for a moment go back under the floor. */
  tidy(taken, t) { let gone = false; for (const id of this.out) { if (id === 'lead') continue; if (taken.has(id)) delete this.idle[id]; else if ((this.idle[id] ??= t) < t - 3) { this.out.delete(id); delete this.idle[id]; gone = true; } } if (gone) this.rebuild(); }
  rebuild() {
    this.v++; const I = this.items; const set = (o, p, rot) => Object.assign(o, p, { rot });
    for (const s of this.desks) { const o = I[s.item], a = angleOf(s.item, o.r); set(s, put(o, a, 0, -0.98), a); }
    // One seat of everything first, so two people don't have to share a couch while there is a beanbag free.
    const rows = []; for (const id in I) { const K = KINDS[kindOf(id)]; K.seats?.forEach(([lx, lz], n) => { const a = angleOf(id, I[id].r); (rows[n] ||= []).push(set(this.#seat(`${id}:${n}`, id, 'rest', K.soft), put(I[id], a, lx, lz), a)); }); } this.lounge = rows.flat();
    this.grid = makeGrid(Object.keys(I).filter((id) => this.has(id) && !hangs(id)).map((id) => boxOf(id, I[id], 'solid')).filter(Boolean));
    for (const g of ['git', 'mail', 'reports', 'bell', 'tree']) {
      const id = this.first(g); if (!id) { this.places[g] = null; continue; } this.places[g] = this.spots[g]; const o = I[id], K = KINDS[kindOf(id)];
      if (K.spots) { const a = angleOf(id, o.r); this.spots[g].forEach((p, i) => set(p, put(o, a, ...K.spots[i]), a + N)); continue; }
      const at = K.wall ? offWall(o.r, o.x, 0) : o, ring = K.wall ? [[0, 0.85], [0.8, 0.95], [-0.8, 0.95]].map(([u, d]) => offWall(o.r, o.x + u, d)) : [[-0.8, 0.7], [0, 1.05], [0.8, 0.7], [-1.05, 0], [1.05, 0], [-0.8, -0.7], [0, -1.05], [0.8, -0.7]].map(([x, z]) => ({ x: at.x + x, z: at.z + z })); const open = ring.filter((p) => this.grid.isFree(p.x, p.z)); this.spots[g].forEach((p, i) => { const q = open[i] || ring[i]; set(p, q, Math.atan2(at.x - q.x, at.z - q.z)); });
    }
    const near = [...this.desks.filter((s) => this.out.has(s.id)), ...this.lounge, ...(this.places.git || []), ...(this.places.mail || []), ...(this.places.reports || []), ...(this.places.bell || []), ...(this.places.tree || []), DOOR]; this.floor = [];
    for (let z = D - 1.3; z > 0.7; z -= 1) for (let x = 1.6; x < W - 0.8; x += 1) if (this.grid.isFree(x, z) && !near.some((s) => Math.hypot(s.x - x, s.z - z) < 1) && !KEEP.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) this.floor.push(Object.assign(this.#seat(`floor${x.toFixed(1)},${z.toFixed(1)}`, null, 'lap', 'floor'), { x, z, rot: Math.PI / 4 }));
    // Leave a gap between people for as long as there is room to.
    const odd = (s) => Math.round(s.x + s.z) % 2; this.floor.sort((p, q) => odd(p) - odd(q));
  }
}
/** Every solid thing in a plan as a box, for checks. */
export const boxesOf = (plan) => Object.keys(plan.items).filter((id) => !flat(id) && !hangs(id) && plan.has(id)).map((id) => [id, boxOf(id, plan.items[id], 'room')]);
/** Every hanging thing as [id, wall, from, to]. */
export const hungOf = (plan) => Object.keys(plan.items).filter(hangs).map((id) => { const o = plan.items[id], h = KINDS[kindOf(id)].wall / 2; return [id, o.r, o.x - h, o.x + h]; });
