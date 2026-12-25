// Everything that can stand in an office or hang on its walls: what it is for, how big it is, and its variations.
// Boxes are [x1, z1, x2, z2] around the thing's own middle: `room` is what it needs to itself, `solid` is the part nobody can walk through.
const box = (a, b = a) => [-a, -b, a, b];

/** Some pieces are only around for part of the year. Tests set the date. */
export const calendar = { now: () => new Date() };
export const inSeason = (kind) => KINDS[kind]?.month === undefined || calendar.now().getMonth() === KINDS[kind].month;

export const GROUPS = [
  { id: 'seats', name: 'Seats', does: 'Claudes relax here when they have nothing to do. When every desk is taken, they work here on a laptop.' },
  { id: 'usage', name: 'Usage board', does: 'Shows how much of your 5-hour and weekly limits is used, and when they start over. Click it for the details.' },
  { id: 'screen', name: 'King’s screen', does: 'Shows live what your main Claude is reading, writing and running. Click it to watch up close.' },
  { id: 'trash', name: 'Trash can', does: 'Shows how full the chat is. Trash piles up on the floor as it fills. Click the can to compact the chat and have it all swept up.', one: true },
  { id: 'git', name: 'GitHub servers', does: 'Claudes walk here when they commit, push or pull. Click it to see what went through.', one: true },
  { id: 'mail', name: 'Mailbox', does: 'Claudes come here for anything from outside: web searches, pages and connected apps. Click it to see what came in.', one: true },
  { id: 'bell', name: 'Bell', does: 'Ring it to ask how much longer it will take. A Claude comes over and answers.', one: true },
  { id: 'reports', name: 'Reports table', does: 'When a job is done, a Claude leaves a report here. Click it to read.', one: true },
  { id: 'led', name: 'LED sign', does: 'Shows the time and date in lights, up on top of a wall.', one: true },
  { id: 'music', name: 'Music player', does: 'Shows when music is playing. Click it to pick a playlist.', one: true },
  { id: 'files', name: 'Filing cabinet', does: 'Holds every file in this office’s folder. Click it to look through them, read one, or attach it to a message.', one: true },
  { id: 'skills', name: 'Skills', does: 'Everything your Claudes know how to do. Click it to browse your skills and use one.', one: true },
  { id: 'replay', name: 'Security camera', does: 'Records the day. Click it to watch what happened while you were away.', one: true },
  { id: 'alert', name: 'Alert lamp', does: 'Lights up red when a Claude is waiting for you. Click it to go to them.' },
  { id: 'clock', name: 'Limit clock', does: 'Counts down to when your 5-hour limit starts over.' },
  { id: 'battery', name: 'Battery monitor', does: 'Shows in lights how much battery your computer has left. It pulses while charging and turns red when it is nearly empty. Click it for the details.' },
  { id: 'plant', name: 'Plant', does: 'Grows a little with every commit from this office. Click it to see them.' },
  { id: 'tree', name: 'Christmas tree', does: 'Here all December. Claudes with nothing to do open the presents and play with what’s inside. Click it to hand one out.', one: true },
  { id: 'rug', name: 'Rug', does: 'The cat’s favourite place to nap.' },
];
/** `wall` pieces have a width and a height off the floor instead of boxes; `top` ones sit on top of a wall, up beside the room's name. `tall` ones would hide something on the wall behind them. */
export const KINDS = {
  couch: { group: 'seats', name: 'Couch', note: 'Two seats', room: [-1.42, -0.61, 1.42, 0.58], solid: [-1.42, -0.61, 1.42, 0.58], seats: [[0.57, 0.23], [-0.58, 0.23]], soft: 'couch', max: 3 },
  armchair: { group: 'seats', name: 'Armchair', note: 'One seat', room: [-0.84, -0.61, 0.84, 0.58], solid: [-0.84, -0.61, 0.84, 0.58], seats: [[0, 0.23]], soft: 'couch', max: 4 },
  bag: { group: 'seats', name: 'Beanbag', note: 'One seat', room: box(0.7), solid: box(0.45), seats: [[0, 0.04]], soft: 'bag', max: 5 },
  cushion: { group: 'seats', name: 'Floor cushion', note: 'One seat, tucks in anywhere', room: box(0.52), seats: [[0, 0]], soft: 'cushion', max: 6 },
  board: { group: 'usage', name: 'Standing whiteboard', note: 'On wheels, always turns to face you', room: box(1.35), solid: box(1.35), max: 1, still: true, tall: true },
  wallboard: { group: 'usage', name: 'Wall whiteboard', note: 'Keeps the floor clear', wall: 2.7, max: 2 },
  tv: { group: 'screen', name: 'Wall screen', note: 'Big, and out of the way', wall: 2.9, max: 2 },
  screen: { group: 'screen', name: 'Standing screen', note: 'Turn it any way you like', room: [-1.1, -0.45, 1.1, 0.6], solid: [-1.1, -0.35, 1.1, 0.35], max: 1, tall: true },
  bin: { group: 'trash', name: 'Pedal bin', note: 'The lid pops open as it fills', room: box(0.44), solid: box(0.34), max: 1 },
  basket: { group: 'trash', name: 'Paper basket', note: 'You can see right into it', room: box(0.44), solid: box(0.34), max: 1 },
  servers: { group: 'git', name: 'Double rack', note: 'Room for the whole team', room: [-1.26, -0.48, 1.26, 1.2], solid: [-1.26, -0.48, 1.26, 0.48], spots: [[-0.45, 1.13], [0.55, 1.13]], max: 1, tall: true },
  rack: { group: 'git', name: 'Slim rack', note: 'Half the width', room: [-0.72, -0.48, 0.72, 1.2], solid: [-0.72, -0.48, 0.72, 0.48], spots: [[0, 1.13], [0.95, 1.13]], max: 1, tall: true },
  mail: { group: 'mail', name: 'Post box', note: 'The flag goes up when something arrives', room: [-0.4, -0.55, 0.4, 0.55], solid: box(0.36), max: 1 },
  mailslot: { group: 'mail', name: 'Wall mailbox', note: 'Same flag, no floor space', wall: 1, max: 1 },
  deskbell: { group: 'bell', name: 'Service bell', note: 'A brass bell on a little stand', room: [-0.62, -0.38, 0.78, 1.0], solid: box(0.3), spots: [[-0.32, 0.74], [0.5, 0.74]], max: 1 },
  wallbell: { group: 'bell', name: 'Wall bell', note: 'With a cord to pull', wall: 0.8, max: 1 },
  reports: { group: 'reports', name: 'Reports table', note: 'With a lamp, a tiny plant and a filing bin', room: [-0.72, -0.42, 0.72, 1.15], solid: [-0.66, -0.4, 0.66, 0.4], spots: [[-0.4, 0.9], [0.45, 0.9]], max: 1 },
  led: { group: 'led', name: 'LED sign', note: 'Sits on top of any wall', wall: 2.3, top: true, max: 1 },
  records: { group: 'music', name: 'Record player', note: 'The record spins while music plays', room: [-0.8, -0.42, 0.8, 0.42], solid: [-0.8, -0.42, 0.8, 0.42], max: 1 },
  jukebox: { group: 'music', name: 'Jukebox', note: 'Glows along with the music', room: [-0.6, -0.45, 0.6, 0.45], solid: [-0.6, -0.45, 0.6, 0.45], max: 1, tall: true },
  cabinet: { group: 'files', name: 'Filing cabinet', note: 'Two drawers wide', room: [-0.62, -0.4, 0.62, 0.42], solid: [-0.62, -0.4, 0.62, 0.42], max: 1 },
  drawers: { group: 'files', name: 'Tall drawers', note: 'Half the width', room: [-0.38, -0.4, 0.38, 0.42], solid: [-0.38, -0.4, 0.38, 0.42], max: 1 },
  bookshelf: { group: 'skills', name: 'Bookshelf', note: 'A book for every kind of skill', room: [-0.66, -0.3, 0.66, 0.32], solid: [-0.66, -0.3, 0.66, 0.32], max: 1, tall: true },
  wallshelf: { group: 'skills', name: 'Wall shelf', note: 'Keeps the floor clear', wall: 1.5, max: 1 },
  camera: { group: 'replay', name: 'Wall camera', note: 'Looks around the room', wall: 0.7, max: 1 },
  tripod: { group: 'replay', name: 'Camera on a tripod', note: 'Stand it anywhere', room: box(0.42), solid: box(0.3), max: 1 },
  lamp: { group: 'alert', name: 'Standing beacon', note: 'Easy to spot from anywhere', room: box(0.36), solid: box(0.26), max: 2 },
  bell: { group: 'alert', name: 'Wall beacon', note: 'Small, and out of the way', wall: 0.7, max: 2 },
  clock: { group: 'clock', name: 'Wall clock', note: 'The dark slice is the time left', wall: 1.2, max: 2 },
  grandfather: { group: 'clock', name: 'Grandfather clock', note: 'With a swinging pendulum', room: box(0.46, 0.36), solid: box(0.46, 0.36), max: 1, tall: true },
  gauge: { group: 'battery', name: 'Battery sign', note: 'Sits on top of any wall, like the time', wall: 1.83, top: true, max: 1 },
  cell: { group: 'battery', name: 'Giant battery', note: 'Fills up and drains like the real one', room: box(0.46), solid: box(0.34), max: 2 },
  plant: { group: 'plant', name: 'Big leafy plant', note: 'More leaves with each commit', room: box(0.46), solid: box(0.32), max: 4 },
  cactus: { group: 'plant', name: 'Cactus', note: 'Flowers with each commit', room: box(0.36), solid: box(0.26), max: 4 },
  tree: { group: 'tree', name: 'Christmas tree', note: 'With lights, and presents underneath', room: box(0.72), solid: box(0.5), max: 1, tall: true, month: 11 },
  rug: { group: 'rug', name: 'Round rug', note: 'Wears this office’s colour', room: box(1.8), max: 1, flat: true, still: true },
  runner: { group: 'rug', name: 'Striped rug', note: 'Long and narrow', room: box(1.7, 1.05), max: 2, flat: true },
  lead: { name: 'King’s desk', room: [-1.2, -1.45, 1.2, 0.46], solid: [-1.2, -0.5, 1.2, 0.5], fixed: true },
  desk: { name: 'Desk', room: [-1.0, -1.45, 1.0, 0.46], solid: [-1.0, -0.5, 1.0, 0.5], fixed: true },
};
export const groupOf = (kind) => GROUPS.find((g) => g.id === KINDS[kind]?.group);
