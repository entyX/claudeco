# Claude Office: design

Status: approved in conversation, 2026-12-24.

## Why
One chat window makes it hard to know what Claude and its helpers are doing. The office turns that
activity into a cozy place you can glance at. If it looks alive but misleads, it has failed.

## What it is
A macOS desktop app with no visible window: a 2.5D startup office floating on the desktop.

- Each project is a room. Recently active rooms are lit, quiet ones are dark. View one room or the whole building.
- Each agent is one 3D Claude. Each open chat's main Claude wears a crown and has the leader's desk.
- Click a Claude: badge with name, role and a first-person summary built from its log (no API calls).
- Click its computer: a live screen with its commands, edits, files and words.
- Only running agents are in the building: staff enter when called and leave when done, and a closed chat leaves an empty, dark room.
- Everyone is named "Claude" by default, or after their role if they have one. Rename anyone. Hire staff with a name, look, role and installed skills. Hiring writes a real helper to
  `~/.claude/agents/`. Helpers that already exist there join as staff and their files are never edited.
- The leader carries folders to helpers, helpers carry results back, messages are speech bubbles, files one agent
  wrote and another opens are handed over, git commit/push/pull are trips to the GitHub locker.
- Extras: clock-driven day and night, December decorations, cat, coffee, plants, soft sounds, replay of today.

## Rules
- **Honest:** idle Claudes may wander, nap and drink coffee; they never appear to work. Every bubble, screen
  and trip comes from a logged event. Inferred states say "may".
- **Read-only:** never writes to transcripts, settings or existing agent files. Writes only its own data and
  helper files the user explicitly hires. Letting one go moves its file to the Trash.
- **Private:** no network access. Obvious secrets are masked on screens.
- **Untrusted text:** log text is only ever rendered as text.
- **Polite:** clicks on empty space pass through. Lower frame rate when quiet, paused when hidden.

## Approaches
1. **Electron + Three.js (chosen):** solid transparent, click-through windows and the best 3D tooling; larger app.
2. Native Swift + SceneKit/RealityKit: lighter; much slower to build and polish.
3. Native shell + web 3D: smaller; transparency and click-through are fiddly.
Staff: chosen "a staff you hire" over "only real agents" (empty rooms) and "always delegate" (burns limits).

## Look
Claudes are the only orange thing in the scene. Walls pistachio `#BCD6B4`, floor honey oak `#D9A35F`, signs in
pine enamel `#1F4B43`, notes butter `#FFE08A`, text plum `#3A2440`, attention raspberry `#D7336C`. Type: Gabarito, with
JetBrains Mono only on computer screens. UI pieces are office objects: door sign, ID badge, computer, job form.

## Layering
"Desktop" mode sits below normal windows and above the wallpaper; "Float" mode sits above them.
Control+Option+O switches, Control+Option+H hides or shows.

## Limits, stated plainly
- The office watches; you still talk to Claude in your editor. Role changes apply to a helper's next task.
- Permission prompts are not logged, so "may need your OK" is a guess from an edit that hasn't finished.

## Redesign: every object has a function (24 December 2026)

This section replaces the earlier floor plan, bottom control bar and room browsing.

- **Room:** 12 by 10. Desks, lounge, GitHub servers, mailbox, usage board, control console, door, name sign, leader's wall screen, windows, cat. Nothing else.
- **Lounge:** a chat with status idle sits here, never at a desk.
- **Desks:** the leader's and two helper desks always stand; four more appear only while occupied.
- **GitHub servers and mailbox:** show the last 40 git actions and outside actions for that office (`rooms[p].log`). The mailbox flag is up for ten minutes after use.
- **Usage board:** free-standing, turns to face the viewer. Five-hour and weekly limits come from Claude Code's own cache and say how old they are; tokens are output tokens in today's logs, one count per reply.
- **Turning:** the console's turn button makes dragging rotate the room. Only walls behind the room are up.
- **Controls:** eight real buttons on the console, with page buttons over them for clicks, labels and keyboard use. No bar.
- **Visiting:** an office can be opened only while a Claude in it is busy or waiting for the user. The current office stays open when its work ends. If it goes quiet and another starts, the view follows, unless something is open.

### Desks on demand, movable furniture, floor buttons (24 December 2026)

This replaces the console and the fixed desks described above.

- **Plan:** each office has a live `Plan` (`sim/layout.js`) holding where everything stands, which desks are up, and a walking grid that is rebuilt whenever something changes.
- **Desks:** only the leader's stands. Six spare desks (`d1` to `d6`) rise through a hatch when claimed and sink three seconds after they are freed. Then: laptop on the couch or a beanbag, then the floor. Someone on a laptop takes a desk when one frees up.
- **Hatch:** a stencil leaves the floorboards undrawn over the opening; a shaft shows through it, two leaves swing up, and the lift's top is the missing boards, so nothing shows once it is shut.
- **Moving things:** drag to move, right-click or R to turn. A piece lands in the clear spot nearest the pointer, never on another piece, the doorway or the floor buttons. Whoever is sitting on it rides along. Saved per office under `plans`.
- **Controls:** eight floorboards around the front corner with marks set into them, glowing when on. Page buttons, clipped to each board's outline, lie over them for clicks, labels and keyboard use. Hidden in the side-by-side view.

### Live limits and the team page (24 December 2026)

- **Live limits** (`core/live-limits.js`): runs the installed Claude Code with `-p /usage`, no tools, no saved session, no MCP servers and a one cent ceiling. It refreshes the numbers Claude Code keeps in `~/.claude.json`, which the app reads. Every minute while a Claude is busy, 15 seconds after work stops, every five minutes when quiet, never while hidden. Failures back off to 30 minutes. If an answer ever involved a model or a cost, it stops until the app restarts.
- **Team page:** Claudes in the building now, then people hired through the app. Other helper files are not listed.

### Chat, music, catalog, trash (24 December 2026)

This replaces the floor buttons for sound, float/behind and +/- described above; sound and float moved to Settings.

- **Controls:** nine floorboards. Left: offices, team, replay, music. Corner: chat. Right: resize, turn, catalog, settings.
- **Chat drawer** (`ui/chat.js`, `main/captain.js`): a drawer under the office; the window grows for it. Uses the Agent SDK with the person's own Claude Code binary, resuming the chat. Approvals and questions show as a card. If another app has the chat open, the office never writes to it: it copies the message and brings that app forward, or sends once the chat is closed there.
- **Trash** (`core/context.js`, `sim/litter.js`): context is input plus cached tokens of the last reply. The limit is the median of where this person's own chats auto-compacted, or 367k (167k for small models). The time left is the rate over the last 20 minutes, shown only while the chat is growing.
- **Cleaner:** comes only when a chat really compacts, whoever started it. Everyone pauses until the floor is clear.
- **Catalog** (`sim/catalog.js`, `scene/items.js`): each piece has a function. Trash, GitHub, mail and music are one to an office, so another version swaps in. A new piece must leave every seat, desk and station reachable. Saved as before; `0` marks a removed original.
- **Music** (`main/spotify.js`): PKCE sign-in with the person's own Client ID. Plays on whatever device has Spotify open.
- **Not verified:** a real Spotify account; how plans bill messages sent through the SDK.
