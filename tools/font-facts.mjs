// tools/font-facts.mjs
//
// NEW (2026-11-29, Session O, T3; GEM Shell's claude/skin-abilities-text-design.md 2): WHAT A FONT SAYS ABOUT ITSELF,
// for a skin.css @font-face (tools/skin-css.mjs). The same reading as GEM Shell's Backend/Core/FontCheck.cs (keep them
// alike): the format from the first four bytes (WOFF2, WOFF, TrueType, OpenType; a collection refused), only the
// "name" table (family, copyright, licence description and address) and "OS/2" (the embedding permission fsType, the
// weight, italic) read, every offset checked. A font whose author forbids embedding is refused, as GEM Shell refuses it.
// Pure: node's zlib only (WOFF's zlib, WOFF2's Brotli).
import zlib from 'node:zlib'

const MAX_TABLES = 512

/** A refusal: code as GEM Shell's (E_NOT_FONT, E_FONT_COLLECTION, E_FONT_RESTRICTED, E_TOO_LARGE). */
export class FontError extends Error {
    constructor(code, message) { super(message); this.code = code }
}
const notFont = () => new FontError('E_NOT_FONT', "isn't a font GEM Shell can read (WOFF2, WOFF, TrueType or OpenType)")
const collection = () => new FontError('E_FONT_COLLECTION', 'is a font collection (several fonts in one file): use one font file')

/**
 * The font's facts: { format: 'woff2' | 'woff' | 'ttf' | 'otf', family, style, copyright, licenseDescription,
 * licenseUrl, fsType, weight, italic, bytes }. Throws FontError. limits: skin-limits.json's "fonts".
 */
export function fontFacts(buf, limits) {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf)
    if (b.length > limits.bytes) throw new FontError('E_TOO_LARGE', `is too large (${limits.bytes / 1048576} MB at most)`)
    if (b.length < 12) throw notFont()
    const tag = b.toString('latin1', 0, 4)
    let format, tables
    if (tag === 'wOF2') { format = 'woff2'; tables = woff2Tables(b, limits.sfntBytes) }
    else if (tag === 'wOFF') { format = 'woff'; tables = woffTables(b, limits.sfntBytes) }
    else if (tag === 'OTTO') { format = 'otf'; tables = sfntTables(b) }
    else if (tag === 'true' || b.readUInt32BE(0) === 0x00010000) { format = 'ttf'; tables = sfntTables(b) }
    else if (tag === 'ttcf') throw collection()
    else throw notFont()
    const os2 = tables.get('OS/2')
    if (!os2 || os2.length < 10) throw new FontError('E_FONT_RESTRICTED', "doesn't say whether it may be embedded (it has no OS/2 table)")
    const fsType = os2.readUInt16BE(8)
    if (!embeddable(fsType)) throw new FontError('E_FONT_RESTRICTED', "is a font whose author doesn't allow it to be embedded")
    const w = os2.readUInt16BE(4)
    const italic = os2.length >= 64 && (os2.readUInt16BE(62) & 1) !== 0
    const names = tables.has('name') ? nameTable(tables.get('name')) : new Map()
    const name = (id, max, lines = false) => names.has(id) ? clean(names.get(id), max, lines) : null
    return {
        format,
        family: name(16, 64) ?? name(1, 64), style: name(17, 64) ?? name(2, 64),
        copyright: name(0, 400), licenseDescription: name(13, 4000, true), licenseUrl: url(name(14, 300)),
        fsType, weight: w >= 1 && w <= 1000 ? w : 400, italic, bytes: b.length,
    }
}

/** Installable, editable or preview-and-print; not restricted alone, not bitmap embedding only (as FontCheck.cs). */
export const embeddable = fsType => (fsType & 0x0200) === 0 && ((fsType & 0x0002) === 0 || (fsType & 0x000C) !== 0)

/** An open licence recognised by name or address (as FontCheck.KnownLicense), or null. */
export function knownLicense(text, address) {
    const t = `${text ?? ''} ${address ?? ''}`.toLowerCase()
    const has = s => t.includes(s.toLowerCase())
    if (has('Open Font Licen') || has('SIL OFL') || has('OFL-1.1') || has('scripts.sil.org/OFL') || has('openfontlicense.org')) return 'SIL OFL 1.1'
    if (has('Apache License') || has('Apache-2.0') || has('apache.org/licenses')) return 'Apache 2.0'
    if (has('Ubuntu Font Licen')) return 'Ubuntu Font Licence 1.0'
    if (has('CC0') || has('creativecommons.org/publicdomain') || has('public domain')) return 'Public domain (CC0)'
    if (has('MIT License') || has('opensource.org/licenses/MIT')) return 'MIT'
    return null
}

function sfntTables(b) {
    const count = u16(b, 4)
    if (count === 0 || count > MAX_TABLES || 12 + count * 16 > b.length) throw notFont()
    const found = new Map()
    for (let i = 0; i < count; i++) {
        const r = 12 + i * 16
        const tag = b.toString('latin1', r, r + 4)
        if (tag !== 'name' && tag !== 'OS/2') continue
        const offset = u32(b, r + 8), length = u32(b, r + 12)
        if (offset + length > b.length) throw notFont()
        found.set(tag, b.subarray(offset, offset + length))
    }
    return found
}

function woffTables(b, maxSfnt) {
    if (b.length < 44) throw notFont()
    if (b.toString('latin1', 4, 8) === 'ttcf') throw collection()
    const count = u16(b, 12)
    if (count === 0 || count > MAX_TABLES || 44 + count * 20 > b.length) throw notFont()
    const found = new Map()
    for (let i = 0; i < count; i++) {
        const r = 44 + i * 20
        const tag = b.toString('latin1', r, r + 4)
        if (tag !== 'name' && tag !== 'OS/2') continue
        const offset = u32(b, r + 4), comp = u32(b, r + 8), orig = u32(b, r + 12)
        if (offset + comp > b.length || orig > maxSfnt || comp > orig) throw notFont()
        if (comp === orig) { found.set(tag, b.subarray(offset, offset + comp)); continue }
        let out
        try { out = zlib.inflateSync(b.subarray(offset, offset + comp), { maxOutputLength: orig }) } catch { throw notFont() }
        if (out.length !== orig) throw notFont()
        found.set(tag, out)
    }
    return found
}

const WOFF2_KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
    'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH',
    'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
    'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']

function woff2Tables(b, maxSfnt) {
    if (b.length < 48) throw notFont()
    if (b.toString('latin1', 4, 8) === 'ttcf') throw collection()
    const count = u16(b, 12), compressed = u32(b, 20)
    if (count === 0 || count > MAX_TABLES) throw notFont()
    const at = { pos: 48 }
    const entries = []
    let total = 0
    for (let i = 0; i < count; i++) {
        if (at.pos >= b.length) throw notFont()
        const flags = b[at.pos++]
        let tag
        if ((flags & 0x3F) === 0x3F) { if (at.pos + 4 > b.length) throw notFont(); tag = b.toString('latin1', at.pos, at.pos + 4); at.pos += 4 }
        else tag = WOFF2_KNOWN[flags & 0x3F]
        const version = (flags >> 6) & 3
        const orig = base128(b, at)
        const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0
        const length = transformed ? base128(b, at) : orig
        entries.push({ tag, start: total, length })
        total += length
        if (total > maxSfnt) throw notFont()
    }
    if (at.pos + compressed > b.length) throw notFont()
    let stream
    try { stream = zlib.brotliDecompressSync(b.subarray(at.pos, at.pos + compressed), { maxOutputLength: Math.max(total, 1) }) } catch { throw notFont() }
    if (stream.length !== total) throw notFont()
    const found = new Map()
    for (const e of entries) if (e.tag === 'name' || e.tag === 'OS/2') found.set(e.tag, stream.subarray(e.start, e.start + e.length))
    return found
}

/** The name table's strings by id (Windows English, then Windows, Unicode, Mac). */
function nameTable(t) {
    const best = new Map()
    if (t.length < 6) return new Map()
    const count = t.readUInt16BE(2), strings = t.readUInt16BE(4)
    for (let i = 0; i < count && 6 + i * 12 + 12 <= t.length; i++) {
        const r = 6 + i * 12
        const platform = t.readUInt16BE(r), encoding = t.readUInt16BE(r + 2), language = t.readUInt16BE(r + 4), id = t.readUInt16BE(r + 6)
        const length = t.readUInt16BE(r + 8), offset = t.readUInt16BE(r + 10)
        if (![0, 1, 2, 13, 14, 16, 17].includes(id) || strings + offset + length > t.length) continue
        let rank, text
        const raw = t.subarray(strings + offset, strings + offset + length)
        if (platform === 3 && (encoding === 1 || encoding === 10)) { rank = language === 0x0409 ? 0 : 1; text = utf16be(raw) }
        else if (platform === 0) { rank = 2; text = utf16be(raw) }
        else if (platform === 1 && encoding === 0) { rank = 3; text = raw.toString('latin1') }
        else continue
        if (best.has(id) && best.get(id).rank <= rank) continue
        best.set(id, { rank, text })
    }
    return new Map([...best].map(([k, v]) => [k, v.text]))
}

function utf16be(raw) {
    const s = Buffer.from(raw.subarray(0, raw.length & ~1))
    s.swap16()
    return s.toString('utf16le')
}

function clean(s, max, lines) {
    let out = ''
    for (const c of s) {
        if (out.length >= max) break
        if (c === '\n' && lines) out += '\n'
        else if (!/[\u0000-\u001f\u007f-\u009f]/.test(c)) out += c
    }
    out = out.trim()
    return out.length ? out : null
}

function url(s) {
    if (!s) return null
    try { const u = new URL(s.trim()); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null } catch { return null }
}

const u16 = (b, at) => { if (at + 2 > b.length) throw notFont(); return b.readUInt16BE(at) }
const u32 = (b, at) => { if (at + 4 > b.length) throw notFont(); return b.readUInt32BE(at) }

function base128(b, at) {
    let value = 0
    for (let i = 0; i < 5; i++) {
        if (at.pos >= b.length) throw notFont()
        const x = b[at.pos++]
        if (i === 0 && x === 0x80) throw notFont()
        if (value & 0xFE000000) throw notFont()
        value = value * 128 + (x & 0x7F)
        if ((x & 0x80) === 0) return value
    }
    throw notFont()
}
