// Every sound is made here, softly. Off until the person turns it on.
let ctx, out, on = false, noise;
export function setSound(v) { on = v; if (on && !ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.32; out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ctx) on ? ctx.resume() : ctx.suspend(); }
function tone(f, at, len, vol, type = 'sine', to = f) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); }
function hiss(at, len, vol, freq, q = 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.1); s.stop(t + len); }
const S = {
  key: () => hiss(0, 0.028, 0.1 + Math.random() * 0.05, 1900 + Math.random() * 1500, 2.5), paper: () => { hiss(0, 0.13, 0.16, 4200, 0.7); hiss(0.08, 0.1, 0.1, 5200, 0.7); }, drawer: () => { hiss(0, 0.24, 0.2, 420, 0.9); tone(120, 0.2, 0.11, 0.3, 'triangle', 70); },
  sweep: () => { hiss(0, 0.2, 0.12, 2600, 0.6); hiss(0.19, 0.18, 0.09, 3300, 0.6); },
  bell: () => { for (const [f, v] of [[1480, 0.2], [2220, 0.12], [3520, 0.07]]) { tone(f, 0, 1.3, v); tone(f, 0.16, 1.5, v * 0.8); } },
  ping: () => { tone(660, 0, 0.35, 0.24, 'triangle'); tone(880, 0.13, 0.5, 0.24, 'triangle'); }, done: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.4, 0.17, 'triangle')), purr: () => { for (let i = 0; i < 16; i++) hiss(i * 0.07, 0.05, 0.3, 90, 2); }, meow: () => { tone(620, 0, 0.16, 0.13, 'sawtooth', 860); tone(860, 0.14, 0.24, 0.1, 'sawtooth', 500); }, tap: () => tone(340, 0, 0.06, 0.12, 'triangle', 240),
};
export const play = (n) => { if (on && ctx?.state === 'running') S[n]?.(); };
