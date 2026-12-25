// The Claude: a chunky clay body with four stubby legs, two little arms, two tall eyes, and a hat for the job.
import * as THREE from 'three';
import { Kit, clay, damp, sheet, hash } from './kit.js';

export const COLORS = { clay: '#D97757', coral: '#E88868', honey: '#E3A04F', rose: '#D9738C', moss: '#8FA35E', lagoon: '#4FA3A0', sky: '#6C9BD9', plum: '#9A78C2' };
export const HATS = ['crown', 'hardhat', 'glasses', 'explorer', 'scarf', 'beret', 'goggles', 'headlamp', 'visor', 'pencil', 'headphones', 'bow', 'santa', 'none'];

const cache = new Map(); const geo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const shared = clay(); const shiny = clay({ roughness: 0.28, metalness: 0.55 }); const bodyMats = new Map();
const skin = (c) => { if (!bodyMats.has(c)) bodyMats.set(c, new THREE.MeshStandardMaterial({ color: COLORS[c] || COLORS.clay, roughness: 0.74 })); return bodyMats.get(c); };
const plain = (w, h, d, r) => geo(`b${w},${h},${d}`, () => { const g = new Kit(true).box(w, h, d, '#fff', 0, -h / 2, 0, { r }).build(); g.deleteAttribute('color'); return g; });

const hatGeo = {
  crown: (k) => { k.cyl(0.29, 0.26, 0.15, '#F2B92E', 0, 0, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.add(new THREE.ConeGeometry(0.085, 0.2, 10), '#F2B92E', Math.sin(a) * 0.235, 0.22, Math.cos(a) * 0.235); k.ball(0.04, i % 2 ? '#D7336C' : '#3AA6A0', Math.sin(a) * 0.235, 0.335, Math.cos(a) * 0.235); k.ball(0.032, i % 2 ? '#3AA6A0' : '#D7336C', Math.sin(a + 0.52) * 0.285, 0.075, Math.cos(a + 0.52) * 0.285); } },
  hardhat: (k) => { k.ball(0.36, '#F4C430', 0, 0, 0, { s: [1, 0.72, 1] }); k.cyl(0.44, 0.45, 0.045, '#F4C430', 0, -0.03, 0.04); k.box(0.09, 0.07, 0.62, '#FFE08A', 0, 0.22, 0); },
  explorer: (k) => { k.cyl(0.52, 0.54, 0.05, '#B99A64', 0, -0.02, 0); k.ball(0.33, '#C7A971', 0, 0.02, 0, { s: [1, 0.85, 1] }); k.cyl(0.335, 0.345, 0.07, '#6B4E32', 0, 0.02, 0); },
  beret: (k) => { k.ball(0.38, '#7A4FA0', 0.06, 0.06, 0, { s: [1.05, 0.38, 1], rz: -0.18 }); k.cyl(0.025, 0.025, 0.1, '#5E3B80', 0.08, 0.18, 0); },
  headlamp: (k) => { k.box(1.05, 0.09, 0.76, '#4A4458', 0, -0.17, 0, { r: 0.04 }); k.cyl(0.11, 0.11, 0.1, '#EDEAF2', 0, -0.2, 0.41, { rx: Math.PI / 2 }); k.ball(0.085, '#FFF3B0', 0, -0.15, 0.46); },
  visor: (k) => { k.box(1.04, 0.1, 0.75, '#2F8F6B', 0, -0.14, 0, { r: 0.04 }); k.cyl(0.42, 0.42, 0.035, '#48B58B', 0, -0.13, 0.32); },
  headphones: (k) => { k.torus(0.55, 0.045, '#3D3553', 0, -0.32, 0, { arc: Math.PI }); for (const s of [-1, 1]) k.cyl(0.17, 0.17, 0.12, '#D7336C', s * 0.55, -0.38, 0, { rz: Math.PI / 2 }); },
  bow: (k) => { for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.15, 0.26, 4), '#D7336C', s * 0.14 + 0.2, 0.06, 0.1, { rz: s * Math.PI / 2 }); k.ball(0.07, '#B0245A', 0.2, 0.06, 0.1); },
  santa: (k) => { k.cyl(0.33, 0.35, 0.12, '#FBF7F2', 0, -0.03, 0); k.add(new THREE.ConeGeometry(0.29, 0.5, 18), '#C93434', 0.05, 0.31, 0, { rz: -0.22 }); k.ball(0.085, '#FBF7F2', 0.17, 0.56, 0); },
  pencil: (k) => { k.cyl(0.05, 0.05, 0.56, '#F4C430', 0.545, -0.4, 0.06, { rx: 1.3, seg: 6 }); k.add(new THREE.ConeGeometry(0.05, 0.13, 6), '#F3DDB8', 0.545, -0.03, 0.385, { rx: 1.3 }); k.ball(0.022, '#3A2440', 0.545, -0.015, 0.45); k.cyl(0.053, 0.053, 0.08, '#E58CA8', 0.545, -0.24, -0.225, { rx: 1.3 }); },
  glasses: (k) => { for (const s of [-1, 1]) k.torus(0.155, 0.026, '#2E2440', s * 0.21, -0.3, 0.41); k.box(0.12, 0.035, 0.03, '#2E2440', 0, -0.3, 0.42, { r: 0.01 }); for (const s of [-1, 1]) k.box(0.03, 0.035, 0.42, '#2E2440', s * 0.51, -0.28, 0.2, { r: 0.01 }); },
  goggles: (k) => { k.box(1.05, 0.11, 0.76, '#3D3553', 0, -0.12, 0, { r: 0.04 }); for (const s of [-1, 1]) { k.cyl(0.15, 0.15, 0.1, '#3D3553', s * 0.19, -0.11, 0.42, { rx: Math.PI / 2 }); k.cyl(0.115, 0.115, 0.11, '#7FD6E8', s * 0.19, -0.11, 0.435, { rx: Math.PI / 2 }); } },
  cap: (k) => { k.ball(0.37, '#2B5F8A', 0, -0.02, 0, { s: [1, 0.62, 1] }).box(0.5, 0.045, 0.34, '#1F4A6E', 0, -0.03, 0.42, { r: 0.02 }).box(0.24, 0.13, 0.03, '#FFE08A', 0, 0.06, 0.345, { r: 0.01, rx: -0.3 }); },
  scarf: (k) => { k.box(1.1, 0.17, 0.82, '#E77FA3', 0, -0.74, 0, { r: 0.08 }); k.box(0.2, 0.34, 0.1, '#D9648D', 0.24, -0.98, 0.42, { r: 0.04 }); },
};
const propGeo = {
  gift: (k) => { k.box(0.3, 0.24, 0.3, '#E4475B', 0, 0, 0, { r: 0.015 }).box(0.31, 0.25, 0.05, '#FFF3D6', 0, 0, 0, { r: 0 }).box(0.05, 0.25, 0.31, '#FFF3D6', 0, 0, 0, { r: 0 }).torus(0.05, 0.015, '#FFF3D6', -0.05, 0.28, 0, { ry: 0.5 }).torus(0.05, 0.015, '#FFF3D6', 0.05, 0.28, 0, { ry: -0.5 }); },
  car: (k) => { k.box(0.24, 0.11, 0.42, '#E4475B', 0, 0.04, 0, { r: 0.04 }).box(0.2, 0.11, 0.2, '#BFE6F5', 0, 0.14, -0.02, { r: 0.035 }).box(0.16, 0.02, 0.14, '#E4475B', 0, 0.245, -0.02, { r: 0.01 }); for (const x of [-0.12, 0.12]) for (const z of [-0.13, 0.13]) k.cyl(0.058, 0.058, 0.045, '#2E2440', x, 0.036, z, { rz: Math.PI / 2 }); for (const x of [-0.07, 0.07]) k.ball(0.022, '#FFF3B0', x, 0.1, 0.21); },
  teddy: (k) => { const b = '#B07B4A', l = '#E2BD8C'; k.ball(0.13, b, 0, 0.12, 0, { s: [1, 1.05, 0.85] }).ball(0.11, b, 0, 0.32, 0.01).ball(0.05, l, 0, 0.3, 0.1).ball(0.018, '#2E2440', 0, 0.31, 0.145); for (const s of [-1, 1]) k.ball(0.045, b, s * 0.085, 0.41, 0).ball(0.014, '#2E2440', s * 0.04, 0.35, 0.105).ball(0.05, b, s * 0.13, 0.18, 0.04).ball(0.06, b, s * 0.08, 0.03, 0.09); k.box(0.12, 0.035, 0.03, '#D7336C', 0, 0.21, 0.1, { r: 0.012 }); },
  robot: (k) => { k.box(0.24, 0.22, 0.17, '#9FB4C7', 0, 0.09, 0, { r: 0.02 }).box(0.2, 0.15, 0.16, '#C9D8E5', 0, 0.33, 0, { r: 0.02 }).cyl(0.01, 0.01, 0.07, '#5E6B7A', 0, 0.48, 0).ball(0.022, '#E4475B', 0, 0.56, 0).box(0.12, 0.06, 0.02, '#FFD35C', 0, 0.17, 0.085, { r: 0.005 }); for (const s of [-1, 1]) k.ball(0.024, '#3AA6E0', s * 0.045, 0.41, 0.08).box(0.05, 0.16, 0.06, '#7F95AA', s * 0.15, 0.13, 0, { r: 0.015 }).box(0.075, 0.09, 0.1, '#7F95AA', s * 0.065, 0, 0.01, { r: 0.015 }); },
  plane: (k) => { k.add(new THREE.CapsuleGeometry(0.065, 0.32, 5, 12), '#F5F0E6', 0, 0.12, 0, { rx: Math.PI / 2 }).box(0.62, 0.022, 0.12, '#5BA7E0', 0, 0.11, 0.03, { r: 0.008 }).box(0.24, 0.02, 0.075, '#5BA7E0', 0, 0.13, -0.2, { r: 0.008 }).box(0.02, 0.11, 0.08, '#E4475B', 0, 0.15, -0.2, { r: 0.008 }).box(0.2, 0.024, 0.02, '#B5733A', 0, 0.108, 0.245, { r: 0.005, rz: 0.5 }).ball(0.045, '#8ED0F0', 0, 0.18, 0.06, { s: [0.8, 0.7, 1.4] }); },
  duck: (k) => { k.ball(0.14, '#FFD23F', 0, 0.11, 0, { s: [0.95, 0.8, 1.2] }).ball(0.095, '#FFD23F', 0, 0.27, 0.09).box(0.09, 0.028, 0.08, '#F58A3C', 0, 0.235, 0.19, { r: 0.012 }).ball(0.05, '#FFD23F', 0, 0.17, -0.165, { s: [0.7, 0.7, 1] }); for (const s of [-1, 1]) k.ball(0.015, '#2E2440', s * 0.05, 0.3, 0.165).ball(0.06, '#F7C325', s * 0.115, 0.13, -0.01, { s: [0.4, 0.75, 1.2] }); },
  train: (k) => { k.box(0.17, 0.09, 0.4, '#2F7D52', 0, 0.05, 0, { r: 0.015 }).cyl(0.075, 0.075, 0.23, '#3F9E6B', 0, 0.075, 0.07, { rx: Math.PI / 2 }).box(0.17, 0.2, 0.13, '#E4475B', 0, 0.1, -0.12, { r: 0.015 }).box(0.21, 0.025, 0.17, '#2E2440', 0, 0.3, -0.12, { r: 0.008 }).cyl(0.032, 0.024, 0.1, '#2E2440', 0, 0.25, 0.13).box(0.15, 0.05, 0.06, '#F2C14E', 0, 0.02, 0.22, { r: 0.01 }); for (const x of [-0.09, 0.09]) for (const z of [-0.13, 0, 0.13]) k.cyl(0.048, 0.048, 0.03, '#F2C14E', x, 0.03, z, { rz: Math.PI / 2 }); },
  rocket: (k) => { k.cyl(0.085, 0.1, 0.27, '#F5F0E6', 0, 0.09, 0).add(new THREE.ConeGeometry(0.085, 0.16, 18), '#E4475B', 0, 0.44, 0).cyl(0.06, 0.075, 0.05, '#5E6B7A', 0, 0.04, 0).cyl(0.036, 0.036, 0.03, '#5BA7E0', 0, 0.23, 0.08, { rx: Math.PI / 2 }); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box(0.025, 0.13, 0.1, '#E4475B', Math.sin(a) * 0.12, 0.04, Math.cos(a) * 0.12, { r: 0.008, ry: a }); } },
  broom: (k) => { k.add(new THREE.CylinderGeometry(0.026, 0.026, 1.15, 8), '#B5733A', 0, 0.22, 0.02, { rx: -0.34 }).box(0.44, 0.1, 0.13, '#C92A62', 0, -0.36, 0.21, { r: 0.03 }).box(0.46, 0.13, 0.12, '#F2C14E', 0, -0.47, 0.23, { r: 0.015 }); },
  bag: (k) => { k.ball(0.3, '#3D3553', 0, 0.02, 0, { s: [1, 0.95, 0.9] }).ball(0.08, '#3D3553', 0, 0.33, 0).torus(0.075, 0.02, '#FFE08A', 0, 0.28, 0, { rx: Math.PI / 2 }); },
  folder: (k) => { k.box(0.46, 0.34, 0.05, '#F2C14E', 0, 0, 0, { r: 0.02 }); k.box(0.18, 0.07, 0.05, '#F2C14E', -0.12, 0.31, 0, { r: 0.02 }); k.box(0.38, 0.28, 0.02, '#FFFDF6', 0.01, 0.05, 0.03, { r: 0 }); },
  page: (k) => { k.box(0.32, 0.42, 0.02, '#FFFDF6', 0, 0, 0, { r: 0 }); for (let i = 0; i < 4; i++) k.box(i === 3 ? 0.12 : 0.22, 0.025, 0.005, '#6C9BD9', i === 3 ? -0.05 : 0, 0.32 - i * 0.075, 0.013, { r: 0 }); },
  envelope: (k) => { k.box(0.5, 0.32, 0.03, '#FFFDF6', 0, 0, 0, { r: 0.01 }); for (const x of [-1, 1]) k.box(0.3, 0.025, 0.01, '#C92A62', x * 0.115, 0.2, 0.018, { r: 0, rz: x * 0.55 }); },
  laptop: (k) => { k.box(0.56, 0.035, 0.38, '#CFCAD9', 0, 0, 0, { r: 0.015 }); k.box(0.56, 0.36, 0.03, '#CFCAD9', 0, 0.03, 0.2, { r: 0.015, rx: 0.22 }); },
};
const emotes = {}; const EMOTE = { zzz: ['Zz', '#6C7BD9'], think: ['…', '#3A2440'], alert: ['!', '#D7336C'], oops: ['?!', '#D7336C'], heart: ['♥', '#D7336C'], done: ['✓', '#2F8F6B'], gift: ['!', '#2F8F6B'] };
function emoteTex(k) { return (emotes[k] ||= sheet(96, 96, (g) => { const [t, c] = EMOTE[k]; g.fillStyle = '#fff'; g.beginPath(); g.arc(48, 44, 38, 0, 7); g.fill(); g.beginPath(); g.moveTo(34, 74); g.lineTo(48, 94); g.lineTo(62, 74); g.fill(); g.fillStyle = c; g.font = `800 ${t.length > 1 ? 42 : 54}px "Gabarito Variable"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 48, t === '…' ? 34 : 46); }).tex); }
const pickMat = new THREE.MeshBasicMaterial({ visible: false }); const black = new THREE.MeshStandardMaterial({ color: '#241A2B', roughness: 0.25 }); const white = new THREE.MeshBasicMaterial({ color: '#fff' }); const blush = new THREE.MeshStandardMaterial({ color: '#F0A28C', roughness: 1 });

export class ClaudeRig {
  constructor(key) {
    this.key = key; this.seed = hash(key) % 1000 / 100; this.root = new THREE.Group(); this.hop = new THREE.Group(); this.root.add(this.hop);
    this.torso = new THREE.Group(); this.hop.add(this.torso);
    this.body = new THREE.Mesh(plain(1, 0.74, 0.72, 0.13), skin('clay')); this.body.position.y = 0.6; this.body.castShadow = true; this.torso.add(this.body);
    this.legs = [[-0.32, 0.2], [0.32, 0.2], [-0.32, -0.2], [0.32, -0.2]].map(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, 0.26, z); const m = new THREE.Mesh(plain(0.17, 0.28, 0.17, 0.05), this.body.material); m.position.y = -0.12; g.add(m); g.userData.phase = i === 0 || i === 3 ? 0 : Math.PI; this.hop.add(g); return g; });
    this.arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.47, 0.58, 0.02); const m = new THREE.Mesh(plain(0.3, 0.19, 0.19, 0.07), this.body.material); m.position.x = s * 0.13; m.castShadow = true; g.add(m); g.rotation.order = 'YZX'; g.userData = { s, f: 0, u: 0 }; this.torso.add(g); return g; });
    this.eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.21, 0.67, 0.355); const open = new THREE.Mesh(plain(0.105, 0.22, 0.04, 0.03), black); const glint = new THREE.Mesh(plain(0.034, 0.05, 0.02, 0.01), white); glint.position.set(0.022, 0.055, 0.022); open.add(glint); const arc = new THREE.Mesh(geo('arc', () => new THREE.TorusGeometry(0.085, 0.024, 8, 14, Math.PI)), black); arc.position.set(0, -0.04, 0.01); arc.visible = false; g.add(open, arc); g.userData = { open, arc }; this.torso.add(g); return g; });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(plain(0.12, 0.06, 0.02, 0.01), blush); b.position.set(s * 0.37, 0.53, 0.357); this.torso.add(b); }
    this.hat = new THREE.Mesh(undefined, shared); this.hat.position.y = 0.97; this.hat.castShadow = true; this.torso.add(this.hat); this.hatId = null;
    this.hand = new THREE.Group(); this.hand.position.set(0, 0.5, 0.6); this.torso.add(this.hand); this.props = {};
    this.emote = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); this.emote.scale.setScalar(0.62); this.emote.visible = false; this.emote.renderOrder = 5; this.root.add(this.emote);
    this.pick = new THREE.Mesh(geo('pick', () => new THREE.BoxGeometry(1.2, 1.2, 0.9)), pickMat); this.pick.position.y = 0.62; this.pick.userData.claude = key; this.root.add(this.pick);
    this.lift = 0; this.tilt = 0; this.roll = 0; this.walkT = 0; this.nextBlink = 1 + Math.random() * 3; this.confetti = 0; this.look = {};
  }
  dress({ color = 'clay', hat = 'none' }) {
    if (this.look.color !== color) { const m = skin(color); this.body.material = m; for (const g of [...this.legs, ...this.arms]) g.children[0].material = m; }
    if (this.look.hat !== hat) { const f = hatGeo[hat]; this.hat.visible = !!f; if (f) this.hat.geometry = geo(`hat:${hat}`, () => { const k = new Kit(true); f(k); return k.build(); }); this.hat.material = hat === 'crown' ? shiny : shared; }
    this.look = { color, hat };
  }
  #prop(name) { for (const k in this.props) this.props[k].visible = k === name; if (name && !this.props[name]) { const m = new THREE.Mesh(geo(`prop:${name}`, () => { const k = new Kit(true); propGeo[name](k); return k.build(); }), shared); m.castShadow = true; this.props[name] = m; this.hand.add(m); } }

  /** @param b body from the director */
  animate(b, t, dt) {
    const T = t + this.seed, pose = b.moving ? 'walk' : b.pose; const on = b.seat; const seat = !b.moving && on && Math.hypot(b.x - on.x, b.z - on.z) < 0.15 ? on : null;
    this.root.position.x = b.x; this.root.position.z = b.z; this.root.rotation.y = b.rot;
    const lift = seat ? (seat.type === 'desk' ? 0.34 : { bag: 0.2, couch: 0.3, cushion: 0.05, floor: -0.12 }[seat.soft] ?? 0) : 0; this.lift = damp(this.lift, lift, 10, dt); const seated = !!seat && (seat.type === 'desk' || !!seat.soft);
    let legs = null, fL = 0, fR = 0, uL = 0, uR = 0, tilt = 0, roll = 0, y = 0, squash = 1, eyes = 'open', prop = b.carry, emote = null, yaw = 0, low = null, push = 0; const s = Math.sin;
    const breathe = s(T * 1.9) * 0.012;
    switch (pose) {
      case 'walk': { this.walkT += dt * (b.speed || 2) * 4.6; const w = this.walkT; y = Math.abs(s(w)) * 0.07; roll = s(w) * 0.055; tilt = 0.05; fL = s(w) * 0.35; fR = -s(w) * 0.35; break; }
      case 'type': fL = fR = 1.25; uL = -0.12 + Math.max(0, s(T * 17)) * 0.24; uR = -0.12 + Math.max(0, s(T * 15 + 2)) * 0.24; y = Math.abs(s(T * 8)) * 0.012; tilt = 0.05; yaw = s(T * 0.6) * 0.05; break;
      case 'think': fR = 1.15; uR = 0.55 + s(T * 2) * 0.06; yaw = s(T * 0.8) * 0.16; roll = 0.05; emote = 'think'; break;
      case 'watch': yaw = s(T * 0.7) * 0.1; tilt = 0.06; break;
      case 'wave': uR = 1.15 + s(T * 9) * 0.4; y = Math.max(0, s(T * 5)) * 0.06; if (b.waiting) emote = 'alert'; else eyes = 'happy'; break;
      case 'cheer': { const j = Math.abs(s(T * 7)); y = j * 0.38; squash = 0.94 + j * 0.1; uL = uR = 1.1 + s(T * 14) * 0.2; eyes = 'happy'; emote = 'done'; break; }
      case 'sleep': tilt = 0.24; y = -0.03; squash = 1 + s(T * 1.2) * 0.03; fL = fR = 1.1; uL = uR = -0.25; eyes = 'shut'; emote = 'zzz'; break;
      case 'nap': roll = 0.14; squash = 1 + s(T * 1.2) * 0.03; eyes = 'shut'; emote = 'zzz'; break;
      case 'lounge': tilt = -0.2; eyes = s(T * 0.35) > 0.2 ? 'happy' : 'open'; yaw = s(T * 0.5) * 0.12; break;
      case 'rest': yaw = s(T * 0.45) * 0.26; break;
      case 'sit': yaw = s(T * 0.4) * 0.25; if (s(T * 0.5) > 0.6) eyes = 'happy'; break;
      case 'give': fL = fR = 1.3; uL = uR = 0.12; eyes = 'happy'; break;
      case 'talk': fR = 0.8; uR = 0.25 + s(T * 6) * 0.25; y = Math.abs(s(T * 4)) * 0.03; break;
      case 'mail': fL = fR = 1.25; uL = uR = 0.05 + s(T * 2.2) * 0.14; prop = b.carry || 'envelope'; yaw = s(T * 1.1) * 0.06; break;
      case 'sweep': fL = fR = 1.25; uL = uR = -0.1; yaw = s(T * 11) * 0.42; tilt = 0.14; break;
      case 'pause': yaw = b.glance || 0; y = seated ? 0.05 : 0; fL = fR = 0.3; if (seated) legs = -1.75; break;
      // Presents and toys. Things on wheels are pushed about on the floor; the rest is held up, and some of it flies.
      case 'unwrap': { const w = s(T * 13); tilt = 0.3; fL = fR = 1.25; uL = -0.35 + w * 0.2; uR = -0.35 - w * 0.2; y = Math.abs(w) * 0.02; roll = s(T * 6) * 0.03; prop = 'gift'; low = 0.04; eyes = 'happy'; break; }
      case 'play': { const roll1 = b.toy === 'car' || b.toy === 'train', fly = b.toy === 'plane' || b.toy === 'rocket'; prop = b.toy; eyes = s(T * 0.7) > -0.3 ? 'happy' : 'open'; if (roll1) { tilt = 0.26; low = -0.02; push = s(T * 2.4); fL = fR = 1.25; uL = uR = -0.5; yaw = push * 0.18; } else if (fly) { low = 0.62 + s(T * 2.1) * 0.2; push = s(T * 1.4); fL = fR = 1.2; uL = uR = 0.75 + s(T * 2.1) * 0.25; yaw = push * 0.5; y = Math.max(0, s(T * 4.2)) * 0.09; } else { low = 0.42 + Math.abs(s(T * 4)) * 0.1; fL = fR = 1.25; uL = uR = 0.1 + Math.abs(s(T * 4)) * 0.2; roll = s(T * 2) * 0.1; y = Math.abs(s(T * 4)) * 0.05; } break; }
      case 'dance': y = Math.abs(s(T * 5.2)) * 0.12; roll = s(T * 5.2) * 0.14; yaw = s(T * 2.6) * 0.5; uL = 0.5 + s(T * 5.2) * 0.6; uR = 0.5 - s(T * 5.2) * 0.6; eyes = 'happy'; break;
      case 'file': fL = fR = 1.3; uL = uR = -0.1 + s(T * 6) * 0.22; tilt = 0.12; break;
    }
    if (b.mood === 'oops') { emote = 'oops'; roll += s(T * 30) * 0.03; } else if (b.mood === 'alert') { emote = 'alert'; y += Math.max(0, s(T * 10)) * 0.14; }
    if (b.riding) { eyes = 'happy'; uL = uR = 0.9 + s(T * 13) * 0.15; }
    if (b.lookAt && pose !== 'walk') eyes = eyes === 'shut' ? 'open' : eyes;
    if (b.cleaner && !prop) { prop = 'broom'; if (fL < 1) { fL = fR = 1.2; uL = uR = 0; } }
    // A toy stays in their arms while they sit with it.
    if (b.toy && !prop && seated && pose !== 'nap' && !b.cleaner) { prop = b.toy; low = 0.3; fL = fR = 1.2; uL = uR = -0.05; } if (b.mood === 'gift') { emote = 'gift'; eyes = 'happy'; y += Math.max(0, s(T * 11)) * 0.12; }
    if (b.carry && fL < 1) { fL = fR = 1.25; uL = uR = 0.05; }
    this.tilt = damp(this.tilt, tilt, 9, dt); this.roll = damp(this.roll, roll, 12, dt); this.torso.rotation.set(this.tilt, damp(this.torso.rotation.y, yaw, 6, dt), this.roll);
    this.hop.position.y = this.lift + y; this.pick.position.y = 0.62 + this.lift; this.torso.scale.y = damp(this.torso.scale.y, squash + breathe, 14, dt);
    for (const [g, f, u] of [[this.arms[0], fL, uL], [this.arms[1], fR, uR]]) { const d = g.userData; d.f = damp(d.f, f, 16, dt); d.u = damp(d.u, u, 22, dt); g.rotation.y = d.s * -d.f; g.rotation.z = d.s * d.u; }
    for (const l of this.legs) { const a = pose === 'walk' ? s(this.walkT + l.userData.phase) * 0.75 : legs !== null && l.position.z > 0 ? legs : seated ? (l.position.z > 0 ? -1.15 : -0.5) : 0; l.rotation.x = damp(l.rotation.x, a, 20, dt); }
    this.nextBlink -= dt; const blink = this.nextBlink < 0.12; if (this.nextBlink < 0) this.nextBlink = 1.6 + Math.random() * 4;
    for (const e of this.eyes) { const { open, arc } = e.userData; arc.visible = eyes === 'happy'; open.visible = eyes !== 'happy'; open.scale.y = eyes === 'shut' || blink ? 0.12 : 1; }
    if (seat && seat.type !== 'desk' && ['type', 'think', 'watch'].includes(pose)) prop = 'laptop';
    this.#prop(prop); this.hand.position.set(push * 0.22, low ?? (prop === 'laptop' ? 0.3 : 0.42), prop === 'laptop' ? 0.62 : 0.64 + (low !== null && low < 0 ? 0.1 : 0)); this.hand.rotation.set(pose === 'play' && b.toy === 'rocket' ? 0.4 : 0, ['car', 'train'].includes(b.toy) && pose === 'play' ? Math.PI / 2 : 0, pose === 'play' && push && low > 0.4 ? -push * 0.35 : 0);
    this.emote.visible = !!emote; if (emote) { const m = this.emote.material; const tx = emoteTex(emote); if (m.map !== tx) { m.map = tx; m.needsUpdate = true; } this.emote.position.set(0.1, 1.72 + this.lift + y * 0.5 + s(T * 2.4) * 0.05 + (this.look.hat === 'crown' ? 0.16 : 0), 0); }
  }
  dispose() { this.emote.material.dispose(); this.root.removeFromParent(); }
}

/** The office cat. */
export function makeCat() {
  const root = new THREE.Group(); const g = '#3F3A4A', l = '#F4EFE9'; const k = new Kit(true);
  k.box(0.34, 0.26, 0.56, g, 0, 0.14, 0, { r: 0.12 }); k.box(0.2, 0.06, 0.4, l, 0, 0.13, 0.03, { r: 0.03 }); for (const x of [-0.1, 0.1]) for (const z of [-0.18, 0.18]) k.box(0.08, 0.17, 0.08, l, x, 0, z, { r: 0.03 });
  const body = new THREE.Mesh(k.build(), shared); body.castShadow = true;
  k.box(0.36, 0.3, 0.3, g, 0, -0.15, 0, { r: 0.12 }); k.box(0.18, 0.1, 0.05, l, 0, -0.12, 0.14, { r: 0.02 }); for (const x of [-0.11, 0.11]) { k.add(new THREE.ConeGeometry(0.075, 0.14, 4), g, x, 0.19, 0, { ry: 0.78 }); k.box(0.045, 0.075, 0.02, '#BFE36B', x * 0.85, 0.0, 0.147, { r: 0 }); } k.box(0.04, 0.03, 0.02, '#E58CA8', 0, -0.035, 0.168, { r: 0 });
  const head = new THREE.Mesh(k.build(), shared); head.position.set(0, 0.43, 0.3); head.castShadow = true;
  k.cyl(0.035, 0.045, 0.42, g, 0, 0, 0); k.ball(0.045, l, 0, 0.42, 0); const tail = new THREE.Mesh(k.build(), shared); tail.position.set(0, 0.3, -0.26); tail.rotation.x = -0.7;
  const pick = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 1), pickMat); pick.position.y = 0.35; pick.userData.cat = true; root.add(body, head, tail, pick); root.scale.setScalar(1.15); return { root, body, head, tail, pick };
}
