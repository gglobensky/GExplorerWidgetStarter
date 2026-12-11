// widgets/web/entry.ts
//
// GEM WEB (2026-12-08, GEM Shell's GEM Navigator; claude/web-browsing-design.md, claude/web-navigator-batch1-design.md):
// GEM Shell's web browser. Never placed on its own: it is the browser half of GEM Navigator (the explorer's pair),
// showing a pane's web addresses. GEM Shell's path bar, tabs, Back / Forward / Up and site button are around it.
import Widget from './Widget.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'web',
    icon,   // NEW (2026-12-11): a picture the widget ships
    version: '0.1.0',   // 0.1.0 (2026-12-08): the first: a browsing surface filling the pane, following the page's
                        // history (GEM Shell's Back / Forward step the page's own), a loading line, "couldn't open" with Retry
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    // A web browser: GEM Navigator's browser half (pane only; one browser is GEM Shell's: Settings ▸ Web)
    role: 'browser',
    about: `# GEM Web

GEM Shell's web browser. It shows the web pages you open in GEM Navigator: type an address (or what to search for) in
the path bar, follow a link, open a web favorite. Back, Forward and Up work as they do for folders; the button before the
address says whether the connection is private and signs you out of a site.

Your sign-ins in GEM Web are its own: GEM Shell's widgets don't share them.`,

    contexts: {
        grid: {
            minSize: { cols: 2, rows: 2 },
            maxSize: { cols: 24, rows: 24 },
            defaultSize: { cols: 8, rows: 6 },
        },
    },

    defaults: { data: {}, view: {} },
}
