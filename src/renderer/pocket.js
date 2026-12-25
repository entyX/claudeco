// The little window while the office is packed away: just the star. Drag it anywhere; click to chat, double-click to bring the office back.
import { drawStar, R } from './ui/star-art.js';
import { play, setSound } from './ui/sound.js';
import { WORDS } from './ui/where.js';

const api = window.office.star, canvas = document.querySelector('canvas'), tip = document.querySelector('.tip'), g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)'); const MID = 75;
let pose = { turn: 0, needs: 0 }, over = false, press = null, solid = false, giggle = -9, soon, met = -9, timer, frame;
const now = () => performance.now() / 1000;

function draw() {
  clearTimeout(timer); cancelAnimationFrame(frame); const k = Math.min(devicePixelRatio, 2); if (canvas.height !== MID * 2 * k) canvas.width = canvas.height = MID * 2 * k; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, MID * 2, MID * 2);
  const t = now(), lively = !calm.matches, gig = t - giggle, hi = t - met;
  // Perking up under the pointer, and shaking with laughter when poked.
  const bounce = lively && hi < 0.6 ? Math.sin(hi * 16) * Math.exp(-hi * 6) * 0.16 : 0, laugh = lively && gig < 1 ? Math.sin(gig * 30) * (1 - gig) * 0.13 : 0;
  const perk = over ? 1.07 : 1;
  drawStar(g, { ...pose, x: MID, y: MID, t: lively ? Date.now() / 1000 : 0, size: perk, sx: 1 + bounce + laugh, sy: 1 - bounce - laugh, hop: lively && gig < 1 ? Math.abs(Math.sin(gig * 9.4)) * 9 * (1 - gig) : 0, wiggle: over || gig < 1 ? 2.3 : 1 });
  if (lively && gig < 1) { g.fillStyle = '#FFE08A'; g.strokeStyle = '#B4583B'; g.lineWidth = 3; g.lineJoin = 'round'; g.font = '800 14px "Gabarito Variable", sans-serif'; g.textAlign = 'center'; g.globalAlpha = 1 - gig; for (const [x, y, s] of [[-52, -30, 'hee'], [50, 14, 'hee']]) { g.strokeText(s, MID + x, MID + y - gig * 16); g.fillText(s, MID + x, MID + y - gig * 16); } g.globalAlpha = 1; }
  // Slow and light while it just sits there.
  if (lively || gig < 1) timer = setTimeout(() => { frame = requestAnimationFrame(draw); }, over || gig < 1 || press ? 16 : 55);
}
const onStar = (e) => Math.hypot(e.clientX - MID, e.clientY - MID) <= R + 6;
function hover(yes) { if (yes === over) return; over = yes; if (yes) met = now(); tip.hidden = !yes; if (solid !== yes) api.solid((solid = yes)); draw(); }
addEventListener('pointermove', (e) => { if (press) { if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { press.far = true; tip.hidden = true; } return; } hover(onStar(e)); });
document.addEventListener('mouseleave', () => { if (!press) hover(false); });
window.office.onPointer((p) => { if (!press) hover(!!p && onStar({ clientX: p.x, clientY: p.y })); });
canvas.addEventListener('pointerdown', (e) => { if (e.button || !onStar(e)) return; clearTimeout(soon); canvas.setPointerCapture(e.pointerId); canvas.focus(); press = { x: e.screenX, y: e.screenY, far: false }; api.drag(true); draw(); });
const release = (e) => { if (!press) return; const { far } = press; press = null; api.drag(false); if (!far && e.type === 'pointerup') { giggle = now(); play('meow'); soon = setTimeout(() => api.talk(), 290); } if (!onStar(e)) hover(false); else tip.hidden = false; draw(); };
addEventListener('pointerup', release); addEventListener('pointercancel', release);
canvas.addEventListener('dblclick', (e) => { if (onStar(e)) { clearTimeout(soon); api.drag(false); api.open(); } });
addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (e.key === ' ') api.talk(); else api.open(); } });
addEventListener('contextmenu', (e) => e.preventDefault());
window.office.onPocket((p) => { pose = p; setSound(!!p.sound); canvas.setAttribute('aria-label', p.needs ? `The office is packed away. ${p.needs === 1 ? 'A Claude needs you' : `${p.needs} Claudes need you`}. Press Space to chat, or ${WORDS.enter} to bring it back.` : `The office is packed away. Press Space to chat, or ${WORDS.enter} to bring it back.`); draw(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
window.__pocket = { get pose() { return pose; }, get over() { return over; }, get giggled() { return now() - giggle < 1; } };
draw();
