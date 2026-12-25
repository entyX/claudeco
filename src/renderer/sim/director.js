// Decides where every Claude is and what they appear to be doing. No graphics here.
// Rule: a Claude only looks like they are working when the logs say they are.
import { Plan, DOOR, W, D } from './layout.js';
import { Litter } from './litter.js';
import { gist } from '../../core/words.js';

const WALK = 2.1, RUN = 3.5, DASH = 5.4;
const WORK_POSE = { think: 'think', talk: 'type', read: 'type', web: 'type', wait: 'watch', plan: 'type' };
const TRIP = { git: { cool: 3, stay: 2.6, pose: 'file' }, mail: { cool: 14, stay: 4, pose: 'mail' } };
/** What can be in a present, and what they say when they see it. */
export const TOYS = { car: 'A toy car! Vroom!', teddy: 'A teddy bear! So soft.', robot: 'A little robot! Beep boop.', plane: 'A plane! Off we go!', duck: 'A rubber duck! Now I can debug.', train: 'A train! Choo choo!', rocket: 'A rocket! Three, two, one…' };
const GIFTS = 6, REFILL = 90;
const near = (b, x, z, r = 0.12) => Math.hypot(b.x - x, b.z - z) < r;
const file = (p) => String(p || '').split('/').pop();
const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

export class Director {
  /**
   * @param saved room id to furniture the person has moved there
   * @param linger how long people stay once they are finished, in milliseconds, by `clock`
   * @param guests who the person asked in without a task: body key to {room, staff, pal}
   * @param cast picks which of the regular helpers a new one is. Told the new agent and the bodies here, answers with an id or null
   * @param playful whether people with nothing to do get up now and then to play
   */
  constructor({ random = Math.random, patience = 14, saved = () => null, linger = () => 0, clock, guests = () => ({}), cast = () => null, playful = false } = {}) { Object.assign(this, { linger, guests, cast, playful, clock: clock || (() => this.t * 1000) }); this.gifts = new Map(); this.saved = saved; this.plans = new Map(); this.trash = new Map(); this.cleaning = new Map(); this.table = new Map(); this.errand = new Map(); this.random = random; this.patience = patience; this.bodies = new Map(); this.seats = new Map(); this.staff = []; this.t = 0; this.byAgent = new Map(); this.sounds = []; }

  body(id) { return this.bodies.get(this.byAgent.get(id)); }
  #seatMap(room) { let m = this.seats.get(room); if (!m) this.seats.set(room, m = new Map()); return m; }
  #release(b) { if (b.seat) { const m = this.#seatMap(b.seatRoom); if (m.get(b.seat.id) === b.key) m.delete(b.seat.id); b.seat = null; } }
  plan(room) { let p = this.plans.get(room); if (!p) this.plans.set(room, p = new Plan(this.saved(room))); return p; }
  #claim(b, list) { const m = this.#seatMap(b.room); const s = list.find((x) => !m.has(x.id)); if (!s) return null; this.#release(b); m.set(s.id, b.key); b.seat = s; b.seatRoom = b.room; if (s.type === 'desk') this.plan(b.room).bringOut(s.id); return s; }
  #mine(b, ...types) { return b.seat && b.seatRoom === b.room && types.includes(b.seat.type); }
  #workSeat(b) {
    const p = this.plan(b.room); if (this.#mine(b, 'desk')) return b.seat;
    if (b.leader && this.#claim(b, p.desks.slice(0, 1))) return b.seat;
    // Six helper desks at most. After that it is a laptop on the couch, a beanbag or the floor.
    if (this.#claim(b, p.desks.slice(1)) || this.#mine(b, 'rest', 'lap')) return b.seat;
    return this.#claim(b, p.lounge) || this.#floor(b);
  }
  #floor(b) { return this.#claim(b, this.plan(b.room).floor) || (b.seat = { x: 2 + this.random() * 7, z: 3.6 + this.random() * 5, rot: Math.PI / 4, id: `spot${b.key}`, type: 'lap', soft: 'floor' }, b.seatRoom = b.room, b.seat); }
  /** Nothing to do yet: relax in the lounge. */
  #restSeat(b) { return this.#mine(b, 'rest') ? b.seat : this.#claim(b, this.plan(b.room).lounge) || (this.#mine(b, 'lap') ? b.seat : this.#floor(b)); }
  /** The person moved some furniture. Anyone sitting on it goes along for the ride. */
  moveItem(room, id, x, z, r) {
    const p = this.plan(room), riders = [...this.bodies.values()].filter((b) => b.room === room && b.seat?.item === id && !b.moving && near(b, b.seat.x, b.seat.z, 0.2)); p.move(id, x, z, r); for (const b of riders) { b.x = b.seat.x; b.z = b.seat.z; b.rot = b.seat.rot; b.path = b.aim = null; b.ride = this.t + 0.4; }
  }
  /** Everything else about the furniture that people might be sitting on is sorted out on the next update. */
  addItem(room, kind, walls) { return this.plan(room).add(kind, walls); }
  removeItem(room, id) { return this.plan(room).remove(id); }

  litter(room) { let l = this.trash.get(room); if (!l) { let n = 7; for (const c of room) n = (n * 31 + c.charCodeAt(0)) | 0; this.trash.set(room, l = new Litter(n)); } return l; }
  /** How much should be lying around. The pile stays as it was while someone is sweeping it. */
  mess(room, n) { if (!this.cleaning.has(room)) this.litter(room).sync(this.plan(room), n); }
  /** Sends in the cleaner. Everyone else in the room stops until they are done. With `hold`, they keep sweeping until released. */
  clean(room, hold = false) {
    const on = this.cleaning.get(room); if (on) { on.hold = hold; return; } const plan = this.plan(room); if (!plan.first('trash') && !hold) return;
    const b = this.#make(`C:${room}`, { room, cleaner: true }), c = { hold, b }; this.cleaning.set(room, c); const l = this.litter(room);
    const out = () => { b.queue.push({ go: DOOR, then: () => { this.bodies.delete(b.key); } }); }, tip = () => { const id = plan.first('trash'), o = id && plan.items[id]; const done = () => { l.clear(); this.cleaning.delete(room); b.carry = null; this.sounds.push('done'); out(); }; if (!o) return done(); b.carry = 'bag'; const p = plan.grid.openSpot(o.x, o.z + 0.9) || DOOR; b.queue.push({ go: { ...p, rot: Math.atan2(o.x - p.x, o.z - p.z) }, carry: 'bag', pose: 'give', secs: 0.9, sound: 'drawer', then: done }); };
    const next = () => { const s = l.round(b)[0]; if (s) b.queue.push({ go: s, pose: 'sweep', secs: 0.36, sound: 'sweep', then: () => { l.sweep(b.x, b.z); next(); } }); else if (c.hold) { const p = plan.grid.openSpot(1.5 + this.random() * (W - 4), 1.5 + this.random() * (D - 3)); b.queue.push({ go: p || DOOR, pose: 'sweep', secs: 1.6, sound: 'sweep', then: next }); } else tip(); }; next();
  }
  #pause(b, dt, by) { b.moving = false; b.pose = 'pause'; if (b.seat && near(b, b.seat.x, b.seat.z, 0.2)) { let d = Math.atan2(by.x - b.x, by.z - b.z) - b.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); b.glance = Math.max(-0.5, Math.min(0.5, d)); } else { b.rot = turn(b.rot, Math.atan2(by.x - b.x, by.z - b.z), Math.min(1, dt * 5)); b.glance = 0; } }
  #spotFor(b, a) { return a?.status === 'idle' ? this.#restSeat(b) : this.#workSeat(b); }

  /** How many presents are under the tree. New ones turn up a while after the last was opened. */
  presents(room) { if (!this.plan(room).first('tree')) return 0; let g = this.gifts.get(room); if (!g) this.gifts.set(room, g = { n: GIFTS, at: 0 }); if (!g.n && this.t > g.at) g.n = GIFTS; return g.n; }
  /** Sends someone who is free over to the tree. @returns them, or null when nobody can */
  openGift(room) {
    if (!this.presents(room) || this.cleaning.has(room)) return null; const b = [...this.bodies.values()].filter((x) => x.room === room && x.idle > this.t - 0.5 && !x.step && !x.queue.length && !x.leaving).sort((p, q) => !!p.toy - !!q.toy)[0]; if (!b) return null; this.#unwrap(b); return b;
  }
  #unwrap(b) {
    const spots = this.plan(b.room).places.tree, taken = [...this.bodies.values()].some((o) => o !== b && o.room === b.room && (o.step?.gift || o.queue.some((q) => q.gift)) && o.giftAt === 0); b.giftAt = taken ? 1 : 0; b.toy = null;
    b.queue.push({ go: spots[b.giftAt], gift: true, hush: true, pose: 'unwrap', secs: 2.6, sound: 'paper', until: this.t + 40, then: () => {
      const g = this.gifts.get(b.room); if (!this.presents(b.room)) return; g.n--; if (!g.n) g.at = this.t + REFILL; const all = Object.keys(TOYS), had = [...this.bodies.values()].map((o) => o.toy), left = all.filter((x) => !had.includes(x)), from = left.length ? left : all;
      b.toy = from[Math.floor(this.random() * from.length)]; b.mood = 'gift'; b.moodUntil = this.t + 1.6; this.sounds.push('done'); this.say(b, TOYS[b.toy], 5, 'did'); b.queue.unshift({ pose: 'play', secs: 9 + this.random() * 7, hush: true });
    } });
  }
  /** Now and then someone with nothing to do gets up: for a present, to play with what was in it, for a chat, or for a little dance. @returns true when they have something new to do */
  #play(b) {
    b.idle = this.t; if (!this.playful) return false; b.fun ??= this.t + 12 + this.random() * 30; if (this.t < b.fun || b.moving) return false; b.fun = this.t + 30 + this.random() * 50; const { grid } = this.plan(b.room), r = this.random();
    if (this.presents(b.room) && (!b.toy || r < 0.35)) { this.#unwrap(b); return true; } const spot = () => { for (let i = 0; i < 12; i++) { const x = 1.6 + this.random() * (W - 3.2), z = 3.4 + this.random() * (D - 5); if (grid.isFree(x, z) && ![...this.bodies.values()].some((o) => o.room === b.room && Math.hypot(o.x - x, o.z - z) < 1.2)) return { x, z, rot: Math.PI / 4 }; } return null; };
    const mate = [...this.bodies.values()].find((o) => o !== b && o.room === b.room && o.idle > this.t - 0.5 && !o.step && !o.queue.length && !o.moving), at = spot(); if (mate && r > 0.65) { b.queue.push({ to: mate.key, pose: 'talk', secs: 4, until: this.t + 30, hush: true }); return true; }
    if (!at) return false; b.queue.push({ go: at, pose: b.toy ? 'play' : 'dance', secs: b.toy ? 10 + this.random() * 8 : 5, until: this.t + 30, hush: true }); return true;
  }
  #make(key, o) {
    const b = { key, room: o.room, x: DOOR.x, z: DOOR.z, rot: DOOR.rot, pose: 'stand', path: null, queue: [], step: null, stepT: 0, carry: null, bubble: null, moving: false, speed: 0, seat: null, agentId: null, staffId: null, leader: false, tripAt: {}, streak: 0, waitFor: 0, mood: '', leaving: false, ling: 0, guest: false, pal: null, a: null, handed: false, toy: null, born: this.t, ...o };
    this.bodies.set(key, b); return b;
  }
  #place(b, s) { b.x = s.x; b.z = s.z; b.rot = s.rot; }

  /** Matches bodies to the people who exist right now. */
  sync(world, staff = this.staff, { instant = false } = {}) {
    this.staff = staff; const agents = Object.values(world.agents); const live = new Set();
    this.hq = this.#hq(world);
    // Only Claudes that are really running are in the building.
    for (const a of agents.filter((x) => x.kind === 'leader' && x.status !== 'asleep')) {
      const key = `L:${a.id}`; live.add(key); let b = this.bodies.get(key); if (b?.leaving || b?.ling) this.#stay(b);
      if (b && a.host) b.sdk = a.host === 'sdk'; if (!b) { b = this.#make(key, { room: a.project, leader: true, agentId: a.id, sdk: a.host === 'sdk' }); this.byAgent.set(a.id, key); if (instant) this.#place(b, this.#spotFor(b, a)); }
    }
    for (const a of agents.filter((x) => x.kind === 'helper')) {
      const mine = this.bodies.get(this.byAgent.get(a.id));
      if (mine) { live.add(mine.key); if (a.status !== 'done') { mine.handed = false; if (mine.leaving || mine.ling) this.#stay(mine); } else if (!mine.handed && !instant) this.#handIn(mine, a); continue; }
      if (a.status === 'done') continue;
      // A member of staff comes in as themselves; a second copy at the same time is a separate Claude.
      // Whoever is still around from the last job, or visiting, gets up and takes this one.
      const staffed = staff.some((s) => s.id === a.type), key = `S:${a.type}`, pal = staffed ? null : this.cast(a, this.bodies), idle = (x) => x && (x.leaving || x.ling || !x.agentId); let old = staffed ? this.bodies.get(key) : pal && [...this.bodies.values()].find((x) => x.pal === pal && idle(x)), b;
      if (idle(old) && old.room !== a.project) { this.#gone(old); old = null; }
      if (idle(old)) { b = old; if (this.byAgent.get(b.agentId) === b.key) this.byAgent.delete(b.agentId); b.agentId = a.id; b.handed = false; this.#stay(b); } else b = this.#make(staffed && !old ? key : `T:${a.id}`, { room: a.project, agentId: a.id, pal, staffId: staffed && !old ? a.type : null });
      this.byAgent.set(a.id, b.key); live.add(b.key);
      if (instant) { b.room = a.project; b.queue = []; this.#place(b, this.#workSeat(b)); }
    }
    const asked = new Set(); for (const [key, g] of Object.entries(this.guests())) {
      let b = this.bodies.get(key) || (g.pal && [...this.bodies.values()].find((x) => x.pal === g.pal && !x.leaving)); if (b && !b.agentId && b.room !== g.room) { this.#gone(b); b = null; }
      if (!b) { b = this.#make(key, { room: g.room, staffId: g.staff || null, pal: g.pal || null }); if (instant) this.#place(b, this.#restSeat(b)); } else if (b.leaving || b.ling) this.#stay(b); b.guest = true; asked.add(b); live.add(b.key);
    }
    for (const b of this.bodies.values()) {
      if (b.guest && !asked.has(b)) { b.guest = false; if (!b.agentId || b.handed) { this.#dismiss(b); continue; } }
      const a = world.agents[b.agentId]; if (a) b.a = a; else if (b.a && b.a.status !== 'done') b.a = { ...b.a, status: 'done', action: null, ask: null, open: {} };
      if (!live.has(b.key) && !b.leaving && !b.cleaner) this.#rest(b);
    }
  }
  /** Finished for now. They stay a while, on the couch or playing, in case there is more to do. */
  #rest(b) {
    if (b.guest) { if (this.byAgent.get(b.agentId) === b.key) this.byAgent.delete(b.agentId); b.agentId = b.a = null; b.handed = false; return this.#stay(b); } if (b.leaving) return; const now = this.clock(), ms = this.linger(); if (!ms) return this.#dismiss(b);
    // A chat run from here closes by itself after a quiet while. That time already counts.
    if (!b.ling) { this.#stay(b); b.ling = (b.leader && b.sdk ? Math.min(now, b.a?.lastAt || now) : now) + ms; } if (now >= b.ling) this.#dismiss(b);
  }
  #gone(b) { this.#release(b); this.bodies.delete(b.key); if (this.byAgent.get(b.agentId) === b.key) this.byAgent.delete(b.agentId); }
  #hq(world) {
    const score = new Map(); for (const a of Object.values(world.agents)) { const s = (a.status === 'busy' || a.status === 'waiting' ? 1e14 : a.status === 'idle' ? 1e13 : 0) + a.lastAt; score.set(a.project, Math.max(score.get(a.project) || 0, s)); }
    let best = null, bs = -1; for (const [p, s] of score) if (s > bs) { bs = s; best = p; }
    // Staff do not commute every time two rooms trade places.
    if (this.hq && score.has(this.hq) && score.get(this.hq) >= 1e14) return this.hq;
    return best;
  }
  #stay(b) { b.leaving = false; b.ling = 0; b.carry = null; b.queue = []; b.step = null; b.path = null; b.aim = null; }
  #dismiss(b) { b.leaving = true; b.toy = null; b.step = null; b.queue = [{ pose: 'wave', secs: 1.4 }, { go: DOOR, then: () => this.#gone(b) }]; }
  say(b, text, secs = 5, kind = 'talk') { if (b && text) b.bubble = { text, until: this.t + secs, kind }; }

  /** Someone comes over when the bell rings: whoever is free, or else the captain. They stay until they have an answer. */
  summon(room, lead) {
    const free = [...this.bodies.values()].filter((b) => b.room === room && b.agentId && !b.leaving && !b.ling && !b.handed && !(b.waitFor > this.t)), b = free.find((x) => x.agentId !== lead && x.pose !== 'type' && !x.step && ['sit', 'rest', 'lounge', 'nap'].includes(x.pose)) || free.find((x) => x.agentId === lead) || free[0]; if (!b) return null;
    const at = this.plan(room).places.bell?.[0]; b.answering = true; b.queue = b.queue.filter((q) => !q.bell); b.queue.unshift({ ...(at ? { go: at } : {}), bell: true, pose: 'talk', secs: 1, say: 'Coming! Let me see…', hold: () => b.answering, keep: true }); return b;
  }
  reply(b, text) { if (!b) return; b.answering = false; this.say(b, text, Math.min(22, 9 + text.length / 12), 'answer'); if (b.step?.bell) { b.step.secs = b.stepT + 5; b.step.say = null; } else for (const q of b.queue) if (q.bell) { q.say = null; q.secs = 5; } }

  /** What lies on the reports table, in the bin under it, and on people's desks. Follows the Claude who is carrying it. */
  papers(room, world) {
    const list = world.rooms[room]?.reports || []; if (!(this.errand.get(room) > this.t)) this.table.set(room, list.findLast((r) => r.at === 'table')?.id || null); const on = this.table.get(room);
    const desks = new Set(); for (const r of list) if (r.at === 'desk' && r.id !== on) { const b = this.body(r.agent); if (b?.seat?.type === 'desk' && b.seatRoom === room && !b.moving && near(b, b.seat.x, b.seat.z, 0.2)) desks.add(b.seat.id); }
    return { reports: { out: !!on, filed: list.filter((r) => r.at === 'bin' && r.id !== on).length }, desks };
  }
  #toTable(b, step, then) { const at = this.plan(b.room).places.reports?.[0]; if (!at) return; const { room } = b; this.errand.set(room, this.t + 40); b.queue.push({ go: at, secs: 1.2, until: this.t + 35, urgent: true, ...step, then: () => { this.errand.delete(room); then?.(); } }); }

  /** Something just happened. Turns it into a trip, a chat or a handover. */
  event(e, world) {
    if (e.old) return;
    if (e.kind === 'join' || e.kind === 'leave' || e.kind === 'status') this.sync(world);
    const b = this.body(e.agent); const a = world.agents[e.agent]; if (!b || !a) return;
    switch (e.kind) {
      case 'join': {
        if (a.kind !== 'helper') break; const lead = this.body(a.parent); if (!lead) break;
        b.waitFor = this.t + this.patience; lead.queue.push({ to: b.key, carry: 'folder', secs: 1.1, pose: 'give', say: a.title, then: () => { b.carry = 'folder'; b.waitFor = 0; this.sounds.push('paper'); }, until: this.t + 30, urgent: true }); break;
      }
      case 'tool': {
        b.streak = b.lastPlace === e.place ? b.streak + 1 : 1; b.lastPlace = e.place; const t = TRIP[e.place], places = this.plan(b.room).places[e.place];
        // With no servers or mailbox in the office there is nowhere to walk to.
        if (!t || !places || b.queue.length || b.step || b.waitFor > this.t || b.streak < (t.after || 1) || this.t - (b.tripAt[e.place] ?? -99) < t.cool) break;
        b.tripAt[e.place] = this.t; b.streak = 0;
        const taken = [...this.bodies.values()].some((o) => o !== b && o.room === b.room && o.step?.go === places[0]);
        b.queue.push({ go: places[taken ? 1 : 0], carry: e.dir === 'in' ? 'folder' : null, pose: t.pose, secs: t.stay, place: e.place, until: this.t + 20, say: e.place === 'git' ? e.label : null, sound: e.place === 'git' ? 'drawer' : null, then: () => { b.carry = e.dir === 'out' ? 'folder' : null; } });
        break;
      }
      case 'message': {
        const o = this.#find(e.to, a, world); if (o && o !== b && o.room === b.room && b.queue.length < 3) b.queue.push({ to: o.key, pose: 'talk', secs: 3, say: e.text, until: this.t + 25 }); else this.say(b, e.text, 6); break;
      }
      case 'handoff': {
        const g = this.body(e.from); if (g && g !== b && g.room === b.room && !g.leaving && g.queue.length < 3) g.queue.push({ to: b.key, carry: 'page', pose: 'give', secs: 1, say: `Here’s ${file(e.file)}`, until: this.t + 20, then: () => { this.sounds.push('paper'); } }); break;
      }
      case 'say': { const text = gist(e.text, 900); this.say(b, text, Math.min(26, 6 + text.length / 18), 'say'); break; }
      case 'report': this.#toTable(b, { carry: 'page', pose: 'give', sound: 'paper' }); break;
      case 'result': if (a.did?.t === e.t && (!b.bubble || b.bubble.kind === 'did')) this.say(b, a.did.text, 5, 'did'); if (!e.ok && !e.denied) { b.mood = 'oops'; b.moodUntil = this.t + 2.2; } break;
      case 'prompt': if (e.from === 'you') { b.mood = 'alert'; b.moodUntil = this.t + 1.6; b.wakeT = this.t; const r = world.rooms[b.room]?.reports?.findLast((x) => x.agent === a.id); if (r && this.table.get(b.room) === r.id) { const keep = r.at === 'desk'; this.#toTable(b, { pose: 'file', sound: keep ? 'paper' : 'drawer', say: keep ? 'I’ll keep my report handy' : 'Filing my last report' }, () => { if (keep) b.carry = 'page'; }); } } b.busySince = this.t; break;
      case 'aside': b.mood = 'alert'; b.moodUntil = this.t + 1.6; this.say(b, 'Got your message!', 4, 'did'); break;
      case 'ask': this.sounds.push('ping'); break;
      case 'rest': if (a.kind === 'leader' && !e.interrupted && this.t - (b.busySince ?? this.t) > 8) { b.queue.push({ pose: 'cheer', secs: 2.2, until: this.t + 20 }); this.sounds.push('done'); } break;
      case 'status': if (e.status === 'done' && a.kind === 'helper' && !b.handed) this.#handIn(b, a); break;
    }
  }
  #find(to, from, world) {
    if (/^(main|parent|team-lead|leader|lead)$/i.test(to)) return this.body(from.parent);
    if (this.byAgent.has(to)) return this.body(to);
    const o = Object.values(world.agents).filter((x) => x.project === from.project && x.id !== from.id && (x.type === to || x.title === to)).sort((x, y) => y.lastAt - x.lastAt)[0]; return o && this.body(o.id);
  }
  #handIn(b, a) {
    const lead = this.body(a.parent); const free = () => { b.carry = null; this.#release(b); this.#rest(b); };
    b.handed = true; b.queue = []; b.step = null; b.waitFor = 0;
    if (lead && lead.room === b.room) b.queue.push({ to: lead.key, carry: 'page', pose: 'give', secs: 1.4, say: a.say ? gist(a.say, 600) : a.title ? `Done: ${a.title}` : 'All done!', then: () => { this.sounds.push('paper'); } });
    b.queue.push({ pose: 'cheer', secs: 1.3, then: free, keep: true });
  }
  update(dt, world) {
    this.t += dt;
    for (const [room, p] of this.plans) p.tidy(this.#seatMap(room), this.t);
    for (const b of [...this.bodies.values()]) {
      const p = this.plan(b.room); if (b.planV !== p.v) { b.planV = p.v; b.path = b.aim = null; if ((b.seat?.type === 'lap' && !p.grid.isFree(b.seat.x, b.seat.z)) || (b.seat?.item && !p.items[b.seat.item])) this.#release(b); }
      const c = this.cleaning.get(b.room); if (c && !b.cleaner) { this.#pause(b, dt, c.b); if (b.bubble && b.bubble.until < this.t) b.bubble = null; continue; }
      if (b.cleaner && c) this.litter(b.room).sweep(b.x, b.z, 0.6);
      this.#one(b, dt, world.agents[b.agentId] || b.a);
    }
  }
  #one(b, dt, a) {
    if (b.bubble && b.bubble.until < this.t) b.bubble = null;
    if (b.mood && b.moodUntil < this.t) b.mood = '';
    b.waiting = a?.status === 'waiting' && !!a; b.riding = b.ride > this.t;
    // Free: visiting, finished and staying a little, or an open chat with nothing to do. Play stops the moment there is work.
    const free = !b.leaving && (b.ling > 0 || (b.guest && !(a && a.status !== 'done')) || a?.status === 'idle'); if (!free) { if (b.step?.hush) { b.step = b.path = b.aim = null; } if (b.queue.some((q) => q.hush)) b.queue = b.queue.filter((q) => !q.hush); }
    if (!b.step) { while (b.queue.length && b.queue[0].until && b.queue[0].until < this.t) { const dead = b.queue.shift(); if (dead.urgent) dead.then?.(); } if (b.queue.length) { b.step = b.queue.shift(); b.stepT = -1; if (b.step.carry) b.carry = b.step.carry; } }
    const s = b.step;
    if (s) {
      if (s.to) {
        const o = this.bodies.get(s.to); if (!o || o.room !== b.room) { this.#finish(b, s); return; }
        if (b.stepT < 0) {
          const d = Math.hypot(o.x - b.x, o.z - b.z);
          if (d > 1.35) { if (!b.path || !b.aim || Math.hypot(b.aim.x - o.x, b.aim.z - o.z) > 0.8) { b.aim = { x: o.x, z: o.z }; const k = this.#beside(o); b.path = this.plan(b.room).grid.findPath(b, k); } if (this.#walk(b, dt, true)) return; }
          b.path = null; b.stepT = 0; this.#arrive(b, s); if (!o.step && !o.path) o.lookAt = { key: b.key, until: this.t + (s.secs || 1) + 0.6 };
        }
        b.rot = turn(b.rot, Math.atan2(o.x - b.x, o.z - b.z), Math.min(1, dt * 9));
      } else if (s.go && b.stepT < 0) { if (this.#goTo(b, s.go, dt, true)) return; b.stepT = 0; this.#arrive(b, s); } else if (b.stepT < 0) { b.stepT = 0; this.#arrive(b, s); }
      b.pose = s.pose || 'stand'; b.moving = false; b.stepT += dt;
      // A trip lasts while the real action does, up to a point.
      const still = (s.place && a?.action?.place === s.place && b.stepT < 14) || (s.hold?.() && b.stepT < 50);
      if (b.stepT >= (s.secs || 0) && !still) this.#finish(b, s);
      return;
    }
    if (b.waitFor > this.t) { b.pose = 'stand'; b.moving = false; return; }
    if (b.ling) { b.ling = Math.min(b.ling, this.clock() + this.linger()); if (this.clock() >= b.ling) return this.#dismiss(b); }
    if (free || (a && a.status !== 'done')) {
      if (!free) b.toy = null; else if (this.#play(b)) return; const seat = free ? this.#restSeat(b) : this.#workSeat(b);
      if (this.#goTo(b, seat, dt, false, free ? 0.7 : 1)) return;
      if (b.carry) b.carry = null;
      const look = b.lookAt && b.lookAt.until > this.t && this.bodies.get(b.lookAt.key);
      if (look) b.rot = turn(b.rot, Math.atan2(look.x - b.x, look.z - b.z), Math.min(1, dt * 6)); else b.lookAt = null;
      b.pose = free ? this.#relax(b) : a.status === 'waiting' ? 'wave' : a.status === 'asleep' ? 'sleep' : WORK_POSE[a.action?.verb] || (a.action ? 'type' : 'think'); return;
    }
    b.pose = 'stand'; b.moving = false;
  }
  #relax(b) { if (b.seat?.type !== 'rest') return 'rest'; if (!(b.relaxUntil > this.t)) { b.relaxUntil = this.t + 25 + this.random() * 40; b.relax = this.random() < 0.35 ? 'nap' : b.seat.soft === 'bag' ? 'lounge' : 'sit'; } return b.relax; }
  #beside(o) { const dx = Math.sin(o.rot), dz = Math.cos(o.rot); const side = o.seat?.type === 'desk' && near(o, o.seat.x, o.seat.z) ? { x: o.x + 1.15, z: o.z } : { x: o.x + dx * 1.15, z: o.z + dz * 1.15 }; return { x: Math.min(W - 0.6, Math.max(0.6, side.x)), z: Math.min(D - 0.5, Math.max(0.6, side.z)) }; }
  #arrive(b, s) { if (s.say) this.say(b, s.say, Math.max(4, (s.secs || 0) + 2.5)); if (s.sound) this.sounds.push(s.sound); }
  #finish(b, s) { b.step = null; b.path = null; b.aim = null; if (s.carry) b.carry = null; s.then?.(); }
  /** Returns true while still on the way. */
  #goTo(b, spot, dt, brisk, slow = 1) {
    if (near(b, spot.x, spot.z)) { b.path = null; b.aim = null; b.moving = false; if (spot.rot !== undefined && !(b.lookAt?.until > this.t)) b.rot = turn(b.rot, spot.rot, Math.min(1, dt * 9)); return false; }
    if (!b.path || !b.aim || b.aim.x !== spot.x || b.aim.z !== spot.z) { b.aim = { x: spot.x, z: spot.z }; b.path = this.plan(b.room).grid.findPath(b, spot); }
    return this.#walk(b, dt, brisk, slow);
  }
  #walk(b, dt, brisk, slow = 1) {
    if (!b.path?.length) { if (b.aim) { b.x = b.aim.x; b.z = b.aim.z; } b.path = null; b.moving = false; return false; }
    let left = (b.cleaner ? DASH : brisk && (b.queue.length || b.path.length > 5) ? RUN : WALK) * slow * dt; b.speed = left / dt; b.moving = true; b.pose = 'walk';
    while (left > 0 && b.path.length) {
      const p = b.path[0], dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
      if (d > 0.01) b.rot = turn(b.rot, Math.atan2(dx, dz), Math.min(1, dt * 11));
      if (d <= left) { b.x = p.x; b.z = p.z; b.path.shift(); left -= d; } else { b.x += dx / d * left; b.z += dz / d * left; left = 0; }
    }
    if (!b.path.length) { b.path = null; b.moving = false; return false; } return true;
  }
}
