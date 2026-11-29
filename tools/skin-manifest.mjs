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
// NEW (2026-11-28, GEM Shell W5-2; claude/widget-parts-design.md 2): A POINT'S SKIN NAMES. The elements of a part
// another widget draws for a point you consume live in that widget (it tags them data-gem-point-skin="<name>"), so
// you declare the names in entry.ts, on the point, with a slot's fields, and your skins dress them:
//
//   consumes: [{ point: 'gem.clock.complication', multiple: true,
//                skin: { tile: { kind: 'frame', label: 'Complication', slice: 6 },
//                        ring: { kind: 'image', label: 'Ring', size: '16-96' } } }]
//
// The build reads them from entry.ts without running it (the TypeScript parser, as the id): written as is (a string,
// a number, a list of numbers), never computed, spread or from a variable; the build says so and stops. They go in the
// line's "points" ({ "<point>": { "slots": { ... } } }): 8 points, 16 names each, 64 slots in all with your own.
//
// Names: [a-z][a-z0-9-]{0,39}. The same name may be written in several places (a slot used twice); written differently
// (another kind, size, slice or label), the build stops. Every value is written as is: a bound one (:data-gem-skin="x")
// stops the build, as GEM Shell can only follow what the build read. 64 slots and 16 variants (2-8 options each) at most.
// No tag: no line (the widget has nothing to skin).
//
// GEM Forge's build in GEM Shell (Backend/Dev/DevBuild.cs) must write the same line: KEEP THE TWO ALIKE.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { parse } from 'vue/compiler-sfc'

const require = createRequire(import.meta.url)

export const MARKER = '/*@gem-skins '
export const SKIN_NAME = /^[a-z][a-z0-9-]{0,39}$/
const MAX_SLOTS = 64, MAX_VARIANTS = 16, MIN_OPTIONS = 2, MAX_OPTIONS = 8, MAX_SIZE = 1024, MAX_LABEL = 40
const MAX_POINTS = 8, MAX_POINT_SLOTS = 16, MAX_POINT_NAME = 80   // NEW (W5-2)
/** A point, as GEM Shell's parts (widgets/partDecl.ts POINT_RE). */
export const POINT_NAME = /^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)+$/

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

// ── entry.ts, read without running it (W5-2) ────────────────────────────────────────────────────────────────────

/**
 * The widget's definition object in entry.ts's source file <sf> (the TypeScript parser <ts>): the default export, or
 * the object passed to a call there (defineWidget({ ... })), or the const it names. null when it isn't one.
 * Shared with tools/widget.mjs (its id).
 */
export function definitionObject(ts, sf) {
    const unwrap = (e) => {
        while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isTypeAssertionExpression(e)
            || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)))) e = e.expression
        return e
    }
    let expr = null
    for (const st of sf.statements) if (ts.isExportAssignment(st) && !st.isExportEquals) expr = unwrap(st.expression)
    if (expr && ts.isCallExpression(expr) && expr.arguments.length) expr = unwrap(expr.arguments[0])
    if (expr && ts.isIdentifier(expr)) {
        const name = expr.text
        expr = null
        for (const st of sf.statements) {
            if (!ts.isVariableStatement(st)) continue
            for (const d of st.declarationList.declarations)
                if (ts.isIdentifier(d.name) && d.name.text === name && d.initializer) expr = unwrap(d.initializer)
        }
    }
    return expr && ts.isObjectLiteralExpression(expr) ? { expr, unwrap } : null
}

/**
 * The skin names of the points <entryFile> consumes (consumes[].skin): { points: Map(point -> Map(name -> slot)),
 * problems: [text] }. A slot as a tag's ({ name, kind, label, min, max, slice }).
 */
export function pointSkinsOf(entryFile, root = process.cwd()) {
    const points = new Map(), problems = []
    let ts
    try { ts = require('typescript') } catch { return { points, problems: ['typescript is not installed: run npm install.'] } }
    let text
    try { text = fs.readFileSync(entryFile, 'utf8') } catch { return { points, problems } }
    const sf = ts.createSourceFile(entryFile, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const def = definitionObject(ts, sf)
    if (!def) return { points, problems }   // the id check says it
    const { expr, unwrap } = def
    const short = path.relative(root, entryFile).split(path.sep).join('/')
    const at = (node) => `${short}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`
    const nameOf = (p) => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null
    const prop = (obj, name) => obj.properties.find(p => nameOf(p) === name)
    const asIs = 'write it as is (a string, a number, a list of numbers): the build reads it without running entry.ts'

    const consumes = prop(expr, 'consumes')
    if (!consumes) return { points, problems }
    if (!ts.isPropertyAssignment(consumes) || !ts.isArrayLiteralExpression(unwrap(consumes.initializer))) {
        // Only a problem when it could hold skin names
        if (/\bskin\s*:/.test(consumes.getText(sf))) problems.push(`${at(consumes)}: consumes: ${asIs}, as a list of { point, … }.`)
        return { points, problems }
    }
    for (const el of unwrap(consumes.initializer).elements) {
        const entry = unwrap(el)
        if (!ts.isObjectLiteralExpression(entry)) {
            if (/\bskin\s*:/.test(el.getText(sf))) problems.push(`${at(el)}: a consumes entry: ${asIs}.`)
            continue
        }
        const skin = prop(entry, 'skin')
        if (!skin) continue
        const pointProp = prop(entry, 'point')
        const pointValue = pointProp && ts.isPropertyAssignment(pointProp) ? unwrap(pointProp.initializer) : null
        if (!pointValue || !ts.isStringLiteralLike(pointValue)) { problems.push(`${at(entry)}: an entry with skin names needs its point written as is ('owner.name').`); continue }
        const point = pointValue.text
        const where = `${at(skin)} consumes ${point}`
        if (!POINT_NAME.test(point) || point.length > MAX_POINT_NAME) { problems.push(`${where}: "${point}" isn't a point (dotted, lower case, ${MAX_POINT_NAME} at most).`); continue }
        if (points.has(point)) { problems.push(`${where}: this point's skin names are declared twice: once is enough.`); continue }
        const value = ts.isPropertyAssignment(skin) ? unwrap(skin.initializer) : null
        if (!value || !ts.isObjectLiteralExpression(value)) { problems.push(`${where}: skin: ${asIs}, as { <name>: { kind, label, size, slice } }.`); continue }
        const slots = new Map()
        for (const s of value.properties) {
            const name = nameOf(s)
            if (!name || !ts.isPropertyAssignment(s)) { problems.push(`${at(s)} consumes ${point}: a skin name: ${asIs}.`); continue }
            const sw = `${at(s)} consumes ${point} skin "${name}"`
            if (!SKIN_NAME.test(name)) { problems.push(`${sw}: isn't a skin name ([a-z][a-z0-9-], 40 at most).`); continue }
            const o = unwrap(s.initializer)
            if (!ts.isObjectLiteralExpression(o)) { problems.push(`${sw}: ${asIs}, as { kind, label, size, slice }.`); continue }
            const fields = {}
            let bad = false
            for (const f of o.properties) {
                const k = nameOf(f)
                if (!k || !ts.isPropertyAssignment(f)) { problems.push(`${sw}: ${asIs}.`); bad = true; continue }
                if (!['kind', 'label', 'size', 'slice'].includes(k)) { problems.push(`${sw}: "${k}" isn't one of kind, label, size, slice.`); bad = true; continue }
                const v = unwrap(f.initializer)
                if (ts.isStringLiteralLike(v)) fields[k] = v.text
                else if (ts.isNumericLiteral(v)) fields[k] = String(Number(v.text))
                else if (k === 'slice' && ts.isArrayLiteralExpression(v) && v.elements.every(n => ts.isNumericLiteral(unwrap(n))))
                    fields[k] = v.elements.map(n => Number(unwrap(n).text)).join(' ')
                else { problems.push(`${sw}: ${k}: ${asIs}.`); bad = true }
            }
            if (bad) continue
            const kind = fields.kind ?? 'image'
            if (kind !== 'image' && kind !== 'frame') { problems.push(`${sw}: kind is 'image' or 'frame'.`); continue }
            const size = fields.size !== undefined ? parseSize(fields.size, sw, problems) : null
            const slice = fields.slice !== undefined ? parseSlice(fields.slice, sw, problems) : null
            if (slice && kind !== 'frame') problems.push(`${sw}: slice is a frame's (kind: 'frame').`)
            slots.set(name, { name, kind, label: label(fields.label, sw, problems), min: size?.min ?? null, max: size?.max ?? null,
                slice: kind === 'frame' ? slice : null })
        }
        if (slots.size > MAX_POINT_SLOTS) problems.push(`${where}: ${slots.size} skin names: ${MAX_POINT_SLOTS} at most.`)
        if (slots.size) points.set(point, slots)
    }
    if (points.size > MAX_POINTS) problems.push(`${short}: ${points.size} points with skin names: ${MAX_POINTS} at most.`)
    return { points, problems }
}

/**
 * NEW (2026-11-29, GEM Shell Session N, DS3; tools/default-skin.mjs): the widget's colours, read from <entryFile>
 * without running it (as consumes[].skin): { values: Map(name -> 'fill' | 'ratio' | 'colour'), groups: Set(id),
 * problems: [text] }. What skin.css's :root and @opaque may name. A value's name and kind written as is (strings).
 */
export function customizeOf(entryFile, root = process.cwd()) {
    const values = new Map(), groups = new Set(), problems = []
    let ts
    try { ts = require('typescript') } catch { return { values, groups, problems: ['typescript is not installed: run npm install.'] } }
    let text
    try { text = fs.readFileSync(entryFile, 'utf8') } catch { return { values, groups, problems } }
    const sf = ts.createSourceFile(entryFile, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const def = definitionObject(ts, sf)
    if (!def) return { values, groups, problems }
    const { expr, unwrap } = def
    const short = path.relative(root, entryFile).split(path.sep).join('/')
    const at = (node) => `${short}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`
    const nameOf = (p) => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null
    const prop = (obj, name) => obj.properties.find(p => nameOf(p) === name)
    const str = (obj, name) => {
        const p = prop(obj, name)
        const v = p && ts.isPropertyAssignment(p) ? unwrap(p.initializer) : null
        return v && ts.isStringLiteralLike(v) ? v.text : undefined
    }
    const asIs = 'write it as is (strings) for the default skin to read it'
    const customize = prop(expr, 'customize')
    if (!customize) return { values, groups, problems }
    const list = ts.isPropertyAssignment(customize) ? unwrap(customize.initializer) : null
    if (!list || !ts.isArrayLiteralExpression(list)) { problems.push(`${at(customize)}: customize: ${asIs}, as a list of groups.`); return { values, groups, problems } }
    for (const el of list.elements) {
        const g = unwrap(el)
        if (!ts.isObjectLiteralExpression(g)) { problems.push(`${at(el)}: a customize group: ${asIs}.`); continue }
        const id = str(g, 'id')
        if (id) groups.add(id)
        const vs = prop(g, 'values')
        const arr = vs && ts.isPropertyAssignment(vs) ? unwrap(vs.initializer) : null
        if (!arr || !ts.isArrayLiteralExpression(arr)) { if (vs) problems.push(`${at(vs)}: a group's values: ${asIs}.`); continue }
        for (const ve of arr.elements) {
            const v = unwrap(ve)
            const name = ts.isObjectLiteralExpression(v) ? str(v, 'name') : undefined
            if (!name) { problems.push(`${at(ve)}: a customize value: its name ${asIs}.`); continue }
            const kind = str(v, 'kind')
            values.set(name, kind === 'fill' ? 'fill' : kind === 'ratio' ? 'ratio' : 'colour')
        }
    }
    return { values, groups, problems }
}

/**
 * The manifest from every file's tags, in <ids>' order (the bundle's modules): { v: 1, slots, variants }, or null when
 * there's no tag. Throws a SkinTagError listing every problem.
 * CHANGED (W5-2): and <pointSkins> (pointSkinsOf: the consumed points' skin names), as "points".
 */
export function manifestOf(tagsById, ids, pointSkins = { points: new Map(), problems: [] }) {
    const problems = [...pointSkins.problems], slots = new Map(), variants = new Map()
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
    const pointSlots = [...pointSkins.points.values()].reduce((n, m) => n + m.size, 0)
    if (slots.size + pointSlots > MAX_SLOTS) problems.push(`${slots.size + pointSlots} skin slots (${pointSlots} of them points'): ${MAX_SLOTS} at most.`)
    if (variants.size > MAX_VARIANTS) problems.push(`${variants.size} variants: ${MAX_VARIANTS} at most.`)
    for (const [name, v] of variants) {
        if (v.options.length < MIN_OPTIONS) problems.push(`${v.where}: variant "${name}" has one version (${v.options[0]}): write ${MIN_OPTIONS} at least.`)
        if (v.options.length > MAX_OPTIONS) problems.push(`${v.where}: variant "${name}" has ${v.options.length} versions: ${MAX_OPTIONS} at most.`)
    }
    if (problems.length) {
        const shown = problems.slice(0, 20)
        throw new SkinTagError(`the skin tags (README, "Skins"):\n  ${shown.join('\n  ')}${problems.length > shown.length ? `\n  … and ${problems.length - shown.length} more` : ''}`)
    }
    if (!slots.size && !variants.size && !pointSkins.points.size) return null

    const slotOut = (s) => {
        const o = { kind: s.kind }
        if (s.label !== null) o.label = s.label
        if (s.min !== null) o.min = s.min
        if (s.max !== null) o.max = s.max
        if (s.slice !== null) o.slice = s.slice
        return o
    }
    const out = { v: 1, slots: {}, variants: {} }
    for (const [name, s] of slots) out.slots[name] = slotOut(s)
    for (const [name, v] of variants) out.variants[name] = v.label !== null ? { label: v.label, options: v.options } : { options: v.options }
    // NEW (W5-2): only when there are some (a line without them is as before)
    if (pointSkins.points.size) {
        out.points = {}
        for (const [point, named] of pointSkins.points) {
            out.points[point] = { slots: {} }
            for (const [name, s] of named) out.points[point].slots[name] = slotOut(s)
        }
    }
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

/**
 * The plugin: reads each .vue file's tags as it's loaded; .manifest(): the last build's (null: no tags).
 * CHANGED (W5-2): <entry> (the widget's entry.ts): its consumed points' skin names, read again on every bundle.
 */
export function skinManifest({ root = process.cwd(), entry = null } = {}) {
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
            try { manifest = manifestOf(tagsById, ids, entry ? pointSkinsOf(entry, root) : undefined) }
            catch (e) { this.error(e instanceof SkinTagError ? e.message : String(e?.message ?? e)) }
        },
        manifest: () => manifest,
    }
}
