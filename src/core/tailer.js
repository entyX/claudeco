import fs from 'node:fs';

const CHUNK = 1 << 20;
const MAX_LINE = 48 << 20;

/** Follows an append-only file and returns only complete lines. Works in bytes, so split characters survive. */
export class Tailer {
  constructor(path, { tailBytes = 768 * 1024 } = {}) {
    this.path = path; this.tailBytes = tailBytes; this.offset = -1; this.rest = []; this.restLen = 0; this.skipFirst = false;
  }
  read() {
    let fd; try { fd = fs.openSync(this.path, 'r'); } catch { return []; }
    try {
      const size = fs.fstatSync(fd).size;
      if (this.offset < 0 || size < this.offset) {
        this.offset = this.offset < 0 ? Math.max(0, size - this.tailBytes) : 0;
        this.skipFirst = this.offset > 0; this.rest = []; this.restLen = 0;
      }
      const out = [];
      while (this.offset < size) {
        const buf = Buffer.allocUnsafe(Math.min(CHUNK, size - this.offset));
        const n = fs.readSync(fd, buf, 0, buf.length, this.offset);
        if (!n) break;
        this.offset += n; this.#split(buf.subarray(0, n), out);
      }
      return out;
    } finally { fs.closeSync(fd); }
  }
  /** Lines from just before where reading starts that mention any of `words`. For small facts in long logs, without reading all of it. */
  before(words, bytes = 12 << 20) {
    let fd; try { fd = fs.openSync(this.path, 'r'); } catch { return []; }
    try {
      const end = Math.max(0, fs.fstatSync(fd).size - this.tailBytes), from = Math.max(0, end - bytes); if (this.offset >= 0 || !end) return [];
      const buf = Buffer.allocUnsafe(end - from), n = fs.readSync(fd, buf, 0, buf.length, from), all = buf.subarray(0, n), out = []; let start = from ? all.indexOf(10) + 1 : 0, nl;
      while ((nl = all.indexOf(10, start)) !== -1) { const line = all.subarray(start, nl); start = nl + 1; if (line.length < CHUNK && words.some((w) => line.includes(w))) out.push(line.toString('utf8')); }
      return out;
    } finally { fs.closeSync(fd); }
  }
  #split(buf, out) {
    let start = 0, nl;
    while ((nl = buf.indexOf(10, start)) !== -1) {
      const line = Buffer.concat([...this.rest, buf.subarray(start, nl)]).toString('utf8');
      this.rest = []; this.restLen = 0; start = nl + 1;
      if (this.skipFirst) this.skipFirst = false; else if (line) out.push(line);
    }
    if (start < buf.length) { this.rest.push(Buffer.from(buf.subarray(start))); this.restLen += buf.length - start; }
    if (this.restLen > MAX_LINE) { this.rest = []; this.restLen = 0; this.skipFirst = true; }
  }
}
