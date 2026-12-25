import test from 'node:test'; import assert from 'node:assert/strict';
import { brief, firstSentence, ago } from '../src/core/words.js';
const a = (o) => ({ kind: 'leader', status: 'busy', task: 'fix login', title: '', say: '**Found it.** The token `x` expired. More.', action: { label: 'editing auth.js' }, open: {}, lastAt: 0, ...o });
test('a Claude explains itself in plain words', () => {
  assert.equal(brief(a()).now, 'I’m editing auth.js.'); assert.equal(brief(a()).about, 'You asked: “fix login”'); assert.equal(firstSentence('**Found it now.** The `x`.'), 'Found it now.');
  assert.match(brief(a({ status: 'waiting', ask: { text: 'Blue?' } })).now, /answer from you: “Blue\?”/); assert.equal(brief(a({ open: { e: { tool: 'Edit', t: 1 } } }), 1e6).state, 'maybe');
  assert.match(brief(a({ status: 'asleep', lastAt: 1 }), 1 + 7200e3).now, /2 hours ago/); assert.match(brief(null, 0, { id: 'mika' }).about, /ask mika to/); assert.equal(ago(30 * 3600e3), 'yesterday');
  for (const s of ['busy', 'idle', 'asleep', 'waiting']) assert.ok(brief(a({ status: s, task: '', say: '', action: null })).now);
});

test('big numbers and times are short', async () => { const { short, clockTime } = await import('../src/core/words.js'); assert.deepEqual([short(950), short(12400), short(999600), short(2164289), short(3e6)], ['950', '12k', '1M', '2.2M', '3M']); const n = new Date(2026, 11, 24, 10).getTime(); assert.ok(!/Thu/.test(clockTime(n + 36e5, n))); assert.match(clockTime(n + 864e5, n), /^Fri/); });
