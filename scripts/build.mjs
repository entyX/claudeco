import { build } from 'esbuild';
import fs from 'node:fs';
fs.mkdirSync('dist', { recursive: true });
await build({ entryPoints: ['src/renderer/app.js'], bundle: true, format: 'esm', outfile: 'dist/app.js', minify: true, sourcemap: false, target: 'chrome140', logLevel: 'warning' });
await build({ entryPoints: ['src/renderer/style.css'], bundle: true, outfile: 'dist/app.css', loader: { '.woff2': 'file' }, assetNames: '[name]', minify: true, logLevel: 'warning' });
// The official Agent SDK, in one file. It drives the Claude Code already on this computer, so its own copy is not included.
await build({ stdin: { contents: "export { query } from '@anthropic-ai/claude-agent-sdk';", resolveDir: '.' }, bundle: true, platform: 'node', format: 'esm', outfile: 'dist/claude-sdk.mjs', minify: true, target: 'node22', logLevel: 'error', banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });
fs.copyFileSync('src/renderer/index.html', 'dist/index.html');
await build({ entryPoints: ['src/renderer/pocket.js'], bundle: true, format: 'esm', outfile: 'dist/pocket.js', minify: true, target: 'chrome140', logLevel: 'warning' });
fs.copyFileSync('src/renderer/pocket.html', 'dist/pocket.html');
