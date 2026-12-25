// What a Claude says about itself. Built only from its own log; no AI calls.
import { maybeNeedsOk } from './world.js';
import { clip } from './describe.js';
import { soFar } from './reports.js';

export const plain = (md) => String(md || '').replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|`|^#+\s*|^\s*[-*]\s+|^\s*\d+\.\s+|^>\s*)/gm, '').replace(/\s+/g, ' ').trim();
export function firstSentence(text, max = 170) { const s = plain(text); const m = /^.{12,}?[.!?](?=\s|$)/.exec(s); return clip(m ? m[0] : s, max); }
export const clipTo = clip;
const sentences = (text) => plain(text).match(/[^.!?]+(?:[.!?]+(?=\s|$)|$|[.!?]+)/g)?.reduce((out, s) => { if (out.length && !/[.!?]\s*$/.test(out.at(-1))) out[out.length - 1] += s; else if (out.length && !/^\s/.test(s)) out[out.length - 1] += s; else out.push(s); return out; }, []).map((s) => s.trim()).filter(Boolean) || [];
/** As many whole sentences as fit. */
export function gist(text, max = 150) { const all = sentences(text); let out = ''; for (const s of all) { if (out && out.length + s.length + 1 > max) break; out += (out ? ' ' : '') + s; } return clip(out, max); }
/** What someone is up to in their own words. In a short update the last sentence is about what comes next. */
export function goalOf(text) { const all = sentences(text); return clip((all.length > 1 && all.length < 5 ? all.at(-1) : all[0] || '').replace(/[.:]$/, ''), 110); }
const LOOKING = new Set(['read', 'search', 'think', 'talk', 'wait', 'plan', 'study']);
/** The line over a busy Claude's head: the point of the work rather than the file that happens to be open. */
export const doing = (a) => (!a?.action ? a?.goal || 'getting started' : a.goal && LOOKING.has(a.action.verb) ? a.goal : a.action.label);
export function ago(ms) { const m = Math.round(ms / 60e3); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`; const d = Math.round(h / 24); return d === 1 ? 'yesterday' : `${d} days ago`; }

/** @returns {{now:string, about:string, said:string, state:'busy'|'idle'|'asleep'|'waiting'|'maybe'|'free'}} */
export function brief(a, now = Date.now(), staff = null) {
  if (!a) return { state: 'free', now: 'I’m not in the office right now.', about: staff ? `To call me in, tell your main Claude “ask ${staff.id} to…”.` : '', said: '' };
  const helper = a.kind === 'helper'; const task = clip(plain(helper ? a.title || a.task : a.task || a.title), 190); const said = firstSentence(a.say);
  const did = soFar(a.turn), done = did && `${a.status === 'busy' ? 'So far I’ve' : 'I'} ${did.replace(/^ran|(?<=, |and )ran/, (x) => (a.status === 'busy' ? 'run' : x))}.`; const about = task ? (helper ? `My task: ${task}` : `You asked: “${task}”`) : '';
  if (a.status === 'waiting') return { state: 'waiting', now: a.ask ? `I need an answer from you: “${a.ask.text}”` : 'I’m waiting for you. Check my chat.', about, said };
  if (maybeNeedsOk(a, now)) return { state: 'maybe', now: `I may need your OK. I’ve been ${a.action?.label || 'on the same step'} for a while.`, about, said };
  if (a.status === 'busy') return { state: 'busy', now: a.action ? `I’m ${a.action.label}.` : 'I’m getting started.', about, said, done };
  if (a.status === 'asleep') return { state: 'asleep', now: `This chat is closed. I last worked ${ago(now - a.lastAt)}.`, about: task ? (helper ? about : `The last thing you asked: “${task}”`) : '', said };
  return { state: 'idle', now: helper ? 'I’ve finished my task.' : 'I’m done and ready for the next thing.', about: task && !helper ? `Last up: “${task}”` : about, said, done };
}
/** 950, 12k, 412k, 2.2M */
export const short = (n) => (n < 1000 ? String(n) : n < 999500 ? `${Math.round(n / 1000)}k` : `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`);
/** A time of day, with the weekday when it is not today. */
export function clockTime(t, now = Date.now()) { const d = new Date(t), s = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === new Date(now).toDateString() ? s : `${d.toLocaleDateString([], { weekday: 'short' })} ${s}`; }
