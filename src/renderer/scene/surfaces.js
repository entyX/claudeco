// Floors and walls, drawn for the theme in use. Floors are 12 boards or tiles deep, so the floorboard buttons fit right in.
import * as THREE from 'three';
import { sheet } from './kit.js';
import { T, once } from './theme.js';
import { W, D } from '../sim/layout.js';

const share = (tex) => { tex.userData.shared = true; return tex; };
/** The same speckle every time, so nothing shimmers between two drawings. */
const seeded = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const FLOOR = {
  planks(g, w, h, f) { let n = 7; for (let r = 0; r < 12; r++) { let x = -((r * 173) % 260); const rh = h / 12; while (x < w) { const len = 260 + ((n = (n * 73 + 11) % 997) % 160); g.fillStyle = f.tones[n % 5]; g.fillRect(x, r * rh, len, rh + 1); g.fillStyle = f.seam; g.fillRect(x + len - 2, r * rh, 2, rh); x += len; } g.fillStyle = f.seam; g.fillRect(0, r * rh + rh - 2, w, 2); } },
  checker(g, w, h, f) { const s = w / 12; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { g.fillStyle = f.tones[(i + j) % 2]; g.fillRect(i * s, j * s, s + 1, s + 1); g.strokeStyle = f.seam; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s); } },
  carpet(g, w, h, f) { const s = w / 12, r = seeded(41); for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { g.fillStyle = f.tones[(i * 5 + j * 7 + i * j) % 3]; g.fillRect(i * s, j * s, s + 1, s + 1); const up = (i + j) % 2; g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; for (let k = 6; k < s; k += 9) { g.beginPath(); g.moveTo(i * s + (up ? k : 0), j * s + (up ? 0 : k)); g.lineTo(i * s + (up ? k : s), j * s + (up ? s : k)); g.stroke(); } g.strokeStyle = f.seam; g.lineWidth = 1.5; g.strokeRect(i * s, j * s, s, s); } for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.fillRect(r() * w, r() * h, 2, 2); } },
  grid(g, w, h, f) { const s = w / 12; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { g.fillStyle = f.tones[(i * 3 + j * 5) % 3]; g.fillRect(i * s, j * s, s + 1, s + 1); g.strokeStyle = f.seam; g.lineWidth = 3; g.strokeRect(i * s, j * s, s, s); } },
};
/** @returns {{map, glow, rough}} the floor's picture, and the part of it that shines, if any */
export const floor = () => once('floor', ({ floor: f }) => {
  const wrap = (s) => { const t = share(s.tex); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (f.kind === 'planks') t.repeat.set(1.2, 1); else { const k = (W + 0.24) / (D + 0.24); t.repeat.set(k, 1); t.offset.x = 1 - k; } return t; };
  const lines = f.line && sheet(1024, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const s = w / 6; for (const [width, a] of [[15, 0.1], [7, 0.2], [2.5, 1]]) { g.strokeStyle = f.line; g.globalAlpha = a; g.lineWidth = width; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } } });
  return { map: wrap(sheet(1024, 1024, (g, w, h) => FLOOR[f.kind](g, w, h, f))), glow: lines ? wrap(lines) : null, rough: f.rough };
});

const WALL = {
  boards(g, w, h) { g.fillStyle = 'rgba(70,90,50,.22)'; for (let x = 0; x < w; x += 34) g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.6)'; for (let x = 3; x < w; x += 34) g.fillRect(x, 0, 2, h); },
  slats(g, w, h) { for (let x = 0; x < w; x += 16) { const s = g.createLinearGradient(x, 0, x + 16, 0); s.addColorStop(0, '#54504C'); s.addColorStop(0.2, '#54504C'); s.addColorStop(0.3, '#F2EDE8'); s.addColorStop(1, '#D2CCC6'); g.fillStyle = s; g.fillRect(x, 0, 16, h); } },
  band(g, w, h, t) { g.fillStyle = t.band; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, h * 0.6, w, h * 0.02); g.fillStyle = 'rgba(40,60,90,.12)'; for (let x = 0; x < w; x += w / 8) g.fillRect(x, 0, 2, h); },
  dots(g, w, h) { g.fillStyle = '#EDEDED'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFFFFF'; for (let j = 0, y = 18; y < h; j++, y += 36) for (let x = j % 2 ? 36 : 18; x < w; x += 36) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } },
  panels(g, w, h) { g.strokeStyle = 'rgba(8,4,28,.42)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { const x = i * w / 6; g.strokeRect(x, 0, w / 6, h); g.fillStyle = i % 2 ? 'rgba(8,4,28,.13)' : 'rgba(255,255,255,.05)'; g.fillRect(x, 0, w / 6, h); } g.beginPath(); g.moveTo(0, h * 0.42); g.lineTo(w, h * 0.42); g.stroke(); },
};
/** What a wall wears over its paint, and the light the strips throw up it. Null for a plain painted wall. */
export const wall = () => once('wall', ({ wall: t }) => {
  if (!WALL[t.kind]) return null; const glow = t.from && sheet(512, 128, (g, w, h) => { const across = g.createLinearGradient(0, 0, w, 0); across.addColorStop(0, t.from); across.addColorStop(1, t.to); g.fillStyle = across; g.fillRect(0, 0, w, h); const down = g.createLinearGradient(0, 0, 0, h), k = t.soft ? 0.4 : 1; for (const [at, a] of t.soft ? [[0, 0.62], [0.35, 0.93], [1, 1]] : [[0, 0.5], [0.22, 0.88], [0.62, 0.93], [1, 0.32]]) down.addColorStop(at, `rgba(0,0,0,${Math.min(1, a + (1 - k) * 0.2)})`); g.fillStyle = down; g.fillRect(0, 0, w, h); });
  return { map: share(sheet(1024, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); WALL[t.kind](g, w, h, t); }).tex), glow: glow ? share(glow.tex) : null };
});
/** The soft shadow, or glow, under the building. */
export const under = () => once('under', ({ under: c }) => share(sheet(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, `rgba(${c},.62)`); r.addColorStop(0.62, `rgba(${c},.42)`); r.addColorStop(1, `rgba(${c},0)`); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }).tex));
/** The groove cut around each floorboard button. */
export const groove = () => once('groove', ({ pad }) => share(sheet(128, 128, (g) => { g.strokeStyle = pad.dark; g.lineWidth = 4; g.strokeRect(5, 5, 118, 118); g.strokeStyle = pad.light; g.lineWidth = 2; g.strokeRect(9, 9, 110, 110); }).tex));
export { T };
