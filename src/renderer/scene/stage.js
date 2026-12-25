// Renderer, camera, light, picking. Knows how to draw the office, not what it means.
import * as THREE from 'three';
import { Room, wallUp, windows, daylight } from './room.js';
import { BUILD } from './items.js';
import { drawUsage, drawTerminal, drawLimitClock } from './boards.js';
import { ClaudeRig, makeCat } from './claude.js';
import { damp, clay, sheet } from './kit.js';
import { Ring } from './ring.js';
import { T } from './theme.js';
import { ringSize } from '../sim/spin.js';
import { W, D, WALL, WALLS, SIDES, TILE, kindOf } from '../sim/layout.js';
import { KINDS } from '../sim/catalog.js';

/** Joined rooms stand wall to wall. */
const STEP = { x: W + 0.4, z: D + 0.4 }; const GAP = 2.6, HOME = { az: Math.PI / 4, el: 0.66 }, TURN = Math.PI * 2; const v = new THREE.Vector3();
/** The camera's own directions for a viewing angle: towards it, to its right, and up. */
function axes(az, el, out = { dir: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() }) { out.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); out.right.set(Math.cos(az), 0, -Math.sin(az)); out.up.crossVectors(out.dir, out.right); return out; }

export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true, powerPreference: 'low-power', premultipliedAlpha: true }); this.r.setClearColor(0, 0); this.r.localClippingEnabled = true; this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.06; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260); this.target = new THREE.Vector3(); this.goal = { x: 0, z: 0, u: 0, p: 0, zoom: 30 }; this.at = { ...this.goal }; this.az = this.azGoal = HOME.az; this.el = this.elGoal = HOME.el; this.eye = axes(this.az, this.el); this.user = { zoom: 1, x: 0, y: 0 };
    this.sun = new THREE.DirectionalLight('#fff', 2.4); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3; this.hemi = new THREE.HemisphereLight('#fff', '#C9A27A', 1.5); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight('#FFC78A', 0, 19, 1.15); this.scene.add(l); return l; });
    this.washes = [0, 1].map(() => { const l = new THREE.PointLight('#fff', 0, 11, 1.3); l.visible = false; this.scene.add(l); return l; }); this.#light();
    this.rooms = new Map(); this.rigs = new Map(); this.ray = new THREE.Raycaster(); this.t = 0; this.view = 'room'; this.focus = null; this.#confettiInit(); this.cat = makeCat(); this.cat.s = { x: 2.35, z: 7.4, mode: 'nap', until: 30, rot: 0.9 }; this.scene.add(this.cat.root); this.day = daylight(); this.dayAt = -99; this.ring = new Ring(); this.scene.add(this.ring.mesh);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }
  /** The light of the theme in use. */
  #light() { const L = T.light; this.r.toneMappingExposure = L.exposure; this.hemi.groundColor.set(L.ground); this.lamps.forEach((l) => l.color.set(L.lamp)); this.washes.forEach((l, i) => { const w = L.wash[i]; l.visible = !!w; if (w) l.color.set(w.color); }); this.tone = { day: new THREE.Color(L.day), night: L.night, sky: new THREE.Color(L.sky), dusk: L.dusk }; }
  /** Dresses every room again after the theme changed. Everything stays where it is. */
  retheme() { this.#light(); const ids = [...this.rooms.keys()]; for (const r of this.rooms.values()) r.dispose(); this.rooms.clear(); for (const id of ids) if (this.visible(id)) this.ensure(id); }
  resize(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); this.reframe(); }
  /** Whether offices are one building, and whether more than one room is in the picture. */
  get wide() { return this.view === 'building' || this.cells?.size > 1; }
  /** @param cells {Map | null} each room's spot in the joined building, or null when offices stand apart */
  setRooms(list, cells = null) {
    if (!cells !== !this.cells) this.user = { zoom: 1, x: 0, y: 0 }; this.cells = cells; this.arm = {};
    const ids = new Set(list.map((r) => r.id)); for (const [id, r] of this.rooms) if (!ids.has(id)) { r.dispose(); this.rooms.delete(id); }
    this.infos = list; for (const info of list) { const r = this.rooms.get(info.id); if (r && r.name !== info.name) r.setName(info.name); } this.#lay(); this.reframe();
  }
  /** Neighbours stand straight out from the wing they are reached by, so going there really goes that way. Seen all together, they stand in a block. */
  #lay() {
    const beside = (k) => { const [x, z] = WALLS[wings[k < 0 ? 'left' : 'right']].n, n = Math.abs(k); return { x: -x * n * (W + GAP), z: -z * n * (D + GAP) }; };
    const list = this.infos, old = this.spots?.get(this.focus), cols = Math.max(1, Math.ceil(Math.sqrt(list.length))), wings = this.wings(), mid = Math.max(0, list.findIndex((r) => r.id === this.focus)); this.spots = new Map(list.map((info, i) => [info.id, this.cells ? { x: this.cells.get(info.id)[0] * STEP.x, z: this.cells.get(info.id)[1] * STEP.z } : this.view === 'building' ? { x: (i % cols) * (W + GAP), z: Math.floor(i / cols) * (D + GAP) } : beside(i - mid)]));
    this.joins = new Map(list.map(({ id }) => [id, new Set(this.cells ? SIDES.filter((side) => this.#beyond(id, side)) : [])]));
    for (const info of list) { const r = this.rooms.get(info.id); if (r) this.#put(r); }
    // Rooms may shuffle along as others open and close; the one being looked at should not appear to jump.
    const now = this.spots.get(this.focus); if (old && now) { this.at.x += now.x - old.x; this.at.z += now.z - old.z; }
  }
  #cell(id, side) { const [i, j] = this.cells.get(id), [x, z] = WALLS[side].n; return [i - x, j - z]; }
  /** The room on the other side of a wall, when offices are joined. */
  #beyond(id, side) { const [i, j] = this.#cell(id, side); for (const [k, c] of this.cells) if (c[0] === i && c[1] === j) return k; return null; }
  /** The room at the outer end of the building on one side: the one last pointed at, or straight along from the current room. */
  #end(way) { const side = this.wings()[way], arm = this.arm?.[way]; if (!this.cells?.has(this.focus)) return this.focus; if (this.cells.has(arm) && !this.#beyond(arm, side)) return arm; let id = this.focus; for (let n; (n = this.#beyond(id, side));) id = n; return id; }
  /** The free spot a new room would take on that side. */
  nextCell(way) { return this.cells?.has(this.focus) ? this.#cell(this.#end(way), this.wings()[way]) : null; }
  #put(r) { const p = this.spots.get(r.id); r.group.position.set(p.x, 0, p.z); }
  /** Rooms are built when first seen, or one at a time in the background. */
  ensure(id) { let r = this.rooms.get(id); const info = this.infos?.find((i) => i.id === id); if (!r && info) { r = new Room(info); this.rooms.set(id, r); this.#put(r); this.scene.add(r.group); } return r; }
  show(view, focus) { const far = this.focus !== focus && !this.cells; if (this.view !== view || far) this.user = { zoom: 1, x: 0, y: 0 }; const was = this.focus; this.view = view; this.#lay(); this.focus = focus; if (view === 'building') for (const i of this.infos) this.ensure(i.id); else this.ensure(focus); this.travelUntil = this.t + (was && far || view === 'building' ? 1.1 : 0); this.reframe(); if (!was) this.snap(); }
  snap() { Object.assign(this.at, this.goal); this.az = this.azGoal; this.el = this.elGoal; }
  /** Turns the view around the room. */
  rotate(da, de = 0) { this.azGoal += da; this.elGoal = Math.max(0.42, Math.min(1.12, this.elGoal + de)); this.reframe(); }
  /** Turns to the next eighth of a circle. */
  turnStep(d) { const s = Math.PI / 4; this.azGoal = (Math.round(this.azGoal / s) + d) * s; this.reframe(); }
  resetView() { this.user = { zoom: 1, x: 0, y: 0 }; this.elGoal = HOME.el; this.azGoal = HOME.az + Math.round((this.azGoal - HOME.az) / TURN) * TURN; this.reframe(); }
  /** Frames the current room, or every room, inside the window. */
  reframe() {
    if (!this.w) return; const list = (this.wide ? [...(this.spots?.values() || [])] : [this.spots?.get(this.focus)]).filter(Boolean); if (!list.length) return;
    const { right, up } = axes(this.azGoal, this.elGoal, Stage.ax), mid = (k, len) => (Math.min(...list.map((r) => r[k])) + Math.max(...list.map((r) => r[k])) + len) / 2, px = mid('x', W), pz = mid('z', D); let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const r of list) for (const x of [-0.35, W + 0.35]) for (const z of [-0.35, D + 0.35]) for (const y of [-0.6, 0, WALL + 0.2]) { if (y > 1 && !wallUp(x < 0 ? 'w' : 'e', this.azGoal) && !wallUp(z < 0 ? 'n' : 's', this.azGoal)) continue; v.set(x + r.x - px, y, z + r.z - pz); const u = v.dot(right), p = v.dot(up); a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, p); d = Math.max(d, p); }
    // Head room for a sign on top of a wall. Right at the far corner it fits in the top padding.
    for (const r of list) for (const id of SIDES) if (wallUp(id, this.azGoal)) { const w = WALLS[id]; for (const s of [1.6 - w.len / 2, w.len / 2 - 1.6]) { v.set(w.x + Math.abs(w.n[1]) * s + r.x - px, WALL + 0.95, w.z + Math.abs(w.n[0]) * s + r.z - pz); const u = v.dot(right), p = v.dot(up); a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, p); d = Math.max(d, p); } }
    const pad = { x: 14, top: 34, bottom: 14 }; const zoom = Math.min((this.w - pad.x * 2) / (b - a), (this.h - pad.top - pad.bottom) / (d - c)) * this.user.zoom; Object.assign(this.goal, { x: px, z: pz, u: (a + b) / 2 - this.user.x / zoom, p: (c + d) / 2 + (pad.top - pad.bottom) / 2 / zoom + this.user.y / zoom, zoom });
  }
  pan(dx, dy) { const lim = Math.max(this.w, this.h) * this.user.zoom * 0.5; this.user.x = Math.max(-lim, Math.min(lim, this.user.x + dx)); this.user.y = Math.max(-lim, Math.min(lim, this.user.y + dy)); this.reframe(); }
  zoomBy(k) { const z = Math.max(0.6, Math.min(4, this.user.zoom * k)); const f = z / this.user.zoom; this.user.zoom = z; this.user.x *= f; this.user.y *= f; this.reframe(); }
  get travelling() { return this.t < (this.travelUntil || 0); }
  get clipped() { return this.user.zoom > 1.04 || Math.abs(this.user.x) > 12 || Math.abs(this.user.y) > 12; }
  visible(id) { return this.wide || id === this.focus || this.t < (this.travelUntil || 0); }

  /** @param s {{bodies:Map, agents, looks:(b)=>object, lit:(roomId)=>boolean}} */
  frame(dt, s) {
    this.t += dt; const t = this.t; if (t - this.dayAt > 20) { this.dayAt = t; this.day = daylight(); }
    if (t - (this.builtAt || 0) > 0.3) { this.builtAt = t; const next = this.infos?.find((i) => !this.rooms.has(i.id)); if (next) this.ensure(next.id); }
    windows.update(t, this.day); const { light, warm } = this.day; const list = [...s.bodies.values()];
    for (const k in this.goal) this.at[k] = damp(this.at[k], this.goal[k], 6, dt); const wasAz = this.az; this.az = damp(this.az, this.azGoal, 12, dt); this.el = damp(this.el, this.elGoal, 12, dt); const { dir, right, up } = axes(this.az, this.el, this.eye), turning = Math.abs(this.az - wasAz) > 1e-4;
    this.target.set(this.at.x, 0, this.at.z).addScaledVector(right, this.at.u).addScaledVector(up, this.at.p); const zoom = this.at.zoom, c = this.cam, hw = this.w / zoom / 2, hh = this.h / zoom / 2; c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix(); c.position.copy(this.target).addScaledVector(dir, 110); c.up.copy(up); c.lookAt(this.target); c.updateMatrixWorld();
    const lampSpots = []; let shifting = turning;
    for (const r of this.rooms.values()) { r.group.visible = this.visible(r.id); if (!r.group.visible) continue; const lit = s.lit(r.id); if (r.update(t, dt, { bodies: list.filter((b) => b.room === r.id), agents: s.agents, day: this.day, lit, focus: this.cells ? true : r.id === this.focus && this.view === 'room', joins: this.joins.get(r.id), az: this.az, el: this.el, zoom, ...s.room(r.id) })) shifting = true; if (lit) lampSpots.push(r); }
    lampSpots.sort((a, b) => (b.id === this.focus) - (a.id === this.focus)); this.lamps.forEach((l, i) => { const r = lampSpots[i]; l.intensity = damp(l.intensity, r ? T.light.low + (1 - light) * T.light.high : 0, 4, dt); if (r) l.position.set(W / 2 + r.group.position.x, 3.9, D / 2 + r.group.position.z + 0.5); }); this.washes.forEach((l, i) => { const w = T.light.wash[i], r = lampSpots[0]; if (!w) return; l.intensity = damp(l.intensity, r ? w.power : 0, 4, dt); if (r) l.position.set(w.at[0] + r.group.position.x, w.at[1], w.at[2] + r.group.position.z); });
    const tone = this.tone; this.sun.intensity = (0.55 + light * 1.75) * T.light.sun; this.sun.color.set(tone.night).lerp(tone.day, light).lerp(Stage.gold, warm * 0.5); this.hemi.intensity = (0.86 + light * 0.64) * T.light.hemi; this.hemi.color.set(tone.dusk).lerp(tone.sky, light);
    const f = this.wide ? null : this.rooms.get(this.focus), all = f ? [f.group.position] : [...(this.spots?.values() || [])], x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x)) + W, z0 = Math.min(...all.map((p) => p.z)), z1 = Math.max(...all.map((p) => p.z)) + D; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ext = f ? 10 : (Math.max(x1 - x0, z1 - z0) + GAP) * 0.78; this.sun.target.position.set(cx, 0, cz); const turn = this.az - HOME.az, sx = 0.8 * Math.cos(turn) + 0.42 * Math.sin(turn), sz = 0.42 * Math.cos(turn) - 0.8 * Math.sin(turn); this.sun.position.set(cx + sx * 40, 52, cz + sz * 40); const sc = this.sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 5; sc.far = 130; sc.updateProjectionMatrix(); }
    // Claudes.
    for (const b of list) { let g = this.rigs.get(b.key); if (!g) { g = new ClaudeRig(b.key); this.rigs.set(b.key, g); this.scene.add(g.root); } const r = this.rooms.get(b.room); g.root.visible = !!r?.group.visible; if (!g.root.visible) continue; g.dress(s.looks(b)); g.animate(b, t, dt); this.#carry(b, g, s.ring); g.root.position.add(r.group.position); if (b.leader && b.pose === 'cheer') { if (!g.popped) { g.popped = true; this.pop(g.root.position); } } else g.popped = false; }
    for (const [k, g] of this.rigs) if (!s.bodies.has(k)) { g.dispose(); this.rigs.delete(k); }
    const rr = s.ring && !this.warp && this.rooms.get(s.ring.room); this.ring.update(dt, rr ? s.ring : null, rr?.items[s.ring?.id], rr?.group.position);
    this.#cat(dt, s); this.#confetti(dt); this.r.shadowMap.needsUpdate = shifting || this.cat.s.mode === 'walk' || list.some((b) => b.moving && this.visible(b.room)) || t < (this.travelUntil || 0) + 0.5 || (this.tickN = (this.tickN || 0) + 1) % 4 === 0; if (this.warp) this.warp.render(() => this.r.render(this.scene, c)); else this.r.render(this.scene, c);
  }
  /** Someone sitting on a piece that is being spun goes round with it. */
  #carry(b, g, ring) { if (!ring?.swing || b.seat?.item !== ring.id || b.seatRoom !== ring.room || b.room !== ring.room || b.moving) return; const o = this.rooms.get(b.room)?.items[ring.id]; if (!o) return; const p = g.root.position, x = p.x - o.position.x, z = p.z - o.position.z, c = Math.cos(ring.swing), n = Math.sin(ring.swing); p.x = o.position.x + x * c + z * n; p.z = o.position.z - x * n + z * c; g.root.rotation.y += ring.swing; }
  /** How the pointer lies to the ring around a piece: null when far from it, otherwise the way it points from the middle, and whether it is on the ring itself. */
  ringAt(x, y, room, id) { const g = this.rooms.get(room)?.items[id], p = g && this.floorAt(x, y, room); if (!p) return null; const far = Math.hypot(p.x - g.position.x, p.z - g.position.z) - ringSize(id), inside = p.x > 0 && p.z > 0 && p.x < W && p.z < D; return { p, mid: { x: g.position.x, z: g.position.z }, on: inside && Math.abs(far) < 0.24, near: far < 0.45 }; }
  /** Where on a ring its arrow is easiest to see: as near to you as it can be without something standing in front. */
  ringFront(room, id) {
    const r = this.rooms.get(room), g = r?.items[id]; if (!g) return this.az; const R = ringSize(id);
    const open = (b) => [-0.45, 0, 0.45].every((s) => { const x = g.position.x + Math.sin(b + s / R) * R, z = g.position.z + Math.cos(b + s / R) * R; if (x < 0.1 || z < 0.1 || x > W - 0.1 || z > D - 0.1) return false; const p = this.#screen(v.set(x + r.group.position.x, 0.06, z + r.group.position.z)), h = this.pickAt(p.x, p.y); return !h || !!h.floor || (!!h.item && !!KINDS[kindOf(h.item)].flat); });
    for (let i = 0; i < 12; i++) for (const way of i ? [1, -1] : [1]) if (open(this.az + way * i * 0.26)) return this.az + way * i * 0.26; return this.az;
  }
  /** Screen position of a point above a Claude's head. */
  head(key, up = 1.5) { const g = this.rigs.get(key); if (!g || !g.root.visible) return null; v.copy(g.root.position); v.y += up + g.lift; return this.#screen(v); }
  roomTop(id) { const r = this.rooms.get(id); if (!r?.group.visible) return null; v.set(Math.sin(this.az) > 0 ? 0 : W, WALL + 0.9, Math.cos(this.az) > 0 ? 0 : D).add(r.group.position); return this.#screen(v); }
  #screen(p) { p.project(this.cam); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h }; }
  /** The corners of each room on screen: its floor, and as high as a sign on top of the walls that are up. */
  shells() {
    const out = []; for (const r of this.rooms.values()) { if (!r.group.visible) continue; const pts = [], at = (x, y, z) => { const p = this.#screen(v.set(x, y, z).add(r.group.position)); pts.push([p.x, p.y]); };
      for (const x of [0, W]) for (const z of [0, D]) { at(x, 0, z); at(x, -0.5, z); if (SIDES.some((id) => { const w = WALLS[id]; return r.walls[id].g.visible && Math.abs((x - w.x) * w.n[0] + (z - w.z) * w.n[1]) < 0.4; })) at(x, WALL + 0.9, z); } out.push(pts); } return out;
  }
  computerPoint(room, id) { const r = this.rooms.get(room), m = r?.pickables().find((c) => c.userData.computer === id); return m ? this.#screen(m.getWorldPosition(v)) : null; }
  /** The room with the floorboard buttons. In a joined building that is one at the front, where nothing stands in the way. */
  get padRoom() {
    if (!(this.cells?.size > 1) || !this.cells.has(this.focus)) return this.focus; const s = Math.sin(this.azGoal), c = Math.cos(this.azGoal); let best = this.focus, most = -Infinity;
    for (const [id, [i, j]] of this.cells) { if (this.joins.get(id)?.has('e') || this.joins.get(id)?.has('s')) continue; const near = i * W * s + j * D * c + (id === this.focus ? 3 : 0); if (near > most) { most = near; best = id; } } return best;
  }
  /** Where the floorboard buttons are on screen: their four corners. */
  pads() { const r = this.rooms.get(this.padRoom); if (!r?.group.visible || this.view !== 'room') return []; const h = TILE / 2; return r.pads.map((p) => ({ id: p.id, at: [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z]) => this.#screen(p.g.localToWorld(v.set(x, 0, z)))) })); }
  /** The two sides of the room nearest to you: the left wing and the right wing. */
  wings() { const s = Math.sin(this.azGoal), c = Math.cos(this.azGoal), side = (way) => SIDES.map((id) => { const [x, z] = WALLS[id].n; return [way * -(x * c - z * s) - 0.5 * (x * s + z * c), id]; }).sort((a, b) => b[0] - a[0])[0][1]; return { left: side(-1), right: side(1) }; }
  /** A short, wide triangle beside a wing: its long side runs along the wing, its tip points away. Squared up on screen, so both short sides look equal from any angle. */
  arrow(way) {
    const r = this.rooms.get(this.#end(way)); if (!r?.group.visible || this.view !== 'room' || this.travelling) return null; const w = WALLS[this.wings()[way]], [nx, nz] = w.n, at = (u, o) => this.#screen(r.group.localToWorld(v.set(w.x - nx * o + nz * u, -0.6, w.z - nz * o + nx * u)));
    const a = at(-0.75, 1), b = at(0.75, 1), out = at(0, 2), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dx = b.x - a.x, dy = b.y - a.y, side = Math.sign((out.x - m.x) * -dy + (out.y - m.y) * dx) || 1; return [a, b, { x: m.x - dy * side * 0.34, y: m.y + dx * side * 0.34 }];
  }
  /** Which wing the pointer is by, from a little inside the room to a little past the triangle. */
  wingAt(x, y) { if (this.view !== 'room' || this.travelling) return null; if (!this.rooms.get(this.focus)) return null;
    const ids = this.cells ? [...this.cells.keys()].filter((id) => this.rooms.has(id)) : [this.focus], spot = new Map(ids.map((id) => [id, this.floorAt(x, y, id)])), under = ids.find((id) => { const p = spot.get(id); return p.x > -0.2 && p.x < W + 0.2 && p.z > -0.2 && p.z < D + 0.2; });
    const near = (under ? [under] : ids).flatMap((id) => Object.entries(this.wings()).filter(([, side]) => !this.cells || !this.#beyond(id, side)).map(([way, side]) => { const w = WALLS[side], [nx, nz] = w.n, p = spot.get(id), dx = p.x - w.x, dz = p.z - w.z; return { id, way, o: -(dx * nx + dz * nz), along: Math.abs(dx * nz + dz * nx) < w.len / 2 + 0.4 }; })).filter((e) => e.along && e.o > -2 && e.o < 4).sort((a, b) => Math.abs(a.o) - Math.abs(b.o))[0];
    if (!near) return null; this.arm = { ...this.arm, [near.way]: near.id }; return near.way;
  }
  /** The spot on the floor under the pointer, as seen from one room. */
  floorAt(x, y, id = this.focus) { const r = this.rooms.get(id); if (!r) return null; this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); const { origin: o, direction: d } = this.ray.ray, k = -o.y / d.y; return { x: o.x + d.x * k - r.group.position.x, z: o.z + d.z * k - r.group.position.z }; }

  /** The spot on a wall under the pointer: which wall, and how far along it. Only walls you can see count. */
  wallAt(x, y, top = false) { if (top) return this.#wallTopAt(x, y); const r = this.rooms.get(this.focus); if (!r) return null; this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); const up = SIDES.filter((id) => r.walls[id].k > 0.5), h = this.ray.intersectObjects(up.map((id) => r.walls[id].solid), false)[0]; if (!h) return null; const side = up.find((id) => r.walls[id].solid === h.object); return { r: SIDES.indexOf(side), x: r.walls[side].g.worldToLocal(h.point).x }; }
  /** The same for things that sit on top of walls: each wall you can see counts as reaching well above itself. */
  #wallTopAt(x, y) {
    const r = this.rooms.get(this.focus); if (!r) return null; this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); const { origin: o, direction: d } = this.ray.ray; let best = null, near = Infinity;
    for (const [i, id] of SIDES.entries()) { const w = WALLS[id], [nx, nz] = w.n, into = d.x * nx + d.z * nz; if (r.walls[id].k <= 0.5 || into > -1e-4) continue; const k = ((w.x + r.group.position.x - o.x) * nx + (w.z + r.group.position.z - o.z) * nz) / into; const high = o.y + d.y * k; if (k >= near || high < 0 || high > WALL + 2.5) continue; const u = r.walls[id].g.worldToLocal(v.copy(d).multiplyScalar(k).add(o)).x; if (Math.abs(u) > w.len / 2 + 0.3) continue; near = k; best = { r: i, x: u }; }
    return best;
  }
  /** Walls you can see from here, the one facing you most first. */
  wallsUp() { const face = (id) => WALLS[id].n[0] * Math.sin(this.azGoal) + WALLS[id].n[1] * Math.cos(this.azGoal); return SIDES.map((id, i) => [face(id), i]).filter(([f]) => f > 0.09).sort((a, b) => b[0] - a[0]).map(([, i]) => i); }
  /** Just above a piece of furniture, for labels. */
  itemPoint(id, up = 1.25, room = this.focus) { const g = this.rooms.get(room)?.items[id]; if (!g) return null; g.getWorldPosition(v); v.y += up; return this.#screen(v); }

  /** What is under the pointer: a Claude, a computer, the cat, a room, or nothing. */
  pickAt(x, y) {
    if (!this.w) return null; this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); const objs = []; for (const g of this.rigs.values()) if (g.root.visible) objs.push(g.pick); if (this.cat.root.visible) objs.push(this.cat.pick); for (const r of this.rooms.values()) if (r.group.visible) objs.push(...r.pickables(), ...(this.view === 'building' ? [r.box] : []));
    const hits = this.ray.intersectObjects(objs, false); if (!hits.length) return null; const top = hits.map((h) => h.object.userData).find((u) => u.claude || u.cat || u.item || u.station || u.computer); if (top) return top.claude ? { claude: top.claude } : top.cat ? { cat: true } : top.station ? { station: top.station, item: top.item, room: top.room } : { computer: top.computer, desk: top.desk, item: top.item, room: top.room }; const r = hits.find((h) => h.object.userData.room); return { room: r?.object.userData.room || this.focus, floor: true };
  }
  #cat(dt, s) {
    const c = this.cat, k = c.s, t = this.t; const id = this.view === 'room' && !this.cells ? this.focus : this.rooms.has(this.catRoom) ? this.catRoom : this.focus; this.catRoom = id; const r = this.rooms.get(id); c.root.visible = !!r?.group.visible; if (!r) return;
    if (s.cat === false) { c.root.visible = false; return; } const plan = s.room(id).plan, g = plan.grid; if (k.mode !== 'walk' && !g.isFree(k.x, k.z) && k.v !== plan.v) { k.until = 0; k.v = plan.v; }
    if (k.mode !== 'walk' && t > k.until) { const nap = Math.random() < 0.45, rid = plan.first('rug'), rug = rid && plan.items[rid]; const p = nap && rug ? g.openSpot(rug.x, rug.z - 0.3) : g.openSpot(1.5 + Math.random() * 9, 3.5 + Math.random() * 5); k.path = (p && g.findPath(k, p)) || []; k.next = nap ? 'nap' : 'sit'; k.mode = 'walk'; k.v = plan.v; }
    if (k.mode === 'walk') { let left = 1.25 * dt; while (left > 0 && k.path.length) { const p = k.path[0], dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz); if (d > 0.01) { let q = Math.atan2(dx, dz) - k.rot; q = Math.atan2(Math.sin(q), Math.cos(q)); k.rot += q * Math.min(1, dt * 8); } if (d <= left) { k.x = p.x; k.z = p.z; k.path.shift(); left -= d; } else { k.x += dx / d * left; k.z += dz / d * left; left = 0; } } if (!k.path.length) { k.mode = k.next; k.until = t + (k.mode === 'nap' ? 40 : 9) + Math.random() * 20; } }
    const nap = k.mode === 'nap', w = k.mode === 'walk'; c.root.position.set(k.x + r.group.position.x, (nap ? 0.04 : 0) + (w ? Math.abs(Math.sin(t * 9)) * 0.03 : 0), k.z + r.group.position.z); c.root.rotation.y = k.rot; c.body.scale.y = nap ? 0.86 + Math.sin(t * 1.4) * 0.04 : 1; c.head.position.y = damp(c.head.position.y, nap ? 0.25 : 0.43, 6, dt); c.head.rotation.z = w ? 0 : Math.sin(t * 0.6) * 0.12; c.tail.rotation.set(nap ? -1.5 : -0.7, 0, Math.sin(t * (this.purr > t ? 7 : 1.8)) * 0.45);
  }
  get catWalks() { return this.cat.root.visible && this.cat.s.mode === 'walk'; }
  petCat() { this.purr = this.t + 2.5; const p = this.cat.root.position.clone(); v.copy(p); v.y += 1.1; return this.#screen(v); }

  #confettiInit() { const n = 130; const g = new THREE.PlaneGeometry(0.13, 0.085); this.conf = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); this.bits = Array.from({ length: n }, (_, i) => { this.conf.setColorAt(i, new THREE.Color(['#D7336C', '#F2C14E', '#4FA3A0', '#6C9BD9', '#9A78C2'][i % 5])); return { life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6 }; }); this.conf.frustumCulled = false; this.conf.visible = false; this.scene.add(this.conf); }
  pop(at) { this.bits.forEach((b) => { const a = Math.random() * 6.283, s = 0.6 + Math.random() * 2.2; b.p.set(at.x, at.y + 1.6, at.z); b.v.set(Math.sin(a) * s, 3.4 + Math.random() * 3.2, Math.cos(a) * s); b.life = 1.6 + Math.random(); }); this.conf.visible = true; }
  #confetti(dt) { if (!this.conf.visible) return; let any = false; const m = Stage.m, e = Stage.e; this.bits.forEach((b, i) => { b.life -= dt; if (b.life > 0) { any = true; b.v.y -= 8 * dt; b.v.multiplyScalar(1 - 1.1 * dt); b.p.addScaledVector(b.v, dt); if (b.p.y < 0.04) { b.p.y = 0.04; b.v.set(0, 0, 0); } e.set(b.r + b.life * 7, b.r * 2, b.life * 5); m.makeRotationFromEuler(e).setPosition(b.p); } else m.makeScale(0, 0, 0); this.conf.setMatrixAt(i, m); }); this.conf.instanceMatrix.needsUpdate = true; this.conf.visible = any; }

  /** A photo for the ID badge. */
  portrait(look, size = 220) {
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#fff', '#E8C9B0', 2.1)); const d = new THREE.DirectionalLight('#fff', 2.2); d.position.set(2, 3, 3); sc.add(d); const g = new ClaudeRig('photo'); g.dress(look); g.nextBlink = 9; g.root.rotation.y = -0.28; sc.add(g.root); const cam = new THREE.OrthographicCamera(-0.95, 0.95, 0.95, -0.95, 0.1, 20); cam.position.set(0, 1.35, 5); cam.lookAt(0, 0.79, 0);
    const url = this.#snap(sc, cam, size); g.dispose(); return url;
  }
  #snap(sc, cam, size) {
    const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const tm = this.r.toneMapping; this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); const px = new Uint8Array(size * size * 4); this.r.readRenderTargetPixels(rt, 0, 0, size, size, px); this.r.setRenderTarget(null); this.r.toneMapping = tm;
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d'), im = x.createImageData(size, size); for (let r = 0; r < size; r++) im.data.set(px.subarray((size - 1 - r) * size * 4, (size - r) * size * 4), r * size * 4); x.putImageData(im, 0, 0); rt.dispose(); return cv.toDataURL();
  }
  /** A picture of one catalog piece, showing what it would show with a normal day's work going on. */
  photoOf(kind, facts, size = 260) {
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#fff', '#E8C9B0', 2.1)); const d = new THREE.DirectionalLight('#fff', 2.4); d.position.set(3, 5, 3); sc.add(d); const g = new THREE.Group(); sc.add(g); const mats = clay(), sheets = [sheet(660, 420, (c, w, h) => drawUsage(c, w, h, facts.usage)), sheet(512, 300, (c, w, h) => drawTerminal(c, w, h, facts.feed || [], facts.title, true)), sheet(256, 256, (c, w, h) => drawLimitClock(c, w, h, facts.usage, facts.now))];
    const kit = { solid: mats, soft: mats, accent: T.rugs[0], own: (m) => m, mesh: (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }, hit() {}, usage: sheets[0], tv: sheets[1], clock: sheets[2] }; const tick = BUILD[kind](kit, `${kind}-1`, g); if (kind === 'board') g.rotation.y = Math.PI / 4;
    const f = { lit: true, day: { light: 0.6 }, reports: { out: true, filed: 7 }, battery: { level: 0.8, charging: false }, now: facts.now, full: 0.5, commits: 6, needs: 1, music: true, using: () => true, last: () => facts.now }; for (let i = 0; i < 40; i++) tick?.(0.3 + i * 0.05, 0.05, f, g); const az = KINDS[kind].wall ? 0.5 : Math.PI / 4, { dir, right, up } = axes(az, KINDS[kind].wall ? 0.32 : 0.5); g.updateWorldMatrix(true, true); let a = 1e9, b = -1e9, c = 1e9, e = -1e9; g.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i); if (o.isInstancedMesh) { o.getMatrixAt(i % Math.max(1, o.count), Stage.m); v.applyMatrix4(Stage.m); } v.applyMatrix4(o.matrixWorld); const x = v.dot(right), y = v.dot(up); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); } });
    const half = Math.max(b - a, e - c) / 2 * 1.1, cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 60); g.traverse((o) => { if (o.isSprite) o.visible = false; }); cam.position.copy(right).multiplyScalar((a + b) / 2).addScaledVector(up, (c + e) / 2).addScaledVector(dir, 20); cam.up.copy(up); cam.lookAt(v.copy(cam.position).addScaledVector(dir, -1)); const url = this.#snap(sc, cam, size); g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); }); for (const x of sheets) x.tex.dispose(); mats.dispose(); return url;
  }
}
Stage.gold = new THREE.Color('#FFB26B'); Stage.m = new THREE.Matrix4(); Stage.e = new THREE.Euler(); Stage.ax = axes(0, 0);
