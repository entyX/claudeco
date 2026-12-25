import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { agentFile, hire, listAgents, refreshHires, slugify, teamNote, update, ownFile } from '../src/core/staff.js';
import { frontmatter, listSkills } from '../src/core/skills.js';
import { ROLES, suggestSkills, givenRole, pretty } from '../src/core/roles.js';
import { recentChats } from '../src/core/chats.js';
import { Store } from '../src/core/store.js';

const home = () => fs.mkdtempSync(path.join(os.tmpdir(), 'office-home-'));
const put = (h, rel, text) => { const f = path.join(h, '.claude', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };

test('hiring writes a valid helper file and lists them', () => {
  const h = home(); const { id, file } = hire(h, { name: 'Mika', role: 'critic', skills: ['zsl:code-review'], note: 'Be: "strict" #1' });
  assert.equal(id, 'mika'); const { data, body } = frontmatter(fs.readFileSync(file, 'utf8'));
  assert.equal(data.name, 'mika'); assert.match(data.description, /^Mika, the team's critic\. .*"strict" #1$/); assert.equal(data.disallowedTools, 'Write, Edit, NotebookEdit'); assert.match(body, /- zsl:code-review/);
  assert.deepEqual(listAgents(h).map((a) => [a.id, a.nick, a.role, a.hired, a.skills]), [['mika', 'Mika', 'critic', true, ['zsl:code-review']]]);
});
test('taken, reserved, empty and hostile names are handled', () => {
  const h = home(); const mine = put(h, 'agents/modeler.md', '---\nname: 3d-modeler\ndescription: x\n---\nhi'); hire(h, { name: 'Mika', role: 'critic' });
  for (const name of ['mika', 'MIKA!', 'Plan', '3D Modeler', 'Modeler', '', '  ']) assert.throws(() => hire(h, { name, role: 'builder' }), undefined, name);
  assert.throws(() => hire(h, { name: 'Ok', role: 'boss' }));
  const a = hire(h, { name: '../../evil', role: 'builder' }); assert.equal(path.dirname(a.file), path.join(h, '.claude', 'agents'));
  assert.equal(hire(h, { name: '猫', role: 'builder' }).id, 'builder-1');
  const c = hire(h, { name: 'x --> \n---\ny', role: 'builder' }); assert.ok(listAgents(h).find((x) => x.id === c.id));
  assert.equal(fs.readFileSync(mine, 'utf8').endsWith('hi'), true); assert.equal(slugify('Zoë Q.'), 'zoe-q');
});
test('only our own hires can be changed', async () => {
  const h = home(); put(h, 'agents/modeler.md', '---\nname: 3d-modeler\ndescription: Creates 3D models\n---\nhi'); hire(h, { name: 'Mika', role: 'critic' });
  assert.throws(() => ownFile(h, '3d-modeler')); assert.throws(() => ownFile(h, 'nobody')); await assert.rejects(update(h, '3d-modeler', { name: 'a', role: 'builder' }));
  const gone = []; assert.equal((await update(h, 'mika', { name: 'Mika', role: 'tester' }, (f) => gone.push(f))).id, 'mika'); assert.equal(gone.length, 0);
  assert.equal((await update(h, 'mika', { name: 'Bo', role: 'tester' }, (f) => { gone.push(f); fs.unlinkSync(f); })).id, 'bo'); assert.equal(gone.length, 1);
  assert.deepEqual(listAgents(h).map((a) => [a.id, a.role]).sort(), [['3d-modeler', 'artist'], ['bo', 'tester']]);
});
test('skills come from every place, without trash or duplicates', () => {
  const h = home(); const s = (n, x = '') => `---\nname: ${n}\ndescription: >\n  Does\n  things\n${x}---\n`;
  put(h, 'skills/blender/SKILL.md', s('blender')); put(h, 'skills/.trash/old/SKILL.md', s('old')); put(h, 'skills/synced/acc/docx/SKILL.md', s('docx')); put(h, 'skills/hid/SKILL.md', s('hid', 'disable-model-invocation: true\n'));
  for (const v of ['p1', 'p1~g2']) { put(h, `plugins/synced/acc/${v}/.claude-plugin/plugin.json`, '{"name":"zsl"}'); put(h, `plugins/synced/acc/${v}/skills/engineering/tdd/SKILL.md`, s('tdd')); }
  const got = listSkills(h); assert.deepEqual(got.map((x) => x.id), ['blender', 'anthropic-skills:docx', 'zsl:tdd']); assert.equal(got[0].description, 'Does things');
  assert.deepEqual(suggestSkills('tester', got), ['zsl:tdd']); assert.deepEqual(suggestSkills('artist', got), ['blender']); for (const r of ROLES) assert.deepEqual(suggestSkills(r.id, []), []);
});
test('settings survive restarts and a broken file', () => {
  const f = path.join(home(), 'a', 'office.json'); let s = new Store(f); s.set('names', 'room:x', 'Bean'); s.set('names', '__proto__', { bad: 1 }); assert.equal(new Store(f).data.names['room:x'], 'Bean');
  fs.writeFileSync(f, '{oops'); s = new Store(f); assert.deepEqual(s.data.names, {}); assert.ok(fs.existsSync(`${f}.broken`));
});
test('helpers are named after a role only when they were given one', () => {
  const n = (type, title) => givenRole(type, title)?.name ?? null;
  assert.equal(n('general-purpose', 'Find a cake photo gallery'), null); assert.equal(n(undefined, undefined), null); assert.equal(n('general-purpose', 'Critic: buildings and trees diff'), 'Critic'); assert.equal(n('general-purpose', 'Builder B: signs'), 'Builder'); assert.equal(n('general-purpose', 'Builder for the site'), null);
  assert.equal(n('web-fetch', 'Read docs'), 'Researcher'); assert.equal(n('3d-modeler', 'x'), '3D modeler'); assert.equal(pretty('3d-3d-analyst'), '3D analyst'); assert.equal(n('zsl:code-reviewer'), 'Code reviewer');
});
test('kings hear about the people you hired, and older files learn to ask for them first', () => {
  const h = home(), spec = { name: 'Mika', role: 'critic', skills: ['zsl:code-review'] }, { file } = hire(h, spec); assert.match(frontmatter(fs.readFileSync(file, 'utf8')).data.description, /pick them before/); assert.equal(refreshHires(h), 0);
  const old = agentFile({ slug: 'mika', ...spec }, true); fs.writeFileSync(file, old); assert.equal(refreshHires(h), 1); assert.match(fs.readFileSync(file, 'utf8'), /pick them before/); const mine = `${old}\nMy own words.\n`; fs.writeFileSync(file, mine); assert.equal(refreshHires(h), 0); assert.equal(fs.readFileSync(file, 'utf8'), mine);
  put(h, 'agents/other.md', '---\nname: other\ndescription: Not hired here\n---\nHi\n'); const note = teamNote(listAgents(h)); assert.match(note, /- mika: .*zsl:code-review/); assert.doesNotMatch(note, /other:/); assert.equal(teamNote([]), '');
});
test('earlier chats are listed newest first, by title, without empty ones or names that lead elsewhere', () => {
  const h = home(), root = path.join(h, '.claude'), add = (id, at, ...l) => { const f = put(h, `projects/p1/${id}.jsonl`, l.map((x) => JSON.stringify(x)).join('\n')); fs.utimesSync(f, at, at); };
  add('a', 100, { type: 'ai-title', aiTitle: 'First title' }, { type: 'ai-title', aiTitle: 'Bake a cake' }); add('b', 200, { type: 'last-prompt', lastPrompt: 'Paint the shed' }); add('c', 300, { type: 'user' }); assert.deepEqual(recentChats(root, 'p1').map((c) => [c.id, c.title]), [['b', 'Paint the shed'], ['a', 'Bake a cake']]); assert.deepEqual([recentChats(root, '..'), recentChats(root, 'a/b'), recentChats(root, 'none')], [[], [], []]);
});
