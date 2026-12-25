// How full a chat is, and when Claude Code is likely to compact it by itself.
const MIN = 60e3, KEEP = 30;
/** Older models have a small memory. Claude Code compacts about 33k tokens before the edge. */
const small = (model) => /claude-3|haiku-4|(opus|sonnet)-4-[0-6](?!\d)/.test(model || '');
const usual = (model) => (small(model) ? 167e3 : 367e3);

export function noteUse(a, e) {
  const c = (a.context ||= { used: 0, at: 0, model: '', hist: [] }); if (e.used === c.used && e.t - c.at < MIN) return;
  c.used = e.used; c.at = e.t; c.model = e.model; const last = c.hist.at(-1);
  if (last && e.t - last[0] < 20e3 && c.hist.length > 1) c.hist[c.hist.length - 1] = [e.t, e.used]; else c.hist.push([e.t, e.used]); if (c.hist.length > KEEP) c.hist.shift();
}
export function noteCompact(w, a, e) {
  // What this person's own chats really did is a better guide than any published number.
  if (e.trigger === 'auto' && e.pre > 5e4) { w.compacts.push([small(a.context?.model) ? 's' : 'b', e.pre]); if (w.compacts.length > 15) w.compacts.shift(); }
  a.context = { used: e.post, at: e.t, model: a.context?.model || '', hist: [[e.t, e.post]], compacted: e.t };
}
export function limitFor(model, compacts = []) { const k = small(model) ? 's' : 'b', seen = compacts.filter((c) => c[0] === k).map((c) => c[1]).sort((x, y) => x - y); return seen.length ? seen[seen.length >> 1] : usual(model); }

/** @returns {{used:number, limit:number, k:number, mins:number|null}|null} mins is null unless the chat is filling up right now */
export function contextOf(a, compacts, now) {
  const c = a?.context; if (!c?.used) return null; const limit = limitFor(c.model, compacts), k = Math.min(1, c.used / limit); let mins = null;
  if (a.status === 'busy' && now - c.at < 4 * MIN) { const h = c.hist.filter(([t]) => c.at - t < 20 * MIN), [t0, u0] = h[0] || [c.at, c.used], span = c.at - t0; if (span > 45e3 && c.used > u0) mins = Math.max(0, (limit - c.used) / ((c.used - u0) / span) - (now - c.at)) / MIN; }
  return { used: c.used, limit, k, mins };
}
const kilo = (n) => `${Math.round(n / 1000)}k`;
const span = (m) => (m < 1.5 ? 'about a minute' : m < 90 ? `about ${m < 12 ? Math.round(m) : Math.round(m / 5) * 5} minutes` : `about ${Math.round(m / 60)} hours`);
/** The lines shown when pointing at the trash can. */
export function contextLines(c) {
  if (!c) return ['Nothing to compact yet']; const auto = c.k > 0.985 ? 'Compacts by itself any moment now' : c.mins != null ? `Compacts by itself in ${span(c.mins)} at this pace` : `Compacts by itself at ${kilo(c.limit)}`;
  return [`${kilo(c.used)} of ${kilo(c.limit)} tokens used (${Math.round(c.k * 100)}%)`, auto];
}
