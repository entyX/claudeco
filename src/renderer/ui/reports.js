// The reports on the table and the ones filed in the bin under it.
import { h, icon } from './dom.js';
import { prose } from './thread.js';
import { clockTime, clipTo, plain } from '../../core/words.js';

const took = (r) => { const m = Math.round((r.t - r.asked) / 60e3); return !(m >= 0) || m > 60 * 24 ? '' : m < 1 ? 'under a minute' : m < 90 ? `${m} min` : `${Math.round(m / 60)} hours`; };
const name = (f) => String(f).split('/').pop();
/** @param o {{sheet, reports:object[], who:(id)=>string, use:(r)=>void, files:(path)=>void}} */
export function openReports(o) {
  const all = [...o.reports].sort((a, b) => b.t - a.t), out = all.filter((r) => r.at !== 'bin'), filed = all.filter((r) => r.at === 'bin');
  const facts = (r) => [took(r) && `Took ${took(r)}`, r.tests && `Tests: ${r.tests}`, r.commits.length && `${r.commits.length} ${r.commits.length === 1 ? 'commit' : 'commits'}`].filter(Boolean).join(', ');
  const page = (r) => h('div', { class: 'report' }, facts(r) ? h('p', { class: 'hint first' }, facts(r)) : null, h('div', { class: 'msg say' }, prose(r.text)),
    r.files.length ? h('details', { class: 'did' }, h('summary', {}, icon('right'), `${r.files.length} ${r.files.length === 1 ? 'file' : 'files'} changed`), h('ul', { class: 'changed' }, r.files.map((f) => h('li', {}, h('button', { type: 'button', class: 'link', onclick: () => o.files(f.file) }, name(f.file)), h('i', { class: 'plus' }, f.add ? `+${f.add}` : ''), h('i', { class: 'minus' }, f.del ? `−${f.del}` : ''))))) : null,
    r.helpers.length ? h('details', { class: 'did' }, h('summary', {}, icon('right'), `Handed in by ${r.helpers.length === 1 ? 'a helper' : `${r.helpers.length} helpers`}`), r.helpers.map((x) => h('p', {}, h('b', {}, `${x.title || 'Helper'}: `), plain(x.text)))) : null,
    h('div', { class: 'acts flat' }, h('button', { type: 'button', onclick: () => o.use(r) }, 'Ask about this')));
  const row = (r, open) => h('details', { class: 'paperwork', open }, h('summary', {}, icon('right'), h('span', {}, h('b', {}, clipTo(r.ask || 'A finished job', 90)), h('em', {}, `${o.who(r.agent)}, ${clockTime(r.t)}${r.at === 'desk' ? ', in use at the desk' : ''}`))), page(r));
  return o.sheet('Reports', h('h2', {}, 'Reports'), all.length ? null : h('p', { class: 'lede' }, 'No reports yet. When a job is finished, the captain writes it up and leaves it here.'), out.map((r, i) => row(r, i === 0)), filed.length ? h('h3', {}, 'Filed under the table') : null, filed.map((r) => row(r, !out.length && r === filed[0])));
}
