<!--
  NEW (0.20.1, 2026-12-07, Guillaume: "a way inside the widget to set the team"): the reader's teams, picked from every
  team of the leagues the scores cover (teams.ts), searched by name or city. Opened by the sports ear when no team is
  set, and by "Your teams" on the scores page. Each pick is saved at once (the "Your teams" setting): names typed in
  the settings by hand (a city, an abbreviation) stay as they are.
-->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { LEAGUES, type LeagueId } from '../sports'
import { TEAMS } from '../teams'
import { teamKey } from '../ears'

const props = defineProps<{
  /** The setting's entries as written ("Montréal Canadiens", "montreal") */
  chosen: string[]
  /** The leagues turned on (listed first) */
  leagues: LeagueId[]
  save: (teams: string[]) => Promise<unknown> | unknown
}>()

const MAX = 12
const picked = ref<string[]>([...props.chosen])
const query = ref('')
const keys = computed(() => new Set(picked.value.map(teamKey)))
const order = computed(() => [...LEAGUES].sort((a, b) => Number(!props.leagues.includes(a.id)) - Number(!props.leagues.includes(b.id))))
const groups = computed(() => {
  const q = teamKey(query.value)
  return order.value
    .map(league => ({ league, teams: TEAMS[league.id].filter(team => !q || ` ${teamKey(team)}`.includes(` ${q}`) || teamKey(team).includes(q)) }))
    .filter(group => group.teams.length)
})
/** Entries of the setting that aren't one of the listed teams (typed by hand): kept */
const typed = computed(() => picked.value.filter(entry => !Object.values(TEAMS).some(list => list.some(team => teamKey(team) === teamKey(entry)))))

function toggle(team: string) {
  const key = teamKey(team)
  picked.value = keys.value.has(key) ? picked.value.filter(entry => teamKey(entry) !== key) : [...picked.value, team].slice(-MAX)
  void props.save(picked.value)
}
function clear() {
  picked.value = []
  void props.save([])
}
</script>

<template>
  <div class="source-manager team-picker">
    <p>Their game comes first beside the nameplate: on now, tonight, or last night’s result. Pick as many as you follow.</p>
    <input v-model="query" type="search" placeholder="A team or a city" aria-label="Find a team" autofocus>
    <div class="team-groups">
      <section v-for="group in groups" :key="group.league.id" class="team-group">
        <h3>{{ group.league.label }}<small v-if="!leagues.includes(group.league.id)"> · off in the scores</small></h3>
        <div class="team-list">
          <button
            v-for="team in group.teams"
            :key="team"
            type="button"
            class="team-chip"
            :aria-pressed="keys.has(teamKey(team))"
            @click="toggle(team)"
          ><span aria-hidden="true">{{ keys.has(teamKey(team)) ? '★' : '☆' }}</span>{{ team }}</button>
        </div>
      </section>
      <p v-if="!groups.length">No team by that name.</p>
    </div>
    <footer class="team-footer">
      <span>{{ picked.length ? `Following ${picked.length}` : 'No team yet' }}<template v-if="typed.length"> (from the settings: {{ typed.join(', ') }})</template></span>
      <button v-if="picked.length" type="button" @click="clear">Clear</button>
    </footer>
  </div>
</template>
