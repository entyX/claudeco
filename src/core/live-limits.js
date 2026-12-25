// Keeps the plan limits fresh by asking the person's own Claude Code for them. It refreshes the numbers it
// already saves in ~/.claude.json, using its own sign-in. This app never sees the sign-in and sends nothing itself.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { claudePlaces } from './system.js';

const newest = (a, b) => { const n = (s) => (/(\d+)\.(\d+)\.(\d+)/.exec(s) || [0, 0, 0, 0]).slice(1).map(Number); const x = n(a), y = n(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; };
/** Finds Claude Code: a normal install first, then the copy inside an editor extension. */
export function findClaude(home, system = claudePlaces(home), exe = process.platform === 'win32' ? 'claude.exe' : 'claude') {
  const tries = [path.join(home, '.local/bin', exe), path.join(home, '.claude/local', exe), ...system];
  for (const ed of ['.vscode', '.vscode-insiders', '.cursor', '.windsurf']) { const dir = path.join(home, ed, 'extensions'); let l = []; try { l = fs.readdirSync(dir); } catch { continue; } for (const e of l.filter((x) => x.startsWith('anthropic.claude-code-')).sort(newest)) tries.push(path.join(dir, e, 'resources/native-binary', exe)); }
  return tries.find((f) => { try { fs.accessSync(f, fs.constants.X_OK); return fs.statSync(f).isFile(); } catch { return false; } }) || null;
}
/** Only an answer that Claude Code worked out itself, without a model, counts. */
export function wasFree(out) { try { const r = JSON.parse(out); return r.local_command === 'usage' && !r.is_error && !r.num_turns && !r.total_cost_usd; } catch { return null; } }

/** @returns {Promise<'ok'|'failed'|'unsupported'>} */
export function askClaude(bin, cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_CODE_|ELECTRON_)/.test(k)));
  // No tools, no saved chat, no connected apps, and a one cent ceiling in case a later version ever treats this as a message.
  return new Promise((done) => { const p = execFile(bin, ['-p', '/usage', '--output-format', 'json', '--no-session-persistence', '--strict-mcp-config', '--tools', '', '--max-budget-usd', '0.01'], { cwd, env, timeout: 25e3, windowsHide: true, maxBuffer: 4e6 }, (err, out) => { const free = wasFree(out); done(free ? 'ok' : free === false && !/"is_error":true/.test(out) ? 'unsupported' : 'failed'); }); p.stdin?.end(); });
}

const MIN = 60e3;
/** Decides when to ask: every minute while someone is working, soon after they finish, rarely when all is quiet. */
export class LiveLimits {
  constructor({ ask, now = Date.now }) { Object.assign(this, { ask, now, last: -1e12, fails: 0, off: false, asking: false, wasBusy: false, soon: false }); }
  due(busy) {
    if (this.wasBusy && !busy) this.soon = true; this.wasBusy = busy; if (this.off || this.asking) return false;
    const wait = this.fails ? Math.min(30, 2 ** this.fails) * MIN : this.soon ? 15e3 : busy ? MIN : 5 * MIN; return this.now() - this.last >= wait;
  }
  async tick(busy) { if (!this.due(busy)) return false; this.asking = true; this.soon = false; const r = await this.ask().catch(() => 'failed'); this.last = this.now(); this.asking = false; if (r === 'unsupported') this.off = true; this.fails = r === 'ok' ? 0 : this.fails + 1; return r === 'ok'; }
}
