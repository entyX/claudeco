import { test } from 'node:test';
import assert from 'node:assert/strict';
import { around, comeBack, hold, SIZE } from '../src/core/pocket-math.js';

const area = { x: 0, y: 25, width: 1440, height: 875 };
const office = { x: 300, y: 100, width: 1080, height: 760 };
const anchor = { x: 0.5, y: 0.6 };
const fits = (b, a) => b.x >= a.x && b.y >= a.y && b.x + b.width <= a.x + a.width && b.y + b.height <= a.y + a.height;

test('the little window has the star in its middle', () => {
  assert.deepEqual(around({ x: 500, y: 400 }), { x: 425, y: 325, width: SIZE, height: SIZE });
});

test('a star left alone brings the office back to exactly where it was', () => {
  const star = { x: 840, y: 556 };
  assert.deepEqual(comeBack({ star, office, anchor, area, moved: false }), office);
  // Even when the office was hanging a little off the screen.
  const half = { ...office, x: -200 };
  assert.deepEqual(comeBack({ star: { x: 340, y: 556 }, office: half, anchor, area, moved: false }), half);
});

test('a moved star keeps its spot and the office comes out around it', () => {
  const star = { x: 700, y: 560 }, to = comeBack({ star, office: { ...office, width: 800, height: 600 }, anchor, area, moved: true });
  assert.deepEqual(to, { x: 300, y: 200, width: 800, height: 600 });
  assert.equal(star.x - to.x, 400); assert.equal(star.y - to.y, 360);
});

test('the office always comes back fully on the screen the star is on', () => {
  for (const star of [{ x: 50, y: 70 }, { x: 1390, y: 60 }, { x: 60, y: 850 }, { x: 1400, y: 860 }]) assert.ok(fits(comeBack({ star, office, anchor, area, moved: true }), area), JSON.stringify(star));
  const second = { x: 1440, y: -200, width: 1920, height: 1080 }, to = comeBack({ star: { x: 3300, y: 800 }, office, anchor, area: second, moved: true });
  assert.ok(fits(to, second)); assert.equal(to.width, office.width);
});

test('a smaller screen makes the office smaller, never hanging off it', () => {
  const small = { x: -800, y: 0, width: 800, height: 575 }, to = comeBack({ star: { x: -400, y: 300 }, office, anchor, area: small, moved: true });
  assert.ok(fits(to, small)); assert.equal(to.width, 800); assert.equal(to.height, 575);
});

test('if the office changed size while packed and no longer covers the star, it moves to the star', () => {
  const star = { x: 340, y: 150 }, shrunk = { x: 560, y: 400, width: 560, height: 460 };
  const to = comeBack({ star, office: shrunk, anchor, area, moved: false });
  assert.ok(star.x >= to.x && star.x <= to.x + to.width && star.y >= to.y && star.y <= to.y + to.height); assert.ok(fits(to, area));
});

test('a dragged star cannot be lost off the screen', () => {
  assert.deepEqual(hold({ x: -500, y: 2000 }, area), { x: 50, y: 850 });
  assert.deepEqual(hold({ x: 600, y: 400 }, area), { x: 600, y: 400 });
});

test('the chat always fits on the screen, and never covers the star', async () => {
  const { beside } = await import('../src/core/pocket-math.js'); for (const area of [{ x: 0, y: 25, width: 1440, height: 875 }, { x: -1280, y: 0, width: 1280, height: 640 }]) for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    const star = { x: area.x + 50 + (area.width - 100) * i / 10, y: area.y + 50 + (area.height - 100) * j / 10 }, { box: b, side, at } = beside(star, area), why = JSON.stringify({ star, b, side }); assert.ok(b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width + 1 && b.y + b.height <= area.y + area.height + 1, why); assert.ok(b.height >= 319, why);
    const dx = Math.max(b.x - star.x, star.x - b.x - b.width, 0), dy = Math.max(b.y - star.y, star.y - b.y - b.height, 0); assert.ok(Math.hypot(dx, dy) >= 48, why); assert.ok(at >= 44 && at <= (side === 'left' || side === 'right' ? b.height : b.width) - 44, why); }
});
