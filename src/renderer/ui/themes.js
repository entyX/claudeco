// The theme picker: a small picture of a room corner for each look. Used in the furniture catalog and in settings.
import { h } from './dom.js';
import { THEMES } from '../scene/theme.js';

const NS = 'http://www.w3.org/2000/svg', bare = (c) => c.replace('*', ''), glows = (c) => c[0] === '*';
const shape = (points, fill, more = {}) => { const p = document.createElementNS(NS, 'polygon'); p.setAttribute('points', points); p.setAttribute('fill', bare(fill)); for (const [k, v] of Object.entries(more)) p.setAttribute(k, v); return p; };
/** Two walls, a floor and a desk with its chair and screen, in the theme's own colours. */
function picture(t) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 120 78'); s.setAttribute('aria-hidden', 'true'); const of = (c) => t.map[c] ?? c, seat = of('#A8325C'), top = of('#C98A4B'), leg = of('#8E5A2D'), mix = (a, b) => `color-mix(in srgb, ${bare(a)}, ${b})`;
  const side = (fill, dark) => mix(fill, `#000 ${dark}%`); const cap = t.shell['@cap'], skirt = t.shell['@skirt'];
  s.append(
    shape('8,42 60,68 60,76 8,50', side(t.shell['@base'], 10)), shape('112,42 60,68 60,76 112,50', side(t.shell['@base'], 28)), shape('60,16 112,42 60,68 8,42', t.floor.tones[0]), shape('60,16 86,29 34,55 8,42', t.floor.tones[1], { opacity: 0.55 }),
    shape('8,42 60,16 60,2 8,26', side(t.paint[1], 5)), shape('112,42 60,16 60,2 112,26', t.paint[1]), shape('8,26 60,2 112,26 112,23 60,-1 8,23', cap, glows(cap) ? { style: `filter:drop-shadow(0 0 2px ${bare(cap)})` } : {}), shape('8,42 60,16 112,42 112,40 60,14 8,40', skirt, glows(skirt) ? { style: `filter:drop-shadow(0 0 2px ${bare(skirt)})` } : {}),
    shape('60,30 92,46 60,62 28,46', of('#B53F69')), shape('56,31 66,36 66,46 56,41', side(seat, 12)), shape('66,36 74,32 74,42 66,46', side(seat, 30)), shape('56,31 64,27 74,32 66,36', seat),
    shape('42,43 45,44.500 45,56 42,54.500', leg), shape('64,55 67,56.500 67,66 64,64.500', leg), shape('83,46 86,44.500 86,55 83,56.500', leg), shape('38,42 62,30 90,44 66,56', top), shape('38,42 66,56 66,59 38,45', side(top, 22)), shape('66,56 90,44 90,47 66,59', side(top, 36)),
    shape('57,31 74,39.500 74,51 57,42.500', of('#EDE9F3')), shape('58.500,33.500 72.500,40.500 72.500,48.500 58.500,41.500', t.term.title, glows(cap) ? { style: `filter:drop-shadow(0 0 2px ${t.term.title})` } : {}),
  ); return s;
}
/** @param now the theme in use @param pick {(id)=>void} */
export function themePicker(now, pick) {
  const root = h('div', { class: 'themes', role: 'radiogroup', 'aria-label': 'Theme' }); const mark = (id) => { for (const b of root.children) { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } };
  root.append(...THEMES.map((t) => h('button', { type: 'button', role: 'radio', 'data-id': t.id, title: t.about, onclick: () => { mark(t.id); pick(t.id); }, onkeydown: (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const list = [...root.children], to = list[(list.indexOf(e.currentTarget) + d + list.length) % list.length]; to.focus(); to.click(); } }, picture(t), h('b', {}, t.name), h('span', {}, t.about)))); mark(now); return root;
}
