// The door packs the office away. A Claude star floats in, swallows everything and waits on the desktop as itself;
// double-click it and it spits the office back out, waves, and leaves. Nothing is closed or restarted.
import { Vacuum, SUCK, SPIT } from '../scene/vacuum.js';
import { drawStar, CLAY } from './star-art.js';
import { h } from './dom.js';

const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const back = (x, c = 2) => { const y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; };
/** A wobble that dies away: after a landing, a gulp, a spit. */
const wobble = (t, size = 0.22) => (t < 0 || t > 1 ? 0 : Math.sin(t * 17) * Math.exp(-t * 5) * size);

/** @param o {{api, stage, calm, set, play, clear:()=>Promise<void>, fit, attention, setSolid, scene:()=>object}} */
export function makeStar(o) {
  const { api, stage, calm, set, play } = o; const vac = new Vacuum(stage);
  const fx = h('canvas', { class: 'starfx', hidden: true, 'aria-hidden': 'true' }); document.body.append(fx); const g = fx.getContext('2d');
  let rate = 1, state = 'home', talking = false, turn = 0, run = null, waiting = [];

  const busy = () => state === 'packing' || state === 'unpacking';
  // While the star is at work, clicks, keys and the wheel wait.
  for (const k of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'contextmenu', 'dblclick']) addEventListener(k, (e) => { if (!busy()) return; e.stopImmediatePropagation(); if (e.cancelable && k !== 'pointermove') e.preventDefault(); }, { capture: true, passive: false });

  function size() { const k = Math.min(devicePixelRatio, 2), w = Math.round(innerWidth * k), t = Math.round(innerHeight * k); if (fx.width !== w || fx.height !== t) { fx.width = w; fx.height = t; } g.setTransform(k, 0, 0, k, 0, 0); }
  function paint(pose, extra) { size(); g.clearRect(0, 0, innerWidth, innerHeight); if (!pose) return; extra?.(); drawStar(g, { t: Date.now() / 1000, turn, needs: 0, ...pose }); }

  /** The next drawn frame. A window covered by others is not drawn at all, so a slow timer steps in and the star still finishes. */
  const next = (f) => { let ran = false; const go = (seen) => { if (ran) return; ran = true; cancelAnimationFrame(raf); clearTimeout(late); f(performance.now(), seen); }; const raf = requestAnimationFrame(() => go(true)), late = setTimeout(() => go(false), 400); };
  /** Runs a scene of `len` seconds. A slow frame counts for little, so nothing is skipped while someone can see it. */
  const play1 = (len, step) => new Promise((done) => { let t = 0, last = null; const tick = (now, seen) => { t += last == null ? 0 : Math.min(seen ? 0.25 : 2, (now - last) / 1000) * rate; last = now; step(Math.min(t, len)); if (t < len) next(tick); else done(); }; step(0); next(tick); });
  const frames = () => new Promise((r) => next(() => next(r)));

  /** Glides from one spot to another in a slow wave, leaning into the way it is going. */
  function drift(from, to, t, len) {
    const p = Math.min(1, Math.max(0, t / len)), k = ss(p), fast = 4 * p * (1 - p), way = Math.sign(to.x - from.x) || 1;
    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, hop: fast * 16 + Math.sin(p * Math.PI * 4) * 7 * fast, lean: way * fast * 0.3, sx: 1 + fast * 0.07, sy: 1 - fast * 0.05, wiggle: 1 + fast * 0.8 };
  }
  /** Wind streaks spiralling in (or out). */
  function wind(at, t, strength, out) {
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const life = (t * 1.35 + i * 0.173) % 1, k = out ? life : 1 - life, far = 48 + k * (150 + (i % 4) * 34), a = i * 2.399 + (out ? -1 : 1) * (1 - k) * 2.2;
      g.strokeStyle = i % 3 ? '#FFF8E8' : CLAY; g.globalAlpha = strength * Math.sin(Math.PI * life) * 0.85; g.lineWidth = 2.5 + (i % 2);
      g.beginPath(); for (let j = 0; j < 6; j++) { const s = j / 5, q = far + s * 34 * (0.4 + k), b = a - s * 0.34 * (out ? -1 : 1); g[j ? 'lineTo' : 'moveTo'](at.x + Math.cos(b) * q, at.y + Math.sin(b) * q); } g.stroke();
    }
    g.globalAlpha = 1;
  }
  /** A ring and a few sparks, for the gulp and the first spit. */
  function burst(at, t) {
    if (t < 0 || t > 0.5) return; const k = t / 0.5;
    g.globalAlpha = 1 - k; g.strokeStyle = '#FFF8E8'; g.lineWidth = 6 * (1 - k) + 1; g.beginPath(); g.arc(at.x, at.y, 30 + k * 70, 0, 7); g.stroke();
    g.fillStyle = '#FFE08A'; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.4, q = 40 + ss(k) * 62; g.beginPath(); g.arc(at.x + Math.cos(a) * q, at.y + Math.sin(a) * q, 4.5 * (1 - k), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }

  /** Where the star can stand and be seen, in the page. */
  function spot(seen) { const m = vac.middle(), lo = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b)); return { x: lo(m.x, seen.x + 80, seen.x + seen.w - 80), y: lo(m.y, seen.y + 80, seen.y + seen.h - 80) }; }
  /** The outer door if it can be seen, from the room asked for first; otherwise the nearer side of the window. */
  function way(room, to) { for (const id of [room, ...stage.rooms.keys()]) { const p = id && vac.doorPoint(id); if (p) return p; } return { x: to.x < innerWidth / 2 ? -70 : innerWidth + 70, y: to.y, room: null }; }

  async function pack(room) {
    if (state !== 'home') return; state = 'packing';
    try {
      o.setSolid(false); document.body.classList.add('away'); document.getElementById('stage').title = ''; await o.clear(); const seen = await api.star.room(); if (!seen) throw new Error('No room');
      stage.snap(); fx.hidden = false; turn = 0; const to = spot(seen);
      if (calm.matches) await fade(to, false); else await swallow(room, to);
      await api.star.land(to, { turn, sound: !!set.sound, calm: calm.matches });
      // The little window is on top now, drawing the same star. Leave nothing here to flash when this one is next shown.
      paint(null); vac.time = 9; vac.dir = 'in'; stage.warp = vac; stage.frame(0, o.scene()); await frames(); await api.star.away(); state = 'packed'; run = to; settle();
    } catch (e) { console.error('pack:', e); home(); }
  }
  async function swallow(room, to) {
    const door = way(room, to), from = { x: door.x, y: door.room ? door.y + 12 : door.y }, far = Math.hypot(to.x - from.x, to.y - from.y), gliding = Math.max(0.9, Math.min(1.5, far / 300));
    const INHALE = 0.5, GULP = 0.75, len = gliding + INHALE + SUCK + GULP; let said = 0; vac.dir = 'in'; vac.time = 0; vac.spot = to; vac.door = door.room ? { room: door.room, open: 0 } : null; stage.warp = vac; play('drawer');
    await play1(len, (t) => {
      const a = t - gliding, s = a - INHALE, after = s - SUCK; vac.time = Math.max(0, s); if (vac.door) vac.door.open = ss(t / 0.25) * (1 - ss((t - 0.7) / 0.35));
      if (a < 0) return paint({ ...drift(from, to, t, gliding), size: back(Math.min(1, t / 0.32), 1.4) });
      if (s < 0) { const k = a / INHALE, crouch = Math.sin(Math.PI * Math.min(1, k * 2)) * (k < 0.5 ? 1 : 0); turn += k * 0.09; return paint({ ...to, size: 1 + back(k, 2.4) * 0.34, sx: 1 + crouch * 0.18, sy: 1 - crouch * 0.18, wiggle: 1 + k * 2 }); }
      if (after < 0) {
        const k = s / SUCK, hard = ss(k * 5) * (1 - ss((k - 0.86) * 7)); turn += 0.06 + hard * 0.17; if (said < 100) { said = 100; play('sweep'); } if (s > 0.9 && said < 101) { said = 101; play('sweep'); } if (s > 1.7 && said < 102) { said = 102; play('sweep'); }
        const shake = Math.sin(s * 47) * 0.035 * hard;
        return paint({ ...to, size: 1.34 + Math.sin(s * 13) * 0.05 * hard, sx: 1 + shake, sy: 1 - shake, wiggle: 1 + hard * 2.4 }, () => wind(to, s, hard, false));
      }
      // The gulp: it swells once, wobbles, and settles down to its own size.
      if (said < 103) { said = 103; play('done'); } const k = after / GULP, w = wobble(k, 0.34); turn += 0.05 * (1 - k);
      paint({ ...to, size: 1 + 0.34 * (1 - ss(k * 2.2)), sx: 1 + w, sy: 1 - w, wiggle: 1 + 2 * (1 - k) }, () => burst(to, after));
    });
    turn %= Math.PI * 2; vac.door = null;
  }
  /** For people who would rather have less movement: a quick fade. */
  async function fade(at, coming) {
    const canvas = document.getElementById('stage'); stage.warp = null; if (coming) { stage.frame(0, o.scene()); }
    await play1(0.35, (t) => { const k = t / 0.35; canvas.style.opacity = coming ? k : 1 - k; paint({ ...at, alpha: coming ? 1 - k : k }); });
    if (!coming) { vac.time = 9; vac.dir = 'in'; stage.warp = vac; stage.frame(0, o.scene()); } canvas.style.opacity = '';
  }

  async function unpack() {
    if (state !== 'packed') return; state = 'unpacking'; if (talking) { talking = false; o.chat.close(true); document.body.classList.remove('solo'); }
    try {
      const p = await api.star.home(); turn = 0; stage.resize(p.width, p.height); o.fit(); stage.snap(); const at = { x: p.x, y: p.y };
      // Draw the empty office and the star before the window is shown, so it appears already in place.
      vac.dir = 'out'; vac.time = 0; vac.spot = at; vac.door = null; stage.warp = calm.matches ? null : vac; fx.hidden = false; size(); paint(at);
      await api.star.show(); await frames(); if (calm.matches) { document.getElementById('stage').style.opacity = 0; } stage.frame(0, o.scene()); await frames(); await api.star.done(); o.attention();
      if (calm.matches) await fade(at, true); else await spit(at);
    } catch (e) { console.error('unpack:', e); api.star.done(); }
    home();
  }
  async function spit(at) {
    const READY = 0.42, WAVE = 0.85, door = way(null, at), to = { x: door.x, y: door.room ? door.y + 12 : door.y }, far = Math.hypot(to.x - at.x, to.y - at.y), gliding = Math.max(0.9, Math.min(1.6, far / 280)); let said = 0;
    await play1(READY + SPIT + WAVE + gliding, (t) => {
      const s = t - READY, after = s - SPIT, gone = after - WAVE; vac.time = Math.max(0, s);
      if (s < 0) { const k = t / READY; turn += 0.03 + k * 0.08; return paint({ ...at, size: 1 + back(k, 1.6) * 0.36, sx: 1 + Math.sin(k * 22) * 0.06, sy: 1 - Math.sin(k * 22) * 0.06, wiggle: 1 + 2 * k }); }
      if (after < 0) {
        if (!said) { said = 1; play('drawer'); play('sweep'); } if (s > 0.8 && said < 2) { said = 2; play('paper'); }
        const k = s / SPIT, hard = 1 - ss((k - 0.55) * 2.6), w = wobble(s / 0.7, -0.3); turn -= 0.03 + hard * 0.15;
        return paint({ ...at, size: 1.0 + 0.3 * (1 - ss(k * 1.5)), sx: 1 + w, sy: 1 - w, wiggle: 1 + hard * 2 }, () => { wind(at, s, hard * ss(s * 6), true); burst(at, s); });
      }
      if (stage.warp) { stage.warp = null; document.body.classList.remove('away'); o.setSolid(false); }
      if (gone < 0) { if (said < 3) { said = 3; play('meow'); } const k = after / WAVE, up = ss(k * 4) * (1 - ss((k - 0.75) * 4)), bob = Math.sin(after * 8) * 4 * up; return paint({ ...at, wave: up, hop: bob, lean: Math.sin(after * 8) * 0.07 * up, sx: 1 + Math.sin(after * 8) * 0.03, sy: 1 - Math.sin(after * 8) * 0.03 }); }
      const w = drift(at, to, gone, gliding); vac.door = null;
      paint({ ...w, size: 1 - ss((gone / gliding - 0.78) / 0.22) });
      // The door swings open to let it out.
      if (door.room) stage.warp = leaving(door.room, ss((gone - gliding * 0.5) / 0.3) * (1 - ss((gone - gliding * 0.92) / 0.1)));
    });
  }
  /** The part of the window that is on the screen. */
  function visible() { const x = Math.max(0, (screen.availLeft || 0) - screenX), y = Math.max(0, (screen.availTop || 0) - screenY); return { x, y, w: Math.max(160, Math.min(innerWidth, (screen.availLeft || 0) + screen.availWidth - screenX) - x), h: Math.max(160, Math.min(innerHeight, (screen.availTop || 0) + screen.availHeight - screenY) - y) }; }
  /** The app has just opened: the star pops up by itself, spits everything out, waves and leaves. */
  async function arrive() {
    state = 'unpacking'; let at = spot(visible()); turn = 0; o.setSolid(false); document.body.classList.add('away'); fx.hidden = false; const canvas = document.getElementById('stage');
    try {
      if (calm.matches) { canvas.style.opacity = 0; await frames(); await fade(at, true); return; }
      vac.dir = 'out'; vac.time = 0; vac.spot = at; vac.door = null; stage.warp = vac; await frames(); stage.snap(); at = vac.spot = spot(visible()); rate = 1.2; // only now is it known where the rooms are
      await play1(0.7, (t) => { const k = Math.min(1, t / 0.5), drop = 1 - ss(t / 0.45), w = wobble((t - 0.4) / 0.6, 0.2); turn = drop * 2.4; paint({ ...at, y: at.y - drop * 70, size: Math.max(0.01, back(k, 1.8)), sx: 1 + w, sy: 1 - w, wiggle: 1 + drop }); }); turn = 0; await spit(at);
    } catch (e) { console.error('arrive:', e); } finally { rate = 1; canvas.style.opacity = ''; home(); }
  }
  /** The app is closing: everything goes back into the star, which waves and is gone. */
  async function leave() {
    if (state !== 'home') return; state = 'packing';
    try {
      o.setSolid(false); document.body.classList.add('away'); await o.clear(); stage.snap(); fx.hidden = false; turn = 0; const at = spot(visible()); if (calm.matches) { await fade(at, false); return paint(null); }
      rate = 1.7; await swallow(null, at); rate = 1.25; play('meow');
      await play1(0.95, (t) => { const up = ss(t * 5) * (1 - ss((t - 0.5) * 6)), k = ss((t - 0.55) / 0.4); turn = k * k * 5; paint({ ...at, y: at.y - k * 46, wave: up, hop: Math.sin(t * 11) * 4 * up, size: Math.max(0.01, 1 - k) }); }); paint(null);
    } catch (e) { console.error('leave:', e); } finally { rate = 1; vac.time = 9; vac.dir = 'in'; stage.warp = vac; stage.frame(0, o.scene()); setTimeout(() => { if (state === 'packing') home(); }, 4000); }
  }
  /** Just the door, held open. */
  const leaving = (room, open) => ({ render: (draw) => { const leaf = stage.rooms.get(room)?.leaf; if (!leaf) return draw(); const shut = leaf.rotation.y; leaf.rotation.y = shut + (-1.35 - shut) * open; stage.r.shadowMap.needsUpdate = true; draw(); leaf.rotation.y = shut; } });

  function home() { state = 'home'; stage.warp = null; fx.hidden = true; document.body.classList.remove('away'); document.getElementById('stage').style.opacity = ''; o.setSolid(false); settle(); }
  /** Runs what was asked for while the star was busy. */
  function settle() { const jobs = waiting; waiting = []; for (const f of jobs) f(); }

  // While packed the 3D picture rests, but someone needing you is still noticed.
  setInterval(() => { if (state === 'packed') o.attention(); }, 2000);

  /** Just the chat, next to the star. The office stays packed away. */
  async function talk(yes = !talking) {
    if (state !== 'packed' || yes === talking) { if (yes && talking) o.chat.focus(); return; } if (!yes) return o.chat.close();
    talking = true; document.body.classList.add('solo'); o.chat.open(o.who()); await api.star.chat(true); if (talking) o.chat.focus();
  }
  /** The chat has been closed, by its own button or Escape. */
  function quiet() { if (!talking || o.chat.isOpen) return; talking = false; document.body.classList.remove('solo'); o.setSolid(false); api.star.chat(false); }

  const toggle = () => (state === 'home' ? pack() : unpack());
  return {
    pack, unpack, arrive, leave, toggle, talk, quiet, get talking() { return talking; },
    get state() { return state; },
    get busy() { return busy(); },
    /** True when there is nothing to draw. */
    get asleep() { return state === 'packed'; },
    get spot() { return run; },
    /** Things asked for from the menu bar: bring the office back first, then do them. */
    command(c, fn) {
      if (c === 'star') return toggle(); if (c === 'talk') return talk(); if (c === 'chat' && state === 'packed') return talk(true); if (c === 'sound' || state === 'home') return fn();
      waiting.push(function later() { if (state === 'home') fn(); else waiting.push(later); });
      if (state === 'packed') unpack();
    },
  };
}