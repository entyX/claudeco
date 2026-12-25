// A room. Every object in it does a job, and anything that is not needed right now is put away.
import * as THREE from 'three';
import { Kit, clay, sheet, damp, hash } from './kit.js';
import { drawTerminal, drawUsage, drawSign, drawLimitClock, iconTex } from './boards.js';
import { W, D, WALL, WALLS, SIDES, SPARE, DOOR, TILE, TILES, SIGN, angleOf, kindOf } from '../sim/layout.js';
import { KINDS } from '../sim/catalog.js';
import { T } from './theme.js';
import { floor, wall, under, groove } from './surfaces.js';
import { MOST } from '../sim/litter.js';
import { OAK, monitorX, deskRug, desk, Hatch, holed, FLOORLINE } from './furniture.js';
import { BUILD, TRASH, SHARED, openReport } from './items.js';

export const DEC = new Date().getMonth() === 11;

const share = (tex) => { tex.userData.shared = true; return tex; };

/** The view outside, shared by every window: follows the clock, with snow in December. */
export const windows = {
  sheet: null, at: -9, flakes: Array.from({ length: 46 }, () => [Math.random(), Math.random(), 1 + Math.random() * 2.2]),
  get tex() { this.sheet ||= sheet(256, 192); return share(this.sheet.tex); },
  update(t, day) {
    this.tex; if (t - this.at < (DEC ? 0.12 : 30)) return; this.at = t;
    this.sheet.draw((g, w, h) => {
      const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(); const { light, warm } = day; const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, mix(mix('#1B2350', '#7FBDE8', light), '#7C6BB0', warm * 0.6)); gr.addColorStop(1, mix(mix('#3A3F7A', '#D8EEF7', light), '#FFB38A', warm)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (light < 0.35) { g.fillStyle = `rgba(255,255,255,${0.8 - light * 2})`; for (let i = 0; i < 22; i++) g.fillRect((i * 67) % w, (i * 37) % 90, 2, 2); g.fillStyle = '#FFF4D0'; g.beginPath(); g.arc(196, 40, 15, 0, 7); g.fill(); } else { g.fillStyle = 'rgba(255,250,225,.9)'; g.beginPath(); g.arc(58, 118 - light * 76, 17, 0, 7); g.fill(); }
      [[0, 64, 60], [54, 44, 88], [92, 58, 52], [146, 40, 100], [182, 80, 66]].forEach(([x, bw, bh], n) => { g.fillStyle = mix(mix('#141A3C', '#8FA9BC', light), '#8A6A92', warm * 0.6); g.fillRect(x, h - bh, bw, bh); if (DEC) { g.fillStyle = mix('#A9B4DA', '#fff', light); g.fillRect(x, h - bh, bw, 5); } if (light < 0.6) for (let a = 0; a < bw - 14; a += 13) for (let b = 12; b < bh - 8; b += 15) if ((a * 7 + b * 3 + n) % 5 < 2) { g.fillStyle = '#FFD98A'; g.fillRect(x + a + 6, h - bh + b, 6, 8); } });
      if (DEC) { g.fillStyle = 'rgba(255,255,255,.92)'; for (const f of this.flakes) { f[1] += 0.012 * f[2]; if (f[1] > 1) f[1] = 0; g.beginPath(); g.arc(((f[0] + Math.sin(t * 0.6 + f[2] * 9) * 0.02) % 1) * w, f[1] * h, f[2], 0, 7); g.fill(); } }
    });
  },
};
export function daylight(date = new Date()) { const h = date.getHours() + date.getMinutes() / 60; const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }; return { light: sm(6, 8.5, h) * (1 - sm(16.6, 19, h)), warm: Math.max(0, 1 - Math.abs(h - 7) / 1.4, 1 - Math.abs(h - 17.4) / 1.6) }; }

/** A wall is up only when it is behind the room from where you are looking. */
export const wallUp = (id, az) => WALLS[id].n[0] * Math.sin(az) + WALLS[id].n[1] * Math.cos(az) > 0.09;
/** The controls, one floorboard each, around the front corner. */
export const PADS = ['rooms', 'team', 'home', 'zoom', 'rotate', 'settings', 'chat'];

/** Where the opening in a shared wall is, along that wall. Two rooms' openings line up. */
const GAPS = { w: D / 2 - DOOR.z, e: DOOR.z - D / 2, n: 1.25 - W / 2, s: W / 2 - 1.25 };

const screenGeo = new THREE.PlaneGeometry(0.88, 0.53), backGeo = new THREE.CircleGeometry(0.075, 20), unseen = new THREE.MeshBasicMaterial({ visible: false });

export class Room {
  constructor(info) {
    this.id = info.id; const n = hash(info.name + info.id), accent = T.rugs[n % 6]; this.group = new THREE.Group(); this.mats = []; this.dim = 1;
    const F = floor(), P = wall(), boards = () => own(new THREE.MeshStandardMaterial({ map: F.map, roughness: F.rough, ...(F.glow ? { emissive: '#fff', emissiveMap: F.glow, emissiveIntensity: 0.62 } : {}) })); const own = (m) => { this.mats.push(m); m.userData.base = m.color.clone(); m.userData.glow = m.emissiveIntensity; return m; }; const solid = own(clay()), paint = own(new THREE.MeshStandardMaterial({ color: T.paint[n % 6], roughness: 0.95, map: P?.map || null, ...(P?.glow ? { emissive: '#fff', emissiveMap: P.glow, emissiveIntensity: 0.8 } : {}) }));
    const mesh = (parent, g, m, x = 0, y = 0, z = 0, cast = false) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = cast; parent.add(o); return o; };
    const hit = (parent, w, h, d, x, y, z, data) => { const o = mesh(parent, w.isBufferGeometry ? w : new THREE.BoxGeometry(w, h, d), unseen, x, y, z); o.userData = { ...data, room: this.id }; this.hits.push(o); return o; };
    this.solid = []; this.hits = [];
    this.solid.push(mesh(this.group, new Kit().box(W + 0.7, 0.55, D + 0.7, '@base', W / 2, -0.6, D / 2, { r: 0.16 }).build(), holed(own(clay()))), mesh(this.group, new THREE.BoxGeometry(W + 0.24, 0.1, D + 0.24), holed(boards()), W / 2, -0.05, D / 2));
    mesh(this.group, new Kit().box(1.0, 0.03, 1.3, '@mat', DOOR.x + 0.12, 0, DOOR.z, { r: 0.01 }).build(), solid); for (const o of this.solid) o.userData = { room: this.id };
    const sh = mesh(this.group, new THREE.PlaneGeometry(W * 1.32, D * 1.34), new THREE.MeshBasicMaterial({ map: under(), transparent: true, depthWrite: false }), W / 2, -0.95, D / 2); sh.rotation.x = -Math.PI / 2; sh.renderOrder = -1;

    // Walls, each with whatever hangs on it, so the whole side can be put away.
    this.sign = sheet(1024, 176); this.walls = {}; const signMat = new THREE.MeshBasicMaterial({ map: this.sign.tex, transparent: true }), pane = new THREE.MeshBasicMaterial({ map: windows.tex });
    for (const id in WALLS) {
      const w = WALLS[id], g = new THREE.Group(), long = w.len + 0.4; g.position.set(w.x, 0, w.z); g.rotation.y = w.ry; this.group.add(g); this.walls[id] = { g, k: wallUp(id, Math.PI / 4) ? 1 : 0, solid: mesh(g, new THREE.BoxGeometry(long, WALL, 0.2), paint, 0, WALL / 2, -0.1, true), outer: [], glass: null }; const outer = this.walls[id].outer; outer.push(this.walls[id].solid); this.walls[id].solid.userData = { room: this.id };
      const k = new Kit().box(long + 0.1, 0.12, 0.32, '@cap', 0, WALL, -0.1).box(w.len, 0.2, 0.08, '@skirt', 0, 0, 0.04, { r: 0.02 });
      const window = (x) => { k.box(2.24, 1.7, 0.12, '@frame', x, 1.12, 0.03, { r: 0.03 }); outer.push(mesh(g, new THREE.PlaneGeometry(1.96, 1.44), pane, x, 1.97, 0.095)); k.box(0.07, 1.46, 0.1, '@frame', x, 1.24, 0.09, { r: 0.01 }); };
      if (id === 's') window(0);
      if (id === 'w' || id === 'e') { const s = mesh(g, new THREE.PlaneGeometry(SIGN, 0.8), signMat, 0, WALL + 0.51, -0.02); s.castShadow = false; }
      if (id === 'w') {
        window(D / 2 - 7.42); const x = D / 2 - DOOR.z; k.box(1.5, 2.35, 0.14, '@frame', x, 0, 0.03, { r: 0.03 }); k.box(1.24, 2.2, 0.06, '#120D18', x, 0, 0.08, { r: 0.01 });
        const leaf = new THREE.Group(); leaf.position.set(x - 0.6, 0, 0.12); mesh(leaf, new Kit().box(1.2, 2.16, 0.08, '@door', 0.6, 0.02, 0, { r: 0.02 }).box(0.7, 0.7, 0.03, '@panel', 0.6, 1.25, 0.04, { r: 0.03 }).ball(0.07, '@knob', 1.05, 0.98, 0.08).build(), solid); g.add(leaf); this.leaf = leaf; outer.push(leaf); hit(g, 1.5, 2.35, 0.3, x, 1.17, 0.12, { station: 'rooms', wall: 'w' });
      }
      outer.push(mesh(g, k.build(), solid));
    }

    // Everything that can be moved stands in its own group. Pieces come and go with the plan, see #furnish.
    this.items = {}; this.ticks = {}; const item = (id) => { const g = new THREE.Group(); this.group.add(g); this.items[id] = g; g.userData.lift = 0; return g; }; const soft = holed(own(clay({ roughness: 1 })));
    this.usage = sheet(660, 420, (g, w, h) => drawUsage(g, w, h, null)); this.tv = sheet(512, 300, (g, w, h) => drawTerminal(g, w, h, [], null, false)); this.clock = sheet(256, 256, (g, w, h) => drawLimitClock(g, w, h, null, 0)); this.sheets = [this.usage, this.tv, this.clock]; for (const x of this.sheets) share(x.tex);
    this.pane = own(new THREE.MeshStandardMaterial({ color: '#CDEBF2', roughness: 0.2, transparent: true, opacity: 0.2, depthWrite: false })); this.kit = { solid, soft, accent, own, mesh, hit, usage: this.usage, tv: this.tv, clock: this.clock }; this.item = item;
    this.bits = own(clay()); this.trash = TRASH.map((f) => { const m = new THREE.InstancedMesh(f(), this.bits, MOST); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.group.add(m); return m; }); this.bitK = new Float32Array(MOST);

    // Desks. Only the leader's is always here; the rest live under the floor.
    this.desks = {}; const rising = own(clay()); rising.clippingPlanes = FLOORLINE; const risingBoards = boards(); risingBoards.clippingPlanes = FLOORLINE;
    for (const id of ['lead', ...SPARE]) {
      const lead = id === 'lead', g = item(id), body = new THREE.Group(), x = monitorX(id); g.add(body); mesh(body, desk(id, accent), lead ? solid : rising, 0, 0, 0, true); if (lead) mesh(g, deskRug(), soft);
      const flat = (map) => new THREE.MeshBasicMaterial({ ...map, clippingPlanes: lead ? null : FLOORLINE }); const s = sheet(320, 192, (c, w, h) => drawTerminal(c, w, h, [], null, false)); mesh(body, screenGeo, flat({ map: s.tex }), x, 1.12, 0.158).rotation.y = Math.PI; const back = mesh(body, backGeo, flat({ color: '#CFCAD9' }), x, 1.13, 0.24);
      hit(g, 1.08, 0.76, 0.3, x, 1.08, 0.2, { computer: id, item: id }); hit(g, lead ? 2.35 : 1.95, 0.66, 0.9, 0, 0.33, 0, { desk: id, item: id }); hit(g, 0.92, 0.7, 0.9, 0, 0.35, -1.05, { desk: id, item: id });
      const hatch = lead ? null : new Hatch(risingBoards); if (hatch) this.group.add(hatch.root); g.visible = lead; this.desks[id] = { g, body, hatch, s, back, sig: '', at: 0, k: lead ? 1 : 0 };
      // A report to look over lies beside the keyboard, on the side the screen does not hide.
      const paper = mesh(body, openReport(), lead ? solid : rising, ['d2', 'd4', 'd6'].includes(id) ? -0.56 : lead ? 0.66 : 0.56, 0.65, -0.17, true); paper.rotation.y = x < -0.6 ? -0.12 : 0.1; paper.visible = false; Object.assign(this.desks[id], { paper, pk: 0 });
    }

    // The controls: floorboards with a mark set into them. Page buttons lie over them for clicks and labels.
    this.tiles = new THREE.Group(); this.tiles.position.set(W + 0.12, 0, D + 0.12); this.group.add(this.tiles); const flat = new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2), markGeo = new THREE.PlaneGeometry(0.5, 0.62).rotateX(-Math.PI / 2), clear = { transparent: true, depthWrite: false };
    this.pads = PADS.map((id, i) => { const g = new THREE.Group(); g.position.set(TILES[i].x - W - 0.12, 0.006, TILES[i].z - D - 0.12); const glow = mesh(g, flat, new THREE.MeshBasicMaterial({ ...clear, color: T.pad.glow, opacity: 0 })); mesh(g, flat, new THREE.MeshBasicMaterial({ ...clear, map: groove() }), 0, 0.002, 0).renderOrder = 1; const mark = mesh(g, markGeo, new THREE.MeshBasicMaterial({ ...clear }), 0, 0.004, 0); mark.renderOrder = 2; this.tiles.add(g); return { id, g, glow, mark, icon: null, k: 0 }; });

    this.box = mesh(this.group, new THREE.BoxGeometry(W, WALL, D), unseen, W / 2, WALL / 2 - 0.3, D / 2); this.box.userData.room = this.id; this.setName(info.name);
  }
  /** Swaps a wall for a glass one with an open doorway while there is a room on its other side. */
  #join(id, on) {
    const w = this.walls[id]; if (w.joined === on) return false; w.joined = on; for (const o of w.outer) o.visible = !on;
    if (on && !w.glass) {
      const g = w.glass = new THREE.Group(), half = (WALLS[id].len + 0.4) / 2, x = GAPS[id], gap = 0.75, top = 2.35, k = new Kit(), T = 0.1; w.g.add(g);
      const sheetOf = (a, b, y) => { const o = this.kit.mesh(g, new THREE.PlaneGeometry(b - a, WALL - y), this.pane, (a + b) / 2, (WALL + y) / 2, -T); o.receiveShadow = false; }; sheetOf(-half, x - gap, 0); sheetOf(x + gap, half, 0); sheetOf(x - gap, x + gap, top);
      const post = (at, h = WALL) => k.box(0.07, h, 0.12, '@frame', at, 0, -T, { r: 0.01 }); for (const [a, b] of [[-half, x - gap], [x + gap, half]]) { const n = Math.max(1, Math.round((b - a) / 2.6)); for (let i = 0; i <= n; i++) post(a + (b - a) * i / n); k.box(b - a, 0.1, 0.14, '@frame', (a + b) / 2, 0, -T, { r: 0.02 }); }
      k.box(half * 2, 0.09, 0.16, '@frame', 0, WALL - 0.02, -T, { r: 0.02 }).box(gap * 2, 0.07, 0.12, '@frame', x, top, -T, { r: 0.01 }).box(gap * 2, 0.05, 0.42, OAK, x, -0.05, -T, { r: 0.01 }); this.kit.mesh(g, k.build(), this.kit.solid, 0, 0, 0, true);
    }
    if (w.glass) w.glass.visible = on; return true;
  }
  /** Adds what is new in the plan and takes away what is gone. */
  #furnish(plan) {
    for (const id in this.items) if (!plan.items[id] && !this.desks[id]) this.#scrap(id);
    for (const id in plan.items) { if (this.items[id]) continue; const kind = kindOf(id), from = this.mats.length, g = this.item(id); this.ticks[id] = BUILD[kind](this.kit, id, g) || null; g.userData.mats = this.mats.slice(from); g.userData.kind = kind; g.userData.fresh = true; }
  }
  #scrap(id) { const g = this.items[id]; this.hits = this.hits.filter((h) => h.userData.item !== id); this.mats = this.mats.filter((m) => !g.userData.mats?.includes(m)); this.#free(g); g.removeFromParent(); delete this.items[id]; delete this.ticks[id]; }
  #free(root) { root.traverse((o) => { if (o.isSprite) return o.material.dispose(); if (!o.isMesh) return; if (![screenGeo, backGeo].includes(o.geometry) && !SHARED.has(o.geometry)) o.geometry.dispose(); const m = o.material; if (m !== unseen && !SHARED.has(m) && m !== this.kit.solid && m !== this.kit.soft) { if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
  setName(name) { this.name = name; this.sign.draw((g, w, h) => drawSign(g, w, h, name, this.current)); }
  /** Everything the pointer can land on right now. */
  pickables() { const up = (o) => { const w = o.userData.wall || this.items[o.userData.item]?.userData.wall; return !w || (this.walls[w].k > 0.5 && !(o.userData.station === 'rooms' && this.walls[w].joined)); }; return [...this.hits.filter((o) => up(o) && !(this.desks[o.userData.item]?.k < 1)), ...this.solid, ...Object.values(this.walls).filter((w) => w.k > 0.5 && !w.joined).map((w) => w.solid)]; }

  /** @param s {{agents, bodies, day, lit, focus, az, el, zoom, now, usage, usageSig, lead, others, log, controls}} */
  update(t, dt, s) {
    if (!!s.current !== !!this.current) { this.current = s.current; this.setName(this.name); }
    const { bodies } = s; this.dim = damp(this.dim, s.lit ? 1 : (s.focus ? 0.76 : 0.55) + (1 - s.day.light) * 0.2, 4, dt);
    for (const p of this.pads) { const c = s.controls[p.id]; if (c.icon !== p.icon) { p.icon = c.icon; p.mark.material.map = iconTex(c.icon, '#FFFFFF'); p.mark.material.needsUpdate = true; } p.k = damp(p.k, c.down ? 1 : c.on ? 0.92 : c.hover ? 0.42 : 0, 16, dt); p.glow.material.opacity = p.k; p.mark.rotation.y = s.az; p.mark.material.color.set(T.pad.mark); }
    for (const m of this.mats) { m.color.copy(m.userData.base).multiplyScalar(this.dim); if (m.emissiveMap) m.emissiveIntensity = m.userData.glow * this.dim; }
    let moved = false; for (const id in this.walls) if (this.#join(id, !!s.joins?.has(id))) moved = true;
    for (const id in this.walls) { const w = this.walls[id], to = wallUp(id, s.az) ? 1 : 0; if (w.k !== to) { w.k = damp(w.k, to, 11, dt); if (Math.abs(w.k - to) < 0.004) w.k = to; moved = true; } w.g.visible = w.k > 0; w.g.scale.y = Math.max(0.001, w.k); }
    this.tiles.visible = s.main; const big = Math.min(1.45, Math.max(1, 46 / s.zoom)); this.tiles.scale.set(big, 1, big);
    const first = !this.seen; this.seen = true; if (this.planV !== s.plan.v) { this.planV = s.plan.v; this.#furnish(s.plan); }
    for (const id in this.items) {
      const g = this.items[id], o = s.plan.items[id], u = g.userData, a = angleOf(id, o.r), held = s.held === id, side = KINDS[kindOf(id)].wall ? SIDES[o.r] : null, fresh = u.fresh; u.fresh = false; if (side) { if (u.wall !== side) { u.wall = side; this.walls[side].g.add(g); g.position.set(o.x, 0, 0); g.rotation.y = 0; moved = true; } const d = o.x - g.position.x, z = held ? 0.12 : 0; if (Math.abs(d) + Math.abs(z - g.position.z) > 1e-3) { moved = true; g.position.x += d * (1 - Math.exp(-26 * dt)); g.position.z = damp(g.position.z, z, 18, dt); } if (fresh) moved = true; continue; }
      const k = first || fresh || this.desks[id]?.k === 0 ? 1 : 1 - Math.exp(-26 * dt); const dx = o.x - g.position.x, dz = o.z - g.position.z, da = Math.atan2(Math.sin(a - (u.a ?? a)), Math.cos(a - (u.a ?? a)));
      if (Math.abs(dx) + Math.abs(dz) + Math.abs(da) > 1e-3 || held || u.lift > 1e-3) { moved = true; g.position.x += dx * k; g.position.z += dz * k; u.a = (u.a ?? a) + da * k; } u.a ??= a; if (s.spin?.id === id) { u.a = a + s.spin.swing; u.lift = Math.max(u.lift, 0.07); moved = true; } if (fresh && !first) { u.lift = 0.7; moved = true; } u.lift = damp(u.lift, held ? 0.1 : 0, fresh ? 0 : 14, dt); g.position.y = KINDS[kindOf(id)].flat ? u.lift * 0.2 + (kindOf(id) === 'runner' ? 0.004 : 0) : u.lift; g.rotation.y = kindOf(id) === 'board' ? s.az : u.a;
    }

    // Desks show who is sitting there. Empty ones are off or put away.
    const at = {}; for (const b of bodies) if (b.agentId && b.seat?.type === 'desk' && b.seatRoom === this.id) at[b.seat.id] = s.agents[b.agentId];
    for (const id in this.desks) {
      const k = this.desks[id], a = at[id];
      if (k.hatch) { const to = s.plan.out.has(id) ? 1 : 0; if (first || s.calm) k.k = to; else if (k.k !== to) { if (k.k === 0) { const o = s.plan.items[id]; k.hatch.align(o.x, o.z, angleOf(id, o.r)); } else if (k.k === 1) k.hatch.align(k.g.position.x, k.g.position.z, k.g.rotation.y); k.k = to ? Math.min(1, k.k + dt / 1.9) : Math.max(0, k.k - dt / 1.6); moved = true; } k.body.position.y = -k.hatch.pose(k.k, s.focus); k.g.visible = k.k > 0.2; }
      const want = s.papers?.has(id) ? 1 : 0; if (k.pk !== want) { k.pk = first ? want : damp(k.pk, want, 12, dt); if (Math.abs(k.pk - want) < 0.01) k.pk = want; k.paper.visible = k.pk > 0; k.paper.scale.setScalar(Math.max(0.001, k.pk)); moved = true; }
      const on = !!a && a.status !== 'asleep' && a.status !== 'done' && a.status !== 'idle'; const sig = on ? `${a.id}${a.lastAt}${a.feed.length}` : 'off'; if (sig !== k.sig && t - k.at > 0.25) { k.sig = sig; k.at = t; k.s.draw((g, w, h) => drawTerminal(g, w, h, a?.feed || [], null, on)); k.back.material.color.set(on ? '#FFE08A' : '#8F8AA0'); }
    }
    const l = s.lead, tvOn = !!l && l.status !== 'asleep', ts = tvOn ? `${l.id}${l.lastAt}${l.feed.length}${l.title}` : 'off'; if (ts !== this.tvSig && t - (this.tvAt || 0) > 0.25) { this.tvSig = ts; this.tvAt = t; this.tv.draw((g, w, h) => drawTerminal(g, w, h, l?.feed || [], l?.title || this.name, tvOn)); }
    if (s.usageSig !== this.usageSig) { this.usageSig = s.usageSig; this.usage.draw((g, w, h) => drawUsage(g, w, h, s.usage)); }
    const minute = `${Math.floor(s.now / 60e3)}|${s.usage?.limits?.session?.resetsAt}`; if (minute !== this.minute) { this.minute = minute; this.clock.draw((g, w, h) => drawLimitClock(g, w, h, s.usage, s.now)); }

    const facts = { ...s, using: (pose) => bodies.some((b) => b.pose === pose && !b.moving), last: (k) => s.log?.[k]?.at(-1)?.t || 0, commits: (s.log?.git || []).filter((x) => x.note).length }; for (const id in this.ticks) this.ticks[id]?.(t, dt, facts);
    if (this.bits.opacity !== s.trashK) { const m = this.bits, clear = s.trashK < 1; m.opacity = s.trashK; if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true; } for (const x of this.trash) x.castShadow = s.trashK > 0.5; moved = true; }
    if (this.#strew(dt, s.litter, s.focus)) moved = true;
    this.leaf.rotation.y = damp(this.leaf.rotation.y, s.others || bodies.some((b) => Math.hypot(b.x - DOOR.x, b.z - DOOR.z) < 1.1) ? -0.75 : 0, 5, dt);
    return moved;
  }
  /** The trash on the floor. Pieces pop in one by one and shrink away as they are swept. */
  #strew(dt, l) {
    if (!l) return false; let busy = this.bitV !== l.v; this.bitV = l.v; const to = (i) => { const b = l.bits[i]; return b && i < l.n && !b.swept ? 1 : 0; }; for (let i = 0; i < MOST && !busy; i++) busy = Math.abs(this.bitK[i] - to(i)) > 0.004; if (!busy) return false;
    const n = this.trash.map(() => 0); for (let i = 0; i < MOST; i++) { const b = l.bits[i], g = to(i); this.bitK[i] = Math.abs(this.bitK[i] - g) < 0.004 ? g : damp(this.bitK[i], g, g ? 7 : 16, dt); if (!b || this.bitK[i] < 0.01) continue; const k = this.bitK[i] * b.size; Room.m.compose(Room.p.set(b.x, 0, b.z), Room.q.setFromAxisAngle(Room.up, b.rot), Room.s.set(k, k, k)); this.trash[b.kind].setMatrixAt(n[b.kind]++, Room.m); }
    this.trash.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); return true;
  }
  dispose() { this.#free(this.group); for (const x of this.sheets) x.tex.dispose(); this.kit.solid.dispose(); this.kit.soft.dispose(); this.group.removeFromParent(); }
}
Room.m = new THREE.Matrix4(); Room.p = new THREE.Vector3(); Room.q = new THREE.Quaternion(); Room.s = new THREE.Vector3(); Room.up = new THREE.Vector3(0, 1, 0);
