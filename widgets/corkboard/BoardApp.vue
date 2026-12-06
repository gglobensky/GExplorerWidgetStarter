<!-- widgets/corkboard/BoardApp.vue (0.5.0: was Widget.vue, which now chooses the board or the pad) -->
<!--
    GEM CORKBOARD (0.1.0): the toolbar (board switcher, search, new note, snap, ⋯), then the board (Board.vue) or
    the open stack (StackView.vue). The desk (store.ts) is provided to both. Keys arrive as commands (onCommand),
    right-click menus are GEM Shell's (menus.ts, onMenuItem), dialogs are GEM Shell popovers and message boxes.
-->
<template>
    <div ref="rootEl" class="cb-root" :class="['surf-' + (board?.surface ?? 'cork'), { narrow, tight, tiny }]" tabindex="-1" @paste="onPaste">
        <div class="cb-bar" data-gem-skin="bar">
            <button ref="boardBtn" class="cb-boardchip" type="button" v-gex-tooltip="`Boards (${desk.d.value.boards.length})`" @click="boardMenu">
                <span class="cb-bsw" :class="'surf-' + board?.surface"></span>
                <span class="cb-bt" data-gem-skin="hand">{{ board?.title || 'Untitled board' }}</span>
                <span v-if="due" class="cb-bdue" v-gex-tooltip="`${due} due today or late`">{{ due }}</span>
                <span class="cb-caret">▾</span>
            </button>
            <div class="cb-search">
                <input ref="searchEl" v-model="query" type="search" placeholder="Search notes" aria-label="Search notes"
                       autocomplete="off" @keydown="onSearchKey" @focus="searchOpen = true" @blur="closeSearchSoon" />
                <div v-if="searchOpen && query.trim()" class="cb-results">
                    <button v-for="(r, k) in results" :key="r.n.id" class="cb-res" :class="{ on: k === resultAt }" type="button"
                            @mousedown.prevent="openResult(r)">
                        <span class="cb-rs" :class="'c-' + r.s.color">{{ r.where }}</span>
                        <span class="cb-rt">{{ r.title }}</span>
                        <span class="cb-rx"><template v-for="(p, i) in r.parts" :key="i"><mark v-if="i === 1">{{ p }}</mark><template v-else>{{ p }}</template></template></span>
                    </button>
                    <div v-if="!results.length" class="cb-none">No notes contain “{{ query.trim() }}”</div>
                </div>
            </div>
            <button class="cb-ib" type="button" v-gex-command="'new-note'" aria-label="New note">＋</button>
            <button v-if="!desk.focused.value" class="cb-ib" type="button" :aria-pressed="desk.d.value.snap"
                    v-gex-tooltip="desk.d.value.snap ? 'Snapping to the grid (Alt while dragging: freely)' : 'Placing freely (Alt while dragging: snap)'"
                    aria-label="Snap to the grid" @click="toggleSnap">▦</button>
            <button ref="moreBtn" class="cb-ib" type="button" v-gex-tooltip="'More'" aria-label="More" @click="appMenu">⋯</button>
        </div>
        <div class="cb-main">
            <i class="cb-surface" data-gem-skin="board" aria-hidden="true"></i>
            <template v-if="desk.ready.value">
                <StackView v-if="focusedId" ref="stackView" :key="focusedId" />
                <template v-else>
                    <Board ref="boardView" />
                    <PhotoView v-if="photoId" ref="photoView" :key="photoId" />
                </template>
            </template>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, provide, inject, onMounted, onBeforeUnmount, markRaw } from 'vue'
import { useGemContext, type WidgetSdk, type WidgetMenuItemMessage } from 'gexplorer/widgets'
import Board from './Board.vue'
import StackView from './StackView.vue'
import PhotoView from './PhotoView.vue'
import BoardDialog from './dialogs/BoardDialog.vue'
import GroupDialog from './dialogs/GroupDialog.vue'
import DueDialog from './dialogs/DueDialog.vue'
import { createDesk, type PictureSource } from './store'
import { SHARED, type Shared } from './shared'
import { createMenus } from './menus'
import { dueCount, noteText, noteLabel, parseText, blk, uid, type Stack, type Group, type Block, type Photo, type Item } from './model'
import { exportStack, exportBoard, stackMarkdown, boardMarkdown, importStack, importBoard, copyKind, ARCHIVE_JSON, type InlinePicture, type CopyFiles } from './exchange'
import { makeZip, readZip, isZip, type ZipEntryIn } from './zip'
import { undoInk, type InkUndo } from 'gexplorer/widgets'
import type { InkTool } from './model'

const props = defineProps<{
    sourceId: string
    config?: Record<string, any>
}>()

const sdk = inject<WidgetSdk>('widgetSdk')!
const ui = sdk.ui!()
// 0.5.0: the copy's desk on GEM Shell's live document (sdk.instanceData): a pad holding one of its notes edits the same data
const desk = createDesk(sdk)

// ── Shared with Board.vue and StackView.vue ─────────────────────────────────
const tool = ref<InkTool>('k')
const inkHistory: InkUndo[] = []
const shared: Shared = {
    desk, sdk, ui, tool,
    inkDone(u: InkUndo) { inkHistory.push(u); if (inkHistory.length > 200) inkHistory.shift(); desk.save() },
    inkUndo() {
        const u = inkHistory.pop()
        if (!u) { desk.told('Nothing to undo on the ink'); return }
        undoInk(u); desk.save(); stackView.value?.redraw(); photoView.value?.redraw()
    },
    menus: null as unknown as Shared['menus'],
    async pickPictures(o) {
        const paths = await ui.openFiles({ title: o.title, acceptLabel: o.acceptLabel, multiple: !!o.multiple, access: 'read',
            filters: [{ label: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }] })
        return paths ?? []
    },
    /** A picture file into the open note (after a block), or (0.2.0) pinned on the board. */
    async addPicture(file: PictureSource, afterId: string | null) {
        if (!desk.focused.value || !stackView.value) { await desk.addPhoto(file); return }
        const pic = await desk.makePicture(file)
        if (!pic) return
        const block: Block = { id: uid(), t: 'img', lvl: 0, ...pic, ink: [] }
        if (desk.focused.value && stackView.value) { stackView.value.insertBlock(block, afterId); desk.told('Picture added: draw on it to mark it up') }
    },
    pages: () => boardView.value?.pages() ?? 1,
}
provide(SHARED, shared)

const rootEl = ref<HTMLElement | null>(null)
const boardBtn = ref<HTMLElement | null>(null)
const moreBtn = ref<HTMLElement | null>(null)
const searchEl = ref<HTMLInputElement | null>(null)
/** What the open stack and the board expose (StackView.vue / Board.vue defineExpose). */
type StackViewApi = {
    editorCommand(id: string, blockId?: string): void
    insertBlock(b: Block, afterId: string | null): void
    clearInk(blockId: string): void
    removeBlock(blockId: string): void
    appendText(text: string): void
    focusSoon(): void
    redraw(): void
    titleNote(id: string): void
    tableOp(op: string, blockId: string): void
}
type BoardApi = { flip(dir: number): void; pages(): number }
const stackView = ref<StackViewApi | null>(null)
const boardView = ref<BoardApi | null>(null)
const photoView = ref<{ redraw(): void } | null>(null)
const photoId = computed(() => desk.openPhotoObj.value?.id ?? null)
/** 0.2.1: pictures to pin chosen in GEM Shell's own file dialog (several at once: each on the next free cell). */
async function pickPhotos(at: { col: number; row: number } | null) {
    const paths = await shared.pickPictures({ title: 'Pin pictures on the board', acceptLabel: 'Pin', multiple: true })
    for (const [i, path] of paths.entries()) await desk.addPhoto({ path }, i === 0 ? at : null)
}
async function captionAsk(p: Photo) {
    const v = await ui.prompt('Caption', { value: p.caption, placeholder: 'What is it? Who, where, when…', okLabel: 'Save' })
    if (v != null) desk.setCaption(p, v)
}
async function deletePhotoAsk(p: Photo) {
    const ok = await ui.confirm(p.caption ? `Take “${p.caption}” off the board?` : 'Take this picture off the board?', {
        detail: `The picture${p.ink.length ? ' and what is drawn on it' : ''} goes. You can undo right after.`, okLabel: 'Take it off', danger: true,
    })
    if (ok) desk.deletePhoto(p)
}
const focusedId = computed(() => desk.focused.value?.id ?? null)

const board = computed(() => desk.board.value)
const due = computed(() => { void desk.tick.value; return board.value ? dueCount(desk.d.value, board.value.id) : 0 })
// 0.6.2: from GEM Shell's context (was placement.context); tight / tiny: the board's narrow layouts, by its box at 100 %
// text (were container queries at 520 and 460 px)
const gem = useGemContext()
const narrow = computed(() => gem.place === 'sidebar')
const tight = computed(() => gem.box.width > 0 && gem.box.width <= 520)
const tiny = computed(() => gem.box.width > 0 && gem.box.width <= 460)

// ── Dialogs (GEM Shell popovers) ─────────────────────────────────────────────
function center(component: any, title: string, p: Record<string, unknown>) {
    const anchor = rootEl.value
    if (!anchor) return
    ui.openPopover({ anchor, component: markRaw(component), placement: 'center', title, props: p, maxWidth: 560 })
}
function newBoard() {
    center(BoardDialog, 'New board', { title: '', surface: 'felt', create: true,
        onSave: (title: string, surface: any) => desk.createBoard(title, surface) })
}
function editBoardDialog() {
    const b = board.value
    center(BoardDialog, 'Edit board', { title: b.title, surface: b.surface, create: false,
        onSave: (title: string, surface: any) => desk.editBoard(b, title, surface) })
}
async function deleteBoardAsk() {
    const b = board.value
    if (desk.d.value.boards.length < 2) return
    const st = desk.d.value.stacks.filter(s => s.board === b.id)
    const notes = st.reduce((a, s) => a + s.notes.length, 0)
    const ok = await ui.confirm(`Delete “${b.title || 'Untitled board'}”?`, {
        detail: `Its ${st.length} stack${st.length === 1 ? '' : 's'} and ${notes} note${notes === 1 ? '' : 's'} are deleted with it. You can undo right after.`,
        okLabel: 'Delete board', danger: true,
    })
    if (ok) desk.deleteBoard(b)
}
function groupDialog(o: { group?: Group; stack?: Stack; want?: { col: number; row: number } | null }) {
    center(GroupDialog, o.group ? 'Edit group' : 'New group', {
        name: o.group?.name ?? '', due: o.group?.due ?? null, create: !o.group,
        onSave: (name: string, dueDate: string | null) => {
            if (o.group) desk.editGroup(o.group, name, dueDate)
            else desk.createGroup({ name, due: dueDate, stack: o.stack, want: o.want ?? undefined })
        },
    })
}
function dueDialog(t: Stack | Group) {
    center(DueDialog, `Due date for “${t.name}”`, { due: t.due, onSave: (v: string | null) => desk.setDue(t, v) })
}

// ── Files (0.2.2): a board as a .gembrd file, a stack as a .gemstk file, opened by another Corkboard ──
// 0.2.3: the only way out (the Export dialog, a copy as text, went: Guillaume). Markdown is a type in the save dialog.
type CopyFileKind = 'board' | 'stack'
const FILE_KINDS: Record<CopyFileKind, { ext: string; label: string }> = {
    board: { ext: 'gembrd', label: 'GEM Corkboard board' },
    stack: { ext: 'gemstk', label: 'GEM Corkboard stack' },
}
/** What a Corkboard opens at most (0.4.0: an archive, fsReadBytes). */
const FILE_MAX = 256 * 1024 * 1024
const fileName = (s: string) => (s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Corkboard').slice(0, 80)
const picExt = (type: string) => type === 'image/webp' ? 'webp' : type === 'image/jpeg' ? 'jpg' : type === 'image/gif' ? 'gif' : 'png'
/**
 * Saves a copy where the user picks (GEM Shell's save dialog): a Corkboard file, or Markdown when the user picks
 * that type (the name ends in .md). 0.4.0: a Corkboard file is an archive: corkboard.json and its pictures as files
 * (pictures/1.webp…, WebP when that's smaller; a picture used twice is in it once).
 */
async function saveCopyFile(kind: CopyFileKind, name: string, json: (inline: InlinePicture) => Promise<string>, md: () => string) {
    const ext = FILE_KINDS[kind].ext
    const path = await ui.saveFile({
        title: `Save “${name}”`, suggestedName: fileName(name) + '.' + ext,
        filters: [{ label: FILE_KINDS[kind].label, extensions: [ext] }, { label: 'Markdown (text only)', extensions: ['md'] }],
    })
    if (!path) return
    const saved = () => desk.told(`Saved “${path.split(/[\\/]/).pop()}”`)
    const failed = (err: any) => { console.warn('[corkboard] save failed', err); desk.told("The file couldn't be saved.") }
    if (/\.md$/i.test(path)) {
        if (!sdk.fsWriteText) { desk.told('Saving files needs the Write permission for GEM Corkboard.'); return }
        try { await sdk.fsWriteText(path, md(), { overwrite: true }); saved() } catch (err) { failed(err) }
        return
    }
    if (!sdk.fsWriteBytes) { desk.told('Saving files needs the Write permission for GEM Corkboard.'); return }
    const files: ZipEntryIn[] = [], named = new Map<string, string>()
    const text = await json(async url => {
        const known = named.get(url)
        if (known) return known
        const blob = await desk.pictureBlob(url, true)
        if (!blob) return null
        const pic = `pictures/${files.length + 1}.${picExt(blob.type)}`
        files.push({ name: pic, data: blob }); named.set(url, pic)
        return pic
    })
    try {
        const zip = await makeZip([{ name: ARCHIVE_JSON, data: text, deflate: true }, ...files])
        if (zip.size > FILE_MAX) {
            const ok = await ui.confirm('This file is too large to open again', {
                detail: `It's ${(zip.size / 1048576).toFixed(0)} MB with its pictures; a Corkboard opens files up to ${FILE_MAX / 1048576} MB. Save it anyway, or take a few pictures off first.`,
                okLabel: 'Save anyway',
            })
            if (!ok) return
        }
        await sdk.fsWriteBytes(path, zip, { overwrite: true }); saved()
    } catch (err) { failed(err) }
}
/** Opens a .gembrd / .gemstk file (GEM Shell's file dialog, those two types only) and adds it as a separate copy. */
async function openCopyFile(): Promise<boolean> {
    const [path] = (await ui.openFiles({
        title: 'Open a Corkboard file', acceptLabel: 'Open', access: 'read',
        filters: [{ label: 'GEM Corkboard boards and stacks', extensions: ['gembrd', 'gemstk'] }],
    })) ?? []
    if (!path) return false
    if (!sdk.fsReadBytes) { desk.told('Opening files needs the Read permission for GEM Corkboard.'); return false }
    let blob: Blob
    try { blob = await sdk.fsReadBytes(path, { maxBytes: FILE_MAX }) }
    catch (err: any) { desk.told(err?.code === 'E_TOO_LARGE' ? `That file is over ${FILE_MAX / 1048576} MB: too large to open.` : "That file couldn't be read."); return false }
    const bytes = new Uint8Array(await blob.arrayBuffer())
    if (!isZip(bytes)) { desk.told("That isn't a Corkboard file (or it was saved by a version before 0.4.0)."); return false }
    let files: CopyFiles
    try { files = await readZip(bytes, { totalBytes: 512 * 1024 * 1024 }) }
    catch (err: any) {
        console.warn('[corkboard] archive refused', err)
        desk.told(err?.code === 'E_TOO_LARGE' ? 'That file holds too much to open.' : err?.code === 'E_UNSUPPORTED' ? `That file can't be opened: ${err.message}` : "That file is damaged: it couldn't be opened.")
        return false
    }
    const json = files.get(ARCHIVE_JSON)
    if (!json) { desk.told("That isn't a Corkboard file (no board in it)."); return false }
    files.delete(ARCHIVE_JSON)
    let o: unknown
    try { o = JSON.parse(new TextDecoder().decode(json)) } catch { desk.told("That file is damaged: it couldn't be opened."); return false }
    return await importFile(o, files)
}
const saveStackFile = (s: Stack) => void saveCopyFile('stack', s.name, inline => exportStack(desk.d.value, s, inline), () => stackMarkdown(desk.d.value, s))
const saveBoardFile = () => { const b = board.value; void saveCopyFile('board', b.title || 'Untitled board', inline => exportBoard(desk.d.value, b, inline), () => boardMarkdown(desk.d.value, b)) }

/** 0.2.2: an item of the view to another page; when there's no room even small, offers to shrink the others there. */
async function moveToPage(it: Item, to: number) {
    const r = desk.moveToPage(it, to)
    if (r.ok) return
    if (!r.othersCould) { desk.told(`Page ${to + 1} is full: there's no room for “${desk.labelOf(it)}”, even at its smallest. Nothing moved.`); return }
    const ok = await ui.confirm(`Page ${to + 1} is full`, {
        detail: `Making some of the larger items there smaller (to the size of a new stack) would make room for “${desk.labelOf(it)}”. You can undo right after.`,
        okLabel: 'Make room',
    })
    if (ok) desk.moveToPage(it, to, true)
}
async function deleteStackAsk(s: Stack) {
    const ok = await ui.confirm(`Delete “${s.name}”?`, { detail: `Its ${s.notes.length} note${s.notes.length === 1 ? '' : 's'} are deleted. You can undo right after.`, okLabel: 'Delete stack', danger: true })
    if (ok) desk.deleteStack(s)
}
async function deleteGroupAsk(g: Group) {
    const n = desk.d.value.stacks.filter(s => s.group === g.id).length
    const ok = await ui.confirm(`Delete “${g.name}”?`, { detail: `Its ${n} stack${n === 1 ? '' : 's'} are deleted with it. You can undo right after.`, okLabel: 'Delete group', danger: true })
    if (ok) desk.deleteGroup(g)
}

/** A Corkboard file opened (its JSON, parsed, and its pictures): a stack into this view, a board as a new board. */
async function importFile(o: unknown, files: CopyFiles): Promise<boolean> {
    const kind = copyKind(o)
    try {
        if (kind === 'board') { const b = await importBoard(desk.d.value, o, files, desk.makePicture); desk.switchBoard(b.id); desk.told(`Added the board “${b.title || 'Untitled board'}” as a separate copy`); return true }
        if (kind === 'stack') {
            const s = await importStack(desk.d.value, o, files, desk.d.value.board, desk.d.value.group, desk.makePicture)
            s.place = desk.newPlace(undefined, 'rect' in s.place ? s.place.rect : undefined); desk.save(); desk.told(`Added “${s.name}” as a separate copy`); return true
        }
    } catch (err: any) { desk.told(err?.message || "That file couldn't be read."); return false }
    desk.told("That isn't a Corkboard file (or it was saved by another version).")
    return false
}

// ── Menus ───────────────────────────────────────────────────────────────────
shared.menus = createMenus(sdk, desk, {
    newHere(kind, at) {
        const blocks: Block[] | null = kind === 'checklist' ? [blk('c')] : kind === 'drawing' ? [blk(), { id: uid(), t: 'ink', lvl: 0, h: 380, ink: [] }, blk()] : null
        const s = desk.addStack(blocks, {}, at ?? undefined)
        desk.openStack(s.id)
    },
    newGroupHere: at => groupDialog({ want: at }),
    pickPhoto: at => void pickPhotos(at),
    captionPhoto: p => void captionAsk(p),
    deletePhoto: p => void deletePhotoAsk(p),
    saveStackFile,
    saveBoardFile,
    openFile: () => void openCopyFile(),
    moveToPage: (it, to) => void moveToPage(it, to),
    deleteStack: s => void deleteStackAsk(s),
    editGroup: g => groupDialog({ group: g }),
    deleteGroup: g => void deleteGroupAsk(g),
    newGroupWith: s => groupDialog({ stack: s }),
    pickDue: dueDialog,
    titleNote: id => stackView.value?.titleNote(id),
    editor: (id, blockId) => stackView.value?.editorCommand(id, blockId),
    tableOp: (op, blockId) => stackView.value?.tableOp(op, blockId),
    inkUndo: () => shared.inkUndo(),
    inkClear: blockId => stackView.value?.clearInk(blockId),
    removeMedia: blockId => stackView.value?.removeBlock(blockId),
    setTool: t => { tool.value = t },
    tool: () => tool.value,
    flipPage: dir => boardView.value?.flip(dir),
    pages: () => shared.pages(),
})

async function boardMenu() {
    const el = boardBtn.value; if (!el) return
    const d = desk.d.value
    const items = [
        ...d.boards.map(b => {
            const n = dueCount(d, b.id)
            return { id: 'board.' + b.id, label: `${b.id === d.board ? '✓ ' : '   '}${b.title || 'Untitled board'}${n ? `  ·  ${n} due` : ''}` }
        }),
        { id: 'new', label: 'New board…' },
        { id: 'edit', label: 'Rename or recolour this board…' },
        { id: 'save-file', label: 'Save this board as a file…' },
        { id: 'open-file', label: 'Open a board file…' },
        { id: 'delete', label: 'Delete this board…', disabled: d.boards.length < 2, title: d.boards.length < 2 ? 'Keep at least one board' : undefined },
    ]
    const id = await ui.menu(el, items, { label: 'Boards' })
    if (!id) return
    if (id.startsWith('board.')) desk.switchBoard(id.slice(6))
    else if (id === 'new') newBoard()
    else if (id === 'edit') editBoardDialog()
    else if (id === 'save-file') saveBoardFile()
    else if (id === 'open-file') void openCopyFile()
    else if (id === 'delete') void deleteBoardAsk()
}
async function appMenu() {
    const el = moreBtn.value; if (!el) return
    const d = desk.d.value
    const id = await ui.menu(el, [
        { id: 'pen', label: `${d.penMode ? '✓ ' : ''}Pen mode`, title: 'A pen draws anywhere on a note; touch scrolls; the mouse types.' },
        { id: 'hints', label: `${d.hints ? '✓ ' : ''}Key hints`, title: 'Small reminders of the keys and gestures where you are; each goes once you have used it a few times.' },
        { id: 'keys', label: 'Keyboard shortcuts and gestures…' },
        { id: 'open-file', label: 'Open a board or stack file…' },
    ])
    if (id === 'pen') { d.penMode = !d.penMode; desk.save() }
    else if (id === 'hints') { d.hints = !d.hints; desk.save() }
    else if (id === 'keys') void sdk.navigate?.('sys:keyboard', { newTab: true })
    else if (id === 'open-file') void openCopyFile()
}
function toggleSnap() {
    desk.d.value.snap = !desk.d.value.snap; desk.save()
    desk.told(desk.d.value.snap ? 'Stacks snap to the grid. Hold Alt while dragging to place one freely.' : 'Stacks go where you drop them. Hold Alt while dragging to snap one.')
}

// ── Search ──────────────────────────────────────────────────────────────────
const query = ref('')
const searchOpen = ref(false)
const resultAt = ref(0)
let closeT: ReturnType<typeof setTimeout> | null = null
function closeSearchSoon() { closeT = setTimeout(() => { searchOpen.value = false }, 150) }
const results = computed(() => {
    void desk.tick.value
    const v = query.value.trim().toLowerCase()
    if (!v) return []
    const d = desk.d.value
    const out: { s: Stack; n: any; title: string; where: string; parts: string[]; here: boolean }[] = []
    for (const s of d.stacks) {
        const tags = [s.name, ...s.flags, s.due ? 'due' : ''].join(' ').toLowerCase()
        for (const id of s.notes) {
            const n = d.notes[id]; if (!n) continue
            const txt = ((n.title ? n.title + ' ' : '') + noteText(n)).replace(/\s+/g, ' ')
            const j = txt.toLowerCase().indexOf(v)
            if (j < 0 && !tags.includes(v)) continue
            const b = d.boards.find(x => x.id === s.board)
            const a = Math.max(0, j - 24)
            out.push({
                s, n, title: noteLabel(n) || 'Empty note', here: s.board === d.board,
                where: (s.board !== d.board ? (b?.title || 'Untitled board') + ' › ' : '') + s.name,
                parts: j < 0 ? [txt.slice(0, 80)] : [(a ? '…' : '') + txt.slice(a, j), txt.slice(j, j + v.length), txt.slice(j + v.length, j + v.length + 60)],
            })
        }
    }
    out.sort((x, y) => Number(y.here) - Number(x.here))
    return out.slice(0, 8)
})
function onSearchKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); resultAt.value = Math.max(0, Math.min(results.value.length - 1, resultAt.value + (e.key === 'ArrowDown' ? 1 : -1))) }
    else if (e.key === 'Enter' && results.value[resultAt.value]) { e.preventDefault(); openResult(results.value[resultAt.value]) }
    else if (e.key === 'Escape' && query.value) { e.preventDefault(); query.value = '' }
    else resultAt.value = 0
}
function openResult(r: { s: Stack; n: any }) {
    query.value = ''; searchOpen.value = false; searchEl.value?.blur()
    desk.openStack(r.s.id, r.n.id)
}

// ── Paste on the board (a picture, some text) ───────────────────────────────
function onPaste(e: ClipboardEvent) {
    const t = e.target as HTMLElement
    if (t.closest?.('input, textarea, .cb-tx, .cb-sh-name')) return   // a note's text: the editor takes text and pictures
    const cd = e.clipboardData; if (!cd) return
    const file = [...cd.items].find(it => it.kind === 'file' && it.type.startsWith('image/'))?.getAsFile()
    if (file) { e.preventDefault(); void shared.addPicture(file, null); return }
    const text = cd.getData('text/plain'); if (!text) return
    e.preventDefault()
    if (desk.focused.value) { stackView.value?.appendText(text); return }
    const s = desk.addStack(parseText(text)); desk.openStack(s.id)
}

// ── Commands (the key mapper) and menu choices ──────────────────────────────
function onCommand(id: string) {
    switch (id) {
        case 'new-note': desk.addNote(); stackView.value?.focusSoon(); return
        case 'find': searchEl.value?.focus(); searchEl.value?.select(); return
        case 'sketch': stackView.value?.editorCommand('sketch'); return
        case 'next-note': desk.stepNote(1); return
        case 'prev-note': desk.stepNote(-1); return
        case 'flag-important': { const s = desk.focused.value; if (s) desk.toggleFlag(s, 'important'); return }
        case 'ink-undo': if (desk.focused.value || photoId.value) shared.inkUndo(); return
        case 'next-page': boardView.value?.flip(1); return
        case 'prev-page': boardView.value?.flip(-1); return
        default: stackView.value?.editorCommand(id)
    }
}
function onMenuItem(m: WidgetMenuItemMessage) {
    shared.menus.handle(m.itemId, m.context, m.ref)
}
defineExpose({ onCommand, onMenuItem })

// ── Load, save ──────────────────────────────────────────────────────────────
const offs: Array<() => void> = []
onMounted(async () => {
    // legacy: a desk saved by 0.4 under 'desk-<sourceId>' is brought in once (store.ts, TEMPORARY)
    await desk.load({ legacy: props.sourceId })
    const life = sdk.lifecycle?.()
    if (life) { offs.push(life.onSuspend(() => { void desk.flush() })) }
})
onBeforeUnmount(() => { if (closeT) clearTimeout(closeT); offs.forEach(f => f()); desk.release() })
</script>

<!-- not scoped: the dialogs (GEM Shell popovers) use the same cb-* classes -->
<style src="./corkboard.css"></style>

<style skin>
/* 0.6.0 (2026-12-04; GEM Shell's claude/corkboard-conversion-design.md): the Corkboard's look, its default skin: the
   board's surface, the bar, the stacks (paper and tape), the pictures (prints), the groups, the pins, the handwriting
   (Caveat) and the motion. The board's surface, a paper's and a pin's colours are the user's choices (data colours: the
   widget hands them over); paper stays paper-coloured in every theme. The open stack, the picture view, the pad and the
   dialogs keep their own controls and look (areas; corkboard.css). */
@font-face {
    font-family: "Caveat";
    src: url(skin-assets/Caveat-VariableFont_wght.ttf) format("truetype");
    font-weight: 400 700;
    -gem-license: "SIL Open Font License 1.1";
    -gem-license-url: "https://openfontlicense.org";
    -gem-copyright: "Copyright 2014 The Caveat Project Authors";
}

@colours frame "The board's frame" {
    text "Text": theme(fg);
    muted "Quiet text": theme(muted);
    chrome "Bar": fill theme(bg);
    field "Fields": fill theme(surface1);
    line "Lines": decor theme(border);
    accent "Accent": control theme(accent);
}
@colours board "The board" {
    surface "Surface": data;
    fleck "Surface flecks": data;
    light "Surface light": data;
    paper "Paper": data;
    pin "Pin": data;
}

@slot board "Board surface";
@slot bar "Top bar" controls(own);
@slot card "Things on the board" states(lifted "Picked up", placed "Just placed", settling "Just dropped", removing "Being taken off", turn-next "Page turned on", turn-prev "Page turned back");
@slot note "Stacks";
@slot tape "Stack names";
@slot print "Pictures";
@slot group-paper "Groups' papers";
@slot group-card "Groups' cards";
@slot pin "Pins";
@slot hand "Handwriting";
@slot tab "A stack's tabs";
@slot crumbs "Group bar" controls(own);
@slot pager "Pages" controls(own);
@slot stack "An open stack" controls(own);
@slot photo "A picture, open" controls(own);
@slot pad "The pad" controls(own);
@slot dialog "Dialogs" controls(own);
@slot quick-note "Quick note button";

board {
    background-color: var(--my-surface);
    background-image: radial-gradient(circle at 30% 40%, var(--my-fleck) 0px 1px, transparent 1.6px) 0 0 / 9px 11px,
        radial-gradient(circle at 70% 70%, var(--my-light) 0px 1px, transparent 1.6px) 0 0 / 13px 7px,
        radial-gradient(circle at 50% 10%, var(--my-fleck) 0px 0.8px, transparent 1.4px) 0 0 / 17px 19px;
}
/* 0.6.3: tinted toward the text colour, so the bar stands apart from GEM Shell's background (both were the theme's) */
bar { background-color: mix(var(--my-text) 8%, var(--my-chrome)); border-bottom: 1px solid var(--my-line); }

note { background-color: var(--my-paper); background-image: linear-gradient(135deg, transparent 86%, #00000012); box-shadow: 0 1px 1px #0000001f, 0 9px 14px -9px #1e120661; }
note:lifted { box-shadow: 0 20px 30px -12px #1e120661; }
tape { background-color: #ffffff94; box-shadow: 0 1px 1px #00000012; font-family: "Caveat"; -gem-text-size: 112%; }
print { background-color: #fbfaf6; box-shadow: 0 1px 1px #0000001f, 0 6px 14px -6px #1e120661; transform-origin: 50% 0%; }
print:lifted { box-shadow: 0 20px 30px -12px #1e120661; }
group-paper { background-color: var(--my-paper); box-shadow: 0 1px 2px #00000033, 0 6px 10px -6px #1e120661; }
group-card { background-color: #f7f5ef; box-shadow: 0 1px 2px #0000002e; }
pin { background-color: var(--my-pin); background-image: radial-gradient(circle at 35% 30%, #ffffffbf 0% 16%, transparent 24%); border-radius: 50%; box-shadow: 0 2px 3px #00000061; }
hand { font-family: "Caveat"; -gem-text-size: 112%; }

/* Motion: a picture pinned drops on the board, its pin pressed in, and swings once on it; a stack made lands; a note
   added nudges its stack; a card dropped settles; one taken off loses its pin and lifts away; turning the page slides
   them in; a new tab slides into its stack. */
@keyframes cb-drop { from { translate: 0px -16px; scale: 108%; opacity: 0%; } 55% { translate: 0px 2px; scale: 99%; opacity: 100%; } to { translate: 0px 0px; scale: 100%; } }
@keyframes cb-swing { from { rotate: 4deg; } 35% { rotate: -2.5deg; } 65% { rotate: 1.2deg; } 85% { rotate: -0.4deg; } to { rotate: 0deg; } }
@keyframes cb-pin-in { from { translate: 0px -6px; scale: 150%; opacity: 0%; } 70% { translate: 0px 0px; scale: 90%; opacity: 100%; } to { scale: 100%; } }
@keyframes cb-nudge { from { translate: 0px -3px; rotate: -1.5deg; } 50% { rotate: 1deg; } to { translate: 0px 0px; rotate: 0deg; } }
@keyframes cb-settle { from { translate: 0px -3px; rotate: 0deg; } 45% { translate: 0px 1px; rotate: 1.6deg; } 75% { rotate: -0.6deg; } to { translate: 0px 0px; rotate: 0deg; } }
@keyframes cb-lift-off { to { translate: 0px -14px; scale: 104%; opacity: 0%; } }
@keyframes cb-pin-out { to { translate: 0px -10px; scale: 130%; opacity: 0%; } }
@keyframes cb-from-next { from { translate: 40px 0px; opacity: 0%; } to { translate: 0px 0px; opacity: 100%; } }
@keyframes cb-from-prev { from { translate: -40px 0px; opacity: 0%; } to { translate: 0px 0px; opacity: 100%; } }
@keyframes cb-tab-in { from { translate: 8px 0px; opacity: 30%; } to { translate: 0px 0px; opacity: 100%; } }

note:placed { animation: cb-drop 380ms ease-out; }
print:placed { animation: cb-drop 380ms ease-out, cb-swing 620ms ease-out 340ms; }
group-paper:placed { animation: cb-drop 380ms ease-out; }
group-card:placed { animation: cb-drop 380ms ease-out; }
pin:placed { animation: cb-pin-in 260ms ease-out 300ms both; }
note:changed { animation: cb-nudge 320ms ease-out; }
card:settling { animation: cb-settle 420ms ease-out; }
note:removing { animation: cb-lift-off 260ms ease-in forwards; }
print:removing { animation: cb-lift-off 260ms ease-in forwards; }
group-paper:removing { animation: cb-lift-off 260ms ease-in forwards; }
group-card:removing { animation: cb-lift-off 260ms ease-in forwards; }
pin:removing { animation: cb-pin-out 140ms ease-in forwards; }
note:turn-next { animation: cb-from-next 300ms ease-out; }
note:turn-prev { animation: cb-from-prev 300ms ease-out; }
print:turn-next { animation: cb-from-next 300ms ease-out; }
print:turn-prev { animation: cb-from-prev 300ms ease-out; }
group-paper:turn-next { animation: cb-from-next 300ms ease-out; }
group-paper:turn-prev { animation: cb-from-prev 300ms ease-out; }
group-card:turn-next { animation: cb-from-next 300ms ease-out; }
group-card:turn-prev { animation: cb-from-prev 300ms ease-out; }
tab:arrived { animation: cb-tab-in 200ms ease-out; }
</style>
