// Where the little star and the office stand. Screen points and rectangles only, so it can be tested.
export const SIZE = 150, REACH = SIZE / 2;
const within = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** The little window with the star in its middle. */
export const around = (star) => ({ x: Math.round(star.x - REACH), y: Math.round(star.y - REACH), width: SIZE, height: SIZE });

/** Keeps a dragged star where it can still be caught: the whole of it stays on the screen. */
export const hold = (star, area, edge = 50) => ({ x: within(star.x, area.x + edge, area.x + area.width - edge), y: within(star.y, area.y + edge, area.y + area.height - edge) });

/**
 * Where the chat goes when the star is clicked: above it if there is space, then below, then to a side.
 * @returns the window, which edge of it the star is by, and how far along that edge
 */
export function beside(star, area, size = { width: 460, height: 560 }) {
  const width = Math.min(size.width, area.width), gap = 50, up = star.y - gap - area.y, down = area.y + area.height - star.y - gap, tall = 320; let height = Math.min(size.height, area.height), x, y, side;
  if (Math.max(up, down) >= tall) { side = up >= Math.min(height, down) || up >= height ? 'above' : 'below'; height = Math.min(height, side === 'above' ? up : down); y = side === 'above' ? star.y - gap - height : star.y + gap; x = within(star.x - width / 2, area.x, area.x + area.width - width); }
  else { side = star.x - area.x > area.width / 2 ? 'left' : 'right'; x = within(side === 'left' ? star.x - gap - width : star.x + gap, area.x, area.x + area.width - width); y = within(star.y - height / 2, area.y, area.y + area.height - height); }
  const at = side === 'above' || side === 'below' ? within(star.x - x, 44, width - 44) : within(star.y - y, 44, height - 44); return { box: { x: Math.round(x), y: Math.round(y), width, height: Math.round(height) }, side, at: Math.round(at) };
}

/**
 * Where the office comes back out. Left alone, it returns to exactly where it was. Once the star has been moved,
 * the star keeps its spot and the office is set around it, fully on that screen.
 * @param o {{star:{x,y}, office:{x,y,width,height}, anchor:{x,y}, area:{x,y,width,height}, moved:boolean}}
 * anchor is where in the office the star stood when it packed up, from 0 to 1 each way.
 */
export function comeBack({ star, office, anchor, area, moved }) {
  const inside = star.x >= office.x + 40 && star.x <= office.x + office.width - 40 && star.y >= office.y + 40 && star.y <= office.y + office.height - 40;
  if (!moved && inside) return { x: office.x, y: office.y, width: office.width, height: office.height };
  const width = Math.min(office.width, area.width), height = Math.min(office.height, area.height);
  return { width, height, x: Math.round(within(star.x - anchor.x * width, area.x, area.x + area.width - width)), y: Math.round(within(star.y - anchor.y * height, area.y, area.y + area.height - height)) };
}
