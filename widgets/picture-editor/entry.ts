// widgets/picture-editor/entry.ts
//
// GEM PICTURE EDITOR 0.1.0 (2026-11-05; PhotinoVue1 claude/paste-image-design.md round 3): GEM Shell's picture
// editor. role 'picture-editor': it runs in a window of its own, opened by "Edit picture" (the file menu), with ONE
// picture handed to it (that file only, while GEM Shell runs). Crop, pen, highlighter, arrow, rectangle, ellipse,
// text, eraser (the ink kit); Copy to the clipboard, Save (over the original or a copy), Discard. Unsaved changes come
// back after a restart (sdk.window().keep).
// 0.3.0 (GEM Shell P4b): Read text: zones over the text, read with GEM Shell's text recognition (sdk.text()), an
// editable panel, Copy text, Copy picture and text, Save text….
// 0.5.0 (2026-12-07; GEM Shell claude/shell-changes-2026-12-07-picture-editor-grid.md): in a hub's grid too (GEM Shell
// offers a picture editor declaring contexts.grid there, never the sidebar or the toolbar): Open a picture…, a picture
// dropped on it, Edit picture ▸ On the <hub> (sdk.onHandOff); its picture and unsaved edits kept for Reopen.
import Widget from './Widget.vue'
import { COMMANDS, GESTURES } from './commands'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'picture-editor',
    version: '0.5.0',   // 0.5.0 (2026-12-07, Guillaume): a grid version: placed in a hub, it opens its own pictures (Open a picture…, a picture file dropped on it, or Edit picture ▸ On the <hub>), remembers the picture and the changes not saved (Reopen after a restart), asks Save / Discard before another picture, saves with Ctrl+S, and folds its bar under 640 px (one button each for the tool, the colour and the size; Copy, Open and Discard under ⋯). 0.4.1 (2026-12-04): declares its window (contexts.window: the Skins page previews it in one); as a preview with no picture, an empty editor (the checkerboard, no message). 0.4.0 (2026-12-04): its look is a GEM Shell skin (the bars and the Text panel, the tool palette, the swatches, the area around the picture, the picture's shadow); its text buttons, the language list and the text area are GEM Shell's controls (Save and Read text its primary buttons); its colours follow the theme (the white hover was a dark theme's). 0.3.3 (2026-12-03): measures itself with GEM Shell's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers). 0.3.2 (2026-11-14): GEM Shell's colours. 0.3.1 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    displayName: 'Picture Editor',
    description: 'Crops and draws on pictures and screenshots: pen, highlighter, arrows, shapes, text. Reads the text in them. Copy the result to the clipboard or save it.',
    category: 'media',
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was 'image')

    // GEM Shell's picture editor: a window of its own per picture ("Edit picture"), and (0.5.0) a hub's grid
    role: 'picture-editor',
    // 0.4.1 (2026-12-04): a window of its own (GEM Shell's Skins page previews it there). 0.5.0: a hub's grid too
    contexts: {
        window: {},
        grid: { minSize: { width: 320, height: 240 }, defaultSize: { width: '50%', height: '70%' } },
    },

    // 0.5.0: a picture file dropped on it opens there (the host keeps the pictures of a drop)
    drop: {
        zones: {
            picture: {
                label: 'Open the picture',
                payloads: ['gex/file-refs', 'gex/file-selection'],
                accepts: { kinds: ['file'], extensions: ['.png', '.jpg', '.jpeg', '.webp', '.bmp'], maxCount: 20 },
                autoFilter: true,
                effect: 'copy',
            },
        },
    },

    commands: COMMANDS,
    gestures: GESTURES,

    defaults: { data: {}, view: {} },

    capabilities: [
        { cap: 'Read', reason: 'Opens the picture you hand it with Edit picture, open with Open a picture… or drop on it.' },
        { cap: 'Write', reason: 'Saves the picture (over the original, or as a copy where you choose) and the text read in it.' },
        { cap: 'Clipboard', reason: 'Copies the edited picture, or the text read in it, to the clipboard when you ask.' },
    ],
}
