import test from 'node:test'; import assert from 'node:assert/strict';
import { parseLine } from '../src/core/transcript.js'; import { createWorld, applyEvent } from '../src/core/world.js'; import { contextOf, contextLines, limitFor } from '../src/core/context.js';
const T = Date.parse('2026-12-24T10:00:00Z'), ctx = { project: 'p', agent: 'a' };
const reply = (t, used, model = 'claude-opus-5-6') => JSON.stringify({ type: 'assistant', timestamp: new Date(t).toISOString(), message: { model, usage: { input_tokens: 10, cache_read_input_tokens: used - 30, cache_creation_input_tokens: 20, output_tokens: 999 }, content: [{ type: 'text', text: 'x' }] } });
const packed = (t, pre, post, trigger = 'auto') => JSON.stringify({ type: 'system', subtype: 'compact_boundary', timestamp: new Date(t).toISOString(), compactMetadata: { trigger, preTokens: pre, postTokens: post } });
const office = () => { const w = createWorld(); applyEvent(w, { kind: 'join', agent: 'a', project: 'p', role: 'leader' }); applyEvent(w, { kind: 'status', agent: 'a', project: 'p', status: 'busy' }); return { w, feed: (l, c = ctx) => parseLine(l, c).forEach((e) => applyEvent(w, e)) }; };

test('context is what the last reply read, without what it wrote', () => { const { w, feed } = office(); feed(reply(T, 120000)); const c = contextOf(w.agents.a, w.compacts, T); assert.equal(c.used, 120000); assert.equal(c.limit, 367000); assert.equal(c.mins, null); });
test('helpers and made-up replies do not count', () => { const { w, feed } = office(); feed(reply(T, 9e4), { ...ctx, helper: true }); feed(reply(T, 9e4, '<synthetic>')); assert.equal(contextOf(w.agents.a, [], T), null); assert.deepEqual(contextLines(null), ['Nothing to compact yet']); });
test('the timer follows how fast the chat is really filling', () => {
  const { w, feed } = office(); for (let i = 0; i <= 10; i++) feed(reply(T + i * 60e3, 1e5 + i * 1e4)); const c = contextOf(w.agents.a, [], T + 600e3); assert.ok(Math.abs(c.mins - 16.7) < 0.1, String(c.mins)); assert.match(contextLines(c)[1], /in about 15 minutes at this pace/);
  assert.equal(contextOf(w.agents.a, [], T + 1200e3).mins, null); w.agents.a.status = 'idle'; assert.equal(contextOf(w.agents.a, [], T + 600e3).mins, null);
});
test('compacting empties it, and teaches the office where this person’s chats compact', () => {
  const { w, feed } = office(); feed(reply(T, 370000)); feed(packed(T + 1e3, 372000, 21000)); assert.equal(contextOf(w.agents.a, w.compacts, T + 1e3).used, 21000); assert.equal(limitFor('claude-opus-5-6', w.compacts), 372000); feed(packed(T + 2e3, 60000, 9000, 'manual')); assert.equal(limitFor('claude-opus-5-6', w.compacts), 372000);
  assert.equal(limitFor('claude-sonnet-4-6', w.compacts), 167000); assert.match(contextLines({ used: 371e3, limit: 372e3, k: 0.997, mins: null })[1], /any moment/);
});
test('typing /compact is not mistaken for a task', () => { assert.deepEqual(parseLine(JSON.stringify({ type: 'user', timestamp: new Date(T).toISOString(), message: { content: '<command-name>/compact</command-name>' } }), ctx), []); assert.equal(parseLine(JSON.stringify({ type: 'user', message: { content: '<command-name>/code-review</command-name>' } }), ctx)[0].text, '/code-review'); });
