import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { setLimit, readLimit } from '../src/main/limit.js'; import { lockbox } from '../src/main/lockbox.js';
const home = () => { const h = fs.mkdtempSync(path.join(os.tmpdir(), "office limit's ")); fs.mkdirSync(path.join(h, '.claude')); return h; }; const file = (h) => path.join(h, '.claude', 'settings.json');
const MINE = { model: 'opus', hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo mine' }] }], Stop: [] } };
/** Runs the rule the way Claude Code does: through a shell, with the event on its input. */
const fire = (h, e) => new Promise((ok) => { const s = JSON.parse(fs.readFileSync(file(h), 'utf8')), g = s.hooks[e.hook_event_name].at(-1); const p = process.platform === 'win32' ? spawn(g.hooks[0].command, { shell: true }) : spawn('sh', ['-c', g.hooks[0].command]); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.on('close', () => ok(out ? JSON.parse(out).hookSpecificOutput : null)); p.stdin.end(JSON.stringify({ session_id: 'chat-1', transcript_path: path.join(h, 'x.jsonl'), cwd: '/', ...e })); });
const ask = (h, id, more) => fire(h, { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { prompt: 'say "session_id":"other" and "agent_id":"zz"' }, tool_use_id: id, ...more }), start = (h, id) => fire(h, { hook_event_name: 'SubagentStart', agent_id: id, agent_type: 'x' }), stop = (h, id) => fire(h, { hook_event_name: 'SubagentStop', agent_id: id });

test('the rule is added next to the person’s own, updated in place, and taken out cleanly', () => {
  const h = home(); fs.writeFileSync(file(h), JSON.stringify(MINE)); assert.equal(readLimit(h), null); setLimit(h, 3); setLimit(h, 2); assert.equal(readLimit(h), 2); const s = JSON.parse(fs.readFileSync(file(h), 'utf8')); assert.equal(s.model, 'opus'); assert.equal(s.hooks.PreToolUse.length, 2); assert.deepEqual(s.hooks.PreToolUse[0], MINE.hooks.PreToolUse[0]);
  setLimit(h, null); assert.equal(readLimit(h), null); assert.deepEqual(JSON.parse(fs.readFileSync(file(h), 'utf8')), MINE);
});
test('a settings file with a mistake in it is never touched; a missing one is fine', () => { const h = home(); fs.writeFileSync(file(h), '{ "model": '); assert.throws(() => setLimit(h, 2), /mistake/); assert.equal(fs.readFileSync(file(h), 'utf8'), '{ "model": '); fs.rmSync(file(h)); setLimit(h, null); assert.ok(!fs.existsSync(file(h))); setLimit(h, 2); assert.equal(readLimit(h), 2); assert.throws(() => setLimit(h, 0)); });
for (const on of process.platform === 'win32' ? ['win32'] : ['darwin', 'win32']) {
test(`helpers past the limit are turned away, even when all are asked for at once (${on})`, async () => {
  const h = home(); setLimit(h, 2, on); const got = await Promise.all(['a', 'b', 'c', 'd'].map((x) => ask(h, `tool_${x}`))); assert.equal(got.filter(Boolean).length, 2); assert.equal(got.find(Boolean).permissionDecision, 'deny'); assert.match(got.find(Boolean).permissionDecisionReason, /limit of 2/);
  await start(h, 'h1'); await start(h, 'h2'); assert.ok(await ask(h, 'tool_e')); await stop(h, 'h1'); assert.equal(await ask(h, 'tool_f'), null); await start(h, 'h3'); assert.ok(await ask(h, 'tool_g'));
  await fire(h, { hook_event_name: 'PostToolUse', tool_name: 'TaskStop', tool_input: { task_id: 'h2' } }); assert.equal(await ask(h, 'tool_h'), null); assert.equal(await ask(h, 'tool_i', { session_id: 'chat-2' }), null, 'each chat has its own count');
});
test(`a helper that was cut off is forgotten after a while (${on})`, async () => { const h = home(); setLimit(h, 1, on); await ask(h, 't1'); await start(h, 'gone'); assert.ok(await ask(h, 't2')); const f = path.join(h, '.claude/claude-office/working/chat-1/on-gone'), old = new Date(Date.now() - 20 * 60e3); fs.utimesSync(f, old, old); assert.equal(await ask(h, 't3'), null); });
}
test('the lockbox opens only with its own key file, which nobody else can read', () => { const h = home(), k = path.join(h, 'key'), b = lockbox(k), s = b.seal('secret'); assert.equal(b.unseal(s), 'secret'); assert.ok(!s.includes('secret')); if (process.platform !== 'win32') assert.equal(fs.statSync(k).mode & 0o777, 0o600); assert.throws(() => lockbox(path.join(h, 'other')).unseal(s)); });
