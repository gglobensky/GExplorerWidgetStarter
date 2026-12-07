<script setup lang="ts">
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { useFlowSheet } from '../flow-vue'
import { gamesPerRow, scoreBlocks, type ScoreBlock, type ScoreDayChoice, type ScoreSheet } from '../scoreboard'
import { liveGames, type Game, type LeagueId, type ScoresDay } from '../sports'

// 0.13.0 (Guillaume, 2026-12-06): the scores, laid over as many pages as a night needs (flow.ts). The Bugle draws one
// copy hidden ('measure'), the same size as a page: it reads each block's height and hands back the pages (a sheet);
// each visible Scores page ('show') draws its share. Today | Yesterday switches the day (a widget can do what paper can't).
// 0.26.0 (claude/gem-bugle-conversion-design.md, batch C3): its look is the skin's: league-head (stale), game (live,
// final, off), game-side (won), game-status, score-day (checked: the day shown).
const props = defineProps<{
  mode: 'measure' | 'show'
  scores?: ScoresDay
  leagues: LeagueId[]
  day: ScoreDayChoice
  loading: boolean
  canOpenSettings: boolean
  /** show: this page's blocks, its number and the sheet's */
  blocks?: ScoreSheet['pages'][number]
  perRow?: number
  pageNumber?: number
  pageCount?: number
  dropped?: number
}>()

const emit = defineEmits<{
  (event: 'openUrl', url: string, title: string): void
  (event: 'openSettings', key: string): void
  /** 0.20.1: the team picker, beside this button */
  (event: 'teams', anchor: HTMLElement): void
  (event: 'update:day', day: ScoreDayChoice): void
  (event: 'sheet', sheet: ScoreSheet & { perRow: number }): void
}>()

const MAX_PAGES = 4
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const live = computed(() => liveGames(props.scores))
const updated = computed(() => props.scores ? clock.format(props.scores.fetchedAt) : '')

const area = ref<HTMLElement | null>(null)
// 0.14.0: the measuring and its loop breaker are the flow's own now (flow-vue.ts, shared with the section pages)
// Typed by hand: the size feeds the row width, which feeds the blocks the flow measures (TypeScript can't infer a loop)
const { size }: { size: Ref<{ width: number; height: number }> } = useFlowSheet<ScoreBlock>({
  area,
  name: 'scores',
  enabled: () => props.mode === 'measure',
  maxPages: MAX_PAGES,
  blocks: (): ScoreBlock[] => measured.value,
  shape: () => String(perRow.value),
  onSheet: sheet => emit('sheet', { ...sheet, perRow: perRow.value }),
})
const perRow: ComputedRef<number> = computed<number>(() => props.mode === 'measure' ? gamesPerRow(size.value.width) : (props.perRow ?? 2))
const measured: ComputedRef<ScoreBlock[]> = computed<ScoreBlock[]>(() => props.mode === 'measure' ? scoreBlocks(props.scores, props.leagues, props.day, perRow.value) : [])
const shown = computed<Array<{ block: ScoreBlock; continued?: boolean }>>(() =>
  props.mode === 'measure' ? measured.value.map((block: ScoreBlock) => ({ block })) : (props.blocks ?? []))

function status(game: Game): string {
  if (game.state === 'scheduled') return game.detail || (game.startsAt ? clock.format(game.startsAt) : 'Today')
  return game.detail
}
const matchup = (game: Game) => `${game.away.full} at ${game.home.full}`
function openGame(game: Game): void {
  if (game.url) emit('openUrl', game.url, matchup(game))
}

const footer = computed(() => [
  (props.pageCount ?? 1) > 1 ? `Page ${props.pageNumber ?? 1} of ${props.pageCount}` : '',
  props.dropped && props.pageNumber === props.pageCount ? 'more games than these pages hold' : '',
  'Scores: NHL, MLB, ESPN',
].filter(Boolean).join(' · '))
</script>

<template>
  <section class="scoreboard" data-gem-skin="scoreboard" :aria-label="pageCount && pageCount > 1 ? `Scores, page ${pageNumber} of ${pageCount}` : 'Scores'">
    <header class="scoreboard-head">
      <h2>Scores</h2>
      <div class="score-day-switch" role="radiogroup" aria-label="Which day" data-gem-skin="score-day-switch">
        <button
          v-for="choice in (['today', 'yesterday'] as const)"
          :key="choice"
          type="button"
          role="radio"
          :aria-checked="day === choice"
          data-gem-skin="score-day"
          :tabindex="mode === 'measure' ? -1 : undefined"
          @click="emit('update:day', choice)"
        >{{ choice === 'today' ? 'Today' : 'Yesterday' }}</button>
      </div>
      <!-- 0.20.1 (Guillaume): the reader's teams, picked here (their game is the sports ear's first) -->
      <button type="button" class="score-teams" data-gem-skin="link" :tabindex="mode === 'measure' ? -1 : undefined" @click="emit('teams', $event.currentTarget as HTMLElement)">Your teams</button>
      <span class="section-kicker" data-gem-skin="kicker">
        <template v-if="loading && !scores">Fetching…</template>
        <template v-else-if="scores">Updated {{ updated }}<template v-if="live"> · {{ live }} on now</template></template>
      </span>
    </header>

    <p v-if="!leagues.length" class="sports-empty">
      Scores are off.
      <button v-if="canOpenSettings" type="button" class="text-button" @click="emit('openSettings', 'scoresNhl')">Choose leagues</button>
    </p>

    <div v-else ref="area" class="scoreboard-leagues">
      <template v-for="{ block, continued } in shown" :key="`${block.key}${continued ? ':cont' : ''}`">
        <h3 v-if="block.kind === 'league'" class="league-head" data-gem-skin="league-head" :data-flow-key="block.key" :data-gem-state="block.stale ? 'stale' : undefined">
          {{ block.label }}<span v-if="continued" class="league-cont"> · continued</span>
          <span v-if="block.stale" v-gex-tooltip="{ content: 'Not updated', detail: block.stale }" class="league-stale">as of the last update</span>
        </h3>
        <ul v-else-if="block.kind === 'row'" class="games" :data-flow-key="block.key" :style="{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }">
          <li v-for="game in block.games" :key="game.id">
            <button
              type="button"
              class="game"
              data-gem-skin="game"
              :data-gem-state="game.state === 'scheduled' ? undefined : game.state"
              :disabled="!game.url"
              :tabindex="mode === 'measure' ? -1 : undefined"
              :aria-label="`${matchup(game)}: ${status(game)}`"
              v-gex-tooltip="{ content: matchup(game) }"
              @click="openGame(game)"
            >
              <span class="game-side" data-gem-skin="game-side" :data-gem-state="game.away.winner ? 'won' : undefined">
                <span class="game-team">{{ game.away.name }}</span>
                <span class="game-score">{{ game.away.score ?? '' }}</span>
              </span>
              <span class="game-side" data-gem-skin="game-side" :data-gem-state="game.home.winner ? 'won' : undefined">
                <span class="game-team">{{ game.home.name }}</span>
                <span class="game-score">{{ game.home.score ?? '' }}</span>
              </span>
              <span class="game-status" data-gem-skin="game-status">{{ status(game) }}</span>
            </button>
          </li>
        </ul>
        <p v-else-if="block.detail" class="sports-quiet" :data-flow-key="block.key" v-gex-tooltip="{ content: 'Didn’t answer', detail: block.detail }">{{ block.text }}</p>
        <p v-else class="sports-quiet" :data-flow-key="block.key">{{ block.text }}</p>
      </template>
      <p v-if="scores && !shown.length && mode === 'show'" class="sports-quiet">Nothing to show.</p>
    </div>

    <p class="scoreboard-credit">{{ footer }}</p>
  </section>
</template>
