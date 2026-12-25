// The filing cabinet and the bookshelf: look through this office's files, and through your skills.
import { h, icon, button } from './dom.js';
import { WORDS } from './where.js';
const size = (n) => (n < 1000 ? `${n} bytes` : n < 1e6 ? `${Math.round(n / 1000)} KB` : `${(n / 1e6).toFixed(1)} MB`);
/** @param o {{api, sheet, cwd:string, name:string, start?:string, attach:(path)=>void}} */
export function openFiles(o) {
  const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Folder' }), body = h('div', { class: 'shelfbody' }); o.sheet('Files', h('h2', {}, 'Files'), crumbs, body).classList.add('big');
  const fail = (t) => body.replaceChildren(h('p', { class: 'hint' }, t)); const trail = (p) => { const bits = p ? p.split('/') : []; crumbs.replaceChildren(...[[o.name, ''], ...bits.map((b, i) => [b, bits.slice(0, i + 1).join('/')])].flatMap(([label, to], i, all) => [i ? icon('right') : null, h('button', { type: 'button', disabled: i === all.length - 1, onclick: () => list(to) }, label)]).filter(Boolean)); };
  async function list(p) {
    const r = await o.api.files('list', o.cwd, p); if (!r.ok) return fail(r.error); trail(p); const rows = h('div', { class: 'rows' }), draw = (q) => { const hit = r.value.filter((f) => f.name.toLowerCase().includes(q)); rows.replaceChildren(...(hit.length ? hit.map((f) => h('button', { type: 'button', onclick: () => (f.dir ? list(f.path) : show(f.path)) }, icon(f.dir ? 'folder' : 'file'), h('b', {}, f.name), h('span', {}, f.dir ? '' : size(f.size)))) : [h('p', { class: 'hint' }, q ? 'Nothing here by that name.' : 'This folder is empty.')])); };
    body.replaceChildren(h('input', { type: 'search', placeholder: 'Find in this folder', 'aria-label': 'Find in this folder', oninput: (e) => draw(e.target.value.trim().toLowerCase()) }), rows); draw('');
  }
  async function show(p) {
    const r = await o.api.files('read', o.cwd, p); if (!r.ok) return fail(r.error); const f = r.value; trail(f.path); const go = (how) => () => o.api.files(how, o.cwd, f.path);
    body.replaceChildren(h('div', { class: 'tools' }, h('span', {}, size(f.size)), button('Attach to a message', 'clip', () => o.attach(f.full)), button('Open in VS Code', 'pencil', go('open')), button(`Show in ${WORDS.files}`, 'folder', go('reveal'))), f.image ? h('img', { class: 'pic', alt: f.path, src: f.image }) : f.text == null ? h('p', { class: 'hint' }, `This kind of file can’t be shown here. Open it from ${WORDS.files} instead.`) : h('pre', { class: 'page', tabindex: '0' }, f.text + (f.cut ? '\n\n… the rest is too long to show here' : '')));
  }
  if (o.start) show(o.start); else list('');
}
/** @param o {{sheet, skills:{id,name,description,source}[], use:(id)=>void}} */
export function openSkills(o) {
  const rows = h('div', { class: 'books' }), find = h('input', { type: 'search', placeholder: `Search ${o.skills.length} skills`, 'aria-label': 'Search skills', oninput: () => draw() });
  const draw = () => { const q = find.value.trim().toLowerCase(), by = new Map(); for (const s of o.skills) if (!q || `${s.id} ${s.description}`.toLowerCase().includes(q)) by.set(s.source, [...(by.get(s.source) || []), s]); rows.replaceChildren(...(by.size ? [...by].map(([source, list]) => h('section', {}, h('h3', {}, source), list.map((s) => h('details', {}, h('summary', {}, icon('right'), h('b', {}, s.name)), h('p', {}, s.description || 'No description.'), h('button', { type: 'button', class: 'main', onclick: () => o.use(s.id) }, 'Use in a message'))))) : [h('p', { class: 'hint' }, o.skills.length ? 'No skills match that.' : 'No skills are installed yet.')])); };
  o.sheet('Skills', h('h2', {}, 'Skills'), h('p', { class: 'lede' }, 'Everything your Claudes know how to do.'), find, rows).classList.add('big'); draw();
}
