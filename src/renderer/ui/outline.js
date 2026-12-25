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

/** @param o {{canvas:HTMLCanvasElement, layers:HTMLElement[], whole:()=>boolean, scene:()=>boolean, send:(rects:object[])=>void}} `whole` keeps the full window, `scene` says whether the office itself shows */
export function makeOutline(o) {
  const small = document.createElement('canvas'), g = small.getContext('2d', { willReadFrequently: true }); let seen = null, last = '', at = -1e9, soon = 0;
  const send = (rects) => { const sig = JSON.stringify(rects); if (sig !== last) { last = sig; o.send(rects); } };
  /** Panels, and anything that hangs out of them. */
  function panels(on, cols, rows, el, top) {
    const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') return; const r = el.getBoundingClientRect();
    if (!el.matches('.pads') && r.width && r.height) mark(on, cols, rows, r, top ? 20 : 2); if (s.overflow === 'visible') for (const c of el.children) if (c instanceof HTMLElement) panels(on, cols, rows, c, el.matches('.pads'));
  }
  function update(fresh) {
    soon = 0; if (o.whole()) return send([]); const cols = Math.ceil(innerWidth / CELL), rows = Math.ceil(innerHeight / CELL), n = cols * rows;
    if (fresh) {
      // Read straight after drawing: the picture is gone once the browser has shown it.
      small.width = cols; small.height = rows; g.drawImage(o.canvas, 0, 0, o.canvas.clientWidth / CELL, o.canvas.clientHeight / CELL); const px = g.getImageData(0, 0, cols, rows).data; seen = new Uint8Array(n);
      // Two squares of room all round, for people walking about between two looks.
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (px[(y * cols + x) * 4 + 3]) mark(seen, cols, rows, { left: x, right: x + 1, top: y, bottom: y + 1 }, 2, 1);
    }
    const on = o.scene() && seen?.length === n ? seen.slice() : new Uint8Array(n); for (const l of o.layers) for (const c of l.children) panels(on, cols, rows, c, true);
    const rects = rectsOf(on, cols, rows); send(rects.length ? rects : [{ x: 0, y: 0, width: 1, height: 1 }]);
  }
  // A new panel shows at once instead of at the next look. A new window size starts from the whole window.
  const ask = () => { soon ||= requestAnimationFrame(() => update(false)); };
  for (const l of o.layers) new MutationObserver(ask).observe(l, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  addEventListener('resize', () => { seen = null; at = -1e9; send([]); setTimeout(ask, 120); });
  return { drawn() { const now = performance.now(); if (now - at < 180) return; at = now; update(true); }, ask };
}
