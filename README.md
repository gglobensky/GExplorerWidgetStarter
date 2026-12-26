# GEM Shell widget starter

Widgets for GEM Shell (GExplorer), built against the public widget SDK (`gexplorer/widgets`,
typed in `types/widgets-sdk.d.ts`).

## Licence

Source-available, free for noncommercial use: the PolyForm Noncommercial License 1.0.0
(`LICENSE.md`), with an additional permission (`ADDITIONAL-PERMISSION.md`): you may accept
donations, sponsorships or memberships (such as Patreon) for your work on software made with this
code, as long as that software stays free of charge for everyone. Selling it, charging for access
to it, or limiting it to paying supporters is commercial use, which the licence does not allow.
Each widget declares the licence in its `entry.ts` (`license`).

## Layout

```
widgets/<type>/        one folder per widget, named after its type
  entry.ts             the widget's definition: export default { id: '<type>', Component, ... }
  tsconfig.json        for npm run typecheck
  tests/*.test.ts      optional: npm run test
  preview/             optional: index.html + widgets-shim.ts, for npm run preview
shared/                code several widgets bundle (shared/library-ui)
types/                 the SDK's types
tools/widget.mjs       every command below
dist/runtime-widgets/  build output (not committed)
```

A widget's folder name is its type and must be the `id` in its `entry.ts`: the build stops
otherwise, and GEM Shell refuses a bundle whose id differs from its folder.

## Setup (once per machine)

1. Node 20 or later (the tests need 22.6 or later), then `npm install`.
2. Tell the build where to install: copy `widget.build.example.json` to `widget.build.json`
   (not committed) and list in `installTo` every `runtime-widgets` folder of GEM Shell's checkout
   it may read widgets from: `UserInterface/public` (what its Release build carries to the app),
   and for Debug runs `UserInterface/dist`, `wwwroot` and `bin/<config>/.../wwwroot`. A folder not
   there yet is skipped. The environment variable `GEM_INSTALL_TO` (folders separated by `;` on
   Windows) overrides it.

## Commands

```powershell
npm run build -- media-library                 # build and install in GEM Shell
npm run build -- media-library --no-install    # build only: dist/runtime-widgets/media-library/
npm run build -- --all                         # every widget (but widgets.skip.json's)
npm run build -- media-library --ignore-type-errors   # built even with type errors (shown first)
npm run watch -- media-library                 # rebuild and install on every save
npm run preview -- media-library               # sample-data preview (prints its address)
npm run test -- media-library
npm run typecheck -- media-library
npm run typecheck -- --all                     # every widget; the errors in dist/typecheck/report.txt
npm run check:px                               # text sizes / corners set from code (see "Text sizes and corners")
npm run remove -- crash-test                   # what removing its builds would delete (every installTo folder, dist/)
npm run remove -- crash-test --yes             # remove them (its source and GEM Shell's signed list: said, not touched)
```

**Every build type-checks first** (since 2026-12-26), as `npm run typecheck` does: type errors are shown and stop
the build, unless `--ignore-type-errors` (they're shown, then it builds). `--all` and `--lib` check every widget before
building any; `watch` checks once, when it starts. A widget without a `tsconfig.json` is built unchecked (said).

`widgets.skip.json` lists widgets `--all` and `check:px` leave out (`deprecated`: not supported any more;
`fixtures`: test copies). Each can still be built by name.

With pnpm: `pnpm build media-library`, and so on.

`build` makes one file, `index.js`: CSS, images and lazy imports are inlined (GEM Shell's identity
hash covers that file). `vue` and `gexplorer/widgets` are not bundled; the shell provides them.
Installing copies it to `<folder>/<type>/` for each folder of `installTo` and checks each copy's SHA-256.
Then build GEM Shell in Release: it ships everything in `public/runtime-widgets`.

## Adding a widget

Create `widgets/<type>/entry.ts` with `id: '<type>'` (lowercase letters, digits and dashes) and
copy a `tsconfig.json` from another widget. `npm run build -- <type>` finds it. A whole small widget to start
from (entry.ts, a component, its look): [Writing a widget's look](#writing-a-widgets-look).

## Your widget's icon (GEM Shell 2026-12-11)

Your widget ships its own icon. GEM Shell shows it in the widget list, Settings and GEM Dock, and knows no widget's icon of
its own.

```ts
import icon from './icon.svg?inline'
export default { id: 'my-widget', icon, /* … */ }
```

- **Two tones, in the theme's colours (the standard).** Draw a 24 × 24 SVG in `currentColor`. Put the part in the second
  tone in a top-level group `<g data-gem-tone="accent">…</g>`. GEM Shell draws the shapes in the theme's text colour and its
  accent colour, so your icon matches every theme and skin, and the widgets' icons look like one set. Only the shapes
  count (a mask), not the colours in the file; `<mask>`, `<clipPath>` and `<defs>` are fine. Opened on its own, the file
  shows both tones in whatever colour `color` is. GEM Shell's own widgets' `icon.svg` are examples (a 1.7 stroke, round
  caps and joins, the accent on one meaningful part).
- **Its colours as an app (optional, 2026-12-13).** Where GEM Shell shows app icons in colour (the GEM Dock), a two-tone
  icon sits on a tile. Give its colours on the SVG's root: `data-gem-tile="#5ac8fa #0a7aff"` (one colour, or two from
  top to bottom), `data-gem-main="#ffffff"` and `data-gem-accent="#ffe08a"` (`#rrggbb` only). Everywhere else it keeps the
  theme's tones. Without them, the dock shows the theme's tones on a plain tile.
- **Your own colours:** an SVG whose root says `data-gem-icon="colour"`, a PNG or a WebP (at least 128 × 128). Shown as it
  is: it won't follow the theme.
- **A glyph** (`icon: '🧭'`, one or two characters) is a quick start; an emoji keeps its own colours too.
- **At most 64 KB.** An SVG's scripts, `<foreignObject>`, event attributes and outside references are taken out (only its
  shapes are used anyway).
- **Icon names** (`icon: 'terminal'`) are no longer read; with no icon, GEM Shell shows your name's first letter on a tile
  in the accent colour.

## Places

Where a widget can be placed comes from its `entry.ts` `contexts`: `grid` (a hub's grid), `sidebar`,
`toolbar`. Declare only the places your widget works in; it is offered for those only.

- **A file explorer declares `role: 'explorer'` (2026-10-31)** in its `entry.ts` (the GExplorer does). One
  installed explorer is GEM Shell's **default**: folder tabs, the file dialog and every "open a folder" use
  it. Another one runs only where the user places it, a hub's grid, with a small `*` saying it isn't the
  default. Each explorer keeps its own menu layout and per-folder views (for now).
- **A navigable widget declares `role: 'navigable'` (2026-11-06)**: a folder of its own the user drives like a pane's
  (a console). Below, "A navigable widget".
- **The file explorer is a pane (2026-10-29).** Whichever widget is GEM Shell's explorer (today the
  GEM Files, `gem-files`; the goal is that a better one can replace it) works in panes only: a folder tab, a
  hub's grid, the file dialog. Its navigation (its own Back / Forward / Up, the path bar, other widgets
  opening a folder in "the focused pane") and its focus (its keys, the pane GEM Shell aims at) are a
  pane's. The shell never offers it for the sidebar or the toolbar, whatever its `contexts` say, and
  shows a notice instead of running it if one was placed there before. An explorer replacing the
  GExplorer gets the same rule: build it for panes.
- **Your size (2026-10-31).** `props.placement.size.width` / `.height` are your box in CSS pixels, in every
  place, updated as the user resizes you (in a hub's grid and folder panes, `cols` / `rows` too). Lay yourself
  out from them instead of guessing the row height. They are information, not a control: the user sizes widgets
  by dragging in Edit Layout, and a widget never offers pixel fields for its own size.
- **Where `sdk.navigate` opens (2026-11-05).** The shell decides, from the user's setting (Settings ▸ Navigation)
  and the click itself, as browsers do: **Ctrl+click** or **middle-click** a new tab in the background,
  **Ctrl+Shift+click** a new tab switched to, **Shift+click** a split beside the pane (GEM Shell 2026-12-09; was the whole tab). The shell reads the modifiers and the
  button from the user's own press in your widget: you don't pass them, and you can't fake them. Two things are
  yours: call `sdk.navigate` from a click **and from an `auxclick` with `button === 1`** (the browser never sends a
  middle-click as `click`), and stop the middle button's autoscroll on what navigates (`@mousedown.middle.prevent`):
  ```vue
  <button @click="go(fav)" @auxclick="e => { if (e.button === 1) go(fav) }" @mousedown.middle.prevent>…</button>
  ```
  A Ctrl+click on something your widget uses for selecting (Ctrl+click to add to a selection) isn't a navigation:
  the modifiers only count when `sdk.navigate` follows the press.

## A path field

`<gem-path-input>` (GEM Shell, 2026-10-29) is the shell's path field: a text field with the path bar's predictions.
Use it wherever your widget asks for a path; it needs no import.

```vue
<gem-path-input v-model="folder" kind="folder" must-exist @valid="c => ok = c.ok" />
```

- Typing a separator lists that folder; typing filters; **Tab** takes the highlighted entry (no list: Tab moves
  the focus); Enter takes it after moving to it; Escape closes the list; Ctrl+Backspace deletes back to the previous
  separator. Folder variables work (`%APPDATA%\`, `~/`): only the ones that name folders.
- `v-model`: the text as typed. `lazy`: updated on Enter, blur and a pick only.
- `show-files` suggests files too (folders only by default); `exts: ['exe', 'lnk']` limits them.
- `must-exist`: a check line under it ("✓ Folder: C:\…", "There's no folder at …"); `kind` ('folder' | 'file' |
  'any') is what it expects; `@valid` gets `{ ok, exists, isDir, typed, expanded, unknown, message }`.
- `@enter`: Enter with nothing picked. `placeholder`, `disabled`, `input-id`, `:mono="false"`.
- It lists and checks **as your widget**: it needs your `Read` capability (without it, no suggestions), the same as
  your own listings.
- Its look: CSS variables `--gpi-bg`, `--gpi-border`, `--gpi-radius`, `--gpi-font-size`, `--gpi-fg`, `--gpi-pad`
  on it or a parent (your scoped classes don't reach inside it).

## Lists and grids, in rows or in columns

The list kit (GEM Shell, 2026-10-30) handles both flows: **rows** (left to right, then down; scrolls vertically)
and **columns** (top to bottom, then right; scrolls sideways). One `ListFlow` drives the three parts, so they
always agree:

```ts
import { createListFlow, lanesFor, useVirtualFlow, createVirtualGeometry, createListSelection } from 'gexplorer/widgets'

const lanes = ref(1)   // declared first: the flow reads it right away
const flow = createListFlow({ order: () => arrange.value, lanes: () => lanes.value })   // 'rows' | 'columns'
const v = useVirtualFlow({ scrollEl, sizerEl, rowsEl, flow, count: () => total.value,
                           onRange: (first, end) => source.ensure(first, end) })
watchEffect(() => { lanes.value = lanesFor(v.lines.viewportCross.value - 2 * pad, cellSize, gap) })
const selection = createListSelection({ source: () => src, flow, pageSize: () => v.pageLines.value - 1,
                                        onFocusMove: i => v.scrollToItem(i) })
const geo = createVirtualGeometry({ vlist: v.lines, scrollEl, flow, count: () => total.value, lane: () => laneGeometry() })
```

- `v.items` is one contiguous run of item indices: render them in order and let CSS place them
  (`grid-auto-flow: row` with `grid-template-columns: repeat(lanes, …)`, or `grid-auto-flow: column` with
  `grid-template-rows: repeat(lanes, …)`). `v.contentStyle` / `v.blockStyle` size and move them on the right axis.
- Lanes are yours to choose: `lanesFor(space, cell, gap)` over the viewport's other side
  (`v.lines.viewportCross`): its width in rows, its height in columns.
- Keys stay yours too (your keymap / commands): `selection.focusMove('left')` etc. go where the flow says.
  In columns, Left / Right move a column and Up / Down an item, and Down at a column's bottom continues at the
  top of the next one.
- Shift ranges and the marquee work unchanged (indices are contiguous in both orders); give the marquee
  driver's scroller `axis: () => flow.axis` so it auto-scrolls the right way.
- `useVirtualList` still works alone (now with `axis: 'x'`); `columns` options still mean a rows flow.
- To let people choose, declare `arranges` on a layout in `entry.ts` (next to `sizes`):
  `arranges: [{ id: 'rows', label: 'Arrange in rows' }, { id: 'columns', label: 'Arrange in columns' }]`.
  The Layout menu offers them after the sizes; the choice arrives in `props.config.view.arrange` and is kept
  per folder for an explorer (Items does this for Icons and Media).

## Arranging a grid

Items on a grid of cells that people move and resize (GEM Shell, 2026-12-16). `useGridArrange` is Edit Layout's own
gesture: the item follows the pointer, a dashed outline shows where it lands, the others wait until it rests over a
spot, lean, then slide out of the way. Esc cancels; the user's motion setting is followed.

```vue
<div ref="el" class="my-grid" :style="{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gridAutoRows: rowH + 'px', gap: '8px' }">
    <section v-for="t in tiles" :key="t.id" v-bind="grid.item(t.id)" @pointerdown="grid.move($event, t.id)">
        …<span class="corner" @pointerdown.stop="grid.resize($event, t.id)" />
    </section>
</div>
```
```ts
import { useGridArrange } from 'gexplorer/widgets'

const grid = useGridArrange({
    el,                                              // display: grid, the items its children
    items: () => tiles.value,                        // { id, rect: { col, row, colSpan, rowSpan } }
    columns: () => 12,
    cell: () => ({ height: rowH.value, gap: 8 }),
    onCommit: rects => { tiles.value = tiles.value.map(t => ({ ...t, rect: rects.get(t.id)! })); save() },
})
```

- **`place`**, how the others make room:
  - `'closest'` (default): as in hubs, the closest free spot along the drag;
  - `'swap'`: the two trade places (closest when the sizes don't fit);
  - `'stay'`: nobody moves, an item only goes where there's room;
  - **your own rule**, `q => Map | null`: it gets every item's place, the one arranged and where it would go, and
    answers with those that move (`null`: not there). GEM Shell still does the gesture and the motion.
- `limits(id)`: the smallest and largest size, in cells. `rows()`: the rows that show, filled before the grid scrolls.
  `enabled()`: only while arranging.
- **`onCommit`** comes once, at the drop, with every item's place: update your items in it, not later.
- **Pages**, when your element shows one page of rows at a time: `pages: { rows: () => n, current: () => i }`. Those
  making room stay on their page while there's room; pushing one to another page is slow (1.1 s, `waitMs`), with
  `grid.leaving` saying which and where to, for a progress bar. A drop before that puts everything back.
- **Your own spots**: `over(e, id)` returns anything but `null` where a drop means something to you (pile onto another
  item, a page's dot): nobody makes room there, `grid.target` holds your answer, and the drop calls
  `onDrop(target, id, e)`. Turning your page during a drag is fine: the item goes on over the new one.
- **Items you place yourself** (`left` / `top`, no `display: grid`): give the cell's `width`, `left`, `top` and draw
  each item at `grid.rect(id)`. No transition on them while `grid.active.value`: GEM Shell moves them.
- `grid.move(e, id, { colSpan, rowSpan, col, row })` takes an item that isn't on the grid. `grid.resize(…, size)` lets
  you work out the size (an item keeping its shape).
- Keep `cell` still during a drag: work a fitted row height out from your saved items, not from `grid.rowCount`.
- **The look** is GEM Shell's; change it with plain CSS on `.gem-grid-held`, `.gem-grid-about` and
  `.gem-grid-landing`.
- A press that moves less than 4 px stays a click.
- All by hand: `gridDrag`, `gridResize` and `gridFirstFree` are the maths alone.

## A layout per size (GEM Shell 2026-12-22)

Your grid gets as many columns as your width allows, and one layout can't be right at 4 columns and at 12: stretched,
a wide place shows the same few items, only larger. Keep a layout per **band** of columns instead, each arranged on its
own:

| Band | Columns |
|---|---|
| `narrow` | up to 4 |
| `medium` | 5 to 8 |
| `wide` | 9 and more |

```ts
import { gridBandLayout, gridBandSave, type GridBandLayouts } from 'gexplorer/widgets'

// a page holds { layouts: GridBandLayouts<Tile> }; ship your own default per band
const shown = computed(() => gridBandLayout(page.value.layouts, columns.value))   // { band, from, own, items }
// show shown.items, fitted to the columns (a band never arranged shows the nearest band's)
// arranging: save to the band shown
onCommit: items => { page.value.layouts = gridBandSave(page.value.layouts, shown.value.band, items) }
```

`gridBandOf(columns)` names a band; `GRID_BANDS` lists them narrowest first. A band with no layout of its own shows the
nearest band's (on a tie, the wider one): fit it, shrinking or stretching, as GEM Monitor does. Pure helpers: no DOM.
GEM Monitor 1.9.0 is the example (`widgets/gem-monitor/TilesView.vue`).

## A slider

`<gem-slider>` (GEM Shell, 2026-12-02) is GEM Shell's slider: a value between `min` and `max`, dragged, clicked or moved
with the keyboard. It needs no import.

```vue
<gem-slider v-model="volume" :min="0" :max="1" :step="0.01" vertical aria-label="Volume" :value-text="`${Math.round(volume * 100)} %`" />
```

- `v-model` (a number): updated while it moves; `@change` when a move ends (a release, a key). `min` (0), `max` (1),
  `step` (none: a hundredth of the range for keys, any value for a drag), `vertical` (the bottom is `min`), `disabled`.
- Accessible: a `role="slider"` with its value (`value-text`: in words), arrows a step, Page Up / Page Down a tenth,
  Home / End the ends. Give it an `aria-label`.
- **Its look is a skin's**, as GEM Shell's other controls: using it adds four slots to your skin, `gem-slider` (the
  whole: its focus ring, disabled), `gem-slider-track`, `gem-slider-fill` (from `min` to the value) and
  `gem-slider-knob`. The three parts are hovered and pressed with the slider (Pressed: while dragging):
  ```css
  gem-slider-knob { background-color: theme(accent); border-radius: 3px; }
  gem-slider-knob:active { scale: 105%; }
  ```
  Its size: a 14 px knob and a 4 px line at 100 %; your CSS sets its width (or height, vertical).

## A colour

`<gem-color-picker>` (GEM Shell, 2026-12-17) is a swatch that opens GEM Shell's colour picker, the one Appearance uses. Use
it instead of `<input type="color">`. It needs no import.

```vue
<gem-color-picker v-model="ink" label="Ink" :colors="[{ color: '#e53935', label: 'Red' }, '#1e88e5']"
                  :against="[{ color: 'var(--my-paper)', label: 'Paper' }]" @change="save" />
```

- `v-model`: the colour to show now, `#rrggbb` (`#rrggbbaa` with `alpha`). It changes once the pointer stops or lets go,
  never at each move, and goes back to what it was on Cancel. `''` shows as no colour.
- `@change`: once, when the user keeps a colour. Save, or add an undo step, there.
- `label`: what the colour is for. It is the picker's title and the swatch's tooltip (`tip` for another one; don't put
  `v-gem-tooltip` on it).
- `colors`: your own colours, shown first. The theme's and the last ones used always show.
- `against`: what the colour is read on or with, as any CSS colour. The picker says how readable the pair is, by the
  user's own setting (Settings ▸ Comfort).
- `apply`: none (the user ticks Preview, or not), `'settled'` (always given while picking) or `'accept'` (only on Use).
- `alpha`, `disabled`.
- **The swatch is a skin's**: `gem-color { border-radius: 50%; }`, or your own slot with `data-gem-skin="<name>"` on the tag.
  The colour fills the inside, so a skin can frame it but not hide it. It is 24 px at 100 %; your class sizes it.
- For a colour in your settings page, use a `color` setting: it has the same picker.

## Tabs

GEM Shell's tab strip (GEM Shell 2026-11-16), the one its main tabs, a stack's header, the sidebar's tabs and its
own pages use, is yours too: `<gem-tab-strip>` draws it, `useTabStrip` (from `gexplorer/widgets`) is its behaviour
alone, to draw your own tabs.

```vue
<gem-tab-strip :items="tabs" :active-id="current" @activate="(id: string) => current = id" />
```

```ts
import type { TabItem } from 'gexplorer/widgets'
const tabs = computed<TabItem[]>(() => sessions.value.map(s => ({ id: s.id, title: s.name, badge: s.busy ? 'busy' : null })))
```

- **Looks:** `variant="section"` (default: a panel's sections, the current tab raised and joined to what's under it),
  `"document"` (documents you open and close, as GEM Shell's main tabs), `"header"` (thin, a header bar's).
- **Close:** `closable` gives each tab a ✕ (on hover) and middle-click: `@close(id)`. An item's `closable: false`
  keeps it (a pinned tab). After a close with the pointer, the other tabs keep their widths so the next ✕ is under
  the cursor; they fit again once the pointer has been out of the strip a moment.
- **Reorder:** `reorderable`: dragged (a press under 6 px stays a click): `@reorder(ids)`; pinned tabs stay first.
  `drag-disabled` leaves them where they are for now.
- **Too many:** `overflow="scroll"`: the tabs shrink, then scroll sideways (the wheel, the edges), the current one
  kept in view. Or `overflow="wrap"` with `:max-rows="2"`: rows of tabs, the ones that don't fit listed under ▾ N
  (picking one activates it); `@overflow(ids)` tells you which, to bring the current one forward yourself.
- **Your colours:** the `header` look takes `--tab-header-fg`, `-hover-fg`, `-hover-bg`, `-active-fg`, `-active-bg`
  (the current tab: what's under the bar), `-active-border`, and `--tab-header-h` (a fixed tab height). Set them on
  the strip (its class); don't style its inner classes.
- **Keys:** ← / → / Home / End move between the tabs (one Tab stop: the current tab); `activation="auto"` switches as
  the focus moves (a few sections), `"manual"` (default) on Enter / Space. The strip takes no other key.
- **Marks:** an item's `badge` (`'dot' | 'busy' | 'unread' | 'dirty'`), `note` (a short pill: "here"), `icon`, `tip`
  (the tooltip's detail), `disabled` with `disabledReason` (its tooltip: never offer something and then refuse it).
- **Menus:** `@menu(id, event)` (a tab's right-click) and `@strip-menu(event)` (the empty space): open yours with
  `sdk.ui().contextMenu`.
- **Slots:** `#icon`, `#title`, `#badge` ({ tab, active }) replace a tab's parts; `#end` follows the tabs (your +).
- Titles are text, never HTML. Dragging moves tabs within your strip only.

## Menus that hit several things

A right-click can be about several things at once (GEM Shell, 2026-12-10): a pin lying on a route, a linked picture.
Declare the contexts that may show together with `combines: true`, and a "nothing else" one with `alone: true`:

```ts
// entry.ts
menuContexts: [
    { id: 'map.pin',   label: 'A pin',   combines: true },
    { id: 'map.route', label: 'A route', combines: true },
    { id: 'map.area',  label: 'The map', alone: true },
],
```

Then open the menu with the list of what was hit: `sdk.ui().contextMenu(e, { context: ['map.pin', 'map.route'] })`.
Each context's list shows (with the user's layout for it), in the declared order whatever order you pass, separated;
an item in two lists shows once, in the first. 2 to 4 contexts, all yours and combinable, else the menu is refused (a
console error). Contexts without these fields work as before. The user's Settings ▸ Context Menu groups them ("Can show
together") and previews any combination.

## Drawing on pictures (the ink kit)

GEM Shell's picture editor and the Corkboard draw with the same kit (GEM Shell, 2026-11-05), from `gexplorer/widgets`:
`beginInk`, `drawInk`, `undoInk`, `flattenInk`, `inkPathD` and their types.

- **Your surface:** an `<svg>` over the picture with a `viewBox`. Strokes are kept in its units: give it a fixed width
  (`viewBox="0 0 1000 <h>"`) and the ink scales with the picture; or the picture's own pixels.
- **Your look:** `{ color: key => css, highlighter?: key => boolean }`. Keys are yours (`'k'`, `'hl'`...) or plain CSS
  colours; a CSS variable is fine on screen, `flattenInk` resolves it.
- **A gesture:** on `pointerdown`, `beginInk(e, svg, strokes, { mode, color, look, done })`. Modes: `draw` (freehand:
  smoothed for a mouse, pressure for a pen), `arrow`, `rect`, `ellipse` (dragged; Shift: square / circle / 45°),
  `text` (a click; `askText` shows your box and returns the words), `erase` (whole strokes; also the right button and
  a pen's eraser end). `done(u)`: save, and keep `u` for `undoInk(u)`. `gesture` tells whether a right-press erased
  (then it isn't a click for your context menu). The kit listens on `window` only while a stroke is under way.
- **Showing saved ink:** `drawInk(svg, strokes, look)`.
- **Into the pixels:** `flattenInk(img, strokes, look, { units, crop? })` → a PNG `Blob` (the picture's size, or the crop).
- Strokes are plain data: freehand `{ c, w, pts, p? }`, shapes `{ k, c, w, a, b }`, text `{ k: 'text', c, size, x, y, text }`.

## A picture editor (`role: 'picture-editor'`)

GEM Shell's picture editor is a widget (GEM Shell 2026-11-05; the official one: `widgets/picture-editor`). A widget
declaring `role: 'picture-editor'` in its `entry.ts` can be it: "Edit picture" (the file menu, on a PNG, JPEG, BMP or
WebP) hands it **one picture** and opens it in **a window of its own**. It never shows in the sidebar or the toolbar.

**In a hub's grid too** (GEM Shell 2026-12-07): declare `contexts: { window: {}, grid: { … } }` and GEM Shell offers it
for a hub. There it opens its own pictures: `ui.openFiles({ access: 'write' })`, a picture dropped on it (`drop.zones`,
`resolveDropRefs`), or **Edit picture ▸ On the <hub>**: when a copy is on screen, Edit picture asks where (the copy,
or a window of its own), and the copy hears the file with `sdk.onHandOff(fn)` (the window's `opened`, the same
grant). Keep its picture and edits in `sdk.instanceData()` (Reopen after a restart: reading the file again may ask for
its folder), its changes with `ui.setDraft` (GEM Shell's close question).

- **The window context.** `props.placement.context` is `'window'`, and `sdk.window()` is your window (null anywhere
  else): `opened` (`{ kind: 'file', path, name, needsElevation }`), `restored`, `setTitle`, `setDraft`, `keep`, `close`.
  GEM Shell draws the frame (your name, then your title; Fold, Maximize, Close); you draw inside it.
- **The picture handed to you** is yours to read and write, **that file only** (not its folder, not a file beside it),
  while GEM Shell runs. Read it with `sdk.fsReadBytes(opened.path, { type: 'image/png' })` and show
  `URL.createObjectURL(blob)` (GEM Shell's pages show `blob:` pictures, not the loopback stream's; a `blob:` picture
  keeps your canvas readable). Write it back with `sdk.fsWriteBytes(path, blob, { overwrite:
  true })`. A copy goes through `ui().saveFile` (the user's pick is the grant for the new file).
- **Your changes:** `setDraft({ dirty, save, discard })`. Closing with changes asks the user Save / Discard / Stay;
  Ctrl+S saves (GEM Shell's key: don't declare it); GEM Shell's close question counts them. `save` throws to keep them.
- **After a restart:** `keep(data)` (plain JSON, 2 MB) while changes aren't saved. GEM Shell offers "Unsaved edit of
  <title> — Resume / Discard" at the next start; Resume opens your window again with `restored`. `keep(null)` when
  nothing is left to keep. While something is kept, closing GEM Shell offers **Keep for later** beside Save and
  Discard: your changes stay as they are for the next start.
- **The clipboard:** `sdk.clipboardSetImage(pngBlob)` (Clipboard cap), right after the user's click or key in your
  widget only. `clipboardSetImage(png, { text })`: the picture and its text as one entry; `clipboardSetText(text)`.
- **Screenshots:** with "Edit" on GEM Shell's screenshot card, `opened.kind` is `'screenshot'`: GEM Shell's private
  copy of the clipboard's picture, deleted when your window closes. There is no original to save over: offer Save as
  (`ui().saveFile`, `startIn: opened.saveIn`, `suggestedName: opened.name`).

## Text in a picture

`sdk.text()` (GEM Shell 2026-11-05) reads the text in your own pixels, on this computer (Windows' own recognition;
nothing leaves the computer). No capability to declare.

```ts
const r = await sdk.text!().recognize(pngBlob)   // { language, text, lines: [{ text, words: [{ text, x, y, width, height }] }] }
```

- **The language:** `{ language: 'fr-FR' }`, one of `languages()`; none: the user's choice (Settings ▸ Pictures,
  `preferred()`), else their Windows languages. A language not in Windows: `E_NO_LANGUAGE` (the user adds it in
  Settings ▸ Time & language ▸ Language).
- **Errors** (`e.code`): `E_UNAVAILABLE`, `E_NO_LANGUAGE`, `E_BAD_PICTURE`, `E_TOO_LARGE` (32 MB), `E_TIMEOUT`,
  `E_FAILED`. One recognition at a time for all of GEM Shell: the next waits its turn.
- **Zones over a picture:** the ink kit's `beginInkZone` (drag a rectangle; a right-press on one removes it),
  `drawInkZones` (outlines numbered in reading order, never in the pixels) and `readInkText(img, strokes, look,
  { units, zones, read: png => sdk.text!().recognize(png) })`: the text zone by zone, joined by blank lines (no zone:
  the whole picture). Text recognition is a part of the kit you turn on by giving it that reader.
- **Copying it:** `sdk.clipboardSetText(text)` (Clipboard cap, on the user's click or key).

## The user's city

Declare `{ cap: 'Geolocation', reason: '…' }` (GEM Shell, 2026-10-30) and call `sdk.geolocate()` from a click or a
key press in your widget:

```ts
try {
  const city = await sdk.geolocate!()   // { name, region?, country?, countryCode, latitude, longitude }
} catch (e: any) {
  if (e.code === 'os-off') { /* the shell already offered the system's location settings */ }
}
```

- You get a **city** and **the city's coordinates**, never the computer's position (GEM Shell finds the nearest
  town offline; GeoNames data, CC BY 4.0).
- Only right after the user's own click or key press in your widget (`no-gesture` otherwise, in the security log):
  don't call it on mount or on a timer. Keep the city you got, and offer "Detect again".
- The user is asked first (the shell's consent dialog); errors carry a `code`: `no-gesture`, `declined`, `os-off`,
  `unavailable`, `timeout`, `error`.

## Signing in to a site (`signIns`, GEM Shell 2026-12-07)

"Sign in with Lichess": the user signs in **on the site, in their own browser**, and GEM Shell keeps the key the site
gives. Your widget never sees it: you name it in your requests, as any secret.

```ts
// entry.ts (and `Network`)
signIns: {
  lichess: {
    label: 'Lichess',
    authorize: 'https://lichess.org/oauth',
    token: 'https://lichess.org/api/token',
    revoke: { url: 'https://lichess.org/api/token', method: 'DELETE' },
    clientId: 'gem-bugle',                      // public: no client secret
    scopes: ['board:play'],
    scopeLabels: { 'board:play': 'play your games' },
    hosts: ['lichess.org'],
  },
},
```

```ts
const r = await sdk.signIn!('lichess')          // after a click in your widget
if (!r.ok && r.reason !== 'declined') show(r.error)
const me = await sdk.networkFetch!('https://lichess.org/api/account', { headers: { Authorization: { secret: 'lichess', format: 'Bearer {}' } } })
await sdk.secrets!().delete('lichess')          // sign out (revoked at the site when declared)
```

- **How:** OAuth 2.0's authorization code flow with PKCE, as desktop apps do it (RFC 8252). GEM Shell's box asks
  first ("… would like to sign in to Lichess, to play your games"), then the system browser opens at the site; the site
  sends the browser back to GEM Shell, which trades the code for the token. 5 minutes, one at a time.
- **Declared, never made up at run time:** the addresses are https on your `hosts`; the token goes to those hosts only.
- **One sign-in for every copy of your widget**, like secrets. The user sees it in Settings ▸ Privacy, and can sign
  out there.
- **Refresh tokens:** when the site gives them, GEM Shell refreshes the token before it expires. Otherwise a request
  after the expiry is refused (`E_SECRET_TOKEN`): offer to sign in again. A 401 from the site: the user revoked it.
- `sdk.secrets().status(name)`: `{ set, kind: 'oauth', scopes, expiresAt? }`.

## The installed programs (`Apps`)

Declare `Apps` (GEM Shell, 2026-11-01) to read the list of programs installed on this computer, and to start a
Microsoft Store app (an Xbox game):

```ts
capabilities: [{ cap: 'Apps', reason: 'Finds the games installed by Rockstar, the EA app, Ubisoft and Battle.net, and starts Xbox games.' }]
```

```ts
const r = await sdk.installedApps!().list()                 // the user is asked once
if (r.ok) for (const app of r.apps) console.log(app.name, app.publisher, app.installLocation, app.displayIcon)
await sdk.installedApps!().launch('Microsoft.4297127D64EC6_8wekyb3d8bbwe!Minecraft')   // from a click
```

- **The list** is what Windows' "Installed apps" page shows for desktop programs (the uninstall entries), with
  system components and updates left out. GEM Shell keeps it for 2 minutes; `{ refresh: true }` reads it again.
- **It gives no file access.** To read a program's folder, ask for Read as for any other folder.
- **Store apps aren't listed yet.** Find the ones you know (an Xbox game's `MicrosoftGame.config` names its package
  and its app), compute the package family name, and call `launch('<family name>!<app id>')`.
- **`launch`:** only right after the user's own click or key press in your widget. The user is asked once per app,
  with the name Windows shows for it. You get `not-installed` when Windows doesn't know that app.
- **Results:** `{ ok: true, … }` or `{ ok: false, reason: 'no-gesture' | 'declined' | 'not-installed' | 'bad-argument' |
  'unsupported' | 'failed' }`. Linux is `unsupported` for now.

## A navigable widget (`role: 'navigable'`)

GEM Shell 2026-11-06. A widget with a folder of its own that isn't a file explorer (a console's working folder)
declares `role: 'navigable'`. Placed in a hub's grid, it is a **pane**:
- a click focuses it, with the focus ring;
- the path bar shows its folder and moves it, and so do the pane's Back / Forward / Up, Favorites, Quick Links, and
  any widget opening a folder "in the focused pane". Their keys too, except inside a `captureKeys` element (a
  console's keys are its own there: "A console").

In the sidebar or the toolbar it is an ordinary widget (no pane, no focus): offer your own path field there
(`<gem-path-input>`, "A path field").

It is never an explorer: not a default explorer, not in folder tabs, the file dialog, "Swap for" or the file menus.
It is never `instance: 'global'` either: each placement is its own (its pane is its identity).

```ts
// entry.ts
role: 'navigable',
```

```ts
// Widget.vue
defineExpose({
    // The user moved the pane (and once on mount, with its current place)
    applyExternalCwd(locator: string) {
        if (locator === cwd.value || !isRealFolder(locator)) return reportWhereIAm()
        void goTo(locator)   // a console: session.cd(locator); `busy`: stay, and reportWhereIAm()
    },
    getNavState: () => ({ cwd: cwd.value }),
} satisfies WidgetNavigableExpose)

// You moved by yourself (the user typed `cd`): the pane, the path bar and its history follow
function reportWhereIAm() { if (cwd.value) void sdk.navigate?.(cwd.value, { replace: true }) }
function onFolderChanged(folder: string) { cwd.value = folder; void sdk.navigate?.(folder) }
```

- **Your own pane, without a click:** in a hub's grid, `sdk.navigate(folder)` moves your own pane (the same exception
  the explorer has). Anything else (a page, a new tab, several folders) needs the user's click, and in the sidebar or
  the toolbar every navigate does: there it goes to the focused pane, as any widget's.
- **It stays in your pane:** your saved view can't send your navigation to the whole tab (`navigateMode` is ignored).
- **Guard the loop:** your own `sdk.navigate` comes back to `applyExternalCwd` with the same folder: do nothing then.

## The computer's resources (`Performance`, `Processes`)

GEM Shell 2026-11-06 (`MONITOR-SHELL-ADDITIONS.md`). Read-only numbers, asked the first time (no click needed):

```ts
capabilities: [
  { cap: 'Performance', reason: 'Shows how busy your processor, memory, disks and network are.', together: true },
  { cap: 'Processes', reason: 'Shows which programs use them.', together: true },   // only if you list processes
]
```

```ts
const mon = sdk.monitor?.()
const r = await mon?.watch({ sets: ['cpu', 'memory'], intervalMs: 1000 }, s => {
  cpu.value = s.cpu?.total ?? 0          // 0–100; s.cpu.cores: one per logical processor
  used.value = s.memory ? s.memory.total - s.memory.available : 0
})
if (r?.ok) onBeforeUnmount(() => r.watch.stop())
```

- **Sets:** `cpu` (total, kernel, per core), `memory` (in use, committed, cache, pools, counts), `disks` (per physical
  disk: read / write bytes per second, active %, queue), `network` (per adapter: bytes per second, link speed), `gpu`
  (per GPU: load per engine kind, the busiest as `total`, dedicated / shared memory), `self` (GEM Shell's own use: its
  process and the ones it started, its web view's), `processes` (the busiest 1 024, with Processes).
- **Following a process:** `pid` (with Processes): it and the ones it started, summed, with each part (`follow`);
  `{ pid, gone: true }` once it ended.
- **No waste:** the backend reads only what some watch shows, once for every widget, at the fastest interval asked
  (500 ms at the fastest). Stop or narrow your watch (`change`) when you show less (folded, hidden).
- **Ends:** `stop()`, your widget removed, or a permission taken back (`onEnded`). 8 watches per copy.
- **Never:** a command line, a window title, a file, a user; nothing can be changed or stopped.
- **Temperatures (2026-12-20):** the `temps` set (what the system reports without administrator rights: kind `cpu` or
  a thermal `zone`) and each GPU's `sensors` (its driver's: NVIDIA today). Frame rates: not there. Linux answers
  `available: false` for now.

## Notifications (`Notifications`)

GEM Shell 2026-12-20. The computer's own notifications (Windows' toasts; the desktop's on Linux with the port), in its
look, with your widget's name on them. Asked the first time (no click needed):

```ts
capabilities: [{ cap: 'Notifications', reason: 'Reminds you of your appointments.' }],
```

```ts
const n = sdk.notify?.()
await n?.show({
  id: 'dentist-2026-12-21',                    // the same id again replaces it
  title: 'Dentist at 14:00',
  body: 'In 15 minutes',
  buttons: [{ id: 'directions', label: 'Directions' }],
  snooze: true,                                 // "Snooze 5 min": GEM Shell shows it again itself
  reminder: true,                               // stays on screen until answered
})
// Later, shown even while GEM Shell is closed (the system starts it for a moment):
await n?.show({ id: 'dentist-2026-12-21', title: 'Dentist at 14:00', at: new Date('2026-12-21T13:45'), sound: 'alarm' })
await n?.cancel('dentist-2026-12-21')          // or cancelAll()
const stop = n?.onAction(a => {                 // a click ('open') or your button's id
  if (a.action === 'directions') showDirections(a.id)
})
onBeforeUnmount(() => stop?.())
```

- **Clicks and buttons** bring GEM Shell forward and come to the copy that showed it (else another copy of yours, else
  the next one to mount). Snooze and the OS's own Dismiss need nothing of yours.
- **Sound:** `'alarm'` stays on screen and rings until answered (Windows' alarm sound; on Linux it rings once, where
  the desktop plays sounds). `'none'` is silent. Keep alarms for what mustn't be missed, and let the user choose.
- **Data only:** a title, a body, up to 3 buttons. No HTML, no pictures yet.
- **Later (`at`):** kept by GEM Shell and shown at its time, running or closed. If the computer was off or asleep then:
  shown when it's back, with "Missed at 13:45" (`late: 'skip'`: dropped once more than an hour late). It never wakes the
  computer. A click on it after a close starts GEM Shell, and your widget gets the action once it mounts.
- **Limits:** 64 per widget (waiting or shown), a year ahead at most; a shown one lives 7 days, or until it's answered.
  Taking the permission back drops yours.

## A console (`Terminal`)

Declare `Terminal` (GEM Shell, 2026-11-06) to run console sessions: Command Prompt, PowerShell, Git Bash, WSL. It's the
strongest permission there is (a console runs any command as the user): the question says so and asks once more
before Allow.

```ts
capabilities: [{ cap: 'Terminal', reason: 'Runs the consoles you open in it.' }],
keyboard: { claims: ['Ctrl+C', 'Ctrl+V', 'Esc'] },   // the keys a console can't do without (below)
```

```ts
const t = sdk.terminal!()
const s = await t.shells()          // { ok, available, shells: [{ id, label }] }: asks nothing (declined before the first grant)
const r = await t.open({ shell: 'pwsh', cwd: folder, cols: 80, rows: 24 })   // from a click: the user is asked once
if (r.ok) {
    r.session.onData(d => term.write(d))          // xterm.js, say
    term.onData(d => r.session.write(d))
    const release = t.captureKeys(termElement)    // the console's keys
}
await r.session.cd('D:\Projects')                // the ONLY way to move it (the path bar, a favorite, a menu item)
```

- **Moving to a folder:** `session.cd(path)`. GEM Shell quotes the folder for that shell and types the line only while
  the session waits at its prompt (`busy` otherwise: try again after the next prompt). Never `write()` a path: a folder
  named `x$(…)` would run code.
- **Where the shell is:** the output carries `OSC 133;A` (the prompt starts) and `OSC 9;9;"<folder>"`, and they are
  genuine: GEM Shell drops every other folder or prompt mark a program could print, and OSC 52 (clipboard). With
  xterm.js: `term.parser.registerOscHandler(9, …)` and `(133, …)`.
- **Keys:** inside the `captureKeys` element, while the user put the focus there and a session is live, every key
  reaches you (Ctrl / Alt combos, Esc) and no command runs, except the actions GEM Shell keeps on the user's keys:
  leave the pane, focus the next / previous pane, the cheat sheet. `keyboard.claims` takes such a key for you (the
  user is told once); claims that would leave no key to leave or move the focus are cut.
- **Copy:** `sdk.clipboardSetText` on a gesture. **Paste:** the browser's paste event reaches the focused console.
  **Links** in the output: `sdk.openUrl` on the user's click only.
- **Hidden:** sessions keep running. `sessions()` lists this copy's live ones after a remount; `session.replay()`
  gives the last 256 K characters to draw again. While one runs something, the tray shows a card with Stop.
- **Ends:** `kill()`, the widget removed, the permission taken back (at once), GEM Shell closing (everything the
  console started goes too). 16 consoles per copy, 32 in all. Linux: `unavailable` for now.
- **Where it starts (2026-11-06):** `open({ shell, cols, rows })` without `cwd` (or `''`) starts in the user's home folder.
- **A console in a popover (2026-11-06):** `ui.openPopover({ anchor, component, console: true })` (Terminal only,
  top-level, beside its anchor). A click in it counts as a click in your box however long it stays open (a plain
  popover's counts only for a minute after one), so the console keeps its keys; Escape with the focus in it is yours.
  It still closes on a click outside, Escape elsewhere, its anchor again and `close()`. GEM Console's toolbar uses it.
- **Example:** `widgets/console` (GEM Console).

## An app's links (steam://, uplay://…)

Declare `AppLinks` with the links your widget opens (GEM Shell, 2026-11-01), then call `sdk.appLinks().open()` from a
click or a key press:

```ts
capabilities: [
  { cap: 'AppLinks', reason: 'Starts your games through the store apps that own them.',
    links: [
      { scheme: 'steam', templates: ['steam://rungameid/{id}', 'steam://store/{id}'], label: 'Steam' },
      { scheme: 'com.epicgames.launcher', templates: ['com.epicgames.launcher://apps/{id}?action=launch&silent=true'], label: 'Epic Games' },
    ] },
]
```

```ts
const r = await sdk.appLinks!().open('steam://rungameid/620')
if (!r.ok && r.reason === 'not-registered') { /* Steam isn't installed */ }
const hasEpic = await sdk.appLinks!().available('com.epicgames.launcher')   // no prompt, nothing opened
```

- **Only the templates you declare** (GEM Shell 2026-11-03). A link must match one of its scheme's `templates` whole
  (`not-declared` otherwise): literal text, and `{id}` for one id (1 to 128 of `A-Z a-z 0-9 . _ : -` or `%3A`, an
  encoded `:`; no other `%`, no `/ ? & # = +`). Nothing can be added after the id: `steam://rungameid/620//-novid` (launch arguments) doesn't match
  `steam://rungameid/{id}`. At most 8 per scheme. GEM Shell's backend checks it too, against the templates the user
  approved. The old `prefixes` still load, each read as `<prefix>{id}`, with a console warning.
- **Asked once per scheme and set of templates.** The first link of a scheme opens GEM Shell's consent dialog, naming
  the app and listing the kinds of links ("Let Game Shop open Steam links: steam://rungameid/…, steam://store/…?").
  A new version declaring other templates asks again. The user sees and removes it in Settings ▸ Security ▸
  Permissions.
- **Only right after the user's own click or key press in your widget** (`no-gesture` otherwise, in the security log).
- **Never these:** `http(s)` (`openUrl`, which asks every time), `file`, `javascript`, `data`, `shell`, `search-ms`,
  the `ms-…` handlers (`ms-msdt`, `ms-settings`, Office…), GEM Shell's own. A declaration naming one is left out.
- **The app must be installed:** `not-registered` when no app opens the scheme (Windows' registered URL
  protocols). On Linux every link is `not-registered` for now.
- Results: `{ ok: true }` or `{ ok: false, reason: 'no-gesture' | 'not-declared' | 'declined' | 'not-registered' |
  'bad-argument' | 'failed', error? }`.

## A web page in your widget (`Web`)

Show a site's pages as the site serves them, in a frame of your widget (GEM Shell 2026-11-12): articles, a
dashboard, a sign-in. The page runs in its own browser view, kept by GEM Shell over an element of yours; it can't
reach GEM Shell, your widget's code or the user's files, and your widget can't read it.

```ts
capabilities: [
  { cap: 'Web', reason: 'Shows the articles of the news sites you pick, as they publish them.',
    domains: ['lemonde.fr', 'lesechos.fr'],   // what you show (each with its subdomains)
    userAdded: true,                           // and sites the user adds (addDomain)
    together: true },                          // optional: the declared domains asked in one question
]
```

```ts
const web = sdk.web!()
const s = await web.surface(frameEl, { url: 'https://www.lemonde.fr/' })   // frameEl: an element you size
if ('ok' in s) { /* not shown: s.reason, s.error */ }
else {
  const off = s.onNavigate(url => { address.value = url })   // your surface's own address, after every page change
  await s.load('https://www.lemonde.fr/international/')       // one of your domains only
  s.back(); s.forward(); s.reload()
  // later: off(); s.dispose()   (GEM Shell disposes it with your widget too)
}
// A site the user picked (userAdded), from their click or key press:
const r = await web.addDomain('lefigaro.fr')   // { ok, domain } | { ok: false, reason }
// The site a page belongs to (GEM Shell 2026-12-06), as GEM Shell asks about it:
web.siteOf?.('https://news.bbc.co.uk/sport')   // 'bbc.co.uk' (null: an IP, a local name, a public suffix alone)
```

- **One consent per domain**, its subdomains included ("Let Bugle show pages from lemonde.fr?"). Declared domains are
  asked the first time a surface needs them (`together: true`: all at once, with your other grouped permissions). A
  domain the user adds is asked by `addDomain`, only right after their own click or key press in your widget
  (`no-gesture` otherwise, in the security log). The user sees and removes them in Settings ▸ Security ▸ Permissions.
- **Never these domains:** IP addresses, `localhost`, local-network names (`.local`, `.lan`, `.home.arpa`, a single
  name…) and public suffixes alone (`co.uk`, `github.io`…: GEM Shell carries the Public Suffix List). Nothing on the
  user's computer or local network loads in a surface, even from an allowed page. Write domains without scheme, port or path (`lemonde.fr`, not
  `https://lemonde.fr/`); `www.` isn't needed (subdomains are covered).
- **A site is its registrable domain** (GEM Shell 2026-12-06): a page the user opens on `news.bbc.co.uk` is asked as
  `bbc.co.uk`, and `addDomain('news.bbc.co.uk')` asks for `bbc.co.uk` (the answer's `domain`). `web.siteOf(url)` names
  it the same way, so ask it rather than cutting the host yourself.
- **The page stays on your domains.** When it goes elsewhere (a partner's link, a sign-in at accounts.google.com),
  GEM Shell's bar asks the user above the page: "This page went to <site>" · Continue here (☐ Remember for this
  widget) · Open in browser. Your widget can't answer it, and `load()` can't go to a site the user only continued to.
  Links opening a new window ask "Open … in your browser?". Downloads are refused (for now).
- **Its own profile:** cookies and sign-ins in your surfaces are your widget's, kept across restarts, never another
  widget's.
- **The element is yours, the page isn't.** Give `frameEl` a size (the page covers it); don't put your own content
  over it (it would freeze the page: see below). Your widget never receives the page's content, events or title.
- **GEM Shell's UI over a page:** menus, popovers, dialogs, the operations tray (and Edit Layout) can't draw over a
  native view, so while one is over your frame GEM Shell shows a picture of the page instead and the live page comes
  back after. Your own overlays (a popover over the frame) do the same. Tooltips may be drawn behind it.
- **Keys:** while the page has focus, its keys are the page's (Ctrl+F, F5, Ctrl+C…), except GEM Shell's own shortcuts
  (the key mapper's, with Ctrl or Alt), which still work.
- **Out of view** (another hub, a hidden stack member): suspended at once, closed after 10 minutes and reopened at its
  last address when it shows again: sign-ins stay, the page's state (a half-typed form) may not.
- **Ads and trackers are blocked** (GEM Shell 2026-11-22, see below).
- **The right-click menu** (GEM Shell 2026-12-10): GEM Shell's page menu, the one its browser uses, with what fits a
  widget's page: in a text field the editing items; on a link Open in a new tab, Open in a split, Open in your browser,
  Copy link address; on an image, on selected text, their items; elsewhere Copy page address and Open in your browser.
  The user arranges it in the context menu editor ("Web pages"). A page that is your own interface (a game, a map):
  `surface(el, { url, pageMenu: false })`, no menu.
- **The user's own items there** (GEM Shell 2026-12-10) can use the page's values: `{url}` (the page), `{link}`,
  `{image}` (http(s) addresses only, re-written by GEM Shell), and `{title}`, `{selection}`, `{linkText}` (text from
  the page: anything a site wrote: no line breaks, 2,000 characters at most, quoted for each shell). An "Open" step
  using them opens web addresses only; an item whose value isn't in that right-click isn't shown. Ready-made ones in
  the item picker:

  | Item | Where | Step |
  |---|---|---|
  | Search YouTube | Selected text | Open `https://www.youtube.com/results?search_query={selection}` |
  | Search Wikipedia | Selected text | Open `https://en.wikipedia.org/w/index.php?search={selection}` |
  | Archive this page | The page | Open `https://web.archive.org/save/{url}` |
  | Archived copies of this link | A link | Open `https://web.archive.org/web/*/{link}` |
  | Download with yt-dlp | A link (the page: `{url}`) | PowerShell, in Downloads: `yt-dlp {link}` |
- **Windows for now** (Linux with the port: WebKitGTK). `surface()` returns `{ ok: false }` where it isn't available.
- Results: a surface, or `{ ok: false, reason: 'not-allowed' | 'no-gesture' | 'declined' | 'bad-argument' | 'failed',
  error? }`. `widgets/web-test/` is a small example.

### Ad blocking in your surfaces (GEM Shell 2026-11-22)

GEM Shell blocks ads and trackers in every surface (Brave's engine, EasyList and uBlock Origin's lists). The user
turns it off for everything or for a site in Settings ▸ Ad blocking, and for one copy of your widget from GEM Shell's
menu, which you open. Your widget can't turn it off itself, and reads nothing of the page: only the counts.

```ts
// A shield in your toolbar (outside the frame: nothing of yours over the page)
const shield = ref({ page: s.blocked ?? 0, on: s.blocking ?? false })
const off = s.onBlocked?.(b => { shield.value = { page: b.page, on: b.blocking } })
// Its click: GEM Shell's menu (this widget ☑, this site for every widget ☑, Ad blocking settings…)
async function onShieldClick(ev: MouseEvent) {
  const r = await s.showBlocking?.(ev.currentTarget as HTMLElement)   // right after the click: no-gesture otherwise
}
```

- `blocked` counts this page (from 0 at each new page); `blocking` is false when the user turned it off anywhere
  (Settings, the site, this copy) or the engine isn't there. Updates come at most every 0.4 s.
- **Per copy:** two copies of your widget have their own switch (GEM Shell keeps it by the copy's data key: a moved copy keeps it).
- **A page that breaks** (a video that won't play, a missing button): tell the user they can turn blocking off for
  your widget or the site from your shield. Don't work around the blocking in your widget.
- Older GEM Shells: these are absent (`s.blocked === undefined`); hide your shield then.

### Fullscreen and sound (GEM Shell 2026-11-22)

- **Fullscreen** is the page's own (a video's fullscreen button): GEM Shell places the page over its whole window and
  the window over its monitor. Esc, the page's button, or a GEM Shell dialog opening brings it back. Nothing to do in
  your widget.
- **Sound:** a page playing sound **keeps running when your widget is out of view** (another tab, GEM Shell
  minimized): music and videos go on. Once it stops, GEM Shell puts it to sleep as usual. `s.playing`, `s.muted`,
  `s.onAudio(cb)` and `s.mute(true | false)` let you show and switch it (a 🔊 in your toolbar).

### Desktop or mobile sites (GEM Shell 2026-11-22)

A surface asks sites for their desktop or their mobile version (like a phone would: YouTube then serves
m.youtube.com). By default (`'auto'`) GEM Shell picks by the surface's width: mobile below 560 px, desktop above
720 px, unchanged in between, and only once a resize has settled. Choose it yourself with
`web.surface(el, { url, version: 'desktop' | 'mobile' | 'auto' })` or later `s.setVersion(mode)` (a setting of yours,
say). `s.version` is the one asked now. A change loads the page again; a video playing goes on where it was. The site
decides what it serves: a site without a mobile version just shows its page.

### Page data: your sites' own data, read with your rules (`PageData`, GEM Shell 2026-11-22)

Many sites keep their page's data in a global (YouTube: `ytInitialData`). GEM Shell can read it for you, **signed in
as your widget is**, and hand you clean items (channels, videos...) instead of the page. You bring the **rules**, a
plain JSON file: which pages, where their data is, which items to collect and where each field is. GEM Shell keeps no
site's rules of its own, and its rules engine runs nothing of yours: paths, conditions, iterators and a fixed set of
transforms only (`text`, `count`, `duration`, `relativeDate`, `bestImage`... see GEM YT's `rules/youtube.json`).

```ts
import youtube from './rules/youtube.json'   // widgets/<you>/tsconfig.json: "compilerOptions": { "resolveJsonModule": true }

capabilities: [
  { cap: 'Web', reason: '…', domains: ['youtube.com', 'google.com'] },
  { cap: 'PageData', reason: 'Shows your subscriptions on racks', rules: [youtube] },
]
```

- **Each rules file is one site** (`site`), 8 at most. Its `domains` must be among your Web domains: GEM Shell reads
  only pages your surfaces may show, in your widget's own browser profile.
- **Never read:** sign-in and account pages; any key naming a password, a token, a key, a cookie or a session id (a
  rule naming one is refused; GEM Shell drops them from the page's data before it leaves the page); anything but plain
  data (no page fields, nothing typed in them).
- **What you get:** text, numbers, true / false and short lists of those.
- **Reading:**

  ```ts
  const yt = sdk.pageData!('youtube')
  const r = await yt.read('channel-videos', { channel: '@handle' })   // { ok, items: { video: [...] }, at, cached, problems }
  if (!r.ok) show(r.reason)   // 'declined', 'no-data' (signed out?), 'needs-update' (the site changed), 'busy'...
  ```

  `yt.pages()` lists your rules' pages (labels, parameters, what each collects).
- **Pictures:** your page can't load the site's images. `await yt.image(item.thumbnail, { width: 320, height: 180 })`
  gives `{ ok, url }`, a local address for `<img>` (GEM Shell's image cache, your room, kept for next time). Only
  addresses GEM Shell gave you in an item (`not-from-page` otherwise); no Network permission needed. WebP and AVIF
  pictures (YouTube's thumbnails) are converted like any image ("Image storage").
- **Cache and pace** (your user's account must look like a person browsing): a page stays fresh for its `fresh` minutes
  (in your rules, 1 to 1440; default 30), for every copy of your widget; `{ fresh: true }` reads again unless the last
  read is under a minute old. One read at a time per site, 8 s apart, 300 a day (then `busy`, or the last read).
  Copies asking at once share one read. Not in Appearance's preview (refused there).
- **The question** is worded from your rules: each page's `label` ("your
  subscriptions"), each item kind's `label` ("channels") and its field names. The grant covers what the file reads:
  its pages (addresses, parameters), its kinds of items and their field names. A new version reading other ones is
  asked again; one that only fixes **how** they're read (the site moved something) is not.
- **Trying a fix without a rebuild:** put your edited file at `<GEM Shell's local data>\adapters\rules\<site>.json`;
  GEM Shell uses it while it reads the same pages, items and fields as yours (it says so in the console otherwise).
- Rules are part of your widget's code: reviewed with it, open like it.

## A browser for GEM Navigator (`role: 'browser'`, GEM Shell 2026-12-08)

GEM Navigator is what a layout holds where it shows places (a folder tab's panes, a hub's explorers): one pane, two
halves. The **explorer** (`role: 'explorer'`) draws its folders, the **browser** (`role: 'browser'`) its web addresses.
GEM Web (`widgets/web/`) is GEM Shell's own browser; one browser is GEM Shell's (Settings ▸ Web; a second one installed
is asked about once). A browser goes in a **hub's grid** too (GEM Shell 2026-12-19), never the sidebar or the toolbar:
there it's a GEM Navigator pane starting on a page (declare `startsAt: { label: 'Start page', kind: 'page' }` so GEM
Shell asks for it), and a folder the user opens there shows in GEM Shell's explorer, the same pane. The path bar, the
tabs, Back / Forward / Up and the site button (the connection, signing out of a site) are GEM Shell's.

What a browser does:

- **Shows the pane's address** in a browsing surface: `sdk.web()` is given to a browser without declaring `Web`, and
  `surface(el, { url, browse: true })` shows any public site (never this computer or the local network) with the
  browser's own sign-ins. Its title, icon and connection reach GEM Shell's path bar and tab by themselves.
- **Exposes `applyExternalCwd(locator, { step })`** (`WidgetNavigableExpose`): `step` says how the pane got there
  (`'go'`, `'back'`, `'forward'`). For Back / Forward, step the page's own history when its neighbouring entry is that
  address (`s.back()` / `s.forward()`: its scroll, forms and state kept), else `s.load(locator)`. Its own report
  coming back (the address it is already at): nothing to do. And `getNavState()` (`{ cwd }`).
- **Says where the page went**, from `s.onHistory` (Chromium's list: entries with ids, the current index), compared
  with the last list:
  - a new entry: `sdk.navigate(url)`: a step in the pane's history;
  - the same entry with another address: `sdk.navigate(url, { replace: true })`: a redirect, the site's own,
    a desktop / mobile switch: **never a step** (a switch between versions is never history);
  - the index moved to an entry seen before: `sdk.navigate(url, { step: 'back' | 'forward' })`: the mouse's own
    buttons and a site's Back go back inside the page; GEM Shell then steps the pane's history too.
  - a new entry the **page** went to by itself (`h.byPage` with a new `h.navSeq`: a redirect by script, not a click):
    `sdk.navigate(url, { leftByItself: true })` (GEM Shell 2026-12-10). The page before sent you on by itself: GEM
    Shell's Back skips it from then on, as Chrome does, so Back gets out of a page that redirects every time (the
    history lists, right-click on ◀, still show it).
- **Shows "couldn't open"** from `s.onLoaded` (`{ ok, error, status }`; `OperationCanceled`: another page took its
  place). The page is a native window over your widget: hide the surface's element (GEM Shell suspends it) to show your
  own message in its place.

```ts
const s = await sdk.web!().surface(el, { url, browse: true, version: 'auto' })
s.onHistory?.(h => { /* compare with the last list: step, replace, or Back / Forward */ })
s.onLoaded?.(l => { if (!l.ok && l.error !== 'OperationCanceled') showFailure(l.error) })
defineExpose({ applyExternalCwd, getNavState })
```

## Your size in a hub

Give your limits in **pixels** (GEM Shell 2026-11-06): what your content needs, and what it can use.

```ts
contexts: {
  grid: {
    minSize: { width: 220, height: 160 },        // px: never placed or resized smaller
    maxSize: { width: 900 },                      // px: never larger (a side left out: no limit)
    defaultSize: { width: '50%', height: '40%' }, // its starting size: a share of the hub's grid (or px)
  },
}
```

- A hub is a grid of cells whose size follows the window and the user's rows and columns. Your pixels are turned into
  cells when the user **adds** you or **resizes** you in Edit Layout, rounded **up** (never short of your minimum).
  Saved layouts are in cells and never move by themselves: a smaller window later, or more rows, can still make your
  box smaller than your minimum. Plan a compact layout (`useGemContext().size` and `.shape`) or let content scroll
  (`<gem-scroll-area>`).
- A minimum larger than the whole hub gets the whole hub.
- `{ cols, rows }` (cells) still works but is deprecated; both given, the stricter wins.
- Your real box: `useGemContext().box` (px at 100 % text; [Writing a widget's look](#writing-a-widgets-look)), and
  `placement.size` (`width / height`, `cols / rows`).

## The wallpaper's blur (`blursWallpaper`, GEM Shell 2026-12-19)

A theme can blur a hub's wallpaper **only while a widget that asks for it has focus** (Appearance ▸ Wallpaper ▸ Blur).
Ask for it if your content reads better on a calm background, like a file list or a web page:

```ts
export default {
  // …
  blursWallpaper: true,   // while you have the focus in a hub, its wallpaper blurs (if the theme says so)
}
```

- The focus is yours once the user clicks you or tabs into you. Clicking another widget or an empty spot of the grid
  ends it.
- Left out (most widgets): your focus never blurs the wallpaper, and clicking you ends a blur another widget started.
- A theme whose blur is **Always** blurs whatever you declare.

## Your start place (`startsAt`, GEM Shell 2026-12-19)

A widget that opens a place (a folder, like a file list or a console) can have a **start place** in a hub:

```ts
export default {
  // …
  startsAt: { label: 'Start folder' },   // or startsAt: true ("Start place")
  // a browser: startsAt: { label: 'Start page', kind: 'page' }
}
```

- When the user places you in a hub, GEM Shell asks for it, filled in with the folder they were in (Browse… to pick
  another). Later: **⋮ ▸ Start place…** in Edit Layout.
- It's your config's `data.rpath`. Open it when you mount, and watch it: it changes when the user picks another one.
- The hub opens you there when it loads and **each time GEM Shell starts**: the last folder isn't remembered. While
  GEM Shell runs, you stay where the user browses.
- A start folder that's gone (deleted, an unplugged drive): you're sent to the nearest folder above it that's there,
  else the system drive. The start place itself is kept for when it's back.
- `kind` (GEM Shell 2026-12-19): `'folder'` (the default) asks for a folder only. `'page'` is for a browser placed on
  its own: GEM Shell asks for a web address, or leaves it empty for the user's search engine's page (stored as
  `gem:search-page`, it follows Settings ▸ Web when the engine changes; your pane receives the page's own address).

## Several permissions in one question

Mark the permissions your widget always needs with `together: true` (GEM Shell 2026-11-06): the first time it needs
one of them, GEM Shell asks for all of them in **one question** instead of one question each.

```ts
capabilities: [
  { cap: 'Network', reason: 'Downloads the covers of your games.', together: true },
  { cap: 'Apps', reason: 'Finds the games you installed.', together: true },
  { cap: 'AppLinks', reason: 'Starts your games.', together: true, links: [ /* … */ ] },
  { cap: 'Read', reason: 'Reads the game folders you add.' },   // a folder: asked when you pick it
]
```

- **Nothing is asked ahead.** The question comes when your widget first needs one of them; the one needed now is
  marked so (even if it isn't marked `together`).
- **The user chooses each one** (a switch each, all on), or Allow all, or Cancel; until they take it back or for an
  hour. Each one allowed is a permission of its own in Settings ▸ Security, removable on its own.
- **What the user turned off** isn't in a group question again: you get the usual question when an action needs it.
  What they allowed and later took back (or that expired) is asked together again. A new version adding `together`
  permissions gets them asked the next time.
- **Only permissions about no folder** (Network, Geolocation, Terminal, AppLinks: each declared scheme, Apps: the
  list). Read, Write and the other folder ones are asked when the path is known; `together` on them is ignored.
- **Nothing gets weaker:** Geolocation, app links and starting an app still need the user's own click or key press
  each time.

## State that outlives the view: data or resource

A widget unmounts when its tab or hub changes; `sdk.lifecycle()` keeps state for it until it is removed. When GEM
Shell puts a widget away for a while (hibernation), it saves its cells and hands them back later. **Every cell is
one of two kinds:**

- **Data** (`cell`, `persistRef`, `persistReactive` without `dispose`): **plain data only**: strings, numbers,
  booleans, `null`, arrays and plain objects of those. Saved and handed back.
- **Resource** (`persistRef(key, init, { dispose })`): everything else: an object with methods (a store, a
  recorder), a function, a class instance, a `Map`, a watch, a handle. Never saved; rebuilt from `init` when the
  widget comes back; `dispose` runs when it is removed.

```ts
const life = sdk.lifecycle!()
const page = life.cell('page', 0)                                       // data
const live = life.persistRef('live', () => markRaw(createStore(sdk)),   // resource
    { dispose: s => s.dispose() }).value
```

Anything else in a data cell is left out when the widget is put away, and the user sees "*Your widget*: part of its
state can't be kept, so it will start without it." GEM Shell warns in the console as soon as such a cell is created
(`[lifecycle] the cell "…" holds …`), with the fix. Example: `widgets/monitor/live.ts`.

## Work off the page: workers (GEM Shell 2026-12-06)

Your code runs on GEM Shell's page, the one thread every widget and the shell's own UI share: a search, a parse or a
match that takes seconds freezes everything for those seconds, even in a job (awaiting doesn't help). Put that work in
a **worker module** and run it with `sdk.workers()`: it computes in a Web Worker while the page stays responsive.

```ts
// chess-worker.ts: plain exported functions (may be async); the packages it imports are bundled in
import { engineMove } from './chess-play.ts'
export function bestMove(fen: string, level: number) { return engineMove(fen, level)?.uci ?? null }

// entry.ts
import engine from './chess-worker.ts?gem-worker'     // the build bundles the module into a string in index.js
export default { /* … */, compute: { engine } }

// the widget
const w = sdk.workers!().open('engine')                // E_LIMIT past 2 live workers
const uci = await w.call<string | null>('bestMove', fen, 3)
onBeforeUnmount(() => w.terminate())                   // (also ended when your instance is removed)
```

- **What a worker can do:** compute, and answer its widget. No DOM, no SDK, no storage: GEM Shell removes `fetch`,
  `XMLHttpRequest`, `WebSocket`, `importScripts`, IndexedDB, Cache Storage… before your code runs, and its CSP allows
  no connection. Importing `vue` or `gexplorer/widgets` in a worker module stops the build.
- **Network:** `import { net } from 'gexplorer/worker'`; `await net.fetch(url, options)` has `sdk.networkFetch`'s
  shape and goes through GEM Shell as your widget's own request (your `Network` capability: its consent, `{ secret }`
  headers, the backend's checks). Without the capability it rejects with `E_NO_NETWORK`.
- **Calls:** arguments and results are copied (structured clone: plain data, arrays, Maps, typed arrays; no
  functions). A throw rejects the call with its message and `code`. A call that takes over **60 s** ends the worker
  (`E_TIMEOUT`, every waiting call rejects): open it again to go on.
- **Your bundle:** the worker's code is inside `index.js`, so it is covered by your widget's identity and its
  packaging check; the build says how big it is and which packages it carries (credit them if only the worker uses
  them). Without a GEM Shell that has workers (the preview, an older shell), `sdk.workers` is absent: keep a path
  that runs on the page, or a message. Example: `widgets/gem-bugle/chess-worker.ts`.

### Jobs in a worker

A job (`sdk.jobs()`) is how long work lives (past your widget's unmounting, with a card, Stop and recovery); a worker
is where it runs. A job kind can have both: declare `worker` and its work runs in that module's `run(job)`, off the
page, while everything a job has stays GEM Shell's.

```ts
// scan-worker.ts
import { net, type WorkerJob } from 'gexplorer/worker'
export async function run(job: WorkerJob<{ folder: string }, { done: number }>) {
    let done = job.state?.done ?? 0                      // resumed after a crash: where it got to
    for (const title of titles.slice(done)) {
        if (job.stopped) return                          // Stop in its card (the worker ends 2 s later)
        await match(title, net)
        job.progress(++done, titles.length)
        job.checkpoint({ done })                          // kinds with recovery
        job.post({ matched: title })                      // to the widget, when it's on screen
    }
}                                                        // returning ends the job; a throw marks it failed

// entry.ts
import scan from './scan-worker.ts?gem-worker'
export default { /* … */, compute: { scan }, jobs: { scan: { card: ScanCard, recovery: 'ask', worker: 'scan' } } }

// the widget
const job = sdk.jobs!().ensure('scan', { title: 'Scanning games', params: { folder } })
const off = job.worker!.onMessage(m => { /* … */ })     // or job.worker.call('status')
sdk.jobs!().whenPending('scan', p => p.resume())         // resumed with its saved state (job.state)
```

- `job` in the worker: `params`, `state`, `title`, `stopped` / `onStop`, `paused` / `pausable(fn)`, `checkpoint`,
  `update({ title })`, `progress(done, total, label?)`, `attention(on)`, `post(message)`, `end()`.
- What ends the job (its card's Stop, `end()`, your widget removed, GEM Shell closing) stops the worker: `job.stopped`
  turns true, and the worker is ended 2 s later. GEM Shell closing doesn't, unless you ask (`blocksClose`, below).
- `job.hold(worker)` keeps one of your `sdk.workers()` running until a job ends (instead of ending it on unmount).
- **Your documents:** `import { store } from 'gexplorer/worker'`; `store.read(name)` / `store.write(name, data)` are
  your `sdk.configRead` / `configWrite`. A job's worker saves what it found even with no copy of your widget on
  screen. Have one writer at a time: while the job runs, send your widget's own changes to it
  (`job.worker.call('patch', …)`) instead of writing the same document beside it.
- **The user's files** (GEM Shell 2026-12-06): `import { files } from 'gexplorer/worker'`; `files.list(path, { exts })`
  (a folder's entries, read whole), `files.readText(path)`, `files.stat(path)`, `files.expand('%PROGRAMDATA%\\Epic')`,
  `files.mediaInfo(paths)` and `files.dates(paths)` (GEM Shell 2026-12-23) are your widget's own `openListing`,
  `fsReadText`, `fsValidate`, `expandPath`, `mediaInfo` and `fsDates`: what your widget may read (its Read
  capability; Media for `mediaInfo`), nothing more. A scan of the folders the user picked runs whole in the worker
  (and with `files.dates`, a second scan lists only the folders whose date changed: GEM Video Club's scan-index.ts).
  Reading only: anything that writes or picks wants the user's click, in your widget.
- **One per widget** (`jobs: { scan: { …, scope: 'widget' } }`): one running job of the kind for every copy of your
  widget (placed in two hub tabs, a grid and a sidebar): `ensure()` and `current()` from any copy find it. Right for
  work on documents every copy shares (a library's details). Default `'owner'`: one per copy.
- **Hold GEM Shell's close** (GEM Shell 2026-12-12): `jobs: { scan: { …, worker: 'scan', blocksClose: true } }`. While
  the job runs, closing GEM Shell asks about it, as it does for file copies and downloads: **Keep running in the
  background** (the window hides, the job goes on at full speed in its worker, GEM Shell exits when it's done and
  says how it went) or **Stop and close**. Windows' shutdown is held up meanwhile, with its title as the reason. For
  long work the user expects to finish (a big scan, an export), not for something that never ends. Only for a kind
  with `worker` (one without is refused with a warning: code on the page slows down while the window is hidden). One
  such job per widget at a time. Stopped by the close, a kind with `recovery` comes back after a smooth restart or the
  end of the session, as after a crash.
- **Draw attention to the tray** (GEM Shell 2026-12-12): `ensure('scan', { title, announce: true })` makes the
  operations tray's flap grow and flash a moment as the job starts; `job.announce()` does it later (a result worth a
  look). At most once every 30 s and 5 times in 10 min per widget (beyond that it does nothing and returns `false`).
  It's a nudge; for a job that needs the user, `job.attention(true)`.

## Settings

Declare fields in `entry.ts` (GEM Shell, 2026-10-30): GEM Shell draws them on your widget's page in Settings (its
Settings tab), checks and saves what the user picks, and gives it to you. One set of values for every copy of your
widget; per-copy choices stay in your own UI.

```ts
settings: {
  fields: [
    { key: 'units', type: 'choice', label: 'Temperature', default: 'C',
      choices: [{ value: 'C', label: 'Celsius' }, { value: 'F', label: 'Fahrenheit' }] },
    { key: 'refreshMinutes', type: 'number', label: 'Refresh every', unit: 'minutes', min: 5, max: 120, step: 5, slider: true, default: 15 },
    { key: 'rebuild', type: 'action', label: 'Rebuild the index', buttonLabel: 'Rebuild now' },
  ],
  groups: [{ title: 'Display', keys: ['units'] }],
},
```

```ts
const settings = sdk.settings?.()
const unit = computed(() => settings?.values.units === 'F' ? 'F' : 'C')     // reactive
settings?.onChange((values, key) => { /* after the user changed one */ })
const off = settings?.onAction('rebuild', async () => { /* the page's button */ })
```

- Types: `toggle`, `choice` (radios up to 4, a list beyond), `provider` (a dynamic list from an extension point), `number` (`slider` with min and max), `text`, `path`
  (GEM Shell's path field), `color` (`#rrggbb`), `list` (of text or paths: add, remove, reorder), `keyValue`, and
  `action` (a button running your handler; enabled while a copy of your widget is open).
- `showWhen: { key, equals | in | truthy }` shows a field only when another fits. `hint` explains it.
- A field GEM Shell can't use is left out with a console error naming it. Values are checked against your
  declaration: what doesn't fit is replaced by the default. Each field has Reset; the page has Reset all.
- You never draw on the Settings page: it is GEM Shell's, so people can trust it.
- The user's changes are a draft until they press Save (2026-10-30): `onChange` fires once per Save (`key` is the
  field when one changed, `null` when several did). Action buttons run at once.
- **From your own UI** (a menu, a "Turn it on" button): `settings.set(key, value)` changes one (2026-11-22), and
  `settings.open(key)` (2026-12-06) takes the user to your settings page on that field (its tab shown, the field
  scrolled to, focused, marked briefly). `open` only works right after the user's click or key press in your widget.

## The OS (`sdk.platform()`)

GEM Shell 2026-11-06. `sdk.platform?.()` is `'win32'`, `'darwin'` or `'linux'`: the OS GEM Shell's backend runs on, the
value GEM Shell's own OS switches use. No capability. Don't read `navigator.userAgent` or `navigator.platform` for it:
GEM Shell's web view doesn't say Windows reliably (GEM Console offered Linux shells on Windows that way).

```ts
const onWindows = (sdk.platform?.() ?? 'win32') === 'win32'
```

## Cursors

GEM Shell 2026-11-13; CHANGED 2026-12-18 (pointer sets). **Write plain keywords** (`cursor: pointer`, `cursor: grab`):
the build turns each into its role (`var(--gem-cursor-hand, pointer)`), so your widget follows the pointer set the user
chose (a theme's, Appearance ▸ Pointers) and shows the system's own pointer otherwise. The roles are Windows': arrow
(`default`), hand (`pointer`), ibeam (`text`), wait, appstarting (`progress`), no (`not-allowed`), help, crosshair,
sizeall (`move`), sizens, sizewe, sizenwse, sizenesw (the resize keywords), plus grab and grabbing. `auto`, a `var()`
and a `url()` are left as written. A cursor set from code (`el.style.cursor`) isn't seen by the build: write the role
there (`'var(--gem-cursor-grabbing, grabbing)'`).

The handles below still work (each goes through its role): use one where it says what the pointer is for.

| Handle | For | Today |
|---|---|---|
| `--gem-cursor-default` | anything else | the arrow |
| `--gem-cursor-item` | what you select (files, folders, rows: double-click opens) | the arrow |
| `--gem-cursor-link` | what one click opens (a link, a drive tile, a favorite) | the hand |
| `--gem-cursor-text` | text you can type or select | the I-beam |
| `--gem-cursor-grab`, `--gem-cursor-grabbing` | tiles moved on a grid (edit layout, Corkboard, Forge) | the grab hands |
| `--gem-cursor-move` | something you move freely | four arrows |
| `--gem-cursor-busy`, `--gem-cursor-forbidden`, `--gem-cursor-help` | working, not allowed, help | the system's |
| `--gem-cursor-resize-ew`, `-ns`, `-nwse`, `-nesw` | resize handles | the system's arrows |

Not the browser's habits: buttons and menu entries keep the arrow (as the OS), not the hand.

## Text sizes and corners

GEM Shell 2026-11-14. Write sizes in plain px, at the size you want them at 100 %: the build makes them follow the
user's Appearance settings (Settings ▸ Appearance: Text size, on top of the OS's text scale; Roundness). Nothing to
do, nothing changes at 100 %.

```css
.title { font-size: 15px; }              /* 15px at 100 %, 30px at 200 % text */
.card  { border-radius: 8px; }           /* 8px at 100 %, square at 0 % roundness */
```

The build (`tools/appearance-css.mjs`, every `<style>` and `.css` of the widget, and `npm run preview`) rewrites:

| In | What | Becomes |
|---|---|---|
| `font-size`, `font`, `line-height` | every px (a `clamp()`'s limits too) | `calc(var(--base-font-size, 12px) * 15 / 12)` |
| `border-radius` and the per-corner forms | every px | `calc(var(--base-radius, 16px) * 8 / 16)` |
| a custom property named for a size (`--my-font-size`, `--card-radius`) | the same | the same |
| a rule that sets a px text size (2026-11-15): its `width`, `height`, `min-`/`max-` forms, `inline-`/`block-size`, `flex-basis`, `flex` | each px up to 64 | the same as text |

That last row keeps an icon button and its glyph together: `.btn { width: 31px; height: 31px; font-size: 14px }` is
62px square around a 28px glyph at 200 %. Larger boxes (a panel, a column) stay as written, and so does a box whose
rule has no text size (give it `--gem-px`, below). Centre a glyph in its box with
`display: grid; place-items: center; line-height: 1`.

Everything else (padding, gap, larger boxes) stays px. A size that must stay as written says so with `px-ok` in a
comment on its line (`font-size: 9px; /* px-ok: the ruler's ticks */`). Sizes from the widget's box (`cqw`, `em`,
`%`) are left alone: a clock's digits that grow with the widget keep doing so.

**Sizes set from code** aren't seen by the build: a template's `style="font-size: 13px"`, a `:style` binding, an
element's `style.fontSize`, a CodeMirror theme. Move them to CSS, or use `textPx(13)` / `radiusPx(6)` from
`gexplorer/widgets` (they return the same `calc()`; GEM Shell 2026-11-14). `npm run check:px` lists the ones left
(`--code-only`: only those).

```ts
import { textPx } from 'gexplorer/widgets'
EditorView.theme({ '&': { fontSize: textPx(13) } })
```

**A height or width that must grow with the text** (a row of 28px with 13px text, a column for a time) doesn't
follow by itself: at 200 % the text outgrows it. Use `--gem-px`, one px at 100 % Text size:

```css
.row  { height: calc(var(--gem-px, 1px) * 28); }                 /* 28px at 100 %, 56px at 200 % */
.list { grid-template-columns: calc(var(--gem-px, 1px) * 36) 1fr calc(var(--gem-px, 1px) * 70); }
```

(`1px`: the fallback where GEM Shell's tokens aren't, your preview page.) Or `min-height` and padding, which grow
by themselves; or `textPx(28)` from code (a virtual list's row height). Try your widget at 200 % text before you
ship it: `npm run preview -- <widget> --text 200`, or Settings ▸ Appearance in GEM Shell.

**Choosing a layout at any text size** (GEM Shell 2026-11-14). A widget that picks a layout by its size ("below 260px,
the narrow one") designed those numbers at 100 %. At 200 % text a 400px box holds what a 200px one held: it should
pick the narrow layout. Compare GEM Shell's `placement.size.fit` instead of the raw size: the box "as at 100 %".

```ts
const w = computed(() => props.placement.size.fit?.width ?? props.placement.size.width ?? 0)
const layout = computed(() => (w.value <= 260 ? 'narrow' : 'wide'))       // 260: as at 100 %
```

`placement.size.textScale` is the factor (2 at 200 %): divide your own measures by it (`observeSize` on a part).
In CSS, container queries do it by themselves: the build turns `@container (max-width: 260px)` into em of the text
size, so the breakpoint moves with it (give the box `container-type: inline-size`; `@media` is the window, left as is).
A preview's `main.ts` passing `placement.size` can read `window.__GEM_TEXT_SCALE__` (set by `--text`; else 1).

**Buttons and fields take your text.** A browser gives `<button>`, `<input>`, `<select>` and `<textarea>` a font of
their own (13.33px, whatever is around them). In GEM Shell (2026-11-14) they take the text size and font around them
in your widget, its popovers and its job card; your own `font-size` / `font-family` on them still wins.

**Never style `:root`, `html` or `body`.** The build doesn't scope them: a widget's `:root { --btn-h: 32px }`
changes every button of GEM Shell while the widget is loaded. Put your variables on your own root element.
`npm run check:px` lists such rules (a `preview/` page is its own page: there they're fine).

## Colours and fonts

GEM Shell 2026-11-14. Three layers, each over the one before: GEM Shell's theme → your widget's own design (what
you write stays yours) → later, the user's choices for one widget (set on your widget's host element).

To look native and follow the user's theme, use these public variables (with a fallback for your preview page):

| Variable | What |
|---|---|
| `--gem-bg` | the page's background |
| `--gem-surface`, `--gem-surface-2` | a panel or card; a raised or hovered one |
| `--gem-fg`, `--gem-fg-muted` | text; secondary text |
| `--gem-border` | lines and frames |
| `--gem-accent`, `--gem-accent-fg` | the accent (selection, primary buttons); text on it |
| `--gem-danger` | something destructive or wrong |
| `--gem-text-halo` | (2026-12-13) behind text drawn over a picture: black or white, whichever stands out from the theme's text, at 80 % (a `text-shadow`: GEM Files' names over a wallpaper) |
| `--gem-font`, `--gem-font-mono` | the interface font (yours by default); a monospace one |
| `--gem-widget-bg`, `--gem-widget-backdrop` | your widget's own background and its backdrop filter (the surface and none today; transparent / glass once hubs get wallpapers) |
| `--gem-px` | one px at 100 % Text size (above) |
| `--gem-widget-bg-opacity` | 0..1: how opaque a background of your own should be (below) |
| `--gem-pane-overlay-start` | the room the pane's floating Back / Forward / Up take at the start of your top row (0 when they aren't floating there): `padding-left: max(4px, var(--gem-pane-overlay-start, 0px))` (GEM Shell 2026-11-16) |

```css
.card { background: var(--gem-widget-bg, #2a2a2a); color: var(--gem-fg, #eaeaea);
        border: 1px solid var(--gem-border, #555); }
.card:hover { border-color: var(--gem-accent, #4ea1ff); }
```

A widget with a design of its own keeps it: hard-coded colours and its own fonts are fine (a handwriting font on a
corkboard). Set `font-family` on your elements; the host's `--gem-font` is only the default.

**A background of your own fades with the user's choice** (GEM Shell 2026-11-14). Settings ▸ Hubs & grid ▸ "Widget
backgrounds" (now Appearance ▸ General ▸ Hubs & grid), and per hub in Edit Layout ("Backgrounds"), set
`--gem-widget-bg-opacity` (1 opaque, 0 none: the wallpaper shows through). Fade only the surface you draw behind your content, never what must stay readable
(notes, a newspaper page):

```css
.board { background: color-mix(in srgb, #b9966a calc(var(--gem-widget-bg-opacity, 1) * 100%), transparent); }
```

(GEM Corkboard fades its cork this way; its bar and notes stay.)

## Writing a widget's look

GEM Shell 2026-11-30 (the widget contract: GEM Shell's `claude/widget-contract-refactor-design.md`). A widget is a
plain Vue component. GEM Shell tells it where it is (`useGemContext()`), and its look sits in its own `.vue` files,
in a `<style skin>` block beside `<style scoped>`. That block is the widget's **default skin**: what it wears when the
user chooses no skin, and what every other skin is drawn over. There is no `skin.css` and no `customize` in
`entry.ts` any more (a widget that still has them stops the build and says where they go).

A whole widget, to start from:

```ts
// widgets/gauge/entry.ts
import Widget from './Widget.vue'
export default {
  api: '1.0', id: 'gauge', version: '0.1.0', license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,
  sizes: { s: { below: { width: 160, height: 120 } }, l: { from: { width: 400, height: 260 } } },   // optional
  contexts: { grid: { minSize: { width: 120, height: 90 }, defaultSize: { width: 240, height: 160 } } },
}
```

```vue
<!-- widgets/gauge/Widget.vue -->
<script setup lang="ts">
import { useGemContext } from 'gexplorer/widgets'
const ctx = useGemContext()
const value = 72
</script>

<template>
  <section class="gauge" :class="`shape-${ctx.shape}`">
    <div v-if="ctx.variant.style === 'ring'" class="ring" data-gem-skin="ring">{{ value }}%</div>
    <div v-else class="bar" data-gem-part="meter"><div class="fill" :style="{ width: `${value}%` }" /></div>
    <span v-if="ctx.size !== 's'" class="caption" data-gem-skin="caption">Disk</span>
  </section>
</template>

<style scoped>
/* structure: layout, sizes, text sizes, what your code needs */
.gauge { display: grid; place-items: center; gap: 6px; height: 100%; padding: 8px; box-sizing: border-box; }
.shape-wide .gauge { grid-auto-flow: column; }
.ring { width: min(80cqw, 80cqh); aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%; font-size: 18px; }
.bar { width: 100%; height: 8px; border-radius: 99px; background: var(--my-track); overflow: hidden; }
.fill { height: 100%; background: var(--my-fill); }
.caption { font-size: 12px; }
</style>

<style skin>
/* what a skin may change */
@variant style "Style": bar "Bar", ring "Ring";

@colours meter "Meter" at(.gauge) glass {
    face "Background": fill var(--gem-widget-bg);
    fill "Fill": decor theme(accent) on(track) when(style bar);
    track "Track": theme(surface3);
    ink "Text": theme(fg) on(face);
}

ring { background-color: theme(surface2); border: 4px solid theme(border); color: var(--my-ink); }
ring:hover { filter: brightness(110%); }
caption { color: theme(muted); letter-spacing: 1px; text-transform: uppercase; }
</style>
```

### Where you are: `useGemContext()`

```ts
import { useGemContext } from 'gexplorer/widgets'
const ctx = useGemContext()
// ctx.size     's' | 'm' | 'l'        your size class (below)
// ctx.shape    'wide' | 'tall' | 'square'   wide from 7:5, tall from 5:7
// ctx.place    'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'dialog' | 'window'
// ctx.variant  { style: 'ring', ... }   the option of each variant your skin chose (each declared one has a value)
// ctx.box      { width, height }        your box at 100 % text
// ctx.settled  { width, height }        the same, as of the last resize's end (for your layout switches)
```

- **GEM Shell is the one source of truth.** It's reactive (a resize, a skin change, the Skins page's stage update it),
  and the same values are on your host for CSS and skins: `[data-gem-size="s"]`, `[data-gem-shape="wide"]`,
  `[data-gem-context="toolbar"]`, `[data-gem-variant-style="ring"]`. Read the context rather than measuring yourself,
  and don't write `data-gem-size` on your own elements.
- **`sizes`** in `entry.ts` (optional; px at 100 % text): S when either side is below `s.below`, L when both reach
  `l.from`, else M. Leave a class out for GEM Shell's (S under 240 px on a side, L from 360 px on both).
- **Your other decisions stay your own code** on `ctx.box` (the Clock's calendar page from 150 x 72, Drives' card
  densities). They are behaviour, not size classes.
- **`ctx.shape`** replaces container queries on your own container for the big layout choices (face beside the
  information, or above it).

### Measuring your elements: `observeSize()`

```ts
import { observeSize } from 'gexplorer/widgets'
const listEl = ref<HTMLElement | null>(null)
observeSize(listEl, (size, el) => { columns.value = Math.floor(size.width / 120) })
```

- **Use it instead of `new ResizeObserver(...)`.** Called in your setup, it goes with your widget: when your widget
  resizes (the sidebar's edge dragged, its grid cell resized) it's called **together with your box** (`ctx.box`,
  `placement.size`), **at the pace the page can take** (every frame on a light page, less often on a heavy one), and
  with the **exact size when the resize stops**. A single change (a window maximized, a panel opened) comes at once.
- **Your content keeps following with its CSS** between calls: only what your JS works out from a size waits.
- **Reading sizes in the callback is free**: the layout is fresh there (`el.clientWidth`, `getBoundingClientRect()`).
  Elsewhere, a read after a change makes the browser lay the page out again first.
- The target is an element, a ref or a getter (a new element is observed instead). It stops with your component;
  outside a setup, call the returned stop.
- **Your size class and shape change when a resize ends**, not during it (`ctx.box` follows during it): a layout
  switch happens once, when the user lets go. For your own layout switches (thresholds of your own), read
  **`ctx.settled`**: the box as of the last resize's end. Fine sizing (columns, a canvas) follows `observeSize`.
- The build warns about a `new ResizeObserver` in your widget.
- GEM Shell's own parts measure this way too: the virtual lists, `<gem-scroll-area>`, tab strips, marquees.

### Variants: choices rendered with `v-if`

```html
<AnalogFace v-if="ctx.variant.face === 'analog'" />
<DigitalFace v-else />
```

- **Declare it** in a `<style skin>` block: `@variant face "Face": digital "Digital", analog "Analog";` (2-8 options;
  labels in quotes; the first is the default, shown when no skin chooses).
- **Render only the chosen option.** GEM Shell hides nothing: the option not chosen isn't in the page, so what's shared
  (a date) is written once.
- **The build reads which slots sit under which option** from `v-if` / `v-else-if` on `<x>.variant.<name> ===
  '<option>'` (or `!==`), and from a `v-else` after one. The Skins page greys a slot whose option isn't on the stage
  ("not on the stage: shown with Face: Analog").
- `data-gem-skin-variant`, `-option` and `-variant-label` are gone (the build says so).

### Tags: what a skin can reach

`data-gem-skin="<name>"` on an element makes it a **slot**: your skin rules name it, and a skin can give it a picture,
colours, borders, text looks.

| Tag | What |
|---|---|
| `data-gem-skin="<name>"` | an **image slot** |
| `data-gem-skin-frame="<name>"` | a **frame**: a 9-slice picture (corners kept, edges stretched), for buttons and panels |
| `data-gem-skin-size="<min>-<max>"` | the size it shows at, in CSS px (or `"<max>"`; none: 16-512). A skin's picture is kept at twice max, and refused under min |
| `data-gem-skin-slice="<n>"` or `"<t> <r> <b> <l>"` | a frame's default slice, in your own picture's pixels |
| `data-gem-skin-label="<text>"` | its name on the Skins page (none: its name in words, "hand-hour" → "Hand hour"). Better: once, in `@slot` (below) |
| `data-gem-control="<kind>"` | one of **GEM Shell's controls**: `button`, `button-primary`, `field`, `select`, `check`, `switch`, `tab`, `link` (`<gem-slider>` and `<gem-color-picker>` bring their own). All your elements of one kind are one slot, `gem-<kind>`, drawn in GEM Shell's own look first. Not with `data-gem-skin` on the same element |
| `data-gem-skin-kind="<kind>"` | on `data-gem-skin`: your own slot, edited like that control (and given its states) |
| `data-gem-skin-layer="<name>"` | an **empty element you place for art** (`aria-hidden="true"`, nothing inside): never takes the pointer, its opacity down to 0 %. 16 a widget |
| `data-gem-skin-decor` | on `data-gem-skin`: a non-interactive slot (a ghost digit): its opacity may go to 0 % |
| `data-gem-skin-states="<name>[=<label>], …"` | the states an element can be in (below) |
| `data-gem-part="<group>"` | the elements of a colour group, for ☰ ▸ Customize a part… (or `at()` on the group) |
| `:data-gem-key="<id>"` | (2026-12-02) **who an element is**, from your data (as Vue's `:key`, usually beside it): a skin's `:arrived`, `:leaving` and `-gem-glide` follow it (below, Motion). It counts for the slots at or inside it |

- **Your plain controls are GEM Shell's, untagged** (2026-12-02). In a widget with a look (a `<style skin>` block), a
  plain `<button>`, text field (`<input>` of a text-like type, `<textarea>`), `<select>`, checkbox or radio, and an
  element with `role="switch"` or `role="tab"` is GEM Shell's control of that kind: drawn in its look, `gem-<kind>` on
  the Skins page, with a focus ring. Tag only the exceptions: `data-gem-skin="<name>"` makes it your own slot,
  `data-gem-control="button-primary"` (or `"link"`) the other kinds. A bound `:type` or `:role` isn't read (tag it).
  GEM Shell also draws a focus ring on whatever a user acts on in your widget: a skin's `:focus` changes it.
- **An area with its own controls**, `@slot <area> "<Label>" controls(own);` (2026-12-02): the untagged controls inside
  that slot's elements are the area's, not GEM Shell's: slots named `<area>-button`, `<area>-field`, `<area>-select`,
  `<area>-check`, `<area>-switch`, `<area>-tab` (the build makes them; your skin rules name them: `calendar-button {
  ... }`). A control tagged `data-gem-control` inside it is GEM Shell's still. Areas don't nest.
- **Names**: `[a-z][a-z0-9-]`, 40 characters at most; 64 slots and 16 variants a widget. `gem-` is GEM Shell's.
- **A sub-slot, `<slot>.<name>`** (2026-12-01): one element of a slot with a look of its own, `data-gem-skin="icon-button.record"`.
  It is its parent's look with its own changes on top, state by state and field by field, so a skin's change to
  `icon-button` reaches every record button except where `icon-button.record` says otherwise. It takes its parent's
  kind, states and whether a user acts on it; one level only; the parent needn't be tagged itself. Use it instead of
  keeping a colour in your scoped CSS (a skin rule always wins there).
- **The same name in several places** is one slot. Written differently (another kind, size, slice or label), the build
  stops and says where.
- **Write the values as they are.** A bound one (`:data-gem-skin="name"`) stops the build. Elements made by `v-for` all
  take the slot's look.
- **Whether a user acts on it** is read from the element (a button, a link, a field, a role, a `tabindex`, a click
  handler): a skin can't hide those.
- **Built-in states** need nothing: `:hover`, `:active`, `:disabled` (and `aria-disabled="true"`), focused
  (`:focus-visible`), selected (`aria-selected`, `aria-pressed`, `aria-current`), checked (`:checked`,
  `aria-checked`). Being accessible is how you get them.
- **A decoration follows its button** (2026-12-02): a `data-gem-skin-decor` slot (or a layer) is hovered and pressed
  with the nearest element around it a user acts on (a button, a link, a tab…), so `star:hover` brightens the star
  while its favorite is under the pointer.

### The look block: `<style skin>`

One block per `.vue` file at most, plain (no `scoped`, `module` or `lang`). The build collects every file's block
into your default skin (`default.gemskin`, beside `index.js`), and takes the blocks out of the components: they are
GEM Shell's to draw, not the browser's. A block starts a line (`<style skin>` at the start of a line), as Vue's blocks
are written.

**What goes where, one rule:** what a skin may change (paint, borders, shadows, effects, text looks, decorations)
goes in the skin block; layout, sizes and text sizes go in your scoped CSS (Appearance's text size and roundness
always reach them). The skin block's selectors are **your slot names**, not your classes.

**If the skin can't say something, ask for it.** Don't keep paint in your scoped CSS, or a second element, to get
around the skin language: tell GEM Shell's maintainers what you couldn't say. The language grows from those requests
(sub-slots, `@slot`, your own colours, tints and pairs all came from converting GEM Shell's own widgets).

#### Your slots, declared once: `@slot`

```css
@slot tool-button "Toolbar button" states(open "Details open");
@slot icon-button "Small buttons" states(on "Turned on");
@slot icon-button.record "Record button";
```

Each slot's label and the states it can be in (your own, below), written once: its elements carry only
`data-gem-skin="tool-button"` and the binding of the state it's in now, `:data-gem-state="open ? 'open' : undefined"`.
As if written on each of its tags: the states reach the slots inside it too. A tag may still say them, the same, or
the build stops; a slot declared and never tagged stops it too (a name mistyped). Elements around slots that aren't
slots (a card holding several) keep `data-gem-skin-states` on themselves.

`controls(own)` after the states makes the slot an area owning its controls (above, "An area with its own controls"):
`@slot calendar "Paper calendar" controls(own);`.

**One binding per state.** The state an element is in is `:data-gem-state`, nothing else: your scoped CSS reads
`[data-gem-state~="open"]`, not a second `:class="{ open }"`.

#### Your windows' title bar: `@window` (GEM Shell 2026-12-24)

```css
@window {
    -gem-shape: slim;          /* standard | slim | tucked (a 4 px line that opens when the pointer comes near) */
    -gem-buttons: minimal;     /* plain | round | square | minimal */
    background: theme(surface2);
    color: theme(fg);          /* the title */
    -gem-name-color: theme(accent);   /* your widget's name, and the stripe on the window's left edge */
}
```

GEM Shell draws the title bar of every window your widget opens (`ui.openWindow`, `ui.popOut`): your skin only gives
it values, so your name, the stripe and Close are always there. Colours: `#rrggbb`, `#rgb` or the theme's
(`theme(surface2 | bg | accent | fg | muted)`); a title or name colour that doesn't read on the bar (4.5:1) is left out
where it's drawn. Also `font-family` (`theme(font)`, `theme(font-mono)` or a family your `@font-face` names),
`background-image: url(<file>)` (over a `background` colour), `border-radius` (0-16px), `border-color`, `border-width`
(0-3px) and `-gem-shadow: none | soft | strong`. Anything left out is the theme's (Appearance ▸ Colours ▸ Widget
windows); a user's skin changes it value by value (the skin editor's Window, after Fonts).

#### Widgets sharing skins: `@family`

```css
@family gem-store;
```

Widgets in one **skin family** wear each other's skins: on GEM Shell's Skins page, a skin made for one member shows
under "From the <widget>" on the others' pages, and they wear it as it is, its slots matched by name (a slot one of
them hasn't: nothing). Changed and saved on another member's page, it becomes a skin of that widget's (still in the
family). Each widget keeps its own default skin. One family a widget; name it once (a shared library's block names it
for every widget wearing that library's look: below).

#### Wearing a shared library's look: `@look`

```css
@look library-ui;
```

(2026-12-04) In one of your widget's blocks: the shared library's `<style skin>` blocks are your widget's too (its
slots, colours, family and paint), drawn **under** your own: a rule of yours for one of its slots changes what it says
and keeps the rest (the library paints the shelves' light and shadow, your block the wall's pattern), and `:root`
gives its colours your values. Only for a library you import (`@shared/<name>`). Without it you get the library's code
and styles, not its look (GEM YT uses library-ui's lists that way).

#### Colours the user can change: `@colours`

```css
@colours <group> "<Label>" [at(<selector>, ...)] [glass | glass(<colour>)] [when(<variant> <option>)] {
    <name> "<Label>": [fill | control | decor] theme(<key>) | var(--gem-...) | #rrggbb [on(<colour>)] [when(<variant> <option>)];
    <name> "<Label>": ratio of(radius) <number>;
}
```

- Each colour is `var(--my-<name>)` everywhere in your widget (scoped CSS and skin rules). GEM Shell always sets it on
  your host: no fallback needed. `--my-` is reserved for this.
- **The designed value**: a palette key, `theme(surface2)` (`bg`, `surface1`-`surface3`, `sunken`, `fg`, `muted`,
  `border`, `accent`, `onAccent`, `danger`, `success`, `warning`, `info`, `cat1`-`cat6`), or a `--gem-` variable
  (`var(--gem-widget-bg)`). Your widget follows every theme by itself. Or (2026-12-01) **a colour of your own**,
  `#rrggbb`: the same in every theme (a brass gauge's, a graph's series); a theme or the user may still change it.
- **A colour from data** (2026-12-01), `<name> "<Label>": data;`: one your widget gives per element, from its data (a
  page's colour its user picked): set it on the element, `:style="{ '--my-page': page.color }"`, and your skin rules
  use it like any other (`page:current { border-color: mix(var(--my-page) 60%, transparent); }`). It isn't in
  Customize (neither the user nor a theme sets it); a skin restyles the elements, each keeps its own colour.
- **The kind** joins the readability check (Appearance's Fix, Surprise me): `fill` (may be a gradient: use it as a
  `background`), `control`, `decor`; none: text, the strictest. **`on(<colour>)`** is what it's read on.
- **Corners**: `corners "Corners": ratio of(radius) 0.875;` is a ratio of GEM Shell's radius (Roundness): 0 square, 1
  GEM Shell's own, up to 4. GEM Shell gives it as a length: `border-radius: var(--my-corners)`.
- **`at()`**: the group's elements (Customize a part… finds them), as `data-gem-part="<group>"` does.
- **`glass`**: the group's elements can turn to glass over a wallpaper when the theme makes widgets glass (tinted with
  `--gem-surface`); `glass(<colour>)` tints it with that colour. A skin or the user can keep it solid (Skins page ▸
  Colours ▸ Can be glass).
- **`when(<variant> <option>)`**: the colour counts only while that option shows (greyed otherwise on the Skins page
  and Appearance). On a group, for all its colours; on a colour, for that one. Without it, the build reads it from
  your skin rules: a colour whose every use is in slots under one option counts with that option. Say it yourself when
  the colour is used in scoped CSS under a `v-if` (Drives' bar fills).
- **Who sets it**, the most specific last: as you designed it < the skin the widget wears < the theme's change < a
  copy's own skin < the copy's own colours.
- **Keep names across versions.** Themes and skins store colours by them.
- 20 groups, 40 colours a group.

#### Slot rules

```css
tile {                                   /* a slot, its normal state */
    background-color: theme(surface2);
    background-image: linear-gradient(to bottom, #ffffff14, #ffffff00);   /* layers over the fill (up to 4) */
    border: 1px solid theme(border);
    border-radius: 8px;                  /* px: follows Roundness; % (50%): a shape, kept */
    box-shadow: 0 2px 6px #0000004d;     /* up to 4, inset too */
    transition: 120ms ease-out;
}
tile:hover { background-color: theme(surface3); border-color: mix(theme(accent) 55%, theme(border)); }
tile:active { translate: 0 1px; box-shadow: none; }
dial {
    background-image: url(skin-assets/dial.png), radial-gradient(circle at 50% 40%, #fff3, #fff0 70%);
    background-size: cover;              /* contain (default) | cover | 100% 100% | <w>px <h>px with repeat */
    -gem-fill-opacity: 80%;              /* the picture, layers and fill, not the children */
    -gem-bare: true;                     /* your own border and shadow go */
}
panel { border-image: url(skin-assets/panel.png) 25% fill / 8px; }   /* a frame */
:root { --my-glow: theme(accent); }      /* a skin's own choice of one of your colours */
@opaque calendar;                        /* groups kept out of the theme's widget glass */
```

- **A state is drawn over the normal one, as in CSS**: it changes what it sets. `background-image` in a state is its
  picture and layers both (`none`: gone), `box-shadow: none` takes the shadows away, `filter` in a state is its own.
- **Per state**: `background-image`, `background-color`, `border-image`, `border`, `border-<side>`, `border-<side>-width`,
  `border-<side>-color` (2026-12-07: in a state, the sides it doesn't set keep the normal state's), `border-width`,
  `border-style` (one, or one a side, and `border-<side>-style`: 2026-12-07), `border-color` (one, or four),
  `border-radius` (its whole syntax) and `border-<corner>-radius`, `box-shadow`, `filter` (`brightness()`, `blur()`,
  `drop-shadow(0 0 <size>px <colour>)`, and since 2026-12-07 the paper filters `sepia()`, `grayscale()`, `contrast()`,
  `saturate()`, in %: a filter acts on the whole slot, its text too, so tag a picture to tint only it), `outline`
  (`solid`, `double`, `dashed` or `dotted`; `outline-offset` -16 to 8 px: inside the edge when negative),
  `outline-offset`, `opacity`, `scale`, `translate`.
- **The slot's own (its normal state)**: `background-size`, `background-repeat`, `background-position`, `transition`
  (one for all, or one per property), `transform-origin`, `perspective`, `transform-style`, `backface-visibility`,
  `-gem-fill-opacity`, `-gem-bare`, a frame's slice and edge.
- **Tint** (2026-12-01), `-gem-tint: <colour>` in a state: a colour laid over the fill (and its picture and layers)
  without replacing it, so it **blends with every other state**: a hover written as a tint shows over an open, a
  recording or a selected look, with no rule for each pair (as a game blends walking and shooting). Write hover and
  press as tints: `tool-button:hover { -gem-tint: mix(var(--my-text) 9%, transparent); }`. Tints stack; brightness
  and opacity blend too. A slot with a tint takes its pictures from its skin (its normal state's).
- **Two states together** (2026-12-01), `<slot>:<a>:<b>`, one of them your own: a look for the overlap only, drawn
  after every single state, when the overlap isn't a blend: Weather's clear night (`sky:sun:night`) is a starry sky,
  not the sunny one darkened. Most overlaps need none (the two blend, above).
- **Colours**: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `theme(<key>)`, `--gem-` colours, your own `var(--my-<name>)`
  (in a slot's rule; a `fill` may be a gradient, drawn whole when it's the slot's only fill), `mix(<a> <n>%, <b>)` (or
  `color-mix(in srgb, …)`; two colours; `transparent` as one of them: the other at <n> % opacity, a hover's tint
  over whatever is under it), and `none` for a fill.
- **Gradients**: `linear-gradient(<angle>deg | to <side>, …)`, `radial-gradient([circle [<r>px] | ellipse [<a> <b>]]
  [at <x> <y>], …)` (a size: a circle's radius, an ellipse's two radii, px or %; a centre in % or px),
  `conic-gradient([from <angle>deg] [at <x> <y>], …)` (stops in %: checks, pie slices), their `repeating-` forms;
  stops in % or px (one unit per gradient), one decimal, `transparent`, and **two places on a stop** for a hard edge
  (`#e8475a 0 2px`: it counts two stops).
- **A layer's own tile**: after a layer's gradient in `background-image`, `[<x> <y>] [/ <w> <h>] [repeat | no-repeat |
  repeat-x | repeat-y | space | round]` (px or %, a size also `auto`): the layer is that size and repeats from there
  (a confetti carpet: `radial-gradient(circle at 12px 14px, #e8475a 0 2px, transparent 3px) 0 0 / 46px 30px`; a
  checkered floor: `conic-gradient(#86827a 25%, #59564f 0 50%, #86827a 0 75%, #59564f 0) 0 0 / 56px 28px`). Without
  it, a layer covers the slot.
- **Lengths are px at 100 %**: GEM Shell scales them with Appearance.
- **Pictures**: png or jpg, files of your widget's folder (`skin-assets/` by convention), 32 MB at most with fonts.
- **Not yet**: the `background` shorthand. (Motion, turns and transitions per property: below.)

#### Text, decorations, controls and fonts

```css
@font-face {                             /* a font your skin carries (4 at most, 2 MB each) */
    font-family: "Nixie One";
    src: url(skin-assets/nixie-one.woff2) format("woff2");
    /* -gem-license: "SIL OFL 1.1"; -gem-license-url: "https://openfontlicense.org/";   when the font says none */
}
digit {
    font-family: "Nixie One";            /* or theme(font), theme(font-mono), serif, monospace, ui-rounded */
    color: var(--my-glow);
    text-shadow: 0 0 4px var(--my-glow); /* up to 4 */
    font-variant-numeric: tabular-nums;
    -gem-condense: 64%;                  /* squeezed across */
    -gem-text-size: 90%;                 /* on top of your size: see below */
}
digit::before {                          /* a decoration: a box with a slot's look (two a slot) */
    content: "";
    inset: 6% 12% auto 12%; height: 30%;
    background-image: linear-gradient(to bottom, #ffffff40, #ffffff00);
    z-index: -1;                         /* behind the slot's content */
}
panel::after { content: "GEM"; width: 60px; height: 12px; -gem-anchor: bottom; -gem-offset: 0 -4px; }
gem-button { border-radius: 2px; text-transform: uppercase; }   /* GEM Shell's controls */
gem-field::placeholder { color: theme(muted); }
```

- **Text, per state**: `color`, `font-family`, `font-weight` (100-900), `font-style`, `letter-spacing` (-2 to 12 px),
  `text-transform`, `font-variant-caps`, `font-variant-numeric`, `text-decoration` (`underline`, `line-through`, both,
  or `none`; GEM Shell 2026-12-07: line-through), `-webkit-text-stroke` (0-2 px),
  `text-shadow`, `caret-color`, `::placeholder { color }`, `-gem-condense` (50-100 %), `-gem-text-size` (70-150 %).
- **Reuse the theme's fonts for most text**; a skin's own font is for what is its character (a nixie digit).
- **`font-size`, `font` and `line-height` stay yours.** `-gem-text-size` works where your CSS lets it: multiply your
  size by `var(--gem-text-size, 1)`.
- **Decorations** (`::before`, `::after`): their place (`top`, `right`, `bottom`, `left`, `inset`, `width`, `height`,
  or `-gem-anchor` with a size and `-gem-offset`), `rotate`, `z-index`, `content` (40 characters, or `""`), and a
  slot's look. A skin's replaces your own `::before` / `::after` on that slot whole.
- **Lengths that follow the text** (GEM Shell 2026-12-01): a decoration's place may be in `em`, the text's size where
  it's drawn (`top: -0.12em`, `width: 0.07em`, `-gem-offset: 0 -0.22em`): a tube drawn around a digit grows with the
  digit, where px would stay put. `text-align` (left, center, right) aligns a slot's or a decoration's text.
- **A cell's width**: `min-width` (px or em) gives a slot a least width, in the normal state, `:selected`, `:checked`
  or one of your states (`digit-cell { min-width: 0.78em; text-align: center; }` `digit-cell:colon { min-width: 0.42em; }`).
  It counts where the slot is a box: make an inline one `display: inline-block` in your CSS (it looks the same).
- **Controls** (`gem-<kind>`): GEM Shell's look first; your `gem-button` rule replaces GEM Shell's button whole (write
  what you keep too).
- **Fonts need a licence**: `-gem-license` (with `-gem-license-url`, `-gem-copyright`), else what the font declares
  (SIL OFL, Apache 2.0, Ubuntu, CC0, MIT recognised), else a text beside it (`<name>.LICENSE.txt`, `LICENSE.txt`,
  `OFL.txt`). A font that forbids embedding stops the build.
- **A family's faces** (GEM Shell 2026-12-07): several `@font-face` with the same `font-family`, told apart by
  `font-style` (an italic) or `font-weight`, are one family: `font-family: "Newsreader"` on a slot gives its text the
  roman and its italics the italic face. Each face counts in the 4 fonts.

#### Your own states, hiding, sizes and places

```html
<article data-gem-skin="timer-card" :data-gem-state="timer.status">   <!-- @slot timer-card "Timer card" states(ringing "Ringing", paused); -->
  <span data-gem-skin="digits">…</span>
</article>
```

```css
timer-card:ringing { border-color: theme(danger); box-shadow: 0 0 12px theme(danger); }
digits:ringing { color: theme(danger); }        /* a state of an element around the slot: the same */
label:paused { display: none; }                 /* hidden in that state */

@size s {                                       /* the changes at size S (ctx.size), over the rest */
    label { display: none; }
    digits { -gem-text-size: 80%; }
    @variant face digital;                      /* a skin's choice at that size: ctx.variant follows */
}
@context toolbar {                              /* sidebar, toolbar or window (ctx.place) */
    timer-card { background-color: mix(theme(surface2) 70%, theme(bg)); }
    :root { --my-glow: theme(accent); }
}
```

- **Your states**: declared on a slot with `@slot … states(…)`, or with `data-gem-skin-states` (written as is) on
  an element around slots. `:data-gem-state` (bound) holds the ones it's in now, separated by spaces ("rain night":
  two at once). 16 an element (was 8), 24 a widget (16 until GEM Shell 2026-12-07), never a built-in state's name. A label names it on the Skins page.
- **The order** (later wins): Normal, `:selected`, `:checked`, your states, `:hover`, `:active`, `:focus-visible`,
  `:disabled`.
- **`display: none`** hides a slot, **`display: revert`** shows it again: in Normal, `:selected`, `:checked` and your
  own states, on a slot a user doesn't act on.
- **`@size s|m|l`** and **`@context sidebar|toolbar|window`** hold slot rules, `:root` colours and `@variant`
  choices for that size or place (a place's win over a size's). The size is GEM Shell's `ctx.size`, from your
  `sizes`. There, `panel::after { content: none; }` takes the skin's decoration away for that size or place (a label
  that would cover the time in a toolbar row).

#### Motion (GEM Shell 2026-11-30)

```css
@keyframes flicker {
    0%, 100% { opacity: 100%; filter: brightness(100%); }
    50%      { opacity: 70%; filter: brightness(130%); }
}
@keyframes fall { from { rotate: x 0deg; } to { rotate: x -90deg; } }

tube { animation: flicker 3.2s steps(1) infinite; }               /* a loop */
timer-card:ringing { animation: pulse 900ms ease-in-out infinite alternate; }   /* while a state lasts */
tile:hover { rotate: 2deg; }                                       /* a turn: rotate, never transform */
tile { transition: background-color 120ms, translate 200ms ease-out 40ms; }   /* one per property */
cell { perspective: 400px; transform-origin: center bottom; transform-style: preserve-3d; backface-visibility: hidden; }

digit:changed { animation: bump 160ms ease-out; }                  /* when the value it shows changes */
digit:changed::before {                                            /* the old value's top half, falling */
    content: was; -gem-clip: top; inset: 0; background-color: theme(surface2);
    animation: fall 180ms ease-in forwards;
}
```

- **`@keyframes`** (16 a skin, 8 frames each: `from`, `to`, `<n>%`): a frame animates `opacity`, `filter` (brightness, blur;
  2026-12-07: sepia, grayscale, contrast, saturate), `translate`, `rotate`, `scale`, `background-color`,
  `background-position`, `border-color`, `box-shadow`, `color`, `text-shadow`, `letter-spacing`. GEM Shell renames them per skin and widget: names never meet another skin's.
- **`animation`** in any slot's or decoration's rule, any state: `<name> <duration> [<easing>] [<delay>] [<count> |
  infinite] [<direction>] [<fill>]`, 2 a rule. In the normal state it plays when the element appears (or loops); in a
  state, while the state lasts. Easings: `ease`, `ease-in`, `ease-out`, `ease-in-out`, `linear`, `steps(<n>)`,
  `cubic-bezier(…)`.
- **`:changed`**, a moment: when what a slot shows changes (its text, or `:data-gem-value="…"` when it isn't text),
  GEM Shell plays its `:changed` rule once (restarting it if the value changes again). The slot itself takes an
  `animation` only, never infinite; its decorations are drawn in full, and `content: was` shows the value before.
  `-gem-clip: top | bottom | left | right` keeps half of a decoration: one covering the slot lines up with the slot's
  own text. Slots inside a changed slot can use `:changed` too. **Your widget writes nothing for it**: it shows its
  values; the skin animates their changes.
- **`:arrived` and `:leaving`** (2026-12-02), moments too: GEM Shell plays `:arrived` when an element appears whose
  **key** your copy hasn't shown before (an item added), and `:leaving` when a keyed element goes (an item removed). The
  key is the nearest `:data-gem-key` at or above the slot: put it once on the row, beside Vue's `:key`, and every slot
  inside it arrives and leaves with it. Never on the first draw (the first keys a copy shows), nor when the same keys
  come back (a re-render, a variant, another place). A leaving element is a **copy** GEM Shell leaves where it stood
  (not clickable, a second at most) while your data is already gone: your widget waits for nothing. As `:changed`: an
  `animation` on the slot (never infinite), decorations in full; they may fade to and from 0 %.
- **`-gem-glide: <ms> [<easing>] | none`** (2026-12-02), the slot's own: when items are added, removed or reordered,
  its elements slide from where they were to their new place instead of jumping (a resize never glides). Put it on the
  row (the keyed element): what it holds moves with it. `none` turns off a glide the skin under it set.

```css
row { -gem-glide: 180ms ease-out; }
row:leaving { animation: fade-out 160ms ease-in forwards; }
star:arrived { animation: pop 280ms ease-out; }
```

```html
<li v-for="f in favorites" :key="f.id" :data-gem-key="f.id" data-gem-skin="row">
  <button data-gem-skin="pill"><span data-gem-skin="star">★</span>{{ f.label }}</button>
</li>
```
- **Moments you raise: `ui.moment(name, at)`** (GEM Shell 2026-12-07). Some moments only your data knows: a puzzle
  just solved, the stories a refresh just brought (not those a page turn shows for the first time, which `:arrived`
  can't tell apart). Say what happened, and GEM Shell holds that state on the elements a moment; the skin decides what
  shows, as for any state. Your widget names no look, no animation and no length.
  - **`<name>` is one of your states**: declare it in a `@slot` as any other (`states(solved "Just solved")`). The build
    checks it, it counts among your states, and the Skins page lists it. An undeclared name is refused (a warning).
  - **`at`**: your element, a list of them, or `{ keys }`: the elements whose `:data-gem-key` is one of them, and the
    slots inside them. Call it once they're drawn (`await nextTick()`); a key not drawn yet is looked for once more on
    the next frame. Not on screen (a hidden page): skipped.
  - **Held** 1.6 s at least, and while the animations it started run (6 s at most: a loop is cut). Raised again while
    held, it starts over. It's separate from your `:data-gem-state` (yours to bind): nothing to clear.
  - **A state that lasts** (printing, playing) stays your own binding. A moment is for "this just happened".

```css
sudoku:solved { animation: solved-glow 1400ms ease-out; }
story:inked { animation: ink-in 1200ms ease-out; }
```

```ts
const ui = sdk.ui()
watch(solved, (now, before) => { if (now && before === false && gridEl.value) ui.moment('solved', gridEl.value) })
async function refreshed(fresh: string[]) { await nextTick(); ui.moment('inked', { keys: fresh }) }
```
- **Values your widget exposes** (2026-12-02): declare them once in a `<style skin>` block, hand them to GEM Shell
  with one binding, and a skin plugs them in.

```css
@values deck "GEM Deck" {
    playing "Playing": yes/no;          /* a yes / no value is a state too: reel:playing */
    progress "Track played": 0 to 1;    /* a number in its range */
}
reel { animation: spin from(speed, 4s, 1s) linear infinite; -gem-play: paused; }
reel:playing { -gem-play: running; }                  /* stops where it is on Pause, goes on from there */
reel.left { scale: from(progress, 100%, 55%); }       /* 100 % at its low end, 55 % at its high end */
knob { rotate: from(volume, -135deg, 135deg); }
```

```html
<div v-gem-values="{ playing, progress, volume, speed }"> … </div>
```

  `v-gem-values` (on your root, or any element: it counts for what's inside it) sets each number as `--my-<name>` and
  adds or takes away each yes / no one in `data-gem-state` (your own `:data-gem-state` on the same element keeps
  working). `from(<value>, <a>, <b>)` goes in a slot's or a decoration's `opacity`, `scale`, `rotate` (in its plane),
  each of `translate`'s x and y, and a slot's animation's duration and delay; both ends stay within that property's
  range, and a value outside its declared range is held at the end. Not in a keyframe. (CHANGED 2026-12-03: a
  decoration's too: a knob's marker, `button::after { rotate: from(volume, -135deg, 135deg) }`.) `-gem-play:
  paused | running` in any state. On the Skins page each of those fields has "⚙ From a value", and Motion has
  "Animations here" (paused / going).
- **Turns and 3D:** `rotate: <n>deg | x <n>deg | y <n>deg` (±180°); the slot's own `transform-origin`, `perspective`
  (100-2000 px), `transform-style: preserve-3d`, `backface-visibility: hidden`. `transform` stays your widget's: a
  skin's turn adds to it (the Clock's hands keep turning).
- **Ranges:** a slot a user acts on keeps its states' ranges (move ±8 px, scale 95-105 %, opacity 30 % up), frames
  included; a decoration, a layer or a decor slot moves ±64 px, scales 50-150 % and fades to 0 %.
- **Quiet:** a hidden view runs none. **GEM Shell's Motion setting** (Settings ▸ Motion, 2026-12-13) governs them:
  Reduced keeps a skin's fades and colour changes and drops what moves (move, scale, turn, a picture sliding, glides);
  None ends every animation and transition at once. Your own CSS follows it through `@media (prefers-reduced-motion)`
  (GEM Shell starts WebView2 with the setting), and code reads `sdk.prefs().motion`.
- **Your widget never depends on motion:** it must be right with no animation at all.

#### Mistakes, limits, watch mode

- **A mistake stops the build** with its file and line (`widgets/clock/ClockFace.vue:71: …`): an unknown slot,
  colour, group, variant or option, a property a skin doesn't read, a value out of range, a colour declared twice.
- **The limits are GEM Shell's**, in `tools/skin-limits.json` (a copy of GEM Shell's
  `GExplorer/Defaults/skin-limits.json`: bring it over with the typings). Borders 0-8 px, corners 0-256 px or 0-50 %,
  4 shadows, 4 layers, move ±8 px, blur 0-8 px, transition 0-400 ms, brightness 50-150 %, opacity 30-100 %, scale
  95-105 %, outline 1-4 px (offset -16 to 8), glow 1-16 px, gradients of 2-8 stops, a layer's tile 1-1024 px; sepia and
  grayscale 0-100 %, contrast 50-150 %, saturate 0-200 %.
- **Skin files** (`skins/<name>.skin.css`, the same language, each built into a `.gemskin` beside it): a skin replaces
  the default skin's look slot by slot. **`@base default;`** at the top (2026-12-07) builds it over the default instead:
  the widget's `<style skin>` blocks first, then the file's rules, merged field by field per state, the default's fonts,
  pictures and keyframes kept (and nameable). Write only what changes.
- **No block anywhere**: no default skin; your widget looks as its scoped CSS draws it. A default skin needs a slot or
  a variant.
- **Watch mode** rebuilds when a block or a picture in `skin-assets/` changes.

### Skin names for the parts other widgets draw for you

A part another widget draws for a point you consume (Weather's moon phase in the clock: `sdk.parts()`) is that
widget's code, so you declare its skin names **on the point**, in `entry.ts`; every provider tags its elements with
them (`data-gem-point-skin="tile"`), and your skins dress them, whoever drew them:

```ts
consumes: [{ point: 'gem.clock.contribution', multiple: true,
             skin: { tile: { kind: 'frame', label: 'Contribution', slice: 6 },
                     ring: { kind: 'image', label: 'Ring', size: '16-96' } } }]
```

- `kind` `'image'` (the default) or `'frame'`; `label`, `size` and `slice` as the tags'. Written as is (the build reads
  `entry.ts` without running it). 8 points with skin names, 16 names each, 64 slots in all with your own.
- **Providing** a part for someone else's point: tag your elements `data-gem-point-skin="<name>"` with the point's
  names; your own skin never reaches your parts.

### Glass you draw yourself

The theme's glass, for a surface of your own that isn't a colour group:

| Variable | What |
|---|---|
| `--gem-glass-tint-pct` | how much of the surface's own colour shows (a percentage, 20 to 90) |
| `--gem-glass-frost` | the blur of what's behind (`backdrop-filter: blur(var(--gem-glass-frost))`) |
| `--gem-glass-glare` | the soft highlight across the top (an image: `background-image`) |
| `--gem-glass-edge` | the thin bright line inside the top edge (a colour) |

## Code colours (`--gem-code-*`)

GEM Shell 2026-11-18. A code editor or highlighted code should use the theme's code colours (Appearance ▸ Widgets ▸
Code), so every token stays readable in every theme, light ones included. Each one is checked on `--gem-code-bg`.

| Variable | For |
|---|---|
| `--gem-code-bg`, `--gem-code-fg` | the editor's background; plain text |
| `--gem-code-keyword` | keywords (`const`, `if`, `import`) |
| `--gem-code-string`, `--gem-code-number` | strings; numbers |
| `--gem-code-comment` | comments |
| `--gem-code-function`, `--gem-code-type` | function names; types and classes |
| `--gem-code-property`, `--gem-code-variable` | properties; variables |
| `--gem-code-operator` | operators and punctuation |
| `--gem-code-invalid` | errors |

(GEM Forge's CodeMirror highlight style is built on them.)

## Your widget in Appearance's preview

GEM Shell 2026-11-18. Appearance's stage shows a **real copy** of your widget, with real data, at each size, while the
user changes its colours.

- **`sdk.inPreview()` is true there.** Show sample content if you'd have nothing to show, such as a player's example
  playlist.
- **`preview.config` in entry.ts** gives the preview copy its own starting config, over your `defaults`:
  `preview: { config: { data: { … }, view: { … } } }` (type `WidgetPreviewDecl`).
- **Allowed there:** reads, media, your own view and state, menus and questions, reading settings.
- **Everything else rejects with `code: 'E_PREVIEW'`**: opening, navigating, writing, moving, deleting, messaging,
  jobs, the network. Catch it like any refusal. The stage tells the user what was stopped ("Not in the preview:
  opening D:\").
- **Explorers and `instance: 'global'` widgets aren't previewed.**

## GEM Shell's file preferences

Hidden and protected files are the user's choice for every widget alike (Settings ▸ Files & drives, 2026-10-31),
not each widget's. Read them with `sdk.prefs()` (read-only, reactive) and pass them to your listings:

```ts
const prefs = sdk.prefs?.()
const filter = computed(() => ({
  kinds: ['dir', 'dirLink'],
  ...(prefs?.showHidden ? { showHidden: true } : {}),
  ...(prefs?.showProtected ? { showProtected: true } : {}),   // honoured only while the user shows them
}))
watch(filter, () => reopen())   // the user changed them: list again
```

GEM Shell lists them on your widget's page ("Set by GEM Shell") when your widget follows them.

## Image storage

**Formats:** GEM Shell reads JPEG, PNG, GIF, BMP and TIFF, and also **WebP, AVIF and HEIF** (GEM Shell 2026-11-22: it
decodes those in a separate worker process, so a crafted file can't harm it). Whatever comes in, you get a **JPEG or
PNG** back (`format`), re-encoded with nothing of the original file carried over. So **serve JPEG when you can choose**
(your own server, an API's size option): it's read directly, nothing to convert. SVG is never read (it can hold scripts).
This holds for every way in: `mediaImageCreate` (files, bytes, urls) and `sdk.pageData().image()`.

`sdk.mediaImageCreate(…, { storage })` keeps images in one of two places (Settings ▸ Widget storage shows both):
- `'cache'` (the default): **made again when needed**. Gone when unused for 30 days, beyond your room (500 MB), or
  when the user clears it. Right for anything you can fetch or decode again (posters, thumbnails).
- `'persistent'`: **kept until you delete it** (`mediaImageDelete`). Counts against your quota (200 MB). Right for
  what can't be made again (a frame the user picked, an edited cover).

Need more? Declare it in `entry.ts`; the user sees the reason on your page:

```ts
storage: {
  assets: { mb: 1024, reason: 'Covers you pick for your films' },   // asked once, the first time you need it
  cache:  { mb: 1500, reason: 'Posters of your whole library' },     // not asked (at most 2048)
},
```

The user can't resize these (your logic may count on them), only see them and clear your cache: expect a cached
URL to stop working, and make the image again.

### A picture's focus (cropping around faces)

A picture shown cropped (`object-fit: cover`) is cut at its centre by default, and a face near an edge is lost. Ask
GEM Shell for the picture's **focus** and keep it in view (GEM Shell 2026-12-07):

```ts
const image = await sdk.mediaImageCreate!({ type: 'url', url }, { width: 640, focus: true })
// image.focus: { x, y, from: 'faces' | 'detail', faces: [{ x, y, width, height }] }   (all in % of the picture)
```

```vue
<img :src="image.url" :style="{ objectFit: 'cover', objectPosition: image.focus ? `${image.focus.x}% ${image.focus.y}%` : undefined }">
```

- `from: 'faces'`: the faces found by the system's own face detection, on this computer (Windows' built-in detector;
  none yet on Linux), the larger counting more; each face's box comes in `faces`, largest first.
- `from: 'detail'`: no face found: the picture's busiest part (edges, skin tones, strong colours).
- Looked at once and kept with the image: a cached image asked again answers at once. Absent when the picture
  couldn't be read, and on older shells (the centre then, as before).
- Ask for the **whole** picture (one side, or `fit: 'contain'`) and let your page crop it: with `fit: 'cover'` and both
  sides, GEM Shell has already cut it at the centre.

## Shared libraries (a suite of widgets)

Code several of your widgets share (components, CSS, helpers, an animated logo…) lives **once** in
`shared/<name>/` and is **bundled into each widget** that imports it. Change it once, then rebuild the widgets that
use it:

```
npm run build -- --lib library-ui        # every widget importing it (directly or through another library)
npm run test  -- --lib library-ui        # shared/library-ui/tests/*.test.ts
```

A library is a folder with a `library.json` and an `index.ts` (its public face):

```
shared/library-ui/
  library.json   { "name": "library-ui", "version": "1.0.0", "licence": "PolyForm-Noncommercial-1.0.0",
                   "description": "…", "uses": ["gem-logo"] }
  index.ts       export { default as MediaShelf } from './MediaShelf.vue' …
  tests/         *.test.ts (optional)
```

```ts
import { MediaShelf, LibraryCase } from '@shared/library-ui'
```

- Import the library by name (`@shared/<name>`), never a file inside it: export what you need from its `index.ts`.
- A library imports `vue`, `gexplorer/widgets`, npm packages, its own files, and the libraries listed in its
  `uses`. Never a widget's files. The build refuses the rest, and loops between libraries.
- Each build says what it carried (`media-library carries library-ui 1.0.0`). Bump `version` when you change a
  library, so you can tell which build has which.
- Every widget stays **one file**, and GEM Shell's identity hash covers it: a library changes nothing about
  approval, and a change to it reaches a widget only when that widget is rebuilt (and updated). A few KB repeat
  across bundles; that's expected.
- Prefix a library's CSS classes (`.lib-library-ui-…`, or the suite's own prefix): its styles then never clash with a
  widget's.
- `npm run watch -- <type>` rebuilds a widget when a library it imports changes too.
- A suite kept in another repo can publish its library as an npm package instead: the build bundles npm packages
  the same way (and records their licences for the About page).
- An older `import … from '../../shared/x/…'` still builds, with a warning: switch it to `@shared/x`.
- What every widget should do the same way (hidden files, the listing filter, the clipboard, prefs) is the SDK's,
  not a library's.
- **A library's look is its widgets'.** A component of a library may hold a `<style skin>` block, as a widget's: every
  widget wearing it (`@look <name>;` in one of its own blocks, above; CHANGED 2026-12-04: was every widget importing the
  library) collects it into its own default skin, under its own blocks, so a suite's widgets get one look from one
  source and each its own materials. Its pictures and fonts are files of the library's folder
  (`shared/<name>/skin-assets/`). The slots it declares are tagged in the library's templates (or the widgets': the
  store's wall is each shop's root); the widgets share them, so a skin made for one fits the others: name a skin family
  there (`@family`, above) to let them wear each other's. The Game Shop and the Video Club wear library-ui's.

## Keys

What a widget does with keys (the key mapper, 2026-10-24):

- **Actions are commands.** Declare them in `entry.ts`:
  `commands: [{ id, name, description, keys?, whileTyping? }]` (`WidgetCommandDecl` in
  `types/widgets-sdk.d.ts`), and expose `onCommand(id)` from `Widget.vue`
  (`defineExpose({ onCommand })`). The host calls it when one of the keys is pressed while your
  widget has the user's focus (they clicked in it, or Tabbed into it). The user sees every command,
  with its description, in GEM Shell's Keyboard shortcuts page and can change its keys: write the
  description for them, plainly.
- **Under the mouse:** `when: 'hovered'` on a command also runs it for your widget while it is under the
  mouse, without the focus (for parts a click opens instead of focusing, as Favorites' pills: F2 renames
  the hovered folder). Find what is hovered in `onCommand` (`el.querySelector('[data-x]:hover')`).
- **Defaults:** at most 2 keys per command. A key the shell's own commands use (Ctrl+W, Ctrl+T,
  Alt+←...) is refused as a default: the user may still bind it to your command.
- **Mouse gestures are listed too (2026-11-02).** What your widget does with the mouse (Alt-drag to draw,
  a right-drag to erase) isn't a command, but the user should find it where the keys are. Declare it:
  `gestures: [{ id, name, description, input: 'Alt+Drag' }]` (`WidgetGestureDecl`). It shows in Keyboard
  shortcuts and the cheat sheet with a mouse mark, and can be starred. It isn't rebindable and GEM Shell
  never runs it: your code reads the pointer, whose modifiers stay real.
- **Buttons show their keys.** A button that does what a command does: `v-gem-command="'play-pause'"`
  (no `@click`). A click runs `onCommand('play-pause')`, as the key does, and the tooltip shows the
  command's name, its description and the keys the user chose; it follows their changes. Give your own
  texts with `v-gem-command="{ id: 'play-pause', content: 'Pause' }"` (`detail: ''` leaves the description
  out). A button with its own click: `v-gem-tooltip="{ content: 'Remove', command: 'remove-track' }"`
  adds only the keys. Elsewhere (a canvas, a status line): `sdk.keys!().of('play-pause')` and
  `onChange`. Don't write a key in a text yourself: the user may have changed it.
- **Shortcut keys are the shell's to see (2026-10-29).** Your code never sees a shortcut combo on a
  key event: Ctrl / Alt / Meta + a key, the F-keys, and Delete / Insert outside a text field read as
  nothing (`key` is `'Unidentified'`, no modifiers, `getModifierState()` false). Declare a command
  instead: the user sees it and can change its keys. Still yours to read: a modifier pressed alone
  (hold Ctrl to show something), any key without Ctrl / Alt / Meta (typing, type-ahead, Enter, Escape,
  Tab, Space, Backspace, arrows, Home / End, Page Up / Down, with or without Shift), Ctrl + an arrow /
  Home / End / Page Up / Page Down / Space (a list's conventions), and AltGr characters in a text
  field. Typing works as always. `npm run build` warns about a line that tests a modifier with a
  shortcut key.
- **Keys you don't use: leave them alone.** No `preventDefault` / `stopPropagation` on a key your
  widget does nothing with: the shell may act on it (Escape backs out one level: your selection
  first, then the focused pane).
- **A control's own keys stay yours**, without a command: arrows / Home / End / Enter in a list
  that has the focus, typing in a field. Listen to them on your own elements, not the whole
  document: on `document` they would take keys from every other widget and the shell.

### Press and hold (`ui.hold`, GEM Shell 2026-12-11)

GEM Shell has one press-and-hold: the primary button down for `ui.holdMs` (300 ms) without moving more than 6 px. Its
dock and its ◀ / ▶ history lists use it; use `ui.hold` for yours, so a hold feels the same everywhere:

```ts
const hold = ui.hold?.((e) => startMoving(e))   // e: the pointerdown that started it
// <div v-on="hold?.on ?? {}" @click="!hold?.consumed() && open()">
```

`consumed()` is true once, for the click that ends a hold (so the hold doesn't also open). A drag can start from the
pointerdown's coordinates (a sortable's `startDrag(i, e)`).

## Work in a dialog: asking before it's lost (GEM Shell 2026-11-16)

Every GEM Shell dialog that holds work (Power Rename's rules, a menu item being built, launch profiles) asks the
same question before that work would be dropped by Cancel, ✕, Escape or a click beside it: **Keep editing /
Discard**, plus **Save** where saving from there is safe. Closing GEM Shell lists those dialogs with the pages'
unsaved changes. Your message boxes get the same with `unsaved`:

```ts
await sdk.ui!().messageBox({
    title: 'New station',
    content: [{ type: 'input', id: 'name', label: 'Name' }, { type: 'input', id: 'url', label: 'Stream URL' }],
    buttons: [{ label: 'Cancel', cancel: true }, { label: 'Add', id: 'add', default: true, requires: 'url', onClick: add }],
    unsaved: { dirty: values => !!(values.name || values.url), save: 'add' },
})
```

- `dirty(values)`: true while there is work; `values` are the content items' values as they are now. Read refs or
  `values` so it's reactive (GEM Shell watches it to know, when it closes, that something would be lost).
- `save` (optional): the id or label of your button that saves. The question presses it (its `onClick` runs; a
  `{ failed }` keeps the box). Leave it out when saving does something the user should click for themselves
  (renaming, deleting, sending): the question then offers Keep editing / Discard only.
- Use it where losing the work would hurt, not for a one-field prompt.

## Drawing outside your box (GEM Shell 2026-10-31)

A widget draws **inside its own box**. Anything outside it goes through GEM Shell, which frames it
and names your widget: `sdk.ui().menu(...)` (a menu of choices), `sdk.ui().openPopover(...)` (your
own component in a panel the shell places and keeps on screen), message boxes.

What GEM Shell does at run time:
- **Your box contains you.** Nothing you render paints outside it; `position: fixed` inside it is
  relative to your box, not the window.
- **Your overlay layer** (`inject('widgetOverlay')`, where a `<Teleport>` of yours lands) draws under
  every shell dialog and is clipped to your box plus 24 px (never over the title bar): what you put
  there paints and takes clicks there only. A `<Teleport>` of yours lands there whatever its `to`
  says, unless `to` is an element of your own (your box, a GEM Shell slot inside it like the pane
  header, your layer, your popovers). In your popover's content (`openPopover`) it stays where it
  is, in the popover, unless it targets one of those.
- **Refused** (nothing happens, a line in the security log and a notice naming your widget): your
  code inserting into the page's `<body>` / `<html>` (`appendChild`, `append`, `insertAdjacentHTML`,
  `innerHTML`...), `document.write`, a modal `<dialog>` (`showModal`), a popover (`showPopover`).
- **Keys**: a `keydown` / `keyup` / `keypress` / `input` / `beforeinput` listener you add on `window`
  or `document` only sees the keys typed in your own box (or, with nothing focused, the keys pressed
  after the user last clicked in your widget). It never sees what is typed in the path bar, another
  widget or a shell field.
- Not a wall: widgets share one page. The official repo's review reads the code for the rest.

**Menus that open menus** (GEM Shell 2026-10-31). `openPopover` with an anchor inside one of your
open popovers (a row of a menu you opened) opens a **child level** next to it: the parent stays, a
new child of the same parent replaces the previous one, closing a level closes those under it, a
click in any level counts as inside the chain, Esc closes the deepest (8 levels at most). Drag and
drop between levels works: they are all your elements. `parent` overrides the guess: one of your
popover handles (a child of that one) or `null` (a top-level one; your others close).

```ts
// a folder row inside the first menu: its sub-folder opens beside it
ui.openPopover({ anchor: rowEl, component: FolderMenu, props: { folderId }, placement: 'right' })
```

A child level placed `'right'` / `'left'` sits against its parent's edge, at its row's height, never
over the parent. **Hover submenus**: `hover: true` on a child level lets it open on a hover (no
fresh click needed while the pointer is over your popover) and closes it by itself once the pointer
has been off it, its children and its parent for a moment; opening it again on its row leaves it open.

**Your look.** `openPopover({ ..., style })` restyles the frame: `background`, `color`,
`borderColor` (CSS colours or theme variables), `borderWidth` (0–3), `radius` (0–16), `shadow`
(`'none' | 'small' | 'normal' | 'large'`), `padding` (0–16). Size, position, stacking and the close
rules stay GEM Shell's; a `'center'` panel keeps GEM Shell's frame and title (your widget's name).

**Your skin on the frame** (GEM Shell 2026-12-07). A popover's content already wears your skin and colours; a
`'center'` dialog now wears them whole (its frame and title bar too). Name slots of your own skin for the frame to
wear: `skin: { frame, title }` (`frame`: the dialog, or the popover beside its anchor, over `style`; `title`: the
`'center'` title bar, your widget's name in its colour). Declare them with `@slot` like any other: the build counts a
slot named there as tagged, in a component or in a `.ts` file (a composable opening it). Write the names as is (string
literals), as in a template. GEM Shell's ✕ stays its own.

```ts
ui.openPopover({ anchor, component: PictureViewer, placement: 'center', skin: { frame: 'viewer', title: 'viewer-title' } })
```

**Drag ghosts.** A drag that leaves your box can't show your own ghost element (clipped, or refused
in `<body>`). Ask GEM Shell for one at the start of the drag, while the user holds the button they
pressed in your widget:

```ts
const ghost = ui.dragGhost?.({ label: fav.label, icon: '★', offset: { x: 12, y: 8 },
                               style: { background: 'var(--surface-1)', borderColor: 'var(--accent)' } })
// it follows the pointer and closes by itself on release; ghost?.close() if your drag ends otherwise
```

Text only (label and sub-label 80 characters, icon 4); `style` takes colours and a radius. It is
hidden while GEM Shell asks the user something. While the button stays held, your widget's gesture
lasts (a menu you open by hovering a folder during a long drag is allowed).

**Windows** (GEM Shell 2026-11-05). Something the user keeps open while working elsewhere (details of a
file, a small tool) goes in a window GEM Shell frames: its header is GEM Shell's ("<your widget's name> —
title"), the drag handle, with **Fold** (into the operations tray: a card with Show and Close) and **Close**.
It stays until closed, your instance removed, or Escape in it; several at once (8 per instance); kept on
screen and under GEM Shell's dialogs. Open one as a popover: right after the user's own click or key in
your widget, while on screen.

```ts
const win = ui.openWindow?.({ component: Details, props: { path }, title: name, width: 420, height: 520 })
// win?.setTitle(...), win?.update({ ...allProps }), win?.fold(), win?.show(), win?.close()
```

`anchor` (an element of yours) opens it beside that element, else it is centred (cascading). Off by
default: `resizable: true` (a corner grip) and `remember: '<key>'` (its place, and size when resizable,
kept across restarts). The component gets `props.close()` and `inject('widgetSdk')`; a click in it counts
as your widget's own gesture (it may `sdk.reveal`, open a menu...).

**A card of yours while it's folded** (GEM Shell 2026-12-24). `card: MyCard` shows your component in the window's card
in the operations tray while the window is folded, under GEM Shell's title, Show and Close: 72 px high at most, in
your skin's colours, with the window's props, `props.show()` (back from the tray) and `inject('widgetSdk')`. GEM Deck's
shows the music live with its buttons (`widgets/gem-deck/DeckCard.vue`).

**Your widget itself in a window: `ui.popOut`** (GEM Shell 2026-12-24). Declare `contexts: { window: { layouts: [...],
card?: MyCard } }` in entry.ts and `ui.popOut?.({ width, height, title? })` (right after the user's click, while on
screen) moves this placed copy into a window of its own: the same copy, its state, jobs and music go on, drawn in the
window context (`useGemContext().place === 'window'`). Its place shows that it's in its window (Show it, Bring back:
GEM Shell's); closing the window puts it back. Its place and size are remembered; it isn't kept across a restart (it
starts in its place). Refused (false) for a global widget, one following a pane, or without `contexts.window`. GEM
Deck's ⧉ is the example.

**A new copy in a window: `ui.onOpenInWindow`** (GEM Shell 2026-12-24). A sidebar widget declaring `contexts.window`
gets GEM Shell's **Open in a window** on its header's menu: a NEW copy in a window of its own (two copies; the window's
goes when it closes). `ui.onOpenInWindow?.(fn, { label?, width?, height? })` names the item ("Play in a window") and
hands the new copy fn's result (plain data, 16 KB), read there as `sdk.window().relay`. GEM Deck's is the example: its
queue and place go to the window, the sidebar deck empties and stops.

**Saving what a window edits.** `saveFooter: true` puts GEM Shell's Discard / Save footer at the bottom,
always (greyed while nothing changed), for the whole window: register one draft covering everything your
window edits, every tab, and nothing changes before Save:

```ts
// in the window's component
props.setDraft?.({ dirty: () => changed.value, save: async () => { await apply() }, discard: () => reset() })
onBeforeUnmount(() => props.setDraft?.(null))
```

`save` throws to keep the changes (the footer shows its message). Closing the window with changes asks
Save / Discard / Stay; Ctrl+S saves the window that has the focus; GEM Shell's own close question lists it.

**Properties, for file explorers** (GEM Shell 2026-11-05). Any widget shows the Properties of files with
`ui.showProperties?.(paths, { count?, folder? })` (right after the user's click or key in it): a file explorer
draws them. GEM Shell's Properties entries (in your file menu, and in other widgets' file menus) go the same
way. The explorer draws the window: register
with `ui.onPropertiesRequest?.(req => ...)` (explorers only: `role: 'explorer'`), and unsubscribe on
unmount. `req`: `{ paths, count, folder, from? }` (a sample of paths when many: `count` says how many;
`folder`: the folder shown; `from`: the widget whose menu asked). The user's click counts as yours, so
`openWindow` works right away. The data, read as your widget: `sdk.fsProperties(paths)` (Metadata),
`sdk.mediaInfo(paths)` (Media: now also bitrates, frame rate, codec, channels, camera, exposure...),
`sdk.fsHash(path, { onProgress })` → `{ result, cancel() }` (Read), `sdk.fsSetAttributes(path,
{ readOnly?, hidden? })` (Write). A folder's size isn't read yet: it comes with GEM Shell's indexer. The
GExplorer's window (`widgets/items/PropertiesWindow.vue`, Alt+Enter) is the example.

**The music as numbers, for visualizations** (GEM Shell 2026-12-24, Media). `sdk.mediaVisual()` → `{ read(),
close() }`: call `read()` each frame (`requestAnimationFrame`) for `{ bands, wave, level, bass, mid, treble, beat,
bpm, t, playing }` (64 bands 0-1, 256 waveform samples -1..1, `beat` 1 on a beat falling to 0 over 200 ms, `bpm` 0
while unsure). Only your own widget type's music: another widget's, or nothing playing, reads as silence
(`playing: false`). You never get the sound itself. `close()` when your view goes (it's closed with your widget
too); once every reader is closed, GEM Shell stops listening.
`sdk.mediaVisualization(canvas, viz)` (2026-12-24): GEM Shell draws a visualization on your `<canvas>` from the same
music: one of GEM Layer's (`'bars'`, `'scope'`, `'rings'`, `'tunnel'`, `'cover-glow'`) or your own `.gemviz` object
(layers, a trail, and numbers that follow the music, such as `"0.25 + beat * 0.05"`: GEM Shell's
`docs/design/design-2026-12-24-visualizations.md` and `src/viz/gemviz.ts` list it all). A file that doesn't pass the
check comes back as `{ error, errors }`. GEM limits flashing to 3 a second and follows reduce motion; `setTrack({ title,
artist, pos, len, cover })` feeds its text layers and cover; `stop()` when your view goes. GEM Deck 1.8.0 is the
example (`Visualizer.vue`).
`sdk.mediaWallpaper(viz)` (2026-12-24): the same visualization as GEM's temporary wallpaper, behind the hubs wherever
the wallpaper shows, while your own music plays (paused: the wallpaper fades back). Right after the user's click (a
choice in your `ui.menu` counts). Dimmed for reading: GEM's tray card has the user's Dim slider and Stop. One at a time
for all of GEM, never saved; the handle's `on` says whether it's still there. GEM Deck 1.10.0's visualizer menu
(right-click ▸ On the wallpaper) is the example.
`sdk.visualizations()` (2026-12-25): the visualizations you may draw, GEM Layer's first, then the user's own (the
`.gemviz` files they added in GEM: Appearance ▸ Visualizations, or by opening one from GEM Files), each
`{ id, name, author, description, license, mine }`. Pass the id to `mediaVisualization` or `mediaWallpaper` (yours are
`'mine:<id>'`). Read it again each time you show a choice: the user adds and removes theirs. GEM Deck 1.13.0's
visualizer lists every look in its right-click menu.

**Permissions** (GEM Shell 2026-11-05). The same words on Windows and Linux: No access, Read, Read & run,
Read & write, Full control (`special`: a mix none of them says, sent back as it is). Reading needs Metadata:
`sdk.fsPermissions(path)` → `{ owner, group, entries, inherits, yourAccess, unixMode, features }` (`entries`:
`{ who, level, deny, inherited, appliesTo, rights, inheritanceFlags, propagationFlags }`; `features` says what
this drive can do: `supported`, `addPrincipals`, `deny`, `inheritance`, `changeOwner`, `search`, `unixBits`).
Changing them needs the **Permissions** capability (declare it with a reason; the user grants it per item or
folder, never "This file" only): `sdk.fsSetPermissions(path, { entries?, ownerId?, inherit?, unixMode? })`.
`entries` are the item's EXPLICIT rows as wanted (they replace them; inherited rows are its folder's). GEM Shell
itself asks before a risky change (your own access going down, Everyone getting write, inheritance off) and
offers "Retry as administrator": `E_CANCELLED` means the user kept them. People and groups:
`sdk.searchPrincipals(query, forPath)` → `{ items, directoryUnreachable }` (an empty query lists the built-in
ones; a domain that doesn't answer in time is said, not waited for) and `sdk.resolvePrincipal(name, forPath)`
for a typed `DOMAIN\name`. Ask GEM Shell's risk question when the user MAKES a choice:
`sdk.confirmPermissionChange(path, wholeDraftChange)` → `false` means "Keep them as they are": undo that last
choice only (accepted risks aren't asked again at Save). A refused owner fails with `E_INVALID_OWNER` and
`err.part === 'owner'` (nothing is written). Windows ADDS UP allowed rights (the folder's, the groups', the
item's): an allowed row at `none` takes nothing away; to mean "No access" there, write a denied row at `full`
(GExplorer does, and says so). Simpler (GEM Shell H4c-6): the model's `people` gives one line per person (their real
access, `fromFolder`, `setHere`, `lowered`), and a change's `people: [{ principalId, level | null }]` sets their real
access: GEM Shell writes the rows it takes (lowering below the folder's denies the difference; `null` puts them back
to the folder's); `ownerChoices` lists who may own the item without administrator
rights (others: tag them "needs admin": Save offers "Retry as administrator"). Linux shows three rows (owner, group,
everyone else) and the mode: UNTESTED until GEM Shell's Linux port. GExplorer's Permissions tab (`PermissionsTab.vue`, `permissionsDraft.ts`,
`PrincipalPicker.vue`) is the example: a draft saved by the window's footer with the rest.

**The packaging check.** Every `npm run build` / `watch` first reads your widget's sources and
styles (and the shared libraries it imports) for these:

| Rule | Level | What it finds |
|---|---|---|
| `page-root` | error | `document.body`, `document.documentElement` |
| `top-layer` | error | `showModal()`, `showPopover()`, `togglePopover()`, `<dialog>`, the `popover` attribute |
| `iframe` | error | an `<iframe>` |
| `eval` | error | `eval(...)`, `new Function(...)` |
| `page-keys` | error | a key / input listener on `window` or `document` (`addEventListener`, `onkeydown = ...`) |
| `teleport` | warning | `<Teleport to=...>` |
| `fixed` | warning | `position: fixed` |
| `vue-app` | warning | `createApp()`, `createSSRApp()`: a second Vue app |
| `shadow` | warning | `attachShadow()` |

An **error stops the build**. Change the code, or, for a case you can explain (the repo's review
reads it), allow the rule in `widgets/<type>/review.allow.json`:

```json
{ "allow": { "page-keys": "Queue keys after a click in the player (GEM Shell scopes them to it)." } }
```

(a reason of at least 15 characters per rule), or for one build only: `npm run build -- <type>
--allow <rule>`. The findings, what was allowed and why go to `dist/reviews/<type>.json` (next to the
build: `dist/runtime-widgets/<type>/` holds only `index.js`). After the build the bundle is read too:
an error rule found only in `index.js` (a bundled npm package) is listed as a warning. Comments are
not read.

## Credits and licences

GEM Shell's About page (Settings → About GEM Shell → Widgets) lists every widget with what its
`entry.ts` declares: `license` (the widget's own, an SPDX id), `about` (Markdown) and `credits`
(`{ name, text?, url?, logo? }`: data sources, services, artwork; `text` is Markdown). The types
and limits are `WidgetCreditsDeclaration` in `types/widgets-sdk.d.ts`. The build adds `notices`
itself: the licence of every npm package bundled into `index.js` (`tools/notices.mjs`), and warns
about a package with no licence or no LICENSE file.
