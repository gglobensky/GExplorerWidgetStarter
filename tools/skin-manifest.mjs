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
//   REMOVED (R2): data-gem-skin-variant / -option / -variant-label. A variant is declared in <style skin> (@variant,
//   tools/skin-blocks.mjs) and rendered with v-if on useGemContext().variant.<name>: the build reads the slots' option
//   from that v-if (README "Writing a widget's look")
//
// NEW (2026-11-28, GEM Shell W5-2; claude/widget-parts-design.md 2): A POINT'S SKIN NAMES. The elements of a part
// another widget draws for a point you consume live in that widget (it tags them data-gem-point-skin="<name>"), so
// you declare the names in entry.ts, on the point, with a slot's fields, and your skins dress them:
//
//   consumes: [{ point: 'gem.clock.contribution', multiple: true,
//                skin: { tile: { kind: 'frame', label: 'Contribution', slice: 6 },
//                        ring: { kind: 'image', label: 'Ring', size: '16-96' } } }]
//
// The build reads them from entry.ts without running it (the TypeScript parser, as the id): written as is (a string,
// a number, a list of numbers), never computed, spread or from a variable; the build says so and stops. They go in the
// line's "points" ({ "<point>": { "slots": { ... } } }): 8 points, 16 names each, 64 slots in all with your own.
//
// NEW (2026-11-29, GEM Shell Session O, T3; claude/skin-abilities-text-design.md 3, 5): CONTROLS, LAYERS, DECORATIONS.
//
//   data-gem-control="<kind>"          one of GEM Shell's controls: button, button-primary, field, select, check,
//                                      switch, tab, link. Every element with that kind is one slot, gem-<kind>, drawn
//                                      first in GEM Shell's control look (its buttons and fields), then your default
//                                      skin's gem-<kind> rule, then the user's skins. Not with data-gem-skin on one
//                                      element: a control of your own is data-gem-skin="<name>" (with -kind, below)
//   data-gem-skin-kind="<kind>"        on data-gem-skin: your own slot, edited like that control on the Skins page (and
//                                      its states: focus, selected, checked)
//   data-gem-skin-layer="<name>"       an empty element you place for art (under or over your content: aria-hidden,
//                                      nothing in it): a slot that never takes the pointer, its opacity down to 0 %;
//                                      16 a widget
//   data-gem-skin-decor                on data-gem-skin: a non-interactive slot (a ghost digit): its opacity may go to 0 %
//
// The gem- prefix is GEM Shell's: your own slot names never start with it.
//
// NEW (2026-11-30, GEM Shell Session O, G3; claude/skin-abilities-states-design.md 2): YOUR WIDGET'S OWN STATES.
//
//   data-gem-skin-states="<name>[=<label>], ..."   the states this element can be in (16 at most; CHANGED 2026-12-01, was 8): written as is,
//                                      on a slot or on any element around slots (a card, a tool, a mode). Every slot
//                                      inside it, and the slot itself, can then be styled in them, as in hover
//                                      (skin.css: <slot>:<name>). Names as slots', never a built-in state's (base,
//                                      hover, active, disabled, focus, selected, checked); 16 in a widget
//   data-gem-skin-label="<text>"       on an element declaring states (no slot): how the Skins page names it ("its
//                                      Timer card")
//   :data-gem-state="..."              set at run time (bound: the build doesn't read it): the states the element is in
//                                      now, separated by spaces ("ringing", or none)
//
// The build also notes which slots a user acts on (a button, a link, a field, a role, a tabindex, a click handler):
// a skin never hides those (display: none, skin.css).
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
/**
 * NEW (2026-12-01; GEM Shell's claude/skin-api-pain-points-design.md 1): a slot's name, or a SUB-SLOT's, <slot>.<name>
 * (one level): its parent's look with its own changes on top, state by state and field by field (GEM Shell draws the
 * two merged). It takes its parent's kind, control likeness, states and whether a user acts on it; the parent needn't
 * be tagged itself (it is then declared from the sub-slot, its label from @slot or its name).
 */
export const SLOT_NAME = /^[a-z][a-z0-9-]{0,39}(?:\.[a-z][a-z0-9-]{0,39})?$/
export const parentOf = (name) => name.includes('.') ? name.slice(0, name.indexOf('.')) : null
const MAX_SLOTS = 64, MAX_VARIANTS = 16, MIN_OPTIONS = 2, MAX_OPTIONS = 8, MAX_SIZE = 1024, MAX_LABEL = 40
const MAX_POINTS = 8, MAX_POINT_SLOTS = 16, MAX_POINT_NAME = 80   // NEW (W5-2)
/** A point, as GEM Shell's parts (widgets/partDecl.ts POINT_RE). */
export const POINT_NAME = /^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)+$/

const SLOT = 'data-gem-skin', FRAME = 'data-gem-skin-frame', SIZE = 'data-gem-skin-size', SLICE = 'data-gem-skin-slice',
    LABEL = 'data-gem-skin-label', VARIANT = 'data-gem-skin-variant', OPTION = 'data-gem-skin-option',
    VARIANT_LABEL = 'data-gem-skin-variant-label'
// NEW (T3)
const LAYER = 'data-gem-skin-layer', DECOR = 'data-gem-skin-decor', KIND = 'data-gem-skin-kind', CONTROL = 'data-gem-control'
const STATES = 'data-gem-skin-states'   // NEW (G3)
const KNOWN = new Set([SLOT, FRAME, SIZE, SLICE, LABEL, VARIANT, OPTION, VARIANT_LABEL, LAYER, DECOR, KIND, STATES])
/** NEW (G3): the built-in states (a widget's own never takes one's name); how many an element and a widget declare. */
const BUILT_IN_STATES = ['base', 'hover', 'active', 'disabled', 'focus', 'selected', 'checked', 'changed', 'arrived', 'leaving']   // CHANGED (2026-11-30, F3): changed (a built-in moment); (2026-12-02) arrived, leaving
const MAX_ELEMENT_STATES = 16, MAX_WIDGET_STATES = 24   // CHANGED (2026-12-01): 16 an element (was 8: Weather's sky has 9 scenes); (2026-12-07) 24 a widget (was 16: the GEM Bugle), skin-limits.json state.custom
/** NEW (G3): what a user acts on: these elements, these roles (or a tabindex, a click handler, an href). */
const INTERACTIVE_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary', 'option'])
const INTERACTIVE_ROLES = new Set(['button', 'link', 'checkbox', 'switch', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio',
    'option', 'radio', 'slider', 'spinbutton', 'textbox', 'combobox', 'searchbox', 'treeitem', 'gridcell'])
/** NEW (T3): GEM Shell's control kinds (Backend/Core/WidgetSkinManifest.cs ControlKinds). */
export const CONTROL_KINDS = ['button', 'button-primary', 'field', 'select', 'check', 'switch', 'tab', 'link',
    'slider', 'slider-track', 'slider-fill', 'slider-knob']   // CHANGED (2026-12-02): GEM Shell's slider (<gex-slider>) and its parts
/** NEW (2026-12-02): the control slots GEM Shell's <gex-slider> brings (its elements carry them; a part is a decoration of it). */
const SLIDER_SLOTS = ['slider', 'slider-track', 'slider-fill', 'slider-knob']
const MAX_LAYERS = 16

// @vue/compiler-core's node types (the template's raw AST)
const ELEMENT = 1, ATTRIBUTE = 6, DIRECTIVE = 7, SIMPLE_EXPRESSION = 4

export class SkinTagError extends Error {}

/**
 * The skin tags in one .vue file: { tags: [{ where, slot?: { name, kind, label, min, max, slice }, variant?: { name, label,
 * option } }], problems: [text] }. A file whose template doesn't parse has none (the Vue plugin reports it).
 */
/**
 * CHANGED (2026-12-01; GEM Shell's claude/skin-api-pain-points-design.md 2): <declared>, the <style skin> blocks' @slot
 * (name -> { label, states, where }): a tag naming a declared slot takes its label and states, as if written there (the
 * states reach the slots inside it too); a tag's own must say the same.
 */
// NEW (2026-12-02): an area's own controls' names in words (its slots' labels: "Paper calendar: buttons")
const KIND_WORDS = { button: 'buttons', field: 'text fields', select: 'lists', check: 'checkboxes', switch: 'switches', tab: 'tabs' }
// NEW (2026-12-02): the field types a text field is (an <input> without a type is one)
const FIELD_TYPES = new Set(['text', 'search', 'number', 'email', 'url', 'tel', 'password', 'date', 'time', 'datetime-local', 'month', 'week'])
/**
 * NEW (2026-12-02): the GEM Shell control an untagged element is, by its tag, its static type and role: a switch, a tab,
 * a check (checkbox, radio), a field (text-like input, textarea), a select, a button; else null (a bound type or role:
 * not known at build). The same order as GEM Shell's theme/widgetSkins.ts NATIVE_CONTROLS.
 */
function nativeControlOf(node) {
    const attr = (n) => (node.props ?? []).find(p => p.type === ATTRIBUTE && p.name === n)?.value?.content?.trim()
    const bound = (n) => (node.props ?? []).some(p => p.type === DIRECTIVE && p.name === 'bind' && p.arg?.type === SIMPLE_EXPRESSION && String(p.arg.content) === n)
    const role = attr('role')
    if (role === 'switch') return 'switch'
    if (role === 'tab') return 'tab'
    if (bound('role')) return null
    if (node.tag === 'input') {
        if (bound('type')) return null
        const type = (attr('type') ?? 'text').toLowerCase()
        if (type === 'checkbox' || type === 'radio') return 'check'
        return FIELD_TYPES.has(type) ? 'field' : null
    }
    if (node.tag === 'textarea') return 'field'
    if (node.tag === 'select') return 'select'
    if (node.tag === 'button') return 'button'
    return null
}

export function skinTagsOf(source, file, root = process.cwd(), declared = new Map()) {
    const tags = [], problems = []
    let ast
    try { ast = parse(source, { filename: file }).descriptor.template?.ast } catch { ast = null }
    if (!ast) return { tags, problems }
    const shortName = path.relative(root, file).split(path.sep).join('/')
    const lineOf = (node) => node.loc?.start?.line ?? 1   // the file's line (Vue 3.4 parses the whole file once)

    // CHANGED (G3): with the states the elements around it declare; (R2) and the variant option it's shown with;
    // (2026-12-02) and the area around it that owns its controls (@slot <area> … controls(own))
    const walk = (node, around, shownWith, area) => {
        const inner = node.type === ELEMENT ? element(node, around, shownWith, area) : around
        const innerArea = node.type === ELEMENT ? ownArea(node) ?? area : area
        let previous = null   // the v-if / v-else-if just before (a v-else is the other option)
        for (const child of node.children ?? []) {
            if (child.type !== ELEMENT) { walk(child, inner, shownWith, innerArea); continue }
            const cond = optionOf(child, previous)
            previous = cond.chain
            walk(child, inner, cond.option ?? shownWith, innerArea)
        }
    }
    /** NEW (2026-12-02): the area <node> is when its slot (data-gem-skin, written as is) owns its controls: { name, label }. */
    const ownArea = (node) => {
        const name = (node.props ?? []).find(p => p.type === ATTRIBUTE && p.name === SLOT)?.value?.content?.trim()
        const d = name ? declared.get(name) : undefined
        return d?.ownControls ? { name, label: d.label } : null
    }
    /**
     * NEW (R2): the option <node> is shown with, from its v-if / v-else-if on the context's variant
     * (<x>.variant.<name> === '<option>', or !== for the others), or a v-else after one: { option, chain }.
     */
    const optionOf = (node, previous) => {
        const dir = (node.props ?? []).find(p => p.type === DIRECTIVE && (p.name === 'if' || p.name === 'else-if' || p.name === 'else'))
        if (!dir) return { option: null, chain: null }
        if (dir.name === 'else') return { option: previous ? { variant: previous.variant, not: previous.is } : null, chain: null }
        const exp = String(dir.exp?.content ?? '')
        const m = /\bvariant\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*['"]([a-z][a-z0-9-]*)['"]\s*\])\s*(===?|!==?)\s*['"]([a-z][a-z0-9-]*)['"]/.exec(exp)
        if (!m || /&&|\|\||\?/.test(exp)) return { option: null, chain: null }
        const variant = m[1] ?? m[2], is = m[4]
        const option = m[3].startsWith('!') ? { variant, not: is } : { variant, is }
        return { option, chain: m[3].startsWith('!') ? null : { variant, is } }
    }

    /** NEW (G3): a user acts on <node> (its tag, role, tabindex, href or a click / key handler). */
    const actedOn = (node) => {
        if (INTERACTIVE_TAGS.has(node.tag)) return true
        for (const p of node.props ?? []) {
            if (p.type === ATTRIBUTE && (p.name === 'tabindex' || p.name === 'href' || p.name === 'contenteditable')) return true
            if (p.type === ATTRIBUTE && p.name === 'role' && (p.value?.content ?? '').split(/\s+/).some(r => INTERACTIVE_ROLES.has(r))) return true
            if (p.type === DIRECTIVE && p.name === 'on') return true
            if (p.type === DIRECTIVE && p.name === 'bind' && p.arg?.type === SIMPLE_EXPRESSION && ['tabindex', 'href', 'role'].includes(String(p.arg.content))) return true
        }
        return false
    }

    /** CHANGED (G3): returns the states inside it (<around>'s and its own declared ones, `on` this element in words). */
    const element = (node, around, shownWith, area) => {
        const where = `${shortName}:${lineOf(node)} <${node.tag}>`
        const a = {}
        for (const p of node.props ?? []) {
            if (p.type === ATTRIBUTE && (p.name.startsWith(SLOT) || p.name === CONTROL)) {
                if (!KNOWN.has(p.name) && p.name !== CONTROL) problems.push(`${where}: ${p.name} isn't a skin tag (${[...KNOWN, CONTROL].join(', ')}).`)
                else a[p.name] = (p.value?.content ?? '').trim()
            } else if (p.type === DIRECTIVE && p.name === 'bind' && p.arg?.type === SIMPLE_EXPRESSION
                && (String(p.arg.content).startsWith(SLOT) || String(p.arg.content) === CONTROL)) {
                problems.push(`${where}: ${p.arg.content} is bound (:${p.arg.content}="…"): write its value as is. GEM Shell `
                    + 'can only follow what the build read.')
            }
        }
        // NEW (2026-12-02; GEM Shell's claude/slider-control-design.md): <gex-slider> brings GEM Shell's slider slots
        if (node.tag === 'gex-slider' || node.tag === 'GexSlider') {
            for (const k of SLIDER_SLOTS) tags.push({ where, slot: { name: `gem-${k}`, kind: 'image', label: null, min: null, max: null, slice: null,
                control: k, as: k, layer: false, decor: k !== 'slider', states: around.map(s => ({ ...s })), interactive: true } })
            return around
        }
        if (!Object.keys(a).length) {
            // NEW (2026-12-02; GEM Shell's claude/widget-boilerplate-design.md 1): an untagged native control is GEM
            // Shell's control of its kind (theme/widgetSkins.ts NATIVE_CONTROLS draws the same). Counted only in a
            // widget with a look (skinManifest's hasLook): a widget not yet converted keeps its own buttons.
            // Inside an area owning its controls: the area's own slot <area>-<kind> (GEM Shell draws it from `within`)
            const k = nativeControlOf(node)
            if (k && area) {
                const name = `${area.name}-${k}`, words = `${area.label}: ${KIND_WORDS[k]}`
                if (!SLOT_NAME.test(name)) problems.push(`${where}: "${name}" (the area ${area.name}'s ${KIND_WORDS[k]}) is too long a name: a shorter area name.`)
                else tags.push({ where, inferred: true, slot: { name, kind: 'image', label: words.length <= 40 ? words : null, min: null, max: null, slice: null,
                    control: null, as: k, layer: false, decor: false, within: area.name, states: around.map(s => ({ ...s })), interactive: true, shownWith: shownWith ?? null } })
            }
            else if (k) tags.push({ where, inferred: true, slot: { name: `gem-${k}`, kind: 'image', label: null, min: null, max: null, slice: null,
                control: k, as: k, layer: false, decor: false, states: around.map(s => ({ ...s })), interactive: true } })
            return around
        }

        // NEW (2026-12-01): its slot's @slot, as if written here (a tag's own label and states must say the same)
        const slotHere = CONTROL in a ? undefined : a[FRAME] ?? a[LAYER] ?? a[SLOT]
        const decl = slotHere !== undefined ? declared.get(slotHere) : undefined
        if (decl) {
            if (LABEL in a && a[LABEL] !== decl.label) problems.push(`${where}: ${LABEL}="${a[LABEL]}", and @slot ${slotHere} says "${decl.label}" (${decl.where}): write it once, in @slot.`)
            a[LABEL] = decl.label
        }
        // NEW (G3): the states it declares
        let own = STATES in a ? parseStates(a[STATES], where, problems) : []
        // FIX (2026-12-02): a sub-slot (<slot>.<name>) takes its parent's states: they reach the slots inside it too
        const parentDecl = slotHere?.includes('.') ? declared.get(slotHere.slice(0, slotHere.indexOf('.'))) : undefined
        const declStates = [...(decl?.states ?? []), ...(parentDecl?.states ?? []).filter(s => !(decl?.states ?? []).some(o => o.name === s.name))]
        if (declStates.length) {   // NEW (2026-12-01): the @slot's
            for (const s of declStates) {
                const mine = own.find(o => o.name === s.name)
                if (!mine) own.push({ name: s.name, label: s.label })
                else if (mine.label !== null && s.label !== null && mine.label !== s.label) problems.push(`${where}: the state "${s.name}" is "${mine.label}" here and "${s.label}" in @slot ${slotHere}: write it once, in @slot.`)
                else if (mine.label === null) mine.label = s.label
            }
            if (own.length > MAX_ELEMENT_STATES) problems.push(`${where}: ${MAX_ELEMENT_STATES} states an element at most (with @slot ${slotHere}'s).`)
        }
        const named = a[LABEL] ?? (a[SLOT] ?? a[FRAME] ?? a[LAYER] ?? null)
        const onWords = named ? named.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()) : null
        const inside = [...around.filter(s => !own.some(o => o.name === s.name)), ...own.map(s => ({ ...s, on: onWords }))]
        const statesHere = [...own.map(s => ({ ...s, on: null })), ...around.filter(s => !own.some(o => o.name === s.name))]

        const tag = { where }
        // NEW (T3): one of GEM Shell's controls
        if (CONTROL in a) {
            const k = a[CONTROL]
            if (!CONTROL_KINDS.includes(k)) problems.push(`${where}: ${CONTROL}="${k}": one of ${CONTROL_KINDS.join(', ')}.`)
            for (const other of [SLOT, FRAME, LAYER, KIND, DECOR, SIZE, SLICE])
                if (other in a) problems.push(`${where}: ${CONTROL} and ${other} on one element: a GEM Shell control, or a slot of your own (${SLOT} with ${KIND}).`)
            if (CONTROL_KINDS.includes(k)) tag.slot = { name: `gem-${k}`, kind: 'image', label: label(a[LABEL], where, problems), min: null, max: null, slice: null, control: k, as: k, layer: false, decor: false, states: statesHere, interactive: true }
        }
        // A slot (an image or a frame; NEW T3: or a layer)
        const isFrame = FRAME in a, isLayer = LAYER in a
        if ([SLOT in a, isFrame, isLayer].filter(Boolean).length > 1) problems.push(`${where}: ${SLOT}, ${FRAME} and ${LAYER}: one of them on an element.`)
        const slotName = CONTROL in a ? undefined : isFrame ? a[FRAME] : isLayer ? a[LAYER] : a[SLOT]
        if (slotName !== undefined) {
            if (!SLOT_NAME.test(slotName)) problems.push(`${where}: "${slotName}" isn't a skin name ([a-z][a-z0-9-], 40 at most; a sub-slot <slot>.<name>).`)   // CHANGED (2026-12-01): a sub-slot
            else if (slotName.startsWith('gem-')) problems.push(`${where}: "${slotName}": the gem- prefix is GEM Shell's (its controls: ${CONTROL}).`)
            if (KIND in a && !CONTROL_KINDS.includes(a[KIND])) problems.push(`${where}: ${KIND}="${a[KIND]}": one of ${CONTROL_KINDS.join(', ')}.`)
            if ((KIND in a || DECOR in a) && (isFrame || isLayer)) problems.push(`${where}: ${KIND} and ${DECOR} go with ${SLOT}.`)
            if (DECOR in a && a[DECOR] !== '' && a[DECOR] !== 'true') problems.push(`${where}: ${DECOR} takes no value (or "true").`)
            const size = a[SIZE] !== undefined ? parseSize(a[SIZE], where, problems) : null
            const slice = a[SLICE] !== undefined ? parseSlice(a[SLICE], where, problems) : null
            if (slice && !isFrame) problems.push(`${where}: ${SLICE} is a frame's (${FRAME}).`)
            tag.slot = {
                name: slotName, kind: isFrame ? 'frame' : 'image', label: label(a[LABEL], where, problems),
                min: size?.min ?? null, max: size?.max ?? null, slice: isFrame ? slice : null,
                // NEW (T3)
                control: null, as: KIND in a && CONTROL_KINDS.includes(a[KIND]) ? a[KIND] : null, layer: isLayer, decor: isLayer || DECOR in a,
                states: statesHere, interactive: actedOn(node),   // NEW (G3)
                shownWith: shownWith ?? null,   // NEW (R2)
            }
        } else if (!(CONTROL in a)) {
            // CHANGED (G3): a label names an element declaring states too
            for (const k of [SIZE, SLICE, KIND, DECOR]) if (k in a) problems.push(`${where}: ${k} without ${SLOT} or ${FRAME}.`)
            if (LABEL in a) { if (!(STATES in a)) problems.push(`${where}: ${LABEL} without ${SLOT}, ${FRAME} or ${STATES}.`); else label(a[LABEL], where, problems) }
        }
        // REMOVED (R2): a variant's option tags. A variant is declared in <style skin> (@variant) and rendered with v-if
        // on useGemContext().variant.<name> (GEM Shell's choice): the option not chosen isn't in the DOM
        for (const k of [VARIANT, OPTION, VARIANT_LABEL]) if (k in a)
            problems.push(`${where}: ${k} is gone: declare the variant in <style skin> (@variant <name> "<Label>": <option> "<Label>", ...) and render its options with v-if on useGemContext().variant.<name>.`)
        if (tag.slot) tags.push(tag)
        return inside
    }

    walk(ast, [], null, null)
    popoverSlots(source, shortName, declared, tags, problems)
    return { tags, problems }
}

/**
 * NEW (2026-12-07): a script file's skin tags (a .ts beside the components): only the slots a popover's frame wears,
 * named in its openPopover({ skin }) (GEM YT opens its toolbar panel from use/toolbar.ts).
 */
export function scriptSkinTagsOf(source, file, root = process.cwd(), declared = new Map()) {
    const tags = [], problems = []
    if (!/\bskin\s*:\s*\{/.test(source)) return { tags, problems }
    const shortName = path.relative(root, file).split(path.sep).join('/')
    popoverSlots(source, shortName, declared, tags, problems)
    return { tags, problems }
}

/**
 * NEW (2026-12-07; GEM Shell's claude/shell-changes-2026-12-07-popover-frame-skin.md): the slots a popover's frame wears,
 * named in the script (ui.openPopover({ …, skin: { frame: '<slot>', title: '<slot>' } })): GEM Shell tags its dialog and
 * title bar with them, so they count as tagged here. Written as is (string literals), like a template's tags.
 */
export function popoverSlots(source, shortName, declared, tags, problems) {
    const script = source.replace(/<style\b[\s\S]*?<\/style>/gi, m => m.replace(/[^\n]/g, ' ')).replace(/<template\b[\s\S]*?<\/template>/i, m => m.replace(/[^\n]/g, ' '))
    const lineAt = (i) => script.slice(0, i).split('\n').length
    for (const m of script.matchAll(/\bskin\s*:\s*\{([^{}]*)\}/g)) {
        for (const f of m[1].matchAll(/\b(frame|title)\s*:\s*(?:'([^']*)'|"([^"]*)"|([^,\s}]+))/g)) {
            const where = `${shortName}:${lineAt(m.index + m[0].indexOf(f[0]))} openPopover skin.${f[1]}`
            const name = f[2] ?? f[3]
            if (name === undefined) { problems.push(`${where}: write the slot's name as is ('<slot>'): GEM Shell can only follow what the build read.`); continue }
            if (!SLOT_NAME.test(name) || name.startsWith('gem-')) { problems.push(`${where}: "${name}" isn't one of your skin's names ([a-z][a-z0-9-]).`); continue }
            const decl = declared.get(name)
            tags.push({ where, popover: true, slot: { name, kind: 'image', label: decl?.label ?? null, min: null, max: null, slice: null,
                control: null, as: null, layer: false, decor: false, states: (decl?.states ?? []).map(s => ({ ...s, on: null })), interactive: false, shownWith: null } })
        }
    }
}

/** NEW (G3): data-gem-skin-states="<name>[=<label>], ...": [{ name, label }]. */
function parseStates(text, where, problems) {
    const out = []
    for (const part of text.split(',').map(s => s.trim()).filter(Boolean)) {
        const eq = part.indexOf('=')
        const name = (eq < 0 ? part : part.slice(0, eq)).trim(), text = eq < 0 ? undefined : part.slice(eq + 1).trim()
        if (!SKIN_NAME.test(name)) { problems.push(`${where}: ${STATES}: "${name}" isn't a state name ([a-z][a-z0-9-], 40 at most).`); continue }
        if (BUILT_IN_STATES.includes(name)) { problems.push(`${where}: ${STATES}: "${name}" is a built-in state (${BUILT_IN_STATES.join(', ')}): GEM Shell follows it already.`); continue }
        if (out.some(s => s.name === name)) { problems.push(`${where}: ${STATES}: "${name}" is written twice.`); continue }
        out.push({ name, label: label(text, where, problems) })
    }
    if (!out.length && !problems.length) problems.push(`${where}: ${STATES} names no state: "<name>[=<label>], ...".`)
    if (out.length > MAX_ELEMENT_STATES) problems.push(`${where}: ${STATES}: ${MAX_ELEMENT_STATES} states an element at most.`)
    return out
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
/** CHANGED (R2): <declared>, the variants the <style skin> blocks declare (tools/skin-blocks.mjs: name -> { label, options: [{ id, label }], where }). */
/** CHANGED (2026-12-01): <declaredSlots>, the blocks' @slot: one never tagged stops the build (a name mistyped). */
/** CHANGED (2026-12-02): <declaredValues>, the blocks' @values (yes / no values are every slot's states too; `values`). */
export function manifestOf(tagsById, ids, pointSkins = { points: new Map(), problems: [] }, declared = new Map(), declaredSlots = new Map(), declaredValues = new Map()) {
    const problems = [...pointSkins.problems], slots = new Map()
    const variants = new Map([...declared].map(([n, v]) => [n, { label: v.label, options: v.options.map(o => o.id), labels: Object.fromEntries(v.options.map(o => [o.id, o.label])), where: v.where }]))
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    for (const id of ids) {
        const found = tagsById.get(id)
        if (!found) continue
        problems.push(...found.problems)
        for (const t of found.tags) {
            if (t.slot) {
                const s = t.slot, had = slots.get(s.name)
                if (!had) slots.set(s.name, { ...s, states: [...(s.states ?? [])], where: t.where })   // CHANGED (G3): its own list
                else {
                    // NEW (R2): shown with one option only when every place it's written is
                    if (JSON.stringify(had.shownWith ?? null) !== JSON.stringify(s.shownWith ?? null)) had.shownWith = null
                    if (had.kind !== s.kind) problems.push(`${t.where}: "${s.name}" is ${article(s.kind)} here, ${article(had.kind)} at ${had.where}.`)
                    // NEW (G3): the states of every place it's written, its own first; acted on anywhere: acted on
                    for (const st of s.states ?? []) if (!had.states.some(x => x.name === st.name)) had.states.push(st)
                    had.interactive ||= !!s.interactive
                    // NEW (T3): a layer, a decoration and a control's kind are the slot's, the same everywhere
                    // NEW (2026-12-02): an area's own controls: the area, the same everywhere (a slot named <area>-<kind> by hand clashes)
                    if ((had.within ?? null) !== (s.within ?? null)) problems.push(`${t.where}: "${s.name}" is ${s.within ? `the area ${s.within}'s own controls` : 'a slot of its own'} here, and ${had.within ? `the area ${had.within}'s own controls` : 'a slot of its own'} at ${had.where}: rename one.`)
                    for (const k of ['layer', 'decor', 'as']) if ((had[k] ?? null) !== (s[k] ?? null) && !(k === 'decor' && s.layer)) problems.push(`${t.where}: "${s.name}"'s ${k === 'as' ? KIND : k === 'layer' ? LAYER : DECOR} differs from ${had.where}'s: the same on every element of one slot.`)
                    for (const k of ['label', 'min', 'max', 'slice']) {
                        if (s[k] === null) continue
                        if (had[k] === null) had[k] = s[k]
                        else if (!same(had[k], s[k])) problems.push(`${t.where}: "${s.name}"'s ${k} differs from ${had.where}'s: write it once, or the same.`)
                    }
                }
            }

        }
    }
    // NEW (2026-12-01): the sub-slots: each takes its parent's kind, control likeness, states and acted-on; a parent no
    // element carries is declared from its sub-slots (its label from @slot, else its name in words)
    for (const [name, s] of [...slots]) {
        const p = parentOf(name)
        if (!p) continue
        let parent = slots.get(p)
        if (!parent) {
            const d = declaredSlots.get(p)
            parent = { ...s, label: d?.label ?? null, states: [...(s.states ?? [])], shownWith: s.shownWith ?? null, where: s.where, implied: true }
            slots.set(p, parent)
            continue
        }
        if (parent.implied) {   // several sub-slots: what any of them is, the parent is
            for (const st of s.states ?? []) if (!parent.states.some(x => x.name === st.name)) parent.states.push(st)
            parent.interactive ||= !!s.interactive
            if (JSON.stringify(parent.shownWith ?? null) !== JSON.stringify(s.shownWith ?? null)) parent.shownWith = null
            continue
        }
        if (parent.kind !== s.kind) problems.push(`${s.where}: "${name}" is ${article(s.kind)}, its parent "${p}" ${article(parent.kind)} (${parent.where}).`)
        for (const k of ['layer', 'as']) if ((parent[k] ?? null) !== (s[k] ?? null) && s[k]) problems.push(`${s.where}: "${name}"'s ${k === 'as' ? KIND : LAYER} differs from its parent "${p}"'s: a sub-slot is its parent's kind.`)
    }
    for (const [name, s] of slots) {
        const p = parentOf(name)
        if (!p) continue
        const parent = slots.get(p)
        s.as = parent.as; s.layer = parent.layer; s.decor = parent.decor || s.decor; s.control = parent.control
        s.interactive = !!(s.interactive || parent.interactive)
        const states = [...(parent.states ?? [])]
        for (const st of s.states ?? []) if (!states.some(x => x.name === st.name)) states.push(st)
        s.states = states
    }
    // NEW (2026-12-01): a slot declared (@slot) that no element carries (a sub-slot's parent is carried by it)
    for (const [name, d] of declaredSlots) if (!slots.has(name)) problems.push(`${d.where}: @slot ${name}: no element is tagged ${SLOT}="${name}" (nor ${FRAME}, ${LAYER}).`)
    // NEW (2026-12-02): the areas owning their controls (each a slot here): a control's untagged elements inside them aren't GEM Shell's
    const areas = [...declaredSlots].filter(([n, d]) => d.ownControls && slots.has(n)).map(([n]) => n)
    for (const s of slots.values()) if (s.control && areas.length) s.except = areas
    const layers = [...slots.values()].filter(s => s.layer).length   // NEW (T3)
    // NEW (G3): the widget's own states, 24 names at most (16 until 2026-12-07)
    const stateNames = new Set([...slots.values()].flatMap(s => (s.states ?? []).map(x => x.name)))
    if (stateNames.size > MAX_WIDGET_STATES) problems.push(`${stateNames.size} states of your own (${STATES}: ${[...stateNames].join(', ')}): ${MAX_WIDGET_STATES} at most.`)
    if (layers > MAX_LAYERS) problems.push(`${layers} layer slots (${LAYER}): ${MAX_LAYERS} at most.`)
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
        // NEW (T3): only when set (a slot without them is as before)
        if (s.control) o.control = s.control
        if (s.as) o.as = s.as
        if (s.within) o.within = s.within   // NEW (2026-12-02)
        if (s.except?.length) o.except = s.except
        if (s.layer) o.layer = true
        if (s.decor && !s.layer) o.decor = true
        // NEW (G3)
        if (s.states?.length) o.states = s.states.map(x => { const st = { name: x.name }; if (x.label) st.label = x.label; if (x.on) st.on = x.on; return st })
        if (s.interactive) o.interactive = true
        // NEW (R2): the variant option it's shown with (v-if on the context's variant): { variant, is }
        const w = s.shownWith
        if (w && variants.has(w.variant)) {
            const opts = variants.get(w.variant).options
            const is = w.is ?? (opts.length === 2 ? opts.find(o => o !== w.not) : undefined)
            if (is && opts.includes(is)) o.when = { variant: w.variant, is }
        }
        return o
    }
    const out = { v: 1, slots: {}, variants: {} }
    for (const [name, s] of slots) out.slots[name] = slotOut(s)
    // NEW (2026-12-02): the values the widget exposes; a yes / no one is a state of every slot (set on the widget's
    // root or an element around it: v-gem-values), unless the slot declares one of that name itself
    if (declaredValues.size) {
        out.values = {}
        for (const [name, v] of declaredValues) out.values[name] = { label: v.label, kind: v.kind, min: v.min, max: v.max }
        for (const o of Object.values(out.slots)) for (const [name, v] of declaredValues) {
            if (v.kind !== 'yes-no' || (o.states ?? []).some(s => s.name === name)) continue
            if ((o.states?.length ?? 0) >= MAX_ELEMENT_STATES) { problems.push(`@values ${name}: a slot has ${MAX_ELEMENT_STATES} states at most.`); continue }
            ;(o.states ??= []).push({ name, label: v.label, on: 'the widget' })
        }
        if (problems.length) throw new SkinTagError(`the skin tags (README, "Skins"):\n  ${problems.join('\n  ')}`)
    }
    for (const [name, v] of variants) out.variants[name] = { label: v.label, options: v.options, labels: v.labels }   // CHANGED (R2): declared, with its options' labels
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
export function skinManifest({ root = process.cwd(), entry = null, declared = () => undefined, slots = () => undefined, values = () => undefined, hasLook = () => true, family = () => null } = {}) {   // CHANGED (2026-12-03): family, the <style skin> blocks' @family   // CHANGED (2026-12-02): hasLook, whether the widget has a <style skin> block (its untagged controls count only then)   // CHANGED (2026-12-02): values, the @values   // CHANGED (R2): declared, the <style skin> blocks' variants; (2026-12-01) slots, their @slot
    const tagsById = new Map()
    let manifest = null
    return {
        name: 'gem-skin-manifest',
        enforce: 'pre',
        apply: 'build',
        buildStart() { manifest = null },
        transform(code, id) {
            if (id.includes('\0') || id.includes('?') || id.includes('node_modules')) return null
            // NEW (2026-12-07): a script's popover skin slots (openPopover({ skin }) outside a component)
            if (id.endsWith('.ts')) { const t = scriptSkinTagsOf(code, id, root, slots() ?? new Map()); if (t.tags.length || t.problems.length) tagsById.set(id, t); return null }
            if (!id.endsWith('.vue')) return null
            tagsById.set(id, skinTagsOf(code, id, root, slots() ?? new Map()))   // CHANGED (2026-12-01): the @slot
            return null
        },
        generateBundle(_options, bundle) {
            const ids = []
            for (const out of Object.values(bundle)) if (out.type === 'chunk') ids.push(...out.moduleIds)
            // NEW (2026-12-02): a widget without a look: its untagged controls aren't GEM Shell's (only tagged ones)
            const counted = hasLook() ? tagsById : new Map([...tagsById].map(([id, t]) => [id, { ...t, tags: t.tags.filter(x => !x.inferred) }]))
            try { manifest = manifestOf(counted, ids, entry ? pointSkinsOf(entry, root) : undefined, declared() ?? new Map(), slots() ?? new Map(), values() ?? new Map()) }
            catch (e) { this.error(e instanceof SkinTagError ? e.message : String(e?.message ?? e)) }
            // NEW (2026-12-03; GEM Shell's Backend/Core/WidgetSkinManifest.cs family): its skin family
            if (manifest && family()) manifest.family = family()
        },
        manifest: () => manifest,
    }
}
