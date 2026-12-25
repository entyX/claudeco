import test from 'node:test';
import assert from 'node:assert/strict';
import { Plan, SPARE, HOME, DOOR, W, D, WALLS, SIDES, OPENINGS, SIGN, boxesOf, hungOf, kindOf } from '../src/renderer/sim/layout.js';
import { KINDS, GROUPS, calendar } from '../src/renderer/sim/catalog.js';
import { Director } from '../src/renderer/sim/director.js';
import { createWorld, applyEvent } from '../src/core/world.js';

// The tree is only there in December, so the tests say what day it is.
const day = (s) => { calendar.now = () => new Date(s); }; day('2026-12-20T12:00');
let seed = 1; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function stage(staff = [], more = {}) {
  const w = createWorld(); const d = new Director({ random, ...more }); let T = 1e12;
  const fire = (e) => { const ev = { t: T += 10, project: 'p', ...e }; const more = applyEvent(w, ev); d.event(ev, w); for (const m of more) d.event(m, w); };
  const run = (secs, each) => { for (let i = 0; i < secs * 30; i++) { d.update(1 / 30, w); each?.(); } };
  fire({ kind: 'room', name: 'P' }); fire({ kind: 'join', agent: 'L', role: 'leader' }); fire({ kind: 'status', agent: 'L', status: 'busy' }); d.sync(w, staff, { instant: true }); run(12);
  const helper = (id, type = 'general-purpose') => { fire({ kind: 'join', agent: id, role: 'helper', parent: 'L', type, title: `Job ${id}` }); fire({ kind: 'status', agent: id, status: 'busy' }); fire({ kind: 'tool', agent: id, id: 't', verb: 'run', place: 'desk', tool: 'Bash', label: 'x' }); };
  return { w, d, fire, run, helper };
}
test('every spot can be reached from the door without crossing furniture', () => {
  const plan = new Plan(); for (const id of SPARE) plan.bringOut(id); const { findPath, isFree } = plan.grid;
  for (const s of [...plan.desks, ...plan.lounge, ...plan.floor, ...Object.values(plan.places).flat()]) {
    const p = findPath(DOOR, s); assert.ok(p, s.id); assert.deepEqual([p.at(-1).x, p.at(-1).z], [s.x, s.z]);
    for (const q of p.slice(0, -1)) assert.ok(isFree(q.x, q.z), `${s.id} walks through something`);
    const last = p.at(-2); if (last) assert.ok(Math.hypot(last.x - s.x, last.z - s.z) < 1.3, `${s.id} is boxed in`);
  }
});
test('the leader takes a folder to a new helper, who then sits down to work', () => {
  const { d, run, helper } = stage(); helper('h'); let carried = false, given = false; const h = d.body('h');
  run(25, () => { carried ||= d.body('L').carry === 'folder' && d.body('L').moving; given ||= h.carry === 'folder'; });
  assert.ok(carried && given); assert.equal(h.pose, 'type'); assert.equal(h.seat.type, 'desk'); assert.equal(d.body('L').carry, null);
});
test('staff are only in the building while they are needed', () => {
  const { d, run, helper, fire } = stage([{ id: 'mika' }]); assert.equal(d.bodies.size, 1);
  helper('h', 'mika'); const mika = d.bodies.get('S:mika'); assert.equal(d.body('h'), mika); run(25); assert.equal(mika.pose, 'type'); assert.equal(mika.seat.type, 'desk');
  helper('h2', 'mika'); assert.equal(d.body('h2').key, 'T:h2');
  for (const id of ['h', 'h2']) fire({ kind: 'status', agent: id, status: 'done' }); let met = false; run(45, () => { met ||= mika.carry === 'page'; }); assert.ok(met); assert.deepEqual([...d.bodies.keys()], ['L:L']);
});
test('closing a chat empties the room, reopening brings Claude back, even mid-exit', () => {
  const { d, run, fire } = stage(); const set = (status) => fire({ kind: 'status', agent: 'L', status }); set('asleep'); run(20); assert.equal(d.bodies.size, 0); set('idle'); run(15); assert.equal(d.body('L').seat.type, 'rest');
  set('asleep'); run(1.8); set('busy'); run(20); assert.equal(d.bodies.size, 1); assert.equal(d.body('L').leaving, false); assert.equal(d.body('L').seat.id, 'lead');
});
test('a chat with nothing to do relaxes in the lounge and returns to its desk for work', () => {
  const { d, run, fire } = stage(); const L = d.body('L'); fire({ kind: 'status', agent: 'L', status: 'idle' }); const poses = new Set(); run(120, () => { if (!L.moving) poses.add(L.pose); });
  assert.equal(L.seat.type, 'rest'); for (const p of poses) assert.ok(['sit', 'lounge', 'nap'].includes(p), p); fire({ kind: 'status', agent: 'L', status: 'busy' }); run(12); assert.equal(L.seat.id, 'lead'); assert.equal(L.pose, 'think');
});
test('searching the web is a trip to the mailbox', () => { const { d, run, fire } = stage(); const L = d.body('L'); fire({ kind: 'tool', agent: 'L', id: 'w', verb: 'web', place: 'mail', tool: 'WebSearch', label: 'x' }); let there = false; run(14, () => { there ||= L.pose === 'mail'; }); assert.ok(there); });
const clash = (plan) => { const b = boxesOf(plan); for (const [n, p] of b) for (const [m, q] of b) if (n < m && !(p[2] <= q[0] + 0.02 || q[2] <= p[0] + 0.02 || p[3] <= q[1] + 0.02 || q[3] <= p[1] + 0.02)) return `${n} is inside ${m}`; return null; };
test('nothing overlaps, and nothing needs shuffling, with every desk out', () => { const p = new Plan(); for (const id of SPARE) p.bringOut(id); assert.equal(clash(p), null); for (const id in HOME) assert.deepEqual([p.items[id].x, p.items[id].z], [HOME[id].x, HOME[id].z], id); });
test('only the main desk stands until helpers come, and spare desks go away after', () => {
  const { d, run, helper, fire } = stage(); const p = d.plan('p'); assert.deepEqual([...p.out], ['lead']); helper('a'); helper('b'); run(20); assert.deepEqual([...p.out].sort(), ['d1', 'd2', 'lead']);
  for (const id of ['a', 'b']) fire({ kind: 'status', agent: id, status: 'done' }); run(45); assert.deepEqual([...p.out], ['lead']);
});
test('at most six helper desks, then the couch and beanbags, then the floor', () => {
  const { d, run, helper } = stage(); for (let i = 0; i < 14; i++) helper(`h${i}`); run(90); const by = {}; for (const b of d.bodies.values()) (by[b.seat.type] ||= []).push(b); assert.equal(by.desk.length, 7); assert.equal(by.rest.length, 4); assert.equal(by.lap.length, 4); for (const b of [...by.rest, ...by.lap]) assert.equal(b.pose, 'type');
});
test('someone on a laptop moves to a desk when one comes free', () => { const { d, run, helper, fire } = stage(); for (let i = 0; i < 7; i++) helper(`h${i}`); run(60); const b = [...d.bodies.values()].find((x) => x.seat.type === 'rest'); assert.ok(b); const other = [...d.bodies.values()].find((x) => x.seat.id === 'd3'); fire({ kind: 'status', agent: other.agentId, status: 'done' }); run(40); assert.equal(b.seat.type, 'desk'); });
test('moved furniture lands in a clear spot, stays put, and carries whoever is on it', () => {
  const { d, run } = stage(); const p = d.plan('p'), L = d.body('L'); d.moveItem('p', 'lead', 6.2, 7.2); assert.ok(Math.hypot(L.x - L.seat.x, L.z - L.seat.z) < 0.01); run(1); assert.ok(!L.moving); d.moveItem('p', 'couch', 6.2, 7.2, 0); assert.equal(clash(p), null); d.moveItem('p', 'bag1', -50, 99); assert.equal(clash(p), null); assert.ok(p.items.bag1.x > 0 && p.items.bag1.z < D);
  for (const id of SPARE) p.bringOut(id); assert.equal(clash(p), null); const again = new Plan(p.saved()); assert.deepEqual(again.items.lead, { ...p.items.lead, x: +p.items.lead.x.toFixed(2), z: +p.items.lead.z.toFixed(2) }); assert.equal(clash(new Plan({ lead: [2, 2, 0], board: [2, 2, 0], couch: ['x', 1, 2], nope: [1, 1, 1], mail: [2, 2, 9] })), null);
});
const hung = (plan) => { const h = hungOf(plan); for (const [id, r, a, b] of h) { const side = SIDES[r]; assert.ok(a >= -WALLS[side].len / 2 && b <= WALLS[side].len / 2, `${id} hangs off the end`); const top = !!KINDS[kindOf(id)].top; for (const [c, w] of top ? (side === 'w' || side === 'e' ? [[0, SIGN / 2]] : []) : OPENINGS[side]) assert.ok(b <= c - w + 0.01 || a >= c + w - 0.01, `${id} covers a door or window`); for (const [id2, r2, a2, b2] of h) if (id2 !== id && r2 === r && !!KINDS[kindOf(id2)].top === top) assert.ok(b <= a2 + 0.01 || b2 <= a + 0.01, `${id} covers ${id2}`); } };
test('every piece in the catalog can be added, saved, loaded and removed', () => {
  for (const [kind, K] of Object.entries(KINDS)) { if (K.fixed) continue; assert.ok(GROUPS.some((g) => g.id === K.group) && K.name && K.note); const p = new Plan(); let id = p.latest(kind); if (!id) { id = p.add(kind); assert.ok(id, `no space for ${kind}`); } assert.equal(kindOf(id), kind); assert.equal(clash(p), null); hung(p);
    const again = new Plan(JSON.parse(JSON.stringify(p.saved()))); assert.ok(again.items[id], kind); assert.ok(p.remove(id)); assert.ok(!new Plan(JSON.parse(JSON.stringify(p.saved()))).items[id], `${kind} came back`); }
});
test('things there should be one of are swapped, not doubled, and desks cannot be removed', () => { const p = new Plan(); const at = { ...p.items.bin }; const id = p.add('basket'); assert.ok(id && !p.items.bin); assert.deepEqual([p.items[id].x, p.items[id].z], [at.x, at.z]); assert.equal(p.add('bin'), 'bin'); assert.equal(p.first('trash'), 'bin'); assert.equal(p.remove('lead'), false); assert.equal(p.add('desk'), null); assert.equal(p.add('nope'), null); });
test('a full office says no instead of stacking furniture, and every seat still works', () => { const p = new Plan(); let n = 0; for (const [kind, K] of Object.entries(KINDS)) if (!K.fixed) for (let i = 0; i < K.max; i++) if (p.add(kind)) n++; assert.ok(n > 10); assert.equal(clash(p), null); hung(p); assert.ok(p.lounge.length > 6); for (const id of SPARE) p.bringOut(id); assert.equal(clash(p), null); for (const s of [...p.desks, ...p.lounge, ...p.places.git]) assert.ok(p.grid.findPath(DOOR, s), `${s.id} is walled in`); });
test('taking away the seat someone is on finds them another; no servers means no trips there', () => {
  const { d, run, fire } = stage(); fire({ kind: 'status', agent: 'L', status: 'idle' }); run(15); const L = d.body('L'), was = L.seat.item; d.removeItem('p', was); run(12); assert.ok(L.seat && L.seat.item !== was); assert.ok(!L.moving); d.removeItem('p', 'servers'); fire({ kind: 'status', agent: 'L', status: 'busy' }); fire({ kind: 'tool', agent: 'L', id: 'g', verb: 'git', place: 'git', dir: 'in', tool: 'Bash', label: 'pushing' }); assert.equal(L.queue.length, 0); run(12); assert.equal(L.seat.id, 'lead');
});
test('trash piles up in clear spots, stays put as it grows, and moves out from under furniture', () => {
  const { d } = stage(); const p = d.plan('p'), l = d.litter('p'); d.mess('p', 10); const first = l.lying.map((b) => [b.x, b.z]); assert.equal(first.length, 10); d.mess('p', 40); assert.deepEqual(l.lying.slice(0, 10).map((b) => [b.x, b.z]), first); d.moveItem('p', 'couch', 6, 8, 0); d.mess('p', 40); for (const b of l.lying) assert.ok(p.grid.isFree(b.x, b.z)); d.removeItem('p', 'bin'); d.mess('p', 40); assert.equal(l.lying.length, 0);
});
test('compacting brings the cleaner, everyone stops, the floor ends up clean, and work goes on', () => {
  const { d, run, helper, w, fire } = stage(); helper('h'); run(25); d.mess('p', 48); const h = d.body('h'), at = [h.x, h.z]; d.clean('p', true); run(20); const c = d.bodies.get('C:p'); assert.ok(c, 'still sweeping while the chat compacts'); assert.equal(h.pose, 'pause'); assert.deepEqual([h.x, h.z], at); d.sync(w); assert.ok(!c.leaving); d.mess('p', 3); assert.equal(d.litter('p').n, 48);
  d.clean('p', false); let t = 0; while (d.cleaning.has('p') && t++ < 60) run(0.5); assert.ok(t < 40, 'takes too long'); assert.equal(d.litter('p').lying.length, 0); run(10); assert.ok(!d.bodies.has('C:p')); assert.equal(h.pose, 'type'); fire({ kind: 'status', agent: 'h', status: 'done' }); run(30); assert.equal(d.bodies.size, 1);
});
test('one sweep of a full floor is quick', () => { const { d, run } = stage(); d.mess('p', 48); d.clean('p'); let t = 0; while (d.cleaning.has('p') && t < 60) { run(0.5); t += 0.5; } assert.ok(t < 22, `${t} seconds`); });

test('temporary helpers leave when finished', () => { const { d, run, helper, fire } = stage(); helper('h'); run(20); fire({ kind: 'status', agent: 'h', status: 'done' }); run(40); assert.equal(d.bodies.size, 1); });
test('a crowd all gets their own spot inside the room', () => {
  const { d, run, helper } = stage(); for (let i = 0; i < 24; i++) helper(`h${i}`); run(120); const at = [...d.bodies.values()]; assert.equal(at.length, 25);
  for (const a of at) { assert.ok(a.x > 0 && a.x < W && a.z > 0 && a.z < D); for (const b of at) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.5, `${a.key} on ${b.key}`); }
});
test('a push is a trip to the servers with a folder; stale trips are dropped', () => {
  const { d, run, fire } = stage(); const L = d.body('L'); fire({ kind: 'tool', agent: 'L', id: 'g', verb: 'git', place: 'git', dir: 'in', tool: 'Bash', label: 'pushing' });
  let there = false; run(15, () => { there ||= L.pose === 'file' && L.x > 9 && L.z < 2; }); assert.ok(there); run(10); assert.ok(Math.hypot(L.x - L.seat.x, L.z - L.seat.z) < 0.2);
  fire({ kind: 'tool', agent: 'L', id: 'g2', verb: 'git', place: 'git', dir: 'in', tool: 'Bash', label: 'pushing' }); L.queue[0].until = d.t - 1; run(1); assert.equal(L.step, null);
});
test('waiting waves, busy thinks', () => {
  const { d, run, fire } = stage(); for (const [status, pose] of [['waiting', 'wave'], ['busy', 'think']]) { fire({ kind: 'status', agent: 'L', status }); run(1); assert.equal(d.body('L').pose, pose); }
});
test('messages and fresh files bring teammates together', () => {
  const { d, run, helper, fire } = stage(); helper('a'); helper('b'); run(40); fire({ kind: 'message', agent: 'a', to: 'b', text: 'hello' }); let said = false; run(12, () => { said ||= d.body('a').bubble?.text === 'hello' && Math.hypot(d.body('a').x - d.body('b').x, d.body('a').z - d.body('b').z) < 1.6; }); assert.ok(said);
  fire({ kind: 'tool', agent: 'a', id: '1', verb: 'edit', tool: 'Edit', place: 'desk', file: '/q/x.js', label: '' }); fire({ kind: 'tool', agent: 'b', id: '2', verb: 'read', tool: 'Read', place: 'desk', file: '/q/x.js', label: '' }); let brought = false; run(12, () => { brought ||= d.body('a').bubble?.text === 'Here’s x.js'; }); assert.ok(brought);
});

test('the LED sign never covers the room name, wherever it is let go', () => {
  const p = new Plan(); for (let r = 0; r < 4; r++) for (let x = -9; x <= 9; x += 0.13) { p.move('led', x, 0, r); const o = p.items.led, half = KINDS.led.wall / 2, side = SIDES[o.r]; assert.ok(Math.abs(o.x) + half <= WALLS[side].len / 2, `off the end of ${side} at ${x}`); if (side === 'w' || side === 'e') assert.ok(Math.abs(o.x) - half >= SIGN / 2 + 0.09, `over the name on ${side} at ${x}`); }
  p.move('led', 2, 0, 1); assert.equal(p.items.led.r, 1); assert.ok(p.items.led.x > 0); p.move('led', -0.4, 0, 1); assert.ok(p.items.led.x < 0); assert.deepEqual(new Plan(p.saved()).items.led.r, 1);
});
test('things on top of a wall and things hanging on it leave each other alone', () => {
  const p = new Plan(); p.move('led', 2.6, 0, 0); p.move('camera', 2.6, 0, 0); assert.equal(p.items.camera.x, 2.6); assert.equal(p.items.led.x, 2.6);
  for (const x of [-4, -2.5, 0, 3.5]) { p.move('led', x, 0, 1); assert.equal(p.items.led.r, 1); } p.move('led', 3.62, 0, 1); assert.ok(Math.abs(p.items.led.x - 3.62) < 0.1, 'a window or door pushed the sign away'); p.move('tv', 3.62, 0, 0); p.move('led', 0.4, 0, 0); assert.equal(p.items.led.x, 0.4); hung(p);
});
test('the reports table and the bell have places to stand, and none once they are gone', () => {
  const p = new Plan(); for (const g of ['reports', 'bell']) { const places = p.places[g]; assert.equal(places.length, 2, g); const o = p.items[p.first(g)]; for (const s of places) { assert.ok(p.grid.findPath(DOOR, s), `${g} is walled in`); assert.ok(Math.cos(s.rot - Math.atan2(o.x - s.x, o.z - s.z)) > 0.6, `${g}: facing away`); for (const f of p.floor) assert.ok(Math.hypot(f.x - s.x, f.z - s.z) >= 1); } }
  assert.ok(p.remove('reports')); assert.equal(p.places.reports, null); assert.ok(p.remove('deskbell')); assert.equal(p.places.bell, null);
  const id = p.add('wallbell'); assert.ok(id); assert.equal(p.places.bell.length, 2); for (const s of p.places.bell) assert.ok(p.grid.findPath(DOOR, s)); const d = p.add('deskbell'); assert.ok(d && !p.items[id]);
});
test('an office saved before these pieces still gets them without overlaps', () => {
  const p = new Plan({ couch: [4.4, 1.6, 0], board: [9.7, 2.8, 0], 'plant-1': [4.4, 2.6, 0], tv: [0, 0, 0] }); assert.equal(clash(p), null); hung(p); for (const id of ['reports', 'deskbell', 'led']) assert.ok(p.items[id], id);
});
test('a finished job goes on the reports table; the next request files it, or takes it to the desk', () => {
  for (const [text, desk] of [['now write a poem on snails', false], ['good but can you make the oven bigger', true]]) {
    const { d, run, fire, w } = stage(); const view = () => d.papers('p', w); assert.equal(view().reports.out, false); fire({ kind: 'prompt', agent: 'L', from: 'you', text: 'Bake the bread in the oven' }); run(10); fire({ kind: 'tool', agent: 'L', id: 'e', verb: 'edit', tool: 'Edit', place: 'desk', file: '/q/oven.js', label: 'editing oven.js', lines: [['add', 'x']] }); fire({ kind: 'result', agent: 'L', id: 'e', ok: true, lines: [] });
    fire({ kind: 'say', agent: 'L', text: 'The bread is ready.' }); fire({ kind: 'rest', agent: 'L' }); fire({ kind: 'status', agent: 'L', status: 'idle' }); assert.equal(view().reports.out, false, 'not before it is carried there'); let carried = false; run(20, () => { carried ||= d.body('L').carry === 'page'; }); assert.ok(carried); assert.deepEqual(view().reports, { out: true, filed: 0 });
    fire({ kind: 'prompt', agent: 'L', from: 'you', text }); fire({ kind: 'status', agent: 'L', status: 'busy' }); assert.equal(view().reports.out, true, 'still there until it is picked up'); run(20); assert.deepEqual(view().reports, { out: false, filed: desk ? 0 : 1 }); assert.deepEqual([...view().desks], desk ? ['lead'] : []);
  }
});
test('with no reports table, reports are still kept and nobody gets stuck', () => { const { d, run, fire, w } = stage(); d.removeItem('p', d.plan('p').first('reports')); fire({ kind: 'tool', agent: 'L', id: 'e', verb: 'edit', tool: 'Edit', place: 'desk', file: '/q/a.js', label: 'x', lines: [] }); fire({ kind: 'say', agent: 'L', text: 'Ready.' }); fire({ kind: 'rest', agent: 'L' }); run(15); assert.equal(w.rooms.p.reports.length, 1); assert.ok(!d.body('L').moving); });
test('the bell brings someone over, who waits for the answer, says it, and goes back', () => {
  const { d, run, w } = stage(); void w; const L = d.body('L'), home = [L.seat.x, L.seat.z], at = d.plan('p').places.bell[0], b = d.summon('p', 'L'); assert.equal(b, L); run(12); assert.ok(Math.hypot(L.x - at.x, L.z - at.z) < 0.2, 'at the bell'); d.reply(b, 'About five more minutes.'); run(1); assert.equal(L.bubble.text, 'About five more minutes.'); run(20); assert.ok(Math.hypot(L.x - home[0], L.z - home[1]) < 0.2, 'back at the desk');
  // An answer that arrives before they do is not talked over when they get there.
  const again = d.summon('p', 'L'); run(0.3); d.reply(again, 'Nearly done!'); run(7); assert.equal(L.bubble?.text, 'Nearly done!'); assert.equal(d.summon('nowhere', 'x'), null);
});
test('Claudes say what they did', () => { const { d, fire } = stage(); fire({ kind: 'tool', agent: 'L', id: 'e', verb: 'edit', tool: 'Edit', place: 'desk', file: '/q/a.js', label: 'editing a.js', lines: [['add', 'x']] }); fire({ kind: 'result', agent: 'L', id: 'e', ok: true, lines: [] }); assert.equal(d.body('L').bubble.text, 'Changed a.js (+1)'); fire({ kind: 'say', agent: 'L', text: 'The door opens now. Next is the window.' }); assert.match(d.body('L').bubble.text, /door opens now/); fire({ kind: 'tool', agent: 'L', id: 'f', verb: 'edit', tool: 'Edit', place: 'desk', file: '/q/b.js', label: 'editing b.js', lines: [] }); fire({ kind: 'result', agent: 'L', id: 'f', ok: true, lines: [] }); assert.match(d.body('L').bubble.text, /door opens now/, 'small steps do not talk over an update'); });
test('people who are finished stay for a while, and whoever is still there takes the next job of their kind', () => {
  let n = 0; const who = new Map(), { w, d, fire, run, helper } = stage([], { linger: () => 60e3, cast: (a, bodies) => { if (!who.has(a.id)) who.set(a.id, [...bodies.values()].find((b) => b.pal && (b.ling || !b.agentId))?.pal || `p${++n}`); return who.get(a.id); } });
  const end = (id) => { fire({ kind: 'handback', agent: id, text: 'Finished.' }); fire({ kind: 'status', agent: id, status: 'done' }); }; helper('h1'); d.sync(w); run(30); const first = d.body('h1'); end('h1'); for (let i = 0; i < 20; i++) { run(1); d.sync(w); } assert.ok(d.bodies.has(first.key) && first.ling && !first.leaving);
  helper('h2'); d.sync(w); assert.equal(d.body('h2'), first); assert.equal(first.ling, 0); run(25); assert.equal(first.pose, 'type'); end('h2'); for (let i = 0; i < 100; i++) { run(1); d.sync(w); } assert.ok(!d.bodies.has(first.key)); assert.equal(n, 1);
});
test('with a wait of zero, everyone leaves as soon as they are done', () => {
  const { w, d, fire, run, helper } = stage(); helper('h'); d.sync(w); run(20); fire({ kind: 'status', agent: 'h', status: 'done' }); for (let i = 0; i < 40; i++) { run(1); d.sync(w); } assert.equal(d.body('h'), undefined);
});
test('two chats in one office are two kings, and each goes when its own chat closes', () => {
  const { w, d, fire, run } = stage([], { linger: () => 5e3 }); fire({ kind: 'join', agent: 'M', role: 'leader' }); fire({ kind: 'status', agent: 'M', status: 'busy' }); d.sync(w); run(10); assert.ok(d.body('L').leader && d.body('M').leader && d.body('L') !== d.body('M'));
  fire({ kind: 'status', agent: 'L', status: 'asleep' }); d.sync(w); assert.ok(d.body('L').ling); for (let i = 0; i < 30; i++) { run(1); d.sync(w); } assert.equal(d.body('L'), undefined); assert.ok(d.body('M'));
});
test('visitors come without a task, open presents, and go when they are sent home', () => {
  const guests = { 'P:p1': { room: 'p', pal: 'p1' } }, { w, d, run } = stage([], { guests: () => guests }); d.sync(w); run(20); const b = d.bodies.get('P:p1'); assert.ok(b?.guest); assert.equal(b.seat?.type, 'rest');
  assert.equal(d.presents('p'), 6); assert.equal(d.openGift('p'), b); assert.equal(d.openGift('p'), null); let unwrapped = false; run(14, () => { unwrapped ||= b.pose === 'unwrap'; }); assert.ok(unwrapped && b.toy); assert.equal(d.presents('p'), 5); run(20); d.playful = true; for (let i = 0; i < 60 && d.presents('p') === 5; i++) run(20); assert.ok(d.presents('p') < 5, 'they open some by themselves'); delete guests['P:p1']; d.sync(w); run(15); assert.equal(d.bodies.size, 1);
});
test('the tree stands there in December only, and stays away for that year once it is removed', () => {
  assert.ok(new Plan().items.tree); const p = new Plan(); p.move('tree', 4, 7, 0); const moved = p.saved(); assert.ok(p.remove('tree') !== false); const off = p.saved(); assert.ok(!new Plan(off).items.tree);
  try { day('2027-01-05T12:00'); assert.ok(!new Plan().items.tree); assert.deepEqual(new Plan(moved).saved().tree, moved.tree); assert.equal(new Plan(off).saved().tree, off.tree); day('2027-12-01T12:00'); assert.ok(new Plan(off).items.tree); const back = new Plan(moved).items.tree; assert.deepEqual([back.x, back.z], [moved.tree[0], moved.tree[1]]); } finally { day('2026-12-20T12:00'); }
});
