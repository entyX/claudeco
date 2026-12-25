// One transcript line in, zero or more office events out. Pure and forgiving: bad lines give [].
import { describeTool, clip } from './describe.js';
import { redact } from './redact.js';
import { tally } from './reports.js';

const LINE = 160;
const lines = (kind, text, max) => {
  const all = redact(text).replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '').replace(/\t/g, '  ').split(/\r?\n/).filter((l) => l.trim());
  const out = all.slice(0, max).map((l) => [kind, l.length > LINE ? l.slice(0, LINE - 1) + '…' : l]);
  if (all.length > max) out.push(['dim', `… ${all.length - max} more lines`]);
  return out;
};
const textOf = (content) => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
};
/** Removes harness-added tags so only what the person typed is left. */
export function cleanPrompt(raw) {
  return String(raw || '')
    .replace(/<(system-reminder|ide_opened_file|ide_selection|local-command-caveat|local-command-stdout|command-message|command-args|task-notification)\b[^>]*>[\s\S]*?<\/\1>/g, ' ')
    .replace(/<command-name>([\s\S]*?)<\/command-name>/g, '$1')
    .replace(/<\/?pasted_content[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** What the office says when the person wants a waiting message read now. It isn't something they wrote. */
export const CARRY_ON = 'I stopped that step so you would see my message. Take it into account, then carry on with what you were doing.';
const OWN = /^\/(compact|clear|context|usage|cost|model|config|status|effort|fast|rename|autocompact)\b/;

function toolLines(name, input) {
  if (name === 'Bash') return lines('cmd', input.command, 6);
  if (name === 'Edit') return [...lines('del', input.old_string, 14), ...lines('add', input.new_string, 24)];
  if (name === 'Write') return lines('add', input.content, 24);
  return [];
}

/**
 * @param {string} line
 * @param {{project:string, agent:string, helper?:boolean}} ctx
 */
export function parseLine(line, ctx) {
  let d; try { d = JSON.parse(line); } catch { return []; }
  if (!d || typeof d !== 'object') return [];
  const t = Date.parse(d.timestamp) || 0;
  const ev = (kind, more) => ({ t, project: ctx.project, agent: ctx.agent, kind, ...more });

  if (d.type === 'ai-title' && d.aiTitle) return [ev('title', { text: clip(redact(d.aiTitle), 80) })];
  if (d.type === 'last-prompt' && d.lastPrompt) { const text = cleanPrompt(d.lastPrompt); return text ? [ev('task', { text: clip(redact(text), 400) })] : []; }
  if (d.type === 'system' && d.subtype === 'compact_boundary') { const m = d.compactMetadata || {}; return [ev('compact', { trigger: m.trigger === 'auto' ? 'auto' : 'manual', pre: +m.preTokens || 0, post: +m.postTokens || 0 })]; }
  // Something the person wrote while Claude was working. Claude reads it at its next step, inside the same turn.
  if (d.type === 'attachment' && d.attachment?.type === 'queued_command') { const q = d.attachment; if (q.commandMode !== 'prompt' || (q.origin?.kind && q.origin.kind !== 'human') || d.isMeta || ctx.helper) return []; const text = cleanPrompt(textOf(q.prompt)); return text && text !== CARRY_ON && !OWN.test(text) ? [ev('aside', { text: clip(redact(text), 400) })] : []; }
  const msg = d.message;
  if (!msg || typeof msg !== 'object' || (d.type !== 'user' && d.type !== 'assistant')) return [];
  const blocks = Array.isArray(msg.content) ? msg.content.filter((b) => b && typeof b === 'object') : [];

  if (d.type === 'user') {
    const results = blocks.filter((b) => b.type === 'tool_result');
    if (results.length) {
      return results.map((b) => {
        const text = textOf(b.content);
        const r = d.toolUseResult && typeof d.toolUseResult === 'object' ? d.toolUseResult : {};
        return ev('result', { id: b.tool_use_id, ok: !b.is_error, denied: !!d.toolDenialKind, lines: lines(b.is_error ? 'err' : 'out', text, 5), tally: tally(text.slice(-6000)) || undefined, agentId: typeof r.agentId === 'string' ? r.agentId : undefined, launched: r.status === 'async_launched' });
      });
    }
    if (d.isCompactSummary) return [];
    const raw = textOf(msg.content);
    if (raw.startsWith('[Request interrupted')) return [ev('rest', { interrupted: true })];
    if (d.isMeta && !(ctx.helper && d.origin?.kind === 'coordinator')) return [];
    const text = cleanPrompt(raw);
    // Commands Claude Code runs by itself are not a task for anyone.
    if (OWN.test(text)) return []; if (text === CARRY_ON) return [ev('wake', {})];
    if (!text) return d.origin?.kind === 'task-notification' ? [ev('wake', {})] : [];
    return [ev('prompt', { text: clip(redact(text), 400), from: ctx.helper ? 'leader' : 'you' })];
  }

  const out = []; const u = msg.usage;
  // How full the chat is: everything the last reply had to read.
  if (!ctx.helper && u && msg.model !== '<synthetic>') { const used = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); if (used) out.push(ev('context', { used, model: String(msg.model || '') })); }
  for (const b of blocks) {
    if (b.type === 'thinking') out.push(ev('think', {}));
    else if (b.type === 'text' && b.text?.trim()) {
      out.push(ev('say', { text: clip(redact(b.text), 600), full: redact(b.text).trim().slice(0, 6000) }));
      if (msg.stop_reason === 'end_turn' || msg.stop_reason === 'stop_sequence') out.push(ev('rest', {}));
    } else if (b.type === 'tool_use') {
      const input = b.input && typeof b.input === 'object' ? b.input : {};
      const what = describeTool(b.name, input);
      out.push(ev('tool', { id: b.id, tool: b.name, ...what, label: redact(what.label), note: what.note && redact(what.note), lines: toolLines(b.name, input) }));
      if (b.name === 'Agent' || b.name === 'Task') out.push(ev('delegate', { id: b.id, to: input.subagent_type || 'general-purpose', desc: clip(redact(input.description), 80), brief: clip(redact(input.prompt), 240) }));
      if (b.name === 'SendMessage') out.push(ev('message', { to: String(input.to || input.recipient || ''), text: clip(redact(input.summary || input.message || input.content), 140) }));
      if (b.name === 'SubagentHandback') out.push(ev('handback', { text: clip(redact(input.message), 240) }));
      if (b.name === 'AskUserQuestion') out.push(ev('ask', { id: b.id, text: clip(redact(input.questions?.[0]?.question || 'I have a question for you.'), 200) }));
      if (b.name === 'ExitPlanMode') out.push(ev('ask', { id: b.id, text: 'I have a plan ready for you to look at.' }));
    }
  }
  return out;
}
