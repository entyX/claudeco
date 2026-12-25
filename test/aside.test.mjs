// Messages written while Claude is working, and the battery's words.
import test from 'node:test'; import assert from 'node:assert/strict';
import { parseLine } from '../src/core/transcript.js'; import { createWorld, applyEvent } from '../src/core/world.js'; import { batteryWords } from '../src/renderer/ui/battery.js'; import { powerTone } from '../src/renderer/scene/boards.js';
const at = '2026-12-24T10:00:00.000Z', ctx = { project: 'p', agent: 'L' }, line = (attachment, more) => JSON.stringify({ type: 'attachment', timestamp: at, attachment: { type: 'queued_command', commandMode: 'prompt', ...attachment }, ...more });
test('what you write while Claude works shows up as yours; notices from programs and other Claudes do not', () => {
  assert.deepEqual(parseLine(line({ prompt: 'make it pink' }), ctx), [{ t: Date.parse(at), project: 'p', agent: 'L', kind: 'aside', text: 'make it pink' }]); assert.equal(parseLine(line({ prompt: [{ type: 'text', text: 'and this' }, { type: 'image' }], origin: { kind: 'human' } }), ctx)[0].text, 'and this');
  for (const [a, m] of [[{ prompt: 'x', commandMode: 'task-notification' }], [{ prompt: 'x', origin: { kind: 'peer' } }], [{ prompt: '<system-reminder>x</system-reminder>' }], [{ prompt: '/compact' }], [{ prompt: 'x' }, { isMeta: true }]]) assert.deepEqual(parseLine(line(a, m), ctx), []); assert.deepEqual(parseLine(line({ prompt: 'x' }), { ...ctx, helper: true }), []);
});
test('it joins the conversation without starting the job over', () => {
  const w = createWorld(); const go = (e) => applyEvent(w, { t: 1, ...ctx, ...e }); go({ kind: 'room', name: 'P' }); go({ kind: 'join', role: 'leader' }); go({ kind: 'prompt', from: 'you', text: 'bake bread' }); const a = w.agents.L, { turn, task } = a; go({ kind: 'aside', t: 2, text: 'with seeds' });
  assert.equal(a.turn, turn); assert.equal(a.task, task); assert.deepEqual(a.feed.filter((l) => l.k === 'you').map((l) => l.s), ['bake bread', 'with seeds']);
});
test('the battery is described in plain words', () => {
  assert.equal(batteryWords(null, { computer: 'Mac' }), 'This Mac hasn’t said how its battery is doing.'); assert.equal(batteryWords({ level: 1, charging: true }, { computer: 'Mac' }), 'Your Mac is plugged in and full.'); assert.equal(batteryWords({ level: 0.72, charging: true, chargingTime: 2400 }, { computer: 'Mac' }), 'Your Mac is at 72% and charging. Full in about 40 minutes.');
  assert.equal(batteryWords({ level: 0.15, charging: false, dischargingTime: 5400 }, { computer: 'Mac' }), 'Your Mac is at 15%. That’s about 1 h 30 min more. Time to plug it in!'); assert.equal(batteryWords({ level: 0.5, charging: false, dischargingTime: Infinity }, { computer: 'Mac' }), 'Your Mac is at 50%.');
  assert.equal(powerTone({ level: 0.1 }), '#FF4D6D'); assert.equal(powerTone({ level: 0.1, charging: true }), '#4CCB84'); assert.notEqual(powerTone({ level: 0.4 }), powerTone({ level: 0.9 }));
});
