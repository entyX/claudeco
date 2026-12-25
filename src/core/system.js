// Everything that differs between macOS, Windows and Linux in one place. The system is passed in, so tests can try all three on one computer.
import path from 'node:path';

const HERE = process.platform;
/** Ctrl and Alt together type letters on many Windows and Linux keyboards (ó, for one), so those use the Windows or Super key instead. */
export const shortcuts = (on = HERE) => (on === 'darwin' ? { layer: 'Control+Alt+O', hide: 'Control+Alt+H' } : { layer: 'Super+Alt+O', hide: 'Super+Alt+H' });
/** What kind of window floats without a place in the taskbar. */
export const windowStyle = (on = HERE) => (on === 'darwin' ? { type: 'panel' } : on === 'win32' ? { type: 'toolbar', roundedCorners: false } : {});
/** macOS can keep a window one step below the ordinary ones. Elsewhere it becomes an ordinary window that others can cover. */
export function stackWindow(win, mode, on = HERE) { if (mode === 'float') win.setAlwaysOnTop(true, 'floating'); else if (on === 'darwin') win.setAlwaysOnTop(true, 'normal', -1); else win.setAlwaysOnTop(false); }
/** Linux never tells a window about a pointer it lets through, so there the window is cut to the shape of what is drawn instead (see `outline.js`). */
export const cutsShape = (on = HERE) => on === 'linux';
/** Opens a file in VS Code. Windows paths need forward slashes and one in front of the drive. */
export const editorLink = (at, on = HERE) => `vscode://file${encodeURI(on === 'win32' ? `/${at.replace(/\\/g, '/').replace(/^\/+/, '')}` : at)}`;
/** The folder a chat ran in, guessed from the name Claude Code gave its log folder. Only used when the log doesn't say. */
export const guessFolder = (name) => { const drive = /^([A-Za-z])--(.*)$/.exec(name); return drive ? `${drive[1]}:\\${drive[2].replace(/-/g, '\\')}` : `/${name.replace(/^-/, '').replace(/-/g, '/')}`; };
/** Wayland doesn't let an app place its own window or keep it on top, so there the office goes through Xwayland. Null when nothing has to change. */
export function relaunchArgs(argv, env, on = HERE) { return on === 'linux' && env.XDG_SESSION_TYPE === 'wayland' && env.DISPLAY && !argv.some((a) => a.startsWith('--ozone-platform')) ? [...argv.slice(1), '--ozone-platform=x11'] : null; }

/** Places Claude Code may be installed, best first. */
export function claudePlaces(home, env = process.env, on = HERE) {
  const p = on === 'win32' ? path.win32 : path.posix, pkg = ['node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'];
  if (on === 'win32') {
    const roaming = env.APPDATA || p.join(home, 'AppData', 'Roaming'), local = env.LOCALAPPDATA || p.join(home, 'AppData', 'Local'), dirs = String(env.PATH || env.Path || '').split(';').filter(Boolean);
    // npm puts a small script on the path, and the real program in the package next to it.
    return [p.join(local, 'Microsoft', 'WinGet', 'Links', 'claude.exe'), p.join(roaming, 'npm', ...pkg), ...dirs.flatMap((d) => [p.join(d, 'claude.exe'), p.join(d, ...pkg)])];
  }
  return ['/opt/homebrew/bin/claude', '/usr/local/bin/claude', ...(on === 'linux' ? ['/usr/bin/claude', '/home/linuxbrew/.linuxbrew/bin/claude', p.join(home, '.npm-global/bin/claude')] : []), ...String(env.PATH || '').split(':').filter((d) => d.startsWith('/')).map((d) => p.join(d, 'claude'))];
}
