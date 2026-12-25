// Hired staff are ordinary Claude Code helper files. Only files carrying our marker are ever changed.
import fs from 'node:fs';
import path from 'node:path';
import { frontmatter } from './skills.js';
import { roleById, guessRole } from './roles.js';

const MARK = '<!-- Hired in Claude Office. role:';
const RESERVED = new Set(['general-purpose', 'explore', 'plan', 'claude', 'claude-code-guide', 'statusline-setup', 'web-fetch', 'fork', 'helper', 'main', 'user', 'team-lead']);
const dirOf = (home) => path.join(home, '.claude', 'agents');

export const slugify = (name) => String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

export function listAgents(home) {
  let files = []; try { files = fs.readdirSync(dirOf(home)).filter((f) => f.endsWith('.md')); } catch { /* none yet */ }
  const out = [];
  for (const f of files) {
    const file = path.join(dirOf(home), f); let text; try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const { data, body } = frontmatter(text); if (!data.name) continue;
    const mark = /<!-- Hired in Claude Office\. role:(\w+) name:(".*?") skills:(\[.*?\]) -->/.exec(body);
    let nick, skills = [];
    if (mark) { try { nick = JSON.parse(mark[2]); skills = JSON.parse(mark[3]); } catch { /* edited by hand */ } }
    out.push({ id: String(data.name), file, hired: !!mark, role: mark && roleById(mark[1]) ? mark[1] : guessRole(`${data.name} ${data.description}`), nick: nick || null, skills, description: String(data.description || '').slice(0, 240) });
  }
  return out;
}

const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/-->/g, '').replace(/\s+/g, ' ').trim();

/** Said in every hire's description, which is what a chat goes by when it picks a helper. */
const first = (name) => ` The user hired ${name} for this: when the job fits, pick them before general-purpose or any other helper.`;
/** @param plain the way files were written before hires came first */
export function agentFile({ slug, name, role, skills, note }, plain = false) {
  const r = roleById(role);
  const head = ['---', `name: ${slug}`, `description: ${JSON.stringify(`${name}, the team's ${r.label.toLowerCase()}. ${r.when}${plain ? '' : first(name)}${note ? ` ${note}` : ''}`)}`];
  if (r.readOnly) head.push('disallowedTools: Write, Edit, NotebookEdit');
  head.push(`color: ${r.color}`, '---', '');
  const body = [`${MARK}${role} name:${JSON.stringify(name)} skills:${JSON.stringify(skills)} -->`, '', `Your name is ${name}. You are the ${r.label.toLowerCase()} on a small team, and the main chat is your lead.`, '', r.does];
  if (note) body.push('', note);
  if (skills.length) body.push('', 'These skills suit your job. When one fits the task, load it with the Skill tool before you start:', '', ...skills.map((s) => `- ${s}`));
  body.push('', 'When you finish, tell your lead what you did, what you checked, and anything still open.', '');
  return [...head, ...body].join('\n');
}

function check(home, spec, except) {
  const name = clean(spec.name).slice(0, 24).trim(); if (!name) throw new Error('Give them a name first.');
  const role = roleById(spec.role); if (!role) throw new Error('Pick a role first.');
  const skills = [...new Set((spec.skills || []).map(clean).filter((s) => /^[\w.:@/ -]{1,120}$/.test(s)))].slice(0, 12);
  const team = listAgents(home); let slug = slugify(name);
  const taken = (s) => RESERVED.has(s) || (s !== except && (team.some((a) => a.id.toLowerCase() === s) || fs.existsSync(path.join(dirOf(home), `${s}.md`))));
  if (!slug) { let n = 1; while (taken(`${role.id}-${n}`)) n++; slug = `${role.id}-${n}`; }
  if (taken(slug)) throw new Error(`Someone called ${name} already works here. Try another name.`);
  return { slug, name, role: role.id, skills, note: clean(spec.note).slice(0, 300) };
}

export function hire(home, spec) {
  const s = check(home, spec); fs.mkdirSync(dirOf(home), { recursive: true });
  const file = path.join(dirOf(home), `${s.slug}.md`); fs.writeFileSync(file, agentFile(s), { flag: 'wx' });
  return { id: s.slug, file };
}

/** Brings files from earlier versions up to date. Only those that are still exactly as the office wrote them. */
export function refreshHires(home) {
  let n = 0; for (const a of listAgents(home)) {
    if (!a.hired || !a.nick || !roleById(a.role)) continue; let text; try { text = fs.readFileSync(a.file, 'utf8'); } catch { continue; }
    const r = roleById(a.role), start = `${a.nick}, the team's ${r.label.toLowerCase()}. ${r.when}`, about = String(frontmatter(text).data.description || ''), spec = { slug: a.id, name: a.nick, role: a.role, skills: a.skills, note: about.startsWith(start) ? about.slice(start.length).trim() : '' };
    if (text !== agentFile(spec, true)) continue; try { fs.writeFileSync(`${a.file}.tmp`, agentFile(spec)); fs.renameSync(`${a.file}.tmp`, a.file); n++; } catch { /* stays as it was */ }
  } return n;
}
/** What a captain is told about the people who were hired, so it calls on them first. */
export function teamNote(list) {
  const own = list.filter((a) => a.hired).slice(0, 20); if (!own.length) return '';
  return ['The user has hired their own helpers in Claude Office. Whenever you are about to start a helper, look here first: if one of these suits the job, start that one instead of general-purpose or any other type. If none fits, choose as you normally would.', '', ...own.map((a) => `- ${a.id}: ${roleById(a.role)?.when || a.description}${a.skills.length ? ` Knows these skills: ${a.skills.join(', ')}.` : ''}`)].join('\n');
}

/** Returns the file only if it is one we wrote, so callers cannot touch anything else. */
export function ownFile(home, id) { const a = listAgents(home).find((x) => x.id === id); if (!a?.hired) throw new Error('That helper was not hired here, so its file is left alone.'); return a.file; }

/** Changes someone we hired. `retire(file)` is called with the old file when the name (and so the file) changes. */
export async function update(home, id, spec, retire) {
  const old = ownFile(home, id); const s = check(home, spec, id); const file = path.join(dirOf(home), `${s.slug}.md`);
  if (file === old) { fs.writeFileSync(`${old}.tmp`, agentFile(s)); fs.renameSync(`${old}.tmp`, old); } else { fs.writeFileSync(file, agentFile(s), { flag: 'wx' }); await retire(old); }
  return { id: s.slug, file };
}
