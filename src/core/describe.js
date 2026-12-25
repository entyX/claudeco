// Turns a raw tool call into words and a place in the office.
/** The last part of a path from a log, whichever system wrote it. */
export const lastPart = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop();
const base = (p) => lastPart(p) || 'a file';
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

// Gerund for the first word of a Bash description: "Run unit tests" -> "running unit tests".
const DOUBLES = new Set(['run', 'get', 'set', 'put', 'cut', 'stop', 'plan', 'scan', 'trim', 'map', 'strip', 'grep', 'swap', 'zip', 'unzip', 'commit', 'submit', 'drop', 'skip', 'begin', 'reset', 'log', 'tag', 'wrap', 'step', 'debug', 'dig']);
export function gerund(phrase) {
  const s = clip(phrase, 90); const m = /^([A-Za-z]+)(.*)$/s.exec(s);
  if (!m) return s;
  let v = m[1].toLowerCase();
  if (v.endsWith('ing')) return v + m[2];
  if (DOUBLES.has(v)) v += v[v.length - 1] + 'ing';
  else if (v.endsWith('ie')) v = v.slice(0, -2) + 'ying';
  else if (v.endsWith('e') && !/(ee|oe|ye)$/.test(v)) v = v.slice(0, -1) + 'ing';
  else v += 'ing';
  return v + m[2];
}

/** Splits a shell script into simple commands, ignoring quoted text and heredoc bodies. */
export function shellCommands(cmd) {
  let s = String(cmd || '');
  s = s.replace(/<<-?\s*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, ' $3 ');
  s = s.replace(/'[^']*'/g, "''").replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/(^|\s)#[^\n]*/g, '$1');
  return s.split(/&&|\|\||[;\n|]/).map((x) => x.trim().replace(/^(?:\w+=\S*\s+)+/, '').replace(/^(?:sudo|time|then|do|else)\s+/, '')).filter(Boolean);
}

const GIT = /^git(?:\s+(?:-C|-c|--git-dir|--work-tree)\s*\S+)*\s+([a-z-]+)(.*)$/;
const GIT_WORDS = {
  commit: ['saving a commit', 'in'], push: ['pushing work to GitHub', 'in'],
  pull: ['pulling the latest from GitHub', 'out'], fetch: ['fetching from GitHub', 'out'], clone: ['cloning a repo from GitHub', 'out'],
  merge: ['merging branches', 'out'], checkout: ['checking out files', 'out'], switch: ['switching branches', 'out'],
  stash: ['stashing changes', 'in'], restore: ['restoring files', 'out'], 'cherry-pick': ['picking a commit', 'out'], rebase: ['rebasing', 'out'],
};
const LAB = /^(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|build|lint|typecheck|check|e2e)|npx\s+(?:vitest|jest|playwright|tsc|eslint)|node\s+--test|(?:python3?\s+-m\s+)?(?:pytest|unittest)|cargo\s+(?:test|build|check|clippy)|go\s+(?:test|build|vet)|swift\s+(?:test|build)|xcodebuild|make|\.\/gradlew|gradle|mvn|dotnet\s+(?:test|build)|ctest|tsc|jest|vitest|eslint|ruff|mypy)\b/;

function commitMessage(cmd) {
  const s = String(cmd); const here = /commit\b[^\n]*<<-?\s*['"]?(\w+)['"]?\n([^\n]+)/.exec(s); const m = here ? here[2] : /commit\b[^\n]*?\s-[a-z]*m\s*(?:"((?:\\.|[^"\\])*)"|'([^']*)')/.exec(s)?.slice(1).find(Boolean); return m ? clip(m, 90) : undefined;
}
function describeBash(input) {
  const cmds = shellCommands(input.command);
  let git = null, note;
  for (const c of cmds) {
    const m = GIT.exec(c);
    if (m && GIT_WORDS[m[1]]) { const [label, dir] = GIT_WORDS[m[1]]; git = { verb: 'git', label, place: 'git', dir }; if (m[1] === 'commit') note = commitMessage(input.command); if (m[1] === 'push') break; }
    const gh = /^gh\s+(\w+)\s*(\w*)/.exec(c);
    if (gh) git = gh[2] === 'create' ? { verb: 'git', label: `opening a ${gh[1] === 'pr' ? 'pull request' : gh[1]} on GitHub`, place: 'git', dir: 'in' } : { verb: 'git', label: 'checking GitHub', place: 'git', dir: 'out' };
  }
  if (git) return note ? { ...git, note } : git;
  const said = input.description ? gerund(input.description) : '';
  if (cmds.some((c) => LAB.test(c))) return { verb: 'test', label: said || 'running checks', place: 'desk' };
  return { verb: 'run', label: said || `running ${clip(cmds[0] || 'a command', 44)}`, place: 'desk' };
}

/** @returns {{verb:string,label:string,place:'desk'|'git'|'mail',file?:string,dir?:string}} */
export function describeTool(name, input = {}) {
  input = input && typeof input === 'object' ? input : {};
  const f = input.file_path || input.notebook_path;
  switch (name) {
    case 'Bash': case 'PowerShell': return describeBash(input);
    case 'Read': return { verb: 'read', label: `reading ${base(f)}`, place: 'desk', file: f };
    case 'Write': return { verb: 'write', label: `writing ${base(f)}`, place: 'desk', file: f };
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return { verb: 'edit', label: `editing ${base(f)}`, place: 'desk', file: f };
    case 'Grep': return { verb: 'search', label: `searching the code for “${clip(input.pattern, 30)}”`, place: 'desk' };
    case 'Glob': return { verb: 'search', label: `looking for ${clip(input.pattern, 30)} files`, place: 'desk' };
    case 'WebSearch': return { verb: 'web', label: `searching the web for “${clip(input.query, 46)}”`, place: 'mail' };
    case 'WebFetch': { let host = 'a page'; try { host = new URL(input.url).hostname.replace(/^www\./, ''); } catch { /* keep default */ } return { verb: 'web', label: `reading ${host}`, place: 'mail' }; }
    case 'Skill': return { verb: 'study', label: `studying the ${clip(String(input.skill || '').split(':').pop(), 30)} skill`, place: 'desk' };
    case 'TodoWrite': case 'TaskCreate': case 'TaskUpdate': case 'EnterPlanMode': return { verb: 'plan', label: 'updating the plan', place: 'desk' };
    case 'ExitPlanMode': return { verb: 'ask', label: 'showing you a plan', place: 'desk' };
    case 'AskUserQuestion': return { verb: 'ask', label: 'asking you a question', place: 'desk' };
    case 'Agent': case 'Task': return { verb: 'delegate', label: `handing out “${clip(input.description, 40)}”`, place: 'desk' };
    case 'SendMessage': return { verb: 'message', label: 'talking to a teammate', place: 'desk' };
    case 'SubagentHandback': return { verb: 'handback', label: 'handing in the results', place: 'desk' };
    case 'ToolSearch': return { verb: 'search', label: 'getting tools out', place: 'desk' };
    case 'Monitor': case 'TaskOutput': case 'ScheduleWakeup': return { verb: 'wait', label: 'keeping an eye on a task', place: 'desk' };
    default: {
      const mcp = /^mcp__(.+?)__(.+)$/.exec(name || '');
      if (mcp) return { verb: 'app', label: `using ${mcp[1].replace(/^claude_ai_/, '').replace(/[_-]+/g, ' ')}`, place: 'mail' };
      return { verb: 'run', label: `using ${lowerFirst(clip(name, 30))}`, place: 'desk' };
    }
  }
}
export { clip, base };
