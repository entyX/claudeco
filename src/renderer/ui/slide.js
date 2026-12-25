// Any panel can be picked up by an empty part of it and put somewhere else in the window.
const PANELS = '.board, .badge, .hello, .tape, .drawer, .screen', BUSY = 'button, input, textarea, select, a, label, summary, pre, .talk, .diff, .nm, .bits, .held, .ask, .slash';
/** @param o {{moving:(yes:boolean)=>void, instead?:(on:boolean)=>boolean}} `instead` says true when picking up a panel should move something else */
export function letPanelsMove(root, o) {
  const at = new WeakMap(); const bar = (e, x) => { for (let n = e.target; n && n !== x.parentNode; n = n.parentElement) { const b = n.getBoundingClientRect(); if (n.scrollHeight > n.clientHeight && getComputedStyle(n).overflowY !== 'visible' && e.clientX > b.left + n.clientLeft + n.clientWidth) return true; } return false; };
  function put(x, dx, dy) { const s = at.get(x); s.x = dx; s.y = dy; x.style.translate = `calc(${s.bx} + ${dx}px) calc(${s.by} + ${dy}px)`; }
  /** Keeps enough of the top on screen to grab it again. */
  function keep(x) { const s = at.get(x), b = x.getBoundingClientRect(), dx = Math.max(110 - b.right, Math.min(innerWidth - 110 - b.left, 0)), dy = Math.max(-b.top - 10, Math.min(innerHeight - 54 - b.top, 0)); if (dx || dy) put(x, s.x + dx, s.y + dy); }
  root.addEventListener('pointerdown', (e) => {
    const x = e.target.closest?.(PANELS); if (!x || e.button || e.target.closest(BUSY) || bar(e, x)) return;
    if (o.instead?.(true)) { x.setPointerCapture(e.pointerId); const drop = () => { removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); o.instead(false); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop); return; }
    if (!at.has(x)) { const t = getComputedStyle(x).translate, [bx = '0px', by = '0px'] = t === 'none' ? [] : t.split(' '); at.set(x, { bx, by, x: 0, y: 0 }); } const s = at.get(x), from = { x: s.x, y: s.y, cx: e.clientX, cy: e.clientY }; let far = false;
    const move = (m) => { const dx = m.clientX - from.cx, dy = m.clientY - from.cy; if (!far && Math.hypot(dx, dy) < 4) return; if (!far) { far = true; x.setPointerCapture(e.pointerId); x.classList.add('moving'); o.moving(true); } put(x, from.x + dx, from.y + dy); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!far) return; keep(x); x.classList.remove('moving'); o.moving(false); addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true }); setTimeout(() => dispatchEvent(new Event('click')), 0); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  addEventListener('resize', () => { for (const x of root.querySelectorAll(PANELS)) if (at.has(x)) keep(x); });
}
