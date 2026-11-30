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
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { compileSkinCss, SkinCssError } from './skin-css.mjs'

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
export function buildDefaultSkin({ dir, type, name, manifest, customize, root = process.cwd() }) {
    const cssFile = path.join(dir, SKIN_CSS)
    if (!fs.existsSync(cssFile)) return null
    const short = path.relative(root, cssFile).split(path.sep).join('/')
    if (!manifest) throw new DefaultSkinError(`${short}: the widget tags nothing a skin can dress (data-gem-skin, data-gem-skin-frame, `
        + 'data-gem-skin-variant): a default skin needs at least one (README, "Skins").')
    if (customize.problems.length) throw new DefaultSkinError(customize.problems.join('\n'))

    const pictures = new Map()   // ref -> bytes
    let total = 0
    const picture = (url) => {
        if (/^[a-z]+:/i.test(url) || url.startsWith('/') || url.startsWith('\\')) throw new Error(`url(${url}): a picture is a file of the widget's folder (skin-assets/…).`)
        const file = path.resolve(dir, url)
        const inside = path.relative(dir, file)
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

    let body
    try {
        body = compileSkinCss(fs.readFileSync(cssFile, 'utf8').replace(/^﻿/, ''), { file: short, manifest, customize, picture, limits: skinLimits() })
    } catch (e) {
        throw new DefaultSkinError(e instanceof SkinCssError ? e.message : String(e?.message ?? e))
    }
    const json = {
        skin: { kind: 'gem.skin', family: 'gem-shell', schema: 1, targets: [type] },
        id: 'default', version: 1, name: (name || type).slice(0, 60),
        ...body,
    }
    const entries = [...pictures.keys()].sort().map(ref => ({ name: `assets/${ref.slice('asset:'.length)}`, data: pictures.get(ref) }))
    entries.push({ name: 'skin.json', data: Buffer.from(JSON.stringify(json, null, 2) + '\n', 'utf8') })
    return {
        file: zip(entries),
        slots: Object.keys(body.slots ?? {}).length,
        colours: Object.keys(body.colours ?? {}).length,
        variants: Object.keys(body.variants ?? {}).length,
        pictures: pictures.size,
    }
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
