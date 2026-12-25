import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Tailer } from './tailer.js';
import { parseLine } from './transcript.js';
import { guessFolder } from './system.js';
import { lastPart } from './describe.js';
import { createWorld, applyEvent } from './world.js';

const MIN = 60e3;
const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const stat = (f) => { try { return fs.statSync(f); } catch { return null; } };
const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
/** Where a chat is open right now, which decides how a message can reach it. */
const hostOf = (s) => (!s ? null : /vscode/.test(s.entrypoint) ? 'vscode' : /^sdk/.test(s.entrypoint || '') ? 'sdk' : /desktop/.test(s.entrypoint || '') ? 'desktop' : 'terminal');
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

function headCwd(file) {
  let fd; try { fd = fs.openSync(file, 'r'); } catch { return null; }
  try { const b = Buffer.alloc(256 * 1024); const n = fs.readSync(fd, b, 0, b.length, 0); const m = /"cwd":("(?:[^"\\]|\\.)*")/.exec(b.toString('utf8', 0, n)); return m ? JSON.parse(m[1]) : null; } catch { return null; } finally { fs.closeSync(fd); }
}

export class Watcher {
  /** @param {{root:string, isAlive?:(pid:number)=>boolean, now?:()=>number}} o root is the .claude folder */
  constructor({ root, isAlive = pidAlive, now = Date.now }) {
    Object.assign(this, { root, isAlive, now }); this.world = createWorld(); this.tracks = new Map(); this.cwds = new Map(); this.lastScan = -1e9;
  }
  sessions() {
    const m = new Map();
    for (const f of ls(path.join(this.root, 'sessions'))) {
      if (!f.name.endsWith('.json')) continue;
      const s = json(path.join(this.root, 'sessions', f.name));
      if (s?.sessionId && this.isAlive(s.pid)) m.set(s.sessionId, s);
    }
    return m;
  }
  #cwd(project, file, live) {
    if (live?.cwd) this.cwds.set(project, live.cwd);
    if (!this.cwds.has(project)) this.cwds.set(project, headCwd(file) || guessFolder(project));
    return this.cwds.get(project);
  }
  /** Finds rooms, chats and helpers. */
  scan(emit, live) {
    const now = this.now(); const base = path.join(this.root, 'projects'); const keep = new Set();
    for (const dir of ls(base)) {
      if (!dir.isDirectory()) continue;
      const project = dir.name; const pdir = path.join(base, project);
      const chats = ls(pdir).filter((f) => f.isFile() && f.name.endsWith('.jsonl')).map((f) => { const file = path.join(pdir, f.name); return { id: f.name.slice(0, -6), file, at: stat(file)?.mtimeMs || 0 }; }).sort((a, b) => b.at - a.at);
      if (!chats.length) continue;
      const cwd = this.#cwd(project, chats[0].file, chats.map((c) => live.get(c.id)).find(Boolean));
      const name = lastPart(cwd) || project; const room = this.world.rooms[project];
      if (!room || room.name !== name) emit({ kind: 'room', project, name, path: cwd, lastAt: chats[0].at });
      const open = chats.filter((c) => live.has(c.id) || now - c.at < 45e3);
      for (const c of open.length ? open.slice(0, 5) : chats.slice(0, 1)) {
        keep.add(c.id); this.#track(emit, { id: c.id, project, file: c.file, role: 'leader', title: live.get(c.id)?.name });
        const sub = path.join(pdir, c.id, 'subagents');
        for (const f of ls(sub)) {
          const m = /^agent-(.+)\.jsonl$/.exec(f.name); if (!m) continue;
          const file = path.join(sub, f.name); const at = stat(file)?.mtimeMs || 0;
          if (!this.tracks.has(m[1]) && now - at > 5 * MIN) continue;
          const meta = json(file.slice(0, -6) + '.meta.json') || {};
          keep.add(m[1]); this.#track(emit, { id: m[1], project, file, role: 'helper', parent: meta.parentAgentId || c.id, type: meta.agentType || 'helper', title: meta.description, spawnId: meta.toolUseId, metaFile: file.slice(0, -6) + '.meta.json' });
        }
      }
    }
    for (const [id, tr] of this.tracks) if (!keep.has(id)) { this.tracks.delete(id); emit({ kind: 'leave', project: tr.project, agent: id }); }
  }
  #track(emit, o) {
    if (this.tracks.has(o.id)) return;
    this.tracks.set(o.id, { ...o, tail: new Tailer(o.file), fresh: true });
    emit({ t: 0, kind: 'join', project: o.project, agent: o.id, role: o.role, type: o.type, parent: o.parent, title: o.title, spawnId: o.spawnId });
  }
  #status(tr, live) {
    const a = this.world.agents[tr.id]; const now = this.now(); const at = stat(tr.file)?.mtimeMs || 0; const quiet = now - at;
    if (tr.role === 'leader') {
      const s = live.get(tr.id);
      if (!s) return quiet < 45e3 && !a.resting ? 'busy' : 'asleep';
      if (a.ask) return 'waiting';
      if (s.status === 'idle') return 'idle';
      if (!s.status) return a.resting || quiet > 10 * MIN ? 'idle' : 'busy';
      return s.status === 'busy' || s.status === 'shell' ? 'busy' : 'waiting';
    }
    const parent = this.world.agents[tr.parent];
    if (parent && !live.has(tr.parent) && parent.status === 'asleep') return 'done';
    const finished = json(tr.metaFile)?.finished;
    return a.resting && a.startedAt || (finished && quiet > 4e3) || quiet > 30 * MIN ? 'done' : 'busy';
  }
  /** Returns everything new since the last call. Events that were already in the logs are marked `old`. */
  poll() {
    const events = []; const emit = (e) => { events.push(e); for (const x of applyEvent(this.world, e)) { x.old = e.old; events.push(x); } };
    const live = this.sessions();
    if (this.now() - this.lastScan > 2500) { this.lastScan = this.now(); this.scan(emit, live); }
    for (const tr of this.tracks.values()) {
      // The conversation so far, and how fast the chat has been filling up, often go further back than one read.
      if (tr.fresh && tr.role === 'leader') for (const line of tr.tail.before(['"type":"assistant"', '"type":"user"', '"compact_boundary"'])) for (const e of parseLine(line, { project: tr.project, agent: tr.id, helper: false })) { e.old = true; applyEvent(this.world, e); }
      for (const line of tr.tail.read()) for (const e of parseLine(line, { project: tr.project, agent: tr.id, helper: tr.role === 'helper' })) { if (tr.fresh) e.old = true; emit(e); }
      tr.fresh = false;
    }
    for (const tr of this.tracks.values()) {
      const status = this.#status(tr, live); const a = this.world.agents[tr.id];
      if (tr.role === 'leader') { const host = hostOf(live.get(tr.id)); if (a.host !== host) emit({ t: 0, kind: 'host', project: tr.project, agent: tr.id, host }); }
      if (a.status !== status) emit({ t: 0, kind: 'status', project: tr.project, agent: tr.id, status });
    }
    return events;
  }
  snapshot() { return structuredClone({ rooms: this.world.rooms, agents: this.world.agents, compacts: this.world.compacts }); }
  /** Asked again at the moment of sending, so a chat is never run in two places. */
  hostNow(id) { return hostOf(this.sessions().get(id)); }

  /** Every event since a moment, across all chats, oldest first. For the replay. */
  async history(since, max = 9000) {
    const base = path.join(this.root, 'projects'); const all = [];
    const take = async (file, ctx, join) => {
      if ((stat(file)?.mtimeMs || 0) < since) return;
      const got = [];
      for await (const line of readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })) {
        if (!line.includes('"type":"assistant"') && !line.includes('"type":"user"') && !line.includes('"compact_boundary"')) continue;
        for (const e of parseLine(line, ctx)) if (e.t >= since) got.push(e);
      }
      if (got.length) { got.sort((a, b) => a.t - b.t); all.push({ ...join, t: got[0].t - 1, kind: 'join', project: ctx.project, agent: ctx.agent }); for (const e of got) all.push(e); }
    };
    for (const dir of ls(base)) {
      if (!dir.isDirectory()) continue; const project = dir.name; const pdir = path.join(base, project);
      for (const f of ls(pdir)) {
        if (f.isFile() && f.name.endsWith('.jsonl')) await take(path.join(pdir, f.name), { project, agent: f.name.slice(0, -6) }, { role: 'leader' });
        else if (f.isDirectory()) for (const s of ls(path.join(pdir, f.name, 'subagents'))) {
          const m = /^agent-(.+)\.jsonl$/.exec(s.name); if (!m) continue;
          const file = path.join(pdir, f.name, 'subagents', s.name); const meta = json(file.slice(0, -6) + '.meta.json') || {};
          await take(file, { project, agent: m[1], helper: true }, { role: 'helper', parent: f.name, type: meta.agentType || 'helper', title: meta.description, spawnId: meta.toolUseId });
        }
      }
    }
    all.sort((a, b) => a.t - b.t);
    // Too many to send: thin out plain actions, never the moments people care about.
    if (all.length > max) { const dull = new Set(['think', 'result', 'tool', 'context']); const n = all.filter((e) => dull.has(e.kind)).length; const room = Math.max(0, max - (all.length - n)); let i = 0; return all.filter((e) => !dull.has(e.kind) || e.place === 'git' || Math.floor(++i * room / n) !== Math.floor((i - 1) * room / n)); }
    return all;
  }
}
