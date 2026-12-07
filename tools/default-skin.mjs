// tools/default-skin.mjs
//
// NEW (2026-11-29, GEM Shell Session N, DS3; claude/default-skin-design.md 6): A WIDGET'S DEFAULT SKIN, BUILT. When a
// widget has widgets/<type>/skin.css, the build compiles it (tools/skin-css.mjs) against the widget's skin manifest and
// its customize values (entry.ts), and writes dist/runtime-widgets/<type>/default.gemskin beside index.js: the skin GEM
// Shell shows when no other is chosen (Backend/Core/SkinLibrary.cs installs it as an imported skin). Outside the
// widget's identity hash (a skin is data: GEM Shell rebuilds its CSS).
//
//   default.gemskin   a zip: skin.json (the GEM Shell skin header, id "default", version 1, the widget's name) and
//                     assets/<sha256>.<png|jpg>, the pictures skin.css names (url(...), relative to the widget's folder:
//                     skin-assets/ by convention; never outside it). Written the same way every time (entries in
//                     order, stored, fixed times): the same source gives the same file.
//
// A picture is png or jpg (GEM Shell re-encodes it on install), 32 MB at most in all. No skin.css: no file (the widget
// works as before).
//
// CHANGED (2026-11-29, Session N, B3): the ranges a skin may use are GEM Shell's, in tools/skin-limits.json (a copy of
// GEM Shell's GExplorer/Defaults/skin-limits.json, brought over with the typings: README, "Default skin").
//
// NEW (2026-11-29, GEM Shell Session O, T3; claude/skin-abilities-text-design.md 2): A SKIN'S FONTS. skin.css's
// @font-face names a font file of the widget's folder (skin-assets/ by convention): WOFF2, WOFF, TrueType or OpenType,
// read by tools/font-facts.mjs as GEM Shell reads it (a font whose author forbids embedding stops the build), 2 MB each,
// 4 at most, counted in the 32 MB. Its licence: -gem-license in the @font-face, else what the font declares (an open
// licence recognised by name or address), else a licence text beside it (<name>.LICENSE.txt, LICENSE.txt or OFL.txt
// in its folder). None: the build stops (a skin passes its fonts' licences on; GEM Shell shows them with the skin).
// Packed as assets/<sha256>.<woff2|woff|ttf|otf>.
//
// CHANGED (2026-11-30, GEM Shell Session O, R2; claude/widget-contract-refactor-design.md 3.4): THE LOOK LIVES IN THE
// COMPONENTS. The default skin is compiled from the widget's <style skin> blocks (tools/skin-blocks.mjs), each against
// the manifest and the colours they declare, and put together: a slot, a colour or a variant's choice written in two
// components stops the build (write each once). skin.css is gone (a widget that still has one is told to move it).
// The pictures and fonts a block names are files of the widget's folder, as before.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { compileSkinCss, SkinCssError } from './skin-css.mjs'
import { fontFacts, knownLicense, FontError } from './font-facts.mjs'   // NEW (T3)

export const SKIN_LIMITS_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'skin-limits.json')
let limitsRead = null
/** GEM Shell's skin limits (tools/skin-limits.json), read once. */
function skinLimits() {
    if (limitsRead) return limitsRead
    try { limitsRead = JSON.parse(fs.readFileSync(SKIN_LIMITS_FILE, 'utf8').replace(/^\uFEFF/, '')) }
    catch (e) { throw new DefaultSkinError(`tools/skin-limits.json: not read (${e.code === 'ENOENT' ? 'missing: copy it from GEM Shell\'s GExplorer/Defaults/' : e.message}).`) }
    return limitsRead
}

export const SKIN_CSS = 'skin.css'
export const DEFAULT_SKIN_FILE = 'default.gemskin'
const MAX_PICTURE_BYTES = 32 * 1024 * 1024

export class DefaultSkinError extends Error {}

/**
 * The default skin of the widget in <dir> (its skin.css), or null when it has none: { file: <bytes of the zip>, slots,
 * pictures } . <manifest>: the built skin manifest (null: the widget tags nothing); <customize>: customizeOf(entry.ts);
 * <type>, <name>: the widget's. Throws a DefaultSkinError listing every problem.
 */
/**
 * NEW (2026-12-01, Session O, P1; claude/plan-2026-12-01-proof-skins.md 3): a skin file of the widget's,
 * widgets/<type>/skins/<file>.skin.css (the <style skin> language; its first comment may say "Skin: <name>" and
 * "Author: <name>"), built as buildDefaultSkin builds the default one, with its own id (the file's name) and name.
 * <defaultKeyframes>: the default skin's keyframes' names (a skin is drawn over the default: it may play them).
 * { id, name, file (the zip's bytes), slots, ... }, or null for an empty file.
 */
export function buildSkinFile({ dir, type, file, manifest, customize, defaultKeyframes = [], root = process.cwd(), baseBlocks = [] }) {
    let content = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    // NEW (2026-12-07; claude/skin-gaps-batch-design.md 5): "@base default;" builds the skin over the widget's default
    // skin (<baseBlocks>, its <style skin> blocks): theirs first, then the file's rules, merged field by field per state
    // (as CSS: a later rule changes what it sets), the default's fonts, pictures and keyframes included. The result is a
    // whole skin: GEM Shell draws it as any other. The line is blanked (the file's line numbers kept).
    const based = /^\s*@base\s+default\s*;/m.exec(content)
    if (based) {
        if (!baseBlocks.length) throw new DefaultSkinError(`${path.relative(root, file)}: @base default: the widget has no <style skin> block to build over.`)
        content = content.slice(0, based.index) + based[0].replace(/[^\n]/g, ' ') + content.slice(based.index + based[0].length)
    } else if (/@base\b/.test(content)) throw new DefaultSkinError(`${path.relative(root, file)}: @base takes default only (@base default;), on a line of its own.`)
    const base = path.basename(file).replace(/\.skin\.css$/, '')
    const id = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
    if (!id || id === 'default') throw new DefaultSkinError(`${path.relative(root, file)}: a skin file's name gives its id ([a-z0-9-], not "default").`)
    const head = /^\s*\/\*([\s\S]*?)\*\//.exec(content)?.[1] ?? ''
    const said = (k) => new RegExp(`^\\s*\\*?\\s*${k}:\\s*(.+?)\\s*$`, 'mi').exec(head)?.[1]
    const name = (said('Skin') ?? base.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase())).slice(0, 60)
    const built = buildDefaultSkin({ dir, type, name, manifest, customize, root, knownKeyframes: defaultKeyframes,
        blocks: [...(based ? baseBlocks.map(b => ({ ...b, base: true })) : []), { file: path.relative(root, file).split(path.sep).join('/'), content, line: 1 }], id, author: said('Author') })
    return built && { ...built, id, name }
}

/** CHANGED (P1): <id> and <author> (a skin file's: buildSkinFile), <knownKeyframes> (names it may play from elsewhere). */
export function buildDefaultSkin({ dir, type, name, manifest, customize, blocks, root = process.cwd(), id = 'default', author = null, knownKeyframes = [] }) {
    // CHANGED (R2): <blocks>, the components' <style skin> (skin-blocks.mjs); <customize>, their declarations
    if (!blocks?.length) return null
    if (!manifest) throw new DefaultSkinError(`${blocks[0].file}: the widget tags nothing a skin can dress (data-gem-skin, data-gem-skin-frame, `
        + 'data-gem-control) and declares no variant: a <style skin> needs at least one (README, "Writing a widget\'s look").')
    if (customize.problems.length) throw new DefaultSkinError(customize.problems.join('\n'))

    const pictures = new Map()   // ref -> bytes
    let total = 0
    // CHANGED (2026-12-03): a file of the block's folder (the widget's, or a shared library's: its look's pictures)
    const pictureIn = (base) => (url) => {
        if (/^[a-z]+:/i.test(url) || url.startsWith('/') || url.startsWith('\\')) throw new Error(`url(${url}): a picture is a file of the widget's folder (skin-assets/…).`)
        const file = path.resolve(base, url)
        const inside = path.relative(base, file)
        if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) throw new Error(`url(${url}): a picture is a file of the widget's folder.`)
        if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`url(${url}): no such file (${path.relative(root, file).split(path.sep).join('/')}).`)
        const bytes = fs.readFileSync(file)
        const ext = kindOf(bytes)
        if (!ext) throw new Error(`url(${url}): a picture is png or jpg.`)
        const ref = `asset:${crypto.createHash('sha256').update(bytes).digest('hex')}.${ext}`
        if (!pictures.has(ref)) {
            total += bytes.length
            if (total > MAX_PICTURE_BYTES) throw new Error(`the pictures come to more than ${MAX_PICTURE_BYTES / (1024 * 1024)} MB.`)
            pictures.set(ref, bytes)
        }
        return ref
    }

    // NEW (T3): a font of the widget's folder, as GEM Shell reads it, and what it says of its licence
    const fontFileIn = (base) => (url) => {   // CHANGED (2026-12-03): of the block's folder
        if (/^[a-z]+:/i.test(url) || url.startsWith('/') || url.startsWith('\\')) throw new Error(`url(${url}): a font is a file of the widget's folder (skin-assets/…).`)
        const file = path.resolve(base, url)
        const inside = path.relative(base, file)
        if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) throw new Error(`url(${url}): a font is a file of the widget's folder.`)
        if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`url(${url}): no such file (${path.relative(root, file).split(path.sep).join('/')}).`)
        const bytes = fs.readFileSync(file)
        let facts
        try { facts = fontFacts(bytes, skinLimits().fonts) }
        catch (e) { throw new Error(`url(${url}) ${e instanceof FontError ? e.message : String(e?.message ?? e)}.`) }
        const ref = `asset:${crypto.createHash('sha256').update(bytes).digest('hex')}.${facts.format}`
        if (!pictures.has(ref)) {
            total += bytes.length
            if (total > MAX_PICTURE_BYTES) throw new Error(`the pictures and fonts come to more than ${MAX_PICTURE_BYTES / (1024 * 1024)} MB.`)
            pictures.set(ref, bytes)
        }
        // Its licence: what the font says, else a licence text beside it
        // FIX (2026-12-04): its own name was `base`, the folder's parameter's: every skin with a font failed ("Cannot access
        // 'base' before initialization", 2026-12-03's change)
        const folder = path.dirname(file), stem = path.basename(file).replace(/\.[^.]+$/, '')
        const textFile = [`${stem}.LICENSE.txt`, 'LICENSE.txt', 'OFL.txt'].map(n => path.join(folder, n)).find(f => fs.existsSync(f))
        const text = textFile ? fs.readFileSync(textFile, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim() : null
        const name = knownLicense(facts.licenseDescription, facts.licenseUrl) ?? (text ? knownLicense(text, null) : null)
            ?? facts.licenseDescription?.split('\n')[0].trim() ?? (text ? text.split('\n')[0].trim().slice(0, 120) : null)
        return {
            ref, family: facts.family,
            license: { name, copyright: facts.copyright, url: facts.licenseUrl, text: text ?? (facts.licenseDescription && facts.licenseDescription.length > 120 ? facts.licenseDescription : null) },
        }
    }

    // CHANGED (R2): each block, then put together
    let body = {}
    const problems = []
    // NEW (2026-11-30, F5): the keyframes every block declares (an animation in one component may play another's)
    const keyframesOfWidget = new Set([...knownKeyframes, ...blocks.flatMap(b => [...b.content.matchAll(/@keyframes\s+([a-z][a-z0-9-]*)/g)].map(m => m[1]))])
    // NEW (2026-12-04): what a shared library's blocks wrote (a widget's block may draw over it: below)
    const fromLibrary = new Set()
    for (const b of blocks) {
        try {
            const one = compileSkinCss(b.content, { file: b.file, lineOffset: b.line - 1, manifest, customize, picture: pictureIn(b.dir ?? dir), font: fontFileIn(b.dir ?? dir), limits: skinLimits(), keyframesElsewhere: keyframesOfWidget, fontsElsewhere: body.fonts ?? [] })   // CHANGED (2026-12-07): fontsElsewhere
            // CHANGED (2026-12-07): a skin's base blocks (@base default) are written over, like a shared library's
            body = mergeBodies(body, one, b.file, problems, { library: b.base || (!!b.dir && path.resolve(b.dir) !== path.resolve(dir)), fromLibrary })
        } catch (e) {
            if (e instanceof SkinCssError) problems.push(...e.problems)
            else throw new DefaultSkinError(String(e?.message ?? e))
        }
    }
    if (problems.length) throw new DefaultSkinError(problems.join('\n'))
    const json = {
        skin: { kind: 'gem.skin', family: 'gem-shell', schema: 1, targets: [type] },
        id, version: 1, name: (name || type).slice(0, 60), ...(author ? { author: String(author).slice(0, 60) } : {}),   // CHANGED (P1): a skin file's id and author
        ...body,
    }
    const entries = [...pictures.keys()].sort().map(ref => ({ name: `assets/${ref.slice('asset:'.length)}`, data: pictures.get(ref) }))
    entries.push({ name: 'skin.json', data: Buffer.from(JSON.stringify(json, null, 2) + '\n', 'utf8') })
    return {
        file: zip(entries),
        slots: Object.keys(body.slots ?? {}).length,
        colours: Object.keys(body.colours ?? {}).length,
        variants: Object.keys(body.variants ?? {}).length,
        pictures: [...pictures.keys()].filter(r => /\.(png|jpg)$/.test(r)).length,   // CHANGED (T3): its fonts apart
        fonts: (body.fonts ?? []).length,   // NEW (T3)
    }
}

/**
 * NEW (R2): <b> (a component's block) put with <a> (the blocks before it): its slots, colours and variant choices
 * are its own (written twice: a problem), its opaque groups and fonts added, its overlays likewise key by key.
 * CHANGED (2026-12-04): a widget's block may draw over what its shared library's blocks wrote (the library's blocks
 * come first: skin-blocks.mjs), as CSS does: a slot's states field by field (a state's text look key by key), a colour
 * or a variant choice replaced. <how>: { library (this block is a library's), fromLibrary (what libraries wrote) }.
 */
function mergeBodies(a, b, file, problems, how = { library: false, fromLibrary: new Set() }) {
    const out = { ...a }
    const own = (key, from, into, where, mark = key) => {
        for (const [k, v] of Object.entries(from ?? {})) {
            const id = `${mark}:${k}`
            if (into[k] !== undefined && !how.library && how.fromLibrary.has(id)) {
                into[k] = key === 'slots' ? overSlot(into[k], v) : v
                how.fromLibrary.delete(id)   // the widget's now: a second block of the widget's writing it is a problem again
            } else if (into[k] !== undefined) problems.push(`${file}: ${where} "${k}" is written in two components: write it once.`)
            else {
                into[k] = v
                if (how.library) how.fromLibrary.add(id)
            }
        }
    }
    // CHANGED (2026-11-30, F5): and the keyframes (were dropped: a block's @keyframes never reached the default skin)
    for (const key of ['slots', 'colours', 'variants', 'keyframes']) {
        if (!b[key]) continue
        out[key] = { ...(out[key] ?? {}) }
        own(key, b[key], out[key], key === 'slots' ? 'the slot' : key === 'colours' ? 'the colour' : key === 'variants' ? 'the variant' : '@keyframes')
    }
    if (b.opaque) out.opaque = [...new Set([...(out.opaque ?? []), ...b.opaque])]
    if (b.fonts) out.fonts = [...(out.fonts ?? []), ...b.fonts.filter(f => !(out.fonts ?? []).some(x => x.id === f.id))]
    if (b.when) {
        out.when = { ...(out.when ?? {}) }
        for (const [k, o] of Object.entries(b.when)) {
            const into = out.when[k] = { ...(out.when[k] ?? {}) }
            for (const key of ['slots', 'colours', 'variants']) {
                if (!o[key]) continue
                into[key] = { ...(into[key] ?? {}) }
                own(key, o[key], into[key], `${k}'s ${key === 'slots' ? 'slot' : key === 'colours' ? 'colour' : 'variant'}`, `${k}/${key}`)
            }
        }
    }
    return out
}

/**
 * NEW (2026-12-04): slot <over> (a widget's rules) drawn over slot <under> (its library's): its own fields replace the
 * library's, state by state (a state's text look and motion key by key); what it doesn't say stays the library's.
 */
function overSlot(under, over) {
    const out = { ...under, ...over }
    if (under.states || over.states) {
        out.states = { ...(under.states ?? {}) }
        for (const [s, look] of Object.entries(over.states ?? {})) {
            const was = out.states[s] ?? {}
            const merged = { ...was, ...look }
            for (const k of ['text', 'motion']) if (was[k] && look[k] && typeof was[k] === 'object' && typeof look[k] === 'object' && !Array.isArray(look[k])) merged[k] = { ...was[k], ...look[k] }
            out.states[s] = merged
        }
    }
    return out
}

/** png or jpg by its first bytes; null otherwise. */
function kindOf(b) {
    if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png'
    if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
    return null
}

// ── A zip, stored, fixed times (the same entries give the same bytes) ──
const CRC = (() => {
    const t = new Uint32Array(256)
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 }
    return t
})()
function crc32(buf) {
    let c = 0xffffffff
    for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
}
const DOS_TIME = 0, DOS_DATE = (0 << 9) | (1 << 5) | 1   // 1980-01-01 00:00
function zip(entries) {
    const locals = [], centrals = []
    let offset = 0
    for (const e of entries) {
        const name = Buffer.from(e.name, 'utf8')
        const crc = crc32(e.data)
        const local = Buffer.alloc(30)
        local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6)   // UTF-8 names
        local.writeUInt16LE(0, 8); local.writeUInt16LE(DOS_TIME, 10); local.writeUInt16LE(DOS_DATE, 12)
        local.writeUInt32LE(crc, 14); local.writeUInt32LE(e.data.length, 18); local.writeUInt32LE(e.data.length, 22)
        local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28)
        locals.push(local, name, e.data)
        const central = Buffer.alloc(46)
        central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8)
        central.writeUInt16LE(0, 10); central.writeUInt16LE(DOS_TIME, 12); central.writeUInt16LE(DOS_DATE, 14)
        central.writeUInt32LE(crc, 16); central.writeUInt32LE(e.data.length, 20); central.writeUInt32LE(e.data.length, 24)
        central.writeUInt16LE(name.length, 28); central.writeUInt16LE(0, 30); central.writeUInt16LE(0, 32)
        central.writeUInt16LE(0, 34); central.writeUInt16LE(0, 36); central.writeUInt32LE(0, 38); central.writeUInt32LE(offset, 42)
        centrals.push(central, name)
        offset += 30 + name.length + e.data.length
    }
    const dir = Buffer.concat(centrals)
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6)
    end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
    end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(0, 20)
    return Buffer.concat([...locals, dir, end])
}
