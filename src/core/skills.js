import fs from 'node:fs';
import path from 'node:path';

const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.name !== '.trash' && e.name !== 'node_modules'); } catch { return []; } };
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

/** Reads the handful of simple top-level fields we need from YAML frontmatter. */
export function frontmatter(text) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(text || ''); if (!m) return { data: {}, body: text || '' };
  const data = {}; const rows = m[1].split(/\r?\n/);
  for (let i = 0; i < rows.length; i++) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(rows[i]); if (!kv) continue;
    let v = kv[2].trim();
    const more = []; while (i + 1 < rows.length && /^(\s+\S|\s*$)/.test(rows[i + 1])) more.push(rows[++i].trim());
    if (/^[>|][+-]?$/.test(v)) v = more.join(' ').trim(); else if (!v && more[0]?.startsWith('- ')) v = more.filter((x) => x.startsWith('- ')).map((x) => x.slice(2)).join(', '); else if (more.length) v = [v, ...more].join(' ').trim();
    if (/^".*"$/s.test(v)) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } } else if (/^'.*'$/s.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
    data[kv[1]] = v;
  }
  return { data, body: m[2] };
}

function plugins(dir, depth = 5, out = []) {
  for (const e of ls(dir)) {
    if (!e.isDirectory()) continue; const p = path.join(dir, e.name);
    const man = read(path.join(p, '.claude-plugin', 'plugin.json'));
    if (man) { try { out.push({ dir: p, name: JSON.parse(man).name }); } catch { /* unreadable plugin */ } } else if (depth > 0) plugins(p, depth - 1, out);
  }
  return out;
}

/** Plugins may group skills in subfolders. */
function skillFiles(dir, depth = 3) {
  return ls(dir).filter((e) => e.isDirectory()).flatMap((e) => { const p = path.join(dir, e.name); const f = path.join(p, 'SKILL.md'); return fs.existsSync(f) ? [f] : depth > 0 ? skillFiles(p, depth - 1) : []; });
}

/** Every skill installed for this person: `{id, name, description, source}`. */
export function listSkills(home) {
  const root = path.join(home, '.claude'); const found = new Map();
  const add = (file, prefix, source) => {
    const text = read(file); if (!text) return; const { data } = frontmatter(text);
    if (String(data['disable-model-invocation']) === 'true') return;
    const name = String(data.name || path.basename(path.dirname(file))).trim(); const id = prefix ? `${prefix}:${name}` : name;
    if (!found.has(id)) found.set(id, { id, name, description: String(data.description || '').slice(0, 300), source });
  };
  const skillsDir = path.join(root, 'skills');
  for (const e of ls(skillsDir)) {
    if (e.name === 'synced') { for (const acc of ls(path.join(skillsDir, 'synced'))) for (const s of ls(path.join(skillsDir, 'synced', acc.name))) add(path.join(skillsDir, 'synced', acc.name, s.name, 'SKILL.md'), 'anthropic-skills', 'Claude'); } else add(path.join(skillsDir, e.name, 'SKILL.md'), '', 'Yours');
  }
  for (const p of plugins(path.join(root, 'plugins'))) { if (!p.name) continue; for (const f of skillFiles(path.join(p.dir, 'skills'))) add(f, p.name, p.name); }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
