// Adds up today's work from the logs, and reads the plan limits Claude Code last fetched. No network.
import fs from 'node:fs';
import path from 'node:path';

const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const midnight = (now) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Plan limits from Claude Code's own cache. Only that one entry is ever looked at. */
export function readLimits(home, now = Date.now()) {
  let c; try { c = JSON.parse(fs.readFileSync(path.join(home, '.claude.json'), 'utf8')).cachedUsageUtilization; } catch { return null; }
  const u = c?.utilization; if (!u) return null;
  const one = (x) => { const at = Date.parse(x?.resets_at); if (!x || !Number.isFinite(x.utilization)) return null; return { pct: at && at < now ? 0 : Math.min(100, Math.max(0, Math.round(x.utilization))), resetsAt: at && at > now ? at : null, wasReset: !!at && at < now }; };
  const out = { session: one(u.five_hour), week: one(u.seven_day), asOf: Number(c.fetchedAtMs) || 0 };
  return out.session || out.week ? out : null;
}

export class UsageMeter {
  constructor({ root, now = Date.now }) { Object.assign(this, { root, now, files: new Map(), day: 0, seen: new Map(), stop: null }); }
  #line(line, project) {
    let d; try { d = JSON.parse(line); } catch { return; }
    if (d?.type !== 'assistant') return; const t = Date.parse(d.timestamp);
    const q = d.quotaLimits; if (q?.status === 'rejected' && q.resetsAt * 1000 > this.now()) this.stop = { kind: q.rateLimitType, resetsAt: q.resetsAt * 1000 };
    const n = d.message?.usage?.output_tokens; if (!(t >= this.day) || !Number.isFinite(n) || !d.message.id) return;
    // One reply is logged as several lines that repeat the same total, so keep the largest per reply.
    const old = this.seen.get(d.message.id); if (!old || n > old.n) this.seen.set(d.message.id, { project, n });
  }
  async #file(file, project) {
    let size; try { const s = fs.statSync(file); if (s.mtimeMs < this.day) return; size = s.size; } catch { return; }
    const st = this.files.get(file) || { at: 0, rest: Buffer.alloc(0) }; if (size < st.at) { st.at = 0; st.rest = Buffer.alloc(0); } this.files.set(file, st); if (size === st.at) return;
    for await (const chunk of fs.createReadStream(file, { start: st.at, end: size - 1, highWaterMark: 1 << 20 })) {
      st.at += chunk.length; const buf = st.rest.length ? Buffer.concat([st.rest, chunk]) : chunk; let from = 0, nl;
      while ((nl = buf.indexOf(10, from)) !== -1) { const line = buf.subarray(from, nl); if (line.includes('"output_tokens"') || line.includes('"quotaLimits"')) this.#line(line.toString('utf8'), project); from = nl + 1; }
      st.rest = Buffer.from(buf.subarray(from));
    }
  }
  /** @returns {{day:number, total:number, replies:number, rooms:{project:string,tokens:number}[], stop:object|null}} */
  async refresh() {
    const day = midnight(this.now()); if (day !== this.day) { this.day = day; this.seen.clear(); this.files.clear(); }
    if (this.stop && this.stop.resetsAt < this.now()) this.stop = null;
    const base = path.join(this.root, 'projects');
    for (const p of ls(base)) { if (!p.isDirectory()) continue; const dir = path.join(base, p.name); for (const f of ls(dir)) { if (f.isFile() && f.name.endsWith('.jsonl')) await this.#file(path.join(dir, f.name), p.name); else if (f.isDirectory()) for (const s of ls(path.join(dir, f.name, 'subagents'))) if (s.name.endsWith('.jsonl')) await this.#file(path.join(dir, f.name, 'subagents', s.name), p.name); } }
    const by = new Map(); let total = 0; for (const { project, n } of this.seen.values()) { by.set(project, (by.get(project) || 0) + n); total += n; }
    return { day, total, replies: this.seen.size, rooms: [...by].map(([project, tokens]) => ({ project, tokens })).sort((a, b) => b.tokens - a.tokens), stop: this.stop };
  }
}
