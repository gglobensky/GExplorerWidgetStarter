<script setup lang="ts">
// NEW (1.7.0, 2026-11-28): the temperature now as a part for another widget (entry.ts provides 'gem.clock.contribution',
// id 'now'): the clock's contribution beside its dial. GEM Shell draws it over the clock's box from Weather's own code,
// running AS WEATHER: its own Network grant (the forecast), Geolocation ("Detect my location"), settings (the units,
// how often it refreshes) and data.
//   - ITS OWN LOCATION, kept in its own data (sdk.instanceData(): this part's owner, the same after a restart), chosen
//     by clicking the tile: WeatherSetup in a popover below it (the strip's picker), "Choose" the first time, "Change"
//     after. A click in the tile is Weather's own (GEM Shell: the part's frame is its owner's press area).
//   - The last report is a cache (lifecycle.persistRef): shown at once when the tile comes back, fetched again when
//     older than "Refresh every" (Weather's settings). A failed fetch is tried again a minute later.
//   - In a preview (no network): a sample.
// Its colours are the consumer's --part-* values when GEM Shell sets them (claude/widget-parts-design.md 4).
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import WeatherIcon from './WeatherIcon.vue'
import WeatherSetup from './WeatherSetup.vue'
import { condition, createOpenMeteo, temperature, validLocation, type WeatherLocation, type WeatherReport } from './weather'

defineOptions({ inheritAttrs: false })
defineProps<{ hostName?: string; textScale?: number }>()

const sdk = inject<WidgetSdk>('widgetSdk')
const preview = sdk?.inPreview?.() === true
const settings = sdk?.settings?.()
const lifecycle = sdk?.lifecycle?.()
const locale = navigator.language || 'en'

const unit = computed<'C' | 'F'>(() => (settings?.values.units === 'F' ? 'F' : 'C'))
const colored = computed(() => settings?.values.coloredIcons !== false)
const refreshMs = computed(() => Math.max(300_000, Number(settings?.values.refreshMinutes) * 60_000 || 900_000))

// ── Its location: its own data ──────────────────────────────────────────────────────────────────────────────────
const doc = preview ? null : sdk?.instanceData?.().live<WeatherLocation | null>('location', () => null) ?? null
const loaded = ref(preview || !doc)
const location = computed<WeatherLocation | null>(() => {
  if (preview) return { name: 'Montréal', region: 'Québec', country: 'Canada', latitude: 45.5, longitude: -73.6 }
  void doc?.version.value
  const v = doc?.value.value
  return validLocation(v) ? v : null
})
const locationKey = (l: WeatherLocation | null) => (l ? `${l.latitude},${l.longitude}` : '')

// ── The report: a cache ─────────────────────────────────────────────────────────────────────────────────────────
type Cached = { key: string; report: WeatherReport } | null
const cache = lifecycle?.persistRef<Cached>('now.report.v1', null) ?? ref<Cached>(null)
const report = computed<WeatherReport | null>(() => {
  if (preview) return { timezone: 'America/Toronto', fetchedAt: Date.now(), currentTime: '', current: { temperature: 21, feelsLike: 21, code: 0, isDay: true }, days: [] }
  return cache.value && cache.value.key === locationKey(location.value) ? cache.value.report : null
})
const loading = ref(false)
const error = ref('')
let lastAttempt = 0
let disposed = false

const provider = createOpenMeteo(async url => {
  if (!sdk?.networkFetch) throw new Error('Weather has no network access here.')
  return sdk.networkFetch(url)
})

async function refresh(): Promise<void> {
  const target = location.value
  if (preview || !target || loading.value || disposed) return
  loading.value = true
  lastAttempt = Date.now()
  try {
    const result = await provider.forecast(target)
    if (disposed || locationKey(location.value) !== locationKey(target)) return
    cache.value = { key: locationKey(target), report: result }
    error.value = ''
  } catch (e) {
    if (!disposed) error.value = e instanceof Error ? e.message : 'The weather could not be loaded.'
  } finally {
    if (!disposed) loading.value = false
  }
}
/** Due: no report for this place, older than "Refresh every", or a failure a minute ago. */
function due(): boolean {
  if (!location.value) return false
  if (error.value) return Date.now() - lastAttempt >= 60_000
  const r = report.value
  return !r || Date.now() - r.fetchedAt >= refreshMs.value
}
const tick = window.setInterval(() => { if (due()) void refresh() }, 60_000)
onMounted(async () => {
  await doc?.ready
  loaded.value = true
  if (due()) void refresh()
})
watch(() => locationKey(location.value), () => { error.value = ''; if (due()) void refresh() })

// ── Choosing the place: WeatherSetup in a popover below the tile ────────────────────────────────────────────────
const tile = ref<HTMLElement | null>(null)
let picker: { close(): void } | null = null
let pickerClosedAt = 0
const detect = sdk?.geolocate
  ? async (): Promise<WeatherLocation> => {
      const city = await sdk.geolocate!()
      return { name: city.name, ...(city.region ? { region: city.region } : {}), ...(city.country ? { country: city.country } : {}),
        latitude: city.latitude, longitude: city.longitude }
    }
  : undefined
function choose(place: WeatherLocation) {
  picker?.close()
  if (!doc || !validLocation(place)) return
  doc.value.value = place
  doc.changed()
  error.value = ''
  void refresh()
}
function openPicker() {
  if (picker) { picker.close(); return }
  if (Date.now() - pickerClosedAt < 400) return   // GEM Shell closed it on this press on the tile
  const ui = sdk?.ui?.()
  if (preview || !tile.value || !ui?.openPopover) return
  picker = ui.openPopover({
    anchor: tile.value, component: WeatherSetup, placement: 'below', maxWidth: 320, maxHeight: 420,
    props: { hasLocation: !!location.value, search: (text: string) => provider.search(text, locale), onChoose: choose, detect },
    onClose: () => { picker = null; pickerClosedAt = Date.now() },
  })
}
onBeforeUnmount(() => {
  disposed = true
  window.clearInterval(tick)
  picker?.close()
  doc?.release()
})

// ── What it shows ───────────────────────────────────────────────────────────────────────────────────────────────
const now = computed(() => report.value?.current ?? null)
const kind = computed(() => condition(now.value?.code ?? null))
const tip = computed(() => {
  if (!location.value) return { content: 'Choose a location', detail: 'Click to choose the place this temperature is for.' }
  const where = [location.value.name, location.value.region, location.value.country].filter(Boolean).join(', ')
  if (error.value) return { content: `${where}: not updated`, detail: `${error.value} Tried again every minute. Click to change the location.` }
  const feels = now.value?.feelsLike != null ? ` Feels like ${temperature(now.value.feelsLike, unit.value)}.` : ''
  return { content: where, detail: `${kind.value.text}.${feels} Click to change the location.` }
})
</script>

<template>
  <button ref="tile" type="button" class="now-part" data-gem-skin="now-part" v-gex-tooltip="tip" :aria-busy="loading" @click="openPicker">
    <span v-if="loaded && !location" class="choose">Choose a location</span>
    <template v-else-if="loaded && location">
      <WeatherIcon :kind="kind.kind" :colored="colored" />
      <span class="text">
        <b>{{ now ? temperature(now.temperature, unit) : '—' }}<i v-if="error" class="stale" aria-label="Not updated">!</i></b>
        <small>{{ location.name }}</small>
      </span>
    </template>
  </button>
</template>

<style scoped>
.now-part {
  display: flex;
  align-items: center;
  gap: .6em;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: .3em .5em;
  border: 0;
  color: var(--part-fg, inherit);
  background: none;
  font: inherit;
  text-align: start;
  cursor: pointer;
  user-select: none;
}
.text { display: grid; min-width: 0; line-height: 1.2; }
.text b { font-weight: 600; font-size: 1.15em; }
.text small, .choose { overflow: hidden; color: var(--part-muted, inherit); font-size: .85em; text-overflow: ellipsis; white-space: nowrap; }
.text small { opacity: .8; }
.stale { margin-left: .2em; font-style: normal; opacity: .7; }
</style>
