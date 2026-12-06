// shared/library-ui/narrow.ts (2026-12-05, GEM Shell's sweep)
// The stores' narrow layouts, by the widget's box at 100 % text (GEM Shell's context, ctx.box.width). They were
// container queries on the widget's root (max-width 800, 700, 640, 520, 470, 420 px), which measure real pixels and so
// fired at the wrong box at a large text size. The CSS reads them as :where(.glu-w520) … so their weight is what the
// queries' rules had. Outside GEM Shell (no box) none applies.
export const NARROW_WIDTHS = [800, 700, 640, 520, 470, 420] as const

export function narrowClasses(width: number): Record<string, boolean> {
    const out: Record<string, boolean> = {}
    for (const w of NARROW_WIDTHS) out[`glu-w${w}`] = width > 0 && width <= w
    return out
}
