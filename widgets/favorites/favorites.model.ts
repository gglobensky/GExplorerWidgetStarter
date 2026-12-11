import type {
  FavoriteTreeItem,
  FavoriteTreeFolder,
  FavoriteTreeNode,
} from 'gexplorer/widgets'

// 0.4.0: the folder menus' rows are GEM Shell's menu rows (useFolderMenus.ts): MenuRow, OpenMenu and buildMenuRows
// went with FolderMenu.vue.

// A "root row" in the sidebar list: either a folder node or a root-level item favorite
export type RootRow =
  | { kind: 'folder'; node: FavoriteTreeFolder }
  | { kind: 'item'; entry: FavoriteTreeItem }

export type RootRowId = string
export type FavoritesNodeKind = 'folder' | 'item'

export function rowId(row: RootRow): RootRowId {
  return row.kind === 'folder'
    ? `folder:${row.node.id}`
    : `item:${row.entry.id}`
}

export function parseRootRowId(id: RootRowId): { kind: FavoritesNodeKind; key: string } {
  if (id.startsWith('folder:')) return { kind: 'folder', key: id.slice('folder:'.length) }
  if (id.startsWith('item:')) return { kind: 'item', key: id.slice('item:'.length) }
  // Fallback: treat as an item id
  return { kind: 'item', key: id }
}

/**
 * The top level of the tree as rows: folders and favorites, in the user's order. CHANGED (0.6.0, web favorites): the
 * left side's first (side 'start', or none), then the right side's ('end'), each in the user's order.
 */
export function buildRootRows(tree: FavoriteTreeNode[]): RootRow[] {
  const rows = tree.map((n): RootRow => n.kind === 'folder'
    ? { kind: 'folder' as const, node: n }
    : { kind: 'item' as const, entry: n })
  return [...rows.filter(r => sideOfRow(r) === 'start'), ...rows.filter(r => sideOfRow(r) === 'end')]
}

/** NEW (0.6.0): the side of the bar a top-level row is on (GEM Shell keeps it: dragging across, the Edit dialog). */
export function sideOfRow(row: RootRow): 'start' | 'end' {
  return (row.kind === 'folder' ? row.node.side : row.entry.side) === 'end' ? 'end' : 'start'
}

/** NEW (0.6.0): a web address (https://, http://). */
export function isWebLocation(location: string): boolean {
  return /^https?:\/\//i.test((location || '').trim())
}

/** NEW (0.6.0): what a favorite opens: folders (and pages) only, web pages only, or both side by side. */
export function placeKind(locations: string[] | undefined): 'folders' | 'web' | 'mixed' {
  const l = locations ?? []
  const web = l.filter(isWebLocation).length
  return web === 0 ? 'folders' : web === l.length ? 'web' : 'mixed'
}

/** NEW (0.6.0): a location as the tooltip shows it (a web address without its https://). */
function shownLocation(location: string): string {
  return isWebLocation(location) ? location.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '') : location
}

/** A favorite's tooltip: its name, then every place it opens (side by side: all of them). */
export function placeTooltip(label: string | undefined, locations: string[] | undefined): string {
  const where = (locations ?? []).map(shownLocation).join('\n')
  return label ? (where ? `${label}\n${where}` : label) : where
}

export function guessLabelFromPath(path: string): string {
  const p = (path || '').replace(/[\\/]+$/, '')
  if (!p) return ''
  const parts = p.split(/[/\\]/).filter(Boolean)
  return parts[parts.length - 1] || p
}

/** FavoriteDialog.vue's props (0.2.0): adding or editing a favorite, or a new folder. */
export type FavoriteDialogProps = {
  /** 'item': a favorite; 'folder': a folder of favorites. */
  mode: 'item' | 'folder'
  /** Editing this favorite (else adding). */
  editingId?: string | null
  locations?: string[]
  label?: string
  /** The folder of favorites it goes in ('' = the top level). */
  parentId?: string
  /** Favorite / Folder can be switched (adding from the + button). */
  canSwitch?: boolean
  /** NEW (0.6.0): editing: its side of the bar (top level). */
  side?: 'start' | 'end'
  /** A note shown on opening (more than 4 folders were given). */
  notice?: string | null
  /** Done: the favorites changed. */
  onSaved?: () => void | Promise<void>
  close?: () => void
}
