// widgets/monitor/entry.ts
//
// GEM MONITOR 1.0.0 (2026-11-06): the computer's resources, live: at least what Windows' Resource Monitor shows, the
// same views on Linux later. MONITOR-SHELL-ADDITIONS.md (GEM Shell: the backend, sdk.monitor(), the two permissions).
//   - toolbar: the numbers you choose (right-click; CPU and memory by default) and one bar per core; a click opens the
//     details, 📌 pins them as a window.
//   - grid: pages of tiles (TilesView: gauges, graphs, cores, the busiest programs, GEM Shell's processes), arranged
//     with GEM Shell's grid engine (gridDrag / gridResize), saved in this copy's view (view.pages, view.page; 0.2.0's
//     view.tiles becomes one page). ☰ the details over them.
//   - sidebar: the details as a panel.
//   - Processes (sortable, filtered) and GEM Shell's own use.
//   - For benchmarking: follow a program (◎: with the ones it starts), measure a stretch of any graph (drag), record a
//     run for a set time with markers, saved as a self-contained HTML report or CSV (recorder.ts, report.ts: Write,
//     for the file picked only).
// It sees no file, window or command line and changes nothing; it writes only the report you save.
import Widget from './Widget.vue'
import RecordingCard from './RecordingCard.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'monitor',
    version: '1.4.4',   // 1.4.4 (2026-12-05): the tiles' text scale from GEM Shell's context (was placement.size.textScale). 1.4.3 (2026-12-05): in the toolbar, its narrowest form (the gauge alone) from GEM Shell's context (was a container query). 1.4.2 (2026-12-03): measures itself with GEM Shell's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers). 1.4.1 (2026-12-02): the overview's later pages no longer cut their cards' left border (a page's width rounded, the columns widened by the rest). 1.4.0 (2026-12-02): GEM Shell's conversion standard: its regular buttons and fields are GEM Shell's controls (untagged), its small buttons (a tile's x, the selection's x, follow, the pager's arrows), the page dots, the table's rows and sorted heading and the tiles while arranged are dressed by its skin (were painted by monitor.css), the toolbar's recording time is the details' recording clock, its colours read directly (--my-*); the recording's card in the operations tray in GEM Shell's colours. 1.3.1 (2026-12-01): its tooltips are GEM Shell's (v-gex-tooltip: a text that changes each second changes in place; the browser's title flashed); the tile pages' buttons are a skin's (page, page-dot), each in its page's colour (a colour from data, --my-page). 1.3.0 (2026-12-01): its look written with the skin API's new words (GEM Shell's claude/skin-api-pain-points-design.md): its slots declared once (@slot), the record, stop, freeze and recording-clock buttons as sub-slots of the small buttons (their colours a skin's now), hovers as tints (an open toolbar button stays open under the pointer), its graphs' and gauge's colours as its own (#hex), each state bound once (data-gem-state). 1.2.1 (2026-12-01): narrower than its tiles were arranged for, a tile past the edge shrinks where it is when it keeps its usual width, else moves down, and every tile stretches into the free cells on its right (the GEM Shell page at 3 columns: the gauge beside its graph, the lists a full row each; was a lone gauge and half-empty rows). 1.2.0 (2026-12-01): GEM Shell skins dress it (the widget contract): its colours (its own, the graphs', the brass gauge's) and its surfaces (the details' panel and cards, the tiles, the bars, buttons, fields, menus, the cores, the recording bar) are its default skin's (<style skin> in Widget.vue), worn by the details in a popover or a window too; it looks as before. 1.1.2 (2026-11-22): GEM Shell reads the graphics card once a second at most: said when 0.5 s is chosen, and on the Settings page. 1.1.1 (2026-11-22): the refresh rate and the background graphs are GEM Monitor's settings (Settings ▸ GEM Monitor, and ⏱ changes them): one value for every copy. 1.1.0 (2026-11-22): ⏱ ▸ "Keep the graphs running in the background" (per copy, off by default): with this copy not on screen (its hub not shown), it goes on reading what the graphs draw, so they're full when it's back (live.ts). 1.0.4 (2026-11-21): narrower in the toolbar (down to its gauge: the numbers hide when there's no room). 1.0.3 (2026-11-16): the details' tabs are GEM Shell's tab strip (← / →, sideways scroll when narrow). 1.0.2 (2026-11-14): tiles sized for the text (no text over text at large text); GEM Shell's colours and fonts. 1.0.1: sizes follow Appearance (built with the Text size / Roundness step)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    displayName: 'GEM Monitor',
    description: 'Your processor (each core), memory, disks, network and graphics card, live, with the programs that use them. In the toolbar, a hub or the sidebar.',
    category: 'tools',
    // A valve gauge (an emoji: GEM Shell's widget icons are one; the widget draws its own brass gauge)
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was '⏲️')
    instance: 'placement',

    contexts: {
        grid: { minSize: { width: 300, height: 220 }, defaultSize: { width: '50%', height: '60%' } },
        sidebar: { minHeight: 240, maxHeight: 1200 },
        // 1.0.4: as narrow as its gauge (GEM Shell 2026-11-21: contexts.toolbar.minWidth); the numbers go first
        toolbar: { minWidth: 40 },
    },

    // A recording goes on when its copy leaves the screen (a hub's tab changed): its card in the operations tray
    // (the clock, ⚑ Mark; Stop ends it, what was recorded is kept). Not resumed after a restart: a run is a moment.
    jobs: { recording: { card: RecordingCard } },

    defaults: { data: {}, view: { toolbar: { show: ['cpu', 'ram'], cores: true } } },

    // 1.1.1: the refresh rate and the background graphs are GEM Monitor's settings (every copy), shown on its page in
    // Settings and in the details' ⏱ menu, which changes them too (sdk.settings().set). Were each copy's own (view).
    settings: {
        fields: [
            {
                key: 'intervalMs', type: 'choice', label: 'Refresh rate', default: 1000,
                hint: 'The graphics card is read once a second at most (its readings are the costly ones).',
                choices: [
                    { value: 500, label: 'Every 0.5 s' }, { value: 1000, label: 'Every second' },
                    { value: 2000, label: 'Every 2 s' }, { value: 5000, label: 'Every 5 s' },
                ],
            },
            {
                key: 'background', type: 'toggle', label: 'Keep the graphs running in the background', default: false,
                hint: 'While GEM Monitor isn\'t on screen (its hub not shown), it goes on reading what the graphs draw, so they\'re full when you come back. It costs a little: one reading at each refresh, without the process list.',
            },
        ],
        groups: [{ title: 'Readings', keys: ['intervalMs', 'background'] }],
    },

    capabilities: [
        { cap: 'Performance', reason: 'Shows how busy your processor (each core), memory, disks, network and graphics card are, and what GEM Shell itself uses.', together: true },
        { cap: 'Processes', reason: 'Lists the programs that run and what each one uses (names only: never what they show, their files or their command lines).', together: true },
        // asked when a recording is saved: only for the file picked in the save dialog
        { cap: 'Write', reason: 'Saves a recording\'s report or figures in the file you choose.' },
    ],
}
