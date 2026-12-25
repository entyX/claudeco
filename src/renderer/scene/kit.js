// Small modelling kit. Static things are collected as coloured parts and merged into one mesh.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tint } from './theme.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const col = new THREE.Color(), mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();

/** Colours stored this much too bright are the ones that shine by themselves, see `clay`. */
const GLOW = 8;
export class Kit {
  /** @param own true for things that look the same in every theme, like the Claudes */
  constructor(own = false) { this.own = own; this.parts = []; this.base = new THREE.Matrix4(); }
  at(x, y, z, ry, fn) { const old = this.base.clone(); this.base.multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z)); fn(this); this.base.copy(old); return this; }
  add(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    mat4.compose(v.set(x, y, z), q.setFromEuler(eul.set(rx, ry, rz)), one).premultiply(this.base); g.applyMatrix4(mat4);
    const c0 = this.own ? color : tint(color), glows = typeof c0 === 'string' && c0[0] === '*'; col.set(glows ? c0.slice(1) : c0); if (glows) col.multiplyScalar(GLOW); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.clearGroups(); this.parts.push(g); return this;
  }
  /** Rounded box sitting on y. */
  box(w, h, d, color, x, y, z, o = {}) { const r = Math.min(o.r ?? 0.05, w / 2.01, h / 2.01, d / 2.01); return this.add(r > 0.012 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o); }
  cyl(r1, r2, h, color, x, y, z, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, o.seg || 20), color, x, y + h / 2, z, o); }
  ball(r, color, x, y, z, o = {}) { const g = new THREE.SphereGeometry(r, 18, 12); if (o.s) g.scale(...o.s); return this.add(g, color, x, y, z, o); }
  torus(r, t, color, x, y, z, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 8, 24, o.arc || Math.PI * 2), color, x, y, z, o); }
  build() { const g = mergeGeometries(this.parts); this.parts.forEach((p) => p.dispose()); this.parts = []; g.computeBoundingSphere(); return g; }
}
const shine = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float glowing = step(1.02, max(max(vColor.r, vColor.g), vColor.b)); vec3 glowTone = diffuseColor.rgb / ${GLOW.toFixed(1)}; diffuseColor.rgb = mix(diffuseColor.rgb, glowTone * 0.3, glowing);`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += glowTone * glowing * 1.05;'); };
export const clay = (o = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o }); m.onBeforeCompile = shine; return m; };

/** Canvas-backed texture with a redraw helper. */
export function sheet(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = { tex, canvas: c, draw(fn) { g.save(); fn(g, w, h); g.restore(); tex.needsUpdate = true; } }; if (draw) s.draw(draw); return s;
}
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
