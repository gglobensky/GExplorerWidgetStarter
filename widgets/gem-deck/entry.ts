// widgets/gem-deck/entry.ts (1.2.0: was local-player, "Local Player")

import Widget from './Widget.vue'
import PlayerCard from './PlayerCard.vue'
import DeckCard from './DeckCard.vue'   // NEW (1.9.0): its window's folded card
import { AUDIO_EXTS, PLAYLIST_EXTS } from './usePlaylist'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

// What the menu actions take: the player's audio types and playlists (one list: usePlaylist.ts).
const PLAYER_EXTENSIONS = [...AUDIO_EXTS, ...PLAYLIST_EXTS].map(e => `.${e}`)

export default {
    api:     '1.0',
    id:      'gem-deck',
    icon,   // NEW (2026-12-11): a picture the widget ships
    displayName: 'GEM Deck',   // 1.2.0 (2026-12-02, Guillaume): the suite's names, gem-<something>
    version: '1.13.1',   // 1.13.1 (2026-12-26): the visualizer's own bars take their frames from the window they're in (GEM Shell's several screens, V5: drawn on another screen they used the main window's, and Chrome logged long frame handlers), at that screen's pixel scale. 1.13.0 (2026-12-25, Guillaume): the visualizer's looks include the user's own visualizations (the .gemviz files added in GEM Shell: Appearance ▸ Visualizations; GEM Shell's sdk.visualizations()); right-click lists every look. 1.12.3 (2026-12-25, Guillaume): an interrupted playback keeps its song and playlist through an update of GEM Deck (onNewVersion 'migrate'); taken over by several decks, the one playing takes it, else one with songs, else the one used last. 1.12.2 (2026-12-25, Guillaume): taking over another deck's playlist, the question says which GEM Deck it means (in its window, in the sidebar, on this hub); GEM Shell gives the job to the deck used last. 1.12.1 (2026-12-25, Guillaume): the classic bars wake up by themselves when the music starts (after a resumed job they stayed still until pause / play: the file took more than their second of silence to start). 1.12.0 (2026-12-24, Guillaume): closing GEM normally while it plays keeps the playback too (restartOnLaunch): at the next start, opening GEM Deck continues at the same song and time, paused. The sidebar header's menu ▸ Play in a window: a new GEM Deck in a window takes over the queue and the song, the sidebar one empties and stops (GEM Shell's ui.onOpenInWindow, sdk.window().relay). 1.11.0 (2026-12-24, Guillaume): an interrupted playback keeps its playlist (each folder once, the files; up to 12 KB), so another GEM Deck can bring it back: the same playlist continues; another asks: Replace and continue, Keep it for later, Forget it. 1.10.0 (2026-12-24, Guillaume): right-click the visualizer ▸ On the wallpaper: its look as GEM's temporary wallpaper while the music plays (GEM Shell's sdk.mediaWallpaper; Dim and Stop on GEM's tray card); a new look follows there. 1.9.1 (2026-12-24, Guillaume): its window opens Winamp-like, tall and narrow (340 x 660 at 100 % text, was 560 x 480); the size given after that is kept. 1.9.0 (2026-12-24, Guillaume): a window of its own: ⧉ (wide, medium and compact layouts) moves this GEM Deck into a window (GEM Shell's sdk.ui().popOut: the same deck, its place says it's there, closing the window brings it back), with GEM Shell's slim title bar in the deck's colours (@window in its skin); the visualizer grows with the window; folded into the operations tray, its card shows the music live with previous, play-pause, next and the title (DeckCard.vue). 1.8.0 (2026-12-24): a click on the visualizer changes its look: its own bars, or GEM Layer's (Bars, Scope, Rings, Tunnel, Cover glow) drawn by GEM Shell (sdk.mediaVisualization), kept per copy. 1.7.0 (2026-12-24): the music's bars under the controls (wide and medium layouts): 32 bars with falling caps in the theme's colours, from GEM Shell's sdk.mediaVisual (only its own music; drawn while it plays). A skin restyles them (data-gem-skin visualizer, --deck-viz-bar / -cap / -bg). The first of its visualizations (GEM Shell's design-2026-12-24-visualizations.md). 1.6.7 (2026-12-13): 1.6.7 (2026-12-13): its icon in colour where GEM Shell shows app icons (the GEM Dock: GEM Shell's icon colours, data-gem-tile / -main / -accent on icon.svg); the theme's two tones everywhere else. 1.6.6 (2026-12-05): its box and text scale from GEM Shell's context (were props.placement's; the layout menu's choice read once, from its config). 1.6.5 (2026-12-04): no debug lines in the console any more (a row's click, its mount, each action; the resume's two stay, they tell why a track resumed where it did). 1.6.4 (2026-12-03): measures itself with GEM Shell's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers); its layout (micro to wide) follows GEM Shell's settled box, so it switches once when a resize ends. 1.6.3 (2026-12-03): the reels loop smoothly (a whole turn per loop; a third jerked). 1.6.2 (2026-12-03, Guillaume): with the skin's cassette, the cassette is the queue's head: its label the queue's name (✎ renames, a double-click / Enter / Space folds the list), 🗑 ➕ 💾 on its bottom edge; the head and the tools' row aren't shown then (more room for the list). 1.6.1 (2026-12-03, Guillaume): the radio is an old set's band dial (RadioDial.vue: lit glass, three printed bands, a red needle bar; the seeking shared with the timeline, useSeek.ts); the cassette shows in every width, the sidebar's too, scaled down to fit. 1.6.0 (2026-12-03, GEM Shell's claude/cassette-deck-design.md): what a skin may ask for, as variants (today's look unchanged): a cassette between the controls and the queue (its shell, label, window, packs of tape and reels as slots), the timeline's minute numbers (band-mark, band-unit), the small layout as a radio (the timeline under the title). 1.5.0 (2026-12-02): the volume is GEM Shell's slider (<gem-slider>: a skin styles its track, fill and knob; was a browser range input). 1.4.1 (2026-12-02): GEM Shell's conversion standard: the volume popover's mute is GEM Shell's button; the player card in the operations tray in GEM Shell's palette, its tooltips GEM Shell's. 1.4.0 (2026-12-02): exposes its values to skins (playing, progress, volume, speed: @values, v-gem-values). 1.3.0 (2026-12-02): the widget contract (useGemContext; its look in a <style skin> block: its default skin, today's look in the theme's colours); the timeline is the widget's own (Timeline.vue: a slider for the keyboard and screen readers, arrows 5 s, Page keys 30 s), so a skin can reshape it; queue rows slide when one comes, goes or moves; a selected row is aria-selected. 1.2.0 (2026-12-02): renamed GEM Deck (id gem-deck, was local-player: its layouts, settings and queue start over); the full player is the default layout. 1.1.0 (2026-11-21): a track's length no longer lands on the track before it (saved on the track the player loaded, by its address; read again for every track at start, which repairs wrong ones); the playing row shows its own length (it showed 0:00 before it loaded); the current track is kept by its id, its index derived. 1.0.9: edge to edge again (the cut edge was GEM Shell's grid). 1.0.8: room on the compact layout's sides. 1.0.7: the compact layout never wider than its box. 1.0.6 (2026-11-14): layouts chosen as at 100 % text; GEM Shell's colours. 1.0.5: --gem-px, GEM Shell's one px at 100 % text. 1.0.4: the compact 🔊 fits its strip; 1.0.3 (2026-11-14): buttons and rows follow Text size; no :root variables; 1.0.2: type fixes
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,

    // ── Instance ─────────────────────────────────────────────────────────────
    // 'global': one player for the whole shell. Placed in the sidebar and in a
    // hub's grid (or in two hubs), every copy shows the same queue and the same
    // music; a drop or a menu action is handled once (by the copy last used).
    // Default 'placement': one instance per spot in a layout.
    instance: 'global',

    // ── Drops ────────────────────────────────────────────────────────────────
    // Reference example of a drop zone (host: widgets/dnd/dropSpec.ts). Every
    // field is shown; the ones marked "default" could be left out.
    //
    // The zone is tied to an element in the template: <div v-gem-drop="'queue'">
    // (here the widget root, so drops work in the compact and expanded layouts).
    // The host decides on every hover whether the zone takes what is dragged,
    // shows why not in the cursor tip, and delivers only the audio files of a
    // mixed drop ('dnd:drop' { data, zone: 'queue', skipped }).
    drop: {
        zones: {
            queue: {
                label: 'Queue',                                   // default: the zone id, capitalized
                payloads: ['gex/file-refs', 'gex/file-selection'], // default
                accepts: {
                    kinds: ['file'],                              // default with mime / extensions: files only
                    mime: ['audio/*'],                            // audio files (the host's file-type table)
                    extensions: ['.m3u', '.m3u8'],                // or playlists (a file matches mime OR extensions)
                    maxCount: 10_000,                             // resolveDropRefs' cap (DROP_REFS_MAX)
                },
                autoFilter: true,                                 // default: take the audio of a mixed drop
                effect: 'copy',                                   // default: the files stay where they are
            },
        },
    },

    // ── Background jobs ──────────────────────────────────────────────────────
    // The music goes on when the player unloads (another tab, a closed sidebar):
    // Widget.vue starts the 'playback' job on its first play and holds its audio
    // element in it. While no GEM Deck is on screen, PlayerCard shows in the
    // operations tray (the host's frame adds Open and Stop). Closing GEM Shell
    // ends it, without a question.
    // Recovery (claude/job-recovery-design.md, R): GEM Shell stopped while it played (a
    // crash, its window lost, the session ended): the next start resumes at the same track
    // and time once the player is opened. Only when the user keeps widgets' state after a
    // restart (requiresRestore): the queue comes back with it.
    jobs: {
        // 1.12.0 (Guillaume): restartOnLaunch, a normal close keeps it too: "Resumes when you open it" at the next start
        // 1.12.3: onNewVersion 'migrate', its saved place survives an update of GEM Deck (it was dropped: the resumed job
        // had no song nor playlist after a rebuild); the same plain shape since 1.11.0, older ones have no queue
        playback: { card: PlayerCard, recovery: 'resume', requiresRestore: true, restartOnLaunch: true, onNewVersion: 'migrate' },
    },

    // ── Commands (the key mapper, 2026-10-24) ────────────────────────────────
    // Run while the player has your focus (the last place you pressed in): Widget.vue's onCommand.
    // The transport buttons run them too (v-gem-command: their tooltips show the keys you chose).
    commands: [
        { id: 'play-pause', name: 'Play / pause', keys: ['Space'],
          description: 'Plays the current track, or pauses it while it plays.' },
        { id: 'next-track', name: 'Next track', keys: ['Ctrl+Right'],
          description: 'Plays the next track of the queue.' },
        { id: 'previous-track', name: 'Previous track', keys: ['Ctrl+Left'],
          description: 'Plays the track before the current one in the queue.' },
        { id: 'remove-track', name: 'Remove the selected track', keys: ['Delete'],
          description: 'Takes the selected track out of the queue (the file stays where it is). The next track becomes the selected one.' },
    ],

    // ── Context menus (claude/widget-context-menus-design.md) ─────────────────
    // The contexts this widget opens its menu for (Widget.vue: sdk.ui().contextMenu), as the
    // menu editor shows them. subject 'files': the click is about files (a track's file):
    // other widgets' actions and the user's own commands ({path}...) work on them.
    menuContexts: [
        { id: 'player.track',      label: 'Track in queue', icon: '🎵', subject: 'files' },
        { id: 'player.background', label: 'Player area',    icon: '🖥' },
    ],

    // This widget's own items, in their default order (the user reorders / hides them in
    // Settings → Context Menu). Chosen: Widget.vue's onMenuItem gets { itemId, context, ref }.
    menus: {
        items: [
            { id: 'play',    label: 'Play',              icon: '▶', contexts: ['player.track'] },
            { id: 'remove',  label: 'Remove from queue', icon: '✕', contexts: ['player.track'] },
            { id: 'track.sep', type: 'separator',                  contexts: ['player.track'] },
            { id: 'replace', label: 'Replace item…',     icon: '⇄', contexts: ['player.track'] },

            { id: 'add',     label: 'Add files…',        icon: '➕', contexts: ['player.background'] },
            { id: 'open',    label: 'Open playlist…',    icon: '📂', contexts: ['player.background'] },
            { id: 'save',    label: 'Save playlist…',    icon: '💾', contexts: ['player.background'] },
            { id: 'bg.sep',  type: 'separator',                    contexts: ['player.background'] },
            { id: 'clear',   label: 'Clear queue',       icon: '🗑', contexts: ['player.background'] },
        ],
    },

    contexts: {
        grid: {
            layouts: [
                // 1.2.0 (Guillaume): the full player first, the one a new copy shows
                { id: 'expanded',   icon: '▦',  tooltip: 'Player + Queue'   },
                { id: 'compact',    icon: '─',  tooltip: 'Compact Player'   },
                { id: 'visualizer', icon: '〰', tooltip: 'Visualizer Mode'  },
            ],
            minSize: { cols: 2, rows: 2 },
        },
        // NEW (1.9.0): in a window of its own (⧉: GEM Shell's sdk.ui().popOut), the full player; folded, DeckCard
        window: {
            layouts: [{ id: 'expanded', icon: '▦', tooltip: 'Full Player' }],
            card: DeckCard,
        },
        sidebar: {
            layouts: [
                { id: 'expanded', icon: '▦', tooltip: 'Full Player' },
                { id: 'compact',  icon: '─', tooltip: 'Mini Player' },
            ],
            minHeight: 120,
            // The player scrolls its own list (2026-10-23): the controls stay, the rows scroll in
            // a <gem-scroll-area> that keeps two of them, and the player is as tall as its queue
            // up to the sidebar's maximum.
            scroll: 'self',
        },
    },

    actions: [
        // Other widgets' file menus (the GExplorer's, and any widget showing files: no
        // targetWidget = every widget's file contexts; targetWidget: '<type>' would narrow it).
        {
            id:           'play',
            label:        'Play',
            // One file or several ('multi'). match 'any': shown when one of the first 20 selected
            // items is audio / a playlist; the host hands over only those (folders and other
            // files skipped, never expanded).
            accepts: {
                contexts:   ['file', 'multi'],
                extensions: PLAYER_EXTENSIONS,
                match:      'any',
            },
            contextMenu: {
                label:        'Play in GEM Deck',
                icon:         '▶',
                submenuLabel: 'GEM Deck',
            },
        },
        {
            id:           'enqueue',
            label:        'Add to queue',
            accepts: {
                contexts:   ['file', 'multi'],
                extensions: PLAYER_EXTENSIONS,
                match:      'any',
            },
            contextMenu: {
                label:        'Enqueue',
                icon:         '➕',
                submenuLabel: 'GEM Deck',
            },
        },
    ],

    defaults: {
        data: {
            queueName: 'Queue',
        },
        view: {
            layout:  'expanded',   // 1.2.0: the full player by default
            volume:  0.9,
            repeat:  'off',
            shuffle: false,
        },
    },

    capabilities: [
        { cap: 'Read',  reason: 'Reads audio files and playlists (.m3u / .m3u8) chosen by the user' },
        { cap: 'Write', reason: 'Saves playlists (.m3u8) where the user chooses' },
        { cap: 'Media', reason: 'Streams audio files via HTTP for playback' },
    ]
}