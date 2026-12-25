// How much battery this computer has left, straight from the system. Nothing is stored or sent.
import { WORDS } from './where.js';
const span = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
const real = (s) => Number.isFinite(s) && s > 0 && s < 48 * 3600;
/** @param fixed a made-up battery, for the demo @returns {{now: object | null}} */
export function watchBattery(fixed) {
  const w = { now: fixed || null }; if (fixed || !navigator.getBattery) return w;
  navigator.getBattery().then((b) => { const read = () => { w.now = { level: b.level, charging: b.charging, chargingTime: b.chargingTime, dischargingTime: b.dischargingTime }; }; read(); for (const e of ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange']) b.addEventListener(e, read); }).catch(() => {}); return w;
}
export function batteryWords(b, { computer } = WORDS) {
  if (!b) return `This ${computer} hasn’t said how its battery is doing.`; const p = Math.round(b.level * 100);
  if (b.charging) return p >= 100 ? `Your ${computer} is plugged in and full.` : `Your ${computer} is at ${p}% and charging.${real(b.chargingTime) ? ` Full in about ${span(b.chargingTime)}.` : ''}`;
  return `Your ${computer} is at ${p}%.${real(b.dischargingTime) ? ` That’s about ${span(b.dischargingTime)} more.` : ''}${p <= 20 ? ' Time to plug it in!' : ''}`;
}
