// The movable pieces, each modelled around its own middle.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { hue } from './theme.js';
import { TILE, W, D } from '../sim/layout.js';

export const CREAM = '#F7F1E6', OAK = '#8E5A2D', PINE = '#1F4B43', INK = '#3D3553';
export const monitorX = (id) => (id === 'lead' ? -0.66 : ['d2', 'd4', 'd6'].includes(id) ? 0.12 : -0.44);

/** A slouchy beanbag chair: fat round base, a hollow to sit in, a soft back that has slumped behind it, and piped seams. */
export function beanbag(color) {
  const k = new Kit(), dark = '#' + new THREE.Color(hue(color)).multiplyScalar(0.62).getHexString(), at = new THREE.Vector2();
  const side = new THREE.SplineCurve([[0, 0], [0.45, 0], [0.7, 0.04], [0.82, 0.17], [0.83, 0.32], [0.74, 0.47], [0.6, 0.6], [0.46, 0.72], [0.32, 0.81], [0.16, 0.86], [0, 0.87]].map(([x, y]) => new THREE.Vector2(x, y)));
  const point = (v, phi, puff = 0) => {
    side.getPoint(v, at); let y = Math.max(0, at.y); const r = Math.max(0, at.x) + puff; let x = Math.sin(phi) * r, z = Math.cos(phi) * r * 0.96; const h = y / 0.87;
    z -= 0.36 * h ** 1.3; const front = 1 / (1 + Math.exp(-(z + 0.12) / 0.085)), across = Math.exp(-((x / 0.56) ** 4)); y -= front * across * Math.max(0, y - 0.31) * 0.96; // the hollow
    y += 0.1 * h * (1 - front) * Math.exp(-((x / 0.4) ** 2)); y += puff * 0.8 * h; const fold = Math.sin(phi * 5 + 1) * Math.sin(phi * 2) * 0.014 * h; return [x * (1 + fold), y, z * (1 + fold)];
  };
  const nu = 56, nv = 34, pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) pos.push(...point(j / nv, i / nu * Math.PI * 2)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const n = (i + 1) % nu, a = j * nu + i, b = j * nu + n; idx.push(a, b, a + nu, b, b + nu, a + nu); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); k.add(g, color);
  for (const phi of [0.72, 2.3, 3.98, 5.56]) k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => new THREE.Vector3(...point(0.14 + i / 21 * 0.84, phi, 0.004)))), 40, 0.013, 6), dark); return k.build();
}
const lighter = (c) => '#' + new THREE.Color(hue(c)).lerp(new THREE.Color('#fff'), 0.16).getHexString();
export function armchair(s) { const k = new Kit(), s2 = lighter(s); k.box(1.62, 0.3, 1.05, s, 0, 0.08, 0.02, { r: 0.08 }); k.box(1.5, 0.92, 0.3, s, 0, 0.12, -0.45, { r: 0.13 }); for (const x of [-0.7, 0.7]) k.box(0.28, 0.56, 1.1, s, x, 0.08, 0.02, { r: 0.12 }); k.box(1.06, 0.13, 0.76, s2, 0, 0.32, 0.14, { r: 0.06 }); for (const x of [-0.6, 0.6]) for (const z of [-0.36, 0.42]) k.cyl(0.05, 0.035, 0.1, OAK, x, 0, z); return k.build(); }
export function couch(s = '#4F7FB5') { const k = new Kit(), s2 = lighter(s); k.box(2.7, 0.3, 1.05, s, 0, 0.08, 0.02, { r: 0.08 }); k.box(2.7, 0.78, 0.3, s, 0, 0.12, -0.45, { r: 0.12 }); for (const x of [-1.27, 1.27]) k.box(0.28, 0.56, 1.1, s, x, 0.08, 0.02, { r: 0.12 }); for (const x of [-0.58, 0.58]) k.box(1.08, 0.12, 0.76, s2, x, 0.32, 0.14, { r: 0.06 }); return k.build(); }
export const roundRug = (c) => new Kit().cyl(1.8, 1.8, 0.025, c, 0, 0, 0, { seg: 56 }).cyl(1.5, 1.5, 0.03, CREAM, 0, 0, 0, { seg: 56 }).cyl(1.4, 1.4, 0.035, c, 0, 0, 0, { seg: 56 }).build();
export const deskRug = () => new Kit().box(3.7, 0.036, 2.6, '#A8325C', 0, 0, -0.5, { r: 0.01 }).box(3.4, 0.041, 2.3, '#EBC7A0', 0, 0, -0.5, { r: 0.01 }).box(3.26, 0.046, 2.16, '#B53F69', 0, 0, -0.5, { r: 0.01 }).build();
/** The person sits at local -z. */
export function desk(id, accent) {
  const k = new Kit(), lead = id === 'lead', w = lead ? 2.35 : 1.95, mx = monitorX(id);
  k.box(w, 0.09, 0.88, lead ? '#C98A4B' : '#E9C48F', 0, 0.56, 0, { r: 0.04 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.09, 0.57, 0.09, lead ? OAK : CREAM, x * (w / 2 - 0.12), 0, z * 0.33, { r: 0.02 });
  k.box(0.34, 0.03, 0.22, '#CFCAD9', mx, 0.65, 0.2); k.box(0.07, 0.2, 0.05, '#CFCAD9', mx, 0.66, 0.22); k.box(1.0, 0.64, 0.07, '#EDE9F3', mx, 0.8, 0.2, { r: 0.05 }); k.box(0.56, 0.03, 0.18, '#FBF7F2', ['d2', 'd4', 'd6'].includes(id) ? mx : 0, 0.65, -0.24, { r: 0.015 });
  const c = lead ? '#A8325C' : accent; k.cyl(0.24, 0.24, 0.05, INK, 0, 0.02, -0.98, { seg: 5 }); k.cyl(0.05, 0.05, 0.22, '#CFCAD9', 0, 0.06, -0.98); k.box(0.92, 0.1, 0.74, c, 0, 0.25, -0.98, { r: 0.05 }); k.box(0.86, lead ? 0.62 : 0.34, 0.1, c, 0, 0.36, -1.4, { r: 0.05 }); return k.build();
}
export const mailbox = () => { const k = new Kit(); k.cyl(0.08, 0.1, 0.92, OAK, 0, 0, 0); k.cyl(0.3, 0.32, 0.05, OAK, 0, 0, 0); k.box(0.72, 0.42, 1.04, '#C92A62', 0, 0.9, 0, { r: 0.04 }); k.add(new THREE.CylinderGeometry(0.36, 0.36, 1.04, 28, 1, false, -Math.PI / 2, Math.PI), '#C92A62', 0, 1.3, 0, { rx: -Math.PI / 2 }); return k.build(); };
export const racks = (w = 2.4) => new Kit().box(w, 2.2, 0.86, '#3B424C', 0, 0.08, 0, { r: 0.07 }).box(w + 0.1, 0.1, 0.94, '#1E2126', 0, 0, 0, { r: 0.02 }).build();
export function easel() { const k = new Kit(); for (const x of [-1.25, 1.25]) { k.box(0.1, 1.5, 0.09, '#9C95AB', x, 0.1, -0.42, { r: 0.02 }); k.box(0.12, 0.08, 0.95, '#9C95AB', x, 0.09, -0.2, { r: 0.03 }); for (const z of [-0.6, 0.2]) k.ball(0.075, INK, x, 0.075, z); } return k.build(); }

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const HW = 1.03, HZ = [-1.5, 0.5], DEEP = 0.5; const HD = HZ[1] - HZ[0], HC = (HZ[0] + HZ[1]) / 2;
/**
 * A door in the floor. A see-through patch marks where the floorboards are not drawn, a dark shaft shows
 * through it, two leaves swing up, and the desk rides up on a lift whose top is the missing floorboards.
 */
export class Hatch {
  constructor(boards) {
    this.root = new THREE.Group(); this.root.visible = false; const add = (g, m, p = this.root) => { const o = new THREE.Mesh(g, m); p.add(o); return o; };
    this.mask = add(new THREE.PlaneGeometry(HW * 2, HD).rotateX(-Math.PI / 2).translate(0, 0, HC), Hatch.maskMat); this.mask.renderOrder = -3;
    const shaft = new THREE.BoxGeometry(HW * 2, DEEP - 0.01, HD).translate(0, -DEEP / 2, HC), p = shaft.attributes.position, c = new Float32Array(p.count * 3); const lip = new THREE.Color('#7A4A3A'), low = new THREE.Color('#1B1220'), t = new THREE.Color(); for (let i = 0; i < p.count; i++) { t.copy(p.getY(i) > -DEEP / 2 ? lip : low); c.set([t.r, t.g, t.b], i * 3); } shaft.setAttribute('color', new THREE.BufferAttribute(c, 3)); add(shaft, Hatch.shaftMat);
    this.leaves = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * HW, 0, HC); add(new THREE.BoxGeometry(HW, 0.05, HD).translate(-s * HW / 2, -0.025, 0), boards, g).castShadow = true; this.root.add(g); return g; });
    this.lift = add(new THREE.BoxGeometry(HW * 2, 0.05, HD).translate(0, -0.025, HC), boards); this.lift.receiveShadow = true;
  }
  /** Lines the moving boards up with the floor around them. */
  align(x, z, a) {
    const uv = (mesh, ox, oz) => { const p = mesh.geometry.attributes.position, t = mesh.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { const lx = p.getX(i) + ox, lz = p.getZ(i) + oz; const wx = x + lx * Math.cos(a) + lz * Math.sin(a), wz = z - lx * Math.sin(a) + lz * Math.cos(a); t.setXY(i, (wx + 0.12) / (W + 0.24), 1 - (wz + 0.12) / (D + 0.24)); } t.needsUpdate = true; };
    uv(this.lift, 0, 0); this.leaves.forEach((g) => uv(g.children[0], g.position.x, HC)); this.root.position.set(x, 0, z); this.root.rotation.y = a;
  }
  /** @param k 0 shut and empty, 1 desk in place. Returns how far down the desk is. */
  pose(k, seen) {
    const drop = (1 - smooth((k - 0.2) / 0.52)) * 1.62; const busy = k > 0 && k < 1 && seen; this.root.visible = busy; if (!busy) return drop;
    const open = smooth(k / 0.24) * 1.62, stow = smooth((k - 0.72) / 0.28); this.leaves.forEach((g, i) => { g.rotation.z = (i ? -1 : 1) * open; g.position.y = -stow * 1.1; }); this.lift.position.y = -drop - 0.001; this.lift.visible = drop < DEEP; return drop;
  }
}
Hatch.maskMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }); Hatch.shaftMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
/** Floors wear this so they leave the hatch opening bare. */
export const holed = (m) => Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
/** Things in the shaft stop at its bottom instead of poking out under the building. */
export const FLOORLINE = [new THREE.Plane(new THREE.Vector3(0, 1, 0), DEEP - 0.02)];
export { TILE };
