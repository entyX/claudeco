// What can be typed after a slash: Claude Code's own commands, the person's skills, and commands kept in their folders.
import fs from 'node:fs'; import path from 'node:path';
import { frontmatter, listSkills } from './skills.js';

const OWN = [['compact', 'Make room by summarising the chat so far'], ['context', 'See what is filling up this chat'], ['usage', 'See how much of your limits you have used'], ['init', 'Write a CLAUDE.md that explains this project'], ['code-review', 'Look for bugs in the current changes'], ['security-review', 'Look for security problems in the current changes'], ['clear', 'Start over with an empty chat'], ['recap', 'Get a short summary of this chat']];
const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
function files(dir, pre = '', depth = 3) { return ls(dir).flatMap((e) => (e.isDirectory() ? (depth ? files(path.join(dir, e.name), `${pre}${e.name}:`, depth - 1) : []) : e.name.endsWith('.md') ? [[pre + e.name.slice(0, -3), path.join(dir, e.name)]] : [])); }
const about = (f) => { try { const { data, body } = frontmatter(fs.readFileSync(f, 'utf8').slice(0, 6000)); return String(data.description || body.trim().split('\n')[0] || '').slice(0, 160); } catch { return ''; } };

/** @returns {{name:string, about:string, from:'claude'|'skill'|'yours'}[]} */
export function listCommands(home, project) {
  const out = new Map(); const add = (name, text, from) => { if (/^[\w:.-]+$/.test(name) && !out.has(name)) out.set(name, { name, about: text, from }); };
  for (const [n, t] of OWN) add(n, t, 'claude');
  for (const root of [project, home].filter(Boolean)) { for (const [n, f] of files(path.join(root, '.claude', 'commands'))) add(n, about(f), 'yours'); if (root !== home) for (const e of ls(path.join(root, '.claude', 'skills'))) { const f = path.join(root, '.claude', 'skills', e.name, 'SKILL.md'); if (fs.existsSync(f)) add(e.name, about(f), 'skill'); } }
  for (const s of listSkills(home)) add(s.id, s.description.slice(0, 160), 'skill'); return [...out.values()];
}
