<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useScrollHints, observeSize } from 'gexplorer/widgets'
import { TreeController, key, label, newState, within, type Node, type Root, type RootSource, type TreeMemory, type TreeRow } from './tree'
import TreeColumn from './TreeColumn.vue'
import './tree.css'

const props = defineProps<{ roots: Root[]; source: RootSource; memory: TreeMemory; icon?: (path: string) => string; initialPath?: string | null; context?: string; widgetId?: string; cut?: (path: string) => boolean; textScale?: number }>()
// 0.6.4 (2026-11-14): GEM Shell's text scale (placement.size.textScale): rows 30px at 100 % text, and the widths that
// choose a layout (narrow, columns) compared "as at 100 %"
const scale = computed(() => props.textScale && props.textScale > 0 ? props.textScale : 1)
const rowH = computed(() => Math.round(30 * scale.value))
const emit = defineEmits<{
  (e: 'navigate', path: string): void
  (e: 'favorite', root: Root): void
  (e: 'add', path: string): void
  (e: 'refreshRoots'): void
  (e: 'menu', event: MouseEvent, path: string, layout: 'tree' | 'columns', states: string[]): void
  (e: 'clipboard', operation: 'copy' | 'cut' | 'paste', path: string): void
}>()
const tick = ref(0), selector = ref(false), query = ref(''), focused = ref('')
const panel = ref<HTMLElement | null>(null), scroll = ref<HTMLElement | null>(null), selectorScroll = ref<HTMLElement | null>(null), columnsScroll = ref<HTMLElement | null>(null), selectButton = ref<HTMLElement | null>(null), search = ref<HTMLInputElement | null>(null)
const scrollTop = ref(0), viewport = ref(480), panelWidth = ref(999)
const hoverCounts = ref<Record<string, { status: 'loading' | 'ready' | 'error'; total?: number; error?: string }>>({})
const treeId = `tv-${getCurrentInstance()?.uid}`
let pendingRestore: { scroll: number; anchor?: string } | null = null
type CountProbe = { timer?: ReturnType<typeof setTimeout>; source?: ReturnType<RootSource['open']>; off?: () => void }
const countProbes = new Map<string, CountProbe>()
let controller!: TreeController
function onTreeChange() {
  tick.value++
  const current = props.memory.roots[props.memory.active]
  if (current && controller?.root?.status === 'ready') current.rootTotal = controller.root.total
}
controller = new TreeController(props.source, onTreeChange)
const root = computed(() => props.roots.find(r => r.id === props.memory.active))
const state = computed(() => props.memory.roots[props.memory.active])
const narrow = computed(() => panelWidth.value / scale.value < 242)
/**
 * 0.7.0 (2026-12-04; GEM Shell's claude/treeview-conversion-design.md): the folders just opened: their rows are
 * `opening` a moment (the skin's slide-in), not the rows the list adds while you scroll.
 */
const openingPaths = ref<string[]>([])
function markOpening(path: string) {
  openingPaths.value = [...openingPaths.value.filter(p => p !== path), path]
  setTimeout(() => { openingPaths.value = openingPaths.value.filter(p => p !== path) }, 900)
}
function isOpening(path: string): boolean {
  return openingPaths.value.some(p => key(p) !== key(path) && within(path, p))
}
/** 0.7.0: a row's own states (its skin's): spine (on the selected folder's path), cut, opening; status (not a folder). */
function rowState(row: TreeRow): string | undefined {
  if (row.type !== 'node') return 'status'
  const p = row.node.path, sel = state.value?.selected
  return [sel && within(sel, p) ? 'spine' : '', props.cut?.(p) ? 'cut' : '', isOpening(p) ? 'opening' : ''].filter(Boolean).join(' ') || undefined
}
/**
 * The menu's situations for a right-click on <path> (entry.ts menuStates, 0.5.0): items set to
 * "Disable when…" one of them (defaults in entry.ts, the user's choice in sys:context-menus) grey out.
 */
function menuStatesFor(path: string): string[] {
  const focus = state.value?.focus
  const out: string[] = []
  if (narrow.value) out.push('narrow')
  if (!focus) out.push('unfocused')
  else if (key(focus) === key(path)) out.push('this-focused')
  return out
}
const columns = computed(() => props.context === 'grid' && panelWidth.value / scale.value >= 448)
const narrowNode = computed(() => {
  void tick.value
  const path = state.value?.narrowPath
  return (path && controller.find(path)) || controller.root
})
const rows = computed(() => {
  void tick.value
  return narrow.value && narrowNode.value ? controller.levelRows(narrowNode.value, 1) : controller.rows()
})
const start = computed(() => Math.max(0, Math.floor(scrollTop.value / rowH.value) - 6))
const visible = computed(() => rows.value.slice(start.value, start.value + Math.ceil(viewport.value / rowH.value) + 12))
const activePath = computed(() => state.value?.focus || root.value?.path || '')
const narrowParent = computed(() => {
  const node = narrowNode.value
  if (!node || key(node.path) === key(activePath.value)) return null
  return controller.rows().find(row => row.type === 'node' && key(row.node.path) === key(node.path))?.parent || activePath.value
})
const columnNodes = computed(() => {
  void tick.value
  const first = controller.root
  if (!first) return []
  const result = [first]
  const target = state.value?.columnPath || activePath.value
  let current = first
  while (target && key(current.path) !== key(target)) {
    const child = current.children.find(candidate => within(target, candidate.path))
    if (!child) break
    result.push(child); current = child
  }
  return result
})
const createTarget = computed(() => {
  if (columns.value) return columnNodes.value[columnNodes.value.length - 1]?.path || activePath.value
  if (narrow.value) return narrowNode.value?.path || activePath.value
  return state.value?.columnPath || activePath.value
})
const activeRow = computed(() => rows.value.findIndex(r => r.type === 'node' && key(r.node.path) === key(focused.value)))
const groups = computed(() => {
  const filtered = props.roots.filter(r => `${r.label} ${r.path}`.toLowerCase().includes(query.value.toLowerCase()))
  const result: { name: string; roots: Root[] }[] = []
  const recent = props.memory.recent.map(id => filtered.find(r => r.id === id)).filter((r): r is Root => !!r).slice(0, 4)
  if (!query.value && recent.length) result.push({ name: 'Recent', roots: recent })
  for (const name of [...new Set(filtered.map(r => r.group))]) result.push({ name, roots: filtered.filter(r => r.group === name) })
  return result
})
function saveScroll(mode = narrow.value) {
  if (!state.value || !scroll.value || pendingRestore) return
  const value = scroll.value.scrollTop
  const anchor = rows.value[Math.floor(value / rowH.value)]?.id
  if (mode) { state.value.narrowScroll = value; state.value.narrowAnchor = anchor }
  else { state.value.scroll = value; state.value.anchor = anchor }
}
function restoreScroll() {
  if (!scroll.value || !state.value) return
  const saved = pendingRestore || (narrow.value
    ? { scroll: state.value.narrowScroll || 0, anchor: state.value.narrowAnchor }
    : state.value)
  const i = rows.value.findIndex(r => r.id === saved.anchor)
  if (pendingRestore && i < 0 && [...controller.sessions.values()].some(s => s.node.status === 'loading' || s.node.loadingMore)) return
  scroll.value.scrollTop = i >= 0 ? i * rowH.value + saved.scroll % rowH.value : saved.scroll
  pendingRestore = null
  scrollTop.value = scroll.value.scrollTop
}
function mountRoot() {
  const r = root.value
  pendingRestore = narrow.value
    ? { scroll: state.value?.narrowScroll || 0, anchor: state.value?.narrowAnchor }
    : { scroll: state.value?.scroll || 0, anchor: state.value?.anchor }
  controller.setRoot(r?.kind === 'folder' ? activePath.value : '', state.value || newState())
  if (state.value && state.value.narrowPath && !within(state.value.narrowPath, activePath.value)) state.value.narrowPath = activePath.value
  if (state.value && (!state.value.columnPath || !within(state.value.columnPath, activePath.value))) state.value.columnPath = activePath.value
  focused.value = state.value?.selected || ''
  scrollTop.value = 0
  tick.value++
  nextTick(restoreScroll)
}
function choose(r: Root) {
  if (r.kind === 'unavailable') return
  if (r.kind === 'favorite') { emit('favorite', r); selector.value = false; return }
  if (r.kind === 'destination') { navigate(r.path); selector.value = false; return }
  saveScroll()
  props.memory.roots[r.id] ??= newState()
  props.memory.active = r.id
  props.memory.recent = [r.id, ...props.memory.recent.filter(id => id !== r.id)].slice(0, 8)
  selector.value = false
  nextTick(() => scroll.value?.focus())
}
function focusFolder(path: string) {
  if (!state.value) return
  saveScroll()
  if (!state.value.focus) state.value.beforeFocus = {
    expanded: [...state.value.expanded], scroll: state.value.scroll, anchor: state.value.anchor,
    narrowPath: state.value.narrowPath, narrowScroll: state.value.narrowScroll, narrowAnchor: state.value.narrowAnchor, columnPath: state.value.columnPath,
  }
  state.value.focus = path; state.value.scroll = 0; state.value.anchor = undefined
  state.value.narrowPath = path; state.value.narrowScroll = 0; state.value.narrowAnchor = undefined
  state.value.columnPath = path
  mountRoot()
}
function exitFocus() {
  if (!state.value) return
  const previous = state.value.beforeFocus
  state.value.focus = ''
  if (previous) Object.assign(state.value, previous)
  delete state.value.beforeFocus
  mountRoot()
}
function command(id: string, path: string) {
  if (id === 'focus') focusFolder(path)
  if (id === 'exit-focus') exitFocus()
  if (id === 'minimize-all') {
    controller.minimize()
    if (state.value) { state.value.narrowPath = activePath.value; state.value.narrowScroll = 0; state.value.narrowAnchor = undefined }
    scrollTop.value = 0
  }
  if (id === 'minimize-others') {
    // Narrow view (0.5.1): go into the folder and collapse the rest. It is opened first: the view shows
    // one level, of an opened folder (else it stayed on "Loading folders…").
    const node = narrow.value && state.value && within(path, activePath.value) ? controller.find(path) : undefined
    if (node && node !== controller.root && !controller.isExpanded(node.path)) controller.toggle(node)
    controller.minimize(path)
    if (node && state.value) {
      state.value.narrowPath = node.path; state.value.columnPath = node.path
      state.value.narrowScroll = 0; state.value.narrowAnchor = undefined
      focused.value = ''
      scrollTop.value = 0
    }
  }
  if (id === 'refresh') controller.refresh()
  nextTick(() => { if (scroll.value && scrollTop.value === 0) scroll.value.scrollTop = 0 })
}
function navigate(path: string) {
  try {
    props.source.navigate(path)
    if (state.value) state.value.selected = path
    focused.value = path
    emit('navigate', path)
  } catch { /* The adapter reports navigation failures through host UI. */ }
}
async function reveal(path = state.value?.selected || props.initialPath || '') {
  if (!path || !state.value || !within(path, root.value?.path || '')) return
  if (state.value.focus && !within(path, state.value.focus)) exitFocus()
  // Reveal only known loaded rows. Cross-pane/current-location synchronization needs the host API.
  const row = rows.value.find(r => key(r.node.path) === key(path) && r.type === 'node')
  if (row) { focused.value = row.node.path; await moveTo(row) }
}
function icon(path: string) { try { return props.icon?.(path) || '' } catch { return '' } }
function imageIcon(path: string) { return /^(data:|https?:|blob:|\/)/.test(icon(path)) }
function rootTip(r: Root) {
  if (r.kind === 'unavailable') return { content: r.label, detail: r.reason || 'This location is unavailable.' }
  const count = props.memory.roots[r.id]?.rootTotal
  const folders = count === undefined ? '' : `${count.toLocaleString()} ${count === 1 ? 'folder' : 'folders'} · `
  const kind = r.kind === 'favorite' ? 'Favorite · ' : ''
  const capacity = driveCapacity(r)
  return { content: `Go to ${r.label}`, detail: `${folders}${capacity ? `${capacity} · ` : ''}${kind}${r.path}` }
}
function formatBytes(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes)) return ''
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let value = Math.max(0, bytes), unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++ }
  return `${value >= 100 || unit === 0 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[unit]}`
}
function driveCapacity(r: Root) {
  const total = formatBytes(r.capacity?.total), free = formatBytes(r.capacity?.free)
  if (free && total) return `${free} free of ${total}`
  if (total) return `${total} total`
  return ''
}
function driveUsed(r: Root) {
  const total = r.capacity?.total, free = r.capacity?.free
  return total && free !== undefined ? `${Math.max(0, Math.min(100, (total - free) / total * 100))}%` : '0%'
}
// Folder links: where each points, asked once when hovered (sdk.fsLinkTarget through source.linkTarget)
type LinkInfo = { status: 'loading' } | { status: 'ready'; target: string | null; exists: boolean | null }
const linkInfo = ref<Record<string, LinkInfo>>({})
function probeLink(node: Node) {
  if (!node.link || !props.source.linkTarget) return
  const id = key(node.path)
  if (linkInfo.value[id]) return
  linkInfo.value = { ...linkInfo.value, [id]: { status: 'loading' } }
  void props.source.linkTarget(node.path).then(r => {
    linkInfo.value = { ...linkInfo.value, [id]: { status: 'ready', target: r?.target ?? null, exists: r?.targetExists ?? null } }
  })
}
function linkLine(node: Node): string {
  const info = linkInfo.value[key(node.path)]
  if (!info || info.status === 'loading' || !info.target) return 'Link'
  if (info.exists === false) return `Link to a folder that no longer exists: ${info.target}`
  // A junction to an ancestor: expanding it shows the same folders again, one level deeper
  if (within(node.path, info.target)) return `Link to a folder above it: ${info.target}`
  return `Link to ${info.target}`
}
/** A folder link whose folder is gone (known once hovered). */
function isBrokenLink(node: Node): boolean {
  const info = linkInfo.value[key(node.path)]
  return !!node.link && info?.status === 'ready' && info.exists === false
}
function folderTip(node: Node) {
  // Nothing to count behind a broken link
  if (isBrokenLink(node)) return { content: node.name, detail: `${linkLine(node)} · ${node.path}` }
  const known = node.version >= 0 ? { status: 'ready' as const, total: node.total } : hoverCounts.value[key(node.path)]
  let count = 'Hover to count subfolders'
  if (known?.status === 'loading') count = 'Counting subfolders…'
  else if (known?.status === 'error' && /access denied|elevat|administrator/i.test(known.error || '')) count = 'Needs elevated access'
  else if (known?.status === 'error') count = known.error ? `Could not count subfolders: ${known.error}` : 'Subfolder count unavailable'
  else if (known?.status === 'ready') count = known.total === 0 ? 'No subfolders' : `${known.total?.toLocaleString()} ${known.total === 1 ? 'subfolder' : 'subfolders'}`
  return { content: node.name, detail: `${node.link ? `${linkLine(node)} · ` : ''}${count} · ${node.path}` }
}
function finishCountProbe(id: string, result?: { status: 'ready'; total: number } | { status: 'error'; error: string }) {
  const probe = countProbes.get(id)
  if (!probe) return
  if (probe.timer) clearTimeout(probe.timer)
  probe.off?.(); probe.source?.close(); countProbes.delete(id)
  if (result) hoverCounts.value = { ...hoverCounts.value, [id]: result }
  else { const next = { ...hoverCounts.value }; delete next[id]; hoverCounts.value = next }
}
function beginCountProbe(node: Node) {
  probeLink(node)
  const id = key(node.path)
  if (node.version >= 0 || hoverCounts.value[id]?.status === 'ready' || countProbes.has(id)) return
  hoverCounts.value = { ...hoverCounts.value, [id]: { status: 'loading' } }
  const probe: CountProbe = {}
  probe.timer = setTimeout(() => {
    probe.timer = undefined
    if (isBrokenLink(node)) { finishCountProbe(id); return }
    try {
      const source = props.source.open(node.path, { consent: false })
      probe.source = source
      const update = () => {
        const snapshot = source.snapshot()
        if (snapshot.status === 'ready') finishCountProbe(id, { status: 'ready', total: snapshot.total })
        else if (snapshot.status === 'error' || snapshot.status === 'closed') finishCountProbe(id, { status: 'error', error: snapshot.error?.message || 'Folder unavailable' })
      }
      probe.off = source.subscribe(update)
      update()
    } catch (error) {
      finishCountProbe(id, { status: 'error', error: error instanceof Error ? error.message : 'Folder unavailable' })
    }
  }, 120)
  countProbes.set(id, probe)
}
function endCountProbe(node: Node) {
  const id = key(node.path)
  if (hoverCounts.value[id]?.status === 'loading') finishCountProbe(id)
}
function closeCountProbes() { for (const id of [...countProbes.keys()]) finishCountProbe(id) }
function enterNarrow(row: TreeRow) {
  markOpening(row.node.path)   // 0.7.0
  if (!controller.isExpanded(row.node.path)) controller.toggle(row.node)
  if (state.value) { state.value.narrowPath = row.node.path; state.value.columnPath = row.node.path; state.value.narrowScroll = 0; state.value.narrowAnchor = undefined }
  focused.value = ''
  scrollTop.value = 0
  nextTick(() => { if (scroll.value) scroll.value.scrollTop = 0; scroll.value?.focus() })
}
function leaveNarrow() {
  const node = narrowNode.value
  const parent = narrowParent.value
  if (!node || !parent || !state.value) return
  if (controller.isExpanded(node.path)) controller.toggle(node)
  state.value.narrowPath = parent
  state.value.columnPath = parent
  state.value.narrowScroll = 0; state.value.narrowAnchor = undefined
  focused.value = node.path
  scrollTop.value = 0
  nextTick(() => { if (scroll.value) scroll.value.scrollTop = 0; scroll.value?.focus() })
}
function toggle(row: TreeRow) {
  if (narrow.value) enterNarrow(row)
  else {
    focused.value = row.node.path
    const closing = controller.isExpanded(row.node.path)
    if (!closing) markOpening(row.node.path)   // 0.7.0
    controller.toggle(row.node)
    if (state.value) state.value.columnPath = closing && within(state.value.columnPath || '', row.node.path) ? row.parent || activePath.value : row.node.path
    nextTick(() => scroll.value?.focus())
  }
}
function openColumn(row: TreeRow) {
  if (!controller.isExpanded(row.node.path)) { markOpening(row.node.path); controller.toggle(row.node) }   // 0.7.0
  if (state.value) state.value.columnPath = row.node.path
  focused.value = row.node.path
  nextTick(() => scrollColumnsToEnd('smooth'))
}
function scrollColumnsToEnd(behavior: ScrollBehavior = 'auto') {
  const element = columnsScroll.value
  if (element) element.scrollTo({ left: element.scrollWidth, behavior })
}
function closeColumn(index: number) {
  const owner = columnNodes.value[index]
  const previous = columnNodes.value[index - 1]
  if (!owner || !previous || !state.value) return
  if (controller.isExpanded(owner.path)) controller.toggle(owner)
  state.value.columnPath = previous.path
  focused.value = owner.path
}
function foldColumn(index: number) {
  if (index === 0) {
    controller.minimize()
    if (state.value) state.value.columnPath = activePath.value
    focused.value = activePath.value
    return
  }
  closeColumn(index)
}
async function moveTo(row: TreeRow) {
  focused.value = row.node.path
  const index = rows.value.findIndex(r => r.id === row.id)
  const el = scroll.value
  if (!el) return
  const top = index * rowH.value
  if (top < el.scrollTop) el.scrollTop = top
  else if (top + rowH.value > el.scrollTop + el.clientHeight) el.scrollTop = top + rowH.value - el.clientHeight
  scrollTop.value = el.scrollTop
  await nextTick()
}
async function showCreated(path: string) {
  controller.refresh()
  const expires = Date.now() + 5000
  let node = controller.find(path)
  while (!node && Date.now() < expires) {
    await new Promise(resolve => setTimeout(resolve, 80))
    node = await controller.revealChild(path)
  }
  if (!node || !state.value) return false
  state.value.selected = path
  focused.value = path
  if (!columns.value) {
    const row = rows.value.find(candidate => candidate.type === 'node' && key(candidate.node.path) === key(path))
    if (row) await moveTo(row)
  }
  await nextTick()
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  const target = [...(panel.value?.querySelectorAll<HTMLElement>('[data-rename-id]') || [])]
    .find(element => key(element.dataset.renameId || '') === key(path))
  target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  return !!target
}
let typed = '', typedAt = 0
function keydown(event: KeyboardEvent) {
  if (event.target !== scroll.value) return
  if (event.key === 'ArrowLeft' && narrow.value && narrowParent.value) {
    event.preventDefault(); leaveNarrow(); return
  }
  const nodes = rows.value.filter(r => r.type === 'node')
  const index = nodes.findIndex(r => key(r.node.path) === key(focused.value))
  const row = nodes[index]
  let target: TreeRow | undefined
  // Ctrl+C / X / V are commands now (entry.ts, 0.5.2: GEM Shell hides shortcut keys from widgets).
  if (event.key === 'ArrowDown') target = nodes[Math.min(nodes.length - 1, index + 1)]
  else if (event.key === 'ArrowUp') target = nodes[Math.max(0, index - 1)]
  else if (event.key === 'Home') target = nodes[0]
  else if (event.key === 'End') target = nodes[nodes.length - 1]
  else if (event.key === 'ArrowRight' && row) {
    if (narrow.value) enterNarrow(row)
    else if (!controller.isExpanded(row.node.path)) { markOpening(row.node.path); controller.toggle(row.node) }   // 0.7.0
    else target = nodes[index + 1]?.parent === row.node.path ? nodes[index + 1] : undefined
  } else if (event.key === 'ArrowLeft' && row) {
    if (controller.isExpanded(row.node.path)) controller.toggle(row.node)
    else target = nodes.find(r => key(r.node.path) === key(row.parent))
  } else if (event.key === 'Enter' && row) navigate(row.node.path)
  else if (event.key === ' ' && row) narrow.value ? enterNarrow(row) : controller.toggle(row.node)
  else if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
    typed = Date.now() - typedAt > 800 ? event.key : typed + event.key; typedAt = Date.now()
    const ordered = [...nodes.slice(index + 1), ...nodes.slice(0, index + 1)]
    target = ordered.find(r => (!row || r.parent === row.parent) && r.node.name.toLowerCase().startsWith(typed.toLowerCase()))
  } else return
  event.preventDefault()
  if (target) void moveTo(target)
}
function onScroll() { scrollTop.value = scroll.value?.scrollTop || 0; saveScroll() }
watch(selector, async open => { if (open) { saveScroll(); query.value = ''; emit('refreshRoots'); await nextTick(); search.value?.focus() } else { await nextTick(); restoreScroll() } })
watch(() => props.roots, roots => {
  if (roots.some(r => r.id === props.memory.active && r.kind === 'folder')) return
  const next = roots.find(r => r.kind === 'folder' && props.initialPath && within(props.initialPath, r.path)) || roots.find(r => r.kind === 'folder')
  if (next) choose(next)
  else { props.memory.active = ''; controller.close(); tick.value++ }
}, { immediate: true })
watch(() => props.memory.active, mountRoot, { immediate: true })
watch(narrow, async (value, previous) => {
  saveScroll(previous)
  if (value && state.value) {
    const candidates = state.value.expanded.filter(path => within(path, activePath.value) && controller.find(path))
    if (!state.value.narrowPath || !within(state.value.narrowPath, activePath.value)) state.value.narrowPath = candidates[candidates.length - 1] || activePath.value
  }
  pendingRestore = value
    ? { scroll: state.value?.narrowScroll || 0, anchor: state.value?.narrowAnchor }
    : { scroll: state.value?.scroll || 0, anchor: state.value?.anchor }
  scrollTop.value = 0
  await nextTick(); restoreScroll()
})
watch(rows, async (next, previous) => {
  const anchor = previous[Math.floor(scrollTop.value / rowH.value)]?.id
  const offset = scrollTop.value % rowH.value
  await nextTick()
  if (!focused.value && next.some(r => r.type === 'node')) focused.value = next.find(r => r.type === 'node')!.node.path
  if (pendingRestore) { restoreScroll(); return }
  if (anchor && scroll.value) {
    const i = next.findIndex(r => r.id === anchor)
    if (i >= 0) scroll.value.scrollTop = i * rowH.value + offset
  }
  if (state.value?.anchor && !previous.length) restoreScroll()
})
watch([columns, () => columnNodes.value.length, columnsScroll], async ([enabled]) => {
  if (!enabled) return
  await nextTick()
  scrollColumnsToEnd()
}, { flush: 'post' })
const { hasOverflow, atStart, atEnd, scrollByPage } = useScrollHints({ scrollEl: scroll, axis: 'y', deps: () => `${rows.value.length}:${viewport.value}:${selector.value}`, minPageStep: 60 })
const { hasOverflow: columnsHaveOverflow, atStart: columnsAtStart, atEnd: columnsAtEnd, scrollByPage: scrollColumnsByPage } = useScrollHints({ scrollEl: columnsScroll, axis: 'x', wheel: { mode: 'transpose', source: 'x' }, deps: () => `${columns.value}:${columnNodes.value.length}:${panelWidth.value}`, minPageStep: 180 })
const { hasOverflow: selectorHasOverflow, atStart: selectorAtStart, atEnd: selectorAtEnd, scrollByPage: scrollSelectorByPage } = useScrollHints({
  scrollEl: selectorScroll,
  axis: 'y',
  deps: () => `${selector.value}:${query.value}:${groups.value.map(group => group.roots.length).join(':')}`,
  minPageStep: 60,
})
// 0.6.5 (2026-12-03): GEM Shell's observeSize (with the widget's box, at the pace the page can take while it resizes)
observeSize(scroll, (_s, el) => { viewport.value = (el as HTMLElement).clientHeight })
observeSize(panel, (_s, el) => { panelWidth.value = (el as HTMLElement).clientWidth })
onBeforeUnmount(() => { saveScroll(); closeCountProbes(); controller.close() })
/** The folder the keys' commands act on (0.5.2): the focused one, else the tree's focus, else its root. */
function commandTarget(): string {
  return focused.value || narrowNode.value?.path || activePath.value
}
defineExpose({ choose, focusFolder, command, exitFocus, reveal, showCreated, root, selector, commandTarget })
</script>

<template>
  <section ref="panel" class="tv-panel" data-gem-skin="panel" :class="{ 'tv-narrow': narrow, 'tv-grid-context': context === 'grid' }" aria-label="Tree View">
    <!-- 0.7.0: the panel's surface (its skin's), fading with Widget backgrounds -->
    <i class="tv-surface" data-gem-skin="surface" aria-hidden="true"></i>
    <header class="tv-header" data-gem-skin="header">
      <button ref="selectButton" class="tv-root" data-gem-skin="root-button" :aria-expanded="selector" aria-label="Choose root" v-gex-tooltip="{ content: 'Go to', detail: root ? `${root.label} · ${root.path}` : 'Choose a root or favorite.' }" @click="selector = !selector"><span class="tv-root-icon" data-gem-skin="folder-icon">▱</span><span><small v-if="root" class="tv-root-tag">root:</small>{{ root?.label || 'Choose a root' }}</span><span class="tv-chevron">⌄</span></button>
      <button class="tv-tool" data-gem-skin="tool" :disabled="!createTarget" v-gex-tooltip="{ content: 'New folder', detail: createTarget ? `Create a folder in ${label(createTarget)} and rename it.` : 'Choose a root first.' }" :aria-label="createTarget ? `Create new folder in ${label(createTarget)}` : 'Choose a root before creating a folder'" @click="createTarget && emit('add', createTarget)">＋</button>
      <button class="tv-tool" data-gem-skin="tool" v-gex-tooltip="{ content: 'Refresh', detail: 'Reload roots and the folders currently open in the tree.' }" aria-label="Refresh folders and roots" @click="controller.refresh(); emit('refreshRoots')">↻</button>
    </header>
    <div v-if="selector" class="tv-selector" @keydown.esc.stop="selector = false; selectButton?.focus()">
      <div class="tv-selector-heading"><strong>Go to</strong><span>Choose a root or favorite</span></div>
      <input ref="search" v-model="query" type="search" placeholder="Find a root…" aria-label="Find a root" />
      <div class="tv-root-results-shell">
        <button v-if="selectorHasOverflow" class="tv-scroll-hint tv-scroll-up" data-gem-skin="pager" :disabled="selectorAtStart" :aria-label="selectorAtStart ? 'At first root' : 'Scroll roots up'" @click="scrollSelectorByPage(-1)"><span>{{ selectorAtStart ? '—' : '▲' }}</span></button>
        <div ref="selectorScroll" class="tv-root-results">
          <section v-for="group in groups" :key="group.name">
            <h3>{{ group.name }}</h3>
            <button v-for="r in group.roots" :key="r.id" class="tv-root-option" data-gem-skin="root-option" :disabled="r.kind === 'unavailable'" v-gex-tooltip="rootTip(r)" @click="choose(r)"><span>{{ r.kind === 'favorite' ? '☆' : r.kind === 'unavailable' ? '◌' : '▱' }}</span><span><strong>{{ r.label }}</strong><small>{{ r.reason || (driveCapacity(r) ? `${driveCapacity(r)} · ${r.path}` : r.path) }}</small><span v-if="r.capacity?.total" class="tv-drive-meter" data-gem-skin="meter" aria-hidden="true"><i :style="{ width: driveUsed(r) }"></i></span></span><span v-if="r.id === memory.active">✓</span></button>
          </section>
          <p v-if="!groups.length" class="tv-notice">No matching roots.</p>
        </div>
        <button v-if="selectorHasOverflow" class="tv-scroll-hint tv-scroll-down" data-gem-skin="pager" :disabled="selectorAtEnd" :aria-label="selectorAtEnd ? 'At last root' : 'Scroll roots down'" @click="scrollSelectorByPage(1)"><span>{{ selectorAtEnd ? '—' : '▼' }}</span></button>
      </div>
      <button class="tv-text-button" data-gem-skin="link" @click="selector = false; selectButton?.focus()">Back to tree</button>
    </div>
    <template v-else>
      <div v-if="state?.focus" class="tv-focus-strip" data-gem-skin="focus-strip"><span v-gex-tooltip="state.focus">Focused: {{ label(state.focus) }}</span><button data-gem-skin="link" @click="exitFocus">Entire {{ root?.label }}</button></div>
      <div v-if="narrow && narrowNode" class="tv-narrow-level" data-gem-skin="level">
        <!-- 0.5.5 (Guillaume): the up row is split: its icon shows the parent's folders here (the pane stays), its
             name takes the focused pane there. The level shown takes the pane there too, so a root (C:, D:) can be
             reached: it is never a row of its own. -->
        <div v-if="narrowParent" class="tv-narrow-up">
          <button class="tv-up-step" data-gem-skin="level-button" v-gex-tooltip="{ content: `Up to ${label(narrowParent)}`, detail: 'Shows its folders here. The pane stays where it is.' }" :aria-label="`Collapse ${narrowNode.name} and show ${label(narrowParent)}`" @click="leaveNarrow"><span class="tv-folder-up-icon" aria-hidden="true"><span>↑</span></span></button>
          <button class="tv-up-go" data-gem-skin="level-button" v-gex-tooltip="{ content: `Go to ${label(narrowParent)}`, detail: narrowParent }" :aria-label="`Open ${label(narrowParent)} in the pane`" @click="navigate(narrowParent)" @auxclick="e => { if (e.button === 1) navigate(narrowParent!) }" @mousedown.middle.prevent><strong>{{ label(narrowParent) }}</strong></button>
        </div>
        <button class="tv-narrow-here" data-gem-skin="level-button" v-gex-tooltip="{ content: `Go to ${narrowNode.name}`, detail: narrowNode.path }" :aria-label="`Open ${narrowNode.name} in the pane`" @click="navigate(narrowNode.path)" @auxclick="e => { if (e.button === 1) navigate(narrowNode!.path) }" @mousedown.middle.prevent><span data-gem-skin="folder-icon">▱</span><strong>{{ narrowNode.name }}</strong></button>
      </div>
      <div v-if="columns" class="tv-columns-shell">
        <button v-if="columnsHaveOverflow" class="tv-column-page tv-column-page-left" data-gem-skin="pager" :disabled="columnsAtStart" :aria-label="columnsAtStart ? 'At first folder level' : 'Show previous folder levels'" @click="scrollColumnsByPage(-1)">{{ columnsAtStart ? '│' : '‹' }}</button>
        <div ref="columnsScroll" class="tv-columns-strip">
          <TreeColumn v-for="(node, index) in columnNodes" :key="node.path" :owner="node" :rows="controller.levelRows(node, index + 1)" :column="index" :active-child="columnNodes[index + 1]?.path" :selected="state?.selected" :focused="focused" :icon="icon" :widget-id="widgetId" :expanded="path => controller.isExpanded(path)" :cut="cut" :opening="isOpening" :tip="folderTip" :row-h="rowH" @open="openColumn" @back="closeColumn" @fold="foldColumn" @navigate="navigate" @focus="focused = $event" @clipboard="(operation, path) => emit('clipboard', operation, path)" @menu="(event, path) => emit('menu', event, path, 'columns', menuStatesFor(path))" @more="controller.more($event)" @retry="controller.retry($event)" @probe="beginCountProbe" @end-probe="endCountProbe" />
        </div>
        <button v-if="columnsHaveOverflow" class="tv-column-page tv-column-page-right" data-gem-skin="pager" :disabled="columnsAtEnd" :aria-label="columnsAtEnd ? 'At current folder level' : 'Show deeper folder levels'" @click="scrollColumnsByPage(1)">{{ columnsAtEnd ? '│' : '›' }}</button>
      </div>
      <div v-else class="tv-tree-shell">
        <button v-if="hasOverflow" class="tv-scroll-hint tv-scroll-up" data-gem-skin="pager" :disabled="atStart" :aria-label="atStart ? 'At top' : 'Scroll up'" @click="scrollByPage(-1)"><span>{{ atStart ? '—' : '▲' }}</span></button>
        <div ref="scroll" class="tv-tree" tabindex="0" role="tree" :aria-label="narrow && narrowNode ? `${narrowNode.name} folders` : root?.label || 'Folders'" :aria-activedescendant="activeRow >= start && activeRow < start + visible.length ? `${treeId}-row-${activeRow}` : undefined" @keydown="keydown" @scroll="onScroll">
          <div :style="{ height: `${rows.length * rowH}px`, position: 'relative' }">
          <div v-for="(row, i) in visible" :id="`${treeId}-row-${start + i}`" :key="row.id" class="tv-row" data-gem-skin="row" :data-gem-key="row.id" :data-gem-state="rowState(row)" :class="{ 'tv-selected': state?.selected && key(state.selected) === key(row.node.path) && row.type === 'node', 'tv-keyboard': focused && key(focused) === key(row.node.path) && row.type === 'node', 'tv-spine': state?.selected && within(state.selected, row.node.path) && row.type === 'node', 'tv-status': row.type !== 'node', 'tv-cut': row.type === 'node' && !!cut?.(row.node.path) }" :style="{ top: `${(start + i) * rowH}px`, height: `${rowH}px`, paddingLeft: `${Math.min(row.depth - 1, 7) * 14 * scale + 4}px` }" :role="row.type === 'node' ? 'treeitem' : undefined" :aria-level="row.type === 'node' ? row.depth : undefined" :aria-expanded="row.type === 'node' ? controller.isExpanded(row.node.path) : undefined" :aria-selected="row.type === 'node' ? key(state?.selected || '') === key(row.node.path) : undefined" :aria-posinset="row.pos" :aria-setsize="row.size" :aria-busy="row.type === 'node' && controller.isExpanded(row.node.path) && row.node.status === 'loading' ? true : undefined" @contextmenu.prevent="emit('menu', $event, row.node.path, 'tree', menuStatesFor(row.node.path))">
            <template v-if="row.type === 'node'">
              <button class="tv-disclosure" data-gem-skin="disclosure" :data-gem-state="!narrow && controller.isExpanded(row.node.path) ? 'open' : undefined" tabindex="-1" :aria-label="narrow ? `Show ${row.node.name}` : `${controller.isExpanded(row.node.path) ? 'Collapse' : 'Expand'} ${row.node.name}`" @click="toggle(row)">›</button>
              <button class="tv-name" data-gem-skin="name" tabindex="-1" :data-rename-id="row.node.path" :data-rename-value="row.node.name" :data-widget-id="widgetId || undefined" v-gex-tooltip="folderTip(row.node)" @mouseenter="beginCountProbe(row.node)" @mouseleave="endCountProbe(row.node)" @focus="beginCountProbe(row.node)" @blur="endCountProbe(row.node)" @click="navigate(row.node.path); scroll?.focus()" @auxclick="e => { if (e.button === 1) navigate(row.node.path) }" @mousedown.middle.prevent><img v-if="imageIcon(row.node.path)" :src="icon(row.node.path)" alt="" /><span v-else class="tv-folder" data-gem-skin="folder-icon">{{ icon(row.node.path) || '▱' }}</span><span>{{ row.node.name }}</span><span v-if="row.node.link" class="tv-link" aria-label="(link)">↗</span></button>
            </template>
            <template v-else-if="row.type === 'error'"><span v-gex-tooltip="row.node.error">{{ row.node.error }}</span><button data-gem-skin="link" @click="controller.retry(row.node)">Retry</button></template>
            <template v-else-if="row.type === 'more'"><button data-gem-skin="link" :disabled="row.node.loadingMore" @click="controller.more(row.node)">{{ row.node.loadingMore ? 'Loading…' : `Show more (${row.node.children.length} of ${row.node.total})` }}</button></template>
            <span v-else>{{ row.type === 'loading' ? 'Loading folders…' : 'No subfolders' }}</span>
          </div>
          </div>
          <p v-if="!root" class="tv-notice">Choose a root or add a folder to begin.</p>
        </div>
        <button v-if="hasOverflow" class="tv-scroll-hint tv-scroll-down" data-gem-skin="pager" :disabled="atEnd" :aria-label="atEnd ? 'At bottom' : 'Scroll down'" @click="scrollByPage(1)"><span>{{ atEnd ? '—' : '▼' }}</span></button>
      </div>
    </template>
  </section>
</template>
