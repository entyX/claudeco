// Runs a chat from the office, using the person's own Claude Code through the official Agent SDK.
// A chat is only ever run here when it is not open anywhere else, because two copies would mix up its messages.
import { randomUUID } from 'node:crypto';
import { CARRY_ON } from '../core/transcript.js';

const REST = 3 * 60e3; // after this long with nothing to do, let go of the chat so it can be opened elsewhere
const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}\n… and ${(s.length - n).toLocaleString('en-US')} more characters` : s);
/** What someone is being asked to allow, in full enough detail to decide. */
export function explain(tool, input = {}, title) {
  const detail = tool === 'Bash' || tool === 'PowerShell' ? input.command : tool === 'Edit' ? `${input.file_path}\n\n- ${input.old_string}\n+ ${input.new_string}` : tool === 'Write' ? `${input.file_path}\n\n${input.content}` : input.file_path || input.url || JSON.stringify(input, null, 1);
  const does = { Bash: 'run a command', PowerShell: 'run a command', Edit: 'change a file', Write: 'write a file', Read: 'read a file', WebFetch: 'open a web page', WebSearch: 'search the web', ExitPlanMode: 'start on this plan' }[tool] || `use ${tool.replace(/^mcp__/, '').replace(/_+/g, ' ')}`;
  return { what: title && title.length < 90 ? title : `The king wants to ${does}`, detail: cut(String(tool === 'ExitPlanMode' ? input.plan || detail : detail ?? ''), 6000) };
}

export class Captain {
  /** @param o {{query:()=>Promise<Function>, bin:string|null, tell:(state:object)=>void, rest?:number, auto?:()=>boolean, team?:()=>string}} `auto` says whether Claude Code's auto mode decides instead of the person, `team` is what a captain should know about who was hired */
  constructor({ query, bin, tell, rest = REST, auto = () => false, team = () => '' }) { Object.assign(this, { query, bin, tell, rest, auto, team }); this.runs = new Map(); }
  get mode() { return this.auto() ? 'auto' : 'default'; }
  /** Brings a running chat to the mode the person chose. Going back to asking must work, so a chat that refuses is closed. */
  async #tune(r) { const want = this.mode; if (r.mode === want) return; try { const now = await r.q.setPermissionMode(want); r.mode = now?.mode || want; } catch { r.mode = null; } if (r.mode === want) return; if (want === 'default') { this.close(r.id); throw new Error('That chat couldn’t go back to asking first, so it was stopped. Send your message again.'); } r.mode = want; this.#tell(r, { error: 'Auto mode isn’t available for this chat, so it still asks first.' }); }
  /** The setting changed: chats that are already running follow it too. */
  retune() { return Promise.allSettled([...this.runs.values()].map((r) => this.#tune(r))); }
  has(id) { return this.runs.has(id); }
  get busy() { return [...this.runs.values()].some((r) => r.state !== 'idle'); }
  state(id) { const r = this.runs.get(id); return r ? { id, state: r.state, ask: r.ask ? r.ask.shown : null, commands: r.commands } : { id, state: 'off', ask: null }; }
  #tell(r, more) { this.tell({ ...this.state(r.id), ...more }); }

  /**
   * @param o `copy` carries on in a new chat that remembers everything `resume` had said so far, and leaves that one alone. `agent` is the helper who runs the chat instead of a captain.
   * @returns {Promise<string>} the chat's id, new for a new chat and for a copy
   */
  async send({ resume, cwd, content, copy = false, agent }) {
    let r = !copy && resume && this.runs.get(resume); if (!r) r = await this.#open(resume, cwd, copy, agent); else await this.#tune(r);
    clearTimeout(r.nap); r.state = 'busy'; r.inbox.push({ type: 'user', message: { role: 'user', content }, parent_tool_use_id: null }); r.wake?.(); this.#tell(r); return r.id;
  }
  async #open(resume, cwd, copy, agent) {
    if (!this.bin) throw new Error('Claude Code isn’t installed on this computer, so the office can’t send messages.');
    const query = await this.query(), mode = this.mode, fork = !!(resume && copy), team = agent ? '' : this.team(); const r = { mode, id: (!fork && resume) || randomUUID(), inbox: [], state: 'busy', ask: null, waiting: [], commands: null, closed: false }; this.runs.set(r.id, r);
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_|ELECTRON_)/.test(k)));
    const mail = (async function* () { while (!r.closed) { while (r.inbox.length) yield r.inbox.shift(); await new Promise((go) => { r.wake = go; }); } })();
    r.q = query({ prompt: mail, options: { ...(resume ? { resume } : {}), ...(fork ? { forkSession: true } : {}), ...(r.id === resume ? {} : { sessionId: r.id }), ...(agent ? { agent } : {}), cwd, env, pathToClaudeCodeExecutable: this.bin, permissionMode: mode, askWhenAutoModeCannotCheck: true, systemPrompt: { type: 'preset', preset: 'claude_code', ...(team ? { append: team } : {}) }, settingSources: ['user', 'project', 'local'], stderr: () => {}, canUseTool: (tool, input, o) => this.#ask(r, tool, input, o) } });
    r.q.supportedCommands?.().then((c) => { r.commands = c.map((x) => ({ name: x.name, about: String(x.description || '').slice(0, 160), from: x.builtin ? 'claude' : 'skill' })); this.#tell(r); }).catch(() => {});
    this.#follow(r); return r;
  }
  async #follow(r) {
    let error = null;
    try {
      for await (const m of r.q) {
        if (m.type === 'system' && m.subtype === 'status' && m.status === 'compacting') { r.state = 'compacting'; this.#tell(r); }
        else if (m.type === 'system' && m.subtype === 'compact_boundary') { r.packed = true; r.state = 'busy'; this.#tell(r, { compacted: true }); }
        // A message that came in just as the last answer ended starts a new turn by itself.
        else if (m.type === 'assistant' && r.state === 'idle') { clearTimeout(r.nap); r.state = 'busy'; this.#tell(r); }
        // Cut short on purpose: what the person wrote is read next, in a turn of its own.
        else if (m.type === 'result' && r.nudged) { r.nudged = false; this.#tell(r); }
        else if (m.type === 'result') { const stopped = r.stopped; r.stopped = false; const said = typeof m.result === 'string' ? m.result : ''; r.state = 'idle'; const nothing = r.wantsCompact && !r.packed; this.#tell(r, m.is_error && !stopped ? { error: said || (m.errors || []).join(' ') || 'Something went wrong with that message.' } : { reply: m.num_turns ? null : said || null, nothing }); r.packed = r.wantsCompact = false; this.#sleep(r); }
      }
    } catch (e) { error = String(e?.message || e); }
    clearTimeout(r.nap); this.runs.delete(r.id); for (const w of [r.ask, ...r.waiting]) w?.done({ behavior: 'deny', message: 'The office closed.' }); this.tell({ id: r.id, state: 'off', ask: null, error: r.closed ? null : error });
  }
  #sleep(r) { clearTimeout(r.nap); r.nap = setTimeout(() => this.close(r.id), this.rest); r.nap.unref?.(); }
  #ask(r, tool, input, o) {
    return new Promise((done) => {
      const questions = tool === 'AskUserQuestion' && Array.isArray(input.questions) ? input.questions : null; const once = o.suggestions?.map((s) => ({ ...s, destination: 'session' })); const key = randomUUID();
      const w = { key, input, once, done: (v) => { if (r.ask === w) { r.ask = r.waiting.shift() || null; this.#tell(r); } else r.waiting = r.waiting.filter((x) => x !== w); done(v); }, shown: questions ? { key, questions: questions.map((q) => ({ question: String(q.question), many: !!q.multiSelect, options: (q.options || []).map((x) => ({ label: String(x.label), about: String(x.description || '') })) })) } : { key, ...explain(tool, input, o.title), always: !!once?.length && !o.autoModeUnchecked } };
      o.signal?.addEventListener('abort', () => w.done({ behavior: 'deny', message: 'Cancelled.' })); if (r.ask) r.waiting.push(w); else { r.ask = w; this.#tell(r); }
    });
  }
  /** @param how 'yes' | 'always' | 'no' | {answers} */
  answer(id, key, how) {
    const w = this.runs.get(id)?.ask; if (!w || w.key !== key) return false;
    if (how?.answers) w.done({ behavior: 'allow', updatedInput: { ...w.input, answers: how.answers } }); else if (how === 'yes' || how === 'always') w.done({ behavior: 'allow', updatedInput: w.input, ...(how === 'always' && w.once ? { updatedPermissions: w.once } : {}) }); else w.done({ behavior: 'deny', message: 'The person said no to this. Ask them what they would like instead.' }); return true;
  }
  async compact({ resume, cwd }) { const id = await this.send({ resume, cwd, content: '/compact' }); const r = this.runs.get(id); if (r) { r.wantsCompact = true; r.packed = false; } return id; }
  /** One short answer from a small, separate Claude. It has no tools, saves nothing, and never touches a chat. */
  async quick(role, notes, cwd, patience = 45e3) {
    if (!this.bin) throw new Error('Claude Code isn’t installed on this computer.'); const query = await this.query(), stop = new AbortController(), t = setTimeout(() => stop.abort(), patience); const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_|ELECTRON_)/.test(k)));
    try { for await (const m of query({ prompt: notes, options: { model: 'haiku', cwd, env, pathToClaudeCodeExecutable: this.bin, systemPrompt: role, tools: [], maxTurns: 1, persistSession: false, settingSources: [], strictMcpConfig: true, abortController: stop, stderr: () => {} } })) if (m.type === 'result') { if (m.is_error || !m.result) throw new Error('No answer'); return String(m.result).trim(); } throw new Error('No answer'); } finally { clearTimeout(t); }
  }
  /** Messages wait until the step it is on has ended, and some steps take many minutes. This ends the step, so they are read at once, and asks it to pick the work up again. */
  async nudge(id) {
    const r = this.runs.get(id); if (!r || r.state !== 'busy') return false; r.nudged = true; for (const w of [r.ask, ...r.waiting]) w?.done({ behavior: 'deny', message: 'The person has written something new. Read that first.' });
    try { await r.q.interrupt(); } catch { r.nudged = false; return false; } if (this.runs.get(id) !== r) return false; r.inbox.push({ type: 'user', message: { role: 'user', content: CARRY_ON }, parent_tool_use_id: null }); r.wake?.(); return true;
  }
  async stop(id) { const r = this.runs.get(id); if (!r) return; r.stopped = r.state !== 'idle'; r.ask?.done({ behavior: 'deny', message: 'The person stopped this.' }); await r.q.interrupt?.().catch(() => {}); }
  close(id) { const r = this.runs.get(id); if (!r) return; r.closed = true; clearTimeout(r.nap); r.wake?.(); try { r.q.close?.(); } catch { /* already gone */ } }
  closeAll() { for (const id of [...this.runs.keys()]) this.close(id); }
}
