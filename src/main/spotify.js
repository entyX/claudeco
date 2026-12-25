// Talks to Spotify, only after the person connects it. Sign-in happens in their browser; the office keeps
// a key that can read their playlists and press play or pause, and nothing else.
import http from 'node:http'; import fs from 'node:fs'; import { createHash, randomBytes } from 'node:crypto';

const SCOPE = 'playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state', PORT = 8888; export const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const b64 = (b) => b.toString('base64url'); const PAGE = (t) => `<!doctype html><meta charset="utf-8"><title>Claude Office</title><body style="font:600 20px system-ui;display:grid;place-items:center;height:90vh;color:#3A2440">${t}`;
export class SpotifyError extends Error { constructor(message, code) { super(message); this.code = code; } }
/** Accepts a share link or a spotify: address and returns what it points at. */
export function parseLink(text) { const m = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(playlist|album|artist|track)[/:]([A-Za-z0-9]{10,40})/.exec(String(text)); return m ? { type: m[1], id: m[2], uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` } : null; }

export class Spotify {
  /** @param o {{file:string, seal:(s:string)=>Buffer|null, unseal:(b:Buffer)=>string, open:(url:string)=>void, web?:typeof fetch, accounts?:string, api?:string, clock?:()=>number, port?:number}} */
  constructor(o) { Object.assign(this, { web: (...a) => fetch(...a), accounts: 'https://accounts.spotify.com', api: 'https://api.spotify.com/v1', site: 'https://open.spotify.com', clock: Date.now, port: PORT }, o); this.keys = null; try { this.keys = JSON.parse(o.unseal(fs.readFileSync(o.file))); } catch { /* not connected yet */ } }
  get connected() { return !!this.keys?.refresh; }
  /** Takes over a connection saved by an earlier version. */
  adopt(text) { const k = JSON.parse(text); if (!k?.refresh) throw new SpotifyError('That connection can’t be used any more. Connect again.', 'old'); this.keys = k; this.#save(); }
  #save() { const b = this.seal(JSON.stringify(this.keys)); if (b) fs.writeFileSync(this.file, b, { mode: 0o600 }); }
  disconnect() { this.keys = null; this.cancel(); fs.rmSync(this.file, { force: true }); }
  cancel() { this.waiting?.stop('cancelled'); }

  async connect(clientId) {
    const id = String(clientId || '').trim(); if (!/^[0-9a-f]{32}$/i.test(id)) throw new SpotifyError('That doesn’t look like a Client ID. It is 32 letters and numbers, near the top of your app’s page on Spotify.', 'id');
    this.cancel(); const verifier = b64(randomBytes(48)), state = b64(randomBytes(16)); let server;
    const got = new Promise((ok, no) => {
      server = http.createServer((q, a) => { const u = new URL(q.url, 'http://127.0.0.1'); if (u.pathname !== '/callback') { a.writeHead(404).end(); return; } const good = u.searchParams.get('state') === state && u.searchParams.get('code'); a.writeHead(good ? 200 : 400, { 'content-type': 'text/html' }).end(PAGE(good ? 'Connected. You can close this tab and go back to the office.' : 'That didn’t work. Go back to the office and try again.')); if (u.searchParams.get('state') !== state) return; if (good) ok(good); else no(new SpotifyError(u.searchParams.get('error') === 'access_denied' ? 'You said no on Spotify’s page, so nothing was connected.' : 'Spotify didn’t accept the connection. Check the address in your app’s settings.', 'denied')); });
      this.waiting = { stop: () => no(new SpotifyError('Connecting was cancelled.', 'cancelled')) }; setTimeout(() => no(new SpotifyError('Nobody answered on Spotify’s page. Try again when you’re ready.', 'slow')), 5 * 60e3).unref();
    }); got.catch(() => {});
    try {
      // Spotify accepts any port on this address, so a busy one is not a problem.
      const port = await new Promise((ok, no) => { server.once('error', () => { server.listen(0, '127.0.0.1', () => ok(server.address().port)); }); server.once('listening', () => ok(server.address().port)); server.listen(this.port, '127.0.0.1'); setTimeout(() => no(new SpotifyError('The office couldn’t get ready for Spotify’s answer.', 'port')), 4000).unref(); });
      const redirect = `http://127.0.0.1:${port}/callback`; this.open(`${this.accounts}/authorize?${new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: redirect, state, scope: SCOPE, code_challenge_method: 'S256', code_challenge: b64(createHash('sha256').update(verifier).digest()) })}`);
      const code = await got; await this.#token({ grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: id, code_verifier: verifier }, id);
    } finally { this.waiting = null; server.close(); server.closeAllConnections?.(); }
  }
  async #token(form, id) {
    const r = await this.web(`${this.accounts}/api/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form).toString() }).catch(() => null); if (!r) throw new SpotifyError('Couldn’t reach Spotify. Check your internet connection.', 'offline');
    const d = await r.json().catch(() => ({})); if (!r.ok) { if (d.error === 'invalid_grant') this.disconnect(); throw new SpotifyError(d.error === 'invalid_client' ? 'Spotify doesn’t know that Client ID. Copy it again from your app’s page.' : d.error === 'invalid_grant' ? 'Spotify needs you to connect again.' : 'Spotify is having trouble right now. Try again in a minute.', d.error === 'invalid_grant' ? 'reconnect' : 'token'); }
    this.keys = { id, access: d.access_token, refresh: d.refresh_token || this.keys?.refresh, until: this.clock() + (d.expires_in || 3600) * 1000 }; this.#save();
  }
  #fresh() { if (!this.connected) throw new SpotifyError('Spotify isn’t connected.', 'off'); if (this.keys.until - this.clock() > 60e3) return null; return (this.renewing ||= this.#token({ grant_type: 'refresh_token', refresh_token: this.keys.refresh, client_id: this.keys.id }, this.keys.id).finally(() => { this.renewing = null; })); }
  async call(method, path, body, again) {
    if (this.holdUntil > this.clock()) throw new SpotifyError('Spotify asked for a short break. Try again in a moment.', 'slow'); await this.#fresh();
    const r = await this.web(this.api + path, { method, headers: { authorization: `Bearer ${this.keys.access}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }).catch(() => null); if (!r) throw new SpotifyError('Couldn’t reach Spotify. Check your internet connection.', 'offline');
    if (r.status === 401 && !again) { this.keys.until = 0; return this.call(method, path, body, true); }
    const d = r.status === 204 ? null : await r.json().catch(() => null); if (r.ok) return d; const why = d?.error?.reason;
    if (r.status === 429) { this.holdUntil = this.clock() + Math.min(3600, +r.headers.get('retry-after') || 30) * 1000; throw new SpotifyError(why === 'QUOTA_EXCEEDED' ? 'Your Spotify app has used up its allowance for now. Try again later.' : 'Spotify asked for a short break. Try again in a moment.', 'slow'); }
    if (why === 'NO_ACTIVE_DEVICE' || (r.status === 404 && path.startsWith('/me/player'))) throw new SpotifyError('Spotify isn’t open anywhere.', 'device'); if (why === 'PREMIUM_REQUIRED') throw new SpotifyError('Spotify only lets Premium accounts be controlled from other apps.', 'premium');
    throw new SpotifyError(r.status === 403 ? 'Spotify said no. This needs a Premium account, and the account has to be on your app’s user list.' : 'Spotify couldn’t do that just now.', 'no');
  }
  async playlists() { const out = []; for (let offset = 0; offset < 200; offset += 50) { const d = await this.call('GET', `/me/playlists?limit=50&offset=${offset}`); for (const p of d?.items || []) if (p?.uri) out.push({ uri: p.uri, url: `https://open.spotify.com/playlist/${p.id}`, name: String(p.name || 'Untitled'), count: p.items?.total ?? p.tracks?.total ?? null, image: p.images?.at(-1)?.url && (p.images.find((i) => i.width && i.width <= 320) || p.images[0]).url }); if (!d?.next) break; } return out; }
  /** Plays on whatever Spotify is already open on. With none, opens it in Spotify instead. */
  async play({ uri, url }) {
    if (this.connected) {
      const { devices = [] } = (await this.call('GET', '/me/player/devices')) || {}; const usable = devices.filter((d) => d.id && !d.is_restricted), d = usable.find((x) => x.is_active) || usable[0];
      if (d) { await this.call('PUT', `/me/player/play?device_id=${encodeURIComponent(d.id)}`, uri ? (uri.startsWith('spotify:track:') ? { uris: [uri] } : { context_uri: uri }) : undefined); return { on: d.name }; }
    }
    const l = parseLink(url || uri || ''); this.open(l ? l.url : this.site); return { opened: true };
  }
  async press(key) { const [m, p] = { pause: ['PUT', '/me/player/pause'], next: ['POST', '/me/player/next'], prev: ['POST', '/me/player/previous'] }[key]; await this.call(m, p); }
  async now() { const d = await this.call('GET', '/me/player'); if (!d?.item) return { playing: false, title: null, device: d?.device?.name || null }; const i = d.item; return { playing: !!d.is_playing, title: i.name, by: (i.artists || []).map((a) => a.name).join(', ') || i.show?.name || '', image: (i.album?.images || i.images || [])[1]?.url || (i.album?.images || i.images || [])[0]?.url || null, at: d.progress_ms || 0, len: i.duration_ms || 0, device: d.device?.name || null, uri: d.context?.uri || null }; }
  /** Looks up a pasted link. Needs no account. */
  async lookUp(text) { const l = parseLink(text); if (!l) throw new SpotifyError('Paste a Spotify link, like the one from Share, Copy link to playlist.', 'link'); const r = await this.web(`${this.site}/oembed?url=${encodeURIComponent(l.url)}`).catch(() => null); if (!r) throw new SpotifyError('Couldn’t reach Spotify. Check your internet connection.', 'offline'); if (!r.ok) throw new SpotifyError('Spotify couldn’t find that. If the playlist is private, connect Spotify first.', 'link'); const d = await r.json().catch(() => ({})); return { uri: l.uri, url: l.url, name: String(d.title || 'Untitled').slice(0, 100), image: d.thumbnail_url || null }; }
  /** Covers come from Spotify's own picture servers and are handed on as plain data. */
  async cover(url) { let u; try { u = new URL(url); } catch { return null; } if (u.protocol !== 'https:' || !/\.(scdn\.co|spotifycdn\.com)$/.test(u.hostname)) return null; const r = await this.web(u.href).catch(() => null), type = r?.headers.get('content-type') || ''; if (!r?.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length < 1.5e6 ? `data:${type};base64,${b.toString('base64')}` : null; }
}
