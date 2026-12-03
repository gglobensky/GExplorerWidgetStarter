<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import type { PartProvider, WidgetPlacement, WidgetSdk, TabItem } from 'gexplorer/widgets'
import CalendarSurface from './CalendarSurface.vue'
import PartSlot from './PartSlot.vue'
import { partKey, useClockParts } from './useClockParts'
import { CONTRIBUTION_POINT } from './calendarProvider'
import ClockFace from './ClockFace.vue'
import { CITIES, fmt, TIME_ZONES, timeZoneLabel } from './zones'
import { clockRuntime, type ClockTimer } from './runtime'
import { durationText } from './time'
import ContributionPicker from './ContributionPicker.vue'
import { clockEventReminders, useClockCalendar, type ClockEvent } from './useClockCalendar'
import { calendarOccurrences, type CalendarOccurrence } from './calendar'
import { clockLayout, type ClockTab } from './layout'
import { useGemContext } from 'gexplorer/widgets'   // 0.15.0: GEM Shell's context (size, shape, the skin's face)
import { useCalendarSource } from './useCalendarSource'
import { ALARM_SOUNDS, type AlarmSoundId } from './alarmTone'

// CHANGED (0.12.0): no skin of Clock's own (GEM Shell's skins dress it); one arrangement of the contributions
type ClockConfig = { view?: { tab?: ClockTab; showSeconds?: boolean; calendarProvider?: string; timeZones?: string[]; contributions?: string[] } }
const props = defineProps<{ sourceId: string; placement?: WidgetPlacement; config?: ClockConfig }>()
const sdk = inject<WidgetSdk>('widgetSdk')
const settings = sdk?.settings?.()
const runtime = sdk ? clockRuntime(sdk) : null
const notify = (text: string) => { void sdk?.ui?.().snack({ id: 'clock', text, dedupe: 'replace', timeoutMs: 6000 }) }
const calendar = useClockCalendar(sdk, notify)
const now = ref(new Date())
const viewStamp = ref(Date.now())
let reminderMinute = -1
const tick = setInterval(() => {
  const at = Date.now()
  viewStamp.value = at
  if (Math.floor(at / 1000) !== Math.floor(now.value.getTime() / 1000)) now.value = new Date(at)
  const minute = Math.floor(at / 60_000)
  if (minute !== reminderMinute) { reminderMinute = minute; syncActiveReminders(false) }
}, 10)
onBeforeUnmount(() => clearInterval(tick))

// 0.15.0: the size class is GEM Shell's (entry.ts sizes, the context: the clock's CSS and its skins read the same)
const ctx = useGemContext()
// 0.10.2 (2026-11-14): the box "as at 100 %" text: layout.ts's sizes are at 100 %, so at large text the clock picks the
// layout of a smaller box (fewer pages, the compact calendar...). CHANGED (0.18.0): GEM Shell's context's (ctx.box)
const width = computed(() => ctx.box.width)
const height = computed(() => ctx.box.height)
// NEW (0.18.0, 2026-12-02; GEM Shell's conversion standard): what the box has room for, from the context (were container
// queries: they measured the box at the text's size, the context is at 100 %)
const room = computed(() => ({
  'tools-narrow': ctx.box.width <= 560, 'tools-short': ctx.box.height <= 390,      // the timer and stopwatch pages
  'info-one-column': ctx.box.width <= 444,                                          // a large clock's zones and contributions
  'timer-form-tight': ctx.box.width <= 320, 'no-symbol': ctx.box.width <= 125, 'one-line': ctx.box.height <= 62,   // small pages
}))
const size = computed(() => ctx.size)
const layout = computed(() => clockLayout(width.value, height.value, size.value))
const showSeconds = computed(() => props.config?.view?.showSeconds !== false)
const CLOCK_TABS: TabItem[] = [
  { id: 'clock', title: 'Clock' }, { id: 'calendar', title: 'Calendar' },
  { id: 'timers', title: 'Timers' }, { id: 'stopwatch', title: 'Stopwatch' },
]
const initialTab = props.config?.view?.tab
const selectedTab = ref<ClockTab>(initialTab === 'calendar' || initialTab === 'timers' || initialTab === 'stopwatch' ? initialTab : 'clock')
watch(() => props.config?.view?.tab, value => { if (value === 'clock' || value === 'calendar' || value === 'timers' || value === 'stopwatch') selectedTab.value = value })
const date = computed(() => now.value.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }))
// FIX (0.18.1): the small calendar's line under the day, short ("Thu · Dec"; weekday and month asked together, without the
// day, read "Thu (month: December)" and was cut off)
const compactDateLabel = computed(() => `${now.value.toLocaleDateString([], { weekday: 'short' })} · ${now.value.toLocaleDateString([], { month: 'short' })}`)
const chosenTimeZones = ref((props.config?.view?.timeZones?.length ? props.config.view.timeZones : CITIES.map(([, zone]) => zone)).slice(0, 3))
const editingZoneIndex = ref(-1)
const zones = computed(() => chosenTimeZones.value.map(timeZone => ({ city: timeZoneLabel(timeZone), timeZone, time: fmt(now.value, timeZone) })))
const contributionProviders = useClockParts(sdk, CONTRIBUTION_POINT)
const calendarPreference = computed(() => String(settings?.values.calendarProvider ?? props.config?.view?.calendarProvider ?? 'latest'))
const calendarSource = useCalendarSource(sdk, calendar, calendarPreference)
const { selected: selectedCalendarProvider, events: activeCalendarEvents, canCreate: calendarCanCreate, canUpdate: calendarCanUpdate,
  canRemove: calendarCanRemove, legacyProvider, external: externalCalendar } = calendarSource
const savedLayout = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 3) : null
const contributionLayout = ref<string[] | null>(savedLayout(props.config?.view?.contributions))
const arrangingContributions = ref(false)
const contributionId = (provider: PartProvider) => partKey(provider)
const selectedContributionIds = computed(() => contributionLayout.value ?? contributionProviders.value.slice(0, 3).map(contributionId))
const shownContributions = computed(() => selectedContributionIds.value
  .map(id => contributionProviders.value.find(provider => contributionId(provider) === id))
  .filter((provider): provider is PartProvider => Boolean(provider)).slice(0, 3))
const hiddenContributions = computed(() => contributionProviders.value.filter(p => !selectedContributionIds.value.includes(contributionId(p))))
// 0.11.5: arranging in a GEM Shell popover below "Arrange" (never cut off by a short place, as the box hanging under the
// contributions was); its lists follow each change (update)
type ClockPopover = ReturnType<ReturnType<NonNullable<WidgetSdk['ui']>>['openPopover']>
let contributionPopover: ClockPopover = null
let contributionPopoverClosedAt = 0
const pickerItem = (provider: PartProvider) => ({ id: contributionId(provider), label: provider.label || provider.name, from: provider.name })
const pickerProps = () => ({
  shown: shownContributions.value.map(pickerItem), hidden: hiddenContributions.value.map(pickerItem), max: 3,
  onMove: moveContribution, onHide: removeContribution, onAdd: addContribution,
})
function toggleContributionPicker(ev: MouseEvent) {
  if (contributionPopover) { contributionPopover.close(); return }
  // GEM Shell closes it on a press on its anchor: that same click mustn't open it again
  if (Date.now() - contributionPopoverClosedAt < 400) return
  contributionPopover = sdk?.ui?.().openPopover({
    anchor: ev.currentTarget as HTMLElement, component: ContributionPicker, placement: 'below', props: pickerProps(),
    onClose: () => { contributionPopover = null; contributionPopoverClosedAt = Date.now(); arrangingContributions.value = false },
  }) ?? null
  arrangingContributions.value = !!contributionPopover
}
watch([shownContributions, hiddenContributions], () => contributionPopover?.update(pickerProps()))
onBeforeUnmount(() => contributionPopover?.close())
const timerMinutes = ref(10)
const timerLabel = ref('Kitchen timer')
const timerAudible = ref(true)
const chosenAlarmSound = computed<AlarmSoundId>({
  get: () => runtime?.alarmSound.value ?? 'chime',
  set: value => runtime?.setAlarmSound(value),
})
const timerToolPage = ref<'setup' | 'running'>('setup')
const timerListPage = ref(0)
const stopwatchElapsed = computed(() => durationText(runtime?.stopwatchElapsed(viewStamp.value) ?? 0, 2))
const visibleTimers = computed(() => runtime?.timers.value.filter(t => t.status !== 'done' && t.source !== 'calendar') ?? [])
const nextTimer = computed(() => visibleTimers.value.find(timer => timer.status === 'ringing') ?? runtime?.nextTimer() ?? visibleTimers.value[0] ?? null)
const timerRemaining = (timer: { status: string; endAt: number; remainingMs: number }) => timer.status === 'running' ? Math.max(0, timer.endAt - viewStamp.value) : timer.remainingMs
const pageAvailable = computed(() => layout.value.pages)
const compactCalendar = computed(() => layout.value.compactCalendar)
const richTimeTools = computed(() => layout.value.richTimeTools)
const compactStyledTimer = computed(() => layout.value.compactStyledTimer)
const timersPerPage = computed(() => layout.value.timersPerPage)
const timerPageCount = computed(() => Math.max(1, Math.ceil(visibleTimers.value.length / timersPerPage.value)))
const pagedTimers = computed(() => visibleTimers.value.slice(timerListPage.value * timersPerPage.value, (timerListPage.value + 1) * timersPerPage.value))
const nextAppointment = computed(() => {
  const start = new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate()).getTime()
  return calendarOccurrences(activeCalendarEvents.value, start, now.value.getTime() + 2 * 366 * 24 * 60 * 60_000, 500)
    .find(event => event.endsAt > now.value.getTime()) ?? null
})
const nextAppointmentWhen = computed(() => {
  const event = nextAppointment.value
  if (!event) return 'Nothing else marked'
  if (event.allDay) return 'All day'
  const sameDay = new Date(event.startsAt).toDateString() === now.value.toDateString()
  return new Date(event.startsAt).toLocaleString([], sameDay ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
})

watch(() => props.config?.view?.timeZones, value => {
  if (value?.length) chosenTimeZones.value = value.slice(0, 3)
}, { deep: true })
watch(() => props.config?.view?.contributions, value => { const v = savedLayout(value); if (v) contributionLayout.value = v }, { deep: true })
watch([activeCalendarEvents, selectedCalendarProvider], () => syncActiveReminders(false), { deep: true, immediate: true })
watch([width, height, selectedTab], () => {
  if (!pageAvailable.value[selectedTab.value]) setTab('clock')
}, { immediate: true })
watch([() => visibleTimers.value.length, timerPageCount], () => { timerListPage.value = Math.min(timerListPage.value, timerPageCount.value - 1) })

function setTab(tab: ClockTab) {
  if (!pageAvailable.value[tab]) return
  selectedTab.value = tab
  void sdk?.setView?.({ tab })
}
function previewAlarmSound() { void runtime?.previewAlarmSound(chosenAlarmSound.value) }
function setTimeZone(index: number, timeZone: string) {
  if (!TIME_ZONES.includes(timeZone)) return
  chosenTimeZones.value = chosenTimeZones.value.map((value, at) => at === index ? timeZone : value)
  editingZoneIndex.value = -1
  void sdk?.setView?.({ timeZones: chosenTimeZones.value })
}
async function openViewMenu(event: MouseEvent) {
  if (!sdk?.ui) return
  event.preventDefault()
  event.stopPropagation()
  const timerCount = visibleTimers.value.length
  const appointment = nextAppointment.value?.title.slice(0, 58)
  const choice = await sdk.ui().menu(event, [
    { id: 'clock', label: 'Clock' },
    { id: 'calendar', label: appointment ? `Calendar · ${appointment}` : 'Calendar', disabled: !pageAvailable.value.calendar, title: pageAvailable.value.calendar ? undefined : 'Make the widget larger to use Calendar' },
    { id: 'timers', label: timerCount ? `Timers · ${timerCount} active` : 'Timers', disabled: !pageAvailable.value.timers, title: pageAvailable.value.timers ? undefined : 'Make the widget larger to use Timers' },
    { id: 'stopwatch', label: runtime?.stopwatch.status === 'running' ? 'Stopwatch · running' : 'Stopwatch', disabled: !pageAvailable.value.stopwatch, title: pageAvailable.value.stopwatch ? undefined : 'Make the widget larger to use Stopwatch' },
  ], { preferred: selectedTab.value, label: 'Clock view' })
  if (choice === 'clock' || choice === 'calendar' || choice === 'timers' || choice === 'stopwatch') setTab(choice)
}
async function openContextMenu(event: MouseEvent) {
  if (!sdk?.ui) return
  event.preventDefault()
  event.stopPropagation()
  const zoneElement = (event.target as Element | null)?.closest?.('[data-zone-index]') as HTMLElement | null
  if (selectedTab.value === 'clock') {
    const directIndex = zoneElement ? Number(zoneElement.dataset.zoneIndex) : -1
    const choice = await sdk.ui().menu(event, [
      ...(directIndex >= 0 ? [{ id: `zone:${directIndex}`, label: `Change ${zones.value[directIndex]?.city || 'time zone'}…` }] : zones.value.map((zone, index) => ({ id: `zone:${index}`, label: `Change ${zone.city}…` }))),
      { id: 'seconds', label: `${showSeconds.value ? 'Hide' : 'Show'} seconds` },
    ], { label: 'Clock actions' })
    if (choice?.startsWith('zone:')) editingZoneIndex.value = Number(choice.slice(5))
    else if (choice === 'seconds') void sdk.setView?.({ showSeconds: !showSeconds.value })
    return
  }
  if (selectedTab.value === 'calendar') {
    const choice = await sdk.ui().menu(event, [{ id: 'new', label: 'New appointment today', disabled: !calendarCanCreate.value }], { label: 'Calendar actions' })
    if (choice === 'new') calendarPanel.value?.openDate(now.value)
    return
  }
  if (selectedTab.value === 'timers') {
    const timer = nextTimer.value
    const choice = await sdk.ui().menu(event, [
      { id: 'new', label: 'New timer' },
      ...(timer?.status === 'ringing' ? [
        { id: 'snooze', label: `Snooze ${timer.label} for 5 minutes` },
        { id: 'dismiss', label: `Dismiss ${timer.label}` },
      ] : timer ? [{ id: 'toggle', label: timer.status === 'running' ? `Pause ${timer.label}` : `Resume ${timer.label}` }] : []),
    ], { label: 'Timer actions' })
    if (choice === 'new') timerToolPage.value = 'setup'
    else if (choice === 'toggle' && timer) timer.status === 'running' ? runtime?.pauseTimer(timer.id) : runtime?.resumeTimer(timer.id)
    else if (choice === 'snooze' && timer) runtime?.snoozeTimer(timer.id)
    else if (choice === 'dismiss' && timer) runtime?.dismissTimer(timer.id)
    return
  }
  const running = runtime?.stopwatch.status === 'running'
  const choice = await sdk.ui().menu(event, [
    { id: 'toggle', label: running ? 'Pause stopwatch' : runtime?.stopwatch.status === 'paused' ? 'Resume stopwatch' : 'Start stopwatch' },
    { id: 'reset', label: 'Reset stopwatch', disabled: runtime?.stopwatch.status === 'idle' },
  ], { label: 'Stopwatch actions' })
  if (choice === 'toggle') running ? runtime?.pauseStopwatch() : runtime?.startStopwatch()
  else if (choice === 'reset') void resetStopwatch()
}
function addTimer(minutes = timerMinutes.value) {
  void runtime?.addTimer(minutes * 60_000, timerLabel.value, timerAudible.value)
  timerToolPage.value = 'running'
}
async function removeTimer(timer: ClockTimer) {
  if (!runtime) return
  const okay = !sdk?.ui || await sdk.ui().confirm(`Remove “${timer.label}”?`, {
    title: 'Remove timer', detail: timer.status === 'ringing' ? 'This also stops its alarm.' : 'The countdown cannot be restored.', okLabel: 'Remove', danger: true,
  })
  if (okay) runtime.removeTimer(timer.id)
}
async function resetStopwatch() {
  if (!runtime || runtime.stopwatch.status === 'idle') return
  const okay = !sdk?.ui || await sdk.ui().confirm('Reset the stopwatch to zero?', {
    title: 'Reset stopwatch', detail: runtime.stopwatch.laps.length ? `Its ${runtime.stopwatch.laps.length} lap${runtime.stopwatch.laps.length === 1 ? '' : 's'} will also be cleared.` : 'The elapsed time cannot be restored.', okLabel: 'Reset', danger: true,
  })
  if (okay) runtime.resetStopwatch()
}
function syncActiveReminders(userGesture: boolean) { void runtime?.syncCalendarReminders(clockEventReminders(activeCalendarEvents.value), userGesture) }
type ClockOccurrence = CalendarOccurrence<ClockEvent>
const calendarPanel = ref<InstanceType<typeof CalendarSurface> | null>(null)
async function openCalendarContext(event: MouseEvent, date: Date, marks: ClockOccurrence[]) {
  if (!sdk?.ui) return
  event.preventDefault()
  event.stopPropagation()
  const shownMarks = marks.slice(0, 5)
  const choice = await sdk.ui().menu(event, [
    { id: 'new', label: `New appointment on ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`, disabled: !calendarCanCreate.value },
    ...shownMarks.flatMap(mark => {
      const recurring = mark.recurrence && mark.recurrence !== 'none'
      return [
        { id: `edit:${mark.occurrenceId}`, label: `Edit ${mark.title}`, disabled: !calendarCanUpdate.value },
        { id: `remove:${mark.occurrenceId}`, label: recurring ? `Remove this occurrence · ${mark.title}` : `Remove ${mark.title}`, disabled: recurring ? !calendarCanUpdate.value : !calendarCanRemove.value },
        ...(recurring ? [{ id: `remove-series:${mark.occurrenceId}`, label: `Remove whole series · ${mark.title}`, disabled: !calendarCanRemove.value }] : []),
      ]
    }),
  ], { label: 'Calendar actions' })
  if (choice === 'new') calendarPanel.value?.openDate(date)
  else if (choice?.startsWith('edit:')) {
    const mark = marks.find(value => value.occurrenceId === choice.slice(5))
    if (mark) calendarPanel.value?.openOccurrence(mark)
  } else if (choice?.startsWith('remove-series:')) {
    const mark = marks.find(value => value.occurrenceId === choice.slice(14))
    if (mark) await confirmCalendarRemoval(mark, true)
  } else if (choice?.startsWith('remove:')) {
    const mark = marks.find(value => value.occurrenceId === choice.slice(7))
    if (mark) await confirmCalendarRemoval(mark, false)
  }
}
async function confirmCalendarRemoval(mark: ClockOccurrence, wholeSeries: boolean) {
  const recurring = mark.recurrence && mark.recurrence !== 'none'
  const what = wholeSeries ? `the whole “${mark.title}” series` : recurring ? `this occurrence of “${mark.title}”` : `“${mark.title}”`
  const okay = !sdk?.ui || await sdk.ui().confirm(`Remove ${what}?`, {
    title: wholeSeries ? 'Remove appointment series' : 'Remove appointment',
    detail: wholeSeries ? 'Every occurrence in this series will be removed.' : recurring ? 'The rest of the recurring series will stay on the calendar.' : 'This appointment cannot be restored.',
    okLabel: 'Remove', danger: true,
  })
  if (!okay) return
  if (recurring && !wholeSeries) removeCalendarOccurrence(mark.seriesId, mark.originalStartsAt)
  else removeCalendarEvent(mark.seriesId)
}
function requestCalendarRemoval(mark: ClockOccurrence) { void confirmCalendarRemoval(mark, false) }
function addCalendarEvent(event: Omit<ClockEvent, 'id'>) {
  if (calendarSource.isExternal.value && event.audible !== false) void sdk?.audio?.().prime()
  calendarSource.add(event)
  syncActiveReminders(true)
}
function updateCalendarEvent(id: string, event: Omit<ClockEvent, 'id'>) {
  calendarSource.update(id, event)
  syncActiveReminders(true)
}
function updateCalendarOccurrence(id: string, originalStartsAt: number, event: Omit<ClockEvent, 'id'>) {
  calendarSource.updateOccurrence(id, originalStartsAt, event)
  syncActiveReminders(true)
}
function removeCalendarEvent(id: string) {
  calendarSource.remove(id)
  syncActiveReminders(false)
}
function removeCalendarOccurrence(id: string, originalStartsAt: number) {
  calendarSource.removeOccurrence(id, originalStartsAt)
  syncActiveReminders(false)
}
function saveContributions(ids: string[]) {
  contributionLayout.value = ids.slice(0, 3)
  void sdk?.setView?.({ contributions: contributionLayout.value })
}
function removeContribution(id: string) { saveContributions(selectedContributionIds.value.filter(value => value !== id)) }
function addContribution(id: string) { saveContributions([...selectedContributionIds.value, id]) }
function moveContribution(id: string, delta: number) {
  const ids = [...selectedContributionIds.value], index = ids.indexOf(id), next = index + delta
  if (index < 0 || next < 0 || next >= ids.length) return
  ;[ids[index], ids[next]] = [ids[next], ids[index]]; saveContributions(ids)
}
</script>

<template>
  <!-- 0.13.0: the face can be glass (0.15.0: @colours clock ... glass, below) -->
  <main class="clock-widget" :class="[`size-${size}`, `place-${ctx.place}`, room]" data-gem-skin="clock" @contextmenu="openContextMenu">   <!-- 0.17.3: and its place; 0.18.0: its room, its frame a slot -->
    <button type="button" class="widget-menu" data-gem-skin="menu-button" v-gex-tooltip="'Clock menu'" aria-label="Clock menu" @click="openViewMenu">…</button>
    <!-- 0.11.3: GEM Shell's tab strip -->
    <gex-tab-strip v-if="size === 'l'" class="tabs" :items="CLOCK_TABS" :active-id="selectedTab" variant="header"
                   overflow="scroll" activation="auto" label="Clock sections" @activate="(id: string) => setTab(id as ClockTab)" />
    <!-- 0.15.0: laid out by the context's shape and the skin's face (GEM Shell's: no container query, no second truth) -->
    <section v-if="selectedTab === 'clock'" class="clock-page" :class="[`shape-${ctx.shape}`, `face-${ctx.variant.face ?? 'digital'}`]">
      <div class="clock-layout">
      <ClockFace class="clock-face" :now="now" :show-seconds="size === 's' ? false : showSeconds" />
      <!-- 0.14.1: what goes with the face, in the room the face leaves (beside it, under it, or not at all: the CSS) -->
      <div v-if="size !== 's'" class="clock-info">
      <div class="date" data-gem-skin="date">{{ date }}</div>   <!-- 0.15.0: once (was one per face) -->
      <ul v-if="size === 'l'" class="zones">
        <li v-for="(zone, index) in zones" :key="`${index}:${zone.timeZone}`" data-gem-skin="zone" :data-zone-index="index" :data-gem-key="zone.timeZone" v-gex-tooltip="'Click or right-click to change this time zone'" @click="editingZoneIndex=index">
          <select v-if="editingZoneIndex === index" :value="zone.timeZone" aria-label="Time zone" @click.stop @change="setTimeZone(index, ($event.target as HTMLSelectElement).value)" @blur="editingZoneIndex=-1">
            <option v-for="timeZone in TIME_ZONES" :key="timeZone" :value="timeZone">{{ timeZoneLabel(timeZone) }}</option>
          </select>
          <template v-else><span>{{ zone.city }}</span><b>{{ zone.time }}</b></template>
        </li>
      </ul>
      <aside v-if="size === 'l' && contributionProviders.length" class="contributions" aria-label="Clock contributions">
        <PartSlot v-for="provider in shownContributions" :key="contributionId(provider)" :point="CONTRIBUTION_POINT" :provider="provider" />
        <button type="button" class="arrange-button" data-gem-skin="quiet-button" :aria-expanded="arrangingContributions" @click="toggleContributionPicker">{{ arrangingContributions ? 'Done' : 'Arrange' }}</button>
      </aside>
      </div>
      </div>
    </section>
    <section v-else-if="size !== 'l'" class="compact-page" data-gem-skin="compact-page" :class="[`compact-${selectedTab}`, { 'week-calendar': compactCalendar && selectedTab === 'calendar' }]">
      <template v-if="selectedTab === 'calendar'">
        <CalendarSurface v-if="compactCalendar" ref="calendarPanel" compact :now="now" :marks="activeCalendarEvents" :provider="legacyProvider"
          :can-create="calendarCanCreate" :can-update="calendarCanUpdate" :can-remove="calendarCanRemove"
          @context="openCalendarContext" @request-remove="requestCalendarRemoval" @add="addCalendarEvent" @update="updateCalendarEvent"
          @update-occurrence="updateCalendarOccurrence" @remove="removeCalendarEvent" @remove-occurrence="removeCalendarOccurrence" />
        <template v-else><div class="compact-date"><strong>{{ now.getDate() }}</strong><span>{{ compactDateLabel }}</span></div><div class="compact-next"><small>NEXT APPOINTMENT</small><b>{{ nextAppointment?.title || 'Your day is clear' }}</b><span>{{ nextAppointmentWhen }}</span></div></template>
      </template>
      <template v-else-if="selectedTab === 'timers'">
        <div class="compact-timer-tool">
          <header><small>{{ visibleTimers.length }} ACTIVE TIMER{{ visibleTimers.length === 1 ? '' : 'S' }}</small><b>Timers</b></header>
          <div class="compact-timer-create">
            <input v-model="timerLabel" class="compact-timer-name" maxlength="80" aria-label="Timer name" placeholder="Timer name" />
            <label class="compact-minutes"><input v-model.number="timerMinutes" type="number" min="1" max="10080" aria-label="Minutes" /><span>min</span></label>
            <!-- 0.18.0: a toggle of its own (its look the skin's sound-toggle; was a hidden checkbox and a span painted by its CSS) -->
            <button type="button" class="compact-sound" data-gem-skin="sound-toggle" :aria-pressed="timerAudible" aria-label="Audible alarm" v-gex-tooltip="'Audible alarm'" @click="timerAudible = !timerAudible">🔔</button>
            <button type="button" class="compact-start" data-gem-control="button-primary" @click="addTimer()">Start</button>
          </div>
          <article v-if="nextTimer" :class="nextTimer.status" data-gem-skin="timer-card" :data-gem-state="nextTimer.status">
            <div><b>{{ nextTimer.label }}</b><small>{{ nextTimer.status === 'ringing' ? 'Ready now' : nextTimer.status }}</small></div>
            <ClockFace v-if="compactStyledTimer" class="compact-timer-face" :now="now" :display="nextTimer.status === 'ringing' ? 'TIME' : durationText(timerRemaining(nextTimer), 2)" :show-seconds="false" />
            <strong v-else>{{ nextTimer.status === 'ringing' ? 'TIME' : durationText(timerRemaining(nextTimer), 2) }}</strong>
            <button v-if="nextTimer.status === 'running'" type="button" @click="runtime?.pauseTimer(nextTimer.id)">Pause</button>
            <button v-else-if="nextTimer.status === 'paused'" type="button" @click="runtime?.resumeTimer(nextTimer.id)">Resume</button>
            <span v-else class="ring-actions"><button type="button" @click="runtime?.snoozeTimer(nextTimer.id)">Snooze 5m</button><button type="button" @click="runtime?.dismissTimer(nextTimer.id)">Dismiss</button></span>
            <button type="button" class="compact-remove" data-gem-skin="quiet-button" aria-label="Remove timer" v-gex-tooltip="'Remove timer'" @click="removeTimer(nextTimer)">×</button>
          </article>
          <div v-else class="compact-presets"><span>Quick start</span><button v-for="m in [1,5,10,20]" :key="m" type="button" @click="addTimer(m)">{{ m }}m</button></div>
        </div>
      </template>
      <template v-else-if="selectedTab === 'stopwatch'">
        <div class="compact-symbol" data-gem-skin="compact-symbol">◷</div><div class="compact-next"><small>STOPWATCH · {{ runtime?.stopwatch.status }}</small><b class="compact-elapsed">{{ stopwatchElapsed }}</b><div class="compact-stopwatch-actions"><button v-if="runtime?.stopwatch.status === 'running'" type="button" @click="runtime?.pauseStopwatch()">Pause</button><button v-else type="button" @click="runtime?.startStopwatch()">{{ runtime?.stopwatch.status === 'paused' ? 'Resume' : 'Start' }}</button><button v-if="runtime?.stopwatch.status !== 'idle'" type="button" @click="resetStopwatch">Reset</button></div></div>
      </template>
    </section>
    <section v-else-if="selectedTab === 'calendar'" class="calendar-page">
      <div v-if="selectedCalendarProvider.startsWith('data:')" class="calendar-provider-bar">
        <span v-if="selectedCalendarProvider.startsWith('data:')" :class="externalCalendar.online.value ? 'online' : 'offline'">{{ externalCalendar.online.value ? 'Connected' : externalCalendar.error.value || 'Connecting…' }}</span>
        <button v-if="selectedCalendarProvider.startsWith('data:') && externalCalendar.capabilities.value.import" type="button" @click="externalCalendar.importLocal(calendar.events.value)">Merge Clock marks into provider</button>
      </div>
      <div class="calendar-surface">
        <CalendarSurface ref="calendarPanel" :now="now" :marks="activeCalendarEvents" :provider="legacyProvider"
          :can-create="calendarCanCreate" :can-update="calendarCanUpdate" :can-remove="calendarCanRemove"
          @context="openCalendarContext" @request-remove="requestCalendarRemoval" @add="addCalendarEvent" @update="updateCalendarEvent"
          @update-occurrence="updateCalendarOccurrence" @remove="removeCalendarEvent" @remove-occurrence="removeCalendarOccurrence" />
      </div>
    </section>
    <section v-else-if="selectedTab === 'timers'" class="tool-page timer-page">
      <header><div><small>COUNTDOWNS</small><h2 data-gem-skin="tool-title">Timers</h2></div><span>{{ visibleTimers.length }} active</span></header>
      <nav class="tool-pages" aria-label="Timer pages">
        <button type="button" data-gem-skin="page-tab" :aria-current="timerToolPage === 'setup' ? 'page' : undefined" @click="timerToolPage='setup'">New timer</button>
        <button type="button" data-gem-skin="page-tab" :aria-current="timerToolPage === 'running' ? 'page' : undefined" @click="timerToolPage='running'">Running <span>{{ visibleTimers.length }}</span></button>
      </nav>
      <div v-if="timerToolPage === 'setup'" class="timer-pane timer-setup">
        <div class="timer-create">
          <label><span>Name</span><input v-model="timerLabel" maxlength="80" /></label>
          <label><span>Minutes</span><input v-model.number="timerMinutes" type="number" min="1" max="10080" /></label>
          <label class="audible"><input v-model="timerAudible" type="checkbox" /><span>Audible alarm</span></label>
          <button type="button" class="primary" data-gem-control="button-primary" @click="addTimer()">Start timer</button>
        </div>
        <div class="alarm-sound" :class="{ disabled: !timerAudible }">
          <label><span>Alarm sound</span><select v-model="chosenAlarmSound" :disabled="!timerAudible"><option v-for="sound in ALARM_SOUNDS" :key="sound.id" :value="sound.id">{{ sound.label }}</option></select></label>
          <span>{{ ALARM_SOUNDS.find(sound => sound.id === chosenAlarmSound)?.description }}</span>
          <button type="button" :disabled="!timerAudible" @click="previewAlarmSound">▶ Preview</button>
        </div>
        <div class="presets"><span>Quick</span><button v-for="m in [1,5,10,20,45,60]" :key="m" type="button" @click="addTimer(m)">{{ m }}m</button></div>
      </div>
      <div v-else class="timer-pane timer-running">
        <div v-if="richTimeTools && nextTimer" class="timer-feature"><ClockFace :now="now" :display="durationText(timerRemaining(nextTimer), 2)" :show-seconds="false" /><span>{{ nextTimer.label }}</span></div>
        <div class="timer-list">
          <article v-for="timer in pagedTimers" :key="timer.id" :class="timer.status" data-gem-skin="timer-card" :data-gem-key="timer.id" :data-gem-state="timer.status">
            <div><b>{{ timer.label }}</b><small>{{ timer.status === 'ringing' ? 'Ready now' : timer.status }}</small></div>
            <strong>{{ timer.status === 'ringing' ? 'TIME' : durationText(timerRemaining(timer), 2) }}</strong>
            <button v-if="timer.status === 'running'" type="button" @click="runtime?.pauseTimer(timer.id)">Pause</button>
            <button v-else-if="timer.status === 'paused'" type="button" @click="runtime?.resumeTimer(timer.id)">Resume</button>
            <span v-else class="ring-actions"><button type="button" @click="runtime?.snoozeTimer(timer.id)">Snooze 5m</button><button type="button" @click="runtime?.dismissTimer(timer.id)">Dismiss</button></span>
            <button type="button" class="remove" aria-label="Remove timer" v-gex-tooltip="'Remove timer'" @click="removeTimer(timer)">×</button>
          </article>
          <p v-if="!visibleTimers.length" class="empty">No active timers. Choose New timer to start one.</p>
        </div>
        <div v-if="timerPageCount > 1" class="list-pager"><button type="button" :disabled="timerListPage === 0" @click="timerListPage--">‹</button><span>{{ timerListPage + 1 }} / {{ timerPageCount }}</span><button type="button" :disabled="timerListPage >= timerPageCount - 1" @click="timerListPage++">›</button></div>
      </div>
    </section>
    <section v-else-if="selectedTab === 'stopwatch'" class="tool-page stopwatch-page">
      <header><div><small>CHRONOGRAPH</small><h2 data-gem-skin="tool-title">Stopwatch</h2></div><span>{{ runtime?.stopwatch.status }}</span></header>
      <ClockFace v-if="richTimeTools" class="stopwatch-face" :now="now" :display="stopwatchElapsed" :show-seconds="false" />
      <div v-else class="stopwatch-dial" data-gem-skin="stopwatch-dial"><i data-gem-skin="stopwatch-crown" /><strong data-gem-skin="stopwatch-digits">{{ stopwatchElapsed }}</strong><small>{{ runtime?.stopwatch.laps.length || 0 }} laps</small></div>
      <div class="stopwatch-actions">
        <button v-if="runtime?.stopwatch.status !== 'running'" type="button" class="primary" data-gem-control="button-primary" @click="runtime?.startStopwatch()">{{ runtime?.stopwatch.status === 'paused' ? 'Resume' : 'Start' }}</button>
        <button v-else type="button" class="primary" data-gem-control="button-primary" @click="runtime?.pauseStopwatch()">Pause</button>
        <button type="button" :disabled="runtime?.stopwatch.status !== 'running'" @click="runtime?.lapStopwatch()">Lap</button>
        <button type="button" :disabled="runtime?.stopwatch.status === 'idle'" @click="resetStopwatch">Reset</button>
      </div>
      <ol class="laps"><li v-for="(lap, i) in runtime?.stopwatch.laps" :key="`${i}-${lap}`"><span>Lap {{ (runtime?.stopwatch.laps.length || 0) - i }}</span><b>{{ durationText(lap, 2) }}</b></li></ol>
    </section>
  </main>
</template>

<style scoped>
.clock-widget { container-type:size; position:relative; display:flex; width:100%; height:100%; min-width:0; min-height:0; flex-direction:column; box-sizing:border-box; overflow:hidden; color:var(--my-text); border-radius:var(--my-corners); background:var(--my-face-bg); font-family:var(--gex-font,Inter,"Segoe UI",sans-serif); }   /* 0.18.0: its fill stays here (glass-capable), its edge is the skin's (clock) */
/* 0.14.0 (GEM Shell Session O): what's painted (colours, borders, corners, shadows, fonts, hovers) is the default skin's.
   CHANGED (0.18.0, 2026-12-02; GEM Shell's conversion standard, claude/plan-2026-12-01-widget-conversion.md): every box
   a user sees (the frame, the cards, the small pages' wash and symbol, the sound toggle) too; its buttons, fields and
   lists are GEM Shell's untagged; the room for a layout comes from GEM Shell's context (classes from `room`: no
   container query; the containers stay for their units). Here: structure (sizes, padding, text sizes, layout), the
   lines and the text, coloured by the skin's values (--my-*). */
.widget-menu { position:absolute; z-index:30; top:5px; right:6px; display:grid; width:calc(var(--gex-px, 1px) * 25); height:calc(var(--gex-px, 1px) * 24); padding:0 0 6px; place-items:center; font-size:17px; line-height:1; cursor:pointer; }
.tabs { min-height:34px; flex:none; padding:5px 8px 0; box-sizing:border-box; border-bottom:1px solid var(--my-edge); background:var(--my-panel);
  /* 0.11.3: GEM Shell's tab strip (header look), in the skin's colours */
  --tab-header-fg:var(--my-secondary); --tab-header-hover-fg:var(--my-text); --tab-header-hover-bg:transparent;
  --tab-header-active-fg:var(--my-text); --tab-header-active-bg:transparent; --tab-header-active-border:var(--my-edge); }
/* 0.14.1 (Guillaume): THE FACE FIRST. The analog dial is a circle as large as the page allows (the shorter side); what
   goes with it (the date, the zones, the contributions: .clock-info) takes the room left beside it (a wide page) or
   under it (a tall one), and gives way on a near-square page. The digital panel is as wide as it can be, its date under
   it. The page is a size container: its shape decides (a dial stretched by its grid row was drawn as an oval). */
.clock-page { container:clock-page / size; flex:1; min-width:0; min-height:0; padding:12px; box-sizing:border-box; }
/* 0.15.0: the page stays a size container for its units only (cqw / cqh: the dial's size); its layout follows the
   context's shape (.shape-wide / -tall / -square) and the skin's face (.face-analog / -digital) */
.clock-layout { display:grid; width:100%; height:100%; min-width:0; min-height:0; grid-template:"face" minmax(0,1fr) "info" auto / minmax(0,1fr); gap:0; place-items:center; overflow:hidden; }
.clock-page :deep(.analog),.clock-page :deep(.digital) { grid-area:face; min-width:0; box-sizing:border-box; }
.clock-page :deep(.analog) { width:min(100cqw,100cqh); height:auto; max-width:none; aspect-ratio:1; }
.clock-page :deep(.digital) { width:100%; max-width:430px; }
.clock-info { grid-area:info; display:flex; flex-direction:column; justify-content:center; gap:8px; width:100%; min-width:0; min-height:0; max-height:100%; overflow:hidden; box-sizing:border-box; }
.face-digital .clock-info > .date { padding-top:6px; }   /* the digital date's gap from its panel */
/* near-square: the dial takes it all, the analog face's company gives way (the digital date stays under its panel) */
.shape-square .clock-info > .zones,.shape-square .clock-info > .contributions { display:none; }
.face-analog.shape-square .clock-info { display:none; }
.shape-wide .clock-layout { grid-template:"face info" minmax(0,1fr) / min(100cqh,100cqw) minmax(0,1fr); }
.shape-wide .clock-info { padding:0 0 0 clamp(8px,3cqw,16px); }
.shape-tall .clock-layout { grid-template:"face" auto "info" minmax(0,1fr) / minmax(0,1fr); }
.shape-tall .clock-info { justify-content:flex-start; padding-top:8px; }
/* 0.17.3 (2026-12-01, Guillaume: the toolbar and the sidebar). A wide DIGITAL face gets most of the width (its column
   was the page's height wide, made for the round dial: in a toolbar row, 26 px, the minutes cut off); a SMALL clock is
   its face alone, across the whole page; its digits as tall as the row lets them (cqh: the page's height). */
.face-digital.shape-wide .clock-layout { grid-template:"face info" minmax(0,1fr) / minmax(0,3fr) minmax(0,2fr); }
.size-s .clock-page .clock-layout { grid-template:"face" minmax(0,1fr) / minmax(0,1fr); }
/* In the sidebar GEM Shell makes a row as tall as what's in it, and a size container has nothing in it (it was 0 px
   tall): the clock takes its height from its width */
.clock-widget.place-sidebar { height:auto; aspect-ratio:5 / 4; }
.date { min-width:0; font-size:clamp(12px,3cqw,18px); line-height:1.2; overflow-wrap:anywhere; text-align:center; }
.zones { display:grid; gap:3px; min-width:0; margin:0; padding:8px 0 0; border-top:1px solid var(--my-edge); list-style:none; font-variant-numeric:tabular-nums; }
.zones li { display:flex; justify-content:space-between; gap:14px; font-size:11px; cursor:pointer; }
.zones select { width:100%; min-width:0; padding:2px 4px; font-size:10px; line-height:1.2; }
.zones b { color:var(--my-text); font-weight:600; }
.contributions { position:relative; display:grid; gap:5px; }   /* 0.14.1: in .clock-info */
/* 0.11.4: a contribution is drawn by GEM Shell over its slot: the slot gives it its height */
.contributions > .part-slot { min-height:3.2em; }
.arrange-button { justify-self:end; padding:2px 6px; font-size:8px; line-height:1; cursor:pointer; }
.compact-page { position:relative; display:grid; flex:1; min-width:0; min-height:0; grid-template-columns:auto minmax(0,1fr); gap:clamp(6px,4cqw,16px); align-items:center; padding:clamp(5px,5cqw,16px); overflow:hidden; }   /* 0.18.0: its wash, the skin's (compact-page) */
.compact-date { display:grid; min-width:clamp(44px,24cqw,82px); justify-items:center; color:var(--my-highlight); }
.compact-date strong { font:300 clamp(30px,24cqh,68px)/.85 ui-serif,Georgia,serif; font-variant-numeric:tabular-nums; }
.compact-date span { max-width:90px; margin-top:4px; color:var(--my-secondary); font:600 clamp(7px,2.8cqw,10px)/1.1 inherit; overflow:hidden; text-overflow:ellipsis; text-transform:uppercase; white-space:nowrap; }
.compact-symbol { display:grid; width:clamp(34px,20cqh,70px); aspect-ratio:1; place-items:center; box-sizing:border-box; font-size:clamp(21px,12cqh,42px); }   /* 0.18.0: its look, the skin's */
.compact-next { display:grid; min-width:0; gap:3px; }
.compact-next small { color:var(--my-secondary); font-size:clamp(7px,2.5cqw,9px); letter-spacing:.12em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.compact-next b { overflow:hidden; color:var(--my-text); font:600 clamp(12px,6cqw,20px)/1.12 ui-serif,Georgia,serif; text-overflow:ellipsis; white-space:nowrap; }
.compact-next span { overflow:hidden; color:var(--my-highlight); font-size:clamp(9px,3.5cqw,12px); text-overflow:ellipsis; white-space:nowrap; }
.compact-next button,.compact-next select { width:max-content; max-width:100%; padding:4px 7px; font-size:9px; line-height:1; }
.compact-elapsed { color:var(--my-highlight)!important; font-family:ui-monospace,monospace!important; font-variant-numeric:tabular-nums; }
.compact-stopwatch-actions { display:flex; flex-wrap:wrap; gap:4px; }
.compact-page.compact-timers { display:block; padding:7px 9px; }
.compact-page.week-calendar { display:flex; padding:4px; }
.compact-page.week-calendar>* { width:100%; height:100%; }
.compact-timer-tool { display:grid; height:100%; min-height:0; grid-template-rows:auto auto minmax(0,1fr); gap:5px; }
.compact-timer-tool>header { position:relative; display:flex; min-width:0; align-items:baseline; justify-content:center; gap:8px; }
.compact-timer-tool>header small { position:absolute; left:0; max-width:45%; overflow:hidden; color:var(--my-secondary); font-size:7px; letter-spacing:.12em; text-overflow:ellipsis; white-space:nowrap; }
.compact-timer-tool>header b { color:var(--my-text); font:600 11px/1 ui-serif,Georgia,serif; }
.compact-timer-create { display:grid; min-width:0; grid-template-columns:minmax(calc(var(--gex-px, 1px) * 72),1fr) calc(var(--gex-px, 1px) * 62) calc(var(--gex-px, 1px) * 27) auto; gap:4px; }   /* 0.11.0: columns grow with the text (the 🔔 overflowed 27px) */
.compact-timer-create input,.compact-timer-create button,.compact-presets button,.compact-timer-tool article button { min-width:0; padding:4px 6px; font-size:9px; line-height:1; }
.compact-timer-create>label { display:flex; min-width:0; align-items:center; }
/* CHANGED (0.18.0): the minutes are a GEM Shell field, its unit beside it (was a box of the clock's own around both) */
.compact-minutes { gap:3px; }
.compact-minutes input { width:100%; font-weight:600; }
.compact-minutes span { color:var(--my-secondary); font-size:8px; }
.compact-timer-create .compact-sound { padding:0; }   /* 0.18.0: its look, the skin's (sound-toggle) */
.compact-timer-tool article { display:grid; min-width:0; grid-template-columns:minmax(0,1fr) auto auto 20px; gap:5px; align-items:center; padding:5px 6px; overflow:hidden; box-sizing:border-box; }   /* 0.18.0: its look, the skin's (timer-card) */
.compact-timer-tool article:has(.compact-timer-face) { min-height:72px; grid-template-columns:minmax(70px,.65fr) minmax(132px,1.35fr) auto 20px; }
.compact-timer-face { width:100%; height:64px; min-height:0!important; padding:3px!important; box-sizing:border-box; }
.compact-timer-face.analog { width:64px; justify-self:center; }
.compact-timer-tool article>div { display:grid; min-width:0; }
.compact-timer-tool article b { overflow:hidden; color:var(--my-text); font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
.compact-timer-tool article small { color:var(--my-secondary); font-size:7px; text-transform:capitalize; }
.compact-timer-tool article strong { color:var(--my-highlight); font:700 clamp(13px,5cqw,19px)/1 ui-monospace,monospace; font-variant-numeric:tabular-nums; }
.compact-timer-tool article .compact-remove { width:20px; padding:4px 0; }
.ring-actions { display:flex; gap:4px; }
.compact-timer-tool .ring-actions { flex-direction:column; }
.ring-actions button { white-space:nowrap; }
.compact-presets { display:flex; min-width:0; align-items:center; gap:4px; }
.compact-presets span { margin-right:auto; color:var(--my-secondary); font-size:8px; text-transform:uppercase; }
.calendar-page { display:flex; flex:1; min-height:0; flex-direction:column; gap:7px; padding:8px clamp(12px,3cqw,25px) clamp(12px,3cqw,25px); overflow:hidden; }
.calendar-provider-bar { display:flex; min-height:28px; flex-wrap:wrap; align-items:center; gap:6px 9px; color:var(--my-secondary); font-size:9px; }
.calendar-provider-bar>span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.calendar-provider-bar .online { color:var(--my-online); }   /* 0.13.0: the theme's (was #72d89a); 0.18.0: a colour of the skin's (Connected) */
.calendar-provider-bar .offline { color:var(--my-alert); }
.calendar-provider-bar>button { margin-left:auto; padding:4px 7px; font-size:9px; line-height:1; cursor:pointer; }
.calendar-surface { flex:1; min-height:0; }
.calendar-surface>* { width:100%; height:100%; }
.tool-page { flex:1; min-height:0; padding:clamp(14px,4cqw,30px); overflow:hidden; }
.tool-page>header { position:relative; display:flex; align-items:end; justify-content:center; padding:0 34px 10px; border-bottom:1px solid var(--my-edge); text-align:center; }
.tool-page h2 { margin:1px 0 0; font-size:clamp(19px,4cqw,30px); line-height:1; }
.tool-page header small,.tool-page header>span { color:var(--my-secondary); font-size:9px; letter-spacing:.13em; text-transform:uppercase; }
.tool-page header>span { position:absolute; bottom:11px; left:0; }
.timer-create { display:grid; grid-template-columns:minmax(120px,1fr) 90px auto auto; gap:8px; align-items:end; margin:15px 0 9px; }
.timer-create label:not(.audible) { display:grid; gap:4px; color:var(--my-secondary); font-size:9px; text-transform:uppercase; }
.timer-create input[type="text"],.timer-create input:not([type]) ,.timer-create input[type="number"] { min-width:0; padding:7px 8px; font-size:12px; }
.audible { display:flex; align-items:center; gap:5px; padding:7px 0; color:var(--my-secondary); font-size:11px; }
.alarm-sound { display:flex; min-width:0; align-items:end; gap:8px; margin:0 0 9px; }
.alarm-sound>label { display:grid; min-width:130px; gap:4px; color:var(--my-secondary); font-size:9px; text-transform:uppercase; }
.alarm-sound select { min-width:0; padding:6px 8px; font-size:11px; }
.alarm-sound>span { min-width:0; flex:1; padding-bottom:6px; overflow:hidden; color:var(--my-secondary); font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
.alarm-sound.disabled { opacity:.5; }
.tool-page button { padding:6px 9px; font-size:10px; line-height:1; cursor:pointer; }
.tool-page button:disabled { cursor:default; }
.tool-pages { display:flex; justify-content:center; gap:4px; margin:10px 0 2px; }
.tool-pages button { padding:5px 10px; }
.tool-pages span { display:inline-grid; min-width:14px; height:14px; margin-left:3px; place-items:center; border-radius:8px; background:var(--my-edge); font-size:8px; }
.timer-pane { min-height:0; }
.presets { display:flex; align-items:center; gap:5px; color:var(--my-secondary); font-size:9px; text-transform:uppercase; }
.presets button { padding:4px 7px; }
.timer-feature { position:relative; display:grid; min-height:112px; place-items:center; margin:10px auto 0; }
.timer-feature :deep(.digital) { width:min(100%,430px); max-height:150px; }
.timer-feature :deep(.analog) { width:min(26cqw,23cqh,170px); }
.timer-feature>span { position:absolute; right:8px; bottom:5px; max-width:42%; overflow:hidden; color:var(--my-secondary); font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
.timer-list { display:grid; gap:6px; margin-top:14px; }
.timer-list article { display:grid; grid-template-columns:1fr auto auto 22px; gap:8px; align-items:center; padding:8px 9px; box-sizing:border-box; }   /* 0.18.0: its look, the skin's (timer-card) */
.timer-list article>div { display:grid; min-width:0; }
.timer-list article b { overflow:hidden; font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
.timer-list article small { color:var(--my-secondary); font-size:9px; text-transform:capitalize; }
.timer-list article strong { color:var(--my-highlight); font:700 17px/1 ui-monospace,monospace; font-variant-numeric:tabular-nums; }
/* 0.15.1: a ringing card's look is the skin's (timer-card:ringing, below) */
.timer-list .remove { width:22px; padding:4px 0; }
.list-pager { display:flex; align-items:center; justify-content:center; gap:7px; margin-top:7px; color:var(--my-secondary); font-size:9px; }
.list-pager button { width:25px; padding:4px; }
.empty { margin:25px auto; max-width:370px; color:var(--my-secondary); font-size:11px; line-height:1.5; text-align:center; }
.stopwatch-page { display:flex; align-items:center; flex-direction:column; }
.stopwatch-page>header { align-self:stretch; }
.stopwatch-face { width:min(100%,500px)!important; max-height:210px; margin:14px; flex:none; box-sizing:border-box; }
.stopwatch-page :deep(.stopwatch-face.analog) { width:min(42cqw,32cqh,210px)!important; }
.stopwatch-page :deep(.stopwatch-face.digital) { width:min(100%,480px)!important; }
/* 0.14.0: the dial's fill, shadows and dashed ring (its ::before), the crown's and the digits' look: the default skin's.
   Kept here: the dial's border (its width follows the dial's size: a skin's border can't yet), its round shape. */
.stopwatch-dial { position:relative; display:grid; width:min(48cqw,38cqh,260px); aspect-ratio:1; place-content:center; margin:14px; border:clamp(4px,1.2cqw,8px) solid var(--my-edge); border-radius:50%; text-align:center; }
.stopwatch-dial i { position:absolute; top:-8%; left:50%; width:18%; height:10%; transform:translateX(-50%); }
.stopwatch-dial strong { position:relative; font-size:calc(clamp(24px,8cqw,50px) * var(--gem-text-size, 1)); line-height:1; }
.stopwatch-dial small { margin-top:7px; color:var(--my-secondary); font-size:9px; letter-spacing:.1em; text-transform:uppercase; }
.stopwatch-actions { display:flex; gap:7px; }
.laps { width:min(100%,420px); margin:14px 0 0; padding:0; list-style:none; }
.laps li { display:flex; justify-content:space-between; padding:5px 7px; border-bottom:1px solid var(--my-edge); color:var(--my-secondary); font-size:10px; }
.laps b { color:var(--my-text); font:600 11px/1 ui-monospace,monospace; }
/* CHANGED (0.18.0): from the context (room: .tools-narrow, .tools-short), were container queries */
.tools-narrow .timer-create { grid-template-columns:1fr 80px; } .tools-narrow .audible { grid-column:1; }
.tools-short .tool-page { padding:8px 16px 7px; }
.tools-short .tool-page>header { display:none; }
.tools-short .tool-pages { margin:0 0 5px; }
.tools-short .timer-create { margin:5px 0 7px; }
.tools-short .alarm-sound { margin-bottom:5px; }
.tools-short .timer-list { margin-top:3px; }
.tools-short .stopwatch-face { max-height:145px; margin:5px; }
.tools-short .stopwatch-page :deep(.stopwatch-face.analog) { width:min(34cqw,49cqh,150px)!important; }
.tools-short .stopwatch-dial { width:min(38cqw,48cqh,155px); margin:5px; }
.tools-short .stopwatch-actions button { padding:5px 8px; }
.tools-short .laps { margin-top:6px; }
.tools-short .laps li:nth-child(n+4) { display:none; }
.size-m .clock-page,.size-s .clock-page { padding:8px; }   /* 0.14.1: the face's size, the page's (above) */
.size-m .clock-page :deep(.digital) { max-width:94%; }
.size-s { border-radius:min(var(--my-corners),8px); }
.size-s .clock-page { padding:4px; }
.place-toolbar .clock-page { padding:2px calc(var(--gex-px, 1px) * 32) 2px 4px; }   /* 0.17.3: room for the menu button */
.place-toolbar .widget-menu { top:50%; transform:translateY(-50%); }
.size-s .clock-page :deep(.digital) { width:100%; padding:4px; border:0; background:transparent; box-shadow:none; }
.size-s .clock-page :deep(.digits) { font-size:calc(clamp(12px,min(18cqw,64cqh),35px) * var(--gem-text-size, 1)); }   /* 0.17.3: and the page's height (a toolbar row) */
.size-s .clock-page :deep(.analog) { border-width:3px; }
.size-s .clock-page :deep(.hour-number) { display:none; }
.size-s .date { display:none; }
/* 0.17.0 (2026-12-01, Guillaume): LARGE, IN HALVES. The face takes the upper half, as big as that half allows (the
   digital panel up to 160 % of the page's height wide: about half its height tall; the dial half the page's height);
   what goes with it the lower half: the date across, then the zones and the contributions side by side (one column
   when there's no room for two, or only one of them). Every shape: wide, tall and square alike. */
.clock-widget.size-l .clock-page .clock-layout { grid-template:"face" minmax(0,1fr) "info" minmax(0,1fr) / minmax(0,1fr); gap:clamp(6px,2cqh,14px); }
.clock-widget.size-l .clock-page :deep(.digital) { width:100%; max-width:min(100%,160cqh); }
.clock-widget.size-l .clock-page :deep(.digital .digits) { font-size:calc(clamp(22px,19cqi,160px) * var(--gem-text-size, 1)); }
.clock-widget.size-l .clock-page :deep(.analog) { width:min(100cqw,48cqh); }
.clock-widget.size-l .clock-page .clock-info { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); align-content:start; align-self:stretch; gap:8px clamp(12px,3cqw,28px); padding:0; }
/* FIX (0.17.1): two halves, always the page's whole width (auto-fit's spare tracks were kept by the date across them:
   the zones and contributions sat in the left part); alone, or on a narrow page, one takes the whole width */
.clock-widget.size-l .clock-page .clock-info:not(:has(> .contributions)) > .zones { grid-column:1 / -1; }
.clock-widget.size-l.info-one-column .clock-page .clock-info { grid-template-columns:minmax(0,1fr); }   /* 0.18.0: the context (a page under 420 px), was a container query */
.clock-widget.size-l .clock-page .clock-info > .date { grid-column:1 / -1; padding-top:0; font-size:clamp(14px,3cqw,22px); }
.clock-widget.size-l .clock-page .clock-info > .zones,.clock-widget.size-l .clock-page .clock-info > .contributions { display:grid; align-content:start; }
.clock-widget.size-l .clock-page .clock-info > .contributions { padding-top:8px; border-top:1px solid var(--my-edge); }
/* CHANGED (0.18.0): from the context (room), were container queries */
.timer-form-tight .compact-timer-create { grid-template-columns:62px 27px auto; } .timer-form-tight .compact-timer-name { display:none; }
.no-symbol .compact-symbol,.no-symbol .compact-date { display:none; } .no-symbol .compact-page { grid-template-columns:minmax(0,1fr); }
.one-line .compact-next small,.one-line .compact-next span,.one-line .compact-date span { display:none; } .one-line .compact-page { padding:3px 7px; }
</style>

<style skin>
/* 0.15.0 (2026-11-30): the clock's look a skin may change (was skin.css and entry.ts's customize), beside its markup.
   The faces' own look: ClockFace.vue's block; the calendar's: CalendarPanel.vue's. Structure (sizes, layout): the
   scoped style above. */

/* Its slots: what the Skins page calls them, and the states they can be in (written once; was on each tag) */
@slot dial "Analog dial";
@slot hand-hour "Hour hand";
@slot hand-minute "Minute hand";
@slot hand-second "Second hand";
@slot pin "Centre pin";
@slot panel "Digital panel";
@slot digit-cell "Digit cell" states(colon "Colon", dot "Dot");
@slot digit "Digit";
@slot clock "Clock";                     /* 0.18.0: its frame */
@slot menu-button "Menu button";
@slot zone "Time zones";
@slot quiet-button "Quiet buttons";
@slot timer-card "Timer card" states(ringing "Ringing");
@slot tool-title "Page titles";
@slot page-tab "Page tabs";
@slot stopwatch-dial "Stopwatch dial";
@slot stopwatch-crown "Stopwatch crown";
@slot stopwatch-digits "Stopwatch digits";
@slot compact-page "Small pages";        /* 0.18.0: the small calendar, timer and stopwatch pages' wash */
@slot compact-symbol "Stopwatch symbol (small)";
@slot sound-toggle "Alarm sound (small)";
@colours clock "Clock" at(.clock-widget) glass {
    face-bg "Background": fill var(--gex-widget-bg);
    panel "Panels": theme(surface1);
    text "Text": theme(fg) on(panel);
    secondary "Secondary text": theme(muted) on(panel);
    highlight "Highlight": control theme(accent) on(panel);
    on-highlight "On highlight": theme(onAccent) on(highlight);
    alert "Ringing": control theme(cat2) on(panel);
    online "Connected": theme(success) on(panel);   /* 0.18.0: a calendar provider's (was the theme's, read directly) */
    edge "Edges": decor theme(border) on(panel);
    corners "Corners": ratio of(radius) 0.875;
}

/* ── The frame (0.18.0: was its CSS) ── */
clock {
    border: 1px solid var(--my-edge);
    box-shadow: inset 0 1px #ffffff11;
}
compact-page { background-image: radial-gradient(circle at 20% 30%, mix(var(--my-highlight) 9%, #00000000) 0%, #00000000 52%); }
compact-symbol {
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 50%;
    color: var(--my-highlight);
}

/* ── The figures ── */
date { color: var(--my-text); font-family: serif; font-weight: 600; }
tool-title { font-family: serif; font-weight: 700; }
zone { color: var(--my-secondary); }
zone:hover { color: var(--my-text); }

/* ── The stopwatch ── */
stopwatch-dial {
    background-image: radial-gradient(circle, var(--my-panel), #00000055);
    box-shadow: 0 13px 28px #00000066, inset 0 0 24px #00000066;
}
stopwatch-dial::before {                 /* the dashed ring inside it */
    content: "";
    inset: 5%;
    border: 1px dashed var(--my-secondary);
    border-radius: 50%;
    opacity: 40%;
}
stopwatch-crown {
    border: 3px solid var(--my-edge);
    border-width: 3px 3px 0 3px;         /* open at the bottom */
    border-radius: 5px 5px 0 0;
}
stopwatch-digits {
    font-family: theme(font-mono);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 0 15px var(--my-glow);
}

/* ── Buttons and fields (GEM Shell's controls, in the clock's colours; their focus ring, GEM Shell's) ── */
gem-button {
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 5px;
    color: var(--my-text);
    font-weight: 600;
}
gem-button:hover { border-color: var(--my-highlight); }
gem-button:disabled { opacity: 35%; border-color: var(--my-edge); }

gem-button-primary {
    background-color: var(--my-highlight);
    border: 1px solid var(--my-highlight);
    border-radius: 5px;
    color: var(--my-on-highlight);
    font-weight: 600;
}
gem-button-primary:disabled { opacity: 35%; }

/* 0.18.0: a timer's card (was its CSS) */
timer-card {
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 6px;
}
/* 0.15.1 (GEM Shell's motion, F5): a ringing timer: its edge in the Ringing colour, a glow that breathes (the glow
   stops when Windows asks for less motion; the edge stays) */
@keyframes ring-pulse {
    from { box-shadow: 0 0 4px var(--my-alert); }
    to   { box-shadow: 0 0 16px var(--my-alert); }
}
timer-card:ringing {
    border-color: var(--my-alert);
    animation: ring-pulse 900ms ease-in-out infinite alternate;
}

page-tab {                               /* the timer page's New timer / Running */
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 5px;
    color: var(--my-secondary);
    font-weight: 600;
}
page-tab:hover { border-color: var(--my-highlight); }
page-tab:selected {                      /* aria-current="page" */
    background-color: mix(var(--my-highlight) 13%, var(--my-panel));
    border-color: var(--my-highlight);
    color: var(--my-text);
}

quiet-button {                           /* Arrange, a timer's × */
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 4px;
    color: var(--my-secondary);
    font-weight: 600;
}
quiet-button:hover { border-color: var(--my-highlight); color: var(--my-text); }

sound-toggle {                           /* the small timer's 🔔: pressed, its alarm sounds */
    background-color: none;
    border: 1px solid var(--my-edge);
    border-radius: 4px;
    opacity: 38%;
}
sound-toggle:selected { border-color: var(--my-highlight); color: var(--my-highlight); opacity: 100%; }

menu-button {                            /* the … in the corner */
    background-color: mix(var(--my-panel) 90%, #00000000);
    border: 1px solid #00000000;
    border-radius: 5px;
    box-shadow: 0 2px 8px #00000055;
    color: var(--my-secondary);
    font-family: sans-serif;
    font-weight: 700;
}
menu-button:hover { border-color: var(--my-edge); color: var(--my-text); }

gem-field {
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 5px;
    color: var(--my-text);
    caret-color: var(--my-highlight);
}
gem-field::placeholder { color: var(--my-secondary); }
gem-field:focus-visible { border-color: var(--my-highlight); }

gem-select {
    background-color: var(--my-panel);
    border: 1px solid var(--my-edge);
    border-radius: 5px;
    color: var(--my-text);
}
gem-select:focus-visible { border-color: var(--my-highlight); }   /* disabled: the alarm's row fades as a whole */
</style>
