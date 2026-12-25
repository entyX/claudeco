// Linux on Wayland only. The window is cut to the shape of what is drawn, so clicks beside the office reach whatever is behind it.
// The scene is shrunk to a coarse grid and every panel is added to it. Squares that show anything stay part of the window.
export const CELL = 8;

/** Joins the filled squares of a grid into as few rectangles as is easy: runs along each row, then equal runs below each other. */
export function rectsOf(on, cols, rows, size = CELL) {
  const out = []; let above = new Map();
  for (let y = 0; y < rows; y++) {
    const now = new Map();
    for (let x = 0; x < cols; x++) {
      if (!on[y * cols + x]) continue; const from = x; while (x < cols && on[y * cols + x]) x++;
      const key = `${from}:${x}`, r = above.get(key); if (r) { r.height += size; now.set(key, r); } else { const n = { x: from * size, y: y * size, width: (x - from) * size, height: size }; out.push(n); now.set(key, n); }
    }
    above = now;
  }
  return out;
}
/** Marks every square that `r` touches. */
export function mark(on, cols, rows, r, pad = 0, size = CELL) {
  const x0 = Math.max(0, Math.floor((r.left - pad) / size)), x1 = Math.min(cols, Math.ceil((r.right + pad) / size)), y0 = Math.max(0, Math.floor((r.top - pad) / size)), y1 = Math.min(rows, Math.ceil((r.bottom + pad) / size));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) on[y * cols + x] = 1;
}
/** Marks every square inside or touching the smallest shape without dents that holds all of `pts`. */
export function markHull(on, cols, rows, pts, size = CELL) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
  const hull = [...half(p), ...half([...p].reverse())]; if (hull.length < 3 || hull.some((q) => !Number.isFinite(q[0] + q[1]))) return;
  for (let y = 0; y < rows; y++) {
    // How far the shape reaches sideways anywhere within this row.
    const top = y * size, low = top + size; let a = Infinity, b = -Infinity; const add = (x) => { a = Math.min(a, x); b = Math.max(b, x); };
    hull.forEach((q, i) => { const n = hull[(i + 1) % hull.length]; if (q[1] >= top && q[1] <= low) add(q[0]); for (const l of [top, low]) if ((q[1] - l) * (n[1] - l) < 0) add(q[0] + (n[0] - q[0]) * (l - q[1]) / (n[1] - q[1])); });
    if (a <= b) mark(on, cols, rows, { left: a, right: b, top: top + 1, bottom: low - 1 }, 0, size);
  }
}
/** Which squares show anything, from raw pixels as the graphics card gives them: bottom row first. `k` is how many pixels a square is wide. */
export function squaresOf(px, w, h, k, cols, rows) {
  const on = new Uint8Array(cols * rows);
  for (let y = 0; y < h; y += 2) { const r = Math.floor((h - 1 - y) / k); if (r >= rows) continue; for (let x = 0; x < w; x += 2) if (px[(y * w + x) * 4 + 3]) { const c = Math.floor(x / k); if (c < cols) on[r * cols + c] = 1; } }
  return on;
}

/** @param o {{canvas:HTMLCanvasElement, layers:HTMLElement[], whole:()=>boolean, scene:()=>boolean, rooms:()=>number[][][], send:(rects:object[])=>void}} `whole` keeps the full window, `scene` says whether the office itself shows, `rooms` gives the corners of each room on screen */
export function makeOutline(o) {
  const small = document.createElement('canvas'), g = small.getContext('2d', { willReadFrequently: true }); let seen = null, last = '', at = -1e9, soon = 0, direct = false, bytes = null;
  const send = (rects) => { const sig = JSON.stringify(rects); if (sig !== last) { last = sig; o.send(rects); } };
  /** Panels, and anything that hangs out of them. */
  function panels(on, cols, rows, el, top) {
    const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') return; const r = el.getBoundingClientRect();
    if (!el.matches('.pads') && r.width && r.height) mark(on, cols, rows, r, top ? 20 : 2); if (s.overflow === 'visible') for (const c of el.children) if (c instanceof HTMLElement) panels(on, cols, rows, c, el.matches('.pads'));
  }
  /** The scene shrunk to the grid. After the graphics driver restarts, copying the canvas gives an empty picture from then on, although the office is on the screen. Then it's read from the graphics card itself: slower, but right. */
  function look(cols, rows) {
    if (!direct) {
      small.width = cols; small.height = rows; g.drawImage(o.canvas, 0, 0, o.canvas.clientWidth / CELL, o.canvas.clientHeight / CELL); const px = g.getImageData(0, 0, cols, rows).data, on = new Uint8Array(cols * rows); let any = false;
      for (let i = 0; i < on.length; i++) if (px[i * 4 + 3]) { on[i] = 1; any = true; } if (any || !o.scene()) return on;
    }
    const gl = o.canvas.getContext('webgl2'); if (!gl || gl.isContextLost()) return null; const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; if (bytes?.length !== w * h * 4) bytes = new Uint8Array(w * h * 4);
    const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was);
    const on = squaresOf(bytes, w, h, w / o.canvas.clientWidth * CELL, cols, rows); direct = on.includes(1); return direct ? on : null;
  }
  function update(fresh) {
    soon = 0; if (o.whole()) return send([]); const cols = Math.ceil(innerWidth / CELL), rows = Math.ceil(innerHeight / CELL), n = cols * rows;
    if (fresh) {
      // Read straight after drawing: the picture is gone once the browser has shown it.
      // When it can't be read, the last outline stays.
      const now = look(cols, rows); if (now) {
        // Two squares of room all round, for people walking about between two looks.
        seen = new Uint8Array(n); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (now[y * cols + x]) mark(seen, cols, rows, { left: x, right: x + 1, top: y, bottom: y + 1 }, 2, 1);
      }
    }
    // With nothing to go by, the whole window stays rather than cutting the office off.
    if (o.scene() && seen?.length !== n) return send([]); const on = o.scene() ? seen.slice() : new Uint8Array(n);
    // The rooms themselves are always part of it. With some graphics drivers the picture comes back with pieces missing.
    if (o.scene()) for (const pts of o.rooms()) markHull(on, cols, rows, pts); for (const l of o.layers) for (const c of l.children) panels(on, cols, rows, c, true);
    const rects = rectsOf(on, cols, rows); send(rects.length ? rects : [{ x: 0, y: 0, width: 1, height: 1 }]);
  }
  // A new panel shows at once instead of at the next look. A new window size starts from the whole window.
  const ask = () => { soon ||= requestAnimationFrame(() => update(false)); };
  for (const l of o.layers) new MutationObserver(ask).observe(l, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  addEventListener('resize', () => { seen = null; at = -1e9; send([]); setTimeout(ask, 120); });
  return { drawn() { const now = performance.now(); if (now - at < (direct ? 400 : 180)) return; at = now; update(true); }, ask };
}
