// The office packed away: the office window hides, and a small window the size of the star stands where the star was.
// Nothing is closed. The office's own size and place are never the small window's.
import path from 'node:path';
import { asksPointer, cutsShape, followPointer, stackWindow, windowStyle } from '../core/system.js';
import { around, beside, comeBack, hold, REACH } from '../core/pocket-math.js';

export function makePocket({ BrowserWindow, screen, ipcMain, main, here, root, office, place, keep, layer, quitting, changed, solidify = () => {} }) {
  let firm = false, star = null, loaded = null, out = false, shown = true, at = null, anchor = { x: 0.5, y: 0.7 }, moved = false, needs = 0, talk = null, told = '', pose = {}, timer;
  const alive = () => star && !star.isDestroyed();
  const areaAt = (p) => screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) }).workArea;
  const tell = () => { if (alive()) star.webContents.send('pocket', { ...pose, needs }); };
  const stop = () => clearInterval(timer);

  function stack(mode) { if (!alive()) return; stackWindow(star, mode); }
  function build() {
    if (alive()) return loaded;
    star = new BrowserWindow({ ...around(at || { x: 0, y: 0 }), transparent: true, frame: false, hasShadow: false, resizable: false, fullscreenable: false, maximizable: false, minimizable: false, skipTaskbar: true, show: false, ...windowStyle(), title: 'Claude Office', backgroundColor: '#00000000', acceptFirstMouse: true, webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
    firm = false; if (!cutsShape()) star.setIgnoreMouseEvents(true, { forward: !asksPointer() }); if (asksPointer()) followPointer({ win: star, screen, solid: () => firm }); star.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: layer() === 'float', skipTransformProcessType: true }); stack(layer());
    star.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); star.webContents.on('will-navigate', (e) => e.preventDefault());
    star.on('close', (e) => { if (!quitting()) e.preventDefault(); }); star.webContents.on('render-process-gone', () => undo());
    loaded = star.loadFile(path.join(root, 'dist', 'pocket.html')); return loaded;
  }
  /** The chat on its own: the office's window, just big enough for the chat, next to the star. `talk` remembers the office's real size and place. */
  function seat() { const { box, side, at: along } = beside(at, areaAt(at)); main().setBounds(box); const sig = side + along; if (sig !== told) { told = sig; main().webContents.send('beside', { side, at: along }); } }
  function hush() { if (!talk) return; const b = talk; main().hide(); talk = null; main().setBounds(b); solidify(); }
  function drop() { stop(); if (alive()) star.destroy(); star = null; }
  /** Something went wrong: the office simply comes back. */
  function undo() { if (quitting()) return; hush(); drop(); if (out) { out = false; main().reload(); main().showInactive(); } changed(); }

  const mine = (channel, from, fn) => ipcMain.handle(channel, (e, ...a) => { if (e.sender !== from()?.webContents) throw new Error('Not allowed'); return fn(...a); });
  const office1 = (channel, fn) => mine(channel, main, fn), star1 = (channel, fn) => ipcMain.on(channel, (e, ...a) => { if (alive() && e.sender === star.webContents) fn(...a); });

  /** The part of the office window that is on the screen, so the star plants itself where it can be seen. */
  office1('star:room', async () => { const b = main().getBounds(), a = areaAt({ x: b.x + b.width / 2, y: b.y + b.height / 2 }); at = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; await build(); const x = Math.max(b.x, a.x), y = Math.max(b.y, a.y); return { x: x - b.x, y: y - b.y, w: Math.min(b.x + b.width, a.x + a.width) - x, h: Math.min(b.y + b.height, a.y + a.height) - y }; });
  /** The star has swallowed everything: the little window takes over, exactly on top of it. */
  office1('star:land', async (p, how) => {
    const b = main().getBounds(); at = { x: Math.round(b.x + p.x), y: Math.round(b.y + p.y) }; anchor = { x: p.x / b.width, y: p.y / b.height }; moved = false; pose = how || {};
    await build(); star.setBounds(around(at)); tell(); await pause(60); star.showInactive(); star.moveTop(); shown = true; await pause(120);
  });
  office1('star:away', () => { out = true; main().hide(); changed(); });
  /** Sets the office where it should come out, while it is still hidden. Answers with its size and where the star is in it. */
  office1('star:home', () => {
    stop(); hush(); const now = office(); const to = comeBack({ star: at, office: now, anchor, area: areaAt(at), moved });
    if (to.x !== now.x || to.y !== now.y || to.width !== now.width || to.height !== now.height) { place(to); keep(office()); }
    const b = main().getBounds(); return { width: b.width, height: b.height, x: at.x - b.x, y: at.y - b.y };
  });
  office1('star:show', async () => { main().showInactive(); if (alive()) star.moveTop(); });
  office1('star:done', () => { out = false; drop(); changed(); });

  office1('star:chat', (yes) => { if (!yes || !out || !alive()) return hush(); if (!talk) { talk = office(); told = ''; } seat(); main().showInactive(); solidify(); main().focus(); star.moveTop(); });
  // The chat's top edge can be dragged too, and takes the star along.
  ipcMain.on('star:pull', (e, on) => { if (talk && !main().isDestroyed() && e.sender === main().webContents) drag(on); });
  star1('star:talk', () => main().webContents.send('command', 'talk'));
  star1('star:open', () => { stop(); main().webContents.send('command', 'star'); });
  star1('star:solid', (yes) => { firm = yes; if (!cutsShape()) star.setIgnoreMouseEvents(!yes, { forward: !asksPointer() }); });
  function drag(on) {
    stop(); if (!on) { if (moved) keep(comeBack({ star: at, office: office(), anchor, area: areaAt(at), moved })); return; }
    const c0 = screen.getCursorScreenPoint(), p0 = at, began = Date.now();
    timer = setInterval(() => { if (!alive() || Date.now() - began > 60e3) return stop(); const c = screen.getCursorScreenPoint(); if (!moved && Math.hypot(c.x - c0.x, c.y - c0.y) < 4) return; moved = true; const to = { x: p0.x + c.x - c0.x, y: p0.y + c.y - c0.y }; at = hold(to, areaAt(c)); star.setBounds(around(at)); if (talk) seat(); }, 12);
  }
  star1('star:drag', drag);
  screen.on('display-removed', () => { if (!out || !alive()) return; stop(); const to = hold(at, areaAt(at), REACH); moved ||= to.x !== at.x || to.y !== at.y; at = to; star.setBounds(around(at)); if (talk) seat(); });

  return {
    get out() { return out; },
    /** The office's real size and place while its window is only showing the chat. */
    get talk() { return talk; }, set talk(b) { if (talk) talk = b; },
    get visible() { return shown && alive(); },
    get window() { return alive() ? star : null; },
    toggle(show = !shown) { if (!alive()) return; shown = show; for (const w of talk ? [main(), star] : [star]) if (show) w.showInactive(); else w.hide(); changed(); },
    layer: stack,
    needs(n) { needs = n; tell(); },
    /** The office page was reloaded, so there is nothing to bring back from. */
    reset() { if (!out && !alive()) return; hush(); out = false; drop(); main().showInactive(); changed(); },
  };
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
