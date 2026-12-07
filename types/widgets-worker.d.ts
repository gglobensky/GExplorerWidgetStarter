// NEW (2026-12-06, GEM Shell's sdk.workers(); README "Work off the page: workers").

/**
 * A worker module, bundled on its own by the build into a string the widget carries in its index.js:
 *   import engine from './chess-worker.ts?gem-worker'
 *   export default { ..., compute: { engine } }
 * GEM Shell runs it off its page: sdk.workers().open('engine').call('bestMove', fen, 3).
 */
declare module '*?gem-worker' {
    const code: string
    export default code
}

/** What a worker module may import: its one way out, the network through GEM Shell. */
declare module 'gexplorer/worker' {
    export type WorkerResponse = {
        ok: boolean
        status: number
        statusText: string
        text(): Promise<string>
        json<T = unknown>(): Promise<T>
    }
    export const net: {
        /**
         * sdk.networkFetch's shape, relayed to the widget: its Network capability (consent, `{ secret }` headers, the
         * backend's checks and log). Rejects on an error status (the Error carries status / statusText), and with
         * "E_NO_NETWORK" when the widget has no Network capability. CHANGED (2026-12-06): a refusal carries its `code`
         * as sdk.networkFetch's does (E_SECRET_UNSET, E_SECRET_HOST, E_PERMISSION...): stop there, don't retry.
         */
        fetch(url: string, options?: { method?: string; headers?: Record<string, string | { secret: string; format?: string }>; body?: string }): Promise<WorkerResponse>
    }

    /**
     * NEW (GEM Shell 2026-12-06): your widget's own documents (sdk.configRead / configWrite), through GEM Shell. A job's
     * worker saves what it found with no copy of your widget on screen. Rejects with "E_STORE" (no documents here).
     */
    export const store: {
        read<T = unknown>(name: string): Promise<T | null>
        /** rejects with E_TOO_BIG over 32 MB (2026-12-07) */
        write(name: string, data: unknown): Promise<void>
    }

    /**
     * NEW (GEM Shell 2026-12-06): your widget's own reading of the user's files, through GEM Shell: exactly what your
     * widget may read (its Read capability: openListing, fsReadText, fsValidate, expandPath; Media: mediaInfo), its
     * consent and audit unchanged. Reading only (nothing written, moved or deleted; no picker: those want the user's
     * click, in your widget). Rejects with "E_FILES" when your widget lacks the capability, else as the call it relays.
     */
    export const files: {
        /**
         * A folder's entries, read whole (a listing opened, read by pages, closed: at most 100,000 rows), sorted by name,
         * folders first. exts: lowercase without the dot. consent: ask for access when it's denied (as openListing's).
         */
        list(path: string, options?: { exts?: string[]; showHidden?: boolean; consent?: boolean }): Promise<import('gexplorer/widgets').ListingEntry[]>
        /** A text file (sdk.fsReadText): its text and encoding. */
        readText(path: string, options?: { maxBytes?: number }): Promise<{ text: string; encoding: string }>
        /** What's at a path (sdk.fsValidate): { ok, exists, isDir, … }. */
        stat(path: string): Promise<{ ok: boolean; exists?: boolean; isDir?: boolean; [key: string]: unknown }>
        /** "%PROGRAMDATA%\Epic" made a real path (sdk.expandPath). */
        expand(text: string): Promise<string>
        /** Media details of files (sdk.mediaInfo; the Media capability): 500 paths a call at most. */
        mediaInfo(paths: string[]): Promise<import('gexplorer/widgets').MediaInfoItem[]>
    }

    /**
     * NEW (GEM Shell 2026-12-06): what a job kind declaring `worker` hands its module's `export async function
     * run(job: WorkerJob)`. The job stays GEM Shell's (its card, Stop, recovery); these forward to it. run returning
     * ends the job; a throw leaves its card asking for the user ("failed").
     */
    export interface WorkerJob<P = unknown, S = unknown> {
        /** what ensure() was given (plain data) */
        readonly params: P
        /** resumed after an interruption: what checkpoint() last saved; null otherwise */
        readonly state: S | null
        readonly title: string
        /** the user stopped it (the card's Stop, the widget removed): finish quickly, the worker ends 2 s later */
        readonly stopped: boolean
        readonly paused: boolean
        onStop(fn: () => void): () => void
        /** how far it got (kinds with recovery; plain data, at most 16 KB): saved at most every 2 s */
        checkpoint(state: S): void
        update(patch: { title?: string }): void
        /** the card's progress bar ("37 of 231"); null: none */
        progress(done: number | null, total?: number, label?: string): void
        attention(on: boolean): void
        /** the card gets Pause / Resume; <fn> is told */
        pausable(fn: (on: boolean) => void): void
        /**
         * to the widget (job.worker.onMessage), when it is on screen. Throws E_TOO_BIG over 32 MB (2026-12-07: GEM
         * Shell's cap on what a worker sends the page, roughly its JSON size): send a big result in parts
         */
        post(message: unknown): void
        end(): void
    }
}
