// Folds events into the state of the office. Used live and again, unchanged, for replays.
import { noteUse, noteCompact } from './context.js';
import { newTurn, countLines, outcome, writeReport, followsUp } from './reports.js';
import { goalOf } from './words.js';
const FEED = 300;
const HANDOFF_MS = 20 * 60e3;

export const createWorld = () => ({ rooms: {}, agents: {}, files: {}, compacts: [] });

const newAgent = (id, project) => ({
  id, project, kind: 'leader', type: '', parent: null, title: '', task: '', say: '', status: 'idle', resting: true,
  context: null, host: null, action: null, open: {}, ask: null, feed: [], files: [], counts: { actions: 0, edits: 0, commands: 0, reads: 0, searches: 0 }, startedAt: 0, lastAt: 0,
  turn: null, goal: '', did: null, full: '',
});
const COUNT = { edit: 'edits', write: 'edits', run: 'commands', test: 'commands', git: 'commands', read: 'reads', study: 'reads', search: 'searches', web: 'searches' };
const push = (a, t, k, s) => { a.feed.push({ t, k, s }); if (a.feed.length > FEED) a.feed.splice(0, a.feed.length - FEED); };

/** Applies one event in place. Returns any follow-on events it implies (file handoffs). */
export function applyEvent(w, e) {
  if (e.kind === 'room') { w.rooms[e.project] = { ...w.rooms[e.project], id: e.project, name: e.name, path: e.path, lastAt: Math.max(e.lastAt || 0, w.rooms[e.project]?.lastAt || 0) }; return []; }
  if (e.kind === 'leave') { delete w.agents[e.agent]; return []; }
  const a = (w.agents[e.agent] ||= newAgent(e.agent, e.project));
  if (e.t) { a.lastAt = Math.max(a.lastAt, e.t); a.startedAt ||= e.t; if (w.rooms[e.project]) w.rooms[e.project].lastAt = Math.max(w.rooms[e.project].lastAt || 0, e.t); }
  switch (e.kind) {
    case 'report': break;
    case 'join': Object.assign(a, { kind: e.role, type: e.type || '', parent: e.parent || null, title: e.title || a.title, spawnId: e.spawnId || null }); break;
    case 'status': a.status = e.status; if (e.status === 'done' || e.status === 'asleep') { a.action = null; a.open = {}; a.ask = null; } break;
    case 'host': a.host = e.host; break;
    case 'context': noteUse(a, e); break;
    case 'compact': noteCompact(w, a, e); push(a, e.t, 'note', 'Compacted this chat to make room.'); break;
    case 'title': a.title = e.text; break;
    case 'task': a.task ||= e.text; break;
    case 'prompt':
      a.goal = ''; a.did = null; a.turn = newTurn(e.t);
      // A new request: the last report is filed away, or stays at hand when this carries on from it.
      if (e.from === 'you') for (const r of w.rooms[e.project]?.reports || []) if (r.agent === e.agent && r.at !== 'bin') r.at = followsUp(e.text, r) ? 'desk' : 'bin';
      a.task = e.text; a.resting = false; a.ask = null; a.action = null; a.open = {}; push(a, e.t, e.from === 'you' ? 'you' : 'brief', e.text); break;
    case 'aside': a.resting = false; push(a, e.t, 'you', e.text); break;
    case 'wake': a.resting = false; break;
    case 'think': a.resting = false; a.action = { verb: 'think', label: 'thinking it over', place: 'desk', since: e.t }; break;
    case 'say': a.say = e.text; a.full = e.full || e.text; a.goal = goalOf(e.text); a.action = { verb: 'talk', label: 'writing you an update', place: 'desk', since: e.t }; push(a, e.t, 'say', e.full || e.text); break;
    case 'tool': {
      a.resting = false; const n = countLines(e.lines), turn = (a.turn ||= newTurn(e.t)); turn.actions++; a.open[e.id] = { tool: e.tool, t: e.t, verb: e.verb, label: e.label, file: e.file, note: e.note, n };
      if (e.file && (e.verb === 'edit' || e.verb === 'write')) { const f = (turn.files[e.file] ||= { add: 0, del: 0 }); f.add += n.add; f.del += n.del; }
      a.action = { verb: e.verb, label: e.label, place: e.place, dir: e.dir, file: e.file, tool: e.tool, id: e.id, since: e.t };
      a.counts.actions++; if (COUNT[e.verb]) a.counts[COUNT[e.verb]]++;
      push(a, e.t, 'act', e.label); for (const [k, s] of e.lines || []) push(a, e.t, k, s);
      // The GitHub servers and the mailbox remember what went through them.
      const room = w.rooms[e.project]; if (room && (e.place === 'git' || e.place === 'mail')) { const log = ((room.log ||= {})[e.place] ||= []); log.push({ t: e.t, agent: e.agent, label: e.label, note: e.note }); if (log.length > 40) log.shift(); }
      if (!e.file) break;
      if (e.verb === 'edit' || e.verb === 'write') { a.files = [e.file, ...a.files.filter((f) => f !== e.file)].slice(0, 12); }
      const key = `${e.project}\n${e.file}`; const last = w.files[key];
      const out = [];
      if (last && last.agent !== e.agent && w.agents[last.agent] && e.t - last.t < HANDOFF_MS && !last.seen.includes(e.agent)) {
        last.seen.push(e.agent);
        out.push({ t: e.t, project: e.project, agent: e.agent, kind: 'handoff', from: last.agent, file: e.file });
      }
      if (e.verb === 'edit' || e.verb === 'write') w.files[key] = { agent: e.agent, t: e.t, seen: last?.agent === e.agent ? last.seen : [e.agent] };
      return out;
    }
    case 'result': {
      const was = a.open[e.id]; delete a.open[e.id];
      { const text = outcome(was, e); if (text) { a.did = { t: e.t, text, ok: e.ok }; if (e.tally && was.verb === 'test' && a.turn) a.turn.tests = e.tally; if (was.note && e.ok) a.turn?.commits.push(was.note); } }
      if (a.ask?.id === e.id) a.ask = null;
      if (was && !['Read', 'Edit', 'Write'].includes(was.tool) || !e.ok) for (const [k, s] of e.lines || []) push(a, e.t, k, s);
      break;
    }
    case 'ask': a.ask = { id: e.id, text: e.text }; push(a, e.t, 'note', e.text); break;
    case 'delegate': push(a, e.t, 'note', `Gave ${e.to === 'general-purpose' ? 'a helper' : e.to} a task: ${e.desc}`); break;
    case 'message': push(a, e.t, 'note', `Told a teammate: ${e.text}`); break;
    case 'handback': a.say = a.full = e.text; w.agents[a.parent]?.turn?.helpers.push({ title: a.title, text: e.text }); push(a, e.t, 'note', `Handed in results: ${e.text}`); break;
    case 'rest': a.resting = true; a.action = null; a.open = {}; if (a.kind === 'leader' && !e.interrupted && writeReport(w, a, e.t)) return [{ t: e.t, project: e.project, agent: e.agent, kind: 'report' }]; break;
  }
  return [];
}

const QUICK = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
/** Permission prompts are not logged. An edit that has not finished after a while is the best available hint. */
export const maybeNeedsOk = (a, now, ms = 12e3) => a.status === 'busy' && Object.values(a.open).some((o) => QUICK.has(o.tool) && o.t && now - o.t > ms);
