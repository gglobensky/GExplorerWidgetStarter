// widgets/console/termTheme.ts
//
// The terminal's look for xterm.js, which CSS doesn't reach (it draws its own rows): 0.4.0 (2026-12-04; GEM Shell's
// claude/console-conversion-design.md) the skin's: its terminal colours and its 16 ANSI colours (@colours terminal,
// ansi: var(--my-…)) and the font of its terminal slot, read on the probe (<i class="gc-probe" data-gem-skin="terminal">)
// inside <at>. Read again when the look changes (useGemContext().look: consoles.ts applyLook). Shown in another widget
// (the terminal part: the console's skin isn't there), xterm's own colours and the usual monospace fonts.
// Colours as #rrggbb: a colour may compute to oklab() / color(), which xterm.js doesn't read (it drew black).

/** xterm.js's 16 ANSI colours (its defaults: the default skin keeps them) by their names in the skin. */
export const ANSI: ReadonlyArray<[key: string, name: string, xterm: string]> = [
    ['black', 'ansi-black', '#2e3436'], ['red', 'ansi-red', '#cc0000'], ['green', 'ansi-green', '#4e9a06'],
    ['yellow', 'ansi-yellow', '#c4a000'], ['blue', 'ansi-blue', '#3465a4'], ['magenta', 'ansi-magenta', '#75507b'],
    ['cyan', 'ansi-cyan', '#06989a'], ['white', 'ansi-white', '#d3d7cf'],
    ['brightBlack', 'ansi-bright-black', '#555753'], ['brightRed', 'ansi-bright-red', '#ef2929'],
    ['brightGreen', 'ansi-bright-green', '#8ae234'], ['brightYellow', 'ansi-bright-yellow', '#fce94f'],
    ['brightBlue', 'ansi-bright-blue', '#729fcf'], ['brightMagenta', 'ansi-bright-magenta', '#ad7fa8'],
    ['brightCyan', 'ansi-bright-cyan', '#34e2e2'], ['brightWhite', 'ansi-bright-white', '#eeeeec'],
]
/** The fonts behind the skin's (a glyph it doesn't have). */
const FONT_TAIL = '"Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace'

/**
 * <size>: the terminal slot's text size (a skin's -gem-text-size: 1.23 at 123 %), on top of the terminal's own (13 px
 * at 100 % Text size); <spacing>: its letter-spacing, px (0.4.2: a pixel font drawn at its own size, a little apart).
 */
export type TermLook = { theme: Record<string, string>; font: string; size: number; spacing: number }

export function termLook(at: HTMLElement | null): TermLook {
    const probe = at?.querySelector<HTMLElement>('.gc-probe') ?? null
    const theme: Record<string, string> = {}
    if (!probe) {
        theme.background = '#0c0c0c'
        theme.foreground = '#e6e6e6'
        return { theme, font: FONT_TAIL, size: 1, spacing: 0 }
    }
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const hex = (c: string, fallback: string) => {
        if (!ctx) return fallback
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = fallback
        ctx.fillStyle = c
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
        if (a === 0) return fallback
        const rgb = '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
        return a === 255 ? rgb : rgb + a.toString(16).padStart(2, '0')
    }
    // On a span of its own (the probe is a slot: a skin's colour on it would win over this one), as a background (a colour
    // the skin doesn't give is transparent then, not the text colour around it: the fallback)
    const dot = document.createElement('span')
    probe.appendChild(dot)
    const read = (name: string, fallback: string) => {
        dot.style.backgroundColor = ''
        dot.style.backgroundColor = `var(--my-${name})`
        const c = getComputedStyle(dot).backgroundColor
        return c && c !== 'rgba(0, 0, 0, 0)' ? hex(c, fallback) : fallback
    }
    theme.background = read('term-bg', '#0c0c0c')
    theme.foreground = read('term-text', '#e6e6e6')
    theme.cursor = read('cursor', '#5aa9d6')
    theme.cursorAccent = theme.background
    theme.selectionBackground = read('selection', '#5aa9d659')
    for (const [key, name, xterm] of ANSI) theme[key] = read(name, xterm)
    dot.remove()
    const cs = getComputedStyle(probe)
    const family = cs.fontFamily.trim()
    // 0.4.2: the skin's text size on the slot (GEM Shell writes it as --gem-text-size), against the one around it
    const sizeOf = (s: CSSStyleDeclaration) => Number.parseFloat(s.getPropertyValue('--gem-text-size')) || 1
    const outer = probe.parentElement ? sizeOf(getComputedStyle(probe.parentElement)) : 1
    const size = Math.min(1.5, Math.max(0.7, sizeOf(cs) / outer))
    const spacing = Math.min(12, Math.max(-2, Number.parseFloat(cs.letterSpacing) || 0))
    return { theme, font: family ? `${family}, ${FONT_TAIL}` : FONT_TAIL, size, spacing }
}
