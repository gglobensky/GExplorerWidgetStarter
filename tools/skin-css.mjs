// tools/skin-css.mjs
//
// NEW (2026-11-29, GEM Shell Session N, DS3; claude/default-skin-design.md 6): A SKIN WRITTEN AS CSS. A widget's look is
// one more stylesheet, skin.css, beside its component; its selectors are the widget's SLOT NAMES (data-gem-skin /
// data-gem-skin-frame). compileSkinCss() parses it with PostCSS and builds the skin GEM Shell stores (skin.json's body:
// slots, variants, colours, opaque): nothing of the text is kept, only what was understood. Real CSS wherever CSS has the
// property, -gem- properties where it doesn't. Anything a skin can't do stops the build with its line.
//
// CHANGED (2026-11-29, Session N, B3; claude/skin-abilities-box-design.md): A SLOT AND ITS STATES. A slot's rule in a
// state is that state's whole look (states.base, .hover, .active, .disabled), each drawn over the normal one's, as CSS
// does; what isn't per state (fit, tile, position, a frame's slice and edge, -gem-fill-opacity, -gem-bare, transition) is
// the slot's own, set in its normal state. Every range is GEM Shell's (Defaults/skin-limits.json: the caller passes it).
//
//   :root { --my-<name>: <value>; }     the widget's own colours (entry.ts customize values), as this skin designs them:
//                                       a colour, a gradient for a value of kind 'fill', a number 0-4 for a value of kind
//                                       'ratio' (times the theme's roundness)
//   @variant <name> <option>;           the version of a variant this skin shows
//   @opaque <group> [<group>...];       the widget's groups kept out of the theme's widget glass
//   <slot>[:hover|:active|:disabled] { ... }    a slot, in a state:
//       background-image: [url(<file>),] [<gradient>, ...] | none     the picture (on top: first), then the layers
//       background-color: <colour> | none           the fill, under the layers
//       border-image: url(<file>) [<slice>% x1-4] [fill] [/ <edge>px x1-4]     a frame's picture
//       border, border-<side>, border-width, border-style, border-color     (solid dashed dotted double none)
//       border-radius (its whole syntax, / included), border-<corner>-radius   px (follows Roundness) or % (a shape)
//       box-shadow: none | [inset] <x> <y> [<blur> [<spread>]] <colour>, ...
//       filter: none | brightness(<%>) blur(<px>) drop-shadow(0 0 <px> <colour>)    (the drop shadow: the glow)
//       outline: <px> solid <colour> | none;  outline-offset: <px>
//       opacity: <n> | <n>%;  scale: <n> | <n>%;  translate: <x>px [<y>px] | none
//     the slot's own (its normal state):
//       background-size: contain | cover | 100% 100% | <w>px <h>px (with background-repeat: repeat: a tile)
//       background-repeat: repeat | no-repeat;  background-position: <x>% <y>% | center | left top ...
//       transition: [all] <ms>ms | <s>s [ease | ease-in | ease-out | ease-in-out | linear] | none
//       -gem-fill-opacity: <%> | <0.1-1>         the fill's opacity: picture, layers and fill, not the children
//       -gem-bare: true | false                  the widget's own border and shadow go
//
// Colours: #rgb #rgba #rrggbb #rrggbbaa, theme(<key>), var(--gex-...), var(--my-<name>) (NEW M1: one of the widget's own
// values, in a slot's rule; not in :root, a loop), none / transparent (a fill only), mix(<a> <n>%, <b>)
// or color-mix(in srgb, <a> <n>%, <b>) (a, b: a colour, not a mix). Gradients: (repeating-)linear-gradient(<angle>deg |
// to <side>, <stops>), (repeating-)radial-gradient([circle | ellipse] [at <x>% <y>%], <stops>); a stop's place in % or
// px (one unit per gradient). Lengths are px at 100 % (GEM Shell scales them with Appearance). Pictures: png or jpg,
// read by the caller (picture()). Palette keys: bg surface1 surface2 surface3 sunken fg muted border accent onAccent
// danger success warning info cat1-cat6.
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
const STATES = { '': 'base', hover: 'hover', active: 'active', disabled: 'disabled' }
const SIDES = ['top', 'right', 'bottom', 'left']
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left']
const BORDER_STYLES = ['solid', 'dashed', 'dotted', 'double', 'none']
const EASINGS = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear']
/** A CSS function and its arguments (one level of nesting: drop-shadow(0 0 4px theme(accent))). */
const FN = /([a-z-]+)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g

const round1 = (n) => Math.round(n * 10) / 10
const round2 = (n) => Math.round(n * 100) / 100

/**
 * <css> (the text of <file>) compiled into a skin's body for a widget: <manifest> its skin manifest ({ slots: { name:
 * { kind } }, variants: { name: { options } } }), <customize> its colours ({ values: Map(name -> kind), groups: Set }),
 * <picture>(url, where) -> 'asset:<file>' (the caller reads the file; throws an Error with the reason), <limits> GEM
 * Shell's skin limits (Defaults/skin-limits.json, as parsed). Throws a SkinCssError listing every problem
 * ("<file>:<line>: ...").
 */
export function compileSkinCss(css, { file = 'skin.css', manifest, customize, picture, limits }) {
    if (!limits?.look || !limits?.slot || !limits?.state) throw new SkinCssError([`${file}: the skin limits weren't given (tools/skin-limits.json).`])
    const L = limits
    const problems = []
    let root
    try { root = postcss.parse(css, { from: file }) }
    catch (e) { throw new SkinCssError([`${file}:${e.line ?? '?'}: ${e.reason ?? e.message}`]) }
    const at = (node) => `${file}:${node.source?.start?.line ?? '?'}`
    const inRange = (n, r) => Number.isFinite(n) && n >= r[0] && n <= r[1]
    const span = (r, unit = '') => (r[0] < 0 ? `${r[0]} to ${r[1]}${unit}` : `${r[0]}-${r[1]}${unit}`)
    const slots = {}, variants = {}, colours = {}
    let opaque = null
    /** Per slot: the slot's own fields, and per state its look being built (with what it clears, and the raw tile parts). */
    const work = {}
    const workOf = (name) => (work[name] ??= { own: {}, states: {}, size: null, repeat: null, sizeAt: null, repeatAt: null })
    const lookOf = (name, state) => (workOf(name).states[state] ??= { look: {}, clears: new Map(), sides: {}, corners: null, offsetAt: null })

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
        if (!parts.length) { problems.push(`${at(node)}: @opaque <group> [<group>...];`); return }
        opaque ??= []
        for (const g of parts) {
            if (!customize?.groups?.has(g)) problems.push(`${at(node)}: the widget has no group "${g}" in its customize${known(customize?.groups)}.`)
            else if (!opaque.includes(g)) opaque.push(g)
        }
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
    /** NEW (M1): var(--my-<name>) is read in a slot's rule only (in :root, a value following another could loop). */
    let ownAllowed = true
    function rootDecl(d) {
        ownAllowed = false
        try { rootValue(d) } finally { ownAllowed = true }
    }
    function rootValue(d) {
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
        } else if (isGradient(value)) {
            if (kind !== 'fill') { problems.push(`${where}: --my-${name} isn't a fill (kind: 'fill' in entry.ts): a colour only.`); return }
            look = gradient(value, where)
        } else look = colour(value, where, { none: true })
        if (look) colours[d.prop] = look
    }

    // ── a slot ──
    const ownOnly = (d, state, what) => {
        if (state === 'base') return true
        problems.push(`${at(d)}: ${what} is the slot's own, set in its normal state (a state can't change it).`)
        return false
    }
    /** State <state> of <name> sets <key> to nothing: in the normal state, it's absent; in a state, it clears the normal one's. */
    function clear(name, state, key, where) {
        const s = lookOf(name, state)
        delete s.look[key]
        if (state !== 'base') s.clears.set(key, where)
    }
    function put(name, state, key, value) {
        const s = lookOf(name, state)
        s.look[key] = value
        s.clears.delete(key)
    }

    function slotDecl(d, name, kind, state) {
        const where = at(d)
        const value = clean(d.value)
        const prop = d.prop.toLowerCase()
        const sideM = /^border-(top|right|bottom|left)$/.exec(prop)
        const cornerM = /^border-(top-left|top-right|bottom-right|bottom-left)-radius$/.exec(prop)
        if (sideM) return borderShorthand(value, name, state, where, [sideM[1]])
        if (cornerM) return cornerLonghand(value, name, state, where, CORNERS.indexOf(cornerM[1]))
        switch (prop) {
            case 'background-image': return backgroundImage(value, name, kind, state, where)
            case 'background-color': {
                const c = colour(value, where, { none: true })
                if (c === null) return
                if (c === 'none') clear(name, state, 'fill', where)
                else put(name, state, 'fill', c)
                return
            }
            case 'border-image':
                if (kind !== 'frame') { problems.push(`${where}: "${name}" is an image slot: its picture is background-image.`); return }
                return frame(value, name, state, where)
            case 'background-size': {
                if (!ownOnly(d, state, 'background-size')) return
                const v = value.replace(/\s+/g, ' ')
                const fit = { contain: 'contain', cover: 'cover', '100% 100%': 'stretch' }[v]
                if (fit) { workOf(name).size = { fit }; workOf(name).sizeAt = where; return }
                const m = /^(\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px$/.exec(v) ?? /^(\d+(?:\.\d+)?)px$/.exec(v)
                if (!m) { problems.push(`${where}: background-size is contain, cover, 100% 100% (stretched) or <w>px <h>px (a tile).`); return }
                const w = Number(m[1]), h = Number(m[2] ?? m[1])
                if (!inRange(w, L.slot.tile) || !inRange(h, L.slot.tile)) { problems.push(`${where}: a tile is ${span(L.slot.tile, ' px')} each way.`); return }
                workOf(name).size = { tile: { w: round1(w), h: round1(h) } }; workOf(name).sizeAt = where
                return
            }
            case 'background-repeat': {
                if (!ownOnly(d, state, 'background-repeat')) return
                if (value !== 'repeat' && value !== 'no-repeat') { problems.push(`${where}: background-repeat is repeat (a tile) or no-repeat.`); return }
                workOf(name).repeat = value; workOf(name).repeatAt = where
                return
            }
            case 'background-position': {
                if (!ownOnly(d, state, 'background-position')) return
                const pos = position(value)
                if (!pos) { problems.push(`${where}: background-position is <x>% <y>% (${span(L.slot.position, ' %')}), center, or left / right with top / bottom.`); return }
                if (pos[0] === 50 && pos[1] === 50) delete workOf(name).own.position
                else workOf(name).own.position = pos
                return
            }
            case 'transition': return transition(d, value, name, state, where)
            case '-gem-fill-opacity': {
                if (!ownOnly(d, state, '-gem-fill-opacity')) return
                const n = percent(value)
                if (!inRange(n, L.slot.alpha)) { problems.push(`${where}: -gem-fill-opacity is ${span(L.slot.alpha, ' %')}.`); return }
                if (n < 100) workOf(name).own.alpha = Math.round(n)
                return
            }
            case '-gem-bare': {
                if (!ownOnly(d, state, '-gem-bare')) return
                if (value !== 'true' && value !== 'false') { problems.push(`${where}: -gem-bare is true or false.`); return }
                if (value === 'true') workOf(name).own.bare = true
                else delete workOf(name).own.bare
                return
            }
            case 'border': return borderShorthand(value, name, state, where, SIDES)
            case 'border-width': {
                const ws = fourOf(value).map(lengthOf)
                if (!ws.length || ws.some(w => w === null || !inRange(w, L.state.border))) { problems.push(`${where}: border-width is 1-4 lengths, ${span(L.state.border, ' px')}.`); return }
                const four = expand(ws)
                SIDES.forEach((s, i) => sideOf(name, state, s, where).width = four[i])
                return
            }
            case 'border-style': {
                const ss = fourOf(value)
                if (!ss.length || ss.some(s => !BORDER_STYLES.includes(s))) { problems.push(`${where}: border-style is ${BORDER_STYLES.join(', ')}.`); return }
                if (new Set(ss).size > 1) { problems.push(`${where}: a border has one style for its four sides.`); return }
                SIDES.forEach(s => sideOf(name, state, s, where).style = ss[0])
                return
            }
            case 'border-color': {
                const cs = splitSpaces(value).map(v => colour(v, where))
                if (!cs.length || cs.length > 4) { problems.push(`${where}: border-color is 1-4 colours.`); return }
                if (cs.some(c => c === null)) return
                const four = expand(cs)
                SIDES.forEach((s, i) => sideOf(name, state, s, where).color = four[i])
                return
            }
            case 'border-radius': return radius(value, name, state, where)
            case 'box-shadow': return shadows(value, name, state, where)
            case 'filter': return filter(value, name, state, where)
            case 'outline': {
                if (value === 'none' || value === '0') { clear(name, state, 'outline', where); return }
                const words = splitSpaces(value)
                const wi = words.findIndex(w => lengthOf(w) !== null), si = words.indexOf('solid')
                const rest = words.filter((_, i) => i !== wi && i !== si)
                const w = wi >= 0 ? lengthOf(words[wi]) : null
                if (w === null || si < 0 || rest.length !== 1) { problems.push(`${where}: outline is <${span(L.state.outline)}>px solid <colour>.`); return }
                if (!inRange(w, L.state.outline)) { problems.push(`${where}: an outline is ${span(L.state.outline, ' px')} wide.`); return }
                const c = colour(rest[0], where)
                if (c) put(name, state, 'outline', { color: c, width: round1(w), offset: lookOf(name, state).look.outline?.offset ?? 0 })
                return
            }
            case 'outline-offset': {
                const n = lengthOf(value)
                if (!inRange(n, L.state.outlineOffset)) { problems.push(`${where}: outline-offset is ${span(L.state.outlineOffset, ' px')}.`); return }
                const s = lookOf(name, state)
                s.offset = round1(n); s.offsetAt = where
                return
            }
            case 'opacity': {
                const n = percent(value)
                if (!inRange(n, L.state.opacity)) { problems.push(`${where}: opacity is ${span(L.state.opacity, ' %')} (a part stays visible).`); return }
                put(name, state, 'opacity', Math.round(n))
                return
            }
            case 'scale': {
                const n = value === 'none' ? 100 : percent(value)
                if (!inRange(n, L.state.scale)) { problems.push(`${where}: scale is ${span(L.state.scale, ' %')} (${L.state.scale[0] / 100}-${L.state.scale[1] / 100}).`); return }
                put(name, state, 'scale', round1(n))
                return
            }
            case 'translate': {
                if (value === 'none') { put(name, state, 'translate', [0, 0]); return }
                const ws = splitSpaces(value).map(lengthOf)
                if (!(ws.length === 1 || ws.length === 2) || ws.some(n => !inRange(n, L.state.translate))) { problems.push(`${where}: translate is <x>px [<y>px], ${span(L.state.translate, ' px')} each.`); return }
                put(name, state, 'translate', [round1(ws[0]), round1(ws[1] ?? 0)])
                return
            }
            case 'background':
                problems.push(`${where}: write background-image, background-color and background-size apart (the shorthand isn't read).`)
                return
            case 'transform':
                problems.push(`${where}: a skin moves and scales with translate and scale (transform is the widget's own: a hand's turn).`)
                return
            default:
                problems.push(`${where}: a skin can't set ${d.prop} yet.`)
        }
    }

    // background-image: the picture (first, on top), then the layers; a state's replaces the normal one's both
    function backgroundImage(value, name, kind, state, where) {
        if (value === 'none') { clear(name, state, 'picture', where); clear(name, state, 'layers', where); return }
        const items = splitTop(value)
        let pic = null
        const layers = []
        for (const [i, item] of items.entries()) {
            if (/^url\(/.test(item)) {
                if (kind === 'frame') { problems.push(`${where}: "${name}" is a frame: its picture is border-image (its layers go in background-image).`); return }
                if (i !== 0) { problems.push(`${where}: the picture is drawn on top of the layers: write url(...) first.`); return }
                pic = pictureOf(item, where)
                if (!pic) return
            } else if (isGradient(item)) {
                const g = gradient(item, where)
                if (!g) return
                layers.push(g)
            } else { problems.push(`${where}: background-image holds url(<file>) and gradients (or none).`); return }
        }
        if (layers.length > L.state.layers) { problems.push(`${where}: a slot has ${L.state.layers} layers at most.`); return }
        if (kind !== 'frame') { if (pic) put(name, state, 'picture', pic); else clear(name, state, 'picture', where) }
        if (layers.length) put(name, state, 'layers', layers); else clear(name, state, 'layers', where)
    }

    function frame(value, name, state, where) {
        if (value === 'none') { clear(name, state, 'picture', where); return }
        const m = /^url\(([^)]*)\)\s*(.*)$/s.exec(value)
        if (!m) { problems.push(`${where}: border-image is url(<file>) [<slice>%] [fill] [/ <edge>px].`); return }
        const ref = pictureOf(`url(${m[1]})`, where)
        if (ref) put(name, state, 'picture', ref)
        const [slicePart, edgePart] = m[2].split('/').map(x => x.trim())
        const sliceWords = (slicePart ?? '').split(/\s+/).filter(w => w && w !== 'fill' && w !== 'stretch')
        if (!sliceWords.length && !edgePart) return
        if (state !== 'base') { problems.push(`${where}: a frame's slice and edge are its normal state's.`); return }
        if (sliceWords.length) {
            const nums = sliceWords.map(w => /^(\d+(?:\.\d+)?)%$/.exec(w)).map(x => (x ? Number(x[1]) : NaN))
            if (!(nums.length >= 1 && nums.length <= 4) || nums.some(n => !inRange(n, L.slot.slice)))
                problems.push(`${where}: a frame's slice is 1-4 values in %, ${span(L.slot.slice)} each.`)
            else workOf(name).own.slice = expand(nums.map(round1))
        }
        if (edgePart) {
            const nums = edgePart.split(/\s+/).filter(Boolean).map(lengthOf)
            if (!(nums.length >= 1 && nums.length <= 4) || nums.some(n => !inRange(n, L.slot.edge)))
                problems.push(`${where}: a frame's edge is 1-4 lengths in px, ${span(L.slot.edge)} each.`)
            else workOf(name).own.edge = expand(nums.map(round1))
        }
    }

    function transition(d, value, name, state, where) {
        if (!ownOnly(d, state, 'transition')) return
        if (value === 'none') { delete workOf(name).own.transition; return }
        if (splitTop(value).length > 1) { problems.push(`${where}: a slot has one transition, for everything that changes between its states.`); return }
        const words = splitSpaces(value).filter(w => w !== 'all')
        let ms = null, easing = 'ease'
        for (const w of words) {
            const t = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(w)
            if (t && ms === null) { ms = Number(t[1]) * (t[2] === 's' ? 1000 : 1); continue }
            if (EASINGS.includes(w)) { easing = w; continue }
            problems.push(`${where}: transition is [all] <ms>ms [${EASINGS.join(' | ')}] ("${w}" isn't read: one duration, no delay, no property list).`)
            return
        }
        if (ms === null || !inRange(ms, L.slot.transitionMs)) { problems.push(`${where}: a transition lasts ${span(L.slot.transitionMs, ' ms')}.`); return }
        if (ms > 0) workOf(name).own.transition = { ms: Math.round(ms), easing }
        else delete workOf(name).own.transition
    }

    // ── the border: per side as written, put together at the end ──
    function sideOf(name, state, side, where) { const s = lookOf(name, state); s.borderAt = where; return (s.sides[side] ??= {}) }
    function borderShorthand(value, name, state, where, sides) {
        if (value === 'none' || value === '0') { for (const s of sides) Object.assign(sideOf(name, state, s, where), { width: 0, style: 'none' }); return }
        let width = null, style = null, col = null
        for (const w of splitSpaces(value)) {
            const n = lengthOf(w)
            if (n !== null && width === null) { width = n; continue }
            if (BORDER_STYLES.includes(w) && style === null) { style = w; continue }
            if (col === null) { col = w; continue }
            problems.push(`${where}: a border is <width>px <style> <colour> ("${w}" is one too many).`); return
        }
        if (width !== null && !inRange(width, L.state.border)) { problems.push(`${where}: a border is ${span(L.state.border, ' px')} wide.`); return }
        const c = col !== null ? colour(col, where) : undefined
        if (c === null) return
        for (const s of sides) {
            // As CSS's shorthand: what it leaves out is reset (width: 3px in CSS, none here: the widget's own goes)
            Object.assign(sideOf(name, state, s, where), { width: width ?? (style && style !== 'none' ? 1 : 0), style: style ?? 'none', ...(c ? { color: c } : {}) })
        }
    }

    // ── the corners ──
    function cornerOf(w, where) {
        const px = lengthOf(w)
        if (px !== null) {
            if (!inRange(px, L.state.radiusPx)) { problems.push(`${where}: a corner in px is ${span(L.state.radiusPx, ' px')}.`); return null }
            return round1(px)
        }
        const m = /^(\d+(?:\.\d+)?)%$/.exec(w)
        if (m && inRange(Number(m[1]), L.state.radiusPercent)) return `${round2(Number(m[1]))}%`
        problems.push(`${where}: a corner is a length in px (follows Roundness) or ${span(L.state.radiusPercent, ' %')} (a shape).`)
        return null
    }
    function radius(value, name, state, where) {
        const [hPart, vPart, extra] = value.split('/').map(x => x.trim())
        if (extra !== undefined || !hPart) { problems.push(`${where}: border-radius is 1-4 corners [/ 1-4 corners].`); return }
        const h = splitSpaces(hPart), v = vPart ? splitSpaces(vPart) : null
        if (h.length > 4 || (v && (!v.length || v.length > 4))) { problems.push(`${where}: border-radius is 1-4 corners [/ 1-4 corners].`); return }
        const hs = h.map(w => cornerOf(w, where)), vs = v?.map(w => cornerOf(w, where))
        if (hs.includes(null) || vs?.includes(null)) return
        lookOf(name, state).corners = { h: expand(hs), v: vs ? expand(vs) : null }
    }
    function cornerLonghand(value, name, state, where, i) {
        const ws = splitSpaces(value)
        if (!ws.length || ws.length > 2) { problems.push(`${where}: a corner is <h> [<v>].`); return }
        const hv = ws.map(w => cornerOf(w, where))
        if (hv.includes(null)) return
        const s = lookOf(name, state)
        s.corners ??= { h: [0, 0, 0, 0], v: null }
        s.corners.h[i] = hv[0]
        if (hv.length === 2 || s.corners.v) { s.corners.v ??= [...s.corners.h]; s.corners.v[i] = hv[1] ?? hv[0] }
    }

    // ── the shadows ──
    function shadows(value, name, state, where) {
        if (value === 'none') { clear(name, state, 'shadows', where); return }
        const list = []
        const S = L.state.shadow
        for (const one of splitTop(value)) {
            const words = splitSpaces(one)
            const inset = words.includes('inset')
            const rest = words.filter(w => w !== 'inset')
            const lens = rest.map(lengthOf).filter(n => n !== null)
            const other = rest.filter(w => lengthOf(w) === null)
            if (lens.length < 2 || lens.length > 4 || other.length !== 1) { problems.push(`${where}: a shadow is [inset] <x> <y> [<blur> [<spread>]] <colour>.`); return }
            const [x, y, blur = 0, spread = 0] = lens
            if (!inRange(x, S.x) || !inRange(y, S.y)) { problems.push(`${where}: a shadow's offset is ${span(S.x)} px across, ${span(S.y)} px down.`); return }
            if (!inRange(blur, S.blur)) { problems.push(`${where}: a shadow's blur is ${span(S.blur, ' px')}.`); return }
            if (!inRange(spread, S.spread)) { problems.push(`${where}: a shadow's spread is ${span(S.spread, ' px')}.`); return }
            const c = colour(other[0], where)
            if (!c) return
            list.push({ x: round1(x), y: round1(y), blur: round1(blur), spread: round1(spread), color: c, ...(inset ? { inset: true } : {}) })
        }
        if (list.length > L.state.shadows) { problems.push(`${where}: a slot has ${L.state.shadows} shadows at most.`); return }
        put(name, state, 'shadows', list)
    }

    // ── the filter: brightness, blur, the glow; a state's replaces the normal one's three ──
    function filter(value, name, state, where) {
        const got = {}
        if (value !== 'none') {
            const rest = value.replace(FN, '').trim()
            if (rest) { problems.push(`${where}: filter: "${rest}" isn't read (brightness(), blur() and drop-shadow() only).`); return }
            for (const [, fn, arg] of value.matchAll(FN)) {
                if (fn === 'brightness') {
                    const n = percent(arg.trim())
                    if (!inRange(n, L.state.brightness)) { problems.push(`${where}: brightness() is ${span(L.state.brightness, ' %')}.`); return }
                    got.brightness = Math.round(n)
                } else if (fn === 'blur') {
                    const n = lengthOf(arg.trim())
                    if (!inRange(n, L.state.blur)) { problems.push(`${where}: blur() is ${span(L.state.blur, ' px')}.`); return }
                    got.blur = round1(n)
                } else if (fn === 'drop-shadow') {
                    const words = splitSpaces(arg.trim())
                    const lens = words.slice(0, 3).map(w => lengthOf(w))
                    if (words.length !== 4 || lens[0] !== 0 || lens[1] !== 0 || lens[2] === null) { problems.push(`${where}: drop-shadow() is the glow: drop-shadow(0 0 <size>px <colour>) (box-shadow for a shadow).`); return }
                    if (!inRange(lens[2], L.state.glow)) { problems.push(`${where}: a glow is ${span(L.state.glow, ' px')}.`); return }
                    const c = colour(words[3], where)
                    if (!c) return
                    got.glow = { color: c, size: round1(lens[2]) }
                } else { problems.push(`${where}: filter: ${fn}() isn't read (brightness(), blur() and drop-shadow() only).`); return }
            }
        }
        if (got.brightness !== undefined && got.brightness !== 100) put(name, state, 'brightness', got.brightness)
        else if (state === 'base') clear(name, state, 'brightness', where)
        else put(name, state, 'brightness', 100)
        if (got.blur) put(name, state, 'blur', got.blur); else clear(name, state, 'blur', where)
        if (got.glow) put(name, state, 'glow', got.glow); else clear(name, state, 'glow', where)
    }

    // ── values ──
    function pictureOf(value, where) {
        const m = /^url\(\s*(['"]?)([^'")]+)\1\s*\)$/.exec(value)
        if (!m) { problems.push(`${where}: a picture is url(<file>).`); return null }
        try { return picture(m[2], where) }
        catch (e) { problems.push(`${where}: ${e.message}`); return null }
    }

    /** A palette key from theme(<key>) or var(--gex-...); undefined: not a known one; null: not that form. */
    function keyOf(v) {
        let m = /^theme\(\s*([A-Za-z0-9]+)\s*\)$/.exec(v)
        if (m) return PALETTE.includes(m[1]) ? m[1] : undefined
        m = /^var\(\s*(--[a-z0-9-]+)\s*(?:,[^)]*)?\)$/.exec(v)
        if (m) return GEX[m[1]] ?? undefined
        return null
    }
    /**
     * A colour as a look value: #rrggbb[aa], follows:<key>, mix:<a> <n>% <b>, or 'none' (with <none>); null (a problem
     * said) when it isn't one. <mix>: false inside a mix (one level).
     */
    function colour(v, where, { none = false, mix = true } = {}) {
        v = v.trim()
        if (v === 'none' || v === 'transparent') {
            if (none) return 'none'
            problems.push(`${where}: "${v}" isn't a colour here (a fill or a background may be none).`); return null
        }
        const hex = hexOf(v)
        if (hex) return hex
        const mixM = /^mix\((.*)\)$/s.exec(v) ?? /^color-mix\(\s*in\s+srgb\s*,(.*)\)$/s.exec(v)
        if (mixM) {
            if (!mix) { problems.push(`${where}: a mix is of two colours, not of a mix.`); return null }
            const parts = splitTop(mixM[1])
            const a = parts[0] ? /^(.*?)\s+(\d+(?:\.\d+)?)%$/.exec(parts[0]) : null
            if (parts.length !== 2 || !a) { problems.push(`${where}: a mix is mix(<a> <n>%, <b>) (or color-mix(in srgb, <a> <n>%, <b>)): <n>% of <a>, the rest <b>.`); return null }
            const n = Number(a[2])
            if (!inRange(n, L.look.mixShare)) { problems.push(`${where}: a mix's share is ${span(L.look.mixShare, ' %')}.`); return null }
            const ca = colour(a[1], where, { mix: false }), cb = colour(parts[1], where, { mix: false })
            return ca && cb ? `mix:${ca} ${Math.round(n)}% ${cb}` : null
        }
        // NEW (M1): one of the widget's own values
        const own = /^var\(\s*--my-([a-z][a-z0-9-]{0,39})\s*\)$/.exec(v)
        if (own) {
            if (!ownAllowed) { problems.push(`${where}: a colour in :root can't follow another of the widget's own (var(--my-${own[1]})): give it a colour.`); return null }
            const kind = customize?.values?.get(own[1])
            if (kind === undefined) { problems.push(`${where}: the widget has no value "${own[1]}" in its customize${known(customize?.values)}.`); return null }
            if (kind === 'ratio') { problems.push(`${where}: --my-${own[1]} is a ratio, not a colour.`); return null }
            return `my:${own[1]}`
        }
        const key = keyOf(v)
        if (key === undefined) { problems.push(`${where}: "${v}" isn't a theme colour: theme(<key>) with ${PALETTE.join(', ')}, or a --gex- colour.`); return null }
        if (key) return `follows:${key}`
        problems.push(`${where}: "${v}" isn't a colour a skin reads: #rrggbb, #rrggbbaa, theme(<key>), var(--gex-...), mix(...).`)
        return null
    }

    function gradient(v, where) {
        const m = /^(repeating-)?(linear|radial)-gradient\((.*)\)$/s.exec(v)
        const rep = m[1] ?? ''
        const args = splitTop(m[3])
        const head = args[0]
        let stops = args.slice(1), out
        if (m[2] === 'linear') {
            const angle = angleOf(head)
            if (angle === null) { stops = args; out = `${rep}linear-gradient(180deg, ` }   // no angle: top to bottom
            else out = `${rep}linear-gradient(${angle}deg, `
        } else {
            const r = /^(circle|ellipse)?\s*(?:at\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%)?$/.exec(head.trim())
            if (r && (r[1] || r[2])) {
                const x = r[2] !== undefined ? Math.round(Number(r[2])) : 50, y = r[3] !== undefined ? Math.round(Number(r[3])) : 50
                if (x > 100 || y > 100) { problems.push(`${where}: a radial gradient's centre is 0-100 % each way.`); return null }
                out = `${rep}radial-gradient(${r[1] ?? 'ellipse'} at ${x}% ${y}%, `
            } else if (/^(circle|ellipse)\b/.test(head.trim()) || /\bat\b/.test(head)) {
                problems.push(`${where}: a radial gradient is [circle | ellipse] [at <x>% <y>%] (sizes like closest-side aren't read).`); return null
            } else { stops = args; out = `${rep}radial-gradient(ellipse at 50% 50%, ` }
        }
        const [minS, maxS] = L.look.stops
        if (stops.length < minS || stops.length > maxS) { problems.push(`${where}: a gradient has ${minS}-${maxS} stops.`); return null }
        const parsed = []
        let unit = null
        for (const s of stops) {
            const sm = /^(.*?)(?:\s+(-?\d+(?:\.\d+)?)(%|px))?$/s.exec(s.trim())
            const c = colour(sm[1], where)
            if (c === null) return null
            if (sm[3]) {
                if (unit && unit !== sm[3]) { problems.push(`${where}: a gradient's stops are all in % or all in px.`); return null }
                unit = sm[3]
            }
            parsed.push({ c, at: sm[2] !== undefined ? Number(sm[2]) : null })
        }
        unit ??= '%'
        const max = unit === '%' ? 100 : L.look.stopPx[1]
        // Stops without a place spread evenly between their neighbours, as CSS does; places never go back
        if (parsed[0].at === null) parsed[0].at = 0
        if (parsed[parsed.length - 1].at === null) {
            if (unit === 'px') { problems.push(`${where}: a gradient in px gives its last stop's place.`); return null }
            parsed[parsed.length - 1].at = 100
        }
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
            if (p.at < 0 || p.at > max) { problems.push(unit === '%' ? `${where}: a stop's place is 0-100 %.` : `${where}: a stop's place is ${span(L.look.stopPx, ' px')}.`); return null }
            if (p.at < last) p.at = last
            last = p.at
        }
        return out + parsed.map(p => `${p.c} ${p.at}${unit}`).join(', ') + ')'
    }

    /** <x>% <y>% (or keywords) as [x, y] in %, or null. */
    function position(v) {
        const words = splitSpaces(v)
        const X = { left: 0, center: 50, right: 100 }, Y = { top: 0, center: 50, bottom: 100 }
        let x = null, y = null
        if (words.length === 1 && words[0] === 'center') return [50, 50]
        if (words.length !== 2) return null
        for (const [i, w] of words.entries()) {
            const p = /^(\d+(?:\.\d+)?)%$/.exec(w)
            if (p) { const n = Number(p[1]); if (!inRange(n, L.slot.position)) return null; if (i === 0) x = n; else y = n; continue }
            if (i === 0 && w in X && w !== 'center') x = X[w]
            else if (i === 1 && w in Y && w !== 'center') y = Y[w]
            else if (w === 'center') { if (i === 0) x = 50; else y = 50 }
            else if (i === 0 && w in Y) { y = Y[w] }   // "top left"
            else if (i === 1 && w in X) { x = X[w] }
            else return null
        }
        return x === null || y === null ? null : [round1(x), round1(y)]
    }

    // ── The walk (after every helper above is defined) ──
    root.each(node => {
        if (node.type === 'comment') return
        if (node.type === 'atrule') return atRule(node)
        if (node.type === 'rule') return rule(node)
        problems.push(`${at(node)}: a skin holds rules, @variant and @opaque only.`)
    })

    // ── Put each slot together ──
    for (const [name, w] of Object.entries(work)) {
        // The fit, and a tile (its size in px and background-repeat: repeat, together)
        const size = w.size, repeat = w.repeat
        if (size?.tile && repeat !== 'repeat') problems.push(`${w.sizeAt}: a size in px is a tile: add background-repeat: repeat.`)
        else if (repeat === 'repeat' && !size?.tile) problems.push(`${w.repeatAt}: a picture repeats as a tile: give its size, background-size: <w>px <h>px.`)
        else if (size?.tile) { w.own.fit = 'tile'; w.own.tile = size.tile }
        else if (size?.fit && size.fit !== 'contain') w.own.fit = size.fit

        const base = w.states.base?.look ?? {}
        for (const [state, s] of Object.entries(w.states)) {
            // The outline's offset, whatever the order it was written in
            if (s.offsetAt) {
                if (!s.look.outline) problems.push(`${s.offsetAt}: outline-offset without an outline in that state.`)
                else s.look.outline.offset = s.offset
            }
            // The border, from its sides: one width each (an unset side: 0), one style, one or four colours
            const set = SIDES.filter(x => s.sides[x])
            if (set.length) {
                const border = {}
                const widths = SIDES.map(x => s.sides[x]?.width)
                if (widths.some(x => x !== undefined)) border.width = widths.map(x => round1(x ?? 0))
                const styles = [...new Set(SIDES.map(x => s.sides[x]?.style).filter(Boolean))]
                const live = styles.filter(x => x !== 'none')
                if (live.length > 1) problems.push(`${s.borderAt}: "${name}" (${state}): a border has one style for its four sides (${live.join(', ')}).`)
                else if (live.length) border.style = live[0]
                else if (styles.length) border.style = 'none'
                const cols = SIDES.map(x => s.sides[x]?.color)
                const given = cols.filter(Boolean)
                if (given.length) {
                    if (new Set(given).size === 1) border.color = given[0]
                    else if (given.length === 4) border.color = cols
                    else problems.push(`${s.borderAt}: "${name}" (${state}): sides with different colours: give all four (border-color: <t> <r> <b> <l>).`)
                }
                if (Object.keys(border).length) s.look.border = border
            }
            if (s.corners) s.look.radius = s.corners.v ? { corners: s.corners.h, v: s.corners.v } : { corners: s.corners.h }
            // What a state clears: what the normal state has, written as GEM Shell reads it as cleared
            for (const [key, where] of s.clears) {
                if (base[key] === undefined) continue
                if (key === 'picture') s.look.picture = 'none'
                else if (key === 'layers' || key === 'shadows') s.look[key] = []
                else if (key === 'blur') s.look.blur = 0
                else if (key === 'fill') s.look.fill = 'none'
                else problems.push(`${where}: a state can't take away the normal state's ${key} yet: give it a value instead.`)
            }
        }
        const states = {}
        for (const [state, s] of Object.entries(w.states)) if (Object.keys(s.look).length) states[state] = s.look
        const slot = { ...w.own }
        if (Object.keys(states).length) slot.states = states
        // A slot of nothing but its own fields (a fit, no picture) is nothing
        if (slot.states || slot.bare) slots[name] = slot
    }
    if (problems.length) throw new SkinCssError(problems)

    const body = {}
    if (Object.keys(slots).length) body.slots = slots
    if (Object.keys(variants).length) body.variants = variants
    if (Object.keys(colours).length) body.colours = colours
    if (opaque?.length) body.opaque = opaque
    return body
}

// ── helpers ──
const clean = (v) => v.replace(/\s*!important\s*$/i, '').replace(/\s+/g, ' ').trim()
const isGradient = (v) => /^(repeating-)?(linear|radial)-gradient\(/.test(v.trim())
function hexOf(v) {
    const m = /^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(v.trim())
    if (!m) return null
    const h = m[1].toLowerCase()
    return '#' + (h.length <= 4 ? h.split('').map(c => c + c).join('') : h)
}
/** <v> as a percentage: "90%" -> 90, "0.9" -> 90; null when it isn't one. */
function percent(v) {
    const m = /^(\d*\.?\d+)(%)?$/.exec(v.trim())
    if (!m) return null
    return m[2] ? Number(m[1]) : Number(m[1]) * 100
}
/** <w> as a length in px ("4px", "0"), negative too; null when it isn't one. */
function lengthOf(w) {
    const m = /^(-?\d*\.?\d+)px$/.exec(w.trim()) ?? /^(-?0(?:\.0+)?)$/.exec(w.trim())
    return m ? Number(m[1]) : null
}
function angleOf(head) {
    const h = head.trim()
    const m = /^(\d+(?:\.\d+)?)deg$/.exec(h)
    if (m) { const n = Math.round(Number(m[1])); return n <= 360 ? n : null }
    const to = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 }[h.replace(/\s+/g, ' ')]
    return to ?? null
}
/** 1-4 values as CSS spreads them on four sides (or corners): [a], [a, b], [a, b, c], [a, b, c, d]. */
function expand(v) {
    if (v.length === 1) return [v[0], v[0], v[0], v[0]]
    if (v.length === 2) return [v[0], v[1], v[0], v[1]]
    if (v.length === 3) return [v[0], v[1], v[2], v[1]]
    return v.slice(0, 4)
}
const fourOf = (v) => { const w = splitSpaces(v); return w.length >= 1 && w.length <= 4 ? w : [] }
/** <s> split at its top-level commas. */
function splitTop(s) { return splitAt(s, ',') }
/** <s> split at its top-level spaces (a colour like mix(a 50%, b) stays whole). */
function splitSpaces(s) { return splitAt(s.trim(), ' ').filter(Boolean) }
function splitAt(s, sep) {
    const out = []
    let depth = 0, cur = ''
    for (const ch of s) {
        if (ch === '(') depth++
        if (ch === ')') depth--
        if (ch === sep && depth === 0) { out.push(cur.trim()); cur = ''; continue }
        cur += ch
    }
    if (cur.trim()) out.push(cur.trim())
    return out
}
const known = (x) => {
    const names = x instanceof Map ? [...x.keys()] : x instanceof Set ? [...x] : Object.keys(x ?? {})
    return names.length ? ` (it has ${names.join(', ')})` : ' (it declares none)'
}
