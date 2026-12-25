// The Claude star, drawn by hand: a clay-orange burst of uneven rounded rays. The office and the little window
// both draw it from the clock, so it looks the same on both sides of the hand-over.
export const R = 46, CLAY = '#D97757', DEEP = '#B4583B';
/** How long each ray is, and how far it leans from an even spacing. */
const RAYS = [[1, 0.02], [0.8, -0.07], [0.94, 0.06], [0.73, -0.02], [0.98, 0.05], [0.84, -0.08], [0.92, 0.03], [0.76, 0.07], [1, -0.04], [0.79, 0.04], [0.9, -0.06], [0.83, 0.01]];

/** One ray pointing right: narrow where it leaves the middle, round and a little fatter at the end. */
function ray(g, r, len) {
  const a = r * 0.072, b = r * 0.108, end = len - b;
  g.moveTo(0, -a); g.quadraticCurveTo(len * 0.5, -a * 1.05, end, -b); g.arc(end, 0, b, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(len * 0.45, a * 1.25, 0, a); g.closePath();
}
function body(g, r, t, o) {
  const n = RAYS.length, w = o.wiggle ?? 1;
  g.beginPath();
  RAYS.forEach(([len, lean], i) => {
    let a = i / n * Math.PI * 2 + lean + t * 0.22 + (o.turn || 0) + Math.sin(t * (1.6 + (i % 3) * 0.35) + i * 2.3) * 0.045 * w;
    let l = r * len * (1 + Math.sin(t * (2 + (i % 4) * 0.45) + i * 1.9) * 0.055 * w);
    g.save(); g.rotate(a); ray(g, r, l); g.restore();
  });
  // Waving: one extra-long ray comes up and swings like an arm.
  if (o.wave > 0.02) { g.save(); g.rotate(-0.9 + Math.sin(t * 13) * 0.45 * o.wave); g.scale(1, 1 + o.wave * 0.45); ray(g, r, r * (0.85 + o.wave * 0.7)); g.restore(); }
  g.moveTo(r * 0.24, 0); g.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  g.fill('nonzero');
}
/**
 * @param o {{x, y, t, r, sx, sy, size, turn, wiggle, lean, hop, wave, needs, alpha}}
 * (x, y) is where the star hovers. It bobs around that spot, over a soft shadow that shrinks as it rises.
 */
export function drawStar(g, o) {
  const r = (o.r || R) * (o.size ?? 1), t = o.t, breathe = Math.sin(t * 2.1) * 0.022; if (r < 0.5) return;
  const hop = (o.hop || 0) + Math.sin(t * 1.8) * r * 0.085, high = Math.max(0, Math.min(1, 0.5 + hop / (r * 0.6)));
  g.save(); g.globalAlpha = (o.alpha ?? 1) * (0.34 - high * 0.13); g.translate(o.x, o.y + r * 1.3); g.scale(1, 0.26); const s = r * (0.74 - high * 0.16), soft = g.createRadialGradient(0, 0, 0, 0, 0, s); soft.addColorStop(0, '#201028'); soft.addColorStop(0.45, 'rgba(32,16,40,.72)'); soft.addColorStop(1, 'rgba(32,16,40,0)'); g.fillStyle = soft; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill(); g.restore();
  g.save(); g.globalAlpha = o.alpha ?? 1; g.translate(o.x, o.y - hop); g.rotate(o.lean || 0); g.scale((o.sx ?? 1) * (1 - breathe * 0.6), (o.sy ?? 1) * (1 + breathe));
  // A soft shadow so it stands out on any desktop, then a chunky darker edge underneath, like the office's buttons.
  g.shadowColor = 'rgba(32,16,40,.34)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.fillStyle = DEEP; g.save(); g.translate(0, r * 0.07); body(g, r, t, o); g.restore();
  g.shadowColor = 'transparent'; g.fillStyle = CLAY; body(g, r, t, o);
  g.fillStyle = 'rgba(255,236,214,.28)'; g.beginPath(); g.ellipse(-r * 0.06, -r * 0.08, r * 0.13, r * 0.09, -0.6, 0, Math.PI * 2); g.fill();
  g.restore();
  if (o.needs > 0) {
    const bx = o.x + r * 0.7, by = o.y - hop - r * 0.7, pop = 1 + Math.max(0, Math.sin(t * 3.2)) * 0.07;
    g.save(); g.translate(bx, by); g.scale(pop, pop); g.fillStyle = '#C92A62'; g.strokeStyle = '#FFF8E8'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 15px "Gabarito Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.needs > 9 ? '9+' : String(o.needs), 0, 1); g.restore();
  }
}
