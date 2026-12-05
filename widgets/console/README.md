# GEM Console

Consoles in tabs, like Visual Studio's terminal: Command Prompt, Windows PowerShell, PowerShell 7, Git Bash and each
WSL distro GEM Shell finds. Built on xterm.js (MIT, bundled into `index.js`; its notice is on GEM Shell's About page).

## Its look: a skin (0.4.0, 2026-12-04)

GEM Shell's `claude/console-conversion-design.md`.
- **The default skin** (`Widget.vue`'s `<style skin>`) draws the frame (the bars, their buttons, the "Moves to…"
  strip, Start), the toolbar's `>_` launcher, and the terminal: its box and the screen over it. The terminal stays dark
  in every theme (its programs' colours assume it).
- **The terminal's colours are the skin's:** background, text, cursor, selection, and **its 16 ANSI colours** (the
  default skin keeps xterm.js's own). Customize shows them; a skin is a terminal colour scheme.
- **Its font is the skin's** (the terminal slot's `font-family`): **DejaVu Sans Mono** carried by the default skin
  (`skin-assets/`, Bitstream Vera licence), the same on every computer.
- xterm.js draws the rows, so it's handed the colours and the font (`termTheme.ts`, read on a hidden probe) and takes
  them again when the look changes (a skin worn or edited, the theme: GEM Shell's context `look`). The terminal slot's
  text effects (a glow) reach the rows; the `screen` slot is drawn over them (scanlines, the tube's corners).
- **Two skins:** **Amber CRT** and **Green phosphor** (`skins/`): an old monochrome monitor, every colour a shade of
  its phosphor, the text glowing, scanlines, a faint flicker, in IBM's VGA text font at its own 16 px (0.4.2:
  `skin-assets/PxPlus_IBM_VGA_9x16.ttf`, the Ultimate Oldschool PC Font Pack by VileR, CC BY-SA 4.0).
- **A skin sets the terminal's text size and letter spacing** (0.4.2): its terminal slot's `-gem-text-size` (on top of
  Text size) and `letter-spacing`, handed to xterm.js. A pixel font is sharpest at its own size (16 px: 123 %).
- The terminal part (in GEM Forge) wears the console's skin too (GEM Shell draws a part in its provider's skin).
- The place, the text scale and the box come from GEM Shell's context (`useGemContext()`).

## Places

- **A hub's grid: a pane** (`role: 'navigable'`). Click it to focus it.
  - GEM Shell's path bar, Back / Forward / Up, Favorites and Quick Links move the active console.
  - A `cd` you type moves the path bar (the console's genuine OSC 9;9).
  - Switching tabs shows that console's folder.
- **The sidebar:** a path field and ★ (your favorite folders) above the consoles.
- **The toolbar:** a `>_` button. A click grows it into the consoles with a path field; ⌃, Esc outside it or a click
  elsewhere folds it. They keep running folded, and the button shows a dot while one runs a command.

## Working in it

- **＋** a console in your usual shell (the last one you picked), where the active one is. **▾** another shell.
- **Moving while a program runs:** the console waits for its prompt, says so ("Moves to … when the command ends"), and
  you can cancel. GEM Shell types the `cd`, quoted for that shell; the widget never types a path.
  **0.1.11:** something typed at the prompt also makes it wait; erase it (Backspace) and the move goes at once. After
  a key GEM Shell can't follow on the line (arrows, Tab, Esc, a paste), it still waits for Enter or the next prompt.
- **Copy:** select, then Ctrl+C (Ctrl+C without a selection goes to the program), Ctrl+Shift+C, or a right-click.
  **Paste:** Ctrl+V / Ctrl+Shift+V.
- **Links** in the output (and a program's own links) open on **Ctrl+click**, http and https only: GEM Shell asks
  before opening one. A plain click selects, as in Windows Terminal.
- **Esc** is the console's (vim, a prompt's own). F6 / Shift+F6 still move the focus out; GEM Shell says so once, and
  Keyboard shortcuts says it beside "Leave the focused pane".
- **Open in <shell>** on any folder menu (0.3.0: GEM Console ▸ Open in Git Bash, Open in PowerShell 7…, one per shell
  on this computer, listed once GEM Console has run; before that, "Open console here"). A console of that shell (the
  active one first) goes there; with none, one starts there at once. A console that can't start yet (the permission
  not given) leaves Start pointing there. It never opens a new widget: the GEM Console you placed is brought on screen
  (forward in its stack too: GEM Shell 2026-11-21).
- Closing a tab running a command asks first. A console that ended can be restarted (⋯).

## The terminal part (0.2.0)

GEM Console provides GEM Shell's `shell.terminal` point (`TerminalPart.vue`): another widget, such as GEM Forge, shows
GEM Console's terminal in its own box (`sdk.parts().mount`). There it is **that widget's** terminal:

- It runs as that widget, with its Terminal permission: the first console asks for it in that widget's name, the
  tray card names it, and its consoles end with it. GEM Console's own consoles are separate.
- It runs from its own copy of GEM Console's code, with only the calls GEM Shell gives a terminal part (consoles, the
  menus and questions, copying, links). No path field or ★: the widget showing it says where.
- Its tabs are consoles, plus a **Tool output** tab for what that widget prints (npm, ESLint): output only, never
  typed into a shell. It shows a dot when something was printed while another tab was shown.
- When that widget runs a command, GEM Shell types it at the prompt of the console in use (the active one, else the
  last one still running), never over what you typed and never while a command runs. With no console open, your usual
  shell starts where that widget last moved it, and the command runs at its first prompt. It needs your click in
  that widget.
- That widget shows one terminal part: showing it in a second place moves the same consoles there.

## The tabs (0.2.1)

GEM Shell's tab strip (the one its main tabs use): ✕ on hover and a middle-click close a console (asked first while
it runs a command); after a close the other tabs keep their widths a moment, so the next ✕ is under the pointer;
← / → move between tabs, Enter shows one; too many scroll sideways. A console starting shows as a last tab with a
spinner until it's ready. The dots are the console's own (running, new output); an ended console is struck through.

## Colours (0.2.2)

The bars and tabs follow GEM Shell's look. The terminal itself stays dark in every look, light ones included: the
programs running in it choose their colours for a dark background (yellow, cyan, grey). Its colours are GEM Console's
own (`--gc-term`, `--gc-term-fg`); a later GEM Shell lets the user change them for this widget.
When the pane's Back / Forward / Up float over the top row (Appearance ▸ Panes ▸ Overlay), the first tab starts after
them.

## Permissions

- **Terminal:** run consoles. GEM Shell asks the first time you start one, and asks again before Allow.
- **Favorites:** the ★ list.
- **Clipboard:** copying.

There's no Read: GEM Shell checks a folder exists before a console goes there, and the path field's suggestions are
GEM Shell's own. Terminal is the only standing permission, so there is nothing to ask together with it.

## Needs

GEM Shell 2026-11-06 or later: `CONSOLE-SHELL-ADDITIONS.md` parts A to C and E (sessions, the SDK and raw keys, the
navigable role, console popovers). Windows 10 1809 or later.

**Linux:** GEM Shell's Linux backend is a stub for now, so the console says "Consoles aren't available on this system
yet." The widget itself is ready for it: the shells are GEM Shell's list, folders are compared the POSIX way (with
their case), and xterm.js's ConPTY mode is for Windows sessions only. What the port needs is GEM Shell's side:
`forkpty` sessions, the shell list (bash, zsh, fish…), and the prompt hook (OSC 133 / the folder mark) for each.
