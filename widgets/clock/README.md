# GEM Clock

## 0.18.1 — two fixes (2026-12-03)

- Dragging an appointment to another day no longer selects text.
- The small calendar's line under the day is short, "Thu · Dec" (the weekday and month asked together, without the
  day, read "Thu (month: December)" and was cut off).

## 0.18.0 — GEM Shell's conversion standard (2026-12-02)

Its look is its default skin, box by box (GEM Shell's `claude/plan-2026-12-01-widget-conversion.md`); the same look.

- **Every box a user sees is a slot**, its hover, pressed, chosen and disabled looks in the skin: the clock's frame
  (`clock`), the timer cards, the small pages' wash (`compact-page`) and stopwatch symbol, and the whole paper calendar.
- **The paper calendar owns its controls** (`@slot calendar … controls(own)`): its untagged buttons, fields, lists and
  checkboxes are `calendar-button`, `-field`, `-select`, `-check` (the paper's, not GEM Shell's). Its other boxes are
  slots: `calendar-title`, `calendar-plain` (arrows, closes; `.mark`: remove, edit, skip), `calendar-dashed` (Today,
  Quick entry; `.add`), `calendar-primary`, `date-note`, `day` (states chosen, outside, today, drop: a day number's ink
  ring is `day-number:today::before`), `mark-remove`, `week-arrow`, `sheet` (the month picker, the agenda, the editor),
  `agenda-row`, `quick-result`, `binding-ring`.
- **Buttons, fields and lists elsewhere are GEM Shell's, untagged**; the focus ring is GEM Shell's (the skin's own
  outlines are gone); tips are GEM Shell's tooltips.
- **Its layout reads GEM Shell's context** (`ctx.box`, at 100 % text): no container query, no size of its own read.
- The small timer's minutes are a GEM Shell field with its unit beside it; its 🔔 is a toggle (`sound-toggle`, pressed:
  its alarm sounds). The tray cards use GEM Shell's colours. A calendar provider's "Connected" is a colour of the skin's.
- Changed slightly: a day a mark is dragged over shows a solid edge (was dashed: a skin's outline is solid); the today
  ring is a little rounder (a skin's corner is 0-50 %).

## 0.17.3 — the toolbar and the sidebar (2026-12-01)

- **Toolbar:** the time shows whole in a normal row. A small clock is its face alone across the row, its digits as tall
  as the row lets them; the menu button sits beside it, centred. A wide digital face used to get a column as wide as the
  page is tall (made for the round dial): 26 px in a toolbar row, so only the hour showed. Any wide digital face now
  gets most of the width.
- **Sidebar:** the clock shows. GEM Shell makes a sidebar row as tall as what's in it, and the clock (a size container)
  has nothing in it, so it was 0 px tall; it now takes its height from its width (5:4).

## 0.17.2 — Departure lounge (2026-12-01)

GEM Shell's proof skins, P4: `digit` is an inline-block (it looks the same), so a skin's 3D turns reach its
decorations (an inline element takes no transform nor perspective). **Departure lounge** (`skins/departure-lounge.skin.css`)
is back as a skin: split-flap cards on a black board, and on a change the old card's top half falls over the hinge.
It carries DejaVu Sans Condensed (`skin-assets/DejaVuSansCondensed.ttf`, Bitstream Vera licence).

**Matrix wake** (`skins/matrix-wake.skin.css`, P5) is back too: three layers of falling code behind a dark glass plate,
each at its own speed, and a changing digit lights up white. Its pictures (`skin-assets/matrix-rain-*.png`) are made by
`skin-assets/matrix-rain.py` (Pillow, Noto Sans CJK's half-width katakana, SIL OFL 1.1).

## 0.17.1 — the lower half across (2026-12-01)

A large clock's zones and contributions now share the page's whole width, half each (they sat in its left part, the
right empty); alone, or on a page under 420 px, one takes it all.

## 0.17.0 — large, in halves (2026-12-01)

Guillaume: on a large clock the face takes the **upper half**, as big as that half lets it be (the digital panel up to
160 % of the page's height wide, its digits up to 160 px; the dial half the page's height). The **lower half** holds
the date across, then the time zones and the contributions side by side (one column when the page is too narrow for
two, or when there are no contributions). Every shape alike: a wide large clock no longer puts them beside the face,
and a near-square one shows them too. Medium and small don't change. Every skin gets it (it's the widget's layout).

## 0.16.1 — a digit cell is a box (2026-12-01)

GEM Shell's proof skins, P3: `digit-cell` is an inline-block (it looks as before), so a skin can give it a least width
(`min-width`, in em: it follows the digits' size) and centre its character (`text-align`): Nixie laboratory's tubes are
all one width, a "1" in one as wide as a "0".

## 0.16.0 — a cell per digit (2026-12-01)

GEM Shell's proof skins (`claude/plan-2026-12-01-proof-skins.md`): the digital face's digits are a cell per character,
for skins to draw each one (a nixie tube, a split-flap card) and animate a change.
- **Slots:** `digit-cell` ("Digit cell", its states **Colon** and **Dot** on a separator) holding `digit` ("Digit").
  `digits` stays their row. `digit:changed` plays when that character changes.
- **Without a skin** they are inline: the face looks as before.
- **Skin files:** `skins/*.skin.css` are built into `.gemskin` files beside them (the starter's build; Nixie laboratory
  first).

## 0.15.1 — a ringing timer pulses (2026-11-30)

GEM Shell's skin motion (group 4, F5; `claude/skin-abilities-motion-design.md`):
- **A timer card is a skin slot** (`timer-card`, "Timer card"), with its state **Ringing** (`data-gem-skin-states`,
  `:data-gem-state` from the timer's status): skins can style a ringing timer.
- **Its default skin pulses it:** the edge in the Ringing colour and a glow that breathes
  (`@keyframes ring-pulse`, 900 ms back and forth). Under Windows' reduced motion the glow stops; the edge stays.
  Its scoped CSS no longer draws the ringing look.

## 0.15.0 — GEM Shell's widget contract (2026-11-30)

GEM Shell's widget contract refactor, R3 (`claude/widget-contract-refactor-design.md`): the clock is written like a
plain Vue component, and GEM Shell is the one source of truth for its size and variants.
- **Size from GEM Shell:** entry.ts gives `sizes: CLOCK_SIZES` (layout.ts: S below 170 x 110, L from 420 x 270, px at
  100 % text, as before). The widget reads `useGemContext().size`; `clockLayout(width, height, size)` no longer computes
  it.
- **Shape from GEM Shell:** the face-and-info layout follows `useGemContext().shape` (`shape-wide`, `shape-tall`,
  `shape-square` classes) in place of container queries.
- **Variants are `v-if`:** the analog and digital faces (`face`) and the calendar's binding rings (`rings`) are
  rendered only when chosen; the other isn't in the page. No more `data-gem-variant` tags.
- **The look is in the components:** `skin.css` and entry.ts's `customize` are gone. Each component's
  `<style skin>` block declares its colours (`@colours`: Clock, Digital face, Analog face, Calendar) and variants
  (`@variant`) and holds its default skin's rules. The face groups' colours apply only with their face
  (`when(face digital)`, `when(face analog)`).
- **One date** (`data-gem-skin="date"`) where there were two.
- Skins made before 0.15.0 may lose what they set on parts that moved (the old date, the variant tags).

## 0.14.0 — its buttons, fields and text in its default skin (2026-11-29)

GEM Shell's group 2 of skin abilities (Session O: text, decorations, controls; `claude/skin-abilities-text-design.md`).

- **Buttons and fields are GEM Shell's controls** (`data-gem-control`): `gem-button`, `gem-button-primary` (Start,
  Start timer), `gem-field` (timer names and minutes), `gem-select` (the alarm sound, a time zone), `gem-check` (the
  audible alarm: the browser's checkbox, GEM Shell's focus ring). Their look, hovers, focus and disabled states are the
  default skin's, in the clock's colours (Panels, Edges, Text, Highlight, On highlight).
- **The clock's own control slots:** the timer page's **page tabs** (New timer / Running: `aria-current="page"` is
  their selected state, was the class `active`), the **quiet buttons** (Arrange, a timer's ×) and the **menu button**.
- **Text in the skin:** the digits (the theme's code font, Digits and Glow colours), the stopwatch's digits and glow,
  the page titles' and the date's serif, the time zones' colour and hover. The digits follow a skin's
  `-gem-text-size` (`var(--gem-text-size, 1)` in their size).
- **The stopwatch dial:** its fill, shadows, dashed ring (a decoration, `::before`) and crown are the skin's.
- **Removed from the clock's CSS:** the buttons' and fields' borders, fills, corners, colours and hovers, the menu
  button's hover, the time zones' hover, the stopwatch's paint.
- **The figures use the theme's code font** (`theme(font-mono)`), not a font of their own: the clock's numbers are data
  (Guillaume: widgets reuse the theme's fonts for most of their text).
- **Kept in its CSS for now:** the face's and dial's fills (glass), the digital panel (size S), the analog and
  stopwatch dials' borders (their width follows the dial's size), the hands' and pin's shapes, the compact minutes box
  and bell (drawn by their labels), the timers' cards (their "ringing" is a state of the clock's own: the next group),
  an analog readout's digits, the labels' small capitals.
- A skin border keeps a control's outer size (`border-box`): the corner menu button and a timer's × are 2 px narrower
  inside than before.

## 0.13.0 — contributions, colours by role, its default skin (2026-11-29)

- **Contributions** (were "complications"): other widgets' parts beside the dial come through `gem.clock.contribution`
  (Weather 1.7.1 provides its moon phase and temperature there). `ContributionPicker.vue` arranges them; the
  arrangement is saved as `view.contributions` (saved arrangements start over).
- **Colours named by role:** Highlight (was Accent), Ringing (was Second accent), Secondary text (was Muted text), and a
  new **On highlight** (the text on highlighted buttons: was written `#071117`). A skin's or the user's colours under
  the old names start over. "Online" in the calendar bar is the theme's success colour.
- **Each face's colours** are used only while the skin shows that face (`enabledWhen` on the variant `face`); the
  dial's ticks and hands are checked for readability on the dial (`textOn: 'dial'`).
- **Glass:** the face (Clock) and the dial (Analog face) can be glass when the theme makes widgets glass
  (`surface`, `data-gem-surface`); a skin can keep them solid (Skins page ▸ Colours ▸ Can be glass).
- **Its default skin** (`skin.css`) draws the hands' and pin's colours and shadows (following the hands' values) and
  the dial's shadows. Kept in the clock's CSS for now: the face's and dial's fills (glass), the digital panel (it
  changes at size S), the dial's border, the hands' and pin's shapes.

## 0.12.0 — dressed by GEM Shell's skins (2026-11-29)

GEM Shell's `claude/clock-adaptation-design.md`. Clock no longer has a skin system of its own:
- **Two faces, digital and analog**, both drawn as one skin variant (`face`): the skin worn picks (digital when none
  does), so Clock's code never knows which shows (`ClockFace.vue`; the date is written for each face, the analog one
  hidden at size M).
- **Its colours are `customize` values** (entry.ts: Clock, Digital face, Analog face, Calendar), designed on the theme's
  palette: with no skin it follows the theme. Appearance changes them, and a skin carries its own. `face-bg` and `dial`
  may be gradients (`kind: 'fill'`); `corners` is a ratio of GEM Shell's radius.
- **The calendar's binding rings** are a variant (`rings: shown | none`).
- **Skins** for it are GEM Shell skins (`skins/`: Grand Central, Quiet system; import them from Appearance ▸ Skins).
- **Gone:** the timepiece skins (`skins.ts`, `useTimepieceSkins.ts`), Skin Studio, the skin menu, the nixie / matrix /
  flap renderers (they come back as skins in GEM Shell's skins' second pass), and the Read / Write capabilities only
  those skin files used. The contributions have one arrangement (it was per skin).

## 0.11.5 — Arrange in a popover (2026-11-28)

The contributions' Arrange opens in a GEM Shell popover below its button (`ContributionPicker.vue`,
`sdk.ui().openPopover`): drawn above everything and kept on screen. It used to hang under the contributions inside
Clock's own box, which cut it off in a short place (a stack's header taking room, a low row). Its lists follow each
change; a click elsewhere, Esc or Arrange again closes it.

## 0.11.4 — contributions from other widgets (2026-11-28)

At size L, contributions another widget provides (`gem.clock.contribution`) now draw beside the dial: GEM Shell draws
each over its `PartSlot`, from the provider's own code, running as the provider (its own permissions and data). The
first one is Weather's moon phase. A provider may give several for this point, one per `provides` entry `id`:
`PartSlot` mounts with `sdk.parts().mount(el, point, type, id)`, and the arrangement is saved under
`type::point::id` (`useClockParts.ts` `partKey`). Each slot is at least 3.2 em high (the part fills it).

## 0.11.3 — GEM Shell's tab strip (2026-11-16)

At size L the sections (Clock, Calendar, Timers, Stopwatch) are GEM Shell's tab strip, in the skin's colours: ← / →
switch, and they scroll sideways when the clock is narrow. The skin's name stays after them.

## 0.11.2 — other widgets' parts through GEM Shell (2026-11-15)

- Clock's three points (`gem.clock.calendar-provider`, `gem.clock.calendar-panel`, `gem.clock.contribution`, all
  in `consumes`) are read with `sdk.parts().list(point)`: the providers and their static `props`. GEM Shell's older
  `useSlotProviders` (the provider's component drawn inside Clock with Clock's own SDK) is gone.
- Calendar providers work as before: their `props.calendarContract` comes from the list, and their data still comes
  over scoped messaging under the provider's own identity.
- Contributions and calendar panels show in a `PartSlot` (`PartSlot.vue`): GEM Shell draws the provider's part over
  that box from the provider's own code (`sdk.parts().mount`), never in Clock's tree. Widget points run as their
  provider, which GEM Shell doesn't show yet: the slot says so (`E_LATER`) instead of drawing anything.
- The list is read when Clock mounts: a provider installed later shows after Clock reloads.
- Saved contribution layouts and the calendar choice keep their `type::point` keys.

## 0.10.0 — Alarm sounds and quick appointment entry

- Timers and calendar reminders share a persisted Clock alarm sound. Bright chime, desk bell, digital pulse and a
  gentler rising tone are generated locally as WAV audio and continue to play through Audio Rack.
- The full timer setup page offers a compact sound selector and an immediate preview. Small timer layouts inherit the
  saved choice without sacrificing timer space.
- New appointments have an optional Quick entry surface. It understands conservative phrases such as
  `Dentist next Friday at 2pm for 45 minutes, remind me 1 hour before`, previews the interpreted date and reminder,
  and only fills the normal form after confirmation. Saving remains a separate final action.
- Natural entry supports today/tomorrow, weekdays, ISO or named dates, 12/24-hour times, noon/midnight, all-day
  events, durations and reminder offsets. Unrecognized details remain visible instead of being silently guessed.

GEM Clock is a responsive time centre. A tiny placement is a clock, a medium one adds the date, and a large one has
Clock, Calendar, Timers and Stopwatch tabs without requiring another window.

## 0.9.3 alarm-aware quitting

- A running or ringing countdown/reminder now registers a live Shell close warning. Quitting asks for confirmation
  and explains that GEM Shell cannot play the alarm while closed; paused timers remain available without nagging.
- The scheduler card exposes its state as a polite live region and escalates a ringing alarm assertively for screen
  readers, taking a small accessibility step from the roadmap.

## 0.9.2 jobs that survive a normal restart

- The Shell job API now has an explicit `restartOnLaunch` capability for recoverable jobs. Clock enables it for the
  scheduler and stopwatch, so their journal and checkpoint remain available after a normal app close, not only after
  a crash, window handover or Windows session shutdown.
- On the next launch, the Shell mounts the Clock job card invisibly long enough to reclaim that journal. The restored
  operation card therefore appears and resumes without requiring the user to open Clock's Running tab first.

## 0.9.1 startup recovery and spacious appointment editor

- The scheduler and stopwatch can be reclaimed immediately from an interrupted-run journal without waiting for a
  Clock view to mount. This restores the job card, ticking logic and Audio Rack alarm path before a recovered deadline
  arrives.
- Large calendars use their available surface for one complete appointment form. Compact week calendars retain the
  short paged editor that prevents overflow in constrained placements.

## 0.9.0 architecture, keyboard calendar and alarm snoozing

- Local and provided calendars now share one typed source adapter. Provider selection, capabilities and mutations no
  longer branch throughout the root widget, while legacy calendar panels continue to render through one surface.
- Responsive breakpoints and page availability live in a pure layout policy with boundary tests instead of being
  scattered through the view.
- Calendar days use one roving tab stop. Arrow keys move by a day or week, Page Up/Down changes the visible week or
  month, and Home returns to today.
- A ringing timer or appointment reminder can be snoozed for five minutes from the widget, its contextual menu or
  its persistent job card. Snoozed calendar reminders survive reminder synchronization and app restarts.
- Calendar occurrences and slot providers are typed end to end; production Clock code no longer relies on `any`.

## 0.8.1 visible appointments in short months

- When six complete month rows make the day cells too short for stacked content, the first appointment moves beside
  its day number. Its colour, abbreviated title and × remain visible rather than being clipped below the cell.

## 0.8.0 vintage split-flap clock

- Departure lounge is a fifth built-in skin, drawn entirely in CSS as a wood-and-metal split-flap clock. Each changed
  character performs its own short mechanical turn, including timer and stopwatch readouts, while reduced-motion
  mode keeps the cards still.
- Appointment × controls are larger and pinned inside their rows, so the six-week month grid cannot clip them away.
  The selected-date agenda control now shares the calendar header's vertical centre with Today, below the rings.

## 0.7.0 day controls and agenda

- Every visible appointment label has a compact × control. It confirms removal and treats a repeating appointment
  as one occurrence, leaving the rest of its series intact.
- The selected-date note opens a compact agenda for that day with full titles and times, edit/remove controls and a
  direct New appointment action. The week calendar keeps the smaller inline controls without covering its days.

## 0.6.1 calendar actions and calmer Matrix rain

- A calendar day's right-click menu can remove a one-off appointment, one occurrence of a repeating appointment, or
  its whole series. Destructive choices confirm their exact scope before changing either local or provided calendars.
- Matrix rain falls at half its previous speed. Its decorative characters ignore pointer input and force a normal
  cursor, so hovering them no longer suggests that a line can be moved.

## 0.6.0 contextual clock and calendar providers

- Calendar selection moved out of the calendar surface and into Clock's Control Panel settings. Automatic mode uses
  the most recently registered provider, while Clock calendar and each named provider remain explicit choices.
- A reusable `provider` settings field lets GEM Shell populate a trusted setting from an extension point instead of
  making widgets duplicate a provider picker in their own content.
- Calendar rescheduling now uses pointer capture and calendar-grid hit testing, so the shell's native drag boundary
  cannot swallow a drop after showing its preview.
- The `…` button remains the view and skin menu. Right-click is contextual: days create or edit appointments, Clock
  edits its world zones, and the timer and stopwatch pages expose their relevant commands.
- The three large-layout world clocks are editable inline from the complete IANA time-zone list and persist with the
  placement. Matrix rain now overfills the face vertically so animation never reveals an empty lower band.

## 0.5.0 recurring exceptions and paper rescheduling

- Recurring events support bounded, persisted single-occurrence exceptions. Editing one occurrence can change its
  date, time, title, duration, reminder, sound and notes without rewriting the rest of the series.
- The occurrence editor explicitly offers This occurrence and Whole series scopes. The day agenda can skip one
  occurrence or remove its entire series.
- Calendar marks can be dragged to another paper day. One-off events move normally; recurring marks create a stable
  exception while preserving their wall-clock time and reminder identity.
- Moved occurrences are found even when their original generated date is outside the visible calendar window, and
  cancelled occurrences no longer create reminder jobs.
- External providers with update capability receive the updated series and its exceptions through the existing
  versioned calendar contract; read-only providers keep drag and edit controls disabled.

## 0.4.6 compact tool pages and cleaner paper

- The selected calendar date lives at the upper-right instead of consuming a footer over the final calendar row.
- Marking a day is now a double-click gesture advertised by its hover tooltip; the overlapping Mark this date button
  is gone.
- Calendar binding rings are a skin value (`flex` or `none`), and Matrix wake omits them by default.
- Short Timers and Stopwatch views omit their redundant page headings. Timer setup and running timers are separate
  pages, and active timer rows are paged to keep the widget free of outer scrollbars.
- The short Stopwatch composition uses a smaller face, tighter spacing, and a bounded lap preview.

## 0.4.5 overlays and resumable time tools

- The `…` menu is a true overlay at every size; compact layouts no longer reserve a blank strip for it.
- Matrix rain uses eight overlaid columns behind the readout instead of being pushed into a vertical strip beside it.
- Medium timer rows can render a compact version of the selected face, including a miniature Nixie tube bank.
- Paused timers and stopwatches retain their operations-tray jobs and can be resumed directly from their cards.
- The generated alarm Blob is assigned through Audio Rack's source path so it is loaded and connected to the SFX bus.
- The skin manager obtains Clock's shared reactive skin store from its injected SDK, and lists built-in and imported
  skins without passing Vue refs through the popover boundary.

## 0.4.4 time centre

- Four trusted face renderers: Quiet system digital, Grand Central analog, Nixie laboratory and Matrix wake.
- The clock face now sizes against its own grid column, so its date, zones and contributions never overlap it.
- The Skins page is replaced by a skin submenu which switches immediately, loads `.gemskin` files, or opens the full
  skin manager. The top-right `…` button opens that Clock menu.
- Views which cannot provide useful controls at the current size are disabled in that menu. Resizing an open view
  below its useful minimum returns safely to Clock.
- Medium placements give Timers a compact creation and control surface rather than a status-only summary. Calendar
  remains a date/next-appointment card and Stopwatch remains directly controllable.
- Visible stopwatch and countdown values refresh to hundredths while persistent jobs retain their efficient background
  schedule. Small analog faces use the full available widget height.
- Medium calendars become a seven-day paper view with previous/next-week navigation. Appointment editing uses short
  pages for time, recurrence, reminders and the day's agenda instead of a scrolling field stack.
- The centered skin manager has a bounded dialog surface. Imported files are copied into Clock's private persisted
  collection, and removing an imported skin deletes that copy without changing its source file.
- The generated alarm is exposed to Audio Rack as a CSP-safe local Blob rather than a blocked `data:` media URL.
- The menu button owns a reserved top-right lane instead of covering faces. Week navigation uses tall arrows over the
  end day cells, calendar headings are centred, the month/year opens a picker, and Today restores the current date.
- Active timers have confirmed removal and the stopwatch has a confirmed Reset in compact and full layouts.
- With enough room, countdowns and the stopwatch reuse the selected face renderer—including real Nixie tubes, a
  chronograph-like analog readout, and Matrix rain. Matrix columns now remain visible behind the main digits.
- Manage Skins shows built-in and imported looks together. Built-ins have an explicitly disabled removal action;
  imported and duplicated copies can be removed from Clock's private collection.
- Nixie laboratory is built from CSS glass envelopes, ghost cathodes, thin glowing numerals, pins and a base rail.
  It needs no image assets, and existing digit/glow/edge skin tokens continue to colour the whole construction.
- Timepiece skins style both the clock and its paper calendar. They use the common `.gemskin` extension and carry a
  `skin` compatibility header (`family: "timepiece"`, schema, targets `clock` and `calendar`). The common header is
  `shared/skin-file`. Game/Media Library exports now identify themselves as `family: "library-store"`; old headerless
  library skins still load. An incompatible file is named for what it is instead of being called corrupt.
- The paper calendar is part of a large widget. It has six complete weeks, month navigation and skin tokens for its
  paper, ink, rules, handwritten marks and today's pencil circle.
- Calendar marks have an agenda editor, duration, notes, IANA time zone and daily/weekly/monthly/yearly recurrence.
  Recurring wall times remain stable through daylight-saving changes and each occurrence gets its own reminder id.
- `gem.clock.calendar-provider` is a versioned data-provider point; Clock's Control Panel setting chooses Clock
  storage, the latest installed provider, or one named provider and can merge Clock's marks into providers that advertise import support.
  The earlier `gem.clock.calendar-panel` remains as a compatible visual-panel option.
- `gem.clock.contribution` (multiple) lets other widgets contribute small components. Users can show, hide and order
  up to three, with a different arrangement saved for every clock face.
- One global Clock owner prevents duplicate alarms while each placement still saves its own skin and current tab.

## Background time tools

- Stopwatch: start, pause, reset and laps. A real `stopwatch` background job keeps an operations-tray card live while
  the widget is unloaded and checkpoints its state for recovery.
- Multiple countdowns: named timers, quick presets, pause/resume/dismiss, and one `scheduler` background job. Its tray
  card shows the next countdown or the alarm that is ringing. The scheduler checkpoints absolute deadlines so an
  elapsed timer is recognized after job recovery.
- Audible alarms are optional. Starting a timer primes GEM's Audio Rack from the user's gesture and holds its local
  generated WAV handle with the scheduler job. A silent or autoplay-refused alarm still calls job attention.
- The calendar now holds real shared marks. Choose a paper day, enter a time or all-day mark, and optionally schedule
  a silent or audible reminder. Calendar reminders and countdowns use the same scheduler job and absolute deadlines.
- The skin manager duplicates built-ins, edits every timepiece and paper-calendar token with a live preview, stores
  user skins for every Clock, and imports/exports compatible `.gemskin` files.

## Calendar provider contract

A provider declares `gem.clock.calendar-provider` and static metadata in
`props.calendarContract`: `{ contract: "gem.calendar", version: 1, label, capabilities }`. Clock discovers the
provider over scoped widget messaging with `gem.calendar.v1.discover`. A mounted provider answers with
`gem.calendar.v1.snapshot`; Clock targets mutations to the answering instance on `gem.calendar.v1.command` and
refreshes after `gem.calendar.v1.changed`. The payload and command types live in `calendarProvider.ts`.

This split is deliberate: the point makes an installed provider discoverable and supplies its label/capabilities;
the message bus keeps data and mutations under the provider widget's own identity. Unsupported contract versions
are ignored, an offline provider is shown clearly, and the local calendar is never deleted when another source is
selected.

## Next milestones

1. Alarm-volume and reduced-motion accessibility preferences.
2. Broader natural-entry phrases (recurrence and named time zones) after the conservative parser has real use.
3. Dedicated calendar-provider work remains parked until it can be treated as its own full widget project.
