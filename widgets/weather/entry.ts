import Widget from './Widget.vue'
import MoonPart from './MoonPart.vue'
import NowPart from './NowPart.vue'

export default {
  api: '1.0',
  id: 'weather',
  version: '1.7.0',   // 1.7.0 (2026-11-28): the temperature now as a complication for GEM Clock (id 'now'): running as Weather (its network, settings and data), its own location chosen by clicking it. 1.6.1 (2026-11-28): the moon tile's text isn't selectable. 1.6.0 (2026-11-28): the moon phase as a complication for GEM Clock (provides 'gem.clock.complication', id 'moon': drawn by GEM Shell beside the clock's dial at size L, running as Weather; the date alone, no network). 1.5.2 (2026-11-14): layouts chosen as at 100 % text (no overflow at large text); GEM Shell's colours and font. 1.5.1: sizes follow Appearance (built with the Text size / Roundness step). 1.4.0 (2026-10-30): Detect my location (Geolocation); 1.5.0: settings in the control panel
  license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,
  
  // Grid-first; sidebar uses the responsive layout. 1.3.0 (2026-10-28): one grid row high, and in the
  // toolbar, a compact strip (icon, temperature, condition, city, next days when wide enough).
  contexts: {
    grid: {
      minSize: { cols: 2, rows: 1 },
      maxSize: { cols: 12, rows: 8 },
      defaultSize: { cols: 4, rows: 3 }
    },
    sidebar: {
      minHeight: 160
    },
    toolbar: {
      // Starts fixed at this width (the user can make it flexible); the strip fits any row height
      width: 300
    }
  },
  
  defaults: {
    data: {},
    view: { units: 'C', coloredIcons: true, atmosphere: true, forecastDays: 3, refreshInterval: 900000 }
  },
  
  // 1.5.0 (GEM Shell 2026-10-30, control panel D4): for every Weather widget, on its page in Settings (sdk.settings()).
  settings: {
    fields: [
      { key: 'units', type: 'choice', label: 'Temperature', default: 'C',
        choices: [{ value: 'C', label: 'Celsius (°C)' }, { value: 'F', label: 'Fahrenheit (°F)' }] },
      { key: 'refreshMinutes', type: 'number', label: 'Refresh every', unit: 'minutes', min: 5, max: 120, step: 5,
        slider: true, default: 15, hint: 'How often the forecast is fetched again while a Weather widget is open.' },
      { key: 'coloredIcons', type: 'toggle', label: 'Coloured icons', default: true },
      { key: 'atmosphere', type: 'toggle', label: 'Weather backdrop', default: true,
        hint: 'Colours behind the widget that follow the weather and the time of day.' },
      { key: 'refreshNow', type: 'action', label: 'Refresh now', buttonLabel: 'Refresh every Weather widget',
        hint: 'Fetches the forecast again in every open Weather widget.' },
    ],
    groups: [
      { title: 'Display', keys: ['units', 'coloredIcons', 'atmosphere'] },
      { title: 'Updates', keys: ['refreshMinutes', 'refreshNow'] },
    ],
  },

  // 1.6.0 (GEM Shell 2026-11-28, W5-1a): parts for other widgets' points, run as Weather (its own grants and data)
  provides: [
    { point: 'gem.clock.complication', id: 'moon', component: MoonPart, label: 'Moon phase' },
    { point: 'gem.clock.complication', id: 'now', component: NowPart, label: 'Temperature now' },
  ],

  capabilities: [
    { cap: 'Network', reason: 'Searches locations and retrieves weather forecasts from Open-Meteo.' },
    { cap: 'Geolocation', reason: 'Finds the city you are in when you click "Detect my location".' },
  ]
}
