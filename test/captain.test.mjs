import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Captain, explain } from '../src/main/captain.js'; import { listCommands } from '../src/core/commands.js';
/** Stands in for the SDK: answers each message, asking first when the text says so. */
function fake(seen) {
  return async () => ({ prompt, options }) => {
    seen.options = options; let ended; const end = new Promise((r) => { ended = r; });
    const run = (async function* () {
      for await (const m of prompt) { seen.got = [...(seen.got || []), m.message.content]; const t = m.message.content;
        if (t === '/compact') { yield { type: 'system', subtype: 'status', status: 'compacting' }; if (seen.short) { yield { type: 'result', result: 'Not enough messages to compact.', num_turns: 0 }; continue; } yield { type: 'system', subtype: 'compact_boundary' }; yield { type: 'result', result: '', num_turns: 0 }; continue; }
        if (t === 'risky') seen.answer = await options.canUseTool('Bash', { command: 'rm x' }, { signal: new AbortController().signal, suggestions: [{ type: 'addRules', destination: 'userSettings' }] }); if (t === 'boom') throw new Error('broke'); yield { type: 'result', result: 'ok', num_turns: 1 }; }
    })(); run.supportedCommands = async () => [{ name: 'compact', description: 'd', builtin: true }]; run.close = () => ended(); run.interrupt = async () => {}; run.setPermissionMode = async (m) => { (seen.modes ||= []).push(m); if (seen.refuse) throw new Error('no'); return { mode: m }; }; void end; return run;
  };
}
const until = async (f) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 5)); } assert.fail('never happened'); };
const lab = (o = {}) => { const seen = { states: [] }; Object.assign(seen, o); const c = new Captain({ query: fake(seen), bin: '/x/claude', tell: (s) => seen.states.push(s), rest: o.rest ?? 5e3, auto: () => !!seen.auto }); return { seen, c }; };

test('a closed chat is picked up where it left off, in its own folder, with approvals on', async () => {
  const { seen, c } = lab(); const id = await c.send({ resume: 'S1', cwd: '/proj', content: 'hi' }); assert.equal(id, 'S1'); await until(() => c.state('S1').state === 'idle'); assert.equal(seen.options.resume, 'S1'); assert.equal(seen.options.cwd, '/proj'); assert.equal(seen.options.permissionMode, 'default'); assert.ok(!Object.keys(seen.options.env).some((k) => /^CLAUDE/.test(k)));
  await c.send({ resume: 'S1', cwd: '/proj', content: 'again' }); await until(() => seen.got.length === 2); assert.equal(c.runs.size, 1); c.closeAll(); await until(() => !c.has('S1'));
});
test('a new chat gets its own id', async () => { const { seen, c } = lab(); const id = await c.send({ cwd: '/p', content: 'hi' }); assert.match(id, /^[0-9a-f-]{36}$/); assert.equal(seen.options.sessionId, id); assert.equal(seen.options.resume, undefined); c.closeAll(); });
test('nothing risky runs until the person answers, and “always” only lasts for this chat', async () => {
  const { seen, c } = lab(); await c.send({ resume: 'S', cwd: '/', content: 'risky' }); await until(() => c.state('S').ask); const { ask } = c.state('S'); assert.equal(ask.detail, 'rm x'); assert.equal(seen.answer, undefined); assert.equal(c.answer('S', 'wrong', 'yes'), false); assert.ok(c.answer('S', ask.key, 'always')); await until(() => seen.answer); assert.equal(seen.answer.behavior, 'allow'); assert.equal(seen.answer.updatedPermissions[0].destination, 'session');
  await until(() => c.state('S').state === 'idle'); seen.answer = null; await c.send({ resume: 'S', cwd: '/', content: 'risky' }); await until(() => c.state('S').ask); c.answer('S', c.state('S').ask.key, undefined); await until(() => seen.answer); assert.equal(seen.answer.behavior, 'deny'); c.closeAll();
});
test('compacting reports when it starts, when it is done, and when there was nothing to do', async () => {
  const { seen, c } = lab(); await c.compact({ resume: 'S', cwd: '/' }); await until(() => c.state('S').state === 'idle'); assert.ok(seen.states.some((s) => s.state === 'compacting')); assert.ok(seen.states.some((s) => s.compacted)); assert.ok(!seen.states.some((s) => s.nothing)); c.closeAll();
  const b = lab({ short: true }); await b.c.compact({ resume: 'S', cwd: '/' }); await until(() => b.c.state('S').state === 'idle'); assert.ok(b.seen.states.some((s) => s.nothing)); b.c.closeAll();
});
test('it lets go of a quiet chat, and says so when something breaks', async () => { const { c } = lab({ rest: 30 }); await c.send({ resume: 'S', cwd: '/', content: 'hi' }); await until(() => !c.has('S')); const b = lab(); await b.c.send({ resume: 'S', cwd: '/', content: 'boom' }); await until(() => b.seen.states.at(-1).state === 'off'); assert.equal(b.seen.states.at(-1).error, 'broke'); await assert.rejects(new Captain({ query: null, bin: null, tell() {} }).send({ content: 'x' }), /isn’t installed/); });
test('requests are explained in plain words, and long ones say they were shortened', () => { assert.equal(explain('Bash', { command: 'ls' }).what, 'The captain wants to run a command'); assert.match(explain('Write', { file_path: '/a', content: 'x'.repeat(9000) }).detail, /more characters$/); });
test('the slash menu has built-in commands, the project’s own, and skills', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'office-')), proj = path.join(home, 'proj'); const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
  put(path.join(proj, '.claude/commands/ship/it.md'), '---\ndescription: Ship it\n---\n'); put(path.join(proj, '.claude/skills/bake/SKILL.md'), '---\nname: bake\ndescription: Bake bread\n---\n'); put(path.join(home, '.claude/skills/paint/SKILL.md'), '---\nname: paint\ndescription: Paint\n---\n');
  const c = Object.fromEntries(listCommands(home, proj).map((x) => [x.name, x])); assert.equal(c['ship:it'].about, 'Ship it'); assert.equal(c.bake.from, 'skill'); assert.ok(c.paint && c.compact.from === 'claude');
});
test('the bell’s question goes to a small separate Claude with no tools that saves nothing', async () => { let got; const c = new Captain({ query: async () => (o) => { got = o; return (async function* () { yield { type: 'result', result: ' Two minutes. ' }; })(); }, bin: '/x/claude', tell() {} }); assert.equal(await c.quick('role', 'notes', '/tmp'), 'Two minutes.'); assert.deepEqual([got.options.tools, got.options.persistSession, got.options.resume, got.options.settingSources], [[], false, undefined, []]); assert.equal(c.runs.size, 0); });

test('a message written while it works goes to the same chat, and a new turn it starts by itself counts as working', async () => {
  const states = []; let next; const query = async () => ({ prompt }) => (async function* () { const it = prompt[Symbol.asyncIterator](); await it.next(); yield { type: 'assistant' }; const second = await it.next(); next = second.value.message.content; yield { type: 'result', result: 'one', num_turns: 1 }; yield { type: 'assistant' }; await new Promise((r) => setTimeout(r, 60)); yield { type: 'result', result: 'two', num_turns: 1 }; await it.next(); })();
  const c = new Captain({ query, bin: '/x', rest: 25, tell: (s) => states.push(s.state) }); await c.send({ resume: 'S', cwd: '/', content: 'first' }); await c.send({ resume: 'S', cwd: '/', content: 'second' }); assert.equal(c.runs.size, 1); await until(() => states.filter((s) => s === 'idle').length === 2); assert.equal(next, 'second'); assert.ok(states.lastIndexOf('busy') > states.indexOf('idle'), 'it said it was working again'); await until(() => !c.has('S'));
});
test('auto mode is used only when chosen, running chats follow the switch, and one that can’t go back to asking is stopped', async () => {
  const { seen, c } = lab({ auto: true }); await c.send({ resume: 'S', cwd: '/', content: 'hi' }); assert.equal(seen.options.permissionMode, 'auto'); await until(() => c.state('S').state === 'idle'); seen.auto = false; await c.retune(); assert.deepEqual(seen.modes, ['default']); await c.send({ resume: 'S', cwd: '/', content: 'again' }); assert.equal(seen.modes.length, 1);
  seen.auto = true; await c.retune(); seen.auto = false; seen.refuse = true; await assert.rejects(c.send({ resume: 'S', cwd: '/', content: 'more' }), /asking first/); assert.ok(!seen.got.includes('more')); c.closeAll();
  const b = lab({ refuse: true }); await b.c.send({ resume: 'T', cwd: '/', content: 'hi' }); b.seen.auto = true; await b.c.retune(); assert.ok(b.seen.states.some((s) => /still asks/.test(s.error || ''))); assert.ok(b.c.has('T')); b.c.closeAll();
});
