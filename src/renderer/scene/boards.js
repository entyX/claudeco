// Everything that gets drawn flat: screens, the usage board, the GitHub servers, button faces.
import { sheet } from './kit.js';
import { ICONS } from '../ui/dom.js';
import { T } from './theme.js';
import { ago, short, clockTime } from '../../core/words.js';

export const FONT = '"Gabarito Variable", sans-serif'; const MONO = '"JetBrains Mono Variable", monospace';
export const LINE_COLOR = { cmd: '#FFE08A', out: '#A9B8C9', err: '#FF8FA3', add: '#9BE3A8', del: '#F2A0A0', dim: '#75839A', act: '#7FD6E8', say: '#F6F1FF', you: '#FFB8D2', brief: '#FFB8D2', note: '#D6C2FF' };
const GITHUB = 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12';

export function drawTerminal(g, w, h, feed, title, on) {
  g.fillStyle = on ? T.term.bg : T.term.off; g.fillRect(0, 0, w, h); if (!on) return; const fs = Math.round(h / 9.2); let y = fs * 1.25; g.textBaseline = 'alphabetic';
  if (title) { g.fillStyle = T.term.head; g.fillRect(0, 0, w, fs * 1.6); g.fillStyle = T.term.title; g.font = `700 ${fs}px ${FONT}`; g.fillText(title, fs * 0.6, fs * 1.15, w - fs); y = fs * 2.8; }
  g.font = `500 ${Math.round(fs * 0.86)}px ${MONO}`; const rows = Math.floor((h - y) / (fs * 1.15)) + 1;
  for (const l of feed.slice(-rows)) { g.fillStyle = LINE_COLOR[l.k] || '#fff'; const pre = { cmd: '$ ', add: '+ ', del: '- ' }[l.k] || ''; g.fillText((pre + l.s).slice(0, 52), fs * 0.6, y); y += fs * 1.15; }
}

/** The usage whiteboard. Big and few words, because it is read from across the room. 660 by 420. */
export function drawUsage(g, w, h, u) {
  const { ink, soft, bar: pine, hot, track } = T.sheet; g.fillStyle = T.sheet.bg; g.fillRect(0, 0, w, h); g.textBaseline = 'alphabetic';
  const text = (s, x, y, size, color = ink, weight = 700, align = 'left', max) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y, max); };
  const bar = (y, k, color) => { g.fillStyle = track; g.beginPath(); g.roundRect(36, y, w - 72, 30, 9); g.fill(); if (k > 0) { g.fillStyle = color; g.beginPath(); g.roundRect(36, y, Math.max(18, (w - 72) * Math.min(1, k)), 30, 9); g.fill(); } };
  if (!u) { text('Usage', 36, 78, 56, ink, 800); text('Counting…', 36, 150, 42, soft, 600); return; }
  const L = u.limits;
  if (L) {
    let y = 72; for (const [name, m] of [['5 hours', L.session], ['This week', L.week]]) { if (!m) continue; const full = m.pct >= 80; text(name, 36, y, 48); text(m.wasReset ? 'reset' : `${full ? '! ' : ''}${m.pct}%`, w - 36, y, 58, full ? hot : ink, 800, 'right'); bar(y + 20, m.pct / 100, full ? hot : pine); y += 138; }
    if (u.stop) text(`Limit reached. Back ${clockTime(u.stop.resetsAt)}`, 36, h - 40, 42, hot, 700, 'left', w - 72); else text(Date.now() - L.asOf > 3 * 36e5 ? `Checked ${ago(Date.now() - L.asOf)}` : `${short(u.total)} tokens written today`, 36, h - 40, 42, soft, 600, 'left', w - 72);
    return;
  }
  text(short(u.total), 36, 118, 112, ink, 800); text('tokens written today', 36, 172, 42, soft, 600); const top = u.rooms[0]?.tokens || 1;
  u.rooms.slice(0, 2).forEach((r, i) => { const y = 246 + i * 96; text(r.name || 'Another project', 36, y, 38, ink, 600, 'left', w - 230); text(short(r.tokens), w - 36, y, 38, ink, 700, 'right'); bar(y + 14, r.tokens / top, pine); });
}

/** The front of the GitHub racks: slots, with the mark large in the middle. */
export function drawServers(g, w, h) {
  const [body, one, two, slot] = T.rack;  g.fillStyle = body; g.fillRect(0, 0, w, h); const n = 9, sh = h / n, cols = w > h ? 2 : 1, cw = w / cols; for (let c = 0; c < cols; c++) for (let r = 0; r < n; r++) { g.fillStyle = r % 2 ? one : two; g.beginPath(); g.roundRect(12 + c * cw, r * sh + 5, cw - 24, sh - 10, 7); g.fill(); g.fillStyle = slot; for (let i = 0; i < 6; i++) g.fillRect(c * cw + cw - 40 - i * 15, r * sh + sh * 0.32, 7, sh * 0.36); }
  const s = Math.min(h * 0.62, w * 0.76), x = (w - s) / 2, y = h * 0.045; g.fillStyle = body; g.beginPath(); g.arc(w / 2, y + s / 2, s / 2 + 16, 0, 7); g.fill(); g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.fillStyle = '#FFFFFF'; g.fill(new Path2D(GITHUB)); g.restore();
}

export function drawSign(g, w, h, name, current) {
  const c = T.sign, bg = current ? c.bg2 : c.bg, ink = current ? c.ink2 : c.ink, line = current ? c.line2 || c.ink2 : c.line;
  g.clearRect(0, 0, w, h); let size = 100; g.font = `800 ${size}px ${FONT}`; while (g.measureText(name).width > w - 130 && size > 40) g.font = `800 ${size -= 4}px ${FONT}`; const tw = Math.min(w - 8, g.measureText(name).width + 110);
  g.fillStyle = bg; g.beginPath(); g.roundRect((w - tw) / 2, 6, tw, h - 6, [34, 34, 8, 8]); g.fill(); if (c.glow) { g.shadowColor = line; g.shadowBlur = 22; } g.strokeStyle = line; g.lineWidth = c.glow ? 7 : 5; g.beginPath(); g.roundRect((w - tw) / 2 + 12, 18, tw - 24, h - 30, [24, 24, 4, 4]); for (let i = c.glow ? 2 : 1; i--;) g.stroke(); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = c.glow ? 2 : 1; i--;) g.fillText(name, w / 2, h / 2 + 6, w - 120);
}

/** Time until the 5-hour limit starts over: a slice of the dial and the time in words. 256 square. */
export function drawLimitClock(g, w, h, usage, now) {
  const m = usage?.limits?.session, left = m && !m.wasReset && m.resetsAt ? Math.max(0, m.resetsAt - now) : 0, c = w / 2; g.fillStyle = T.id === 'cozy' ? '#FFFDF6' : T.sheet.bg; g.fillRect(0, 0, w, h); g.strokeStyle = T.sheet.track; g.lineWidth = 26; g.beginPath(); g.arc(c, c, 98, 0, 7); g.stroke();
  if (left) { g.strokeStyle = T.sheet.dial; g.beginPath(); g.arc(c, c, 98, -Math.PI / 2, -Math.PI / 2 + Math.min(1, left / 18e6) * Math.PI * 2); g.stroke(); } g.fillStyle = T.sheet.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const mins = Math.ceil(left / 60e3), big = !m ? '?' : !left ? 'Fresh' : mins >= 60 ? `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}` : `${mins}`; g.font = `800 ${big.length > 4 ? 48 : 66}px ${FONT}`; g.fillText(big, c, c + 16); g.font = `600 27px ${FONT}`; g.fillStyle = T.sheet.soft; g.fillText(!m ? 'no limits yet' : !left ? 'start' : mins >= 60 ? 'left' : 'min left', c, c + 48);
}

/** Green with plenty left, yellow from half, red when it is time to find the charger. */
export const powerTone = (b) => (!b ? '#8F8AA0' : b.charging ? '#4CCB84' : b.level <= 0.2 ? '#FF4D6D' : b.level <= 0.5 ? '#FFC548' : '#4CCB84');
// Five dots by seven, one number per row, for the LED sign.
const DOTS = { 0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'sihhhis', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', Y: 'hhha444', ',': '0000048', '%': 'pq248bj' };
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export function ledText(now) { const d = new Date(now); return { time: `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`, date: `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}` }; }
/** How many dot columns a letter takes, its gap included. */
const wide = (c) => (c === ' ' ? 3 : c === ':' ? 3 : c === ',' ? 3 : 6);
/** The LED sign's face. The colon is left out, so it can blink by itself. @returns where its two dots go, and how big they are */
export function drawLed(g, w, h, { time, date }) {
  ledFace(g, w, h); const colon = ledLine(g, time, 11, 12, T.led.time, w); ledLine(g, date, 7.5, 100, T.led.date, w); return colon;
}
function ledFace(g, w, h) { g.fillStyle = T.led.bg; g.fillRect(0, 0, w, h); g.fillStyle = T.led.dot; for (let x = 6; x < w; x += 11) for (let y = 6; y < h; y += 11) g.fillRect(x, y, 4, 4); }
const ledWide = (s, p) => ([...s].reduce((n, c) => n + wide(c), 0) - 1) * p;
const ledDot = (g, x, y, p) => { g.beginPath(); g.roundRect(x, y, p * 0.94, p * 0.94, p * 0.28); g.fill(); };
/** One row of letters, in the middle of `w` or starting at `from`. */
function ledLine(g, s, p, y, color, w, from) { let x = from ?? Math.round((w - ledWide(s, p)) / 2), colon = null; g.fillStyle = color; for (const c of s) { if (c === ':') colon = { x: x + p / 2, y: [y + p * 2.5, y + p * 4.5], p }; const dx = c === ',' ? -1 : 0; DOTS[c] && [...DOTS[c]].forEach((row, j) => { const bits = parseInt(row, 32); for (let i = 0; i < 5; i++) if (bits & (16 >> i)) ledDot(g, x + (i + dx) * p, y + j * p, p); }); x += wide(c) * p; } return colon; }

/** The battery sign's second row: what it is doing, in a few letters. */
export function powerLine(b) {
  if (!b) return 'BATTERY'; if (b.charging) return b.level >= 0.995 ? 'FULL' : 'CHARGING'; if (b.level <= 0.2) return 'PLUG ME IN'; const m = Math.round(b.dischargingTime / 60); return m > 0 && m < 2880 ? (m < 60 ? `${m} MIN` : `${Math.floor(m / 60)} H ${m % 60} M`) : 'BATTERY';
}
/** The battery sign, made of the same lights as the time: a battery, the number, and what it is doing. `beat` dims the last light while it charges or runs out. */
export function drawBattery(g, w, h, b, beat = 1) {
  ledFace(g, w, h); const p = 10, y = 14, text = b ? `${Math.round(b.level * 100)}%` : '?', num = b ? ledWide(text, p) : 0, icon = 12 * p, x0 = Math.round((w - icon - (num ? num + 14 : 0)) / 2), tone = powerTone(b);
  g.fillStyle = T.led.date; for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) if (i === 0 || i === 10 || j === 0 || j === 6) ledDot(g, x0 + i * p, y + j * p, p); for (let j = 2; j < 5; j++) ledDot(g, x0 + 11 * p, y + j * p, p);
  const n = b ? Math.max(b.level > 0 ? 1 : 0, Math.round(b.level * 9)) : 0, last = b?.charging ? Math.min(8, n) : n - 1; g.fillStyle = tone; for (let i = 0; i < 9; i++) { if (i >= n && !(b?.charging && i === last)) continue; g.globalAlpha = i === last ? beat : 1; for (let j = 1; j < 6; j++) ledDot(g, x0 + (i + 1) * p, y + j * p, p); } g.globalAlpha = 1;
  if (num) ledLine(g, text, p, y, tone, w, x0 + icon + 14); const line = powerLine(b); ledLine(g, line, ledWide(line, 7.5) > w - 16 ? 6.5 : 7.5, 100, b && !b.charging && b.level <= 0.2 ? tone : T.led.date, w);
}

const faces = new Map();
/** Button faces and the envelope are shared by every room. */
export function iconTex(name, color = '#1F4B43') {
  const k = name + color; if (!faces.has(k)) { const s = sheet(144, 144, (g) => { g.scale(6, 6); g.strokeStyle = color; g.lineWidth = 2.5; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONS[name])); }); s.tex.userData.shared = true; faces.set(k, s.tex); } return faces.get(k);
}
