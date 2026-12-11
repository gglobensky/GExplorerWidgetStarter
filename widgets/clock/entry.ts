// docs/forge-samples/clock/entry.ts
//
// GEM FORGE SAMPLE (2026-11-06): the clock from the GEM Forge prototype (artifact "GEM Forge Prototype"). Kept here,
// outside widgets/, so `npm run build -- --all` doesn't pick it up: it is GEM Forge's first sample project. To try it
// as a widget today, copy this folder to widgets/clock/ and change its id to 'clock'.
import Widget from './Widget.vue'
import SchedulerCard from './SchedulerCard.vue'
import StopwatchCard from './StopwatchCard.vue'
import { CALENDAR_PROVIDER_POINT } from './calendarProvider'
import { CLOCK_SIZES } from './layout'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'clock',
    name: 'Clock',
    displayName: 'GEM Clock',
    description: 'A clock, paper calendar, timers and time tools: GEM Shell skins dress it.',
    category: 'tools',
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was '◷')
    version: '0.18.1',   // 0.18.1 (2026-12-03): dragging an appointment selects no text; the small calendar's line under the day is short ("Thu · Dec": it read "Thu (month: December)", cut off). 0.18.0 (2026-12-02, GEM Shell's conversion standard: claude/plan-2026-12-01-widget-conversion.md): every box a user sees is a skin slot with its hover, pressed, chosen and disabled looks (the frame, timer cards, small pages, the paper calendar's paper, sheets, days, buttons and fields); its buttons, fields and lists GEM Shell's untagged, the paper calendar's its own (an area owning its controls: calendar-button, -field, -select, -check); the focus ring GEM Shell's; GEM Shell's tooltips; its layout from GEM Shell's context (no container query, no size of its own read); the small timer's minutes a GEM Shell field and its 🔔 a toggle; the tray cards in GEM Shell's colours. 0.17.4 (2026-12-01): its slots' labels and states declared once (@slot, the skin API's new words: GEM Shell's claude/skin-api-pain-points-design.md), its tags carrying only their names; the same look and manifest. 0.17.3 (2026-12-01): in the toolbar and the sidebar: a small clock is its face across the whole row, its digits as tall as the row lets them (a wide digital face was given the page's height in width: the minutes were cut off); in the sidebar its height comes from its width (5:4; it was 0 px tall). 0.17.2 (2026-12-01, the proof skins, P4): a digit is an inline-block (a skin's 3D turns on its decorations: Departure lounge's flap); skins/departure-lounge.skin.css. 0.17.1 (2026-12-01): a large clock's lower half fills the page's width (the zones and contributions were left in its left part). 0.17.0 (2026-12-01): large, in halves: the face takes the upper half (bigger: the digits up to 160 px), the date, zones and contributions the lower half (zones and contributions side by side), in every shape. 0.16.1 (2026-12-01, the proof skins, P3): a digit cell is an inline-block (a skin may give it a least width: tubes of one width). 0.16.0 (2026-12-01, the proof skins, P1): the digital digits are a cell per character (slots digit-cell, its states colon and dot, and digit): a skin can draw each one and animate its change; as plain text without a skin. 0.15.1 (2026-11-30, GEM Shell's skin motion, F5): a timer card is a skin slot (timer-card, its state ringing), and a ringing one pulses (its default skin; still under reduced motion). 0.15.0 (2026-11-30, GEM Shell's widget contract refactor): its face is the one the skin chose, rendered alone (v-if on GEM Shell's context; the other face isn't in the DOM), the date written once; its size class is GEM Shell's (sizes: layout.ts CLOCK_SIZES; no data-gem-size of its own), its clock page laid out by the context's shape and face; its look and colours in its components' <style skin> (skin.css and entry.ts customize gone); the calendar's binding rings rendered the same way. 0.14.2 (2026-11-30): the wide clock page's layout applies (its grid moved inside the page, the size container: the dial, set beside the date and zones, was pushed out of the clock). 0.14.1 (2026-11-30): the analog dial is a circle as large as the clock page allows (it was stretched into an oval by its grid row on a page that isn't square), the date, zones and contributions in the room left beside it or under it (none on a near-square page); data-gem-size on the clock's root, the size skins follow (GEM Shell's @size). 0.14.0 (2026-11-29, GEM Shell Session O): its buttons and fields are GEM Shell's controls (data-gem-control), the page tabs, quiet buttons and menu button slots of its own (the page tabs' selected state: aria-current); the digits', stopwatch's, titles' and date's text, the stopwatch dial's paint and dashed ring (a decoration) in the default skin; the figures in the theme's code font. 0.13.0 (2026-11-29, GEM Shell Session N): "complications" are contributions (the point gem.clock.contribution; saved arrangements start over); colours named by role (Highlight, Ringing, Secondary text, On highlight: a skin's or the user's colours under the old names start over); the digital and analog values used only while that face shows (enabledWhen); the dial's readability (textOn); the face and the dial can be glass (surface); the hands', pin's and dial's look in the default skin (skin.css). 0.12.2 (2026-11-29, GEM Shell DS3): its default skin (skin.css: the face, digital); its look is still its own CSS for now. 0.12.1 (2026-11-29): the analog face's hour ticks sit on the dial (they turned around a point past the centre). 0.12.0 (2026-11-29, GEM Shell's claude/clock-adaptation-design.md): dressed by GEM Shell's skins. Two faces (digital, analog), the skin's choice (variant face); its colours are customize values (--my-*: Appearance, and skins); the calendar's binding rings a variant. Its own timepiece skins, Skin Studio and the nixie / matrix / flap renderers are gone (they come back as skins), with the Read / Write capabilities they used; one arrangement of the contributions. 0.11.5 (2026-11-28): the contributions' Arrange opens in a GEM Shell popover (it hung under them inside Clock's box, cut off in a short place: a stack's header taking room). 0.11.4 (2026-11-28): contributions from other widgets draw (GEM Shell's W5-1a: a widget point's part runs as its provider; Weather's moon phase is the first), each keyed type::point::id. 0.11.3 (2026-11-16): the sections' tabs (size L) are GEM Shell's tab strip (← / →, sideways scroll), in the skin's colours. 0.11.2 (2026-11-15): other widgets' parts through sdk.parts() (GEM Shell's provides / consumes points), shown by GEM Shell over Clock's own boxes; useSlotProviders is gone. 0.11.1: Skin Studio scrolls once (the dialog's), sized from the text. 0.11.0 (2026-11-14): the GEM Shell skin (your theme), the default; timer columns grow with the text. 0.10.2 (2026-11-14): layouts chosen as at 100 % text. 0.10.1 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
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
        { point: 'gem.clock.contribution', multiple: true },
    ],
    jobs: {
        stopwatch: { card: StopwatchCard, recovery: 'resume', restartOnLaunch: true, stateVersion: 1 },
        scheduler: { card: SchedulerCard, recovery: 'resume', restartOnLaunch: true, stateVersion: 1 },
    },
    defaults: { data: {}, view: { tab: 'clock', showSeconds: true } },
    // CHANGED (0.15.0, 2026-11-30): its colours are declared in its components' <style skin> blocks (@colours: Widget.vue,
    // ClockFace.vue, CalendarPanel.vue); the build gives this definition its customize. Its size classes: GEM Shell's,
    // from these thresholds (px at 100 % text: layout.ts CLOCK_SIZES), its context's size (useGemContext).
    sizes: CLOCK_SIZES,
    settings: {
        fields: [
            { key: 'calendarProvider', type: 'provider', point: CALENDAR_PROVIDER_POINT, label: 'Calendar',
              default: 'latest', automaticLabel: 'Latest provided calendar', builtinLabel: 'Clock calendar',
              hint: 'The latest calendar provider is used automatically. Choose one here to keep using it when several are installed.' },
        ],
        groups: [{ title: 'Calendar', keys: ['calendarProvider'] }],
    },
}
