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
// px (one unit per gradient). CHANGED (2026-12-03, GEM Shell's libraries batch 1): (repeating-)radial-gradient([circle
// [<r>px] | ellipse [<a> <b>]] [at <x> <y>], ...) (a size; a centre in % or px), (repeating-)conic-gradient([from
// <angle>deg] [at <x> <y>], <stops in %>); a stop may have two places (#e8475a 0 2px: a hard edge) and one decimal;
// transparent in a stop. A layer in background-image may carry its own tile: <gradient> [<x> <y>] [/ <w> <h>]
// [repeat | no-repeat | repeat-x | repeat-y | space | round] (px or %; size also auto): radial-gradient(...) 0 0 / 46px 30px.
// Lengths are px at 100 % (GEM Shell scales them with Appearance). Pictures: png or jpg,
// read by the caller (picture()). Palette keys: bg surface1 surface2 surface3 sunken fg muted border accent onAccent
// danger success warning info cat1-cat6.
//
// NEW (2026-11-29, GEM Shell Session O, T3; claude/skin-abilities-text-design.md): TEXT, DECORATIONS, MORE STATES, FONTS.
//   <slot>:focus-visible | :checked | :selected     focus (keyboard), checked (:checked, aria-checked), selected
//                                       (aria-selected, aria-pressed, aria-current); [aria-selected="true"],
//                                       [aria-pressed="true"], [aria-current], [aria-checked="true"] read too
//   text, in a slot's or a decoration's rule (per state):
//       color, font-family (theme(font) | theme(font-mono) | var(--gex-font) | var(--gex-font-mono) | sans-serif |
//       system-ui | serif | monospace | ui-monospace | ui-rounded | a family a @font-face names: the first one written),
//       font-weight (100-900, normal, bold), font-style (italic, normal), letter-spacing (px, normal),
//       text-transform (uppercase lowercase capitalize none), font-variant-caps (small-caps normal),
//       font-variant-numeric (tabular-nums normal), text-decoration(-line) (underline, line-through, both, none: 2026-12-07),
//       -webkit-text-stroke (<px> <colour> | 0), text-shadow (none | <x> <y> [<blur>] <colour>, ...), caret-color,
//       -gem-text-size (<%>: on top of the widget's own size), -gem-condense (<%>: a horizontal squeeze)
//       font-size, font, line-height: the widget's (Appearance's text size reaches them)
//   <slot>[:state]::placeholder { color }  a field's placeholder
//   <slot>[:state]::before | ::after { ... }   a decoration: a box with a slot's look (picture, fill, layers, border,
//       corners, shadows, filter, opacity down to 0 %, scale, translate, text) and
//       content: "<text>" (40 characters) | "" | none (taken away in a state)
//       top, right, bottom, left, inset (px, %, auto); width, height (px, %); -gem-anchor (top-left top top-right left
//       center right bottom-left bottom bottom-right, with a size); -gem-offset: <x>px <y>px; rotate: <n>deg;
//       z-index: -1 (behind the slot's content) | 0 | 1 | auto; position: absolute (the only one)
//   opacity    a decoration, a layer slot or a decor slot (data-gem-skin-layer, -decor) down to 0 %; any other 30 % up
//   outline: none; filter: none (or without drop-shadow): in a state, take the normal state's outline / glow away
//   @font-face { font-family: "<name>"; src: url(<file>) [format(...)]; [font-weight: <n> [<n>];] [font-style: italic;]
//   (2026-12-07: several for one family, its faces, told apart by font-style or font-weight)
//                [-gem-license: "<name>"; -gem-license-url: "<https://…>"; -gem-copyright: "<text>";] }
//       a font the skin carries (4 at most): the caller reads the file (font()) and says what the font declares of
//       itself; -gem-license... over that. A font with no licence name stops the build.
//   gem-<kind> { ... }   GEM Shell's controls (data-gem-control="<kind>"), as any slot
//
// NEW (2026-11-30, GEM Shell Session O, G3; claude/skin-abilities-states-design.md): THE WIDGET'S OWN STATES, HIDDEN,
// SIZES AND PLACES.
//   <slot>:<state>       one of the widget's own states (data-gem-skin-states on the slot or on an element around it:
//                        :ringing, :today, :compact), as any state; drawn after :checked, before :hover
//   display: none | revert   in Normal, :selected, :checked or a widget state: the slot hidden, or shown again (the
//                        widget's own display); a slot a user doesn't act on only (not a control, nor one edited as one,
//                        nor interactive: a button, a link, a field, a role, a tabindex, a click handler)
//   @size s|m|l { ... }  @context sidebar|toolbar|window { ... }    the changes for a size (the widget's data-gem-size,
//                        else the place's) or a place: slot rules (each over the skin's own, state by state, field by
//                        field), :root colours and @variant; nothing else nests (no @font-face, @opaque, other @size).
//                        NEW (2026-12-01): `x::after { content: none }` there takes the skin's decoration away
//
// NEW (2026-11-30, GEM Shell Session O, F3; claude/skin-abilities-motion-design.md): MOTION.
//   @keyframes <name> { from | to | <n>% [, ...] { ... } }   up to 8 frames, 16 keyframes a skin; a frame holds what
//                        animates: opacity, filter, translate, rotate, scale, background-color, background-position,
//                        border-color, box-shadow, color, text-shadow, letter-spacing (ranges: a free slot's, GEM Shell
//                        holds a slot a user acts on to its states' ranges)
//   animation: <name> <duration> [<easing>] [<delay>] [<count> | infinite] [normal | reverse | alternate |
//              alternate-reverse] [none | forwards | backwards | both], ...    (2 a rule; a slot's or a decoration's,
//              in any state; easings: ease, ease-in, ease-out, ease-in-out, linear, steps(<n>[, start | end | jump-none
//              | jump-both]), cubic-bezier(<x1>, <y1>, <x2>, <y2>))
//   rotate: <n>deg | x <n>deg | y <n>deg     a turn (the individual property: the widget's own transform kept)
//   the slot's own: transform-origin (<x> <y>: % or keywords), perspective: <n>px, transform-style: preserve-3d,
//                   backface-visibility: hidden
//   transition: [<property>] <ms> [<easing>] [<delay>], ...   one for all, or one per property (6 at most)
//   <slot>:changed { animation }   a moment: the value the slot shows changed (its text, or its data-gem-value): plays
//                        once, never infinite; animation only on the slot, decorations in full
//   <slot>:changed::before { content: was; -gem-clip: top | bottom | left | right; ... }   the value before, and the
//                        half of the decoration kept (a flap's halves)
//   translate / scale on a decoration, a layer or a decor slot: motion's wider ranges
//   NEW (2026-12-02; GEM Shell's claude/favorites-motion-design.md): two more moments, as :changed (animation only on
//   the slot, decorations in full, never infinite), seen by GEM Shell through the element's identity (the nearest
//   data-gem-key at or above it):
//   <slot>:arrived { animation }   an element with a key this copy hasn't shown before appeared (never on the first draw)
//   <slot>:leaving { animation }   its key went: a copy of it, where it stood, plays this, then goes (1 s at most)
//   NEW (2026-12-02; GEM Shell's claude/widget-values-design.md): VALUES THE WIDGET EXPOSES (@values in a <style skin>
//   block: yes / no values, which are states too, and numbers in a range): a slot's opacity, scale, rotate (in the
//   plane), translate (each of x and y) and an animation's duration and delay may be from(<value>, <a>, <b>): <a>
//   at the value's low end, <b> at its high end, both within the property's range (not in a keyframe; CHANGED
//   2026-12-03: a decoration's too, its turn in the plane, opacity, scale and move). -gem-play: paused | running in any state: the slot's animations stop where they are, or go on.
//   -gem-glide: <ms> [<easing>] | none   the slot's own: its elements slide to their new place when others come, go or
//                        are reordered (none: they jump, a skin turning off the one under it)
//
// NEW (2026-12-01, P3; claude/shell-changes-2026-12-01-proof-skins-p3.md): LENGTHS THAT FOLLOW THE TEXT.
//   em                   a decoration's insets, width, height and -gem-offset may be in em (the text's size where it's
//                        drawn: the slot's, times the decoration's -gem-text-size): it grows and shrinks with the text
//   min-width: <n>px | <n>em   a slot's least width (a cell as wide whatever its character: a digit "1" or "0"), in the
//                        normal state, :selected, :checked or a widget state; it counts where the slot is a box (a
//                        block, an inline-block, a flex or grid item: the widget's CSS says which)
//   text-align: left | center | right    a slot's or a decoration's text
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
// CHANGED (T3): focus, checked, selected (and the ARIA attributes they follow)
const STATES = {
    '': 'base', ':hover': 'hover', ':active': 'active', ':disabled': 'disabled', '[aria-disabled="true"]': 'disabled',
    ':focus-visible': 'focus', ':checked': 'checked', '[aria-checked="true"]': 'checked',
    ':selected': 'selected', '[aria-selected="true"]': 'selected', '[aria-pressed="true"]': 'selected', '[aria-current]': 'selected',
    ':changed': 'changed',   // NEW (F3)
    ':arrived': 'arrived', ':leaving': 'leaving',   // NEW (2026-12-02): moments too
}
const ANCHORS = ['top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right']
const CASES = { uppercase: 'upper', lowercase: 'lower', capitalize: 'capitalize', none: 'none' }
/** font-family's first name -> a text's font. */
const GENERIC_FONTS = {
    'theme(font)': 'theme', 'theme(font-mono)': 'theme-mono', 'var(--gex-font)': 'theme', 'var(--gex-font-mono)': 'theme-mono',
    'sans-serif': 'sans', 'system-ui': 'sans', serif: 'serif', 'ui-serif': 'serif', monospace: 'mono', 'ui-monospace': 'mono',
    'ui-rounded': 'rounded',
}
const SIDES = ['top', 'right', 'bottom', 'left']
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left']
const BORDER_STYLES = ['solid', 'dashed', 'dotted', 'double', 'none']
const EASINGS = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear']
/** NEW (T3): a text's properties (in a slot's or a decoration's rule), and a decoration's own. */
const TEXT_PROPS = new Set(['color', 'caret-color', 'font-family', 'font-weight', 'font-style', 'letter-spacing', 'text-transform',
    'font-variant-caps', 'font-variant-numeric', 'text-decoration', 'text-decoration-line', '-webkit-text-stroke', 'text-shadow',
    '-gem-text-size', '-gem-condense', 'text-align'])   // CHANGED (P3): text-align
const DECO_PROPS = new Set(['top', 'right', 'bottom', 'left', 'inset', 'width', 'height', '-gem-anchor', '-gem-offset', 'rotate',
    'z-index', 'position', 'content', '-gem-clip'])   // CHANGED (F3): -gem-clip
/** NEW (F3): what a keyframe may set; the properties a transition may name (GEM Shell's TransitionProps). */
const FRAME_PROPS = new Set(['opacity', 'filter', 'translate', 'rotate', 'scale', 'background-color', 'background-position', 'border-color',
    'box-shadow', 'color', 'text-shadow', 'letter-spacing'])
const TRANSITION_PROPS = ['all', 'background-color', 'background-position', 'border-color', 'border-width', 'border-radius', 'box-shadow', 'filter',
    'opacity', 'scale', 'translate', 'rotate', 'outline-color', 'color', 'text-shadow', 'letter-spacing']
/** NEW (F3): an easing as GEM Shell keeps them; null otherwise. */
function easingOf(w) {
    if (['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'].includes(w)) return w
    const st = /^steps\(\s*(\d{1,2})\s*(?:,\s*(start|end|jump-none|jump-both)\s*)?\)$/.exec(w)
    if (st) return st[2] ? `steps(${Number(st[1])}, ${st[2]})` : `steps(${Number(st[1])})`
    const bz = /^cubic-bezier\(([^)]*)\)$/.exec(w)
    if (!bz) return null
    const n = bz[1].split(',').map(x => Number(x.trim()))
    return n.length === 4 && n.every(Number.isFinite) && n[0] >= 0 && n[0] <= 1 && n[2] >= 0 && n[2] <= 1 && n[1] >= -2 && n[1] <= 3 && n[3] >= -2 && n[3] <= 3
        ? `cubic-bezier(${n.join(', ')})` : null
}
/** NEW (F3): a duration or delay in ms ("180ms", "0.2s"); null otherwise. */
function msOf(w) {
    const t = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(w)
    return t ? Number(t[1]) * (t[2] === 's' ? 1000 : 1) : null
}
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
/** CHANGED (T3): <font>(url, where) -> { ref: 'asset:<file>', family?, license: { name?, copyright?, url?, text? } } (the
 * caller reads the file and what the font declares; throws an Error with the reason). */
export function compileSkinCss(css, options) {
    const { file = 'skin.css', limits } = options
    if (!limits?.look || !limits?.slot || !limits?.state || !limits?.text || !limits?.deco || !limits?.fonts || limits?.state?.custom === undefined || !limits?.motion
        || !limits?.deco?.insetEm || !limits?.slot?.minWidthEm)   // CHANGED (F3): motion; (P3) em
        throw new SkinCssError([`${file}: the skin limits weren't given, or are older than this compiler (tools/skin-limits.json: copy GEM Shell's).`])
    let root
    try { root = postcss.parse(css, { from: file }) }
    catch (e) { throw new SkinCssError([`${file}:${e.line !== undefined ? e.line + (options.lineOffset ?? 0) : '?'}: ${e.reason ?? e.message}`]) }
    return compileParsed(root, options, null)
}

/** NEW (G3): the overlays' keys (@size s -> "size:s"), as GEM Shell's (Backend SkinLibrary WhenKeys). */
const WHEN = { size: ['s', 'm', 'l'], context: ['sidebar', 'toolbar', 'window'] }
/** NEW (G3): the built-in states' names (a widget's own never takes one). */
const BUILT_IN_STATES = ['base', 'hover', 'active', 'disabled', 'focus', 'selected', 'checked', 'changed', 'arrived', 'leaving']   // CHANGED (F3): changed; (2026-12-02) arrived, leaving
/** NEW (2026-12-02): the moments (a state played once: animation only on the slot, decorations in full). */
const MOMENTS = ['changed', 'arrived', 'leaving']
/** NEW (2026-12-02): from(<value>, <a>, <b>) */
const FROM = /^from\(\s*([a-z][a-z0-9-]*)\s*,\s*([^,]+?)\s*,\s*([^,]+?)\s*\)$/
/** NEW (G3): where `display` (hidden) counts. */
const HIDES_IN = new Set(['base', 'selected', 'checked'])

/**
 * CHANGED (G3): the compiler's body, on a parsed <root>: the skin's, or (<overlay>: { fonts }, the skin's fonts) an
 * @size / @context block's, compiled the same way into that overlay's slots, variants and colours.
 */
function compileParsed(root, { file = 'skin.css', manifest, customize, picture, font, limits, lineOffset = 0, keyframesElsewhere = null, fontsElsewhere = [] }, overlay) {   // CHANGED (F5): keyframesElsewhere, the names the widget's other <style skin> blocks declare   // CHANGED (R2): lineOffset, a <style skin> block's first line - 1
    const L = limits
    const problems = []
    const at = (node) => `${file}:${node.source?.start?.line !== undefined ? node.source.start.line + lineOffset : '?'}`   // CHANGED (R2): a block's line in its component
    const inRange = (n, r) => Number.isFinite(n) && n >= r[0] && n <= r[1]
    const span = (r, unit = '') => (r[0] < 0 ? `${r[0]} to ${r[1]}${unit}` : `${r[0]}-${r[1]}${unit}`)
    const slots = {}, variants = {}, colours = {}
    let opaque = null
    // CHANGED (2026-12-07): <options.fontsElsewhere>, the fonts the blocks before this one carry (a skin built over the
    // default names the default's fonts: kept once, by id, when the blocks are put together)
    const fonts = overlay ? overlay.fonts : [...fontsElsewhere]   // NEW (T3): the skin's fonts; (G3) an overlay names the skin's
    const whenBlocks = []   // NEW (G3): the @size / @context blocks, compiled after the skin
    // NEW (F3): the keyframes (an overlay's animations name the skin's), each frame compiled as a slot "@kf/<name>/<i>";
    // the animations' names, checked once everything is read
    const keyframes = overlay ? overlay.keyframes ?? {} : {}
    const kfWork = []
    const animRefs = []
    /** Per slot: the slot's own fields, and per state its look being built (with what it clears, and the raw tile parts). */
    const work = {}
    const workOf = (name) => (work[name] ??= { own: {}, states: {}, size: null, repeat: null, sizeAt: null, repeatAt: null })
    const lookOf = (name, state) => (workOf(name).states[state] ??= { look: {}, clears: new Map(), sides: {}, corners: null, offsetAt: null })

    function atRule(node) {
        if (node.name === 'font-face' && !overlay) return   // NEW (T3): read first (fontFace)
        // NEW (F3): keyframes
        if (node.name === 'keyframes') {
            if (overlay) { problems.push(`${at(node)}: @keyframes are the skin's: write them outside @size / @context (a size's animation names them).`); return }
            return keyframesRule(node)
        }
        // NEW (2026-11-30, R2): a widget's declarations (tools/skin-blocks.mjs reads them): its colours, its variants
        // CHANGED (2026-12-01): @slot too (a widget's declarations: tools/skin-blocks.mjs reads them, not the skin)
        // FIX (2026-12-04): @family too (batch 2 read it in skin-blocks.mjs but left it here: a block naming its family stopped
        // the default skin's build); NEW (2026-12-04) @look (skin-blocks.mjs: a library's look worn)
        if (!overlay && (node.name === 'colours' || node.name === 'slot' || node.name === 'values' || node.name === 'family' || node.name === 'look' || (node.name === 'variant' && node.params.includes(':')))) return
        const parts = node.params.trim().split(/\s+/).filter(Boolean)
        // NEW (G3): a size's or a place's changes
        if (node.name === 'size' || node.name === 'context') {
            if (overlay) { problems.push(`${at(node)}: @${node.name} nests in nothing (one size or place at a time).`); return }
            if (parts.length !== 1 || !WHEN[node.name].includes(parts[0])) { problems.push(`${at(node)}: @${node.name} ${WHEN[node.name].join(' | ')} { ... }.`); return }
            if (!node.nodes) { problems.push(`${at(node)}: @${node.name} ${parts[0]} takes a block of rules.`); return }
            const key = `${node.name}:${parts[0]}`
            if (whenBlocks.some(b => b.key === key)) { problems.push(`${at(node)}: @${node.name} ${parts[0]} is written twice: one block each.`); return }
            whenBlocks.push({ key, node })
            return
        }
        if (overlay && node.name !== 'variant') { problems.push(`${at(node)}: @${node.name} isn't a size's or a place's: rules, :root and @variant only.`); return }
        if (node.name !== 'variant' && node.name !== 'opaque') { problems.push(`${at(node)}: @${node.name}: a skin knows @variant, @opaque, @font-face, @keyframes, @size and @context only.`); return }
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
            // CHANGED (T3): a state (a pseudo-class or an ARIA attribute), and a decoration or a field's placeholder
            // CHANGED (G3): a widget's own state (:ringing)
            // CHANGED (2026-12-01; GEM Shell's claude/skin-api-pain-points-design.md 1): a sub-slot, <slot>.<name>
            // CHANGED (2026-12-01; design 4b): two states together, <slot>:<a>:<b> (an authored overlap: one is the widget's own)
            const m = /^([a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)?)(:[a-z][a-z0-9-]*|\[[a-z-]+(?:="[a-z]+")?\])?(:[a-z][a-z0-9-]*)?(?:::(before|after|placeholder))?$/.exec(sel)
            if (!m) { problems.push(`${at(node)}: "${sel}": a selector is a slot's name, with a state (:hover, :active, :disabled, :focus-visible, :checked, :selected, or one of the widget's own) and ::before, ::after or ::placeholder, or :root.`); continue }
            const [, name, pseudo = '', pseudo2 = '', part = null] = m
            const decl = manifest?.slots?.[name]
            if (!decl) { problems.push(`${at(node)}: the widget has no slot "${name}"${known(manifest?.slots)}.`); continue }
            const own = (decl.states ?? []).map(s => s.name)
            const stateOf = (p) => STATES[p] ?? (p.startsWith(':') && own.includes(p.slice(1)) ? p.slice(1) : undefined)
            let state = stateOf(pseudo)
            // NEW (2026-12-01): a pair, stored as "<a>+<b>" (the widget's own first), drawn after every single state
            if (pseudo2) {
                const b = stateOf(pseudo2)
                const ownOf = (s) => s !== undefined && own.includes(s)
                if (!state || !b) { problems.push(`${at(node)}: "${sel}": both states of a pair are known states of "${name}".`); continue }
                if (state === b || state === 'base' || b === 'base' || MOMENTS.includes(state) || MOMENTS.includes(b)) { problems.push(`${at(node)}: "${sel}": a pair is two different states (not the normal one, not a moment: :changed, :arrived, :leaving).`); continue }   // CHANGED (2026-12-02): the moments
                if (!ownOf(state) && !ownOf(b)) { problems.push(`${at(node)}: "${sel}": a pair has one of the widget's own states at least (two built-in ones blend: hover over a press is drawn by their order).`); continue }
                state = ownOf(state) ? `${state}+${b}` : `${b}+${state}`
            }
            if (!state) {
                problems.push(pseudo === ':focus'
                    ? `${at(node)}: ":focus": a skin follows :focus-visible (the keyboard's focus; a click shows no ring).`
                    : `${at(node)}: "${pseudo}": a slot's states are :hover, :active, :disabled, :focus-visible, :checked and :selected${own.length ? `, and the widget's own here: ${own.map(x => `:${x}`).join(', ')}` : ' (the widget declares none of its own on it: data-gem-skin-states)'}.`)
                continue
            }
            // NEW (G3): hidden only where a user doesn't act (theme/widgetSkins.ts isHideable)
            const hideable = !decl.control && !decl.as && (!decl.interactive || !!decl.layer)
            targets.push({ name, kind: decl.kind, state, part, decor: !!(decl.decor || decl.layer), hideable })
        }
        for (const child of node.nodes ?? []) {
            if (child.type === 'comment') continue
            if (child.type !== 'decl') { problems.push(`${at(child)}: nothing nests in a skin's rule.`); continue }
            for (const t of targets) {
                if (t === null) rootDecl(child)
                else if (t.part === 'placeholder') placeholderDecl(child, t.name, t.state)
                else if (t.part) slotDecl(child, `${t.name}::${t.part}`, 'image', t.state, { deco: true, decor: true })
                else slotDecl(child, t.name, t.kind, t.state, { decor: t.decor, hideable: t.hideable })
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

    /**
     * NEW (2026-12-02; claude/widget-values-design.md): <value> as from(<name>, <a>, <b>): { from, at: [a, b] }; undefined
     * when it isn't one; null with a problem said (an unknown value, an end out of range, in a keyframe or a decoration).
     */
    function fromOf(value, name, where, ctx, parse, ok, rangeWords) {
        if (!value.startsWith('from(')) return undefined
        const m = FROM.exec(value)
        if (!m) { problems.push(`${where}: from(<value>, <a>, <b>): a value's name, then what it gives at its low end and at its high end.`); return null }
        if (name.startsWith('@kf/')) { problems.push(`${where}: a keyframe's values are fixed (from() goes in a state's rule).`); return null }
        // CHANGED (2026-12-03; GEM Shell's claude/cassette-deck-design.md 3): a decoration's too (its turn, opacity, scale, move)
        const v = manifest?.values?.[m[1]]
        if (!v) { problems.push(`${where}: the widget exposes no value "${m[1]}"${known(manifest?.values)} (@values in a <style skin> block).`); return null }
        const a = parse(m[2]), b = parse(m[3])
        if (a === null || b === null || a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b) || !ok(a) || !ok(b)) { problems.push(`${where}: ${rangeWords}: both ends of from() too.`); return null }
        return { from: m[1], at: [a, b] }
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

    /** CHANGED (T3): <ctx>: { deco: a decoration (name is "<slot>::before"), decor: its opacity may go to 0 % }. */
    function slotDecl(d, name, kind, state, ctx = {}) {
        const where = at(d)
        const value = clean(d.value)
        const prop = d.prop.toLowerCase()
        // NEW (F3): the changed state is a moment: the slot plays an animation (its frames carry the look); decorations in full
        if (MOMENTS.includes(state) && !ctx.deco && prop !== 'animation') {   // CHANGED (2026-12-02): every moment
            problems.push(`${where}: in :${state} a slot plays an animation only (its frames carry the look; ::before / ::after may be drawn in full).`); return
        }
        // NEW (T3): a text's properties (a slot's or a decoration's), then a decoration's own
        if (TEXT_PROPS.has(prop)) return textDecl(prop, value, name, state, where)
        if (ctx.deco && DECO_PROPS.has(prop)) return decoDecl(prop, value, name, state, where)
        if (!ctx.deco && DECO_PROPS.has(prop) && prop !== 'rotate') { problems.push(`${where}: ${d.prop} is a decoration's (::before, ::after): a slot's place is the widget's.`); return }
        if (ctx.deco && ['background-size', 'background-repeat', 'background-position', 'transition', '-gem-glide', '-gem-fill-opacity', '-gem-bare', 'border-image',
            'transform-origin', 'perspective', 'transform-style', 'backface-visibility'].includes(prop)) {   // CHANGED (F3): and the 3D fields
            problems.push(`${where}: ${d.prop} is the slot's own: a decoration's picture is fitted inside it, and it eases with the slot.`); return
        }
        const sideM = /^border-(top|right|bottom|left)$/.exec(prop)
        const cornerM = /^border-(top-left|top-right|bottom-right|bottom-left)-radius$/.exec(prop)
        if (sideM) return borderShorthand(value, name, state, where, [sideM[1]])
        if (cornerM) return cornerLonghand(value, name, state, where, CORNERS.indexOf(cornerM[1]))
        switch (prop) {
            // NEW (G3): hidden (display: none) or shown again (display: revert)
            case 'display': {
                if (ctx.deco) { problems.push(`${where}: a decoration goes with content: none (taken away), not display.`); return }
                if (value !== 'none' && value !== 'revert') { problems.push(`${where}: display is none (hidden) or revert (shown again): the rest is the widget's.`); return }
                if (!ctx.hideable) { problems.push(`${where}: "${name}" is something a user acts on (a control, a button, a field): a skin can't hide it.`); return }
                if (!HIDES_IN.has(state) && BUILT_IN_STATES.includes(state)) { problems.push(`${where}: hidden counts in the normal state, :selected, :checked and the widget's own states (a slot hidden on hover can't be hovered).`); return }
                put(name, state, 'hidden', value === 'none')
                return
            }
            // NEW (2026-12-01, P3): the slot's least width (a cell as wide whatever its character)
            case 'min-width': {
                if (ctx.deco) { problems.push(`${where}: a decoration's size is width and height.`); return }
                if (!HIDES_IN.has(state) && BUILT_IN_STATES.includes(state)) { problems.push(`${where}: min-width counts in the normal state, :selected, :checked and the widget's own states (a slot that grows on hover moves what's beside it).`); return }
                const px = lengthOf(value)
                if (px !== null) { if (inRange(px, L.slot.minWidth)) put(name, state, 'minWidth', round1(px)); else problems.push(`${where}: min-width in px is ${span(L.slot.minWidth, ' px')}.`); return }
                const em = emOf(value)
                if (em !== null && inRange(em, L.slot.minWidthEm)) { put(name, state, 'minWidth', `${em}em`); return }
                problems.push(`${where}: min-width is px (${span(L.slot.minWidth)}) or em (${span(L.slot.minWidthEm)}).`)
                return
            }
            case 'background-image': return backgroundImage(value, name, kind, state, where)
            // NEW (2026-12-01; design 4a): a tint, a colour laid over the fill (and its pictures and layers) without
            // replacing it: it stacks with the other states' (a hover written as a tint shows over every mode)
            case '-gem-tint': {
                const c = colour(value, where)
                if (c === null) return
                put(name, state, 'tint', c)
                return
            }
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
            // NEW (2026-12-02): the slot's glide (its elements slide to a new place)
            // NEW (2026-12-02): the slot's animations stopped where they are, or going on, in this state
            case '-gem-play': {
                if (value !== 'paused' && value !== 'running') { problems.push(`${where}: -gem-play is paused or running.`); return }
                if (name.startsWith('@kf/')) { problems.push(`${where}: -gem-play is a state's, not a keyframe's.`); return }
                put(name, state, 'play', value); return
            }
            case '-gem-glide': {
                if (!ownOnly(d, state, '-gem-glide')) return
                if (value === 'none') { workOf(name).own.glide = 'none'; return }
                let ms = null, easing = 'ease'
                for (const w of splitSpaces(value)) {
                    const t = msOf(w)
                    if (t !== null && ms === null) { ms = t; continue }
                    const e = easingOf(w)
                    if (e && !e.startsWith('steps(')) { easing = e; continue }
                    problems.push(`${where}: -gem-glide is <ms> [<easing>] or none ("${w}" isn't read).`); return
                }
                if (ms === null || !inRange(ms, L.slot.transitionMs) || ms <= 0) { problems.push(`${where}: a glide lasts ${span(L.slot.transitionMs, ' ms')} (or none).`); return }
                workOf(name).own.glide = { ms: Math.round(ms), easing }
                return
            }
            // NEW (F3): motion
            case 'animation': return animationDecl(value, name, state, where)
            case 'rotate': {
                // NEW (2026-12-02): from a value (a turn in the plane)
                const f = fromOf(value, name, where, ctx, (w) => { const t = turnOf(w); return typeof t === 'number' ? t : null }, () => true, `rotate is <n>deg (in the plane), ${span(L.motion.rotate, '°')}`)
                if (f === null) return
                if (f) { put(name, state, 'rotate', { from: f.from, at: f.at }); return }
                const t = turnOf(value)   // FIX (2026-12-01): checked against null (a turn of 0deg is one: it was refused)
                if (t === null) { problems.push(`${where}: rotate is <n>deg, x <n>deg or y <n>deg, ${span(L.motion.rotate, '°')}.`); return }
                put(name, state, 'rotate', t); return
            }
            case 'transform-origin': {
                if (!ownOnly(d, state, 'transform-origin')) return
                const o = originOf(value)
                if (!o) { problems.push(`${where}: transform-origin is <x> <y> (% ${span(L.deco.insetPercent)}, or left / center / right and top / center / bottom).`); return }
                if (o[0] === 50 && o[1] === 50) delete workOf(name).own.origin
                else workOf(name).own.origin = o
                return
            }
            case 'perspective': {
                if (!ownOnly(d, state, 'perspective')) return
                if (value === 'none') { delete workOf(name).own.perspective; return }
                const n = lengthOf(value)
                if (!inRange(n, L.motion.perspective)) { problems.push(`${where}: perspective is ${span(L.motion.perspective, ' px')} (or none).`); return }
                workOf(name).own.perspective = round1(n); return
            }
            case 'transform-style':
                if (!ownOnly(d, state, 'transform-style')) return
                if (value === 'preserve-3d') workOf(name).own.preserve3d = true
                else if (value === 'flat') delete workOf(name).own.preserve3d
                else problems.push(`${where}: transform-style is preserve-3d or flat.`)
                return
            case 'backface-visibility':
                if (!ownOnly(d, state, 'backface-visibility')) return
                if (value === 'hidden') workOf(name).own.backface = 'hidden'
                else if (value === 'visible') delete workOf(name).own.backface
                else problems.push(`${where}: backface-visibility is hidden or visible.`)
                return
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
            // NEW (2026-12-07): one side's width or colour (border-bottom-width: 3px), as border-width / border-color for that side
            case 'border-top-width': case 'border-right-width': case 'border-bottom-width': case 'border-left-width': {
                const w = lengthOf(value)
                if (w === null || !inRange(w, L.state.border)) { problems.push(`${where}: ${d.prop} is ${span(L.state.border, ' px')}.`); return }
                sideOf(name, state, d.prop.split('-')[1], where).width = w
                return
            }
            case 'border-top-style': case 'border-right-style': case 'border-bottom-style': case 'border-left-style': {
                if (!BORDER_STYLES.includes(value)) { problems.push(`${where}: ${d.prop} is ${BORDER_STYLES.join(', ')}.`); return }
                sideOf(name, state, d.prop.split('-')[1], where).style = value
                return
            }
            case 'border-top-color': case 'border-right-color': case 'border-bottom-color': case 'border-left-color': {
                const c = colour(value, where)
                if (c !== null) sideOf(name, state, d.prop.split('-')[1], where).color = c
                return
            }
            case 'border-style': {
                const ss = fourOf(value)
                if (!ss.length || ss.some(s => !BORDER_STYLES.includes(s))) { problems.push(`${where}: border-style is ${BORDER_STYLES.join(', ')}.`); return }
                // CHANGED (2026-12-07; claude/skin-gaps-batch-design.md 2): one style, or 2-4 as CSS spreads them
                const four = expand(ss)
                SIDES.forEach((s, i) => sideOf(name, state, s, where).style = four[i])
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
                // CHANGED (2026-12-07; claude/skin-gaps-batch-design.md 4): solid, double, dashed or dotted
                const wi = words.findIndex(w => lengthOf(w) !== null), si = words.findIndex(w => ['solid', 'double', 'dashed', 'dotted'].includes(w))
                const rest = words.filter((_, i) => i !== wi && i !== si)
                const w = wi >= 0 ? lengthOf(words[wi]) : null
                if (w === null || si < 0 || rest.length !== 1) { problems.push(`${where}: outline is <${span(L.state.outline)}>px solid | double | dashed | dotted <colour>.`); return }
                if (!inRange(w, L.state.outline)) { problems.push(`${where}: an outline is ${span(L.state.outline, ' px')} wide.`); return }
                const c = colour(rest[0], where)
                if (c) put(name, state, 'outline', { color: c, width: round1(w), offset: lookOf(name, state).look.outline?.offset ?? 0, ...(words[si] !== 'solid' ? { style: words[si] } : {}) })
                return
            }
            case 'outline-offset': {
                const n = lengthOf(value)
                if (!inRange(n, L.state.outlineOffset)) { problems.push(`${where}: outline-offset is ${span(L.state.outlineOffset, ' px')}.`); return }
                const s = lookOf(name, state)
                s.outlineOffset = round1(n); s.offsetAt = where   // FIX (2026-12-07): its own field (s.offset is a decoration's place)
                return
            }
            case 'opacity': {
                // CHANGED (T3): a decoration, a layer or a decor slot may fade to 0 %
                const range = ctx.decor ? L.state.decorOpacity : L.state.opacity
                // NEW (2026-12-02): from a value
                const f = fromOf(value, name, where, ctx, percent, (n) => inRange(n, range), `opacity is ${span(range, ' %')}`)
                if (f === null) return
                if (f) { put(name, state, 'opacity', { from: f.from, at: f.at.map(Math.round) }); return }
                const n = percent(value)
                if (!inRange(n, range)) { problems.push(`${where}: opacity is ${span(range, ' %')}${ctx.decor ? '' : ' (a part stays visible; a decoration or a slot marked data-gem-skin-decor may go lower)'}.`); return }
                put(name, state, 'opacity', Math.round(n))
                return
            }
            case 'scale': {
                const R = ctx.decor ? L.motion.scaleFree : L.state.scale   // CHANGED (F3): a decoration's, a layer's, a decor slot's: motion's range
                const f = fromOf(value, name, where, ctx, percent, (n) => inRange(n, R), `scale is ${span(R, ' %')}`)   // NEW (2026-12-02)
                if (f === null) return
                if (f) { put(name, state, 'scale', { from: f.from, at: f.at.map(round1) }); return }
                const n = value === 'none' ? 100 : percent(value)
                if (!inRange(n, R)) { problems.push(`${where}: scale is ${span(R, ' %')} (${R[0] / 100}-${R[1] / 100})${ctx.decor ? '' : ' (a decoration, a layer or a decor slot may go further)'}.`); return }
                put(name, state, 'scale', round1(n))
                return
            }
            case 'translate': {
                if (value === 'none') { put(name, state, 'translate', [0, 0]); return }
                const R = ctx.decor ? L.motion.translateFree : L.state.translate   // CHANGED (F3): as scale
                // NEW (2026-12-02): x and y each a length or from(<value>, <a>, <b>)
                const words = splitSpaces(value)
                if (words.some(w => w.startsWith('from('))) {
                    if (!(words.length === 1 || words.length === 2)) { problems.push(`${where}: translate is <x> [<y>], each a length or from(<value>, <a>, <b>).`); return }
                    const parts = words.map(w => w.startsWith('from(')
                        ? fromOf(w, name, where, ctx, lengthOf, (n) => inRange(n, R), `translate is ${span(R, ' px')} each`)
                        : (inRange(lengthOf(w), R) ? round1(lengthOf(w)) : null))
                    if (parts.some(p => p === null || p === undefined)) { problems.push(`${where}: translate is ${span(R, ' px')} each (a length or from(<value>, <a>, <b>)).`); return }
                    const one = (p) => typeof p === 'number' ? p : { from: p.from, at: p.at.map(round1) }
                    put(name, state, 'translate', [one(parts[0]), parts[1] === undefined ? 0 : one(parts[1])])
                    return
                }
                const ws = words.map(lengthOf)
                if (!(ws.length === 1 || ws.length === 2) || ws.some(n => !inRange(n, R))) { problems.push(`${where}: translate is <x>px [<y>px], ${span(R, ' px')} each${ctx.decor ? '' : ' (a decoration, a layer or a decor slot may go further)'}.`); return }
                put(name, state, 'translate', [round1(ws[0]), round1(ws[1] ?? 0)])
                return
            }
            case 'background':
                problems.push(`${where}: write background-image, background-color and background-size apart (the shorthand isn't read).`)
                return
            case 'transform':
                problems.push(`${where}: a skin moves, scales and turns with translate, scale and rotate (x / y for 3D) (transform is the widget's own: a hand's turn).`)   // CHANGED (F3)
                return
            case 'font-size': case 'font': case 'line-height':
                problems.push(`${where}: ${d.prop} is the widget's (Appearance's text size reaches it); -gem-text-size scales it on top.`)
                return
            default:
                problems.push(`${where}: a skin can't set ${d.prop} yet.`)
        }
    }

    // ── NEW (T3): a text ──
    function putText(name, state, key, value) {
        const s = lookOf(name, state)
        s.look.text = { ...(s.look.text ?? {}), [key]: value }
    }
    function dropText(name, state, key) {
        const s = lookOf(name, state)
        if (!s.look.text) return
        delete s.look.text[key]
        if (!Object.keys(s.look.text).length) delete s.look.text
    }
    function textDecl(prop, value, name, state, where) {
        const T = L.text
        switch (prop) {
            case 'color': { const c = colour(value, where); if (c) putText(name, state, 'color', c); return }
            case 'caret-color': { const c = colour(value, where); if (c) putText(name, state, 'caret', c); return }
            case 'font-family': {
                const first = splitTop(value)[0]?.trim() ?? ''
                const bare = first.replace(/^(["'])(.*)\1$/, '$2').trim()
                const generic = GENERIC_FONTS[first.replace(/\s+/g, '')] ?? GENERIC_FONTS[bare.toLowerCase()]
                if (generic) { putText(name, state, 'font', generic); return }
                const f = fonts.find(x => x.family.toLowerCase() === bare.toLowerCase())
                if (f) { putText(name, state, 'font', `skin:${f.id}`); return }
                problems.push(`${where}: font-family "${bare}": the theme's (theme(font), theme(font-mono)), a generic (sans-serif, serif, monospace, ui-rounded), or a family this skin's @font-face names${fonts.length ? ` (${fonts.map(x => x.family).join(', ')})` : ' (it names none)'}.`)
                return
            }
            case 'font-weight': {
                const n = value === 'normal' ? 400 : value === 'bold' ? 700 : /^\d+$/.test(value) ? Number(value) : NaN
                if (!inRange(n, T.weight)) { problems.push(`${where}: font-weight is ${span(T.weight)}, normal or bold.`); return }
                putText(name, state, 'weight', n); return
            }
            case 'font-style':
                if (value !== 'italic' && value !== 'normal') { problems.push(`${where}: font-style is italic or normal.`); return }
                putText(name, state, 'italic', value === 'italic'); return
            case 'letter-spacing': {
                const n = value === 'normal' ? 0 : lengthOf(value)
                if (!inRange(n, T.spacing)) { problems.push(`${where}: letter-spacing is ${span(T.spacing, ' px')} (or normal).`); return }
                putText(name, state, 'spacing', round1(n)); return
            }
            case 'text-transform': {
                const c = CASES[value]
                if (!c) { problems.push(`${where}: text-transform is ${Object.keys(CASES).join(', ')}.`); return }
                if (lookOf(name, state).look.text?.case === 'small-caps' && c === 'none') return   // font-variant-caps said it
                putText(name, state, 'case', c); return
            }
            case 'font-variant-caps':
                if (value === 'small-caps') putText(name, state, 'case', 'small-caps')
                else if (value === 'normal') { if (lookOf(name, state).look.text?.case === 'small-caps') putText(name, state, 'case', 'none') }
                else problems.push(`${where}: font-variant-caps is small-caps or normal.`)
                return
            case 'font-variant-numeric':
                if (value !== 'tabular-nums' && value !== 'normal') { problems.push(`${where}: font-variant-numeric is tabular-nums or normal.`); return }
                putText(name, state, 'figures', value === 'tabular-nums' ? 'tabular' : 'normal'); return
            case 'text-decoration': case 'text-decoration-line': {
                // CHANGED (2026-12-07): line-through too (the GEM Bugle's struck-out wrong letters), with or without underline
                const words = splitSpaces(value)
                if (!words.length || words.some(w => !['underline', 'line-through', 'none'].includes(w)) || (words.includes('none') && words.length > 1)) {
                    problems.push(`${where}: ${prop} is underline, line-through, both, or none.`); return
                }
                putText(name, state, 'underline', words.includes('underline'))
                putText(name, state, 'strike', words.includes('line-through'))
                return
            }
            case '-webkit-text-stroke': {
                if (value === '0' || value === 'none' || value === '0px') { if (state === 'base') dropText(name, state, 'stroke'); else putText(name, state, 'stroke', { width: 0 }); return }
                const words = splitSpaces(value)
                const w = words.length === 2 ? lengthOf(words[0]) : null
                if (w === null || !inRange(w, T.stroke)) { problems.push(`${where}: -webkit-text-stroke is <${span(T.stroke)}>px <colour> (or 0).`); return }
                const c = colour(words[1], where)
                if (c) putText(name, state, 'stroke', { width: round1(w), color: c })
                return
            }
            case 'text-shadow': {
                if (value === 'none') { if (state === 'base') dropText(name, state, 'shadows'); else putText(name, state, 'shadows', []); return }
                const list = []
                const S = T.shadow
                for (const one of splitTop(value)) {
                    const words = splitSpaces(one)
                    const lens = words.map(lengthOf).filter(n => n !== null)
                    const other = words.filter(w => lengthOf(w) === null)
                    if (lens.length < 2 || lens.length > 3 || other.length !== 1) { problems.push(`${where}: a text shadow is <x> <y> [<blur>] <colour>.`); return }
                    const [x, y, blur = 0] = lens
                    if (!inRange(x, S.x) || !inRange(y, S.y)) { problems.push(`${where}: a text shadow's offset is ${span(S.x)} px across, ${span(S.y)} px down.`); return }
                    if (!inRange(blur, S.blur)) { problems.push(`${where}: a text shadow's blur is ${span(S.blur, ' px')}.`); return }
                    const c = colour(other[0], where)
                    if (!c) return
                    list.push({ x: round1(x), y: round1(y), blur: round1(blur), color: c })
                }
                if (list.length > T.shadows) { problems.push(`${where}: a text has ${T.shadows} shadows at most.`); return }
                putText(name, state, 'shadows', list); return
            }
            // NEW (P3)
            case 'text-align':
                if (!['left', 'center', 'right'].includes(value)) { problems.push(`${where}: text-align is left, center or right.`); return }
                putText(name, state, 'align', value); return
            case '-gem-text-size': {
                const n = percent(value)
                if (!inRange(n, T.size)) { problems.push(`${where}: -gem-text-size is ${span(T.size, ' %')} of the widget's own size.`); return }
                putText(name, state, 'size', Math.round(n)); return
            }
            case '-gem-condense': {
                const n = percent(value)
                if (!inRange(n, T.condense)) { problems.push(`${where}: -gem-condense is ${span(T.condense, ' %')} of the text's width.`); return }
                putText(name, state, 'condense', Math.round(n)); return
            }
        }
    }
    function placeholderDecl(d, name, state) {
        const where = at(d)
        if (d.prop.toLowerCase() !== 'color') { problems.push(`${where}: ::placeholder takes its colour only.`); return }
        const c = colour(clean(d.value), where)
        if (c) putText(name, state, 'placeholder', c)
    }

    // ── NEW (T3): a decoration's own (its place, turn, layer, text) ──
    /** A decoration's length: px, % or (an inset) auto; null with a problem said. CHANGED (P3): or em (<em>: its range). */
    function decoLength(w, where, px, pc, auto, em) {
        if (w === 'auto' && auto) return 'auto'
        const n = lengthOf(w)
        if (n !== null) { if (inRange(n, px)) return round1(n); problems.push(`${where}: a decoration's length in px is ${span(px, ' px')}.`); return null }
        const m = /^(-?\d+(?:\.\d+)?)%$/.exec(w)
        if (m && inRange(Number(m[1]), pc)) return `${round2(Number(m[1]))}%`
        const e = emOf(w)
        if (e !== null && inRange(e, em)) return `${e}em`
        problems.push(`${where}: "${w}": a decoration's length is px (${span(px)}), % (${span(pc)}), em (${span(em)})${auto ? ' or auto' : ''}.`)
        return null
    }
    function decoDecl(prop, value, name, state, where) {
        const s = lookOf(name, state)
        const D = L.deco
        const side = SIDES.indexOf(prop)
        if (side >= 0) {
            const v = decoLength(value, where, D.inset, D.insetPercent, true, D.insetEm)
            if (v !== null) { (s.inset ??= [null, null, null, null])[side] = v; s.placeAt = where }
            return
        }
        switch (prop) {
            case 'inset': {
                const ws = fourOf(value).map(w => decoLength(w, where, D.inset, D.insetPercent, true, D.insetEm))
                if (!ws.length || ws.includes(null)) { if (!ws.length) problems.push(`${where}: inset is 1-4 lengths.`); return }
                s.inset = expand(ws); s.placeAt = where; return
            }
            case 'width': case 'height': {
                const v = decoLength(value, where, D.size, D.sizePercent, true, D.sizeEm)
                if (v !== null) { (s.size ??= [null, null])[prop === 'width' ? 0 : 1] = v; s.placeAt = where }
                return
            }
            case '-gem-anchor':
                if (!ANCHORS.includes(value)) { problems.push(`${where}: -gem-anchor is ${ANCHORS.join(', ')}.`); return }
                s.anchor = value; s.placeAt = where; return
            // CHANGED (P3): each px or em
            case '-gem-offset': {
                const ws = splitSpaces(value).map(w => {
                    const n = lengthOf(w)
                    if (n !== null) return inRange(n, D.offset) ? round1(n) : null
                    const e = emOf(w)
                    return e !== null && inRange(e, D.insetEm) ? `${e}em` : null
                })
                if (!(ws.length === 1 || ws.length === 2) || ws.includes(null)) { problems.push(`${where}: -gem-offset is <x> [<y>], each px (${span(D.offset)}) or em (${span(D.insetEm)}).`); return }
                s.offset = [ws[0], ws[1] ?? 0]; s.placeAt = where; return
            }
            case 'rotate': {
                // NEW (2026-12-03): a turn in its plane from a value (a knob's marker: from(volume, -135deg, 135deg))
                const f = fromOf(value, name, where, { deco: true }, (w) => { const t = turnOf(w, D.rotate); return typeof t === 'number' ? t : null }, () => true, `a decoration's rotate is <n>deg (in the plane), ${span(D.rotate, '°')}`)
                if (f === null) return
                if (f) { put(name, state, 'rotate', { from: f.from, at: f.at }); return }
                const t = turnOf(value, D.rotate)   // CHANGED (F3): x / y too
                if (t === null) { problems.push(`${where}: rotate is <n>deg, x <n>deg or y <n>deg, ${span(D.rotate, '°')}.`); return }
                put(name, state, 'rotate', t); return
            }
            // NEW (F3): the half kept
            case '-gem-clip':
                if (value === 'none') { if (state === 'base') delete s.look.clip; else problems.push(`${where}: -gem-clip: none in a state isn't read yet: give a half.`); return }
                if (!['top', 'bottom', 'left', 'right'].includes(value)) { problems.push(`${where}: -gem-clip is top, bottom, left or right (the half kept), or none.`); return }
                put(name, state, 'clip', value); return
            case 'z-index':
                if (value === '-1') put(name, state, 'behind', true)
                else if (['0', '1', 'auto'].includes(value)) { if (state === 'base') delete s.look.behind; else put(name, state, 'behind', false) }
                else problems.push(`${where}: a decoration's z-index is -1 (behind the slot's content), 0, 1 or auto.`)
                return
            case 'position':
                if (value !== 'absolute') problems.push(`${where}: a decoration is position: absolute (GEM Shell sets it).`)
                return
            case 'content': {
                // NEW (F3): was, the value the slot showed before (in :changed)
                if (value === 'was') {
                    if (state !== 'changed') { problems.push(`${where}: content: was is the value before a change: in :changed only.`); return }
                    put(name, state, 'was', true); return
                }
                // CHANGED (2026-12-01): in an @size / @context block, none in the normal state takes the skin's decoration away there
                if (value === 'none') { if (state === 'base' && !overlay) problems.push(`${where}: content: none in the normal state is no decoration: leave the rule out (in @size / @context it takes the skin's away there).`); else s.none = where; return }
                const m = /^(["'])(.*)\1$/s.exec(value)
                if (!m) { problems.push(`${where}: content is a text in quotes ("" for none), or none in a state.`); return }
                const text = m[2].replace(/\\(.)/g, '$1')
                if (/[\u0000-\u001f\u007f]/.test(text)) { problems.push(`${where}: a decoration's text is plain text (no line breaks).`); return }
                if (text.length > D.content) { problems.push(`${where}: a decoration's text is ${D.content} characters at most.`); return }
                put(name, state, 'content', text); return
            }
        }
    }

    // ── NEW (T3): @font-face, a font the skin carries ──
    function fontFace(node) {
        const where = at(node)
        if (!node.nodes) { problems.push(`${where}: @font-face holds its declarations in a block.`); return }
        const f = {}
        for (const d of node.nodes) {
            if (d.type === 'comment') continue
            if (d.type !== 'decl') { problems.push(`${at(d)}: nothing nests in @font-face.`); continue }
            const v = clean(d.value), dw = at(d)
            const str = () => { const m = /^(["'])(.*)\1$/s.exec(v); return m ? m[2] : null }
            switch (d.prop.toLowerCase()) {
                case 'font-family': f.family = (str() ?? v).trim(); f.familyAt = dw; break
                case 'src': {
                    const m = /^url\(\s*(['"]?)([^'")]+)\1\s*\)/.exec(v)
                    if (!m) { problems.push(`${dw}: src is url(<file>) [format(...)] (one file).`); break }
                    f.url = m[2]; f.srcAt = dw; break
                }
                case 'font-weight': {
                    const ws = splitSpaces(v).map(w => w === 'normal' ? 400 : w === 'bold' ? 700 : Number(w))
                    if (!(ws.length === 1 || ws.length === 2) || ws.some(n => !inRange(n, L.text.weight)) || (ws[1] !== undefined && ws[1] < ws[0])) { problems.push(`${dw}: a font's weight is <n> or <min> <max>, ${span(L.text.weight)}.`); break }
                    f.weight = [ws[0], ws[1] ?? ws[0]]; break
                }
                case 'font-style':
                    if (v !== 'italic' && v !== 'normal') { problems.push(`${dw}: font-style is italic or normal.`); break }
                    f.italic = v === 'italic'; break
                case 'font-display': break   // GEM Shell's: block
                case '-gem-license': f.licenseName = str() ?? v; break
                case '-gem-license-url': f.licenseUrl = str() ?? v; break
                case '-gem-copyright': f.copyright = str() ?? v; break
                default: problems.push(`${dw}: @font-face takes font-family, src, font-weight, font-style, -gem-license, -gem-license-url and -gem-copyright.`)
            }
        }
        if (!f.family || !f.url) { problems.push(`${where}: @font-face needs font-family and src.`); return }
        // CHANGED (2026-12-07; claude/skin-gaps-batch-design.md 1): a family's faces (its italic, a bold), told apart by
        // font-style or font-weight: one family drawn (the first face's), each face with its style and weights
        const sameFamily = fonts.filter(x => x.family.toLowerCase() === f.family.toLowerCase())
        const weightsOf = (x) => JSON.stringify(x.weight ?? [400, 400])
        if (sameFamily.some(x => !!x.italic === !!f.italic && weightsOf(x) === JSON.stringify(f.weight ?? [400, 400]))) {
            problems.push(`${f.familyAt}: "${f.family}" is named twice with the same style and weight: a family's faces differ by font-style or font-weight.`); return
        }
        if (fonts.length >= L.fonts.count) { problems.push(`${where}: a skin carries ${L.fonts.count} fonts at most.`); return }
        if (typeof font !== 'function') { problems.push(`${where}: fonts aren't read here.`); return }
        let got
        try { got = font(f.url, f.srcAt) } catch (e) { problems.push(`${f.srcAt}: ${e.message}`); return }
        const lic = got.license ?? {}
        const name = (f.licenseName ?? lic.name ?? '').trim()
        if (!name) {
            problems.push(`${f.srcAt}: the font "${f.family}" says no licence GEM Shell can name: add -gem-license: "<its licence>"; (and -gem-license-url), or put its licence text beside it (<file>.LICENSE.txt). A skin passes its fonts' licences on.`)
            return
        }
        const license = { name: name.slice(0, 120) }
        const copyright = (f.copyright ?? lic.copyright ?? '').trim()
        if (copyright) license.copyright = copyright.slice(0, 400)
        const url = (f.licenseUrl ?? lic.url ?? '').trim()
        if (url) {
            if (!/^https?:\/\/\S+$/.test(url)) { problems.push(`${where}: -gem-license-url is an http(s) address.`); return }
            license.url = url
        }
        if (lic.text) license.text = String(lic.text).slice(0, 64 * 1024)
        let id = f.family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(\d)/, 'f$1').slice(0, 40) || 'font'
        if (!/^[a-z]/.test(id)) id = 'f-' + id
        for (let n = 2; fonts.some(x => x.id === id); n++) id = `${id.replace(/-\d+$/, '')}-${n}`
        const entry = { id, family: f.family.slice(0, 64), file: got.ref }
        if (sameFamily.length) entry.face = sameFamily[0].id   // NEW (2026-12-07): a face of that family
        if (f.weight && !(f.weight[0] === 400 && f.weight[1] === 400)) entry.weight = f.weight
        if (f.italic) entry.italic = true
        entry.license = license
        fonts.push(entry)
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
                const g = layerOf(item, where)   // CHANGED (2026-12-03): with its own tile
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

    // CHANGED (2026-11-30, F3): one for all, or one per property (each its duration, easing, delay)
    function transition(d, value, name, state, where) {
        if (!ownOnly(d, state, 'transition')) return
        if (value === 'none') { delete workOf(name).own.transition; return }
        const list = []
        for (const one of splitTop(value)) {
            let prop = null, easing = 'ease'
            const times = []
            for (const w of splitSpaces(one)) {
                if (prop === null && TRANSITION_PROPS.includes(w)) { prop = w; continue }
                const t = msOf(w)
                if (t !== null && times.length < 2) { times.push(t); continue }
                const e = easingOf(w)
                if (e) { if (!stepsOk(e)) { problems.push(`${where}: steps() takes ${span(L.motion.steps)} steps.`); return } easing = e; continue }
                problems.push(`${where}: a transition is [<property>] <ms> [<easing>] [<delay>] ("${w}" isn't read; properties: ${TRANSITION_PROPS.join(', ')}).`)
                return
            }
            const [ms, delay = 0] = times
            if (ms === undefined || !inRange(ms, L.slot.transitionMs)) { problems.push(`${where}: a transition lasts ${span(L.slot.transitionMs, ' ms')}.`); return }
            if (!inRange(delay, L.motion.delay)) { problems.push(`${where}: a transition's delay is ${span(L.motion.delay, ' ms')}.`); return }
            prop ??= 'all'
            if (list.some(x => x.prop === prop)) { problems.push(`${where}: ${prop} is named twice in the transition.`); return }
            list.push({ prop, ms: Math.round(ms), easing, ...(delay > 0 ? { delay: Math.round(delay) } : {}) })
        }
        if (list.length > L.motion.transitions) { problems.push(`${where}: a slot has ${L.motion.transitions} transitions at most.`); return }
        const kept = list.filter(x => x.ms > 0)
        if (!kept.length) delete workOf(name).own.transition
        else if (kept.length === 1 && kept[0].prop === 'all' && !kept[0].delay) workOf(name).own.transition = { ms: kept[0].ms, easing: kept[0].easing }
        else workOf(name).own.transition = kept
    }
    const stepsOk = (e) => { const m = /^steps\((\d+)/.exec(e); return !m || inRange(Number(m[1]), L.motion.steps) }

    // ── NEW (F3): motion ──
    /** A turn: <n>deg (in the plane: a number), x <n>deg / y <n>deg (3D: { axis, deg }); null when it isn't one. */
    function turnOf(v, range = L.motion.rotate) {
        if (v === 'none') return 0
        const m = /^(?:(x|y|z)\s+)?(-?\d+(?:\.\d+)?)deg$/.exec(v)
        if (!m || !inRange(Number(m[2]), range)) return null
        const deg = round1(Number(m[2]))
        return !m[1] || m[1] === 'z' ? deg : { axis: m[1], deg }
    }
    /** transform-origin: <x> <y> in % or keywords (one keyword: its axis, the other centred); [x, y] or null. */
    function originOf(v) {
        const words = splitSpaces(v)
        const X = { left: 0, center: 50, right: 100 }, Y = { top: 0, center: 50, bottom: 100 }
        const pc = (w) => { const m = /^(-?\d+(?:\.\d+)?)%$/.exec(w); return m && inRange(Number(m[1]), L.deco.insetPercent) ? round1(Number(m[1])) : null }
        if (words.length === 1) {
            const w = words[0]
            if (w in X) return [X[w], 50]
            if (w in Y) return [50, Y[w]]
            const p = pc(w); return p === null ? null : [p, 50]
        }
        if (words.length !== 2) return null
        let [a, b] = words
        if (a in Y && a !== 'center' && (b in X)) [a, b] = [b, a]   // "top left"
        const x = a in X ? X[a] : pc(a), y = b in Y ? Y[b] : pc(b)
        return x === null || y === null ? null : [x, y]
    }
    function animationDecl(value, name, state, where) {
        const M = L.motion
        if (value === 'none') {
            if (state === 'base') { delete lookOf(name, state).look.animation; return }
            problems.push(`${where}: animation: none in a state isn't read yet (a state's animation replaces the normal state's: give it one).`); return
        }
        const DIRS = ['normal', 'reverse', 'alternate', 'alternate-reverse'], FILLS = ['none', 'forwards', 'backwards', 'both']
        const list = []
        for (const one of splitTop(value)) {
            const a = {}
            const times = []
            for (const w of splitSpaces(one)) {
                // NEW (2026-12-02): a duration or a delay from a value
                if (w.startsWith('from(') && times.length < 2) {
                    const R = times.length ? M.delay : M.ms
                    const f = fromOf(w, name, where, {}, msOf, (n) => inRange(n, R), times.length ? `an animation's delay is ${span(R, ' ms')}` : `an animation lasts ${span(R, ' ms')}`)
                    if (!f) return
                    times.push({ from: f.from, at: f.at.map(Math.round) }); continue
                }
                const t = msOf(w)
                if (t !== null && times.length < 2) { times.push(t); continue }
                const e = easingOf(w)
                if (e && a.easing === undefined) { if (!stepsOk(e)) { problems.push(`${where}: steps() takes ${span(M.steps)} steps.`); return } a.easing = e; continue }
                if (w === 'infinite' && a.count === undefined) { a.count = 'infinite'; continue }
                if (/^\d+$/.test(w) && a.count === undefined) {
                    if (!inRange(Number(w), M.count)) { problems.push(`${where}: an animation plays ${span(M.count)} times, or infinite.`); return }
                    a.count = Number(w); continue
                }
                if (DIRS.includes(w) && a.direction === undefined) { a.direction = w; continue }
                if (FILLS.includes(w) && a.fill === undefined) { a.fill = w; continue }
                if (/^[a-z][a-z0-9-]{0,39}$/.test(w) && a.name === undefined) { a.name = w; continue }
                problems.push(`${where}: an animation is <name> <duration> [<easing>] [<delay>] [<count> | infinite] [<direction>] [<fill>] ("${w}" isn't read).`)
                return
            }
            if (!a.name || !times.length) { problems.push(`${where}: an animation names its @keyframes and its duration (animation: <name> 300ms ...).`); return }
            const [ms, delay = 0] = times
            const isFromV = (x) => typeof x === 'object' && x !== null   // NEW (2026-12-02): checked in fromOf
            if (!isFromV(ms) && !inRange(ms, M.ms)) { problems.push(`${where}: an animation lasts ${span(M.ms, ' ms')}.`); return }
            if (!isFromV(delay) && !inRange(delay, M.delay)) { problems.push(`${where}: an animation's delay is ${span(M.delay, ' ms')}.`); return }
            if (MOMENTS.includes(state) && a.count === 'infinite') { problems.push(`${where}: :${state} is a moment: its animation can't be infinite (a loop is a state's).`); return }   // CHANGED (2026-12-02): every moment
            animRefs.push({ name: a.name, where })
            const out = { name: a.name, ms: isFromV(ms) ? ms : Math.round(ms), easing: a.easing ?? 'ease' }
            if (isFromV(delay) || delay > 0) out.delay = isFromV(delay) ? delay : Math.round(delay)
            if (a.count !== undefined && a.count !== 1) out.count = a.count
            if (a.direction && a.direction !== 'normal') out.direction = a.direction
            if (a.fill && a.fill !== 'none') out.fill = a.fill
            list.push(out)
        }
        if (list.length > M.animations) { problems.push(`${where}: a rule plays ${M.animations} animations at most.`); return }
        put(name, state, 'animation', list)
    }
    /** @keyframes <name> { <stops> { ... } }: each frame compiled as a slot of its own ("@kf/<name>/<i>"), put together below. */
    function keyframesRule(node) {
        const where = at(node)
        const name = node.params.trim()
        if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) { problems.push(`${where}: a keyframes' name is [a-z][a-z0-9-] (40 at most).`); return }
        if (kfWork.some(k => k.name === name)) { problems.push(`${where}: @keyframes ${name} is written twice.`); return }
        if (new Set(kfWork.map(k => k.name)).size >= L.motion.keyframes) { problems.push(`${where}: a skin has ${L.motion.keyframes} keyframes at most.`); return }
        const frames = (node.nodes ?? []).filter(n => n.type !== 'comment')
        if (!frames.length) { problems.push(`${where}: @keyframes ${name} has no frames.`); return }
        if (frames.length > L.motion.frames) { problems.push(`${where}: @keyframes has ${L.motion.frames} frames at most.`); return }
        frames.forEach((f, i) => {
            if (f.type !== 'rule') { problems.push(`${at(f)}: a frame is <stop> { ... } (from, to, <n>%).`); return }
            const stops = f.selectors.map(x => x.trim()).map(x => x === 'from' ? 0 : x === 'to' ? 100 : /^\d+(?:\.\d+)?%$/.test(x) ? Number(x.slice(0, -1)) : NaN)
            if (stops.some(n => !inRange(n, [0, 100]))) { problems.push(`${at(f)}: a frame's stops are from, to or <n>% (0-100).`); return }
            const tmp = `@kf/${name}/${i}`
            for (const d of f.nodes ?? []) {
                if (d.type === 'comment') continue
                if (d.type !== 'decl') { problems.push(`${at(d)}: nothing nests in a frame.`); continue }
                const prop = d.prop.toLowerCase()
                if (!FRAME_PROPS.has(prop)) { problems.push(`${at(d)}: a frame animates ${[...FRAME_PROPS].join(', ')} (not ${d.prop}).`); continue }
                if (prop === 'background-position') {
                    const pos = position(clean(d.value))
                    if (!pos) problems.push(`${at(d)}: background-position is <x>% <y>% (${span(L.slot.position, ' %')}), center, or left / right with top / bottom.`)
                    else put(tmp, 'base', 'position', pos)
                    continue
                }
                slotDecl(d, tmp, 'image', 'base', { decor: true })
            }
            kfWork.push({ name, at: stops.map(round1), tmp, where: at(f) })
        })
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
            if (rest) { problems.push(`${where}: filter: "${rest}" isn't read (brightness(), blur(), drop-shadow(), sepia(), grayscale(), contrast(), saturate()).`); return }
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
                } else if (['sepia', 'grayscale', 'contrast', 'saturate'].includes(fn)) {
                    // NEW (2026-12-07; claude/skin-gaps-batch-design.md 3): the paper filters, in % (a number: 0.12 is 12 %)
                    const a = arg.trim(), n = /%$/.test(a) ? percent(a) : Number(a) * 100
                    if (!inRange(n, L.state[fn])) { problems.push(`${where}: ${fn}() is ${span(L.state[fn], ' %')}.`); return }
                    got[fn] = Math.round(n)
                } else { problems.push(`${where}: filter: ${fn}() isn't read (brightness(), blur(), drop-shadow(), sepia(), grayscale(), contrast(), saturate()).`); return }
            }
        }
        // CHANGED (F3): a keyframe ("@kf/...") keeps 100 % and 0 px: they're where it animates to
        const frame = name.startsWith('@kf/')
        if (got.brightness !== undefined && (got.brightness !== 100 || frame)) put(name, state, 'brightness', got.brightness)
        else if (state === 'base') clear(name, state, 'brightness', where)
        else put(name, state, 'brightness', 100)
        if (got.blur || (frame && got.blur === 0)) put(name, state, 'blur', got.blur); else clear(name, state, 'blur', where)
        if (got.glow) put(name, state, 'glow', got.glow); else clear(name, state, 'glow', where)
        // NEW (2026-12-07): the paper filters; as brightness, a state's filter is its own (what it leaves out: neutral)
        for (const [k, neutral] of [['sepia', 0], ['grayscale', 0], ['contrast', 100], ['saturate', 100]]) {
            if (got[k] !== undefined && (got[k] !== neutral || frame)) put(name, state, k, got[k])
            else if (state === 'base') clear(name, state, k, where)
            else put(name, state, k, neutral)
        }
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
    function colour(v, where, { none = false, mix = true, clear = false } = {}) {
        v = v.trim()
        // NEW (2026-12-01, Monitor): inside a mix, transparent is a clear colour: mix(<a> <n>%, transparent) is <a> at
        // <n> % opacity (a hover's tint over whatever is under it)
        if (clear && v === 'transparent') return '#00000000'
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
            const ca = colour(a[1], where, { mix: false, clear: true }), cb = colour(parts[1], where, { mix: false, clear: true })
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

    /**
     * NEW (2026-12-03, libraries batch 1): one layer of background-image: a gradient (written as it), or with its own
     * tile, <gradient> [<x> <y>] [/ <w> <h>] [<repeat>]: { g, pos, size, repeat } (Backend/Core/LookValue.cs CleanLayer).
     */
    function layerOf(item, where) {
        let depth = 0, end = -1
        for (let i = 0; i < item.length; i++) {
            if (item[i] === '(') depth++
            else if (item[i] === ')') { depth--; if (depth === 0) { end = i; break } }
        }
        const g = gradient(item.slice(0, end + 1), where)
        if (!g) return null
        const rest = item.slice(end + 1).trim()
        if (!rest) return g
        const m = /^(?:(\S+)\s+(\S+))?\s*(?:\/\s*(\S+)\s+(\S+))?\s*(repeat|no-repeat|repeat-x|repeat-y|space|round)?$/.exec(rest)
        if (!m || (!m[1] && !m[3] && !m[5])) { problems.push(`${where}: after a layer's gradient: [<x> <y>] [/ <w> <h>] [repeat | no-repeat | repeat-x | repeat-y | space | round].`); return null }
        const LY = L.layer
        const len = (v, size) => {
            if (size && v === 'auto') return 'auto'
            const n = /^(-?\d+(?:\.\d+)?)(px|%)?$/.exec(v)
            if (!n || (!n[2] && Number(n[1]) !== 0)) return null
            const u = n[2] ?? 'px', x = Math.round(Number(n[1]) * 10) / 10
            const range = size ? (u === '%' ? LY.sizePercent : LY.size) : (u === '%' ? LY.positionPercent : LY.position)
            return inRange(x, range) ? `${x}${u}` : null
        }
        const o = { g }
        if (m[1]) {
            const x = len(m[1], false), y = len(m[2], false)
            if (!x || !y) { problems.push(`${where}: a layer's position is <x> <y>, each ${span(LY.position, ' px')} or ${span(LY.positionPercent, ' %')}.`); return null }
            if (`${x} ${y}` !== '0px 0px' && `${x} ${y}` !== '0% 0%') o.pos = `${x} ${y}`
        }
        if (m[3]) {
            const w = len(m[3], true), h = len(m[4], true)
            if (!w || !h) { problems.push(`${where}: a layer's size is <w> <h>, each auto, ${span(LY.size, ' px')} or ${span(LY.sizePercent, ' %')}.`); return null }
            if (`${w} ${h}` !== 'auto auto') o.size = `${w} ${h}`
        }
        if (m[5] && m[5] !== 'repeat') o.repeat = m[5]
        return Object.keys(o).length === 1 ? g : o
    }

    /**
     * A gradient in GEM Shell's written form (Backend/Core/LookValue.cs), or null. CHANGED (2026-12-03): a radial
     * gradient's size and a centre in px; conic gradients; a stop's two places, one decimal, transparent.
     */
    function gradient(v, where) {
        const m = /^(repeating-)?(linear|radial|conic)-gradient\((.*)\)$/s.exec(v)
        if (!m) { problems.push(`${where}: "${v}" isn't a gradient a skin reads.`); return null }
        const rep = m[1] ?? ''
        const args = splitTop(m[3])
        const head = args[0]
        let stops = args.slice(1), out
        const one = (x) => Math.round(x * 10) / 10
        /** A centre's "<x> <y>" (both % or both px; a bare 0 takes the other's unit; keywords), or null. */
        const centre = (xs, ys) => {
            const K = { left: '0%', center: '50%', right: '100%', top: '0%', bottom: '100%' }
            const pa = /^(-?\d+(?:\.\d+)?)(px|%)?$/.exec(K[xs] ?? xs), pb = /^(-?\d+(?:\.\d+)?)(px|%)?$/.exec(K[ys] ?? ys)
            if (!pa || !pb) return null
            let ua = pa[2], ub = pb[2]
            if (!ua && Number(pa[1]) !== 0) return null
            if (!ub && Number(pb[1]) !== 0) return null
            ua ??= ub ?? '%'; ub ??= ua
            if (ua !== ub) return null
            const a = one(Number(pa[1])), b = one(Number(pb[1]))
            const ok = ua === '%' ? a >= 0 && a <= 100 && b >= 0 && b <= 100 : inRange(a, L.layer.position) && inRange(b, L.layer.position)
            return ok ? `${a}${ua} ${b}${ub}` : null
        }
        if (m[2] === 'linear') {
            const angle = angleOf(head)
            if (angle === null) { stops = args; out = `${rep}linear-gradient(180deg, ` }   // no angle: top to bottom
            else out = `${rep}linear-gradient(${angle}deg, `
        } else if (m[2] === 'radial') {
            const words = splitSpaces(head)
            const isHead = /^(circle|ellipse)$/.test(words[0] ?? '') || words.includes('at')
            if (!isHead) { stops = args; out = `${rep}radial-gradient(ellipse at 50% 50%, ` }
            else {
                const ai = words.indexOf('at')
                const before = ai < 0 ? words : words.slice(0, ai), after = ai < 0 ? [] : words.slice(ai + 1)
                let form = 'ellipse', sizes = before
                if (/^(circle|ellipse)$/.test(before[0] ?? '')) { form = before[0]; sizes = before.slice(1) }
                else if (/^(circle|ellipse)$/.test(before[before.length - 1] ?? '')) { form = before[before.length - 1]; sizes = before.slice(0, -1) }
                let size = ''
                if (sizes.length) {
                    const ls = sizes.map(s => /^(\d+(?:\.\d+)?)(px|%)$/.exec(s))
                    if (ls.some(x => !x)) { problems.push(`${where}: a radial gradient's size is a circle's radius in px, or an ellipse's two (px or %); keywords like closest-side aren't read.`); return null }
                    if (form === 'circle' && sizes.length === 1 && ls[0][2] === 'px' && inRange(Number(ls[0][1]), L.layer.size)) size = ` ${one(Number(ls[0][1]))}px`
                    else if (sizes.length === 2 && ls[0][2] === ls[1][2]) {
                        if (sizes.length === 2 && form === 'circle') form = 'ellipse'
                        const r = ls[0][2] === '%' ? L.layer.sizePercent : L.layer.size
                        if (!inRange(Number(ls[0][1]), r) || !inRange(Number(ls[1][1]), r)) { problems.push(`${where}: a radial gradient's radii are ${span(L.layer.size, ' px')} or ${span(L.layer.sizePercent, ' %')}.`); return null }
                        size = ` ${one(Number(ls[0][1]))}${ls[0][2]} ${one(Number(ls[1][1]))}${ls[1][2]}`
                    } else { problems.push(`${where}: a circle's size is one radius in px; an ellipse's two, both px or both %.`); return null }
                }
                let at = '50% 50%'
                if (ai >= 0) {
                    const c = after.length === 2 ? centre(after[0], after[1]) : after.length === 1 && after[0] === 'center' ? '50% 50%' : null
                    if (!c) { problems.push(`${where}: a radial gradient's centre is at <x> <y>, both % (0-100) or both px (${span(L.layer.position, '')}).`); return null }
                    at = c
                }
                out = `${rep}radial-gradient(${form}${size} at ${at}, `
            }
        } else {
            // NEW (2026-12-03): conic
            const fm = /^(?:from\s+(-?\d+(?:\.\d+)?)deg)?\s*(?:at\s+(\S+)\s+(\S+))?$/.exec(head.trim())
            if (!fm || (!fm[1] && !fm[2])) { stops = args; out = `${rep}conic-gradient(from 0deg at 50% 50%, ` }
            else {
                const from = fm[1] !== undefined ? ((Math.round(Number(fm[1])) % 360) + 360) % 360 : 0
                const at = fm[2] ? centre(fm[2], fm[3]) : '50% 50%'
                if (!at) { problems.push(`${where}: a conic gradient's centre is at <x> <y>, both % (0-100) or both px.`); return null }
                out = `${rep}conic-gradient(from ${from}deg at ${at}, `
            }
        }
        // The stops: each a colour and up to two places (a hard edge); a place missing is spread as CSS does
        const entries = []   // { c, at, stop }: one per place (a stop without a place: one, at null)
        let unit = null
        for (const [k, s] of stops.entries()) {
            const sm = /^(.*?)(?:\s+(-?\d+(?:\.\d+)?)(%|px)?)?(?:\s+(-?\d+(?:\.\d+)?)(%|px)?)?$/s.exec(s.trim())
            const c = colour(sm[1], where, { clear: true })
            if (c === null) return null
            for (const [n, u] of [[sm[2], sm[3]], [sm[4], sm[5]]]) {
                if (n === undefined) continue
                if (!u && Number(n) !== 0) { problems.push(`${where}: a stop's place is in % or px.`); return null }
                if (u) {
                    if (unit && unit !== u) { problems.push(`${where}: a gradient's stops are all in % or all in px.`); return null }
                    unit = u
                }
            }
            if (sm[2] === undefined) entries.push({ c, at: null, stop: k })
            else {
                entries.push({ c, at: Number(sm[2]), stop: k })
                if (sm[4] !== undefined) entries.push({ c, at: Number(sm[4]), stop: k })
            }
        }
        const [minS, maxS] = L.look.stops
        if (entries.length < minS || entries.length > maxS) { problems.push(`${where}: a gradient has ${minS}-${maxS} stops (a stop with two places counts two).`); return null }
        unit ??= '%'
        if (m[2] === 'conic' && unit !== '%') { problems.push(`${where}: a conic gradient's stops are in %.`); return null }
        const max = unit === '%' ? 100 : L.look.stopPx[1]
        // Stops without a place spread evenly between their neighbours, as CSS does; places never go back
        if (entries[0].at === null) entries[0].at = 0
        if (entries[entries.length - 1].at === null) {
            if (unit === 'px') { problems.push(`${where}: a gradient in px gives its last stop's place.`); return null }
            entries[entries.length - 1].at = 100
        }
        for (let i = 1; i < entries.length - 1; i++) {
            if (entries[i].at !== null) continue
            let j = i
            while (entries[j].at === null) j++
            const a = entries[i - 1].at, b = entries[j].at
            for (let k = i; k < j; k++) entries[k].at = a + ((b - a) * (k - i + 1)) / (j - i + 1)
        }
        let last = 0
        for (const p of entries) {
            p.at = one(p.at)
            if (p.at < 0 || p.at > max) { problems.push(unit === '%' ? `${where}: a stop's place is 0-100 %.` : `${where}: a stop's place is ${span(L.look.stopPx, ' px')}.`); return null }
            if (p.at < last) p.at = last
            last = p.at
        }
        const written = []
        for (const [i, p] of entries.entries()) {
            if (i > 0 && entries[i - 1].stop === p.stop) written[written.length - 1] += ` ${p.at}${unit}`
            else written.push(`${p.c} ${p.at}${unit}`)
        }
        return out + written.join(', ') + ')'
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

    // ── The walk (after every helper above is defined): the fonts first (a rule may name one), then the rest ──
    if (!overlay) root.each(node => { if (node.type === 'atrule' && node.name === 'font-face') fontFace(node) })
    root.each(node => {
        if (node.type === 'comment') return
        if (node.type === 'atrule') return atRule(node)
        if (node.type === 'rule') return rule(node)
        problems.push(`${at(node)}: a skin holds rules, @variant, @opaque, @font-face, @size and @context only.`)
    })

    // ── Put each slot together (CHANGED T3: its decorations, "<slot>::before" / "::after", first, then attached) ──
    const decos = {}   // slot -> side -> state -> look | 'none'
    const names = Object.keys(work).sort((a, b) => Number(!a.includes('::')) - Number(!b.includes('::')))
    for (const name of names) {
        const w = work[name]
        const deco = /^(.*)::(before|after)$/.exec(name)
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
                else s.look.outline.offset = s.outlineOffset
            }
            // The border, from its sides: one width each (an unset side: 0), one style, one or four colours.
            // CHANGED (2026-12-07): in a state, a side it doesn't set keeps the normal state's (as CSS draws a state over
            // the normal one): ladder-rung:end { border-bottom-width: 3px } changes the bottom only
            const set = SIDES.filter(x => s.sides[x])
            if (set.length) {
                const border = {}
                const under = state === 'base' ? {} : (w.states.base?.sides ?? {})
                const widths = SIDES.map(x => s.sides[x]?.width ?? (s.sides[x] || state === 'base' ? undefined : under[x]?.width))
                if (widths.some(x => x !== undefined)) border.width = widths.map(x => round1(x ?? 0))
                // CHANGED (2026-12-07): a style a side when they differ (a side set nowhere: solid), else one
                const perSide = SIDES.map(x => s.sides[x]?.style ?? under[x]?.style)
                const styles = [...new Set(perSide.filter(Boolean))]
                if (styles.length > 1) border.style = perSide.map(x => x ?? 'solid')
                else if (styles.length) border.style = styles[0]
                const cols = SIDES.map(x => s.sides[x]?.color ?? under[x]?.color)
                const given = cols.filter(Boolean)
                if (given.length) {
                    if (new Set(given).size === 1) border.color = given[0]
                    else if (given.length === 4) border.color = cols
                    // CHANGED (2026-12-07): a side with no colour of its own (none written, nor in the normal state) takes the
                    // first one given (it draws no line unless it has a width; was an error: give all four)
                    else border.color = cols.map(c => c ?? given[0])
                }
                if (Object.keys(border).length) s.look.border = border
            }
            if (s.corners) s.look.radius = s.corners.v ? { corners: s.corners.h, v: s.corners.v } : { corners: s.corners.h }
            // NEW (T3): a decoration's place, from what was written
            if (s.inset || s.size || s.anchor || s.offset) {
                const place = {}
                if (s.inset) {
                    if (s.inset.includes(null)) problems.push(`${s.placeAt}: "${name}" (${state}): give its four sides (top, right, bottom, left: auto for one it doesn't hold to), or inset.`)
                    else place.inset = s.inset
                }
                if (s.size) {
                    // With insets, a size left out is auto (the insets hold it); a size at an anchor gives both
                    if (s.size.includes(null) && !place.inset) problems.push(`${s.placeAt}: "${name}" (${state}): give its width and its height.`)
                    else place.size = s.size.map(v => v ?? 'auto')
                }
                if (s.anchor) { if (!place.size || place.inset || place.size.includes('auto')) problems.push(`${s.placeAt}: -gem-anchor places a sized decoration (width and height, no insets).`); else place.anchor = s.anchor }
                if (s.offset) place.offset = s.offset
                if (Object.keys(place).length) s.look.place = place
            }
            // What a state clears: what the normal state has, written as GEM Shell reads it as cleared
            // FIX (2026-12-02): a sub-slot's state clears what its parent has there too (its look is drawn over the parent's)
            const parentW = !deco && name.includes('.') ? work[name.slice(0, name.indexOf('.'))] : undefined
            const parentHas = (key) => parentW?.states?.[state]?.look?.[key] !== undefined || parentW?.states?.base?.look?.[key] !== undefined
            for (const [key, where] of s.clears) {
                if (base[key] === undefined && !parentHas(key)) continue
                if (key === 'picture') s.look.picture = 'none'
                else if (key === 'layers' || key === 'shadows') s.look[key] = []
                else if (key === 'blur') s.look.blur = 0
                else if (key === 'fill') s.look.fill = 'none'
                else if (key === 'outline' || key === 'glow') s.look[key] = 'none'   // NEW (T3)
                else problems.push(`${where}: a state can't take away the normal state's ${key} yet: give it a value instead.`)
            }
        }
        const states = {}
        for (const [state, s] of Object.entries(w.states)) {
            if (s.none) { states[state] = 'none'; continue }   // NEW (T3): a decoration taken away in this state
            if (Object.keys(s.look).length) states[state] = s.look
        }
        // NEW (T3): a decoration goes into its slot's states
        if (deco) {
            const [, slotName, side] = deco
            // CHANGED (2026-11-30, F3): a decoration may live in a state only (GEM Shell draws it whole there since T4c:
            // a :changed decoration showing `was`); none in any state is nothing
            if (!Object.keys(states).length) continue
            if (states.base === 'none' && !overlay) { problems.push(`${file}: "${name}": content: none in the normal state is no decoration: leave the rule out.`); continue }   // CHANGED (2026-12-01): an overlay's takes the skin's away
            ;((decos[slotName] ??= {})[side] = states)
            continue
        }
        for (const [side, byState] of Object.entries(decos[name] ?? {})) {
            for (const [state, look] of Object.entries(byState)) {
                if (look === undefined) continue
                const st = (states[state] ??= {})
                st.deco = { ...(st.deco ?? {}), [side]: look }
            }
        }
        const slot = { ...w.own }
        if (Object.keys(states).length) slot.states = states
        // A slot of nothing but its own fields (a fit, no picture) is nothing. CHANGED (2026-12-02): its glide is something
        if (slot.states || slot.bare || slot.glide) slots[name] = slot
    }
    // A decoration of a slot with no rule of its own
    for (const [name, sides] of Object.entries(decos)) {
        if (work[name]) continue
        const states = {}
        for (const [side, byState] of Object.entries(sides))
            for (const [state, look] of Object.entries(byState)) if (look !== undefined) (states[state] ??= {}).deco = { ...(states[state]?.deco ?? {}), [side]: look }
        if (Object.keys(states).length) slots[name] = { states }
    }
    // NEW (F3): the keyframes, from their frames' slots (taken back out of the slots)
    for (const k of kfWork) {
        const look = slots[k.tmp]?.states?.base
        delete slots[k.tmp]
        if (!look) { problems.push(`${k.where}: this frame sets nothing.`); continue }
        ;(keyframes[k.name] ??= []).push({ at: k.at, look })
    }
    // NEW (G3): each size's or place's block, compiled as a skin of its own (its problems the skin's)
    const when = {}
    for (const b of whenBlocks) {
        try {
            const o = compileParsed(b.node, { file, manifest, customize, picture, font, limits, lineOffset, keyframesElsewhere }, { fonts, keyframes })   // CHANGED (F3): the skin's keyframes
            if (Object.keys(o).length) when[b.key] = o
        } catch (e) {
            if (e instanceof SkinCssError) problems.push(...e.problems)
            else throw e
        }
    }
    // NEW (F3): every animation names a keyframes of this skin
    for (const r of animRefs) if (!keyframes[r.name] && !keyframesElsewhere?.has(r.name)) problems.push(`${r.where}: no @keyframes ${r.name} in this skin${known(keyframes)}.`)   // CHANGED (F5): or another component's block
    if (problems.length) throw new SkinCssError(problems)

    const body = {}
    if (Object.keys(slots).length) body.slots = slots
    if (Object.keys(variants).length) body.variants = variants
    if (Object.keys(colours).length) body.colours = colours
    if (opaque?.length) body.opaque = opaque
    if (fonts.length && !overlay) body.fonts = fonts   // NEW (T3)
    if (Object.keys(when).length) body.when = when   // NEW (G3)
    if (!overlay && Object.keys(keyframes).length) body.keyframes = keyframes   // NEW (F3)
    return body
}

// ── helpers ──
// FIX (2026-12-03): ordinary whitespace collapses; a no-break space stays (a decoration's text spaced with them: a radio
// dial's printed numbers; \s matched it too)
const clean = (v) => v.replace(/[ \t\r\n\f]*!important[ \t\r\n\f]*$/i, '').replace(/[ \t\r\n\f]+/g, ' ').replace(/^[ \t\r\n\f]+|[ \t\r\n\f]+$/g, '')
const isGradient = (v) => /^(repeating-)?(linear|radial|conic)-gradient\(/.test(v.trim())   // CHANGED (2026-12-03): conic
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
/** NEW (2026-12-01, P3): <w> in em ("0.4em", "-1.25em"; 3 decimals at most); null when it isn't one. */
function emOf(w) {
    const m = /^(-?\d{1,2}(?:\.\d{1,3})?)em$/.exec(w.trim())
    return m ? Number(m[1]) : null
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
