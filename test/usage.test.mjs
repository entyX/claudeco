import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { UsageMeter, readLimits } from '../src/core/usage.js';
import { createWorld, applyEvent } from '../src/core/world.js';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'usage-')); const line = (id, n, t = Date.now(), more = {}) => JSON.stringify({ type: 'assistant', timestamp: new Date(t).toISOString(), message: { id, usage: { output_tokens: n } }, ...more }) + '\n';
test('today is counted once per reply, helpers included, yesterday left out', async () => {
  const root = tmp(), p = path.join(root, 'projects', 'shop'), sub = path.join(p, 'S', 'subagents'); fs.mkdirSync(sub, { recursive: true }); const f = path.join(p, 'S.jsonl');
  fs.writeFileSync(f, line('a', 5) + line('a', 100) + line('a', 100) + line('old', 999, Date.now() - 2 * 864e5) + 'junk "output_tokens"\n'); fs.writeFileSync(path.join(sub, 'agent-1.jsonl'), line('b', 20)); const m = new UsageMeter({ root });
  assert.deepEqual((await m.refresh()).rooms, [{ project: 'shop', tokens: 120 }]); const next = line('c', 7); fs.appendFileSync(f, next.slice(0, 30)); assert.equal((await m.refresh()).total, 120); fs.appendFileSync(f, next.slice(30)); const u = await m.refresh(); assert.equal(u.total, 127); assert.equal(u.replies, 3); assert.equal(u.stop, null);
  fs.appendFileSync(f, line('d', 1, Date.now(), { quotaLimits: { status: 'rejected', rateLimitType: 'five_hour', resetsAt: Date.now() / 1000 + 600 } })); assert.equal((await m.refresh()).stop.kind, 'five_hour');
});
test('plan limits are read when present and never invented', () => {
  const h = tmp(); assert.equal(readLimits(h), null); const put = (o) => fs.writeFileSync(path.join(h, '.claude.json'), JSON.stringify(o)); put({}); assert.equal(readLimits(h), null); const now = Date.parse('2026-12-24T10:00:00Z');
  put({ cachedUsageUtilization: { fetchedAtMs: 5, utilization: { five_hour: { utilization: 18, resets_at: '2026-12-24T09:00:00Z' }, seven_day: { utilization: 15.4, resets_at: '2026-12-28T09:00:00Z' } } } }); const l = readLimits(h, now); assert.deepEqual([l.session.pct, l.session.wasReset, l.week.pct, l.asOf], [0, true, 15, 5]);
});
test('the servers and mailbox keep a history', () => { const w = createWorld(); applyEvent(w, { kind: 'room', project: 'p', name: 'P' }); for (let i = 0; i < 50; i++) applyEvent(w, { t: i, project: 'p', agent: 'a', kind: 'tool', id: `${i}`, verb: 'git', place: 'git', label: 'pushing', note: 'n' }); applyEvent(w, { kind: 'room', project: 'p', name: 'Q' }); assert.equal(w.rooms.p.log.git.length, 40); assert.equal(w.rooms.p.log.git.at(-1).t, 49); });
