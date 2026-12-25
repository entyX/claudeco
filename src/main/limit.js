// The most helpers a chat may have working at once. Claude Code has no setting for this, so the office adds one small
// rule (a hook) to its settings file, which Claude Code runs before a helper starts. Choosing "No limit" takes it out again.
import fs from 'node:fs'; import path from 'node:path';

export const MOST = 20; const EVENTS = { PreToolUse: 'Agent|Task', SubagentStart: '', SubagentStop: '', PostToolUse: 'TaskStop|KillShell' };
const at = (home, on) => { const dir = path.join(home, '.claude', 'claude-office'); return { dir, script: path.join(dir, on === 'win32' ? 'helper-limit.mjs' : 'helper-limit.sh'), max: path.join(dir, 'helper-limit'), backup: path.join(dir, 'settings-before.json'), settings: path.join(home, '.claude', 'settings.json') }; };

/** Anything unexpected lets the helper start: a broken rule must never get in the way of work. */
const SCRIPT = `#!/bin/sh
# Added by Claude Office: limits how many helpers one chat has working at once.
# To remove it, choose "No limit" in Claude Office's settings.
here=$(cd "$(dirname "$0")" && pwd) || exit 0
max=$(cat "$here/helper-limit" 2>/dev/null); case "$max" in ''|*[!0-9]*) exit 0;; esac
in=$(cat)
get() { printf '%s' "$in" | grep -oE "\\"$1\\" *: *\\"[^\\"\\\\\\\\]*\\"" | head -1 | sed -E 's/^"[^"]*" *: *"//; s/"$//'; }
event=$(get hook_event_name); chat=$(get session_id); case "$chat" in ''|*[!A-Za-z0-9-]*) exit 0;; esac
d="$here/working/$chat"; mkdir -p "$d" 2>/dev/null || exit 0
n=0; until mkdir "$d/.lock" 2>/dev/null; do n=$((n+1)); [ $n -gt 40 ] && { rmdir "$d/.lock" 2>/dev/null; break; }; sleep 0.05; done
trap 'rmdir "$d/.lock" 2>/dev/null' EXIT
who=$(get agent_id)
case "$event" in
  SubagentStart) first=$(ls -tr "$d" 2>/dev/null | grep '^asked-' | head -1); [ -n "$first" ] && rm -f "$d/$first"; [ -n "$who" ] && : > "$d/on-$who";;
  SubagentStop) [ -n "$who" ] && rm -f "$d/on-$who";;
  PostToolUse) t=$(get task_id); [ -n "$t" ] && rm -f "$d/on-$t";;
  PreToolUse)
    log=$(get transcript_path); logs="\${log%.jsonl}/subagents"
    # A helper that was cut off never says goodbye: forget it once its log has been still for ten minutes.
    for id in $(cd "$d" && find . -name 'on-*' -mmin +10 2>/dev/null | sed 's#^./on-##'); do [ -n "$(find "$logs/agent-$id.jsonl" -mmin -10 2>/dev/null)" ] || rm -f "$d/on-$id"; done
    find "$d" -name 'asked-*' -mmin +1 -exec rm -f {} + 2>/dev/null
    now=$(ls "$d" | grep -cE '^(on|asked)-')
    if [ "$now" -ge "$max" ]; then
      printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"The person set a limit of %s helper(s) working at once, and %s already are. Do not retry now: wait for one to finish, or do this part yourself."}}' "$max" "$now"
    else : > "$d/asked-$(get tool_use_id)"; fi;;
esac
exit 0
`;
/** The same rule for Windows, which has none of the small Unix tools the one above is made of. Node is there, as the office needs it to be installed. */
const SCRIPT_JS = `// Added by Claude Office: limits how many helpers one chat has working at once.
// To remove it, choose "No limit" in Claude Office's settings.
import fs from 'node:fs'; import path from 'node:path';
const here = import.meta.dirname, rm = (f) => fs.rmSync(f, { force: true }), age = (f) => { try { return Date.now() - fs.statSync(f).mtimeMs; } catch { return Infinity; } };
try {
  const max = Number(fs.readFileSync(path.join(here, 'helper-limit'), 'utf8')), e = JSON.parse(fs.readFileSync(0, 'utf8')); const id = (x) => (/^[\\w-]+$/.test(x || '') ? x : null), chat = id(e.session_id), who = id(e.agent_id);
  if (Number.isInteger(max) && max > 0 && chat) {
    const d = path.join(here, 'working', chat), lock = path.join(d, '.lock'), all = (pre) => fs.readdirSync(d).filter((n) => n.startsWith(pre)); fs.mkdirSync(d, { recursive: true });
    for (let n = 0; ; n++) { try { fs.mkdirSync(lock); break; } catch { if (n > 40) break; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); } }
    try {
      if (e.hook_event_name === 'SubagentStart') { const first = all('asked-').sort((a, b) => age(path.join(d, b)) - age(path.join(d, a)))[0]; if (first) rm(path.join(d, first)); if (who) fs.writeFileSync(path.join(d, 'on-' + who), ''); }
      else if (e.hook_event_name === 'SubagentStop') { if (who) rm(path.join(d, 'on-' + who)); }
      else if (e.hook_event_name === 'PostToolUse') { const t = id(e.tool_input?.task_id); if (t) rm(path.join(d, 'on-' + t)); }
      else if (e.hook_event_name === 'PreToolUse') {
        // A helper that was cut off never says goodbye: forget it once its log has been still for ten minutes.
        const logs = path.join(String(e.transcript_path || '').replace(/\\.jsonl$/, ''), 'subagents');
        for (const n of all('on-')) if (age(path.join(d, n)) > 6e5 && age(path.join(logs, 'agent-' + n.slice(3) + '.jsonl')) > 6e5) rm(path.join(d, n)); for (const n of all('asked-')) if (age(path.join(d, n)) > 6e4) rm(path.join(d, n));
        const now = all('on-').length + all('asked-').length;
        if (now >= max) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'The person set a limit of ' + max + ' helper(s) working at once, and ' + now + ' already are. Do not retry now: wait for one to finish, or do this part yourself.' } }));
        else fs.writeFileSync(path.join(d, 'asked-' + (id(e.tool_use_id) || Date.now())), '');
      }
    } finally { fs.rmSync(lock, { recursive: true, force: true }); }
  }
} catch { /* anything unexpected lets the helper start */ }
`;
const quote = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
const NAME = /claude-office\/helper-limit\.(sh|mjs)/, ours = (h) => typeof h?.command === 'string' && NAME.test(h.command);
/** Claude Code on Windows runs this through Git Bash or PowerShell. Forward slashes suit both. */
const run = (script, on) => (on === 'win32' ? `node "${script.replace(/\\/g, '/')}"` : `sh ${quote(script)}`);
/** The settings without the office's own rule. Everything else is left exactly as it was. */
function without(s) { const hooks = {}; for (const [k, list] of Object.entries(s.hooks || {})) { const l = Array.isArray(list) ? list.map((g) => (Array.isArray(g?.hooks) && g.hooks.some(ours) ? { ...g, hooks: g.hooks.filter((h) => !ours(h)) } : g)).filter((g) => !Array.isArray(g?.hooks) || g.hooks.length) : list; if (!Array.isArray(l) || l.length || !list.length) hooks[k] = l; } const out = { ...s, hooks }; if (!Object.keys(hooks).length) delete out.hooks; return out; }

export function readLimit(home, on = process.platform) { const p = at(home, on); try { const n = +fs.readFileSync(p.max, 'utf8'); return Number.isInteger(n) && n > 0 && NAME.test(JSON.stringify(JSON.parse(fs.readFileSync(p.settings, 'utf8')).hooks || {})) ? n : null; } catch { return null; } }
/** @param n how many at once, or null for no limit */
export function setLimit(home, n, on = process.platform) {
  if (n !== null && !(Number.isInteger(n) && n > 0 && n <= MOST)) throw new Error('Choose a number from the list.'); const p = at(home, on); let raw = null, s = {};
  try { raw = fs.readFileSync(p.settings, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw new Error('Claude Code’s settings can’t be read, so nothing was changed.'); }
  if (raw?.trim()) { try { s = JSON.parse(raw); } catch { s = null; } if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('Claude Code’s settings file has a mistake in it, so nothing was changed.'); }
  const next = without(s);
  if (n !== null) { fs.mkdirSync(p.dir, { recursive: true }); if (raw !== null && !fs.existsSync(p.backup)) fs.writeFileSync(p.backup, raw, { mode: 0o600 }); fs.writeFileSync(p.script, on === 'win32' ? SCRIPT_JS : SCRIPT, { mode: 0o755 }); fs.writeFileSync(p.max, String(n)); next.hooks = { ...next.hooks }; for (const [k, matcher] of Object.entries(EVENTS)) next.hooks[k] = [...(next.hooks[k] || []), { ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command: run(p.script, on), timeout: 5 }] }]; }
  const text = `${JSON.stringify(next, null, 2)}\n`; if (raw === null && n === null) return null;
  if (JSON.stringify(next) !== JSON.stringify(s)) { let real = p.settings; try { real = fs.realpathSync(p.settings); } catch { fs.mkdirSync(path.dirname(real), { recursive: true }); } const mode = raw === null ? 0o600 : fs.statSync(real).mode & 0o777; fs.writeFileSync(`${real}.office-tmp`, text, { mode }); fs.renameSync(`${real}.office-tmp`, real); }
  if (n === null) { for (const f of [p.script, p.max]) fs.rmSync(f, { force: true }); fs.rmSync(path.join(p.dir, 'working'), { recursive: true, force: true }); } return n;
}
