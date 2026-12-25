// The little star window, with a stand-in screen, windows and cursor.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { makePocket } from '../src/main/pocket.js';
import { SIZE } from '../src/core/pocket-math.js';

function setUp() {
  const handlers = new Map(), made = []; const cursor = { x: 0, y: 0 }; let area = { x: 0, y: 25, width: 1440, height: 875 }, removed;
  class Win {
    constructor(b) { this.bounds = { x: b.x, y: b.y, width: b.width, height: b.height }; this.visible = false; this.dead = false; this.webContents = { send: (...a) => this.sent.push(a), on() {}, setWindowOpenHandler() {}, reload() {} }; this.sent = []; made.push(this); }
    setBounds(b) { this.bounds = { ...b }; } getBounds() { return { ...this.bounds }; } show() { this.visible = true; } showInactive() { this.visible = true; } hide() { this.visible = false; } isVisible() { return this.visible; } isDestroyed() { return this.dead; } destroy() { this.dead = true; }
    setIgnoreMouseEvents() {} setVisibleOnAllWorkspaces() {} setAlwaysOnTop(...a) { this.top = a; } moveTop() {} focus() { this.focused = true; } on() {} loadFile() { return Promise.resolve(); }
  }
  const main = new Win({ x: 300, y: 100, width: 1080, height: 760 }); main.visible = true; let saved = null; const solids = [];
  const ipcMain = { handle: (n, f) => handlers.set(n, f), on: (n, f) => handlers.set(n, f) };
  const screen = { getDisplayNearestPoint: () => ({ workArea: area }), getCursorScreenPoint: () => ({ ...cursor }), on: (_n, f) => { removed = f; } };
  const pocket = makePocket({ BrowserWindow: Win, screen, ipcMain, main: () => main, here: '/x', root: '/x', office: () => main.getBounds(), place: (b) => main.setBounds(b), keep: (b) => { saved = b; }, layer: () => 'float', quitting: () => false, changed() {}, solidify: () => solids.push(!!pocket.talk) });
  const page = (name, ...a) => handlers.get(name)({ sender: main.webContents }, ...a), little = (name, ...a) => handlers.get(name)({ sender: pocket.window.webContents }, ...a);
  return { solids, pocket, main, made, page, little, cursor, saved: () => saved, unplug: (next) => { area = next; removed(); } };
}
async function packed() { const s = setUp(); await s.page('star:room'); await s.page('star:land', { x: 540, y: 500 }, { turn: 1 }); s.page('star:away'); return s; }

test('packing puts a small window exactly where the star stood and hides the office', async () => {
  const s = await packed(); assert.equal(s.main.visible, false); assert.equal(s.pocket.out, true);
  assert.deepEqual(s.pocket.window.getBounds(), { x: 840 - SIZE / 2, y: 600 - SIZE / 2, width: SIZE, height: SIZE });
});

test('the office comes back where it was, and the small size is never saved', async () => {
  const s = await packed(); const to = s.page('star:home');
  assert.deepEqual(to, { width: 1080, height: 760, x: 540, y: 500 }); assert.equal(s.saved(), null);
  await s.page('star:show'); const little = s.pocket.window; s.page('star:done');
  assert.equal(little.dead, true); assert.equal(s.pocket.out, false); assert.equal(s.main.visible, true);
});

test('dragging the star moves where the office returns, and saves the office there', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const s = await packed();
  Object.assign(s.cursor, { x: 840, y: 600 }); s.little('star:drag', true); Object.assign(s.cursor, { x: 640, y: 450 }); t.mock.timers.tick(30); s.little('star:drag', false);
  assert.deepEqual(s.pocket.window.getBounds(), { x: 640 - SIZE / 2, y: 450 - SIZE / 2, width: SIZE, height: SIZE });
  assert.equal(s.saved().width, 1080); assert.equal(s.saved().height, 760);
  const to = s.page('star:home'); assert.deepEqual(s.main.getBounds(), s.saved()); assert.equal(s.main.bounds.x + to.x, 640); assert.equal(s.main.bounds.y + to.y, 450);
});

test('a click that hardly moves is not a drag', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const s = await packed(), was = s.pocket.window.getBounds();
  s.little('star:drag', true); Object.assign(s.cursor, { x: 2, y: 1 }); t.mock.timers.tick(30); s.little('star:drag', false);
  assert.deepEqual(s.pocket.window.getBounds(), was); assert.equal(s.saved(), null);
});

test('a screen going away brings the star, and the office, onto the one that is left', async () => {
  const s = await packed(); s.unplug({ x: 0, y: 25, width: 700, height: 500 });
  const b = s.pocket.window.getBounds(); assert.ok(b.x + b.width <= 700 && b.y + b.height <= 525);
  s.page('star:home'); const o = s.main.getBounds(); assert.ok(o.x >= 0 && o.y >= 25 && o.x + o.width <= 700 && o.y + o.height <= 525);
});

test('hiding, showing and the layer act on the star while packed', async () => {
  const s = await packed(); s.pocket.toggle(); assert.equal(s.pocket.window.visible, false); assert.equal(s.pocket.visible, false); assert.equal(s.main.visible, false);
  s.pocket.toggle(); assert.equal(s.pocket.window.visible, true);
  s.pocket.layer('desktop'); assert.deepEqual(s.pocket.window.top, process.platform === 'darwin' ? [true, 'normal', -1] : [false]);
  s.pocket.needs(2); assert.equal(s.pocket.window.sent.at(-1)[1].needs, 2);
});

test('one click opens just the chat next to the star, and closing it puts the office\u2019s size back', async () => {
  const s = await packed(), was = s.main.getBounds(); await s.page('star:chat', true); const b = s.main.getBounds(); assert.ok(s.main.visible && s.main.focused); assert.ok(b.width < 500); assert.ok(b.y + b.height <= 600 - 46 || b.y >= 600 + 46, 'it does not cover the star'); assert.deepEqual(s.pocket.talk, was); assert.equal(s.saved(), null);
  await s.page('star:chat', false); assert.equal(s.main.visible, false); assert.equal(s.pocket.talk, null); assert.deepEqual(s.main.getBounds(), was); assert.equal(s.pocket.out, true);
});
test('the office comes back at its own size straight from the chat', async () => { const s = await packed(), was = s.main.getBounds(); await s.page('star:chat', true); const to = s.page('star:home'); assert.deepEqual([to.width, to.height], [was.width, was.height]); assert.deepEqual(s.main.getBounds(), was); });
test('the chat follows the star, from either of them', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const s = await packed(); await s.page('star:chat', true); const x = s.main.bounds.x; Object.assign(s.cursor, { x: 840, y: 600 }); s.page('star:pull', true); Object.assign(s.cursor, { x: 740, y: 560 }); t.mock.timers.tick(30); s.page('star:pull', false); assert.equal(s.main.bounds.x, x - 100); assert.equal(s.pocket.window.bounds.x, 740 - SIZE / 2);
});

test('the chat takes clicks from the moment it opens, without waiting for the pointer to move', async () => { const s = await packed(); s.solids.length = 0; await s.page('star:chat', true); assert.deepEqual(s.solids, [true]); await s.page('star:chat', false); assert.equal(s.solids.at(-1), false); });
