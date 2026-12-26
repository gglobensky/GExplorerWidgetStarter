// tools/widget.mjs
//
// THE WIDGET COMMANDS (2026-10-15). One script for every widget: a widget is a folder
// widgets/<type>/ whose name is its type, the id its entry.ts declares (checked on every build).
//
//   npm run build     -- <type> [--no-install] [--sourcemap] [--allow <rule>] [--ignore-type-errors]   (or --all)
//   npm run watch     -- <type> [--no-install] [--ignore-type-errors]   rebuilds (and installs) on save
//   npm run preview   -- <type> [--port <n>] [--text <percent>] widgets/<type>/preview/ with sample data; --text 200:
//                                                              as at 200 % Text size (2026-11-14)
//   npm run test      -- <type>                                widgets/<type>/tests/*.test.ts
//   npm run typecheck -- <type>                                widgets/<type>/tsconfig.json
//   npm run typecheck -- --all                                 every widget; the errors in dist/typecheck/report.txt (2026-11-14)
//   npm run build     -- --lib <name> [--no-install]           every widget using shared/<name> (2026-10-31)
//   npm run test      -- --lib <name>                          shared/<name>/tests/*.test.ts
// (pnpm: pnpm build <type> ...)
//
// THE TYPE CHECK (NEW 2026-12-26, Guillaume: a change not built, or built wrong, should show here, not in GEM): every
// build type-checks the widget first (vue-tsc, widgets/<type>/tsconfig.json, as npm run typecheck). Errors are shown and
// stop the build, unless --ignore-type-errors (shown, then built). --all and --lib check every widget before building
// any. watch checks once, at its start. A widget without a tsconfig.json is said and built.
//
// THE PACKAGING CHECK (2026-10-31, GEM Shell E5e, tools/review.mjs, README "Drawing outside your box"): every build and
// watch first reads the widget's sources for what GEM Shell refuses or changes at run time; an error stops the build
// unless the widget allows that rule with a reason (widgets/<type>/review.allow.json) or the command line does for
// that build (--allow <rule>). The findings: dist/reviews/<type>.json.
//
// SIZES (2026-11-14, GEM Shell A3e, tools/appearance-css.mjs, README "Text sizes and corners"): every style a widget has
// goes through a PostCSS step: px text sizes and corners become sizes that follow the user's Appearance settings (Text
// size, Roundness), the same at 100 %. Authors write plain px. Also in preview.
//
// SKINS (2026-11-26, GEM Shell Session K, W2; tools/skin-manifest.mjs, README "Skins"): the skin tags in the widget's
// templates (data-gem-skin, data-gem-skin-frame, data-gem-skin-variant...) are read on every build and written as the
// first line of index.js, the manifest GEM Shell reads. A tag written wrong stops the build.
//
// NEW (2026-11-29, GEM Shell Session N, DS3; tools/default-skin.mjs, tools/skin-css.mjs, README "Default skin"): A
// DEFAULT SKIN. widgets/<type>/skin.css (and the pictures it names, in skin-assets/ by convention) is compiled into
// dist/runtime-widgets/<type>/default.gemskin beside index.js and installed with it: the skin GEM Shell shows when no
// other is chosen. A mistake in it stops the build with its line. No skin.css: index.js alone, as before.
// CHANGED (2026-11-30, GEM Shell Session O, R2; claude/widget-contract-refactor-design.md 3.4): THE LOOK LIVES IN THE
// COMPONENTS: each .vue file's <style skin> block (tools/skin-blocks.mjs), taken out of the components; its @colours
// are entry.ts's customize (given to it by the build), its @variant declarations the manifest's variants. skin.css and
// entry.ts's customize are gone (the build says so).
//
// NEW (2026-12-01, GEM Shell Session O, P1; claude/plan-2026-12-01-proof-skins.md 3): SKIN FILES. Each
// widgets/<type>/skins/<file>.skin.css (the <style skin> language; its first comment may say "Skin: <name>" and
// "Author: <name>") is built into widgets/<type>/skins/<Name>.<type>.gemskin beside it, on every build: a skin to import
// (GEM Shell's Skins page), written as CSS. It may play the default skin's keyframes. A mistake stops the build.
// NEW (2026-12-13): A THEME'S SKINS. widgets/<type>/theme-skins/<id>.skin.css, the same language, is a skin a GEM Shell
// built-in theme ships (its id: the file's name): built into dist/theme-skins/<id>.gemskin, never beside its source nor
// installed with the widget. It goes into GEM Shell's Defaults/themes/<theme>/skins/<id>.gemskin (copied by hand), and
// GEM Shell installs it with that theme (Core/SkinLibrary.cs, "skins a built-in theme ships").
//
// SKIPPED (2026-11-14, widgets.skip.json): the widgets it lists (deprecated ones, test copies) are left out of --all
// (build, typecheck) and of npm run check:px. Each can still be built by name.
//
// SHARED LIBRARIES (2026-10-31, tools/libs.mjs, README "Shared libraries"): shared/<name>/ with a library.json,
// imported as '@shared/<name>', bundled into each widget using it (written once, built into each).
//
// BUILD: widgets/<type>/entry.ts -> dist/runtime-widgets/<type>/index.js, ONE file: CSS injected
// by the JS, assets and lazy imports inlined (GEM Shell's identity hash covers that file: a widget
// is exactly what was approved). vue and gexplorer/widgets are not bundled: the shell provides
// them at run time (/runtime/vue.js).
// NOTICES (2026-10-16, tools/notices.mjs): the built definition carries `notices`, the licence of
// every npm package bundled into index.js (with its LICENSE / NOTICE text), for GEM Shell's About
// page; the entry's own `notices` (code copied in by hand) are kept first.
//
// INSTALL (unless --no-install): the bundle is copied to each of GEM Shell's runtime-widgets folders this machine lists
// (<folder>/<type>/ then holds exactly index.js), and each copy's SHA-256 is checked.
// CHANGED (2026-11-29, Guillaume: every copy GEM Shell may read from, set in a file; a Debug run paired a new widget
// with its old skin manifest): a LIST, nothing guessed. Where (first found):
//   1. the environment variable GEM_INSTALL_TO: the folders separated by the system's path separator (';' on Windows);
//   2. widget.build.json (this machine's, not committed): { "installTo": ["<runtime-widgets folder>", ...] }
//      (copy widget.build.example.json). Paths absolute, or relative to the starter.
// Each must be a folder named runtime-widgets (else an error: nothing is written elsewhere). One that doesn't exist
// yet (a bin\... output before its first build) is skipped, said in the log; none existing is an error. In GEM Shell's
// checkout: UserInterface/public (what its Release build carries to the app), and for Debug runs the copies its
// backend may read instead (UserInterface/dist, wwwroot, bin/<config>/.../wwwroot: Backend/Core/AppPaths.cs).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { widgetNotices, wrapperEntry } from './notices.mjs'
import { sharedLibraries, widgetsUsing, readLibrary, LibraryError, sharedDir } from './libs.mjs'
import { reviewWidget, describeReview, writeReview, ReviewError, RULES } from './review.mjs'
import { appearanceCss } from './appearance-css.mjs'
import { skinManifest, writeManifestLine, definitionObject } from './skin-manifest.mjs'
import { buildDefaultSkin, buildSkinFile, DefaultSkinError, DEFAULT_SKIN_FILE } from './default-skin.mjs'   // NEW (DS3); (P1) skin files
import { skinBlocks } from './skin-blocks.mjs'   // NEW (R2)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WIDGETS = path.join(ROOT, 'widgets')
const DIST = path.join(ROOT, 'dist', 'runtime-widgets')
const CONFIG = path.join(ROOT, 'widget.build.json')
const CONFIG_KEYS = ['installTo']
const TYPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const require = createRequire(import.meta.url)

class Failure extends Error {}
const fail = (message) => { throw new Failure(message) }
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/')
const log = (message) => console.log(`[widget] ${message}`)

const USAGE = `Usage:
  npm run build     -- <type> [--no-install] [--sourcemap] [--allow <rule>] [--ignore-type-errors]    (or --all)
  npm run watch     -- <type> [--no-install] [--allow <rule>] [--ignore-type-errors]
  npm run preview   -- <type> [--port <n>] [--text <percent>]
  npm run test      -- <type>
  npm run typecheck -- <type>                          (or --all: the errors in dist/typecheck/report.txt)
  npm run build     -- --lib <name> [--no-install]     (every widget using shared/<name>)
  npm run test      -- --lib <name>
  npm run remove    -- <type> [--yes]                  (its builds out of every installTo folder and dist/)
<type>: a folder of widgets/ (its entry.ts declares the same id). <name>: a folder of shared/ (a library).
<rule>: a packaging check rule allowed for this build only (${RULES.map(r => r.id).join(', ')}); to allow one for good,
with its reason: widgets/<type>/review.allow.json.
Every build type-checks first: type errors stop it unless --ignore-type-errors.`

// ── Arguments ──────────────────────────────────────────────────────────────

function parseArgs(argv) {
    const [command, ...rest] = argv
    const opts = { command, type: null, all: false, install: true, sourcemap: false, port: null, text: null, lib: null, allow: [], ignoreTypes: false }
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i]
        if (a === '--no-install') opts.install = false
        else if (a === '--sourcemap') opts.sourcemap = true
        else if (a === '--all') opts.all = true
        else if (a === '--yes') opts.yes = true   // NEW (2026-12-25): remove
        else if (a === '--ignore-type-errors') opts.ignoreTypes = true   // NEW (2026-12-26): build, watch
        else if (a === '--lib') {
            const name = rest[++i]
            if (!name || name.startsWith('-')) fail('--lib: a library name (a folder of shared/).')
            opts.lib = name
        }
        else if (a === '--allow') {
            const rule = rest[++i]
            if (!rule || rule.startsWith('-')) fail(`--allow: a rule (${RULES.map(r => r.id).join(', ')}).`)
            opts.allow.push(rule)
        }
        else if (a === '--port') {
            const n = Number(rest[++i])
            if (!Number.isInteger(n) || n < 1 || n > 65535) fail('--port: a port number (1-65535).')
            opts.port = n
        }
        else if (a === '--text') {
            const n = Number(rest[++i])
            if (!Number.isFinite(n) || n < 50 || n > 400) fail('--text: a percentage of the text size (50-400), as Settings ▸ Appearance.')
            opts.text = n
        }
        else if (a.startsWith('-')) fail(`unknown option ${a}\n${USAGE}`)
        else if (opts.type) fail(`one widget at a time (got ${opts.type} and ${a})\n${USAGE}`)
        else opts.type = a
    }
    const known = { build: ['install', 'sourcemap', 'all', 'lib', 'allow', 'ignoreTypes'], watch: ['install', 'allow', 'ignoreTypes'], preview: ['port', 'text'], test: ['lib'], typecheck: ['all'], remove: ['yes'] }
    if (!command || !(command in known)) fail(`unknown command "${command ?? ''}"\n${USAGE}`)
    const allowed = new Set(known[command])
    if (!opts.install && !allowed.has('install')) fail(`--no-install: not an option of ${command}`)
    if (opts.sourcemap && !allowed.has('sourcemap')) fail(`--sourcemap: not an option of ${command}`)
    if (opts.port != null && !allowed.has('port')) fail(`--port: not an option of ${command}`)
    if (opts.text != null && !allowed.has('text')) fail(`--text: not an option of ${command}`)
    if (opts.all && !allowed.has('all')) fail(`--all: not an option of ${command}`)
    if (opts.all && opts.type) fail('--all or a widget, not both')
    if (opts.lib && !allowed.has('lib')) fail(`--lib: not an option of ${command}`)
    if (opts.allow.length && !allowed.has('allow')) fail(`--allow: not an option of ${command}`)
    if (opts.lib && (opts.type || opts.all)) fail('--lib, a widget or --all: one of them')
    if (opts.yes && !allowed.has('yes')) fail(`--yes: not an option of ${command}`)
    if (opts.ignoreTypes && !allowed.has('ignoreTypes')) fail(`--ignore-type-errors: not an option of ${command}`)
    if (!opts.all && !opts.type && !opts.lib) fail(`which widget? ${listWidgets().join(', ') || '(none in widgets/)'}\n${USAGE}`)
    return opts
}

// ── NEW (2026-12-25, Guillaume: "if I forget one it reappears"): remove a widget's builds ─────────────────────────
//
// A build is copied to every installTo folder (widget.build.json), and GEM Shell's own builds copy
// UserInterface/public on to dist and wwwroot: one copy left brings the others back. remove <type> lists, then (with
// --yes) deletes its folder in each installTo folder that exists and the starter's dist/runtime-widgets/<type> and
// dist/reviews/<type>.json. Only a folder holding a build (index.js, default.gemskin) is deleted: anything else in it
// stops the removal of that one (said why). Left to you, and said: its source (widgets/<type>/: git rm -r), the signed
// widget list (GEM Shell's Resources/widget-list.txt: a listed name stays GEM's until the list is signed again), and
// what GEM Shell keeps about it in your profile (its settings and places: harmless, its places say it isn't there).
function removeWidget(type, yes) {
    if (!TYPE.test(type)) fail(`"${type}" isn't a widget id (lowercase letters, digits and dashes).`)
    const BUILD_FILES = new Set(['index.js', DEFAULT_SKIN_FILE])
    const found = []
    for (const dir of installDirs()) {
        const d = path.join(dir, type)
        if (fs.existsSync(d)) found.push(d)
    }
    const distDir = path.join(DIST, type)
    if (fs.existsSync(distDir)) found.push(distDir)
    const review = path.join(ROOT, 'dist', 'reviews', `${type}.json`)
    const files = fs.existsSync(review) ? [review] : []
    if (!found.length && !files.length) log(`${type}: no build found in the installTo folders nor in dist/.`)
    const refused = []
    for (const d of found) {
        const extra = fs.readdirSync(d).filter(n => !BUILD_FILES.has(n))
        if (extra.length) refused.push(`${d}: holds ${extra.join(', ')} (not a build's): left as it is`)
    }
    const ok = found.filter(d => !refused.some(r => r.startsWith(`${d}:`)))
    for (const d of ok) log(`${yes ? 'removing' : 'would remove'} ${d}`)
    for (const f of files) log(`${yes ? 'removing' : 'would remove'} ${f}`)
    for (const r of refused) log(`not removed: ${r}`)
    if (yes) {
        for (const d of ok) fs.rmSync(d, { recursive: true, force: true })
        for (const f of files) fs.rmSync(f, { force: true })
        const back = ok.filter(d => fs.existsSync(d))
        if (back.length) fail(`still there (in use? GEM Shell running?): ${back.join(', ')}`)
        log(`${type}: ${ok.length + files.length} removed.`)
    } else if (ok.length || files.length) log(`nothing removed yet: npm run remove -- ${type} --yes`)
    // What this tool doesn't touch
    if (fs.existsSync(path.join(WIDGETS, type))) log(`its source stays: widgets/${type}/ (git rm -r widgets/${type} to drop it).`)
    log('if GEM Shell\'s signed widget list names it (Resources/widget-list.txt), sign the list again without it (tools/widget-list).')
    log('GEM Shell\'s own builds copy UserInterface/public to dist and wwwroot: with it gone from public, it stays gone.')
    return refused.length ? 1 : 0
}

// ── Widgets ────────────────────────────────────────────────────────────────

function listWidgets() {
    if (!fs.existsSync(WIDGETS)) return []
    return fs.readdirSync(WIDGETS, { withFileTypes: true })
        .filter(d => d.isDirectory() && fs.existsSync(path.join(WIDGETS, d.name, 'entry.ts')))
        .map(d => d.name)
        .sort()
}

/**
 * NEW (2026-11-14): widgets.skip.json at the repository's root: { "deprecated": ["links"], "fixtures": ["items-test"] }
 * (any list name; each list's widgets). Left out of --all and of npm run check:px.
 */
function skippedWidgets() {
    const file = path.join(ROOT, 'widgets.skip.json')
    if (!fs.existsSync(file)) return new Set()
    let json
    try { json = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { fail(`widgets.skip.json: ${e?.message ?? e}`) }
    const out = new Set()
    for (const [list, names] of Object.entries(json ?? {})) {
        if (list.startsWith('$')) continue
        if (!Array.isArray(names)) fail(`widgets.skip.json: "${list}" is not a list of widget folders.`)
        for (const n of names) out.add(String(n))
    }
    return out
}

/** The widgets --all works on: every widget but the skipped ones (said once). */
function allWidgets() {
    const skip = skippedWidgets()
    const all = listWidgets()
    const left = all.filter(t => !skip.has(t))
    const out = all.filter(t => skip.has(t))
    if (out.length) log(`skipped (widgets.skip.json): ${out.join(', ')}`)
    return left
}

function widgetDir(type) {
    if (!TYPE.test(type)) fail(`"${type}": a widget type is lowercase letters, digits and single dashes (media-library).`)
    const dir = path.join(WIDGETS, type)
    if (!fs.existsSync(path.join(dir, 'entry.ts')))
        fail(`no widget "${type}" (widgets/${type}/entry.ts). Widgets: ${listWidgets().join(', ') || '(none)'}`)
    return dir
}

/** The id the entry's default export declares (a string literal), read from its source. */
function declaredId(entryFile) {
    let ts
    try { ts = require('typescript') } catch { fail('typescript is not installed: run npm install.') }
    const where = rel(entryFile)
    const text = fs.readFileSync(entryFile, 'utf8')
    const sf = ts.createSourceFile(entryFile, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    if (!sf.statements.some(st => ts.isExportAssignment(st) && !st.isExportEquals)) fail(`${where}: no "export default" (the widget's definition).`)
    // CHANGED (2026-11-28, W5-2): the definition found as the skin manifest's reader finds it (skin-manifest.mjs):
    // defineWidget({ ... }), or a const it names
    const def = definitionObject(ts, sf)
    if (!def) fail(`${where}: the default export must be the widget's definition object.`)
    const { expr, unwrap } = def
    const idProps = expr.properties.filter(p => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === 'id')
    if (idProps.length !== 1 || !ts.isPropertyAssignment(idProps[0]))
        fail(`${where}: the definition must declare its id once, as  id: '<type>'.`)
    const value = unwrap(idProps[0].initializer)
    if (!ts.isStringLiteralLike(value)) fail(`${where}: id must be a plain string ('${path.basename(path.dirname(entryFile))}'), not an expression.`)
    return value.text
}

function checkId(type, dir) {
    const id = declaredId(path.join(dir, 'entry.ts'))
    if (id !== type)
        fail(`widgets/${type}/entry.ts declares id "${id}": a widget's folder is named after its id. Rename the folder or the id.`)
}

// ── Where GEM Shell is ─────────────────────────────────────────────────────

/** CHANGED (2026-11-29): the runtime-widgets folders to install into (the list, checked; those not there yet left out). */
function installDirs() {
    let list, from
    const env = (process.env.GEM_INSTALL_TO ?? '').trim()
    if (env) { list = env.split(path.delimiter).map(s => s.trim()).filter(Boolean); from = 'GEM_INSTALL_TO' }
    else {
        from = 'widget.build.json'
        if (!fs.existsSync(CONFIG))
            fail('nowhere to install the widget. Copy widget.build.example.json to widget.build.json and list GEM Shell\'s '
                + 'runtime-widgets folders in installTo, or set GEM_INSTALL_TO, or build with --no-install.')
        let cfg
        try { cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8').replace(/^\uFEFF/, '')) }
        catch (e) { fail(`widget.build.json: ${e.message}`) }
        if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) fail('widget.build.json: an object, { "installTo": ["<folder>", ...] }.')
        const unknown = Object.keys(cfg).filter(k => !CONFIG_KEYS.includes(k))
        if (unknown.length)
            fail(`widget.build.json: unknown setting ${unknown.join(', ')}. Its only setting is installTo (see widget.build.example.json).`)
        if (!Array.isArray(cfg.installTo) || !cfg.installTo.length || cfg.installTo.some(d => typeof d !== 'string' || !d.trim()))
            fail('widget.build.json: installTo is a list of folders, at least one.')
        list = cfg.installTo.map(d => d.trim())
    }
    const dirs = [], missing = []
    for (const d of [...new Set(list.map(x => path.resolve(ROOT, x)))]) {
        if (path.basename(d) !== 'runtime-widgets') fail(`${from}: ${d} isn't a runtime-widgets folder.`)
        if (fs.existsSync(d) && fs.statSync(d).isDirectory()) dirs.push(d)
        else missing.push(d)
    }
    for (const d of missing) log(`not there (skipped): ${d}`)
    if (!dirs.length) fail(`${from}: none of its folders exists.`)
    return dirs
}

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')

/**
 * The output folder holds index.js (what GEM Shell's identity hash covers) and, CHANGED (2026-11-29, DS3), the widget's
 * default.gemskin when it has a skin.css: nothing else. { bundle, skin (its path, or null) }.
 */
function checkOutput(type) {
    const out = path.join(DIST, type)
    const files = fs.existsSync(out) ? fs.readdirSync(out) : []
    const extra = files.filter(f => f !== 'index.js' && f !== DEFAULT_SKIN_FILE)
    if (!files.includes('index.js') || extra.length)
        fail(`dist/runtime-widgets/${type} should hold index.js (and ${DEFAULT_SKIN_FILE}) only, found: ${files.join(', ') || 'nothing'}.`)
    return { bundle: path.join(out, 'index.js'), skin: files.includes(DEFAULT_SKIN_FILE) ? path.join(out, DEFAULT_SKIN_FILE) : null }
}

/** CHANGED (2026-11-29): into each folder of <dirs> (installDirs), each copy checked. (DS3) The default skin with it. */
function install(type, dirs) {
    const { bundle, skin } = checkOutput(type)
    const files = [bundle, ...(skin ? [skin] : [])].map(f => ({ source: f, name: path.basename(f), hash: sha256(f) }))
    for (const dir of dirs) {
        const target = path.join(dir, type)
        fs.rmSync(target, { recursive: true, force: true })
        fs.mkdirSync(target, { recursive: true })
        for (const f of files) {
            const copy = path.join(target, f.name)
            fs.copyFileSync(f.source, copy)
            if (sha256(copy) !== f.hash) fail(`the copy of ${f.name} in ${target} does not match the build.`)
        }
    }
    log(`${type} installed (sha256 ${files[0].hash.slice(0, 12)}…${skin ? `, its default skin ${files[1].hash.slice(0, 12)}…` : ''}) in ${dirs.length} folder${dirs.length === 1 ? '' : 's'}: ${dirs.join(', ')}`)
}

/** NEW (DS3): the entry's displayName, for its default skin's name (GEM Shell names the card itself); null: the type. */
function declaredName(dir) {
    const m = /\bdisplayName\s*:\s*['"`]([^'"`]+)['"`]/.exec(fs.readFileSync(path.join(dir, 'entry.ts'), 'utf8'))
    return m ? m[1] : null
}

// ── Commands ───────────────────────────────────────────────────────────────

async function dep(name) {
    try { return await import(name) }
    catch (e) {
        if (e?.code === 'ERR_MODULE_NOT_FOUND') fail(`${name} is not installed: run npm install.`)
        throw e
    }
}

// ── Keys hint (2026-10-29) ─────────────────────────────────────────────────
// GEM Shell hides shortcut combos from widget code (Ctrl / Alt / Meta + a key, F-keys, Delete / Insert
// outside a text field: the event reads as nothing). A widget's actions are commands (README, Keys).
// A warning, not an error: a line testing a modifier together with a key that makes it a shortcut, in a
// file that listens to keys. Fed to the official repo's review too.
const KEY_LISTENER = /\bkey(down|up|press)\b/i
const MODIFIER_READ = /\b(ctrlKey|altKey|metaKey)\b|getModifierState\s*\(/
const SHORTCUT_KEY = /\.key\b[^\n]*['"`][a-z0-9]['"`]|\[\s*['"`][a-z0-9]['"`]\s*,|['"`]F([1-9]|1[0-9]|2[0-4])['"`]|['"`](Delete|Insert)['"`]|getModifierState\s*\(|\.keyCode\b|\.which\b/i

function filesOf(dir) {
    const out = []
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) {
            if (e.name === 'tests' || e.name === 'preview' || e.name === 'node_modules') continue
            out.push(...filesOf(path.join(dir, e.name)))
        } else if (/\.(vue|ts|js|mjs)$/.test(e.name)) out.push(path.join(dir, e.name))
    }
    return out
}

// ── Measuring hint (2026-12-03) ────────────────────────────────────────────────
// A widget measures its elements with GEM Shell's observeSize ('gexplorer/widgets'): delivered with the widget's box,
// at the pace the page can take while it resizes, exact when it stops. Its own ResizeObserver reacts every frame of a
// drag and makes the page lay out again (the sidebar's drag lagged). A warning, not an error (README, Measuring your
// elements).
function checkSizes(type, dir) {
    for (const file of filesOf(dir)) {
        const text = fs.readFileSync(file, 'utf8')
        if (!text.includes('ResizeObserver')) continue
        text.split(/\r?\n/).forEach((line, i) => {
            if (/^\s*(\/\/|\*)/.test(line)) return
            if (/\bnew\s+ResizeObserver\b/.test(line)) {
                log(`${type}: ${rel(file)}:${i + 1} makes its own ResizeObserver: measure with observeSize from `
                    + "'gexplorer/widgets' instead (README, Measuring your elements).")
            }
        })
    }
}

function checkKeys(type, dir) {
    for (const file of filesOf(dir)) {
        const text = fs.readFileSync(file, 'utf8')
        if (!KEY_LISTENER.test(text)) continue
        text.split(/\r?\n/).forEach((line, i) => {
            if (MODIFIER_READ.test(line) && SHORTCUT_KEY.test(line)) {
                log(`${type}: ${rel(file)}:${i + 1} reads a shortcut key on a key event. GEM Shell hides those `
                    + 'from widgets: declare a command in entry.ts instead (README, Keys).')
            }
        })
    }
}

/** The packaging check (tools/review.mjs): printed; an error not allowed stops the build. */
function review(type, dir, allow) {
    let r
    try { r = reviewWidget({ root: ROOT, type, dir, cliAllow: allow }) }
    catch (e) { fail(e instanceof ReviewError ? e.message : String(e?.message ?? e)) }
    for (const line of describeReview(r)) log(`${type}: ${line}`)
    if (r.blocking.length) {
        const rules = [...new Set(r.blocking.map(f => f.rule))]
        fail(`${type}: the packaging check found ${r.blocking.length} error${r.blocking.length === 1 ? '' : 's'} (${rules.join(', ')}): `
            + `GEM Shell refuses these at run time. Change the code (README, "Drawing outside your box"), or, for a reviewed `
            + `case, allow the rule with its reason in widgets/${type}/review.allow.json `
            + `({ "allow": { "${rules[0]}": "why this widget needs it" } }), or for this build only: --allow ${rules[0]}.`)
    }
    return r
}

/** The version the entry declares (a string literal), for the review file; null if not found. */
function declaredVersion(dir) {
    const m = /\bversion\s*:\s*['"`]([^'"`]+)['"`]/.exec(fs.readFileSync(path.join(dir, 'entry.ts'), 'utf8'))
    return m ? m[1] : null
}

/** NEW (DS3): watch mode rebuilds when a picture in skin-assets/ changes (it isn't imported). CHANGED (R2): no skin.css. */
function skinWatch(dir) {
    return {
        name: 'gem-default-skin-watch',
        apply: 'build',
        buildStart() {
            const assets = path.join(dir, 'skin-assets')
            if (fs.existsSync(assets)) for (const f of fs.readdirSync(assets)) this.addWatchFile(path.join(assets, f))
            // NEW (P1): the skin files
            for (const sub of ['skins', 'theme-skins']) {   // CHANGED (2026-12-13): and a theme's
                const skinsDir = path.join(dir, sub)
                if (fs.existsSync(skinsDir)) for (const f of fs.readdirSync(skinsDir)) if (f.endsWith('.skin.css')) this.addWatchFile(path.join(skinsDir, f))
            }
        },
    }
}

/**
 * NEW (2026-12-06, GEM Shell's sdk.workers(); README "Work off the page: workers"): `import code from './x.ts?gem-worker'`
 * bundles the module on its own (esbuild: the packages it imports included) into a string the widget's index.js carries,
 * covered by its hash and its packaging check; entry.ts `compute: { name: code }`; GEM Shell runs it in a worker.
 * 'gexplorer/worker' is its runtime (net.fetch, through GEM Shell). Not 'gexplorer/widgets', 'vue' or the DOM: a worker
 * computes. The packages it carries are listed (credit them in entry.ts if the widget doesn't import them itself).
 */
const WORKER_SUFFIX = '?gem-worker'
const WORKER_RUNTIME = path.join(ROOT, 'tools', 'gem-worker-runtime.mjs')
function gemWorkers({ who, warn }) {
    const PREFIX = '\0gem-worker:'
    return {
        name: 'gem-worker',
        enforce: 'pre',
        resolveId(source, importer) {
            if (!source.endsWith(WORKER_SUFFIX) || !importer) return null
            return PREFIX + path.resolve(path.dirname(importer), source.slice(0, -WORKER_SUFFIX.length))
        },
        async load(id) {
            if (!id.startsWith(PREFIX)) return null
            const file = id.slice(PREFIX.length)
            if (!fs.existsSync(file)) this.error(`${who}: the worker module ${rel(file)} doesn't exist.`)
            const esbuild = await dep('esbuild')
            let result
            try {
                result = await esbuild.build({
                    entryPoints: [file], bundle: true, format: 'iife', globalName: '__gemWorker', platform: 'browser',
                    target: 'es2020', write: false, minify: true, legalComments: 'none', metafile: true, logLevel: 'silent',
                    alias: { 'gexplorer/worker': WORKER_RUNTIME },
                    external: [],
                    plugins: [{
                        name: 'gem-worker-imports',
                        setup(b) {
                            b.onResolve({ filter: /^(vue|gexplorer\/widgets)$/ }, (args) => ({
                                errors: [{ text: `a worker module can't import '${args.path}' (no DOM, no SDK in a worker: compute only; its network is 'gexplorer/worker')` }],
                            }))
                        },
                    }],
                })
            } catch (e) {
                const errors = (e?.errors ?? []).map(x => `${x.location ? `${rel(path.resolve(x.location.file))}:${x.location.line}: ` : ''}${x.text}`)
                this.error(`${who}: the worker module ${rel(file)} didn't build:\n${errors.join('\n') || e?.message}`)
            }
            const inputs = Object.keys(result.metafile.inputs).map(i => path.resolve(i))
            for (const input of inputs) this.addWatchFile(input)
            const packages = [...new Set(inputs.map(i => /node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(i)?.[1]?.replace(/\\/g, '/')).filter(Boolean))]
            const code = result.outputFiles[0].text
            warn(`worker ${rel(file)}: ${(code.length / 1024).toFixed(1)} KB${packages.length ? `, carrying ${packages.join(', ')}` : ''}`)
            return `export default ${JSON.stringify(code)}`
        },
    }
}

async function build(type, { watch = false, install: doInstall = true, sourcemap = false, allow = [], ignoreTypes = false, typed = false } = {}) {
    const dir = widgetDir(type)
    checkId(type, dir)
    if (!typed) typecheckBeforeBuild(type, ignoreTypes)   // NEW (2026-12-26); typed: --all / --lib checked them all first
    checkKeys(type, dir)
    checkSizes(type, dir)
    const checked = review(type, dir, allow)
    const targets = doInstall ? installDirs() : null      // before building: a wrong setting fails first
    const { build: viteBuild } = await dep('vite')
    const vue = (await dep('@vitejs/plugin-vue')).default
    const cssInjectedByJs = (await dep('vite-plugin-css-injected-by-js')).default
    // NEW (2026-11-26, W2): the skin tags (README, "Skins"); CHANGED (W5-2): and entry.ts's points' skin names
    // CHANGED (R2): the variants the components' <style skin> blocks declare; the blocks give entry.ts its colours
    let looks = null
    const skins = skinManifest({ root: ROOT, entry: path.join(dir, 'entry.ts'), declared: () => looks?.declarations()?.variants, slots: () => looks?.declarations()?.slots, values: () => looks?.declarations()?.widgetValues, hasLook: () => (looks?.blocks()?.length ?? 0) > 0, family: () => looks?.declarations()?.family ?? null })   // CHANGED (2026-12-03): family   // CHANGED (2026-12-02): hasLook (untagged controls)   // CHANGED (2026-12-01): @slot; (2026-12-02) @values
    looks = skinBlocks({ dir, root: ROOT, entry: path.join(dir, 'entry.ts'), manifest: () => skins.manifest() })

    const output = {
        name: 'gem-widget-output',
        apply: 'build',
        // After each write (each rebuild in watch mode): one file, then installed.
        writeBundle() {
            try {
                const { bundle } = checkOutput(type)
                // NEW (2026-11-26, W2): the skin manifest, first (before the review and the install: their hash is the file's)
                const manifest = skins.manifest()
                writeManifestLine(bundle, manifest)
                if (manifest) log(`${type}: skins: ${Object.keys(manifest.slots).length} slot(s), ${Object.keys(manifest.variants).length} variant(s)`
                    + (manifest.points ? `, ${Object.keys(manifest.points).length} point(s)` : ''))
                // NEW (2026-11-29, DS3): the default skin, beside index.js; CHANGED (R2): from the components' <style skin>
                let built = null
                try {
                    const d = looks.declarations()
                    built = buildDefaultSkin({ dir, type, name: declaredName(dir), manifest, blocks: looks.blocks(),
                        customize: { values: d?.values ?? new Map(), groups: d?.groups ?? new Set(), problems: [] }, root: ROOT })
                } catch (e) {
                    if (e instanceof DefaultSkinError) fail(`${type}: its default skin (<style skin>):\n${e.message}`)
                    throw e
                }
                if (built) {
                    fs.writeFileSync(path.join(path.dirname(bundle), DEFAULT_SKIN_FILE), built.file)
                    log(`${type}: default skin: ${built.slots} slot(s), ${built.colours} colour(s), ${built.variants} variant(s), ${built.pictures} picture(s)${built.fonts ? `, ${built.fonts} font(s)` : ''}`)   // (T3) fonts
                }
                // NEW (2026-12-01, P1): its skin files (skins/*.skin.css), each a .gemskin beside it
                // CHANGED (2026-12-13): and a theme's (theme-skins/*.skin.css), each into dist/theme-skins/<id>.gemskin
                for (const [sub, outDir] of [['skins', null], ['theme-skins', path.join(ROOT, 'dist', 'theme-skins')]]) {
                const skinsDir = path.join(dir, sub)
                if (fs.existsSync(skinsDir)) {
                    const d = looks.declarations()
                    const defaultKeyframes = looks.blocks().flatMap(b => [...b.content.matchAll(/@keyframes\s+([a-z][a-z0-9-]*)/g)].map(m => m[1]))
                    for (const f of fs.readdirSync(skinsDir).filter(n => n.endsWith('.skin.css')).sort()) {
                        let one
                        try {
                            one = buildSkinFile({ dir, type, file: path.join(skinsDir, f), manifest, defaultKeyframes, root: ROOT, baseBlocks: looks.blocks(),
                                customize: { values: d?.values ?? new Map(), groups: d?.groups ?? new Set(), problems: [] } })
                        } catch (e) {
                            if (e instanceof DefaultSkinError) fail(`${type}: ${sub}/${f}:\n${e.message}`)
                            throw e
                        }
                        if (!one) continue
                        if (outDir) fs.mkdirSync(outDir, { recursive: true })
                        const out = outDir ? path.join(outDir, `${one.id}.gemskin`)
                            : path.join(skinsDir, `${one.name.replace(/[\\/:*?"<>|]+/g, '-')}.${type}.gemskin`)
                        fs.writeFileSync(out, one.file)
                        log(`${type}: ${outDir ? 'theme ' : ''}skin "${one.name}": ${rel(out)} (${one.slots} slot(s), ${one.colours} colour(s), ${one.pictures} picture(s)${one.fonts ? `, ${one.fonts} font(s)` : ''})`)
                    }
                }
                }
                const { file, extra } = writeReview({ root: ROOT, review: checked, bundle, version: declaredVersion(dir) })
                for (const f of extra) log(`${type}: warning ${f.rule}: ${f.text.slice(0, 160)}`)
                log(`${type}: packaging check: ${rel(file)} (${checked.findings.length + extra.length} finding${checked.findings.length + extra.length === 1 ? '' : 's'})`)
                if (targets) install(type, targets)
                else log(`${type} built: dist/runtime-widgets/${type}/index.js (not installed: --no-install).`)
            } catch (e) {
                throw new Error(e instanceof Failure ? e.message : String(e?.message ?? e))
            }
        },
    }

    await viteBuild({
        configFile: false,
        root: ROOT,
        clearScreen: false,
        logLevel: 'info',
        plugins: [
            sharedLibraries({
                root: ROOT, who: type, warn: (m) => log(`${type}: ${m}`),
                onUsed: (libs) => { if (libs.length) log(`${type} carries ${libs.map(l => `${l.name} ${l.version}`).join(', ')}`) },
            }),
            widgetNotices({ widgetDir: dir, warn: (m) => log(`${type}: ${m}`) }), gemWorkers({ who: type, warn: (m) => log(`${type}: ${m}`) }),   // NEW (2026-12-06): ?gem-worker
            skins, looks, vue(), cssInjectedByJs(), skinWatch(dir), output,   // (R2) looks after skins: its generateBundle needs the manifest
        ],
        define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        css: { postcss: { plugins: [appearanceCss()] } },     // NEW (2026-11-14): sizes that follow Appearance
        build: {
            target: 'es2020',
            outDir: path.join(DIST, type),
            emptyOutDir: true,
            copyPublicDir: false,
            cssCodeSplit: false,
            minify: 'esbuild',
            sourcemap: sourcemap ? 'inline' : false,
            assetsInlineLimit: 100 * 1024 * 1024,
            lib: { entry: wrapperEntry(dir), formats: ['es'], fileName: () => 'index.js' },
            rollupOptions: {
                external: ['vue', 'gexplorer/widgets'],
                output: {
                    paths: { vue: '/runtime/vue.js', 'gexplorer/widgets': '/runtime/vue.js' },
                    inlineDynamicImports: true,
                },
            },
            watch: watch ? {} : null,
        },
    })
    if (watch) log(`watching widgets/${type} (Ctrl+C to stop)`)
}

async function preview(type, port, text) {
    const dir = widgetDir(type)
    const html = path.join(dir, 'preview', 'index.html')
    const shim = path.join(dir, 'preview', 'widgets-shim.ts')
    if (!fs.existsSync(html)) fail(`widgets/${type} has no preview (widgets/${type}/preview/index.html).`)
    if (!fs.existsSync(shim)) fail(`widgets/${type}/preview/widgets-shim.ts is missing (what gexplorer/widgets is in the preview).`)
    const { createServer } = await dep('vite')
    const vue = (await dep('@vitejs/plugin-vue')).default
    const server = await createServer({
        configFile: false,
        root: ROOT,
        clearScreen: false,
        // CHANGED (R2): the components' <style skin> blocks taken out, entry.ts given its colours
        plugins: [sharedLibraries({ root: ROOT, who: type, warn: (m) => log(`${type}: ${m}`) }), gemWorkers({ who: type, warn: (m) => log(`${type}: ${m}`) }), skinBlocks({ dir, root: ROOT, entry: path.join(dir, 'entry.ts') }), vue(), ...(text ? [previewText(text)] : [])],
        resolve: { alias: { 'gexplorer/widgets': shim } },
        css: { postcss: { plugins: [appearanceCss()] } },     // NEW (2026-11-14): as built
        // Vite otherwise discovers every preview HTML file below the repository root and scans
        // them all through this widget's SDK shim. A preview shim deliberately belongs to one
        // widget, so dependencies must be discovered from that preview only.
        optimizeDeps: { entries: [html] },
        server: { host: '127.0.0.1', port: port ?? 5173, strictPort: port != null },
    })
    await server.listen()
    // NEW (2026-11-14): the preview once ended silently right after Vite re-optimized its dependencies. Say when
    // and why it stops, so a repeat can be traced (an unexpected end prints the exit code and the last step).
    let stopping = false
    process.once('SIGINT', () => { stopping = true; void server.close().finally(() => process.exit(0)) })
    server.httpServer?.once('close', () => { if (!stopping) log(`${type} preview: the server closed`) })
    process.once('exit', (code) => { if (!stopping) console.error(`[widget] ${type} preview ended (exit code ${code}). Run it again; if it repeats, send this output.`) })
    const base = (server.resolvedUrls?.local?.[0] ?? `http://127.0.0.1:${server.config.server.port}/`).replace(/\/?$/, '/')
    log(`${type} preview: ${base}widgets/${type}/preview/${text ? ` (as at ${text} % text)` : ''}`)
}

/**
 * NEW (2026-11-14): --text <percent>: the preview page as at that Text size. GEM Shell's size tokens on the page, over
 * the page's own (what the build made of the widget's px sizes follows them). window.__GEM_TEXT_SCALE__ for a preview's
 * main.ts that passes placement.size (textScale, fit: README "Choosing a layout at any text size").
 */
function previewText(percent) {
    const scale = percent / 100
    return {
        name: 'gem-preview-text',
        transformIndexHtml(html) {
            const tag = `<style id="gem-preview-text">:root{--base-font-size:${12 * scale}px !important;--gem-px:${scale}px !important}</style>`
                + `<script>window.__GEM_TEXT_SCALE__=${scale}</script>`
            return html.includes('</head>') ? html.replace('</head>', `${tag}\n</head>`) : tag + html
        },
    }
}

function test(type, lib) {
    const owner = lib ? `shared/${lib}` : `widgets/${type}`
    const dir = lib ? path.join(libraryCheck(lib).dir, 'tests') : path.join(widgetDir(type), 'tests')
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.test.ts')).sort() : []
    if (!files.length) fail(`${owner} has no tests (${owner}/tests/*.test.ts).`)
    const [major, minor] = process.versions.node.split('.').map(Number)
    if (major < 22 || (major === 22 && minor < 6)) fail(`the tests run TypeScript directly: Node 22.6 or later (this is ${process.versions.node}).`)
    const r = spawnSync(process.execPath, ['--experimental-strip-types', '--test', ...files.map(f => rel(path.join(dir, f)))],
        { cwd: ROOT, stdio: 'inherit' })
    return r.status ?? 1
}

function vueTscPath() {
    const vueTsc = path.join(ROOT, 'node_modules', 'vue-tsc', 'bin', 'vue-tsc.js')
    if (!fs.existsSync(vueTsc)) fail('vue-tsc is not installed: run npm install.')
    return vueTsc
}

function typecheck(type) {
    const tsconfig = path.join(widgetDir(type), 'tsconfig.json')
    if (!fs.existsSync(tsconfig)) fail(`widgets/${type}/tsconfig.json is missing.`)
    const r = spawnSync(process.execPath, [vueTscPath(), '--noEmit', '-p', rel(tsconfig)], { cwd: ROOT, stdio: 'inherit' })
    if (r.status === 0) log(`${type}: no type errors.`)
    return r.status ?? 1
}

/**
 * NEW (2026-12-26, Guillaume): the type check before a build (THE TYPE CHECK, at the top). Its errors are printed;
 * they stop the build (a Failure) unless ignore. No tsconfig.json: said, not checked.
 */
function typecheckBeforeBuild(type, ignore) {
    const tsconfig = path.join(widgetDir(type), 'tsconfig.json')
    if (!fs.existsSync(tsconfig)) { log(`${type}: no tsconfig.json: not type-checked`); return }
    const t0 = Date.now()
    const r = spawnSync(process.execPath, [vueTscPath(), '--noEmit', '-p', rel(tsconfig)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const secs = ((Date.now() - t0) / 1000).toFixed(1)
    if (r.status === 0) { log(`${type}: no type errors (${secs} s)`); return }
    const text = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()
    if (text) console.log(text)
    const errors = (text.match(/error TS\d+/g) ?? []).length
    const what = `${errors || 'some'} type error${errors === 1 ? '' : 's'}`
    if (ignore) { log(`${type}: ${what} (above), built anyway: --ignore-type-errors`); return }
    fail(`${type}: ${what} (above). Fix them, or build with --ignore-type-errors.`)
}

/**
 * NEW (2026-11-14): every widget (but widgets.skip.json's), one after the other. The console gets one line each; the
 * whole output goes to dist/typecheck/report.txt, each widget's errors under its name (to read, or hand to someone).
 */
function typecheckAll() {
    const vueTsc = vueTscPath()
    const types = allWidgets()
    if (!types.length) fail('no widgets in widgets/.')
    const outDir = path.join(ROOT, 'dist', 'typecheck')
    fs.mkdirSync(outDir, { recursive: true })
    const report = [`typecheck --all, ${new Date().toISOString()}`, '']
    const failed = []
    for (const t of types) {
        const tsconfig = path.join(widgetDir(t), 'tsconfig.json')
        if (!fs.existsSync(tsconfig)) {
            failed.push(t)
            report.push(`=== ${t}: no tsconfig.json`, '')
            log(`${t}: no tsconfig.json`)
            continue
        }
        const r = spawnSync(process.execPath, [vueTsc, '--noEmit', '-p', rel(tsconfig)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
        const text = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()
        const errors = (text.match(/error TS\d+/g) ?? []).length
        const ok = r.status === 0
        if (!ok) failed.push(t)
        report.push(`=== ${t}: ${ok ? 'no type errors' : `${errors || 'some'} error${errors === 1 ? '' : 's'}`}`)
        if (text) report.push(text)
        report.push('')
        log(`${t}: ${ok ? 'no type errors' : `${errors || 'some'} error${errors === 1 ? '' : 's'}`}`)
    }
    report.push(failed.length ? `${failed.length} of ${types.length} with errors: ${failed.join(', ')}` : `all ${types.length} without type errors`)
    const file = path.join(outDir, 'report.txt')
    fs.writeFileSync(file, report.join('\n') + '\n')
    log(`${failed.length ? `${failed.length} of ${types.length} with errors` : `all ${types.length} without type errors`}: ${rel(file)}`)
    return failed.length ? 1 : 0
}

/** shared/<name>, its library.json checked (a Failure, with the library's message). */
function libraryCheck(name) {
    try { return readLibrary(ROOT, name) }
    catch (e) { fail(e instanceof LibraryError ? e.message : String(e?.message ?? e)) }
}

async function main() {
    const opts = parseArgs(process.argv.slice(2))
    switch (opts.command) {
        case 'build':
            if (opts.all) {
                const types = allWidgets()                                  // CHANGED (2026-11-14): widgets.skip.json's left out
                if (!types.length) fail('no widgets in widgets/.')
                if (opts.install) installDirs()                          // a wrong setting fails before any build
                for (const t of types) checkId(t, widgetDir(t))              // every id before any build
                for (const t of types) typecheckBeforeBuild(t, opts.ignoreTypes)   // NEW (2026-12-26): every type check too
                for (const t of types) await build(t, { install: opts.install, sourcemap: opts.sourcemap, allow: opts.allow, typed: true })
                log(`built ${types.length} widgets: ${types.join(', ')}`)
            } else if (opts.lib) {
                // Every widget using the library (directly or through another library): changed once, rebuilt in each
                const lib = libraryCheck(opts.lib)
                let types
                try { types = widgetsUsing(ROOT, opts.lib, listWidgets, filesOf) }
                catch (e) { fail(e instanceof LibraryError ? e.message : String(e?.message ?? e)) }
                if (!types.length) fail(`no widget imports shared/${opts.lib} ('@shared/${opts.lib}').`)
                if (opts.install) installDirs()
                for (const t of types) checkId(t, widgetDir(t))
                for (const t of types) typecheckBeforeBuild(t, opts.ignoreTypes)   // NEW (2026-12-26)
                for (const t of types) await build(t, { install: opts.install, sourcemap: opts.sourcemap, allow: opts.allow, typed: true })
                log(`${lib.name} ${lib.version}: rebuilt ${types.length} widget${types.length === 1 ? '' : 's'}: ${types.join(', ')}`)
            } else {
                await build(opts.type, { install: opts.install, sourcemap: opts.sourcemap, allow: opts.allow, ignoreTypes: opts.ignoreTypes })
            }
            return 0
        case 'watch': await build(opts.type, { watch: true, install: opts.install, allow: opts.allow, ignoreTypes: opts.ignoreTypes }); return null   // CHANGED (2026-12-26): type-checked once, at the start
        case 'preview': await preview(opts.type, opts.port, opts.text); return null
        case 'test': return test(opts.type, opts.lib)
        case 'typecheck': return opts.all ? typecheckAll() : typecheck(opts.type)
        case 'remove': return removeWidget(opts.type, opts.yes === true)   // NEW (2026-12-25)
    }
}

try {
    const code = await main()
    if (code != null) process.exitCode = code
} catch (e) {
    if (e instanceof Failure) {
        console.error(`[widget] error: ${e.message}`)
        process.exitCode = 1
    } else {
        console.error(e?.message ? `[widget] error: ${e.message}` : e)
        process.exitCode = 1
    }
}
