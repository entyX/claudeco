import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs'; import path from 'node:path';
import { Watcher } from '../core/watcher.js';
import { UsageMeter, readLimits } from '../core/usage.js';
import { LiveLimits, askClaude, findClaude } from '../core/live-limits.js';

const w = new Watcher({ root: workerData.root }); let slow = false, timer;
const tick = () => { try { const events = w.poll(); if (events.length) parentPort.postMessage({ events }); } catch (e) { parentPort.postMessage({ problem: String(e?.message || e) }); } timer = setTimeout(tick, slow ? 3000 : 500); };
w.poll(); parentPort.postMessage({ snapshot: w.snapshot() }); timer = setTimeout(tick, 500);
// Usage: today's tokens are read from the logs every few seconds; plan limits are re-read whenever Claude Code saves them, and asked for on a timer.
const meter = new UsageMeter({ root: workerData.root }); const claude = findClaude(workerData.home); const live = new LiveLimits({ ask: () => askClaude(claude, workerData.scratch) }); live.off = !claude;
let limits = null, savedAt = 0, sent = '', said = false; const busy = () => Object.values(w.world.agents).some((a) => a.status === 'busy');
const count = async () => {
  try {
    if (!slow) live.tick(busy()).then(() => { if (live.off && claude && !said) { said = true; parentPort.postMessage({ problem: 'usage: this Claude Code cannot report limits, so the saved ones are shown' }); } });
    const at = fs.statSync(path.join(workerData.home, '.claude.json'), { throwIfNoEntry: false })?.mtimeMs || 0; if (at !== savedAt) { savedAt = at; limits = readLimits(workerData.home) || limits; }
    const usage = { ...(await meter.refresh()), limits }; const sig = JSON.stringify(usage); if (sig !== sent) { sent = sig; parentPort.postMessage({ usage }); }
  } catch (e) { parentPort.postMessage({ problem: `usage: ${e.message}` }); }
  setTimeout(count, slow ? 60e3 : 3e3);
};
setTimeout(count, 800);
parentPort.on('message', async (m) => {
  if (m.kind === 'snapshot') parentPort.postMessage({ reply: m.id, value: w.snapshot() });
  if (m.kind === 'host') parentPort.postMessage({ reply: m.id, value: w.hostNow(m.of) });
  if (m.kind === 'pace') { slow = m.slow; clearTimeout(timer); tick(); }
  if (m.kind === 'history') { try { parentPort.postMessage({ reply: m.id, value: await w.history(m.since) }); } catch { parentPort.postMessage({ reply: m.id, value: [] }); } }
});
