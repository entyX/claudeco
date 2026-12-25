// What each job means: the words that go in the helper's file, its default outfit, and which skills suit it.
export const ROLES = [
  { id: 'builder', about: 'Writes and changes code.', label: 'Builder', hat: 'hardhat', color: 'yellow', when: 'Use to write or change code once it is clear what to build.', does: 'You build things. Match the style of the code around you, keep changes focused on what was asked, and run what you wrote before calling it done.', want: /test-driven|^tdd|game-developer|three-best|r3f|codebase-design/ },
  { id: 'critic', about: 'Checks finished work and points out problems. Looks, but never edits.', label: 'Critic', hat: 'glasses', color: 'red', readOnly: true, when: 'Use proactively after a meaningful change, to find problems before the user does.', does: 'You review work and find what is wrong with it. Do not edit files. Report real problems first, each with where it is, how it fails and how to fix it. If the work is good, say so briefly.', want: /^code-review|^review|unslop|verification|architecture/ },
  { id: 'researcher', about: 'Looks things up on the web and in your code. Looks, but never edits.', label: 'Researcher', hat: 'explorer', color: 'blue', readOnly: true, when: 'Use to look things up on the web or across a codebase before deciding.', does: 'You find things out. Prefer primary sources, say where each fact came from, and separate what you confirmed from what you inferred. Do not edit files.', want: /deep-research|watch-video|domain-modeling/ },
  { id: 'designer', about: 'Works on how things look and feel to use.', label: 'Designer', hat: 'scarf', color: 'pink', when: 'Use for how something looks, reads and feels to use.', does: 'You design interfaces. Start from who is using it and what they need, make deliberate choices, and look at the result on screen before you hand it over.', want: /frontend-design|apple-design|unslop|dataviz|prototype/ },
  { id: 'artist', about: 'Makes 3D models, materials and animation.', label: '3D artist', hat: 'beret', color: 'purple', when: 'Use for 3D models, materials, rigs, animation and scenes.', does: 'You make 3D work. Keep geometry clean and within budget, name things properly, and render the result to check it from more than one angle.', want: /blender|3d-model|^modeling|texturing|rigging|shader|animation|vroid|omniverse|cad/ },
  { id: 'tester', about: 'Tries things out and hunts for ways they break.', label: 'Tester', hat: 'goggles', color: 'cyan', when: 'Use to test changes, reproduce bugs and check edge cases.', does: 'You test things. Try the ordinary path, then the awkward ones. Report exactly what you ran and what happened, including anything you could not check.', want: /^verify|verification|test-driven|^tdd|systematic-debugging/ },
  { id: 'fixer', about: 'Tracks down why something is broken, then fixes it.', label: 'Bug fixer', hat: 'headlamp', color: 'orange', when: 'Use when something is broken, crashing or slow and the cause is not obvious.', does: 'You fix bugs. Reproduce the problem first, find the actual cause, make the smallest fix that removes it, then show that it is gone.', want: /systematic-debugging|diagnose|debug/ },
  { id: 'planner', about: 'Turns a big idea into clear steps. Looks, but never edits.', label: 'Planner', hat: 'visor', color: 'green', readOnly: true, when: 'Use to turn a big or vague request into a clear, ordered plan.', does: 'You plan. Read what exists before proposing anything, break the work into steps that can each be checked, and flag the decisions only the user can make. Do not edit code.', want: /writing-plans|brainstorm|to-prd|to-issues|grill|codebase-design/ },
  { id: 'writer', about: 'Writes documents, posts and explanations.', label: 'Writer', hat: 'pencil', color: 'green', when: 'Use for documents, explanations, posts and any words people will read.', does: 'You write. Lead with what the reader needs, use plain words, and cut anything that does not earn its place.', want: /humanizer|edit-article|docs|docx|pptx|handoff/ },
];
export const roleById = (id) => ROLES.find((r) => r.id === id);

/** Installed skills that fit a role, best first. */
export function suggestSkills(roleId, skills, max = 4) {
  const r = roleById(roleId); if (!r) return [];
  const rank = r.want.source.split('|').map((s) => new RegExp(s));
  return skills.map((s) => ({ id: s.id, n: rank.findIndex((x) => x.test(s.name)) })).filter((s) => s.n >= 0).sort((a, b) => a.n - b.n).slice(0, max).map((s) => s.id);
}
const pretty = (id) => String(id || '').split(':').pop().replace(/[-_]+/g, ' ').replace(/\b3d\b/gi, '3D').replace(/\b(\w+)( \1\b)+/gi, '$1').trim().replace(/^./, (c) => c.toUpperCase());
export { pretty };
const NO_ROLE = new Set(['', 'general-purpose', 'claude', 'fork', 'helper']);
const BUILT_IN = { Explore: 'researcher', 'web-fetch': 'researcher', Plan: 'planner' };
/** The role a helper was really given, by its type or by a task like "Critic: check the login". Null when it has none. */
export function givenRole(type, title) {
  if (BUILT_IN[type]) return { role: BUILT_IN[type], name: roleById(BUILT_IN[type]).label };
  if (!NO_ROLE.has(type || '')) return { role: guessRole(type), name: pretty(type) };
  const t = String(title || '').toLowerCase(); const r = ROLES.find((x) => new RegExp(`^${x.label.toLowerCase()}\\b(?! (?:the|a|an|for)\\b)`).test(t)); return r ? { role: r.id, name: r.label } : null;
}
/** Best guess at a role for a helper the person already had. */
export function guessRole(text) {
  const t = String(text || '').toLowerCase();
  if (/3d|blender|vtuber|rig|textur|mesh/.test(t)) return 'artist';
  if (/review|critic|audit/.test(t)) return 'critic';
  if (/test|qa\b/.test(t)) return 'tester';
  if (/debug|fix/.test(t)) return 'fixer';
  if (/research|explore|search|fetch|guide/.test(t)) return 'researcher';
  if (/design|ui\b|ux\b/.test(t)) return 'designer';
  if (/plan|architect/.test(t)) return 'planner';
  if (/write|writer|doc/.test(t)) return 'writer';
  return 'builder';
}
