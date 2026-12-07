<script setup lang="ts">
import SudokuCard from './SudokuCard.vue'
import ChessPuzzleCard from './ChessPuzzleCard.vue'
import { sectionLabel, type BugleItem, type BugleSection, type BugleSource } from '../model'
import type { Sudoku } from '../daily'
import type { LichessDailyPuzzle } from '../features/providers/lichess'

defineProps<{
  page: 'diversions' | 'colophon'
  sources: BugleSource[]
  sudoku: Sudoku
  sudokuProgress: number[]
  chessPuzzle?: LichessDailyPuzzle
  chessProgress: number
  chessEnabled: boolean
  chessLoading: boolean
  chessError?: string
  errors: string[]
  /** 0.10.0: GEM Shell can open the Bugle's settings page (settings().open, a proposal: older shells can't) */
  canOpenSettings?: boolean
}>()

const emit = defineEmits<{
  (event: 'open', item: BugleItem): void
  (event: 'sources', anchor: HTMLElement): void
  (event: 'update:sudokuProgress', value: number[]): void
  (event: 'update:chessProgress', value: number): void
  (event: 'openChess'): void
  (event: 'openUrl', url: string, title: string): void
  (event: 'enableChess'): void
  (event: 'openSettings', key: string): void
}>()

// 0.7.0: no free daily crossword API exists (the NYT's is behind its subscription; generators need keys and write
// weak clues), so the crossword is the Guardian's free Quick crossword, on its own page in the Bugle's reader
const CROSSWORD = 'https://www.theguardian.com/crosswords/series/quick'

function sourceSection(source: BugleSource): string {
  return source.section === 'auto' ? 'Automatic desk' : sectionLabel(source.section as BugleSection)
}
</script>

<template>
  <main class="edition-page" :class="`edition-${page}`">
    <!-- 0.5.2: the front page and the sections have components of their own (FrontPage, SectionPage) -->
    <template v-if="page === 'diversions'">
      <div class="diversions-grid">
        <SudokuCard :sudoku="sudoku" :model-value="sudokuProgress" @update:model-value="emit('update:sudokuProgress', $event)" />
        <div class="diversions-side">
          <ChessPuzzleCard
            v-if="chessPuzzle"
            :puzzle="chessPuzzle"
            :progress="chessProgress"
            @update:progress="emit('update:chessProgress', $event)"
            @open="emit('openChess')"
          />
          <section v-else class="diversions-copy">
            <span class="section-kicker" data-gem-skin="kicker">From the games desk</span>
            <h2>{{ chessEnabled ? 'The chess desk is checking the wire' : 'A puzzle made for this edition' }}</h2>
            <p v-if="chessLoading">Fetching today’s position from Lichess…</p>
            <p v-else-if="chessError">{{ chessError }}</p>
            <template v-else-if="!chessEnabled">
              <p>This Sudoku is generated locally from today’s date, works offline, and has exactly one solution.</p>
              <p>Daily chess is an optional network feature: the day’s puzzle from Lichess.</p>
              <!-- 0.10.0 (Guillaume: a link to those settings): turned on from here; the settings page too when GEM Shell can open it -->
              <p class="chess-actions">
                <button type="button" @click="emit('enableChess')">Turn on daily chess</button>
                <button v-if="canOpenSettings" type="button" @click="emit('openSettings', 'dailyChess')">The Bugle’s settings</button>
              </p>
            </template>
          </section>
          <section class="crossword-box" data-gem-skin="crossword">
            <span class="section-kicker" data-gem-skin="kicker">Today’s crossword</span>
            <button type="button" class="wiki-link" @click="emit('openUrl', CROSSWORD, 'The Guardian’s Quick crossword')">
              <strong>The Guardian’s Quick crossword</strong>
              <span class="article-summary">Free on the Guardian’s site, opened here in the Bugle.</span>
            </button>
          </section>
        </div>
      </div>
    </template>

    <template v-else>
      <section class="colophon">
        <span class="section-kicker" data-gem-skin="kicker">How this edition was made</span>
        <h2>Sources &amp; colophon</h2>
        <p>The GEM Bugle is a reader. Stories remain with their publishers; selecting a headline opens the original publication.</p>
        <div v-if="sources.length" class="source-ledger">
          <article v-for="source in sources" :key="source.id">
            <h3>{{ source.title }}</h3>
            <p v-if="source.desk">Built-in desk · {{ source.description }}</p>
            <p v-else>{{ sourceSection(source) }} · {{ source.display === 'summary' ? 'Headlines and feed excerpts' : 'Headlines only' }}</p>
            <p class="source-address">{{ source.siteUrl || source.feedUrl }}</p>
          </article>
        </div>
        <p v-else>No sources are in this edition.</p>
        <p class="colophon-note">Feed excerpts, author names, dates, and categories are shown as supplied by each publication. The Bugle strips feed markup and does not copy full articles. The front page ranks stories by how many outlets cover them (GDELT counts the world’s press), what Wikipedia and Hacker News feature, and how fresh they are. Wikipedia’s texts are under CC BY-SA and its pictures under their own licences, credited beside them. Scores come from the NHL’s and MLB’s public APIs, ESPN’s public scoreboard and the CFL’s own scoreboard. The weather beside the nameplate is by Open-Meteo (CC BY 4.0). The funny pages are xkcd by Randall Munroe (CC BY-NC 2.5), each strip linked to its page. The trivia questions come from the Open Trivia Database (opentdb.com), shown as they are, under CC BY-SA 4.0. The daily serial's books are public domain, from Project Gutenberg (fetched once each from its mirror).</p>
      </section>
    </template>
  </main>
</template>
