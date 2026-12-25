# Claude Office Implementation Plan

> Executed inline in the authoring session (the user said to go straight through). Not a git repo, so no commit steps.

**Goal:** a floating macOS office that shows live Claude Code activity as 3D Claudes.

**Architecture:** `core/` (pure Node, no Electron) turns transcript lines into normalized events and folds them into
state. `main/` owns windows, tray, storage and IPC. `renderer/` runs a simulation fed by state + events and draws it.

**Tech Stack:** Electron 45, Three.js 0.188, esbuild, `node --test`, @electron/packager.

**Spec:** ../specs/2026-12-24-claude-office-design.md

## Global Constraints
- contextIsolation on, sandbox on, CSP without remote origins; log text via `textContent` or canvas only.
- Never read a whole transcript at startup: tail 768 KB (logs total 1.9 GB).
- Never overwrite an existing file in `~/.claude/agents`.

## Review Focus
1. Half-written last line while tailing: buffered until complete, never dropped or thrown on.
2. Closed or crashed chat whose last record looks busy: shown as asleep, not working.
3. Hiring a name that already exists, or with odd characters: refused or slugged safely; no path escape.
4. Multibyte characters split across reads: decoded intact.
5. More agents than desks: overflow gets laptop spots; none vanish or stack.

## Events
`{t, project, agent, kind, ...}` with kinds: `prompt{text}`, `say{text}`, `think`, `tool{id,tool,verb,label,detail,place,file}`,
`result{id,ok,output}`, `delegate{id,to,desc,brief}`, `message{to,text}`, `handback{text}`, `ask{id,text}`, `title{text}`.
Places: `desk`, `git`, `library`, `globe`, `lab`, `board`.

## Tasks
- [x] **1. Core parsing** (`src/core/{transcript,describe,redact}.js`): `parseLine(line, ctx) -> Event[]`,
      `describeTool(name,input) -> {verb,label,detail,place,file}`, `redact(text)`. Tests: each kind; git verbs including
      `cd x && git push`; malformed line gives `[]`; tokens masked.
- [x] **2. Tailing and state** (`src/core/{tailer,world,watcher}.js`): `new Tailer(path,{tailBytes}).read() -> string[]`,
      `createWorld()`, `applyEvent(world,event)`, `new Watcher({root,isAlive}).poll() -> {events}` and `.snapshot()`.
      Tests: Review Focus 1, 2 and 4; helper linked to its parent; helper finishes.
- [x] **3. Staff and skills** (`src/core/{staff,skills,store}.js`): `listSkills(home)`, `listAgents(home)`, `hire(home,spec)`,
      `slugify(name)`. Tests: Review Focus 3; YAML-safe output; role suggestions use installed skills only.
- [x] **4. Simulation** (`src/renderer/sim/{path,room-layout,actor,director}.js`): A* walking, seat allocation, trip queue with
      stale trips dropped. Tests: Review Focus 5; every seat reachable from the door; delegate produces a folder walk.
- [x] **5. Scene** (`src/renderer/scene/*`): room, props, Claude model and animation, lighting, monitors. Check: screenshots.
- [x] **6. Shell and UI** (`src/main/*`, `src/renderer/ui/*`): transparency, click-through, layers, tray, badge, computer,
      hiring, directory, replay, sound. Check: scripted interaction run + screenshots with demo data and real logs.
- [x] **7. Package** `Claude Office.app` with icon; launch the packaged app and check it.
