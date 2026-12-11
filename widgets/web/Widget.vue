<script setup lang="ts">
// widgets/web/Widget.vue
//
// GEM WEB 0.1 (2026-12-08; claude/web-navigator-batch1-design.md section 10). GEM Navigator gives it a pane's web
// addresses (applyExternalCwd, with how the pane got there: go / back / forward); it shows them in a BROWSING surface
// (sdk.web().surface(el, { browse: true })) filling the pane, and tells GEM Shell where the page went:
//   - the page's history (WebSurface.onHistory: Chromium's list) is compared with the last one seen:
//       a new entry                         a new page: sdk.navigate(url)            (a step in the pane's history)
//       the same entry, another address     a replace: { replace: true }             (a redirect, the site's own,
//                                                                                     desktop / mobile: never a step)
//       the index moved to an entry seen    Back / Forward: { step: 'back' | 'forward' } (the mouse's own buttons, a
//                                                                                     site's Back: the pane steps too)
//   - a new page the page itself went to (a redirect by script: WebHistory.byPage): { leftByItself: true }, so GEM
//     Shell's Back skips the page that sent us on (2026-12-10; as Chrome: Back gets out of a redirecting page)
//   - GEM Shell's Back / Forward: the page's own Back / Forward when its neighbouring entry is that address (its scroll,
//     forms and state kept), else the address is loaded.
// The page is a native window over the widget: nothing of the widget can cover it. "Couldn't open this page" hides the
// page's frame (GEM Shell then suspends it) and shows the message in its place, with Retry.
// Its title, icon and connection go to GEM Shell's path bar and tab by themselves (the surface knows its pane).
import { inject, onBeforeUnmount, ref } from 'vue'
import type { WidgetSdk, WebSurface, WebHistory, WebLoaded } from 'gexplorer/widgets'

const sdk = inject<WidgetSdk>('widgetSdk')
const frame = ref<HTMLElement | null>(null)

const loading = ref(false)
const failure = ref<{ url: string; message: string } | null>(null)

let surface: WebSurface | null = null
let creating: Promise<boolean> | null = null
/** The address the page is at, as GEM Shell knows it (what we reported, or were given). */
let current = ''
/** The page's history list last seen (onHistory). */
let last: WebHistory | null = null
const offs: Array<() => void> = []

// ── Addresses ──

function isWeb(url: string): boolean {
    return /^https?:\/\//i.test(url)
}

/** Two addresses the same page (the fragment aside). */
function same(a: string | undefined, b: string | undefined): boolean {
    if (!a || !b) return false
    try {
        const x = new URL(a), y = new URL(b)
        x.hash = ''; y.hash = ''
        return x.href === y.href
    } catch { return a === b }
}

// ── The surface ──

function ensureSurface(url: string): Promise<boolean> {
    if (surface) return Promise.resolve(true)
    if (creating) return creating
    creating = (async () => {
        const web = sdk?.web?.()
        if (!web || !frame.value) { showFailure(url, "GEM Shell didn't give GEM Web its web pages."); return false }
        loading.value = true
        const s = await web.surface(frame.value, { url, browse: true, version: 'auto' })
        if (!s || (s as { ok?: boolean }).ok === false) {
            loading.value = false
            showFailure(url, (s as { error?: string })?.error ?? "This page can't be shown.")
            return false
        }
        surface = s as WebSurface
        current = url
        if (surface.onHistory) offs.push(surface.onHistory(onHistory))
        if (surface.onLoaded) offs.push(surface.onLoaded(onLoaded))
        offs.push(surface.onNavigate(() => cancelFailure()))   // NEW (2026-12-09): a new load: a failure waiting is dropped
        return true
    })().finally(() => { creating = null })
    return creating
}

onBeforeUnmount(() => {
    cancelFailure()
    for (const off of offs) off()
    surface?.dispose()
    surface = null
})

// ── GEM Navigator gives a location ──

async function applyExternalCwd(locator: string, opts?: { select?: string; step?: 'go' | 'back' | 'forward' }) {
    if (!locator || !isWeb(locator)) return
    if (surface && same(locator, current) && !failure.value) return   // already there (our own report coming back)
    failure.value = null
    if (!surface) {
        current = locator
        await ensureSurface(locator)
        return
    }
    const step = opts?.step
    const h = last
    // The page's own Back / Forward when its neighbouring entry is that address: the page as it was
    if (h && step === 'back' && h.index > 0 && same(h.entries[h.index - 1]?.url, locator)) {
        current = locator
        surface.back()
        return
    }
    if (h && step === 'forward' && h.index < h.entries.length - 1 && same(h.entries[h.index + 1]?.url, locator)) {
        current = locator
        surface.forward()
        return
    }
    current = locator
    loading.value = true
    const r = await surface.load(locator)
    if (!r.ok) {
        loading.value = false
        showFailure(locator, r.error ?? "This page can't be shown.")
    }
}

function getNavState() {
    return { cwd: current || null }
}

defineExpose({ applyExternalCwd, getNavState })

// ── The page moves: tell GEM Shell ──

function onHistory(h: WebHistory) {
    const prev = last
    last = h
    const now = h.entries[h.index]
    if (!now || !isWeb(now.url)) return
    if (same(now.url, current)) return   // where GEM Shell already is (our load, our Back / Forward)
    let options: { replace?: boolean; step?: 'back' | 'forward'; leftByItself?: boolean } = { replace: true }
    if (prev) {
        const prevNow = prev.entries[prev.index]
        if (prevNow && prevNow.id === now.id) options = { replace: true }   // the same entry, another address
        else {
            const was = prev.entries.findIndex(e => e.id === now.id)
            if (was >= 0) options = { step: was < prev.index ? 'back' : 'forward' }   // an entry seen: Back / Forward
            // a new entry: a new page. NEW (2026-12-10, Back past redirects): a new load the PAGE started (a script, a
            // timed redirect: not a click) means the page before sent us on by itself: GEM Shell's Back skips it
            else options = h.byPage && h.navSeq !== prev.navSeq ? { leftByItself: true } : {}
        }
    }
    current = now.url
    void sdk?.navigate?.(now.url, options)
}

function onLoaded(l: WebLoaded) {
    // CHANGED (2026-12-09): a load a newer one replaced (a Back during a load, a site's own redirects: it ends with
    // ConnectionAborted) is no failure, and the newer one is still loading
    if (l.superseded) return
    loading.value = false
    if (l.ok) { cancelFailure(); return }
    if (l.error === 'OperationCanceled') return   // cancelled: another page took its place
    // NEW (2026-12-09, Guillaume: the message flashed for half a second on Back, on the New York Times): the page's next
    // load often starts just after the old one ended aborted; the message waits FAILURE_GRACE_MS and goes if one does
    const url = current
    const message = l.certificate ? describeError('CertificateIsInvalid') : describeError(l.error)
    cancelFailure()
    failureTimer = setTimeout(() => { failureTimer = null; showFailure(url, message) }, FAILURE_GRACE_MS)
}

const FAILURE_GRACE_MS = 700
let failureTimer: ReturnType<typeof setTimeout> | null = null
function cancelFailure() {
    if (failureTimer) { clearTimeout(failureTimer); failureTimer = null }
}

// ── "Couldn't open this page" ──

function showFailure(url: string, message: string) {
    failure.value = { url, message }
}

function hostOf(url: string): string {
    try { return new URL(url).host } catch { return url }
}

function describeError(error: string): string {
    const host = hostOf(current)
    switch (error) {
        case 'HostNameNotResolved':
            return `GEM Web couldn't find ${host}. Check the address, or your connection.`
        case 'Disconnected': case 'CannotConnect': case 'ConnectionAborted': case 'ConnectionReset':
            return `GEM Web couldn't connect to ${host}. Check your internet connection.`
        case 'Timeout':
            return `${host} took too long to answer.`
        case 'CertificateCommonNameIsIncorrect': case 'CertificateExpired': case 'ClientCertificateContainsErrors':
        case 'CertificateRevoked': case 'CertificateIsInvalid':
            return `${host} couldn't prove it is ${host}: someone may be pretending to be it. GEM Web stopped there.`
        case 'ServerUnreachable':
            return `${host} can't be reached right now.`
        default:
            return `GEM Web couldn't open this page${error ? ` (${error})` : ''}.`
    }
}

async function retry() {
    const url = failure.value?.url || current
    failure.value = null
    if (!surface) { await ensureSurface(url); return }
    loading.value = true
    surface.reload()
}
</script>

<template>
    <div class="gem-web">
        <div class="loading-line" :class="{ on: loading }" aria-hidden="true"></div>
        <div v-show="!failure" ref="frame" class="page"></div>
        <div v-if="failure" class="failure" role="alert">
            <p class="failure-title">Couldn't open this page</p>
            <p class="failure-text">{{ failure.message }}</p>
            <p class="failure-address">{{ failure.url }}</p>
            <button type="button" class="failure-retry" @click="retry">Retry</button>
        </div>
    </div>
</template>

<style scoped>
.gem-web {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
}

/* The loading line: always its 2px (the page doesn't move when it shows) */
.loading-line {
    flex: 0 0 2px;
    background: transparent;
}

    .loading-line.on {
        background: linear-gradient(90deg, transparent, var(--gex-accent, #4ea1ff), transparent);
        background-size: 40% 100%;
        background-repeat: no-repeat;
        animation: gem-web-loading 1.1s linear infinite;
    }

@keyframes gem-web-loading {
    from { background-position: -40% 0; }
    to { background-position: 140% 0; }
}

@media (prefers-reduced-motion: reduce) {
    .loading-line.on {
        animation: none;
        background: var(--gex-accent, #4ea1ff);
        opacity: 0.6;
    }
}

.page {
    flex: 1 1 auto;
    min-height: 0;
    position: relative;
}

.failure {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    padding: 2em;
    text-align: center;
}

.failure-title {
    margin: 0;
    font-size: 1.2em;
    font-weight: 600;
}

.failure-text {
    margin: 0;
    max-width: 36em;
    line-height: 1.4;
}

.failure-address {
    margin: 0;
    max-width: 36em;
    opacity: 0.7;
    font-size: 0.9em;
    overflow-wrap: anywhere;
}
</style>
