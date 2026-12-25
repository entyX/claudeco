import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { LiveLimits, findClaude, wasFree, askClaude } from '../src/core/live-limits.js';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'live-'));
test('limits are asked for each minute while working, right after finishing, and rarely when quiet', async () => {
  let t = 1e12, n = 0; const l = new LiveLimits({ now: () => t, ask: async () => { n++; return 'ok'; } }); await l.tick(true); assert.equal(n, 1); t += 30e3; await l.tick(true); assert.equal(n, 1); t += 31e3; await l.tick(true); assert.equal(n, 2);
  t += 16e3; await l.tick(false); assert.equal(n, 3); t += 61e3; await l.tick(false); assert.equal(n, 3); t += 240e3; await l.tick(false); assert.equal(n, 4);
});
test('failures back off, and an answer that was not free stops it for good', async () => {
  let t = 1e12, n = 0, r = 'failed'; const l = new LiveLimits({ now: () => t, ask: async () => { n++; return r; } }); await l.tick(true); t += 61e3; await l.tick(true); assert.equal(n, 1); t += 60e3; await l.tick(true); assert.equal(n, 2); t += 121e3; await l.tick(true); assert.equal(n, 2); t += 1e7; r = 'unsupported'; await l.tick(true); t += 1e9; await l.tick(true); assert.equal(n, 3);
  assert.equal(wasFree('{"local_command":"usage","num_turns":0,"total_cost_usd":0}'), true); assert.equal(wasFree('{"num_turns":1,"total_cost_usd":0.004}'), false); assert.equal(wasFree('oops'), null);
});
test('the newest Claude Code is found, wherever each system keeps it', () => {
  const h = tmp(), put = (f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '', { mode: 0o755 }); return f; }, ext = (v, exe) => put(path.join(h, '.vscode/extensions', `anthropic.claude-code-${v}-any`, 'resources/native-binary', exe));
  assert.equal(findClaude(h, [], 'claude'), null); for (const exe of ['claude', 'claude.exe']) { ext('2.1.99', exe); const f = ext('2.1.358', exe); assert.equal(findClaude(h, [], exe), f); } const own = put(path.join(h, '.local/bin/claude.exe')); assert.equal(findClaude(h, [], 'claude.exe'), own);
});
// A stand-in program needs a script the system can start by itself, which Windows doesn't have.
test('Claude Code is asked without tools, a saved chat or this app’s settings', { skip: process.platform === 'win32' }, async () => {
  const h = tmp(), f = path.join(h, 'claude'); fs.writeFileSync(f, `#!/bin/sh\necho "$@|$CLAUDECODE" > "${h}/args"\necho '{"local_command":"usage","num_turns":0,"total_cost_usd":0}'\n`, { mode: 0o755 });
  process.env.CLAUDECODE = '1'; assert.equal(await askClaude(f, h), 'ok'); const a = fs.readFileSync(path.join(h, 'args'), 'utf8'); for (const w of ['/usage', '--no-session-persistence', '--strict-mcp-config', '--max-budget-usd 0.01']) assert.ok(a.includes(w), w); assert.ok(a.trim().endsWith('|')); assert.equal(await askClaude(path.join(h, 'nope'), h), 'failed');
});
