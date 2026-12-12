<script setup lang="ts">
import { ref, computed, inject, onBeforeUnmount } from 'vue'
import type { WidgetSdk, WidgetMenuItemMessage } from 'gexplorer/widgets'
import {
  FavoritesConfig,
  startRename,
  useGemContext,
  type GexScrollAreaRef,
} from 'gexplorer/widgets'

import { useFavoritesData } from './useFavoritesData'
import { useDragVisuals } from './useDragVisuals'
import { useFolderMenus } from './useFolderMenus'
import { useFavoritesDialog } from './useFavoritesDialog'
import { useFavoritesSortable } from './useFavoritesSortable'
// 0.4.0: the folder dropdowns are GEM Shell's menu (sdk.ui().openMenu: useFolderMenus.ts); FolderMenu.vue and
// useFolderPopovers.ts are gone

import { rowId, parseRootRowId, placeTooltip, guessLabelFromPath, placeKind, sideOfRow, type RootRow } from "./favorites.model"

const sdk = inject<WidgetSdk>('widgetSdk')
// 0.5.0 (2026-12-02): GEM Shell's context (the widget contract): where it is shown
const gem = useGemContext()
// 0.3.0: nothing is drawn in the host's overlay layer any more (the folder menus are GEM Shell's popovers, the drag
// ghost GEM Shell's): this widget draws inside its own box only (README "Drawing outside your box").

// Standard widget props shape (same pattern as Items)
const props = defineProps<{
  sourceId: string
  config?: FavoritesConfig | { data?: any; view?: any }
  theme?: Record<string, string>
  placement?: {
    context: 'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'dialog'
    size?: { cols?: number; rows?: number; width?: number; height?: number }
  }
  editMode?: boolean
}>()


const emit = defineEmits<{
  (e: 'updateConfig', config: FavoritesConfig | any): void
  (e: 'event', payload: any): void
}>()

// --- Config plumbing ---------------------------------------------------------
const cfg = computed(() => {
    const data = (props.config as any)?.data ?? {}
    const view = (props.config as any)?.view ?? {}
    return { data, view }
})

const editMode = computed(() => !!props.editMode)
const group = computed(() => String((cfg.value.view as any)?.group ?? (cfg.value.data as any)?.group ?? 'main'))
// 0.3.7: GEM Shell's file dialog shows it as in the sidebar (the list). 0.5.0: from GEM Shell's context
const isSidebar = computed(() => gem.place === 'sidebar' || gem.place === 'dialog')
// Each place has its own layouts (entry.ts); only the grid offers a choice
const layout = computed(() => {
  if (isSidebar.value) return 'list'
  if (gem.place === 'toolbar') return 'toolbar'
  return (cfg.value.view?.layout as 'list' | 'toolbar' | undefined) ?? 'toolbar'
})
const dense = computed(() => !!cfg.value.view?.dense)
const showIcons = computed(() => cfg.value.view?.showIcons !== false)
const showLabels = computed(() => cfg.value.data?.showLabels !== false)

// 0.5.0: the colours are the <style skin> block's (--my-*); --fav-bg / --fav-fg / --fav-border are gone

// --- DOM Refs ----------------------------------------------------------------
const rootEl = ref<HTMLElement | null>(null)
// 0.3.3: the list and the bar scroll in GEM Shell's <gex-scroll-area> (its ref's el is what scrolls)
const listArea = ref<GexScrollAreaRef | null>(null)
const toolbarArea = ref<GexScrollAreaRef | null>(null)
const toolbarEl = ref<HTMLElement | null>(null)
const listEl = ref<HTMLElement | null>(null)

// Row element map (shared across composables)
const rowEls = new Map<string, HTMLElement>()

// --- Data Layer (useFavoritesData) -------------------------------------------
const {
  loading,
  error,
  fullTree,
  rootRows,
  refresh,
  findFolderNodeById,
} = useFavoritesData()

// Used only for the "empty" message gate in the template
const visibleFavorites = computed(() => rootRows.value)

// Base root rows helper (for sortable)
function baseRootRows() {
  return rootRows.value.slice()
}

// CHANGED (0.6.0, web favorites): in GEM Shell's file dialog, favorites opening web pages only are left out (a file
// dialog opens folders; a mixed one stays: its folders)
const isDialog = computed(() => gem.place === 'dialog')
const displayRootRows = computed(() => isDialog.value
  ? baseRootRows().filter(r => r.kind === 'folder' || placeKind(r.entry.locations) !== 'web')
  : baseRootRows())
/** NEW (0.6.0): the right side's first row, when both sides have some: the separator goes before it. */
const firstEndKey = computed(() => {
  const rows = displayRootRows.value
  const first = rows.find(r => sideOfRow(r) === 'end')
  return first && rows.some(r => sideOfRow(r) === 'start') ? rowId(first) : null
})

// --- Navigation --------------------------------------------------------------
// A favorite opens a place (CHANGED 2026-10-22): one location, or 2-4 folders side by side; the host
// decides where (sdk.navigate's rules: a pane, or asked: this whole tab / its tab).
function openFavorite(fav: { locations: string[]; label?: string }, event?: MouseEvent) {
  // If a drag just ended, swallow this click
  if (sortable.isDragJustEnded()) {
    sortable.resetDragJustEnded()
    event?.preventDefault()
    return
  }

  const locations = (fav.locations ?? []).map(l => l.trim()).filter(Boolean)
  if (!locations.length) return

  // Resolves once the shell opened it, or once the user answered its "where?" question (2026-10-28).
  if (sdk?.navigate) return sdk.navigate(locations.length === 1 ? locations[0] : locations)
  if (locations.length === 1) emit('event', { type: 'openPath', payload: locations[0] })
}

// --- Folder Menus (useFolderMenus) -------------------------------------------
// 0.4.0: one GEM Shell menu per folder (its sub-folders as submenus), read live from the tree: a change shows at once
const {
  isFolderMenuOpen,
  openFolderDropdown,
  openFolderDropdownFromDrag,
  closeFolderMenu,
  menuIntentAt,
  menuDragEnd,
  renameInMenu,
  focusedMenuRowId,
} = useFolderMenus({
  isSidebar: () => isSidebar.value,
  findFolderNodeById,
  openFavorite: (fav) => openFavorite(fav),
  paneCount: (l) => paneCount(l),
  favTip: (label, l) => favTip(label, l),
  removeFolder: (id) => { void handleRemoveFolder(id) },
  removeFavorite: (id) => { void handleRemoveFavorite(id) },
  renameFolder: (id, name) => saveFolderName(id, name),
  renameFavorite: (id, name) => saveFavoriteName(id, name),
  onFavoriteMenu: (id, e) => onFavoriteMenu(id, e),
  onFolderNodeMenu: (id, e) => onFolderNodeMenu(id, e),
  applyMove: (moved, target, placement) => sortable.applyMove(moved, target, placement),
  barIntentAt: (x, y) => sortable.barIntentAt(x, y),
  showBarIntent: (intent) => dragVisuals.updateInsertBar(intent, false),
})
onBeforeUnmount(() => closeFolderMenu())

/** The favorites read again (the open menu follows by itself: it reads the tree live). */
async function refreshWithMenuSync() {
  await refresh()
}

// --- Dialog (useFavoritesDialog) ---------------------------------------------
// 0.2.0: FavoriteDialog.vue in the host's centred panel (ui.openPopover 'center'), New folder in its prompt
const {
  openAddDialog,
  openAddDialogWith,
  openEditDialog,
  newFolder,
  handleRemoveFolder,
  handleRemoveFavorite,
} = useFavoritesDialog({
  refresh: refreshWithMenuSync,
  anchor: rootEl,
})

/**
 * 0.4.1: a bar row's drag marks, as GEM Shell's menus draw theirs: the dragged one faded, a line where a drop goes
 * (before / after), a folder lit for inside, a refused spot.
 * 0.5.0: states the skin draws (row: dragged, drop-before, drop-after, drop-inside); a refused spot is the cursor's
 * (is-drop-refused, behaviour).
 */
function rowState(id: string): string | undefined {
  const d = dragVisuals.barDrop.value
  const at = d && d.targetId === id && !d.blocked
  const s = [
    sortable.sortableState.value.draggingId === id ? 'dragged' : '',
    at && d!.placement === 'before' ? 'drop-before' : '',
    at && d!.placement === 'after' ? 'drop-after' : '',
    at && d!.placement === 'inside' ? 'drop-inside' : '',
  ].filter(Boolean).join(' ')
  return s || undefined
}
function dropRefused(id: string) {
  const d = dragVisuals.barDrop.value
  return { 'is-drop-refused': !!d && d.targetId === id && d.blocked }
}

/**
 * 0.5.0: a favorite or folder pill's states: open (its folder menu is open), pointed (it's the one a message is about:
 * "already a favorite").
 */
const pointedRow = ref<string | null>(null)
function pillState(rid: string, folderId?: string): string | undefined {
  const s = [folderId && isFolderMenuOpen(folderId) ? 'open' : '', pointedRow.value === rid ? 'pointed' : ''].filter(Boolean).join(' ')
  return s || undefined
}
/** 0.5.0: how many favorites and folders a folder holds (its icon's value: a bump when one goes in or out). */
function folderCount(id: string): number {
  return findFolderNodeById(id)?.children.length ?? 0
}

/** How many folders a favorite opens (2-4: side by side, a count on its star). */
function paneCount(locations: string[] | undefined): number {
  return (locations ?? []).filter(l => l && l.trim()).length
}
/** A favorite's tooltip, saying it opens side by side. */
function favTip(label: string | undefined, locations: string[] | undefined): string {
  const n = paneCount(locations)
  const tip = placeTooltip(label, locations) + (n > 1 ? `\n(opens ${n} places side by side)` : '')
  // 0.6.0: in the file dialog, a mixed favorite opens its folders only
  return isDialog.value && placeKind(locations) === 'mixed' ? `${tip}\nIts web pages are left out here: a file dialog opens folders.` : tip
}

// --- Drag Visuals (useDragVisuals) -------------------------------------------
const dragVisuals = useDragVisuals({
  activeContainer: () => layout.value === 'list' ? listEl.value : toolbarEl.value,
  activeLayout: () => layout.value === 'list' ? 'list' : layout.value === 'toolbar' ? 'toolbar' : null,
  rowEls,
  findFolderNodeById,
  openFolderDropdownFromDrag,
  // 0.3.0: GEM Shell's ghost (ui.dragGhost), at the pointer anywhere in the window
  dragGhost: (o) => sdk?.ui?.().dragGhost?.(o) ?? null,
})

// --- Sortable (useFavoritesSortable) -----------------------------------------
const sortable = useFavoritesSortable({
  layout: () => layout.value,
  listEl,
  toolbarEl,
  // 0.3.3: what scrolls while dragging near an edge: the scroll area around the list or the bar
  scrollEl: () => (layout.value === 'list' ? listArea.value?.el : toolbarArea.value?.el) ?? null,
  rootRows,
  rowEls,
  // 0.4.0: a drag from the bar over the open folder menu: the menu says where it goes
  menuIntentAt,
  menuDragEnd,
  lastDropIntent: dragVisuals.lastDropIntent,
  refresh: refreshWithMenuSync,
  setupGhostForRow: dragVisuals.setupGhostForRow,
  updateGhostPosition: dragVisuals.updateGhostPosition,
  updateInsertBar: dragVisuals.updateInsertBar,
  handleDragHover: dragVisuals.handleDragHover,
  teardownDragVisuals: dragVisuals.teardownDragVisuals,
  clearHoverTimer: dragVisuals.clearHoverTimer,
})


// --- Scrolling ---------------------------------------------------------------
// 0.3.3 (GEM Shell Session N): the list (sidebar) and the bar (toolbar, grid) scroll in GEM Shell's
// <gex-scroll-area>: its strips, the wheel turned sideways on the bar. The list's own scroller, its up strip and its
// bottom handle (drag to resize, click to scroll) are gone: the sidebar row's min / max sizes it (Edit Layout).

// --- Menu actions (entry.ts actions: other widgets' file menus, a tab's menu) -------------------
// 2026-10-22 (claude/places-navigation-design.md):
//   add          the selected folders, one favorite each (nothing selected: the folder shown)
//   addTogether  2-4 selected folders as one favorite (they open side by side)
//   addTab       the place a tab shows (a page, a folder, or a split's folders) as one favorite
//   configure    "Add to favorites…": the add dialog on those folders (or the folder shown, or the
//                tab's place) to name it, place it and edit its folders before adding
function placeName(locations: string[]): string {
  return locations.map(guessLabelFromPath).join(' + ')
}

/**
 * A place already a favorite, added without the dialog (0.2.0): the user is told which, and may add it
 * again (the snackbar's button is their choice: addFavorite opts.allowDuplicate).
 * 0.5.0: the one it is (or the folder holding it, on the bar or the list) is `pointed` while the message shows, and
 * scrolled into view.
 */
async function offerDuplicate(locations: string[], existingId: string, leftOut: string) {
  const ui = sdk?.ui?.()
  const existing = findItemById(existingId)
  const name = existing?.label || placeName(locations)
  const shown = topRowOf(existingId)
  pointedRow.value = shown
  if (shown) rootEl.value?.querySelector<HTMLElement>(`[data-gem-key="${CSS.escape(shown)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const r = await ui?.snack({
    text: `"${name}" already opens ${locations.length > 1 ? 'these places' : 'this place'}.${leftOut}`,
    actions: [{ label: 'Add a second one', id: 'again' }],
  }).finally(() => { if (pointedRow.value === shown) pointedRow.value = null })
  if (r?.type !== 'action' || r.actionId !== 'again') return
  try {
    await sdk!.addFavorite!(locations, undefined, undefined, { allowDuplicate: true })
    void ui?.snack({ text: `Added "${placeName(locations)}" to favorites.` })
  } catch (e: any) { void ui?.snack({ text: `Not added to favorites: ${e?.message ?? e}` }) }
}

/** 0.5.0: the top-level row holding favorite <id> (itself, or the folder it's in, however deep), or null. */
function topRowOf(id: string): string | null {
  const holds = (n: (typeof fullTree.value)[number]): boolean =>
    n.kind === 'item' ? n.id === id : n.children.some(holds)
  const top = fullTree.value.find(holds)
  return top ? (top.kind === 'folder' ? `folder:${top.id}` : `item:${top.id}`) : null
}

/** Favorite <id> in the tree, with the folder it is in ('' = the top level). */
function findItemById(id: string): { label: string; locations: string[]; parentId: string } | null {
  const walk = (nodes: typeof fullTree.value, parent: string): { label: string; locations: string[]; parentId: string } | null => {
    for (const n of nodes) {
      if (n.kind === 'item' && n.id === id) return { label: n.label, locations: n.locations, parentId: parent }
      if (n.kind === 'folder') { const r = walk(n.children, n.id); if (r) return r }
    }
    return null
  }
  return walk(fullTree.value, '')
}

async function onWidgetAction(msg: any) {
  const { actionId, args, tokens } = msg?.payload ?? {}
  const paths: string[] = (Array.isArray(args?.paths) ? args.paths : []).filter((p: unknown) => typeof p === 'string' && p)
  const skipped = Number(args?.skipped) || 0
  const ui = sdk?.ui?.()
  const say = (text: string) => { void ui?.snack({ text }) }
  const add = sdk?.addFavorite
  if (!add) { console.error("[favorites] the SDK has no addFavorite: declare the 'Favorites' capability in entry.ts"); return }
  const leftOut = skipped ? ` ${skipped} file${skipped === 1 ? ' was' : 's were'} left out.` : ''

  try {
    if (actionId === 'add') {
      const list = paths.length ? paths : (typeof tokens?.dir === 'string' && tokens.dir ? [tokens.dir] : [])
      if (!list.length) return
      if (list.length === 1) {
        const r = await add(list)
        if (r.added) say(`Added "${placeName(list)}" to favorites.${leftOut}`)
        else void offerDuplicate(list, r.id, leftOut)
        return
      }
      let added = 0
      for (const p of list) if ((await add([p])).added) added++
      const already = list.length - added
      say(`Added ${added} folder${added === 1 ? '' : 's'} to favorites${already ? ` (${already} already were)` : ''}.${leftOut}`)
      return
    }
    if (actionId === 'configure') {
      const list = paths.length ? paths : (typeof tokens?.dir === 'string' && tokens.dir ? [tokens.dir] : [])
      openAddDialogWith(list)
      if (skipped) say(`${skipped} file${skipped === 1 ? ' was' : 's were'} left out (a favorite opens folders).`)
      return
    }
    if (actionId === 'addTogether' || actionId === 'addTab') {
      if (!paths.length) return
      const r = await add(paths)
      if (r.added) say(`Added "${placeName(paths)}" to favorites.${leftOut}`)
      else void offerDuplicate(paths, r.id, leftOut)
      return
    }
    console.warn('[favorites] unknown action', actionId)
  } catch (e: any) {
    say(`Not added to favorites: ${e?.message ?? e}`)
  }
}

// --- Right-click on a favorite / a folder (entry.ts menuContexts + menus.items, 2026-10-23) ------
/** 0.3.11: the favorite the menu was opened on (its element: this widget is shown in several places). */
let menuItem: { id: string; el: HTMLElement } | null = null

function onFavoriteMenu(id: string, e: MouseEvent) {
  // 0.3.11: the row right-clicked, as for a folder (menuFolder): Rename… goes over that one
  menuItem = e.currentTarget instanceof HTMLElement ? { id, el: e.currentTarget } : null
  void sdk?.ui?.().contextMenu(e, { context: 'favorites.item', ref: id, widgetConfig: props.config })
}

// The folder button the menu was opened on: Rename… edits its label in place (2026-10-23). This
// widget is shown in several places at once, so the element, not an id, says which copy.
let menuFolder: { id: string; el: HTMLElement } | null = null

/** Right-click on the bar or list itself, not on a favorite (0.2.0): Add favorite…, New folder…. */
function onBackgroundMenu(e: MouseEvent) {
  void sdk?.ui?.().contextMenu(e, { context: 'favorites.background', ref: 'top', widgetConfig: props.config })
}

function onFolderNodeMenu(id: string, e: MouseEvent) {
  menuFolder = e.currentTarget instanceof HTMLElement ? { id, el: e.currentTarget } : null
  void sdk?.ui?.().contextMenu(e, { context: 'favorites.folder', ref: id, widgetConfig: props.config })
}

/** The folder's button: the one its menu came from, else one in this view (its row or its dropdown). */
function folderButton(id: string): HTMLElement | null {
  if (menuFolder?.id === id && menuFolder.el.isConnected) return menuFolder.el
  return rootEl.value?.querySelector<HTMLElement>(`[data-fav-folder="${CSS.escape(id)}"]`) ?? null
}

/** 0.4.0: a folder's new name saved (inline in the bar, or in a menu). */
async function saveFolderName(id: string, name: string) {
  try { await sdk?.renameFolder?.(id, name) }
  catch (err: any) { void sdk?.ui?.().snack({ text: `Not renamed: ${err?.message ?? err}` }) }
}

/** 0.4.0: a favorite's new name saved. */
async function saveFavoriteName(id: string, name: string) {
  try { await sdk?.updateFavorite?.(id, { label: name.trim() }) }
  catch (err: any) { void sdk?.ui?.().snack({ text: `Not renamed: ${err?.message ?? err}` }) }
}

/** Rename a folder in place: a box over its label (the shell's rename overlay). */
async function renameFolderInPlace(id: string) {
  const ui = sdk?.ui?.()
  const current = findFolderNodeById(id)
  if (!ui || !current) return
  // 0.4.0: a folder shown in the open menu: renamed there (GEM Shell's menu)
  if (renameInMenu(`folder:${id}`)) return
  const save = (name: string) => saveFolderName(id, name)
  const validate = (v: string) => v.trim() ? null : 'A name is needed.'
  const btn = folderButton(id)
  if (!btn) {
    // Not on screen in this view (a closed dropdown): ask instead
    const name = await ui.prompt('Name of the folder:', { value: current.label, validate })
    if (name !== null) await save(name)
    return
  }
  // Over the label (the icon when labels are hidden); the button is the row (its height)
  const label = btn.querySelector<HTMLElement>('.fav-label, .fav-menu-text') ?? btn
  await startRename(label, { value: current.label, validate, onCommit: save })
}

/** NEW (0.2.2): the element of favorite <id> on screen (list row, pill, open dropdown row), or null. */
function itemButton(id: string): HTMLElement | null {
  if (menuItem?.id === id && menuItem.el.isConnected) return menuItem.el
  return rootEl.value?.querySelector<HTMLElement>(`[data-fav-item="${CSS.escape(id)}"]`) ?? null
}

/** NEW (0.2.2): rename a favorite in place (its label), as a folder; a prompt when it isn't on screen. */
async function renameItemInPlace(id: string) {
  const ui = sdk?.ui?.()
  const current = findItemById(id)
  if (!ui || !current) return
  // 0.4.0: a favorite shown in the open menu: renamed there (GEM Shell's menu)
  if (renameInMenu(`item:${id}`)) return
  const save = (name: string) => saveFavoriteName(id, name)
  const validate = (v: string) => v.trim() ? null : 'A name is needed.'
  const value = current.label || current.locations.join(' + ')
  const btn = itemButton(id)
  if (!btn) {
    const name = await ui.prompt('Name of the favorite:', { value, validate })
    if (name !== null) await save(name)
    return
  }
  const label = btn.querySelector<HTMLElement>('.fav-label, .fav-menu-text') ?? btn
  await startRename(label, { value, validate, onCommit: save })
}

/**
 * NEW (0.7.0, site icons): the icon of a favorite's first web place, from GEM Shell (sdk.siteIcon: reactive, it comes
 * once known); null: the globe. A skin may tint it with the theme: mask-image: var(--site-icon) (iconVar).
 */
function webIcon(locations: string[]): string | null {
  const first = locations.find(l => /^https?:\/\//i.test(l))
  return first ? (sdk?.siteIcon?.(first) ?? null) : null
}
function iconVar(locations: string[]): Record<string, string> | undefined {
  const icon = webIcon(locations)
  return icon ? { '--site-icon': `url(${icon})` } : undefined
}

// --- 0.8.0: a web link dropped on the favorites (GEM Shell 2026-12-12: drags from outside, claude/link-drop-design.md) ---
// A link dragged out of a web page (GEM Web's or another browser's) and dropped here arrives as the drop message
// 'gex/url' { url, title } (entry.ts drop). Asked first: Add / Edit link… / Cancel. Where it goes: dropped on a
// favorite, right after it (on its side); on a folder of favorites, inside it; elsewhere, at the end of the right side
// (web favorites' side).
const dropMessages = sdk?.messaging?.()
dropMessages?.on('dnd:drop', (m: any) => {
  const p = m?.payload
  if (p?.data?.type === 'gex/url') void onLinkDropped(p.data.data, Number(p.x), Number(p.y))
})
onBeforeUnmount(() => dropMessages?.cleanup?.())

async function onLinkDropped(data: any, x: number, y: number) {
  const url = typeof data?.url === 'string' ? data.url : ''
  if (!/^https?:\/\//i.test(url) || isDialog.value) return
  const title = typeof data?.title === 'string' ? data.title.trim() : ''
  const ui = sdk?.ui?.()
  if (!ui || !sdk?.addFavorite) return
  // What it was dropped on (a pill of the bar, a row of the list)
  const hit = Number.isFinite(x) && Number.isFinite(y)
    ? document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-fav-row-id]') : null
  const target = hit?.dataset.favRowId ? parseRootRowId(hit.dataset.favRowId) : null
  const folder = target?.kind === 'folder' ? findFolderNodeById(target.key) : null
  const shown = title || url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  const r = await ui.messageBox({
    title: 'Add a favorite?',
    message: folder ? `Add "${shown}" to "${folder.label}"?` : `Add "${shown}" to your favorites?`,
    detail: url,
    buttons: [
      { label: 'Cancel', cancel: true },
      { label: 'Edit link…', id: 'edit' },
      { label: 'Add', id: 'add', default: true },
    ],
  })
  if (r.button === 'edit') {
    openAddDialogWith([url], folder?.id ?? '', false, { label: title })
    return
  }
  if (r.button !== 'add') return
  try {
    const res = await sdk.addFavorite([url], title || undefined, folder?.id, folder ? undefined : { side: 'end' })
    if (!res.added) { void offerDuplicate([url], res.id, ''); return }
    // On a favorite: right after it (the move takes its side)
    if (target?.kind === 'item' && sdk.applyFavoritesMove)
      await sdk.applyFavoritesMove({ movedKind: 'item', movedKey: res.id, targetKind: 'item', targetKey: target.key, placement: 'after' })
    await refreshWithMenuSync()
    void ui.snack({ text: `Added "${shown}" to favorites.` })
  } catch (e: any) { void ui.snack({ text: `Not added to favorites: ${e?.message ?? e}` }) }
}

/**
 * NEW (0.6.0, web favorites): a top-level favorite or folder to the other side of the bar, next to the separator
 * (GEM Shell keeps the side). Inside a folder there's no side: said.
 */
async function moveToOtherSide(id: string) {
  const row = rootRows.value.find((r: RootRow) => (r.kind === 'folder' ? r.node.id : r.entry.id) === id)
  if (!row) { void sdk?.ui?.().snack({ text: 'Only favorites and folders on the bar itself have a side: this one is in a folder.' }); return }
  const to = sideOfRow(row) === 'end' ? 'start' : 'end'
  try { await sdk?.setFavoriteSide?.(id, to, to === 'end' ? 'first' : 'last') }
  catch (err: any) { void sdk?.ui?.().snack({ text: `Not moved: ${err?.message ?? err}` }) }
}

/** One of this widget's menu items was chosen (the host calls it). */
async function onMenuItem(m: WidgetMenuItemMessage) {
  const id = m.ref
  if (!id) return
  switch (m.itemId) {
    case 'edit':   await openEditDialog(id); break
    case 'remove': await handleRemoveFavorite(id); break
    case 'delete': await handleRemoveFolder(id); break
    case 'rename': await renameFolderInPlace(id); break
    case 'rename-item': await renameItemInPlace(id); break
    // 0.2.0: adding from the menus. Next to a favorite: in its folder; on a folder: inside it; elsewhere: the top level.
    case 'add-here': openAddDialog(findItemById(id)?.parentId ?? ''); break
    case 'new-folder-here': await newFolder(findItemById(id)?.parentId ?? ''); break
    case 'add-inside': closeFolderMenu(); openAddDialog(id); break
    case 'new-folder-inside': await newFolder(id); break
    case 'add': openAddDialog(''); break
    // 0.6.0: to the other side of the bar (top level only)
    case 'move-side': case 'move-side-folder': await moveToOtherSide(id); break
    case 'new-folder': await newFolder(''); break
    default: console.warn('[favorites] unknown menu item', m.itemId)
  }
}

/**
 * Keys (entry.ts commands): F2 on the folder or favorite under the mouse (`when: 'hovered'`), else the focused
 * one (0.2.1 folders, 0.2.2 favorites too).
 */
function onCommand(id: string) {
  if (id !== 'rename') return
  const sel = '[data-fav-folder]:hover, [data-fav-item]:hover'
  const hovered = rootEl.value?.querySelector<HTMLElement>(sel) ?? null
  const focused = (document.activeElement as HTMLElement | null)?.closest?.<HTMLElement>('[data-fav-folder], [data-fav-item]') ?? null
  const target = hovered ?? (focused && rootEl.value?.contains(focused) ? focused : null)
  // 0.4.1: not on the bar: the open folder menu's row under the pointer (this command runs before the menu sees F2)
  if (!target) {
    const rowId = focusedMenuRowId()
    if (rowId) renameInMenu(rowId)
    return
  }
  if (target?.dataset.favFolder) void renameFolderInPlace(target.dataset.favFolder)
  else if (target?.dataset.favItem) void renameItemInPlace(target.dataset.favItem)
}

defineExpose({ onWidgetAction, onMenuItem, onCommand })

</script>


<template>
  <!-- 0.5.0 (2026-12-02): the widget contract. Its look is the <style skin> block below (its default skin); each row
       carries its identity (data-gem-key: GEM Shell plays a new one's arrival, a removed one's leaving, and slides the
       others), its drag marks and a pill's open / pointed as states. -->
  <div
    class="favorites-root"
    ref="rootEl"
    :class="{
      'sidebar-mode': isSidebar,
      'toolbar-mode': !isSidebar && layout === 'toolbar',
      'edit-mode': !!editMode,
    }"
    @contextmenu.prevent="onBackgroundMenu"
  >
    <!-- Add button: sidebar as full row, toolbar as inline pill -->
    <template v-if="isSidebar">
      <button
        type="button"
        class="add-favorite-btn"
        data-gem-skin="add.row"
        v-gex-tooltip="'Add a favorite or a folder'"
        @click="openAddDialog()"
      >
        <span class="add-icon" data-gem-skin="add-icon" data-gem-skin-decor><svg class="fav-add-star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" /><path class="fav-add-plus" d="M10 7.4v5.2M7.4 10h5.2" /></svg></span>
        <span class="add-label">Add favorite</span>
      </button>

      <!-- Error message -->
      <div v-if="error" class="fav-msg error" data-gem-skin="note.error">{{ error }}</div>

      <!-- Loading message -->
      <div v-if="loading" class="fav-msg" data-gem-skin="note">Loading...</div>

      <!-- Empty state -->
      <div
        v-if="!loading && !error && !visibleFavorites.length"
        class="fav-msg empty"
        data-gem-skin="note.empty"
      >
        No favorites yet
      </div>

      <!-- Vertical list (0.3.3: GEM Shell's scroll area: ▲ / ▼ strips, at least two rows shown) -->
      <gex-scroll-area
        v-if="displayRootRows.length"
        ref="listArea"
        class="favorites-list-area"
        :min-height="52"
        :min-page-step="60"
      >
          <ul class="favorites-list" :class="{ dense }" ref="listEl">
            <!-- 0.6.0: the two sides (folders above, web pages below by default) and the separator between them -->
            <template v-for="row in displayRootRows" :key="rowId(row)">
            <li v-if="rowId(row) === firstEndKey" class="fav-side-sep" data-gem-skin="side-separator" aria-hidden="true"></li>
            <li
              class="fav-row"
              data-gem-skin="row"
              :data-gem-key="rowId(row)"
              :data-gem-state="rowState(rowId(row))"
              :class="dropRefused(rowId(row))"
              :data-fav-row-id="rowId(row)"
              :ref="el => sortable.setRowRef(row, el as HTMLElement | null)"
            >
              <!-- Folder row -->
              <button
                v-if="row.kind === 'folder'"
                type="button"
                class="fav-btn folder-btn"
                data-gem-skin="pill.list"
                :data-gem-state="pillState(rowId(row), row.node.id)"
                :data-fav-folder="row.node.id"
                data-rename-row
                @pointerdown.stop="sortable.startRowDrag(row, $event)"
                @click="openFolderDropdown(row.node, $event)"
                @contextmenu.prevent.stop="onFolderNodeMenu(row.node.id, $event)"
              >
                <span v-if="showIcons" class="fav-icon fav-folder" data-gem-skin="folder-icon" data-gem-skin-decor :data-gem-value="folderCount(row.node.id)" aria-hidden="true"></span>
                <span v-if="showLabels" class="fav-label">{{ row.node.label }}</span>
              </button>

              <!-- Item row -->
              <button
                v-else
                type="button"
                class="fav-btn"
                data-gem-skin="pill.list"
                :data-gem-state="pillState(rowId(row))"
                :data-fav-item="row.entry.id"
                data-rename-row
                @pointerdown.stop="sortable.startRowDrag(row, $event)"
                @click="openFavorite(row.entry, $event)"
                @auxclick="e => { if (e.button === 1) openFavorite(row.entry, e) }"
                @mousedown.middle.prevent
                @contextmenu.prevent.stop="onFavoriteMenu(row.entry.id, $event)"
                v-gex-tooltip="favTip(row.entry.label, row.entry.locations)"
              >
                <span v-if="showIcons" class="fav-icon" :class="{ 'fav-icon--multi': paneCount(row.entry.locations) > 1 }"><!-- 0.6.0: a web favorite: a globe; one mixing folders and pages: a small globe on its star. 0.7.0: the site's own icon in place of the globe when GEM Shell has it --><template v-if="placeKind(row.entry.locations) === 'web'"><img v-if="webIcon(row.entry.locations)" class="fav-site-icon" data-gem-skin="site-icon" :src="webIcon(row.entry.locations)!" :style="iconVar(row.entry.locations)" alt="" aria-hidden="true" draggable="false"><svg v-else class="fav-globe" data-gem-skin="globe" data-gem-skin-decor viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17M12 3c-3.2 3.4-3.2 14.6 0 18M12 3c3.2 3.4 3.2 14.6 0 18" /></svg></template><span v-else class="fav-star" data-gem-skin="star" data-gem-skin-decor>★</span><span v-if="placeKind(row.entry.locations) === 'mixed'" class="fav-web-mark" :class="{ 'fav-web-mark--out': isDialog }" data-gem-skin="web-mark" data-gem-skin-decor><img v-if="webIcon(row.entry.locations)" class="fav-site-icon" data-gem-skin="site-icon" :src="webIcon(row.entry.locations)!" :style="iconVar(row.entry.locations)" alt="" aria-hidden="true" draggable="false"><svg v-else class="fav-globe" data-gem-skin="globe" data-gem-skin-decor viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17M12 3c-3.2 3.4-3.2 14.6 0 18M12 3c3.2 3.4 3.2 14.6 0 18" /></svg></span><span v-if="paneCount(row.entry.locations) > 1" class="fav-pane-count" data-gem-skin="pane-count" data-gem-skin-decor>{{ paneCount(row.entry.locations) }}</span></span>
                <span v-if="showLabels" class="fav-label">
                  {{ row.entry.label || row.entry.locations.join(' + ') }}
                </span>
              </button>

              <!-- Actions (delete) -->
              <div class="fav-row-actions">
                <button
                  v-if="row.kind === 'folder'"
                  type="button"
                  class="icon-btn danger"
                  data-gem-skin="remove"
                  @pointerdown.stop
                  @click.stop="handleRemoveFolder(row.node.id)"
                  v-gex-tooltip="'Remove folder and its favorites'"
                >
                  ✕
                </button>
                <button
                  v-else
                  type="button"
                  class="icon-btn danger"
                  data-gem-skin="remove"
                  @pointerdown.stop
                  @click.stop="handleRemoveFavorite(row.entry.id)"
                  v-gex-tooltip="'Remove favorite'"
                >
                  ✕
                </button>
              </div>
            </li>
            </template>
          </ul>
      </gex-scroll-area>
    </template>

    <!-- Toolbar mode -->
    <template v-else>
      <div class="favorites-toolbar-container">
        <!-- LEFT gutter: stable controls that do NOT overlap scroll content -->
        <div class="fav-toolbar-gutter left">
          <button
            type="button"
            class="fav-edge-add"
            data-gem-skin="add"
            @click.stop="openAddDialog()"
            v-gex-tooltip="'Add a favorite or a folder'"
            aria-label="Add a favorite or a folder"
            :disabled="editMode"
          >
            <svg class="fav-add-star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" /><path class="fav-add-plus" d="M10 7.4v5.2M7.4 10h5.2" /></svg>
          </button>
        </div>

        <!-- The bar (0.3.3: GEM Shell's sideways scroll area: its strips while the favorites don't fit, the wheel
             scrolls it sideways) -->
        <gex-scroll-area ref="toolbarArea" axis="x" fill class="favorites-toolbar-area" :min-page-step="80">
          <div
            class="favorites-toolbar"
            :class="{ dense }"
            ref="toolbarEl"
          >
            <template
              v-for="row in displayRootRows"
              :key="rowId(row)"
            >
              <!-- 0.6.0: the separator: the right side's rows after it, at the bar's right end -->
              <span v-if="rowId(row) === firstEndKey" class="fav-side-sep fav-side-sep--bar" data-gem-skin="side-separator" aria-hidden="true"></span>
              <!-- Folder pill with dropdown -->
              <div
                v-if="row.kind === 'folder'"
                class="toolbar-folder-wrapper toolbar-sortable-item"
                data-gem-skin="row.bar"
                :data-gem-key="rowId(row)"
                :data-gem-state="rowState(rowId(row))"
                :class="dropRefused(rowId(row))"
                :ref="el => sortable.setRowRef(row, el as HTMLElement | null)"
                :data-fav-row-id="rowId(row)"
                @pointerdown.stop="sortable.startRowDrag(row, $event)"
              >
                <button
                  type="button"
                  class="fav-pill folder-pill"
                  data-gem-skin="pill"
                  :data-gem-state="pillState(rowId(row), row.node.id)"
                  :data-fav-folder="row.node.id"
                  data-rename-row
                  @click="openFolderDropdown(row.node, $event)"
                  @contextmenu.prevent.stop="onFolderNodeMenu(row.node.id, $event)"
                  v-gex-tooltip="row.node.label"
                >
                  <span class="fav-icon fav-folder" data-gem-skin="folder-icon" data-gem-skin-decor :data-gem-value="folderCount(row.node.id)" aria-hidden="true"></span>
                  <span v-if="showLabels" class="fav-label">{{ row.node.label }}</span>
                  <span class="dropdown-arrow" data-gem-skin="arrow" data-gem-skin-decor aria-hidden="true">▼</span>
                </button>

                <!-- Delete button -->
                <button
                  type="button"
                  class="icon-btn danger toolbar-delete-btn"
                  data-gem-skin="remove"
                  @pointerdown.stop
                  @click.stop="handleRemoveFolder(row.node.id)"
                  v-gex-tooltip="'Remove folder and its favorites'"
                >
                  ✕
                </button>
              </div>

              <!-- Regular item pill -->
              <div
                v-else
                class="toolbar-item-wrapper toolbar-sortable-item"
                data-gem-skin="row.bar"
                :data-gem-key="rowId(row)"
                :data-gem-state="rowState(rowId(row))"
                :class="dropRefused(rowId(row))"
                :ref="el => sortable.setRowRef(row, el as HTMLElement | null)"
                :data-fav-row-id="rowId(row)"
                @pointerdown.stop="sortable.startRowDrag(row, $event)"
              >
                <button
                  type="button"
                  class="fav-pill"
                  data-gem-skin="pill"
                  :data-gem-state="pillState(rowId(row))"
                  :data-fav-item="row.entry.id"
                  data-rename-row
                  @click="openFavorite(row.entry, $event)"
                  @contextmenu.prevent.stop="onFavoriteMenu(row.entry.id, $event)"
                  v-gex-tooltip="favTip(row.entry.label, row.entry.locations)"
                >
                  <span v-if="showIcons" class="fav-icon" :class="{ 'fav-icon--multi': paneCount(row.entry.locations) > 1 }"><!-- 0.6.0: a web favorite: a globe; one mixing folders and pages: a small globe on its star. 0.7.0: the site's own icon in place of the globe when GEM Shell has it --><template v-if="placeKind(row.entry.locations) === 'web'"><img v-if="webIcon(row.entry.locations)" class="fav-site-icon" data-gem-skin="site-icon" :src="webIcon(row.entry.locations)!" :style="iconVar(row.entry.locations)" alt="" aria-hidden="true" draggable="false"><svg v-else class="fav-globe" data-gem-skin="globe" data-gem-skin-decor viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17M12 3c-3.2 3.4-3.2 14.6 0 18M12 3c3.2 3.4 3.2 14.6 0 18" /></svg></template><span v-else class="fav-star" data-gem-skin="star" data-gem-skin-decor>★</span><span v-if="placeKind(row.entry.locations) === 'mixed'" class="fav-web-mark" :class="{ 'fav-web-mark--out': isDialog }" data-gem-skin="web-mark" data-gem-skin-decor><img v-if="webIcon(row.entry.locations)" class="fav-site-icon" data-gem-skin="site-icon" :src="webIcon(row.entry.locations)!" :style="iconVar(row.entry.locations)" alt="" aria-hidden="true" draggable="false"><svg v-else class="fav-globe" data-gem-skin="globe" data-gem-skin-decor viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17M12 3c-3.2 3.4-3.2 14.6 0 18M12 3c3.2 3.4 3.2 14.6 0 18" /></svg></span><span v-if="paneCount(row.entry.locations) > 1" class="fav-pane-count" data-gem-skin="pane-count" data-gem-skin-decor>{{ paneCount(row.entry.locations) }}</span></span>
                  <span v-if="showLabels" class="fav-label">
                    {{ row.entry.label || row.entry.locations.join(' + ') }}
                  </span>
                </button>

                <!-- Delete button -->
                <button
                  type="button"
                  class="icon-btn danger toolbar-delete-btn"
                  data-gem-skin="remove"
                  @pointerdown.stop
                  @click.stop="handleRemoveFavorite(row.entry.id)"
                  v-gex-tooltip="'Remove favorite'"
                >
                  ✕
                </button>
              </div>
            </template>
          </div>
        </gex-scroll-area>
      </div>

    </template>
  </div>
</template>

<style scoped src="./Widget.css"></style>
<style skin>
/* Favorites' look, what a skin changes (0.5.0, 2026-12-02; GEM Shell's claude/favorites-motion-design.md): its
   colours (from the theme), the pills and rows, the stars and the drawn folders, the drag marks, and its quiet motion:
   a new favorite's star pops in, a removed one fades where it stood, the others slide to their place, a folder's lid
   opens with its menu and bumps when something goes in, "already a favorite" glows twice. Layout stays in Widget.css. */
@colours favorites "Favorites" at(.favorites-root) glass {
    base "Background (grid)": fill var(--gex-widget-bg);
    text "Text": theme(fg) on(base);
    star "Stars": decor theme(accent) on(base);
    folder "Folders": decor theme(accent) on(base);
    accent "Highlight": control theme(accent) on(base);
    on-accent "On the highlight": theme(onAccent) on(accent);
    remove "Remove": decor theme(danger) on(base);
}

/* Its slots: what the Skins page calls them, and the states they can be in */
@slot row "Rows" states(dragged "Being moved", drop-before "A drop goes before it", drop-after "A drop goes after it", drop-inside "A drop goes inside");
@slot row.bar "Rows (bar)";
@slot pill "Favorites" states(open "Its menu open", pointed "Pointed at");
@slot pill.list "Favorites (list)";
@slot star "Stars";
@slot pane-count "Side by side count";
@slot folder-icon "Folder icons";
@slot arrow "Folder arrows";
@slot remove "Remove buttons";
@slot add "Add button";
@slot add.row "Add button (list)";
@slot add-icon "Add button's star (list)";
@slot note "Messages";
@slot note.empty "No favorites yet";
@slot note.error "Error";
@slot note.conflict "Already a favorite";   /* 0.5.3: the Add / Edit favorite dialog's warning */

/* ── Motion, kept quiet ── */
@keyframes fav-pop { 0% { opacity: 0; scale: 60%; } 65% { opacity: 1; scale: 112%; } 100% { scale: 100%; } }
@keyframes fav-ring { 0% { opacity: 60%; scale: 70%; } 100% { opacity: 0; scale: 150%; } }
@keyframes fav-fade { 0% { opacity: 0; } 100% { opacity: 1; } }
@keyframes fav-leave { 0% { opacity: 1; scale: 100%; } 100% { opacity: 0; scale: 92%; } }
@keyframes fav-bump { 0% { scale: 100%; } 45% { scale: 112%; } 100% { scale: 100%; } }
@keyframes fav-point {
    0% { box-shadow: inset 0 0 0 0 #00000000; }
    50% { box-shadow: inset 0 0 0 2px mix(var(--my-accent) 55%, transparent); background-color: mix(var(--my-accent) 14%, transparent); }
    100% { box-shadow: inset 0 0 0 0 #00000000; }
}

/* ── A row (the list's, the bar's): its identity is its data-gem-key ── */
row { -gem-glide: 180ms ease-out; }
row:leaving { animation: fav-leave 160ms ease-in forwards; }
row:dragged { opacity: 45%; }
row:drop-before::before {
    content: ""; top: -2px; right: 4px; bottom: auto; left: 4px; height: 2px; z-index: 1;
    background-color: var(--my-accent); border-radius: 1px; box-shadow: 0 0 4px #00000099;
}
row:drop-after::after {
    content: ""; top: auto; right: 4px; bottom: -2px; left: 4px; height: 2px; z-index: 1;
    background-color: var(--my-accent); border-radius: 1px; box-shadow: 0 0 4px #00000099;
}
/* The bar runs left to right: an upright line in the gap */
row.bar:drop-before::before { top: 2px; right: auto; bottom: 2px; left: -3px; width: 2px; }
row.bar:drop-after::after { top: 2px; right: -3px; bottom: 2px; left: auto; width: 2px; }

/* ── A favorite or a folder ── */
pill { border-radius: 6px; transition: 150ms ease; }
pill:hover { background-color: mix(var(--my-text) 10%, transparent); translate: 0 -1px; box-shadow: 0 2px 8px #00000033; }
pill:active { translate: 0 0; }
pill:arrived { animation: fav-fade 220ms ease-out 40ms backwards; }
pill:pointed { animation: fav-point 700ms ease-in-out 2; }
pill:drop-inside { background-color: mix(var(--my-accent) 18%, transparent); box-shadow: inset 0 0 0 1px var(--my-accent); }
pill.list:hover { background-color: mix(var(--my-text) 6%, transparent); translate: 0 0; box-shadow: none; }

star { color: var(--my-star); transition: 150ms ease; }
star:hover { filter: brightness(125%); }   /* while its favorite is under the pointer (a decoration follows its button) */
star:arrived { animation: fav-pop 280ms ease-out; }
star:arrived::after {
    content: ""; top: -3px; right: -3px; bottom: -3px; left: -3px;
    border: 1px solid var(--my-star); border-radius: 50%;
    animation: fav-ring 420ms ease-out forwards;
}
pane-count { background-color: var(--my-accent); color: var(--my-on-accent); border-radius: 6px; font-weight: 700; }

/* The folder: its back (the slot), its tab and its lid (decorations); the lid tilts open while its menu is */
folder-icon { background-color: mix(var(--my-folder) 55%, #000000); border-radius: 1px 2px 2px 2px; perspective: 100px; }
folder-icon::before {
    content: ""; top: -2px; right: auto; bottom: auto; left: 0; width: 45%; height: 3px;
    background-color: mix(var(--my-folder) 55%, #000000); border-radius: 1px 2px 0 0;
}
folder-icon::after {
    content: ""; top: 22%; left: 0; right: 0; bottom: 0;
    background-color: var(--my-folder); border-radius: 2px;
}
folder-icon:open::after { rotate: x -50deg; }
folder-icon:arrived { animation: fav-pop 280ms ease-out; }
folder-icon:changed { animation: fav-bump 200ms ease-out; }
arrow { opacity: 60%; transition: 200ms ease; }
arrow:hover { opacity: 100%; }
arrow:open { rotate: 180deg; opacity: 100%; }

remove { border-radius: 4px; }
remove:hover { background-color: mix(var(--my-remove) 16%, transparent); }

/* ── Adding ── */
add { color: mix(var(--my-text) 80%, transparent); border-radius: 6px; }
add:hover { color: var(--my-accent); background-color: mix(var(--my-text) 10%, transparent); }
add:disabled { opacity: 30%; }
add.row { border: 1px dashed mix(var(--my-text) 30%, transparent); color: var(--my-text); }
add.row:hover { color: var(--my-text); background-color: mix(var(--my-text) 6%, transparent); border-color: mix(var(--my-text) 50%, transparent); }
add-icon { opacity: 80%; transition: 150ms ease; }
add-icon:hover { color: var(--my-accent); opacity: 100%; }

note { opacity: 80%; }
note.empty { opacity: 60%; font-style: italic; }
note.error { color: theme(danger); opacity: 100%; }
note.conflict { opacity: 100%; border-left: 3px solid theme(warning); border-radius: 8px; background-color: mix(theme(warning) 10%, transparent); }
</style>
