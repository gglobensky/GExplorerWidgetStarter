<!--
  NEW (0.22.0, 2026-12-07; claude/sign-in-api-design.md): the reader's Lichess account, on the chess page. GEM Shell's
  "Sign in with…" (entry.ts signIns.lichess, sdk.signIn): the reader signs in on lichess.org in their own browser, GEM
  Shell keeps the token, the Bugle never sees it (its requests name it: { secret: 'lichess' }). Signed in, the account's
  name shows, with Sign out (revoked at Lichess). The Lichess games themselves come next (the design's E2).
-->
<script setup lang="ts">
import { inject, onMounted, ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'

const sdk = inject<WidgetSdk>('widgetSdk')
/** 0.23.0: signed in or out (the games are asked again, or forgotten) */
const emit = defineEmits<{ (event: 'change', signedIn: boolean): void }>()
const LICHESS = 'lichess'
const account = ref<string | null>(null)
const known = ref(false)
const busy = ref(false)
const note = ref('')

/** The account the token belongs to (Lichess's /api/account), or none */
async function look(): Promise<void> {
  note.value = ''
  try {
    const status = await sdk?.secrets?.().status(LICHESS)
    if (!status?.set) { account.value = null; return }
    const r = await sdk!.networkFetch!('https://lichess.org/api/account', { headers: { Authorization: { secret: LICHESS, format: 'Bearer {}' } } as any })
    if (r.status === 401) {
      // Revoked at Lichess (or expired): forgotten here too
      await sdk?.secrets?.().delete(LICHESS)
      account.value = null
      note.value = 'Lichess no longer accepts this sign-in: sign in again.'
      emit('change', false)
      return
    }
    if (!r.ok) { note.value = `Lichess answered ${r.status}.`; return }
    const me = JSON.parse(await r.text()) as { username?: string }
    account.value = typeof me.username === 'string' ? me.username : '?'
  } catch (cause) {
    note.value = cause instanceof Error ? cause.message : String(cause)
  } finally {
    known.value = true
  }
}

async function signIn(): Promise<void> {
  if (!sdk?.signIn || busy.value) return
  busy.value = true
  note.value = 'Sign in on lichess.org in your browser, then come back here.'
  try {
    const r = await sdk.signIn(LICHESS)
    if (r.ok) { await look(); emit('change', true) }
    else note.value = r.reason === 'declined' ? '' : r.reason === 'timeout' ? 'The sign-in took too long: try again.' : (r.error ?? 'The sign-in didn’t work.')
  } finally {
    busy.value = false
  }
}

async function signOut(): Promise<void> {
  busy.value = true
  try {
    await sdk?.secrets?.().delete(LICHESS)
    account.value = null
    note.value = 'Signed out of Lichess.'
    emit('change', false)
  } finally {
    busy.value = false
  }
}

onMounted(look)
</script>

<template>
  <p v-if="sdk?.signIn && known" class="lichess-account" aria-live="polite">
    <template v-if="account">
      Signed in to Lichess as <strong>{{ account }}</strong> ·
      <button type="button" class="lichess-link" :disabled="busy" @click="signOut">Sign out</button>
    </template>
    <template v-else>
      Your Lichess account:
      <button type="button" class="lichess-link" :disabled="busy" @click="signIn">{{ busy ? 'Waiting for Lichess…' : 'Sign in' }}</button>
    </template>
    <small v-if="note" class="lichess-note">{{ note }}</small>
  </p>
</template>
