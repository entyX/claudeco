// Turning a piece of furniture by hand: plain numbers, so it can be checked without a screen.
import { KINDS } from './catalog.js';
import { kindOf } from './layout.js';
const Q = Math.PI / 2, CATCH = 0.3;

/** Whether a piece has a front to turn. Things on walls and things that always face you don't. */
export const turns = (id) => { const K = id && KINDS[kindOf(id)]; return !!K && !K.still && !K.wall; };
/** How big the ring around a piece is: just past its corners, but never tiny or huge. */
export function ringSize(id) { const K = KINDS[kindOf(id)], b = K.solid || K.room; return Math.min(2.25, Math.max(0.78, Math.hypot(Math.max(-b[0], b[2]), Math.max(-b[1], b[3])) + 0.16)); }
/** Which way a spot on the floor lies from the middle of a piece. 0 is towards its front when it has not been turned. */
export const bearing = (p, c) => Math.atan2(p.x - c.x, p.z - c.z);
/** The short way round from one direction to another. */
export const between = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** How many quarter turns a swing comes to. */
export const quarters = (swing) => Math.round(swing / Q) + 0;
/** Pulls a swing gently onto a quarter turn as it gets close, so it feels like it clicks. */
export function magnet(swing) { const at = quarters(swing) * Q, d = swing - at, k = Math.min(1, Math.abs(d) / CATCH); return at + d * k * k * (3 - 2 * k); }
