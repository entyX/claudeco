import test from 'node:test'; import assert from 'node:assert/strict';
import { turns, ringSize, bearing, between, quarters, magnet } from '../src/renderer/sim/spin.js';
import { KINDS } from '../src/renderer/sim/catalog.js';
import { Plan } from '../src/renderer/sim/layout.js';
const Q = Math.PI / 2;

test('only pieces with a front to turn get a ring', () => { assert.equal(turns('couch'), true); assert.equal(turns('d3'), true); assert.equal(turns('lead'), true); assert.equal(turns('plant-2'), true); for (const id of ['board', 'rug', 'tv', 'led', 'wallbell-1', undefined]) assert.equal(turns(id), false, String(id)); });
test('every ring goes around its piece and stays a sensible size', () => { for (const [k, K] of Object.entries(KINDS)) if (turns(k)) { const r = ringSize(k), b = K.solid || K.room; assert.ok(r >= 0.78 && r <= 2.25, k); if (r < 2.25) for (const x of [b[0], b[2]]) for (const z of [b[1], b[3]]) assert.ok(Math.hypot(x, z) < r, k); } });
test('a swing is followed the short way round, past any number of turns', () => { const c = { x: 5, z: 5 }; let sum = 0, last = bearing({ x: 5, z: 7 }, c); assert.equal(last, 0); for (let i = 1; i <= 50; i++) { const a = i * 0.2, at = bearing({ x: 5 + Math.sin(a), z: 5 + Math.cos(a) }, c); sum += between(last, at); last = at; } assert.ok(Math.abs(sum - 10) < 1e-9); assert.equal(quarters(sum), 6); });
test('it clicks onto a quarter turn, never jumps, and never turns backwards', () => { let was = magnet(-7); for (let a = -7; a < 7; a += 0.01) { const m = magnet(a); assert.ok(m >= was - 1e-9 && m - was < 0.03, a); was = m; } for (let n = -4; n <= 4; n++) assert.ok(Math.abs(magnet(n * Q + 0.05) - n * Q) < 0.006); });
test('dragging the ring round to the right turns a piece the way right-clicking does', () => { const p = new Plan(); const o = p.items.couch; p.move('couch', 6, 7.5, o.r + quarters(Q * 1.1)); assert.equal(p.items.couch.r, (o.r + 1) % 4); p.move('couch', 6, 7.5, o.r + quarters(-Q)); assert.equal(p.items.couch.r, (o.r + 3) % 4); });
