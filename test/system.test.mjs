// What differs between macOS, Windows and Linux, tried for all three wherever this runs.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { asksPointer, claudePlaces, followPointer, cutsShape, editorLink, guessFolder, layers, relaunchArgs, shortcuts, stackWindow, windowStyle } from '../src/core/system.js';
import { describeTool, lastPart } from '../src/core/describe.js'; import { Watcher } from '../src/core/watcher.js'; import { list, read } from '../src/main/browse.js';
import { wordsFor } from '../src/renderer/ui/where.js'; import { mark, markHull, rectsOf } from '../src/renderer/ui/outline.js';

test('Claude Code is looked for where each system’s installers put it', () => {
  const w = claudePlaces('C:\\Users\\me', { APPDATA: 'C:\\Users\\me\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local', Path: 'D:\\tools;' }, 'win32');
  for (const f of ['C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe', 'C:\\Users\\me\\AppData\\Local\\Microsoft\\WinGet\\Links\\claude.exe', 'D:\\tools\\claude.exe']) assert.ok(w.includes(f), f);
  const l = claudePlaces('/home/me', { PATH: '/home/me/.nvm/versions/node/v22/bin:relative::/usr/bin' }, 'linux'); assert.ok(l.includes('/usr/bin/claude') && l.includes('/home/me/.nvm/versions/node/v22/bin/claude')); assert.ok(l.every((f) => f.startsWith('/')));
  assert.equal(claudePlaces('/Users/me', { PATH: '' }, 'darwin')[0], '/opt/homebrew/bin/claude');
});
test('Windows paths open in VS Code, and give files and folders their own names', () => {
  assert.equal(editorLink('C:\\My work\\a.js', 'win32'), 'vscode://file/C:/My%20work/a.js'); assert.equal(editorLink('/Users/me/a b.js', 'darwin'), 'vscode://file/Users/me/a%20b.js');
  assert.equal(lastPart('C:\\Users\\me\\shop\\cart.js'), 'cart.js'); assert.equal(lastPart('/home/me/shop/'), 'shop'); assert.equal(describeTool('Edit', { file_path: 'C:\\shop\\cart.js' }).label, 'editing cart.js'); assert.equal(describeTool('PowerShell', { command: 'git push' }).place, 'git');
  assert.equal(guessFolder('C--Users-me-shop'), 'C:\\Users\\me\\shop'); assert.equal(guessFolder('-home-me-shop'), '/home/me/shop');
});
test('a chat logged on Windows gets a room named after its folder', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-win-')), p = path.join(root, 'projects', 'C--Users-me-My-Shop'); fs.mkdirSync(p, { recursive: true });
  fs.writeFileSync(path.join(p, 'S1.jsonl'), `${JSON.stringify({ type: 'user', cwd: 'C:\\Users\\me\\My Shop', timestamp: new Date().toISOString(), message: { content: 'hello' } })}\r\n`); const w = new Watcher({ root }); w.poll(); const r = Object.values(w.snapshot().rooms)[0]; assert.deepEqual([r.name, r.path], ['My Shop', 'C:\\Users\\me\\My Shop']); assert.equal(w.world.agents.S1.task, 'hello');
});
test('the filing cabinet always uses forward slashes inside an office', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-files-')); fs.mkdirSync(path.join(root, 'a', 'b'), { recursive: true }); fs.writeFileSync(path.join(root, 'a', 'b', 'c.txt'), 'hi'); assert.equal(list(root, 'a')[0].path, 'a/b'); assert.equal(list(root, 'a/b')[0].path, 'a/b/c.txt'); assert.equal(read(root, 'a/b/c.txt').path, 'a/b/c.txt'); assert.throws(() => list(root, '..'), /outside/);
});
test('windows float, step back and take their shape in each system’s own way', () => {
  const said = (mode, on) => { const a = []; stackWindow({ setAlwaysOnTop: (...x) => a.push(...x) }, mode, on); return a; }; for (const on of ['darwin', 'win32', 'linux']) assert.deepEqual(said('float', on), [true, 'floating']); assert.deepEqual(said('desktop', 'darwin'), [true, 'normal', -1]); assert.deepEqual(said('desktop', 'win32'), [false]); assert.deepEqual(said('normal', 'darwin'), [false]); assert.deepEqual([layers('darwin').length, layers('win32').includes('normal')], [3, false]);
  assert.equal(windowStyle('darwin').type, 'panel'); assert.equal(windowStyle('win32').type, 'toolbar'); assert.equal(windowStyle('linux').type, undefined); const x = { XDG_SESSION_TYPE: 'x11' }, y = { WAYLAND_DISPLAY: 'wayland-0' }; assert.deepEqual(['darwin', 'win32', 'linux'].map((on) => [cutsShape(on, y), asksPointer(on, x)]), [[false, false], [false, true], [true, true]]); assert.deepEqual([cutsShape('linux', x), asksPointer('linux', y)], [false, false]); assert.equal(shortcuts('darwin').layer, 'Control+Alt+O'); assert.equal(shortcuts('win32').layer, 'Super+Alt+O');
});
test('a window that lets clicks through still hears where the pointer is, and when it has left', async () => {
  const sent = [], p = { x: 5, y: 5 }; let solid = false; const stop = followPointer({ win: { isDestroyed: () => false, isVisible: () => true, getBounds: () => ({ x: 100, y: 100, width: 50, height: 50 }), webContents: { send: (_c, d) => sent.push(d) } }, screen: { getCursorScreenPoint: () => p }, solid: () => solid, every: 5 }), wait = () => new Promise((r) => setTimeout(r, 40));
  await wait(); assert.deepEqual(sent, []); Object.assign(p, { x: 110, y: 120 }); await wait(); assert.deepEqual(sent, [{ x: 10, y: 20 }]); solid = true; p.x = 111; await wait(); assert.equal(sent.length, 1); solid = false; p.x = 300; await wait(); assert.deepEqual(sent.at(-1), null); assert.equal(sent.length, 2); stop();
});
test('on Wayland the app starts again through Xwayland, once', () => {
  const env = { XDG_SESSION_TYPE: 'wayland', DISPLAY: ':0' }; assert.deepEqual(relaunchArgs(['app', '--demo'], env, 'linux'), ['--demo', '--ozone-platform=x11']); assert.equal(relaunchArgs(['app', '--ozone-platform=x11'], env, 'linux'), null); assert.equal(relaunchArgs(['app'], { ...env, XDG_SESSION_TYPE: 'x11' }, 'linux'), null); assert.equal(relaunchArgs(['app'], { XDG_SESSION_TYPE: 'wayland' }, 'linux'), null); assert.equal(relaunchArgs(['app'], env, 'darwin'), null);
});
test('keys and places are called what that system calls them', () => { assert.equal(wordsFor('MacIntel').files, 'Finder'); assert.equal(wordsFor('Win32').files, 'File Explorer'); assert.equal(wordsFor('Linux x86_64').paste, 'Ctrl V'); assert.equal(wordsFor('darwin').computer, 'Mac'); });
test('the drawn squares become a few rectangles that cover exactly the same squares', () => {
  const cols = 9, rows = 7, on = new Uint8Array(cols * rows); mark(on, cols, rows, { left: 8, right: 40, top: 8, bottom: 32 }); mark(on, cols, rows, { left: 50, right: 900, top: 40, bottom: 41 }); const rects = rectsOf(on, cols, rows), back = new Uint8Array(cols * rows); assert.equal(rects.length, 2);
  for (const r of rects) for (let y = r.y / 8; y < (r.y + r.height) / 8; y++) for (let x = r.x / 8; x < (r.x + r.width) / 8; x++) { assert.equal(back[y * cols + x], 0); back[y * cols + x] = 1; } assert.deepEqual(back, on);
});

test('a room given by its corners fills every square it touches, and little more', () => {
  const cols = 20, rows = 14, on = new Uint8Array(cols * rows); markHull(on, cols, rows, [[80, 8], [80, 60], [150, 44], [10, 44], [80, 88], [76, 50]]); const at = (x, y) => on[Math.floor(y / 8) * cols + Math.floor(x / 8)];
  for (const [x, y] of [[80, 9], [80, 87], [11, 44], [149, 44], [60, 30], [110, 66]]) assert.ok(at(x, y), `${x},${y}`); for (const [x, y] of [[10, 10], [150, 10], [12, 84], [148, 84], [80, 100]]) assert.ok(!at(x, y), `${x},${y}`); const none = new Uint8Array(cols * rows); markHull(none, cols, rows, [[1, 1], [5, 5]]); markHull(none, cols, rows, [[NaN, 1], [5, 5], [9, 1]]); assert.ok(!none.includes(1));
});
test('pixels from the graphics card, bottom row first, land in the right squares', async () => {
  const { squaresOf } = await import('../src/renderer/ui/outline.js'); const w = 32, h = 16, px = new Uint8Array(w * h * 4); const dot = (x, y) => { px[(y * w + x) * 4 + 3] = 255; };
  dot(2, 14); dot(30, 0); assert.deepEqual([...squaresOf(px, w, h, 8, 4, 2)], [1, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual([...squaresOf(px, w, h, 16, 2, 1)], [1, 1]); assert.ok(!squaresOf(new Uint8Array(w * h * 4), w, h, 8, 4, 2).includes(1));
});
