// types/widgets-sdk.d.ts
// Public API surface for GExplorer widget development.
// Copy this file into your widget project's types/ folder.

import type { Component, ComputedRef, Ref } from 'vue'

declare module 'gexplorer/widgets' {

    // ── Capability-gated SDK ───────────────────────────────────────────────
    // Injected by WidgetHost. Never import an app SDK instance directly — use:
    //
    //   import { inject } from 'vue' // or /runtime/vue.js
    //   import type { WidgetSdk } from 'gexplorer/widgets'
    //
    //   const sdk = inject<WidgetSdk>('widgetSdk')
    //
    // The SDK is capability-gated by the widget's entry.ts declaration.
    // Low-level P2P/mesh/EDHT internals are intentionally not public.

    export type WidgetSdk = {
        widgetType?: string

        // Always available / utility
        fsValidate?: (path: string) => Promise<{
            ok: boolean
            exists?: boolean
            isDir?: boolean
            error?: string
        }>
        /**
         * Where the junction / symbolic link at `path` points (one level, as Explorer shows it), and
         * whether the target exists. Reads the link only: never a prompt. Not .lnk shortcuts.
         */
        fsLinkTarget?: (path: string) => Promise<{ isLink: boolean; target: string | null; targetExists: boolean | null; targetIsDir: boolean }>

        configRead?: <T = any>(name: string) => Promise<T | null>
        configWrite?: (name: string, data: any) => Promise<void>

        fsWatch?: (path: string, onChange: () => void) => () => void

        shortcutsProbe?: (paths: string[]) => Promise<Record<string, string>>

        authorizeFileRefs?: (
            sourceWidgetType: string,
            sourceWidgetId: string,
            payload: any,
            caps?: string[]
        ) => Promise<{ ok: boolean; reason?: string }>

        /**
         * The new names Power Rename would give (nothing is renamed). matchPattern: a regex on the name without its
         * extension (options.includeExtension: the whole name); '' = all, replacePattern replacing the whole name.
         * replacePattern tokens (2026-11-12): {fs:name} (no extension) {fs:ext} (no dot: jpg) {fs:filename}
         * {fs:parent} {fs:date_created[:format]} {fs:date_modified[:format]} (format: y M d H m s, digits, space
         * - _ . ; default yyyy-MM-dd) {counter} {meta:<group>:<field>}; {{ and }} are a literal brace. With a
         * matchPattern, $1 ... are its groups; a $ in a token's value stays a $. Without includeExtension the
         * original extension is added after the result.
         */
        renamePreview?: (
            files: string[],
            matchPattern: string,
            replacePattern: string,
            options?: RenamePreviewOptions
        ) => Promise<RenamePreviewResult[]>

        openEntry?: (entry: any) => Promise<void>
        openFolder?: (entry: any) => Promise<void>
        /**
         * Shows a file in a GExplorer pane: selected, scrolled into view, the keyboard on the list. Where: the
         * focused GExplorer pane, else the tab goes to the file's folder (as navigation does); newTab: a folder
         * tab of its own (one already showing that folder is reused). Only right after the user's own click or
         * key press in this widget: otherwise refused ('no-gesture') and written to the security log. A folder
         * path shows that folder selected in its parent. 'not-found': nothing at that path.
         */
        reveal?: (path: string, options?: { newTab?: boolean }) => Promise<{ ok: true } | { ok: false; reason: 'no-gesture' | 'not-found' | 'not-a-file' }>
        /**
         * 2026-10-30 ('Geolocation' declared): the user's CITY, never this computer's position: its name, region,
         * country and the city's own coordinates (offline from GeoNames). Only right after the user's own click or key
         * press in this widget, and with their consent (the shell's dialog). Rejects with an Error whose `code` is
         * a GeolocateErrorCode; on 'os-off' the shell itself offers the system's location settings.
         */
        geolocate?: () => Promise<GeoCity>
        /**
         * 2026-12-07 (entry.ts `signIns` and `Network` declared): "Sign in with…" a site. Only right after the user's own
         * click or key press in this widget: GEM Shell's box asks, then the user's own browser opens at the site, where
         * they sign in; the site's token is kept as your widget's secret `name` (every copy of your widget), sent in
         * your requests as any secret (`headers: { Authorization: { secret: name, format: 'Bearer {}' } }`), never seen
         * by you. Signed in: `sdk.secrets().status(name)` says `kind: 'oauth'`, its scopes and expiry. Sign out:
         * `sdk.secrets().delete(name)` (revoked at the site when you declared how). README "Signing in to a site".
         */
        signIn?: (name: string) => Promise<SignInResult>
        /**
         * 2026-11-01 ('AppLinks' declared, with `links`): an installed app's links (steam://rungameid/620...).
         *   const r = await sdk.appLinks!().open('steam://rungameid/620')   // straight from a click or key press
         * open: only right after the user's own click or key press in this widget; only a link matching one of
         * the TEMPLATES declared for its scheme (GEM Shell 2026-11-03: "steam://rungameid/{id}", nothing added after
         * the id); the user is asked once per scheme and set of templates (the shell's consent dialog, naming the
         * app and listing them). Some schemes are never opened (http(s), file, ms-*, search-ms...: openUrl / openPath).
         * available(scheme): an app on this computer opens that declared scheme's links (no prompt, nothing opened).
         */
        appLinks?: () => WidgetAppLinks
        /**
         * 2026-11-12 ('Web' declared, with `domains` and / or `userAdded: true`): a site's pages as it serves them, in a
         * frame kept over an element of yours (README "A web page in your widget").
         *   const s = await sdk.web!().surface(frameEl, { url: 'https://www.lemonde.fr/' })
         *   if (!('ok' in s)) s.onNavigate(url => ...)
         * One consent per domain (its subdomains included); addDomain only right after the user's click or key press.
         */
        web?: () => WidgetWeb
        /**
         * 2026-11-22 ('PageData' declared with your `rules`): a site's own page data, read by GEM Shell with your rules,
         * signed in as your widget is, handed to you as items (README "Page data").
         *   const yt = sdk.pageData!('youtube')
         *   const r = await yt.read('subscriptions')            // { ok, items: { channel: [...] }, at, cached, problems }
         *   if (!r.ok && r.reason === 'needs-update') ...        // the site changed: your rules need a fix
         * One consent per site, worded from your rules. Cached for each page's `fresh` minutes (default 30); paced: one
         * read at a time, 8 s apart, 300 a day per site.
         */
        pageData?: (site: string) => WidgetPageData
        /**
         * 2026-11-01 ('Apps' declared): the programs installed on this computer, read-only, and starting a Microsoft
         * Store app (an Xbox game) by its id.
         *   const r = await sdk.installedApps!().list()                 // asks the user once
         *   if (r.ok) for (const app of r.apps) console.log(app.name, app.publisher, app.installLocation)
         *   await sdk.installedApps!().launch('Microsoft.4297127D64EC6_8wekyb3d8bbwe!Minecraft')   // from a click
         * list: the desktop programs (Windows' uninstall entries: system components and updates left out), cached
         * 2 minutes ({ refresh: true }: now). A folder in it gives no file access: ask for Read as for any folder.
         * Store apps aren't listed yet: find the ones you know (a game's MicrosoftGame.config) and launch them.
         * launch: only right after the user's own click or key press in this widget; the user is asked once per app,
         * with the name Windows shows for it; 'not-installed' when Windows doesn't know that app id.
         */
        installedApps?: () => WidgetInstalledApps
        /**
         * GEM Shell 2026-11-06 ('Terminal' declared): console sessions, the strongest permission there is (a console
         * runs any command as the user). README "A console".
         *   const t = sdk.terminal!()
         *   const s = await t.shells()                                  // ids and names, never paths; asks nothing
         *   const r = await t.open({ shell: 'pwsh', cwd: 'C:\\Users\\me', cols: 80, rows: 24 })   // from a click
         *   if (r.ok) { r.session.onData(d => term.write(d)); term.onData(d => r.session.write(d)) }
         *   const release = t.captureKeys(termElement)                  // Ctrl+C, Ctrl+R, Esc… reach you there
         * open: only right after the user's own click or key press in this widget; the user is asked once (and asked
         * again before Allow). sessions(): this copy's live sessions, after a remount (session.replay() gives the last
         * output to draw again). Moving a session to a folder: session.cd(path) ONLY (GEM Shell quotes the folder for
         * that shell and types it while the session waits at its prompt: 'busy' otherwise); never write a path into a
         * session yourself. Output carries OSC 133;A (the prompt starts) and OSC 9;9;"<folder>" (where the shell is),
         * genuine: GEM Shell drops every other folder or prompt mark and OSC 52 (clipboard). Copy with
         * clipboardSetText on a gesture. Links in the output: open them with openUrl on the user's click only.
         * Sessions keep running while you're hidden; while one runs something, the tray shows a card with Stop.
         */
        terminal?: () => WidgetTerminal
        /**
         * GEM Shell 2026-11-06 ('Performance' declared; the process list and following a process: 'Processes' too): the
         * computer's resources, read-only. info(); watch({ sets, intervalMs, pid? }, onSample) → a watch (change, stop,
         * onSample, onEnded). Asked the first time (no click needed). The backend reads only what some watch shows:
         * stop or narrow yours when you show less. README "The computer's resources".
         */
        monitor?: () => WidgetMonitor
        /**
         * GEM Shell 2026-11-07 ('Develop' declared): GEM Forge's own; GEM Shell refuses it to every other widget.
         * build(files) compiles and bundles a project's files into a widget's bundle (never run).
         */
        dev?: () => WidgetDev
        /**
         * GEM Shell 2026-11-15: parts other widgets provide for a point in your entry.ts `consumes` (WidgetConsume).
         * list(point) → the providers (built-ins first, with their static props); mount(el, point, provider) → the
         * part drawn by GEM Shell over el (an element of your own box or window: it follows el, clipped to your box,
         * your menus above it) and a typed handle. Never in your own component tree.
         * GEM Shell's points ('shell.terminal', GEM Console's): the part runs AS YOU, your grants (Terminal declared;
         * its consoles are yours), the point's calls only. A provider the user installed (not shipped with GEM Shell)
         * is asked about once, right after your user's click (E_ASK until then), and again for another build of it.
         * A widget's own points ('gem.clock.contribution'): the part runs AS ITS PROVIDER (GEM Shell 2026-11-28): its
         * own code, grants and saved data; nothing of yours is lent, so no question is asked. Each provides entry has an
         * id: list() gives one entry per id, mount(el, point, provider, id) draws it (WidgetPartHandle: display-only).
         * To provide one: entry.ts `provides` (WidgetProvide).
         */
        parts?: () => WidgetParts
        /**
         * 2026-10-30: the values of the settings this widget declares (entry.ts `settings`), which the user sets on its
         * page in GEM Shell's Settings (drawn by the shell). One set for every copy of the widget. Only for widgets
         * declaring settings. Same object on every call.
         */
        settings?: () => WidgetSettings
        /**
         * GEM Shell 2026-11-18: true in Appearance's preview, the copy of your widget shown on its stage while the user
         * customizes its look (owner appearance-preview_<type>). Reads, media, your view and state, menus and questions
         * work there; what would change something outside your box (opening, navigating, writing, moving, deleting,
         * messaging, jobs, the network…) rejects with code 'E_PREVIEW': catch it like any refusal. Show sample content
         * there if you have none to show (a player's example playlist). entry.ts `preview.config` (WidgetPreviewDecl)
         * gives the preview copy its own starting config. Explorers and instance: 'global' widgets aren't previewed.
         */
        inPreview?: () => boolean
        /**
         * NEW (GEM Shell 2026-11-22): which preview you are in: 'appearance' (Appearance's stage), 'catalog' (Add
         * widget: show what you are; sample content if you have none), 'removed' (Add widget ▸ Removed: a removed copy
         * with ITS OWN data, read-only: show it plainly, it's how the user sees what that copy kept). null: placed.
         */
        previewKind?: () => 'appearance' | 'catalog' | 'removed' | 'skins' | null   // CHANGED (GEM Shell 2026-11-27): 'skins', the Widget skins page's stage
        /**
         * NEW (GEM Shell 2026-11-22): THIS COPY'S OWN DATA, KEPT BY GEM SHELL. Use it for anything you keep per copy
         * (a board's notes, a page not sent yet) instead of configRead / configWrite under names you make up: it costs
         * you nothing more, and GEM Shell then knows what belongs to which copy:
         *   - a copy the user removes keeps its data: Add widget ▸ Removed shows it (your widget itself, previewKind
         *     'removed', reading that data), and the user places it again with its data, or deletes it for good;
         *   - live(name, init) gives one live document for every holder in the page (two copies showing the same notes
         *     edit the same object: nothing to merge), saved shortly after each changed(), flushed when the page hides,
         *     and caught up when the window comes back if another window saved a newer one;
         *   - of(id) reaches another copy of your widget (copies() lists those placed now, with their place's name).
         * configRead / configWrite stay for what all your copies share. In a preview nothing is written.
         *   const notes = sdk.instanceData!().live('notes', () => ({ items: [] as string[] }))
         *   await notes.ready
         *   notes.value.value.items.push('Milk'); notes.changed()
         *   onBeforeUnmount(() => notes.release())
         */
        instanceData?: () => WidgetInstanceData
        /**
         * 2026-10-31: GEM Shell's file preferences, set by the user in Settings ▸ Files & drives, for every widget
         * alike: show hidden files, show protected system files. Read-only and reactive: watch it and list again
         * (pass them to openListing's filter: showHidden / showProtected). Absent on older shells. Same object on
         * every call.
         */
        prefs?: () => Readonly<WidgetShellPrefs>
        /**
         * GEM Shell 2026-11-06: the OS GEM Shell runs on, from its backend (the browser's user agent isn't reliable in
         * GEM Shell's web view). No capability. Absent on older shells.
         */
        platform?: () => 'win32' | 'darwin' | 'linux'
        /**
         * Where this widget sends the user (the runAction prop they replaced is gone). Each resolves to { ok: true } or
         * { ok: false, reason: 'no-gesture' | 'not-on-screen' | 'bad-argument' }.
         *   navigate   a place: one location (a folder, a hub "home:", a sys: page) or 2-4 folders side by side
         *              (an array). One folder: the focused GExplorer pane, else the whole tab (the GExplorer
         *              itself: its own pane). A page or folders side by side a pane would have taken: the user
         *              is asked (this whole tab, or its tab); a split tab with no pane focused: asked too (a pane,
         *              the whole tab, its tab). In the file dialog: the dialog (one folder only). newTab: its tab
         *              (one already showing that place is reused); replace: no new history entry.
         *   openPath   opens a file or a program with the system (a program needs this widget's Exec grant); in the
         *              file dialog, picks the file.
         *   openUrl    a web link in the user's browser: the user is always asked first, naming this widget.
         *   setView    saves a patch of this placement's view settings (a plain object, at most 8 KB of JSON).
         *              { save: false } (2026-10-27): shows it without saving it: the host's menus and buttons
         *              agree with what the widget shows (a layout it chose itself), nothing is written now;
         *              it is kept if a later setting is saved.
         * navigate, openPath and openUrl only right after the user's own click or key press in this widget
         * (the GExplorer moving its own view to a folder excepted, and, GEM Shell 2026-11-06, a `role: 'navigable'`
         * widget placed in a hub's grid moving its own pane to a folder); otherwise refused and written to the
         * security log.
         * openFolder(entry) goes to the folder; openEntry(entry) opens a file (gesture rule) or goes to the
         * folder a shortcut leads to.
         */
        /**
         * NEW (GEM Shell 2026-12-08, GEM Navigator): `step`, for a widget that follows its pane (a browser): your page went
         * back / forward by itself (the mouse's own buttons, a site's Back): GEM Shell steps the pane's history when its
         * neighbouring entry is that place, else goes there as any navigate.
         */
        /**
         * NEW (GEM Shell 2026-12-10): `leftByItself`, for a widget that follows its pane (a browser): the place you are
         * leaving sent you on by itself (a page's redirect by script, not the user's click: WebHistory.byPage). GEM
         * Shell's Back then skips that place, as Chrome does, so Back gets out of a page that redirects every time.
         */
        navigate?: (to: string | string[], options?: { newTab?: boolean; replace?: boolean; step?: 'back' | 'forward'; leftByItself?: boolean }) => Promise<WidgetViewResult>
        openPath?: (path: string) => Promise<WidgetViewResult>
        openUrl?: (url: string, options?: { title?: string }) => Promise<WidgetViewResult>
        setView?: (patch: Record<string, unknown>, options?: { save?: boolean }) => Promise<WidgetViewResult>

        // Read cap
        /**
         * A whole small text file: { text, encoding }. Decoded by the host: a byte order mark,
         * else UTF-8, else the system's ANSI code page (encoding: 'utf-8', 'utf-8-bom',
         * 'utf-16le', 'utf-16be', 'cp1252'...). maxBytes: default 2 MB, at most 8 MB; a larger
         * file fails, never cut short. A protected folder asks for administrator rights once.
         * Rejects with an Error whose `code` is E_NOT_FOUND, E_IS_FOLDER, E_TOO_LARGE,
         * E_ACCESS_DENIED, E_NEEDS_ELEVATION, E_ELEVATION_DECLINED or E_READ_FAILED.
         */
        fsReadText?: (path: string, opts?: { maxBytes?: number }) => Promise<{ text: string; encoding: string }>
        /**
         * GEM Shell 2026-11-05 (H4b). Read capability. SHA-256 and MD5 of one file (one read for both; ask for one
         * with sha256 / md5: false), progress as it reads (bytes, total; -1: unknown): { result, cancel() }. result
         * resolves { sha256?, md5?, stopped } (stopped: cancelled) or rejects with an Error whose `code` is E_NOT_FOUND,
         * E_IS_FOLDER, E_BUSY (4 at a time per widget), E_ACCESS_DENIED, E_ELEVATION_DECLINED, E_READ_FAILED. A file
         * in a protected folder asks for administrator rights there once. Older GEM Shell: absent.
         */
        fsHash?: (path: string, opts?: { sha256?: boolean; md5?: boolean; onProgress?: (done: number, total: number) => void }) => FsHashRun
        /**
         * GEM Shell 2026-11-05 (H4b). Metadata capability. Properties of items, one per path, in order: size, size on
         * disk, dates, attributes, link; a single path also gets its owner and permissions. Never prompts (a
         * protected item: `limited`). A folder's size: not yet (the indexer, later: folderSize stays null).
         */
        fsProperties?: (paths: string[]) => Promise<FsPropertiesItem[]>
        /**
         * GEM Shell 2026-11-05 (H4b). Write capability. Read-only (files) and hidden (Windows) of one item: a Write
         * grant on it is asked once ("This file" suggested); refused by its own permissions: GEM Shell offers
         * "Retry as administrator". Rejects with an Error whose `code` is E_PERMISSION, E_NOT_FOUND, E_UNSUPPORTED,
         * E_ACCESS_DENIED, E_ELEVATION_DECLINED or E_FAILED.
         */
        fsSetAttributes?: (path: string, attrs: { readOnly?: boolean; hidden?: boolean }) => Promise<void>
        /**
         * GEM Shell 2026-11-13 (drive properties). Metadata capability. The drive holding a path (any path on it):
         * name, type, file system, space, partition, device, BitLocker (read-only), whether GEM Shell can rename it
         * (`canLabel`, `labelRules`) and the OS's tools for it (`tools`). Never prompts. Rejects with an Error whose
         * `code` is E_NOT_FOUND (no drive there) or E_FAILED. Older GEM Shell: absent.
         */
        fsVolumeInfo?: (path: string) => Promise<FsVolumeInfo>
        /**
         * GEM Shell 2026-11-13 (drive properties). Write capability. Renames the drive at its root ("C:\"; "" removes
         * the name). Asks once for a Write grant on the drive itself ("This drive only": nothing in it); Windows
         * refusing without administrator rights: GEM Shell offers "Retry as administrator". Check the name against
         * `labelRules` first. Rejects with an Error whose `code` is E_BAD_LABEL (message: what its file system
         * refuses), E_PERMISSION, E_CANCELLED (the user kept the name), E_UNSUPPORTED, E_ACCESS_DENIED,
         * E_ELEVATION_DECLINED, E_BAD_REQUEST (not a drive's root) or E_FAILED. Every drive list gets the new name
         * (`drives:changed`). Older GEM Shell: absent.
         */
        fsSetVolumeLabel?: (root: string, label: string) => Promise<void>
        /**
         * GEM Shell 2026-11-13 (drive properties). Metadata capability. Opens the OS's own tool for a drive, one of
         * fsVolumeInfo's `tools`: 'cleanup' (Disk Cleanup) or 'optimize' (Optimize Drives: defragments a hard disk,
         * trims an SSD). Only right after the user's own click or key press in this widget (rejects otherwise, in the
         * security log). Windows may ask for administrator rights itself. Stand-ins until GEM Shell has its own.
         * Older GEM Shell: absent.
         */
        volumeTool?: (path: string, tool: 'cleanup' | 'optimize') => Promise<void>
        /**
         * GEM Shell 2026-11-05 (H4c). Metadata capability. Who may do what with one item: owner, rows (explicit and
         * inherited), your own access, what its drive can do (features). Never prompts. Rejects with an Error whose
         * `code` is E_NOT_FOUND, E_ACCESS_DENIED or E_READ_FAILED. Older GEM Shell: absent.
         */
        fsPermissions?: (path: string) => Promise<FsPermissions>
        /**
         * GEM Shell 2026-11-05 (H4c). Permissions capability. Changes them in one call: `entries` replace the item's
         * explicit rows; `ownerId`, `inherit` (Windows), `unixMode` (Linux). The Permissions grant is asked on the
         * item's folder once; GEM Shell asks before a risky change and offers "Retry as administrator". Rejects with
         * an Error whose `code` is E_CANCELLED (the user kept them), E_PERMISSION, E_NOT_FOUND, E_UNSUPPORTED,
         * E_BAD_REQUEST, E_ACCESS_DENIED, E_INVALID_OWNER (H4c-4: Windows refused the owner, administrator rights
         * declined or not offered; `part`: 'owner'), E_ELEVATION_DECLINED or E_FAILED. Nothing is written when it
         * fails (one write). Risks accepted through confirmPermissionChange aren't asked again.
         */
        fsSetPermissions?: (path: string, change: FsPermissionsChange) => Promise<void>
        /**
         * GEM Shell 2026-11-05 (H4c). Permissions capability. People and groups whose name holds <query>: the
         * built-in ones, this computer's, then the domain's when the PC is joined (directoryUnreachable: it didn't
         * answer in time). An empty query: the built-in ones. The grant is asked on <forPath> the first time.
         */
        searchPrincipals?: (query: string, forPath: string, limit?: number) => Promise<{ items: FsPrincipal[]; directoryUnreachable: boolean }>
        /** GEM Shell 2026-11-05 (H4c). Permissions capability. A typed name ("DOMAIN\\name", "Everyone") as a principal; null: unknown. */
        resolvePrincipal?: (name: string, forPath: string) => Promise<FsPrincipal | null>
        /**
         * GEM Shell 2026-11-05 (H4c-4). Permissions capability. GEM Shell's risk question NOW, for a draft the user
         * just changed (<change>: the whole draft, as fsSetPermissions would get it): true, go on (no risk, or
         * accepted: Save won't ask again for it); false, the user kept them: undo that LAST choice only. The
         * Permissions grant is asked first (once). Rejects with an Error whose `code` is E_PERMISSION. Nothing written.
         */
        confirmPermissionChange?: (path: string, change: FsPermissionsChange) => Promise<boolean>
        /**
         * 2026-11-01: a path with folder variables made a real one ("%PROGRAMDATA%\\Epic", "%APPDATA%\\CurseForge",
         * "~/x" on Linux): the known folder variables only. As given when there are none. Read capability.
         */
        expandPath?: (text: string) => Promise<string>
        /**
         * Paged listing of a folder (sorted and filtered by the backend) or of a
         * VFS path. Starts loading at once; close() it (useListing does) when done.
         */
        openListing?: (path: string, options?: OpenListingOptions) => ListingSource

        // Write cap
        /** Creates an absolute physical folder, or a widget-VFS folder from an explicit/relative VFS path. */
        fsMkdir?: (path: string) => Promise<void>
        /**
         * Write cap (2026-10-29). Creates a new folder in parentDir under the next free name ("New folder",
         * "New folder (2)"...: the host picks it, as GEM Shell's New Folder) and resolves with its path; asks
         * for the Write grant there first when missing. Real folders only (not your VFS).
         */
        fsNewFolder?: (parentDir: string) => Promise<string>
        /**
         * Write cap. Writes a whole text file (UTF-8; bom: true starts it with a byte order
         * mark). overwrite false (the default): fails when the file exists. Rejects on failure.
         * After ui().saveFile() the widget already holds write consent there: pass overwrite: true
         * (the user confirmed replacing an existing file in the dialog).
         */
        fsWriteText?: (path: string, text: string, opts?: { overwrite?: boolean; bom?: boolean }) => Promise<void>
        /**
         * NEW (GEM Shell 2026-11-05). Write cap. Writes a whole binary file (a picture you saved): a Uint8Array, an
         * ArrayBuffer or a Blob (canvas.toBlob), at most 256 MB. overwrite false (the default): fails when the file
         * exists. The grant asked is for the file itself (a file picked in ui().saveFile, or handed to a picture
         * editor, is granted alone: no prompt). Rejects on failure.
         */
        fsWriteBytes?: (path: string, data: Uint8Array | ArrayBuffer | Blob, opts?: { overwrite?: boolean }) => Promise<void>
        /**
         * NEW (GEM Shell 2026-11-05). Read cap. A whole file's bytes as a Blob (`type`: its MIME type). maxBytes:
         * default 64 MB, at most 256 MB (rejects, code E_TOO_LARGE). A file in a protected folder asks for
         * administrator rights there once. A picture to show: `URL.createObjectURL(blob)` (GEM Shell's pages show
         * blob: and data: pictures, not a loopback stream's); your canvas stays readable. Rejects with an Error
         * whose `code` says why (E_NOT_FOUND, E_IS_FOLDER, E_TOO_LARGE, E_ACCESS_DENIED...).
         */
        fsReadBytes?: (path: string, opts?: { maxBytes?: number; type?: string }) => Promise<Blob>
        /**
         * Copy / move files and folders. `to` is the full destination path of each
         * item (folder + name), never just the folder. Nothing is replaced: a taken
         * name gets a new one from the app naming pattern ("a (2).txt"); a copy onto
         * its own path makes a duplicate, a move onto its own path does nothing.
         * Shows the progress dialog for long jobs and a snackbar for renames and
         * failures; rejects if any item failed.
         */
        fsCopy?: (items: Array<{ from: string; to: string }>) => Promise<void>
        fsMove?: (items: Array<{ from: string; to: string }>) => Promise<void>
        /**
         * Read + Write caps. Copy / move a selection reference (any size, e.g. a
         * 'gex/file-selection' drop) from sourceDir into targetDir: one job, with
         * the same dialog, snackbar and Undo as fsCopy / fsMove.
         */
        fsTransfer?: (operation: 'copy' | 'move', selection: SelectionRef, sourceDir: string, targetDir: string, count: number) => Promise<unknown>
        /**
         * Read cap. The files of a 'gex/file-refs' or 'gex/file-selection' drop (a
         * selection resolved by the backend; rejects with code E_TOO_MANY above max,
         * default 10,000).
         */
        resolveDropRefs?: (payload: GexDnDPayload, max?: number) => Promise<FileRefData[]>
        /**
         * Read cap. Starts an OS drag of these items, as this widget (same
         * arguments as the old free startNativeDrag, now deprecated).
         * options.payload: what a drop inside GEM Shell receives ({ type, data }, e.g.
         * { type: 'gex/file-refs', data: refs }). The host adds the source (this widget
         * instance) and clears it when the drag ends: no setActiveDragPayload any more.
         */
        startNativeDrag?: (
            source: string[] | { selection: SelectionRef; count?: number },
            preview: { label: string; icon?: string; count?: number },
            callbacks: {
                onDragOver: (x: number, y: number) => void
                onDragLeave: () => void
                onDrop: (x: number, y: number) => void
                onExternalResult?: (effect: string) => void
            },
            x: number,
            y: number,
            options?: { cwd?: string; entries?: any[]; payload?: OwnedDragPayload }
        ) => Promise<{ cleanup: () => void; resolvedPaths: string[]; started: boolean }>
        /**
         * This widget instance's lifecycle, bound to the instance by the host
         * (replaces createLifecycle(ownerId)). Same object on every call.
         */
        lifecycle?: () => WidgetLifecycle
        /**
         * Messaging between widget instances, sent as this instance (replaces
         * createWidgetMessaging(sourceId)). A new handle per call: cleanup() it.
         */
        messaging?: () => ScopedMessaging
        /**
         * This instance's audio (the host's audio rack, bound to the instance: replaces
         * useAudio()). Handles are released when the instance unmounts, unless a background
         * job holds them (jobs().ensure(...).hold(handle)). Same object on every call.
         */
        audio?: () => WidgetAudio
        /**
         * This instance's videos (the host's video rack, 2026-10-25): <video> elements GEM Shell
         * owns, shown in the widget with <gex-video-surface :video="handle">. A video held by a
         * background job (jobs().ensure(...).hold(handle)) keeps playing, parked in the shell, while
         * the widget is unmounted, and the remounted widget gets the same element back with
         * find(key), still playing. Unheld videos are released when the instance unmounts.
         * At most 2 videos live at once across all widgets. Same object on every call.
         */
        video?: () => WidgetVideo
        /**
         * This instance's background jobs: kinds declared in entry.ts `jobs`. A job outlives
         * the instance unmounting (its card shows in the operations tray meanwhile) and ends
         * with the instance's removal, the card's Stop, end(), or GEM Shell closing.
         * Same object on every call.
         */
        jobs?: () => WidgetJobs
        /**
         * NEW (GEM Shell 2026-12-06): your own computation off GEM Shell's page (README "Work off the page:
         * workers"): workers running your entry.ts `compute` modules. Present when you declare `compute`; no
         * capability. At most 2 live at once; a call answers within 60 s or the worker is ended (E_TIMEOUT).
         * Workers end with your instance. Same object on every call.
         */
        workers?: () => WidgetWorkers
        /**
         * This instance's message boxes and snackbars (examples: WidgetUi below). The host titles
         * a box with the widget's name ("Local Player — Clear the queue?") and shows the name
         * before a snackbar's text. Boxes open only while the instance is on screen, one at a
         * time, and close when it unmounts. Same object on every call.
         */
        ui?: () => WidgetUi
        /**
         * NEW (GEM Shell 2026-11-05). Your own window, when GEM Shell runs your widget in one (the window context: a
         * picture editor opened by "Edit picture", `role: 'picture-editor'`); null anywhere else. README "A picture
         * editor". Same object on every call.
         */
        window?: () => WidgetWindow | null
        /**
         * GEM Shell 2026-12-07: a file the user hands this placed copy: a picture editor (role 'picture-editor') placed
         * in a hub's grid hears "Edit picture" ▸ On the <hub>. What it gets is a window's `opened` ({ kind, path, name,
         * needsElevation }): that file only, read and written while GEM Shell runs. A file handed before you listen is
         * heard when you do. Returns: stop listening (on unmount).
         *   onBeforeUnmount(sdk.onHandOff?.(o => openPicture(o)) ?? (() => {}))
         */
        onHandOff?: (fn: (opened: WidgetWindowOpen) => void) => () => void
        /**
         * NEW (GEM Shell 2026-11-05, P4b). Text in a picture, recognised on this computer (Windows' own recognition:
         * nothing leaves the computer). No capability: your own pixels. recognize(png, { language }): the text, its
         * lines and words (boxes in the picture's pixels); no language: the user's choice (Settings ▸ Pictures), else
         * their Windows languages. Rejects with an Error whose `code` is a TextErrorCode. One recognition at a time
         * for all of GEM Shell (the next waits). For zones over a picture: the ink kit's readInkText. README
         * "Text in a picture". Same object on every call.
         */
        text?: () => WidgetText
        /**
         * NEW (2026-10-28): the keys of this widget's own commands (entry.ts commands, by their short id), for
         * text that isn't a button's tooltip: a canvas, a status line, "press Space to...". Buttons use
         * v-gex-command instead (see WidgetCommandDecl). Read-only: the user binds keys in Keyboard shortcuts.
         *   const keys = sdk.keys!()
         *   const playKeys = ref(keys.of('play-pause'))            // ['Space']
         *   onUnmounted(keys.onChange(() => { playKeys.value = keys.of('play-pause') }))
         * Same object on every call; onChange's handlers stop with the instance.
         */
        keys?: () => WidgetKeys
        /**
         * Network cap. This instance's secrets (API tokens...): the user types one in a frame the
         * page can't read, the host stores it protected and adds it to requests that name it, for
         * the hosts it was saved for, over https; the widget never gets the value:
         *   const { saved } = await sdk.secrets!().prompt({ name: 'tmdb', label: 'TMDB API Read Access Token',
         *       hosts: ['api.themoviedb.org'], container: el })   // container: optional (else a shell box)
         *   sdk.networkFetch!(url, { headers: { Authorization: { secret: 'tmdb', format: 'Bearer {}' } } })
         * A request naming it for another host is refused (E_SECRET_HOST, in the security log); an
         * unset one: E_SECRET_UNSET. Requests carrying a secret follow no redirect.
         */
        secrets?: () => WidgetSecrets
        /**
         * Location cap. What the path bar shows: the focused pane's folder, or the tab's location
         * when no pane is focused. Another widget's virtual folder is given as its scheme only
         * (gexchange://). To follow changes: onHostChange('location', ...).
         */
        getCurrentPath?: () => string
        /**
         * Tells this instance when something the host owns changed:
         * - 'favorites' (Favorites cap): that they changed, not how: re-read them.
         *     sdk.onHostChange?.('favorites', () => void reload())
         * - 'location' (Location cap): { locator, cause, own }; own: your widget asked for this
         *   navigation and the shell went there ({ ignoreOwn: true } skips those).
         *     sdk.onHostChange?.('location', e => reveal(e.locator))
         * - 'clipboard' (Clipboard cap): the OS clipboard changed, whichever app changed it; never
         *   its contents (read them with clipboardGetFiles if you care, e.g. to fade cut rows).
         * - 'drives' (no capability): the drive list changed; read getDrives().
         * Every event has rev (a per-topic counter, to drop stale async reads).
         * Throws without the topic's capability. Released when the widget unmounts (the returned
         * function stops earlier). Several changes within a frame arrive as one event.
         */
        onHostChange?: <T extends HostTopic>(
            topic: T,
            handler: (event: HostChangeEvent<T>) => void,
            options?: HostChangeOptions,
        ) => () => void
        fsRename?: (oldPath: string, newPath: string) => Promise<{ ok: boolean; error?: string }>

        /**
         * Renames in place as one move job (progress, Stop / Cancel, Undo, administrator
         * rights when the folder needs them, like fsMove). Resolves when the job ended:
         * the renames that did not happen are in `failed`. The widget's identity is
         * added by the app (no ticket argument).
         */
        renameApplyBatch?: (
            renames: { from: string; to: string }[]
        ) => Promise<RenameApplyResult>

        // Metadata cap
        fsDriveStats?: (roots: string[]) => Promise<DriveStats[]>
        loadIconPack?: () => Promise<void>

        // Media cap
        /**
         * Duration (ms) and tags of audio / video files, one item per path, in order (fields
         * absent: not known; Windows: the shell's properties; Linux: none yet). Never prompts.
         */
        mediaInfo?: (paths: string[]) => Promise<MediaInfoItem[]>

        /**
         * An image asset (2026-10-14): the host decodes, resizes and re-encodes it (JPEG / PNG, no
         * metadata) and serves it from the app's own origin at a stable URL: put `url` in <img src>
         * as is; a canvas drawing it stays readable. Keep `assetId` with it (to delete it).
         *   { type: 'file', path }         an image file (JPEG, PNG, GIF, BMP, TIFF), read as this widget
         *   { type: 'thumbnail', path }    the OS's thumbnail of any file: a video's frame, a photo,
         *                                  an album's cover (size: the box asked of the OS, ≤ 1024)
         *   { type: 'icon', path | appId } (2026-11-02) a program's icon (its .exe, a shortcut, an .ico) or a
         *                                  Store app's (appId: after sdk.installedApps was allowed), always
         *                                  PNG with its transparency, its empty margin trimmed (size ≤ 256;
         *                                  an icon only drawn small comes back small: see width / height)
         *   { type: 'bytes', data }        e.g. a frame of a <video crossorigin="anonymous"> playing a
         *                                  mintStreamHttp URL, drawn to a canvas, canvas.toBlob()
         *   { type: 'url', url, headers? } an https image (a poster), fetched by the host: needs the
         *                                  Network capability (the user's permission is asked once,
         *                                  as networkFetch). Addresses on this computer or the local
         *                                  network are refused (E_PRIVATE_ADDRESS). With storage
         *                                  'cache', the same url + headers + options is fetched once.
         * storage 'cache' (default): this widget's own 500 MB room (2026-10-27; other widgets never
         * push its images out), its least recently shown going first beyond it, and anything unused
         * for 30 days. When an <img> fails to load, make it again. A thumbnail of an unchanged file
         * (same path, size, date, options) comes from the cache, across sessions; so does an image made from an
         * unchanged file (2026-11-01). 'persistent': kept until deleted, within the
         * widget's room: 200 MB, more if entry.ts asks for it (`storage: { assets: { mb, reason } }`,
         * up to 10240) and the user agrees (asked once, the first time it is needed).
         * Rejects with an Error whose `code` is: E_NOT_FOUND, E_IS_FOLDER, E_NOT_IMAGE, E_FORMAT
         * (WebP, SVG...), E_TOO_LARGE (over 32 MB or 80 megapixels), E_NO_THUMBNAIL, E_UNAVAILABLE,
         * E_NEEDS_ELEVATION, E_ELEVATION_DECLINED, E_QUOTA (usedBytes, limitBytes, neededBytes),
         * E_NEEDS_NETWORK (permission refused), E_PRIVATE_ADDRESS, E_HTTP, E_TIMEOUT, E_NETWORK,
         * E_UNSUPPORTED (no image support on this system yet: Linux), E_BAD_REQUEST, E_FAILED.
         */
        mediaImageCreate?: (source: MediaImageSource, options?: MediaImageOptions) => Promise<MediaImage>
        /** Deletes one of this widget's image assets. Resolves false when it did not exist. */
        mediaImageDelete?: (assetId: string) => Promise<boolean>
        /**
         * Stills of a video at chosen times, decoded by the host with ffmpeg in its own process
         * (never in the WebView: no decoder to tear down before playback), as image assets:
         *   const { frames } = await sdk.mediaVideoFramesCreate!({ path, timesMs: [60_000, 600_000] },
         *       { width: 320, height: 180 })
         *   for (const f of frames) if (f.image) img.src = f.image.url   // else f.error: this frame only
         * 1..24 times per call, at most 1920 px a side. Per frame: E_NO_FRAME (past the end), E_CODEC,
         * E_TIMEOUT, E_QUOTA. The whole call rejects with E_NOT_FOUND, E_IS_FOLDER, E_UNAVAILABLE
         * (a folder needing administrator rights), E_UNSUPPORTED (the host has no ffmpeg),
         * E_BAD_REQUEST. storage 'cache' (default): the same file, time and options are decoded once.
         */
        mediaVideoFramesCreate?: (source: { path: string; timesMs: number[] }, options?: MediaImageOptions) => Promise<{ frames: MediaVideoFrame[] }>
        /**
         * Media cap (2026-10-25). What a video holds (container, codecs, profile, bit depth, audio and
         * subtitle tracks) and how it can play in GEM Shell on THIS machine, decided with what its
         * graphics hardware decodes and what crashed it before. Read by ffprobe in its own process; cached
         * per file. Rejects { code }: E_NOT_FOUND, E_UNAVAILABLE (folder needing administrator rights),
         * E_UNSUPPORTED (no ffmpeg), E_TIMEOUT, E_CODEC.
         */
        mediaProbe?: (path: string) => Promise<MediaProbe>

        /** A stream URL for a file, for this widget. Rejects E_NOT_FOUND when the file is not there. */
        mintStreamHttp?: (path: string, mimeHint?: string) => Promise<{ url: string; mimeType?: string; expiresAt?: string }>

        /**
         * Playable items for files (stream URLs minted for this widget). opts.onFailed: a file
         * that can't be played (code E_NOT_FOUND, declined rights...) is reported and skipped;
         * without it, the first failure rejects the whole call.
         */
        fileRefsToPlaylistItems?: (
            refs: FileRefData[],
            receiverWidgetType: string,
            receiverWidgetId: string,
            opts?: { onFailed?: (ref: FileRefData, code: string, error: unknown) => void }
        ) => Promise<PlaylistItem[]>

        // Network cap
        /**
         * An http(s) request made by the host for this widget (its network permission is asked once).
         * Only public internet addresses: this computer, the local network and cloud metadata addresses
         * are refused (error 'E_PRIVATE_ADDRESS: ...'). At most 3 redirects, 30 s.
         * An answer that isn't 2xx REJECTS (it never resolves with ok: false): the Error's message is
         * "HTTP <status>: <statusText>" (or the refusal's reason), and since GEM Shell 2026-11-03 it carries
         * `status` and `statusText` too (0 / '' when no answer came: refused, offline, timed out):
         *   try { const r = await sdk.networkFetch!(url) } catch (e: any) { if (e.status === 404) ... }
         */
        networkFetch?: (
            url: string,
            options?: {
                method?: string
                /** A value may name a secret: { secret: 'tmdb', format: 'Bearer {}' } (sdk.secrets()). */
                headers?: Record<string, string | SecretRef>
                body?: string
            }
        ) => Promise<{
            ok: boolean
            status: number
            statusText: string
            json: () => Promise<any>
            text: () => Promise<string>
        }>

        // Clipboard cap
        /** Paths, or a ListSelection.toPayload() result (any size: a reference expanded by the backend). */
        clipboardCopyFiles?: (files: string[] | SelectionPayload) => Promise<void>
        clipboardCutFiles?: (files: string[] | SelectionPayload) => Promise<void>
        /**
         * pathsLimit: return at most that many paths (`count` is always exact).
         * inFolder (2026-10-29): only the paths directly inside that folder (`matched`: how many), e.g.
         * to fade a folder's cut rows without reading a huge cut. under: only the paths anywhere below
         * those folders (16 at most). A read limited to folders needs no Clipboard grant from the user;
         * reading every path on the clipboard does (the consent dialog).
         */
        clipboardGetFiles?: (opts?: { pathsLimit?: number; inFolder?: string; under?: string[] }) => Promise<ClipboardState>
        /**
         * NEW (GEM Shell 2026-11-05). Clipboard cap. Puts a picture (PNG bytes) on the clipboard, replacing what was
         * there: every program can paste it. Only right after the user's own click or key press in your widget
         * (a command's key counts): rejects otherwise, and the security log notes it. At most 256 MB.
         */
        clipboardSetImage?: (png: Uint8Array | ArrayBuffer | Blob, opts?: { text?: string }) => Promise<void>
        /**
         * NEW (GEM Shell 2026-11-05, P4b). Clipboard cap. Puts text on the clipboard, replacing what was there (text
         * read in a picture). The same rule as clipboardSetImage: only right after the user's own click or key press
         * in your widget. 4 million characters at most. clipboardSetImage's opts.text: the picture and its text in
         * ONE clipboard entry (a text editor pastes the text, a picture editor the picture).
         */
        clipboardSetText?: (text: string) => Promise<void>
        /**
         * Clipboard + Write caps. Pastes the OS clipboard into targetDir (copy, or
         * move after a cut), any count, as one backend job: progress dialog,
         * Stop / Cancel, new names for taken names, completion snackbar. Resolves
         * with the job, or undefined when there was nothing to paste; rejects if
         * items failed.
         */
        fsPasteClipboard?: (targetDir: string) => Promise<unknown | undefined>
        /**
         * Write cap. Deletes paths, or a selection (count + sample + payload,
         * any size, e.g. what the context menu gets): to the Trash, or
         * permanently. The host's own delete: confirmation, the operation's
         * dialog, locked files, Trash room, Undo.
         */
        fsDelete?: (
            items: string[] | { count: number; sample: Array<{ path: string; name: string; kind?: 'dir' | 'file' | 'link' }>; payload: () => Promise<SelectionPayload> },
            opts?: { permanent?: boolean }
        ) => Promise<unknown>

        // ── Favorites cap: the user's favorites (the host's shared format) ──
        // A favorite opens a place: one location, or 2-4 folders side by side (sdk.navigate takes the same).
        getGlobalFavorites?: () => Promise<FavoriteTreeNode[]>
        /**
         * { added: false }: that place already is a favorite (its id), nothing changed; throws when <locations>
         * is not a place. opts.allowDuplicate (2026-10-28): added anyway, only when the user chose so ("Keep both").
         */
        /**
         * GEM Shell 2026-12-11 (web favorites): <locations> may be web addresses (https://…, a public site), alone or
         * side by side with folders. opts.side: at the top level, the side of the bar (default: its first location's:
         * a web address 'end', else 'start').
         */
        addFavorite?: (locations: string[], label?: string, parentFolderId?: string, opts?: { allowDuplicate?: boolean; side?: FavoriteSide }) => Promise<{ added: boolean; id: string }>
        /** side (GEM Shell 2026-12-11): at the top level (default 'start'). */
        addFolder?: (label: string, parentFolderId?: string, side?: FavoriteSide) => Promise<void>
        /** By the favorite's id. */
        removeFavorite?: (id: string) => Promise<void>
        /**
         * Changes a favorite: its name (empty: the default name), the place it opens, the folder it is in
         * (null: the top level; moved to the end). A new place another favorite already opens throws, the
         * error's code 'E_DUPLICATE' (existingId, existingLabel), unless opts.allowDuplicate (the user's choice).
         */
        updateFavorite?: (id: string, patch: { label?: string; locations?: string[]; parentFolderId?: string | null; side?: FavoriteSide }, opts?: { allowDuplicate?: boolean }) => Promise<void>
        renameFolder?: (folderId: string, label: string) => Promise<void>
        removeFolder?: (folderId: string) => Promise<void>
        reorderGlobalRootNodes?: (nodeIds: string[]) => Promise<void>
        /**
         * GEM Shell 2026-12-11: a move whose target is at the top level takes the target's side (dragged across the
         * separator, a row changes side); into a folder, it has none.
         */
        applyFavoritesMove?: (spec: FavoritesMoveSpec) => Promise<void>
        /**
         * GEM Shell 2026-12-11: top-level favorite or folder <nodeId> to side <side>, first or last of it (default last).
         * Nested ones have no side (nothing happens).
         */
        setFavoriteSide?: (nodeId: string, side: FavoriteSide, where?: 'first' | 'last') => Promise<void>
        /**
         * GEM Shell 2026-12-11 (site icons): the icon of a web address that is one of the user's favorites, as a PNG
         * data URL (its own, else its site's); null: none yet, or not a favorite (no other address is answered).
         * Reactive: read it in a render or a computed; it comes once GEM Shell has it (from the page when the favorite
         * was added from it, else fetched once), and follows the site's when it's visited. Show it as an <img>; a skin
         * may tint it with the theme (mask-image of the picture).
         */
        siteIcon?: (url: string) => string | null

        // P2P / SP2P public identity + invite APIs
        p2pGetIdentity?: () => Promise<P2PIdentity>
        p2pDeriveKey?: (context: string) => Promise<string>
        p2pSetUsername?: (username: string) => Promise<{ displayName: string }>

        p2pCreateInvite?: (
            sessionId: string,
            options?: {
                sessionSecret?: string
                validityMinutes?: number
            }
        ) => Promise<P2PInvite>

        p2pAcceptInvite?: (token: string) => Promise<AcceptedP2PInvite>

        // High-level public channel API.
        // Widgets use this instead of EDHT, mesh, raw P2P, or relay primitives.
        useChannel?: (options: PublicChannelOptions) => UseChannelReturn

        // SecureStorage cap
        vaultOpen?: (opts: {
            scopeId: string
            masterKey: string
        }) => Promise<{ vaultToken: string; vaultId: string }>

        vaultClose?: (vaultToken: string) => Promise<void>

        vaultSealAs?: (
            vaultToken: string,
            sourcePath: string,
            vpath: string
        ) => Promise<AccessPointEntry>

        vaultSealContentAs?: (
            vaultToken: string,
            content: string,
            vpath: string
        ) => Promise<AccessPointEntry>

        vaultUnseal?: (
            vaultToken: string,
            blobSha256: string,
            fileName: string
        ) => Promise<{ physicalPath: string }>

        vaultUnsealCleanup?: (physicalPath: string) => Promise<void>

        vaultUnsealText?: (
            vaultToken: string,
            blobSha256: string
        ) => Promise<string>

        vaultList?: (
            vaultToken: string,
            vpathPrefix?: string
        ) => Promise<AccessPointEntry[]>

        vaultDelete?: (
            vaultToken: string,
            accessPointId: string
        ) => Promise<void>

        // Chat cap
        // These are high-level public chat APIs.
        // Sending should generally go through ChannelSession.sendMessage().
        chatGetHistory?: (scopeId: string, limit?: number) => Promise<ChatMessage[]>
        chatSearch?: (scopeId: string, query: string, limit?: number) => Promise<ChatMessage[]>
        onChatMessage?: (handler: (msg: ChatMessage) => void) => () => void
        onChatHistoryReady?: (handler: (scopeId: string) => void) => () => void
    }

    // ── Capability types ───────────────────────────────────────────────────

    export type Cap =
        | 'Read'
        | 'Write'
        | 'Metadata'
        | 'Media'
        | 'Network'
        | 'Clipboard'
        | 'Exec'
        | 'P2P'
        | 'SP2P'
        | 'P2PDirect'
        | 'SecureStorage'
        | 'Chat'
        | 'Favorites'
        /** See which folder you're browsing (sdk.getCurrentPath, the 'location' host topic). */
        | 'Location'
        /** 2026-10-30: the user's city (sdk.geolocate), never this computer's position. */
        | 'Geolocation'
        /** 2026-11-01: an installed app's links (sdk.appLinks), declared with `links: AppLinkDecl[]`. */
        | 'AppLinks'
        /** 2026-11-01: the installed programs (sdk.installedApps): the list, and starting a Store app. */
        | 'Apps'
        /** 2026-11-12: web surfaces (sdk.web), declared with `domains` and / or `userAdded: true`. */
        | 'Web'
        /** 2026-11-05 (H4c): change who may use files and folders, search people and groups (sdk.fsSetPermissions...). */
        | 'Permissions'
        /** 2026-11-06: console sessions (sdk.terminal): they run any command as the user. */
        | 'Terminal'
        /** 2026-11-06: the computer's numbers (sdk.monitor): CPU per core, memory, disks, network, GPU, GEM Shell's own use. */
        | 'Performance'
        /** 2026-11-06: the processes that run and following one (sdk.monitor watches with 'processes' or a pid). */
        | 'Processes'
        /** 2026-11-07: build widgets from a project's files (sdk.dev). GEM Forge's only: refused to any other widget. */
        | 'Develop'
        /**
         * 2026-11-22 (older GEM Shells: ignored): your sites' own page data, read by GEM Shell with YOUR rules files and
         * handed to you as items (README "Page data"). Declared with `rules: [ruleFile, ...]` (JSON files you import);
         * each one's domains must be among your Web domains. Read with sdk.pageData(site) (GEM Shell 2026-11-22, 8c3).
         */
        | 'PageData'

    /** sdk.terminal()'s shells: ids ('cmd', 'powershell', 'pwsh', 'bash', 'wsl:<distro>') and names. */
    export type TerminalShellInfo = { id: string; label: string; version?: string }
    /**
     * Why a console call failed: no-gesture (open: not right after a click or key press in the widget), declined (no
     * Terminal permission, or the user said no), unavailable (no consoles on this system), bad-argument (an unknown shell,
     * a folder that doesn't exist), limit (16 consoles per copy, 32 in all), busy (cd: a program is running or text is
     * half typed), unsafe-name (cd: a folder name that can't be typed safely in that shell), ended, failed.
     */
    export type TerminalReason = 'no-gesture' | 'declined' | 'unavailable' | 'bad-argument' | 'limit' | 'failed' | 'busy' | 'unsafe-name' | 'ended'
    export type TerminalFailure = { ok: false; reason: TerminalReason; error: string }
    export type TerminalShellsResult = { ok: true; available: boolean; reason?: string; shells: TerminalShellInfo[] } | TerminalFailure
    export type TerminalSession = {
        readonly id: string
        readonly shell: string
        /** The folder it started in; where it is now comes in the output (OSC 9;9). */
        readonly startedIn: string
        /** Running something (a process besides the shell). */
        readonly busy: boolean
        readonly ended: boolean
        readonly exitCode: number | null
        /** Input as typed. Never a path: use cd(). */
        write(data: string): void
        resize(cols: number, rows: number): void
        cd(path: string): Promise<{ ok: true } | TerminalFailure>
        /**
         * GEM Shell 2026-11-15: one command line (4096 characters at most, no control characters), typed by GEM Shell
         * then Enter, only while the session waits at its prompt with nothing typed ('busy' otherwise). Use it, not
         * write(), to run something for the user: it never mixes with what they typed.
         */
        run(line: string): Promise<{ ok: true } | TerminalFailure>
        /** The last output kept (256 K characters), to draw the screen again after a remount. */
        replay(): Promise<string>
        kill(): Promise<void>
        onData(fn: (data: string) => void): () => void
        onExit(fn: (code: number) => void): () => void
        onBusy(fn: (busy: boolean) => void): () => void
        /** GEM Shell 2026-11-15: what was typed at the prompt was erased again (Backspace): a cd that got 'busy' can go now. */
        onReady(fn: () => void): () => void
    }
    export type MonitorSet = 'cpu' | 'memory' | 'disks' | 'network' | 'gpu' | 'self' | 'processes'

    export type MonitorReason = 'declined' | 'unavailable' | 'bad-argument' | 'limit' | 'failed' | 'ended'
    export type MonitorFailure = { ok: false; reason: MonitorReason; error: string; needs?: 'Performance' | 'Processes' }

    export type MonitorInfo = {
        os: string
        cpuName: string
        logicalCores: number
        totalMemory: number
        disks: string[]
        adapters: Array<{ id: string; name: string; kind: string; linkBits: number }>
        /** The display adapters' names (a GPU sample is named after one when there is one GPU). */
        gpus: string[]
    }

    export type MonitorProcess = {
        pid: number
        ppid: number
        /** The image name only ("chrome.exe"). */
        name: string
        /** 0–100, of the whole computer. */
        cpu: number
        priv: number
        ws: number
        read: number
        write: number
        threads: number
        handles: number
        /** 0–100 (its busiest GPU engine) and its dedicated video memory: with the 'gpu' set only. */
        gpu: number
        gpuMem: number
    }

    /** A process and the ones it started, summed ('self': GEM Shell; follow: a pid). */
    export type MonitorTree = Omit<MonitorProcess, 'ppid'> & { count: number; parts: MonitorProcess[] }

    export type MonitorSample = {
        at: number
        cpu?: { total: number; kernel: number; cores: number[] }
        memory?: {
            total: number; available: number; committed: number; commitLimit: number; cached: number
            pagedPool: number; nonPagedPool: number; processes: number; threads: number; handles: number
        }
        disks?: Array<{ name: string; read: number; write: number; active: number; queue: number }>
        network?: Array<{ id: string; name: string; received: number; sent: number; linkBits: number }>
        gpu?: Array<{ name: string; total: number; engines: Record<string, number>; dedicated: number; shared: number }>
        /** The busiest first, 1 024 at most. */
        processes?: MonitorProcess[]
        self?: MonitorTree
        /** The followed process; { pid, gone: true } once it ended. */
        follow?: MonitorTree | { pid: number; gone: true }
    }

    export type MonitorWatchOptions = { sets: MonitorSet[]; intervalMs?: number; pid?: number }

    export type MonitorWatch = {
        readonly id: string
        readonly sets: readonly MonitorSet[]
        readonly intervalMs: number
        readonly pid: number | null
        /** Ended: stopped, the instance removed, or a permission taken back (onEnded says why). */
        readonly ended: boolean
        /** Other sets, interval or process (Processes asked first when they need it). */
        change(opts: MonitorWatchOptions): Promise<{ ok: true } | MonitorFailure>
        stop(): Promise<void>
        onSample(fn: (s: MonitorSample) => void): () => void
        onEnded(fn: (reason: string) => void): () => void
    }

    /** sdk.dev() (GEM Forge): a project's file, its text or (a picture, a font) its bytes in base64. Paths relative, with /. */
    export type DevFile = { path: string; text?: string; base64?: string }
    /** A problem of a build: 1-based line and column; rule: the packaging check's rule, or 'keys'. */
    export type DevProblem = { file: string; line: number; column: number; text: string; rule?: string }
    export type DevBuildResult = {
        ok: boolean
        /** The id entry.ts declares ('' when it can't be read). */
        type: string
        /** The bundle (index.js), or null when the build has errors. */
        code: string | null
        errors: DevProblem[]
        warnings: DevProblem[]
        /** For each packaging rule found: what it means and the fix. */
        notes: string[]
        ms: number
        /**
         * GEM Shell 2026-11-08: a dev run's source map (a build with { project } only): esbuild's map of index.js (its
         * sources: '../src/<path>', node_modules' under '…/node_modules/'), the lines put before esbuild's first one,
         * and each .vue file's compiled module (a .vue file's positions in the map are its compiled module's).
         */
        sourceMap?: { map: string; lineOffset: number; compiled: Record<string, string> }
        /**
         * GEM Shell 2026-12-07: the project's skins are built as the starter builds them (its own skin tools): the
         * components' <style skin> blocks, the skin manifest first in code, and this, its DEFAULT SKIN (default.gemskin's
         * bytes, base64), made for the type the build runs as ('dev-<project>' with { project }). Give it to run() or
         * install() with the code. null: the project has no <style skin> block. A mistake in a skin is an error at its line.
         */
        skin?: string | null
        /** GEM Shell 2026-12-07: what the skins came to (the manifest's slots, the default skin's). null: none. */
        skins?: { slots: number; defaultSlots: number; colours: number; fonts: number; pictures: number } | null
        /**
         * GEM Shell 2026-12-07: the project's skin files (skins/<file>.skin.css, "@base default;" too) built as the
         * starter builds them: write each beside its source (path 'skins/<Name>.<type>.gemskin', bytes base64; made for
         * the widget's own type). Empty when there are none or the build has errors.
         */
        skinFiles?: { path: string; base64: string; name: string; slots: number; colours: number; pictures: number; fonts: number }[]
    }
    export type DevRunResult =
        | { ok: true; type: string; build: number; reopened: number }
        | { ok: false; error: string; code?: string }
    // ── Parts: provides / consumes (GEM Shell 2026-11-15) ───────────────────────────────────────────────────────
    /** GEM Shell's own points: their parts run as the consumer (shell.terminal: Terminal declared). */
    export type ShellPoint = 'shell.terminal'
    /**
     * entry.ts `provides: WidgetProvide[]`: a part you provide for a point (dotted, lower case), with static data
     * (props: plain JSON, 16 KB at most) consumers read from list().
     * For 'shell.terminal' (a component is required) it runs as THE CONSUMER (its grants, an SDK made for it with
     * only the point's calls: terminal(), ui().menu / confirm / snack, clipboardSetText, openUrl, platform), from its
     * own copy of your code: never as you, never talking to your own copies. Its contract: it exposes
     * (defineExpose) print(text), run(line), cd(folder), newSession(shell?) (each may return { ok: false, error })
     * and emits 'exit' (code). It gets the props hostName and textScale (GEM Shell's Text size, 1 at 100 %).
     * For a widget's point (named after the consuming widget: 'gem.clock.contribution') it runs AS YOU (GEM Shell
     * 2026-11-28): your own copy of your code with your own SDK (your capabilities, grants and settings, for the part's
     * own owner: its sdk.instanceData() is its own and comes back), drawn over the consumer's box; clicks there are
     * yours. It gets the props hostName and textScale. Each entry for a widget's point needs an `id` (a-z, 0-9, -, 32
     * at most: 'moon'); one without is ignored. GEM Shell's points take no id.
     */
    export type WidgetProvide = { point: string; id?: string; component?: unknown; label?: string; props?: Record<string, unknown> }
    /**
     * GEM Shell 2026-11-28 (W5-2): a skin name of a point you consume (WidgetConsume.skin): a slot's fields, written as
     * is (the build reads entry.ts without running it). README "Skins", "Skin names for the parts other widgets draw".
     */
    export type PointSkinSlot = {
        kind?: 'image' | 'frame'
        label?: string
        /** '<min>-<max>' or '<max>', in CSS px (absent: 16-512). */
        size?: string | number
        /** A frame's: one number, four ([t, r, b, l]) or '<t> <r> <b> <l>'. */
        slice?: number | string | number[]
    }
    /**
     * GEM Shell 2026-11-28 (W5-2, read from W5-3): a value you give the parts drawn for a point, as the CSS variable
     * --part-<name> on their frame: one of your colours ('--my-<name>') or a palette key; a surface may put one of
     * your skin slots' pictures over its colour.
     */
    export type PartGive =
        | { kind: 'colour'; colour: string }
        | { kind: 'surface'; colour: string; picture?: string }
    /** entry.ts `consumes: WidgetConsume[]`: the points you show parts of (multiple: more than one at a time). */
    export type WidgetConsume = {
        point: string
        multiple?: boolean
        /** GEM Shell 2026-11-28 (W5-2): the point's skin names, dressed by your skins in every provider's part. */
        skin?: Record<string, PointSkinSlot>
        /** GEM Shell 2026-11-28 (W5-2, read from W5-3): what you give its parts (--part-<name>). */
        gives?: Record<string, PartGive>
    }
    export type PartProvider = {
        type: string
        name: string
        point: string
        /** GEM Shell 2026-11-28: its provides entry's id ('' for GEM Shell's points): mount(el, point, type, id). */
        id: string
        label: string
        version: string
        builtin: boolean
        /** entry.ts provides[].props of that provider (static data). */
        props?: Readonly<Record<string, unknown>>
    }
    export type PartErrorCode = 'E_ASK' | 'E_ARG' | 'E_DECL' | 'E_CAP' | 'E_PROVIDER' | 'E_LOAD'
    export type PartResult = { ok: true } | { ok: false; error: string }
    export type TerminalPartHandle = {
        readonly provider: string
        /** Shown in the terminal, not typed (a tool's output). Control sequences besides colours are dropped. */
        print(text: string): Promise<PartResult>
        /** One line typed and run, at the prompt only (refused while a command runs). After your user's own click. */
        run(line: string): Promise<PartResult>
        /** The terminal to a folder (quoted for its shell, at the prompt only). */
        cd(folder: string): Promise<PartResult>
        /** A new console in it (a shell's id, or the usual one). After your user's own click. */
        newSession(shell?: string): Promise<PartResult>
        onExit(fn: (code: number) => void): () => void
        close(): void
    }
    /** GEM Shell 2026-11-28: a part of a widget's point (display-only: no calls, no events). */
    export type WidgetPartHandle = {
        readonly provider: string
        /** Its provides entry's id. */
        readonly id: string
        close(): void
    }
    export type PartFailure = { ok: false; error: string; code: PartErrorCode }
    export type WidgetParts = {
        /** The provides entries of a point in your consumes ([] and a console warning for any other point). */
        list(point: string): Promise<PartProvider[]>
        /**
         * One part per copy of you, provider and point: mounting it again gives another handle to the SAME part, shown
         * at the new element (the newest one still on screen; a hidden one's place goes back to the one before). Each
         * handle's close() ends its own mount; the part closes with the last.
         */
        mount(el: HTMLElement, point: 'shell.terminal', provider: string): Promise<{ ok: true; part: TerminalPartHandle } | PartFailure>
        /** A widget's point: <id> is the provides entry's (PartProvider.id). */
        mount(el: HTMLElement, point: string, provider: string, id: string): Promise<{ ok: true; part: WidgetPartHandle } | PartFailure>
    }

    export type WidgetDev = {
        /**
         * The packaging check, the .vue files compiled, the bundle made by GEM Shell's esbuild: the starter's build,
         * in GEM Shell. Only the project's files, vue and gexplorer/widgets (and, with packagesFrom, its npm packages). 300 files, 8 MB.
         * { project } (GEM Shell 2026-11-07): a build to run(): its id becomes 'dev-<project>', its name
         * "<name> (being edited)". Without it: the widget as it will be installed.
         */
        /**
         * GEM Shell 2026-11-07: options.packagesFrom, the project's folder: its npm packages (node_modules, filled by
         * packages()) are bundled, their licences added to the notices. Without it, an npm import is an error.
         */
        build(files: DevFile[], options?: { project?: string; packagesFrom?: string }): Promise<DevBuildResult>
        /**
         * GEM Shell 2026-11-07: a { project } build's bundle run as widget 'dev-<project>' (its own identity,
         * 'dev:<project>': its permissions are asked as for any widget and last while GEM Shell runs, or until end()).
         * Its open windows are reopened on the new build (reopened: how many). GEM Shell 2026-12-07: { skin }, the
         * build's default skin (DevBuildResult.skin), worn by its preview and its windows; none: an earlier one goes.
         */
        run(project: string, code: string, options?: { skin?: string | null }): Promise<DevRunResult>
        /** The project in a window of its own: right after the user's own click or key press in GEM Forge. */
        openWindow(project: string, options?: { title?: string }): Promise<{ ok: true } | { ok: false; error: string }>
        /** The project's bundle and permissions gone (done for you when this copy of GEM Forge is removed). */
        end(project: string): Promise<{ ok: boolean; error?: string }>
        /**
         * GEM Shell 2026-11-07: a project you ran, shown by GEM Shell over <el> (an element of your own box) in a real
         * placement: its own copy with context 'grid' (default: el's size), 'sidebar' (a column, 280 px at most) or
         * 'toolbar' (a 36 px strip). It follows el, is clipped to your box, and remounts on every run(). You never
         * touch its DOM; your menus and popovers draw above it. GEM Shell 2026-11-07: <el> may also be in one of your own
         * windows (sdk.ui().openWindow): drawn just above that window, clipped to it. openWindow's { title }: after the
         * project's name in the window's header and on its card in the operations tray.
         */
        preview(el: HTMLElement, project: string, options?: DevPreviewOptions): Promise<{ ok: true; preview: DevPreviewHandle } | { ok: false; error: string }>
        /**
         * GEM Shell 2026-11-15: the placements the project's current build declares (its entry.ts contexts, by GEM
         * Shell's rules: an explorer in grid only, a window-only widget none, none declared: grid). preview() and
         * set() refuse the others. An explorer or navigable project previewed in grid is a pane: it starts on the
         * system drive; when your copy is in the active tab's hub, a click in it makes it the tab's focused pane
         * (the path bar and keys follow it), else it shows its own path bar.
         */
        previewContexts(project: string): Promise<DevPreviewContext[]>
        /** What the projects you ran write to the console, and their uncaught errors. Returns the release. */
        onConsole(fn: (m: DevConsoleMessage) => void): () => void
        /**
         * GEM Shell 2026-11-07: a project folder watched with its subfolders: after a burst of changes calms,
         * { changes, overflow } (paths relative, with /; overflow: read it all again). node_modules, .git, dist, bin,
         * obj and editors' temporary files are left out. Read the files with openListing / fsReadText (declare Read).
         */
        watch(folder: string, onChange: (e: { changes: DevChange[]; overflow: boolean }) => void): Promise<{ ok: true; stop: () => void } | { ok: false; error: string }>
        /**
         * GEM Shell 2026-11-07: a bundle built WITHOUT { project } installed as the user's widget <type>, after GEM
         * Shell's own question; right after the user's own click or key press in GEM Forge. An update loads at once
         * (GEM Shell 2026-11-07): its copies on screen remount with it (lifecycle data kept), its windows reopen.
         * GEM Shell 2026-12-07: { skin }, the build's default skin (DevBuildResult.skin), installed with it.
         */
        install(type: string, code: string, options?: { skin?: string | null }): Promise<DevInstallResult>
        /**
         * GEM Shell 2026-11-07: whether <type> is a widget: 'yours' (the user installed it: update or uninstall it),
         * 'builtin' (comes with GEM Shell: its name can't be used), 'none'. No question.
         */
        installed?(type: string): Promise<DevInstalledState>
        /**
         * GEM Shell 2026-11-07: a widget the user installed removed, after GEM Shell's own question; right after the
         * user's own click or key press in GEM Forge. Never a built-in one. A copy already running keeps going until
         * GEM Shell restarts.
         */
        uninstall?(type: string): Promise<DevUninstallResult>
        /**
         * GEM Shell 2026-11-07: a project's npm packages, by the npm of Node.js on the computer (in <folder>: its
         * package.json, its node_modules). 'version': Node's and npm's versions (no question). 'install' (what
         * package.json lists), 'add' (names, or name@version: saved in package.json), 'remove': right after the user's
         * click or key press, after GEM Shell's question and the folder's Write grant. Install scripts never run.
         * GEM Shell 2026-11-15: options.onOutput(text) gets npm's output while it works (in pieces, as it comes);
         * options.signal (an AbortController's) stops it at once ({ ok: false, cancelled: true }). One npm per project
         * folder at a time (two projects can work side by side).
         */
        packages?(op: DevPackagesOp, folder?: string, names?: string[], options?: DevToolRunOptions): Promise<DevPackagesResult>
        /**
         * GEM Shell 2026-11-15: the folder's own ESLint (node_modules/eslint) on <paths> (relative to the folder, with /)
         * or the whole folder, through Node: its problems by file. It runs the PROJECT'S code (its config, plugins): the
         * widget's permission to run the folder's tools, asked once (on the user's click; options.ask false: never
         * asked, { code: 'E_NEEDS_GRANT' } instead). Other codes: E_NO_ESLINT, E_NO_CONFIG, E_NO_NODE, E_CANCELLED.
         */
        lint?(folder: string, paths?: string[], options?: DevToolRunOptions & { ask?: boolean }): Promise<DevLintResult>
        /**
         * GEM Shell 2026-11-15: npm run <script> [args] in the folder (one of its package.json's scripts: the project's
         * code; the same permission as lint), right after the user's click or key press; output streamed.
         */
        runScript?(folder: string, script: string, args?: string[], options?: DevToolRunOptions): Promise<DevPackagesResult>
        /**
         * GEM Shell 2026-11-07: TypeScript over the project's files, in the page (loaded the first time: a few MB, once
         * per GEM Shell run). sync() the files (unsaved edits included) before asking; offsets are the file's own
         * (in a .vue file: its <script> blocks are read, the template isn't). Disposed with this copy of GEM Forge.
         */
        language?(): Promise<{ ok: true; service: DevLanguageService } | { ok: false; error: string }>
        /**
         * GEM Shell 2026-11-08: Prettier in the page (loaded the first time: about 2 MB, once per GEM Shell run). Texts
         * in, texts out: no file is read or written. The parser comes from the path's extension; options: Prettier's
         * formatting options only (endOfLine 'auto' unless given).
         */
        prettier?(): Promise<{ ok: true; service: DevPrettierService } | { ok: false; error: string }>
    }
    export type DevPrettierOptions = {
        printWidth?: number; tabWidth?: number; useTabs?: boolean; semi?: boolean; singleQuote?: boolean
        jsxSingleQuote?: boolean; quoteProps?: 'as-needed' | 'consistent' | 'preserve'
        trailingComma?: 'all' | 'es5' | 'none'; bracketSpacing?: boolean; bracketSameLine?: boolean
        objectWrap?: 'preserve' | 'collapse'; arrowParens?: 'always' | 'avoid'; proseWrap?: 'always' | 'never' | 'preserve'
        htmlWhitespaceSensitivity?: 'css' | 'strict' | 'ignore'; vueIndentScriptAndStyle?: boolean
        endOfLine?: 'lf' | 'crlf' | 'cr' | 'auto'; singleAttributePerLine?: boolean; experimentalTernaries?: boolean
    }
    /** Prettier couldn't read the text (a syntax error: 1-based line and column when known). */
    export type DevPrettierError = { ok: false; error: string; line?: number; column?: number }
    /** GEM Shell 2026-11-08: sdk.dev().prettier()'s service. */
    export type DevPrettierService = {
        /** Prettier's version (GEM Shell's). */
        version: string
        /** Whether Prettier formats this kind of file (.ts .js .vue .css .scss .less .html .md .json .yaml…). */
        supports(path: string): boolean
        /** The file <path>'s text formatted. */
        format(path: string, text: string, options?: DevPrettierOptions): Promise<{ ok: true; text: string } | DevPrettierError>
        /** Whether the text is formatted already (Prettier's --check). */
        check(path: string, text: string, options?: DevPrettierOptions): Promise<{ ok: true; formatted: boolean } | DevPrettierError>
    }
    /** 'add-dev' (GEM Shell 2026-11-15): saved in devDependencies. */
    export type DevPackagesOp = 'version' | 'install' | 'add' | 'add-dev' | 'remove'
    /** GEM Shell 2026-11-15: one ESLint problem (lines and columns 1-based). */
    export type DevLintProblem = { line: number; column: number; endLine?: number; endColumn?: number; severity: 'error' | 'warning'; rule: string | null; text: string }
    export type DevLintResult =
        | { ok: true; files: { path: string; problems: DevLintProblem[] }[]; errors: number; warnings: number; cut: boolean; output?: string }
        | { ok: false; error: string; code?: string; output?: string; cancelled?: boolean }
    /** GEM Shell 2026-11-15: a Node tool's run (npm): its output while it works, and a signal that stops it. */
    export type DevToolRunOptions = { onOutput?: (text: string) => void; signal?: AbortSignal }
    export type DevPackagesResult =
        | { ok: true; node?: string; npm?: string; output?: string }
        | { ok: false; error: string; code?: string; output?: string; cancelled?: boolean }
    /**
     * GEM Shell 2026-11-07: sdk.dev().language()'s service (TypeScript). Paths relative, with /; offsets in the file's text.
     * CHANGED (GEM Shell 2026-11-15): it runs in GEM Shell's developer-tools worker: every method answers a Promise
     * (a long type check no longer stops the page); all of them are there.
     */
    export type DevLanguageService = {
        /** TypeScript's version. */
        readonly version: string
        /**
         * The project's files as they are now (.ts .js .vue .json .d.ts; 300 files, 2 MB each, 8 MB in all). aliases:
         * a module name and the project file it is ('gexplorer/widgets' -> 'widgets-sdk.d.ts'); untyped: npm packages
         * whose imports are any. packages (GEM Shell 2026-11-08): the npm packages' own types read from node_modules
         * ('node_modules/<name>/….d.ts' and package.json; 4000 files, 32 MB; the same array again: not read again).
         */
        sync(files: { path: string; text: string }[], options?: { aliases?: Record<string, string>; untyped?: string[]; packages?: { path: string; text: string }[] }): Promise<{ ok: boolean; error?: string }>
        completions(path: string, offset: number): Promise<{ isMember: boolean; items: DevCompletion[] } | null>
        /** 2026-11-08: edits: an auto-import's import to add (an item with module). */
        completionDetails(path: string, offset: number, item: DevCompletion): Promise<{ detail: string; documentation: string; edits?: DevLanguageEdit[] } | null>
        hover(path: string, offset: number): Promise<{ from: number; to: number; text: string; documentation: string } | null>
        /** TypeScript's problems in the file (syntax and types), as you type. */
        problems(path: string): Promise<DevLanguageProblem[]>
        /** Where the name at offset is declared: a project file (path), or outside it (external: 'lib.dom.d.ts', 'vue'). */
        definition(path: string, offset: number): Promise<{ path?: string; external?: string; from: number; to: number }[]>
        /** GEM Shell 2026-11-08: TypeScript's formatting (indentation, spaces; quotes and semicolons as written): edits
         *  on the file's text, in order (apply them from the last one to the first). A .vue file: inside its scripts only. */
        format(path: string, options?: { indent?: number; tabs?: boolean }): Promise<{ from: number; to: number; text: string }[]>
        /** GEM Shell 2026-11-08: whether the name at offset can be renamed (its name and place), or why not. */
        renameInfo(path: string, offset: number): Promise<{ ok: true; name: string; from: number; to: number } | { ok: false; error: string }>
        /** GEM Shell 2026-11-08: the edits renaming it in the project's files (a .vue file's scripts; its template: yours). */
        rename(path: string, offset: number, newName: string): Promise<{ ok: true; edits: DevLanguageEdit[] } | { ok: false; error: string }>
        /** GEM Shell 2026-11-08: its references in the project's files (its declaration marked). */
        references(path: string, offset: number): Promise<{ path: string; from: number; to: number; definition: boolean }[]>
        /** GEM Shell 2026-11-08: the call's signatures around offset (while typing its arguments). */
        signature(path: string, offset: number): Promise<DevSignatureHelp | null>
        /** GEM Shell 2026-11-08: the packages' type files still being prepared (parsed between frames); 0: ready. */
        preparing(): Promise<number>
        dispose(): void
    }
    /** GEM Shell 2026-11-08: a change in one of the project's files (offsets in its text). */
    export type DevLanguageEdit = { path: string; from: number; to: number; text: string }
    /** GEM Shell 2026-11-08: signature help; parameter: the argument the cursor is in. */
    export type DevSignatureHelp = {
        active: number
        parameter: number
        items: { prefix: string; parameters: { text: string; documentation: string }[]; separator: string; suffix: string; documentation: string }[]
    }
    export type DevCompletion = {
        name: string
        /** GEM Shell 2026-11-08: another module's export (an auto-import): completionDetails' edits add its import. */
        module?: string
        /** TypeScript's kind: 'method', 'property', 'function', 'var', 'keyword'… */
        kind: string
        modifiers: string
        sort: string
        insert?: string
        /** The range the completion replaces, when not the word before the cursor. */
        replace?: { from: number; to: number }
        source?: string
        data?: unknown
    }
    export type DevLanguageProblem = { from: number; to: number; severity: 'error' | 'warning' | 'info'; text: string; code: number }
    export type DevInstalledState = 'yours' | 'builtin' | 'none'
    export type DevUninstallResult = { ok: true; removed: boolean } | { ok: false; error: string; cancelled?: boolean }
    export type DevChange = { path: string; kind: 'created' | 'changed' | 'deleted' }
    export type DevInstallResult = { ok: true; type: string; replaced: boolean } | { ok: false; error: string; cancelled?: boolean }
    export type DevPreviewContext = 'grid' | 'sidebar' | 'toolbar'
    export type DevPreviewOptions = { context?: DevPreviewContext; width?: number; height?: number }
    export type DevPreviewHandle = {
        /** Another context or size (width / height null: the default again). false: it was closed. A context the
         *  build doesn't declare is refused (the console says so). */
        set(options: { context?: DevPreviewContext; width?: number | null; height?: number | null }): boolean
        close(): void
    }
    export type DevConsoleMessage = { project: string; level: 'log' | 'info' | 'warn' | 'error' | 'debug'; text: string; at: number }

    export type WidgetMonitor = {
        info(): Promise<{ ok: true; available: boolean; reason?: string; info?: MonitorInfo } | MonitorFailure>
        watch(opts: MonitorWatchOptions, onSample?: (s: MonitorSample) => void): Promise<{ ok: true; watch: MonitorWatch } | MonitorFailure>
    }

    export type WidgetTerminal = {
        shells(opts?: { refresh?: boolean }): Promise<TerminalShellsResult>
        /** cwd '' or left out (GEM Shell 2026-11-06): the user's home folder. */
        open(opts: { shell: string; cwd?: string; cols: number; rows: number }): Promise<{ ok: true; session: TerminalSession } | TerminalFailure>
        sessions(): Promise<TerminalSession[]>
        /**
         * The console's keys inside <el>: while the USER put the focus there (a press in it, Tab into it) and a
         * session is live, every key reaches you, Ctrl / Alt combos and Esc included, and none of your commands or
         * GEM Shell's runs. Except the actions GEM Shell keeps (leave the pane, focus the next / previous pane, the
         * cheat sheet: on the user's keys), unless you claim that key (entry.ts keyboard.claims). Returns the release.
         */
        captureKeys(el: HTMLElement): () => void
    }

    /** sdk.geolocate()'s answer: a city and the CITY's coordinates. */
    export type GeoCity = {
        name: string
        region?: string
        country?: string
        /** ISO 3166-1 alpha-2 ("CA"). */
        countryCode: string
        latitude: number
        longitude: number
    }
    /**
     * Why sdk.geolocate() failed (the Error's `code`): no-gesture (not right after a click or key press in the widget),
     * declined (the user said no), os-off (the system's location is off), unavailable (no position, no city table,
     * or no location on this system yet), timeout, error.
     */
    export type GeolocateErrorCode = 'no-gesture' | 'declined' | 'os-off' | 'unavailable' | 'timeout' | 'error'

    /**
     * entry.ts, 2026-11-01: { cap: 'AppLinks', reason: '…', links: AppLinkDecl[] }. scheme: lower-case letters,
     * digits, + . - ; label: the app's name in the consent dialog and Settings ▸ Permissions.
     * templates (GEM Shell 2026-11-03): the exact shapes of the links the widget opens, at most 8 per scheme, 200
     * characters each: literal text, and {id} for one id (1 to 128 of A-Z a-z 0-9 . _ : - or %3A; no / ? & # = +):
     *   ['steam://rungameid/{id}', 'com.epicgames.launcher://apps/{id}?action=launch&silent=true']
     * A link must match one whole: nothing can be added after the id (launch arguments, other commands). The backend
     * checks it too, against the templates the user approved. prefixes (2026-11-01, deprecated): each read as
     * "<prefix>{id}", with a console warning.
     */
    /**
     * launch (2026-11-02): the app has a launcher command in GEM Shell (today only 'battlenet'): appLinks().launch(scheme,
     * code) starts its game through the app's own program (Battle.net.exe --exec="launch <code>"), the same permission
     * as its links.
     */
    export type AppLinkDecl = { scheme: string; templates?: string[]; /** @deprecated templates */ prefixes?: string[]; label?: string; launch?: boolean }
    /**
     * An entry of entry.ts `capabilities` (the plain string 'Read' is the same as { cap: 'Read' }). reason: shown in
     * GEM Shell's questions. together (GEM Shell 2026-11-06, H10): asked in ONE question with your other `together`
     * ones, the first time you need any of them (README "Several permissions in one question"). Only STANDING
     * permissions can be grouped: Network, Geolocation, Terminal, AppLinks (each declared scheme), Apps (the list).
     * Scoped ones (Read, Write, Metadata, Exec, Permissions: about a folder or a file) are asked when the path is known:
     * `together` on them is ignored, with a console warning.
     */
    export type WidgetCapabilityDecl = { cap: string; reason?: string; together?: boolean; links?: AppLinkDecl[]; /** PageData: your rules files (2026-11-22) */ rules?: PageDataRules[] }
    /**
     * 2026-11-22: a PageData rules file (schema 1), plain JSON. GEM Shell checks it and leaves it out, with a console
     * error, when it can't be used: addresses only on its `domains` (each covered by your Web domains), never a sign-in
     * or account page, no path naming a password, a token, a key, a cookie or a session id. `label`s (optional) word
     * GEM Shell's question: a page's ("your subscriptions"), an item kind's ("channels"). The question and its grant
     * cover what the file reads: its pages (addresses, parameters, page variable), its kinds of items and their field
     * names. A new version reading other ones is asked again; one only fixing how they're read is not.
     */
    export type PageDataRules = {
        schema: number; site: string; version: string; domains: string[]; base?: string; lang?: string; requires?: string[]; about?: string
        pages: Record<string, { label?: string; /** minutes, 1 to 1440 (default 30) */ fresh?: number; url: string; params?: Record<string, string>; data: { var: string }; collect: string[]; skipUnder?: string[]
            /** 2026-11-23 (requires 'more'): the next parts of the list: the page's own requests at `response` (a path of the site) while GEM Shell scrolls it, `max` scrolls (1 to 10). Part of the grant. */
            more?: { response: string; max: number } }>
        items: Record<string, { label?: string; find: string; when?: unknown; key?: string; let?: Record<string, unknown>; fields: Record<string, unknown>; optional?: string[] }>
    }
    /**
     * entry.ts contexts.grid sizes (GEM Shell 2026-11-06; README "Your size in a hub"). width / height in px: what
     * your content needs (minSize) or can use (maxSize), turned into cells with the hub's cell size when the user adds
     * or resizes you (rounded up). cols / rows: cells (deprecated: a cell's size changes with the window).
     */
    export type GridSizeDecl = { width?: number; height?: number; /** @deprecated use px */ cols?: number; /** @deprecated use px */ rows?: number }
    /** Your starting size: a share of the hub's grid ('50%') or px; cols / rows deprecated. */
    export type GridDefaultSizeDecl = { width?: number | `${number}%`; height?: number | `${number}%`; /** @deprecated */ cols?: number; /** @deprecated */ rows?: number }
    /**
     * Why sdk.appLinks().open() didn't open: no-gesture (not right after a click or key press in the widget),
     * not-declared (no declared prefix fits), declined (the user said no, or revoked it), not-registered (no app
     * on this computer opens the scheme: the app isn't installed), bad-argument (not a usable link), failed.
     */
    export type AppLinkReason = 'no-gesture' | 'not-declared' | 'declined' | 'not-registered' | 'bad-argument' | 'failed'
    export type AppLinkResult = { ok: true } | { ok: false; reason: AppLinkReason; error?: string }
    export interface WidgetAppLinks {
        open(uri: string): Promise<AppLinkResult>
        available(scheme: string): Promise<boolean>
        /**
         * 2026-11-02 (older GEM Shells: absent): starts a game through a store's own program, for a store with no link
         * that does (Battle.net: battlenet:// only opens its page). scheme declared with launch: true; code: the store's
         * launch code (Battle.net: 2 to 8 letters or digits, "Pro", "WoW", "Fen"). Same rules as open().
         */
        launch?(scheme: string, code: string): Promise<AppLinkResult>
    }

    /**
     * 2026-11-12: sdk.web(). entry.ts: { cap: 'Web', reason: '…', domains?: string[], userAdded?: boolean, together?: boolean }.
     * Reasons: not-allowed (not one of your domains, or a user-added one not added yet), no-gesture (addDomain without
     * the user's click or key press), declined (the user said no, or revoked it), bad-argument (not a usable address or
     * domain), failed.
     */
    export type WebReason = 'not-allowed' | 'no-gesture' | 'declined' | 'bad-argument' | 'failed'
    export type WebResult = { ok: true } | { ok: false; reason: WebReason; error?: string }
    export interface WebSurface {
        /** The page shown now (its last top-level address). */
        readonly url: string
        /** One of your domains only (not a site the user only continued to from the bar). A browsing surface: any public site. */
        load(url: string): Promise<WebResult>
        back(): void
        forward(): void
        reload(): void
        /** Your surface's own address, after every page change. Returns the unsubscribe. */
        onNavigate(cb: (url: string) => void): () => void
        /**
         * NEW (GEM Shell 2026-12-08, GEM Navigator; a browsing surface, `browse: true`): the page's history as Chromium
         * keeps it, on each change: its entries (an id and an address, the last 100) and the current one's index. Compare
         * with the last one: a new entry is a new page; the same entry with another address a replace (a redirect, the
         * site's own, desktop / mobile); the index moved: Back / Forward, whoever did it (the mouse's own buttons too).
         * Older GEM Shells: absent.
         */
        onHistory?(cb: (h: WebHistory) => void): () => void
        /** NEW (GEM Shell 2026-12-08; a browsing surface): the page's title, when it changes. */
        onTitle?(cb: (title: string) => void): () => void
        /** NEW (GEM Shell 2026-12-08; a browsing surface): a page loaded, or couldn't be (error: WebView2's WebErrorStatus, status: the server's). */
        onLoaded?(cb: (l: WebLoaded) => void): () => void
        /** 2026-11-22 (older GEM Shells: absent): ads and trackers GEM Shell blocked on the page shown now. */
        readonly blocked?: number
        /** 2026-11-22: blocking applies to this surface now (on in Settings, for its site and for this copy of your widget). */
        readonly blocking?: boolean
        /** 2026-11-24 (Encourage this creator): how many creators the user encourages (never which; the list is the user's, in GEM Shell's Settings). */
        readonly encouraged?: number
        /** 2026-11-24: this page is an encouraged creator's: not filtered, its ads play (the user's choice, in the shield's menu). */
        readonly creatorEncouraged?: boolean
        /** 2026-11-24 (Encourage, fix 1): after the user's click or key press in the widget, the creator of the page it shows encouraged (true) or not; GEM Shell's snackbar says so, with Undo. Older shells: absent (use showBlocking). */
        encourage?(on: boolean): Promise<WebResult>
        /** 2026-11-22: the count or the state changed (throttled). Returns the unsubscribe. */
        onBlocked?(cb: (info: WebBlocked) => void): () => void
        /**
         * 2026-11-22: GEM Shell's ad blocking menu beside `anchor` (default: the surface's element), right after the
         * user's click or key press in your widget (no-gesture otherwise). Its switches are the user's: this copy of
         * your widget, the site for every widget, Settings. Your widget can't turn blocking off itself.
         */
        showBlocking?(anchor?: HTMLElement | { x: number; y: number }): Promise<WebResult>
        /** 2026-11-22 (older GEM Shells: absent): its page plays sound now (it keeps running out of view while it does). */
        readonly playing?: boolean
        /** 2026-11-22: its sound is off. */
        readonly muted?: boolean
        /** 2026-11-22: playing or muted changed. Returns the unsubscribe. */
        onAudio?(cb: (info: WebAudio) => void): () => void
        /** 2026-11-22: its sound off / on. */
        mute?(muted: boolean): void
        /**
         * 2026-11-25 (older GEM Shells: absent): the page's video (the one playing, else the largest) in picture in
         * picture, the system's floating window over everything, or out of it ('toggle' by default). Right after a
         * click or key press in your widget (no-gesture otherwise): GEM Shell forwards that gesture to the page. While a
         * video floats, the page keeps running out of view (like sound). error: "unsupported:…" (the browser doesn't
         * allow it), "no-video:…", or the page's own refusal.
         */
        pip?(on?: boolean | 'toggle'): Promise<{ ok: true; on: boolean } | { ok: false; reason: WebReason; error?: string }>
        /** 2026-11-25: a video of the page is in picture in picture now (onMedia's `pip` says when it changes). */
        readonly inPip?: boolean
        /**
         * 2026-11-25 (older GEM Shells: absent): the page goes over another element of your widget (its box, one of
         * its open popovers or floating windows) as it is: no reload, a playing video goes on. Send its regions again
         * for the new element's size. false: not an element of your widget.
         */
        moveTo?(el: HTMLElement): boolean
        /**
         * 2026-11-25 (older GEM Shells: absent): the page's main video (playing first, then the largest) played,
         * paused or toggled. 'play' and 'toggle' right after a click or key press in your widget (no-gesture
         * otherwise); 'pause' at any time. The state after.
         */
        media?(what: 'play' | 'pause' | 'toggle'): Promise<{ ok: true; playing: boolean } | { ok: false; reason: WebReason; error?: string }>
        /** 2026-11-22 (older GEM Shells: absent): the version it asks sites for now. */
        readonly version?: 'desktop' | 'mobile'
        /** How it's chosen: 'auto' (by the surface's width), or what you set. */
        readonly versionMode?: WebVersion
        /** 'auto', 'desktop' or 'mobile'. A change loads the page again; a playing video goes on where it was. */
        setVersion?(mode: WebVersion): void
        /**
         * 2026-12-05 (older GEM Shells: absent): the colour scheme its page is told (prefers-color-scheme): 'light' or
         * 'dark' ('' before it opens). A site following the device's theme (YouTube's default) draws its own light or
         * dark look from it.
         */
        readonly scheme?: 'light' | 'dark' | ''
        /** How it's chosen: 'theme' (default: the theme's background where your widget is), or what you set. */
        readonly schemeMode?: WebScheme
        /**
         * 'theme', 'light' or 'dark' (a widget drawn dark in a light theme asks for 'dark'). A change loads the page
         * again (sites read it when they load); a playing video goes on where it was.
         */
        setScheme?(mode: WebScheme): void
        /**
         * 2026-12-05 (older GEM Shells: absent): its page recoloured to fit the theme (true), or in its own colours (false,
         * the default). The site's neutral colours (backgrounds, surfaces, text, dividers, hover layers) take their place
         * on the theme's background-to-text scale; colourful ones are kept. opts override it: keep (colours left alone),
         * accent (colours that become the theme's accent), pin (a colour to a role). Colours: #hex or rgb()/rgba(), 16
         * per list at most. Kept across its pages and the theme's changes. What it can't reach: colours a site writes
         * straight into its rules (not through CSS variables).
         */
        recolour?(on: boolean, opts?: WebRecolour): Promise<WebResult>
        /**
         * 2026-11-24 (older GEM Shells: absent): parts of the page placed into your tiles, from ONE live page (one
         * player, one load). `place`: each region's rectangle in px from the surface element's top-left; the regions are
         * those your rules file declares for `site` ("regions": names and selectors; the first selector that matches
         * wins). Your own page shows everywhere else over the element (its tiles' heads, your own parts, the gaps):
         * put those INSIDE the surface's element. null: the whole page again. At least 120 x 68 px each, 8 at most.
         * theme (default true): the site's colour variables from GEM Shell's Appearance (your rules file's "theme":
         * { "--site-var": "bg" | "surface" | "surface-2" | "fg" | "fg-muted" | "border" | "accent" | "accent-fg" |
         * "danger" }). Call it again when your tiles move (it replaces the last placement).
         */
        regions?(site: string, place: Record<string, WebRegionRect> | null, opts?: { theme?: boolean }): Promise<WebResult>
        /**
         * 2026-11-24 (older GEM Shells: absent): the page's main video / audio, about once a second while it changes:
         * { playing, time, duration, ended } (seconds). No permission. Returns a function that stops listening.
         */
        onMedia?(cb: (m: WebMedia) => void): () => void
        /**
         * 2026-11-24 (older GEM Shells: absent): what the page shown says NOW, from your rules file's "now" fields for
         * `site`: cb({ name: text | null }) each time they change (about once a second at most). Under your PageData
         * permission (the field names are part of it: GEM Shell asks). Each field: a parameter of the page's address
         * ({ "param": "v" }), or one element's attribute or text ({ "selector": [...], "attr": "href" } | "text": true),
         * 200 characters at most, `match`: a pattern whose first group is kept. Never a form field, never on a sign-in
         * page. One `now` per surface: a second call replaces the first. stop() ends it.
         *   "now": { "label": "the video you're watching", "fields": { "videoId": { "param": "v" },
         *            "title": { "selector": "ytd-watch-metadata #title h1", "text": true } } }
         */
        now?(site: string, cb: (fields: Record<string, string | null>) => void): Promise<WebResult & { stop?: () => void }>
        /**
         * 2026-11-24 (older GEM Shells: absent): what the page shown GETS from its site, read through your rules file's
         * "responses" for `site`: cb({ response, page, items }) each time one comes. Each response: a name, the page's own
         * JSON responses at `url` (a path on your rules' domains) and / or its global `var` (read when a document loads,
         * not after the site moved on in-page), and the kinds of `items` taken out of them (the same item rules as your
         * pages). You get those items only, as plain values (never the response). Under your PageData permission (the
         * names, paths, variables and items are part of it: GEM Shell asks). JSON only, status 200, 6 MB at most, 30 per
         * 10 s; never a request's body, never on a sign-in page. One `onData` per surface: a second call replaces the
         * first. stop() ends it. Needs "requires": ["responses"].
         *   "responses": { "video": { "url": "/youtubei/v1/player", "var": "ytInitialPlayerResponse", "item": "videoOwner" } }
         */
        onData?(site: string, cb: (d: WebData) => void): Promise<WebResult & { stop?: () => void }>
        /** Ends it (GEM Shell also does when your widget's instance goes). */
        dispose(): void
    }
    /** 2026-11-22: page: blocked on the page shown now; total: since the surface opened; blocking: as WebSurface.blocking. */
    export type WebBlocked = { page: number; total: number; blocking: boolean; /** 2026-11-24 */ encouraged?: number; /** 2026-11-24 */ creatorEncouraged?: boolean }
    /** 2026-11-22: a surface's sound. */
    export type WebAudio = { playing: boolean; muted: boolean }
    /** 2026-11-24: the page's main video / audio (WebSurface.onMedia): seconds. */
    /** 2026-11-25: pip, a video of the page is in picture in picture (older GEM Shells: absent). */
    export type WebMedia = { playing: boolean; time: number; duration: number; ended: boolean; pip?: boolean }
    /** 2026-11-24: what one response (or the page's global) carried (WebSurface.onData); page: the address it came on. */
    export type WebData = { response: string; page: string; items: Record<string, Array<Record<string, string | number | boolean | Array<string | number | boolean>>>> }
    /** 2026-11-24: a region's place, px from the surface element's top-left (WebSurface.regions). */
    export type WebRegionRect = { x: number; y: number; width: number; height: number }
    /** 2026-11-22: which version of sites a surface asks for (surface(el, { url, version })). */
    export type WebVersion = 'auto' | 'desktop' | 'mobile'
    /** NEW (GEM Shell 2026-12-08): a browsing surface's history (WebSurface.onHistory). */
    /**
     * NEW (GEM Shell 2026-12-10): navSeq, the latest new load's number; byPage, the page started it (a script, a timed
     * redirect: not the user, not GEM Shell, not Back / Forward / Reload). A new entry with byPage and a new navSeq: the
     * page before sent you on by itself (sdk.navigate { leftByItself: true }).
     */
    export type WebHistory = { canBack: boolean; canForward: boolean; index: number; entries: Array<{ id: number; url: string }>; navSeq: number; byPage: boolean }
    /** NEW (GEM Shell 2026-12-08): a page loaded, or couldn't be (WebSurface.onLoaded). */
    /** 2026-12-08: `certificate` true: the page failed because its certificate did (an expired one, a wrong site...). */
    /** 2026-12-09: `superseded` true: a newer load of the page began before this one ended (a Back, a site's own
     *  redirect): its error isn't the page's failure. */
    export type WebLoaded = { ok: boolean; error: string; status: number; certificate?: boolean; superseded?: boolean }
    /** 2026-12-05: how a web page's colour scheme is chosen (WebSurface.setScheme). */
    export type WebScheme = 'theme' | 'light' | 'dark'
    /** 2026-12-05: a page recoloured to fit the theme, and its overrides (WebSurface.recolour). */
    export type WebRecolour = { keep?: string[]; accent?: string[]; pin?: Record<string, 'bg' | 'fg' | 'accent' | 'keep'> }
    /**
     * 2026-11-22: why sdk.pageData(site).read() gave nothing. not-declared (no usable rules for the site: the console
     * says why), bad-argument (no such page, or a parameter missing or not matching its pattern), declined (the user
     * said no), no-data (the page had none of its data: signed out?), needs-update (read, but nothing your rules collect
     * was found: the site changed; 2026-11-25: not on a page your rules mark `"mayBeEmpty": true`, where finding nothing
     * is a normal answer: ok with empty lists), busy (300 reads of the site today), failed.
     */
    export type PageDataReason = 'not-declared' | 'bad-argument' | 'declined' | 'no-data' | 'needs-update' | 'busy' | 'failed' | 'not-cached' | 'challenge'
    /** Text, numbers, true / false, short lists of those: what your rules' fields give. */
    export type PageDataValue = string | number | boolean | Array<string | number | boolean>
    export type PageDataItems = Record<string, Array<Record<string, PageDataValue>>>
    export type PageDataResult =
        | { ok: true; items: PageDataItems; /** when it was read (ms) */ at: number; /** from GEM Shell's cache */ cached: boolean; problems: string[]; /** 2026-11-23: parts of the list read beyond the page (older shells: absent) */ more?: number; /** 2026-11-25: the choice made before reading (older shells: absent: the page as it is) */ chosen?: string }
        /**
         * 2026-11-26: reason 'challenge': the site asked whether a person is there (its rules' `challenge` addresses, or a
         * captcha box on the page). GEM Shell shows that page to the person in a window of its own and holds your reads
         * of the site (they wait) until it's answered or the window is closed; `url`: its address. Nothing to do on your
         * side but not counting it as an empty page.
         */
        | { ok: false; reason: PageDataReason; error?: string; problems?: string[]; url?: string }
    export type PageDataPage = { name: string; label: string; params: string[]; collects: Array<{ kind: string; label: string; fields: string[] }>; /** 2026-11-23: how many more parts a read may ask for (0: none) */ more?: number }
    export interface WidgetPageData {
        readonly site: string
        /** Your rules' pages for this site (their labels, parameters, what each collects). */
        pages(): Promise<PageDataPage[]>
        /**
         * A page's items. fresh: read again (unless the last read is under a minute old). 2026-11-23: more: on a page whose
         * rules have `more`, GEM Shell scrolls it that many times (its max at most), adding the next parts of the list
         * (each counts as a read of the day; kept in the cache: asking no more, or as many, again doesn't scroll again).
         * 2026-11-25: choose: on a page whose rules have that choice (`choices`: { oldest: { label, click: [selectors],
         * text: '^Oldest$', response: '/youtubei/v1/browse' } }), GEM Shell's hidden reader makes that ONE click first (a
         * sort, a tab) and gives the list it brings (`chosen` says it was made; an older shell gives the page as it is).
         * Fenced: the text pattern may take no word of an action (Subscribe, Delete, Buy...), only a choice control is
         * clicked (a tab, an option), and after it nothing that could change anything leaves the page but the declared
         * response's request. Part of your PageData permission (the choice's label is in GEM Shell's question).
         * 2026-11-26 (older GEM Shells: never called): onPart, with `more` or `choose`: the parts as they come, before the
         * read ends: part 0 the page's list (with a choice, the chosen list), then 1, 2... each more of it. `items`: what
         * that part adds (by each kind's key), plain like the result's; its pictures may be asked for (image()) at once.
         * The result still has everything. A read already running for the same page gives this caller its result only.
         * 2026-11-26: cachedOnly: only what GEM Shell has kept (any age: a scan's reads), never a read of the site;
         * none: reason 'not-cached'.
         */
        read(page: string, params?: Record<string, string>, opts?: { fresh?: boolean; more?: number; choose?: string; onPart?: (p: { items: PageDataItems; part: number }) => void; cachedOnly?: boolean }): Promise<PageDataResult>
        /**
         * 2026-11-22: a picture an item gave you (an avatar, a thumbnail), as a local address for <img> (GEM Shell's image
         * cache, your room). Only addresses GEM Shell handed you in an item; re-encoded, at most 4096 px a side.
         */
        image(url: string, opts?: { width?: number; height?: number; fit?: 'cover' | 'contain'; format?: 'jpeg' | 'png' }): Promise<PageDataImageResult>
        /**
         * 2026-11-26 (older GEM Shells: absent): a list of reads of one page, run by GEM Shell as a job of this copy
         * (`kind`: one your entry.ts `jobs` declares). It goes on while your widget isn't on screen: each entry is your
         * own read (your PageData permission, the day's cap, the cache), 6 to 30 s after the last one (at once when
         * the cache answered). Its card in the operations tray (while you're not on screen): the title, "37 of 231",
         * Pause, Open, Stop. Asked again while it runs, the entries it doesn't have yet are added (new channels).
         * 500 entries at most. It stops at the day's cap ('busy') or a refusal. Not kept across a restart: ask again
         * for what you still lack (your own reads of what it did read are cached).
         */
        scan?(page: string, list: Array<Record<string, string>>, opts: { kind: string; title: string; fresh?: boolean }): PageDataScan | { ok: false; reason: 'bad-argument'; error: string }
        /** 2026-11-26: this copy's scan of <kind> (since GEM Shell started): how far it got, and its handle; null: none. */
        scanState?(kind: string): (PageDataScanState & { handle: PageDataScan }) | null
    }
    export type PageDataScanState = { running: boolean; paused: boolean; done: number; total: number; failed: number; stopped?: string }
    export type PageDataScan = {
        readonly ok: true
        state(): PageDataScanState
        /** Each read as it ends, while you listen: call the returned function on unmount. */
        onItems(cb: (params: Record<string, string>, result: PageDataResult) => void): () => void
        stop(): void
    }
    export type PageDataImageResult =
        | { ok: true; url: string; width: number; height: number }
        | { ok: false; reason: 'not-from-page' | 'declined' | 'bad-argument' | 'failed'; error?: string }

    export interface WidgetWeb {
        /** 2026-11-25: `key` (letters, digits, - _; 40 at most): the page kept under it while a job holds it comes back over `el`, as it is (see WidgetJob.hold). */
        /**
         * NEW (GEM Shell 2026-12-08, GEM Navigator): `browse: true`, a BROWSING surface, for a browser (`role: 'browser'`)
         * only: any public site the user goes to (no domains, never the bar; never this computer or the local network),
         * with your browser's own sign-ins; its page's title, icon and connection show in GEM Shell's path bar and tab.
         * README "A browser for GEM Navigator".
         *
         * NEW (GEM Shell 2026-12-10): `pageMenu` (default true): a right-click on your page opens GEM Shell's page menu
         * (Copy, Paste, Open in a new tab, Copy link address, Open in your browser…), arranged by the user in the context
         * menu editor ("Web pages"). `false`: no menu (a page that is your widget's own interface: a game, a map).
         */
        surface(el: HTMLElement, opts: { url: string; version?: WebVersion; key?: string; browse?: boolean; pageMenu?: boolean }): Promise<WebSurface | { ok: false; reason: WebReason; error?: string }>
        /**
         * userAdded only, right after the user's click or key press in your widget: the consent dialog for that domain.
         * CHANGED (GEM Shell 2026-12-06): asked for its site (news.bbc.co.uk → bbc.co.uk, as siteOf names it); `domain`
         * in the answer is the site asked for.
         */
        addDomain(domain: string): Promise<WebResult & { domain?: string }>
        /**
         * NEW (GEM Shell 2026-12-06; older shells: absent): the site an address belongs to, its registrable domain from
         * the Public Suffix List (news.bbc.co.uk → bbc.co.uk, a.b.github.io → b.github.io), as GEM Shell asks about it
         * (addDomain, the consent, a user-added page's domain). null: not a site a surface can show (not http(s), an IP
         * address, a local name, a public suffix alone). No permission, no gesture; synchronous.
         *   const site = web.siteOf(story.url)   // 'bbc.co.uk'
         */
        siteOf?(url: string): string | null
        /** 2026-11-24 (Encourage this creator): how many creators the user encourages (their pages unfiltered); 0 when unknown. Older shells: absent. */
        encouraged?(): Promise<number>
        /**
         * 2026-11-25 (older shells: absent): which of these creators (their ids on the site, 2000 at most) the user
         * encourages, on `site`: one of your rules files (its first domain is the list's site). Under your PageData
         * permission for that site (GEM Shell asks as for your pages). For a filter of the creators you show; the list
         * itself stays GEM Shell's. Ask again when WebBlocked.encouraged changes.
         */
        encouragedAmong?(site: string, ids: string[]): Promise<WebResult & { ids?: string[] }>
    }

    /** One program of sdk.installedApps().list() (a desktop program's uninstall entry). */
    export type InstalledApp = {
        /** Stable: 'win32:<hive>:<uninstall key name>', or 'store:<app id>'. */
        id: string
        /** 'desktop': an uninstall entry; 'store' (2026-11-01): a packaged app (a Store app, an Xbox game). */
        kind: 'desktop' | 'store'
        /** A Store app's id ("<package family name>!<app id>"), what launch() takes; its folder is installLocation. */
        appId?: string
        name: string
        publisher?: string
        version?: string
        installLocation?: string
        /** yyyy-mm-dd */
        installDate?: string
        sizeKb?: number
        /** The program (or icon file) the entry names, an .exe or .ico path, without its ",0". */
        displayIcon?: string
        /** The entry's key name ('Uplay Install 635', 'Steam App 620'), never a registry path. */
        uninstallKey: string
    }
    /**
     * Why sdk.installedApps() refused: no-gesture (launch, not right after a click or key press in the widget),
     * declined (the user said no), not-installed (no such Store app), bad-argument (not an app id: "<package
     * family name>!<app id>"), unsupported (not on this system yet: Linux), failed.
     */
    export type InstalledAppsReason = 'no-gesture' | 'declined' | 'not-installed' | 'bad-argument' | 'unsupported' | 'failed'
    export interface WidgetInstalledApps {
        list(opts?: { refresh?: boolean }): Promise<{ ok: true; apps: InstalledApp[] } | { ok: false; reason: InstalledAppsReason; error?: string }>
        launch(appId: string): Promise<{ ok: true } | { ok: false; reason: InstalledAppsReason; error?: string }>
    }

    // ── Widget settings (entry.ts `settings`, 2026-10-30) ─────────────────
    // Declared fields; GEM Shell draws them on the widget's page in Settings, checks and stores the values (one set
    // per widget type), and hands them over through sdk.settings().
    export type WidgetSettingValue = boolean | string | number | string[] | Array<{ key: string; value: string }>
    export type WidgetSettingShowWhen = { key: string; equals?: unknown; in?: unknown[]; truthy?: boolean }
    type WidgetSettingBase = { key: string; label: string; hint?: string; showWhen?: WidgetSettingShowWhen }
    /** One field of entry.ts `settings.fields` (a key: a letter, then letters, digits, _ or -; 40 at most). */
    export type WidgetSettingField =
        | (WidgetSettingBase & { type: 'toggle'; default?: boolean })
        | (WidgetSettingBase & { type: 'choice'; choices: Array<{ value: string | number; label: string }>; default?: string | number })
        /** A dynamic choice of widget types currently providing an extension point. */
        | (WidgetSettingBase & { type: 'provider'; point: string; default?: string; automaticLabel?: string; builtinLabel?: string })
        | (WidgetSettingBase & { type: 'number'; min?: number; max?: number; step?: number; unit?: string; slider?: boolean; default?: number })
        | (WidgetSettingBase & { type: 'text'; maxLength?: number; placeholder?: string; default?: string })
        | (WidgetSettingBase & { type: 'path'; kind?: 'folder' | 'file' | 'any'; default?: string })
        | (WidgetSettingBase & { type: 'color'; default?: string })
        | (WidgetSettingBase & { type: 'list'; item?: 'text' | 'path'; kind?: 'folder' | 'file' | 'any'; maxItems?: number; default?: string[] })
        | (WidgetSettingBase & { type: 'keyValue'; keyLabel?: string; valueLabel?: string; maxItems?: number; default?: Array<{ key: string; value: string }> })
        /**
         * A button on the widget's page: runs the handler of every open instance (sdk.settings().onAction(key, fn)).
         * whenClosed 'queue' (2026-11-01): with no instance open, the button asks for it; the first instance that
         * opens runs it once, a moment after it registers the handler (a request older than 3 days is dropped).
         */
        | (WidgetSettingBase & { type: 'action'; buttonLabel?: string; whenClosed?: 'queue' })
        /**
         * One of the widget's secrets (2026-11-01; sdk.secrets(): they belong to the widget type, every instance
         * uses them). GEM Shell's page shows whether it is saved, and enters (its own box), replaces or forgets it,
         * with no instance open. name and hosts as in secrets().prompt. It has no value in `values`: when the user
         * saves or forgets it there, the instances hear onChange(values, <this field's key>).
         */
        | (WidgetSettingBase & { type: 'secret'; name: string; hosts: string[]; kind?: 'value' | 'client-credentials'; tokenUrl?: string })
    /** entry.ts `settings`. */
    export type WidgetSettingsDecl = {
        fields: WidgetSettingField[]
        groups?: Array<{ title: string; description?: string; keys: string[] }>
    }
    // ── Colours the user can change (entry.ts `customize`, GEM Shell 2026-11-18; settings, enabledWhen 2026-11-18;
    //    surfaces 2026-11-20) ──────────────────────────────────────────────────────────────────────────────────────
    // CHANGED (GEM Shell 2026-11-30, R2): you no longer write `customize` in entry.ts: declare your colours in your
    // components' <style skin> blocks (@colours, README "Writing a widget's look"); the build gives entry.ts this list
    // (enabledWhen read from where they're used). The types below are its shape, as GEM Shell receives it.
    /** A palette colour of the user's theme, for a value's `designed` and `textOn`. */
    export type WidgetPaletteKey =
        | 'bg' | 'surface1' | 'surface2' | 'surface3' | 'sunken' | 'fg' | 'muted' | 'border' | 'accent' | 'onAccent'
        | 'danger' | 'success' | 'warning' | 'info' | 'cat1' | 'cat2' | 'cat3' | 'cat4' | 'cat5' | 'cat6'
    /**
     * One colour the user may change. Your CSS uses var(--my-<name>), always set by GEM Shell on your widget's host (as
     * designed, the theme's, or one copy's own): no fallback needed. --my- is reserved for this.
     *   name         a-z, 0-9, '-' (40 at most), unique in the whole widget (every group). KEEP IT ACROSS VERSIONS:
     *                themes store the user's colours by it; a renamed value loses them (and a theme made for your
     *                widget stops reaching it)
     *   designed     what it is as you designed it: a palette colour ('accent') or one of GEM Shell's variables
     *                ('--btn-bg'; not a --my- one)
     *   textOn       for the readability check: what this colour is read on, another value's name or a palette key
     *   kind         for the readability check: 'text' (the strictest), 'fill', 'control', 'decor'.
     *                GEM Shell 2026-11-29: a 'fill' value may also be a gradient (a theme's, a skin's: for a background);
     *                a 'ratio' value isn't a colour: a ratio of GEM Shell's radius (Roundness), with of: 'radius' and
     *                designed: a number (0-4; 1 is GEM Shell's own radius): var(--my-<name>) is a length, for
     *                border-radius (a skin can make your corners squarer while they still follow Roundness)
     *   enabledWhen  CHANGED (GEM Shell 2026-11-29: a look you choose is a skin's variant, not a setting): used only
     *                while the skin worn shows one version of you: { variant: '<a variant your tags declare>', is:
     *                '<option>' | ['<option>', …] }. Otherwise the Widget skins page greys it, with the reason, and the
     *                readability check and Surprise me leave it out
     * NEW (GEM Shell 2026-11-29): YOUR DEFAULT SKIN. widgets/<type>/skin.css (README, "Default skin") gives these values
     * as your default skin designs them (:root { --my-<name>: … }); what it doesn't give stays as `designed`.
     */
    export type WidgetCustomizeValue = {
        name: string
        label?: string
        designed: WidgetPaletteKey | `--${string}`
        textOn?: string
        kind?: 'text' | 'fill' | 'control' | 'decor'
        enabledWhen?: WidgetVariantWhen
    } | {
        /** GEM Shell 2026-11-29: a ratio of GEM Shell's radius (Roundness): var(--my-<name>) is a length. */
        name: string
        label?: string
        kind: 'ratio'
        of: 'radius'
        /** 0-4: 1 is GEM Shell's own radius, 0.5 half of it, 0 square. */
        designed: number
        enabledWhen?: WidgetVariantWhen
    }
    /** NEW (GEM Shell 2026-11-29): a value used only while the skin worn shows <variant> as one of <is>. */
    export type WidgetVariantWhen = { variant: string; is: string | string[] }
    /**
     * entry.ts `customize: WidgetCustomizeGroup[]` (20 groups, 40 values each at most): what Appearance ▸ <your widget>
     * shows. A bad entry is left out with a console warning naming it.
     *   id        a-z, 0-9, '-' (40 at most), unique. Keep it across versions, like a value's name.
     *   marks     CSS selectors (inside your widget, 10 at most) of the group's elements, for inspect mode (Customize
     *             a part…); or put data-gem-part="<id>" on them. A part is an area whose colours Appearance changes:
     *             never skinned, never glass.
     *   REMOVED (GEM Shell 2026-11-29): settings (a look you choose is a skin's variant: data-gem-skin-variant; every
     *             setting is in Settings ▸ your widget)
     *   surface   the group's surfaces can take a finish (GEM Shell 2026-11-20): glass over a picture today, a skin
     *             later. Mark each element whose background takes it with data-gem-surface="<id>" (inside your
     *             widget). true: its glass is tinted with --gex-surface; '--my-<name>' (one of the group's values):
     *             tinted with that colour. The user turns the glass off per group (Appearance, the theme's).
     */
    export type WidgetCustomizeGroup = {
        id: string
        label?: string
        values: WidgetCustomizeValue[]
        marks?: string[]
        surface?: true | `--my-${string}`
    }
    /** entry.ts `preview` (GEM Shell 2026-11-18): the preview copy's own starting config, over your `defaults`. */
    export type WidgetPreviewDecl = {
        config?: { data?: Record<string, unknown>; view?: Record<string, unknown> }
        /**
         * NEW (GEM Shell 2026-11-22): one line about a removed copy's data, shown in Add widget ▸ Removed ("3 boards,
         * 42 notes"). Called without your widget on screen, with that copy's data, read-only. null: nothing to say.
         */
        summary?: (data: WidgetInstanceData) => Promise<string | null> | string | null
    }

    // ── A copy's own data: sdk.instanceData() (GEM Shell 2026-11-22) ────────────────────────────────────────────
    /** A document of the copy's: its name (letters, digits, . _ - and up to 3 "/"), size and last save. */
    export type InstanceDocInfo = { name: string; bytes: number; modified: number }
    /** A copy of your widget placed now: id (pass it to of()), its place's name ("Home hub", "Sidebar"), where in it. */
    export type WidgetCopyInfo = { id: string; label: string; where: string; self: boolean }
    /** What a live document's onChange hears: another holder's changed(detail), or external (another window saved). */
    export type LiveChange = { detail?: unknown; external: boolean }
    export interface LiveDoc<T> {
        /** The value: one object for every holder in the page. Change it in place then changed(), or set .value. */
        readonly value: import('vue').ShallowRef<T>
        /** Bumped on every change: read it in a computed to follow changes made in place. */
        readonly version: Readonly<import('vue').Ref<number>>
        /** Resolves once it's read. */
        readonly ready: Promise<void>
        /** No document and no init to make one (another copy's that was deleted). */
        readonly missing: Readonly<import('vue').Ref<boolean>>
        /** Something changed: the other holders hear it (onChange, version); saved shortly. detail: handed to them. */
        changed(detail?: unknown): void
        /** Saves what is pending now. */
        flush(): Promise<void>
        /** The other holders' changes; external: another window saved a newer copy (value replaced). Returns its off. */
        onChange(fn: (c: LiveChange) => void): () => void
        /** Done with it (on unmount): the last holder saves what is pending. */
        release(): void
    }
    export interface WidgetInstanceData {
        /** This copy's id: stable, also when the user places it again from Removed. */
        readonly id: string
        live<T>(name: string, init?: () => T): LiveDoc<T>
        read<T = unknown>(name: string): Promise<T | null>
        write(name: string, value: unknown): Promise<void>
        remove(name: string): Promise<boolean>
        list(): Promise<InstanceDocInfo[]>
        copies(): Promise<WidgetCopyInfo[]>
        of(id: string): WidgetInstanceData
    }

    /** sdk.prefs() (2026-10-31): GEM Shell's file preferences, the user's, read-only. */
    export interface WidgetShellPrefs {
        /** Show files and folders marked hidden. */
        showHidden: boolean
        /** Show protected system files (hidden AND system: desktop.ini, $Recycle.Bin…). */
        showProtected: boolean
    }

    export interface WidgetSettings {
        /** Read-only and reactive: every declared field's value (its default until the user changes it). */
        readonly values: Readonly<Record<string, WidgetSettingValue>>
        /** Resolves once the stored values are read (values holds the defaults before). */
        readonly ready: Promise<void>
        /** After the user changed one (key) or several (null: a reset). Returns: stop listening. */
        onChange(fn: (values: Readonly<Record<string, WidgetSettingValue>>, key: string | null) => void): () => void
        /**
         * The handler of an action field; the button is enabled while an instance has one. Returns: remove it.
         * It may answer { message } (2026-11-01): shown under the button on the settings page ("Looking up 24 games").
         */
        onAction(key: string, fn: () => void | { message?: string } | Promise<void | { message?: string }>): () => void
        /**
         * NEW (GEM Shell 2026-11-22): one of your settings changed from your own UI (a menu, a toggle), so it can be in
         * both places: checked like the Settings page's, saved, every copy told (onChange). false: not a declared
         * setting, not a value it takes, an action or a secret, or one the theme holds (Appearance). Older shells:
         * absent.
         */
        set?(key: string, value: WidgetSettingValue): Promise<boolean>
        /**
         * NEW (GEM Shell 2026-12-06): opens your settings page (Settings ▸ Widgets ▸ yours) on `key`'s field: its
         * Settings tab, the field scrolled into view, focused and marked briefly. Only right after the user's click or
         * key press in your widget (false otherwise, or when `key` isn't one of your settings). Older shells: absent.
         *   <button @click="sdk.settings!().open?.('dailyChess')">The settings</button>
         */
        open?(key?: string): Promise<boolean>
    }

    // ── FS types ───────────────────────────────────────────────────────────

    export type FsEntry = {
        Name: string
        FullPath: string
        Kind: 'file' | 'dir'
        Size?: number
        Modified?: string
        Ext?: string
    }

    export type DriveStats = {
        root: string
        ready: boolean
        total: number
        free: number
        used: number
        error?: string
    }

    // ── Rename types ───────────────────────────────────────────────────────

    export type RenamePreviewOptions = Record<string, any>
    export type RenamePreviewResult = Record<string, any>
    export type RenameApplyResult = Record<string, any>

    // ── Clipboard types ────────────────────────────────────────────────────

    export type ClipboardOperation = 'copy' | 'cut' | 'none'

    export type ClipboardState = {
        hasFiles: boolean
        operation: ClipboardOperation
        paths: string[]
        count: number
        canPaste: boolean
        /** With inFolder: how many of the clipboard's paths are directly in that folder. */
        matched?: number
        /**
         * Another program offers the files without paths (Input Director, an Outlook attachment, a zip folder's
         * files): `paths` holds their top-level NAMES (never a path to use), the operation is "copy", a read limited
         * to folders matches none. fsPasteClipboard pastes them as usual.
         */
        virtual?: boolean
        /** With virtual: the program offering them ("Input Director"). */
        source?: string
        /** No files but a picture (a screenshot...): fsPasteClipboard saves it as a PNG file; paths holds its name. */
        image?: boolean
    }

    // ── DnD types ──────────────────────────────────────────────────────────

    export type GexDnDType =
        | 'gex/file-refs'
        | 'gex/file-selection'
        | 'gex/text'
        | 'gex/url'
        | 'gex/custom'

    /**
     * NEW (GEM Shell 2026-12-12): 'gex/url' data, a web link dragged in (a page's link, GEM Web's address, another
     * browser's, a web favorite): http / https only. file: a picture dragged from a web page (its name, its size in
     * bytes or null), saved by the Files widget with sdk.ui().saveDroppedFile; its bytes stay with the host.
     * A widget's drop declaration may give it its own effect: drop.effects { 'gex/url': 'link', 'gex/url:file': 'copy' }
     * ('gex/url:file': a link carrying a picture, tried first), over drop.effect.
     */
    export interface UrlDropData {
        url: string
        title: string
        file?: { name: string; size: number | null }
    }

    /**
     * 'gex/file-selection' data: a large selection dragged as a reference into
     * the source's listing (no paths). resolveDropRefs(payload) gives the files;
     * fsTransfer moves / copies it as one job.
     */
    export interface FileSelectionData {
        selection: SelectionRef
        count: number
        /** The folder the items are in. */
        dir: string
        /** The first few (labels, previews). */
        sample: FileRefData[]
    }

    export type GexDnDPayload<T = any> = {
        type: GexDnDType | string
        data: T
        source: {
            widgetType: string
            widgetId: string
        }
        metadata?: Record<string, any>
    }

    export type FileRefData = {
        path: string
        name: string
        size?: number
        mimeType?: string
        isDirectory?: boolean
    }

    export type DnDValidator = (
        payload: GexDnDPayload,
        context: { widgetType: string; widgetId: string }
    ) => Promise<{ ok: boolean; reason?: string }>

    // ── Messaging ──────────────────────────────────────────────────────────

    export type ScopedMessaging = {
        /** Omit the target to broadcast; the shell still seals this instance as the sender. */
        send: (to: string | undefined, topic: string, payload?: any) => void
        on: (topic: string, handler: (msg: any) => void) => () => void
        cleanup: () => void
    }

    // ── P2P / SP2P public types ────────────────────────────────────────────

    export type P2PIdentity = {
        userId: string
        publicKey: string
        displayName: string
        isNameSet: boolean
    }

    export type P2PInvite = {
        token: string
        sessionId: string
        sessionSecret: string
        rendezvousKey: string
    }

    export type AcceptedP2PInvite = {
        rendezvousKey: string
        publicKey: string
        userId: string
        sessionId: string
        sessionSecret: string
    }

    export type ChannelTransportMode =
        /**
         * Maximum-privacy mode.
         *
         * Uses split-path SP2P routing. Peers should not learn each other's
         * IP/UDP endpoints through this channel mode.
         */
        | 'sp2p'

        /**
         * Lower-overhead direct P2P mode.
         *
         * Uses the normal direct authenticated/encrypted P2P channel path.
         * This mode may expose peer IPs/endpoints and should require explicit
         * user consent before being offered.
         */
        | 'direct-p2p'

    export type ChannelIdentity = {
        userId: string
        username: string
        publicKey: string
    }

    export type MeshStrategyType =
        | 'full'
        | 'hub'
        | 'hub-spoke'
        | 'manual'
        | string

    export type MeshPeer = {
        userId: string
        username?: string
        publicKey?: string

        /**
         * Direct endpoint data is intentionally not part of the stable public
         * widget contract. In SP2P mode, widgets should not rely on endpoints.
         */
        endpoint?: never

        [key: string]: unknown
    }

    export type StreamReliability = 'fast' | 'reliable'

    export type StreamConfig = {
        reliability?: StreamReliability
        ordered?: boolean
        maxSize?: number
        [key: string]: unknown
    }

    export type SP2PStatusSeverity =
        | 'info'
        | 'ok'
        | 'warn'
        | 'error'

    export type SP2PStatusCode =
        | 'transport.created'
        | 'edht.waiting'
        | 'peer.presence.missing'
        | 'peer.pipeline.starting'
        | 'route.requested'
        | 'route.received'
        | 'route.preparing'
        | 'route.ready'
        | 'route.degraded'
        | 'route.recovered'
        | 'route.rotation.requested'
        | 'route.rotation.ready'
        | 'voice.ready'
        | 'offline'

    export type PublicSP2PStatusEvent = {
        at: number
        code: SP2PStatusCode
        severity: SP2PStatusSeverity
        message: string
    }

    export type SP2PRelayStatus = {
        ready?: boolean
        degraded?: boolean
        peerCount?: number

        /**
         * Public relay status intentionally avoids endpoints, route maps,
         * full hop lists, and raw route metadata.
         */
        [key: string]: unknown
    }

    export type VoicePeerState = {
        speaking?: boolean
        muted?: boolean
        volume?: number
        [key: string]: unknown
    }

    export type PublicChannelOptions = {
        scopeId: string
        identity: ChannelIdentity
        sessionSecret: Uint8Array
        buildPresence: () => {
            publicKey: string
            userId: string
            username: string
        }

        isHub?: boolean
        strategy?: MeshStrategyType

        canConnect?: (peer: MeshPeer) => boolean | Promise<boolean>
        onPeerJoined?: (peer: MeshPeer) => void
        onPeerLeft?: (peer: MeshPeer) => void
        onNameCollision?: (peer: MeshPeer) => void

        historyLimit?: number
        voice?: boolean

        /**
         * Explicit transport selector.
         *
         * sp2p:
         *   Maximum-privacy split-path routing.
         *
         * direct-p2p:
         *   Lower-overhead direct encrypted/authenticated P2P. May expose peer
         *   IP/endpoints and should only be used with clear user consent.
         */
        transportMode: ChannelTransportMode

        redundancy?: 0 | 1 | 2
        streams?: Record<string, StreamConfig>
    }

    export type ChannelSession = {
        readonly scopeId: string
        readonly peers: Ref<Map<string, string>>
        readonly isConnected: Ref<boolean>
        readonly queuedCount: Ref<number>

        sendMessage: (text: string) => Promise<{
            messageId: string
            sentAt: number
        }>

        sendStream: (name: string, bytes: Uint8Array) => void
        reannounce: () => Promise<void>
        dispose: () => Promise<void>

        /**
         * Proactively initiate a rendezvous/connection to a known peer identity.
         *
         * In SP2P mode this must not expose peer transport endpoints to widgets.
         */
        connectToPeer: (userId: string, publicKey: string) => Promise<void>

        startCall?: (stream: MediaStream) => Promise<void>
        endCall?: () => Promise<void>

        setPeerVolume?: (userId: string, volume: number) => void
        mutePeer?: (userId: string, muted: boolean) => void

        startMonitor?: (stream: MediaStream) => Promise<void>
        stopMonitor?: () => Promise<void>

        callActive?: Ref<boolean>
        transmitting?: Ref<boolean>
        activePeers?: Ref<Map<string, VoicePeerState>>
        monitorSelf?: Ref<boolean>

        relayStatus?: Ref<SP2PRelayStatus>
        sp2pStatus?: Ref<PublicSP2PStatusEvent | null>
        sp2pStatusHistory?: Ref<PublicSP2PStatusEvent[]>
    }

    export type UseChannelReturn = ChannelSession & {
        whenHubReady: Promise<void>
        whenEdhtReady: Promise<void>
    }

    // ── Chat types ─────────────────────────────────────────────────────────

    export type ChatMessage = {
        id: string
        scopeId: string
        senderId: string
        senderName: string
        text: string
        type: string
        sentAt: number
        receivedAt?: number
    }

    // ── SecureStorage / VFS types ──────────────────────────────────────────

    export type AccessPointEntry = {
        accessPointId: string
        vpath: string
        blobSha256: string
        displayName: string
        sizeOriginal: number
        sizeSealed: number
        createdAt: number
    }

    // ── Sortable / Selection ───────────────────────────────────────────────

    // CHANGED (GEM Shell 2026-11-03): the sortable's types as the shell has them (widgets/sortable/index.ts, engine.ts);
    // they were loose stand-ins, and DropIntent was wrong (a string where the shell gives { targetId, placement }).
    export type SortableId = string | number
    export type SortableOrientation = 'vertical' | 'horizontal'
    export type CreateSortableOptions<T = any> = {
        identity: (item: T) => SortableId
        getRef?: (item: T) => HTMLElement | null
        orientation?: SortableOrientation | (() => SortableOrientation)
        dragThresholdPx?: number
        scrollContainer?: HTMLElement | (() => HTMLElement | null) | null
        containerClassOnDrag?: string
        rowSelector?: string
        rowIdAttr?: string
        autoScroll?: { marginPx?: number; maxSpeedPxPerSec?: number }
        globalCursor?: string
        /** Items that accept a drop "inside" (folders). */
        isContainer?: (item: T) => boolean
        onDragStart?: (item: T, startX: number, startY: number) => void
        onPreview?: (intent: DropIntent | null, blocked: boolean, clientX: number, clientY: number) => void
        onCommit?: (ordered: T[], intent: DropIntent) => void
        onBlocked?: (item: T, intent: DropIntent | null, clientX: number, clientY: number) => void
        /** GEM Shell's drag ghost for the dragged item (colours and text). */
        ghost?: { describe: (item: T) => { bg: string; border: string; color: string; label: string; subLabel?: string } }
        onUpdate?: () => void
    }
    export type SortableHandle = Record<string, any>
    /** useSortable's options: the sortable's, and `container` (a ref to the scroll container) instead of scrollContainer. */
    export type UseSortableOptions<T = any> = Omit<CreateSortableOptions<T>, 'onUpdate'> & { container?: Ref<HTMLElement | null> }
    export type UseSortableReturn<T = any> = {
        /** The list to draw: during a drag, a live preview of the move. */
        displayList: Readonly<Ref<T[]>>
        isDragging: Readonly<Ref<boolean>>
        draggingId: Readonly<Ref<SortableId | null>>
        /** From @pointerdown on a row: its index in displayList. */
        startDrag(displayIdx: number, event: PointerEvent | MouseEvent): void
    }
    export type ItemsAdapter = Record<string, any>
    export type Mods = Record<string, any>
    // ── Marquee ────────────────────────────────────────────────────────────
    // Coordinates are viewport-relative (the scroll element's padding box);
    // call driver.adjustForScroll(dy) from the scroll handler.

    export type Point = { x: number; y: number }
    export type Rect = { x: number; y: number; w: number; h: number }
    /** Inclusive [first, last] item indices. */
    export type IndexRange = readonly [number, number]

    /** DOM lists: every item's rect; drives an id engine (createSelectionEngine). */
    export type RectGeometry = {
        itemRects(): Array<{ id: string; rect: Rect }>
        pointFromClient(clientX: number, clientY: number): Point
        contentRect(): Rect
    }
    /** Virtual lists: index ranges under a rect; drives a RangeSelectionTarget (createListSelection). */
    export type IndexGeometry = {
        hitRanges(rect: Rect): IndexRange[]
        pointFromClient(clientX: number, clientY: number): Point
        contentRect(): Rect
    }
    export type GeometryAdapter = RectGeometry | IndexGeometry

    /**
     * The scroll element along its scroll axis. axis (2026-10-30): 'x' for a list that scrolls sideways
     * (a 'columns' ListFlow): the methods then mean scrollLeft / its max / a scroll along x. Default 'y'.
     */
    export type ScrollerAdapter = {
        scrollTop(): number
        maxScrollTop(): number
        scrollBy(dy: number): void
        axis?: 'x' | 'y' | (() => 'x' | 'y')
    }

    export type SelectionEngineLite = {
        replaceSelection(next: Iterable<string>, opts?: { reason?: string; focusId?: string | null; anchorId?: string | null }): void
        getSelected(): Set<string>
    }
    export type RangeSelectionTarget = {
        marqueeBegin(combine: 'replace' | 'add' | 'toggle'): void
        marqueeUpdate(ranges: IndexRange[]): void
        marqueeEnd(): void
        marqueeCancel(): void
    }

    export type MarqueeConfig = {
        enabled: boolean
        startThresholdPx?: number
        fps?: number
        guardTopPx?: number
        autoscroll?: { enabled: boolean; baseSpeed?: number; speedMultiplier?: number; maxDistancePx?: number }
        combine?: 'auto' | 'replace' | 'add' | 'toggle'
        policy?: 'windows' | 'mac'
    }
    export type MarqueeEvents = { rectChanged?: (rect: Rect | null) => void; log?: (e: any) => void }
    export type MarqueeDriver = {
        pointerDown(ev: PointerEvent, mods: { ctrl: boolean; meta: boolean; shift: boolean; alt: boolean }): void
        pointerMove(ev: PointerEvent): void
        pointerUp(ev: PointerEvent): void
        recomputeNow(reason?: string): void
        adjustForScroll(dy: number): void
        cancel(): void
        destroy(): void
    }

    /** Where a dragged item would land, relative to the item under the pointer (CHANGED GEM Shell 2026-11-03: as the shell gives it). */
    export type DropPlacement = 'before' | 'after' | 'inside'
    export type DropIntent = { targetId: SortableId; placement: DropPlacement }

    export type SelectionEngine = {
        destroy: () => void
        replaceSelection: (ids: string[], meta?: Record<string, any>) => void
        rowDownId: (id: string, mods?: {
            shift?: boolean
            ctrl?: boolean
            meta?: boolean
            alt?: boolean
        }) => void
        rowUpId: (id: string) => void
        [key: string]: any
    }

    // ── Drives ─────────────────────────────────────────────────────────────

    export type DriveType = 'fixed' | 'removable' | 'floppy' | 'optical' | 'network' | 'ram' | 'unknown'
    export type DriveMedia = 'present' | 'none' | 'unknown'
    export type DriveRole = 'data' | 'system' | 'policy-hidden'

    export type DriveSnapshot = {
        /** "E:\" */
        root: string
        /** "E:" */
        name: string
        /** The volume's name, when it has one and the drive is ready. */
        label?: string
        /** What to show: "Backup (E:)", or "E:" without a label. */
        display: string
        fsType?: string
        type: DriveType
        /** present | none (an empty DVD drive / card reader) | unknown (a floppy: not probed until opened) */
        media: DriveMedia
        ready: boolean
        /** data, or system when the user shows system partitions (getDrives never returns policy-hidden ones) */
        role: DriveRole
    }

    // ── Favorites ──────────────────────────────────────────────────────────

    /**
     * The favorites tree (getGlobalFavorites): items and folders, in the user's order. An item opens a place
     * (locations: one, or 2-4 folders side by side) and is known by its id.
     */
    /**
     * GEM Shell 2026-12-11 (web favorites): the side of the bar a top-level favorite or folder is on: 'start' (left;
     * above in a column), 'end' (right; below). Absent: 'start'. The user's (dragging across, the Edit dialog).
     */
    export type FavoriteSide = 'start' | 'end'
    export type FavoriteTreeItem = {
        id: string
        kind: 'item'
        label: string
        /** Folders, pages (home:, sys:) and, since GEM Shell 2026-12-11, web addresses: 1–4, side by side. */
        locations: string[]
        side?: FavoriteSide
    }
    export type FavoriteTreeFolder = {
        id: string
        kind: 'folder'
        label: string
        children: FavoriteTreeNode[]
        side?: FavoriteSide
    }
    export type FavoriteTreeNode = FavoriteTreeItem | FavoriteTreeFolder

    export type FavoritesConfig = {
        view?: { dense?: boolean; showIcons?: boolean }
    }

    // ── Playlist ───────────────────────────────────────────────────────────

    export type PlaylistItem = {
        id: string
        src: string
        name?: string
        type?: string
        /** The file streamed (its URL expires: renew it from here). */
        sourcePath?: string
        /** When the stream URL expires (ISO or ms), null: no expiry. */
        expiresAt?: string | number | null
    }

    // ── Free utilities and composables ─────────────────────────────────────

    export function createLinearSortable<T>(items: T[], options: CreateSortableOptions<T>): SortableHandle
    export function useSortable<T>(source: Ref<T[]>, options: UseSortableOptions<T>): UseSortableReturn<T>
    export function useScrollHints(options: any): any

    // ── Tab kit (NEW GEM Shell 2026-11-16; README "Tabs") ──────────────────
    // What GEM Shell's own tab strips do (its main tabs, a stack's header, the sidebar's tabs, its pages), headless.
    // <gex-tab-strip> draws it; use this alone to draw your own tabs with the same behaviour.

    /** A small mark on a tab: a dot, a spinning ring (busy), new output (unread), not saved (dirty). */
    export type TabBadge = 'dot' | 'busy' | 'unread' | 'dirty'

    export interface TabItem {
        id: string
        /** Shown as text (never HTML). */
        title: string
        /** A glyph before the title. */
        icon?: string
        /** Extra class(es) on the icon. */
        iconClass?: string
        /** The tooltip's detail line(s) under the title. */
        tip?: string
        /** Default true when the strip closes tabs; false: no ✕, no middle-click close. */
        closable?: boolean
        /** Kept before the others when reordering. */
        pinned?: boolean
        disabled?: boolean
        /** Why it is disabled: its tooltip (never offer something and then refuse it). */
        disabledReason?: string
        badge?: TabBadge | null
        /** A short pill after the title ("here"). */
        note?: string
        /** Reserved for tab groups (a later GEM Shell). */
        group?: string
    }

    export interface TabStripOptions {
        activeId: () => string | null | undefined
        onActivate: (id: string) => void
        /** Given: the tabs close (✕, middle-click), with the close run (below). */
        onClose?: (id: string) => void
        /** Given: the tabs reorder by dragging (the shell's sortable engine), pinned ones first. */
        onReorder?: (ids: string[]) => void
        /** The element whose children are the tabs ([data-tab-id] each) and which scrolls. */
        scroller: () => HTMLElement | null
        /** 'manual' (default): ← / → / Home / End move the focus, Enter / Space activate. 'auto': the focus activates. */
        activation?: 'manual' | 'auto'
        /** Keep the active tab in view (default true). */
        revealActive?: boolean
        /** The close run's cooldown once the pointer leaves the strip (default 800 ms). */
        thawDelayMs?: number
        /** Below this a press stays a click (default 6 px). */
        dragThresholdPx?: number
        /** Read at each press: true leaves the tabs where they are for now. */
        dragDisabled?: () => boolean
    }

    /**
     * useTabStrip's answer. Wire each tab: data-tab-id, :tabindex="tabIndexOf(id)", :style="tabStyle(id)",
     * @pointerdown="onTabPointerDown(i, $event)", @auxclick="onTabAuxClick(id, $event)", @click="activate(id)",
     * @keydown="onTabKeydown(i, $event)"; the strip: @pointerenter / @pointerleave.
     */
    export interface TabStrip {
        readonly activeId: { readonly value: string }
        /** The tabs to draw (a live preview while one is dragged). */
        readonly displayList: { readonly value: TabItem[] }
        readonly draggingId: { readonly value: string | number | null }
        readonly isDragging: { readonly value: boolean }
        readonly reorderable: boolean
        readonly closes: boolean
        canClose(tab: TabItem | undefined): boolean
        activate(id: string): void
        /** A close with the pointer: the other tabs keep their widths until the pointer has been away a moment. */
        closeByPointer(id: string): void
        /** A tab's inline style (its frozen width during a close run). */
        tabStyle(id: string): Record<string, string> | undefined
        thaw(): void
        tabIndexOf(id: string): 0 | -1
        onTabPointerDown(index: number, e: PointerEvent): void
        onTabAuxClick(id: string, e: MouseEvent): void
        onTabKeydown(index: number, e: KeyboardEvent): void
        onStripPointerEnter(): void
        onStripPointerLeave(): void
    }

    export function useTabStrip(items: Ref<TabItem[]>, options: TabStripOptions): TabStrip

    // ── NEW (GEM Shell 2026-11-30, Session O, R1-R2; claude/widget-contract-refactor-design.md 3): your context ───
    // GEM Shell's single source of truth for where your widget is shown and how its skin dresses it. Reactive.
    //
    //   const ctx = useGemContext()
    //   <AnalogFace v-if="ctx.variant.face === 'analog'" />  <DigitalFace v-else />   (the first option in v-else)
    //
    // The host carries the same values for your CSS: [data-gem-size="s"], [data-gem-shape="wide"],
    // [data-gem-context="toolbar"], [data-gem-variant-face="analog"] (on the widget's host, around your root).
    export type GemSize = 's' | 'm' | 'l'
    export type GemShape = 'wide' | 'tall' | 'square'
    export type GemPlace = 'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'dialog' | 'window'
    export type GemContext = {
        /** Your size class: your box at 100 % text against entry.ts `sizes` (GEM Shell's: s under 240 px on a side, l from 360 px on both). */
        readonly size: GemSize
        /** wide from 7:5, tall from 5:7, else square. */
        readonly shape: GemShape
        readonly place: GemPlace
        /** The option of each variant your <style skin> declares (@variant) that your skin chose (else the first). Render it with v-if. */
        readonly variant: Readonly<Record<string, string>>
        /** Your box at 100 % text (placement.size.fit), for your own decisions (a page shown from 150 x 72...). */
        readonly box: { readonly width: number; readonly height: number }
        /** NEW (2026-12-03): your box at 100 % text as of the last resize's end (box follows a resize; this holds until it ends). Base your own layout switches on it: they happen once, when the user lets go. 0 x 0 outside GEM Shell. */
        readonly settled: { readonly width: number; readonly height: number }
        /** NEW (2026-12-04): GEM Shell's text scale (2 at 200 % Text size, the OS scale included). box × textScale is your box in px; text you draw outside CSS (a terminal, a canvas) follows it. 1 outside GEM Shell. */
        readonly textScale: number
        /** NEW (2026-12-04): goes up each time your look may have changed (a skin worn or edited, the theme), once the new look is in the page. Watch it when you hand your skin's values to something CSS doesn't reach (a terminal's colours and font, a canvas) and read them again. 0 outside GEM Shell. */
        readonly look: number
    }
    /** entry.ts `sizes` (px at 100 % text): s when either side is below `s.below`; l when both reach `l.from`. */
    export type WidgetSizes = {
        s?: { below: { width?: number; height?: number } }
        l?: { from: { width?: number; height?: number } }
    }
    /** Your context, in your component's setup. Outside GEM Shell (a preview): medium, square, a grid, no variant chosen. */
    export function useGemContext(): GemContext

    // ── NEW (GEM Shell 2026-12-03): measuring your own elements (README "Measuring your elements") ───
    // GEM Shell's ResizeObserver. Called in your component's setup, it goes with your widget: while your widget
    // resizes (the sidebar's edge dragged, its grid cell resized), it's called together with your box, at the pace
    // the page can take, and with the exact size when the resize stops. Reading sizes in the callback is free (the
    // layout is fresh there). Use it instead of `new ResizeObserver(...)`.
    export type ObservedSize = {
        /** The content box (inside padding, without a scrollbar), px. */
        width: number
        height: number
        /** The border box (offsetWidth / offsetHeight), px. */
        border: { width: number; height: number }
    }
    export type SizeCallback = (size: ObservedSize, el: Element) => void
    /** An element, a ref or a getter (followed: a new element is observed instead). */
    export type SizeTarget = Element | null | undefined | import('vue').Ref<Element | null | undefined> | (() => Element | null | undefined)
    /** Calls <cb> when <target>'s size changes (and once when first observed). Stops with your component when called in its setup; else call the returned stop. */
    export function observeSize(target: SizeTarget, cb: SizeCallback): () => void

    // ── Ink kit: drawing on pictures and sketches (NEW 2026-11-05, GEM Shell H1; from Corkboard's ink.ts) ───
    // Strokes are data in their surface's units: the <svg>'s viewBox (1000 wide: ink scales with the picture; or the
    // picture's own pixels). A freehand stroke is exactly Corkboard's Stroke ({ c, w, pts, p? }): saved ink reads as it is.
    // `c` is a colour KEY your look resolves (yours: 'k' | 'b' | 'r' | 'hl', or a CSS colour). README "Drawing on pictures".
    /** [x, y, pressure 0..1]. */
    export type InkPoint = [number, number, number]
    /** Freehand: one smoothed path for a mouse; a pen's (p: 1) segments whose width follows the pressure. */
    export type InkLine = { k?: undefined; c: string; w: number; pts: InkPoint[]; p?: 1 }
    export type InkShapeKind = 'arrow' | 'rect' | 'ellipse'
    /** Dragged from a to b (Shift: a square / a circle, an arrow at 45° steps). */
    export type InkShape = { k: InkShapeKind; c: string; w: number; a: [number, number]; b: [number, number] }
    /** Placed with a click; `y` is the baseline. */
    export type InkText = { k: 'text'; c: string; size: number; x: number; y: number; text: string }
    export type InkStroke = InkLine | InkShape | InkText
    export type InkLook = {
        /** A colour key to a CSS colour (a var(...) is fine; flattenInk resolves it). */
        color: (c: string) => string
        /** Keys drawn as a highlighter (wide, see-through). Default: 'hl'. */
        highlighter?: (c: string) => boolean
    }
    export type InkMode = 'draw' | 'erase' | InkShapeKind | 'text'
    /** What one gesture did (added or erased), for undoInk. */
    export type InkUndo = { arr: InkStroke[]; add?: InkStroke; removed?: { s: InkStroke; i: number }[] }
    /** What a press turned out to be: a right-press that erased is not a click for your context menu. */
    export type InkGesture = { right: boolean; moved: boolean; removed: number }
    export type InkOptions = {
        mode: InkMode
        /** The colour key for what is drawn. */
        color: string
        look: InkLook
        /** Width at 1:1 in CSS px. Defaults: mouse 2.6, pen 3.2, highlighter 18, shapes 3. */
        width?: number
        /** Text size at 1:1 in CSS px. Default 18. */
        textSize?: number
        /** A stroke was added or strokes erased: save, and keep the undo entry. */
        done: (u: InkUndo) => void
        gesture?: (g: InkGesture) => void
        /** Text mode: the words to place there (show your own box); null or empty: nothing. */
        askText?: (at: { clientX: number; clientY: number }) => Promise<string | null>
    }
    export type FlattenOptions = {
        /** The strokes' surface width in its units (your <svg>'s viewBox width). */
        units: number
        /** A part of the picture to keep, in the picture's pixels. */
        crop?: { x: number; y: number; width: number; height: number }
        /** Default 'image/png'. */
        type?: string
    }
    /** Starts a stroke / shape / text / erase on `svg` from a pointerdown (erase also: the right button, a pen's eraser end). */
    export function beginInk(e: PointerEvent, svg: SVGSVGElement, arr: InkStroke[], o: InkOptions): void
    /** Draws `arr` into `svg` (its content replaced). */
    export function drawInk(svg: SVGSVGElement | null, arr: InkStroke[], look: InkLook): void
    /** Takes back one gesture (redraw after). */
    export function undoInk(u: InkUndo): void
    /** The picture with its strokes drawn into the pixels (PNG by default), optionally cropped. `image` must be loaded. */
    export function flattenInk(image: HTMLImageElement | ImageBitmap | HTMLCanvasElement, arr: InkStroke[], look: InkLook, opts: FlattenOptions): Promise<Blob>
    /** A freehand stroke's SVG path. */
    export function inkPathD(p: InkPoint[]): string

    // ── Ink kit: text zones (NEW GEM Shell 2026-11-05, P4b) ───
    // A part you turn on: rectangles over the picture, read with the reader you give readInkText (your
    // sdk.text().recognize). Without a reader there is no text recognition (Corkboard doesn't use it).
    // Zones are outlines only (never drawn into the pixels), in the surface's units as the strokes.
    /** A rectangle over the picture, in the surface's units. */
    export type InkZone = { x: number; y: number; width: number; height: number }
    export type InkZoneOptions = {
        /** A zone was added, or removed by a right-press on it (`i`: its index before). */
        done: (u: { zones: InkZone[]; add?: InkZone; removed?: { z: InkZone; i: number } }) => void
        /** The smallest zone kept, in CSS px at 1:1. Default 6. */
        minSize?: number
    }
    export type InkTextReader = (png: Blob) => Promise<{ text: string }>
    export type InkTextOptions = {
        /** The strokes' surface width in its units (as flattenInk). */
        units: number
        /** The parts to read; none or empty: the whole picture (or `crop`). */
        zones?: InkZone[]
        /** With no zone: the part to read, in the picture's pixels. */
        crop?: { x: number; y: number; width: number; height: number }
        /** Your reader: (png) => sdk.text!().recognize(png). */
        read: InkTextReader
        /** The picture as shown, with its strokes (default), or without them (false). */
        withInk?: boolean
    }
    export type InkTextPart = { zone: InkZone | null; text: string }
    /** Starts a zone on `svg` from a pointerdown (dragged corner to corner); a right-press on a zone removes it. */
    export function beginInkZone(e: PointerEvent, svg: SVGSVGElement, zones: InkZone[], o: InkZoneOptions): void
    /** Shows `zones` in `svg` (its content replaced), numbered in reading order. Redraw when the zoom changes. */
    export function drawInkZones(svg: SVGSVGElement | null, zones: InkZone[]): void
    /** Zones top to bottom, then left to right on a row: readInkText's order. */
    export function inkZoneOrder(zones: InkZone[]): InkZone[]
    /**
     * The text zone by zone in reading order (each trimmed); `text`: the parts joined by a blank line. Small zones
     * are enlarged and given a white margin first. Rejects with your reader's error.
     */
    export function readInkText(image: HTMLImageElement | ImageBitmap | HTMLCanvasElement, arr: InkStroke[], look: InkLook, opts: InkTextOptions): Promise<{ text: string; parts: InkTextPart[] }>

    // ── Grid layout: the hubs' own engine (NEW 2026-11-02, GEM Corkboard) ───
    // The layout maths GEM Shell uses to push widgets aside on a hub, for a widget laying its own things
    // out on a grid of cells (the Corkboard's stacks). Pure functions: rectangles in, rectangles out,
    // nothing mutated, nothing kept. The pointer gesture, the pixels and the drawing stay yours:
    //   const snap = gridSnapshot(stacks.map(s => ({ id: s.id, rect: s.rect })))
    //   const next = gridDrag(snap, columns, draggedId, { col, row })   // every item, none overlapping
    //   const grown = gridResize(snap, columns, id, 'se', 1, 1, { maxCols: 2, maxRows: 2 }) // or null
    //   const spot = gridFirstFree(snap, columns, 1, 1, pageFirstRow)
    // Rows grow downward as needed: a widget showing pages reads rows past a page as the next ones.
    // A rect that isn't whole cells (negative, a zero span, fractions) throws.
    export type GridRect = { col: number; row: number; colSpan: number; rowSpan: number }
    export type GridItem = { id: string; rect: GridRect }
    export type GridSnapshot = { byId: Map<string, GridRect>; order: string[] }
    export type GridHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
    export type GridSizeLimits = { minCols?: number; minRows?: number; maxCols?: number; maxRows?: number }
    /** Items as a snapshot (copies), ordered top → bottom, then left → right. */
    export function gridSnapshot(items: readonly GridItem[]): GridSnapshot
    /**
     * `id` dropped with its top-left on `cell`: it lands there (kept within the columns), the items it covers
     * are pushed along `intent`'s lane ('h', default: the same row, then the rows below; 'v': the same column),
     * chain reactions resolved. Every item is in the result.
     */
    export function gridDrag(snap: GridSnapshot, columns: number, id: string, cell: { col: number; row: number },
        opts?: { intent?: 'h' | 'v'; maxBottomRow?: number }): Map<string, GridRect>
    /** Resizing `id` from `handle` by whole cells, within `limits`: the new layout, others pushed aside; null when the size can't change. */
    export function gridResize(snap: GridSnapshot, columns: number, id: string, handle: GridHandle, dCols: number, dRows: number,
        limits?: GridSizeLimits, opts?: { intent?: 'h' | 'v' }): Map<string, GridRect> | null
    /** The first free spot for a new colSpan × rowSpan item, rows top → bottom from `fromRow`, cells left → right. */
    export function gridFirstFree(snap: GridSnapshot, columns: number, colSpan?: number, rowSpan?: number, fromRow?: number): GridRect

    // ── Collapsible panels (NEW 2026-11-24, GEM YT 1.0) ─────────────────────
    // Where your tiles go in px when some are panels that fold to a strip, like a split pane folded by hand. The
    // cells stay the truth (gridDrag / gridResize): folding is only how they're drawn, so unfolding gives a panel
    // back exactly its cells.
    //   const placed = gridPlace(tiles, 24, { width, rowHeight, gap }, { upNext: { edge: 'right', folded } })
    //   // each tile: { x, y, width, height, state: 'full' | 'compact' | 'folded', foldedBy?: 'user' | 'layout' }
    // - A folded panel is a strip (34 px) along its edge; the space goes to the tiles beside it on its inner side, in
    //   its own rows (a tile beside it grows by the least that the tiles on that side free). Tiles above and below
    //   are never touched; what no tile can take stays empty.
    // - Under `compact` (300 px) a panel is 'compact' (stack it: a thumbnail, a line or two). Under `min` (150 px)
    //   the layout folds it (foldedBy 'layout'), unless `opened`: then it gets `min` from the same neighbours.
    // - Left / right panels fold across the columns, top / bottom ones across the rows. Draw the strip yourself
    //   (state 'folded'): its title, an icon, a count.
    export type GridPanelEdge = 'left' | 'right' | 'top' | 'bottom'
    export type GridPanel = { edge: GridPanelEdge; folded?: boolean; opened?: boolean; min?: number; compact?: number }
    /** width: the grid's inner width (the columns share it); rowHeight: one row; gap: between cells. px. */
    export type GridBox = { width: number; rowHeight: number; gap: number }
    export type GridPlaced = {
        x: number; y: number; width: number; height: number
        state: 'full' | 'compact' | 'folded'
        foldedBy?: 'user' | 'layout'
        edge?: GridPanelEdge
    }
    /** Every tile placed in px (from the grid's top-left), its panels folded as they and the room say. strip: 34 px. */
    export function gridPlace(items: ReadonlyArray<GridItem>, columns: number, box: GridBox,
        panels?: Readonly<Record<string, GridPanel>>, opts?: { strip?: number }): Map<string, GridPlaced>

    // ── Listings ───────────────────────────────────────────────────────────
    // A ListingSource is the row source behind any list-shaped widget. Get one
    // from sdk.openListing (folders, Read cap), createMemoryListing (your own
    // rows), or implement the interface yourself: useListing and
    // useVirtualList work with any implementation.
    //
    // Rows are addressed by index in the current order; `version` bumps on
    // every new order (sort, refresh), after which rows must be re-read.

    export type ListingSortKey = 'name' | 'ext' | 'size' | 'modified' | 'kind'
    export type ListingSortDir = 'asc' | 'desc'
    export interface ListingSort {
        key: ListingSortKey
        dir: ListingSortDir
        /** Folders ahead of files in both directions. Default true. */
        foldersFirst: boolean
    }
    export interface ListingFilter {
        /** Allowed extensions, lowercase without dot. Folders always pass. */
        exts?: string[]
        /** Windows: hide .exe files that are not GUI programs. */
        guiOnly?: boolean
        /** Include hidden entries (Hidden attribute on Windows, dot-names elsewhere). Default false. */
        showHidden?: boolean
        /**
         * 2026-10-31: include protected system files (hidden AND system on Windows). Honoured only while the user
         * shows them (sdk.prefs().showProtected); otherwise ignored. Default false.
         */
        showProtected?: boolean
        /**
         * Keep only these kinds. Default: all. 'link': every link; 'dirLink': folder links only
         * (junctions, directory symlinks). A folder tree asks ['dir', 'dirLink'].
         */
        kinds?: Array<'dir' | 'file' | 'link' | 'dirLink'>
    }
    export interface ListingEntry {
        Name: string
        FullPath: string
        Kind: 'dir' | 'file' | 'link'
        /** Lowercase with dot; '' for folders and extensionless files. */
        Ext: string
        Size: number | null
        ModifiedAt: number | null
        IconKey: string
        Hidden: boolean
        /**
         * The System attribute (Windows; false elsewhere). Folder listings set it; absent = false.
         * Hidden + System is what the OS keeps out of sight ($Recycle.Bin, System Volume Information).
         */
        System?: boolean
        /**
         * Links only: 'dir' (a junction / directory symlink: opens as a folder) or 'file' (a file
         * symlink, a .lnk shortcut). Whether the target still exists: fsLinkTarget(path).
         */
        LinkTarget?: 'dir' | 'file'
        [extra: string]: any
    }
    export type ListingStatus = 'loading' | 'ready' | 'error' | 'closed'
    export interface ListingError { code: string; message: string }
    export interface ListingSnapshot {
        readonly status: ListingStatus
        readonly total: number
        /** Bumps on every new order. 0 = nothing loaded yet. */
        readonly version: number
        readonly sort: ListingSort
        readonly progress: { phase: 'scan' | 'sort'; scanned: number } | null
        /** Changed on disk; a refresh is scheduled. */
        readonly stale: boolean
        readonly error: ListingError | null
        /** Bumps when fetched rows arrive. */
        readonly rowsTick: number
        readonly basePath: string
        /**
         * True while a folder shown for the first time is still being read: the
         * rows so far in disk order (not sorted), total growing, status
         * 'loading'. Positions never change meanwhile; the sorted order then
         * replaces them as a new version. Absent = false.
         */
        readonly partial?: boolean
    }
    export type ListingListener = (snapshot: ListingSnapshot) => void
    export interface ListingSource {
        snapshot(): ListingSnapshot
        subscribe(listener: ListingListener): () => void
        /** Row at index in the current version; undefined while not loaded yet. */
        at(index: number): ListingEntry | undefined
        /** Rows on screen: loads what is missing around them (only the latest call counts). */
        ensure(start: number, end: number): void
        setSort(sort: Partial<ListingSort>): void
        /** Indices of names in the current order (-1 = absent). */
        find(names: string[]): Promise<number[]>
        /**
         * Rows [start, end) of the current order, fetched as needed. Rejects with
         * code 'E_VERSION' if the order changes meanwhile, or if `version` is given
         * and is no longer current.
         */
        rows(start: number, end: number, version?: number): Promise<ListingEntry[]>
        /**
         * Reload now. `user: true` only when the user asked (a Refresh command): in a
         * folder whose access was denied it asks again (consent dialog, then the
         * Windows prompt). Automatic refreshes leave it out and never ask.
         */
        refresh(opts?: { user?: boolean }): void
        /** Defers refreshes until the returned release is called (batch operations). */
        holdRefresh?(): () => void
        /**
         * The backend listing a SelectionRef can point into; null for memory / VFS
         * listings. version: the backend's number for the order shown now.
         */
        backendListing?(): { listingId: string; version: number } | null
        close(): void
    }

    /**
     * A selection as the backend reads it: a reference into an open listing
     * (any size). Build it with ListSelection.toPayload().
     */
    export type SelectionRef = {
        listingId: string
        version?: number
        base: 'none' | 'all'
        /** set: a selection set held by the backend (large Shift / marquee ranges). */
        include?: { ranges?: Array<[number, number]>; names?: string[]; set?: string }
        exclude?: { ranges?: Array<[number, number]>; names?: string[] }
        count?: number
    }
    /** What operations take for a selection: a reference, or the paths. Spread it into a request. */
    export type SelectionPayload =
        | { selection: SelectionRef; paths?: undefined }
        | { paths: string[]; selection?: undefined }
    export interface OpenListingOptions {
        sort?: Partial<ListingSort>
        filter?: ListingFilter
        /** Stable consumer id (e.g. instance id): a new listing with the same owner replaces the old one. */
        owner?: string
        /** Reload when the folder changes on disk. Default true. */
        autoRefresh?: boolean
        /** On access denied, ask for elevated access and retry. Default true. */
        consent?: boolean
    }
    export interface MemoryListingOptions {
        sort?: Partial<ListingSort>
        filter?: ListingFilter
        basePath?: string
        /** Used by refresh() to reload the rows. */
        load?: () => Promise<any[]>
    }
    export interface MemoryListingSource extends ListingSource {
        /** Replaces the rows. */
        setRows(rows: any[]): void
        markStale(): void
    }
    export function createMemoryListing(rows: any[], options?: MemoryListingOptions): MemoryListingSource

    export type VirtualAnchor = { index: number; offset: number; edge: 'top' | 'bottom' }
    export type ScrollAlign = 'start' | 'center' | 'end' | 'nearest'
    export interface UseVirtualListOptions {
        scrollEl: Ref<HTMLElement | null>
        /** Hidden row with the same classes as a real row: its height is the row height. */
        sizerEl: Ref<HTMLElement | null>
        /** Element holding the rows; its CSS row-gap is used when `gap` is omitted. */
        rowsEl?: Ref<HTMLElement | null>
        count: Ref<number> | (() => number)
        gap?: number | (() => number)
        /** Px from the top of the scroll content to the first row. */
        contentOffset?: number | (() => number)
        /** Extra rows above and below the viewport. Default 6. */
        overscan?: number
        onRange?: (start: number, end: number) => void
        /**
         * 2026-10-30: the scroll axis. Default 'y'. 'x': lines are columns (scrollLeft, the sizer's width,
         * column-gap); every member below then means "along the main axis".
         */
        axis?: FlowAxis | (() => FlowAxis)
    }
    /**
     * Windowing: every row has the same height; only rows in view (+ overscan)
     * are rendered. Handles lists taller than the browser's element limit.
     * With axis 'x' the rows are columns (see UseVirtualListOptions.axis).
     */
    export interface VirtualList {
        axis: ComputedRef<FlowAxis>
        start: ComputedRef<number>
        end: ComputedRef<number>
        indices: ComputedRef<number[]>
        totalHeight: ComputedRef<number>
        offsetY: ComputedRef<number>
        rowPitch: ComputedRef<number>
        /** Row height without the gap. */
        rowHeight: Ref<number>
        /** Logical px of the viewport top into the rows (uncapped). */
        logicalTop: ComputedRef<number>
        viewportHeight: Ref<number>
        /** Logical y of a viewport-relative y. */
        logicalYAt(viewY: number): number
        /** Reads the scroll position now (normally updated once per frame). */
        syncScroll(): void
        scrollToIndex(index: number, align?: ScrollAlign): void
        /** Row under a clientY, -1 outside the rows. */
        indexAtClientY(clientY: number): number
        viewTopOfIndex(index: number): number
        isIndexVisible(index: number): boolean
        captureAnchor(prefer?: number | null): VirtualAnchor | null
        restoreAnchor(anchor: VirtualAnchor, index?: number): void
        measure(): void
        // 2026-10-30: axis-neutral names (same values as the vertical ones).
        /** The viewport's other dimension (width on 'y', height on 'x'): what lanes fit into. */
        viewportCross: Ref<number>
        lineSize: Ref<number>
        linePitch: ComputedRef<number>
        viewportSize: Ref<number>
        logicalStart: ComputedRef<number>
        totalSize: ComputedRef<number>
        offset: ComputedRef<number>
        logicalAt(viewPos: number): number
        viewStartOfIndex(index: number): number
        /** Line under a client point, -1 outside the lines. */
        indexAtClient(clientX: number, clientY: number): number
        /** Lines that fit in the viewport (at least 1). */
        linesInView: ComputedRef<number>
        /** The scroll content's style (its size along the axis). */
        contentStyle: ComputedRef<Record<string, string>>
        /** The rendered block's style (translateX / translateY). */
        blockStyle: ComputedRef<Record<string, string>>
    }
    export function useVirtualList(options: UseVirtualListOptions): VirtualList

    // ── List flow (2026-10-30): rows or columns ───────────────────────────
    // A column-major list that scrolls sideways is a row-major list with the
    // axes swapped. A line is a step along the scroll axis (a row, or a
    // column); a lane is a slot across it. index = line * lanes + lane in
    // both orders, so indices stay contiguous: selection ranges, marquee
    // ranges and the rendered block need nothing new (CSS places the cells:
    // grid-auto-flow row or column). Give useVirtualFlow, createVirtualGeometry
    // and createListSelection the same flow.
    /** 'rows': left to right, then down (scrolls y). 'columns': top to bottom, then right (scrolls x). */
    export type FlowOrder = 'rows' | 'columns'
    export type FlowAxis = 'x' | 'y'
    export interface ListFlow {
        readonly order: FlowOrder
        /** The scroll axis: 'y' for rows, 'x' for columns. */
        readonly axis: FlowAxis
        /** Items across one line; at least 1. */
        readonly lanes: number
        lines(count: number): number
        lineOf(index: number): number
        laneOf(index: number): number
        firstOfLine(line: number): number
        /**
         * Where a key moves the focus. Rows: Up / Down a line, Left / Right an item. Columns: Left / Right
         * a column, Up / Down an item. Page keys: `page` lines. A line step back past the start keeps the
         * lane; past the end: the last item. -1 for an empty list.
         */
        step(index: number | null, key: FocusAction, count: number, page?: number): number
    }
    export interface ListFlowOptions {
        /** Default 'rows'. Live: read on each use. */
        order?: () => FlowOrder
        /** Default 1. Live. */
        lanes?: () => number
    }
    export function createListFlow(options?: ListFlowOptions): ListFlow
    /** How many cells of `cell` px, `gap` px apart, fit in `space` px (at least 1). */
    export function lanesFor(space: number, cell: number, gap?: number): number

    /** Cross-axis cell geometry, viewport-relative px (left / width on rows, top / height on columns). */
    export type FlowLane = { start: number; size: number; gap: number }
    export interface UseVirtualFlowOptions {
        scrollEl: Ref<HTMLElement | null>
        /** One hidden cell: its size along the axis is the line size. */
        sizerEl: Ref<HTMLElement | null>
        rowsEl?: Ref<HTMLElement | null>
        flow: ListFlow
        /** Number of ITEMS. */
        count: Ref<number> | (() => number)
        /** Px between lines. */
        gap?: number | (() => number)
        contentOffset?: number | (() => number)
        overscan?: number
        /** For itemAtClient on more than one lane. */
        lane?: () => FlowLane
        /** The rendered ITEM range [first, end) (e.g. listing.ensure). */
        onRange?: (first: number, end: number) => void
    }
    /** Windowing in items over a ListFlow (a useVirtualList of lines underneath). */
    export interface VirtualFlow {
        /** The line windowing: place-keeping (useListing's vlist), geometry, measures. */
        lines: VirtualList
        axis: ComputedRef<FlowAxis>
        lanes: ComputedRef<number>
        first: ComputedRef<number>
        end: ComputedRef<number>
        /** The rendered items, contiguous. */
        items: ComputedRef<number[]>
        /** Lines per viewport (createListSelection's pageSize). */
        pageLines: ComputedRef<number>
        contentStyle: ComputedRef<Record<string, string>>
        blockStyle: ComputedRef<Record<string, string>>
        scrollToItem(index: number, align?: ScrollAlign): void
        isItemVisible(index: number): boolean
        /** null in a gap, outside the lines or past the last item. */
        itemAtClient(clientX: number, clientY: number): number | null
        measure(): void
    }
    export function useVirtualFlow(options: UseVirtualFlowOptions): VirtualFlow

    // ── Virtual geometry (marquee on a useVirtualList) ────────────────────
    export interface VirtualGeometryOptions {
        vlist: Pick<VirtualList, 'logicalYAt' | 'logicalTop' | 'rowPitch' | 'rowHeight' | 'syncScroll'>
        scrollEl: Ref<HTMLElement | null>
        /** Number of items (not visual rows). */
        count: () => number
        /** Items per visual row (grid). Default 1. */
        columns?: () => number
        /** Grid cell geometry, viewport-relative px. */
        cell?: () => { x0: number; width: number; gapX: number }
        /** Paged lists: source index of the list's first item; hit ranges come back as source indices. Default 0. */
        offset?: () => number
        /** 2026-10-30: the flow (wins over columns). On 'columns' the rect's axes are swapped. */
        flow?: ListFlow
        /** 2026-10-30: cross-axis cell geometry with `flow` (wins over cell). */
        lane?: () => FlowLane
    }
    export interface VirtualGeometry extends IndexGeometry {
        /** Logical scroll distance since the last call: pass to driver.adjustForScroll in the scroll handler. */
        consumeScrollDelta(): number
    }
    export function createVirtualGeometry(options: VirtualGeometryOptions): VirtualGeometry

    // ── List selection (virtual lists over a ListingSource) ───────────────
    // Stores names (survives re-sorts); Ctrl+A is "all except". Fed by row
    // gestures, marquee ranges (it is a RangeSelectionTarget) and actions.
    // Actions are not bound to keys: map keys to them in your widget.
    export type CombineMode = 'replace' | 'add' | 'toggle'
    export type SelectMods = { ctrl: boolean; meta: boolean; shift: boolean; alt?: boolean }
    export type FocusAction = 'up' | 'down' | 'left' | 'right' | 'pageUp' | 'pageDown' | 'home' | 'end'
    export type SelectionLimit = { kind: 'range' | 'resolve'; count: number; max: number }
    export interface ListSelectionOptions {
        source: () => ListingSource | null
        /** Items per visual row (grid). Default 1. Same as a 'rows' flow of that many lanes. */
        columns?: () => number
        /** 2026-10-30: how items flow; the arrow keys follow it (wins over columns). */
        flow?: ListFlow
        /** Lines (rows, or columns on a 'columns' flow) per page for pageUp / pageDown. Default 20. */
        pageSize?: () => number
        policy?: 'windows' | 'mac'
        /** Largest range turned into names in the frontend; larger ones become backend sets. Default 5,000. */
        localRange?: number
        /** Largest range on a source without a backend listing (no sets there). Default 50,000. */
        maxRange?: number
        /** Largest selection selectedPaths / selectedEntries read. Default 200,000. */
        maxResolve?: number
        dragThresholdPx?: number
        onLimit?: (limit: SelectionLimit) => void
        /** Focus moved by an action: scroll the index into view. */
        onFocusMove?: (index: number) => void
    }
    /**
     * selected(name) = add.has(name) || (!remove.has(name) && inBase(name)).
     * base 'none': `add` is the selection; 'all': everything except `remove`;
     * 'set': a backend selection set (large range), with the Ctrl-clicks since in add / remove.
     */
    export interface ListSelectionState {
        readonly base: 'none' | 'all' | 'set'
        readonly add: ReadonlySet<string>
        readonly remove: ReadonlySet<string>
        readonly focusId: string | null
        readonly anchorId: string | null
        /** A range / marquee is shown but not yet applied. */
        readonly pending: boolean
        readonly tick: number
    }
    export interface ListSelection extends RangeSelectionTarget {
        state(): ListSelectionState
        subscribe(listener: (s: ListSelectionState) => void): () => void
        isSelected(index: number): boolean
        /** Exact for names and "all"; for a set, known for the rows isSelected() evaluated (on screen). */
        isSelectedId(id: string): boolean
        count(): number
        focusIndex(): number | null
        anchorIndex(): number | null
        rowDown(index: number, mods: SelectMods): void
        rowMove(clientX: number, clientY: number): void
        rowUp(index: number): void
        dragStart(): void
        /** extend: Shift range from the anchor; keepSelection: move focus only (Ctrl). */
        focusMove(action: FocusAction, how?: { extend?: boolean; keepSelection?: boolean }): void
        toggleFocused(): void
        extendTo(to: number, combine?: CombineMode, from?: number): void
        selectAll(): void
        clear(): void
        setIds(ids: Iterable<string>, marks?: { focusId?: string | null; anchorId?: string | null }): void
        /** Waits for a range still being applied. */
        settle(): Promise<void>
        selectedPaths(): Promise<string[]>
        selectedEntries(): Promise<ListingEntry[]>
        /**
         * The selection for an operation, any size: a SelectionRef when the
         * listing has a backend listing, else the paths.
         */
        toPayload(): Promise<SelectionPayload>
        /**
         * Freezes the selection now and returns a payload maker: each call builds
         * the reference against the listing current at that moment (call it right
         * before sending, e.g. after a confirmation dialog; a folder refresh in
         * between is harmless since the selection is names). A backend set is
         * held until the maker is garbage-collected.
         */
        capture(): () => Promise<SelectionPayload>
        /** Up to `max` selected items without fetching (`preferred` first: e.g. the focused / visible rows). */
        sample(max: number, preferred?: ListingEntry[]): Array<{ path: string; name: string; kind?: ListingEntry['Kind'] }>
        destroy(): void
    }
    export function createListSelection(options: ListSelectionOptions): ListSelection

    /**
     * A tooltip shown by code in a tooltip zone (status such as "N selected").
     * zones: the widget's choice (wins); omitted: DEFAULT_TIP_ZONES (CHANGED 2026-11-12: the top right of the
     * main view, below the toolbar; later the user's choice). durationMs: hides that long after the last show /
     * update; omitted: until hide().
     * anchorEl (NEW 2026-11-12): pass your widget's root. While one of GEM Shell's questions is open (the file
     * dialog, a message box, a permission question) the tip is hidden unless its anchor is inside that question,
     * and shows again when it closes; with no anchor it's hidden behind every question.
     */
    export type ZoneTipOptions = {
        content: string
        icon?: string
        tone?: 'normal' | 'refused' | 'warning'
        detail?: string
        shortcut?: string
        zones?: string[]
        durationMs?: number
        anchorEl?: HTMLElement
    }
    /**
     * v-gex-tooltip's value (or a plain string: the label). NEW (2026-10-28) command: one of this widget's
     * commands (entry.ts, its short id): what's left out comes from it when the tooltip shows (content = its
     * name, detail = its description ('' leaves it out), shortcut = the keys the user chose).
     */
    export type TooltipOptions = {
        content?: string
        icon?: string
        tone?: 'normal' | 'refused' | 'warning'
        detail?: string
        shortcut?: string
        command?: string
        zones?: string[]
    }

    /** sdk.keys() (2026-10-28): this widget's own commands' keys, as people read them ("Space", "Ctrl+←"). */
    export interface WidgetKeys {
        /** The keys of one of this widget's commands (its short id); [] when it has none. */
        of(id: string): readonly string[]
        /** <fn> after the user changes keys (read them again with of()); the returned function stops it. */
        onChange(fn: () => void): () => void
    }

    export type ZoneTipHandle = {
        update(options: ZoneTipOptions): void
        hide(): void
        readonly visible: boolean
    }
    export function showZoneTip(options: ZoneTipOptions): ZoneTipHandle
    export const DEFAULT_TIP_ZONES: readonly string[]

    export interface UseListingOptions {
        /** Keeps the view in place across re-sorts and refreshes. */
        vlist?: Pick<VirtualList, 'start' | 'end' | 'captureAnchor' | 'restoreAnchor' | 'scrollToIndex'>
        /** Name of the focused row (preferred anchor while visible). */
        focusName?: () => string | null | undefined
        /** Close a source when the ref moves to another. Default true. */
        closeReplaced?: boolean
        /** Close the source when the component goes away. Default true. */
        closeOnDispose?: boolean
    }
    export interface UseListingReturn {
        source: Ref<ListingSource | null>
        snapshot: Ref<ListingSnapshot>
        status: ComputedRef<ListingStatus>
        total: ComputedRef<number>
        version: ComputedRef<number>
        sort: ComputedRef<ListingSort>
        progress: ComputedRef<ListingSnapshot['progress']>
        stale: ComputedRef<boolean>
        error: ComputedRef<ListingError | null>
        basePath: ComputedRef<string>
        /** Row at index (reactive to arriving rows); undefined = placeholder. */
        rowAt(index: number): ListingEntry | undefined
        /** Resolves once no keep-my-place restore is running. */
        settled(): Promise<void>
    }
    export function useListing(
        source: Ref<ListingSource | null> | ListingSource,
        options?: UseListingOptions
    ): UseListingReturn
    export function useSnapResize(options: any): any
    /**
     * A pointerdown handler that calls `start` once the pointer moved past `thresholdPx` (default 4) with the
     * button held (CHANGED GEM Shell 2026-11-03: the signature as the shell has it).
     */
    export function createDragTrigger(
        start: (downEvt: PointerEvent | MouseEvent) => void,
        opts?: {
            thresholdPx?: number
            /** Primary button only (mouse). Default true. */
            primaryOnly?: boolean
            /** Where a drag may not start: selectors / classes (default: buttons, inputs, links...). */
            gate?: { denySelectors?: string[]; allowSelectors?: string[]; denyClass?: string; allowClass?: string; includeDefaultInteractive?: boolean }
            /** Swallow the click that follows a drag. Default true. */
            suppressClickAfterDrag?: boolean
        },
    ): (downEvt: PointerEvent | MouseEvent) => void

    export function createSelectionEngine(
        options: any,
        adapter: any,
        callbacks?: any
    ): SelectionEngine

    /** Index geometry needs a RangeSelectionTarget, rect geometry an id engine (checked at creation). */
    export function createMarqueeDriver(
        config: MarqueeConfig,
        geometry: GeometryAdapter,
        scroller: ScrollerAdapter,
        target: SelectionEngineLite | RangeSelectionTarget,
        events?: MarqueeEvents
    ): MarqueeDriver

    /** Entry shape the icon helpers read (fs:listDir fields, lower-cased). */
    export type IconEntry = { iconKey?: string; kind?: string; ext?: string }
    /** Cached system icon (data URL) for entry.iconKey, else a pack icon or emoji. */
    export function iconFor(entry: IconEntry, size?: number): string
    /** Fetches missing system icons into the shared cache; resolves to how many were added. */
    export function ensureIconsFor(entries: readonly IconEntry[], size?: number): Promise<number>

    export function createGexPayload<T>(
        type: GexDnDType | string,
        data: T,
        source: { widgetType: string; widgetId: string },
        metadata?: Record<string, any>
    ): GexDnDPayload<T>

    export function setGexPayload(dataTransfer: DataTransfer, payload: GexDnDPayload): void
    export function extractGexPayload(e: DragEvent): GexDnDPayload | null
    export function hasGexPayload(e: DragEvent): boolean

    export function createDragPreview(options: {
        label: string
        icon?: string
        count?: number
    }): HTMLElement

    export function authorizeDrop(
        widgetType: string,
        widgetId: string,
        payload: GexDnDPayload,
        validator: DnDValidator
    ): Promise<{ ok: boolean; reason?: string }>

    /** What a drop inside GEM Shell receives from sdk.startNativeDrag (the host adds the source). */
    export type OwnedDragPayload = { type: GexDnDType | string; data: unknown; metadata?: Record<string, any> }
    // setActiveDragPayload / clearActiveDragPayload: removed 2026-10-10 (the widget named the
    // drag's source). Pass the payload to sdk.startNativeDrag (options.payload).

    // Removed (sandbox C3c, 2026-10-05): fsValidate, startNativeDrag,
    // createWidgetMessaging, createLifecycle, authorizeFileRefs,
    // fileRefsToPlaylistItems, resolveDropRefs. Use the SDK object's versions
    // (sdk.fsValidate, sdk.startNativeDrag, sdk.messaging(), sdk.lifecycle(),
    // sdk.authorizeFileRefs, sdk.fileRefsToPlaylistItems, sdk.resolveDropRefs):
    // the host binds them to your widget.

    // Host change topics (sdk.onHostChange)
    export type HostTopic = 'favorites' | 'location' | 'clipboard' | 'drives'
    /** Why the location changed. */
    export type NavCause = 'navigate' | 'back' | 'forward' | 'focus' | 'tab' | 'restore'
    export type HostTopicPayloads = {
        favorites: Record<string, never>
        location: {
            /** What the path bar shows (another widget's virtual folder: its scheme only). */
            locator: string
            cause: NavCause
            /** Your widget asked for this navigation, and the shell went where it asked. */
            own: boolean
        }
        /** The OS clipboard changed (any app). Read it through the clipboard API if you care. */
        clipboard: Record<string, never>
        /** The drive list changed (a drive, a disc, a label, the system-partitions setting): getDrives(). */
        drives: Record<string, never>
    }
    export type HostChangeEvent<T extends HostTopic = HostTopic> =
        HostTopicPayloads[T] & { topic: T; rev: number }
    export type HostChangeOptions = {
        /** Skip the events this widget caused (location). */
        ignoreOwn?: boolean
    }

    /** The drives to show (free). Changes: sdk.onHostChange('drives', () => ...). */
    export function getDrives(): DriveSnapshot[]

    /**
     * NEW (GEM Shell 2026-11-14): <px> at 100 % Text size, as a CSS value following Appearance ▸ Text size (and the
     * OS text scale): calc(var(--base-font-size, 12px) * px / 12). For sizes set from code, which the build doesn't
     * see (a :style binding, el.style, a CodeMirror theme). In CSS, write px: the build converts it.
     */
    export function textPx(px: number): string
    /** NEW (GEM Shell 2026-11-14): a <px> corner at 100 % Roundness, as a CSS value (border-radius set from code). */
    export function radiusPx(px: number): string

    // Favorites: through the SDK (getGlobalFavorites, addFavorite...: 'Favorites' cap).
    export type FavoritesMovePlacement = 'before' | 'after' | 'inside'
    export type FavoritesMoveSpec = {
        movedKind: 'folder' | 'item'
        movedKey: string        // the node's id
        targetKind: 'folder' | 'item'
        targetKey: string       // the node's id
        placement: FavoritesMovePlacement
    }

    // getCurrentPath: now sdk.getCurrentPath() ('Location' cap, 2026-10-15).
    // ── Lifecycle ──────────────────────────────────────────────────────────
    // State that outlives the component: a widget unmounts on tab switch (and
    // sidebar collapse) but its owner lives on until the host destroys it —
    // pane closed for good, tab closed, widget removed. Use your sourceId as
    // the owner id.
    //
    //   const life = createLifecycle(props.sourceId)
    //   const page = life.cell('page', 0)                       // same Ref after remount
    //   const src  = life.persistRef('listing', null, { dispose: s => s?.close() })
    //
    // THE RULE (2026-11-06): every cell is DATA or a RESOURCE.
    //   DATA      cell / persistRef / persistReactive without `dispose`: PLAIN DATA ONLY (strings, finite numbers,
    //             booleans, null, arrays and plain objects of those). GEM Shell saves it when it puts the widget away
    //             (hibernation) and hands it back when it comes again.
    //   RESOURCE  persistRef(key, init, { dispose }): anything else (a store object with methods, a function, a
    //             class instance, a Map, a handle, a watch). Never saved: rebuilt from `init` when the widget comes
    //             back, `dispose` runs when the owner is destroyed.
    // Something else in a data cell is left out when the widget is put away and the USER sees "<Widget>: part of its
    // state can't be kept, so it will start without it." GEM Shell warns in the console when such a cell is created
    // ([lifecycle] … the key, why and this fix). GEM Monitor's live.ts is an example of a resource cell.
    export type LifecycleVisibility = 'visible' | 'collapsed'
    export type PersistOptions<T> = {
        /** Called with the current value when the owner is destroyed (close a listing, free a handle…). */
        dispose?: (value: T) => void
        /**
         * Never written to disk when GEM Shell puts the widget away (hibernation): kept in memory while GEM Shell runs,
         * gone after a restart. For what is big (a widget may save 8 MB for the next start), already in the widget's
         * own documents, only true while it runs (a job's progress), or private. Default false.
         */
        transient?: boolean
    }
    export type HydratePolicy = 'always' | 'once' | 'never'
    export interface LifecycleWorkerHandle {
        status: Readonly<Ref<string>>
        stats: Readonly<Ref<any>>
        pid: Readonly<Ref<number | null>>
        crashCount: Readonly<Ref<number>>
        isRunning: ComputedRef<boolean>
        isCrashed: ComputedRef<boolean>
        restart(): Promise<void>
        send(command: string, payload?: Record<string, any>): Promise<void>
        ping(): Promise<void>
    }
    export interface WidgetLifecycle {
        /** 'collapsed' while the host has the widget folded away (sidebar). */
        readonly visibility: Ref<LifecycleVisibility>
        onSuspend(fn: () => void): () => void
        onResume(fn: () => void): () => void
        /**
         * Runs once when the host destroys the owner. Survives unmount: register it
         * once (or use persistRef's `dispose`), or call the returned function on unmount.
         */
        onDestroy(fn: () => void): () => void

        /** Snapshot a ref on suspend, write it back on resume. */
        bindRef<T>(key: string, target: Ref<T>, opts?: { hydrate?: HydratePolicy }): () => void
        bindReactive<T extends object>(key: string, target: T, opts?: { hydrate?: HydratePolicy; deep?: boolean }): () => void
        snapshotNow(key?: string): void
        hydrateNow(key?: string): void

        /** The same Ref instance across unmount/remount until the owner is destroyed. With `dispose`: a resource (never saved); without: plain data only (THE RULE above). */
        persistRef<T>(key: string, initial: T | (() => T), opts?: PersistOptions<T>): Ref<T>
        /** The same shallow-reactive object across unmount/remount. Plain data only (THE RULE above); a resource: persistRef with dispose. */
        persistReactive<T extends object>(key: string, initial: T | (() => T), opts?: { transient?: boolean }): T
        cell<T>(key: string, initial: T | (() => T), opts?: PersistOptions<T>): Ref<T>
        defineCells<T extends Record<string, any>>(shape: T): { [K in keyof T]: Ref<T[K]> }
        group<T extends Record<string, any>>(ns: string, shape: T): { [K in keyof T]: Ref<T[K]> }

        /** Timers paused while suspended; return a disposer. */
        keepInterval(fn: () => void, ms: number): () => void
        keepTimeout(fn: () => void, ms: number): () => void

        /** Observe and command a background worker registered by this widget (call in setup()). */
        worker(workerId: string): LifecycleWorkerHandle
    }

    // ── Secrets (sdk.secrets()) ───────────────────────────────────────────
    /**
     * A header value naming one of the widget's secrets; format holds one {} (default '{}').
     * part (2026-11-01): a client-credentials secret's client id ('clientId') or the access token GEM Shell got
     * for it ('token'); the client secret itself is never sent but to the token address.
     */
    export type SecretRef = { secret: string; format?: string; part?: 'clientId' | 'token' }

    export type SecretPromptOptions = {
        /** The secret's name for this widget: lowercase letters, digits, . _ - (64 at most). */
        name: string
        /** What the user is asked for, 120 characters at most. */
        label: string
        /** The only hosts it is ever sent to (internet host names), 10 at most. */
        hosts: string[]
        /** Where the entry frame goes (full width, ~90 px high). It warns when it is covered, faded
         *  or transformed (the user checks the dots appear as they type). None: a shell box, the
         *  safest place: snackbars and tooltips wait while it is open, and entry pauses while
         *  anything covers it. */
        container?: HTMLElement
        /**
         * 'client-credentials' (2026-11-01): an app's client id and client secret (Twitch's, for IGDB). GEM Shell
         * asks for both, checks them at tokenUrl (OAuth client_credentials) before saving, and gets the access
         * tokens itself, a new one at expiry or after a 401. Requests name the parts (SecretRef part).
         */
        kind?: 'value' | 'client-credentials'
        /** With kind 'client-credentials': where they are traded for tokens (https, fixed when asked). */
        tokenUrl?: string
    }

    export interface WidgetSecrets {
        /** Asks the user; resolves when they save or close it (or the widget leaves the screen). */
        prompt(opts: SecretPromptOptions): Promise<{ saved: boolean }>
        /** hint: the value's last 4 characters (none for values under 8 characters). */
        /** 2026-12-07: a sign-in (sdk.signIn) is kind 'oauth', with the scopes granted and when it expires (ms; none: not said). */
        status(name: string): Promise<{ set: boolean; hint?: string; hosts?: string[]; label?: string; updatedAt?: number; kind?: 'value' | 'client-credentials' | 'oauth'; tokenHeld?: boolean; scopes?: string[]; expiresAt?: number }>
        delete(name: string): Promise<boolean>
    }

    // ── Image assets (sdk.mediaImageCreate) ───────────────────────────────
    /**
     * What GEM Shell reads: JPEG, PNG, GIF (its first frame), BMP, TIFF, and (GEM Shell 2026-11-22) WebP, AVIF and
     * HEIF, which it decodes in a separate worker process and converts. Every image you get is re-encoded as JPEG or
     * PNG (`format`): serve JPEG when you can choose (it's read directly, nothing to convert). Not SVG.
     */
    export type MediaImageSource =
        | { type: 'file'; path: string }
        | { type: 'thumbnail'; path: string; size?: number }
        | { type: 'icon'; path?: string; appId?: string; size?: number }
        | { type: 'bytes'; data: Blob | ArrayBuffer | Uint8Array }
        | { type: 'url'; url: string; headers?: Record<string, string | SecretRef> }

    export type MediaImageOptions = {
        /** The box (px); either may be absent. Never enlarged; at most 4096 px a side. */
        width?: number
        height?: number
        /** Both sides given: 'cover' (default) fills the box, cropped at the centre; 'contain' fits inside. */
        fit?: 'cover' | 'contain'
        /** 'jpeg' (default) or 'png' (keeps transparency). */
        format?: 'jpeg' | 'png'
        /** 'cache' (default) or 'persistent'. */
        storage?: 'cache' | 'persistent'
        /**
         * GEM Shell 2026-12-07: find the picture's focus (`focus` in the result): the faces in it (the system's own face
         * detection, on this computer: Windows'; Linux has none yet), else its busiest part (edges, skin tones, strong
         * colours). Looked at once and kept with the image (a cached image asked again answers at once).
         */
        focus?: boolean
    }

    /**
     * GEM Shell 2026-12-07: a picture's focus, in % of the picture from its left and top: the point to keep in view
     * when it's shown cropped:
     *   <img :src="image.url" :style="{ objectFit: 'cover', objectPosition: `${image.focus.x}% ${image.focus.y}%` }">
     * (that keeps the point inside the box, at the same place in it). from: 'faces' (the centre of the faces found, the
     * larger counting more; each face's box in faces, largest first) or 'detail' (no face found: its busiest part).
     * Ask for the whole picture (one side, or fit 'contain') and let the page crop it: a 'cover' box is cut at the
     * centre before the focus is found.
     */
    export type MediaImageFocus = {
        x: number
        y: number
        from: 'faces' | 'detail'
        faces: Array<{ x: number; y: number; width: number; height: number }>
    }

    export type MediaImage = {
        assetId: string
        /** Same-origin and stable: <img :src="url">. */
        url: string
        mimeType: string
        width: number
        height: number
        bytes: number
        storage: 'cache' | 'persistent'
        /** GEM Shell 2026-12-07: asked with options.focus; absent from older shells or when the picture couldn't be read. */
        focus?: MediaImageFocus
    }

    /**
     * sdk.mediaProbe(): 'direct' plays as it is; 'remux' only the container is foreign (AVI, TS...);
     * 'audio' its sound can't be decoded (AC-3, DTS, TrueHD...); 'video' its picture can't be decoded
     * here (HEVC without a hardware decoder for its profile, 10-bit H.264, MPEG-2, DivX...); 'none'
     * nothing playable. Until GEM Shell converts (coming), anything but 'direct' won't play fully.
     */
    export type MediaVerdict = 'direct' | 'remux' | 'audio' | 'video' | 'none'
    export type MediaProbe = {
        /** ffmpeg's container names ("matroska,webm", "mov,mp4,m4a,3gp,3g2,mj2", "avi"...). */
        container: string
        durationMs: number | null
        bitRate: number | null
        video: { codec: string; profile: string | null; bitDepth: number; pixelFormat: string | null; width: number; height: number; fps: number | null } | null
        audio: { codec: string; profile: string | null; channels: number | null; language: string | null; title: string | null; default: boolean }[]
        /** image: bitmap subtitles (PGS, VobSub) the WebView can't show. */
        subtitles: { codec: string; language: string | null; title: string | null; default: boolean; image: boolean }[]
        /**
         * The picture's decoder profile ('hevc-main10', 'h264'...), whether this machine's graphics decode
         * it, whether the WebView can without them, and whether it stopped GEM Shell here before (unsafe).
         */
        decode: { profile: string; hardware: 'yes' | 'no' | 'unknown'; software: boolean; unsafe: boolean; /** The adapter judged ("1: NVIDIA ... (why)"). */ adapter?: string | null } | null
        verdict: MediaVerdict
        /** One short sentence per problem, for the user. */
        reasons: string[]
        /**
         * Played through the shell's video rack (sdk.video()), GEM Shell converts it while it plays:
         * 'remux' (container), 'audio' (sound to AAC), 'video' (picture decoded in software and re-encoded
         * to H.264); null when it plays as it is or can't be converted. A <video> of the widget's own gets
         * no conversion.
         */
        conversion?: 'remux' | 'audio' | 'video' | null
    }
    export type MediaVideoFrame = {
        requestedMs: number
        /** The time of the frame decoded (seeks are exact). */
        actualMs?: number
        image?: MediaImage
        /** This frame only. */
        error?: string
        message?: string
    }

    /** entry.ts `storage`: room beyond what every widget has (asked of the user once, when needed). */
    export type WidgetStorageRequest = {
        /** Persistent image assets: MB (more than 200, at most 10240), and why (shown to the user). */
        assets?: { mb: number; reason?: string }
        /**
         * 2026-10-31: a cache room beyond the 500 MB every widget has: MB (more than 500, at most 2048), and why
         * (shown on its page). Not asked: the cache cleans itself (unused 30 days, or beyond the room). The user
         * sees the usage and may clear it (Settings); the room itself is the widget's.
         */
        cache?: { mb: number; reason?: string }
    }

    // ── Credits (entry.ts license / about / credits / notices) ────────────
    // Shown on GEM Shell's About page (Settings → About GEM Shell → Widgets). Part of the bundle,
    // so the identity hash covers them. A malformed entry is left out (console error), the widget
    // still loads. Markdown is GEM Shell's safe subset: headings, paragraphs, lists, quotes, code,
    // tables, **bold** *italic* ~~struck~~ `code`, [links](https://…); no HTML, no images. Links
    // open only after the user agrees.
    //
    //   import tmdbLogo from './assets/tmdb.png'
    //   export default {
    //     id: 'media-library', …,
    //     license: 'MIT',
    //     about: 'Browse your movies on video-store shelves. [Source](https://github.com/…)',
    //     credits: [{ name: 'TMDB', url: 'https://www.themoviedb.org', logo: tmdbLogo,
    //                 text: 'This product uses the TMDB API but is not endorsed or certified by TMDB.' }],
    //   }
    //
    // `notices` is written by the widget build (one per npm package bundled, with its licence
    // text); entries an author adds (code copied in by hand) are kept before them.
    export type WidgetCredit = {
        /** At most 120 characters. */
        name: string
        /** Markdown, at most 8000 characters. */
        text?: string
        /** https only. */
        url?: string
        /** An imported PNG or JPEG (a data: URL once built), at most about 256 KB. */
        logo?: string
    }

    export type WidgetNotice = {
        name: string
        version?: string
        /** SPDX id or expression. */
        license: string
        url?: string
        /** The licence text, verbatim (shown as plain text). */
        text?: string
        /** A NOTICE file, verbatim. */
        notice?: string
    }

    /**
     * 2026-12-07: entry.ts `signIns`: name -> a site your widget signs in to (OAuth 2.0 authorization code with PKCE,
     * GEM Shell's). At most 8. README "Signing in to a site".
     */
    export type WidgetSignInsDeclaration = { signIns?: Record<string, SignInDecl> }

    export type SignInDecl = {
        /** The site's name, as GEM Shell's question says it ("Lichess"). 60 characters at most. */
        label: string
        /** The site's authorize and token addresses: https, on `hosts`. */
        authorize: string
        token: string
        /** Sign out revokes the token there: DELETE with it as a Bearer, or POST token=… (RFC 7009). None: only forgotten. */
        revoke?: { url: string; method?: 'POST' | 'DELETE' }
        /** Your public client id (registered with the site, or any unique name where the site takes unregistered clients). No client secret: a desktop app can't keep one. */
        clientId: string
        scopes?: string[]
        /** What each scope lets you do, for GEM Shell's question ("play your games"). */
        scopeLabels?: Record<string, string>
        /** The only hosts the token is ever sent to. */
        hosts: string[]
    }

    export type SignInResult =
        | { ok: true }
        | { ok: false; reason: 'no-gesture' | 'not-declared' | 'declined' | 'timeout' | 'cancelled' | 'busy' | 'failed'; error?: string }

    /** entry.ts fields about the widget and the work it uses. */
    export type WidgetCreditsDeclaration = {
        /** The widget's own licence: an SPDX id or expression ('MIT', 'Apache-2.0'). */
        license?: string
        /** Markdown, at most 20000 characters: what the widget is, its author, its links. */
        about?: string
        /** At most 24. */
        credits?: WidgetCredit[]
        notices?: WidgetNotice[]
    }

    /**
     * NEW (2026-10-31): entry.ts `role`. `'explorer'`: a file explorer, like the GExplorer (`items`). It works in
     * panes only (never offered for the sidebar or the toolbar). One installed explorer is GEM Shell's DEFAULT: folder
     * tabs, the file dialog and every "open a folder" use it. Another one runs only where the user places it, a hub's
     * grid, marked as not the default. Other values are ignored (with a console warning).
     */
    export type WidgetRoleDeclaration = {
        /**
         * NEW (GEM Shell 2026-11-05): `'picture-editor'`: GEM Shell's picture editor. It runs in a window of its own
         * (placement.context 'window', sdk.window()), opened by "Edit picture" with ONE picture handed to it; never
         * offered for a hub's grid, the sidebar or the toolbar (for now). README "A picture editor".
         *
         * NEW (GEM Shell 2026-11-06): `'navigable'`: not a file explorer, but a folder of its own the user drives
         * like a pane's (a console). Placed in a hub's grid, it is a pane: click to focus it, the path bar shows
         * and moves its folder, so do its Back / Forward / Up, Favorites and Quick Links. In the sidebar or the
         * toolbar it is an ordinary widget. Expose WidgetNavigableExpose from Widget.vue. README "A navigable widget".
         *
         * NEW (GEM Shell 2026-11-14): `'favorites'` / `'drives'`: lists the user's favorites / the computer's drives.
         * One widget of each is GEM Shell's (Settings ▸ Files & drives; asked once when a second one is installed):
         * the file dialog shows it beside its explorer, and Edit Layout's "Swap for" offers the others.
         */
        /*
         * NEW (GEM Shell 2026-12-08): `'browser'`: a web browser, the explorer's pair in GEM Navigator. It shows a pane's
         * web addresses (the explorer its folders); one browser is GEM Shell's (Settings ▸ Web; asked once when a second
         * one is installed). Never placed on its own: no sidebar, no toolbar, not in the widget list. It gets sdk.web()
         * without declaring Web, and its surfaces browse (surface(el, { browse: true })). Expose
         * WidgetNavigableExpose (applyExternalCwd with its `step`). README "A browser for GEM Navigator".
         */
        role?: 'explorer' | 'picture-editor' | 'navigable' | 'favorites' | 'drives' | 'browser'
    }

    /**
     * NEW (GEM Shell 2026-11-06): what a `role: 'navigable'` widget exposes (`defineExpose`). Only where it is a pane
     * (a hub's grid).
     */
    export type WidgetNavigableExpose = {
        /**
         * The user moved your pane: the path bar, Back / Forward / Up, a favorite, Quick Links, another widget
         * opening a folder "in the focused pane". Also once when you mount, with the pane's current place. It can be
         * a page ("home:", "sys:…") or a folder you can't use: then stay where you are and say where with
         * sdk.navigate(yourFolder, { replace: true }). select: a name GEM Shell asked to reveal (ignore it if you
         * show no files). Going to the folder you're already in: nothing to do.
         */
        /**
         * NEW (GEM Shell 2026-12-08): step, how the pane got there: 'go' (a new place), 'back' / 'forward' (its history).
         * A browser steps its page's own history for those, when the page's neighbouring entry is that address.
         */
        applyExternalCwd(locator: string, opts?: { select?: string; step?: 'go' | 'back' | 'forward' }): void
        /** Where you are now (GEM Shell asks; null: not known yet). */
        getNavState?(): { cwd: string | null }
    }

    /** NEW (GEM Shell 2026-11-05): what GEM Shell handed your window (sdk.window().opened). */
    export type WidgetWindowOpen = {
        /**
         * 'file': a file of the user's ("Edit picture"). 'screenshot' (GEM Shell 2026-11-05): GEM Shell's private
         * copy of a screenshot from the clipboard, deleted when your window closes: there is no original to save
         * over; save it with ui().saveFile, starting in `saveIn`.
         */
        kind: 'file' | 'screenshot'
        /**
         * The file's full path. Your widget may read it and write it (that file only: no folder, no file beside it)
         * as long as GEM Shell runs: the user handed it ("Edit picture"). Save anything else through ui().saveFile.
         */
        path: string
        /** Its name. */
        name: string
        /** Writing it needs administrator rights: fsWriteBytes asks (the consent dialog, then your helper). */
        needsElevation: boolean
        /** A screenshot: the folder the user saves screenshots in (Settings ▸ Pictures); start Save as there. */
        saveIn?: string
    }

    /** NEW (GEM Shell 2026-11-05): your changes, for the window GEM Shell frames (setDraft). */
    export type WidgetWindowDraft = {
        /** Something changed (read refs: GEM Shell follows it). */
        dirty: () => boolean
        /** Saves; throw to keep the changes (the window stays open, your message shown). */
        save: () => Promise<void> | void
        /** Back to what was there. */
        discard: () => void
    }

    /** NEW (GEM Shell 2026-11-05): sdk.window(), your own window (the window context). */
    // ── Text in a picture (NEW GEM Shell 2026-11-05, P4b): sdk.text() ───
    /** A word and its box, in the picture's pixels. */
    export type TextWord = { text: string; x: number; y: number; width: number; height: number }
    export type TextLine = { text: string; words: TextWord[] }
    /** The language used (a BCP-47 tag), the text (one line per line), its lines (top to bottom). */
    export type TextRecognition = { language: string; text: string; lines: TextLine[] }
    export type TextLanguage = { tag: string; name: string }
    /** E_NO_LANGUAGE: no language with text recognition installed in Windows (or the one asked isn't). */
    export type TextErrorCode = 'E_UNAVAILABLE' | 'E_NO_LANGUAGE' | 'E_BAD_PICTURE' | 'E_TOO_LARGE' | 'E_TIMEOUT' | 'E_FAILED'
    export type WidgetText = {
        /** PNG, JPEG or BMP bytes, 32 MB at most. */
        recognize(picture: Uint8Array | ArrayBuffer | Blob, opts?: { language?: string }): Promise<TextRecognition>
        /** The languages Windows recognises text in (empty: none, or unavailable). */
        languages(): Promise<TextLanguage[]>
        /** The user's choice in Settings ▸ Pictures ('' = Automatic). */
        preferred(): string
    }

    export type WidgetWindow = {
        /** What GEM Shell handed you; null: nothing. */
        readonly opened: Readonly<WidgetWindowOpen> | null
        /** What you kept (keep) before GEM Shell closed, back when the user chose Resume; null otherwise. */
        readonly restored: unknown
        /** The window's title, after your widget's name (which you can't change). 80 characters. */
        setTitle(title: string): void
        /**
         * Your changes. Closing the window with changes asks the user Save / Discard / Stay (Save runs save); Ctrl+S
         * saves; GEM Shell's own close question counts them. null: none.
         */
        setDraft(draft: WidgetWindowDraft | null): void
        /**
         * Plain data (JSON, 2 MB at most) to come back with after a restart while changes aren't saved: the user is
         * offered "Unsaved edit of <title> — Resume / Discard", and Resume opens your window again with it as
         * `restored`. Kept encrypted. null: nothing kept. Throws when it isn't plain data or is too large.
         * While something is kept, closing GEM Shell with your changes offers "Keep for later" (GEM Shell
         * 2026-11-05): GEM Shell closes, your changes neither saved nor discarded, and they come back as above.
         */
        keep(data: unknown): void
        /** Closes the window (with changes not saved: the user's question first). true: closed. */
        close(): Promise<boolean>
    }

    /** What sdk.navigate / openPath / openUrl / setView resolve to. */
    export type WidgetViewResult = { ok: true } | { ok: false; reason: 'no-gesture' | 'not-on-screen' | 'bad-argument' }

    // ── The props every widget gets (WidgetHost) ──────────────────────────
    //   const props = defineProps<WidgetProps>()
    // Going somewhere, opening a file or a web link, saving a view setting: the SDK (sdk.navigate / openPath /
    // openUrl / setView / reveal), not a prop. CHANGED (2026-10-31, GEM Shell E5): a widget draws inside its own box;
    // menus and panels outside it go through sdk.ui().menu / sdk.ui().openPopover / message boxes (README "Drawing
    // outside your box"). inject<Ref<HTMLElement | null>>('widgetOverlay') (the widget's own layer, where a <Teleport>
    // of its lands) draws under every shell dialog and, from E5c, is clipped to the widget's box plus 24 px.
    export type WidgetPlacement = {
        /** 'window' (GEM Shell 2026-11-05): a window of your own (sdk.window()). */
        context: 'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'dialog' | 'window'
        /**
         * The layout chosen in the Layout menu (`config.view.layout`), else the first layout the widget declares
         * for this place, else 'list' (2026-10-31).
         */
        layout: string
        /**
         * CHANGED (2026-10-31): the widget's own box, for laying itself out. Information only: the user sizes
         * widgets by dragging in Edit Layout, never through a widget.
         * - `width` / `height`: CSS px, measured in every place (the pane's header row left out), updated as it is
         *   resized; missing until first measured.
         * - `cols` / `rows`: grid cells, in a hub's grid and folder panes only.
         * - NEW (GEM Shell 2026-11-14) `textScale`: the text size against 100 % (2 at 200 % Text size, the OS's text
         *   scale included). `fit`: the box "as at 100 %" (width / height divided by textScale): compare it to the
         *   numbers you chose at 100 % to pick a layout, and at large text you get the layout of a smaller box.
         *   Missing in an older GEM Shell: use `fit?.width ?? width`.
         */
        size: {
            width?: number; height?: number; cols?: number; rows?: number
            textScale?: number
            fit?: { width?: number; height?: number }
        }
        phase: 'active' | 'idle'
        resizing: boolean
        resizePhase?: 'active' | 'idle'
    }

    export interface WidgetProps {
        /** The widget's settings (`data`, `view`), from its defaults and the user's changes. */
        config?: any
        theme?: Record<string, string>
        placement: WidgetPlacement
        editMode?: boolean
        /** This placement's owner id: lifecycle, messaging, state are keyed on it. */
        sourceId: string
    }

    // ── Paging (view option rendered by the host) ─────────────────────────
    // Declare it in the manifest to get "Single page" / "Paged ▸" in the
    // Layout menu:  contexts: { grid: { layouts: [...], paging: { pageSizes: [100, 500], defaultPageSize: 500 } } }
    // The choice arrives in props.config.view.paging:
    //   undefined → not known yet (the host is still looking up the folder)
    //   null      → no choice recorded for this folder
    //   ViewPaging → the user's choice ('single' is an explicit choice too)
    export type WidgetPagingDef = { pageSizes: number[]; defaultPageSize: number }
    export type ViewPaging = { mode: 'single' | 'paged'; pageSize: number }

    // ── Pane chrome ────────────────────────────────────────────────────────
    // The host draws a strip around the widget (header mode: one row above
    // it; overlay mode: floating over its top row). Widgets add their own
    // controls to its slot:
    //
    //   const chrome = useWidgetChrome(() => isPaged.value)
    //   <Teleport v-if="chrome.target.value" :to="chrome.target.value">
    //     <Pager v-if="chrome.expanded.value" /> <Badge v-else />
    //   </Teleport>
    //
    // In overlay mode the slot is collapsed and click-through until the user
    // holds Ctrl in the focused pane; render a compact, passive form then.
    export type PaneChromeMode = 'header' | 'overlay'
    export type WidgetChrome = {
        /** 'header' or 'overlay' (the user's choice). */
        mode: Readonly<Ref<PaneChromeMode>>
        /** Element to <Teleport> controls into; null until the host has rendered it. */
        target: Readonly<Ref<HTMLElement | null>>
        /** Full controls when true (always in header mode); compact passive form when false. */
        expanded: Readonly<Ref<boolean>>
        /** Expands the controls now (overlay mode), e.g. before focusing an input in them. */
        reveal(): void
    }
    /**
     * Joins the host's pane chrome. `active` says whether the widget has controls
     * to show right now; the header only takes a row while it has content.
     * Throws outside a WidgetHost. Call in setup().
     */
    export function useWidgetChrome(active?: Ref<boolean> | ComputedRef<boolean> | (() => boolean) | boolean): WidgetChrome
    // ── Audio (sdk.audio()) ─────────────────────────────────────────────
    export type AudioCategory = 'music' | 'sfx' | 'voice' | 'custom'
    export interface AudioHandle {
        readonly id: string
        readonly ownerId: string
        readonly category: AudioCategory
        play(): Promise<void>
        pause(): void
        load(): void
        release(): void
        readonly paused: boolean
        readonly readyState: number
        readonly duration: number
        /** (2026-10-28) What it plays now ('' none), its network state (3: no source), its last error (null: none). */
        readonly currentSrc: string
        readonly networkState: number
        readonly error: MediaError | null
        src: string
        currentTime: number
        volume: number
        muted: boolean
        loop: boolean
        playbackRate: number
        addEventListener: HTMLMediaElement['addEventListener']
        removeEventListener: HTMLMediaElement['removeEventListener']
    }
    export type AudioPlaylistItem = { id: string; src: string; name?: string; type?: string; sourcePath?: string; expiresAt?: string | number; [k: string]: unknown }
    /** A playlist of this instance: its key (and category, default 'music'). */
    export type AudioPlaylistSel = { key: string; category?: AudioCategory }
    export type AudioPlaylistState = { items: AudioPlaylistItem[]; currentIdx: number; repeat: 'off' | 'one' | 'all'; shuffle: boolean; dedupe: boolean; version: number }
    export interface WidgetAudio {
        prime(): Promise<void>
        /** This instance's element for <key> (the same one on every call while it lives). */
        acquireElement(opts: {
            key: string
            category?: AudioCategory
            suspendPolicy?: 'continue' | 'pause' | 'duck'
            initialProps?: Partial<{ src: string; loop: boolean; volume: number; muted: boolean; preload: 'auto' | 'metadata' | 'none' }>
        }): AudioHandle
        playOneShot(url: string, opts?: { volume?: number; category?: AudioCategory }): Promise<AudioHandle>
        release(handle: AudioHandle): void
        list(): unknown[]
        /** Renews this instance's expiring stream URLs (sdk.mintStreamHttp). null: none. */
        setRenewProvider(fn: ((a: { ownerId: string; sourcePath: string; mimeHint?: string }) =>
            Promise<{ url: string; expiresAt?: string | number; mimeType?: string }>) | null): void
        state: {
            primed: Readonly<Ref<boolean>>
            /** This instance's music playing now, or null. */
            nowPlaying: Readonly<Ref<{ id: string; ownerId: string; src?: string } | null>>
        }
        playlists: {
            register(sel: AudioPlaylistSel, items: AudioPlaylistItem[], opts?: { repeat?: 'off' | 'one' | 'all'; shuffle?: boolean; dedupe?: boolean; autoNext?: 'off' | 'linear' }): string
            setItems(sel: AudioPlaylistSel, items: AudioPlaylistItem[], opts?: { keepCurrent?: boolean; dedupe?: boolean }): void
            get(sel: AudioPlaylistSel): AudioPlaylistState | null
            setOptions(sel: AudioPlaylistSel, opts: { repeat?: 'off' | 'one' | 'all'; shuffle?: boolean; dedupe?: boolean }): void
            bindToHandle(sel: AudioPlaylistSel, handle: AudioHandle): void
            unbind(sel: AudioPlaylistSel): void
            playIndex(sel: AudioPlaylistSel, index: number, handle: AudioHandle): Promise<number>
            next(sel: AudioPlaylistSel, handle: AudioHandle): Promise<number>
            prev(sel: AudioPlaylistSel, handle: AudioHandle): Promise<number>
        }
    }

    // ── Video (sdk.video()) ─────────────────────────────────────────────
    /** Why a video was released: release(), made room for a newer one (2 at most), its widget unmounted unheld, its widget removed. */
    export type VideoReleaseReason = 'released' | 'evicted' | 'unmounted' | 'destroyed'
    /** A file's tracks, as the shell's video rack knows them (VideoHandle.tracks). */
    export type MediaTracks = {
        audio: { index: number; codec: string; channels: number | null; language: string | null; title: string | null; default: boolean }[]
        /** image: a picture subtitle (PGS, VobSub), drawn into the picture by a conversion; vtt: a text one, shown as a <track>. */
        subtitles: { index: number; codec: string; language: string | null; title: string | null; default: boolean; image: boolean; vtt: string | null }[]
    }
    export interface VideoHandle {
        readonly id: string
        readonly ownerId: string
        /** The name given to acquire(). */
        readonly key: string
        /**
         * The shell's <video>: set src / controls / attributes, listen to its events, call play().
         * Show it with <gex-video-surface :video="handle">; don't move it in the DOM yourself.
         */
        readonly element: HTMLVideoElement
        /** No surface shows it (the widget is unmounted, or no surface is mounted). */
        readonly parked: boolean
        /** False once released. */
        readonly alive: boolean
        /**
         * Keep decoding the picture while parked. Default false: while parked only the sound is
         * decoded (when the WebView supports it: WidgetVideo.canPauseDecoding()); the picture comes
         * back from the previous keyframe when a surface shows it again (a short hitch).
         */
        decodeWhileParked: boolean
        /** The picture is not being decoded right now. */
        readonly pictureSuspended: boolean
        /**
         * Shown in the system's picture-in-picture window right now (GEM Shell 2026-10-25 and later;
         * undefined before, when rack videos had picture-in-picture disabled). Ask for it with
         * `element.requestPictureInPicture()` from a user gesture. The window survives the widget
         * leaving the screen (the element only moves into the shell's keeper), its picture keeps
         * decoding even parked, and the 2-video cap releases it last. The rest is the widget's
         * business: the video is released with the widget unless a job holds it, as for sound.
         */
        readonly pictureInPicture?: boolean
        /**
         * GEM Shell converts its stream while it plays ('remux' | 'audio' | 'video': the file can't play as
         * it is here), or null. Set `element.src` to a loopback stream (sdk.mintStreamHttp) as usual: the
         * shell decides, and `src` / `currentSrc` keep answering that URL either way.
         */
        readonly conversion: 'remux' | 'audio' | 'video' | null
        /** The file's audio and subtitle tracks, once known (a GEM Shell stream); null before, or for other sources. */
        readonly tracks: MediaTracks | null
        /** The audio track playing (index in tracks.audio), or null. */
        readonly audioTrack: number | null
        /** The subtitle track shown (index in tracks.subtitles), or null: none. */
        readonly subtitleTrack: number | null
        /**
         * Plays another audio track: the WebView switches itself when it can, else GEM Shell converts with that
         * track. The place and play / pause are kept.
         */
        selectAudioTrack(index: number): void
        /** Shows a subtitle track (null: none): a text one as a <track>, a picture one drawn in by a conversion. */
        selectSubtitleTrack(index: number | null): void
        /** Called when the tracks become known or the choice changes. Returns the unsubscribe. */
        onTracksChange(fn: () => void): () => void
        /** Called once when it is released. Returns the unsubscribe. */
        onRelease(fn: (reason: VideoReleaseReason) => void): () => void
        release(): void
    }
    export interface WidgetVideo {
        /** This instance's video <key>: the living one (same element, maybe still playing), or a new one (the least recently used video is released past 2). */
        acquire(opts: { key: string; decodeWhileParked?: boolean }): VideoHandle
        /** This instance's living video <key>, or null. */
        find(key: string): VideoHandle | null
        release(handle: VideoHandle): void
        list(): VideoHandle[]
        /** Parked videos can stop decoding their picture in this WebView (Blink AudioVideoTracks). */
        canPauseDecoding(): boolean
        /** How many videos may live at once across all widgets (2). */
        readonly maxVideos: number
    }

    // ── Background jobs (sdk.jobs(), entry.ts `jobs`) ─────────────────────
    /** entry.ts: `jobs: { <kind>: { card: Component } }`. */
    export type WidgetJobDeclaration = {
        /** Shown in the operations tray (inside the host's frame: title, Open, Stop) while no instance is mounted. */
        card?: any
        /**
         * After a crash, a lost window or the end of the session: 'none' (default), 'ask' (a card
         * asks: Open and resume / Resume when opened / Discard), 'resume' (resumed when the widget
         * is opened). Get it back with jobs().whenPending(kind, fn). A normal app close still ends
         * the journal unless restartOnLaunch is enabled.
         */
        recovery?: 'none' | 'ask' | 'resume'
        /** The version of what checkpoint() saves (default 0). */
        stateVersion?: number
        /** Updated since the interruption: 'restart' (default: params only) or 'migrate' (old state, stale: true). */
        onNewVersion?: 'restart' | 'migrate'
        /** Recoverable only when the user keeps widgets' state after a restart (the job needs it). */
        requiresRestore?: boolean
        /** Keep this recoverable job across a normal app close and reclaim it automatically at the next launch. Requires `recovery: 'resume'` and a card. */
        restartOnLaunch?: boolean
        /** Closing GEM Shell ends it without a question: false only for now. */
        blocksClose?: false
    }
    export interface WidgetJob {
        readonly id: string
        readonly kind: string
        /** Updates the card title and, while relevant, a reason to confirm before quitting GEM Shell. */
        update(patch: { title?: string; closeWarning?: string | null }): void
        /**
         * Keeps a handle from this instance's sdk.audio() or sdk.video() alive until the job ends,
         * then releases it (a held video keeps playing, parked, while the widget is unmounted).
         */
        hold(handle: AudioHandle | VideoHandle): void
        /**
         * 2026-11-25 (older GEM Shells: refused): a web page of your widget's, opened with a key
         * (sdk.web().surface(el, { url, key })): it outlives your widget while the job runs, and your next
         * surface(el, { key }) takes it back as it is (no reload). What it does while your widget is hidden:
         *   'audio' (default): it plays on out of view (its sound; GEM Shell lowers its memory use meanwhile);
         *   'pause': its videos and sounds are paused when your widget lets go of it;
         *   'video': the live page shows in the job's card in the operations tray, the region `show` of your
         *            last regions (surface.regions) filling the card (its video); the tray folded: as 'audio'.
         * Called again: the options change. The job's end closes the page if your widget isn't showing it.
         */
        hold(page: WebSurface, opts?: { whenHidden?: 'audio' | 'pause' | 'video'; show?: string }): void
        /** NEW (GEM Shell 2026-12-06): a worker of your sdk.workers(): kept until the job ends, then ended. */
        hold(worker: WidgetWorker): void
        /**
         * The job needs the user (true) or no longer does (false): its card is marked and the
         * operations tray's flap wiggles until the tray is opened. A widget that is not on
         * screen can't open a message box: call for attention, and ask once it is opened.
         */
        attention(on: boolean): void
        /** How far it got (kinds with recovery; plain data, at most 16 KB): saved at most every 2 s, the latest wins. */
        checkpoint(state: unknown): void
        end(): void
        readonly alive: boolean
        /**
         * NEW (GEM Shell 2026-12-06): for a kind declaring `worker` (README "Jobs in a worker"), its worker: call()
         * another of the module's functions while run(job) goes on (60 s per call), onMessage() for what run sends
         * with job.post(). null for other kinds.
         */
        readonly worker: {
            readonly alive: boolean
            call<T = unknown>(fn: string, ...args: unknown[]): Promise<T>
            onMessage(fn: (message: unknown) => void): () => void
        } | null
    }
    /** An interrupted job handed back by jobs().whenPending(). */
    export interface WidgetPendingJob {
        readonly kind: string
        readonly title: string
        readonly params: unknown
        /** Its last checkpoint, or null (none, or dropped: the widget was updated and its kind restarts). */
        readonly state: unknown
        /** The widget was updated since and its kind migrates: `state` is the old version's. */
        readonly stale: boolean
        readonly reason: 'crash' | 'handover' | 'session'
        readonly savedAt: number
        /** Starts the job again (same params); apply `state` yourself. */
        resume(opts?: { title?: string }): WidgetJob
        /** Forgets it. */
        discard(): void
    }
    /** NEW (GEM Shell 2026-12-06): sdk.workers(). */
    export interface WidgetWorkers {
        /**
         * A new worker running your module <name> (entry.ts `compute`). Throws (with `code`) E_NO_WORKER (not
         * declared), E_LIMIT (2 already live: terminate() one), E_UNAVAILABLE (a GEM Shell without workers).
         */
        open(name: string): WidgetWorker
        /** The modules you declared. */
        names(): string[]
    }

    /** NEW (GEM Shell 2026-12-06): one worker (sdk.workers().open). */
    export interface WidgetWorker {
        readonly name: string
        /** false once ended: terminate(), a call over 60 s, a crash, a module that didn't start. */
        readonly alive: boolean
        /**
         * Runs your module's exported function <fn> with <args> (copied by structured clone, as postMessage does)
         * and resolves with what it returns (or awaits). A throw rejects with its message (and its `code`). Rejects
         * with `code` E_TIMEOUT (over 60 s: the worker is ended), E_ENDED, E_CRASHED, E_START, E_NO_FUNCTION, E_CLONE.
         */
        call<T = unknown>(fn: string, ...args: unknown[]): Promise<T>
        /** Ends it: the calls waiting on it reject with E_ENDED. */
        terminate(): void
    }

    export interface WidgetJobs {
        /** Starts a job of a declared kind, or returns this instance's running one. <params>: what it is (plain data, at most 16 KB), kept for its recovery. */
        ensure(kind: string, opts: { title: string; params?: unknown; state?: unknown }): WidgetJob
        /** This instance's running job of <kind>, or null. */
        current(kind: string): WidgetJob | null
        /**
         * <fn> gets this instance's interrupted job of <kind> once it may be resumed (at once, or
         * when the user answers its card). Call in setup(); returns the unsubscribe (call it on unmount).
         */
        whenPending(kind: string, fn: (job: WidgetPendingJob) => void): () => void
    }

    export type RenameOptions = {
        /** Returns an error message, or null when the new name is valid. */
        validate?: (value: string) => string | null
        onCommit: (newValue: string) => void | Promise<void>
        onCancel?: () => void
        /** Select the whole text on focus (default true). */
        selectAll?: boolean
        /** Select only the name before the extension (default false). */
        selectBasename?: boolean
        /** Widget instance id: scopes the element search to this widget. */
        widgetId?: string
        /** The starting text (else the element's data-rename-value, else its text). */
        value?: string
        /** px: how wide the box may grow while typing (default: up to the window's edge). */
        maxWidth?: number
    }
    /**
     * Inline rename over an element: the element itself, or the one with data-rename-id === id (it
     * must be rendered). Pass the element when the widget is shown in several places (its copies
     * share ids). The box takes the element's width and font and grows with the text; its height
     * is the element's row: its closest [data-rename-row] (or .row). Enter / a click away commits
     * (after validate: the default checks a Windows file name), Esc cancels.
     *
     *   startRename(labelEl, { value: folder.label, validate: v => v.trim() ? null : 'A name is needed.',
     *                          onCommit: name => sdk.renameFolder(folder.id, name) })
     */
    export function startRename(target: string | HTMLElement, options: RenameOptions): Promise<void>

    /** Style hints a VFS provider declares for an entry (ghost, fetching...); null for plain files. */
    export type VfsStateStyle = {
        opacity?: number
        cursor?: string
        background?: string
        badge?: string
        badgeTitle?: string
        animated?: boolean
        dimName?: boolean
    }
    export function getEntryStyle(entry: any): VfsStateStyle | null
    // useDialog removed 2026-10-09: sdk.ui().openFiles / saveFile / pickFolder.

    // useSlotProviders / SlotProvider removed 2026-11-15: sdk.parts() (provides / consumes points).

    // ── Message boxes and snackbars: sdk.ui() ───────────────────────────────
    // The free show / showOnce / dismiss were removed (2026-10-08): use sdk.ui().snack...
    export type SnackAction = { label: string; onClick?: () => void | Promise<void>; id?: string }
    export type SnackOptions = {
        /** Dedupe key. */
        id?: string
        text: string
        actions?: SnackAction[]
        /** Shows a "never show again" control. */
        neverLabel?: string
        /** Auto-dismiss after this many ms. */
        timeoutMs?: number
        dedupe?: 'skip' | 'replace' | 'bump'
    }
    export type SnackResult =
        | { type: 'action'; actionId?: string }
        | { type: 'timeout' }
        | { type: 'dismiss' }
        | { type: 'never' }
    export type MbVariant = 'info' | 'warning' | 'danger' | 'question'
    /** Where a content item goes: stacked under the message, or on the buttons' row (at its left). */
    export type MbRegion = 'body' | 'footer'
    export type MbAlign = 'start' | 'center' | 'end' | 'fill'
    type MbItemBase = { id?: string; region?: MbRegion; align?: MbAlign }
    /**
     * A built-in content item of a message box. Its value is in result.values[id]:
     * checkbox boolean, input string, choices the option id (null when none).
     */
    export type MbItem =
        | (MbItemBase & { type: 'text'; text: string; tone?: 'normal' | 'muted' | 'warning' })
        | (MbItemBase & { type: 'checkbox'; id: string; label: string; value?: boolean })
        | (MbItemBase & {
            type: 'input'; id: string; label?: string; value?: string; placeholder?: string
            /** An error message, or null when valid (shown under it once typed in; `requires` waits for null). */
            validate?: (value: string) => string | null
        })
        | (MbItemBase & { type: 'choices'; id: string; label?: string; options: Array<{ id: string; label: string; detail?: string }>; value?: string })
        | (MbItemBase & { type: 'list'; items: string[]; label?: string })
        | (MbItemBase & { type: 'progress'; total: number; done: number; note?: string; countLabel?: string })

    /** What a button's onClick returns: false keeps the box open; { failed } also disables that button (its tooltip says why). */
    export type MbClickResult = void | boolean | { failed: string }

    export type WidgetUiButton = {
        label: string
        /** What result.button says for this button (default: its label). */
        id?: string
        /** Runs before the box closes (see MbClickResult). While an async one runs, the buttons are disabled. */
        onClick?: () => MbClickResult | Promise<MbClickResult>
        /** Enter presses it; it has the focus when the box opens (unless it is a danger button). */
        default?: boolean
        /** Escape presses it. */
        cancel?: boolean
        /** Shown in the warning colour. */
        danger?: boolean
        /** Disabled until the content item with this id is satisfied (checked / valid / chosen). */
        requires?: string
        /** Tooltip. */
        title?: string
    }

    export type WidgetMessageBoxOptions = {
        /** Shown after the widget's name: "<Widget> — <title>". */
        title: string
        message?: string
        /** Smaller text under the message. */
        detail?: string
        variant?: MbVariant
        /** Built-in items, in order (no custom component). */
        content?: MbItem[]
        /** Up to 4. None: a single OK. */
        buttons?: WidgetUiButton[]
        /** Pixels (320–720). */
        width?: number
        /**
         * GEM Shell 2026-11-16: the box holds work the user would hate to lose (a form, a list being built). While
         * dirty() returns true, your cancelling button (Escape presses it) asks first, GEM Shell's question for every
         * dialog holding work: Keep editing / Discard, plus Save when `save` names your button that saves (the
         * question presses it: its onClick runs; { failed } keeps the box). Closing GEM Shell lists it too. Read your
         * refs or <values> in dirty() (reactive), so GEM Shell knows when it changes. Not for a short prompt.
         */
        unsaved?: {
            /** <values>: the box's content items' values as they are now. */
            dirty: (values: Record<string, unknown>) => boolean
            /** The id (or label) of your button that saves. */
            save?: string
        }
    }

    export type WidgetMessageBoxResult = {
        /** The clicked button's id (or label); null: closed without a button (unmounted, close(), not on screen). */
        button: string | null
        values: Record<string, unknown>
    }

    /** A box that can change while it is open (openMessageBox). */
    export interface WidgetMessageBox {
        result: Promise<WidgetMessageBoxResult>
        update(patch: Partial<Pick<WidgetMessageBoxOptions, 'message' | 'detail' | 'variant' | 'content' | 'buttons'>>): void
        close(): void
    }

    /**
     * sdk.ui(): this instance's message boxes and snackbars.
     *
     * Rules: a box opens only while the instance is on screen (else it resolves at once with
     * button null: call job.attention(true) instead); one box at a time per instance (the next
     * waits); the instance unmounts: its box closes (button null). Clicks, Enter and Escape count
     * only from the user.
     *
     * @example
     * const ui = sdk.ui!()
     *
     * // Tell, ask, ask for a text.
     * await ui.alert('The playlist was opened without its last 3 songs.')
     * if (await ui.confirm('Remove all 42 songs?', { title: 'Clear the queue', okLabel: 'Clear', danger: true })) clear()
     * const name = await ui.prompt('Name of the playlist:', { value: 'Evening', validate: v => v.trim() ? null : 'A name is needed.' })
     *
     * // "Don't ask again" on the buttons' row.
     * const r = await ui.messageBox({
     *     title: 'Replace the queue?',
     *     message: 'Playing this folder replaces the 12 songs in the queue.',
     *     content: [{ type: 'checkbox', id: 'remember', label: "Don't ask again", region: 'footer' }],
     *     buttons: [{ label: 'Cancel', cancel: true }, { label: 'Replace', id: 'replace', default: true }],
     * })
     * if (r.button === 'replace' && r.values.remember) prefs.askReplace = false
     *
     * // A button disabled until a box is checked; a list; a right-aligned checkbox.
     * await ui.messageBox({
     *     title: 'Enable sharing',
     *     content: [
     *         { type: 'text', text: 'Shared folders are visible to the peers of this room.' },
     *         { type: 'list', label: 'Folders', items: ['D:\\Music', 'D:\\Podcasts'] },
     *         { type: 'checkbox', id: 'ok', label: 'I understand', align: 'end' },
     *     ],
     *     buttons: [{ label: 'Cancel', cancel: true }, { label: 'Enable', default: true, requires: 'ok' }],
     * })
     *
     * // One of several options.
     * const pick = await ui.messageBox({
     *     title: 'Duplicate songs',
     *     content: [{ type: 'choices', id: 'how', value: 'skip', options: [
     *         { id: 'skip', label: 'Skip them' },
     *         { id: 'add', label: 'Add them again', detail: 'They will play twice.' },
     *     ] }],
     *     buttons: [{ label: 'Cancel', cancel: true }, { label: 'Continue', id: 'go', default: true }],
     * })
     *
     * // A check before closing: a failed try disables the button, the box stays.
     * await ui.messageBox({
     *     title: 'Connect',
     *     content: [{ type: 'input', id: 'url', label: 'Server', placeholder: 'https://…' }],
     *     buttons: [{ label: 'Cancel', cancel: true }, {
     *         label: 'Connect', default: true, requires: 'url',
     *         onClick: async () => (await tryConnect()) ? undefined : { failed: 'The server did not answer.' },
     *     }],
     * })
     *
     * // A form the user would hate to lose: Cancel / Escape ask first once something is typed (GEM Shell 2026-11-16).
     * await ui.messageBox({
     *     title: 'New station',
     *     content: [{ type: 'input', id: 'name', label: 'Name' }, { type: 'input', id: 'url', label: 'Stream URL' }],
     *     buttons: [{ label: 'Cancel', cancel: true }, { label: 'Add', id: 'add', default: true, requires: 'url', onClick: add }],
     *     unsaved: { dirty: v => !!(v.name || v.url), save: 'add' },
     * })
     *
     * // Progress in a box that changes while open.
     * const box = ui.openMessageBox({
     *     title: 'Scanning',
     *     content: [{ type: 'progress', total: files.length, done: 0 }],
     *     buttons: [{ label: 'Stop', id: 'stop', cancel: true }],
     * })
     * box.update({ content: [{ type: 'progress', total: files.length, done: 5, note: files[4] }] })
     * box.close()
     *
     * // Snackbars (ids are this widget's own).
     * const s = await ui.snack({ id: 'undo', text: 'Song removed.', actions: [{ label: 'Undo', id: 'undo' }] })
     * if (s.type === 'action') restore()
     * ui.snackOnce('hint.dragToQueue', { text: 'Tip: drag songs onto the queue to add them.' })
     */
    // ── GEM Shell's menu: sdk.ui().openMenu (2026-11-21) ────────────────────────────────────────────────────────────
    /** A line between rows. */
    export type WidgetMenuSeparator = { type: 'separator'; id?: string }
    /** A section's title (never focused or chosen). */
    export type WidgetMenuHeader = { type: 'header'; id?: string; label: string }
    /** A row of ui.openMenu. Only id and label are needed. Text, and GEM Shell's own pictures (labels 120 characters, 300 rows a level, 6 levels). */
    export type WidgetMenuRow = {
        type?: 'item'
        id: string
        label: string
        /** A symbol before the label (an emoji, a glyph). */
        icon?: string
        /**
         * 2026-11-23: a picture before the label, in the icon's place: only a picture GEM Shell made for you, its local
         * address as an image call gave it ("/wasset/….jpg" or ".png": mediaImageCreate, pageData().image). Anything else
         * is left out: a menu never loads from the web. E.g. channels' avatars.
         */
        image?: string
        /** 2026-11-23: the picture in a circle (an avatar). */
        imageRound?: boolean
        /** A second, smaller line. */
        detail?: string
        /** Shown at the right ("F2"): a hint, not bound. */
        keys?: string
        tooltip?: string
        /** Greyed out; a string says why (its tooltip). */
        disabled?: boolean | string
        danger?: boolean
        /** The left column: a box or a radio. Toggling keeps the menu open (onToggle). */
        check?: 'box' | 'radio'
        checked?: boolean
        /** The check column's own tooltip (checkToggles 'column': it does something else than the row). */
        checkTooltip?: string
        /** A ✕ while hovered or focused (Delete with the keys): onRemove. A string: its tooltip. */
        removable?: boolean | string
        /** F2 or handle.rename(id): GEM Shell's rename box over the label (onRename). */
        renamable?: boolean
        /** It may be dragged (opts.drag decides where). */
        draggable?: boolean
        /** A submenu. */
        children?: WidgetMenuEntry[]
        /** A submenu read when it opens ("Loading…" meanwhile). */
        loadChildren?: () => Promise<WidgetMenuEntry[]>
        /** With a submenu: a split row (the row is chosen, its arrow opens the submenu). */
        action?: boolean
        /** Choosing it doesn't close the menu (a setting that cycles). */
        keepOpen?: boolean
        /** A stepper at its right ("− 3 +"): its buttons, ← / → and - / + call onStep(row, -1 | 1). */
        stepper?: { value: string; canDecrease?: boolean; canIncrease?: boolean }
        /** Your own value, handed back untouched. */
        data?: unknown
    }
    export type WidgetMenuEntry = WidgetMenuRow | WidgetMenuSeparator | WidgetMenuHeader
    /** How a row was chosen: Ctrl / Shift held, the middle button (a new tab), or the keyboard. */
    export type WidgetMenuPickHow = { ctrlKey: boolean; shiftKey: boolean; middle: boolean; keyboard: boolean }
    export type WidgetMenuDropWhere = 'before' | 'after' | 'inside'
    /** The frame (as WidgetPopoverStyle) and compact rows. Default: the right-click menu's look. */
    export type WidgetMenuStyle = WidgetPopoverStyle & { compact?: boolean }
    export type WidgetOpenMenuOptions = {
        /** The user's own click in this widget (a right-click opens at the pointer), or an element of it (below it; again: closes). */
        at: MouseEvent | HTMLElement
        /** The rows; a function is read again whenever the reactive data it reads changes (a live menu). */
        items: WidgetMenuEntry[] | (() => WidgetMenuEntry[])
        /** Its name for screen readers (default: your widget's). */
        label?: string
        /** Under an element (default) or to its right. */
        placement?: 'below' | 'right'
        style?: WidgetMenuStyle
        /** The first row focused at once (a menu opened with the keyboard). */
        focusFirst?: boolean
        /** 'row' (default): a click on a check row toggles it; 'column': only its check column does, the row is chosen. */
        checkToggles?: 'row' | 'column'
        /** Choosing a row doesn't close the menu. */
        keepOpen?: boolean
        onPick?: (row: WidgetMenuRow, how: WidgetMenuPickHow) => void
        /** A stepper row's − (-1) or + (1); the menu stays open (a live items getter shows the new value). */
        onStep?: (row: WidgetMenuRow, delta: -1 | 1) => void
        onToggle?: (row: WidgetMenuRow, checked: boolean) => void
        onRemove?: (row: WidgetMenuRow) => void
        onRename?: (row: WidgetMenuRow, name: string) => void | Promise<void>
        /** The rename box's check: an error message, or null (default: a name is needed). */
        validateName?: (row: WidgetMenuRow, value: string) => string | null
        /** A right-click on a row (the menu stays open): your ui.contextMenu(event, …) for it, say. */
        onRowMenu?: (row: WidgetMenuRow, event: MouseEvent) => void
        /**
         * Dragging draggable rows: within a level, and into others (hovering a submenu row's middle opens it). target
         * null: the top level's end. A drop on the row itself or inside it is never offered. Out of the menu: onDragOut.
         */
        drag?: {
            canDrag?: (row: WidgetMenuRow) => boolean
            canDrop?: (row: WidgetMenuRow, target: WidgetMenuRow | null, where: WidgetMenuDropWhere) => boolean
            onMove: (row: WidgetMenuRow, target: WidgetMenuRow | null, where: WidgetMenuDropWhere) => void | Promise<void>
            onDragOut?: (row: WidgetMenuRow, event: PointerEvent) => void
            /** Every move of a row dragged from the menu; overMenu false: outside it (show where it goes on your own list). */
            onDragMove?: (row: WidgetMenuRow, event: PointerEvent, overMenu: boolean) => void
        }
        onClose?: () => void
    }
    export type WidgetMenuHandle = {
        close(): void
        /** Read the items again now (a static list changed in place, or data that isn't reactive). */
        update(): void
        /** Rename row <id> in place (on an open level): false when it isn't shown. */
        rename(id: string): boolean
        /**
         * A drag of your own (from your list) over the open menu, at (x, y): the menu shows where it would go (a submenu
         * row's middle opens it after a moment). null: (x, y) isn't over the menu (your list decides); else the row
         * (null: the top level's end) and where, ok false when it can't go there (on <draggedId> itself or inside it,
         * drag.canDrop refused). Call it on every move; dragLeave() at the end.
         */
        dragOver(x: number, y: number, draggedId?: string): { ok: boolean; target: WidgetMenuRow | null; where: WidgetMenuDropWhere } | null
        dragLeave(): void
        /** The row the user is on (under the pointer, or the keyboard's), or null: your own key command over the menu acts on it. */
        focused(): WidgetMenuRow | null
        readonly open: boolean
    }

    /** One choice of ui.menu(). */
    export type WidgetMenuItem = { id: string; label: string; disabled?: boolean; title?: string }

    export interface WidgetUi {
        /**
         * Opens this widget's right-click menu at the event: call it from a 'contextmenu'
         * listener (only the user's own right-click, only while on screen; the menu closes
         * if the widget leaves the screen). The host names the widget: its own items
         * (manifest menus.items, back to its exposed onMenuItem), other widgets' actions for
         * that context (they get opts.selection as paths) and the user's own commands.
         *
         *   // entry.ts
         *   menuContexts: [{ id: 'player.track', label: 'Track in queue', icon: '🎵', subject: 'files' }],
         *   menus: { items: [
         *       { id: 'play',   label: 'Play',              icon: '▶', contexts: ['player.track'] },
         *       { id: 'remove', label: 'Remove from queue', icon: '✕', contexts: ['player.track'] },
         *   ] },
         *
         *   // Widget.vue
         *   <div class="row" @contextmenu="e => ui.contextMenu(e, { context: 'player.track', ref: t.id, selection: [t.path] })">
         *   function onMenuItem(m: WidgetMenuItemMessage) { if (m.itemId === 'remove') removeById(m.ref) }
         *   defineExpose({ onMenuItem })
         *
         * A context with `subject: 'files'` also gets GEM Shell's own file items after the widget's
         * (2026-10-26): Open, Open with ▸, Show in folder, Copy path, Copy folder path. The shell picks
         * them and their labels; they act FOR this widget on opts.selection, which the shell filters
         * first: local file paths only, and no executables (.exe, .bat, .lnk, …) unless the widget
         * declares the Exec capability. Files left out are dropped from the whole menu, silently.
         */
        contextMenu(event: MouseEvent, opts?: WidgetContextMenuOptions): Promise<void>
        /**
         * GEM Shell's Open with list for a file (2026-10-26; undefined on older shells): the programs
         * that open it, ranked (the default marked), then "Other program…" (the shell's picker). At the
         * click (at: the MouseEvent) or under a button (at: an element of this widget); same rules as
         * menu(): only right after the user's own click in the widget, only while on screen. The program
         * picked opens the file for this widget (checked as it: an executable needs the Exec capability
         * and the user's permission). 'refused': no gesture, off screen, not a local file, or an
         * executable without Exec.
         *
         *   <button @click="e => ui.openWith?.(movie.path, e.currentTarget as HTMLElement)">Open with…</button>
         */
        openWith?(path: string, at: MouseEvent | HTMLElement): Promise<'opened' | 'cancelled' | 'refused'>
        /**
         * A small menu of choices (flat: no submenus), drawn by the shell and kept on screen: at the
         * click (at: the MouseEvent, a 'contextmenu' one included) or under a button (at: an element of
         * this widget). Resolves with the id chosen, or null (cancelled, or refused: only right after
         * the user's own click or key press in the widget, only while it is on screen; it closes if
         * the widget leaves the screen). Labels are plain text (80 characters), at most 30 items.
         * The choice counts as the widget's own gesture: sdk.navigate / reveal / openPath may follow.
         *
         *   const id = await ui.menu(ev.currentTarget as HTMLElement, [
         *       { id: 'rename', label: 'Rename…' },
         *       { id: 'delete', label: 'Delete', title: 'Moves it to the Recycle Bin' },
         *   ])
         *   if (id === 'rename') startRename()
         */
        menu(at: MouseEvent | HTMLElement, items: WidgetMenuItem[], opts?: { preferred?: string; label?: string }): Promise<string | null>
        /**
         * NEW (2026-10-29): one of the widget's submenus declared with its entries (menus.items children) as a
         * flat menu at the click or under a button, as the user arranged it in Settings › Context Menu (order,
         * hidden entries, "Disable when…"); sub-lists become headed groups. The chosen entry's id, or null.
         *   const id = await ui.declaredMenu(chip, 'filter', { slots, state, states })
         */
        declaredMenu?(at: MouseEvent | HTMLElement, submenuId: string, opts?: WidgetDeclaredMenuOptions): Promise<string | null>
        /**
         * NEW (GEM Shell 2026-11-21; undefined on older shells): GEM Shell's menu, live. Submenus (children, or
         * loadChildren), a check column (onToggle: stays open), a ✕ (onRemove), inline rename (F2, handle.rename),
         * dragging rows within a level and into other levels (drag), the whole keyboard (↑ ↓ → ← Enter Space Escape,
         * Delete, F2, Alt+↑ / ↓, typing to jump), long levels paged. Same rules as menu(): the user's own click in the
         * widget, while on screen; it closes when the widget leaves the screen. Your callbacks run with the user's
         * gesture (a dialog may follow). null: refused, or its element again (it was open: now closed).
         *
         *   ui.openMenu?.({
         *       at: chip,
         *       items: () => types.map(t => ({ id: t, label: t, check: 'box', checked: shown.has(t) })),
         *       onToggle: (row, on) => on ? shown.add(row.id) : shown.delete(row.id),
         *   })
         */
        openMenu?(opts: WidgetOpenMenuOptions): WidgetMenuHandle | null
        /**
         * The widget's own component in the host's overlay, next to opts.anchor (an element of this
         * widget): never clipped by the widget's place, kept on screen. Same rules as menu() (the
         * user's own click or key press, on screen); null when refused. One chain per instance (a new
         * top-level one closes the last); clicking the anchor again closes it, so do a click elsewhere, Esc, and the
         * anchor leaving the page.
         * LEVELS (GEM Shell 2026-10-31): an anchor inside one of your open popovers (a row of a menu you
         * opened) opens a child level next to it: the parent stays, a new child of the same parent replaces
         * the previous one, closing a level closes those under it, a click in any level counts as inside the
         * chain, Esc closes the deepest; 8 levels at most. `parent` overrides it. Drag and drop between your
         * levels works (they are all your elements). `style` restyles the frame (not for 'center', which
         * keeps GEM Shell's frame and title). The component gets props.close() besides opts.props, and
         * inject('widgetSdk') gives it this instance's SDK; a click in it counts as the widget's own
         * gesture. This is the way out of a clipping place: a widget's own <Teleport> lands in its overlay layer, clipped
         * to its box plus 24 px from GEM Shell E5c (README "Drawing outside your box").
         *
         *   ui.openPopover({ anchor: ev.currentTarget as HTMLElement, component: ColorPicker, props: { value } })
         */
        openPopover(opts: {
            anchor: HTMLElement
            component: Component
            props?: Record<string, unknown>
            /** 'center' (2026-10-27): in the middle of the window over a dimmed page, like a message box; the title bar reads "<widget name> — title". */
            placement?: 'below' | 'above' | 'right' | 'left' | 'center'
            maxWidth?: number
            maxHeight?: number
            onClose?: () => void
            /** placement 'center': the title after the widget's name (the host writes the name). */
            title?: string
            /**
             * GEM Shell 2026-10-31: its level. Absent: automatic (an anchor inside one of your open popovers
             * opens a child of it, else a top-level one). One of your popover handles: a child of that one.
             * null: top level (your other popovers close).
             */
            parent?: WidgetPopoverHandle | null
            /** GEM Shell 2026-10-31: the frame's look. Ignored for 'center'. */
            style?: WidgetPopoverStyle
            /**
             * GEM Shell 2026-12-07: slots of your own skin (your <style skin>'s @slot names) the frame wears, so a picture
             * or a panel opened large keeps your look on any skin: frame (the 'center' dialog, or the popover beside its
             * anchor; it wins over style), title ('center': the title bar, your widget's name in its colour). A 'center'
             * dialog wears your skin's colours (--my-*) and rules whole either way; GEM Shell's ✕ stays GEM Shell's.
             *   ui.openPopover({ anchor, component, placement: 'center', skin: { frame: 'viewer', title: 'viewer-title' } })
             */
            skin?: { frame?: string; title?: string }
            /**
             * GEM Shell 2026-10-31: a hover submenu (child levels only). Opening it needs no fresh click while the
             * pointer is over your open popover; it closes by itself once the pointer has been off it, its children
             * and its parent for a moment. Opening it again on the same row leaves it open (no toggle).
             */
            hover?: boolean
            /**
             * GEM Shell 2026-11-06: a console lives in it (README "A console", the toolbar). A click in it counts as a
             * click in your box however long it stays open (a plain popover's counts only for a minute after a click in
             * your box), and Escape while the focus is in it is yours (it closes on Escape elsewhere, a click outside,
             * the anchor again, close()). Only with the Terminal capability, top-level and beside its anchor (not
             * 'center', not a child level); otherwise ignored, with a console warning.
             */
            console?: boolean
            /**
             * GEM Shell 2026-11-21: 'center' only: a press on the dimmed page doesn't close it; its ✕, your Cancel,
             * Escape and close() do (a form the user would lose).
             */
            modal?: boolean
        }): WidgetPopoverHandle | null
        /**
         * GEM Shell 2026-11-05: your component in a WINDOW GEM Shell frames: its header ("<your widget's name> —
         * title", which you can't change) is the drag handle and has Fold (into the operations tray: a card with Show
         * and Close) and Close. It stays until closed, your instance removed, or Escape in it; several at once (8 per
         * instance); kept on screen, under GEM Shell's dialogs. Opening one: the same rule as openPopover (right
         * after the user's own click or key in your widget, while on screen). The component gets props.close() and
         * inject('widgetSdk'); a click in it counts as your widget's own gesture. null: refused. Older GEM Shell:
         * absent (check `ui.openWindow`).
         *
         *   ui.openWindow?.({ component: Details, props: { path }, title: name, width: 420, height: 520 })
         */
        openWindow?(opts: WidgetWindowOptions): WidgetWindowHandle | null
        /**
         * GEM Shell 2026-11-05: FILE EXPLORERS ONLY (entry.ts role: 'explorer'). GEM Shell's Properties entries (your
         * file menu, other widgets' file menus) hand the items to your instance, with the user's click as your own
         * gesture: show them (openWindow), reading them as yourself. The latest call wins; returns the unsubscribe
         * (call it on unmount). Not an explorer: a warning, nothing happens. Older GEM Shell: absent.
         */
        onPropertiesRequest?(fn: (req: WidgetPropertiesRequest) => void): () => void
        /**
         * GEM Shell 2026-11-05: shows the Properties of <paths> (1..1000) through GEM Shell, as its menu entries do:
         * a file explorer draws them (yours, when your widget is one; else the default explorer open). Right after
         * the user's own click or key in your widget, while on screen. opts.count: how many in all (paths a sample);
         * opts.folder: <paths> is the folder shown. false: refused, or no explorer open (GEM Shell says so). Older
         * GEM Shell: absent.
         */
        showProperties?(paths: string[], opts?: { count?: number; folder?: boolean }): Promise<boolean>
        /**
         * GEM Shell 2026-10-31: a drag ghost GEM Shell draws at the pointer, for a drag that leaves your box
         * (your own elements can't be drawn outside it: README "Drawing outside your box"). Only while the user
         * holds the button they pressed in your widget (null otherwise): call it from your drag's start. It
         * follows the pointer by itself and closes by itself on release; close() it earlier when your drag
         * ends otherwise. Text only (label, subLabel: 80 characters; icon: 4). Hidden while GEM Shell is
         * asking the user something. Older GEM Shell: absent (check `ui.dragGhost`).
         *
         *   const ghost = ui.dragGhost?.({ label: fav.label, icon: '★', offset: { x: 12, y: 8 } })
         *   // ...on drop or cancel: ghost?.close()
         */
        dragGhost?(opts: {
            label: string
            subLabel?: string
            /** A short text icon: 4 characters at most. */
            icon?: string
            /** From the pointer to the ghost's top-left corner, px, each -120..120. Default 12, 12. */
            offset?: { x?: number; y?: number }
            /** Its look (sanitised): colours, border colour, radius 0..16. */
            style?: { background?: string; color?: string; borderColor?: string; radius?: number }
        }): {
            update(patch: { label?: string; subLabel?: string; icon?: string }): void
            close(): void
        } | null
        /**
         * GEM Shell 2026-12-11: GEM Shell's press and hold, so a hold feels the same in your widget as in GEM Shell
         * (the dock, the ◀ / ▶ history lists): the primary button down `holdMs` (300 ms) without moving more than 6 px.
         * Bind `on` to the element, skip the click that ends a hold. onHold gets the pointerdown that started it.
         * Older GEM Shell: absent (check `ui.hold`).
         *
         *   const hold = ui.hold?.((e, el) => startMoving(e))
         *   // <div v-on="hold?.on ?? {}" @click="!hold?.consumed() && open()">
         */
        hold?(onHold: (e: PointerEvent, el: HTMLElement) => void, opts?: { ms?: number; slop?: number }): {
            on: { pointerdown(e: PointerEvent): void; pointerup(): void; pointercancel(): void }
            /** true once for the click that ends a hold. */
            consumed(): boolean
            cancel(): void
        }
        /** GEM Shell 2026-12-11: the hold's delay, ms. */
        readonly holdMs?: number
        alert(message: string, opts?: { title?: string; detail?: string; variant?: MbVariant; okLabel?: string }): Promise<void>
        /** true: OK. */
        confirm(message: string, opts?: { title?: string; detail?: string; okLabel?: string; cancelLabel?: string; danger?: boolean }): Promise<boolean>
        /** The text, or null when cancelled. OK waits until validate() returns null. */
        prompt(message: string, opts?: {
            title?: string; detail?: string; label?: string; value?: string; placeholder?: string
            validate?: (value: string) => string | null; okLabel?: string; cancelLabel?: string
        }): Promise<string | null>
        messageBox(opts: WidgetMessageBoxOptions): Promise<WidgetMessageBoxResult>
        openMessageBox(opts: WidgetMessageBoxOptions): WidgetMessageBox
        snack(opts: SnackOptions): Promise<SnackResult>
        /** Shown until the user picks "never" (remembered for this widget type under <key>). */
        snackOnce(key: string, opts: SnackOptions): Promise<SnackResult>
        /** Dismisses this widget's snackbar <id>, or all of this widget's snackbars. */
        dismissSnack(id?: string): void
        /**
         * A short text after the widget's name in the header its place gives it (the
         * sidebar's): ui.setHeaderStatus('Song name') → "Local Player · Song name". It
         * scrolls when it doesn't fit; mostly seen while the widget is collapsed (the
         * header is all that shows). null clears it. At most 200 characters, one line.
         */
        setHeaderStatus(text: string | null): void
        /**
         * NEW (GEM Shell 2026-12-07; README "Moments you raise"): something just happened to <at>, your own element(s), or
         * { keys }: the elements whose data-gem-key is one of them. GEM Shell holds your state <name> on them a moment
         * (1.6 s at least, and while the animations it started run); your skin shows it, or not. <name> must be a state a
         * @slot of your <style skin> declares. Returns how many elements it was raised on (0: none of yours, or the
         * state isn't declared). Call it after the elements are drawn (await nextTick()). Nothing to undo.
         *
         *   ui.moment('solved', gridEl.value)                 // a puzzle just solved
         *   ui.moment('inked', { keys: freshStoryKeys })      // the stories a refresh just brought
         */
        moment(name: string, at: Element | Iterable<Element> | { keys: Iterable<string> }): number
        /**
         * The host's file dialog, titled "<Widget> — <title>" (default "Open"): the files
         * chosen, null when cancelled. Only while the widget is on screen; closes when it
         * leaves. filters: [{ label: 'Audio', extensions: ['mp3', 'flac'] }].
         * access 'write': the widget may also write the files chosen (edit them in place),
         * those files only, while GEM Shell runs: what the user picks is the grant, no other
         * prompt (a folder needing administrator rights: the consent dialog asks once).
         */
        openFiles(opts?: { title?: string; startIn?: string; filters?: WidgetFileFilter[]; multiple?: boolean; access?: 'read' | 'write'; acceptLabel?: string; signal?: AbortSignal }): Promise<string[] | null>
        /**
         * The host's save dialog: the full path chosen, null when cancelled. An existing file
         * was confirmed by the user ("Replace it?") and the widget may write THAT FILE (only),
         * while GEM Shell runs, with no other prompt: fsWriteText(path, text, { overwrite: true }).
         * require (GEM Shell 2026-11-13): rules GEM Shell checks before Save is possible; the widget sees nothing
         * until the user saves. notExisting: no file of that name there (Save greyed with the reason).
         */
        saveFile(opts?: { title?: string; startIn?: string; filters?: WidgetFileFilter[]; suggestedName?: string; require?: { notExisting?: boolean }; signal?: AbortSignal }): Promise<string | null>
        /**
         * The host's folder dialog: the folder chosen, null when cancelled. The folder highlighted,
         * or with none highlighted the folder shown (button "Select this folder"). acceptLabel:
         * the button's text instead ("Add to library"). access 'write': the widget may write in
         * it (and its subfolders: an export destination), while GEM Shell runs.
         * require (GEM Shell 2026-11-13): rules GEM Shell checks before the folder can be chosen; the widget sees
         * nothing until the user chooses. empty: the folder has nothing in it (the button greyed with the reason;
         * the dialog's New folder makes one): pickFolder({ require: { empty: true } }) for a new project.
         */
        pickFolder(opts?: { title?: string; startIn?: string; access?: 'read' | 'write'; acceptLabel?: string; require?: { empty?: boolean }; signal?: AbortSignal }): Promise<string | null>
        /**
         * Immersive playback: dismisses the host's hover tooltips and shows none until the
         * returned release() is called, or this instance leaves the screen. Fullscreen (a
         * <video>'s own) does the same without a call.
         */
        quietMode(): () => void
        /**
         * THE FILES WIDGET ONLY (other widgets get false: they take part through "Open with").
         * The shell's Create link dialog, prefilled with what the widget suggests: the user checks it and
         * creates the link, or not. Widgets never write links themselves. Saved on the Desktop by default
         * (the user can choose another place). Resolves true when something was created; false when
         * cancelled, or at once when the widget is not on screen. Where it was saved is not told.
         *   await ui.createLink({ targets: [song.path], name: song.title })
         *   await ui.createLink({ url: 'https://www.themoviedb.org/movie/603', name: 'The Matrix on TMDB' })
         */
        createLink(prefill?: WidgetCreateLinkPrefill): Promise<boolean>
        /**
         * THE FILES WIDGET ONLY. After a 'dnd:drop' with link: true (Alt held): shortcuts in <folder> to the
         * items just dropped on this instance (the host's copy of the drop; once, within seconds).
         * Resolves with the number made.
         * NEW (GEM Shell 2026-12-12): after a 'gex/url' drop (link or not): a .url shortcut to it in <folder>, named
         * after its page's title (else its site).
         */
        createLinksFromDrop(folder: string): Promise<number>
        /**
         * NEW (GEM Shell 2026-12-12). THE FILES WIDGET ONLY. After a 'gex/url' drop whose data.file is set (a picture
         * dragged from a web page; not an Alt-drop): the picture saved in <folder> under its own name (a taken name
         * gets the naming pattern), from the host's copy of its bytes (once, within seconds). Resolves with the saved
         * file's name; null when it wasn't (a snackbar says why).
         */
        saveDroppedFile?(folder: string): Promise<string | null>
        /**
         * NEW (GEM Shell 2026-11-07): your unsaved work, as a placed widget (a hub, the sidebar, the toolbar). Closing
         * GEM Shell then asks: Save and close (your save()), Close without saving (discard()), Cancel; and Keep for
         * later when keepable() says you bring the changes back yourself (your lifecycle data). No save bar, no
         * question when the user only leaves the page. One per instance (a new call replaces it); null when nothing
         * is pending. A widget window uses props.setDraft (its footer) instead.
         *   ui.setDraft({ dirty: () => changed.value, save: () => saveAll(), discard: () => revert() })
         */
        setDraft?(draft: WidgetPlacedDraft | null): boolean
        /**
         * NEW (GEM Shell 2026-11-21): the choices of one of your actions (entry.ts `actions`), known only at run time
         * (GEM Console: one per shell on this computer). Other widgets' menus then show one row per choice in your
         * submenu, in place of the action's own label ("GEM Console ▸ Open in Git Bash", "Open in PowerShell 7"), and
         * onWidgetAction gets `payload.choiceId` (the choice's id). GEM Shell keeps them for your widget type, so they
         * show while no copy of it is on screen, after a restart too. null / []: back to the action's own label.
         * At most 16; id: letters, digits, . _ : - (40 at most); label: 60 characters; icon: 8. false: not one of
         * your actions (nothing changes).
         *   ui.setActionChoices?.('open-here', shells.map(s => ({ id: s.id, label: `Open in ${s.label}` })))
         */
        setActionChoices?(actionId: string, choices: WidgetActionChoice[] | null): boolean
        /**
         * NEW (GEM Shell 2026-11-07): the user's naming pattern for a taken name (Settings ▸ New items: "a (2).txt",
         * "a (Copy 2).txt", a timestamp…), as GEM Shell applies it. No capability.
         */
        namingPattern?(): Promise<NamingToken[]>
        /**
         * NEW (GEM Shell 2026-11-07): a hub's grid as the user has it: columns (12), rows in the visible height
         * (Settings ▸ Layout), the gap between cells in px. No capability.
         */
        hubGrid?(): { columns: number; rows: number; gap: number }
    }

    /** NEW (GEM Shell 2026-11-07): a naming pattern's parts (timestamp: a .NET date format, e.g. "yyyy-MM-dd HH'h'mm"). */
    export type NamingToken =
        | { type: 'basename' }
        | { type: 'literal'; value: string }
        | { type: 'increment'; start?: number }
        | { type: 'timestamp'; format: string }

    /** NEW (GEM Shell 2026-11-21): one row of an action on other widgets' menus (sdk.ui().setActionChoices). */
    export type WidgetActionChoice = { id: string; label: string; icon?: string }

    /** NEW (GEM Shell 2026-11-07): what sdk.ui().setDraft takes. */
    export type WidgetPlacedDraft = {
        /** Something not saved (read refs: GEM Shell follows it). */
        dirty: () => boolean
        /** Saves; throw to keep the changes (your message is shown). */
        save: () => Promise<void> | void
        /** Drops the changes. */
        discard: () => void
        /** You bring these changes back after a restart (your lifecycle data): closing offers "Keep for later". */
        keepable?: () => boolean
        /** After your widget's name in the question (60 characters). */
        label?: string | (() => string)
    }

    /** What sdk.ui().createLink suggests: targets (full paths, one link each, at most 20) or a web address. */
    export type WidgetCreateLinkPrefill = {
        targets?: string[]
        /** http / https only. */
        url?: string
        name?: string
        /** A program's arguments (shown in the dialog's command preview before anything is created). */
        arguments?: string
        /** The shortcut's comment. */
        description?: string
    }

    /** A "Type" choice of a file dialog: extensions without the dot ('mp3'). */
    export type WidgetFileFilter = { label: string; extensions: string[] }

    /** A listing's selection as a menu takes it (count, the first items, the operation payload). */
    export type MenuSelection = {
        count: number
        sample: Array<{ path: string; name: string; kind?: 'dir' | 'file' | 'link' }>
        payload: () => Promise<SelectionPayload>
    }

    export type WidgetContextMenuOptions = {
        /**
         * One of the widget's declared menuContexts ids ('player.track'), or a file context
         * ('file' | 'folder' | 'multi' | 'background'). Omitted: resolved from the selection.
         * NEW (GEM Shell, 2026-12-10): or a list of the widget's contexts declared `combines: true`, when one
         * right-click is about several things (a pin on a route): their lists show together, in the declared
         * order, separated (2 to 4; an item in two lists shows once). See README "Menus that hit several things".
         */
        context?: string | string[]
        /** What the click is about in the widget's own terms (a track id): given back to onMenuItem. */
        ref?: string
        /** The files the click is about: other widgets' actions and the user's commands work on them. */
        selection?: MenuSelection | string[]
        /** The folder the widget shows (file widgets). */
        path?: string
        /** The visible entries, to tell a folder from a file (file widgets). */
        entries?: Array<{ FullPath: string; Kind?: string }>
        /** Default: the place the host gave the widget (the Layout submenu). */
        area?: 'grid' | 'sidebar' | 'toolbar' | 'embedded'
        /** The widget's config (the Layout submenu shows the current layout). */
        widgetConfig?: any
        /** Called once when the menu closes (after the chosen item ran), or right away when nothing shows. */
        onClose?: () => void
        /**
         * NEW (2026-10-27): the entries of the widget's declared submenus (menus.items with type
         * 'submenu'), by the submenu's id, for this menu only (its live state: ticks, the user's own
         * entries). A choice reaches onMenuItem({ itemId: <entry id> }). One nested level at most, 40
         * entries a list, labels 80 characters, ids letters / digits / . _ - only.
         *   ui.contextMenu(e, { submenus: { filter: [
         *     { id: 'show', label: 'Show', children: [{ id: 'show.all', label: 'Everything', checked: true }, ...] },
         *     { separator: true },
         *     { id: 'clear', label: 'Clear filter' },
         *   ] } })
         */
        submenus?: Record<string, WidgetMenuNode[]>
        /**
         * NEW (2026-10-29): for submenus declared with their entries (menus.items children), what fills their
         * slots for this menu, by slot id. Flat lists; entry ids start with the slot's prefix ('type.list' ->
         * 'type.') and aren't declared entries'. A choice reaches onMenuItem({ itemId }).
         *   ui.contextMenu(e, { slots: { 'type.list': [{ id: 'type.pictures', label: 'Pictures', checked: false }] } })
         */
        slots?: Record<string, WidgetMenuNode[]>
        /**
         * NEW (2026-10-29): the live state of declared entries for this menu, by entry id: a tick, greyed, a
         * label showing the current value (Settings › Context Menu keeps the declared one), a tooltip.
         *   ui.contextMenu(e, { state: { 'show.all': { checked: true }, sort: { label: 'Sort: Name ↑' } } })
         */
        state?: Record<string, WidgetMenuEntryState>
        /**
         * NEW (2026-10-28): which of the widget's menu situations (entry.ts menuStates) are true now.
         * Items the user set to "Disable when…" one of them in sys:context-menus (or whose default,
         * menus.items disableWhen / hideWhen, names one) are greyed with the reason, or left out.
         * Undeclared ids are ignored; the widget's layout (widgetConfig.view.layout) counts by itself
         * as 'layout:<id>'. The widget can't grey anything by itself: only these rules decide.
         *   // entry.ts
         *   menuStates: [{ id: 'narrow', label: 'Narrow view' }],
         *   menus: { items: [{ id: 'minimize-all', label: 'Minimize all', contexts: ['tree.folder'], disableWhen: ['narrow'] }] },
         *   // Widget.vue
         *   ui.contextMenu(e, { context: 'tree.folder', states: narrow ? ['narrow'] : [] })
         */
        states?: string[]
    }

    /**
     * sdk.mediaInfo(): what the OS knows of a media file (Windows: the shell's properties; Linux: none yet); absent /
     * null: not known. GEM Shell 2026-11-05: the stream and photo details too.
     */
    export type MediaInfoItem = {
        path: string
        durationMs?: number | null
        title?: string | null
        artist?: string | null
        album?: string | null
        year?: number | null
        /** A video's frame, else (2026-11-05) an image's size. */
        width?: number | null
        height?: number | null
        /** Bits per second. */
        videoBitrate?: number | null
        /** Frames per second. */
        frameRate?: number | null
        /** The video's four-character code ('H264', 'HEVC'...). */
        videoFourCc?: string | null
        audioBitrate?: number | null
        audioChannels?: number | null
        sampleRateHz?: number | null
        bitDepth?: number | null
        cameraMake?: string | null
        cameraModel?: string | null
        /** Unix ms (UTC). */
        dateTaken?: number | null
        exposureSeconds?: number | null
        fNumber?: number | null
        iso?: number | null
        focalLengthMm?: number | null
    }

    /** GEM Shell 2026-11-05: one item of sdk.fsProperties(). Dates: Unix ms (UTC); null: not known. */
    export type FsPropertiesItem = {
        path: string
        /** false: not there. */
        exists?: boolean | null
        isDir?: boolean
        isLink?: boolean
        linkTarget?: string | null
        /** A file's size; null: a folder or not known. */
        size?: number | null
        sizeOnDisk?: number | null
        /** A folder's size and contents come with GEM Shell's indexer (later): always null for now. */
        folderSize?: number | null
        created?: number | null
        modified?: number | null
        accessed?: number | null
        attributes?: {
            readOnly: boolean; hidden: boolean; system: boolean; archive: boolean; compressed: boolean; encrypted: boolean
            sparse: boolean; offline: boolean; temporary: boolean; notIndexed: boolean; reparse: boolean
        } | null
        /** One path asked: its owner and access list (Windows), or its mode ("rwxr-xr-x", elsewhere). */
        owner?: string | null
        access?: { who: string; allow: boolean; rights: string; inherited: boolean }[] | null
        mode?: string | null
        /** A protected item: only its size and dates (from the administrator helper). */
        limited?: boolean
        /** This item could not be read. */
        error?: string
        message?: string
    }

    /** GEM Shell 2026-11-13: one drive, sdk.fsVolumeInfo(). null: not known (a drive that isn't ready knows little). */
    export type FsVolumeInfo = {
        /** "C:\", "\\server\share\", "/media/usb". */
        root: string
        /** "C:", the share, the mount point's name. */
        name: string
        type: 'fixed' | 'removable' | 'floppy' | 'optical' | 'network' | 'ram' | 'unknown'
        /** false: no disc, locked, disconnected. */
        ready: boolean
        label: string | null
        fileSystem: string | null
        /** Bytes. */
        total: number | null
        free: number | null
        used: number | null
        clusterSize: number | null
        /** The volume's serial number, "1A2B-3C4D". */
        serial: string | null
        /** The longest name a file or folder may have on it. */
        maxNameLength: number | null
        /** What its file system supports. */
        features: {
            permissions: boolean; compression: boolean; compressedVolume: boolean; encryption: boolean; quotas: boolean
            hardLinks: boolean; sparse: boolean; streams: boolean; readOnly: boolean
        } | null
        /** Its partition (null: none, like a disc or a share). */
        partition: {
            style: 'GPT' | 'MBR' | 'RAW'
            /** A GUID (GPT) or "0x07" (MBR). */
            type: string
            /** "Basic data", "EFI System"…; null: not a known type. */
            typeName: string | null
            number: number
            /** Bytes from the start of the disk; its size. */
            offset: number
            length: number
            /** Why the OS keeps it for itself (boot, recovery…); null: a data partition. */
            systemReason: string | null
        } | null
        kind: 'ssd' | 'hdd' | 'network' | 'unknown'
        /** The storage device, as it describes itself. */
        device: {
            vendor: string | null; product: string | null; revision: string | null
            /** usb, sata, nvme, sd, mmc, scsi, sas, ata, atapi, raid, iscsi, virtual, spaces, 1394, fibre, ufs, unknown */
            bus: string
            removableMedia: boolean | null
        } | null
        /** A mapped network drive's share ("\\server\share"). */
        remotePath: string | null
        bitLocker: 'on' | 'off' | 'locked' | 'unknown'
        /** The raw value bitLocker came from (the shell's System.Volume.BitLockerProtection). */
        bitLockerCode: number | null
        /** sdk.fsSetVolumeLabel can rename it. */
        canLabel: boolean
        /** How long its name may be, whether it is stored in capitals, the characters refused. */
        labelRules: { maxLength: number; upperCase: boolean; forbidden: string } | null
        /** The OS's own tools for it (sdk.volumeTool). */
        tools: ('cleanup' | 'optimize')[]
        /**
         * GEM Shell 2026-11-13 (D4): what the OS's optimizer last measured and did (Windows: Optimize Drives, which
         * runs weekly on its own); null: it never ran on this drive, or not on this OS yet. Dates: Unix ms. Older GEM
         * Shell: absent.
         */
        optimization?: {
            lastRun: number | null
            /** The last full defragmentation (a hard disk) or full optimization. */
            lastFullRun: number | null
            /** Meaningful for a hard disk or a storage pool (an SSD is trimmed, not defragmented). */
            percentFragmented: number | null
            fragmentedFiles: number | null
            movableFiles: number | null
            /** 1.00: not fragmented. */
            avgFragmentsPerFile: number | null
        } | null
    }

    /** GEM Shell 2026-11-05: sdk.fsHash(). */
    export type FsHashRun = {
        readonly result: Promise<{ sha256?: string; md5?: string; stopped: boolean }>
        cancel(): void
    }

    /** GEM Shell 2026-11-05 (H4c): the five levels, the same words on every OS; 'special': none of them (kept as is). */
    export type PermissionLevel = 'none' | 'read' | 'readRun' | 'readWrite' | 'full' | 'special'

    /** A user, a group or a special one (Everyone, SYSTEM, "everyone else"); id: the OS's (a SID; Unix: "owner" / "group" / "others"). */
    export type FsPrincipal = {
        id: string
        name: string
        kind: 'user' | 'group' | 'special'
        source: 'local' | 'domain' | 'builtin' | 'resolved' | 'posix'
    }

    export type FsPermissionEntry = {
        who: FsPrincipal
        level: PermissionLevel
        deny: boolean
        inherited: boolean
        /** Folders: 'this' | 'all' | 'thisAndSubfolders' | 'thisAndFiles' | 'subfoldersAndFiles' | 'subfolders' | 'files' | 'custom'. */
        appliesTo: string
        /** The OS's raw values (Windows): send them back as they are for a Special row (or 'custom') left alone. */
        rights: number
        inheritanceFlags: number
        propagationFlags: number
    }

    /** GEM Shell 2026-11-05 (H4c): sdk.fsPermissions(). */
    export type FsPermissions = {
        owner: FsPrincipal | null
        /** Unix's owning group (null on Windows). */
        group: FsPrincipal | null
        entries: FsPermissionEntry[]
        /** Windows: inheritance from the folder is on. */
        inherits: boolean
        /** What the user running GEM Shell may do with it (null: not known). */
        yourAccess: PermissionLevel | null
        /** Unix: "0755". */
        unixMode: string | null
        features: { supported: boolean; addPrincipals: boolean; deny: boolean; inheritance: boolean; changeOwner: boolean; search: boolean; unixBits: boolean }
        /**
         * H4c-4: the ids the user may make the owner WITHOUT administrator rights (Windows: the user and the groups
         * that may own things); null / absent: anyone (an elevated GEM Shell) or not known. Others: "needs admin".
         */
        ownerChoices?: string[] | null
        /**
         * H4c-6: one line per person or group, from THEIR OWN rows that apply to the item (not their groups'): level,
         * their real access; fromFolder, what its folder gives them (null: nothing); setHere, the item has rows of its
         * own for them; lowered, one of those denies part of what they'd have. Older GEM Shell: absent.
         */
        people?: { who: FsPrincipal; level: PermissionLevel; fromFolder: PermissionLevel | null; setHere: boolean; lowered: boolean }[]
    }

    /** GEM Shell 2026-11-05 (H4c): sdk.fsSetPermissions()'s change. entries: the EXPLICIT rows as wanted (they replace them). */
    export type FsPermissionsChange = {
        entries?: { principalId: string; level: PermissionLevel; deny?: boolean; appliesTo?: string; rights?: number; inheritanceFlags?: number; propagationFlags?: number }[]
        ownerId?: string
        inherit?: boolean
        unixMode?: number
        /**
         * H4c-6: per person, their real access as wanted (null: their own rows go, the folder's apply again): GEM
         * Shell writes the rows it takes (Windows: an allowed row, a denied row for what the folder gives beyond it,
         * every right denied for 'none'). Applied after `entries`.
         */
        people?: { principalId: string; level: Exclude<PermissionLevel, 'special'> | null }[]
    }

    /** GEM Shell 2026-11-05: sdk.ui().openWindow's options. */
    export type WidgetWindowOptions = {
        component: Component
        props?: Record<string, unknown>
        /** After your widget's name in GEM Shell's header (80 characters). */
        title?: string
        /** px; kept within 240..960 × 140..900 and GEM Shell's window. Default 380 × 440. */
        width?: number
        height?: number
        /** Opens beside this element of yours (else centred, cascading). */
        anchor?: HTMLElement
        /** A corner grip to resize it. Default false. */
        resizable?: boolean
        /** Keeps its place (and size, when resizable) across restarts under this key of yours. Default: not kept. */
        remember?: string
        onClose?: () => void
        /**
         * GEM Shell 2026-11-05: GEM Shell's Discard / Save footer, always shown, for the whole window. Your component
         * then gets props.setDraft(draft | null): register ONE draft for everything it edits (every tab):
         *   props.setDraft({ dirty: () => changed.value, save: async () => { ... }, discard: () => { ... } })
         * dirty is read reactively (read refs in it). save throws to keep the changes (its message shown in the
         * footer). Closing the window with changes asks Save / Discard / Stay; Ctrl+S saves it; GEM Shell's own close
         * question counts it. Call props.setDraft(null) on unmount.
         */
        saveFooter?: boolean
    }

    /** GEM Shell 2026-11-05: what a window's content gives props.setDraft (openWindow saveFooter). */
    export type WidgetWindowDraft = {
        dirty: () => boolean
        save: () => Promise<void> | void
        discard: () => void
    }

    /** GEM Shell 2026-11-05: what sdk.ui().openWindow returns. */
    export type WidgetWindowHandle = {
        close(): void
        /** Replaces the content's props: pass them all (close is kept). */
        update(props: Record<string, unknown>): void
        setTitle(title: string): void
        /** Into the operations tray (a card: Show / Close). */
        fold(): void
        /** Back from the tray, on top. */
        show(): void
        readonly folded: boolean
        readonly open: boolean
    }

    /** GEM Shell 2026-11-05: what GEM Shell asks an explorer to show (sdk.ui().onPropertiesRequest). */
    export type WidgetPropertiesRequest = {
        /** The items (a sample when many: count says how many there are), or the folder shown (folder: true). */
        paths: string[]
        count: number
        folder: boolean
        /** Asked from another widget's file menu: its name. */
        from?: string
    }

    /** GEM Shell 2026-10-31: what sdk.ui().openPopover returns (also its `parent` option). */
    export type WidgetPopoverHandle = {
        close(): void
        /** Replaces the content's props: pass them all (close is kept). */
        update(props: Record<string, unknown>): void
    }

    /**
     * GEM Shell 2026-10-31: a popover frame's look (sdk.ui().openPopover `style`). Colours are CSS colours or theme
     * variables ('var(--surface-1)'); numbers in px, clamped; anything else is dropped. Size, position, stacking and
     * the close rules stay GEM Shell's.
     */
    export type WidgetPopoverStyle = {
        background?: string
        color?: string
        borderColor?: string
        /** 0..3 */
        borderWidth?: number
        /** 0..16 */
        radius?: number
        shadow?: 'none' | 'small' | 'normal' | 'large'
        /** 0..16 */
        padding?: number
    }

    /** NEW (2026-10-29): sdk.ui().declaredMenu's options (the same slots / state / states as contextMenu's). */
    export type WidgetDeclaredMenuOptions = {
        slots?: Record<string, WidgetMenuNode[]>
        state?: Record<string, WidgetMenuEntryState>
        states?: string[]
        /** The menu's accessible name. Default: the submenu's label. */
        label?: string
        /** For "layout:<id>" situations in rules. */
        widgetConfig?: unknown
    }

    /** NEW (2026-10-29): a declared submenu entry's state for one menu (WidgetContextMenuOptions.state). */
    export type WidgetMenuEntryState = { checked?: boolean; disabled?: boolean; label?: string; title?: string }

    /**
     * NEW (2026-10-29): an entry of a submenu declared with its entries (menus.items children). The user can
     * reorder and hide them in Settings › Context Menu, never add to them. Ids: letters, digits, . _ - (unique in
     * the submenu); 40 entries a list; one nested level.
     *   { id, label, title?, disableWhen?, hideWhen? }     a choice: onMenuItem({ itemId: id })
     *   { id, label, type: 'submenu', children: [...] }   a sub-list
     *   { type: 'separator' }
     *   { slot, label }                                    filled per menu (contextMenu opts.slots[slot]); label:
     *                                                      what the editor shows for it
     */
    export type WidgetMenuEntryDecl = {
        id?: string
        type?: 'command' | 'submenu' | 'separator'
        label?: string
        title?: string
        slot?: string
        children?: WidgetMenuEntryDecl[]
        disableWhen?: string[]
        hideWhen?: string[]
    }

    /** NEW (2026-10-28): a widget's menu situation (entry.ts menuStates): id (letters, digits, - _), label. */
    export type MenuStateDecl = { id: string; label: string }

    /**
     * NEW (2026-10-27): an entry of a declared submenu (WidgetContextMenuOptions.submenus). `checked`
     * on any entry of a list shows the list as a choice (ticks).
     */
    export type WidgetMenuNode = {
        id?: string
        label?: string
        checked?: boolean
        disabled?: boolean
        title?: string
        separator?: boolean
        children?: WidgetMenuNode[]
    }

    /**
     * One of the manifest's menus.items. id: short ('remove'), named '<widgetType>.<id>' by the
     * host. contexts: the widget's declared menuContexts (or file contexts) it shows in; the
     * order of the list is the default layout. when: declarative conditions only.
     */
    export type WidgetMenuItemDecl = {
        id: string
        /** 'submenu' (2026-10-27): its entries come with each right-click (contextMenu opts.submenus[id]). */
        type?: 'command' | 'separator' | 'submenu'
        /** NEW (2026-10-29): a submenu declared with its entries (WidgetMenuEntryDecl); then opts.slots / state. */
        children?: WidgetMenuEntryDecl[]
        label?: string
        icon?: string
        contexts: string[]
        when?: Record<string, unknown>
        /**
         * NEW (2026-10-28): defaults for the user's "Disable when…": greyed while one of these situations
         * is true (the widget's menuStates ids, or 'layout:<id>'); hideWhen: left out instead (wins over
         * disableWhen). The user can change it per item in sys:context-menus.
         * NEW (GEM Shell 2026-11-14): GEM Shell's own situations too: 'place:dialog' (the menu was opened in GEM
         * Shell's file dialog). An `actions[]` entry shown in other widgets' menus may declare them as well, the
         * shell's only: `contextMenu: { label, icon, hideWhen: ['place:dialog'] }` (GEM Console's "Open console
         * here", GEM Forge's "Open in GEM Forge": not offered in the file dialog by default).
         */
        disableWhen?: string[]
        hideWhen?: string[]
    }

    /**
     * One of the manifest's commands (key mapper, 2026-10-24): entry.ts
     * `commands: [{ id: 'play-pause', name: 'Play / pause', description: '...', keys: ['Space'] }]`.
     * Named '<widgetType>.<id>' by the host and run while the widget has the user's focus: the host
     * calls the widget's exposed `onCommand(id)` (defineExpose({ onCommand })).
     *   id: letters, digits, . _ - ; name and description: required (the description is what the
     *   user reads in the Keyboard shortcuts page: what the command does, plainly).
     *   keys: at most 2 defaults, as written: 'Ctrl+Shift+K', 'Alt+Left', 'F2', 'Space', 'Delete'.
     *   Ctrl / Alt / Shift; no Win / Meta. A key the shell's own commands use is refused as a default.
     *   whileTyping: also while the focus is in a text field (default: no).
     *
     * A button for a command (2026-10-28): v-gex-command, one attribute. A click runs it (your onCommand(id),
     * as its keys do); its tooltip shows its name, its description and the keys the user chose (they follow
     * changes); aria-keyshortcuts is set. Texts you give win (detail: '' leaves the description out):
     *   <button v-gex-command="'play-pause'">⏯</button>
     *   <button v-gex-command="{ id: 'play-pause', content: playing ? 'Pause' : 'Play' }">⏯</button>
     * No @click on that element (it would run twice). A button that does something else when clicked and
     * only shows a command's keys: v-gex-tooltip="{ content: 'Remove', command: 'remove-track' }".
     * Only this widget's commands: GEM Shell knows the button's widget (never from the id).
     */
    export type WidgetCommandDecl = {
        id: string
        name: string
        description: string
        keys?: string[]
        whileTyping?: boolean
        /**
         * 'hovered' (2026-10-29): the command also runs for your widget when it is under the mouse (it
         * needn't have the focus: parts that open on a click, like Favorites' pills). Your onCommand finds
         * what is hovered itself (an element matching ':hover'). The hovered widget's command runs before the
         * focused one's, only while the mouse moved in the last seconds.
         */
        when?: 'hovered'
    }

    /**
     * NEW (2026-11-02): one of the manifest's mouse gestures: entry.ts
     * `gestures: [{ id: 'scribble', name: 'Scribble on a note', description: '...', input: 'Alt+Drag' }]`.
     * What your widget does with the mouse, listed beside your commands in Keyboard shortcuts and the cheat
     * sheet (F1, "Works here"), where the user can star it. Never bound to a key and never run by GEM Shell:
     * your widget reads the pointer itself, as before.
     *   id: letters, digits, . _ - ; not one of your commands' ids. name and description: required (plain text).
     *   input: up to three of Ctrl / Alt / Shift, then one of Click, DoubleClick, RightClick, MiddleClick, Drag,
     *   RightDrag, Wheel, LongPress ('Alt+Drag', 'RightDrag', 'Shift+Click'); shown as "Alt + drag".
     * At most 40. Pointer events keep their real modifiers (only keyboard events hide shortcut combos).
     */
    export type WidgetGestureDecl = {
        id: string
        name: string
        description: string
        input: string
    }

    /**
     * NEW (GEM Shell 2026-11-06): entry.ts `keyboard: { claims: ['Ctrl+C', 'Ctrl+V', 'Esc'] }`, with the Terminal
     * capability only: the keys your console can't do without. While its captureKeys element has the user's focus, a
     * claimed key that is also bound to an action GEM Shell keeps (leave the pane, focus the next / previous pane, the
     * cheat sheet) goes to you, and the user is told once that the shell's action won't work there. Claims that would
     * leave no key to leave or move the focus are cut ("Focus the next pane" keeps its keys). At most 32.
     * NEW (GEM Shell 2026-11-07), with the Develop capability (an editor: GEM Forge): a claimed key that is one of
     * GEM Shell's commands (Ctrl+S, Alt+Up) may be a default key of your command marked whileTyping; it runs your
     * command only while the user types in your widget, and stays the shell's everywhere else. GEM Shell 2026-11-08:
     * it may also be the default of a command NOT marked whileTyping (F2 on your list's item, Delete): it runs while the
     * user's focus is in your widget and they aren't typing there. Never claimable: Esc,
     * F1, F6, Shift+F6, Ctrl+W, Ctrl+T, Ctrl+Shift+T, Ctrl+(Shift+)Tab, Ctrl+(Shift+)PageUp / PageDown, Alt+F4.
     */
    export type WidgetKeyboardDecl = { claims: string[] }

    /** <gex-scroll-area>'s ref (the template ref of the component; see Shared UI components below). */
    export interface GexScrollAreaRef {
        /** The scrolling element (its children are the default slot's rows). */
        readonly el: HTMLElement | null
        scrollByPage(dir: -1 | 1): void
        readonly hasOverflow: boolean
        readonly atStart: boolean
        readonly atEnd: boolean
        /** Measure again (the hints and the minimum follow sizes and added rows by themselves). */
        update(): void
    }

    /** What the widget's exposed onMenuItem receives when one of its items is chosen. */
    export type WidgetMenuItemMessage = {
        /** The short id from menus.items. */
        itemId: string
        /** The context the menu was opened for. */
        context: string
        /** The ref passed to contextMenu(), if any. */
        ref?: string
    }
}

// ── Shared UI components (registered by GEM Shell; use them in templates) ──
//
//   <gex-marquee :text="title" />
//     One line that scrolls when it doesn't fit its box (ellipsis + tooltip with
//     prefers-reduced-motion). Props: text, speed (px/s, 35), direction ('left' |
//     'right'), paused (e.g. while resizing), tip (full text in a tooltip, true).
//     Emits overflow(boolean). Style it through .gex-marquee.
//
//   <gex-fold-header v-model:folded="queueFolded" label="Queue" :status="`${n} songs`">
//     <template #actions><button>…</button></template>
//   </gex-fold-header>
//     A thin title strip: double-click (or Enter / Space) folds / unfolds; its tooltip
//     says so (`hint` replaces it). Hide what it heads when folded. Actions on the
//     right don't fold. The same strip heads every widget in the sidebar.
//     Style it through .gex-fold-header (height: --gex-fold-header-h, 18px).
//
//   <gex-scroll-area ref="area" :min-rows="2">
//     <template #head><div class="col-header">…</div></template>
//     <div v-for="row in rows" class="row">…</div>
//     <template #foot><div class="tools">…</div></template>
//   </gex-scroll-area>
//     What scrolls, with no scrollbar: a thin strip at the top and the bottom while it
//     overflows (an arrow when that way can scroll, a click scrolls a page; a line at the
//     end). head / foot stay put, outside the strips. As tall as its content, shrinking when
//     its place is short (put it in a flex column, the rest flex: 0 0 auto); `fill` takes the
//     room left instead; `max-height` (px) stops it. `min-rows` / `min-height` (px): never
//     smaller than that (or its content, when shorter); the widget's place keeps the widget
//     tall enough for it (the sidebar's minimum height). The ref (GexScrollAreaRef, from
//     'gexplorer/widgets') gives the scrolling element (el) for sortables, measuring and
//     scrollIntoView.
//     In the sidebar, a widget that scrolls this way declares contexts.sidebar.scroll: 'self'
//     (else the shell scrolls the whole widget): it is as tall as its content, up to the
//     user's maximum, and only its scroll areas shrink.
//
//   <gex-scroll-area axis="x" fill>                        (NEW 2026-11-03: sideways)
//     <button v-for="t in items" class="pill">…</button>
//   </gex-scroll-area>
//     Its children side by side (a flex row: --gsa-gap between them, --gsa-align for their
//     vertical alignment, center), a thin strip left and right while they don't fit (a
//     chevron when that way can scroll, a click scrolls a page; a line at the end); the
//     mouse wheel scrolls it sideways. `fill` takes the room left in a flex row. The height
//     props (max-height, min-rows, min-height) are the vertical area's only.
//     edges="overlay" (either axis): the edges float over the content, mid-height (sideways)
//     or mid-width, instead of taking room beside it (faded at the end, not hidden). Restyle
//     them through --gsa-overlay-w / -h / -radius / -bg / -bg-hover, or draw them yourself:
//       <template #before="{ disabled, scroll }"><button :disabled="disabled" @click="scroll">‹</button></template>
//       <template #after="{ disabled, scroll }"><button :disabled="disabled" @click="scroll">›</button></template>
//     (shown while it overflows; before = left / top, after = right / bottom; `active`: a drag is held over it).
//     Dragging (a button held, or an HTML drag such as files) and resting on an edge for a moment scrolls that
//     way, faster the longer it stays (2026-11-04); your own #before / #after edges get it too.
//     :page-ratio (0.8) and :min-page-step (px, 80): how far a click scrolls.
//     The ref's el is the scrolling element: center an item with el.scrollTo({ left, behavior }).
//
//   <gex-tab-strip :items="tabs" :active-id="current" @activate="id => current = id" />   (NEW GEM Shell 2026-11-16)
//     GEM Shell's tab strip (README "Tabs"): items are TabItem[] (from 'gexplorer/widgets'). variant 'section'
//     (default: a panel's sections), 'document' (closable documents, as the main tabs) or 'header' (thin);
//     overflow 'none' (default), 'scroll' (sideways, no scrollbar) or 'wrap' (GEM Shell 2026-11-16: up to :max-rows
//     rows, the rest under ▾ N, @overflow(ids) when that changes); closable (✕, middle-click: @close, with the
//     close run), reorderable (drag: @reorder with the ids in their new order; drag-disabled: not for now);
//     activation 'manual' | 'auto'; label (the tablist's name); close-tip. @menu(id, event): a tab's right-click;
//     @strip-menu(event): the empty space's. Slots #icon / #title / #badge ({ tab, active }), #end (your + button).
//     Restyle through --tabs-* / --tab-* (document), --tab-section-bg (section), --tab-header-fg / -hover-fg /
//     -hover-bg / -active-fg / -active-bg / -active-border / -h (header: your colours, a fixed tab height).
//
//   <gex-video-surface :video="handle" />
//     Shows a video of sdk.video() (2026-10-25): fills its place, the video contained and
//     letterboxed in black. Mounting moves the shell's <video> in; unmounting moves it back
//     into the shell's keeper in the same task, so a held video keeps playing. Style the
//     element through `.gex-video-surface > video` (the defaults have no weight).
declare module 'vue' {
    export interface GlobalComponents {
        'gex-marquee': import('vue').DefineComponent<{
            text: string; speed?: number; direction?: 'left' | 'right'; paused?: boolean; tip?: boolean
        }>
        'gex-fold-header': import('vue').DefineComponent<{
            label: string; status?: string | null; folded?: boolean; hint?: string; paused?: boolean
        }>
        'gex-scroll-area': import('vue').DefineComponent<{
            enabled?: boolean; fill?: boolean; maxHeight?: number; minRows?: number; minHeight?: number
            // NEW (2026-11-03): sideways, floating edges, the page step
            axis?: 'y' | 'x'; edges?: 'strip' | 'overlay'; pageRatio?: number; minPageStep?: number
        }>
        // NEW (GEM Shell 2026-11-16): the shell's tab strip (README "Tabs")
        'gex-tab-strip': import('vue').DefineComponent<{
            items: import('gexplorer/widgets').TabItem[]
            activeId: string | null | undefined
            variant?: 'document' | 'section' | 'header'
            overflow?: 'scroll' | 'none' | 'wrap'
            /** overflow 'wrap': how many rows show (default 1). */
            maxRows?: number
            closable?: boolean
            reorderable?: boolean
            dragDisabled?: boolean
            activation?: 'manual' | 'auto'
            label?: string
            closeTip?: string | { content: string; detail?: string }
            thawDelayMs?: number
            revealActive?: boolean
            onActivate?: (id: string) => void
            onClose?: (id: string) => void
            onReorder?: (ids: string[]) => void
            onMenu?: (id: string, event: MouseEvent) => void
            onStripMenu?: (event: MouseEvent) => void
            /** overflow 'wrap': the ids of the tabs that don't fit the rows shown. */
            onOverflow?: (ids: string[]) => void
        }>
        'gex-video-surface': import('vue').DefineComponent<{
            video: import('gexplorer/widgets').VideoHandle | null | undefined
        }>
        // NEW (2026-10-29): the shell's path field (README "A path field"): the path bar's predictions; it lists and
        // checks as your widget (your Read capability). Emits update:modelValue, enter (the text), valid (a GexPathCheck).
        'gex-path-input': import('vue').DefineComponent<{
            modelValue?: string; kind?: 'folder' | 'file' | 'any'; showFiles?: boolean; exts?: string[]
            mustExist?: boolean; lazy?: boolean; placeholder?: string; inputId?: string; disabled?: boolean; mono?: boolean
            'onUpdate:modelValue'?: (value: string) => void
            onEnter?: (value: string) => void
            onValid?: (check: GexPathCheck) => void
        }>
        // NEW (GEM Shell 2026-12-02): the shell's slider (README "A slider"): its track, fill and knob dressed by skins
        // (gem-slider, gem-slider-track, gem-slider-fill, gem-slider-knob). Emits update:modelValue while it moves,
        // change when a move ends.
        'gex-slider': import('vue').DefineComponent<{
            modelValue: number; min?: number; max?: number
            /** A move's step; none (or 0): a hundredth of the range for keys, any value for a drag. */
            step?: number
            vertical?: boolean; disabled?: boolean
            /** Its value in words, for screen readers ("42 %"). */
            valueText?: string
            'onUpdate:modelValue'?: (value: number) => void
            onChange?: (value: number) => void
        }>
    }
}

/** NEW (2026-10-29): what <gex-path-input must-exist> found (its @valid). */
type GexPathCheck = {
    /** It exists, and is what the field asks for (kind). */
    ok: boolean
    exists: boolean
    isDir: boolean
    /** As typed. */
    typed: string
    /** Where it leads (folder variables expanded). */
    expanded: string
    /** Variables left as typed (not folder variables). */
    unknown: string[]
    /** The check line. */
    message: string
}
