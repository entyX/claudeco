// The chats a project has had lately, newest first, so an earlier captain can be called back in.
import fs from 'node:fs'; import path from 'node:path';
import { clip } from './describe.js'; import { redact } from './redact.js'; import { cleanPrompt } from './transcript.js';

const BIT = 96 * 1024;
/** The start and the end of a log. Titles are written again and again, so one of them has it. */
function ends(file, size) { const fd = fs.openSync(file, 'r'); try { const read = (at, n) => { const b = Buffer.alloc(n); return b.toString('utf8', 0, fs.readSync(fd, b, 0, n, at)); }; return size <= BIT * 2 ? [read(0, size)] : [read(size - BIT, BIT), read(0, BIT)]; } finally { fs.closeSync(fd); } }
function titleOf(file, size) {
  let asked = ''; for (const text of ends(file, size)) {
    let title = ''; for (const line of text.split('\n')) { if (!/"type":"(ai-title|last-prompt)"/.test(line)) continue; try { const d = JSON.parse(line); if (d.type === 'ai-title' && d.aiTitle) title = d.aiTitle; else if (d.type === 'last-prompt' && d.lastPrompt) asked ||= cleanPrompt(d.lastPrompt); } catch { /* cut in half */ } } if (title) return clip(redact(title), 80);
  } return clip(redact(asked), 80);
}
/** @param root the .claude folder @returns {{id:string, title:string, at:number}[]} */
export function recentChats(root, project, max = 8) {
  if (!/^[\w.-]+$/.test(project) || /^\.+$/.test(project)) return []; const dir = path.join(root, 'projects', project); let files = []; try { files = fs.readdirSync(dir).filter((f) => /^[\w-]+\.jsonl$/.test(f)); } catch { return []; }
  const out = []; for (const x of files.map((f) => { const s = fs.statSync(path.join(dir, f), { throwIfNoEntry: false }); return { f, at: s?.mtimeMs || 0, size: s?.size || 0 }; }).sort((a, b) => b.at - a.at).slice(0, max * 3)) { if (out.length >= max) break; try { const title = titleOf(path.join(dir, x.f), x.size); if (title) out.push({ id: x.f.slice(0, -6), title, at: x.at }); } catch { /* gone again */ } } return out;
}
