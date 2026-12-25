import test from 'node:test'; import assert from 'node:assert/strict';
import { arrange, NEXT } from '../src/renderer/sim/building.js';

const whole = (at) => { const all = [...at.values()], seen = new Set([all[0].join()]), todo = [all[0]]; while (todo.length) { const [x, z] = todo.pop(); for (const [i, j] of NEXT) { const c = [x + i, z + j]; if (all.some((q) => q.join() === c.join()) && !seen.has(c.join())) { seen.add(c.join()); todo.push(c); } } } return seen.size === all.length && new Set(all.map(String)).size === all.length; };
const ids = (n) => Array.from({ length: n }, (_, i) => `r${i}`);
test('any number of rooms makes one connected, compact building', () => { for (let n = 1; n <= 12; n++) { const at = arrange(ids(n)); assert.equal(at.size, n); assert.ok(whole(at), `${n} rooms`); const xs = [...at.values()].map((c) => c[0]); assert.ok(Math.max(...xs) - Math.min(...xs) < 4); } assert.equal(arrange([]).size, 0); });
test('rooms keep their spots when another one joins, whatever order they are listed in', () => { const a = Object.fromEntries(arrange(ids(4))); const b = arrange(['new', 'r3', 'r1', 'r0', 'r2'], a); for (const id in a) assert.deepEqual(b.get(id), a[id]); assert.ok(whole(b)); });
test('a room goes on the side it was opened on', () => { const at = arrange(['a', 'b', 'c'], { a: [0, 0], b: [1, 0], c: [2, 0] }); assert.deepEqual([...at.values()], [[0, 0], [1, 0], [2, 0]]); });
test('closing the middle room pulls the rest back together', () => { const at = arrange(['a', 'c'], { a: [0, 0], c: [2, 0] }); assert.deepEqual(at.get('a'), [0, 0]); assert.ok(whole(at)); });
test('two rooms wanting one spot, or an odd save, still get their own', () => { const at = arrange(['a', 'b', 'c', 'd'], { a: [0, 0], b: [0, 0], c: 'nope', d: [1.5, null] }); assert.deepEqual(at.get('a'), [0, 0]); assert.ok(whole(at)); });
