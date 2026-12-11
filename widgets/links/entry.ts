// src/widgets/links/src/entry.ts
import Widget from './Widget.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
  api: '1.0',
  id: 'links',
  icon,   // NEW (2026-12-11): a picture the widget ships
  version: '1.0.0',
  license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,
  
  contexts: {
    grid: {
      minSize: { width: 300, height: 200 },
      maxSize: { width: 1200, height: 900 },
      defaultSize: { width: '50%', height: '40%' }
    },
    sidebar: {
      minHeight: 100,
      layouts: [
        { id: 'compact', tooltip: 'Compact View' },
        { id: 'expanded', tooltip: 'Expanded View' }
      ]
    }
  },
  
  defaults: {
    links: [
      { id: '1', name: 'GitHub', target: 'https://github.com', type: 'web' },
      { id: '2', name: 'Gmail', target: 'https://mail.google.com', type: 'web' },
      { id: '3', name: 'Downloads', target: 'C:\\Users\\Downloads', type: 'local' }
    ],
    showSeparator: true,
    groupByType: true
  },
  
  capabilities: []
}