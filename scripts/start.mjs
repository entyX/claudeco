// Starts the office with the right switches for this system. Extra words are passed on: npm start -- --demo
import electron from 'electron'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
const s = args.indexOf('--script'); if (s >= 0) env.OFFICE_TEST = pathToFileURL(path.resolve(args.splice(s, 2)[1])).href;
if (process.platform === 'linux') {
  // Newer Ubuntu versions only let Chromium's safety sandbox run when its helper belongs to root.
  const box = path.join(path.dirname(electron), 'chrome-sandbox'), read = (f) => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } }, st = fs.statSync(box, { throwIfNoEntry: false });
  const blocked = read('/proc/sys/kernel/apparmor_restrict_unprivileged_userns') === '1' || read('/proc/sys/kernel/unprivileged_userns_clone') === '0';
  if (blocked && st && !(st.uid === 0 && st.mode & 0o4000)) { console.error(`This Linux system needs one extra step before the office can start. Run these two commands once, then try again:\n\n  sudo chown root:root "${box}"\n  sudo chmod 4755 "${box}"\n`); process.exit(1); }
  if (env.DISPLAY && !args.some((a) => a.startsWith('--ozone-platform'))) args.unshift('--ozone-platform=x11');
}
const p = spawn(electron, ['.', ...args], { stdio: 'inherit', env }); p.on('exit', (code, signal) => process.exit(signal ? 0 : code ?? 0)); for (const k of ['SIGINT', 'SIGTERM']) process.on(k, () => p.kill(k));
