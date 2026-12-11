// widgets/console/entry.ts
//
// GEM CONSOLE 0.1.0 (2026-11-06): consoles like Visual Studio's terminal: tabs of sessions, each in the shell you pick
// (Command Prompt, Windows PowerShell, PowerShell 7, Git Bash, WSL distros).
//   - In a hub's grid it is a PANE (role 'navigable'): the path bar, Favorites, Back / Forward / Up move it, and a `cd`
//     typed in it moves the path bar.
//   - In the sidebar: its own path field and a favorites menu.
//   - In the toolbar: a button that grows into a console (a console popover), with its own path field.
//   - "Open console here" on folder menus moves the console you placed (it never opens a new widget).
// 0.1.1: the sidebar shows the console (it showed the path field only); a move waiting because something is typed says
// "at the next prompt" (GEM Shell no longer counts the terminal's own focus reports as typing: console-5).
// 0.1.2: the sidebar really shows the console (its height as a min-height: GEM Shell's flex host ignored the height);
// Git Bash / WSL no longer look busy at their prompt (GEM Shell: console-6).
// 0.1.3: Start ▾ chooses the shell of the first console (GEM Shell: console-7, no freeze the first time).
// 0.1.4: a spinner while a console starts ("Starting PowerShell 7…", or a tab beside the others); ready for a Linux
// GEM Shell (POSIX paths compared with their case, xterm.js's ConPTY mode for Windows sessions only).
// 0.1.5: the OS from GEM Shell (sdk.platform): 0.1.4 read the user agent and offered Linux shells on Windows.
// 0.1.6: links in the output open on Ctrl+click (GEM Shell's openUrl asks first; a program's own OSC 8 links too).
// Shell parts it relies on: PhotinoVue1/CONSOLE-SHELL-ADDITIONS.md (A: sessions, B: the SDK and raw keys, C: the
// navigable role, E: console popovers and the home folder default).
// 0.2.0: the terminal part GEM Shell shows in other widgets (GEM Forge): TerminalPart.vue
import Widget from './Widget.vue'
import TerminalPart from './TerminalPart.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'console',
    version: '0.4.2',   // 0.4.2 (2026-12-04): a skin sets the terminal's text size and letter spacing (its terminal slot's -gem-text-size and letter-spacing: handed to xterm.js); Amber CRT and Green phosphor in IBM's VGA font at its own 16 px, a little apart, a softer glow. 0.4.1 (2026-12-04): its buttons start bare (they showed the browser's grey buttons under their skin); Amber CRT and Green phosphor in IBM's DOS font (Ac437 IBM DOS ISO8, VileR, CC BY-SA 4.0). 0.4.0 (2026-12-04): its look is a GEM Shell skin (the frame, its buttons, the launcher, the terminal and the screen over it); the terminal's colours, its 16 ANSI colours and its font are the skin's (DejaVu Sans Mono, carried; read again when the skin or the theme changes: GEM Shell's context look); two skins, Amber CRT and Green phosphor; the place, the text scale and the box from GEM Shell's context (useGemContext). 0.3.4 (2026-12-03): measures itself with GEM Shell's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers); the terminal fits through it. 0.3.3 (2026-11-22): the first time (no shells listed yet), Open in <shell> starts that shell (it started PowerShell). 0.3.2 (2026-11-22): the toolbar's console opens at once for Open in <shell>, its start-up shown in it (it opened only once started). 0.3.1 (2026-11-22): in the toolbar, Open in <shell> opens the console's popover to show it (no "click GEM Console" snackbar). 0.3.0 (2026-11-21): "Open console here" is one row per shell on other widgets' menus (GEM Console ▸ Open in Git Bash, Open in PowerShell…: GEM Shell's ui.setActionChoices, and contextMenu.choicesFrom before its first run); choosing one moves a console of that shell there or starts one there at once (the menu click is the click it needs). 0.2.3 (2026-11-21): narrower in the toolbar (down to its button). 0.2.2 (2026-11-16): the terminal stays dark in every look (--gc-term / --gc-term-fg: its programs' colours assume it); the first tab clears the pane's floating Back / Forward / Up (GEM Shell's --gex-pane-overlay-start). 0.2.1 (2026-11-16): the tabs are GEM Shell's tab strip (<gex-tab-strip>: ✕ / middle-click close with the close run, ← / →, sideways scroll). 0.2.0 (2026-11-15): the terminal part (provides 'shell.terminal': runs as the widget showing it; a "Tool output" tab, run / cd / newSession / print). 0.1.11 (2026-11-15): a move waiting because something was typed goes as soon as it is erased (it waited for Enter; GEM Shell's terminal:ready). 0.1.10 (2026-11-14): the terminal's text follows Text size. 0.1.9 (2026-11-14): GEM Shell's colours and fonts; bars and buttons grow with the text. 0.1.8 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step). 0.1.7 (2026-11-14): "Open console here" hidden in GEM Shell's file dialog (a default rule)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    displayName: 'GEM Console',
    description: 'Consoles in tabs: Command Prompt, PowerShell, Git Bash and WSL. In a hub it follows the path bar; "Open console here" on any folder.',
    category: 'tools',
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was 'terminal')

    // A pane in a hub's grid: GEM Shell's path bar, Back / Forward / Up and Favorites move it (Widget.vue exposes
    // applyExternalCwd). Never a file explorer.
    role: 'navigable',
    instance: 'placement',

    contexts: {
        grid: { minSize: { width: 320, height: 160 }, defaultSize: { width: '50%', height: '40%' } },
        sidebar: { minHeight: 220, maxHeight: 900 },
        // 0.2.3: may be dragged down to its button (GEM Shell 2026-11-21: contexts.toolbar.minWidth)
        toolbar: { width: 40, minWidth: 40 },
    },

    // The keys a console can't do without, among those GEM Shell keeps for itself (leave the pane: Esc by default).
    // F6 / Shift+F6 still move the focus out; the user is told once (GEM Shell's snackbar).
    keyboard: { claims: ['Esc'] },

    actions: [
        {
            id: 'open-here',
            label: 'Open console here',
            accepts: { contexts: ['folder', 'background'], kinds: 'folders', count: { max: 1 } },
            // 0.1.7: not offered in GEM Shell's file dialog by default (the user can show it: sys:context-menus)
            // 0.3.0: one row per shell. choicesFrom: GEM Shell lists them from its own shell detection, so the rows are
            // there before GEM Console has ever run; once it runs, its own list (with the WSL distros) takes over
            // (Widget.vue setActionChoices). The label is the one row left when no shell is known.
            contextMenu: {
                label: 'Open console here', icon: '>_', submenuLabel: 'GEM Console', hideWhen: ['place:dialog'],
                choicesFrom: { source: 'terminal.shells', label: 'Open in {name}' },
            },
        },
    ],

    // 0.2.0: GEM Shell's terminal point. The part runs AS THE WIDGET SHOWING IT (its grants, its consoles), from its
    // own copy of this code: never as GEM Console, never sharing this widget's consoles (TerminalPart.vue).
    provides: [
        { point: 'shell.terminal', component: TerminalPart, label: 'Terminal' },
    ],

    defaults: { data: {}, view: {} },

    capabilities: [
        { cap: 'Terminal', reason: 'Runs the consoles you open in it, as you.' },
        { cap: 'Favorites', reason: 'Lists your favorite folders, to move a console there.' },
        { cap: 'Clipboard', reason: 'Copies the text you select in a console.' },
    ],
}
