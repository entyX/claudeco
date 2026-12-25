// A conversation, drawn like a small Claude chat: messages, replies, and folded-up steps and code changes.
import { h, icon } from './dom.js';
const inline = (text) => String(text).split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\))/).filter(Boolean).map((s) => (/^`.+`$/.test(s) ? h('code', {}, s.slice(1, -1)) : /^\*\*.+\*\*$/.test(s) ? h('strong', {}, s.slice(2, -2)) : /^\[.+\]\(.+\)$/.test(s) ? h('span', { class: 'ref' }, s.slice(1, s.indexOf(']('))) : s));
/** Just enough Markdown to read a reply comfortably. */
export function prose(text) {
  const out = []; String(text).split(/```/).forEach((part, i) => {
    if (i % 2) { out.push(h('pre', { tabindex: '0' }, part.replace(/^[\w+-]*\n/, '').trimEnd())); return; }
    for (const block of part.split(/\n\s*\n/)) {
      const rows = block.split('\n').filter((l) => l.trim()); let list = null, para = []; const flush = () => { if (para.length) out.push(h('p', {}, inline(para.join('\n')))); para = []; };
      for (const l of rows) { const item = /^\s*([-*•]|\d+[.)])\s+(.*)$/.exec(l), head = /^#{1,6}\s+(.*)$/.exec(l); if (item) { flush(); const tag = /\d/.test(item[1]) ? 'ol' : 'ul'; if (!list || list.localName !== tag) out.push(list = h(tag, tag === 'ol' ? { start: String(parseInt(item[1], 10)) } : {})); list.append(h('li', {}, inline(item[2]))); } else { list = null; if (head) { flush(); out.push(h('h4', {}, inline(head[1]))); } else para.push(l); } } flush();
    }
  }); return out;
}
/** Sorts a flat feed into messages, code changes, and runs of other steps. */
export function group(feed) {
  const out = []; let step = null; for (const l of feed) {
    if (['you', 'brief', 'say', 'note', 'bad'].includes(l.k)) { step = null; out.push({ k: l.k, key: `${l.k}${l.t}${l.s.slice(0, 40)}`, s: l.s }); continue; }
    if (l.k === 'act' || !step) { step = { label: l.k === 'act' ? l.s : 'Result', t: l.t, lines: l.k === 'act' ? [] : [l] }; const last = out.at(-1); if (last?.k === 'steps') last.steps.push(step); else out.push({ k: 'steps', key: `s${l.t}${step.label}`, steps: [step] }); } else step.lines.push(l);
  }
  // Code changes stand on their own, so they are easy to find.
  return out.flatMap((g) => { if (g.k !== 'steps') return [g]; const parts = []; for (const s of g.steps) { const code = s.lines.some((l) => l.k === 'add' || l.k === 'del'); if (code) parts.push({ k: 'code', key: `c${s.t}${s.label}${parts.length}`, step: s }); else if (parts.at(-1)?.k === 'steps') parts.at(-1).steps.push(s); else parts.push({ k: 'steps', key: `s${s.t}${s.label}`, steps: [s] }); } return parts; });
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), diff = (ls) => h('div', { class: 'diff', tabindex: '0' }, ls.map((l) => h('p', { class: l.k }, l.s)));
/** Keeps a list of messages on screen, touching only what changed so scrolling never jumps. */
export function makeThread(box) {
  const have = new Map(), open = new Set();
  const fold = (g, cls, summary, body) => h('details', { class: cls, open: open.has(g.key), ontoggle: (e) => { if (e.currentTarget.open) open.add(g.key); else open.delete(g.key); } }, h('summary', {}, icon('right'), ...summary), body);
  const build = (g) => {
    if (g.k === 'code') { const n = (k) => g.step.lines.filter((l) => l.k === k).length, more = g.step.lines.some((l) => l.k === 'dim') ? '+' : ''; return fold(g, 'patch', [h('b', {}, cap(g.step.label)), n('add') ? h('i', { class: 'plus' }, `+${n('add')}${more}`) : null, n('del') ? h('i', { class: 'minus' }, `−${n('del')}${more}`) : null].filter(Boolean), diff(g.step.lines)); }
    if (g.k === 'steps') { const n = g.steps.length; return fold(g, 'steps', [h('b', {}, n === 1 ? cap(g.steps[0].label) : `${n} steps`), n > 1 ? h('span', {}, cap(g.steps.at(-1).label)) : null].filter(Boolean), h('div', { class: 'did' }, g.steps.map((s) => h('div', {}, n > 1 ? h('b', {}, cap(s.label)) : null, s.lines.length ? diff(s.lines) : n === 1 ? h('p', { class: 'dim' }, 'Nothing more to show for this step.') : null)))); }
    return h('div', { class: `msg ${g.k}` }, g.k === 'say' ? prose(g.s) : g.s);
  };
  return (feed, tail = []) => {
    const seen = new Set(), els = group(feed).map((g) => { while (seen.has(g.key)) g.key += '~'; seen.add(g.key); const sig = g.k === 'steps' ? g.steps.map((s) => s.label + s.lines.length).join() : g.k === 'code' ? g.step.lines.length : g.s; let x = have.get(g.key); if (!x || x.sig !== sig) have.set(g.key, x = { sig, el: build(g) }); return x.el; }); for (const k of have.keys()) if (!seen.has(k)) have.delete(k);
    const all = [...els, ...tail]; all.forEach((e, i) => { if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null); }); while (box.children.length > all.length) box.lastChild.remove();
  };
}
