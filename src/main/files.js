// Attachments: remembers where a chosen file is, or keeps a pasted picture somewhere the captain can open it.
import { nativeImage } from 'electron'; import fs from 'node:fs'; import path from 'node:path';

const KIND = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' }, BIG = 3.6e6;
/** @param f {{path:string} | {name:string, bytes:ArrayBuffer}} */
export function takeIn(f, dir) {
  try {
    let p = typeof f?.path === 'string' && path.isAbsolute(f.path) ? f.path : null; if (!p && f?.bytes && dir) { const b = Buffer.from(f.bytes); if (!b.length || b.length > 3e7) return null; fs.mkdirSync(dir, { recursive: true }); p = path.join(dir, `${Date.now()}-${String(f.name || 'pasted.png').replace(/[^\w.-]+/g, '-').slice(-60)}`); fs.writeFileSync(p, b, { mode: 0o600 }); }
    const s = p && fs.statSync(p); if (!s || !(s.isFile() || s.isDirectory())) return null; const image = KIND[path.extname(p).toLowerCase()] && s.isFile() ? nativeImage.createFromPath(p) : null; return { path: p, name: p === f.path ? path.basename(p) : String(f.name || 'Pasted picture').slice(0, 80), thumb: image && !image.isEmpty() ? image.resize({ height: 72 }).toDataURL() : null };
  } catch { return null; }
}
/** Pasted pictures are kept for a week, then cleared. */
export function tidyUp(dir) { try { for (const n of fs.readdirSync(dir)) { const p = path.join(dir, n); if (/^\d{13}-/.test(n) && Date.now() - fs.statSync(p).mtimeMs > 7 * 864e5) fs.unlinkSync(p); } } catch { /* nothing kept yet */ } }
const mention = (p) => (/\s/.test(p) ? `@"${p}"` : `@${p}`);
/** Pictures go along as pictures. Everything else is mentioned by its path, the way Claude Code does it. */
export function message(text, files = []) {
  const blocks = [], names = []; for (const f of files.slice(0, 20)) { const p = String(f), type = KIND[path.extname(p).toLowerCase()]; try { if (type && fs.statSync(p).size < BIG) { blocks.push({ type: 'image', source: { type: 'base64', media_type: type, data: fs.readFileSync(p).toString('base64') } }); continue; } } catch { continue; } names.push(mention(p)); }
  const words = [text.trim(), ...names].filter(Boolean).join('\n'); return blocks.length ? [...blocks, { type: 'text', text: words || 'Take a look at this.' }] : words;
}
