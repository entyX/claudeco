import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { list, read } from '../src/main/browse.js';
test('the filing cabinet reads its own folder and nothing outside it', () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'cab-')), root = path.join(top, 'in'); fs.mkdirSync(path.join(root, 'src'), { recursive: true }); fs.writeFileSync(path.join(root, 'a.txt'), 'hi'); fs.writeFileSync(path.join(root, '.env'), 'x'); fs.writeFileSync(path.join(top, 'out.txt'), 'no'); fs.symlinkSync(path.join(top, 'out.txt'), path.join(root, 'link.txt')); fs.writeFileSync(path.join(root, 'b.bin'), Buffer.from([1, 0, 2]));
  assert.deepEqual(list(root, '').map((f) => f.name), ['src', 'a.txt', 'b.bin', 'link.txt']); assert.equal(read(root, 'a.txt').text, 'hi'); assert.equal(read(root, 'b.bin').text, undefined);
  for (const p of ['../out.txt', path.join(top, 'out.txt'), 'link.txt']) assert.throws(() => read(root, p), /outside/); fs.rmSync(top, { recursive: true });
});
