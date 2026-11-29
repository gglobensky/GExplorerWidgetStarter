// tools/skin-css.mjs
//
// NEW (2026-11-29, GEM Shell Session N, DS3; claude/default-skin-design.md 6): A SKIN WRITTEN AS CSS. A widget's look is
// one more stylesheet, skin.css, beside its component; its selectors are the widget's SLOT NAMES (data-gem-skin /
// data-gem-skin-frame). compileSkinCss() parses it with PostCSS and builds the skin GEM Shell stores (skin.json's body:
// slots, variants, colours, opaque): nothing of the text is kept, only what was understood. Real CSS wherever CSS has the
// property, -gem- properties where it doesn't. Anything a skin can't do stops the build with its line.
//
//   :root { --my-<name>: <value>; }     the widget's own colours (entry.ts customize values), as this skin designs them:
//                                       a colour (#rgb, #rrggbb, #rrggbbaa), theme(<palette key>) or var(--gex-...) (the
//                                       theme's, followed), none / transparent; a gradient for a value of kind 'fill'
//                                       (linear-gradient(<angle>deg | to <side>, <stops>) | radial-gradient([circle |
//                                       ellipse] [at <x>% <y>%], <stops>), 2-6 stops, a stop's place optional); a number
//                                       0-4 for a value of kind 'ratio' (times the theme's roundness)
//   @variant <name> <option>;           the version of a variant this skin shows
//   @opaque <group> [<group>...];       the widget's groups kept out of the theme's widget glass
//   <slot>[:hover|:active|:disabled] { ... }    a slot, in a state
//       background-image: url(<file>) | none        an image slot's picture (each state its own)
//       border-image: url(<file>) [<slice>% x1-4] [fill] [/ <edge>px x1-4]     a frame slot's picture (slice and edge:
//                                                   the normal state's)
//       background-size: contain | cover | 100% 100%     how the picture fits (the normal state's)
//       background-color: <colour>                  the fill under the picture (the normal state's): #rrggbb, or the
//                                                   theme's accent, fg, muted or border
//       -gem-fill-opacity: <10-100>% | <0.1-1>      the fill's opacity: picture and colour, not the children
//       -gem-bare: true | false                     the widget's own border and shadow go
//       outline: <1-4>px solid <colour>; outline-offset: <0-4>px
//       filter: brightness(<50-150>%) drop-shadow(0 0 <1-16>px <colour>)    (the glow)
//       opacity: <0.3-1> | <30-100>%;  scale: <0.95-1.05> | <95-105>%
//
// Lengths are px at 100 % (GEM Shell scales them with Appearance). Pictures: png or jpg, read by the caller (picture()).
// Palette keys: bg surface1 surface2 surface3 sunken fg muted border accent onAccent danger success warning info cat1-cat6.
//
// GEM Shell reuses this file (the Skins page's export, the power users' CSS): it imports postcss only. KEEP IT PURE.
import postcss from 'postcss'

export class SkinCssError extends Error {
    constructor(problems) { super(problems.join('\n')); this.problems = problems }
}

export const PALETTE = ['bg', 'surface1', 'surface2', 'surface3', 'sunken', 'fg', 'muted', 'border', 'accent', 'onAccent',
    'danger', 'success', 'warning', 'info', 'cat1', 'cat2', 'cat3', 'cat4', 'cat5', 'cat6']
/** The public names widgets already know (GEM Shell's theme/global.css), and the palette's own variables. */
const GEX = {
    '--gex-bg': 'bg', '--gex-surface': 'surface2', '--gex-surface-2': 'surface3', '--gex-fg': 'fg', '--gex-fg-muted': 'muted',
    '--gex-border': 'border', '--gex-accent': 'accent', '--gex-accent-fg': 'onAccent', '--gex-danger': 'danger',
    '--bg': 'bg', '--surface-1': 'surface1', '--surface-2': 'surface2', '--surface-3': 'surface3', '--sunken': 'sunken',
    '--fg': 'fg', '--muted': 'muted', '--border': 'border', '--accent': 'accent', '--on-accent': 'onAccent',
    '--danger': 'danger', '--success': 'success', '--warning': 'warning', '--info': 'info',
    '--cat-1': 'cat1', '--cat-2': 'cat2', '--cat-3': 'cat3', '--cat-4': 'cat4', '--cat-5': 'cat5', '--cat-6': 'cat6',
}
/** A slot's fill and an effect's colour: these four only, today (GEM Shell's SkinLibrary.cs EffectColours). */
const SLOT_COLOURS = ['accent', 'fg', 'muted', 'border']
const NAME = /^[a-z][a-z0-9-]{0,39}$/
const STATES = { '': 'base', hover: 'hover', active: 'active', disabled: 'disabled' }
const PICTURE_FIELD = { base: 'image', hover: 'hover', active: 'active', disabled: 'disabled' }
const MAX_STOPS = 6, MIN_STOPS = 2

const round2 = (n) => Math.round(n * 100) / 100

/**
 * <css> (the text of <file>) compiled into a skin's body for a widget: <manifest> its skin manifest ({ slots: { name:
 * { kind } }, variants: { name: { options } } }), <customize> its colours ({ values: Map(name -> kind), groups: Set }),
 * <picture>(url, where) -> 'asset:<file>' (the caller reads the file; throws an Error with the reason). Throws a
 * SkinCssError listing every problem ("<file>:<line>: ...").
 */
export function compileSkinCss(css, { file = 'skin.css', manifest, customize, picture }) {
    const problems = []
    let root
    try { root = postcss.parse(css, { from: file }) }
    catch (e) { throw new SkinCssError([`${file}:${e.line ?? '?'}: ${e.reason ?? e.message}`]) }
    const at = (node) => `${file}:${node.source?.start?.line ?? '?'}`
    const slots = {}, variants = {}, colours = {}
    let opaque = null
    // An outline-offset written before its outline still applies (CSS order doesn't matter for these two)
    const pendingOffsets = []

    function atRule(node) {
        const parts = node.params.trim().split(/\s+/).filter(Boolean)
        if (node.name !== 'variant' && node.name !== 'opaque') { problems.push(`${at(node)}: @${node.name}: a skin knows @variant and @opaque only.`); return }
        if (node.nodes) { problems.push(`${at(node)}: @${node.name} takes no block: @${node.name} ${parts.join(' ')};`); return }
        if (node.name === 'variant') {
            const [name, option, ...rest] = parts
            const v = manifest?.variants?.[name]
            if (!name || !option || rest.length) problems.push(`${at(node)}: @variant <name> <option>; (one variant, one option).`)
            else if (!v) problems.push(`${at(node)}: the widget has no variant "${name}"${known(manifest?.variants)}.`)
            else if (!v.options.includes(option)) problems.push(`${at(node)}: variant "${name}" has no option "${option}" (${v.options.join(', ')}).`)
            else variants[name] = option
            return
        }
        if (node.name === 'opaque') {
            if (!parts.length) { problems.push(`${at(node)}: @opaque <group> [<group>...];`); return }
            opaque ??= []
            for (const g of parts) {
                if (!customize?.groups?.has(g)) problems.push(`${at(node)}: the widget has no group "${g}" in its customize${known(customize?.groups)}.`)
                else if (!opaque.includes(g)) opaque.push(g)
            }
            return
        }
        problems.push(`${at(node)}: @${node.name}: a skin knows @variant and @opaque only.`)
    }

    function rule(node) {
        // The selectors first, once each: ':root', or a slot in a state
        const targets = []
        for (const sel of node.selectors.map(x => x.trim())) {
            if (sel === ':root') { targets.push(null); continue }
            const m = /^([a-z][a-z0-9-]*)(?::([a-z-]+))?$/.exec(sel)
            if (!m) { problems.push(`${at(node)}: "${sel}": a selector is a slot's name, with :hover, :active or :disabled, or :root.`); continue }
            const [, name, pseudo = ''] = m
            const decl = manifest?.slots?.[name]
            if (!decl) { problems.push(`${at(node)}: the widget has no slot "${name}"${known(manifest?.slots)}.`); continue }
            const state = STATES[pseudo]
            if (!state) { problems.push(`${at(node)}: ":${pseudo}": a slot's states are :hover, :active and :disabled today.`); continue }
            targets.push({ name, kind: decl.kind, state })
        }
        for (const child of node.nodes ?? []) {
            if (child.type === 'comment') continue
            if (child.type !== 'decl') { problems.push(`${at(child)}: nothing nests in a skin's rule.`); continue }
            for (const t of targets) {
                if (t === null) rootDecl(child)
                else slotDecl(child, t.name, t.kind, t.state)
            }
        }
    }

    // ── :root, the widget's colours ──
    function rootDecl(d) {
        const where = at(d)
        if (!d.prop.startsWith('--my-')) { problems.push(`${where}: :root holds the widget's colours only (--my-<name>).`); return }
        const name = d.prop.slice('--my-'.length)
        const kind = customize?.values?.get(name)
        if (kind === undefined) { problems.push(`${where}: the widget has no value "${name}" in its customize${known(customize?.values)}.`); return }
        const value = clean(d.value)
        let look
        if (kind === 'ratio') {
            const n = /^\d+(\.\d+)?$/.test(value) ? Number(value) : NaN
            if (!(n >= 0 && n <= 4)) { problems.push(`${where}: --my-${name} is a ratio: a number 0-4 (times the theme's roundness).`); return }
            look = `ratio:${round2(n)}`
        } else if (/^(linear|radial)-gradient\(/.test(value)) {
            if (kind !== 'fill') { problems.push(`${where}: --my-${name} isn't a fill (kind: 'fill' in entry.ts): a colour only.`); return }
            look = gradient(value, where)
        } else {
            const c = colour(value, where, PALETTE, 'any')
            look = c === null ? null : c
        }
        if (look) colours[d.prop] = look
    }

    // ── a slot ──
    function slotOf(name) { return (slots[name] ??= {}) }
    function effectsOf(name, state) {
        const s = slotOf(name)
        s.effects ??= {}
        return (s.effects[state] ??= {})
    }
    const baseOnly = (d, state, what) => {
        if (state === 'base') return true
        problems.push(`${at(d)}: ${what} is the slot's own, set in its normal state (a state can't change it yet).`)
        return false
    }

    function slotDecl(d, name, kind, state) {
        const where = at(d)
        const value = clean(d.value)
        switch (d.prop) {
            case 'background-image': {
                if (kind === 'frame') { problems.push(`${where}: "${name}" is a frame: its picture is border-image.`); return }
                if (value === 'none') return
                const ref = pictureOf(value, where)
                if (ref) slotOf(name)[PICTURE_FIELD[state]] = ref
                return
            }
            case 'border-image': {
                if (kind !== 'frame') { problems.push(`${where}: "${name}" is an image slot: its picture is background-image.`); return }
                frame(value, name, state, where)
                return
            }
            case 'background-size': {
                if (!baseOnly(d, state, 'background-size')) return
                const fit = { contain: 'contain', cover: 'cover', '100% 100%': 'stretch' }[value.replace(/\s+/g, ' ')]
                if (!fit) { problems.push(`${where}: background-size is contain, cover or 100% 100% (stretched).`); return }
                if (fit !== 'contain') slotOf(name).fit = fit
                return
            }
            case 'background-color': {
                if (!baseOnly(d, state, 'background-color')) return
                const c = slotColour(value, where)
                if (c) slotOf(name).color = c
                return
            }
            case '-gem-fill-opacity': {
                if (!baseOnly(d, state, '-gem-fill-opacity')) return
                const n = percent(value)
                if (n === null || n < 10 || n > 100) { problems.push(`${where}: -gem-fill-opacity is 10-100 % (or 0.1-1).`); return }
                if (n < 100) slotOf(name).alpha = Math.round(n)
                return
            }
            case '-gem-bare': {
                if (!baseOnly(d, state, '-gem-bare')) return
                if (value !== 'true' && value !== 'false') { problems.push(`${where}: -gem-bare is true or false.`); return }
                if (value === 'true') slotOf(name).bare = true
                return
            }
            case 'outline': {
                if (value === 'none' || value === '0') return
                const m = /^(\d+(?:\.\d+)?)px\s+solid\s+(.+)$/.exec(value) ?? /^solid\s+(\d+(?:\.\d+)?)px\s+(.+)$/.exec(value)
                if (!m) { problems.push(`${where}: outline is <1-4>px solid <colour>.`); return }
                const w = Number(m[1]), c = slotColour(m[2], where)
                if (!(w >= 1 && w <= 4)) { problems.push(`${where}: an outline is 1-4 px wide.`); return }
                if (c) { const e = effectsOf(name, state); e.outline = { color: c, width: w, offset: e.outline?.offset ?? 0 } }
                return
            }
            case 'outline-offset': {
                const m = /^(\d+(?:\.\d+)?)(px)?$/.exec(value)
                const n = m ? Number(m[1]) : NaN
                if (!(n >= 0 && n <= 4)) { problems.push(`${where}: outline-offset is 0-4 px.`); return }
                const e = effectsOf(name, state)
                pendingOffsets.push({ e, n, where })
                return
            }
            case 'filter': { filter(value, name, state, where); return }
            case 'opacity': {
                const n = percent(value)
                if (n === null || n < 30 || n > 100) { problems.push(`${where}: opacity is 0.3-1 (30-100 %): a part stays visible.`); return }
                if (n < 100) effectsOf(name, state).opacity = Math.round(n)
                return
            }
            case 'scale': {
                const n = percent(value)
                if (n === null || n < 95 || n > 105) { problems.push(`${where}: scale is 0.95-1.05 (95-105 %).`); return }
                if (n !== 100) effectsOf(name, state).scale = round2(n)
                return
            }
            case 'background':
                problems.push(`${where}: write background-image, background-color and background-size apart (the shorthand isn't read).`)
                return
            default:
                problems.push(`${where}: a skin can't set ${d.prop} yet.`)
        }
    }
    function frame(value, name, state, where) {
        const m = /^url\(([^)]*)\)\s*(.*)$/s.exec(value)
        if (!m) { problems.push(`${where}: border-image is url(<file>) [<slice>%] [fill] [/ <edge>px].`); return }
        const ref = pictureOf(`url(${m[1]})`, where)
        if (ref) slotOf(name)[PICTURE_FIELD[state]] = ref
        const [slicePart, edgePart] = m[2].split('/').map(x => x.trim())
        const sliceWords = (slicePart ?? '').split(/\s+/).filter(w => w && w !== 'fill' && w !== 'stretch')
        if (sliceWords.length || edgePart) {
            if (state !== 'base') { problems.push(`${where}: a frame's slice and edge are its normal state's.`); return }
            if (sliceWords.length) {
                const nums = sliceWords.map(w => /^(\d+(?:\.\d+)?)%$/.exec(w)).map(x => (x ? Number(x[1]) : NaN))
                if (!(nums.length === 1 || nums.length === 4) || nums.some(n => !(n >= 0 && n <= 50)))
                    problems.push(`${where}: a frame's slice is 1 or 4 values in %, 0-50 each.`)
                else slotOf(name).slice = nums.length === 1 ? [nums[0], nums[0], nums[0], nums[0]] : nums
            }
            if (edgePart) {
                const nums = edgePart.split(/\s+/).filter(Boolean).map(w => /^(\d+(?:\.\d+)?)px$/.exec(w)).map(x => (x ? Number(x[1]) : NaN))
                if (!(nums.length === 1 || nums.length === 4) || nums.some(n => !(n >= 0 && n <= 512)))
                    problems.push(`${where}: a frame's edge is 1 or 4 lengths in px, 0-512 each.`)
                else slotOf(name).edge = nums.length === 1 ? [nums[0], nums[0], nums[0], nums[0]] : nums
            }
        }
    }

    function filter(value, name, state, where) {
        if (value === 'none') return
        const fns = [...value.matchAll(/([a-z-]+)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)]
        const rest = value.replace(/([a-z-]+)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g, '').trim()
        if (rest) { problems.push(`${where}: filter: "${rest}" isn't read (brightness() and drop-shadow() only).`); return }
        for (const [, fn, arg] of fns) {
            if (fn === 'brightness') {
                const n = percent(arg.trim())
                if (n === null || n < 50 || n > 150) { problems.push(`${where}: brightness() is 50-150 % (0.5-1.5).`); continue }
                if (n !== 100) effectsOf(name, state).brightness = Math.round(n)
            } else if (fn === 'drop-shadow') {
                const m = /^0(?:px)?\s+0(?:px)?\s+(\d+(?:\.\d+)?)px\s+(.+)$/.exec(arg.trim())
                if (!m) { problems.push(`${where}: drop-shadow() is a glow today: drop-shadow(0 0 <1-16>px <colour>).`); continue }
                const sz = Number(m[1]), c = slotColour(m[2], where)
                if (!(sz >= 1 && sz <= 16)) { problems.push(`${where}: a glow is 1-16 px.`); continue }
                if (c) effectsOf(name, state).glow = { color: c, size: sz }
            } else problems.push(`${where}: filter: ${fn}() isn't read (brightness() and drop-shadow() only).`)
        }
    }

    // ── values ──
    function pictureOf(value, where) {
        const m = /^url\(\s*(['"]?)([^'")]+)\1\s*\)$/.exec(value)
        if (!m) { problems.push(`${where}: a picture is url(<file>).`); return null }
        try { return picture(m[2], where) }
        catch (e) { problems.push(`${where}: ${e.message}`); return null }
    }

    /** A palette key from theme(<key>) or var(--gex-...), or null. */
    function keyOf(v) {
        let m = /^theme\(\s*([A-Za-z0-9]+)\s*\)$/.exec(v)
        if (m) return PALETTE.includes(m[1]) ? m[1] : undefined
        m = /^var\(\s*(--[a-z0-9-]+)\s*(?:,[^)]*)?\)$/.exec(v)
        if (m) return GEX[m[1]] ?? undefined
        return null
    }
    /**
     * A colour as a look value: #rrggbb[aa], follows:<key>, none; null (a problem said) when it isn't one.
     * <allowed>: the palette keys it may follow.
     */
    function colour(v, where, allowed) {
        v = v.trim()
        if (v === 'none' || v === 'transparent') return 'none'
        const hex = hexOf(v)
        if (hex) return hex
        const key = keyOf(v)
        if (key === undefined) { problems.push(`${where}: "${v}" isn't a theme colour: theme(<key>) with ${PALETTE.join(', ')}, or a --gex- colour.`); return null }
        if (key) {
            if (!allowed.includes(key)) { problems.push(`${where}: here a colour follows ${allowed.join(', ')} only (today).`); return null }
            return `follows:${key}`
        }
        problems.push(`${where}: "${v}" isn't a colour a skin reads: #rrggbb, #rrggbbaa, theme(<key>), var(--gex-...), none.`)
        return null
    }
    /** A slot's fill or an effect's colour: #rrggbb or one of four theme colours (by name), today. */
    function slotColour(v, where) {
        v = v.trim()
        const hex = hexOf(v)
        if (hex && hex.length === 7) return hex
        if (hex) { problems.push(`${where}: a slot's colour has no opacity of its own: #rrggbb, then -gem-fill-opacity.`); return null }
        const key = keyOf(v)
        if (key && SLOT_COLOURS.includes(key)) return key
        if (key) { problems.push(`${where}: a slot's colour follows ${SLOT_COLOURS.join(', ')} only (today), or is #rrggbb.`); return null }
        problems.push(`${where}: "${v}" isn't a colour here: #rrggbb, or theme(accent | fg | muted | border).`)
        return null
    }
    function gradient(v, where) {
        const m = /^(linear|radial)-gradient\((.*)\)$/s.exec(v)
        const args = splitTop(m[2])
        let head = args[0], stops = args.slice(1)
        let out
        if (m[1] === 'linear') {
            const angle = angleOf(head)
            if (angle === null) { stops = args; out = 'linear-gradient(180deg, ' }   // no angle: top to bottom
            else out = `linear-gradient(${angle}deg, `
        } else {
            const r = /^(circle|ellipse)?\s*(?:at\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%)?$/.exec(head.trim())
            if (r && (r[1] || r[2])) {
                const x = r[2] !== undefined ? Math.round(Number(r[2])) : 50, y = r[3] !== undefined ? Math.round(Number(r[3])) : 50
                if (x > 100 || y > 100) { problems.push(`${where}: a radial gradient's centre is 0-100 % each way.`); return null }
                out = `radial-gradient(${r[1] ?? 'ellipse'} at ${x}% ${y}%, `
            } else if (/^(circle|ellipse)\b/.test(head.trim()) || /\bat\b/.test(head)) {
                problems.push(`${where}: a radial gradient is [circle | ellipse] [at <x>% <y>%] (sizes like closest-side aren't read).`); return null
            } else { stops = args; out = 'radial-gradient(ellipse at 50% 50%, ' }
        }
        if (stops.length < MIN_STOPS || stops.length > MAX_STOPS) { problems.push(`${where}: a gradient has ${MIN_STOPS}-${MAX_STOPS} stops.`); return null }
        const parsed = []
        for (const s of stops) {
            const sm = /^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/.exec(s.trim())
            const c = colour(sm[1], where, PALETTE)
            if (c === null) return null
            if (c === 'none') { problems.push(`${where}: a gradient's stop is a colour (#rrggbb00 for see-through).`); return null }
            parsed.push({ c, at: sm[2] !== undefined ? Number(sm[2]) : null })
        }
        // Stops without a place spread evenly between their neighbours, as CSS does; places never go back
        if (parsed[0].at === null) parsed[0].at = 0
        if (parsed[parsed.length - 1].at === null) parsed[parsed.length - 1].at = 100
        for (let i = 1; i < parsed.length - 1; i++) {
            if (parsed[i].at !== null) continue
            let j = i
            while (parsed[j].at === null) j++
            const a = parsed[i - 1].at, b = parsed[j].at
            for (let k = i; k < j; k++) parsed[k].at = a + ((b - a) * (k - i + 1)) / (j - i + 1)
        }
        let last = 0
        for (const p of parsed) {
            p.at = Math.round(p.at)
            if (p.at > 100) { problems.push(`${where}: a stop's place is 0-100 %.`); return null }
            if (p.at < last) p.at = last
            last = p.at
        }
        return out + parsed.map(p => `${p.c} ${p.at}%`).join(', ') + ')'
    }

    // ── The walk (after every helper above is defined) ──
    root.each(node => {
        if (node.type === 'comment') return
        if (node.type === 'atrule') return atRule(node)
        if (node.type === 'rule') return rule(node)
        problems.push(`${at(node)}: a skin holds rules, @variant and @opaque only.`)
    })

    // The outline offsets, once every outline is read
    for (const { e, n, where } of pendingOffsets) {
        if (!e.outline) problems.push(`${where}: outline-offset without an outline in that state.`)
        else e.outline.offset = n
    }
    if (problems.length) throw new SkinCssError(problems)

    const body = {}
    // Effects left empty (a state given only values that are its default) go
    for (const s of Object.values(slots)) {
        if (s.effects) for (const k of Object.keys(s.effects)) if (!Object.keys(s.effects[k]).length) delete s.effects[k]
        if (s.effects && !Object.keys(s.effects).length) delete s.effects
    }
    for (const [k, s] of Object.entries(slots)) if (!Object.keys(s).length) delete slots[k]
    if (Object.keys(slots).length) body.slots = slots
    if (Object.keys(variants).length) body.variants = variants
    if (Object.keys(colours).length) body.colours = colours
    if (opaque?.length) body.opaque = opaque
    return body
}

// ── helpers ──
const clean = (v) => v.replace(/\s*!important\s*$/i, '').replace(/\s+/g, ' ').trim()
function hexOf(v) {
    const m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(v.trim())
    if (!m) return null
    const h = m[1].toLowerCase()
    return '#' + (h.length === 3 ? h.split('').map(c => c + c).join('') : h)
}
/** <v> as a percentage: "90%" -> 90, "0.9" -> 90; null when it isn't one. */
function percent(v) {
    const m = /^(\d+(?:\.\d+)?)(%)?$/.exec(v.trim())
    if (!m) return null
    return m[2] ? Number(m[1]) : Number(m[1]) * 100
}
function angleOf(head) {
    const h = head.trim()
    const m = /^(\d+(?:\.\d+)?)deg$/.exec(h)
    if (m) { const n = Math.round(Number(m[1])); return n <= 360 ? n : null }
    const to = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 }[h.replace(/\s+/g, ' ')]
    return to ?? null
}
/** <s> split at its top-level commas. */
function splitTop(s) {
    const out = []
    let depth = 0, cur = ''
    for (const ch of s) {
        if (ch === '(') depth++
        if (ch === ')') depth--
        if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue }
        cur += ch
    }
    if (cur.trim()) out.push(cur.trim())
    return out
}
const known = (x) => {
    const names = x instanceof Map ? [...x.keys()] : x instanceof Set ? [...x] : Object.keys(x ?? {})
    return names.length ? ` (it has ${names.join(', ')})` : ' (it declares none)'
}
