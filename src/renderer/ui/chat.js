// The drawer under the office: write to the captain, use commands and skills, attach things, and answer when they ask.
import { h, icon, button } from './dom.js';
import { makeThread } from './thread.js';
import { WORDS } from './where.js';
export const DRAWER = 400;
const APP = { vscode: 'VS Code', terminal: 'a terminal', desktop: 'the Claude app', sdk: 'another app' };

/** @param o {{api, ui, agent:(id)=>object, chats:()=>{id,name,photo}[], room:()=>object, note, play, layout:(h:number)=>void, onSent:(id)=>void}} */
export function makeChat(o) {
  const { api } = o; let el = null, mode = 'drawer', thread = null, to = null, files = [], held = null, echoes = [], extra = [], menu = [], at = 0, own = null, ownFor = null, sig = '', picks = {}, sending = 0, line = Promise.resolve(); const states = new Map(), titles = new Map(); let nudged = null; const st = () => (to && states.get(to)) || { state: 'off', ask: null };
  // `to` is a chat, a helper, null for a new chat, or "as:…" for someone who gets a chat of their own with the first message.
  const cast = () => (to?.startsWith?.('as:') ? to.slice(3) : null), helping = () => !!to && o.agent(to)?.kind === 'helper';
  const ui = {};
  /** @param title what a chat from before was about, as the office doesn't follow those */
  function open(id, how = 'drawer', title) {
    if (title) titles.set(id, title);
    if (el && how !== mode) close();
    if (el) { if (id !== undefined) pick(id); ui.text.focus(); return; } to = id ?? o.chats()[0]?.id ?? null; mode = how; build(); if (mode === 'drawer') o.layout(DRAWER); o.play('drawer'); loadCommands(); if (to && !cast()) api.chatState(to).then((s) => { if (s && s.state !== 'off') states.set(to, s); refresh(true); }); ui.text.focus({ preventScroll: true });
  }
  /** @param now true to vanish at once and leave the window as it is */
  function close(now) {
    if (!el) return; const old = el, was = mode; el = null; sig = ''; if (now === true) return old.remove(); old.inert = true; old.classList.add('bye');
    // The office takes its space back once the drawer has slid away, unless it was opened again meanwhile.
    setTimeout(() => { old.remove(); if (was === 'drawer' && !(el && mode === 'drawer')) o.layout(0); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 190);
  }
  /** The past: there is nobody to write to. */
  const quiet = () => o.past();
  function pick(id) { if (id === to) return; to = id; held = null; nudged = null; extra = []; picks = {}; refresh(true); ui.text.focus(); }
  function loadCommands() { const cwd = o.room()?.path || null; if (ownFor === cwd && own) return; ownFor = cwd; own = []; api.commands(cwd).then((c) => { own = c || []; suggest(); }); }
  function build() {
    ui.who = h('div', { class: 'who' }); ui.talk = h('div', { class: 'talk', role: 'log', tabindex: '0', 'aria-label': 'Conversation', onscroll: () => { ui.down.hidden = ends() < 90; } }); thread = makeThread(ui.talk); ui.down = button('Jump to the latest', 'down', () => ui.talk.scrollTo({ top: ui.talk.scrollHeight, behavior: 'smooth' }), 'latest'); ui.down.hidden = true; ui.side = h('aside', { hidden: mode !== 'screen' }); ui.ask = h('div', { class: 'ask', hidden: true }); ui.bits = h('div', { class: 'bits', hidden: true }); ui.menu = h('div', { class: 'slash', role: 'listbox', 'aria-label': 'Commands and skills', hidden: true });
    ui.text = h('textarea', { rows: '1', 'aria-label': 'Message', spellcheck: true, oninput: () => { grow(); at = 0; suggest(); }, onkeydown: keys, onpaste: pasted, onblur: () => setTimeout(() => { if (ui.menu && document.activeElement !== ui.text) ui.menu.hidden = true; }, 160) });
    ui.send = h('button', { type: 'submit', class: 'send', 'aria-label': 'Send', title: 'Send' }, icon('send')); ui.stop = h('button', { type: 'button', class: 'key halt', hidden: true, 'aria-label': 'Stop', title: 'Stop', onclick: () => api.stop(to) }, icon('stop'));
    const form = ui.form = h('form', { onsubmit: (e) => { e.preventDefault(); send(); } }, button('Attach pictures or files', 'clip', async () => add(await api.pickFiles())), button('Commands and skills', 'slash', () => { ui.text.value = ui.text.value.startsWith('/') ? '' : '/'; ui.text.focus(); at = 0; suggest(); }), ui.text, ui.send);
    ui.nobody = h('p', { class: 'nobody', hidden: true }); const big = mode === 'screen'; let pull = 0, pullAt = 0;
    const grab = h('div', { class: 'grab', onclick: (e) => { if (e.target.classList.contains('grab')) close(); }, onwheel: (e) => { if (e.timeStamp - pullAt > 300) pull = 0; pullAt = e.timeStamp; if ((pull += Math.abs(e.deltaY)) > 60) close(); } });
    el = h('section', { class: big ? 'screen' : 'drawer', role: 'dialog', 'aria-label': big ? 'Claude’s computer' : 'Messages', ondragover: (e) => { e.preventDefault(); el.classList.add('over'); }, ondragleave: () => el.classList.remove('over'), ondrop: (e) => { e.preventDefault(); el.classList.remove('over'); take([...e.dataTransfer.files]); } }, ...((kids) => (big ? [h('div', { class: 'glass' }, kids), h('div', { class: 'chin' }, h('i')), h('div', { class: 'stand' })] : [grab, ...kids]))([h('header', {}, ui.who, ui.stop, big ? null : button('Open the big screen', 'expand', () => { const t = ui.text.value, f = files; open(to, 'screen'); ui.text.value = t; add(f); }), button('Close', 'close', () => close())), h('div', { class: 'middle' }, h('div', { class: 'flow' }, ui.talk, ui.down, ui.ask, ui.bits, ui.nobody, form, ui.menu), ui.side)])); o.ui.append(el); refresh(true); drawBits();
  }
  const ends = () => ui.talk.scrollHeight - ui.talk.scrollTop - ui.talk.clientHeight;
  const grow = () => { ui.text.style.height = 'auto'; const full = ui.text.scrollHeight + 4; ui.text.style.height = `${Math.min(92, full)}px`; ui.text.style.overflowY = full > 92 ? 'auto' : 'hidden'; };

  /* attachments */
  async function take(list) { const got = await Promise.all(list.map(async (f) => { const path = api.pathOf(f); return path ? { path } : { name: f.name || 'pasted.png', bytes: await f.arrayBuffer() }; })); add(await api.attach(got)); }
  function pasted(e) { const list = [...(e.clipboardData?.files || [])]; if (list.length) { e.preventDefault(); take(list); } }
  function add(list) { if (!list?.length || !el) return; files = [...files, ...list.filter((f) => !files.some((x) => x.path === f.path))].slice(0, 12); drawBits(); ui.text.focus(); }
  function drawBits() { ui.bits.hidden = !files.length; ui.bits.replaceChildren(...files.map((f) => h('span', { class: 'bit', title: f.path }, f.thumb ? h('img', { alt: '', src: f.thumb }) : icon('file'), h('b', {}, f.name), button(`Remove ${f.name}`, 'close', () => { files = files.filter((x) => x !== f); drawBits(); }, 'rm')))); }

  /* slash menu */
  function suggest() {
    if (!el) return; const m = /^\/([\w:.-]*)$/.exec(ui.text.value); if (!m) { ui.menu.hidden = true; menu = []; return; } const q = m[1].toLowerCase(), all = st().commands || own || []; const rank = (c) => { const n = c.name.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.split(/[:-]/).some((x) => x.startsWith(q)) ? 2 : n.includes(q) ? 3 : 9; };
    menu = all.map((c, i) => [rank(c), i, c]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 40).map((x) => x[2]); at = Math.min(at, Math.max(0, menu.length - 1)); ui.menu.hidden = false;
    ui.menu.replaceChildren(...(menu.length ? menu.map((c, i) => h('button', { type: 'button', role: 'option', class: i === at ? 'on' : '', 'aria-selected': String(i === at), onpointerdown: (e) => { e.preventDefault(); choose(c); } }, h('b', {}, `/${c.name}`), h('span', {}, c.about))) : [h('p', {}, own?.length ? 'Nothing by that name.' : 'Looking up your commands and skills…')])); ui.menu.children[at]?.scrollIntoView?.({ block: 'nearest' });
  }
  function choose(c) { ui.text.value = `/${c.name} `; ui.menu.hidden = true; menu = []; grow(); ui.text.focus(); }
  function keys(e) {
    if (!ui.menu.hidden && menu.length) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : menu.length - 1)) % menu.length; return suggest(); } if (e.key === 'Tab' || (e.key === 'Enter' && menu[at].name !== ui.text.value.slice(1))) { e.preventDefault(); return choose(menu[at]); } }
    if (e.key === 'Escape') { e.stopPropagation(); if (!ui.menu.hidden) ui.menu.hidden = true; else close(); return; } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
  }

  /* sending */
  async function send() { const text = ui.text.value.trim(); if (!text && !files.length) return; const m = { text, files: files.map((f) => f.path) }; ui.text.value = ''; files = []; grow(); drawBits(); ui.menu.hidden = true; await deliver(m); }
  /** One at a time and in order, so nothing gets lost however fast they are written. */
  function deliver(m) { return (line = line.then(() => post(m), () => post(m))); }
  const same = (row, e) => { const a = row.s.replace(/\s+/g, ' ').trim().slice(0, 60), b = e.text.replace(/\s+/g, ' ').trim().slice(0, 60); return e.files || b.startsWith('/') || a.startsWith(b.slice(0, 40)) || b.startsWith(a.slice(0, 40)); };
  async function post(m) {
    // Two messages for a chat that is open elsewhere are copied together.
    if (held && !m.again && held.id === to) m = { text: [held.text, m.text].filter(Boolean).join('\n\n'), files: [...held.files, ...m.files] };
    sending++; held = null; const id = to, as = m.copy ? null : cast(), helper = helping() ? o.agent(id) : null, chat = helper ? o.king(id) : as ? null : id;
    // A helper hears from you through the king it works for.
    const text = helper ? `This is for ${o.nameOf(id)}, the helper working on “${helper.title || helper.task || 'a task'}”${helper.type && helper.type !== 'general-purpose' ? ` (${helper.type})` : ''}. Please pass it on to them right away with SendMessage, or take care of it yourself if they’re already finished:\n\n${m.text}` : m.text; const echo = { id, t: Date.now(), text: m.text || `${m.files.length} attached`, files: m.files.length }, gone = () => { echoes = echoes.filter((e) => e !== echo); }; echoes.push(echo); refresh(true); const r = helper && !chat ? { ok: false, error: 'Their king has already left, so there’s nobody to pass this on. Give them a new task instead.' } : await api.say({ id: chat, cwd: o.room()?.path, text, files: m.files, copy: !!m.copy, as }); sending--; if (!r.ok) gone(); else if (r.value.via === 'office' && !helper) echo.id = r.value.id; else gone(); if (r.ok && r.value.via === 'office') { const c = as || (m.copy && o.castOf(id)); if (c) o.cast(r.value.id, c); } if (!el) return; if (!r.ok) { ui.text.value ||= m.text; extra.push({ k: 'bad', s: r.error, t: Date.now() }); refresh(true); return; }
    if (r.value.via === 'office') { if (helper) extra.push({ k: 'you', s: m.text, t: Date.now() }, { k: 'note', s: `Sent to ${o.nameOf(chat)}, who passes it on to ${o.nameOf(id)}.`, t: Date.now() + 1 }); else if (to === id && r.value.id !== id) to = r.value.id; states.set(r.value.id, { ...(states.get(r.value.id) || {}), state: 'busy', ask: states.get(r.value.id)?.ask || null }); o.onSent(r.value.id); } else { held = { ...m, via: r.value.via, id, chat, words: text, helper: !!helper }; } refresh(true);
  }
  /** The chat is open elsewhere, so the answer comes from a copy of it. The copy knows all that was said, and the other one is left alone. */
  function answerHere() { const m = held; held = null; extra = []; deliver({ text: m.text, files: m.files, again: true, copy: true }); }
  /** Ends the step it is on, so what was just written is read now. */
  async function readNow() { const id = to; nudged = id; refresh(true); const ok = await api.nudge(id).catch(() => false); setTimeout(() => { if (nudged === id) { nudged = null; refresh(true); } }, ok ? 6000 : 0); }
  function handOver() { api.handOver(held.chat, [held.words, ...held.files.map((p) => (/\s/.test(p) ? `@"${p}"` : `@${p}`))].filter(Boolean).join('\n')); held.copied = true; refresh(true); }

  /* what is shown */
  function status(a) {
    const s = st(); if (quiet()) return a?.action?.label ? `${a.action.label[0].toUpperCase()}${a.action.label.slice(1)}` : a?.status === 'done' ? 'Finished' : 'Quiet right now'; if (s.state === 'compacting') return 'Compacting the chat'; if (s.ask) return 'Waiting for your answer'; if (to === null) return 'Starts a new chat, with a new king'; if (cast()) return 'Gets a chat of their own with your first message'; if (helping()) return a.status === 'done' ? 'Finished' : a.action?.label ? `${a.action.label[0].toUpperCase()}${a.action.label.slice(1)}` : 'Getting started'; if (s.state === 'busy' || a?.status === 'busy') return a?.action?.label ? `${a.action.label[0].toUpperCase()}${a.action.label.slice(1)}` : 'Working on it';
    if (s.state === 'idle') return 'Ready'; if (a?.host) return `Open in ${APP[a.host] || 'another app'}, send messages from there`; return 'Ready to pick up where you left off';
  }
  function refresh(force) {
    if (!el) return; const list = o.chats(); if (to !== null && !list.some((c) => c.id === to) && !states.has(to) && !o.agent(to) && !titles.has(to)) { to = list[0]?.id ?? null; } const a = to && o.agent(to), s = st();
    // The tab was closed elsewhere, so what was waiting can go now. Only once it was seen open: otherwise a late update would send it round and round.
    if (held && held.id === to && a?.host) held.seen = true;
    if (held?.seen && !sending && held.id === to && a && !a.host) { const m = held; held = null; deliver({ ...m, again: true }); return; }
    const last = a?.feed.at(-1), now = [to, nudged, list.map((c) => c.id + c.name).join(), a?.host, a?.action?.label, a?.status, a?.files.length, a?.files[0], a?.feed.length, last?.t, last?.s, s.state, s.ask?.key, echoes.length, echoes.at(-1)?.t, echoes.at(-1)?.id, held?.copied, !!held, extra.length].join('|'); if (!force && now === sig) return; sig = now;
    const me = list.find((c) => c.id === to), names = [{ id: null, name: 'Start a new chat', group: 'Someone new' }, ...list]; if (to !== null && !me) names.unshift({ id: to, group: 'Now', name: titles.has(to) ? `${o.nameOf(to)}, ${titles.get(to)}` : a ? o.nameOf(to) : 'New chat' }); const groups = [...new Set(names.map((c) => c.group))].sort((p, q) => (q === 'Now') - (p === 'Now') || (p === 'Someone new') - (q === 'Someone new')), mute = quiet(), face = me?.photo || (a && o.photoOf(to)); const pickEl = mute ? h('b', { class: 'nm1' }, o.nameOf(to)) : h('select', { 'aria-label': 'Who to write to', onchange: (e) => pick(e.target.value || null) }, groups.map((g) => h('optgroup', { label: g }, names.filter((c) => c.group === g).map((c) => h('option', { value: c.id || '', selected: c.id === to }, c.name)))));
    if (document.activeElement?.tagName !== 'SELECT' || force) ui.who.replaceChildren(face ? h('img', { alt: '', src: face }) : icon('chat'), h('div', {}, pickEl, h('p', { class: s.ask ? 'hot' : a?.status === 'busy' || s.state === 'busy' ? 'busy' : '' }, status(a)))); else ui.who.querySelector('p').textContent = status(a);
    ui.stop.hidden = !(s.state === 'busy' || s.state === 'compacting'); ui.form.hidden = mute; ui.nobody.hidden = !mute; ui.nobody.textContent = 'This is a replay. Go back to live to write a message.'; if (mode === 'screen') drawSide(a); const f = ui.talk, stick = force || ends() < 40; const rows = [...(a?.feed || []), ...extra]; // What was just sent shows straight away, until the chat's own log has it.
    const used = new Set(); echoes = echoes.filter((e) => { if (e.id !== to) return true; const row = rows.find((l) => l.k === 'you' && !used.has(l) && l.t >= e.t - 1500 && same(l, e)); if (row) used.add(row); return !row; }); const mine = echoes.filter((e) => e.id === to), working = s.state === 'busy' || a?.status === 'busy'; for (const e of mine) rows.push({ k: 'you', s: e.text, t: e.t });
    const whom = to === null ? 'a new king' : o.nameOf(to), slim = innerWidth < 560 || document.body.classList.contains('solo'); ui.text.placeholder = working && !helping() ? 'Add something while Claude works' : slim ? `Message ${whom}` : cast() ? `What should ${whom} do?` : helping() ? `Message ${whom}, through their king` : `Message ${whom}, or type / for commands and skills`;
    const tail = []; if (!rows.length && !held) tail.push(h('p', { class: 'blank' }, to === null ? 'Say what you’d like to build or fix. A new king comes in and gets started in this office’s folder.' : cast() ? `Tell ${o.nameOf(to)} what to do. They’ll work on it in this office’s folder and answer you here.` : titles.has(to) && !a ? `This was about “${titles.get(to)}”. Write something and it carries on where it left off.` : 'Nothing said in this chat yet.')); if (working && mine.length && a?.feed.some((l) => l.t < mine[0].t && l.k === 'act') && !s.ask) tail.push(h('div', { class: 'msg note wait' }, h('span', {}, nudged === to ? 'Stopping that step so Claude can read this' : `Claude hasn’t read ${mine.length > 1 ? 'these' : 'this'} yet. It reads messages between steps${a.action?.label ? `, and is still ${a.action.label}` : ''}.`), nudged !== to && s.state === 'busy' ? h('button', { type: 'button', onclick: readNow, title: 'Stops the step it’s on. Claude picks the work up again afterwards.' }, 'Read it now') : null)); if (working) tail.push(h('p', { class: 'typing', 'aria-label': 'Working' }, h('i'), h('i'), h('i')));
    if (held) tail.push(h('div', { class: 'held' }, h('b', {}, `${held.helper ? 'Their king’s' : 'This'} chat is open in ${APP[held.via] || 'another app'}, so Claude hasn’t seen this yet`), h('p', {}, held.copied ? (held.via === 'vscode' ? `Your message is copied. In VS Code, click the message box, press ${WORDS.paste}, then ${WORDS.enter}.` : `Your message is copied. Paste it there and press ${WORDS.enter}.`) : held.helper ? 'Only one app can write to a chat at a time. Paste it there and the king passes it on.' : 'Only one app can write to a chat at a time. You can get your answer here instead, from a copy that knows everything said so far. The one that’s open stays as it is.'), h('div', { class: 'acts' }, held.copied || held.helper ? null : h('button', { type: 'button', class: 'main', onclick: answerHere }, 'Answer me here'), h('button', { type: 'button', class: held.copied || held.helper ? 'main' : '', onclick: handOver }, held.copied ? 'Copy it again' : held.via === 'vscode' ? 'Take it to VS Code' : 'Copy it'), h('button', { type: 'button', onclick: () => { ui.text.value = held.text; held = null; grow(); refresh(true); ui.text.focus(); } }, held.copied ? 'Done' : 'Keep editing'))));
    thread(rows.sort((x, y) => x.t - y.t), tail); drawAsk(s.ask, s); if (stick) f.scrollTop = f.scrollHeight;
  }
  function drawSide(a) { const n = a?.counts, facts = n ? [['Edits', n.edits], ['Commands', n.commands], ['Files read', n.reads], ['Searches', n.searches]].filter((x) => x[1]) : []; ui.side.replaceChildren(h('h3', {}, 'Files changed'), ...(a?.files.length ? a.files.map((x) => h('button', { type: 'button', title: x, onclick: () => o.openFile(x, a) }, icon('file'), h('span', {}, x.split(/[\\/]/).pop()))) : [h('p', {}, 'None yet')]), facts.length ? h('dl', {}, facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))) : ''); }
  function drawAsk(q, s) {
    ui.ask.hidden = !q; if (!q) { ui.ask.key = null; return; } if (ui.ask.key === q.key) return; ui.ask.key = q.key; picks = {}; const id = to, reply = (how) => { api.answer(id, q.key, how); states.set(id, { ...s, ask: null }); refresh(true); };
    if (q.questions) { const done = h('button', { type: 'button', class: 'main', disabled: true, onclick: () => reply({ answers: Object.fromEntries(q.questions.map((x) => [x.question, [...picks[x.question]].join(', ')])) }) }, 'Send answers'); const ready = () => { done.disabled = !q.questions.every((x) => picks[x.question]?.size); };
      ui.ask.replaceChildren(...q.questions.map((x) => { const row = h('div', { class: 'opts' }, x.options.map((c) => h('button', { type: 'button', title: c.about, onclick: (e) => { const p = (picks[x.question] ||= new Set()); if (!x.many) { p.clear(); for (const b of row.children) b.classList.remove('on'); } if (p.has(c.label)) p.delete(c.label); else p.add(c.label); e.currentTarget.classList.toggle('on', p.has(c.label)); ready(); if (q.questions.length === 1 && !x.many) done.click(); } }, c.label))); return h('div', {}, h('b', {}, x.question), row); }), h('div', { class: 'acts' }, done, h('button', { type: 'button', onclick: () => reply('no') }, 'Skip'))); return; }
    ui.ask.replaceChildren(h('b', {}, q.what), h('pre', { tabindex: '0' }, q.detail), h('div', { class: 'acts' }, h('button', { type: 'button', class: 'main', onclick: () => reply('yes') }, 'Allow'), q.always ? h('button', { type: 'button', onclick: () => reply('always') }, 'Allow for this chat') : null, h('button', { type: 'button', onclick: () => reply('no') }, 'Don’t allow')));
  }
  /** News about a chat the office is running. */
  function heard(s) {
    const old = states.get(s.id); states.set(s.id, { ...s, commands: s.commands || old?.commands }); if (s.state === 'off') states.delete(s.id); if (s.ask && (!old?.ask || old.ask.key !== s.ask.key)) { o.play('ping'); if (!el) { if (!o.away()) open(s.id); } else if (!st().ask) pick(s.id); }
    if (s.id === to) { if (s.error) extra.push({ k: 'bad', s: s.error, t: Date.now() }); if (s.reply) extra.push({ k: 'say', s: s.reply.slice(0, 3000), t: Date.now() }); if (s.nothing) extra.push({ k: 'note', s: 'There isn’t enough in this chat to compact yet.', t: Date.now() }); } else if (s.error) o.note(s.error); refresh();
  }
  /** Puts words or a file in the message box, ready to finish and send. */
  function start(text, list) { if (!el || quiet() || cast() || helping()) open(o.chats().find((c) => !o.agent(c.id) || o.agent(c.id).kind === 'leader')?.id ?? null); if (text) { ui.text.value = text; grow(); } if (list) add(list); ui.text.focus(); }
  return { open, close, start, focus: () => el && ui.text.focus(), get to() { return to; }, get mode() { return el ? mode : null; }, refresh, heard, runs: (id) => states.has(id), state: (id) => states.get(id)?.state, get isOpen() { return !!el; }, toggle: () => (el ? close() : open()) };
}
