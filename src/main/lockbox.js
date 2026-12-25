// Keeps the Spotify connection in a file for this computer account only. It does not use the macOS Keychain, because
// that asks for a password there again after every update of this app.
import fs from 'node:fs'; import path from 'node:path'; import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function lockbox(keyFile) {
  const key = (make) => { try { const k = fs.readFileSync(keyFile); if (k.length === 32) return k; } catch { /* made below */ } if (!make) return null; const k = randomBytes(32); fs.mkdirSync(path.dirname(keyFile), { recursive: true }); fs.writeFileSync(keyFile, k, { mode: 0o600 }); return k; };
  return {
    seal(text) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(true), iv), b = Buffer.concat([c.update(text, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); },
    unseal(b) { const k = key(false); if (!k) throw new Error('No key'); const d = createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); },
  };
}
