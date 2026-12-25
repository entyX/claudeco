// The turntable: a dashed ring on the floor around the piece under the pointer. Drag it around and the piece turns with it.
import * as THREE from 'three';
import { W, D } from '../sim/layout.js';
import { ringSize, between } from '../sim/spin.js';
import { damp } from './kit.js';

const vert = 'varying vec2 p; varying vec2 f; uniform vec2 mid; uniform float half_; void main() { p = position.xy * half_; f = mid + p; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p.x, 0.0, p.y, 1.0); }';
const frag = `
varying vec2 p; varying vec2 f; uniform float R, a, g, k, hot, swing; uniform vec2 room;
const float PI = 3.14159265;
float line(float d, float w) { float e = fwidth(d); return 1.0 - smoothstep(w - e, w + e, abs(d)); }
float turn(float x) { return mod(x + PI, 2.0 * PI) - PI; }
void main() {
  if (f.x < 0.03 || f.y < 0.03 || f.x > room.x - 0.03 || f.y > room.y - 0.03) discard;
  float d = length(p), b = atan(p.x, p.y), mine = turn(b - a), w = 0.042 + hot * 0.012, e = fwidth(d);
  // Dashes that travel with the piece.
  float n = floor(2.0 * PI * R / 0.52 + 0.5), c = abs(fract(mine / (2.0 * PI) * n + 0.5) - 0.5) * 2.0 * PI * R / n, dash = 1.0 - smoothstep(0.165 - e, 0.165 + e, c);
  // The part to take hold of: a thick stretch with an arrowhead at each end, on the side nearest you or right under the pointer.
  float s = abs(turn(b - g)) * R, L = 0.30, fat = 0.075 + hot * 0.02, clear = smoothstep(L + 0.30 - e, L + 0.30 + e, s);
  float bar = line(d - R, fat) * (1.0 - smoothstep(L - e, L + e, s)), tip = step(L - 0.02, s) * (1.0 - smoothstep(-e, e, abs(d - R) - (0.20 + hot * 0.04) * (1.0 - (s - L) / 0.24)));
  float knob = max(bar, tip), ring = line(d - R, w) * dash * clear;
  // Four small marks on the floor where it clicks into place.
  float q = abs(turn(b * 4.0)) / 4.0 * R, mark = (1.0 - smoothstep(0.03 - e, 0.03 + e, q)) * line(d - R - 0.2, 0.06) * hot;
  // How far it has been turned, as a soft slice of light.
  float from = a - swing, along = swing >= 0.0 ? mod(b - from, 2.0 * PI) : mod(from - b, 2.0 * PI), slice = abs(swing) > 0.01 && along < abs(swing) && d < R ? 0.34 : 0.0;
  float shade = max(line(d - R, w + 0.05) * dash * clear, (1.0 - smoothstep(0.0, 0.10, abs(d - R) - fat)) * (1.0 - smoothstep(L + 0.12, L + 0.30, s))) * 0.36, on = max(max(ring, knob), mark);
  vec3 ink = mix(vec3(1.0, 0.973, 0.91), vec3(1.0, 0.878, 0.541), max(hot * 0.35, knob));
  float alpha = max(on, max(slice, shade)); if (alpha < 0.004) discard;
  gl_FragColor = vec4(mix(vec3(0.23, 0.10, 0.06), ink, max(on, slice > 0.0 ? 1.0 : 0.0)), alpha * k);
  #include <colorspace_fragment>
}`;

export class Ring {
  constructor() {
    this.u = { mid: { value: new THREE.Vector2() }, room: { value: new THREE.Vector2(W, D) }, half_: { value: 1 }, R: { value: 1 }, a: { value: 0 }, g: { value: 0 }, k: { value: 0 }, hot: { value: 0 }, swing: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3;
  }
  /** @param want {{room, id, hot, swing, grip} | null} the piece to stand around, and which way its arrow points @param item its model */
  update(dt, want, item, room) {
    const u = this.u; if (want && item) {
      // It fades out where it was before it shows up around something else.
      const key = `${want.room} ${want.id}`; if (this.key !== key && u.k.value > 0.05 && !want.swing) want = null; else { if (this.key !== key) u.g.value = want.grip; this.key = key; u.g.value += between(u.g.value, want.grip) * (1 - Math.exp(-22 * dt)); u.R.value = ringSize(want.id); u.half_.value = u.R.value + 0.4; u.mid.value.set(item.position.x, item.position.z); u.a.value = item.userData.a || 0; this.mesh.position.set(item.position.x + room.x, 0.055, item.position.z + room.z); }
    } else want = null;
    u.k.value = damp(u.k.value, want ? (want.hot ? 1 : 0.72) : 0, want ? 11 : 16, dt); u.hot.value = damp(u.hot.value, want?.hot ? 1 : 0, 16, dt); u.swing.value = want?.swing || 0; this.mesh.visible = u.k.value > 0.02;
  }
}
