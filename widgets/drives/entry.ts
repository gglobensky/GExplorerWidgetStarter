import Widget from './Widget.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
  api: '1.0',
  id: 'drives',
  icon,   // NEW (2026-12-11): a picture the widget ships
  // NEW (2026-11-14, 0.7.2; GEM Shell G2b): GEM Shell's drives role (widgets/roles.ts)
  role: 'drives',
  version: '0.10.3',   // 0.10.3 (2026-12-05): GEM Shell's sweep: its colours without fallbacks (GEM Shell always sets them), the keyboard's focus ring a skin state (card), the preview's columns without placement. Its container queries stay: each card checks whether its text fits at the current text size. 0.10.2 (2026-12-01): its slots' labels declared once (@slot, the skin API's new words); the same look and manifest. 0.10.1 (2026-11-30, GEM Shell's skin motion, F5): a card lifts 1 px on hover, its colours easing in 120 ms and the lift in 180 ms (a transition per property, its default skin). 0.10.0 (2026-11-30, GEM Shell's widget contract, R4): GEM Shell's context (useGemContext: its place and box, the variant "Bar colours" rendered with v-if: the option not chosen isn't drawn), its look and colours in Widget.vue's skin block (skin.css and customize gone). 0.9.1 (2026-11-29, GEM Shell Session O): its text in its default skin (slots drive-name, drive-format, drive-percent, drive-detail, ring-percent, drive-spec, drive-device: weight, case, figures, fade; the sizes stay its own). 0.9.0 (2026-11-29, GEM Shell Session N): its look is its default skin (skin.css: a card, its hover, press and empty looks; GEM Shell's Skins page can change them), and "Colour bars by space used" is the skin's variant "Bar colours" (By space used, One colour), no longer a setting. 0.8.0 (2026-11-21): a detailed layout when a card has room (from about 160 × 104: the donut beside the name and the capacity, the rest under them; a wide card: the donut beside every line): a donut of the space used, the spec line (file system · GPT / MBR · connector and SSD / HDD · BitLocker), the device's name and "free of total" (sdk.fsVolumeInfo, read once per drive). 0.7.8 (2026-11-21): the last line of a card is no longer cut (7×4 and similar): the densities count the widget's padding and the real line heights, and a card still too short shows its percentage in the heading instead. 0.7.7 (2026-11-18, GEM Shell W): "Colour bars by space used" shows in Appearance ▸ Widgets ▸ Drives too, and only the fills in use can be changed (Fill while it's off, the three by space used while it's on). 0.7.6 (2026-11-18, GEM Shell G7): the usage bar's colours are customizable parts (Appearance ▸ Widgets ▸ Drives). 0.7.5 (2026-11-14): densities chosen as at 100 % text; GEM Shell's colours. 0.7.4: sizes follow Appearance (built with the Text size / Roundness step). 0.7.3 (2026-11-14): in GEM Shell's file dialog (contexts.dialog: a compact list)
                      // 0.7.2 (2026-11-14): role 'drives'
                      // 0.7.1 (2026-11-13): GEM Shell's cursor handles (the hand: one click opens a drive)
                      // 0.7.0 (2026-11-13, GEM Shell drive properties): a drive's menu (Open, Open in a new tab,
                      // Rename, then GEM Shell's Copy path / Properties), F2 renames it in place, Alt+Enter: Properties
                      // 0.6.1 (2026-11-05): middle-click opens a drive in a new tab
  license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,

  // ── Commands (the key mapper): run while a drive here has your focus (Widget.vue onCommand) ──
  commands: [
    { id: 'rename', name: 'Rename drive', keys: ['F2'],
      description: 'Renames the focused drive in place: its name becomes editable. Enter keeps the new name, Escape cancels. Some drives can\'t be renamed (discs, network shares).' },
    { id: 'properties', name: 'Properties', keys: ['Alt+Enter'],
      description: 'Shows the focused drive\'s properties: its name, space, file system, hardware and permissions.' },
  ],

  // ── Context menus: a drive (subject 'files': GEM Shell adds its Copy path and Properties after these) ──
  menuContexts: [
    { id: 'drive', label: 'Drive', icon: '💽', subject: 'files' },
  ],
  menus: {
    items: [
      { id: 'open', label: 'Open', icon: '📂', contexts: ['drive'], disableWhen: ['no-media'] },
      { id: 'open-tab', label: 'Open in a new tab', icon: '⧉', contexts: ['drive'], disableWhen: ['no-media'] },
      { id: 'drive.sep', type: 'separator', contexts: ['drive'] },
      { id: 'rename', label: 'Rename', icon: '✎', contexts: ['drive'], disableWhen: ['no-media'] },
    ],
  },
  menuStates: [
    { id: 'no-media', label: 'The drive has no disc' },
  ],
  
  contexts: {
    grid: {
      minSize: { cols: 2, rows: 1 },
      maxSize: { cols: 12, rows: 4 },
      defaultSize: { cols: 4, rows: 2 }
    },
    sidebar: {
      minHeight: 96
    },
    toolbar: {
      // A useful starting width; the toolbar still lets the user make it flexible or resize it.
      width: 280
    },
    // NEW (0.7.3, GEM Shell G2b-2): GEM Shell's file dialog shows it beside its explorer (one column, compact, as in
    // the sidebar); a click moves the dialog to the drive
    dialog: {
      layouts: [{ id: 'list', icon: '☰', tooltip: 'Compact list' }],
    }
  },
  
  defaults: {
    data: {},
    view: {
      layout: 'grid',
      columns: 3,
      itemSize: 'md',
      showFsType: true,
      showCapacity: true,
    }
  },

  // REMOVED (0.10.0): customize (the usage bar's colours): Widget.vue's skin block declares them (@colours usage)

  // REMOVED (0.9.0): settings (colorByUsage, the only one: the skin's variant "Bar colours" now)

  capabilities: [
		{ cap: 'Metadata', reason: 'Reads drive capacity and filesystem info' },
		// 0.7.0: a drive's name (asked per drive: the drive itself, nothing in it)
		{ cap: 'Write', reason: 'Renames drives (asked for each drive, for its name only)' },
	]
}
