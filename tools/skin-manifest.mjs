// tools/skin-manifest.mjs
//
// WIDGET SKINS: THE MANIFEST (2026-11-26, GEM Shell Session K, W2; README "Skins"). A Vite plugin the build runs: it reads
// the skin tags in the widget's templates (every .vue file the bundle uses) and the build writes what it found as the FIRST
// LINE of index.js:
//
//   /*@gem-skins {"v":1,"slots":{...},"variants":{...}}*/
//
// GEM Shell reads that line (Backend/Core/WidgetSkinManifest.cs) without running the widget; being in index.js, the
// identity hash covers it. The author only tags elements:
//
//   data-gem-skin="<name>"             an image slot: a skin can give this element a picture
//   data-gem-skin-frame="<name>"       a frame: a skin can give it a 9-slice picture (corners kept, edges stretched)
//   data-gem-skin-size="<min>-<max>"   the size the slot shows at, in CSS px (or "<max>"; absent: 16-512): a skin's
//                                      picture is kept at twice max, and refused under min
//   data-gem-skin-slice="<n>" | "<t> <r> <b> <l>"   a frame's default slice, in your own picture's pixels
//   data-gem-skin-label="<text>"       the slot's name in GEM Shell's Skins page (absent: its name, in words)
//   data-gem-skin-variant="<name>" data-gem-skin-option="<option>"
//                                      one of a variant's versions: render them all; GEM Shell shows the one the skin
//                                      picks (the first written: your own, when no skin picks one)
//   data-gem-skin-variant-label="<text>"   the variant's name in the Skins page
//
// Names: [a-z][a-z0-9-]{0,39}. The same name may be written in several places (a slot used twice); written differently
// (another kind, size, slice or label), the build stops. Every value is written as is: a bound one (:data-gem-skin="x")
// stops the build, as GEM Shell can only follow what the build read. 64 slots and 16 variants (2-8 options each) at most.
// No tag: no line (the widget has nothing to skin).
//
// GEM Forge's build in GEM Shell (Backend/Dev/DevBuild.cs) must write the same line: KEEP THE TWO ALIKE.
import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'vue/compiler-sfc'

export const MARKER = '/*@gem-skins '
export const SKIN_NAME = /^[a-z][a-z0-9-]{0,39}$/
const MAX_SLOTS = 64, MAX_VARIANTS = 16, MIN_OPTIONS = 2, MAX_OPTIONS = 8, MAX_SIZE = 1024, MAX_LABEL = 40

const SLOT = 'data-gem-skin', FRAME = 'data-gem-skin-frame', SIZE = 'data-gem-skin-size', SLICE = 'data-gem-skin-slice',
    LABEL = 'data-gem-skin-label', VARIANT = 'data-gem-skin-variant', OPTION = 'data-gem-skin-option',
    VARIANT_LABEL = 'data-gem-skin-variant-label'
const KNOWN = new Set([SLOT, FRAME, SIZE, SLICE, LABEL, VARIANT, OPTION, VARIANT_LABEL])

// @vue/compiler-core's node types (the template's raw AST)
const ELEMENT = 1, ATTRIBUTE = 6, DIRECTIVE = 7, SIMPLE_EXPRESSION = 4

export class SkinTagError extends Error {}

/**
 * The skin tags in one .vue file: { tags: [{ where, slot?: { name, kind, label, min, max, slice }, variant?: { name, label,
 * option } }], problems: [text] }. A file whose template doesn't parse has none (the Vue plugin reports it).
 */
export function skinTagsOf(source, file, root = process.cwd()) {
    const tags = [], problems = []
    let ast
    try { ast = parse(source, { filename: file }).descriptor.template?.ast } catch { ast = null }
    if (!ast) return { tags, problems }
    const shortName = path.relative(root, file).split(path.sep).join('/')
    const lineOf = (node) => node.loc?.start?.line ?? 1   // the file's line (Vue 3.4 parses the whole file once)

    const walk = (node) => {
        if (node.type === ELEMENT) element(node)
        for (const child of node.children ?? []) walk(child)
    }

    const element = (node) => {
        const where = `${shortName}:${lineOf(node)} <${node.tag}>`
        const a = {}
        for (const p of node.props ?? []) {
            if (p.type === ATTRIBUTE && p.name.startsWith(SLOT)) {
                if (!KNOWN.has(p.name)) problems.push(`${where}: ${p.name} isn't a skin tag (${[...KNOWN].join(', ')}).`)
                else a[p.name] = (p.value?.content ?? '').trim()
            } else if (p.type === DIRECTIVE && p.name === 'bind' && p.arg?.type === SIMPLE_EXPRESSION
                && String(p.arg.content).startsWith(SLOT)) {
                problems.push(`${where}: ${p.arg.content} is bound (:${p.arg.content}="…"): write its value as is. GEM Shell `
                    + 'can only follow what the build read.')
            }
        }
        if (!Object.keys(a).length) return

        const tag = { where }
        // A slot (an image or a frame)
        const isFrame = FRAME in a
        if (SLOT in a && isFrame) problems.push(`${where}: ${SLOT} and ${FRAME} on one element: it is one or the other.`)
        const slotName = isFrame ? a[FRAME] : a[SLOT]
        if (slotName !== undefined) {
            if (!SKIN_NAME.test(slotName)) problems.push(`${where}: "${slotName}" isn't a skin name ([a-z][a-z0-9-], 40 at most).`)
            const size = a[SIZE] !== undefined ? parseSize(a[SIZE], where, problems) : null
            const slice = a[SLICE] !== undefined ? parseSlice(a[SLICE], where, problems) : null
            if (slice && !isFrame) problems.push(`${where}: ${SLICE} is a frame's (${FRAME}).`)
            tag.slot = {
                name: slotName, kind: isFrame ? 'frame' : 'image', label: label(a[LABEL], where, problems),
                min: size?.min ?? null, max: size?.max ?? null, slice: isFrame ? slice : null,
            }
        } else {
            for (const k of [SIZE, SLICE, LABEL]) if (k in a) problems.push(`${where}: ${k} without ${SLOT} or ${FRAME}.`)
        }
        // A variant's option
        if (VARIANT in a || OPTION in a) {
            const name = a[VARIANT], option = a[OPTION]
            if (name === undefined) problems.push(`${where}: ${OPTION} without ${VARIANT}.`)
            else if (option === undefined) problems.push(`${where}: ${VARIANT} without ${OPTION} (which version this element is).`)
            else {
                if (!SKIN_NAME.test(name)) problems.push(`${where}: "${name}" isn't a skin name ([a-z][a-z0-9-], 40 at most).`)
                if (!SKIN_NAME.test(option)) problems.push(`${where}: "${option}" isn't a skin name ([a-z][a-z0-9-], 40 at most).`)
                tag.variant = { name, option, label: label(a[VARIANT_LABEL], where, problems) }
            }
        } else if (VARIANT_LABEL in a) problems.push(`${where}: ${VARIANT_LABEL} without ${VARIANT}.`)
        if (tag.slot || tag.variant) tags.push(tag)
    }

    walk(ast)
    return { tags, problems }
}

function parseSize(text, where, problems) {
    const m = /^(?:(\d+)\s*-\s*)?(\d+)$/.exec(text)
    const min = m ? Number(m[1] ?? 16) : NaN, max = m ? Number(m[2]) : NaN
    if (!m || min < 1 || max > MAX_SIZE || min > max) {
        problems.push(`${where}: ${SIZE}="${text}": write "<min>-<max>" or "<max>", in CSS px, 1-${MAX_SIZE}, min no more than max.`)
        return null
    }
    return { min, max }
}

function parseSlice(text, where, problems) {
    const parts = text.split(/[\s,]+/).filter(Boolean).map(Number)
    if (!(parts.length === 1 || parts.length === 4) || parts.some(n => !Number.isInteger(n) || n < 0 || n > MAX_SIZE)) {
        problems.push(`${where}: ${SLICE}="${text}": one or four whole numbers (top right bottom left), 0-${MAX_SIZE}.`)
        return null
    }
    return parts.length === 1 ? [parts[0], parts[0], parts[0], parts[0]] : parts
}

function label(text, where, problems) {
    if (text === undefined) return null
    if (!text || text.length > MAX_LABEL || /[\u0000-\u001f\u007f]/.test(text)) {
        problems.push(`${where}: a label is 1-${MAX_LABEL} characters.`)
        return null
    }
    return text
}

/**
 * The manifest from every file's tags, in <ids>' order (the bundle's modules): { v: 1, slots, variants }, or null when
 * there's no tag. Throws a SkinTagError listing every problem.
 */
export function manifestOf(tagsById, ids) {
    const problems = [], slots = new Map(), variants = new Map()
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    for (const id of ids) {
        const found = tagsById.get(id)
        if (!found) continue
        problems.push(...found.problems)
        for (const t of found.tags) {
            if (t.slot) {
                const s = t.slot, had = slots.get(s.name)
                if (!had) slots.set(s.name, { ...s, where: t.where })
                else {
                    if (had.kind !== s.kind) problems.push(`${t.where}: "${s.name}" is ${article(s.kind)} here, ${article(had.kind)} at ${had.where}.`)
                    for (const k of ['label', 'min', 'max', 'slice']) {
                        if (s[k] === null) continue
                        if (had[k] === null) had[k] = s[k]
                        else if (!same(had[k], s[k])) problems.push(`${t.where}: "${s.name}"'s ${k} differs from ${had.where}'s: write it once, or the same.`)
                    }
                }
            }
            if (t.variant) {
                const v = t.variant, had = variants.get(v.name)
                if (!had) variants.set(v.name, { label: v.label, options: [v.option], where: t.where })
                else {
                    if (!had.options.includes(v.option)) had.options.push(v.option)
                    if (v.label !== null) {
                        if (had.label === null) had.label = v.label
                        else if (had.label !== v.label) problems.push(`${t.where}: variant "${v.name}"'s label differs from ${had.where}'s.`)
                    }
                }
            }
        }
    }
    if (slots.size > MAX_SLOTS) problems.push(`${slots.size} skin slots: ${MAX_SLOTS} at most.`)
    if (variants.size > MAX_VARIANTS) problems.push(`${variants.size} variants: ${MAX_VARIANTS} at most.`)
    for (const [name, v] of variants) {
        if (v.options.length < MIN_OPTIONS) problems.push(`${v.where}: variant "${name}" has one version (${v.options[0]}): write ${MIN_OPTIONS} at least.`)
        if (v.options.length > MAX_OPTIONS) problems.push(`${v.where}: variant "${name}" has ${v.options.length} versions: ${MAX_OPTIONS} at most.`)
    }
    if (problems.length) {
        const shown = problems.slice(0, 20)
        throw new SkinTagError(`the skin tags (README, "Skins"):\n  ${shown.join('\n  ')}${problems.length > shown.length ? `\n  … and ${problems.length - shown.length} more` : ''}`)
    }
    if (!slots.size && !variants.size) return null

    const out = { v: 1, slots: {}, variants: {} }
    for (const [name, s] of slots) {
        const o = { kind: s.kind }
        if (s.label !== null) o.label = s.label
        if (s.min !== null) o.min = s.min
        if (s.max !== null) o.max = s.max
        if (s.slice !== null) o.slice = s.slice
        out.slots[name] = o
    }
    for (const [name, v] of variants) out.variants[name] = v.label !== null ? { label: v.label, options: v.options } : { options: v.options }
    return out
}

const article = (kind) => (kind === 'image' ? 'an image' : 'a frame')

/** The manifest's line (never holding the comment's end: "*\/" is the same string in JSON). */
export const manifestLine = (manifest) => MARKER + JSON.stringify(manifest).replace(/\*\//g, '*\\/') + '*/\n'

/** Writes <manifest>'s line first in the built <file> (nothing when null). */
export function writeManifestLine(file, manifest) {
    if (!manifest) return
    const code = fs.readFileSync(file, 'utf8')
    if (code.startsWith(MARKER)) return
    fs.writeFileSync(file, manifestLine(manifest) + code)
}

/** The plugin: reads each .vue file's tags as it's loaded; .manifest(): the last build's (null: no tags). */
export function skinManifest({ root = process.cwd() } = {}) {
    const tagsById = new Map()
    let manifest = null
    return {
        name: 'gem-skin-manifest',
        enforce: 'pre',
        apply: 'build',
        buildStart() { manifest = null },
        transform(code, id) {
            if (id.includes('\0') || id.includes('?') || !id.endsWith('.vue')) return null
            tagsById.set(id, skinTagsOf(code, id, root))
            return null
        },
        generateBundle(_options, bundle) {
            const ids = []
            for (const out of Object.values(bundle)) if (out.type === 'chunk') ids.push(...out.moduleIds)
            try { manifest = manifestOf(tagsById, ids) }
            catch (e) { this.error(e instanceof SkinTagError ? e.message : String(e?.message ?? e)) }
        },
        manifest: () => manifest,
    }
}
