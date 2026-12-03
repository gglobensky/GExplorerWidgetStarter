<script setup lang="ts">
import { computed, inject, onMounted, onBeforeUnmount, ref, watch } from "vue";
import { useGemContext, useScrollHints } from "gexplorer/widgets";
import type { WidgetSdk } from "gexplorer/widgets";
import WeatherIcon from "./WeatherIcon.vue";
import WeatherSetup from "./WeatherSetup.vue";
import {
  condition,
  createOpenMeteo,
  localDate,
  temperature,
  validLocation,
  type WeatherConfig,
  type WeatherLocation,
  type WeatherReport,
  type WeatherDay,
} from "./weather";

const props = defineProps<{
  sourceId?: string;
  config?: WeatherConfig;
  theme?: Record<string, string>;
  placement?: unknown;   // 2.2.0: GEM Shell still passes it; Weather reads its context (ctx) instead
}>();
const emit = defineEmits<{
  (e: "event", value: { type: "update:config"; payload: WeatherConfig }): void;
}>();
const sdk = inject<WidgetSdk>("widgetSdk");
const ui = sdk?.ui?.();
const lifecycle = sdk?.lifecycle?.();
/**
 * 1.5.0 (2026-10-30): settings for every Weather widget, set on its page in GEM Shell's control panel (entry.ts
 * `settings`, sdk.settings()): units, coloured icons, the backdrop, how often it refreshes, and "Refresh now".
 * Without them (an older shell), the placement's view config as before.
 */
const settings = sdk?.settings?.();
// The source link has no href: with one, the WebView connects to the site as soon as it is pressed, before any
// handler runs (NetGuard refuses it: "tried to reach open-meteo.com"). sdk.openUrl asks the user, naming this widget.
const SOURCE_URL = "https://open-meteo.com/en/licence";
function openSource() {
  void sdk?.openUrl?.(SOURCE_URL, { title: "Open-Meteo" });
}
const report =
  lifecycle?.persistRef<WeatherReport | null>("weather.report.v1", null) ??
  ref<WeatherReport | null>(null);
const cachedLocation =
  lifecycle?.persistRef<string>("weather.location.v1", "") ?? ref("");
const location = ref<WeatherLocation | null>(null);
const loading = ref(false),
  error = ref(""),
  editing = ref(false);
const activeView = ref<"current" | "forecast">("current");
const forecastScroller = ref<HTMLElement | null>(null);
/*
 * 2.2.0 (2026-12-02): where Weather is and its layout, from GEM Shell's context (its single source of truth: the box
 * "as at 100 %" text, so a large text size picks a smaller box's layout). No measuring of its own any more: the host's
 * box doesn't change with what Weather draws, so the old hysteresis isn't needed either.
 * - The strip (1.3.0): one grid row high, or the toolbar. Its size class S (entry.ts sizes: under 132 px high). One
 *   line: the icon and temperature, the condition with the city and today's high / low (click: change the location,
 *   in a popover), and the next days when wide enough; `tiny` (a state of the strip): a single text line under 46 px.
 * - Stacked (current weather above the forecast): its size class L (entry.ts sizes: from 280 px high).
 * - Narrower boxes drop parts (classes; were container queries, which measure real pixels).
 */
const ctx = useGemContext();
const strip = computed(() => ctx.size === "s" || ctx.place === "toolbar");
const stripTiny = computed(() => strip.value && ctx.box.height < 46);
const stacked = computed(() => !strip.value && ctx.size === "l");
const narrow = computed(() => ctx.box.width <= 324);
const minimalCurrent = computed(() => ctx.box.width <= 240);
const stripFits = computed(() => ({
  "no-days": ctx.box.width <= 490,
  "no-place": ctx.box.width <= 210,
  "no-low": ctx.box.width <= 350,
  "no-day-names": ctx.box.width <= 250,
}));
/** The strip's face (1.3.1): the current weather, or the 3-day forecast; a click flips it. */
const stripView = ref<"current" | "forecast">("current");
const stripFlip = ref("");
const now = ref(Date.now()),
  selected = ref(0),
  range = ref<3 | 7>(props.config?.view?.forecastDays === 7 ? 7 : 3);
const flip = ref(""),
  direction = ref(1),
  reducedMotion = ref(true);
const unit = computed(() => ((settings ? settings.values.units : props.config?.view?.units) === "F" ? "F" : "C"));
const colored = computed(() => (settings ? settings.values.coloredIcons : props.config?.view?.coloredIcons) !== false);
const atmosphere = computed(() => (settings ? settings.values.atmosphere : props.config?.view?.atmosphere) !== false);
const refreshInterval = computed(() =>
  Math.max(
    300000,
    settings ? Number(settings.values.refreshMinutes) * 60000 || 900000 : props.config?.view?.refreshInterval || 900000,
  ),
);
const locale = navigator.language || "en";
const region = computed(() =>
  [location.value?.region, location.value?.country].filter(Boolean).join(", "),
);
const locationTip = computed(() => ({
  content: location.value?.name || "Weather location",
  detail: `${region.value || "Location details unavailable"}. Click to change location.`,
}));
const today = computed(() =>
  report.value ? localDate(report.value.timezone, now.value) : "",
);
const futureDays = computed(
  () => report.value?.days.filter((day) => day.date >= today.value) ?? [],
);
const visibleDays = computed(() => futureDays.value.slice(0, range.value));
const stale = computed(
  () =>
    !!report.value &&
    now.value - report.value.fetchedAt > refreshInterval.value * 2,
);
const currentCondition = computed(() =>
  condition(report.value?.current.code ?? null),
);
const scene = computed(() =>
  report.value?.current.isDay === false ? "night" : currentCondition.value.kind,
);
/**
 * 2.0.0 (2026-12-01): the sky behind the widget (the "Weather backdrop" setting), drawn by its skin.
 * CHANGED (2.1.0, the skin API's new words): the widget's root says the weather now and whether it's night, two states
 * at once ("rain night"): every slot inside can follow them (the sky, the text). Its skin darkens any weather at night
 * by itself, and draws a clear or partly cloudy night as a look of its own (a pair: sky:sun:night). Unknown: none.
 */
const night = computed(() => report.value?.current.isDay === false);
const weatherState = computed(() => {
  const kind = currentCondition.value.kind;
  if (!report.value || kind === "unknown") return undefined;
  return night.value ? `${kind} night` : kind;
});
const updated = computed(() =>
  report.value
    ? new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
        timeZone: report.value.timezone,
      }).format(report.value.fetchedAt)
    : "",
);
const sourceTip = computed(() => ({
  content: "Weather data by Open-Meteo",
  detail: `CC BY 4.0 · Temperatures rounded${unit.value === "F" ? " and converted to °F" : ""}. ${report.value ? `Updated ${updated.value} (${report.value.timezone}).` : ""} Click for source and licence information.`,
}));
function dayTip(day: WeatherDay) {
  return {
    content: `${fullDate(day.date)} · ${condition(day.code).text}`,
    detail: `High ${temp(day.high)} / Low ${temp(day.low)} · Max wind ${day.wind === null ? "unavailable" : `${Math.round(day.wind)} km/h`} · Precipitation ${percent(day.precipitation)}`,
  };
}
const currentTip = computed(() => ({
  content: currentCondition.value.text,
  detail: `${minimalCurrent.value && location.value ? `${location.value.name}${region.value ? `, ${region.value}` : ""}. ` : ""}${futureDays.value[0] ? dayTip(futureDays.value[0]).detail : "Forecast details unavailable."} ${report.value ? `Updated ${updated.value} (${report.value.timezone}).` : ""} Click to refresh.`,
}));
const {
  hasOverflow: forecastHasOverflow,
  atStart: forecastAtStart,
  atEnd: forecastAtEnd,
  scrollByPage: scrollForecastByPage,
} = useScrollHints({
  scrollEl: forecastScroller,
  axis: "x",
  deps: () => `${activeView.value}:${stacked.value}:${range.value}:${visibleDays.value.length}`,
  eps: 2,
  wheel: "transpose",
  pageRatio: 1,
  minPageStep: 48,
});
// 2.0.0 (2026-12-01): its colours are its skin's (@colours weather, below: --my-*); the theme prop's are gone
const provider = createOpenMeteo(async (url) => {
  if (!sdk?.networkFetch)
    throw new Error(
      "Network access is unavailable. Enable the weather widget’s Network capability in the shell.",
    );
  return sdk.networkFetch(url);
});
let disposed = false,
  generation = 0,
  ready = false,
  lastAttempt = 0;
let flipTimer: ReturnType<typeof setTimeout> | undefined,
  finishTimer: ReturnType<typeof setTimeout> | undefined,
  viewFlipTimer: ReturnType<typeof setTimeout> | undefined,
  viewFinishTimer: ReturnType<typeof setTimeout> | undefined;
let requestedRange = range.value;
let requestedView = activeView.value;
const viewFlip = ref("");
const viewDirection = ref(1);
const cleanups: Array<() => void> = [];
const locationKey = (l: WeatherLocation) => `${l.latitude},${l.longitude}`;
const temp = (v: number | null | undefined) =>
  temperature(v ?? null, unit.value);
const percent = (v: number | null) => (v === null ? "—" : `${v}%`);
function dayLabel(date: string) {
  return date === today.value
    ? "Today"
    : new Intl.DateTimeFormat(locale, {
        weekday: "short",
        timeZone: "UTC",
      }).format(new Date(`${date}T12:00:00Z`));
}
/** The strip's 3-day forecast: the weekday, short, for every day, today included (1.3.2: "Today" was too wide). */
function shortDay(date: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(/\.$/, "");
}
function fullDate(date: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}
function message(e: unknown) {
  return e instanceof Error
    ? e.message
    : "Weather could not be loaded. Please try again.";
}
async function refresh() {
  if (!location.value || loading.value || disposed) return;
  const token = ++generation,
    target = location.value;
  loading.value = true;
  error.value = "";
  lastAttempt = Date.now();
  try {
    const result = await provider.forecast(target);
    if (disposed || token !== generation) return;
    report.value = result;
    cachedLocation.value = locationKey(target);
    now.value = Date.now();
    selected.value = Math.min(
      selected.value,
      Math.max(0, visibleDays.value.length - 1),
    );
  } catch (e) {
    if (!disposed && token === generation) error.value = message(e);
  } finally {
    if (!disposed && token === generation) loading.value = false;
  }
}
function setLocation(value: WeatherLocation) {
  generation++;
  loading.value = false;
  error.value = "";
  location.value = value;
  if (cachedLocation.value !== locationKey(value)) {
    report.value = null;
    cachedLocation.value = "";
    selected.value = 0;
  }
  void refresh();
}
function showView(next: "current" | "forecast") {
  requestedView = next;
  activeView.value = next;
}
function chooseLocation(value: WeatherLocation) {
  editing.value = false;
  locationPicker?.close();
  showView("current");
  setLocation(value);
  emit("event", {
    type: "update:config",
    payload: {
      ...props.config,
      data: { ...props.config?.data, location: value },
    },
  });
}
/** The strip's tooltip on the current weather: its click shows the forecast (refresh: the "!" or the timer). */
const stripTip = computed(() => ({
  content: currentTip.value.content,
  detail: currentTip.value.detail.replace(/Click to refresh\.$/, "Click for the 3-day forecast."),
}));

/** Flips the strip between the current weather and the 3-day forecast (the same flip as the other layouts). */
let stripFlipTimer: ReturnType<typeof setTimeout> | undefined,
  stripFinishTimer: ReturnType<typeof setTimeout> | undefined;
function toggleStrip() {
  if (stripFlip.value) return;
  const next = stripView.value === "current" ? "forecast" : "current";
  clearTimeout(stripFlipTimer);
  clearTimeout(stripFinishTimer);
  if (reducedMotion.value) {
    stripView.value = next;
    return;
  }
  stripFlip.value = "flip-out";
  stripFlipTimer = setTimeout(() => {
    stripView.value = next;
    stripFlip.value = "flip-in";
    stripFinishTimer = setTimeout(() => {
      stripFlip.value = "";
    }, 320);
  }, 260);
}

/** The location search (WeatherSetup.vue): Open-Meteo's geocoding, in the user's language. */
function searchPlaces(text: string): Promise<WeatherLocation[]> {
  return provider.search(text, locale);
}

/**
 * 1.4.0: "Detect my location": the user's city from GEM Shell (sdk.geolocate, the Geolocation capability), with the
 * city's coordinates. Only offered when the shell has it; called from the button's click (the shell requires one).
 */
const detectPlace = sdk?.geolocate
  ? async (): Promise<WeatherLocation> => {
      const city = await sdk.geolocate!();
      return {
        name: city.name,
        ...(city.region ? { region: city.region } : {}),
        ...(city.country ? { country: city.country } : {}),
        latitude: city.latitude,
        longitude: city.longitude,
      };
    }
  : undefined;

/** The strip's location picker: WeatherSetup in a popover under `anchor` (the strip has no room for it). */
let locationPicker: { close(): void } | null = null;
function openLocationPicker(anchor: EventTarget | null) {
  if (!(anchor instanceof HTMLElement) || !ui?.openPopover) {
    editing.value = true; // no popover: the inline setup (shown when there is room)
    return;
  }
  locationPicker?.close();
  locationPicker = ui.openPopover({
    anchor,
    component: WeatherSetup,
    props: { hasLocation: !!location.value, search: searchPlaces, onChoose: chooseLocation, detect: detectPlace },
    placement: "below",
    maxWidth: 320,
    maxHeight: 420,
    onClose: () => {
      locationPicker = null;
    },
  });
}
function switchRange(next: 3 | 7) {
  if (next === requestedRange) return;
  requestedRange = next;
  direction.value = next === 7 ? 1 : -1;
  clearTimeout(flipTimer);
  clearTimeout(finishTimer);
  const commit = () => {
    range.value = requestedRange;
    selected.value = Math.min(selected.value, range.value - 1);
  };
  if (reducedMotion.value) {
    flip.value = "";
    commit();
    return;
  }
  flip.value = "flip-out";
  flipTimer = setTimeout(() => {
    commit();
    flip.value = "flip-in";
    finishTimer = setTimeout(() => {
      flip.value = "";
    }, 320);
  }, 260);
}
function toggleNarrowView() {
  if (viewFlip.value) return;
  const next = activeView.value === "current" ? "forecast" : "current";
  requestedView = next;
  viewDirection.value = next === "forecast" ? 1 : -1;
  clearTimeout(viewFlipTimer);
  clearTimeout(viewFinishTimer);
  if (reducedMotion.value) {
    activeView.value = next;
    return;
  }
  viewFlip.value = "flip-out";
  viewFlipTimer = setTimeout(() => {
    activeView.value = next;
    viewFlip.value = "flip-in";
    viewFinishTimer = setTimeout(() => {
      viewFlip.value = "";
    }, 320);
  }, 260);
}
watch(
  () => props.config?.data?.location,
  (value) => {
    if (!ready) return;
    if (validLocation(value)) {
      if (!location.value || locationKey(value) !== locationKey(location.value))
        setLocation(value);
      else location.value = value;
    } else {
      generation++;
      location.value = null;
      report.value = null;
      loading.value = false;
    }
  },
  { deep: true },
);
watch(
  () => props.config?.view?.forecastDays,
  (value) => switchRange(value === 7 ? 7 : 3),
);
onMounted(() => {
  // The control panel's "Refresh now" (an action setting): every open Weather widget refreshes.
  if (settings) cleanups.push(settings.onAction("refreshNow", () => refresh()));
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const updateMotion = () => {
    reducedMotion.value = motion.matches;
    if (motion.matches) {
      clearTimeout(flipTimer);
      clearTimeout(finishTimer);
      clearTimeout(viewFlipTimer);
      clearTimeout(viewFinishTimer);
      activeView.value = requestedView;
      range.value = requestedRange;
      selected.value = Math.min(selected.value, range.value - 1);
      flip.value = "";
      viewFlip.value = "";
    }
  };
  updateMotion();
  motion.addEventListener("change", updateMotion);
  cleanups.push(() => motion.removeEventListener("change", updateMotion));
  ready = true;
  const configured = props.config?.data?.location;
  if (validLocation(configured)) {
    location.value = configured;
    if (cachedLocation.value !== locationKey(configured)) report.value = null;
    if (
      !report.value ||
      Date.now() - report.value.fetchedAt >= refreshInterval.value
    )
      void refresh();
  } else report.value = null;
  const tick = () => {
    now.value = Date.now();
    if (
      location.value &&
      now.value - lastAttempt >= refreshInterval.value &&
      (!report.value ||
        now.value - report.value.fetchedAt >= refreshInterval.value)
    )
      void refresh();
  };
  if (lifecycle) {
    cleanups.push(
      lifecycle.keepInterval(tick, 60000),
      lifecycle.onResume(tick),
    );
  } else {
    const timer = setInterval(tick, 60000);
    cleanups.push(() => clearInterval(timer));
  }
});
onBeforeUnmount(() => {
  disposed = true;
  generation++;
  locationPicker?.close();
  clearTimeout(stripFlipTimer);
  clearTimeout(stripFinishTimer);
  clearTimeout(flipTimer);
  clearTimeout(finishTimer);
  clearTimeout(viewFlipTimer);
  clearTimeout(viewFinishTimer);
  cleanups.forEach((fn) => fn());
});
</script>

<template>
  <section
    class="weather"
    :class="{
      atmosphere,
      compact: ctx.place === 'sidebar',
      'is-strip': strip,
      narrow,
      'minimal-current': minimalCurrent,
      stacked,
      'forecast-view': activeView === 'forecast',
      'is-flipping': !!flip || !!viewFlip,
    }"
    :data-scene="scene"
    data-gem-skin="panel"
    :data-gem-state="weatherState"
    aria-label="Weather"
  >
    <!-- 2.0.0 (2026-12-01): the sky, its skin's: its far and near layers (sky's ::before and ::after), what falls or
         shines (sky-fx), the lightning (sky-flash). 2.1.0: they follow the root's states (the weather, the night) -->
    <div v-if="atmosphere" class="sky" aria-hidden="true">
      <i class="sky-back" data-gem-skin-layer="sky" aria-hidden="true" />
      <i class="sky-fx" data-gem-skin-layer="sky-fx" aria-hidden="true" />
      <i class="sky-flash" data-gem-skin-layer="sky-flash" aria-hidden="true" />
    </div>
    <!-- The strip: one grid row high, or the toolbar (1.3.0) -->
    <div v-if="strip" class="strip" :class="stripFits" data-gem-skin="strip" :data-gem-state="stripTiny ? 'tiny' : undefined">
      <div
        v-if="location"
        class="strip-face"
        :class="stripFlip"
        :style="{ '--flip-out': `${stripView === 'current' ? 90 : -90}deg`, '--flip-in': `${stripView === 'current' ? 90 : -90}deg` }"
      >
        <template v-if="stripView === 'current'">
          <button
            type="button"
            class="strip-now"
            data-gem-skin="strip-button"
            v-gex-tooltip="stripTip"
            :aria-label="`${temp(report?.current.temperature)}${unit}. ${stripTip.detail}`"
            @click="toggleStrip"
          >
            <WeatherIcon class="strip-icon" :kind="report ? currentCondition.kind : 'unknown'" :colored="colored" />
            <span class="strip-temp">{{ temp(report?.current.temperature) }}<small v-if="report?.current.temperature != null">{{ unit }}</small></span>
          </button>
          <button
            type="button"
            class="strip-place"
            data-gem-skin="strip-button"
            v-gex-tooltip="locationTip"
            :aria-label="`${location.name}${region ? `, ${region}` : ''}. Change weather location.`"
            @click="openLocationPicker($event.currentTarget)"
          >
            <span class="strip-condition">{{ report ? currentCondition.text : loading ? "Loading…" : "Unavailable" }}</span>
            <span class="strip-sub">{{ location.name }}<template v-if="futureDays[0]"> · {{ temp(futureDays[0].high) }} / {{ temp(futureDays[0].low) }}</template></span>
          </button>
          <div v-if="report && futureDays.length > 1" class="strip-days" aria-label="Next days">
            <span v-for="day in futureDays.slice(1, 4)" :key="day.date" class="strip-day" data-gem-skin="strip-day" v-gex-tooltip="dayTip(day)">
              <span class="strip-day-name">{{ dayLabel(day.date) }}</span>
              <WeatherIcon class="strip-day-icon" :kind="condition(day.code).kind" :colored="colored" />
              <span>{{ temp(day.high) }}</span>
            </span>
          </div>
        </template>
        <!-- The 3-day forecast (1.3.1): a click flips back to the current weather -->
        <button
          v-else
          type="button"
          class="strip-forecast"
          data-gem-skin="strip-button"
          :aria-label="`3-day forecast: ${futureDays.slice(0, 3).map((d) => `${fullDate(d.date)}, ${condition(d.code).text}, high ${temp(d.high)}, low ${temp(d.low)}`).join('; ')}. Show the current weather.`"
          @click="toggleStrip"
        >
          <span v-for="day in futureDays.slice(0, 3)" :key="day.date" class="strip-fday" data-gem-skin="strip-day" v-gex-tooltip="dayTip(day)">
            <span class="strip-day-name">{{ shortDay(day.date) }}</span>
            <WeatherIcon class="strip-fday-icon" :kind="condition(day.code).kind" :colored="colored" />
            <span class="strip-hl">{{ temp(day.high) }}<span class="strip-low">{{ temp(day.low) }}</span></span>
          </span>
          <span v-if="!futureDays.length" class="strip-condition">{{ loading ? "Loading forecast…" : "Forecast unavailable" }}</span>
        </button>
        <button
          v-if="error || stale"
          type="button"
          class="strip-alert"
          data-gem-skin="alert"
          v-gex-tooltip="`${error || 'This forecast may be out of date.'} Click to refresh.`"
          :aria-label="`${error || 'This forecast may be out of date.'} Refresh.`"
          :disabled="loading"
          @click="refresh"
        >!</button>
      </div>
      <button v-else type="button" class="strip-set" data-gem-skin="strip-button" @click="openLocationPicker($event.currentTarget)">
        <WeatherIcon class="strip-icon" kind="partly" :colored="colored" />
        <span>Choose a location</span>
      </button>
    </div>
    <WeatherSetup
      v-else-if="!location || editing"
      :has-location="!!location"
      :search="searchPlaces"
      :on-choose="chooseLocation"
      :detect="detectPlace"
      :on-cancel="location ? () => (editing = false) : undefined"
    />
    <template v-else>
      <div class="view-heading">
        <h2 v-if="stacked">Current weather</h2>
        <div v-else-if="minimalCurrent" class="view-switch single-view-switch" data-gem-skin="switch">
          <button
            type="button"
            class="view-toggle"
            data-gem-skin="switch-button.single"
            :class="viewFlip"
            :style="{
              '--flip-out': `${90 * viewDirection}deg`,
              '--flip-in': `${-90 * viewDirection}deg`,
            }"
            :aria-label="`${activeView === 'current' ? 'Current weather. Switch to forecast' : 'Forecast. Switch to current weather'}`"
            @click="toggleNarrowView"
          >
            {{ activeView === "current" ? "Current" : "Forecast" }}
          </button>
        </div>
        <div v-else class="view-switch" data-gem-skin="switch" role="group" aria-label="Weather view">
          <button
            type="button"
            data-gem-skin="switch-button"
            :aria-pressed="activeView === 'current'"
            @click="showView('current')"
          >
            Current
          </button>
          <button
            type="button"
            data-gem-skin="switch-button"
            :aria-pressed="activeView === 'forecast'"
            @click="showView('forecast')"
          >
            Forecast
          </button>
        </div>
        <a
          class="source"
          data-gem-skin="source"
          role="link"
          tabindex="0"
          aria-label="Weather data by Open-Meteo — source and licence"
          v-gex-tooltip="sourceTip"
          @click="openSource"
          @keydown.enter.prevent="openSource"
          >ⓘ</a
        >
        <div
          v-if="!stacked && activeView === 'forecast'"
          class="range"
          data-gem-skin="switch"
          role="group"
          aria-label="Forecast range"
        >
          <button
            type="button"
            data-gem-skin="switch-button"
            :aria-pressed="range === 3"
            @click="switchRange(3)"
          >
            3 days</button
          ><button
            type="button"
            data-gem-skin="switch-button"
            :aria-pressed="range === 7"
            @click="switchRange(7)"
          >
            7 days
          </button>
        </div>
      </div>
      <header v-if="stacked || activeView === 'current'" class="hero">
        <div v-if="!minimalCurrent" class="location-block">
          <button
            class="location"
            data-gem-skin="location"
            type="button"
            v-gex-tooltip="locationTip"
            :aria-label="`${location.name}${region ? `, ${region}` : ''}. Change weather location.`"
            @click="editing = true"
          >
            {{ location.name }}
          </button>
          <div class="muted">{{ region }}</div>
        </div>
        <div class="current">
          <button
            class="temperature"
            data-gem-skin="temperature"
            type="button"
            v-gex-tooltip="currentTip"
            :aria-label="`${temp(report?.current.temperature)}${unit}. ${currentTip.detail}`"
            :disabled="loading"
            @click="refresh"
          >
            {{ temp(report?.current.temperature)
            }}<span v-if="report?.current.temperature != null">{{ unit }}</span>
          </button>
          <div class="condition">
            {{
              report
                ? currentCondition.text
                : loading
                  ? "Loading weather…"
                  : "Weather unavailable"
            }}
          </div>
          <div v-if="report" class="facts">
            Feels like {{ temp(report.current.feelsLike) }}<br />High
            {{ temp(futureDays[0]?.high) }} / Low {{ temp(futureDays[0]?.low) }}
          </div>
        </div>
      </header>
      <p v-if="error" class="notice" role="alert">
        {{ error }}
        <span v-if="report">Showing the last available forecast.</span>
        <button type="button" :disabled="loading" @click="refresh">
          Try again
        </button>
      </p>
      <p v-else-if="stale" class="notice" role="status">
        This forecast may be out of date.
      </p>
      <div
        v-if="(stacked || activeView === 'forecast') && report"
        class="forecast"
        :class="{ stacked }"
      >
        <div v-if="stacked" class="forecast-heading">
          <h2>Forecast</h2>
          <div class="range" data-gem-skin="switch" role="group" aria-label="Forecast range">
            <button
              type="button"
              data-gem-skin="switch-button"
              :aria-pressed="range === 3"
              @click="switchRange(3)"
            >
              3 days
            </button>
            <button
              type="button"
              data-gem-skin="switch-button"
              :aria-pressed="range === 7"
              @click="switchRange(7)"
            >
              7 days
            </button>
          </div>
        </div>
        <div
          class="forecast-body"
          data-gem-skin="forecast-panel"
          :class="flip"
          :style="{
            '--flip-out': `${90 * direction}deg`,
            '--flip-in': `${-90 * direction}deg`,
          }"
        >
          <div
            class="forecast-viewport"
            :class="{ 'has-overflow': forecastHasOverflow }"
          >
            <button
              type="button"
              class="forecast-scroll-control previous"
              data-gem-skin="scroll-arrow"
              :disabled="!forecastHasOverflow || forecastAtStart"
              aria-label="Scroll forecast left"
              @click="scrollForecastByPage(-1)"
            >
              <span aria-hidden="true">{{ forecastAtStart ? "│" : "‹" }}</span>
            </button>
            <div
              ref="forecastScroller"
              class="days"
              :class="{ seven: range === 7 }"
            >
              <button
                v-for="(day, index) in visibleDays"
                :key="day.date"
                type="button"
                class="day"
                data-gem-skin="day"
                :data-gem-key="day.date"
                v-gex-tooltip="dayTip(day)"
                :aria-pressed="selected === index"
                :aria-label="`${dayTip(day).content}. ${dayTip(day).detail}`"
                @click="selected = index"
              >
                <span>{{ dayLabel(day.date) }}</span
                ><WeatherIcon
                  :kind="condition(day.code).kind"
                  :colored="colored"
                /><span class="high-low"
                  >{{ temp(day.high) }}
                  <span class="muted">{{ temp(day.low) }}</span></span
                >
              </button>
            </div>
            <button
              type="button"
              class="forecast-scroll-control next"
              data-gem-skin="scroll-arrow"
              :disabled="!forecastHasOverflow || forecastAtEnd"
              aria-label="Scroll forecast right"
              @click="scrollForecastByPage(1)"
            >
              <span aria-hidden="true">{{ forecastAtEnd ? "│" : "›" }}</span>
            </button>
          </div>
          <p v-if="!visibleDays.length" class="muted">
            This saved forecast has expired.
            <button type="button" @click="refresh">Refresh</button>
          </p>
        </div>
      </div>
      <p
        v-if="(stacked || activeView === 'forecast') && !report && !error"
        class="notice"
        role="status"
      >
        {{ loading ? "Loading forecast…" : "Forecast unavailable." }}
      </p>
    </template>
  </section>
</template>

<style scoped src="./weather.css"></style>

<style skin>
/* 2.0.0 (2026-12-01): Weather's look, what a skin changes: its colours, and the sky behind it (the "Weather backdrop"
   setting). 2.2.0 (2026-12-02): and every box a user sees (switches, days, the strip's buttons and chips, the alert,
   the location link) with its hover, press, selected and disabled looks. Its layout and sizes stay in weather.css. The sky's pictures: skin-assets/, made by
   skin-assets/weather-scenes.py (each repeats exactly: moved by one period on a loop, no seam). */
@colours weather "Weather" at(.weather) glass {
    base "Background": fill var(--gex-widget-bg);
    text "Text": theme(fg) on(base);
    muted "Secondary text": theme(muted) on(base);
    panel "Panels": theme(surface3);
    edge "Edges": decor theme(border) on(base);
    sun "Sun icon": decor #dca632 on(base);
    cloud "Cloud icon": decor #77a5c2 on(base);
    rain "Rain icon": decor #429bd0 on(base);
    alert "Alert": control #e7b34f on(base);
    on-alert "Text on the alert": #1b1200 on(alert);
}

/* Its slots, and its states: the weather now and the night, on the widget's root (every slot inside follows them) */
@slot panel "Weather" states(sun "Clear", partly "Partly cloudy", cloud "Overcast", fog "Fog", rain "Rain", snow "Snow", storm "Thunderstorm", night "Night");
@slot temperature "Temperature";
@slot forecast-panel "Forecast panel";
@slot day "Forecast day";
@slot switch "View and range switches";
@slot switch-button "Switch buttons";
@slot switch-button.single "Current / Forecast (narrow)";
@slot location "Location";
@slot source "Data source (ⓘ)";
@slot scroll-arrow "Forecast arrows";
@slot strip "Strip" states(tiny "One line");
@slot strip-button "Strip buttons";
@slot strip-day "Strip days";
@slot alert "Out of date (!)";
@slot now-part "Temperature beside the Clock";   /* 2.2.1: NowPart's tile, its own (a part's look: not a GEM Shell button) */
@slot sky "Sky";
@slot sky-fx "Sun, rain and snow";
@slot sky-flash "Lightning";

/* The text reads on any sky */
panel { text-shadow: 0 1px 3px #00000080; }
temperature { font-variant-numeric: tabular-nums; letter-spacing: -2px; }
temperature:disabled { opacity: 60%; }

/* 2.2.0: its boxes (were weather.css), the same look */
switch { background-color: var(--my-panel); border-radius: 7px; }
switch-button { border-radius: 7px; }
switch-button:selected { background-color: var(--my-text); color: var(--my-base); }
switch-button.single { background-color: var(--my-text); color: var(--my-base); }
location:hover { text-decoration: underline; }
source { color: var(--my-muted); }
forecast-panel { background-color: var(--my-panel); border-radius: 9px; }
day { border: 1px solid #00000000; border-radius: 7px; }
day:hover { background-color: mix(var(--my-panel) 90%, var(--my-text)); }
day:selected { border-color: theme(accent); background-color: mix(var(--my-panel) 94%, var(--my-text)); }
scroll-arrow:disabled { opacity: 55%; }
strip-button { border-radius: 7px; }
strip-button:hover { background-color: var(--my-panel); }
strip-day { background-color: var(--my-panel); border-radius: 7px; }
strip-day:tiny { background-color: none; }
alert { background-color: var(--my-alert); color: var(--my-on-alert); border-radius: 50%; }
alert:hover { background-color: mix(var(--my-alert) 75%, #ffffff); }
alert:disabled { opacity: 60%; }

/* ── The sky: the moves (one period each: no seam) ── */
@keyframes drift { from { translate: 0 0; } to { translate: -512px 0; } }
@keyframes rain-far { from { translate: 0 0; } to { translate: -54px 300px; } }
@keyframes rain-near { from { translate: 0 0; } to { translate: -79px 360px; } }
@keyframes snow-far { from { translate: 0 0; } to { translate: 0 320px; } }
@keyframes snow-near { from { translate: 0 0; } to { translate: 0 400px; } }
@keyframes rays { from { rotate: 0deg; } to { rotate: 30deg; } }   /* one ray's turn (12 rays): a loop without a jump */
@keyframes twinkle { 0%, 100% { opacity: 100%; } 40% { opacity: 70%; } 55% { opacity: 95%; } 80% { opacity: 75%; } }
@keyframes flash { 0%, 84%, 87%, 89.5%, 100% { opacity: 0%; } 85% { opacity: 75%; } 86% { opacity: 20%; } 88% { opacity: 45%; } }

/* Clear: a blue sky, the sun's glow in the corner, its rays turning slowly */
sky:sun { background-image: radial-gradient(ellipse at 88% 0%, #fff3c8aa 0%, #ffd57a55 18%, #ffd57a00 45%), linear-gradient(180deg, #3d7fc2 0%, #6aa9de 60%, #9cc8ea 100%); }
sky-fx:sun::before { content: ""; top: -360px; right: -360px; bottom: auto; left: auto; width: 720px; height: 720px; background-image: url(skin-assets/weather-sun-rays.png); animation: rays 20s linear infinite; }

/* Partly cloudy: the sun, white clouds drifting (two layers, two speeds) */
sky:partly { background-image: radial-gradient(ellipse at 88% 0%, #fff3c899 0%, #ffd57a44 18%, #ffd57a00 45%), linear-gradient(180deg, #4a83bd 0%, #74a8d6 70%, #9dc4e4 100%); }
sky:partly::before { content: ""; top: -80px; left: 0; right: auto; bottom: auto; width: 2048px; height: 260px; background-image: url(skin-assets/weather-clouds-far.png); opacity: 55%; animation: drift 90s linear infinite; }
sky:partly::after { content: ""; top: -110px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near.png); opacity: 80%; animation: drift 50s linear infinite; }
sky-fx:partly::before { content: ""; top: -360px; right: -360px; bottom: auto; left: auto; width: 720px; height: 720px; background-image: url(skin-assets/weather-sun-rays.png); opacity: 60%; animation: rays 20s linear infinite; }

/* Overcast: grey, low clouds */
sky:cloud { background-image: linear-gradient(180deg, #5e6f82 0%, #7d8d9e 60%, #95a3b1 100%); }
sky:cloud::before { content: ""; top: -30px; left: 0; right: auto; bottom: auto; width: 2048px; height: 260px; background-image: url(skin-assets/weather-clouds-far-grey.png); filter: brightness(130%); animation: drift 90s linear infinite; }
sky:cloud::after { content: ""; top: -40px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near-grey.png); filter: brightness(120%); animation: drift 50s linear infinite; }

/* Fog: two banks drifting apart */
sky:fog { background-image: linear-gradient(180deg, #7f8c97 0%, #a3adb5 100%); }
sky:fog::before { content: ""; top: -20px; left: 0; right: auto; bottom: auto; width: 2048px; height: 300px; background-image: url(skin-assets/weather-fog.png); opacity: 75%; animation: drift 100s linear infinite; }
sky:fog::after { content: ""; top: 40px; left: 0; right: auto; bottom: auto; width: 2048px; height: 300px; background-image: url(skin-assets/weather-fog.png); opacity: 55%; animation: drift 60s linear infinite reverse; }

/* Rain: grey clouds, rain falling in two depths */
sky:rain { background-image: linear-gradient(180deg, #3c4a5c 0%, #56667a 70%, #6b7a8c 100%); }
sky:rain::before { content: ""; top: -30px; left: 0; right: auto; bottom: auto; width: 2048px; height: 260px; background-image: url(skin-assets/weather-clouds-far-grey.png); animation: drift 80s linear infinite; }
sky:rain::after { content: ""; top: -40px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near-grey.png); filter: brightness(90%); animation: drift 45s linear infinite; }
sky-fx:rain::before { content: ""; top: -300px; left: 0; right: auto; bottom: auto; width: 1280px; height: 600px; background-image: url(skin-assets/weather-rain-far.png); opacity: 60%; animation: rain-far 1100ms linear infinite; }
sky-fx:rain::after { content: ""; top: -360px; left: 0; right: auto; bottom: auto; width: 1280px; height: 720px; background-image: url(skin-assets/weather-rain-near.png); opacity: 75%; animation: rain-near 700ms linear infinite; }

/* Thunderstorm: dark clouds, rain, and now and then a soft flash */
sky:storm { background-image: linear-gradient(180deg, #1f2733 0%, #323d4c 70%, #3f4a59 100%); }
sky:storm::before { content: ""; top: -30px; left: 0; right: auto; bottom: auto; width: 2048px; height: 260px; background-image: url(skin-assets/weather-clouds-far-grey.png); filter: brightness(60%); animation: drift 70s linear infinite; }
sky:storm::after { content: ""; top: -40px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near-grey.png); filter: brightness(50%); animation: drift 40s linear infinite; }
sky-fx:storm::before { content: ""; top: -300px; left: 0; right: auto; bottom: auto; width: 1280px; height: 600px; background-image: url(skin-assets/weather-rain-far.png); opacity: 60%; animation: rain-far 1000ms linear infinite; }
sky-fx:storm::after { content: ""; top: -360px; left: 0; right: auto; bottom: auto; width: 1280px; height: 720px; background-image: url(skin-assets/weather-rain-near.png); opacity: 80%; animation: rain-near 650ms linear infinite; }
sky-flash:storm::before { content: ""; inset: 0; background-image: radial-gradient(ellipse at 30% 10%, #f4f8ff 0%, #d4e2ffaa 40%, #c8d8ff00 85%); opacity: 0%; animation: flash 9s linear infinite; }

/* Snow: soft white clouds, flakes falling in two depths */
sky:snow { background-image: linear-gradient(180deg, #8195a8 0%, #a7b6c4 70%, #c4cfd9 100%); }
sky:snow::before { content: ""; top: -30px; left: 0; right: auto; bottom: auto; width: 2048px; height: 260px; background-image: url(skin-assets/weather-clouds-far.png); filter: brightness(95%); animation: drift 110s linear infinite; }
sky:snow::after { content: ""; top: -40px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near.png); filter: brightness(90%); opacity: 70%; animation: drift 70s linear infinite; }
sky-fx:snow::before { content: ""; top: -320px; left: 0; right: auto; bottom: auto; width: 1280px; height: 640px; background-image: url(skin-assets/weather-snow-far.png); opacity: 80%; animation: snow-far 14s linear infinite; }
sky-fx:snow::after { content: ""; top: -400px; left: 0; right: auto; bottom: auto; width: 1280px; height: 800px; background-image: url(skin-assets/weather-snow-near.png); animation: snow-near 9s linear infinite; }

/* The night darkens any weather by itself, a navy wash over its sky (the rain and snow, a layer above, stay bright) */
sky:night { filter: brightness(60%); -gem-tint: #0b1640b3; }

/* A clear night is a look of its own (a pair: sun and night together): deep blue, stars twinkling, a few faint clouds */
sky:sun:night { filter: brightness(100%); background-image: radial-gradient(ellipse at 80% 8%, #dfe6ff33 0%, #dfe6ff00 30%), linear-gradient(180deg, #0b1430 0%, #16244a 65%, #24345e 100%); }
sky:sun:night::before { content: ""; top: 0; left: 0; right: auto; bottom: auto; width: 1280px; height: 360px; background-image: url(skin-assets/weather-stars.png); animation: twinkle 6s ease-in-out infinite; }
sky:sun:night::after { content: ""; top: -110px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near-grey.png); opacity: 30%; filter: brightness(60%); animation: drift 70s linear infinite; }
sky-fx:sun:night::before { content: none; }

/* A partly cloudy night (back since 2.1.0): the stars, and more clouds passing */
sky:partly:night { filter: brightness(100%); background-image: radial-gradient(ellipse at 80% 8%, #dfe6ff22 0%, #dfe6ff00 30%), linear-gradient(180deg, #0d1733 0%, #19274d 65%, #27375f 100%); }
sky:partly:night::before { content: ""; top: 0; left: 0; right: auto; bottom: auto; width: 1280px; height: 360px; background-image: url(skin-assets/weather-stars.png); opacity: 80%; animation: twinkle 6s ease-in-out infinite; }
sky:partly:night::after { content: ""; top: -110px; left: 0; right: auto; bottom: auto; width: 2048px; height: 320px; background-image: url(skin-assets/weather-clouds-near-grey.png); opacity: 50%; filter: brightness(60%); animation: drift 60s linear infinite; }
sky-fx:partly:night::before { content: none; }
</style>
