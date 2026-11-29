// docs/forge-samples/clock/entry.ts
//
// GEM FORGE SAMPLE (2026-11-06): the clock from the GEM Forge prototype (artifact "GEM Forge Prototype"). Kept here,
// outside widgets/, so `npm run build -- --all` doesn't pick it up: it is GEM Forge's first sample project. To try it
// as a widget today, copy this folder to widgets/clock/ and change its id to 'clock'.
import Widget from './Widget.vue'
import SchedulerCard from './SchedulerCard.vue'
import StopwatchCard from './StopwatchCard.vue'
import { CALENDAR_PROVIDER_POINT } from './calendarProvider'

export default {
    api: '1.0',
    id: 'clock',
    name: 'Clock',
    displayName: 'GEM Clock',
    description: 'A clock, paper calendar, timers and time tools: GEM Shell skins dress it.',
    category: 'tools',
    icon: '◷',
    version: '0.12.2',   // 0.12.2 (2026-11-29, GEM Shell DS3): its default skin (skin.css: the face, digital); its look is still its own CSS for now. 0.12.1 (2026-11-29): the analog face's hour ticks sit on the dial (they turned around a point past the centre). 0.12.0 (2026-11-29, GEM Shell's claude/clock-adaptation-design.md): dressed by GEM Shell's skins. Two faces (digital, analog), the skin's choice (variant face); its colours are customize values (--my-*: Appearance, and skins); the calendar's binding rings a variant. Its own timepiece skins, Skin Studio and the nixie / matrix / flap renderers are gone (they come back as skins), with the Read / Write capabilities they used; one arrangement of the complications. 0.11.5 (2026-11-28): the complications' Arrange opens in a GEM Shell popover (it hung under them inside Clock's box, cut off in a short place: a stack's header taking room). 0.11.4 (2026-11-28): complications from other widgets draw (GEM Shell's W5-1a: a widget point's part runs as its provider; Weather's moon phase is the first), each keyed type::point::id. 0.11.3 (2026-11-16): the sections' tabs (size L) are GEM Shell's tab strip (← / →, sideways scroll), in the skin's colours. 0.11.2 (2026-11-15): other widgets' parts through sdk.parts() (GEM Shell's provides / consumes points), shown by GEM Shell over Clock's own boxes; useSlotProviders is gone. 0.11.1: Skin Studio scrolls once (the dialog's), sized from the text. 0.11.0 (2026-11-14): the GEM Shell skin (your theme), the default; timer columns grow with the text. 0.10.2 (2026-11-14): layouts chosen as at 100 % text. 0.10.1 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    instance: 'global',
    contexts: {
        grid: { minSize: { cols: 1, rows: 1 }, defaultSize: { cols: 4, rows: 3 } },
        sidebar: { minHeight: 92, maxHeight: 900, scroll: 'self' },
        toolbar: {},
    },
    consumes: [
        { point: 'gem.clock.calendar-provider', multiple: true },
        { point: 'gem.clock.calendar-panel', multiple: true },
        { point: 'gem.clock.complication', multiple: true },
    ],
    jobs: {
        stopwatch: { card: StopwatchCard, recovery: 'resume', restartOnLaunch: true, stateVersion: 1 },
        scheduler: { card: SchedulerCard, recovery: 'resume', restartOnLaunch: true, stateVersion: 1 },
    },
    defaults: { data: {}, view: { tab: 'clock', showSeconds: true } },
    // NEW (0.12.0): its colours, as designed on the theme's palette (it follows the theme with no skin); a skin and
    // Appearance change them. kind 'fill': may be a gradient (a background); 'ratio': a ratio of GEM Shell's radius.
    customize: [
        { id: 'clock', label: 'Clock', marks: ['.clock-widget'], values: [
            { name: 'face-bg', label: 'Background', designed: '--gex-widget-bg', kind: 'fill' },
            { name: 'panel', label: 'Panels', designed: 'surface1' },
            { name: 'text', label: 'Text', designed: 'fg', textOn: 'panel' },
            { name: 'muted', label: 'Muted text', designed: 'muted', textOn: 'panel' },
            { name: 'accent', label: 'Accent', designed: 'accent', textOn: 'panel', kind: 'control' },
            { name: 'accent-2', label: 'Second accent', designed: 'cat2', textOn: 'panel', kind: 'control' },
            { name: 'edge', label: 'Edges', designed: 'border', textOn: 'panel', kind: 'decor' },
            { name: 'corners', label: 'Corners', kind: 'ratio', of: 'radius', designed: 0.875 },
        ] },
        { id: 'digital', label: 'Digital face', marks: ['.digital'], values: [
            { name: 'digit', label: 'Digits', designed: 'fg', textOn: 'panel' },
            { name: 'glow', label: 'Glow', designed: 'accent' },
        ] },
        { id: 'analog', label: 'Analog face', marks: ['.analog'], values: [
            { name: 'dial', label: 'Dial', designed: 'surface3', kind: 'fill' },
            { name: 'ticks', label: 'Ticks and numbers', designed: 'fg' },
            { name: 'hour-hand', label: 'Hour hand', designed: 'fg' },
            { name: 'minute-hand', label: 'Minute hand', designed: 'fg' },
            { name: 'second-hand', label: 'Second hand', designed: 'danger' },
        ] },
        { id: 'calendar', label: 'Calendar', marks: ['.paper-calendar'], values: [
            { name: 'paper', label: 'Paper', designed: 'surface1' },
            { name: 'ink', label: 'Ink', designed: 'fg', textOn: 'paper' },
            { name: 'rule', label: 'Lines', designed: 'border', textOn: 'paper', kind: 'decor' },
            { name: 'mark', label: 'Marks', designed: 'danger', textOn: 'paper', kind: 'control' },
            { name: 'today', label: 'Today', designed: 'accent', textOn: 'paper', kind: 'decor' },
        ] },
    ],
    settings: {
        fields: [
            { key: 'calendarProvider', type: 'provider', point: CALENDAR_PROVIDER_POINT, label: 'Calendar',
              default: 'latest', automaticLabel: 'Latest provided calendar', builtinLabel: 'Clock calendar',
              hint: 'The latest calendar provider is used automatically. Choose one here to keep using it when several are installed.' },
        ],
        groups: [{ title: 'Calendar', keys: ['calendarProvider'] }],
    },
}
