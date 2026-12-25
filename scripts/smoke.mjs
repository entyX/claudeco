// Opens the real app with made-up projects and checks that it draws, takes clicks only where something is drawn, packs away and comes back.
// Run with: npm run smoke. Pictures and results go to release/smoke.
import { BrowserWindow, screen } from 'electron'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import fs from 'node:fs'; import path from 'node:path';
const out = path.join(process.cwd(), 'release', 'smoke'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), on = process.platform, tag = process.env.SMOKE_NAME || on;
// Never blocks: the app has to keep running while the mouse moves.
const run = promisify(execFile), shell = async (c, ...a) => (await run(c, a, { encoding: 'utf8', timeout: 60e3, env: { ...process.env, DISPLAY: process.env.SMOKE_DISPLAY || process.env.DISPLAY } })).stdout;
const ps = (code) => shell('powershell', '-NoProfile', '-Command', code);
const MOUSE = "Add-Type -Name M -Namespace W -MemberDefinition '[DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware(); [DllImport(\"user32.dll\")] public static extern bool SetCursorPos(int x, int y); [DllImport(\"user32.dll\")] public static extern void mouse_event(uint f, uint x, uint y, uint d, System.UIntPtr e);'; [void][W.M]::SetProcessDPIAware(); $w=[Diagnostics.Stopwatch]::StartNew();";
/** A real click by the system's own mouse, arriving in small steps the way a hand does. */
async function click(x, y) {
  if (on === 'linux') { for (const d of [24, 12, 4, 0]) { await shell('xdotool', 'mousemove', String(x + d), String(y + d)); await wait(150); } await wait(1500); await shell('xdotool', 'click', '1'); }
  if (on === 'win32') console.log('mouse took', (await ps(`${MOUSE} foreach ($d in 24,12,4,0) { [void][W.M]::SetCursorPos(${x}+$d, ${y}+$d); Start-Sleep -Milliseconds 150 }; Start-Sleep -Milliseconds 1500; [W.M]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [W.M]::mouse_event(4,0,0,0,[UIntPtr]::Zero); $w.ElapsedMilliseconds`)).trim(), 'ms');
}
async function desktop(name) { const f = path.join(out, `${tag}-${name}.png`); try { if (on === 'linux') await shell('import', '-window', 'root', f); else if (on === 'darwin') await shell('screencapture', '-x', f); else await ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; ${MOUSE} $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${f}')`); } catch (e) { console.log('no desktop picture:', String(e.message).slice(0, 200)); } }

export default async function ({ app, win }) {
  fs.mkdirSync(out, { recursive: true }); const results = []; const check = (name, ok, more = '') => { results.push({ name, ok: !!ok, more }); console.log(`${ok ? '✔' : '✖'} ${name}${more ? ` (${more})` : ''}`); };
  const js = (c) => win.webContents.executeJavaScript(c), until = async (c, ms = 30e3) => { const end = Date.now() + ms; while (Date.now() < end) { if (await js(c).catch(() => false)) return true; await wait(250); } return false; };
  const picture = async (name) => fs.writeFileSync(path.join(out, `${tag}-${name}.png`), (await win.webContents.capturePage()).toPNG());
  let shape = null; if (on === 'linux') { const set = win.setShape.bind(win); win.setShape = (r) => { shape = r; set(r); }; }
  win.webContents.on('console-message', (e) => { if (e.level === 'error') console.log('page:', e.message); });
  // Without this, an error here opens a message box and waits for someone to click it.
  const broke = []; process.on('uncaughtException', (e) => { broke.push(e.message); console.log('app:', e.stack); });
  try {
    check('the page starts', await until('!!window.__office', 90e3)); check('the star brings the office out', await until("__office.star.state === 'home'", 60e3)); await until("!!document.querySelector('.hello button')", 5e3); await js("document.querySelector('.hello button')?.click()"); await wait(on === 'darwin' ? 3000 : 9000); // machines without a graphics card need longer to set everything up
    const seen = await win.webContents.capturePage(), b = seen.toBitmap(); let some = 0; for (let i = 3; i < b.length; i += 400) if (b[i] > 200) some++; check('the office is drawn', some / (b.length / 400) > 0.15, `${Math.round(some / (b.length / 400) * 100)}% of the window`); check('the corners stay clear', b[3] === 0); await picture('office');
    if (shape) { const { width: W } = seen.getSize(), k = Math.sqrt(b.length / 4 / (W * seen.getSize().height)); let cut = 0; for (let i = 3; i < b.length; i += 4) if (b[i] > 60) { const x = (i >> 2) % Math.round(W * k) / k, y = Math.floor((i >> 2) / Math.round(W * k)) / k; if (!shape.some((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height)) cut++; } check('nothing drawn is cut off', shape?.length > 1 && cut < 400, `${cut} dots outside ${shape?.length} pieces`); }
    if (on !== 'darwin') {
      // A plain window behind the office counts the clicks that get through.
      const back = new BrowserWindow({ ...screen.getPrimaryDisplay().workArea, frame: false, show: false, skipTaskbar: true }); await back.loadURL('data:text/html,<body style="background:%23356"><script>n=0;addEventListener("mousedown",()=>n++)</script>'); back.show(); await wait(500); if (process.env.XDG_SESSION_TYPE === 'wayland') { win.hide(); await wait(300); win.show(); } win.moveTop(); await wait(1500);
      const w = win.getBounds(), k = screen.getPrimaryDisplay().scaleFactor, at = (x, y) => [Math.round((w.x + x) * k), Math.round((w.y + y) * k)], through = () => back.webContents.executeJavaScript('n'); await js('window.__hits=0;addEventListener("pointerdown",()=>window.__hits++,true)');
      const spot = await js('(()=>{for(let y=innerHeight*.5;y<innerHeight*.8;y+=10)if(__office.pick(innerWidth/2,y)?.floor)return[Math.round(innerWidth/2),Math.round(y)];return[Math.round(innerWidth/2),Math.round(innerHeight*.6)]})()');
      await click(...at(Math.round(w.width * 0.2), 60)); await wait(500); const hits = [await through(), await js('__hits')], said = `behind ${hits[0]}, office ${hits[1]}`;
      // Known gap: on Weston, the small Wayland desktop used here, the click leaves the office alone but doesn't arrive behind it either.
      if (process.env.XDG_SESSION_TYPE === 'wayland' && !hits[0] && !hits[1]) console.log(`– a click beside the office didn't reach the window behind it: known gap on Wayland (${said})`); else check('a click beside the office goes through', hits[0] === 1 && hits[1] === 0, said);
      win.moveTop(); await wait(300); const was = await through(); await click(...at(...spot)); await wait(500); check('a click on the office stays in it', await js('__hits') === 1 && await through() === was, `behind ${await through() - was}, office ${await js('__hits')}`); await wait(1500); await desktop('desktop'); back.destroy();
    } else await desktop('desktop');
    await js('__office.settings()'); await wait(1200); check('settings open', await js("!!document.querySelector('.board')")); await picture('settings'); await js("document.querySelector('.board .x').click()"); await wait(400);
    await js('__office.star.pack()'); check('the office packs away into the star', await until('__office.star.asleep', 45e3)); await wait(800); const star = BrowserWindow.getAllWindows().find((x) => x !== win); check('the star has its own window', star?.isVisible() && !win.isVisible()); if (star) fs.writeFileSync(path.join(out, `${tag}-star.png`), (await star.webContents.capturePage()).toPNG()); await desktop('packed');
    win.webContents.send('command', 'star'); check('and comes back out', await until('!__office.star.asleep && !__office.star.busy', 45e3) && win.isVisible()); await wait(800); await picture('back');
    if (on === 'darwin') { win.hide(); await wait(300); app.emit('activate'); await wait(500); check('a click in the Dock brings it back', win.isVisible()); }
    // The made-up office does something at least every 5.2 seconds.
    win.destroy(); await wait(6000); check('nothing breaks once the window is gone', !broke.length, broke[0]);
  } catch (e) { check('nothing went wrong on the way', false, String(e?.stack || e)); }
  fs.writeFileSync(path.join(out, `${tag}.json`), JSON.stringify(results, null, 1)); app.exit(results.every((r) => r.ok) ? 0 : 1);
}
