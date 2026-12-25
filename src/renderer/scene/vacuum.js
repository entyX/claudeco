// Sucks the office into one spot, and spits it back out. It moves things only for the picture being drawn and puts
// every one back straight after, so nothing in the simulation ever changes.
import * as THREE from 'three';
import { DOOR } from '../sim/layout.js';

const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const back = (x, c = 1.7) => { const y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; };
/** Who goes when, in seconds: litter, characters, small things, furniture, floor buttons, walls, floors. */
const IN = [0, 0.14, 0.26, 0.45, 0.78, 1.0, 1.32], OUT = [0.95, 0.85, 0.72, 0.56, 0.42, 0.2, 0];
export const SUCK = 2.4, SPIT = 1.95;

const m = new THREE.Matrix4(), world = new THREE.Matrix4(), turn = new THREE.Matrix4(), squash = new THREE.Matrix4(), inverse = new THREE.Matrix4(), inst = new THREE.Matrix4();
const c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), r = new THREE.Vector3(), d = new THREE.Vector3(), view = new THREE.Vector3(), target = new THREE.Vector3(), box = new THREE.Box3(), part = new THREE.Box3();

export class Vacuum {
  constructor(stage) { this.stage = stage; this.dir = 'in'; this.time = 0; this.spot = { x: 0, y: 0 }; this.door = null; this.centres = new WeakMap(); this.undo = []; }
  /** The middle of a thing, in its own space. Worked out once. */
  #centre(o) {
    let c = this.centres.get(o); if (c) return c; box.makeEmpty(); inverse.copy(o.matrixWorld).invert();
    o.traverse((k) => { if (!k.isMesh || k.material.visible === false) return; if (!k.geometry.boundingBox) k.geometry.computeBoundingBox(); box.union(part.copy(k.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inverse, k.matrixWorld))); });
    c = { at: box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3()), big: box.isEmpty() ? 0 : Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) }; this.centres.set(o, c); return c;
  }
  /** Where a thing with this middle goes now: writes the change into `world`. Returns false once it is swallowed. */
  #move(from, tier) {
    const out = this.dir === 'out', delay = (out ? OUT : IN)[tier] + Math.min(1, from.distanceTo(target) / 15) * (out ? 0.32 : 0.36), q = Math.min(1, Math.max(0, (this.time - delay) / (out ? 0.66 : 0.72)));
    if (out ? q >= 1 : q <= 0) { world.identity(); return true; }
    if (out ? q <= 0 : q >= 1) return false;
    let pulled, size, spin, lift, stretch;
    if (out) { const g = back(q); pulled = 1 - g; size = Math.max(0, back(q, 1.3)); spin = 1.9 * (1 - ss(q)); lift = Math.sin(Math.PI * q) * 1.3; stretch = 1 + 0.55 * Math.sin(Math.PI * Math.min(1, q * 1.35)); }
    else { pulled = q * q * (2.2 * q - 1.2); size = 1 - q * q * q; spin = 2.6 * q * q; lift = Math.sin(Math.PI * Math.min(1, q * 1.25)) * 0.8 * (1 - q); stretch = 1 + 1.1 * Math.sin(Math.PI * q) * q; }
    if (size < 0.01) return false;
    // Walls and floors are so wide that a big stretch or twirl would fling them off the window.
    if (tier > 4) { stretch = 1 + (stretch - 1) * 0.3; spin *= 0.55; lift *= 0.4; }
    turn.makeRotationAxis(view, out ? -spin : spin); r.copy(from).sub(target).applyMatrix4(turn); d.copy(r).normalize(); c1.copy(target).addScaledVector(r, 1 - pulled); c1.y += lift;
    // Pulled long towards the star, and thinner across.
    const a = 1 / Math.sqrt(stretch), k = stretch - a; squash.set(a + k * d.x * d.x, k * d.x * d.y, k * d.x * d.z, 0, k * d.x * d.y, a + k * d.y * d.y, k * d.y * d.z, 0, k * d.x * d.z, k * d.y * d.z, a + k * d.z * d.z, 0, 0, 0, 0, 1);
    world.makeTranslation(c1.x, c1.y, c1.z).multiply(squash).multiply(turn).multiply(m.makeScale(size, size, size)).multiply(inst.makeTranslation(-from.x, -from.y, -from.z)); return true;
  }
  #hide(o) { this.undo.push({ o, visible: o.visible }); o.visible = false; }
  #piece(o, tier, anchor) {
    if (!o.visible) return; if (anchor) c0.copy(anchor); else c0.copy(this.#centre(o).at).applyMatrix4(o.matrixWorld);
    if (!this.#move(c0, tier)) return this.#hide(o);
    this.undo.push({ o, auto: o.matrixAutoUpdate, matrix: o.matrix.clone() }); o.matrix.copy(inverse.copy(o.parent.matrixWorld).invert()).multiply(m.multiplyMatrices(world, o.matrixWorld)); o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true;
  }
  /** Trash on the floor flies off one scrap at a time. */
  #scraps(mesh) {
    if (!mesh.visible || !mesh.count) return; const was = mesh.instanceMatrix.array.slice(), a = new THREE.Matrix4(), b = new THREE.Matrix4(), home = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    this.undo.push({ mesh, was });
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, a); b.multiplyMatrices(mesh.matrixWorld, a); c0.setFromMatrixPosition(b); if (this.#move(c0, 0)) a.multiplyMatrices(home, m.multiplyMatrices(world, b)); else a.makeScale(0, 0, 0); mesh.setMatrixAt(i, a); }
    mesh.instanceMatrix.needsUpdate = true;
  }
  #gather() {
    const s = this.stage, floor = new THREE.Vector3(), wall = new THREE.Vector3();
    for (const room of s.rooms.values()) {
      if (!room.group.visible) continue; const items = new Set(Object.values(room.items)), sides = new Map(Object.values(room.walls).map((w) => [w.g, w])), hatches = new Set(Object.values(room.desks).map((k) => k.hatch?.root));
      const size = (o) => (this.#centre(o).big < 1.3 ? 2 : 3); floor.set(6, -0.1, 5).applyMatrix4(room.group.matrixWorld);
      // Everything on the floor is found before anything moves, so each is measured where it really stands.
      for (const o of [...room.group.children]) {
        if (sides.has(o)) { wall.set(0, 1.4, 0).applyMatrix4(o.matrixWorld); for (const k of [...o.children]) { if (items.has(k)) this.#piece(k, size(k)); else if (k.material?.visible !== false) this.#piece(k, 5, wall); } }
        else if (o === room.tiles) { if (o.visible) for (const k of o.children) this.#piece(k, 4); }
        else if (room.trash.includes(o)) this.#scraps(o);
        else if (items.has(o)) this.#piece(o, size(o));
        else if (hatches.has(o)) this.#piece(o, 3);
        else if (o.material?.visible !== false) this.#piece(o, 6, floor);
      }
    }
    for (const g of s.rigs.values()) this.#piece(g.root, 1);
    this.#piece(s.cat.root, 1); if (s.conf.visible) this.#hide(s.conf);
  }
  /** Called by the stage in place of a plain render. */
  render(draw) {
    const s = this.stage; this.undo.length = 0; s.scene.updateMatrixWorld();
    s.ray.setFromCamera({ x: this.spot.x / s.w * 2 - 1, y: 1 - this.spot.y / s.h * 2 }, s.cam); const { origin: o, direction: dir } = s.ray.ray; target.copy(o).addScaledVector(dir, (1.2 - o.y) / dir.y); view.copy(dir).negate();
    const leaf = this.door && s.rooms.get(this.door.room)?.leaf, shut = leaf?.rotation.y; if (leaf) leaf.rotation.y = shut + (-1.35 - shut) * this.door.open;
    if (leaf) leaf.updateMatrixWorld();
    this.#gather(); s.r.shadowMap.needsUpdate = true; draw();
    for (let i = this.undo.length - 1; i >= 0; i--) { const u = this.undo[i]; if (u.mesh) { u.mesh.instanceMatrix.array.set(u.was); u.mesh.instanceMatrix.needsUpdate = true; } else if (u.matrix) { u.o.matrix.copy(u.matrix); u.o.matrixAutoUpdate = u.auto; u.o.matrixWorldNeedsUpdate = true; } else u.o.visible = u.visible; }
    if (leaf) leaf.rotation.y = shut;
  }
  /** Where a room's outer door is on screen, or null when its wall is down or shared. */
  doorPoint(id) {
    const s = this.stage, room = s.rooms.get(id); if (!room?.group.visible || room.walls.w.joined || room.walls.w.k < 0.6) return null;
    const p = new THREE.Vector3(DOOR.x, 1.1, DOOR.z).add(room.group.position).project(s.cam), at = { x: (p.x + 1) / 2 * s.w, y: (1 - p.y) / 2 * s.h }; return at.x > 0 && at.x < s.w && at.y > 0 && at.y < s.h ? { ...at, room: id } : null;
  }
  /** The middle front of everything on screen, where the star stands to do its work. */
  middle() {
    const s = this.stage, p = new THREE.Vector3(); let a = 1e9, b = -1e9, c = 1e9, e = -1e9;
    for (const room of s.rooms.values()) { if (!room.group.visible) continue; for (const [x, z] of [[0, 0], [12, 0], [0, 10], [12, 10]]) { p.set(x, 0, z).add(room.group.position).project(s.cam); const u = (p.x + 1) / 2 * s.w, v = (1 - p.y) / 2 * s.h; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); e = Math.max(e, v); } }
    return a > b ? { x: s.w / 2, y: s.h * 0.6 } : { x: (a + b) / 2, y: c + (e - c) * 0.66 };
  }
}
