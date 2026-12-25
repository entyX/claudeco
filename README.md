# Claude Office

A small 3D office that floats on your desktop and shows what your Claude Code chats are really doing. Every Claude you see is a real chat or helper. Each chat you have open is run by a king, with a crown. Two chats, two kings.

![Three offices joined into one building, with Claudes working at their desks](docs/pictures/office.png)

It works on macOS, Windows and Linux.

## What you need

- **Claude Code**, installed and signed in. If you don't have it, follow [the official setup page](https://code.claude.com/docs/en/setup).
- **Node.js 22.12 or newer**, from [nodejs.org](https://nodejs.org). Check with `node --version`.
- **Git**, to download the project. Check with `git --version`.
- A computer with working 3D graphics. Almost any from the last ten years will do.

VS Code is optional. The office uses it to open files.

## Install

The same four commands work in Terminal on macOS and Linux, and in PowerShell on Windows:

```
git clone https://github.com/entyX/claudeco.git
cd claudeco
npm install
npm start
```

The first start takes a minute or two, because it downloads Electron, the part that draws the window. After that it opens in a few seconds.

To look around first with made-up projects, run `npm run demo`. It doesn't read or change any of your real chats or settings.

<details>
<summary><b>Windows: "running scripts is disabled on this system"</b></summary>

PowerShell sometimes blocks npm. Use Command Prompt instead, or type `npm.cmd` in place of `npm`.
</details>

<details>
<summary><b>Linux: one extra step on newer Ubuntu versions</b></summary>

Ubuntu 23.10 and later restrict the safety sandbox that Electron uses. If that applies to you, `npm start` stops and prints two commands with the right paths filled in. They look like this:

```
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

Run them once, then `npm start` again. You need to repeat them only if Electron is updated.

On a very minimal system you may also need Electron's usual libraries: `sudo apt install libgtk-3-0 libnss3 libasound2`. Ubuntu 24.04 and later call them `libgtk-3-0t64` and `libasound2t64`.
</details>

## Make it a normal app

`npm start` needs a terminal to stay open. To get an app you can double-click, run this on the system you want it for:

```
npm run package
```

| System | What you get in the `release` folder | Then |
| --- | --- | --- |
| macOS | `Claude Office-darwin-arm64/Claude Office.app` (`x64` on Intel) | Drag it to Applications, open it, then right-click its Dock icon and choose Options, Keep in Dock |
| Windows | `Claude Office-win32-x64\Claude Office.exe` | Keep the whole folder together, and make a shortcut to the .exe |
| Linux | `Claude Office-linux-x64/claude-office` | Keep the whole folder together. On newer Ubuntu, run the two sandbox commands above on the `chrome-sandbox` file in this folder too |

On macOS and Windows, "Open at login" in the office's settings starts it with your computer. On Linux, add it to your desktop's startup apps.

The app isn't signed by a registered developer. If you copy it to another computer, macOS or Windows may warn you the first time you open it.

## Update

```
git pull
npm install
npm start
```

If you made an app, quit it and run `npm run package` again. Your settings, names and furniture are kept.

## Getting around

Click any Claude to see what it's working on. Click its computer to watch it work.

| | macOS | Windows | Linux |
| --- | --- | --- | --- |
| Hide or show the office | Control Option H | Windows Alt H | Super Alt H |
| Keep it on top, or not | Control Option O | Windows Alt O | Super Alt O |
| Bring it to the front | Click it in the Dock | | |
| Menu | Menu bar, top right | Tray, by the clock | Tray, if your desktop has one |
| Quit | From the menu, or right-click it in the Dock | From the menu or Settings | From the menu or Settings |

- **Buttons in the floor.** Left: other offices, team and furniture. Corner: message a king. Right: resize, turn the room and settings.
- **Move the office** by dragging its floor. Clicks beside the office go to whatever is behind it.
- **Move furniture** by dragging it. Drag the ring around a piece to turn it. Drop it on the trash can to remove it.
- **Open another project** by pointing just outside the left or right side of the room and clicking the triangle.
- **Opening and closing** play a short show, where the star brings everything out and takes it back in. Turn it off in Settings.
- **Pack it away** by clicking the door. A little star swallows the office and stays on your screen. Click the star to chat, or double-click it to bring the office back.

<img src="docs/pictures/chat.png" width="560" alt="The chat drawer open under the office">

## What everything does

| In the room | What it's for |
| --- | --- |
| Desks | Claudes on a task. More desks come up through the floor as helpers arrive |
| Lounge | Open chats that are waiting for you, visitors, and anyone who just finished |
| GitHub servers and mailbox | What went to git, the web and connected apps |
| Usage board | Your plan limits, and tokens written today |
| Trash can | How full the chat is. Click it to compact |
| Bell | Ask how much longer. Each ring uses a little of your plan |
| Reports table | What was done, once a job is finished |
| Filing cabinet | Look through the project's files |
| Bookshelf | Your Claude Code skills |
| Record player | Spotify |
| Security camera | Replay the day |
| Lit signs | Time, date and battery |

In December there's also a Christmas tree, with presents that Claudes open in their free time. Click it to have one opened now. If you remove it, it stays away until next year.

The furniture catalog has more, in several versions. It also has six themes: Cozy, Game studio, Video studio, Corporate, Greenhouse and Candy shop.

<img src="docs/pictures/game.png" width="380" alt="The Game studio theme"> <img src="docs/pictures/candy.png" width="380" alt="The Candy shop theme">

### Your Claudes

The team button shows everyone who is here, and everyone who has worked for you.

- **Kings.** Every chat gets its own. When a chat closes, its king stays for a while and then leaves. "Earlier kings" on the team board brings one back, with everything it remembers.
- **Your crew.** Anyone who has helped is kept on the list, with the name and look you gave them. When a chat needs the same kind of helper again, the same person comes back.
- **Hired helpers.** People you hire get a role and skills that your real chats can use. Kings are told to pick them first when a job fits. Claude makes that choice, so now and then it may still pick someone else.
- **Visitors.** Ask anyone in just to have them around, or give them a task yourself. A task starts a real chat that they run.

How long people stay when they're finished, from 0 to 5 minutes, is in Settings.

### Messaging

Pick who you're writing to at the top of the chat. A message to a helper goes to their king, who passes it on.

Claude reads messages between steps, so during a long step yours has to wait. "Read it now" stops that step, shows Claude your message, and has it carry on.

The chat runs your own Claude Code on the same chat, with your settings, skills and permissions. It asks before anything Claude Code would ask about. To skip that, turn on "Work without asking me" in Settings, which uses Claude Code's own auto mode: it checks each step for safety itself and only asks when it can't decide. Messages count toward your Claude usage like any others.

Only one app can write to a chat at a time. If a chat is open in VS Code or a terminal, its Claude can't see what you write in the office. You can choose "Answer me here", which continues in a copy of the chat that knows everything said so far, or take the message to the other app yourself.

### Spotify

Playing music from the office needs Spotify Premium and a free app you create once on Spotify's developer page. The Music panel walks you through it. Without that you can still save playlist links that open in Spotify.

## Privacy

- **Reads** the chat logs, settings, skills and helpers in the `.claude` folder in your home folder. It never edits your logs.
- **Changes** things there only when you ask:
  - Hiring someone adds a file to `.claude/agents`. Letting them go moves it to the trash.
  - Setting a limit on helpers adds a rule to `.claude/settings.json`, after saving a copy of the old file. Choosing "No limit" removes the rule.
- **Goes online** only for Spotify, if you use it. Your messages, the bell and the usage check go through your own Claude Code, which talks to Claude as usual.
- **Keeps** its own settings on your computer. A Spotify connection is stored in a locked file there, not in a password manager.

## If something is wrong

| Problem | Try this |
| --- | --- |
| `npm install` complains about the Node version | Install Node.js 22.12 or newer, open a new terminal and try again |
| Nothing appears | Press the hide or show shortcut, or open the menu and choose "Show office". On a small screen, choose "Size" and then "Small" |
| "The office can't be drawn" | Update your graphics driver. Remote desktops and virtual machines often have no 3D graphics |
| The office is empty | It shows chats from Claude Code. Start one in a project, or point beside the room and open a project folder |
| "Claude Code isn't installed on this computer" | Run `claude` in a terminal to check that it works, then restart the office |
| A shortcut does nothing | Another app is using it. The menu has the same commands |
| Limits on helpers do nothing on Windows | The rule needs Node.js. Check that `node --version` works in a new terminal |

### Good to know on Linux

- On Wayland, the office runs through Xwayland, because Wayland doesn't let an app place its own window. Nearly every desktop includes Xwayland. Some don't keep the office above other windows, and clicks right beside the office may not reach the window behind it. If something looks off, sign in with an X11 (Xorg) session if your system offers one.
- On X11, your desktop needs a compositor for the see-through parts. GNOME, KDE, Cinnamon and Xfce have one built in.
- Shortcuts may not work on Wayland. The menu and the star still do.
- GNOME needs the AppIndicator extension to show a tray icon. Ubuntu already has it.

## For developers

| Command | What it does |
| --- | --- |
| `npm start` | Runs the office |
| `npm run demo` | Runs it with made-up projects |
| `npm test` | Runs the tests |
| `npm run smoke` | Opens the demo and checks that it draws, takes clicks, packs away and comes back |
| `npm run package` | Builds the app for the system you're on |

The code is in `src`: `core` reads the logs, `main` runs the windows, and `renderer` draws the office. What differs between systems is in `src/core/system.js`. The Check workflow on the Actions page runs the tests, the demo and the build on macOS, Windows and Linux. Start it there with "Run workflow". GitHub's machines have no graphics card, no real Claude Code chats and no Spotify, so those parts are only tried by hand, and so far only on macOS.

## License

[MIT](LICENSE). You can use, change and share the code, as long as you keep the license notice. The packages it uses have their own licenses.
