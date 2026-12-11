// tools/strip-svg-metadata.mjs
//
// Removes <metadata>…</metadata> blocks (and the xmlns:c2pa declaration that comes with a C2PA provenance block) from
// the widgets' SVG files, in place. Claude's session adds a C2PA manifest (about 7.7 KB) to every SVG it writes to this
// repo; it isn't part of the picture. Run it after such a commit:
//
//   node tools/strip-svg-metadata.mjs            every widgets/**/*.svg
//   node tools/strip-svg-metadata.mjs <files…>   only these
//
// Line endings and everything else in the file are kept.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function svgsUnder(dir) {
    const out = []
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) out.push(...svgsUnder(p)) }
        else if (e.name.toLowerCase().endsWith('.svg')) out.push(p)
    }
    return out
}

const files = process.argv.length > 2 ? process.argv.slice(2).map(f => path.resolve(f)) : svgsUnder(path.join(ROOT, 'widgets'))
let cleaned = 0
for (const f of files) {
    const before = fs.readFileSync(f, 'utf8')
    const after = before
        .replace(/[ \t]*<metadata\b[\s\S]*?<\/metadata>[ \t]*(\r?\n)?/gi, '')
        .replace(/\s+xmlns:c2pa="[^"]*"/g, '')
    if (after !== before) {
        fs.writeFileSync(f, after, 'utf8')
        cleaned++
        console.log(`cleaned ${path.relative(ROOT, f)} (${before.length} -> ${after.length} characters)`)
    }
}
console.log(cleaned ? `${cleaned} file(s) cleaned.` : 'Nothing to clean.')
