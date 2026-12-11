// widgets/corkboard/entry.ts
//
// GEM CORKBOARD 0.1.0 (2026-11-02): sticky notes on a cork board. Stacks of notes per subject, snapped to a grid
// (GEM Shell's own hub engine pushes them aside) or placed freely; pinned groups with a due date; flags; several
// boards; lists that are easy to leave; ink on sketches and pasted screenshots. One desk per copy of the widget.
// 0.2.0: tables in notes (a simple grid, no formulas) and pictures pinned on the board, opened large to view and draw.
// Shell parts it relies on: PhotinoVue1/CORKBOARD-SHELL-ADDITIONS.md (A: the grid engine, B: gestures).
import Widget from './Widget.vue'
import { MENU_CONTEXTS, MENU_ITEMS, MENU_STATES } from './menus'
import { COMMANDS, GESTURES } from './commands'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'corkboard',
    version: '0.6.3',   // 0.6.3 (2026-12-05): the board's bar tinted toward the text colour, so it stands apart from GEM Shell's background. 0.6.2 (2026-12-05): GEM Shell's sweep: every tooltip GEM Shell's (were title=), the place and the board's narrow layouts from GEM Shell's context (were placement.context and container queries). 0.6.1 (2026-12-04): handwritten lines keep room at their end (Caveat's last letter was cut). 0.6.0 (2026-12-04): the board's look is a GEM Shell skin (the surface, the bar, the stacks, the pictures, the groups, the pins; the handwriting in Caveat, carried by the skin), with motion (a picture pinned drops and swings on its pin, a stack lands, a note added nudges its stack, a card dropped settles, one taken off lifts away, the page slides, a new tab slides in). 0.5.1 (2026-12-03): measures itself with GEM Shell's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers). 0.5.0 (2026-11-22): the pad: in the sidebar (its layout: the pad by default, or the board, which has a height of its own there now) and the toolbar (📝, in a popover), a notepad you tear pages from: Send to… lists the Corkboards ▸ their boards ▸ their stacks (or a new stack), Alt+Enter sends again where it went last; Open… keeps any note there, live with its board. The desk is GEM Shell's copy data (sdk.instanceData's live document 'desk': one object for the board and a pad in the page, caught up from another window, kept when the copy is removed: Add widget ▸ Removed; a 0.4 desk is brought in once). 0.4.0 (2026-11-21): board and stack files are archives (corkboard.json + the pictures as files: no data: addresses, the "a connection from app/data" block; opens up to 256 MB, was 8). Older files and copies pasted as text are no longer read (no users yet). 0.3.1 (2026-11-21): round checkboxes: "( ) " / "(x) " make one; right-click a box ▸ Round / Square checkboxes changes its whole list. 0.3.0 (2026-11-14): the board's surface follows GEM Shell's Widget backgrounds (opacity); the chrome on GEM Shell's colours. 0.2.6 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    displayName: 'GEM Corkboard',
    description: 'Sticky notes on a cork board: stacks per subject, pinned groups with due dates, checklists that are easy to leave, tables, pictures pinned on the board, ink.',
    category: 'productivity',
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was 'note')

    // One desk per copy (a hub can have its own "Project X" board); a board or stack saved as a file and opened in another is a
    // standalone duplicate (exchange.ts).
    instance: 'placement',

    contexts: {
        grid: { minSize: { cols: 2, rows: 2 }, defaultSize: { cols: 6, rows: 4 } },
        // 0.5.0: the pad (Pad.vue, the default), or the full board
        sidebar: {
            minHeight: 320, scroll: 'self',
            layouts: [
                { id: 'pad',   icon: '📝', tooltip: 'Quick-note pad' },
                { id: 'board', icon: '▦', tooltip: 'Full board' },
            ],
        },
        // 0.5.0: a 📝 button, the pad in a popover
        toolbar: { minWidth: 32, layouts: [{ id: 'pad', icon: '📝', tooltip: 'Quick-note pad' }] },
    },

    // ── Keys and gestures (commands.ts): the key mapper runs the commands while the Corkboard has your focus;
    // the gestures are listed beside them (GEM Shell 2026-11-02, CORKBOARD-SHELL-ADDITIONS.md B).
    commands: COMMANDS,
    gestures: GESTURES,

    menuContexts: MENU_CONTEXTS,
    menuStates: MENU_STATES,
    menus: { items: MENU_ITEMS },

    defaults: { data: {}, view: {} },

    // 0.5.0: Add widget ▸ Removed says what a removed copy kept (its desk: GEM Shell's copy data, read-only)
    preview: {
        summary: async (data: { read<T>(name: string): Promise<T | null> }) => {
            const d = await data.read<{ boards?: unknown[]; notes?: Record<string, unknown> }>('desk')
            if (!d || !Array.isArray(d.boards)) return null
            const boards = d.boards.length, notes = Object.keys(d.notes ?? {}).length
            return `${boards} ${boards === 1 ? 'board' : 'boards'}, ${notes} ${notes === 1 ? 'note' : 'notes'}`
        },
    },

    capabilities: [
        { cap: 'Media', reason: 'Keeps the screenshots and pictures you paste into notes or pin on the board, so you can draw on them.' },
        { cap: 'Read', reason: 'Opens the pictures and the board files (.gembrd, .gemstk) you choose.' },
        { cap: 'Write', reason: 'Saves a board or a stack as a file where you choose.' },
    ],
}
