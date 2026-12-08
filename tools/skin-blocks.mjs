// tools/skin-blocks.mjs
//
// NEW (2026-11-30, GEM Shell Session O, R2; GEM Shell's claude/widget-contract-refactor-design.md 3.4): A WIDGET'S LOOK
// IN ITS COMPONENTS. Each .vue file of the widget may hold one <style skin> block beside its <style scoped>: the
// look a skin may change, written in skin.css's language (tools/skin-css.mjs: slots, states, decorations, fonts, @size,
// @context), plus the widget's DECLARATIONS:
//
//   @colours <group> "<Label>" [at(<selector>, ...)] [glass | glass(<value>)] [when(<variant> <option>)] {
//       <name> "<Label>": [fill | control | decor] <designed> [on(<value>)] [when(<variant> <option>)];
//       <name> "<Label>": ratio of(radius) <number>;
//   }
//       <name> "<Label>": data;
//       NEW (2026-12-01; GEM Shell's claude/skin-api-pain-points-design.md, the gaps log): a COLOUR FROM DATA, one the
//       widget gives per element from its data (a page's colour the user picked: style="--my-page: …" on the element):
//       not in Customize (neither the user nor a theme sets it), but skin rules use it like any other (var(--my-page)).
//       a group of colours the user and skins change (was entry.ts `customize`): <designed> is theme(<palette key>)
//       or var(--gex-...), or NEW (2026-12-01; GEM Shell's claude/skin-api-pain-points-design.md 3) a colour of its own
//       (#rgb, #rrggbb, #rrggbbaa: the same in every theme, a brass gauge's, a series'); on(<value>) the colour it's read on (textOn); at() the group's elements (marks: inspect,
//       and its glass); glass: the group's elements can be glass (glass(<value>): tinted by that value);
//       when(<variant> <option>): its colours count only while that option shows (else read from their uses, below);
//       on a colour (R4, Drives): that colour only (a colour used in scoped CSS under a v-if: no skin rule to read)
//   @slot <name> "<Label>" [states(<state> "<Label>", ...)];
//   NEW (2026-12-02; GEM Shell's claude/widget-values-design.md): the values the widget exposes (v-gem-values sets them):
//   @values <group> "<Label>" { <name> "<Label>": yes/no; <name> "<Label>": <min> to <max>; }
//   A yes / no value is a state too (every slot's: :<name>), and 0 / 1 in from(); a number is used with from().
//       NEW (2026-12-01; GEM Shell's claude/skin-api-pain-points-design.md 2): a slot's label and the widget's own states
//       it can be in, written once here: its elements carry only data-gem-skin="<name>" (and :data-gem-state, the
//       states it's in now). As if written on each of its tags (tools/skin-manifest.mjs): the states reach the slots
//       inside it too. A tag may still say them, the same; a slot declared and never tagged stops the build.
//   @variant <name> "<Label>": <option> "<Label>", <option> "<Label>"[, ...];
//       a variant (was the data-gem-skin-variant tags): its options, the first the default. The widget renders the
//       one its skin chose: v-if on useGemContext().variant.<name> (GEM Shell's single source of truth)
//
//   NEW (2026-12-03, GEM Shell's libraries batch 2; claude/shell-changes-2026-12-03-skin-family.md):
//   @family <name>;
//       the SKIN FAMILY the widget belongs to (one name, as a slot's): every widget of a family wears the others' skins
//       on GEM Shell's Skins page ("From the <widget>"), their slots matched by name. Written in a shared library's
//       block, it holds for every widget wearing that library's look (the Game Shop and the Video Club: gem-store).
//   NEW (2026-12-04, GEM Shell's libraries batch 3):
//   @look <library>;
//       the widget WEARS A SHARED LIBRARY'S LOOK: that library's <style skin> blocks are its own too, drawn under its
//       own (the library's first: a widget's rule is drawn over its library's, as CSS does). Only in a widget's block,
//       for a library it imports (@shared/<library>). A widget importing a library without it takes the library's
//       code and styles, not its look (GEM YT: library-ui's lists).
//
// The build (tools/widget.mjs, skinBlocks plugin):
//   - reads every .vue file of the widget's folder (tests/ and node_modules/ apart) for its <style skin> block;
//   - NEW (2026-12-03): and of every shared library the widget imports (@shared/<name>, and the libraries those use)
//     whose look it wears (CHANGED 2026-12-04: @look <library>; in one of its blocks): one source for the Game Shop's
//     and the Video Club's; its pictures and fonts are files of the library's folder;
//   - takes the blocks out of the components (their lines kept blank: the template's lines don't move): they are the
//     build's, not the browser's;
//   - gives entry.ts its `customize` (from the @colours; entry.ts writes none any more), each value's enabledWhen
//     read here: a colour whose every use (var(--my-<name>) in a skin rule) is a slot shown with one option only
//     counts while that option shows;
//   - the variants and the blocks go to the skin manifest (tools/skin-manifest.mjs) and the default skin
//     (tools/default-skin.mjs).
// CHANGED (2026-12-07): GEM Shell carries COPIES of the skin tools (this file, skin-css.mjs, skin-manifest.mjs,
// default-skin.mjs, font-facts.mjs, libs.mjs) for GEM Forge's build (UserInterface/src/widgets/dev/skins, their Node
// imports shimmed there): copy them there again, unchanged, when they change here.
import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'vue/compiler-sfc'
import postcss from 'postcss'
import { closure, LibraryError } from './libs.mjs'   // NEW (2026-12-03): the shared libraries' looks
const SKIN_NAME = /^[a-z][a-z0-9-]{0,39}$/
const MAX_GROUPS = 20, MAX_VALUES = 40
// FIX (R3, 2026-11-30): a block starts a line, as an SFC's blocks do (a comment naming "<style skin>" isn't one)
const BLOCK = () => /^<style(\s[^>]*)?\bskin\b[^>]*>([\s\S]*?)^<\/style>/gim

export class SkinBlockError extends Error {
    constructor(problems) { super(problems.join('\n')); this.problems = problems }
}

/** The .vue files of <dir> (its tests/ and node_modules/ apart), in a stable order. */
export function vueFilesOf(dir) {
    const out = []
    const walk = (d) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            if (e.isDirectory()) { if (e.name !== 'tests' && e.name !== 'node_modules' && !e.name.startsWith('.')) walk(path.join(d, e.name)) }
            else if (e.name.endsWith('.vue')) out.push(path.join(d, e.name))
        }
    }
    walk(dir)
    return out
}

/**
 * NEW (2026-12-03): the folders of the shared libraries <dir>'s widget imports (@shared/<name> in its files, and the
 * libraries those use), checked as the build checks them.
 */
export function libraryDirsOf(dir, root = process.cwd()) {
    const names = new Set()
    const walk = (d) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            if (e.isDirectory()) { if (e.name !== 'tests' && e.name !== 'node_modules' && e.name !== 'preview' && !e.name.startsWith('.')) walk(path.join(d, e.name)) }
            else if (/\.(vue|ts|js|mjs)$/.test(e.name)) {
                const text = fs.readFileSync(path.join(d, e.name), 'utf8')
                for (const m of text.matchAll(/['"`]@shared\/([a-z0-9]+(?:-[a-z0-9]+)*)['"`/]/g)) names.add(m[1])
            }
        }
    }
    walk(dir)
    const dirs = new Map()
    for (const n of [...names].sort()) {
        try { for (const [k, lib] of closure(root, n)) dirs.set(k, lib.dir) }
        catch (e) { if (!(e instanceof LibraryError)) throw e }   // the libraries' own check says it (tools/libs.mjs)
    }
    return [...dirs.values()]
}

/**
 * Each <style skin> block of <dir>'s components: [{ file (short), content, line (its first line in the file), dir (the
 * folder its pictures and fonts are files of: the widget's, or NEW 2026-12-03 a shared library's) }]. <libraryDirs>:
 * the shared libraries the widget imports (libraryDirsOf): CHANGED (2026-12-04) the blocks of those it wears (@look
 * <library>; in one of its own blocks) are its too, collected first (the widget's rules are drawn over its libraries').
 */
export function skinBlocksOf(dir, root = process.cwd(), libraryDirs = []) {
    const blocks = [], problems = []
    const read = (files) => {
        const out = []
        for (const [file, owner] of files) {
            const source = fs.readFileSync(file, 'utf8')
            const short = path.relative(root, file).split(path.sep).join('/')
            let descriptor
            try { descriptor = parse(source, { filename: file }).descriptor } catch (e) { problems.push(`${short}: ${e.message}`); continue }
            const skins = descriptor.styles.filter(s => s.attrs.skin)
            if (skins.length > 1) problems.push(`${short}: ${skins.length} <style skin> blocks: one a component.`)
            for (const s of skins) {
                if (s.scoped || s.module || (s.lang && s.lang !== 'css')) problems.push(`${short}:${s.loc.start.line}: <style skin> is plain (no scoped, module or lang): GEM Shell draws it.`)
                out.push({ file: short, content: s.content, line: s.loc.start.line, dir: owner })
            }
        }
        return out
    }
    // CHANGED (2026-12-04): the widget's blocks say which libraries' looks it wears (@look <library>;); those
    // libraries' blocks come first, the widget's after: a widget's rule is drawn over its library's (as CSS: the
    // later wins), so a shop gives the shared store its own wall, floor and materials
    const own = read(vueFilesOf(dir).map(f => [f, dir]))
    const worn = []
    for (const b of own) {
        for (const m of b.content.matchAll(/@look\s+([^;{}]*);/g)) {
            const name = m[1].trim(), line = b.line + b.content.slice(0, m.index).split('\n').length - 1
            const lib = libraryDirs.find(d => path.basename(d) === name)
            if (!lib) problems.push(`${b.file}:${line}: @look ${name}: the widget imports no shared library "${name}" (@shared/${name}).`)
            else if (!worn.includes(lib)) worn.push(lib)
        }
    }
    for (const lib of worn) {
        const theirs = read(vueFilesOf(lib).map(f => [f, lib]))
        for (const b of theirs) if (/@look\s/.test(b.content)) problems.push(`${b.file}: @look is a widget's (a library's look is the widgets' wearing it).`)
        if (!theirs.length) problems.push(`shared/${path.basename(lib)}: @look ${path.basename(lib)}: the library has no <style skin> block.`)
        blocks.push(...theirs)
    }
    blocks.push(...own)
    if (fs.existsSync(path.join(dir, 'skin.css')))
        problems.push(`${path.relative(root, path.join(dir, 'skin.css')).split(path.sep).join('/')}: a widget's look lives in its components now (<style skin>, README "Writing a widget's look"): move it there.`)
    if (problems.length) throw new SkinBlockError(problems)
    return blocks
}

/** <source> (a .vue file) without its <style skin> blocks, their lines kept blank. */
export function stripSkinBlocks(source) {
    return source.replace(BLOCK(), m => m.replace(/[^\n]/g, ''))
}

/**
 * The declarations of <blocks>: { customize (entry.ts's shape, enabledWhen not yet read), values (name -> kind, for
 * skin-css.mjs), groups (ids), variants (name -> { label, options: [{ id, label }], where }), uses (name -> slots
 * whose skin rules use var(--my-<name>)), problems }.
 */
export function declarationsOf(blocks) {
    const customize = [], values = new Map(), groups = new Set(), variants = new Map(), uses = new Map(), problems = []
    const slots = new Map()   // NEW (2026-12-01): @slot, name -> { label, states: [{ name, label }], where }
    const dataColours = new Set()   // NEW (2026-12-01): the colours from data (<name> "<Label>": data;)
    const widgetValues = new Map()   // NEW (2026-12-02): @values, name -> { label, kind: 'yes-no' | 'number', min, max, group, where }
    let family = null, familyAt = null   // NEW (2026-12-03): @family
    const quoted = (s) => /"([^"]{1,60})"/.exec(s ?? '')?.[1] ?? null
    for (const b of blocks) {
        let root
        try { root = postcss.parse(b.content, { from: b.file }) }
        catch (e) { problems.push(`${b.file}:${b.line + (e.line ?? 1) - 1}: ${e.reason ?? e.message}`); continue }
        const at = (node) => `${b.file}:${b.line + (node.source?.start?.line ?? 1) - 1}`
        root.each(node => {
            if (node.type === 'atrule' && node.name === 'colours') colours(node, at)
            else if (node.type === 'atrule' && node.name === 'variant' && node.params.includes(':')) variant(node, at)
            else if (node.type === 'atrule' && node.name === 'slot') slot(node, at)   // NEW (2026-12-01)
            else if (node.type === 'atrule' && node.name === 'values') valuesBlock(node, at)   // NEW (2026-12-02)
            else if (node.type === 'atrule' && node.name === 'family') {   // NEW (2026-12-03)
                const name = node.params.trim()
                if (!SKIN_NAME.test(name)) problems.push(`${at(node)}: @family <name>; (a name as a slot's: [a-z][a-z0-9-], 40 at most).`)
                else if (family && family !== name) problems.push(`${at(node)}: @family ${name}: the widget is in "${family}" already (${familyAt}): one family.`)
                else { family = name; familyAt ??= at(node) }
            }
        })
        // which slots use which colour (a rule's selectors: <slot>[:state][::part])
        root.walkRules(rule => {
            if (rule.parent?.type === 'atrule' && (rule.parent.name === 'colours' || rule.parent.name === 'values')) return
            const slots = rule.selectors.map(s => /^([a-z][a-z0-9-]*)/.exec(s.trim())?.[1]).filter(Boolean)
            const inRoot = rule.selectors.some(s => s.trim() === ':root')
            rule.walkDecls(d => {
                for (const m of d.value.matchAll(/var\(\s*--my-([a-z][a-z0-9-]*)/g)) {
                    if (!uses.has(m[1])) uses.set(m[1], new Set())
                    if (inRoot) uses.get(m[1]).add(':root')
                    for (const s of slots) uses.get(m[1]).add(s)
                }
            })
        })
    }

    function colours(node, at) {
        const where = at(node)
        const m = /^([a-z][a-z0-9-]*)\s+"([^"]{1,60})"\s*(.*)$/.exec(node.params.trim())
        if (!m) { problems.push(`${where}: @colours <group> "<Label>" [at(<selector>, ...)] [glass | glass(<value>)] { ... }.`); return }
        const [, id, label, rest] = m
        if (groups.has(id)) { problems.push(`${where}: the group "${id}" is declared twice.`); return }
        if (groups.size >= MAX_GROUPS) { problems.push(`${where}: ${MAX_GROUPS} colour groups at most.`); return }
        groups.add(id)
        const marks = /\bat\(([^)]*)\)/.exec(rest)?.[1].split(',').map(s => s.trim()).filter(Boolean) ?? []
        for (const mk of marks) if (/[{};@<>\\]/.test(mk) || mk.length > 200) problems.push(`${where}: at(${mk}): a plain selector of the widget's elements.`)
        const glass = /\bglass(?:\(\s*([a-z][a-z0-9-]*)\s*\))?/.exec(rest)
        const group = { id, label, marks, values: [] }
        const when = /\bwhen\(\s*([a-z][a-z0-9-]*)\s+([a-z][a-z0-9-]*)\s*\)/.exec(rest)
        if (when) group.when = { variant: when[1], is: when[2] }   // the build's (customizeWithWhen), not GEM Shell's
        if (glass) group.surface = glass[1] ? `--my-${glass[1]}` : true
        for (const d of node.nodes ?? []) {
            if (d.type === 'comment') continue
            const w = at(d)
            if (d.type !== 'decl') { problems.push(`${w}: a colour is <name> "<Label>": <what>;`); continue }
            const name = d.prop.trim()
            if (!SKIN_NAME.test(name)) { problems.push(`${w}: "${name}" isn't a colour name ([a-z][a-z0-9-]).`); continue }
            if (values.has(name)) { problems.push(`${w}: the colour "${name}" is declared twice (one name in the widget).`); continue }
            if (group.values.length >= MAX_VALUES) { problems.push(`${w}: ${MAX_VALUES} colours a group at most.`); continue }
            const vLabel = quoted(d.raws.between) ?? name.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase())
            const words = d.value.trim()
            const v = { name, label: vLabel }
            // NEW (2026-12-01): a colour from data (the widget sets it per element): known to the skin rules, not in Customize
            if (/^data$/.test(words)) { values.set(name, 'colour'); dataColours.add(name); continue }
            const ratio = /^ratio\s+of\(\s*radius\s*\)\s+([0-9.]+)$/.exec(words)
            if (ratio) { Object.assign(v, { kind: 'ratio', of: 'radius', designed: Number(ratio[1]) }); values.set(name, 'ratio') }
            else {
                // CHANGED (2026-12-01): or a colour of its own, #hex (hex)
                const mm = /^(?:(fill|control|decor)\s+)?(theme\(\s*([a-zA-Z][a-zA-Z0-9]*)\s*\)|var\(\s*(--gex-[a-z0-9-]+)\s*\)|(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})))(?:\s+on\(\s*([a-z][a-z0-9-]*)\s*\))?(?:\s+when\(\s*([a-z][a-z0-9-]*)\s+([a-z][a-z0-9-]*)\s*\))?$/.exec(words)
                if (!mm) { problems.push(`${w}: ${name}: [fill | control | decor] theme(<palette key>) | var(--gex-...) | #rrggbb [on(<colour>)] [when(<variant> <option>)], or ratio of(radius) <number>.`); continue }
                const [, kind, , key, gex, hex, on, wVar, wIs] = mm
                v.designed = key ?? gex ?? hex.toLowerCase()
                if (kind) v.kind = kind
                if (on) v.textOn = on
                if (wVar) v.when = { variant: wVar, is: wIs }   // R4: the build's (customizeWithWhen), not GEM Shell's
                values.set(name, kind === 'fill' ? 'fill' : 'colour')
            }
            group.values.push(v)
        }
        if (group.values.length) customize.push(group)   // CHANGED (2026-12-01): a group of colours from data only isn't Customize's
    }

    /** NEW (2026-12-01): @slot <name> "<Label>" [states(<state> "<Label>", ...)]; */
    function slot(node, at) {
        const where = at(node)
        if (node.nodes?.length) { problems.push(`${where}: @slot takes no { }: @slot <name> "<Label>" [states(<state> "<Label>", ...)] [controls(own)];`); return }
        // CHANGED (2026-12-02; GEM Shell's claude/widget-boilerplate-design.md 1): controls(own), an area owning its controls
        const m = /^([a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)?)\s+"([^"]{1,40})"\s*(?:states\((.*?)\))?\s*(controls\(\s*own\s*\))?\s*$/s.exec(node.params.trim())
        if (!m) { problems.push(`${where}: @slot <name> "<Label>" [states(<state> "<Label>", ...)] [controls(own)]; (a label 1-40 characters)`); return }
        const [, name, label, list, ownControls] = m
        if (ownControls && name.includes('.')) { problems.push(`${where}: controls(own) is an area's: a slot, not a sub-slot.`); return }
        if (slots.has(name)) { problems.push(`${where}: the slot "${name}" is declared twice.`); return }
        const states = []
        if (list !== undefined) {
            for (const part of list.split(',').map(s => s.trim()).filter(Boolean)) {
                const s = /^([a-z][a-z0-9-]*)(?:\s+"([^"]{1,40})")?$/.exec(part)
                if (!s || !SKIN_NAME.test(s[1])) { problems.push(`${where}: "${part}": a state is <name> "<Label>".`); continue }
                if (states.some(x => x.name === s[1])) { problems.push(`${where}: the state "${s[1]}" is written twice.`); continue }
                states.push({ name: s[1], label: s[2] ?? null })
            }
            if (!states.length) problems.push(`${where}: states() names no state.`)
        }
        slots.set(name, { label, states, where, ownControls: !!ownControls })   // CHANGED (2026-12-02): ownControls
    }

    /** NEW (2026-12-02): @values <group> "<Label>" { <name> "<Label>": yes/no | <min> to <max>; ... } */
    function valuesBlock(node, at) {
        const where = at(node)
        const m = /^([a-z][a-z0-9-]*)\s+"([^"]{1,60})"$/.exec(node.params.trim())
        if (!m) { problems.push(`${where}: @values <group> "<Label>" { <name> "<Label>": yes/no; <name> "<Label>": <min> to <max>; }`); return }
        for (const d of node.nodes ?? []) {
            const dw = at(d)
            if (d.type !== 'decl') { if (d.type !== 'comment') problems.push(`${dw}: @values holds values: <name> "<Label>": yes/no | <min> to <max>;`); continue }
            // postcss reads `name "Label": …` as the property `name`, the label in what's between (as @colours)
            const nm = [null, d.prop.trim(), quoted(d.raws.between)]
            if (!SKIN_NAME.test(nm[1]) || !nm[2]) { problems.push(`${dw}: a value is <name> "<Label>": yes/no | <min> to <max>;`); continue }
            if (widgetValues.has(nm[1]) || values.has(nm[1])) { problems.push(`${dw}: "${nm[1]}" is declared twice (values and colours share their names: --my-${nm[1]}).`); continue }
            const v = d.value.trim()
            if (v === 'yes/no') { widgetValues.set(nm[1], { label: nm[2], kind: 'yes-no', min: 0, max: 1, group: m[1], where: dw }); continue }
            const r = /^(-?\d+(?:\.\d+)?)\s+to\s+(-?\d+(?:\.\d+)?)$/.exec(v)
            if (!r || Number(r[1]) >= Number(r[2])) { problems.push(`${dw}: ${nm[1]}: yes/no, or <min> to <max> (min below max).`); continue }
            widgetValues.set(nm[1], { label: nm[2], kind: 'number', min: Number(r[1]), max: Number(r[2]), group: m[1], where: dw })
        }
    }

    function variant(node, at) {
        const where = at(node)
        const m = /^([a-z][a-z0-9-]*)\s+"([^"]{1,60})"\s*:\s*(.+)$/.exec(node.params.trim())
        if (!m) { problems.push(`${where}: @variant <name> "<Label>": <option> "<Label>", <option> "<Label>";`); return }
        const [, name, label, list] = m
        if (variants.has(name)) { problems.push(`${where}: the variant "${name}" is declared twice.`); return }
        const options = []
        for (const part of list.split(',').map(s => s.trim()).filter(Boolean)) {
            const o = /^([a-z][a-z0-9-]*)(?:\s+"([^"]{1,60})")?$/.exec(part)
            if (!o || !SKIN_NAME.test(o[1])) { problems.push(`${where}: "${part}": an option is <name> "<Label>".`); continue }
            if (options.some(x => x.id === o[1])) { problems.push(`${where}: the option "${o[1]}" is written twice.`); continue }
            options.push({ id: o[1], label: o[2] ?? o[1].replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()) })
        }
        if (options.length < 2) problems.push(`${where}: a variant has 2 options at least.`)
        if (options.length > 8) problems.push(`${where}: 8 options at most.`)
        variants.set(name, { label, options, where })
    }

    for (const g of customize) for (const v of g.values) if (v.textOn && !values.has(v.textOn)) problems.push(`@colours ${g.id}: ${v.name} on(${v.textOn}): no such colour.`)
    for (const g of customize) if (typeof g.surface === 'string' && !values.has(g.surface.slice(5))) problems.push(`@colours ${g.id}: glass(${g.surface.slice(5)}): no such colour.`)
    for (const g of customize) if (g.when && !variants.get(g.when.variant)?.options.some(o => o.id === g.when.is)) problems.push(`@colours ${g.id}: when(${g.when.variant} ${g.when.is}): no such variant option (@variant).`)
    for (const g of customize) for (const v of g.values) if (v.when && !variants.get(v.when.variant)?.options.some(o => o.id === v.when.is)) problems.push(`@colours ${g.id}: ${v.name} when(${v.when.variant} ${v.when.is}): no such variant option (@variant).`)
    for (const [n] of widgetValues) if (values.has(n)) problems.push(`@values: "${n}" is a colour's name too (they share --my-${n}).`)
    return { customize, values, groups, variants, uses, slots, dataColours, widgetValues, family, problems }   // CHANGED (2026-12-01): slots (@slot), dataColours; (2026-12-02) widgetValues; (2026-12-03) family
}

/**
 * <decls>.customize with each value's enabledWhen: when every slot using it (and nothing in :root) is shown with one
 * option of one variant only (<manifest>'s slots' `when`), it counts while that option shows. A copy: <decls> unchanged.
 */
export function customizeWithWhen(decls, manifest) {
    return decls.customize.map(({ when, ...g }) => ({
        ...g,
        values: g.values.map(({ when: own, ...v }) => {
            if (own) return { ...v, enabledWhen: own }     // R4: the colour says it
            if (when) return { ...v, enabledWhen: when }   // the group says it
            const used = [...(decls.uses.get(v.name) ?? [])]
            if (!used.length || used.includes(':root')) return v
            const whens = used.map(s => manifest?.slots?.[s]?.when ?? null)
            const first = whens[0]
            if (!first || whens.some(w => !w || w.variant !== first.variant || w.is !== first.is)) return v
            return { ...v, enabledWhen: { variant: first.variant, is: first.is } }
        }),
    }))
}

/** entry.ts's source with `customize` given (a placeholder the bundle's is written over): undefined if it can't. */
export const CUSTOMIZE_MARK = '__GEM_SKIN_BLOCKS_CUSTOMIZE__'
export function injectCustomize(code) {
    const m = /export\s+default\s*\{/.exec(code)
    if (!m) return undefined
    return code.slice(0, m.index + m[0].length) + `\n    customize: "${CUSTOMIZE_MARK}",` + code.slice(m.index + m[0].length)
}

/**
 * The Vite plugin: the blocks read at each build's start, taken out of the components, entry.ts given its `customize`
 * (written into the bundle once the manifest is known: generateBundle). <entry>: entry.ts's path; <manifest>: () =>
 * the skin manifest (null until generateBundle). Exposes blocks() and declarations().
 */
export function skinBlocks({ dir, root = process.cwd(), entry, manifest = () => null }) {
    let blocks = [], decls = null, serve = false, libraryDirs = []   // CHANGED (2026-12-03): the shared libraries' folders
    const norm = (p) => path.resolve(p).toLowerCase()
    return {
        name: 'gem-skin-blocks',
        enforce: 'pre',
        configResolved(config) { serve = config.command === 'serve' },
        buildStart() {
            try {
                libraryDirs = libraryDirsOf(dir, root)
                blocks = skinBlocksOf(dir, root, libraryDirs)
                decls = declarationsOf(blocks)
                if (decls.problems.length) throw new SkinBlockError(decls.problems)
            } catch (e) { this.error(e instanceof SkinBlockError ? `the widget's <style skin> blocks:\n  ${e.problems.join('\n  ')}` : String(e?.message ?? e)) }
            for (const f of [dir, ...libraryDirs].flatMap(d => vueFilesOf(d))) this.addWatchFile(f)
        },
        transform(code, id) {
            if (id.includes('\0')) return null
            const file = id.split('?')[0]
            if (file.endsWith('.vue') && !id.includes('?')) {
                if (!BLOCK().test(code)) return null
                // NEW (2026-12-02; GEM Shell's claude/widget-boilerplate-design.md 3): a component outside the widget's
                // folder had its look stripped and never collected, silently: the build says so. CHANGED (2026-12-03):
                // a shared library's the widget imports is collected (buildStart): only another place is refused.
                const within = (d) => { const r = path.relative(d, file); return !!r && !r.startsWith('..') && !path.isAbsolute(r) }
                if (!within(dir) && !libraryDirs.some(within))
                    this.error(`${path.relative(root, file)}: a <style skin> block in a component outside the widget's folder and its shared libraries isn't collected into a skin.`)
                return { code: stripSkinBlocks(code), map: null }
            }
            if (entry && norm(file) === norm(entry)) {
                if (/^\s*customize\s*:/m.test(code)) this.error(`${path.relative(root, entry)}: customize moved to the components' <style skin> (@colours): take it out of entry.ts.`)
                // the preview (serve) has no bundle: the colours as declared (no enabledWhen)
                const out = serve ? injectCustomize(code)?.replace(`"${CUSTOMIZE_MARK}"`, JSON.stringify(decls ? customizeWithWhen(decls, null) : [])) : injectCustomize(code)
                if (out === undefined) this.error(`${path.relative(root, entry)}: write its definition as export default { ... } (the build gives it its colours).`)
                return { code: out, map: null }
            }
            return null
        },
        generateBundle(_o, bundle) {
            const list = JSON.stringify(decls ? customizeWithWhen(decls, manifest()) : [])
            for (const out of Object.values(bundle)) {
                if (out.type !== 'chunk') continue
                out.code = out.code.replace(new RegExp(`(["'\`])${CUSTOMIZE_MARK}\\1`, 'g'), list)
            }
        },
        blocks: () => blocks,
        declarations: () => decls,
    }
}
