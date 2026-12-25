// Lets the filing cabinet look inside an office's own folder, and nowhere else. It only ever reads.
import fs from 'node:fs'; import path from 'node:path';
const PIC = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' }, MOST = 2e5;
/** The real place of `p`, or an error when it is outside `root`, links included. */
export function inside(root, p = '') { const base = fs.realpathSync(root); let at; try { at = fs.realpathSync(path.resolve(base, String(p))); } catch { throw new Error('That file isn’t there any more.'); } let rel = path.relative(base, at); if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error('That file is outside this office’s folder.'); rel = rel.split(path.sep).join('/'); return { at, rel }; }
export function list(root, p) {
  const { at, rel } = inside(root, p); return fs.readdirSync(at, { withFileTypes: true }).filter((e) => !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => { const s = fs.statSync(path.join(at, e.name), { throwIfNoEntry: false }); return s && { name: e.name, path: rel ? `${rel}/${e.name}` : e.name, dir: s.isDirectory(), size: s.size }; }).filter(Boolean).sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name)).slice(0, 500);
}
export function read(root, p) {
  const { at, rel } = inside(root, p), s = fs.statSync(at); if (!s.isFile()) throw new Error('That isn’t a file.'); const out = { path: rel, full: at, size: s.size }, type = PIC[path.extname(at).toLowerCase()]; if (type) return s.size < 8e6 ? { ...out, image: `data:${type};base64,${fs.readFileSync(at).toString('base64')}` } : out;
  const fd = fs.openSync(at, 'r'), b = Buffer.alloc(Math.min(s.size, MOST)); try { fs.readSync(fd, b, 0, b.length, 0); } finally { fs.closeSync(fd); } return b.includes(0) ? out : { ...out, text: b.toString('utf8'), cut: s.size > MOST };
}
