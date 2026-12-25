// What a Claude did for each thing it was asked: kept while it works, then written up as a report for the reports table.
import { base } from './describe.js';

const KEEP = 20;
export const newTurn = (t) => ({ t, actions: 0, files: {}, tests: null, commits: [], helpers: [], parts: [] });
/** Counts changed lines from what the log shows of an edit, including the part that was cut short. */
export function countLines(lines = []) { const n = { add: 0, del: 0 }; let last = null; for (const [k, s] of lines) { if (k === 'add' || k === 'del') { n[k]++; last = k; } else if (k === 'dim' && last) n[last] += +(/(\d+) more/.exec(s)?.[1] || 0); } return n; }
/** How a test run went, from its output. Null when it does not say. */
export function tally(text) {
  const last = (...res) => { let v = null, at = -1; for (const re of res) for (const m of String(text).matchAll(re)) if (m.index >= at) { at = m.index; v = +m[1]; } return v; };
  const pass = last(/(\d+) pass(?:ed|ing)?\b/gi, /\bpass(?:ed)?:?\s+(\d+)\b/gi), fail = last(/(\d+) fail(?:ed|ing|ures?)?\b/gi, /\bfail(?:ed|ures?)?:?\s+(\d+)\b/gi); if (pass === null && fail === null) return null;
  return fail ? `${fail} failed${pass ? `, ${pass} passed` : ''}` : pass ? `all ${pass} passed` : null;
}

const ODD = { running: 'ran', building: 'built', writing: 'wrote', reading: 'read', finding: 'found', taking: 'took', making: 'made', getting: 'got', setting: 'set', putting: 'put', seeing: 'saw', showing: 'showed', sending: 'sent', bringing: 'brought', splitting: 'split', cutting: 'cut', keeping: 'kept', letting: 'let', doing: 'did', going: 'went', starting: 'started', drawing: 'drew', beginning: 'began', resetting: 'reset', telling: 'told', giving: 'gave', rebuilding: 'rebuilt', rewriting: 'rewrote', leaving: 'left', hiding: 'hid', choosing: 'chose', undoing: 'undid', redoing: 'redid', trying: 'tried' };
/** "checking the logs, and tidy up" becomes "Checked the logs". */
export function past(label) { const s = String(label || '').split(/,| and (?=[a-z]+ )| then /)[0].trim(), m = /^([a-z]+ing)\b(.*)$/i.exec(s); if (!m) return s.charAt(0).toUpperCase() + s.slice(1); const g = m[1].toLowerCase(), v = ODD[g] || (/[^aeiou]ying$/.test(g) ? g.slice(0, -4) + 'ied' : g.slice(0, -3) + 'ed'); return v.charAt(0).toUpperCase() + v.slice(1) + m[2]; }
/** What finishing one step achieved, in words. Null for steps that only looked at something. */
export function outcome(was, e) {
  if (!was || e.denied) return null; if (!e.ok) return ['run', 'test', 'edit', 'write', 'git'].includes(was.verb) ? `That didn’t work: ${was.label}` : null; const n = was.n || {};
  if (!was.file && (was.verb === 'edit' || was.verb === 'write')) return past(was.label);
  if (was.verb === 'edit') return `Changed ${base(was.file)}${n.add || n.del ? ` (${[n.add && `+${n.add}`, n.del && `−${n.del}`].filter(Boolean).join(' ')})` : ''}`;
  if (was.verb === 'write') return `Wrote ${base(was.file)}${n.add ? ` (${n.add} ${n.add === 1 ? 'line' : 'lines'})` : ''}`;
  if (was.verb === 'test') return e.tally ? `${past(was.label)}: ${e.tally}` : past(was.label);
  if (was.verb === 'git') return was.note ? `Saved a commit: ${was.note}` : past(was.label); return was.verb === 'run' && !e.launched ? past(was.label) : null;
}

/** Writes up a finished job, or adds to its report when the same job carries on after a break. Small talk gets no report. */
export function writeReport(w, a, t) {
  const turn = a.turn, room = w.rooms[a.project], text = a.full || a.say; if (!room || !turn?.actions || !text) return null; const list = (room.reports ||= []), id = `${a.id}:${turn.t}`; if (turn.parts.at(-1) !== text) turn.parts.push(text); if (turn.parts.length > 5) turn.parts.shift();
  let r = list.find((x) => x.id === id); if (!r) { for (const x of list) if (x.agent === a.id) x.at = 'bin'; list.push(r = { id, agent: a.id, asked: turn.t, at: 'table' }); if (list.length > KEEP) list.shift(); }
  return Object.assign(r, { t, at: 'table', ask: a.task, text: turn.parts.join('\n\n'), files: Object.entries(turn.files).map(([file, n]) => ({ file, ...n })), tests: turn.tests, commits: [...turn.commits], helpers: [...turn.helpers] });
}
const COMMON = new Set('about after again also another because before being could does doing dont done from have into just know like look made make many more much need next only other over please really right same should show some something still that thats them then there these they thing things this those want well what when where which while will with work would your youre claude'.split(' '));
const words = (s) => new Set((String(s).toLowerCase().match(/[a-z][a-z'’-]{3,}/g) || []).map((x) => x.replace(/['’]/g, '').replace(/(ing|ed|es|s)$/, '')).filter((x) => x.length > 2 && !COMMON.has(x)));
/** Whether a new request carries on from the last report, so it is worth having at hand. */
export function followsUp(text, r) {
  if (!text || !r) return false; const s = String(text).toLowerCase(); if (r.files.some((f) => s.includes(base(f.file).toLowerCase()))) return true;
  if (/^(no|nope|good|great|nice|ok(ay)?|perfect|almost|cool|love|yes|yeah)\b.*\b(but|now|also|can|make|and)\b/.test(s) || /\b(undo|revert|instead|go back|you (just )?(did|made|changed|broke|forgot|missed)|u (just )?(did|made|changed|broke|forgot|missed)|the report|last time|still (not|doesnt|doesn’t|doesn't|isnt|broken))\b/.test(s)) return true;
  const mine = words(`${r.ask} ${r.text.slice(0, 1500)}`), said = [...words(text)], same = said.filter((x) => mine.has(x)).length; return same >= 2 && same >= said.length * 0.3;
}
/** A turn in one sentence: what was changed, tested, saved and handed in. */
export function soFar(turn) {
  if (!turn) return ''; const f = Object.keys(turn.files).map(base), out = []; if (f.length) out.push(`changed ${f.length < 3 ? f.join(' and ') : `${f[0]}, ${f[1]} and ${f.length - 2} more ${f.length === 3 ? 'file' : 'files'}`}`);
  if (turn.tests) out.push(`ran the tests (${turn.tests})`); if (turn.commits.length) out.push(turn.commits.length === 1 ? 'saved a commit' : `saved ${turn.commits.length} commits`); if (turn.helpers.length) out.push(`got ${turn.helpers.length === 1 ? 'a result' : `${turn.helpers.length} results`} from ${turn.helpers.length === 1 ? 'a helper' : 'helpers'}`);
  return out.length ? out.join(', ').replace(/, ([^,]*)$/, ' and $1') : ''; }
