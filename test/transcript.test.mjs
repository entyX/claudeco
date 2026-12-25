import test from 'node:test';
import assert from 'node:assert/strict';
import { CARRY_ON, parseLine, cleanPrompt } from '../src/core/transcript.js';
import { describeTool, shellCommands, gerund } from '../src/core/describe.js';
import { redact } from '../src/core/redact.js';

const ctx = { project: 'p', agent: 'a' };
const T = '2026-12-24T10:00:00.000Z';
const L = (o) => JSON.stringify({ timestamp: T, ...o });
const use = (name, input, stop) => L({ type: 'assistant', message: { role: 'assistant', stop_reason: stop, content: [{ type: 'tool_use', id: 't1', name, input }] } });
const kinds = (l, c = ctx) => parseLine(l, c).map((e) => e.kind);

test('malformed, partial and unrelated lines give no events', () => {
  for (const l of ['', '{"type":"assis', 'null', '42', '[]', '{}', L({ type: 'attachment' }), L({ type: 'user', message: null }), L({ type: 'assistant', message: { content: [null, 5] } })]) assert.deepEqual(parseLine(l, ctx), []);
});
test('a typed prompt is an event; harness text is not', () => {
  const [e] = parseLine(L({ type: 'user', origin: { kind: 'human' }, message: { content: 'fix the <system-reminder>x</system-reminder>login' } }), ctx);
  assert.equal(e.kind, 'prompt'); assert.equal(e.text, 'fix the login'); assert.equal(e.from, 'you'); assert.equal(e.t, Date.parse(T));
  assert.deepEqual(kinds(L({ type: 'user', isMeta: true, message: { content: 'hidden' } })), []);
  assert.deepEqual(kinds(L({ type: 'user', isCompactSummary: true, message: { content: 'summary' } })), []);
  assert.deepEqual(kinds(L({ type: 'user', message: { content: '[Request interrupted by user]' } })), ['rest']);
});
test('what the office adds to have a message read now isn’t shown as something you wrote', () => { assert.deepEqual(kinds(L({ type: 'user', origin: { kind: 'human' }, message: { content: CARRY_ON } })), ['wake']); });
test('helpers are briefed by the leader', () => {
  assert.equal(parseLine(L({ type: 'user', message: { content: 'go' } }), { ...ctx, helper: true })[0].from, 'leader');
});
test('final text ends the turn, mid-turn text does not', () => {
  const say = (stop) => kinds(L({ type: 'assistant', message: { stop_reason: stop, content: [{ type: 'text', text: 'Done.' }] } }));
  assert.deepEqual(say('end_turn'), ['say', 'rest']); assert.deepEqual(say('tool_use'), ['say']);
});
test('collaboration tools produce their own events', () => {
  const d = parseLine(use('Agent', { subagent_type: 'mika', description: 'Review login', prompt: 'x' }), ctx);
  assert.deepEqual(d.map((e) => e.kind), ['tool', 'delegate']); assert.equal(d[1].to, 'mika'); assert.equal(d[1].desc, 'Review login');
  assert.equal(parseLine(use('SendMessage', { to: 'x1', summary: 'Heads up', message: 'long' }), ctx)[1].text, 'Heads up');
  assert.deepEqual(kinds(use('SubagentHandback', { message: 'r' })), ['tool', 'handback']);
  assert.equal(parseLine(use('AskUserQuestion', { questions: [{ question: 'Blue?' }] }), ctx)[1].text, 'Blue?');
});
test('results carry success and the helper they launched', () => {
  const [e] = parseLine(L({ type: 'user', toolUseResult: { status: 'async_launched', agentId: 'z9' }, message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'bad' }] } }), ctx);
  assert.equal(e.ok, false); assert.equal(e.agentId, 'z9'); assert.equal(e.launched, true); assert.deepEqual(e.lines, [['err', 'bad']]);
});
test('git trips are found behind cd, flags and env, but not inside quotes or heredocs', () => {
  const p = (command) => describeTool('Bash', { command });
  assert.deepEqual([p('cd x && git push origin main').place, p('cd x && git push').dir], ['git', 'in']);
  assert.equal(p('GIT_X=1 git -C /a/b pull').dir, 'out');
  assert.equal(p('git add . && git commit -m "x" && git push').label, 'pushing work to GitHub');
  assert.equal(p('gh pr create --fill').label, 'opening a pull request on GitHub');
  assert.equal(p('echo "git push"').place, 'desk');
  assert.equal(p('cat > a <<EOF\ngit push\nEOF').place, 'desk');
  assert.equal(p('git status').place, 'desk');
  assert.equal(p('npm test').verb, 'test'); assert.equal(describeTool('WebSearch', { query: 'x' }).place, 'mail'); assert.equal(describeTool('mcp__a__b', {}).place, 'mail');
  assert.equal(p('git add . && git commit -am "Fix the login"').note, 'Fix the login'); assert.equal(p('git commit -m "$(cat <<\'EOF\'\nAdd carts\n\nMore\nEOF\n)"').note, 'Add carts'); assert.equal(p('git push').note, undefined);
  assert.deepEqual(shellCommands('a | b; c'), ['a', 'b', 'c']);
});
test('labels read like speech', () => {
  assert.equal(gerund('Run unit tests'), 'running unit tests'); assert.equal(gerund('Write the plan'), 'writing the plan');
  assert.equal(describeTool('Edit', { file_path: '/a/b.ts' }).label, 'editing b.ts');
  assert.equal(describeTool('mcp__claude_ai_Google_Drive__search', {}).label, 'using Google Drive');
  assert.ok(describeTool(undefined, null).label);
});
test('secrets are masked', () => {
  for (const s of ['sk-ant-api03-abcdefghijklmnop', 'ghp_abcdefghijklmnopqrstuvwxyz', 'Authorization: Bearer abcdefghijklmnop', 'DB_PASSWORD=hunter22', '"api_key": "abcdef123456"']) assert.match(redact(s), /••••••/, s);
  assert.ok(!redact('DB_PASSWORD=hunter22').includes('hunter22'));
  assert.equal(redact('just a normal line'), 'just a normal line');
  assert.equal(cleanPrompt('<command-name>/commit</command-name>'), '/commit');
});
