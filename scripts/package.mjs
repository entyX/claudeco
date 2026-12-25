// Builds the app for the system this runs on: a Mac app, or a folder with the program in it on Windows and Linux.
import { packager } from '@electron/packager'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const on = process.platform, name = 'Claude Office'; let icon;
if (on === 'darwin') {
  const set = 'release/icon.iconset'; fs.mkdirSync(set, { recursive: true });
  for (const s of [16, 32, 128, 256, 512]) for (const k of [1, 2]) execFileSync('sips', ['-z', s * k, s * k, 'assets/icon.png', '--out', `${set}/icon_${s}x${s}${k === 2 ? '@2x' : ''}.png`], { stdio: 'ignore' });
  execFileSync('iconutil', ['-c', 'icns', set, '-o', 'release/icon.icns']); fs.rmSync(set, { recursive: true }); icon = 'release/icon.icns';
} else if (on === 'win32') icon = 'assets/icon.ico';
const [dir] = await packager({ dir: '.', out: 'release', name, ...(on === 'linux' ? { executableName: 'claude-office' } : {}), appBundleId: 'local.claude-office', platform: on, arch: process.arch, icon, overwrite: true, asar: true, prune: true, extendInfo: { LSUIElement: true, NSHighResolutionCapable: true }, win32metadata: { FileDescription: name, ProductName: name, CompanyName: name }, ignore: [/^\/(docs|test|scripts|release|node_modules)($|\/)/, /^\/src\/renderer/, /^\/\.(?!$)/] });
if (on === 'darwin') execFileSync('codesign', ['--force', '--deep', '--sign', '-', path.join(dir, `${name}.app`)], { stdio: 'inherit' });
console.log(path.join(dir, { darwin: `${name}.app`, win32: `${name}.exe` }[on] || 'claude-office'));
