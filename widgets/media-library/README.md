# GEM Video Club · Media Library milestone

GEM Video Club establishes the shared GEM Library UI and video-store shelf experience without requiring Shell changes. With no source folder selected it shows an empty shelf of DVD cases, the middle one asking for a media folder. Once folders are selected, it scans real local video files through the public widget SDK.

## What's new in 0.21.0 (2026-12-07)

- The media folders' scan is a job (`scan-job.ts`, entry.ts `jobs.scan`), run in its worker (`scan-worker.ts` `run`).
  A big library's first scan takes minutes: it goes on off screen, its card in the operations tray ("Searching Movies ·
  1,204 found", "Reading movie details 300 of 1,200"). Stop keeps what's found on the shelves until the next scan.
- A first scan's shelves fill with the videos found as it goes (rebuilt every 2 s) instead of after the whole scan. A
  rescan keeps the shelves it has until it's done, as before.
- Back on screen, a scan still running is followed (its finds shown at once), and one that ended meanwhile is taken from
  its cell: never scanned again for that.
- Where GEM Shell has no jobs in a worker, the scan runs on the page as before.

## What's new in 0.20.0 (2026-12-06)

- The media folders' scan runs off GEM Shell's page, in a worker of its own (`scan-worker.ts`, entry.ts
  `compute.scan`). The folders are listed through GEM Shell's `files` (the Video Club's own Read capability; a denied
  folder asks, as before) and the media details are asked there (Media).
- A step a call: the worker reads for about a second, reports, and the page asks for the next step. A big library never
  meets GEM Shell's 60 s a call, and the progress moves as before. A newer scan ends the worker.
- `scanner.ts` is one scan, a step at a time (`createVideoScan` over a `FolderPort`), for the worker and the page alike:
  where GEM Shell has no workers, or the worker stops, the page scans as before (`scanVideoSources`, unchanged).

## What's new in 0.19.0 (2026-12-06)

- TMDB matching runs off GEM Shell's page, in its job's worker (`tmdb-worker.ts`; GEM Shell's jobs in a worker). One
  run for the whole Video Club, wherever it's placed (`scope: 'widget'`): two Video Clubs no longer start two runs, and
  a newer run no longer ends the job under an older one (the job sometimes went missing off screen).
- The worker saves what it matches itself ('tmdb-metadata', as a patch: what the Video Club writes meanwhile, a scan's
  file notes or a title matched by hand, goes to it and is saved with its own). A scan while it runs asks for one more
  pass after it.
- Every Video Club on screen follows the run: its progress, each batch of matches, and their artwork (imported by the
  copies on screen: GEM Shell's image cache isn't reachable from a worker). Back on screen, the matches made meanwhile
  show, and their artwork is imported then.

## What's new in 0.18.0 (2026-12-04)

- The store's look is a GEM Shell skin (library-ui 4.0.0): chosen on GEM Shell's Skins page and in Edit Layout, like
  any widget's, and customized there (its Materials: the wall, the units, the shelves, the signs). Its default is
  Late show (`skins/late-show.skin.css` too); the Game Shop's Software aisle, Arcade night and In your theme are
  offered, and the Game Shop can wear Late show (the `gem-store` skin family).
- Its UI follows the theme (the accent, the text, the panels); its buttons, tabs, fields and checkboxes are GEM
  Shell's. The movie page, the player, the lists and the search box keep their own.
- Gone: ⚙ ▸ Display ▸ Store (the picker, the editor, Load a skin…, Export…), `media-library-skins`, a copy's
  `view.skin` and the `.gemskin` library skins; the Write capability (it only saved exported skins).

## What's new in 0.17.0 (2026-11-02)

- Labels on the department shelves (library-ui 3.6.0, `shelf-labels.ts`): under each case, TMDB's rating ("★ 7.8"),
  else its running time ("1 h 58"); the shelf's range ("A – D", or the years sorted by release); a handwritten
  staff-pick card on the best rated (7.5 and up) of a department. Pictures in skins too (library-ui 3.7.0).

## What's new in 0.16.0 (2026-11-02)

- Skins of your own (library-ui 3.5.0): ⚙ ▸ Display ▸ Store lists the looks (Late show first) and yours: duplicate
  one, edit it beside the shelves, export it as a `.gemskin` file, load one. Kept in
  `configWrite('media-library-skins')` for every Video Club; each copy still shows its own look. New permission:
  **Write**, only for the file you pick in the save dialog.

## What's new in 0.15.0 (2026-11-02)

- The arrow keys move along the shelves: the case (or, in the showroom, the rack) you're on is pulled out, Enter
  opens it (key mapper commands "Previous case", "Next case", "Case above", "Case below": Left, Right, Up, Down by
  default). While a movie plays, Left / Right go back / forward 10 seconds (the key mapper takes the arrows for the
  Video Club, so the player gets them from it).

## What's new in 0.14.1 (2026-11-02)

- The neon sign's tube lettering is Tilt Neon (OFL; its license with the credits). The flicker when it appears is on
  purpose: a tube coming on.
- TMDB matching's state and progress are kept in memory only (`transient` cells): a run still going when GEM Shell
  closed no longer stays "matching" after the restart (it kept any new run from starting).

## What's new in 0.14.0 (2026-11-02)

- The Video Club's logo: a neon tube sign, "Video Club" in pink with GEM (and OPEN LATE on the showroom) in cyan,
  flickering on when it appears (`NeonSign.vue`), in the top bar and on the showroom.
  The tube lettering is meant to be the font Tilt Neon (OFL); until `assets/TiltNeon.ttf` is added (and its
  `@font-face` in media-library.css, named "Tilt Neon Video Club"), a rounded system font with the same glow.
- The empty club shows a membership card (`MemberCard.vue`): GEM, member No. 0001 since this year.
- Opening a title in the Video Club look: its case slides off the shelf into the open page, growing to its size, and
  the page appears around it; closing puts it back (library-ui 3.3.0's `useBoxFlight`, the Game Shop's).

## What's new in 0.13.0 (2026-11-02)

- A new store look, "Late show" (library-ui 3.0.0 skins): plum walls with light pooling from above, wooden racks
  with lit signs, the racks standing on a confetti carpet, warm neon colours. ⚙ ▸ Display ▸ Store: Late show (the
  default), Software aisle (the Game Shop's) or Classic (as before). Each Video Club keeps its own. The racks
  themselves (uprights, thick shelves, label strips) come next.

## What's new in 0.12.0 (2026-11-02)

- TMDB matching goes on when you leave the Video Club: it runs as a background job, with a card in GEM Shell's
  operations tray (the title it's on, "120 of 1,400"). Stop there keeps what was matched; the rest is matched at the
  next scan or with "Refresh matches". Back in the Video Club, the run in progress shows where it is and its matches
  come in as each batch ends (no second run starts over it).

## What's new in 0.11.1 (2026-11-01)

- The racks fill a tall widget: each shows as many rows as its height holds (3 to 10, library-ui 2.8.0), with no row
  cut off; the last row of movies says how many more there are.
- A big genre or series department draws only the rows in view (library-ui 2.7.1), as the Game Shop's "All games".

## What's new in 0.11.0 (2026-11-01)

The Video Club and the GEM Game Shop now share one store page, one ⚙ menu and the same top-bar lists (`library-ui` 2.5.0). It should look as before; what you may notice:
- **The opened movie (Video Club look)** is library-ui's `StoreDetail`, the page the Game Shop's was made from. Scene previews still play on the back of the case, the extras still sit under the rating, the disc still slides out on Play, and ✎, T, G and ¶ are where they were.
- **Esc in the genres or synopsis editor** closes the editor only, not the whole page (both looks).
- **The ⚙ menu** is library-ui's `LibraryMenu`, with the same Display and Library tabs. "Media sources" is now called **Media folders**, with a line saying they're this Video Club's own: another Video Club on the hub can show other folders.
- **Genres and Sort** are library-ui's `glu-picker`, the Game Shop's.
- The Classic details page doesn't change.

## What's new in 0.10.2 (2026-10-31)

Nothing to see: the Video Club looks and behaves as in 0.10.1. Under the hood it now shares `library-ui` 2.0.0 with the coming Game Library (`shared/library-ui/README.md`):
- the movie fields (`MovieItem`, `movie-types.ts`), `seasons.ts`, the detail page (`LibraryDetail.vue`) and its styles (`library-movie.css`) moved here from the library;
- the showroom is the library's store floor (`LibraryFloor`), wrapped by `StoreFloor.vue` (wordmark, series racks, season filter, counts); the Classic shelves are `ClubShelf.vue` over the library's `MediaShelf`; the watched and progress marks are `CaseMarks.vue`;
- every import of the library is by name (`@shared/library-ui`).

## What's new in 0.10.1 (2026-10-27)

- **Extras folders, whatever their name** (`Extras`, `Featurettes`, `Special Features`, `Bonus Disc`, `Season 3 Extras`, `DVD Extras`…; not `Specials`, a show's season 0, and not a folder with a year): every video inside belongs to the folder above the outermost extras folder. It is never a show, never a movie of its own, and **never asked of TMDB**. 0.10.0 matched Tucker & Dale's featurettes as the movie itself (their names contain its title, and the new folder fallback searched "Tucker and Dale vs Evil" for *Outakes*), and took `Extras\Season 3 Extras` for a season of a show called "Extras".
- **Shared extras**: a show folder's extras are listed with **every episode and every movie inside it** (Batman Beyond's 9 extras with each episode and with *Return of the Joker*), in the extras column, like a movie's.
- **Extras pages** (movie-store case): as many square chips as the column holds under the rating box, then ‹ 1/3 › in the Extras header; the wheel over the chips turns the pages.
- Movie titles are also searched without their bracketed words (*Batman Beyond - Return of the Joker (The Original Uncut Version)* → *Batman Beyond - Return of the Joker*).
- Records TMDB gave extras in 0.10.0 are ignored.

## What's new in 0.10.0 (2026-10-26)

- **No more scan limits.** The old caps (400 folders, 1,500 videos, 3,000 entries a folder) are gone; folders are read in pages of 1,000 rows. Junctions are never followed, and a depth limit of 32 is the last safety net. A rescan keeps the media details of every unchanged file (same size and date) and reads only new or replaced ones.
- **Scan and match in one go, on one line.** A strip under the top bar says what the library is doing, "n of total" with a thin progress bar: *Searching Movies · 340 found* → *Reading movie details 120 of 480* → *Matching with TMDB 37 of 52* → *Importing TMDB artwork 12 of 52*. The shelves stay up while a known library is scanned again.
- **Gentle, batched TMDB matching.** At most two requests in flight and about 4.5 a second (a tenth of TMDB's documented ceiling). Titles are matched and **saved in batches of 500**, so stopping halfway keeps what was matched. TMDB's *429 too many requests* waits 2, 4, 8, 16, 30 s; a 5xx or a dropped connection waits 1, 3, 9 s; a title still failing is left for the next run while the others go on. Only a rejected token stops the run. A show and each of its seasons are asked for once per run, whatever the number of episodes.
- **Replaced files are matched again**: each matched or missed file's size and date is kept; another size or date drops its record.
- **Series in folders** (Guillaume's *Batman Beyond*): episodes are recognized from `S01E02`, `S01 E02`, `1x02`, `Season 1, Episode 01`, `Ep 05`, `Ep_05`, `Episode 12`, `Épisode 4`, `Folge 3`, `E05`, and, in a season folder or among 3+ numbered files, `03 - Title`, `[03] Title`, `Show - 012`. Season folders: `Season 2`, `S02`, `Saison deux`, `Series 1`, `Staffel 1`, `Temporada 3`, `<Show> Season One (1999)`, `Specials`. The show's name comes from the file, the season folder or the folder above, cleaned of release words: `Batman Beyond  (DC Comics Classic Collection) The Complete Series (1999) Xvid 2 ch AVI` → *Batman Beyond* (1999). A year in a season-less file name keeps it a movie (*Star Wars Episode 4 - A New Hope (1977)*).
- **Show extras**: a show's `Extras` folder joins the show (replaced in 0.10.1: listed with every episode, never matched).
- **Smarter matching**: an episode without a number gets the show's metadata; an episode numbered from the start of the show (*Naruto 135*) is placed in its real season; a movie whose file name finds nothing is searched by its folder's name (`Heat (1995)\CD1\heat-cd1.avi`); titles TMDB missed with the old parser are asked once more.

## What's new in 0.9.2 (2026-10-26)

- **"Opening <title>…"** over the library while GEM Shell checks a file before playing it (the first look at a file can take a few seconds): for Play in the Video Club and for *Play in GEM Video Club* from another widget. The player's own *Preparing playback…* takes over once the stream is asked for.
- Settings (look, sort, *when hidden*) now survive a restart: that needed GEM Shell to save `sdk.setView` changes for widgets in a hub, the sidebar or the toolbar (shell change, same day).

## What's new in 0.9.1 (2026-10-26)

- **Fixed: blank in the sidebar.** The library has CSS size containment (its layout uses container height units), so in the sidebar, where a widget is as tall as its content, it measured 0 px: a dark grey box. It now declares `contexts.sidebar.scroll: 'self'`: the shell gives its row a maximum (half the sidebar by default, or the height dragged in edit mode) and the Video Club fills it and scrolls its own shelves.

## What's new in 0.9.0 (2026-10-26)

- **Play in GEM Video Club** on a video file in the GExplorer's right-click menu (and any widget showing files): `entry.ts` `actions`. It shows even while the Video Club is off screen, as long as it is placed somewhere (a hub, the sidebar, the toolbar): GEM Shell brings it back (its hub in a tab, the sidebar opened), then the Video Club plays the file: its own title when the library holds it (artwork, resume point), else a bare title from the file name.

## What's new in 0.8.0 (2026-10-26)

- **Open with** (GEM Shell's `sdk.ui().openWith`): the details page's *Default app* button and the player's *Open externally* become **Open with…**, a list of the programs that open the movie (the default one first), then *Other program…* (the shell's picker). Older shells keep the default-app button.
- **The shell's file items on a movie's right-click menu:** `media.title` is a `files` context, so GEM Shell adds Open, Open with ▸, Show in folder, Copy path and Copy folder path after the Video Club's own items. The Video Club's *Show media file* item is gone (the shell's *Show in folder* does it).

## What's new in 0.7.0 (2026-10-25)

- **Three choices for when the Video Club is hidden** (Settings → Display → Playback), replacing the *Keep playing when hidden* switch:
  - *Keep playing audio when hidden* (the default, and 0.6's behaviour): the sound goes on, the picture stops decoding.
  - *Keep playing when hidden*: the movie goes on in its card in the operations tray, picture and all. The card shows the shell's same `<video>` through a `<gex-video-surface>`, so the picture decodes only while the card is on screen (fold the tray and it's sound only again). Needs `sdk.video()`; greyed out on older shells.
  - *Pause when hidden*: the movie stops and reopens paused where it was.
  - Saved as `view.background` (`'sound' | 'picture' | 'off'`); `view.backgroundSound` is still written for older versions and read when `background` is missing.
- **Picture-in-picture** (GEM Shell's rack videos allow it from 2026-10-25, `VideoHandle.pictureInPicture`): the player's own button (native controls) and a ⧉ button on the tray card. The window survives switching tabs, and while it is open the video is held whatever the setting. On older shells picture-in-picture stays disabled.

## What's new in 0.6.0 (2026-10-25)

- **Playback through GEM Shell's video rack** (`sdk.video()`, new in the shell the same day): the movie plays in a `<video>` the shell owns, shown in the player with `<gex-video-surface>`. With *Keep playing when hidden* on, the background job holds it: leaving the screen, the shell parks the very same element and it plays on (sound only: the shell stops decoding its picture while parked, when the WebView allows it); back on screen, the same element is shown again. No muted twin, no hand-over, no drift, and one decoder instead of two. The tray card controls the parked video. With the setting off, the shell releases the video with the widget and the player reopens paused where it was. `useParkedPlayback.ts`; on shells without `sdk.video()`, the 0.5.0 muted twin (`useBackgroundPlayback.ts`) still does the job.
- **Checks a video before playing it** (`sdk.mediaProbe`, GEM Shell phase 2): when GEM Shell says the picture or the sound can't be decoded on this computer (10-bit HEVC without a hardware decoder for it, a format that crashed GEM Shell here before, AC-3 / DTS sound, an AVI...), a box says why and offers the default video player (the default button) or *Play here anyway* (not asked again for that file this session). Without `mediaProbe` (older shells) it just plays.
- **Converted playback** (GEM Shell phases 3-4): when the shell can convert the file while it plays (`probe.conversion`: an AVI or TS repackaged, AC-3 / DTS sound converted to AAC, a picture this computer can't decode re-encoded to H.264 by ffmpeg), the box is skipped. The player sets its stream URL as usual, and the shell's video plays it converted; the shell shows its own notice. The player and the background playback compare URLs through `element.src` (it keeps answering the URL set, whatever plays underneath).
- **Audio and subtitle tracks** (GEM Shell's `VideoHandle.tracks`): two menus above the movie, each disabled when there is nothing to choose. Track names come from the file ("Commentary with Eli Craig… · English · Stereo AAC", "SDH · English"; `track-labels.ts`). The shell does the switching: another audio track natively when the WebView can, else by converting with that track; text subtitles as a WebVTT track; picture subtitles (PGS, VobSub) drawn into the picture by a conversion. The place and play / pause are kept. A **Converting…** note shows while GEM Shell prepares the next seconds (the start, a seek, a track switch). The resume position applies once per title (a track switch reloads the stream).

## What's new in 0.5.0 (2026-10-25)

- **One look setting:** *Video Club* (showroom aisle and the movie-store case) or *Classic* (shelves and a details page). Older placements are mapped over: Shelves + Classic details become Classic, anything else becomes Video Club. The showroom now opens with featured racks: Continue watching, New arrivals and Collections.
- **Watch progress** (`watch-progress` document, by media path): Resume and Start over, a watched mark on cases, Continue watching for real libraries (the next episode after a finished one), and *Up next* with a 10 s countdown at the end of an episode.
- **Sorting** (top bar): Title (ignoring "The / A / An"), Release date, Recently added, Sequels together.
- **Collections:** matching a movie also reads its TMDB collection and runtime (one more request per matched movie). A Collections shelf shows each set of two or more local movies in release order. TMDB has no in-universe chronology. *Refresh matches* fills in collections for movies matched before 0.5.0.
- **Extras:** videos in an extras folder (`Extras`, `Featurettes`, `Behind The Scenes`, `Deleted Scenes`, `Interviews`, `Trailers`, ...), videos named `<movie>-trailer`, `- featurette` ..., and unrecognized videos shorter than 60 minutes beside a TMDB-identified movie go under that movie. A second full-length movie stays a movie. Without TMDB, a folder's only video not named as an extra owns its extras folder. TMDB misses are remembered, so a rescan does not query them again or lose their grouping.
- **Scan again** also matches the new titles with TMDB when it is connected.
- **Right-click menus** on cases (Play, Play from the start, Open the case, watched / unwatched, Show media file, Change artwork, Match with TMDB) and on the library (Scan again, Refresh TMDB matches, Add media folder). **Keyboard commands:** Ctrl+F find, Ctrl+Enter play, F turn the case over, W watched, F5 scan again.
- **Extras beside the case** (Video Club): under the rating, each extra has its name above (the file name without the movie's title and year at its start or end; `-trailer`-style suffixes become words), then a chip whose face is a frame of the video (decoded by GEM Shell, a fifth of the way in). Square while there is room, then name and chip shrink to fit the column. Two see-through buttons cover the chip: play (top three quarters) and Find in GExplorer (bottom quarter). Picture-in-picture is turned off in the player and the previews: the `<video>` goes away with the widget on a tab switch, and the shell has no way back to a tab from it yet.
- **Default app** next to Play opens the file in the system's default player. GEM Shell's own *Open with* (the ranked app list) isn't available to widgets yet: an SDK item for the shell.
- **Playback survives leaving the screen, without a seam:** while a movie plays, a GEM Shell audio element (it outlives the widget) plays the same stream muted, following the video (play, pause, seeks, speed; drift corrected by nudging its speed). Leaving the screen (another tab, the sidebar folded) just unmutes it, and the operations tray shows its card (play/pause, −10 s / +30 s, Stop). Back on screen, the video starts muted where the sound is, catches up, and takes the sound back. *Keep playing when hidden* (on by default) turns this off: then the player reopens paused where it was. Sound the WebView can't decode (AC3 / DTS) can't play in either place.
- **No more illustrated sample collection:** a new library shows an empty shelf of DVD cases with *Add a media folder* on the middle one. The bundle no longer carries the two poster atlases (about 900 KB). `fixtures.ts` and `assets/poster-atlas-*.jpg` are no longer used and can be deleted.
- **Back is an arrow everywhere** (top bar, a title's details, the player).
- **Steadier on modest hardware:** one scene-preview decoder at a time, released explicitly; a preview that is not playing within 6 s stops for that title; no blur effects inside the 3D case; the player's Back works while playback is still being prepared (abandoned after 15 s).
- Code: `Widget.vue` keeps navigation, the opened title and the player. The library's work lives in composables over one shared context (`context.ts`): `useLibraryScan`, `useCovers`, `useMetadataEdits`, `useTmdbMatching`, `usePreviewMedia`, `useWatchProgress`, plus `PlayerOverlay.vue` and `SettingsMenu.vue`. Custom covers are no longer copied into the placement's settings (the `custom-covers` document holds them).

## Run

From the starter folder:

```powershell
npm run typecheck -- media-library
npm run test -- media-library
npm run build -- media-library
npm run preview -- media-library
```

`build` writes `dist/runtime-widgets/media-library/index.js` and installs it in GEM Shell's `UserInterface/public/runtime-widgets/media-library/` (where GEM Shell is: the starter's README). Build GEM Shell in Release, start it, then add **GEM Video Club** from the grid or sidebar widget picker. `--no-install` builds without installing.

`preview` starts the isolated preview: open the address it prints (`/widgets/media-library/preview/`). Without the Shell's listing API it shows the empty shelf (the starting point of a new library). Use the width control to exercise the grid and narrow/sidebar presentations.

## Included interaction

- Horizontally scrolling, dimensional video-store shelves with diagonal ends that offset the front edge from the backing, section headings above, two-line media titles attached visually to larger cases, and cases resting on the front shelf edge, plus Continue watching and New arrivals. For local libraries, New arrivals contains only paths discovered since the previous successful scan.
- Shelf and Showroom presentations, selected from the library menu and persisted through the widget lifecycle along with the focused-title presentation.
- Showroom is a laterally scrolling aisle of equal-height genre racks that fill the available stage. Its counts include every episode; each series gets one ordered preview row with the remaining episodes implied. The public `useScrollHints` helper supplies wheel translation, overflow state, and clickable page arrows. Selecting a genre zooms into its department, where a fixed number of cases wrap onto additional rows instead of scrolling laterally; separate Back and Showroom controls preserve one-step and direct navigation.
- Classic and Movie Store focused-title views, with Movie Store used by default. Movie Store enlarges the case, moves playback and file-location controls beside it, gives the back a title-specific cinematic layout, and animates a disc emerging before playback.
- Title, year and genre search.
- Genre quick navigation and an A–Z jump control on every shelf.
- The library header remains pinned above the scrolling shelves, keeping search, genre navigation, and the library menu available.
- Multiple persisted source folders, bounded recursive scanning, filename cleanup, local media metadata and folder-based genre inference.
- **Show media file** navigation from a local title's detail view opens its containing folder through the public host action API without naming or depending on a particular destination widget.
- Movie names are stripped of common release, resolution, codec, audio, and year tags before matching; distinct local-title fallbacks are searched only after the first TMDB query does not match.
- TMDB is queried by cleaned title without a year filter; the parsed release year validates and ranks the returned candidates instead of hiding exact-title results.
- Movie and TV genre catalogs are requested only when needed; if that auxiliary request fails, stable built-in TMDB genre IDs still allow the selected title's synopsis and genres to be applied.
- Artwork-triggered TMDB queries log the GET query parameters (`body` is null) and complete response body without logging the protected token.
- Description and genre pen controls save local overrides by media path; provider metadata remains cached separately underneath those edits.
- Changing an episode's genres asks whether the edit applies only to that episode or every local episode of the same detected series.
- The completed library shelf is retained through the public lifecycle API, so remounting the same widget with unchanged source selections does not recursively scan the folders again. Source changes and **Scan again** always perform a fresh scan.
- Source selection can add the folder currently shown in the picker; its accept action identifies the current or highlighted folder.
- Sidecar artwork discovery for a matching image or `poster`, `cover`, or `folder` file, imported as safe same-origin image assets.
- Cached OS video thumbnails when no sidecar cover exists.
- Series detection for `S01E02`, `1x02`, `Season 01/Episode 02`, `Season 01/02 - Title`, and named files inside season folders, with numeric season-then-episode ordering even when only an `SxxExx` display title is available. Genre shelves collapse episodes into one series card that navigates back to that series shelf. Series shelves in both Shelves and Showroom views offer an All seasons/individual season filter using the scanned metadata with filename and folder fallbacks.
- Embedded local playback through the Shell's byte-range media stream, with an external-player fallback for unsupported codecs.
- Player overlays hold the Shell's tooltip quiet mode until playback closes; native fullscreen is also covered by the host.
- DVD-case selection with a full detail stage.
- A case front/back turn with synopsis and metadata. Back-cover scene placement is deterministically derived from the media identity, so its analog collage stays the same for that title without another metadata store.
- Four scene cues are extracted at their exact timestamps by the Shell's bounded ffmpeg service and cached as ordinary image assets. Hover or keyboard focus plays an eight-second loop through one short-lived video decoder; its progress bar follows playback, and leaving restores the extracted still. The same playback behavior is available on the scattered Movie Store back-cover frames. Sample media uses artwork motion.
- A pencil beside the enlarged case opens artwork choices: use/query TMDB, choose an image file, or open playback to capture an exact movie frame. Captured frames open a focal-point editor so the user chooses the portion kept visible on portrait cases.
- Optional, manually triggered TMDB matching for movie and episode titles, synopsis, release dates, genres, runtime, rating, cached poster artwork, movie backdrops, and episode stills. Matched metadata is persisted by local media path and restored on later scans; cached artwork is rehydrated without repeating the metadata search. GEM Shell stores the API Read Access Token as an OS-protected secret and the widget refers to it only by name.
- Titles without artwork look like empty DVD cases (the outline of the missing insert, the disc hub, "No cover").
- Responsive narrow presentation and reduced-motion support.
- One shared implementation under `shared/library-ui`, imported and bundled at build time.

Real local movies seek and play inside the cue on hover.

## TMDB metadata beta

Add real media folders, open the library menu, choose **Connect TMDB**, enter an API Read Access Token in GEM Shell's protected dialog, and choose **Match with TMDB**. Matching is opt-in and makes no requests while the widget is merely scanning or browsing. Movie filenames are searched as movies (then by their folder's name); detected series are searched as TV shows (by the names the file and its folders give) and then matched to their season and episode records. Requests are paced and retried, and saved every 500 titles (see 0.10.0).

This product uses the TMDB API but is not endorsed or certified by TMDB. TMDB requires one of its approved logos and this notice in an About or Credits area: both are in the widget's `credits` (`entry.ts`, logo `assets/tmdb-logo.png`, converted from TMDB's SVG), shown on GEM Shell's About page (Widgets tab). The widget uses each user's own TMDB API Read Access Token until GEM Shell's official widget repo can hand widgets their own secrets.

## Shell integration status

The widget uses `mediaImageCreate` / `mediaImageDelete` for local sidecars, cached OS video thumbnails, validated TMDB URL images, and persistent custom covers. It uses `mediaVideoFramesCreate` for cached scene cues and for a persistent cover made from the current playback time, keeping frame decoding out of WebView2.

The current and resolved host requirements are tracked in [`API-GAPS.md`](./API-GAPS.md).

The scanner reads every folder under the media sources (no cap since 0.10.0; folders deeper than 32 levels are reported). It skips hidden items and folder links, closes every listing after use, reuses the media details of unchanged files, and reports inaccessible folders in the library menu.
