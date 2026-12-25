import { app, BrowserWindow, Menu, Tray, clipboard, dialog, globalShortcut, ipcMain, nativeImage, powerMonitor, safeStorage, screen, session, shell } from 'electron';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Store } from '../core/store.js';
import { listSkills } from '../core/skills.js';
import { listAgents, hire, update, ownFile, refreshHires, teamNote } from '../core/staff.js';
import { recentChats } from '../core/chats.js';
import { ROLES, suggestSkills } from '../core/roles.js';
import { listCommands } from '../core/commands.js';
import { findClaude } from '../core/live-limits.js';
import { shortcuts, windowStyle, stackWindow, layers, asksPointer, cutsShape, followPointer, editorLink, relaunchArgs } from '../core/system.js';
import { Demo, demoUsage } from './demo.js';
import { Captain } from './captain.js';
import { Spotify, REDIRECT } from './spotify.js';
import * as browse from './browse.js';
import { lockbox } from './lockbox.js';
import { readLimit, setLimit } from './limit.js';
import { ETA_ROLE } from '../core/eta.js';
import { takeIn, tidyUp, message } from './files.js';
import { makePocket } from './pocket.js';

const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.join(here, '..', '..'); const DEMO = process.argv.includes('--demo');
const MAC = process.platform === 'darwin', CUT = cutsShape() || (!app.isPackaged && process.env.OFFICE_CUT === '1'), KEYS = shortcuts();
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-transparent-visuals'); const again = relaunchArgs(process.argv, process.env); if (again) { app.relaunch({ args: again }); app.exit(0); }
// Demo mode never touches the real settings or helpers.
const HOME = DEMO ? fs.mkdtempSync(path.join(os.tmpdir(), 'office-demo-')) : os.homedir(); if (DEMO) app.setPath('userData', path.join(HOME, 'data'));
if (!DEMO && !app.requestSingleInstanceLock()) app.quit();
let pocket = null; let win, tray, store, source, dragTimer, quitting = false, needs = 0, usage = null, captain, spotify, dock = null; const waiting = new Map(); let seq = 0;
/** Tells the office's page something. Timers and the watcher can still speak up while the app is closing and the window is already gone; an error there would hold the app open behind a message box. */
const say = (channel, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(channel, ...a); };
/** Whether a message came from the office's page. Its last ones can arrive after the window is gone. */
const fromPage = (e) => !!win && !win.isDestroyed() && e.sender === win.webContents;

function startWatching() {
  if (DEMO) { hire(HOME, { name: 'Critic', role: 'critic', skills: [] }); hire(HOME, { name: '3D artist', role: 'artist', skills: [] }); hire(HOME, { name: 'Tester', role: 'tester', skills: [] }); const d = new Demo((events) => say('events', events)); return { snapshot: async () => d.snapshot(), history: () => d.history(), pace() {}, begin: () => d.start(), host: async (id) => (!app.isPackaged && process.env.OFFICE_HOST) || d.world.agents[id]?.host || null, demo: d }; }
  let first; const ready = new Promise((r) => { first = r; }); let worker;
  const quiet = path.join(app.getPath('userData'), 'usage-check'); fs.mkdirSync(quiet, { recursive: true });
  const boot = () => {
    worker = new Worker(new URL('./watch-worker.js', import.meta.url), { workerData: { root: path.join(HOME, '.claude'), home: HOME, scratch: quiet } });
    worker.on('message', (m) => { if (m.snapshot) first(); if (m.events) say('events', m.events); if (m.usage) { usage = m.usage; say('usage', usage); } if (m.problem) console.error('watcher:', m.problem); if (m.reply) { waiting.get(m.reply)?.(m.value); waiting.delete(m.reply); } });
    worker.on('error', (e) => { console.error('watcher stopped:', e); for (const f of waiting.values()) f(null); waiting.clear(); if (!quitting) setTimeout(boot, 2000); });
  }; boot();
  const ask = (m) => new Promise((r) => { const id = ++seq; waiting.set(id, r); worker.postMessage({ ...m, id }); });
  return { snapshot: async () => { await ready; return (await ask({ kind: 'snapshot' })) || { rooms: {}, agents: {} }; }, history: async (since) => (await ask({ kind: 'history', since })) || [], host: (id) => ask({ kind: 'host', of: id }), pace: (slow) => worker.postMessage({ kind: 'pace', slow }), begin() {} };
}
const team = () => listAgents(HOME).map(({ file, ...a }) => a);
const sendTeam = () => say('staff', team());

function setLayer(mode) {
  if (!layers().includes(mode)) mode = mode === 'normal' ? 'desktop' : null; if (!mode) return; store.set('settings', 'layer', mode); if (mode !== 'float') store.set('settings', 'low', mode);
  // An ordinary window stays on its own desktop. Otherwise the office comes along to every one, and shows over apps that fill the whole screen.
  win.setVisibleOnAllWorkspaces(mode !== 'normal', { visibleOnFullScreen: mode === 'float', skipTransformProcessType: true }); restack(); say('layer', mode); drawMenu();
}
/** File pickers and questions open at the level of ordinary windows, so the office steps down while one is open instead of sitting on top of it. */
let asking = 0; const restack = () => { if (!win || win.isDestroyed()) return; const mode = asking ? layers()[1] : store.data.settings.layer; stackWindow(win, mode); pocket?.layer(mode); };
async function stepAside(open) { asking++; restack(); app.focus({ steal: true }); try { return await open(); } finally { asking--; restack(); } }
function toggle(show) { if (pocket?.out) return pocket.toggle(show); show ??= !win.isVisible(); if (show) win.showInactive(); else win.hide(); drawMenu(); }
/** Clicked in the Dock: the office comes out in front, even when it normally sits behind windows. It goes back to its own layer once something else is clicked. */
function comeForward() {
  if (!win) return; const up = () => { win.focus(); if (store.data.settings.layer === 'float') return; win.setAlwaysOnTop(true, 'floating'); win.once('blur', () => stackWindow(win, store.data.settings.layer)); };
  if (pocket?.out) { win.once('show', up); toggle(true); say('command', 'star'); } else { toggle(true); up(); }
}
function goodBounds(b) {
  const area = screen.getPrimaryDisplay().workArea; const w = Math.min(1080, area.width), h = Math.min(840, area.height); const fallback = { width: w, height: h, x: area.x + area.width - w, y: area.y + area.height - h };
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return fallback; const size = { width: Math.max(420, b.width), height: Math.max(360, b.height) };
  const seen = screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 120 && b.x + size.width > a.x + 120 && b.y < a.y + a.height - 120 && b.y + size.height > a.y + 120); return seen ? { x: b.x, y: b.y, ...size } : { ...fallback, ...size };
}
/** The office's own size and place, without the chat drawer under it. */
function office() { if (pocket?.talk) return { ...pocket.talk }; const c = win.getBounds(); if (!dock) return c; const { base: b, placed: p } = dock; return { x: b.x + c.x - p.x, y: b.y + c.y - p.y, width: b.width + c.width - p.width, height: b.height + c.height - p.height }; }
function place(b) { b = { x: Math.round(b.x), y: Math.round(b.y), width: Math.max(420, Math.round(b.width)), height: Math.max(360, Math.round(b.height)) }; if (pocket?.talk) { pocket.talk = b; return; } if (!dock) return win.setBounds(b); const a = screen.getDisplayMatching(b).workArea, height = Math.max(b.height, Math.min(a.height, b.height + dock.h)); dock.base = b; dock.placed = { ...b, height, y: Math.max(a.y, Math.min(b.y, a.y + a.height - height)) }; win.setBounds(dock.placed); }
/** Clicks pass through wherever nothing is drawn. The page can't tell when a file is dragged over it, so while the drawer is out this side checks too. */
let wantSolid = false, isSolid = false, watchDrawer;
function solidify() { if (CUT || !win || win.isDestroyed()) return; let over = false; if (dock && win.isVisible()) { const p = screen.getCursorScreenPoint(), b = win.getBounds(), w = Math.min(760, b.width - 24); over = Math.abs(p.x - b.x - b.width / 2) < w / 2 && p.y > b.y + b.height - dock.h && p.y < b.y + b.height - 6; } const yes = wantSolid || over || !!pocket?.talk; if (yes !== isSolid) { isSolid = yes; win.setIgnoreMouseEvents(!yes, { forward: MAC }); } }
/** Makes room under the office for the chat drawer. Where the screen has none left, the office moves up, then gives up some of its height. */
function setDock(h) { clearInterval(watchDrawer); if (h > 0) watchDrawer = setInterval(solidify, 120); const b = office(); dock = h > 0 ? { h: Math.min(460, Math.round(h)) } : null; place(b); }
function resizeTo(w, h) { const b = office(), a = screen.getDisplayMatching(b).workArea; w = Math.min(w, a.width); h = Math.min(h, a.height); place({ width: w, height: h, x: Math.min(Math.max(b.x + (b.width - w) / 2, a.x), a.x + a.width - w), y: Math.min(Math.max(b.y + b.height - h, a.y), a.y + a.height - h) }); }
const SHAPE = 1080 / 840; const widest = () => { const a = screen.getDisplayMatching(win.getBounds()).workArea; return Math.floor(Math.min(a.width, a.height * SHAPE)); };
function createWindow() {
  // On Wayland the window is sometimes reported as covered when it isn't, and the page would stop drawing. There it goes by whether the office is shown.
  win = new BrowserWindow({ ...goodBounds(store.data.settings.bounds), transparent: true, frame: false, hasShadow: false, resizable: false, fullscreenable: false, maximizable: false, minimizable: false, skipTaskbar: true, show: false, ...windowStyle(), ...(MAC ? {} : { icon: path.join(root, 'assets', 'icon.png') }), title: 'Claude Office', backgroundColor: '#00000000', acceptFirstMouse: true, webPreferences: { backgroundThrottling: !CUT, preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  isSolid = false; if (!CUT) win.setIgnoreMouseEvents(true, { forward: MAC }); if (asksPointer()) followPointer({ win, screen, solid: () => isSolid }); win.loadFile(path.join(root, 'dist', 'index.html'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.once('ready-to-show', () => { setLayer(store.data.settings.layer); if (!layers().includes(store.data.settings.layer)) setLayer('float'); win.showInactive(); drawMenu(); });
  let t; const keep = () => { clearTimeout(t); t = setTimeout(() => { if (!win.isDestroyed()) store.set('settings', 'bounds', office()); }, 400); }; win.on('move', keep); win.on('resize', keep);
  win.on('hide', () => { source.pace(true); if (CUT) win.webContents.setBackgroundThrottling(true); }); win.on('show', () => { source.pace(false); if (CUT) win.webContents.setBackgroundThrottling(false); }); win.on('query-session-end', () => { quitting = true; }); win.on('close', (e) => { if (!quitting) { e.preventDefault(); toggle(false); } });
  win.webContents.on('render-process-gone', (_e, d) => { console.error('window crashed:', d.reason); if (!quitting) setTimeout(() => win.reload(), 800); });
}
/** A plain black mark that macOS recolours for its menu bar, and a coloured picture everywhere else. */
function trayIcon() { const i = nativeImage.createFromPath(path.join(root, 'assets', MAC ? 'trayTemplate.png' : 'tray.png')); if (!MAC) return i.resize({ width: 32, height: 32, quality: 'best' }); i.setTemplateImage(true); return i; }
function drawMenu() {
  if (!tray || !win || win.isDestroyed()) return; const s = store.data.settings; const cmd = (c) => () => { toggle(true); say('command', c); };
  if (MAC) tray.setTitle(needs ? ` ${needs}` : ''); tray.setToolTip(needs ? `${needs} waiting for you` : 'Claude Office');
  tray.setContextMenu(Menu.buildFromTemplate([
    ...(needs ? [{ label: needs === 1 ? 'A Claude needs you' : `${needs} Claudes need you`, click: cmd('needs') }, { type: 'separator' }] : []),
    { label: (pocket?.out ? pocket.visible : win.isVisible()) ? 'Hide office' : 'Show office', accelerator: KEYS.hide, registerAccelerator: false, click: () => toggle() },
    { label: pocket?.out ? 'Bring the office back' : 'Pack the office away', click: cmd('star') },
    ...layers().map((m) => ({ label: { float: 'Always on top', normal: 'Like any other window', desktop: MAC ? 'Behind every window' : 'Let windows cover it' }[m], type: 'radio', checked: s.layer === m, click: () => setLayer(m) })), { type: 'separator' },
    { label: 'Reset view', click: cmd('reset') }, { label: 'Put furniture back', click: cmd('tidy') }, { label: 'Usage', click: cmd('usage') }, { label: 'Send a message', click: cmd('chat') }, { label: 'Settings…', click: cmd('settings') }, { label: 'Hire someone…', click: cmd('hire') }, { label: 'Replay today', click: cmd('replay') }, { label: 'Size', submenu: [['Small', 560, 460], ['Medium', 820, 660], ['Large', 1080, 840], ['Extra large', 1440, 1040]].map(([label, w, h]) => ({ label, click: () => resizeTo(w, h) })) }, { label: 'Sounds', type: 'checkbox', checked: s.sound, click: cmd('sound') },
    ...(process.platform === 'linux' ? [] : [{ label: 'Open at login', type: 'checkbox', enabled: app.isPackaged, checked: app.isPackaged && app.getLoginItemSettings().openAtLogin, click: (i) => { app.setLoginItemSettings({ openAtLogin: i.checked }); say('login', i.checked); } }]), { type: 'separator' }, { label: 'Quit Claude Office', ...(MAC ? { accelerator: 'Command+Q' } : {}), click: () => app.quit() },
  ]));
}
function officeAt(p) { p = fs.realpathSync(p); if (!fs.statSync(p).isDirectory()) p = path.dirname(p); return { id: p.replace(/[^a-zA-Z0-9]/g, '-'), name: path.basename(p) || p, path: p }; }
/** Earlier versions locked the Spotify connection with the Keychain, which asks for a password after every update. It is only opened again if the person asks. */
const oldMusic = () => path.join(app.getPath('userData'), 'spotify'), hasOldMusic = () => !spotify.connected && fs.existsSync(oldMusic());
function wire() {
  const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => { if (!fromPage(e)) throw new Error('Not allowed'); return fn(...a); }); const tell = async (fn) => { try { return { ok: true, value: await fn() }; } catch (e) { return { ok: false, error: e.code === 'EEXIST' ? 'That name is already taken.' : e.message }; } };
  handle('init', async () => { const skills = listSkills(HOME); const snapshot = await source.snapshot(); source.begin(); return { snapshot, staff: team(), skills, roles: ROLES.map(({ want, ...r }) => ({ ...r, suggested: suggestSkills(r.id, skills) })), store: store.data, arrive: !greeted && (greeted = true) && store.data.settings.show !== false, demo: DEMO, login: app.isPackaged && process.platform !== 'linux' ? app.getLoginItemSettings().openAtLogin : null, cut: CUT, mac: MAC, limit: readLimit(HOME), music: spotify.connected, musicOld: hasOldMusic(), redirect: REDIRECT, usage: DEMO ? demoUsage() : usage }; });
  handle('set', (section, key, value) => { if (['names', 'looks', 'plans', 'settings', 'casts', 'guests', 'pals'].includes(section) && typeof key === 'string' && key.length < 200 && JSON.stringify(value ?? null).length < (section === 'plans' || key === 'offices' ? 9000 : 1500)) { store.set(section, key, value); if (section === 'settings' && key === 'auto') captain.retune(); drawMenu(); } });
  handle('hire', (spec) => tell(() => { const r = hire(HOME, spec || {}); sendTeam(); return r.id; })); handle('update', (id, spec) => tell(async () => { const r = await update(HOME, id, spec || {}, (f) => shell.trashItem(f)); sendTeam(); return r.id; })); handle('letGo', (id) => tell(async () => { await shell.trashItem(ownFile(HOME, id)); sendTeam(); }));
  handle('history', () => { const d = new Date(); d.setHours(0, 0, 0, 0); return source.history(d.getTime()); }); handle('copy', (t) => clipboard.writeText(String(t).slice(0, 500))); handle('layer', (m) => setLayer(m)); handle('hide', () => toggle(false));
  handle('dock', (h) => setDock(Number(h) || 0)); handle('size', (w) => { if (Number.isFinite(w)) { w = Math.max(465, Math.min(widest(), Math.round(w))); resizeTo(w, w / SHAPE); } const b = office(); return { now: b.width, least: 465, most: widest() }; });
  handle('login', (on) => { if (app.isPackaged) { app.setLoginItemSettings({ openAtLogin: !!on }); drawMenu(); } });
  // Messages to the captain. A chat that is open somewhere else is never run here as well: two copies would mix up its messages.
  const folder = (p) => { if (DEMO) return HOME; if (typeof p !== 'string' || !fs.statSync(p, { throwIfNoEntry: false })?.isDirectory()) throw new Error('This office’s folder isn’t on this computer any more.'); return p; };
  // Someone the person writes to directly runs their own chat, as the helper they were hired as.
  const castAs = (key) => { const [kind, id] = String(key || '').split(/:(.*)/s); const type = kind === 'staff' ? id : kind === 'pal' ? store.data.pals[id]?.type : null; return type && !['general-purpose', 'helper', 'fork'].includes(type) && (kind === 'pal' || team().some((a) => a.id === type)) ? type : undefined; };
  const deliver = async ({ id, cwd, text = '', files = [], compact, copy, as }) => {
    if (id !== null && !/^[\w-]{1,64}$/.test(id)) throw new Error('That chat can’t be found.'); const host = id && !copy && !captain.has(id) ? await source.host(id) : null; if (host) return { via: host };
    if (DEMO) return { via: 'office', id: source.demo.say(copy ? null : id, compact ? '/compact' : text, (st) => say('chat', st), cwd) }; const at = { resume: id || undefined, cwd: folder(cwd), copy: !!copy, agent: castAs(id ? store.data.casts[id] : as) };
    return { via: 'office', id: compact ? await captain.compact(at) : await captain.send({ ...at, content: message(String(text).slice(0, 1e5), files) }) };
  };
  handle('say', (m) => tell(() => deliver(m || {}))); handle('pack', (m) => tell(() => deliver({ ...m, copy: false, compact: true }))); handle('nudge', (id) => (DEMO ? source.demo.nudge() : captain.nudge(id)));
  handle('chats', (project) => (DEMO ? source.demo.chats(project) : recentChats(path.join(HOME, '.claude'), String(project))));
  // Files open in VS Code rather than their own app, so clicking one can never run it.
  // The bell: a small separate Claude reads the notes and answers, so the busy one is not interrupted.
  handle('eta', (notes) => tell(async () => { if (DEMO) { await new Promise((r) => setTimeout(r, 1500)); return 'About five more minutes. The order form is done, and I’m testing it now.'; } const quiet = path.join(app.getPath('userData'), 'usage-check'); return (await captain.quick(ETA_ROLE, String(notes).slice(0, 12e3), quiet)).slice(0, 400); }));
  handle('limit', (n) => tell(() => setLimit(HOME, n)));
  handle('files', (op, cwd, p) => tell(async () => { const root = folder(cwd); if (op === 'list') return browse.list(root, p); if (op === 'read') return browse.read(root, p); const { at } = browse.inside(root, p); if (op === 'open') return shell.openExternal(editorLink(at)); if (op === 'reveal') return shell.showItemInFolder(at); throw new Error('Unknown'); }));
  // Any folder can be an office. Its id matches the one Claude Code uses, so chats started there land in the same office.
  handle('pickOffice', async () => { let p = !app.isPackaged && process.env.OFFICE_PICK; if (!p) { const r = await stepAside(() => dialog.showOpenDialog({ title: 'Open an office', message: 'Choose a project folder, or any file inside it', properties: MAC ? ['openDirectory', 'openFile', 'createDirectory'] : ['openDirectory'], buttonLabel: 'Open office' })); p = r.filePaths[0]; } return p ? officeAt(p) : null; });
  handle('takeFile', (p) => [takeIn({ path: p })].filter(Boolean));
  handle('answer', (id, key, how) => (DEMO ? source.demo.answer(how) : captain.answer(id, key, how))); handle('stop', (id) => captain.stop(id)); handle('letGoChat', (id) => captain.close(id)); handle('chatState', (id) => captain.state(id));
  handle('commands', (cwd) => listCommands(HOME, typeof cwd === 'string' ? cwd : null));
  // VS Code will bring a chat forward for us, but will not take a message for one that is already open. So the message goes on the clipboard.
  handle('handOver', (id, text) => { if (text) clipboard.writeText(String(text).slice(0, 1e5)); if (!DEMO && /^[\w-]{1,64}$/.test(id)) shell.openExternal(`vscode://anthropic.claude-code/open?session=${id}`); });
  const keepDir = path.join(app.getPath('userData'), 'attachments'); tidyUp(keepDir);
  handle('pickFiles', async () => { const r = await stepAside(() => dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'], buttonLabel: 'Attach' })); return r.filePaths.map((p) => takeIn({ path: p })).filter(Boolean); }); handle('attach', (list) => (Array.isArray(list) ? list.slice(0, 20).map((f) => takeIn(f, keepDir)).filter(Boolean) : []));
  const MUSIC = { bring: () => { spotify.adopt(safeStorage.decryptString(fs.readFileSync(oldMusic()))); fs.rmSync(oldMusic(), { force: true }); }, connect: async (id) => { await spotify.connect(id); fs.rmSync(oldMusic(), { force: true }); toggle(true); win.focus(); }, cancel: () => spotify.cancel(), disconnect: () => spotify.disconnect(), playlists: () => spotify.playlists(), play: (x) => spotify.play(x || {}), press: (k) => spotify.press(k), now: () => (spotify.connected ? spotify.now() : null), cover: (u) => spotify.cover(u), dashboard: () => shell.openExternal('https://developer.spotify.com/dashboard'),
    add: async (link) => { const r = await spotify.lookUp(link); if (Object.keys(store.data.records).length > 40) throw new Error('That’s plenty of records. Remove one first.'); store.set('records', r.uri, r); return r; }, drop: (uri) => store.set('records', String(uri), null) };
  handle('music', async (op, arg) => { if (!Object.hasOwn(MUSIC, op)) return { ok: false, error: 'Unknown' }; try { return { ok: true, value: await MUSIC[op](arg) }; } catch (e) { return { ok: false, error: e.message, code: e.code }; } });
  ipcMain.on('solid', (e, yes) => { if (fromPage(e)) { wantSolid = !!yes; solidify(); } });
  ipcMain.on('shape', (e, rects) => { if (!CUT || !fromPage(e) || !Array.isArray(rects) || rects.length > 5000) return; win.setShape(rects.filter((r) => r && ['x', 'y', 'width', 'height'].every((k) => Number.isInteger(r[k]) && r[k] >= 0))); }); handle('quit', () => { setImmediate(() => app.quit()); }); handle('gone', () => { waved?.(); });
  ipcMain.on('attention', (e, n) => { if (fromPage(e) && Number.isInteger(n) && n !== needs) { needs = n; pocket?.needs(n); drawMenu(); } });
  ipcMain.on('drag', (_e, mode) => { clearInterval(dragTimer); if (win.isDestroyed()) return; const side = /^size-([ns]?[ew]?)$/.exec(mode)?.[1]; if (mode !== 'move' && !side) return; const c0 = screen.getCursorScreenPoint(), b0 = win.getBounds(); const began = Date.now(); dragTimer = setInterval(() => { if (Date.now() - began > 60e3 || win.isDestroyed()) return clearInterval(dragTimer); const c = screen.getCursorScreenPoint(), dx = c.x - c0.x, dy = c.y - c0.y; if (mode === 'move') win.setBounds({ ...b0, x: b0.x + dx, y: b0.y + dy }); else { const width = Math.max(420, b0.width + (side.includes('e') ? dx : side.includes('w') ? -dx : 0)), height = Math.max(360, b0.height + (side.includes('s') ? dy : side.includes('n') ? -dy : 0)); win.setBounds({ width, height, x: side.includes('w') ? b0.x + b0.width - width : b0.x, y: side.includes('n') ? b0.y + b0.height - height : b0.y }); } }, 12); });
}
/** Closing: a question first if a message from here is still being worked on, then the star swallows the office and leaves. The computer shutting down waits for neither. */
let greeted = false, closing = false, waved = null, shutdown = 0; const showy = () => store.data.settings.show !== false && win.isVisible() && !pocket?.out;
async function close() {
  if (captain?.busy && (await stepAside(() => dialog.showMessageBox({ type: 'question', message: 'A king is still working', detail: 'You sent this message from the office, so quitting stops the work part way.', buttons: ['Keep working', 'Quit anyway'], defaultId: 0, cancelId: 0 }))).response === 0) return;
  if (!win.isDestroyed() && showy()) await new Promise((done) => { waved = done; setTimeout(done, 8000); say('command', 'bye'); }); quitting = true; app.quit();
}
app.on('second-instance', () => { if (!win) return; toggle(true); if (pocket?.out) say('command', 'star'); }); app.on('before-quit', (e) => { if (!quitting && Date.now() - shutdown > 60e3 && win && !win.isDestroyed() && (captain?.busy || showy())) { e.preventDefault(); if (!closing) { closing = true; close().catch((x) => { console.error('closing:', x); quitting = true; app.quit(); }).finally(() => { closing = false; }); } return; } quitting = true; captain?.closeAll(); spotify?.cancel(); }); app.on('window-all-closed', () => {}); app.on('activate', comeForward);
app.whenReady().then(() => {
  // The built app has its place in the Dock like any other. Started from a terminal it would only show Electron's own icon there.
  if (MAC && !app.isPackaged) app.dock?.hide(); Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false)); session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data|blob|devtools):/.test(d.url) }));
  store = new Store(path.join(app.getPath('userData'), 'office.json')); source = startWatching(); captain = new Captain({ query: async () => (await import('../../dist/claude-sdk.mjs')).query, bin: findClaude(os.homedir()), auto: () => store.data.settings.auto === true, team: () => teamNote(team()), tell: (st) => say('chat', st) }); powerMonitor.on('shutdown', () => { shutdown = Date.now(); }); try { refreshHires(HOME); } catch (e) { console.error('hires:', e.message); }
  const box = lockbox(path.join(app.getPath('userData'), 'music.key')); spotify = new Spotify({ file: path.join(app.getPath('userData'), 'music.lock'), seal: box.seal, unseal: box.unseal, open: (u) => shell.openExternal(u) }); wire(); createWindow(); pocket = makePocket({ BrowserWindow, screen, ipcMain, main: () => win, here, root, office, place, keep: (b) => store.set('settings', 'bounds', b), layer: () => store.data.settings.layer, quitting: () => quitting, changed: drawMenu, solidify }); win.webContents.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) pocket.reset(); }); tray = new Tray(trayIcon()); if (process.platform === 'win32') tray.on('click', () => tray.popUpContextMenu()); drawMenu();
  const keys = (k, f) => { if (!globalShortcut.register(k, f)) console.warn(`${k} is used by another app`); }; keys(KEYS.layer, () => { toggle(true); setLayer(store.data.settings.layer === 'float' ? store.data.settings.low || 'desktop' : 'float'); }); keys(KEYS.hide, () => toggle());
  const dir = path.join(HOME, '.claude', 'agents'); try { let t; fs.watch(dir, () => { clearTimeout(t); t = setTimeout(sendTeam, 300); }); } catch { /* no helpers folder yet */ }
  screen.on('display-removed', () => (pocket.talk ? place(goodBounds(pocket.talk)) : win.setBounds(goodBounds(win.getBounds())))); if (!app.isPackaged && process.env.OFFICE_TEST) import(process.env.OFFICE_TEST).then((m) => m.default({ app, win, store, setLayer, HOME }));
});
