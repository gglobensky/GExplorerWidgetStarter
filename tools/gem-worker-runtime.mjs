// 'gexplorer/worker': what a widget's worker module may import (tools/widget.mjs, gem-worker; README "Work off the
// page: workers"). NEW (2026-12-06, GEM Shell's sdk.workers()).
//
// A worker runs in GEM Shell's compute worker (src/widgets/compute.worker.ts), which hands the module `gem`: the one
// way out. net.fetch has sdk.networkFetch's shape and goes through GEM Shell (the widget's Network capability: its
// consent, secrets, the backend's checks); the worker's own fetch, XMLHttpRequest, WebSocket... are removed.
/* global gem */
/**
 * NEW (2026-12-06): your widget's own documents (sdk.configRead / configWrite), through GEM Shell: a job's worker
 * saves what it found with no copy of your widget on screen.
 */
export const store = Object.freeze({
    /** The document <name> (null: none yet). */
    read: (name) => gem.store.read(name),
    write: (name, data) => gem.store.write(name, data),
})

/**
 * NEW (2026-12-06): your widget's own reading of the user's files (its Read capability; Media for mediaInfo), through
 * GEM Shell: list(path, { exts, showHidden, consent }), readText(path, { maxBytes }), stat(path), expand(text),
 * mediaInfo(paths).
 */
export const files = Object.freeze({
    list: (path, options) => gem.files.list(path, options),
    readText: (path, options) => gem.files.readText(path, options),
    stat: (path) => gem.files.stat(path),
    expand: (text) => gem.files.expand(text),
    mediaInfo: (paths) => gem.files.mediaInfo(paths),
})

export const net = Object.freeze({
    /** Like sdk.networkFetch: { ok, status, statusText, text(), json() }; rejects on an error status, as it does (a refusal with its code). */
    fetch: (url, options) => gem.fetch(url, options),
})
