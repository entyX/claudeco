import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Tailer } from '../src/core/tailer.js';
import { Watcher } from '../src/core/watcher.js';
import { createWorld, applyEvent, maybeNeedsOk } from '../src/core/world.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'office-'));
const line = (o) => JSON.stringify({ cwd: '/Users/me/My App+', timestamp: new Date().toISOString(), ...o }) + '\n';
const user = (text) => line({ type: 'user', message: { content: text } });
const use = (name, input, id = 'u1') => line({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
const say = (text) => line({ type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text }] } });

test('tailer holds a half-written line and keeps split characters intact', () => {
  const f = path.join(tmp(), 'a'); const t = new Tailer(f);
  assert.deepEqual(t.read(), []);
  const bytes = Buffer.from('one\nca🐈t\n'); fs.writeFileSync(f, bytes.subarray(0, 8)); // cuts the cat in half
  assert.deepEqual(t.read(), ['one']); assert.deepEqual(t.read(), []);
  fs.appendFileSync(f, bytes.subarray(8)); assert.deepEqual(t.read(), ['ca🐈t']);
  fs.writeFileSync(f, 'new\n'); assert.deepEqual(t.read(), ['new']);
});
test('tailer starts near the end of a big file and drops the cut line', () => {
  const f = path.join(tmp(), 'a'); fs.writeFileSync(f, 'aaaaaaaaaa\nbbbb\ncccc\n');
  assert.deepEqual(new Tailer(f, { tailBytes: 12 }).read(), ['bbbb', 'cccc']);
});

function office() {
  const root = tmp(); const p = path.join(root, 'projects', '-Users-me-My-App-'); const sub = path.join(p, 'S1', 'subagents');
  fs.mkdirSync(sub, { recursive: true }); fs.mkdirSync(path.join(root, 'sessions'));
  const chat = path.join(p, 'S1.jsonl'); fs.writeFileSync(chat, user('build a shop'));
  const alive = new Set([7]); let clock = Date.now();
  const session = (status) => fs.writeFileSync(path.join(root, 'sessions', '7.json'), JSON.stringify({ pid: 7, sessionId: 'S1', status, name: 'Shop', cwd: '/Users/me/My App+' }));
  session('busy');
  const w = new Watcher({ root, isAlive: (pid) => alive.has(pid), now: () => clock });
  return { root, sub, chat, alive, w, session, tick: (ms) => { clock += ms; } };
}
test('a room and its leader appear, named after the real folder', () => {
  const o = office(); o.w.poll(); const s = o.w.snapshot();
  assert.equal(Object.values(s.rooms)[0].name, 'My App+');
  assert.deepEqual([s.agents.S1.kind, s.agents.S1.status, s.agents.S1.task], ['leader', 'busy', 'build a shop']);
});
test('a closed chat is asleep even if its last record looks busy', () => {
  const o = office(); fs.appendFileSync(o.chat, use('Bash', { command: 'sleep 99' })); o.w.poll();
  assert.equal(o.w.world.agents.S1.status, 'busy');
  o.alive.clear(); o.tick(60e3); o.w.poll();
  assert.equal(o.w.world.agents.S1.status, 'asleep'); assert.equal(o.w.world.agents.S1.action, null);
});
test('a question waits for the person, then clears', () => {
  const o = office(); o.w.poll(); fs.appendFileSync(o.chat, use('AskUserQuestion', { questions: [{ question: 'Blue?' }] }, 'q')); o.w.poll();
  assert.equal(o.w.world.agents.S1.status, 'waiting');
  fs.appendFileSync(o.chat, line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'q', content: 'yes' }] } })); o.w.poll();
  assert.equal(o.w.world.agents.S1.status, 'busy');
});
test('a helper joins its leader, works, then finishes', () => {
  const o = office(); o.w.poll(); const h = path.join(o.sub, 'agent-h1.jsonl');
  fs.writeFileSync(h.replace('.jsonl', '.meta.json'), JSON.stringify({ agentType: 'mika', description: 'Review cart', toolUseId: 'u9' })); fs.writeFileSync(h, user('please review'));
  o.tick(3000); const ev = o.w.poll(); assert.equal(ev.find((e) => e.kind === 'join').parent, 'S1');
  assert.deepEqual([o.w.world.agents.h1.type, o.w.world.agents.h1.status], ['mika', 'busy']);
  fs.appendFileSync(h, say('All good')); o.w.poll(); assert.equal(o.w.world.agents.h1.status, 'done');
  fs.appendFileSync(h, user('one more thing')); o.w.poll(); assert.equal(o.w.world.agents.h1.status, 'busy');
});
test('opening a teammate’s fresh file is a handoff, once', () => {
  const w = createWorld(); const T = 1e12; const tool = (agent, verb, t) => applyEvent(w, { t, project: 'p', agent, kind: 'tool', id: agent + t, verb, tool: 'Edit', label: '', file: '/x.js' });
  assert.deepEqual(tool('a', 'edit', T), []); applyEvent(w, { t: T, project: 'p', agent: 'b', kind: 'say', text: 'hi' });
  assert.equal(tool('b', 'read', T + 1)[0].from, 'a'); assert.deepEqual(tool('b', 'read', T + 2), []);
  assert.deepEqual(tool('c', 'read', T + 3600e3), []);
});
test('a stuck edit may need an OK; a long command does not', () => {
  const a = { status: 'busy', open: { x: { tool: 'Bash', t: 1 } } }; assert.equal(maybeNeedsOk(a, 1e6), false);
  a.open.y = { tool: 'Edit', t: 1 }; assert.equal(maybeNeedsOk(a, 1e6), true);
});
test('history returns the day in order with helpers introduced first', async () => {
  const o = office(); fs.appendFileSync(o.chat, use('Bash', { command: 'git push' })); const h = await o.w.history(Date.now() - 60e3);
  assert.equal(h[0].kind, 'join'); assert.ok(h.some((e) => e.place === 'git')); assert.deepEqual(await o.w.history(Date.now() + 1e6), []);
});
test('how fast a chat fills up is read from further back than the rest of a long log', () => {
  const { root, chat } = office(); const at = (m) => new Date(Date.now() - m * 6e4).toISOString(); const usage = (m, n) => line({ type: 'assistant', timestamp: at(m), message: { model: 'claude-opus-5-6', stop_reason: 'tool_use', usage: { input_tokens: 1, cache_read_input_tokens: n - 1 }, content: [{ type: 'text', text: 'ok' }] } });
  fs.appendFileSync(chat, line({ type: 'system', subtype: 'compact_boundary', timestamp: at(12), compactMetadata: { trigger: 'auto', preTokens: 300000, postTokens: 20000 } }) + usage(10, 60000) + usage(6, 100000) + user('x'.repeat(900 * 1024)) + usage(0.1, 150000));
  const w = new Watcher({ root }); w.poll(); const c = w.world.agents.S1.context; assert.equal(c.used, 150000); assert.ok(c.hist.length >= 4, JSON.stringify(c.hist)); assert.deepEqual(w.world.compacts, [['b', 300000]]);
});
