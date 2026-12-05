# GEM Corkboard

Sticky notes on a cork board, for the GEM Shell grid (a quarter of the screen or less) and the sidebar.

**0.6.0 (2026-12-04): its look as a skin, more motion** (GEM Shell's `claude/corkboard-conversion-design.md`)
- **The board's look is GEM Shell's skin** (`BoardApp.vue`'s `<style skin>`, the default skin): the surface (a layer,
  `.cb-surface`, fading with Widget backgrounds), the bar, the stacks (their paper and tape), the pictures (the
  prints), the groups, the pins. Each is on the Skins page; Customize has the frame's colours (the theme's). The board's
  surface, a paper's and a pin's colours stay your choices (data colours the skin paints with); paper stays
  paper-coloured in every theme.
- **Handwriting in Caveat** (SIL OFL 1.1, `skin-assets/`, carried by the skin): it was Windows' Ink Free / Segoe
  Print, which a skin can't carry and Linux doesn't have.
- **Motion** (the skin's; nothing with "reduce motion"): a picture pinned drops onto the board, its pin pressed in, and
  swings once on it; a new stack lands; a note added nudges its stack; a card dropped after a drag settles; one taken
  off loses its pin and lifts away (the store takes it off 0.28 s later: `desk.leaving`); turning the page slides the
  cards in; a new tab slides into the open stack.
- The open stack, the picture view, the pad and the dialogs keep their own controls and look (areas: `corkboard.css`).
- 0.6.1: a handwritten line that clips (a stack's name, a group's, the board's…) keeps a little room at its end: Caveat
  leans past its own box and its last letter was cut.
- The chrome's colours are the skin's (`var(--my-text)`, `--my-accent`…: the `--cb-fg` / `--cb-accent` aliases are gone).

**0.5.0 (2026-11-22): the pad, and every copy in step**
- **A quick-note pad** (`Pad.vue`): a small notepad you tear pages from.
  - **Sidebar:** the pad (📝) by default; the header's layout button switches to the **full board** (▦), and the pad's ▦ too. The full board in the sidebar has a height of its own now (it showed only its bar: the sidebar sizes a widget to its content, and the board has none of its own).
  - **Toolbar:** a 📝 button; the pad opens in a popover under it.
  - **Send to…** lists the Corkboards (each by its place and its boards: "Home hub: General, Ideas"), then a board, then its stacks, and **New stack…**. The page goes in as a new note at the end of that stack, the stack's open note. The pad then shows a fresh page, and its button says **Send to <stack>**: one click (or **Alt+Enter**, *Pad: send the page*) sends the next page there; ▸ chooses another. With one Corkboard, its boards are listed straight away.
  - **Open…** (▤): any note of any board, kept in the pad. It is the same note as on the board, live both ways: what you write in one shows in the other (never under your caret: once you leave the line). ← goes back to your own page; a note deleted on its board closes there.
  - The page not sent yet, the last stack and the note kept open are the copy's own, kept after a restart. Pictures go on the board itself (the pad says so).
- **The desk is GEM Shell's copy data** (`sdk.instanceData()`, its live document `desk`): one object for everything showing it in the page (the board and a pad holding one of its notes: an edit on one is on the other at once), saved by GEM Shell shortly after a change and when the page hides, caught up when the window comes back if another window saved a newer one. **A removed Corkboard keeps its notes:** Add widget ▸ Removed shows it (its board, read-only, and "3 boards, 42 notes": entry.ts `preview.summary`), places it again with them, or deletes it when you say so.
- **The pad's lists are GEM Shell's** (`instanceData().copies()`: the Corkboards placed now, by their place's name: "Home hub", "Sidebar"), the ones with boards. A removed one isn't offered.
- **Your 0.4 boards** (`desk-<sourceId>` documents) are brought in once, the first time each Corkboard opens (TEMPORARY, `store.ts` load `legacy`). The old documents stay in `config/corkboard/`: delete `desk-*.config.json` and `corkboard-directory.config.json` there once your boards show.
- **Delete by hand:** `deskHub.ts`, `hubCore.ts`, `directory.ts`, `tests/deskHub.test.ts` (GEM Shell does their work now).
- `Widget.vue` only chooses the face now; the board is `BoardApp.vue` (the old `Widget.vue`).

**0.4.0 (2026-11-21): board and stack files are archives**
- A `.gembrd` / `.gemstk` file is now a zip archive: `corkboard.json` (the board or the stack, `corkboard: 2`) and its pictures as files (`pictures/1.webp`…, WebP when that's smaller; a picture used twice is stored once). The JSON names each picture (`pic`) instead of holding it as base64 text.
- **Why:** the "Blocked: something in GEM Shell tried to load a connection from app/data" of the security log was a `data:` address being fetched (the log showed it as `app/data`: see GEM Shell's `shell-changes-2026-11-21-csp-scheme-names.md`). No picture travels as a `data:` address in a file any more, and the files are about a quarter smaller.
- **Larger boards:** a file opens up to **256 MB** (it was 8 MB, the text reader's limit); the archive is read with limits (entries, sizes, checks), and a damaged or foreign one is refused with a message.
- **Older files are no longer read** (JSON text with the pictures inlined), nor a Corkboard copy pasted as text (nothing has made one since 0.2.3): there were no users yet. Such a file is refused with a message; pasted text becomes a note, like any text. A file is still added as a **separate copy**.
- New `zip.ts` (no imports; `tests/zip.test.ts`: `node --experimental-strip-types --test widgets/corkboard/tests/zip.test.ts`). Windows' own "Extract all" opens a `.gembrd` renamed `.zip`.

**0.2.5 (2026-11-06), after Guillaume's notes:**
- **A finer board.** The cells are half as wide and half as high as before, so a stack or a picture can be any size from **one small cell to a whole page** (it was 2 × 2 at most), in finer steps. A board can have a page of the hub to itself.
  - A small stack shows only its **name**, as much of it as fits, with the whole name in the tooltip; a tiny one, its initials. What a card shows depends on its own size now, not the board's.
  - New stacks, groups and pictures are 2 × 2 (one cell of 0.2.4). Groups keep that size.
  - Your boards are converted once when the Corkboard opens: every cell of 0.2.4 becomes 2 × 2, so they look as they did (the gaps between cards are a little narrower). A file or a copy saved by 0.2.4 is converted the same way when opened.
- **A picture keeps its shape when you resize it.** Its handle is on the print's own corner, and the print follows the pointer: the cells are the ones that hold it at that size. It used to get cells it couldn't fill (a wide picture made taller just re-centred), and 2 × 2 stopped it.
- **Shift+Enter is a new line in the same item** (*New line in the same item*), in a list and in a table cell, so an item or a cell can have several lines. Ending a list:
  - **↓ on the last line of the last item**, when nothing is under it, makes a plain line under the list, lined up;
  - Enter on an empty item, as before;
  - *End the list, keep writing* is still a command (and in a table, it leaves the table), with **no key by default**: give it one in Keyboard shortcuts.
  - Markdown keeps an item's lines: the next ones are continuation lines.
- **The ink is GEM Shell's ink kit** (`beginInk`, `drawInk`, `undoInk` from `gexplorer/widgets`), the same drawing as the picture editor. Nothing in your ink changes. **Delete by hand:** `widgets/corkboard/ink.ts` and `widgets/corkboard/dialogs/CopyDialog.vue` (no longer used).

**0.2.4 (2026-11-03):**
- **Pictures in a board file opened on another computer arrive.** A copy's pictures were read with `fetch(data:…)`, a connection GEM Shell's page policy blocks ("Blocked: … a connection from data"); the data is decoded in the widget now. Notes' pictures in a copy had the same fault.
- **Dragging doesn't send things to another page.** The hub engine pushes what's under a dragged item down its column, and at a page's bottom that is the next page (a picture under a note went to page 2). Anything the drag would push off its page now goes to a free spot of the same page: the dragged item's old place first, so two 1 × 1 trade places either way. Only when the page has no room does it go on.
- **Turning the page while dragging is harder:** a third of the card pushed past the edge (or the pointer right at it), held for 1.1 s (was 0.65 s, near the edge); the edge fills as it counts. The drop then lands on the new page even if the pointer didn't move.

**0.2.3 (2026-11-03):**
- **The Export and Import dialogs are gone** (a copy as text to paste: files do it better). A board: Boards ▾ or the board's right-click ▸ *Save this board as a file…*; a stack: its right-click or ⋯ ▸ *Save as a file…*. Markdown is the second type in the save dialog. Opening: *Open a board file…* (Boards ▾), *Open a Corkboard file…* (the board's right-click), *Open a board or stack file…* (⋯). A copy pasted on a board is still added, as before. `dialogs/CopyDialog.vue` is no longer used: delete it.
- **Move to page minds what is placed freely.** A picture or a stack placed off the grid (Alt, or snapping off) covers the cells under it, so a stack moved there no longer lands on it.

**0.2.2 (2026-11-02):**
- **A board as a file.** Boards ▾ ▸ *Save this board as a file…* (or the *Save as a file…* button in Export) writes a `.gembrd` file where you choose, with GEM Shell's save dialog; a stack exported the same way is a `.gemstk`, and Markdown a `.md`. *Open a board file…* (Boards ▾, the board's right-click, or *Open a file…* in Import) opens GEM Shell's file dialog filtered to `.gembrd` / `.gemstk` and adds it as a separate copy, as a pasted copy does. The file is the same JSON as a Corkboard copy; its pictures go in as WebP when that's smaller, since a Corkboard opens files up to 8 MB (a larger one is saved only after a warning). New capabilities: **Read** and **Write** (GEM Shell asks once).
- **Move to page** (right-click a stack, a group or a pinned picture): any page of the view, or a new one. It keeps its size when there's room, shrinks to fit when there isn't (2 × 2 → 2 × 1 → 1 × 2 → 1 × 1). When it can't fit even 1 × 1: if making some of the larger items there 1 × 1 would make room (the largest first, as few as needed), it asks before doing it; otherwise it says the page is full and moves nothing. Undo in the snackbar.

**0.2.1 (2026-11-02), after Guillaume's test of 0.2.0:**
- **Choosing a picture uses GEM Shell's own file dialog** (`ui.openFiles`, pictures only): *Pin a picture here…* (several at once, each on the next free cell) and *Insert a picture…* in a note. The asset is made from the path chosen (`mediaImageCreate({ type: 'file' })`). The widget has no browser file input left; any other file choice later goes through the same API.
- **A very small view** (under 460 px wide or 360 px high): the open note fills it, the dock of the other stacks is gone. ✕ goes back to the board to pick another stack.
- **A picture opened large is in front of everything.** The board's cards kept their stacking order (`z`) against the view, so the notes raised often showed above it; the board is its own layer now.

**0.2.0 (2026-11-02): tables and pictures on the board.** No shell change; a 0.1 desk loads as it was (no pictures, no tables yet).
- **Tables in a note** (a simple grid, no formulas):
  - *Table* in the note's footer, Alt+T, or right-click a line ▸ *Insert a table*: 3 × 3 with a header row, where the caret is (an empty line becomes the table);
  - in a cell, the list keys move: Tab the next cell (a new row after the last), Shift+Tab the previous one, Shift+Enter out of the table (0.2.5: a new line in the cell; ↓ on the last row leaves); Enter goes down a row, and on an empty last row leaves the table; the arrows cross cells at their edges and step out above and below;
  - ＋ on the right adds a column, ＋ underneath a row; drag a column's right edge to change its width;
  - right-click a cell: insert rows / columns there, delete the row / column (Undo in the snackbar), first row as a header, delete the table;
  - cells copied from Excel or Google Sheets, pasted on an empty line, become a table; pasted into a cell, they fill from it (the table grows);
  - search finds the cells' text; the board's preview shows the first rows; Markdown export writes a Markdown table.
- **Pictures pinned on the board** (a photo of someone, a blueprint, a reference):
  - paste a picture on the board, drop one there, or right-click the cork ▸ *Pin a picture here…*;
  - on the board it's a print with a pushpin, in the picture's own shape, slightly tilted, its caption written under it; drag it like a stack (push, Shift swaps, Alt places freely, onto a pin: into the group); its corner makes it up to 2 × 2. A wide picture takes two cells when they're free;
  - click it: it opens large over the board. Drag draws with the pen chosen below, right-drag erases, the wheel zooms around the pointer (− / Fit / ＋ and the keys - 0 +, double-click: fit ↔ actual size), middle-drag, Space + drag or ✋ moves it. What you draw shows on the print too. The caption is written at the top. Esc or ✕: back;
  - right-click it: open large, caption, clear the ink, pin into a group / take out, take it off the board (asks first, Undo after);
  - a board's export carries its pictures (with their ink and caption), so a pasted board copy has them.
- Paste a picture on the board **used to** make a new stack holding it; it now pins it. Into an open note it goes as before.

**0.1.1 (2026-11-02), after Guillaume's first test:**
- **Note titles:** right-click a note's tab ▸ *Give it a title…* (or double-click the tab). The title shows on the tab, in the note's header, on the board and in search; empty goes back to the first line. Right-click ＋ to start a note with a title.
- **Empty lines go:**
  - a line emptied (Enter made it, its text deleted) goes when the caret moves to another line;
  - empty lines left when you switch notes or close the stack go then;
  - kept: the note's only line, and the line under a picture or a sketch at the end.
- **Rebinding the list keys to plain keys works.** End the list on ↓, for example: the editor now leaves any key bound to one of its commands to the key mapper. Plain keys reach GEM Shell's dispatcher after the widget's own listener, and the editor's ↓ (next line) used to take it first. The commands and gestures moved to `commands.ts` so the editor can read them.

**0.1.0 (2026-11-02):** the first version, ported from the prototype agreed with Guillaume (artifact "Corkboard Prototype").
It needs two shell parts, both in `PhotinoVue1/CORKBOARD-SHELL-ADDITIONS.md`:
- **A:** the grid engine as `gridSnapshot` / `gridDrag` / `gridResize` / `gridFirstFree` from `gexplorer/widgets`;
- **B:** `gestures` in entry.ts, listed in Keyboard shortcuts and the cheat sheet.

## What it does
- **Boards:**
  - one desk per copy of the widget, which holds boards (General by default; others with a title or none, and a surface: cork, felt, slate, clay, plum, linen);
  - the board's name, top left, switches, creates, renames, exports and deletes them (deleting asks first, and Undo is offered after).
- **Stacks:**
  - a stack is a subject's notes; the board shows its top note;
  - drag one and the others are pushed aside live, by the hubs' own engine;
  - drop it on the **middle** of another to pile them, on an **edge** to push;
  - **Shift** swaps, **Alt** places it freely (or snaps, when snapping is off);
  - drag its **corner** to make it bigger or smaller (one cell to a page, 0.2.5), pushing the others; a small one shows its name only.
- **Pages:**
  - when the board is full, it pages: dots at the bottom, the wheel, PageUp / PageDown;
  - while dragging, hold at an edge or over a dot to change page; the empty dot is a new page.
- **Groups:**
  - a pin holds several stacks; its due date hangs off the pin, coloured as it nears and red when late;
  - drop a stack on a pin to put it in; open the group to see its stacks, and drop one on "‹ board" to take it out.
- **Flags:** Important, In progress, Waiting, Idea, Done, shown as markers on the stack's edge and chips in the open note. Search finds them too.
- **An open stack:**
  - the other stacks shrink to a strip (left, or along the top when narrow);
  - divider tabs on the right switch notes; drag a tab to reorder, onto another stack to move the note, onto ＋ for a new stack.
- **Lists:**
  - `- `, `[ ] `, `1. `, `# ` at a line's start make a bullet, a checkbox, a number, a heading;
  - Enter on an empty item steps out one level;
  - **Shift+Enter is a new line in the same item** (0.2.5); **↓ on the last item** ends the list and keeps writing under it, lined up (or *End the list*, a command with no key by default);
  - Tab / Shift+Tab indent from anywhere in the line;
  - Backspace at an item's start makes it plain text.
- **Ink:**
  - a sketch area (Sketch, Alt+S), or a pasted / dropped screenshot to draw on;
  - Alt-drag scribbles anywhere on the note; a right-drag erases;
  - pen pressure is followed. Pen mode (⋯): a pen draws anywhere, touch scrolls.
- **Tables (0.2.0):** a simple grid in a note, no formulas; see 0.2.0 above.
- **Pictures on the board (0.2.0):** pinned prints, opened large to view and draw; see 0.2.0 above.
- **Copies:**
  - Save a stack or a board as a file (`.gemstk`, `.gembrd`: pictures inlined) or as Markdown (0.2.3: the Export dialog went);
  - paste a copy onto any board, in any copy of the widget, to add it as a **separate duplicate** (not kept in sync).
- **Hints:** the footer and the board show the 1–2 keys or gestures that matter where you are, with your own keys (`sdk.keys()`). Each goes once used three times. ⋯ ▸ Key hints turns them off.

## Keys, gestures, menus
- **Commands** (entry.ts) appear in GEM Shell's Keyboard shortcuts, where the user rebinds them and stars them for the cheat sheet (F1).
  - The list keys (Shift+Enter: a new line in the item, Tab, Shift+Tab, Ctrl+Enter, Ctrl+Shift+7 / 8 / 9 / 1 / 0, Alt+↑ / ↓) are `whileTyping` and act on the note's line only.
  - Enter, Backspace, Delete and the arrows are the editor's own keys.
- **Gestures:** double-click, Alt-drag, right-drag, pile, place freely, swap. They're listed the same way and can be starred, but they can't be rebound.
- **Menus:**
  - GEM Shell's (`ui.contextMenu`), for the board, a stack, a group, a note's text, a drawing, a tab, a table, a pinned picture (0.2.0: eight contexts);
  - live lists (flags, due dates, colours, groups, boards, stacks, pens) are declared submenus;
  - `menuStates` grey or hide what doesn't apply.
- **Dialogs:** board, group and due date are GEM Shell popovers; files use GEM Shell's file dialogs (0.2.3); deletions use `ui.confirm`; Undo is in the snackbar.

## Data
- **Where:** `configRead` / `configWrite('desk-<sourceId>')`, a `DeskData` with `schema: 1` (model.ts).
- **0.2.0 adds, still `schema: 1`:** `photos` / `photo` on the desk (a 0.1 desk reads as none) and the `table` block (`rows` of cells' HTML, `head`, `widths` in %). Nothing of 0.1 changed shape. A 0.1.1 Corkboard doesn't know tables or pinned pictures: don't go back to it once you use them.
- **0.2.5 adds, still `schema: 1`:** `grid: 2` on the desk (the finer grid; places in its cells) and `w` / `h` on a free place (its size; absent: 2 × 2). A desk without `grid` is a 0.2.4 desk: converted once when read (every place × 2), saved converted with the next change. Copies carry `grid: 2` too. A 0.2.4 Corkboard would show a 0.2.5 desk at twice the size: don't go back to it.
- **When it's saved:** 0.7 s after a change, and at once on suspend and unmount.
- **Pictures:**
  - persistent image assets (`mediaImageCreate`, Media capability), 1600 px at most, PNG;
  - a note keeps the asset id and url;
  - a pinned picture keeps its own asset the same way (0.2.0);
  - an asset is deleted 20 s after the last note or pinned picture using it goes (Undo may bring it back).
- **Copies** (exchange.ts): checked on the way in (known fields, sanitized text, bounded numbers, image data only), with new ids and new assets.

## Files
| File | What |
|---|---|
| `entry.ts` | manifest: menus, contexts, Media capability |
| `commands.ts` | the commands and gestures (entry.ts declares them; the editor reads which keys are commands) |
| `model.ts` | types, dates, parsing of lines, factories, HTML clean-up; the grid (GRID, DEF_SPAN) and the ink kit's look (CB_LOOK) |
| `layout.ts` | pages over the shell's grid engine; re-flow when the column count changes; sizes from one cell to a page |
| `store.ts` | the desk: load / save, views, every change, undo, pictures, learned hints |
| `exchange.ts` | export / import (JSON, Markdown), the Start here stack |
| `menus.ts` | menu declarations and their handling |
| `editor.ts` | the note editor (one contenteditable per line, and per table cell, imperative) |
| `table.ts` | tables: their HTML, rows / columns / widths, pasted cells, Markdown (0.2.0) |
| `Widget.vue`, `Board.vue`, `StackView.vue` | toolbar, board, open stack |
| `PhotoView.vue` | a pinned picture opened large: zoom, ink, caption (0.2.0) |
| `dialogs/*.vue` | board, group, due date, stack options |
| `corkboard.css` | everything `cb-*` |

## Checked before handing over (in the cloud)
- All `.vue` files compile with the starter's `@vue/compiler-sfc` 3.5.22.
- Everything type-checks under `strict` against `types/widgets-sdk.d.ts` and Vue's types, templates included.
- The packaging check's rules find nothing.
- A run in Chromium with a stand-in SDK, all without an error:
  - the board, opening a stack, the list keys, a sketch and a stroke;
  - piling, pushing, a 2 × 2 resize;
  - the menus' contexts and submenus, a new group with a due date, a new board, a board export.
- 0.2.0, the same checks, plus a run that loads a desk saved by 0.1.1 (a stack, a group): it shows as it was; then a table typed with Tab / Enter, left with Enter on an empty row, re-entered with ↑, a column deleted and a row inserted from the menu, cells pasted from a spreadsheet, a column dragged wider, Shift+Enter out; a picture pasted on the board (a wide one: 2 cells), opened, drawn on, zoomed with the wheel, captioned, the stroke undone, closed with Esc, dropped on a pin, and a board export carrying it. The 0.1.1 runs pass again.
- 0.2.5: the type check again (with `ink.ts` gone, against the SDK's ink kit), and a run in Chromium with GEM Shell's own grid engine and ink kit: a 0.2.4 desk (stacks 1 × 1 and 2 × 2, a wide picture 2 × 1 with a caption, a group) shows at the same places and sizes after the conversion and is saved with `grid: 2`; the picture's corner makes it larger with its shape kept, up to the board's right edge; two stacks made 1 × 1 and 1 × 2 show their names with the tooltip; in a checklist, Shift+Enter then ↓ gives a two-line item and a plain line under the list, and Shift+Enter in a table cell a two-line cell; a stroke drawn on an opened picture is saved and shown on its print. Markdown of a two-line item checked.
- **Not run:** `npm run build` / `typecheck` on the real starter, and GEM Shell itself. Those are the gate.

## To check (in GEM Shell)
- [ ] `npm run typecheck -- corkboard` and `npm run build -- corkboard` pass.
- [ ] The first open shows the Start here stack. A second copy of the widget has its own desk.
- [ ] Drag a stack across others: they move aside live and settle on drop. On the middle of a stack: piled (Undo in the snackbar).
- [ ] The corner grows a stack (0.2.5: from one cell to a page) and pushes the others; at the last row of a page it doesn't cross onto the next.
- [ ] Fill a page: a new stack goes to page 2; the dots, the wheel and PageUp / PageDown work; dragging to an edge flips.
- [ ] Tab, Ctrl+Enter in a list (the key mapper's commands while typing). Rebind one in Keyboard shortcuts: the footer hint shows the new key.
- [ ] Keyboard shortcuts ▸ GEM Corkboard lists the gestures with the 🖱 chip; star one, F1 shows it.
- [ ] Gestures (part B): Keyboard shortcuts ▸ GEM Corkboard lists the six with the 🖱 chip, and starring one shows it on F1's sheet. (A bad input, e.g. `'Win+Drag'` in commands.ts, is refused with a `[keys]` line; not worth testing on its own, Guillaume.)
- [ ] Right-click everywhere (board, stack, group, text, drawing, tab): the items and submenus, and Settings › Context Menu lists the six contexts.
- [ ] Paste a screenshot into a note, draw on it, right-drag to erase. Close GEM Shell, reopen: still there.
- [ ] Save a stack as a file, open it in another Corkboard copy: a separate duplicate, pictures included.
- [ ] Sidebar: the dock goes along the top, the tabs show numbers.
- [ ] 0.2.0: your migrated notes are all there after the update (nothing to do; saving the board as a file first doesn't hurt).
- [ ] Alt+T (or *Table*): type, Tab across, Enter down; Enter on an empty last row leaves; right-click a cell for rows / columns. Keyboard shortcuts lists *Insert a table*.
- [ ] Copy a few cells in Excel / Google Sheets, paste on an empty line: a table.
- [ ] Paste a photo on the board, or drop a file from Explorer: a print. Click it, draw, zoom, caption; Esc. Close GEM Shell, reopen: still there with its ink.
- [ ] Settings › Context Menu lists eight Corkboard contexts (the table and the picture are new).
- [ ] 0.2.2: GEM Shell asks for Read and Write once. Save a board as a `.gembrd`, open it from another Corkboard copy (Boards ▾ ▸ Open a board file…): a separate copy, pictures included.
- [ ] Right-click a stack ▸ Move to page ▸ a full page of big stacks: it asks to make room; a page of 1 × 1 stacks: it says it's full.

## To check (0.2.5)
- [ ] Your boards look as they did after the update (the pictures, the stacks, the group), and the picture that wouldn't grow now grows with its shape kept.
- [ ] Make a stack one cell: its name only, the tooltip shows it whole; tinier (a narrow hub): its initials. Make one as large as the page.
- [ ] In a checklist: Shift+Enter, a second line, then ↓: a plain line under the list. Keyboard shortcuts lists *New line in the same item* (Shift+Enter) and *End the list, keep writing* (no key).
- [ ] Shift+Enter in a table cell: two lines in the cell.
- [ ] Draw on a picture and in a note (the ink kit): it looks as before; Ctrl+Z takes back the stroke.
- [ ] Delete `ink.ts` and `dialogs/CopyDialog.vue`; the build still passes.

## Known limits (0.1.0, 0.2.0, 0.2.5)
- 0.2.5: a board's pages follow the hub's height, as before; after the conversion a board taller than it was wide may move an item from the top of page 2 to the bottom of page 1 (the finer grid can fit one more row).
- Tables: no merged cells, no sorting, no formulas (as agreed). Pasting cells into a line that has text puts the table under it. Ctrl+Z inside a cell undoes typing only.
- A pinned picture opened large shows one at a time; there's no pinch-zoom with two fingers yet (the wheel and − / ＋ do it).
- Selecting text across several lines, then typing, only edits the first line.
- The browser's text undo doesn't cross a structural change (a new bullet, an indent). Deletions have Undo in the snackbar.
- Margin scribbles stay where they were drawn if the note's text reflows (a narrower widget).
- With the focus in the search box, Tab is still the Corkboard's Indent command (the key mapper runs it while typing), so it doesn't move the focus.
