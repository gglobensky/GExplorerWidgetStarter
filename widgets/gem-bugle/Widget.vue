<script setup lang="ts">
import { computed, inject, markRaw, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { turnPageCurl, type Turning } from './page-curl'
import { MOMENT_MS } from './motion'
import { observeSize, useGemContext, type WidgetSdk, type WidgetWorker } from 'gexplorer/widgets'
import FrontPage from './components/FrontPage.vue'
import InsidePage from './components/InsidePage.vue'
import SectionPage from './components/SectionPage.vue'
import SportsPage from './components/SportsPage.vue'
import ScoresPage from './components/ScoresPage.vue'
import DeskFlowPage from './components/DeskFlowPage.vue'
import { columnsToPages, type FlowSheet } from './flow-vue'
import { CLIPPINGS_DOCUMENT, desksOn, pageName, readClippings, toggleClipping, type Clipping, type Desk, type DeskBlock } from './deskflow'
import { chosenDay, type ScoreDayChoice, type ScoreSheet } from './scoreboard'
import ArticleReader from './components/ArticleReader.vue'
import ChessGameCard from './components/ChessGameCard.vue'
import TypesetCard from './components/TypesetCard.vue'
import LadderCard from './components/LadderCard.vue'
import CryptogramCard from './components/CryptogramCard.vue'
import FunniesPage from './components/FunniesPage.vue'
import TriviaCard from './components/TriviaCard.vue'
import SerialPage, { type SerialBlock } from './components/SerialPage.vue'
import PictureViewer from './components/PictureViewer.vue'
import { VIEW_PICTURE, type ViewPicture } from './viewer'
import { htmlUrl, loadSerial, makeSerial, nextBook, piecesFromHtml, piecesFromText, saveSerial, SERIAL_BOOKS, textUrls, todaysInstalment, type SerialDoc } from './serial'
import { answerTrivia, fetchTrivia, loadTrivia, saveTrivia, triviaDue, type TriviaDay } from './trivia'
import { fetchFunnies, funniesDue, loadFunnies, saveFunnies, type FunniesDay } from './funnies'
import type { CryptogramDay } from './cryptogram'
import type { LadderDay } from './ladder'
import type { TypesetDay } from './typeset'
import { engineMove, type ChessGame } from './chess-play'
import EditionPage from './components/EditionPage.vue'
import CompactEdition from './components/CompactEdition.vue'
import SourceManager from './components/SourceManager.vue'
import TeamPicker from './components/TeamPicker.vue'
import LichessAccount from './components/LichessAccount.vue'
import LichessGames from './components/LichessGames.vue'
import { fetchGames, lichessDue, LichessSignedOut, LICHESS, LICHESS_DOCUMENT, loadPosition, readDoc, sendMove, yourMoveLine, type LichessDoc } from './lichess'
import { dedupeAndSort, normalizeFeedItems } from './classification'
import { discoverSources, fetchFeed } from './feeds'
import { EDITION_LIMIT, fetchEdition, loadEdition, saveEdition } from './edition'
import { rankStories } from './importance'
import { pickBrightSide, type BrightPick } from './brightside'
import { migrateDefaults, withDefaults } from './defaults'
import { readerRegion } from './region'
import { useImages } from './images'
import { sectionGroups, sectionPages, type SectionGroup } from './sections'
import { LEAGUES, fetchScores, loadScores, saveScores, scoresDue, type LeagueId, type ScoresDay } from './sports'
import { earPlace, fetchEarWeather, findPlace, loadWeather, sportsEar, teamEntries, teamsOf, validPlace, weatherDue, weatherEar, WEATHER_DOCUMENT, type Ear, type TemperatureUnit, type WeatherDoc } from './ears'
import { declared, siteDomain, storyKey, type BugleMarks } from './reader'
import { editionNumber, generateSudoku, localDateKey } from './daily'
import { openPublication } from './open-publication'
import { loadSourceDocument, saveSources, sourceId } from './source-store'
import { createOpml, parseOpml } from './opml'
import { starterSource } from './starter-catalog'
import { loadDailyFeature } from './features/adapter'
import { LICHESS_DAILY, type LichessDailyPuzzle } from './features/providers/lichess'
import { sectionLabel, type BugleItem, type BugleSource, type SourceCandidate, type SourceDisplay, type SourceSection, type WikiDay } from './model'
import './bugle.css'

// 0.5.0: GEM Shell's context for the layout (useGemContext); the placement and theme props are no longer read
const props = defineProps<{
  sourceId?: string
  config?: { data?: Record<string, unknown>; view?: { page?: number }; [key: string]: unknown }
}>()

const sdk = inject<WidgetSdk>('widgetSdk')
const settings = sdk?.settings?.()
const lifecycle = sdk?.lifecycle?.()
const ui = sdk?.ui?.()
const gem = useGemContext()
const { picture } = useImages(sdk)
const sources = ref<BugleSource[]>([])
/** 0.5.0: the defaults already offered (sources-v1's `defaults`), saved with the sources every time. */
const offered = ref<string[]>([])
const items = shallowRef<BugleItem[]>([])
const wiki = shallowRef<WikiDay | undefined>()
const bright = shallowRef<BrightPick | undefined>()
const printedAt = ref(0)
// 0.6.0: reading in the Bugle (ArticleReader, a web surface), the stories read, the ones new since the last open
const web = sdk?.web?.()
/** 0.19.0: GEM Shell names a page's site (the Public Suffix List), the very site addDomain asks for; older shells: reader.ts's own */
const siteOf = web?.siteOf ? (url: string) => web.siteOf!(url) : undefined
const reading = shallowRef<BugleItem | null>(null)
const readKeys = ref<Set<string>>(new Set())
const previousKeys = shallowRef<Set<string> | null>(null)
const freshKeys = computed(() => {
  const before = previousKeys.value
  if (!before) return new Set<string>()
  return new Set(items.value.map(storyKey).filter(key => !before.has(key) && !readKeys.value.has(key)))
})
// 0.27.0 (C4): fresh ink: the stories an edition just brought (not the first one shown), held a moment (motion.ts) for
// the skin's story:inked / headline:inked
const inkingKeys = ref<Set<string>>(new Set())
let inkingTimer: ReturnType<typeof setTimeout> | undefined
function inkNew(before: BugleItem[], after: BugleItem[]): void {
  if (!before.length) return
  const had = new Set(before.map(storyKey))
  const fresh = after.map(storyKey).filter(key => !had.has(key))
  if (!fresh.length) return
  inkingKeys.value = new Set(fresh)
  if (inkingTimer) clearTimeout(inkingTimer)
  inkingTimer = setTimeout(() => { inkingKeys.value = new Set() }, MOMENT_MS)
}
provide<BugleMarks>('bugleMarks', { read: readKeys, fresh: freshKeys, inking: inkingKeys })
/** 0.5.4: the built-in desks' memory (kept with the edition) */
let deskMemory: Record<string, Record<string, unknown>> = {}
const loading = ref(false)
const errors = ref<string[]>([])
const chessLoading = ref(false)
// 0.12.0: the sports page's scores (sports.ts), kept in scores-v1
const scores = shallowRef<ScoresDay | undefined>()
const scoresLoading = ref(false)
// 0.23.0: the reader's Lichess correspondence games (lichess.ts), kept in lichess-v1
const lichess = shallowRef<LichessDoc | undefined>()
const lichessBusy = ref(false)
const lichessError = ref('')
// 0.20.0: the weather ear (ears.ts): the place and its last report, kept in weather-v1
const weather = shallowRef<WeatherDoc | undefined>()
const weatherBusy = ref(false)
const weatherError = ref('')
// 0.16.0: the funny pages (funnies.ts: today's xkcd and a classic), kept in funnies-v1
const funnies = shallowRef<FunniesDay | undefined>()
const funniesLoading = ref(false)
let funniesTriedAt = 0
// 0.17.0: trivia (trivia.ts: ten questions a day from the Open Trivia Database), kept with the answers in trivia-v1
const trivia = shallowRef<TriviaDay | undefined>()
const triviaLoading = ref(false)
let triviaTriedAt = 0
// 0.18.0: the daily serial (serial.ts), kept in serial-v1; the instalment shown (today's, or an earlier one the reader
// went back to: serialBack instalments before), laid over pages by the flow (SerialPage measures it hidden)
const serial = shallowRef<SerialDoc | undefined>()
const serialLoading = ref(false)
const serialError = ref('')
let serialTriedAt = 0
const serialBack = ref(0)
const serialSheet = shallowRef<FlowSheet<SerialBlock> | undefined>()
/** The reader went to another instalment: its pages are taken at once (not held until a page turn), on its first page */
let serialAsked = false
// 0.14.0: the section pages and the clippings laid out by the page flow (DeskFlowPage measures them hidden)
const sectionSheet = shallowRef<FlowSheet<DeskBlock> | undefined>()
const clipSheet = shallowRef<FlowSheet<DeskBlock> | undefined>()
const clips = shallowRef<Clipping[]>([])
const clippedKeys = computed(() => new Set(clips.value.map(clip => storyKey(clip.item))))
// 0.13.0: the scores laid over pages (ScoresPage measures them hidden), and the day shown (Today | Yesterday): the
// reader's choice holds for the day it's made, then the scores open on the likelier day again (scoreboard.ts)
const scoreSheet = shallowRef<ScoreSheet & { perRow: number } | undefined>()
const scoreDaySaved = lifecycle?.persistRef<{ date: string; day: ScoreDayChoice }>('bugle.scores.day.v1', { date: '', day: 'today' }) ?? ref({ date: '', day: 'today' as ScoreDayChoice })
const scoreDay = computed(() => chosenDay(scoreDaySaved.value.date ? scoreDaySaved.value : undefined, scores.value, leagues.value, now.value))
function setScoreDay(day: ScoreDayChoice): void {
  scoreDaySaved.value = { date: localDateKey(Date.now()), day }
}
const chessError = ref('')
const now = ref(Date.now())
const pageIndex = ref(Math.max(0, Math.min(30, Number(props.config?.view?.page) || 0)))
// 0.24.1: the page turn in progress (page-curl.ts), and the layer it's drawn in
let curling: Turning | null = null
let turnRun = 0
const turnLayer = ref<HTMLElement | null>(null)
/** 0.24.2: a page alone is at its side of the spread, not centred, while a page turns to or from it */
const uncentred = ref(false)
const reducedMotion = ref(true)
const cleanups: Array<() => void> = []
let refreshGeneration = 0
let sourceManager: { close(): void } | null = null
let stopRefreshTimer: (() => void) | undefined

const dateKey = computed(() => localDateKey(now.value))
const sudoku = computed(() => generateSudoku(dateKey.value))
const savedPuzzle = lifecycle?.persistRef<{ date: string; values: number[] }>('bugle.sudoku.v1', () => ({
  date: dateKey.value,
  values: [...sudoku.value.puzzle],
})) ?? ref({ date: dateKey.value, values: [...sudoku.value.puzzle] })
const sudokuProgress = computed({
  get: () => {
    if (savedPuzzle.value.date !== dateKey.value || savedPuzzle.value.values.length !== 81) {
      savedPuzzle.value = { date: dateKey.value, values: [...sudoku.value.puzzle] }
    }
    return savedPuzzle.value.values
  },
  set: (values: number[]) => { savedPuzzle.value = { date: dateKey.value, values } },
})
// 0.10.0: the cryptogram, the day's guesses and hints
const cryptogramDay = lifecycle?.persistRef<CryptogramDay>('bugle.cryptogram.v1', { date: '', guesses: {}, hints: [] })
  ?? ref<CryptogramDay>({ date: '', guesses: {}, hints: [] })
// 0.10.0: GEM Shell's settings page, opened on a field (settings().open, GEM Shell 2026-12-06; older shells: absent)
const canOpenSettings = computed(() => typeof settings?.open === 'function')
async function enableChess(): Promise<void> {
  if (await settings?.set?.('dailyChess', true)) void loadChess()
}
function openSettings(key: string): void {
  void settings?.open?.(key)
}
// 0.9.0: the word ladder, the day's steps
const ladderDay = lifecycle?.persistRef<LadderDay>('bugle.ladder.v1', { date: '', steps: [], revealed: false })
  ?? ref<LadderDay>({ date: '', steps: [], revealed: false })
// 0.8.0: Typeset, the day's guesses
const typesetDay = lifecycle?.persistRef<TypesetDay>('bugle.typeset.v1', { date: '', guesses: [] })
  ?? ref<TypesetDay>({ date: '', guesses: [] })
// 0.7.0: the game against the Bugle, kept between sessions (its moves from the start)
const chessGame = lifecycle?.persistRef<ChessGame>('bugle.chess.game.v1', { player: 'w', level: 1, moves: [] })
  ?? ref<ChessGame>({ player: 'w', level: 1, moves: [] })
// 0.15.0: the engine in a worker (GEM Shell's sdk.workers(); entry.ts compute: chess-worker.ts), opened on the first
// move it's asked for and ended with the Bugle; on the page where GEM Shell has no workers (the preview, older shells)
const chessWorkers = sdk?.workers?.()
let chessEngine: WidgetWorker | null = null
async function thinkChess(fen: string, level: ChessGame['level']): Promise<string | null> {
  if (!chessWorkers) return engineMove(fen, Math.min(level, 2) as 1 | 2)?.uci ?? null
  if (!chessEngine?.alive) chessEngine = chessWorkers.open('engine')
  try {
    return await chessEngine.call<string | null>('bestMove', fen, level)
  } catch (cause: any) {
    // Over GEM Shell's minute (the worker was ended): a quicker reply rather than none
    if (cause?.code !== 'E_TIMEOUT') throw cause
    chessEngine = chessWorkers.open('engine')
    return await chessEngine.call<string | null>('bestMove', fen, 2)
  }
}
const chessCache = lifecycle?.persistRef<{ date: string; puzzle?: LichessDailyPuzzle }>('bugle.chess.v1', { date: '' })
  ?? ref<{ date: string; puzzle?: LichessDailyPuzzle }>({ date: '' })
const chessPuzzle = computed(() => chessCache.value.date === dateKey.value ? chessCache.value.puzzle : undefined)
const savedChessProgress = lifecycle?.persistRef<{ id: string; index: number }>('bugle.chess.progress.v1', { id: '', index: 0 })
  ?? ref({ id: '', index: 0 })
const chessProgress = computed({
  get: () => {
    const id = chessPuzzle.value?.id ?? ''
    if (savedChessProgress.value.id !== id) savedChessProgress.value = { id, index: 0 }
    return savedChessProgress.value.index
  },
  set: (index: number) => { savedChessProgress.value = { id: chessPuzzle.value?.id ?? '', index } },
})

// 0.5.0 (Guillaume, 2026-12-06): three layouts, from GEM Shell's settled box (at 100 % text: they switch once, when
// a resize ends). Wide: two pages spread open, closed on the front page with the desk beside it. Narrower: one page
// at a time. Small, or in a sidebar or the toolbar: the compact edition. Outside GEM Shell: our own width.
const rootEl = ref<HTMLElement | null>(null)
const own = ref({ width: 0, height: 0 })
observeSize(rootEl, size => { own.value = { width: Math.round(size.border.width), height: Math.round(size.border.height) } })
const boxWidth = computed(() => gem.settled.width || gem.box.width || own.value.width / (gem.textScale || 1))
const boxHeight = computed(() => gem.settled.height || gem.box.height || own.value.height / (gem.textScale || 1))
const SPREAD_FROM = 760
const layout = computed<'compact' | 'single' | 'spread'>(() => {
  if (gem.place !== 'grid' && gem.place !== 'window') return 'compact'
  const w = boxWidth.value
  const h = boxHeight.value
  if ((w && w < 390) || (h && h < 185)) return 'compact'
  return w >= SPREAD_FROM ? 'spread' : 'single'
})
/** A page's own width (half the box when spread): its layout's one switch, one column or two. */
const pageWide = computed(() => (layout.value === 'spread' ? boxWidth.value / 2 : boxWidth.value) >= 560)
const compactContext = computed<'sidebar' | 'toolbar' | 'grid'>(() => gem.place === 'toolbar' ? 'toolbar' : gem.place === 'sidebar' ? 'sidebar' : 'grid')
// Ranked when an edition comes (as of its printing), not every minute
const stories = computed(() => rankStories(items.value, printedAt.value || Date.now(), wiki.value?.mostRead))
const headlines = computed(() => stories.value.map(story => story.lead))
const showDiversions = computed(() => settings?.values.showDiversions !== false)
const showDailyChess = computed(() => settings?.values.dailyChess === true)
const showFunnies = computed(() => showDiversions.value && settings?.values.funnies !== false)
const showTrivia = computed(() => showDiversions.value && settings?.values.trivia !== false)
const showSerial = computed(() => showDiversions.value && settings?.values.serial !== false)
const serialToday = computed(() => serial.value ? todaysInstalment(serial.value, dateKey.value) : -1)
const serialIndex = computed(() => serialToday.value < 0 ? -1 : Math.max(0, serialToday.value - serialBack.value))
const refreshing = computed(() => loading.value || chessLoading.value)
const sportsStories = computed(() => stories.value.filter(story => story.section === 'sports').slice(0, 16))
/** 0.12.0: the leagues chosen in settings (all of them unless turned off) */
const leagues = computed<LeagueId[]>(() => LEAGUES.filter(league => settings?.values[league.setting] !== false).map(league => league.id))
// ── 0.20.0 (2026-12-07): the front page's ears (ears.ts) ──────────────────────────────────────────────────────────
const showEars = computed(() => settings?.values.ears !== false)
/** The setting's place ("Montréal", "Portland, Maine"); empty: the city GEM Shell gave, after a click on the ear */
const placeSetting = computed(() => typeof settings?.values.weatherPlace === 'string' ? settings.values.weatherPlace.trim() : '')
const temperatureUnit = computed<TemperatureUnit>(() => {
  const chosen = settings?.values.weatherUnit
  return chosen === 'C' || chosen === 'F' ? chosen : readerRegion().country === 'US' ? 'F' : 'C'
})
const shownPlace = computed(() => earPlace(weather.value, placeSetting.value))
const leftEar = computed<Ear | null>(() => {
  if (!showEars.value) return null
  const place = shownPlace.value
  const report = weather.value?.report
  if (place && report?.place === place.name) return weatherEar(report, temperatureUnit.value)
  if (weatherBusy.value) return { kicker: 'The weather', line: 'Looking…' }
  if (weatherError.value) return { kicker: 'The weather', line: 'Not available', detail: 'Click to try again', title: weatherError.value }
  if (placeSetting.value) return { kicker: 'The weather', line: placeSetting.value, detail: 'Not found: change it', title: 'Open-Meteo found no place by that name.' }
  return sdk?.geolocate
    ? { kicker: 'Your weather', line: 'Find my city', detail: 'Asks GEM Shell, once', title: 'GEM Shell gives the Bugle your city (never this computer’s position), with your consent.' }
    : { kicker: 'Your weather', line: 'Choose a city', detail: 'In the Bugle’s settings' }
})
const rightEar = computed<Ear | null>(() => {
  if (!showEars.value || !leagues.value.length) return null
  const teams = teamsOf(settings?.values.myTeams)
  // 0.20.1 (Guillaume): no team yet: the ear asks for one, as the weather's asks for the city
  if (!teams.length && settings?.set) return { kicker: 'Your team', line: 'Pick a team', detail: 'Its game, here', title: 'Its game on now, tonight, or last night’s result, beside the nameplate.' }
  return sportsEar(scores.value, leagues.value, teams, now.value)
})
const animatePages = computed(() => settings?.values.pageAnimation !== false && !reducedMotion.value)
// 0.5.2: the pages: the front, the inside (the Bright Side), the sections two desks a page, the diversions, the
// colophon. Was one Sections page for every desk.
type PageKind = 'front' | 'inside' | 'sections' | 'desks' | 'sports' | 'scores' | 'diversions' | 'funnies' | 'trivia' | 'serial' | 'typeset' | 'ladder' | 'cryptogram' | 'chess' | 'colophon'
type PageDef = { key: string; kind: PageKind; label: string; groups?: SectionGroup[]; index?: number; columns?: FlowSheet<DeskBlock>['pages']; serialColumns?: FlowSheet<SerialBlock>['pages'] }
const sectionGroupsNow = computed(() => sectionGroups(stories.value, items.value, 12, ['sports']))
/** 0.14.0: the section desks for the page flow (DeskFlowPage, measured hidden: sectionSheet) */
const sectionDesks = computed<Desk[]>(() => sectionGroupsNow.value.map(group => ({
  id: group.section,
  label: group.section === 'brightside' ? 'More good news' : sectionLabel(group.section),
  stories: group.stories,
})))
const deskColumnsPerPage = computed(() => pageWide.value ? 2 : 1)
/** The flow's columns as pages: two columns a wide page; each page named by the desks on it */
function deskPages(sheet: FlowSheet<DeskBlock> | undefined, prefix: string, fallback: string): PageDef[] {
  if (!sheet) return []
  const filled = sheet.pages.filter(column => column.length)
  return columnsToPages(filled, deskColumnsPerPage.value).map((columns, index): PageDef => ({
    key: `${prefix}:${index}`, kind: 'desks', label: pageName(desksOn(columns), fallback), columns, index,
  }))
}
const sectionPageDefs = computed<PageDef[]>(() => {
  // 0.14.0 (Guillaume): on the flow (a busy desk runs on to another page); until it's measured, 0.5.2's pages
  const flowed = deskPages(sectionSheet.value, 'sections', 'Sections')
  if (flowed.length) return flowed
  return sectionPages(sectionGroupsNow.value).map((groups): PageDef => ({
    key: `sections:${groups.map(g => g.section).join('+')}`,
    kind: 'sections',
    label: groups.map(g => g.section === 'brightside' ? 'More good news' : sectionLabel(g.section)).join(' & '),
    groups,
  }))
})
/** 0.14.0: the clippings, newest first, on pages of their own (shown once one is kept) */
const clipDesks = computed<Desk[]>(() => clips.value.length ? [{ id: 'clippings', label: 'Clippings', clips: clips.value }] : [])
const clipPageDefs = computed<PageDef[]>(() => {
  if (!clips.value.length) return []
  const flowed = deskPages(clipSheet.value, 'clippings', 'Clippings')
  return flowed.length ? flowed : [{ key: 'clippings:0', kind: 'desks', label: 'Clippings', columns: [clips.value.map(clip => ({ block: { key: `c:${clip.clippedAt}`, kind: 'clip', clip } as DeskBlock }))], index: 0 }]
})
/**
 * 0.12.2 (Guillaume): sports takes two pages, its stories on the left and the scores on the right. Spread open they
 * face each other: the left page of a spread is an odd one (after the front page), so when sports would start on an
 * even page the last section page moves after it.
 */
const sportsPageDefs = computed<PageDef[]>(() => {
  // 0.13.0: as many Scores pages as the night needs (the hidden ScoresPage measures them: scoreSheet)
  const count = leagues.value.length ? Math.max(1, scoreSheet.value?.pages.length ?? 1) : 0
  return [
    ...(sportsStories.value.length ? [{ key: 'sports', kind: 'sports', label: 'Sports' } as PageDef] : []),
    ...Array.from({ length: count }, (_, index): PageDef => ({ key: `scores:${index}`, kind: 'scores', label: count > 1 ? `Scores ${index + 1} of ${count}` : 'Scores', index })),
  ]
})
/** 0.18.0: the serial's pages (two columns a wide page), or one page saying where it is while there are none */
const serialPageDefs = computed<PageDef[]>(() => {
  if (!showSerial.value) return []
  const sheet = serialSheet.value
  const filled = sheet && serial.value && serialIndex.value >= 0 ? sheet.pages.filter(column => column.length) : []
  if (!filled.length) return [{ key: 'serial:0', kind: 'serial', label: 'The serial', index: 0 }]
  const pages = columnsToPages(filled, deskColumnsPerPage.value)
  return pages.map((serialColumns, index): PageDef => ({
    key: `serial:${index}`, kind: 'serial', label: pages.length > 1 ? `The serial ${index + 1} of ${pages.length}` : 'The serial', serialColumns, index,
  }))
})
/** The pages as the edition and its layouts make them now (they change as sections, scores and clippings are laid out) */
const livePages = computed<PageDef[]>(() => {
  const sections = sectionPageDefs.value
  const sports = sportsPageDefs.value
  const startsLeft = (2 + sections.length) % 2 === 1
  const middle = sports[0]?.kind === 'sports' && sports.length > 1 && !startsLeft && sections.length
    ? [...sections.slice(0, -1), ...sports, sections[sections.length - 1]]
    : [...sections, ...sports]
  return [
  { key: 'front', kind: 'front', label: 'Front page' },
  { key: 'inside', kind: 'inside', label: 'The Bright Side' },
  ...middle,
  ...clipPageDefs.value,
  ...(showDiversions.value ? [{ key: 'diversions', kind: 'diversions', label: 'Diversions' } as PageDef, ...(showFunnies.value ? [{ key: 'funnies', kind: 'funnies', label: 'Funny pages' } as PageDef] : []), ...(showTrivia.value ? [{ key: 'trivia', kind: 'trivia', label: 'Trivia' } as PageDef] : []), ...serialPageDefs.value, { key: 'typeset', kind: 'typeset', label: 'Typeset' } as PageDef, { key: 'ladder', kind: 'ladder', label: 'Word ladder' } as PageDef, { key: 'cryptogram', kind: 'cryptogram', label: 'Cryptogram' } as PageDef, { key: 'chess', kind: 'chess', label: 'Chess' } as PageDef] : []),
  { key: 'colophon', kind: 'colophon', label: 'Colophon' },
  ]
})
/**
 * 0.15.1 (Guillaume): the pages shown. A new layout (a section page more, the scores on two pages…) never moves what
 * the reader is looking at: it's taken at once only when the pages on screen stay exactly as they are (same pages,
 * same sides, same content), else on the next page turn. The reader keeps their place by the page's key.
 */
const pages = shallowRef<PageDef[]>(livePages.value)
let pagesWaiting = false
const page = computed(() => Math.min(pageIndex.value, pages.value.length - 1))
const currentPage = computed<PageDef>(() => pages.value[page.value] ?? pages.value[0])
// The spread: view 0 is the paper closed (the desk, then the front page); view v shows pages 2v-1 and 2v (the last
// one alone on the left, the desk on its right, when the count is even).
const spreadView = computed(() => page.value === 0 ? 0 : Math.ceil(page.value / 2))
const spreadCount = computed(() => 1 + Math.ceil((pages.value.length - 1) / 2))
const leaves = computed<Array<PageDef | null>>(() => {
  if (layout.value !== 'spread') return [currentPage.value]
  const v = spreadView.value
  // 0.13.2 (Guillaume): a page alone (the front page, and a last page without its pair) is centred on the desk
  // 0.24.2 (Guillaume): while a page turns to or from it, at its side of the spread (the front page on the right, a
  // last page on the left), so the turn is a page of the open paper; centred again once it's done
  if (v === 0) return uncentred.value ? [null, pages.value[0]] : [null, pages.value[0], null]
  const right = pages.value[2 * v]
  return right ? [pages.value[2 * v - 1] ?? null, right]
    : uncentred.value ? [pages.value[2 * v - 1] ?? null, null] : [null, pages.value[2 * v - 1] ?? null, null]
})
/** 0.13.2: one page centred on the desk, between two strips of it */
const alone = computed(() => layout.value === 'spread' && leaves.value.length === 3)
const atStart = computed(() => layout.value === 'spread' ? spreadView.value === 0 : page.value === 0)
const atEnd = computed(() => layout.value === 'spread' ? spreadView.value >= spreadCount.value - 1 : page.value >= pages.value.length - 1)
const pageLabel = computed(() => {
  const total = pages.value.length
  const shown = leaves.value.filter((leaf): leaf is PageDef => !!leaf)
  const first = pages.value.indexOf(shown[0]) + 1
  const numbers = shown.length > 1 ? `${first}–${first + 1}` : `${first}`
  return `${shown.map(leaf => leaf.label).join(' · ')} · ${numbers} of ${total}`
})
const enabledSources = computed(() => sources.value.filter(source => source.enabled))
const dateLabel = computed(() => new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(now.value))

function needNetwork(): NonNullable<WidgetSdk['networkFetch']> {
  if (!sdk?.networkFetch) throw new Error('Network access is unavailable. Enable the Bugle’s Network capability in GEM Shell.')
  return sdk.networkFetch
}

async function persistSources(next: BugleSource[]): Promise<BugleSource[]> {
  await saveSources(next, sdk?.configWrite, offered.value)
  sources.value = next
  return [...next]
}

async function discover(address: string): Promise<SourceCandidate[]> {
  return discoverSources(needNetwork(), address)
}

async function addSource(candidate: SourceCandidate, section: SourceSection, display: SourceDisplay): Promise<BugleSource[]> {
  const url = candidate.feed.feedUrl
  if (sources.value.some(source => source.feedUrl === url)) throw new Error('That feed is already in the press room.')
  const source: BugleSource = {
    id: sourceId(url),
    feedUrl: url,
    ...(candidate.feed.siteUrl ? { siteUrl: candidate.feed.siteUrl } : {}),
    title: candidate.feed.title,
    ...(candidate.feed.description ? { description: candidate.feed.description } : {}),
    ...(candidate.feed.language ? { language: candidate.feed.language } : {}),
    section,
    display,
    enabled: true,
    addedAt: Date.now(),
    lastFetchedAt: Date.now(),
    lastCheckedAt: Date.now(),
    lastItemCount: candidate.feed.items.length,
  }
  const next = await persistSources([...sources.value, source])
  items.value = dedupeAndSort([...items.value, ...normalizeFeedItems(source, candidate.feed.items)], EDITION_LIMIT)
  return next
}

async function addStarterSource(id: string): Promise<BugleSource[]> {
  const starter = starterSource(id)
  if (!starter) throw new Error('That starter source is no longer available.')
  if (sources.value.some(source => source.feedUrl === starter.feedUrl)) throw new Error('That feed is already in the press room.')
  const feed = await fetchFeed(needNetwork(), starter.feedUrl)
  return addSource({ feed: { ...feed, title: starter.title, siteUrl: starter.siteUrl } }, starter.section, starter.display)
}

async function updateSource(id: string, patch: { title: string; section: SourceSection; display: SourceDisplay }): Promise<BugleSource[]> {
  const title = patch.title.trim().slice(0, 180)
  if (!title) throw new Error('Give the publication a name.')
  return persistSources(sources.value.map(source => source.id === id
    ? { ...source, title, customTitle: true, section: patch.section, display: patch.display }
    : source))
}

async function toggleSource(id: string): Promise<BugleSource[]> {
  const next = await persistSources(sources.value.map(source => source.id === id ? { ...source, enabled: !source.enabled } : source))
  void refresh()
  return next
}

async function removeSource(id: string): Promise<BugleSource[]> {
  if (sources.value.find(source => source.id === id)?.desk) throw new Error('A built-in desk can be paused, not removed.')
  const next = await persistSources(sources.value.filter(source => source.id !== id))
  items.value = items.value.filter(item => item.sourceId !== id)
  return next
}

// 0.5.0: every enabled source at once (edition.ts: 4 at a time, each with a time limit), then the stories ranked,
// the day's Bright Side picked (kept for the day) and the edition kept (edition-v1) for the next open.
async function refresh(): Promise<BugleSource[]> {
  const token = ++refreshGeneration
  if (!enabledSources.value.length) {
    items.value = []
    errors.value = []
    loading.value = false
    return [...sources.value]
  }
  loading.value = true
  errors.value = []
  try {
    const at = Date.now()
    now.value = at
    const result = await fetchEdition(enabledSources.value, needNetwork(), { dateKey: localDateKey(at), region: readerRegion(), now: at }, () => token !== refreshGeneration, deskMemory)
    if (token !== refreshGeneration) return [...sources.value]
    const checkedAt = Date.now()
    const byId = new Map(result.outcomes.map(outcome => [outcome.source.id, outcome]))
    const nextSources = sources.value.map(source => {
      const outcome = byId.get(source.id)
      if (!outcome) return source
      // 0.5.4: resting on purpose (GDELT): checked, its note shown in Sources, its last stories kept
      if (outcome.kept) return { ...source, lastCheckedAt: checkedAt, lastError: outcome.note }
      return outcome.error
        ? { ...source, lastCheckedAt: checkedAt, lastError: outcome.error }
        : { ...outcome.source, lastFetchedAt: checkedAt, lastCheckedAt: checkedAt, lastItemCount: outcome.count ?? 0, lastError: undefined }
    })
    errors.value = result.outcomes.filter(o => o.error).map(o => `${o.source.title}: ${o.error}`)
    // A failed source keeps its stories from the last edition (an outage doesn't empty its section)
    const failed = new Set(result.outcomes.filter(o => o.error || o.kept).map(o => o.source.id))
    const kept = items.value.filter(item => failed.has(item.sourceId))
    const before = items.value
    items.value = dedupeAndSort([...result.items, ...kept], EDITION_LIMIT)
    inkNew(before, items.value)
    const dateKey = localDateKey(at)
    if (result.wiki) wiki.value = result.wiki
    else if (wiki.value && wiki.value.dateKey !== dateKey && !enabledSources.value.some(s => s.desk === 'wikipedia')) wiki.value = undefined
    printedAt.value = at
    bright.value = pickBrightSide(items.value, stories.value, dateKey, at, bright.value) ?? (bright.value?.dateKey === dateKey ? bright.value : undefined)
    sources.value = nextSources
    try { await saveSources(nextSources, sdk?.configWrite, offered.value) } catch (cause) { console.warn('[gem-bugle] source metadata not saved', cause) }
    try {
      await saveEdition({ version: 1, dateKey, printedAt: at, items: items.value, ...(wiki.value ? { wiki: wiki.value } : {}), ...(bright.value ? { bright: bright.value } : {}), desks: deskMemory }, sdk?.configWrite)
    } catch (cause) { console.warn('[gem-bugle] the edition was not kept', cause) }
  } catch (cause) {
    if (token === refreshGeneration) errors.value = [cause instanceof Error ? cause.message : 'The edition could not be refreshed.']
  } finally {
    if (token === refreshGeneration) loading.value = false
  }
  return [...sources.value]
}

async function loadChess(force = false): Promise<void> {
  if (!showDailyChess.value) return
  if (!force && chessPuzzle.value) return
  chessLoading.value = true
  chessError.value = ''
  try {
    const puzzle = await loadDailyFeature(LICHESS_DAILY, needNetwork(), dateKey.value)
    chessCache.value = { date: dateKey.value, puzzle }
  } catch (cause) {
    chessError.value = cause instanceof Error ? cause.message : 'The daily chess puzzle could not be fetched.'
  } finally {
    chessLoading.value = false
  }
}

/**
 * 0.12.0: the scores, every chosen league at once (a league that fails keeps its last games). Asked with the edition
 * when they're old (15 minutes), and while the sports page is open every 2 minutes during a game.
 */
async function refreshScores(force = false): Promise<void> {
  if (scoresLoading.value || !leagues.value.length) return
  if (!force && !scoresDue(scores.value, Date.now())) return
  scoresLoading.value = true
  try {
    const day = await fetchScores(needNetwork(), leagues.value, Date.now(), scores.value)
    scores.value = day
    try { await saveScores(day, sdk?.configWrite) } catch (cause) { console.warn('[gem-bugle] the scores were not kept', cause) }
  } catch (cause) {
    console.warn('[gem-bugle] scores', cause)
  } finally {
    scoresLoading.value = false
  }
}

/**
 * 0.20.0: the weather ear's report. The setting's place found once per text (Open-Meteo's search), else the city GEM
 * Shell gave; asked again when it's 30 minutes old (with the edition), or at once (<force>).
 */
async function refreshWeather(force = false): Promise<void> {
  if (weatherBusy.value || !showEars.value || !sdk?.networkFetch) return
  const fetchText = sdk.networkFetch
  const save = async (doc: WeatherDoc) => {
    weather.value = doc
    try { await sdk?.configWrite?.(WEATHER_DOCUMENT, doc) } catch (cause) { console.warn('[gem-bugle] the weather was not kept', cause) }
  }
  weatherBusy.value = true
  weatherError.value = ''
  try {
    let doc: WeatherDoc = weather.value ?? { version: 1 }
    const text = placeSetting.value
    if (text && doc.query !== text) {
      doc = { ...doc, query: text, found: await findPlace(fetchText, text, readerRegion().locale), report: undefined }
      await save(doc)
    }
    const place = earPlace(doc, text)
    if (!place || (!force && !weatherDue(doc, place))) return
    const report = await fetchEarWeather(fetchText, place)
    await save({ ...doc, report: { ...report, place: place.name } })
  } catch (cause) {
    weatherError.value = cause instanceof Error ? cause.message : String(cause)
    console.warn('[gem-bugle] weather', cause)
  } finally {
    weatherBusy.value = false
  }
}

/** 0.20.0: GEM Shell's answer to "your city" (sdk.geolocate: after this click, with the reader's consent) */
async function findMyCity(): Promise<void> {
  if (!sdk?.geolocate) { void settings?.open?.('weatherPlace'); return }
  weatherBusy.value = true
  weatherError.value = ''
  try {
    const city = await sdk.geolocate()
    const located = { name: city.name, region: city.region, country: city.country, latitude: city.latitude, longitude: city.longitude }
    if (!validPlace(located)) throw new Error('GEM Shell gave no city.')
    weather.value = { ...(weather.value ?? { version: 1 }), located }
    try { await sdk.configWrite?.(WEATHER_DOCUMENT, weather.value) } catch (cause) { console.warn('[gem-bugle] the city was not kept', cause) }
    weatherBusy.value = false
    await refreshWeather(true)
  } catch (cause: any) {
    weatherBusy.value = false
    // Turned down, or the system's location off (GEM Shell offers its settings itself): the setting instead
    weatherError.value = cause?.code === 'declined' ? 'Not allowed: choose a city in the Bugle’s settings.'
      : cause?.code === 'os-off' ? 'The system’s location is off: choose a city in the Bugle’s settings.'
      : cause instanceof Error ? cause.message : String(cause)
  }
}

/**
 * 0.20.1 (Guillaume: "a way inside the widget to set the team"): the team picker (TeamPicker.vue), beside <anchor>;
 * each pick saved at once in the "Your teams" setting
 */
let teamPicker: { close(): void } | null = null
function openTeams(anchor: HTMLElement): void {
  if (!ui?.openPopover || !settings?.set) { openSettings('myTeams'); return }
  teamPicker?.close()
  teamPicker = ui.openPopover({
    anchor,
    component: markRaw(TeamPicker),
    placement: 'center',
    title: 'Your teams',
    maxWidth: 660,
    maxHeight: 640,
    props: {
      chosen: teamEntries(settings.values.myTeams),
      leagues: [...leagues.value],
      save: (teams: string[]) => settings.set!('myTeams', teams.join(', ')),
    },
    onClose: () => { teamPicker = null },
  })
}

/** 0.20.0: an ear clicked. The weather: your city (none yet), again (it failed), else its setting; the sports: the scores */
function onEar(side: 'left' | 'right', anchor?: HTMLElement): void {
  if (side === 'right') {
    // 0.20.1: no team yet: the picker
    if (anchor && !teamsOf(settings?.values.myTeams).length && settings?.set) { openTeams(anchor); return }
    const index = pages.value.findIndex(p => p.kind === 'scores')
    if (index >= 0) setPage(index)
    return
  }
  if (weatherError.value && shownPlace.value) { void refreshWeather(true); return }
  if (!placeSetting.value && !weather.value?.located) { void findMyCity(); return }
  void settings?.open?.('weatherPlace')
}

/**
 * 0.16.0: the funny pages, asked once a day (a failure keeps the strips kept, and waits 15 minutes before asking again
 * unless asked for: Refresh, Try again). Fetched in the background, so the edition never waits for them.
 */
async function refreshFunnies(force = false): Promise<void> {
  if (funniesLoading.value || !showFunnies.value || !sdk?.networkFetch) return
  const nowMs = Date.now()
  if (!force && (!funniesDue(funnies.value, localDateKey(nowMs)) || nowMs - funniesTriedAt < 900_000)) return
  funniesTriedAt = nowMs
  funniesLoading.value = true
  try {
    const day = await fetchFunnies(needNetwork(), localDateKey(nowMs), nowMs, funnies.value)
    funnies.value = day
    if (!day.error) {
      try { await saveFunnies(day, sdk?.configWrite) } catch (cause) { console.warn('[gem-bugle] the funny pages were not kept', cause) }
    }
  } finally {
    funniesLoading.value = false
  }
}
const funniesShown = computed(() => leaves.value.some(leaf => leaf?.kind === 'funnies'))
watch([funniesShown, dateKey, showFunnies], () => void refreshFunnies())

/** 0.17.0: the day's trivia, asked once a day (as the funny pages: a failure waits 15 minutes unless asked for). */
async function refreshTrivia(force = false): Promise<void> {
  if (triviaLoading.value || !showTrivia.value || !sdk?.networkFetch) return
  const nowMs = Date.now()
  if (!triviaDue(trivia.value, localDateKey(nowMs))) return
  if (!force && nowMs - triviaTriedAt < 900_000) return
  triviaTriedAt = nowMs
  triviaLoading.value = true
  try {
    const day = await fetchTrivia(needNetwork(), localDateKey(nowMs), nowMs, trivia.value)
    trivia.value = day
    if (!day.error) {
      try { await saveTrivia(day, sdk?.configWrite) } catch (cause) { console.warn('[gem-bugle] the trivia was not kept', cause) }
    }
  } finally {
    triviaLoading.value = false
  }
}
function answerTriviaQuestion(index: number, choice: number): void {
  if (!trivia.value) return
  const day = answerTrivia(trivia.value, index, choice)
  if (day === trivia.value) return
  trivia.value = day
  void saveTrivia(day, sdk?.configWrite).catch(cause => console.warn('[gem-bugle] the trivia answer was not kept', cause))
}
const triviaShown = computed(() => leaves.value.some(leaf => leaf?.kind === 'trivia'))
watch([triviaShown, dateKey, showTrivia], () => void refreshTrivia())

/**
 * 0.18.0: the serial: the book kept while it runs; the day after its last instalment (or the first time), the next
 * book on the list, fetched once from PGLAF's mirror (never gutenberg.org itself: its terms), its HTML edition (with
 * its illustrations) else its plain text. A failure waits 15 minutes unless asked for.
 */
async function refreshSerial(force = false): Promise<void> {
  if (serialLoading.value || !showSerial.value || !sdk?.networkFetch) return
  const nowMs = Date.now()
  const today = localDateKey(nowMs)
  if (serial.value && todaysInstalment(serial.value, today) >= 0) return
  if (!force && nowMs - serialTriedAt < 900_000) return
  serialTriedAt = nowMs
  serialLoading.value = true
  serialError.value = ''
  try {
    const doc = await fetchSerialBook(nextBook(serial.value), today)
    serial.value = doc
    serialBack.value = 0
    serialSheet.value = undefined
    try { await saveSerial(doc, sdk?.configWrite) } catch (cause) { console.warn('[gem-bugle] the serial was not kept', cause) }
  } catch (cause) {
    serialError.value = cause instanceof Error ? cause.message : 'The serial could not be fetched.'
  } finally {
    serialLoading.value = false
  }
}
async function fetchSerialBook(book: number, today: string): Promise<SerialDoc> {
  const { id, title } = SERIAL_BOOKS[book]
  const fetchText = needNetwork()
  try {
    const response = await fetchText(htmlUrl(id))
    const html = await response.text()
    // An inert document: nothing in it runs or loads
    return makeSerial(book, piecesFromHtml(new DOMParser().parseFromString(html, 'text/html'), htmlUrl(id)), today, 'html')
  } catch (cause) {
    console.info(`[gem-bugle] ${title}: its HTML edition couldn't be used; its plain text instead`, cause)
  }
  let last: unknown
  for (const url of textUrls(id)) {
    try { return makeSerial(book, piecesFromText(await (await fetchText(url)).text()), today, 'text') } catch (cause) { last = cause }
  }
  throw last instanceof Error ? new Error(`${title} couldn’t be fetched: ${last.message}`) : new Error(`${title} couldn’t be fetched.`)
}
function showInstalment(index: number): void {
  const today = serialToday.value
  if (today < 0) return
  const back = Math.max(0, Math.min(today, today - index))
  if (back === serialBack.value) return
  serialAsked = true
  serialBack.value = back
}
function takeSerialSheet(sheet: FlowSheet<SerialBlock>): void {
  const before = serialSheet.value
  const same = !!before && before.dropped === sheet.dropped && before.pages.length === sheet.pages.length
    && before.pages.every((page, i) => page.length === sheet.pages[i].length && page.every((slot, j) => slot.block === sheet.pages[i][j].block))
  if (!same) serialSheet.value = sheet
}
const serialShown = computed(() => leaves.value.some(leaf => leaf?.kind === 'serial'))
watch([serialShown, dateKey, showSerial], () => void refreshSerial())
watch(dateKey, () => { serialBack.value = 0 })

/** 0.18.0 (Guillaume): a picture clicked opens large, in GEM Shell's centred popover over a dimmed page */
const viewPicture: ViewPicture = (anchor, shown, alt, caption) => {
  if (!shown.url || !ui?.openPopover) return
  ui.openPopover({
    anchor,
    component: markRaw(PictureViewer),
    props: { url: shown.url, src: shown.src, alt, caption, picture },
    placement: 'center',
    title: (alt || 'Picture').slice(0, 80),
    skin: { frame: 'viewer', title: 'viewer-title' },   // 0.25.5: the paper's look, not the theme's (GEM Shell 2026-12-07)
    maxWidth: Math.round(window.innerWidth * 0.94),
    maxHeight: Math.round(window.innerHeight * 0.94),
  })
}
provide(VIEW_PICTURE, viewPicture)

// 0.13.0: a page's size (they're all the same size in a layout), for the hidden page that lays out the scores
// 0.13.1: read from the paper stage, which stays (a page is rebuilt when the page count changes, and a page on its way
// out measured 0 × 0: the hidden page went and came back, sending its sheet again). A 0 size is never taken.
const stageEl = ref<HTMLElement | null>(null)
const pageBox = ref({ width: 0, height: 0 })
function readPageBox(): void {
  // A page first (a desk strip beside a page alone is narrower); a desk cell when no page is shown
  const cell = stageEl.value?.querySelector<HTMLElement>(':scope > .bugle-page') ?? (alone.value ? null : stageEl.value?.querySelector<HTMLElement>(':scope > .bugle-desk'))
  const width = Math.round(cell?.offsetWidth ?? 0), height = Math.round(cell?.offsetHeight ?? 0)
  if (width > 0 && height > 0 && (width !== pageBox.value.width || height !== pageBox.value.height)) pageBox.value = { width, height }
}
observeSize(stageEl, () => readPageBox())
watch([layout, alone], () => void nextTick(readPageBox))
/** 0.14.0: a desk sheet, taken only when it differs (same rule as the scores') */
function sameDeskSheet(a: FlowSheet<DeskBlock> | undefined, b: FlowSheet<DeskBlock>): boolean {
  return !!a && a.dropped === b.dropped && a.pages.length === b.pages.length
    && a.pages.every((page, i) => page.length === b.pages[i].length && page.every((slot, j) => slot.block === b.pages[i][j].block && !!slot.continued === !!b.pages[i][j].continued))
}
function takeSectionSheet(sheet: FlowSheet<DeskBlock>): void { if (!sameDeskSheet(sectionSheet.value, sheet)) sectionSheet.value = sheet }
function takeClipSheet(sheet: FlowSheet<DeskBlock>): void { if (!sameDeskSheet(clipSheet.value, sheet)) clipSheet.value = sheet }

/** 0.14.0: Clip in the reader keeps a story (clippings-v1, at most 200); Unclip on the Clippings pages lets it go */
async function toggleClip(item: BugleItem): Promise<void> {
  clips.value = toggleClipping(clips.value, item, Date.now())
  if (!clips.value.length) clipSheet.value = undefined
  try { await sdk?.configWrite?.(CLIPPINGS_DOCUMENT, { version: 1, clips: clips.value }) } catch (cause) { console.warn('[gem-bugle] the clippings were not kept', cause) }
}

/** 0.13.1: a sheet is taken only when it differs from the one in hand (the same pages again change nothing). */
function takeSheet(sheet: ScoreSheet & { perRow: number }): void {
  const before = scoreSheet.value
  if (before && before.perRow === sheet.perRow && before.dropped === sheet.dropped && before.pages.length === sheet.pages.length
    && before.pages.every((page, i) => page.length === sheet.pages[i].length && page.every((slot, j) => slot.block === sheet.pages[i][j].block && !!slot.continued === !!sheet.pages[i][j].continued))) return
  scoreSheet.value = sheet
}
// When the pages change (a night's scores take one page more or less), the reader stays on the page they were reading
/** Where page <key> is in <list>; a page of a run that got shorter: the run's last page (scores:, sections:…) */
function indexOfKey(list: readonly PageDef[], key: string | undefined, fallback: number): number {
  if (!key) return Math.min(fallback, list.length - 1)
  let index = list.findIndex(p => p.key === key)
  const prefix = key.includes(':') ? key.slice(0, key.indexOf(':') + 1) : ''
  if (index < 0 && prefix) index = list.map(p => p.key.startsWith(prefix)).lastIndexOf(true)
  return index >= 0 ? index : Math.min(fallback, list.length - 1)
}
/** A page as it looks: its key and what it holds (the flow's blocks, a section page's stories) */
function pageLook(p: PageDef | null | undefined): string {
  if (!p) return '-'
  if (p.columns) return `${p.key}|${p.columns.map(c => c.map(s => s.block.key + (s.continued ? '+' : '')).join(',')).join('/')}`
  if (p.serialColumns) return `${p.key}|${p.serialColumns.map(c => c.map(s => s.block.key).join(',')).join('/')}`
  if (p.groups) return `${p.key}|${p.groups.map(g => `${g.section}:${g.stories.map(st => st.id).join(',')}`).join(';')}`
  return p.key
}
/** What's on screen at page <index> of <list> (the spread's two sides, or the one page) */
function onScreen(list: readonly PageDef[], index: number): string {
  if (layout.value !== 'spread') return pageLook(list[index])
  const v = index === 0 ? 0 : Math.ceil(index / 2)
  if (v === 0) return `|${pageLook(list[0])}|`
  const right = list[2 * v]
  return right ? `${pageLook(list[2 * v - 1])}|${pageLook(right)}` : `|${pageLook(list[2 * v - 1])}|`
}
function takePages(next: PageDef[]): void {
  const index = indexOfKey(next, pages.value[page.value]?.key, page.value)
  pagesWaiting = false
  pages.value = next
  if (index !== pageIndex.value) pageIndex.value = index
}
watch(livePages, next => {
  const index = indexOfKey(next, pages.value[page.value]?.key, page.value)
  if (serialAsked && next.some(p => p.kind === 'serial' && p.serialColumns)) {
    // 0.18.0: the reader chose another instalment: shown at once, from its first page
    serialAsked = false
    takePages(next)
    const first = next.findIndex(p => p.kind === 'serial')
    if (first >= 0) setPage(first)
    return
  }
  if (onScreen(next, index) === onScreen(pages.value, page.value)) takePages(next)
  else pagesWaiting = true
})
/** On a page turn (and a new layout): the pages waiting are taken */
function takeWaitingPages(): void {
  if (pagesWaiting) takePages(livePages.value)
}
watch(layout, takeWaitingPages)

const sportsShown = computed(() => leaves.value.some(leaf => leaf?.kind === 'scores'))
/** 0.23.0: the chess page is open (the Lichess games asked every 3 minutes) */
const chessShown = computed(() => leaves.value.some(leaf => leaf?.kind === 'chess'))
/** 0.23.1: which board the chess page shows (the reader's last choice, kept) */
const chessBoard = lifecycle?.persistRef<'bugle' | 'lichess'>('bugle.chess.board.v1', 'bugle') ?? ref<'bugle' | 'lichess'>('bugle')
/** 0.23.1: Lichess only where GEM Shell can sign in */
const lichessOffered = computed(() => !!sdk?.signIn)
/** 0.23.1: the Lichess games waiting on the reader's move (on the switch) */
const lichessWaiting = computed(() => lichess.value?.games.filter(g => g.myTurn).length ?? 0)
/** 0.23.0: the front page's line, when it's the reader's move in a Lichess game */
const lichessNotice = computed(() => yourMoveLine(lichess.value))

/** The Bugle's network, as lichess.ts asks it (its token named, never seen) */
const lichessFetch = (url: string, options?: { method?: string; headers?: Record<string, unknown> }) => sdk!.networkFetch!(url, options as any)

/**
 * 0.23.0 (2026-12-07; the features design's E2): the reader's correspondence games on Lichess, when signed in
 * (GEM Shell's sign-in: entry.ts signIns.lichess). Asked with the edition (30 minutes), every 3 minutes while the chess
 * page is open, after a move, and at once (<force>). Kept in config lichess-v1 for the front page's line.
 */
async function refreshLichess(force = false): Promise<void> {
  if (lichessBusy.value || !sdk?.signIn || !sdk.networkFetch) return
  if (!force && !lichessDue(lichess.value, chessShown.value)) return
  lichessBusy.value = true
  try {
    const status = await sdk.secrets?.().status(LICHESS)
    if (!status?.set) {
      // Not signed in (or signed out): nothing kept
      if (lichess.value) { lichess.value = undefined; try { await sdk.configWrite?.(LICHESS_DOCUMENT, null) } catch { /* none kept */ } }
      lichessError.value = ''
      return
    }
    const doc = await fetchGames(lichessFetch)
    lichess.value = doc
    lichessError.value = ''
    try { await sdk.configWrite?.(LICHESS_DOCUMENT, doc) } catch (cause) { console.warn('[gem-bugle] Lichess games not kept', cause) }
  } catch (cause) {
    lichessError.value = cause instanceof Error ? cause.message : String(cause)
    if (cause instanceof LichessSignedOut) lichess.value = undefined
  } finally {
    lichessBusy.value = false
  }
}

/** 0.23.0: the front page's line: the chess page (or the first game on lichess.org when the diversions are off) */
function openLichessNotice(): void {
  const index = pages.value.findIndex(p => p.kind === 'chess')
  if (index >= 0) { chessBoard.value = 'lichess'; setPage(index); return }
  const first = lichess.value?.games.find(g => g.myTurn)
  if (first) openUrl(first.url, 'Lichess')
}
watch(sportsShown, shown => { if (shown) void refreshScores() })

async function refreshAll(): Promise<void> {
  await Promise.all([refresh(), refreshScores(true), refreshFunnies(true), refreshTrivia(true), refreshSerial(true), refreshWeather(true)])
  if (showDailyChess.value) await loadChess(true)
}

function uniqueSourceId(url: string, occupied: Set<string>): string {
  const base = sourceId(url)
  let id = base
  let suffix = 2
  while (occupied.has(id)) id = `${base}-${suffix++}`
  occupied.add(id)
  return id
}

async function importOpml(): Promise<{ sources: BugleSource[]; added: number; skipped: number } | null> {
  if (!ui?.openFiles || !sdk?.fsReadText) throw new Error('OPML import needs the Bugle’s Read capability in GEM Shell.')
  const [path] = await ui.openFiles({
    title: 'Import Bugle subscriptions',
    acceptLabel: 'Import',
    access: 'read',
    filters: [{ label: 'OPML subscription lists', extensions: ['opml', 'xml'] }],
  }) ?? []
  if (!path) return null
  const { text } = await sdk.fsReadText(path, { maxBytes: 2 * 1024 * 1024 })
  const subscriptions = parseOpml(text)
  const existing = new Set(sources.value.map(source => source.feedUrl))
  const occupiedIds = new Set(sources.value.map(source => source.id))
  const imported: BugleSource[] = []
  let skipped = 0
  for (const subscription of subscriptions) {
    if (existing.has(subscription.feedUrl)) {
      skipped++
      continue
    }
    existing.add(subscription.feedUrl)
    imported.push({
      id: uniqueSourceId(subscription.feedUrl, occupiedIds),
      feedUrl: subscription.feedUrl,
      ...(subscription.siteUrl ? { siteUrl: subscription.siteUrl } : {}),
      title: subscription.title,
      customTitle: true,
      section: subscription.section,
      display: 'summary',
      enabled: true,
      addedAt: Date.now(),
    })
  }
  const next = imported.length ? await persistSources([...sources.value, ...imported]) : [...sources.value]
  if (imported.length) void refresh()
  return { sources: next, added: imported.length, skipped }
}

async function exportOpml(): Promise<boolean> {
  if (!ui?.saveFile || !sdk?.fsWriteText) throw new Error('OPML export needs the Bugle’s Write capability in GEM Shell.')
  const path = await ui.saveFile({
    title: 'Export Bugle subscriptions',
    suggestedName: 'gem-bugle-subscriptions.opml',
    filters: [{ label: 'OPML subscription list', extensions: ['opml'] }],
  })
  if (!path) return false
  // 0.5.0: the built-in desks aren't feeds: not exported
  await sdk.fsWriteText(path, createOpml(sources.value.filter(source => !source.desk)), { overwrite: true })
  return true
}

function openSources(anchor: HTMLElement): void {
  if (!ui?.openPopover) return
  sourceManager?.close()
  sourceManager = ui.openPopover({
    anchor,
    component: markRaw(SourceManager),
    placement: 'center',
    title: 'Sources',
    maxWidth: 720,
    maxHeight: 720,
    props: {
      sources: [...sources.value],
      addStarter: addStarterSource,
      discover,
      add: addSource,
      update: updateSource,
      toggle: toggleSource,
      remove: removeSource,
      refresh,
      importOpml,
      exportOpml,
    },
    onClose: () => { sourceManager = null },
  })
}

const READ_DOCUMENT = 'read-v1'

function markRead(item: BugleItem): void {
  const key = storyKey(item)
  if (readKeys.value.has(key)) return
  const next = new Set(readKeys.value)
  next.add(key)
  readKeys.value = next
  void sdk?.configWrite?.(READ_DOCUMENT, { version: 1, keys: [...next].slice(-600) })?.catch?.(() => {})
}

/**
 * 0.6.0: a story opens in the Bugle (over the paper) where it can: not in the compact edition, nor without GEM Shell's
 * web surfaces. A site the Bugle doesn't declare is asked for now, right after the click (GEM Shell's question); refused,
 * the story opens in the browser.
 */
function openItem(item: BugleItem): void {
  markRead(item)
  read(item)
}

function read(item: BugleItem): void {
  const domain = siteDomain(item.url, siteOf)
  if (!web || layout.value === 'compact' || !domain) { void openPublication(sdk, item.url, item.title); return }
  if (declared(domain)) { reading.value = item; return }
  void web.addDomain(domain).then(result => {
    if (result.ok) reading.value = item
    else void openPublication(sdk, item.url, item.title)
  })
}

function openUrl(url: string, title: string): void {
  read({ id: url, title, url, categories: [], sourceId: 'link', sourceTitle: siteDomain(url, siteOf) ?? 'Wikipedia', outlet: siteDomain(url, siteOf)?.replace(/^wikipedia\.org$/, 'Wikipedia'), section: 'latest', display: 'headlines' })
}

function openChessPuzzle(): void {
  const puzzle = chessPuzzle.value
  if (puzzle) void openPublication(sdk, puzzle.sourceUrl, 'Daily chess puzzle on Lichess')
}

/** One step: a page, or in the spread a pair of pages. */
function turnPage(direction: 1 | -1): void {
  if (layout.value !== 'spread') return setPage(page.value + direction)
  const view = Math.max(0, Math.min(spreadCount.value - 1, spreadView.value + direction))
  setPage(view === 0 ? 0 : 2 * view - 1)
}

function onKey(event: KeyboardEvent): void {
  if (reading.value) {
    if (event.key === 'Escape') { event.preventDefault(); reading.value = null }
    return
  }
  if (layout.value === 'compact' || event.altKey || event.ctrlKey || event.metaKey) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"], .sudoku-card, .chess-card, .typeset-card, .ladder-card, .cryptogram-card')) return
  if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); turnPage(1) }
  else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); turnPage(-1) }
}

function setPage(next: number): void {
  const target = Math.max(0, Math.min(pages.value.length - 1, next))
  if (target === page.value) return
  // 0.15.1: the page turned to, by its key: the layout waiting is taken as the page turns, and the page found in it
  const targetKey = pages.value[target]?.key
  const commit = () => {
    takeWaitingPages()
    const index = indexOfKey(pages.value, targetKey, target)
    pageIndex.value = index
    void sdk?.setView?.({ page: index })
  }
  curling?.stop()
  const run = ++turnRun
  if (!animatePages.value || !stageEl.value || !turnLayer.value) {
    uncentred.value = false
    commit()
    return
  }
  // 0.24.1 (Guillaume): the page turned peels from its corner over the new ones (page-curl.ts). 0.24.2: a page alone
  // (the front page, a last page) slides to its side of the spread first, and the one turned to back to the centre after
  const forward = target > page.value
  void (async () => {
    if (alone.value) await slidePage(() => { uncentred.value = true })
    // 0.24.3 (Guillaume): a page alone turned to lands at its side (the front page on the right), centred after
    uncentred.value = true
    if (run !== turnRun || !stageEl.value || !turnLayer.value) return
    curling = turnPageCurl(stageEl.value, turnLayer.value, forward, async () => { commit(); await nextTick() }, () => {
      curling = null
      if (run !== turnRun || !uncentred.value) return
      void slidePage(() => { uncentred.value = false })
    })
  })()
}

/** 0.24.2: <change> moves the page alone (to its side, or back to the centre): it slides there */
async function slidePage(change: () => void): Promise<void> {
  const sheet = () => stageEl.value?.querySelector<HTMLElement>(':scope > .bugle-page') ?? null
  const before = sheet()?.getBoundingClientRect()
  change()
  await nextTick()
  const el = sheet(), after = el?.getBoundingClientRect()
  if (!el || !before || !after || Math.abs(before.left - after.left) < 1) return
  try {
    await el.animate([{ transform: `translateX(${before.left - after.left}px)` }, { transform: 'none' }], { duration: 240, easing: 'ease-in-out' }).finished
  } catch { /* cancelled: it's where it goes */ }
}

function restartRefreshTimer(): void {
  stopRefreshTimer?.()
  const minutes = Math.max(10, Number(settings?.values.refreshMinutes) || 30)
  const tick = () => { void refresh(); void refreshScores(); void refreshWeather(); void refreshLichess() }
  if (lifecycle) stopRefreshTimer = lifecycle.keepInterval(tick, minutes * 60_000)
  else {
    const timer = setInterval(tick, minutes * 60_000)
    stopRefreshTimer = () => clearInterval(timer)
  }
}

onMounted(async () => {
  reducedMotion.value = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true
  // 0.5.0: plug and play: a new Bugle gets the default desks and feeds (each offered once), and the kept edition shows
  // at once while the new one is fetched
  const saved = await loadSourceDocument(sdk?.configRead)
  const migrated = migrateDefaults(saved?.sources ?? [])
  const seeded = withDefaults(migrated.sources, saved?.defaults ?? [])
  sources.value = seeded.sources
  offered.value = seeded.offered
  if (!saved || seeded.added || migrated.changed) {
    try { await saveSources(seeded.sources, sdk?.configWrite, seeded.offered) } catch (cause) { console.warn('[gem-bugle] the default sources were not saved', cause) }
  }
  try {
    const readDoc = await sdk?.configRead?.<{ keys?: unknown }>(READ_DOCUMENT)
    if (readDoc && Array.isArray(readDoc.keys)) readKeys.value = new Set(readDoc.keys.filter((k): k is string => typeof k === 'string'))
  } catch { /* none yet */ }
  try { clips.value = readClippings(await sdk?.configRead?.(CLIPPINGS_DOCUMENT)) } catch { /* none yet */ }
  const kept = await loadEdition(sdk?.configRead)
  if (kept) {
    previousKeys.value = new Set(kept.items.map(storyKey))
    items.value = kept.items
    printedAt.value = kept.printedAt
    if (kept.wiki) wiki.value = kept.wiki
    if (kept.bright) bright.value = kept.bright
    if (kept.desks && typeof kept.desks === 'object') deskMemory = kept.desks
  }
  scores.value = await loadScores(sdk?.configRead)
  weather.value = await loadWeather(sdk?.configRead)
  try { lichess.value = readDoc(await sdk?.configRead?.(LICHESS_DOCUMENT)) } catch { /* none kept */ }
  funnies.value = await loadFunnies(sdk?.configRead)
  trivia.value = await loadTrivia(sdk?.configRead)
  serial.value = await loadSerial(sdk?.configRead)
  // The leagues come from settings (asked for, not waited on long: the edition shouldn't wait for them)
  await Promise.race([settings?.ready, new Promise(resolve => setTimeout(resolve, 1500))])
  await Promise.all([refresh(), refreshScores()])
  void refreshWeather()
  void refreshLichess()
  void refreshFunnies()
  void refreshTrivia()
  void refreshSerial()
  if (showDailyChess.value) await loadChess()
  restartRefreshTimer()
  if (lifecycle) {
    cleanups.push(
      lifecycle.keepInterval(() => {
        now.value = Date.now()
        // 0.12.0: live scores while the sports page is open
        if (sportsShown.value) void refreshScores()
        // 0.23.0: the Lichess games while the chess page is open
        if (chessShown.value) void refreshLichess()
      }, 60_000),
      lifecycle.onResume(() => {
        now.value = Date.now()
        void refreshAll()
      }),
    )
  }
  if (settings) {
    cleanups.push(
      settings.onAction('refreshNow', async () => {
        await refreshAll()
        return { message: errors.value.length ? `${errors.value.length} sources didn’t answer. ${errors.value[0]}` : `Fetched ${items.value.length} stories.` }
      }),
      settings.onChange((_values, key) => {
        if (key === 'refreshMinutes' || key === null) restartRefreshTimer()
        if (!showDiversions.value && currentPage.value.kind === 'diversions') setPage(0)
        if ((key === 'dailyChess' || key === null) && showDailyChess.value) void loadChess()
        if (key === null || key.startsWith('scores')) void refreshScores(true)
        // 0.20.0: the weather ear's place or the ears turned on
        if (key === null || key === 'weatherPlace' || key === 'ears') void refreshWeather(key !== null)
        if (key === 'dailyChess' && !showDailyChess.value) chessError.value = ''
      }),
    )
  }
})

onBeforeUnmount(() => {
  refreshGeneration++
  sourceManager?.close()
  teamPicker?.close()
  stopRefreshTimer?.()
  curling?.stop()
  for (const stop of cleanups.splice(0)) stop()
  chessEngine?.terminate()
})
</script>

<template>
  <article
    ref="rootEl"
    class="bugle"
    :class="[`bugle-${layout}`, { 'bugle-compact': layout === 'compact', 'bugle-toolbar': gem.place === 'toolbar' }]"
    data-gem-skin="bugle"
    :data-gem-state="layout === 'compact' ? 'compact' : undefined"
    @keydown="onKey"
  >
    <CompactEdition
      v-if="layout === 'compact'"
      :context="compactContext"
      :items="headlines"
      :source-count="sources.length"
      :refreshing="refreshing"
      :date-label="dateLabel"
      @open="openItem"
      @sources="openSources"
      @refresh="refreshAll"
    />
    <ArticleReader
      v-else-if="reading && web"
      :item="reading"
      :web="web"
      :clipped="clippedKeys.has(storyKey(reading))"
      @clip="reading && toggleClip(reading)"
      @close="reading = null"
      @browser="url => openPublication(sdk, url, reading?.title)"
    />
    <template v-else>
      <div ref="stageEl" class="paper-stage" :class="[`paper-${layout}`, { 'paper-alone': alone }]">
        <template v-for="(leaf, side) in leaves" :key="`${side}:${leaf?.key ?? 'desk'}`">
          <div v-if="!leaf" class="bugle-desk" aria-hidden="true" />
          <section
            v-else
            class="bugle-page"
            :class="[`page-${leaf.kind}`, layout === 'spread' && !alone ? '' : 'page-single', pageWide ? 'page-wide' : 'page-narrow']"
            data-gem-skin="page"
            :data-gem-state="layout === 'spread' && !alone ? (side === 0 ? 'left' : 'right') : undefined"
            :aria-label="leaf.label"
          >
            <FrontPage
              v-if="leaf.kind === 'front'"
              :stories="stories"
              :date-label="dateLabel"
              :edition="editionNumber(dateKey)"
              :source-count="sources.length"
              :refreshing="refreshing"
              :errors="errors"
              :picture="picture"
              :left-ear="leftEar"
              :right-ear="rightEar"
              :notice="lichessNotice"
              @notice="openLichessNotice"
              @open="openItem"
              @sources="openSources"
              @refresh="refreshAll"
              @ear="onEar"
            />
            <InsidePage
              v-else-if="leaf.kind === 'inside'"
              :bright="bright"
              :wiki="wiki"
              :picture="picture"
              @open="openItem"
              @open-url="openUrl"
              :can-open-settings="canOpenSettings"
              @enable-chess="enableChess"
              @open-settings="openSettings"
            />
            <SectionPage
              v-else-if="leaf.kind === 'sections' && leaf.groups"
              :groups="leaf.groups"
              :picture="picture"
              @open="openItem"
            />
            <DeskFlowPage
              v-else-if="leaf.kind === 'desks'"
              mode="show"
              :columns="leaf.columns"
              :wide="pageWide"
              :picture="picture"
              :max-columns="16"
              @open="openItem"
              @unclip="toggleClip"
            />
            <SportsPage
              v-else-if="leaf.kind === 'sports'"
              :stories="sportsStories"
              :picture="picture"
              @open="openItem"
            />
            <ScoresPage
              v-else-if="leaf.kind === 'scores'"
              mode="show"
              :scores="scores"
              :leagues="leagues"
              :day="scoreDay"
              :loading="scoresLoading"
              :can-open-settings="canOpenSettings"
              :blocks="scoreSheet?.pages[leaf.index ?? 0] ?? []"
              :per-row="scoreSheet?.perRow"
              :page-number="(leaf.index ?? 0) + 1"
              :page-count="scoreSheet?.pages.length ?? 1"
              :dropped="scoreSheet?.dropped"
              @update:day="setScoreDay"
              @open-url="openUrl"
              @open-settings="openSettings"
              @teams="openTeams"
            />
            <!-- 0.16.0: the funny pages (today's xkcd and a classic) -->
            <FunniesPage
              v-else-if="leaf.kind === 'funnies'"
              :day="funnies"
              :loading="funniesLoading"
              :picture="picture"
              @open-url="openUrl"
              @retry="refreshFunnies(true)"
            />
            <!-- 0.18.0: the daily serial, on the page flow (or where it is while it has no pages) -->
            <SerialPage
              v-else-if="leaf.kind === 'serial' && leaf.serialColumns"
              mode="show"
              :doc="serial"
              :index="serialIndex"
              :today="serialToday"
              :columns="leaf.serialColumns"
              :wide="pageWide"
              :picture="picture"
              @show="showInstalment"
              @open-url="openUrl"
            />
            <div v-else-if="leaf.kind === 'serial'" class="trivia-page">
              <section class="trivia-card">
                <header><span class="section-kicker" data-gem-skin="kicker">The daily serial</span><h2>{{ serial && serialIndex >= 0 ? serial.title : 'The serial' }}</h2></header>
                <p class="funnies-note">
                  <template v-if="serialLoading">Fetching the book from Project Gutenberg’s mirror…</template>
                  <template v-else-if="serialError">{{ serialError }} <button type="button" @click="refreshSerial(true)">Try again</button></template>
                  <template v-else-if="serial && serialIndex >= 0">Setting today’s instalment…</template>
                  <template v-else>Today’s instalment hasn’t been fetched yet. <button type="button" @click="refreshSerial(true)">Fetch it</button></template>
                </p>
              </section>
            </div>
            <!-- 0.17.0: trivia, one question at a time -->
            <div v-else-if="leaf.kind === 'trivia'" class="trivia-page">
              <TriviaCard :day="trivia" :loading="triviaLoading" @answer="answerTriviaQuestion" @retry="refreshTrivia(true)" @open-url="openUrl" />
            </div>
            <!-- 0.11.0 (Guillaume): each word game on a page of its own (the cryptogram was below the page) -->
            <div v-else-if="leaf.kind === 'typeset'" class="words-page">
              <TypesetCard :date-key="dateKey" :day="typesetDay" @update:day="typesetDay = $event" />
            </div>
            <div v-else-if="leaf.kind === 'ladder'" class="words-page">
              <LadderCard :date-key="dateKey" :day="ladderDay" @update:day="ladderDay = $event" />
            </div>
            <div v-else-if="leaf.kind === 'cryptogram'" class="words-page">
              <CryptogramCard :date-key="dateKey" :day="cryptogramDay" @update:day="cryptogramDay = $event" />
            </div>
            <div v-else-if="leaf.kind === 'chess'" class="chess-page">
              <!-- 0.23.1: two boards, one at a time: the game against the Bugle and the reader's games on Lichess. Both stay
                   mounted (v-show), so switching keeps a game where it was: a move waiting to be sent, the Bugle thinking. -->
              <div v-if="lichessOffered" class="chess-switch" role="tablist" aria-label="Which chess">
                <button type="button" role="tab" :aria-selected="chessBoard === 'bugle'" @click="chessBoard = 'bugle'">Against the Bugle</button>
                <button type="button" role="tab" :aria-selected="chessBoard === 'lichess'" @click="chessBoard = 'lichess'">
                  On Lichess<span v-if="lichessWaiting" class="chess-switch-count" :title="`Your move in ${lichessWaiting}`">{{ lichessWaiting }}</span>
                </button>
              </div>
              <ChessGameCard v-show="!lichessOffered || chessBoard === 'bugle'" :game="chessGame" :think="thinkChess" :strong="!!chessWorkers" @update:game="chessGame = $event" />
              <!-- 0.22.0: the reader's Lichess account (GEM Shell's sign-in API); 0.23.0: their correspondence games -->
              <section v-if="lichessOffered" v-show="chessBoard === 'lichess'" class="chess-card chess-game lichess-card" aria-labelledby="bugle-lichess-title">
                <header>
                  <div>
                    <span class="section-kicker" data-gem-skin="kicker">Your games against people, on Lichess</span>
                    <h2 id="bugle-lichess-title">Correspondence chess</h2>
                  </div>
                </header>
                <LichessAccount @change="refreshLichess(true)" />
                <LichessGames
                  v-if="lichess || lichessError"
                  :doc="lichess"
                  :busy="lichessBusy"
                  :error="lichessError"
                  :position="(id: string) => loadPosition(lichessFetch, id)"
                  :send="(id: string, uci: string) => sendMove(lichessFetch, id, uci)"
                  @refresh="refreshLichess(true)"
                  @open="(url: string) => openUrl(url, 'Lichess')"
                />
              </section>
            </div>
            <EditionPage
              v-else-if="leaf.kind === 'diversions' || leaf.kind === 'colophon'"
              :page="leaf.kind"
              :sources="sources"
              :sudoku="sudoku"
              :sudoku-progress="sudokuProgress"
              :chess-puzzle="chessPuzzle"
              :chess-progress="chessProgress"
              :chess-enabled="showDailyChess"
              :chess-loading="chessLoading"
              :chess-error="chessError"
              :errors="errors"
              @open="openItem"
              @sources="openSources"
              @update:sudoku-progress="sudokuProgress = $event"
              @update:chess-progress="chessProgress = $event"
              @open-chess="openChessPuzzle"
              @open-url="openUrl"
              :can-open-settings="canOpenSettings"
              @enable-chess="enableChess"
              @open-settings="openSettings"
            />
          </section>
        </template>
      </div>
      <div ref="turnLayer" class="turn-layer" aria-hidden="true" hidden />
      <nav class="page-nav" aria-label="Bugle pages">
        <button type="button" data-gem-skin="page-arrow" :disabled="atStart" aria-label="Previous page" @click="turnPage(-1)">‹</button>
        <button type="button" class="page-nav-label" data-gem-skin="link" :disabled="atStart" :title="atStart ? undefined : 'Back to the front page'" @click="setPage(0)">{{ pageLabel }}</button>
        <button type="button" data-gem-skin="page-arrow" :disabled="atEnd" aria-label="Next page" @click="turnPage(1)">›</button>
      </nav>
      <!-- 0.13.0: the scores drawn once, hidden, on a page of the same size, to lay them over pages (flow.ts) -->
      <section
        v-if="leagues.length && pageBox.width > 0"
        class="bugle-page page-scores flow-measure"
        :class="[layout === 'spread' ? 'page-left' : 'page-single', pageWide ? 'page-wide' : 'page-narrow']"
        :style="{ width: `${pageBox.width}px`, height: `${pageBox.height}px` }"
        aria-hidden="true"
        inert
      >
        <ScoresPage
          mode="measure"
          :scores="scores"
          :leagues="leagues"
          :day="scoreDay"
          :loading="scoresLoading"
          :can-open-settings="canOpenSettings"
          @sheet="takeSheet"
        />
      </section>
      <!-- 0.18.0: the serial's instalment, measured the same way -->
      <section
        v-if="showSerial && serial && serialIndex >= 0 && pageBox.width > 0"
        class="bugle-page page-desks flow-measure"
        :class="[layout === 'spread' ? 'page-left' : 'page-single', pageWide ? 'page-wide' : 'page-narrow']"
        :style="{ width: `${pageBox.width}px`, height: `${pageBox.height}px` }"
        aria-hidden="true"
        inert
      >
        <SerialPage mode="measure" :doc="serial" :index="serialIndex" :today="serialToday" :picture="picture" @sheet="takeSerialSheet" />
      </section>
      <!-- 0.14.0: the section desks and the clippings, measured the same way -->
      <section
        v-if="sectionDesks.length && pageBox.width > 0"
        class="bugle-page page-desks flow-measure"
        :class="[layout === 'spread' ? 'page-left' : 'page-single', pageWide ? 'page-wide' : 'page-narrow']"
        :style="{ width: `${pageBox.width}px`, height: `${pageBox.height}px` }"
        aria-hidden="true"
        inert
      >
        <DeskFlowPage mode="measure" :desks="sectionDesks" :picture="picture" :max-columns="16" @sheet="takeSectionSheet" />
      </section>
      <section
        v-if="clipDesks.length && pageBox.width > 0"
        class="bugle-page page-desks flow-measure"
        :class="[layout === 'spread' ? 'page-left' : 'page-single', pageWide ? 'page-wide' : 'page-narrow']"
        :style="{ width: `${pageBox.width}px`, height: `${pageBox.height}px` }"
        aria-hidden="true"
        inert
      >
        <DeskFlowPage mode="measure" :desks="clipDesks" :picture="picture" :max-columns="24" @sheet="takeClipSheet" />
      </section>
    </template>
  </article>
</template>

<style skin>
/* 0.24.0 (2026-12-07; claude/gem-bugle-conversion-design.md, batch C1): the Bugle's default skin, the paper's look.
   Layout, sizes and line clamps stay in bugle.css; colours, rules, fills and the type are here, for a skin to change.
   The fonts are the skin's own, the same on every system (SIL Open Font License 1.1, each). */
@font-face {
    font-family: "Newsreader";
    src: url(skin-assets/Newsreader.ttf) format("truetype");
    font-weight: 200 800;
    -gem-license: "SIL Open Font License 1.1";
    -gem-license-url: "https://openfontlicense.org";
    -gem-copyright: "Copyright 2020 The Newsreader Project Authors";
}
/* 0.25.3: Newsreader's italic, a face of the same family (GEM Shell 2026-12-07): captions and bylines in real italics */
@font-face {
    font-family: "Newsreader";
    src: url(skin-assets/Newsreader-Italic.ttf) format("truetype");
    font-weight: 200 800;
    font-style: italic;
    -gem-license: "SIL Open Font License 1.1";
    -gem-license-url: "https://openfontlicense.org";
    -gem-copyright: "Copyright 2020 The Newsreader Project Authors";
}
@font-face {
    font-family: "UnifrakturMaguntia";
    src: url(skin-assets/UnifrakturMaguntia.ttf) format("truetype");
    -gem-license: "SIL Open Font License 1.1";
    -gem-license-url: "https://openfontlicense.org";
    -gem-copyright: "Copyright 2010-2017 j. 'mach' wust, Gerrit Ansmann, Georg Duffner; 2009 Peter Wiegel";
}
@font-face {
    font-family: "Caveat";
    src: url(skin-assets/Caveat-VariableFont_wght.ttf) format("truetype");
    font-weight: 400 700;
    -gem-license: "SIL Open Font License 1.1";
    -gem-license-url: "https://openfontlicense.org";
    -gem-copyright: "Copyright 2014 The Caveat Project Authors";
}

/* The paper follows the theme: its background under a newsprint tone (28 %: the page as it always was) */
@colours paper "Paper" at(.bugle) {
    paper "Paper": fill theme(bg);
    tone "Newsprint tone": decor #e8d8b4;
    ink "Ink": theme(fg) on(paper);
    rule "Rules": decor theme(border) on(paper);
    desk "Desk": fill theme(bg);
    wood "Desk tone": decor #3b2a18;
    accent "Accent": control theme(accent) on(paper);
    alarm "Alarm": decor #a84731 on(paper);
}
/* 0.25.0 (C2): the games' meanings, the same in every theme (0.9.0: a theme's green read as a hit) */
@colours marks "The games' marks" {
    right "Right": decor #3f7d33;
    present "In the word": decor #c9921d;
    check "Check": decor #b3261e;
}

@slot bugle "The Bugle" states(compact "Compact") controls(own);
@slot page "Page" states(left "Left page", right "Right page");
@slot masthead "Masthead";
@slot nameplate "Nameplate" states(printing "Printing");
@slot ear "Ears";
@slot link "Links";
@slot page-arrow "Page arrows";
@slot kicker "Kickers";
@slot section-head "Desk headings";
@slot notice "Notice";
@slot story "Story" states(read "Read", inked "Just in");
@slot headline "Headline" states(read "Read", inked "Just in");
@slot story-picture "Picture" states(loading "Loading", failed "Unavailable");
@slot story-photo "Photo";
@slot bright-side "The Bright Side";
@slot wiki-box "Wikipedia's boxes";
@slot news-desk "A desk";
@slot reader "Reader";
@slot reader-bar "Reader's bar";
@slot reader-frame "Reader's page";
@slot league-head "League heading" states(stale "Not updated");
@slot game "Game" states(live "On now", final "Over", off "Postponed or cancelled");
@slot game-side "A team in a game" states(won "Won");
@slot game-status "Game's clock";
@slot score-day "Today | Yesterday";
@slot viewer "Picture opened large";
@slot viewer-title "Picture opened large: title";
@slot viewer-mat "Picture opened large: mat";
@slot compact-headline "Compact headline";
@slot sudoku "Sudoku grid" states(solved "Just solved");
@slot chess-card "Chess puzzle" states(solved "Just solved");
@slot typeset "Typeset" states(solved "Just solved");
@slot ladder "Word ladder" states(solved "Just solved");
@slot cryptogram "Cryptogram" states(solved "Just solved");
@slot sudoku-cell "Sudoku cell" states(given "Printed");
@slot chess-board "Chess board";
@slot chess-square "Chess square" states(dark "Dark square", target "Can go here", last "Last move", check "King in check");
@slot chess-piece "Chess pieces";
@slot chess-piece.white "White pieces";
@slot chess-piece.black "Black pieces";
@slot typeset-tile "Typeset tile" states(typed "Typed", correct "Right place", present "In the word", wrong "Not in the word");
@slot typeset-key "Typeset key" states(correct "Right place", present "In the word", wrong "Not in the word");
@slot ladder-rung "Ladder rung" states(given "First or last word", target "The word to reach", top "The top rung");
@slot ladder-word "Ladder's field";
@slot cryptogram-cell "Cryptogram letter" states(given "Given as a hint", correct "Solved");
@slot trivia-answer "Trivia answer" states(correct "Right", wrong "Wrong");
@slot trivia-dot "Trivia question dot" states(correct "Right", wrong "Wrong");

/* The desk the paper lies on; in a sidebar or the toolbar, the paper itself */
bugle {
    background-color: var(--my-desk);
    background-image: linear-gradient(mix(var(--my-wood) 20%, transparent), mix(var(--my-wood) 20%, transparent));
    border: 1px solid mix(var(--my-rule) 60%, transparent);
    border-radius: 8px;
    color: var(--my-ink);
    font-family: "Newsreader";
}
bugle:compact {
    background-color: var(--my-paper);
    background-image: linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
}

/* A page: the tone, a faint fleck, a soft shadow; spread open, the fold's shade at the spine */
page {
    background-color: var(--my-paper);
    background-image:
        radial-gradient(circle at 18% 12%, #ffffff0f 0 1px, transparent 1.5px) 0 0 / 17px 19px,
        linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
    border-radius: 3px;
    box-shadow: 0 1px 2px #00000038, 0 8px 18px -10px #00000073;
    color: var(--my-ink);
}
page:left {
    border-radius: 3px 0 0 3px;
    background-image:
        linear-gradient(to left, mix(var(--my-ink) 12%, transparent), transparent 22px),
        radial-gradient(circle at 18% 12%, #ffffff0f 0 1px, transparent 1.5px) 0 0 / 17px 19px,
        linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
}
page:right {
    border-radius: 0 3px 3px 0;
    background-image:
        linear-gradient(to right, mix(var(--my-ink) 12%, transparent), transparent 22px),
        radial-gradient(circle at 18% 12%, #ffffff0f 0 1px, transparent 1.5px) 0 0 / 17px 19px,
        linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
}

/* The masthead: its double rule, the nameplate in blackletter, the ears */
masthead { border-bottom: 3px double mix(var(--my-rule) 70%, var(--my-ink)); }
nameplate { font-family: "UnifrakturMaguntia"; font-weight: 400; }
ear { border: 1px solid mix(var(--my-rule) 70%, var(--my-ink)); font-family: theme(font); }
ear:hover { -gem-tint: mix(var(--my-ink) 5%, transparent); }

/* The paper's links and arrows: words, underlined */
link { font-family: theme(font); text-decoration: underline; }
link:disabled { opacity: 55%; }
page-arrow:disabled { opacity: 30%; }

/* The furniture */
kicker { color: mix(var(--my-ink) 68%, var(--my-paper)); font-family: theme(font); letter-spacing: 1px; text-transform: uppercase; }
section-head { border-bottom: 2px solid mix(var(--my-rule) 70%, var(--my-ink)); font-variant-caps: small-caps; letter-spacing: 1px; }
notice {
    background-color: mix(var(--my-paper) 90%, var(--my-alarm));
    border: 1px solid mix(var(--my-alarm) 65%, var(--my-rule));
    font-family: theme(font);
}

/* Stories: a light rule under each, a faint wash under the pointer; one read steps back */
story { border-bottom: 1px solid mix(var(--my-rule) 45%, transparent); }
story:hover { -gem-tint: mix(var(--my-ink) 5%, transparent); }
story:read { color: mix(var(--my-ink) 68%, var(--my-paper)); }
headline { border-bottom: 1px solid mix(var(--my-rule) 45%, transparent); }
headline:hover { -gem-tint: mix(var(--my-ink) 6%, transparent); }
headline:read { color: mix(var(--my-ink) 68%, var(--my-paper)); }
/* the photos printed: a touch of sepia, a little flat (0.25.3: the skin's, GEM Shell's paper filters) */
story-photo { filter: sepia(12%) contrast(96%); }
story-picture:loading, story-picture:failed {
    background-color: mix(var(--my-ink) 5%, transparent);
    border: 1px dashed mix(var(--my-rule) 70%, transparent);
}
compact-headline { border-bottom: 1px solid mix(var(--my-rule) 55%, transparent); }
compact-headline:hover { -gem-tint: mix(var(--my-ink) 5%, transparent); }

/* The inside page's boxes */
bright-side {
    border: 1px solid mix(var(--my-rule) 70%, var(--my-ink));
    outline: 3px double mix(var(--my-rule) 50%, transparent);
    outline-offset: -6px;
}
wiki-box { border-top: 2px solid mix(var(--my-rule) 70%, var(--my-ink)); }

/* The story read in the Bugle: the paper's bar over the page */
reader-bar {
    background-color: var(--my-paper);
    background-image: linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
    border-radius: 3px;
    box-shadow: 0 1px 2px #00000038;
    color: var(--my-ink);
}
reader-frame {
    background-color: var(--my-paper);
    background-image: linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
    border-radius: 3px;
}

/* ── Motion (0.27.0, C4; the design's §5): quiet, each played once. Fresh ink: a story an edition just brought comes up
   out of faint grey; printing: the nameplate's ink breathes while the paper refreshes; solved: a game's frame glows a
   moment. ── */
@keyframes ink-in {
    from { opacity: 25%; translate: 0 3px; }
    to   { opacity: 100%; translate: 0 0; }
}
@keyframes breathe {
    from { opacity: 100%; }
    to   { opacity: 55%; }
}
@keyframes solved-glow {
    from { box-shadow: 0 0 0 0 mix(var(--my-accent) 60%, transparent); }
    to   { box-shadow: 0 0 0 12px mix(var(--my-accent) 0%, transparent); }
}
story:inked { animation: ink-in 1200ms ease-out; }
headline:inked { animation: ink-in 1200ms ease-out; }
nameplate:printing { animation: breathe 1100ms ease-in-out infinite alternate; }
sudoku:solved { animation: solved-glow 1400ms ease-out; }
chess-card:solved { animation: solved-glow 1400ms ease-out; }
typeset:solved { animation: solved-glow 1400ms ease-out; }
ladder:solved { animation: solved-glow 1400ms ease-out; }
cryptogram:solved { animation: solved-glow 1400ms ease-out; }

/* ── Sports (0.26.0, C3): the scores in the paper's ink; a game on now in the accent; the winner in bold, the loser
   greyed once it's over ── */
scoreboard { color: var(--my-ink); }
league-head { border-bottom: 1px solid mix(var(--my-rule) 70%, transparent); letter-spacing: 1px; }
league-head:stale { color: mix(var(--my-ink) 68%, var(--my-paper)); }
game { border-bottom: 1px solid mix(var(--my-rule) 45%, transparent); }
game:hover { -gem-tint: mix(var(--my-ink) 5%, transparent); }
game-side:final { color: mix(var(--my-ink) 62%, var(--my-paper)); }
game-side:won { color: var(--my-ink); font-weight: 700; }
game-side:final:won { color: var(--my-ink); font-weight: 700; }
game-status { color: mix(var(--my-ink) 62%, var(--my-paper)); font-family: theme(font); }
game-status:live { color: var(--my-accent); font-weight: 650; }
game-status:off { font-style: italic; }
score-day {
    border-bottom: 2px solid mix(var(--my-accent) 0%, transparent);
    color: mix(var(--my-ink) 62%, var(--my-paper));
    font-family: theme(font);
    letter-spacing: 1px;
}
score-day:hover { color: var(--my-ink); }
score-day:checked { border-bottom: 2px solid var(--my-accent); color: var(--my-ink); font-weight: 650; }

/* 0.25.5 (Guillaume): a picture opened large, on a sheet of the paper (GEM Shell's dialog wearing the skin: its frame,
   its title bar), its caption in the paper's type */
viewer {
    background-color: var(--my-paper);
    background-image: linear-gradient(mix(var(--my-tone) 28%, transparent), mix(var(--my-tone) 28%, transparent));
    border: 1px solid mix(var(--my-rule) 70%, var(--my-ink));
    border-radius: 3px;
    box-shadow: 0 2px 4px #00000040, 0 24px 60px -12px #000000a6;
    color: var(--my-ink);
    font-family: "Newsreader";
}
viewer-title { border-bottom: 3px double mix(var(--my-rule) 70%, var(--my-ink)); font-family: "Newsreader"; }
viewer-mat { background-color: var(--my-paper); }

/* ── The games (0.25.0, C2): the reader's own writing in Caveat (a pencil on newsprint), what's printed in the paper's
   type; the marks in their meaning colours ── */
sudoku { background-color: mix(var(--my-paper) 72%, var(--my-tone)); border: 2px solid var(--my-ink); }
sudoku-cell { color: var(--my-ink); font-family: "Caveat"; font-weight: 600; -gem-text-size: 135%; }
sudoku-cell:given { background-color: mix(var(--my-ink) 7%, transparent); font-family: "Newsreader"; font-weight: 600; -gem-text-size: 100%; }

chess-board { background-color: var(--my-paper); border: 2px solid var(--my-ink); }
chess-square { background-color: mix(var(--my-paper) 82%, #f6edda); color: #20170d; }
chess-square:dark { background-color: mix(var(--my-paper) 50%, #8c7551); }
chess-square:last { -gem-tint: mix(var(--my-accent) 22%, transparent); }
chess-square:check { box-shadow: inset 0 0 0 3px var(--my-check); }
chess-square:hover { box-shadow: inset 0 0 0 2px mix(var(--my-ink) 40%, transparent); }
chess-square:selected { -gem-tint: mix(var(--my-accent) 30%, transparent); box-shadow: inset 0 0 0 3px var(--my-accent); }
chess-piece.white { color: #fbf6ea; text-shadow: 0 0 1px #20170d, 0 0 1px #20170d, 0 0 1px #20170d; }
chess-piece.black { color: #20170d; }

typeset-tile {
    background-color: mix(var(--my-paper) 92%, #ffffff);
    border: 2px solid mix(var(--my-rule) 60%, transparent);
    color: var(--my-ink);
    font-family: "Caveat"; font-weight: 700; -gem-text-size: 130%;
    text-transform: uppercase;
}
typeset-tile:typed { border-color: var(--my-ink); }
typeset-tile:correct { background-color: var(--my-right); border-color: var(--my-right); color: #fbf6ea; }
typeset-tile:present { background-color: var(--my-present); border-color: var(--my-present); color: #1e1608; }
typeset-tile:wrong {
    background-color: transparent;
    border: 2px dashed mix(var(--my-rule) 35%, transparent);
    color: mix(var(--my-ink) 45%, transparent);
    text-decoration: line-through;
}
typeset-key {
    background-color: mix(var(--my-paper) 85%, var(--my-ink));
    border: 1px solid mix(var(--my-rule) 60%, transparent);
    border-radius: 3px;
    color: var(--my-ink);
    font-family: theme(font); font-weight: 700;
}
typeset-key:correct { background-color: var(--my-right); border-color: var(--my-right); color: #fbf6ea; }
typeset-key:present { background-color: var(--my-present); border-color: var(--my-present); color: #1e1608; }
typeset-key:wrong { background-color: transparent; border-style: dashed; color: mix(var(--my-ink) 45%, transparent); text-decoration: line-through; }
typeset-key:hover { -gem-tint: mix(var(--my-ink) 8%, transparent); }
typeset-key:disabled { opacity: 70%; }

ladder-rung {
    border-style: solid;
    border-width: 0 3px 1px 3px;
    border-color: mix(var(--my-rule) 70%, var(--my-ink)) mix(var(--my-rule) 70%, var(--my-ink)) mix(var(--my-rule) 55%, transparent) mix(var(--my-rule) 70%, var(--my-ink));
    font-weight: 700;
    letter-spacing: 5px;
}
ladder-rung:given { background-color: mix(var(--my-ink) 6%, transparent); border-bottom-width: 3px; }
ladder-rung:top { border-top-width: 3px; border-top-color: mix(var(--my-rule) 55%, transparent); }
/* the first word: thick above and below (two states, one border: their overlap says both) */
ladder-rung:given:top { border-top-width: 3px; border-bottom-width: 3px; border-top-color: mix(var(--my-rule) 55%, transparent); }
ladder-rung:target { background-color: mix(var(--my-ink) 6%, transparent); border-bottom-width: 3px; color: mix(var(--my-ink) 68%, var(--my-paper)); }
ladder-word { border-bottom: 2px solid var(--my-ink); color: var(--my-ink); font-family: "Caveat"; font-weight: 700; -gem-text-size: 130%; letter-spacing: 5px; text-transform: uppercase; }

cryptogram-cell { color: var(--my-ink); font-family: "Caveat"; font-weight: 700; -gem-text-size: 125%; }
cryptogram-cell:selected { -gem-tint: mix(var(--my-accent) 25%, transparent); }
cryptogram-cell:given { color: mix(var(--my-ink) 68%, var(--my-paper)); }
cryptogram-cell:correct { color: var(--my-right); }

trivia-answer { border: 1px solid mix(var(--my-rule) 70%, var(--my-ink)); color: var(--my-ink); }
trivia-answer:hover { -gem-tint: mix(var(--my-ink) 6%, transparent); }
trivia-answer:correct { background-color: var(--my-right); border-color: var(--my-right); color: #fbf6ea; }
trivia-answer:wrong { border-style: dashed; color: mix(var(--my-ink) 55%, transparent); text-decoration: line-through; }
trivia-dot { border: 1px solid mix(var(--my-rule) 70%, var(--my-ink)); border-radius: 50%; color: var(--my-ink); font-family: theme(font); }
trivia-dot:correct { background-color: var(--my-right); border-color: var(--my-right); color: #fbf6ea; }
trivia-dot:wrong { border-style: dashed; color: mix(var(--my-ink) 55%, transparent); text-decoration: line-through; }
trivia-dot:selected { outline: 2px solid var(--my-ink); outline-offset: 1px; }
</style>
