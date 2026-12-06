import Widget from './Widget.vue'
import { VIDEO_EXTENSIONS } from './scanner'
import AudioCard from './AudioCard.vue'
import TmdbCard from './TmdbCard.vue'
import bungeeLicense from './assets/Bungee-OFL.txt?raw'
import tiltNeonLicense from './assets/OFL.txt?raw'
import tmdbLogo from './assets/tmdb-logo.png?inline'

export default {
  api:'1.0',
  id:'media-library',
  version:'0.18.3',   // 0.18.3 (2026-12-05): GEM Shell's sweep: every tooltip GEM Shell's (were title=), the place and the narrow layouts from GEM Shell's context (were placement.context and container queries; library-ui's narrow.ts). 0.18.2 (2026-12-04): library-ui 4.4.0 (the aisle straight again; the store page's box turns over as a box). 0.18.1 (2026-12-04): the activity bar shows over the shelves at the foot instead of pushing them down for a moment; library-ui 4.3.0 (boxes and racks in 3D, the aisle in perspective). 0.18.0 (2026-12-04): the store's look is a GEM Shell skin (library-ui 4.0.0: Late show by default, as a skin too; the Game Shop's looks offered, the gem-store family), its controls GEM Shell's (the player keeps its own); ⚙ ▸ Display ▸ Store and its .gemskin files are gone (and the Write capability with them). 0.17.8 (2026-12-03): measures itself with GEM Shell's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers) (and library-ui 3.12.1). 0.17.7 (2026-11-21): a title with "The Movie" TMDB doesn't find is searched again without it (after the title as it is). 0.17.6 (2026-11-15): the detail page's header is shorter and its artwork leaves room for it at large text (library-ui 3.8.5). 0.17.5 (2026-11-15): the detail page's columns and rating card stay compact at large text; the artwork ✎ hides while the back is shown (library-ui 3.8.4). 0.17.4 (2026-11-15): the detail page scrolls when it doesn't fit; the rating box grows to its stars; the edit buttons grow with the text (library-ui 3.8.3). 0.17.3 (2026-11-14): the wall and floor fade with Widget backgrounds; the search box and buttons grow with the text (library-ui 3.8.2). 0.17.2 (2026-11-14): the store's floor follows Widget backgrounds; GEM Shell's colours (library-ui 3.8.1). 0.17.1 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
  license:'PolyForm-Noncommercial-1.0.0',
  Component:Widget,
  displayName:'GEM Video Club',
  description:'Browse your media in a nostalgic video-club showroom and open a case for details and scene previews.',
  category:'media',
  icon:'film',
  contexts:{
    grid:{ minSize:{ cols:3, rows:5 }, defaultSize:{ cols:8, rows:6 } },   // 3×5 at least (Guillaume, 2026-10-31)
    // scroll 'self' (2026-10-26): the shell gives the row a maximum (half the sidebar, or the height the user
    // drags) and the Video Club fills it, scrolling its own shelves. With the default ('host': as tall as the
    // content) the library measured 0 px tall (its size containment, for its cqh units): a blank grey box.
    sidebar:{ minHeight:260, scroll:'self' },
  },
  defaults:{ data:{ selectedId:'', sources:[] }, view:{ atmosphere:true, displayMode:'video-club', sortMode:'title', backgroundSound:true } },
  // The movie's sound going on while the library is off screen (useBackgroundPlayback.ts): its card
  // shows in the operations tray meanwhile; Stop there ends it.
  jobs:{
    background:{ card:AudioCard },
    // 0.12.0: TMDB matching goes on off screen (useTmdbMatching.ts); Stop on its card keeps what's matched
    tmdb:{ card:TmdbCard },
  },
  // Run while the library has your focus (Widget.vue's onCommand).
  commands:[
    { id:'find', name:'Find a title', keys:['Ctrl+F'], description:'Puts the cursor in the search box to find a movie, a series or a genre.' },
    { id:'play', name:'Play the title', keys:['Ctrl+Enter'], description:'Plays the open title, or the selected one, from where you stopped.' },
    { id:'flip', name:'Turn the case over', keys:['F'], description:'Shows the back of the open case (synopsis and scene previews), or its front again.' },
    { id:'watched', name:'Mark as watched / unwatched', keys:['W'], description:'Marks the open or selected title as watched, or clears its watched mark and progress.' },
    { id:'rescan', name:'Scan the media folders again', keys:['F5'], description:'Looks for new and removed videos in your media folders (and matches new titles with TMDB when it is connected).' },
    // 0.15.0: moving along the shelves (library-ui boxNav.ts); while a movie plays, Left / Right seek 10 s
    { id:'box-left', name:'Previous case', keys:['Left'], description:'Moves to the case (or the rack) on the left; the case you are on is pulled out, Enter opens it. While a movie plays: back 10 seconds.' },
    { id:'box-right', name:'Next case', keys:['Right'], description:'Moves to the case (or the rack) on the right. While a movie plays: forward 10 seconds.' },
    { id:'box-up', name:'Case above', keys:['Up'], description:'Moves to the case on the shelf above.' },
    { id:'box-down', name:'Case below', keys:['Down'], description:'Moves to the case on the shelf below.' },
  ],
  // Right-click menus (Widget.vue: sdk.ui().contextMenu, onMenuItem). A title's file is its subject:
  // other widgets' actions and your own commands work on it.
  // NEW (2026-10-26): "Play in GEM Video Club" on a video file in other widgets' menus (the GExplorer's...).
  // GEM Shell shows it also while the Video Club is off screen but placed somewhere: it brings it back first.
  actions:[
    {
      id:'play',
      label:'Play',
      accepts:{ contexts:['file'], extensions:VIDEO_EXTENSIONS.map(ext => `.${ext}`), count:{ max:1 } },
      contextMenu:{ label:'Play in GEM Video Club', icon:'▶', submenuLabel:'GEM Video Club' },
    },
  ],
  menuContexts:[
    { id:'media.title', label:'Movie or episode', icon:'🎬', subject:'files' },
    { id:'media.library', label:'Video Club background', icon:'📼' },
  ],
  menus:{
    items:[
      { id:'play', label:'Play', icon:'▶', contexts:['media.title'] },
      { id:'play-from-start', label:'Play from the start', icon:'⏮', contexts:['media.title'] },
      { id:'details', label:'Open the case', icon:'▣', contexts:['media.title'] },
      { id:'title.sep1', type:'separator', contexts:['media.title'] },
      { id:'watched', label:'Mark as watched', icon:'✓', contexts:['media.title'] },
      { id:'unwatched', label:'Mark as unwatched', icon:'↺', contexts:['media.title'] },
      { id:'title.sep2', type:'separator', contexts:['media.title'] },
      // 'show-file' (Show media file) removed 2026-10-26: GEM Shell adds Open / Open with / Show in folder /
      // Copy path / Copy folder path after these items (media.title is a 'files' context).
      { id:'artwork', label:'Change artwork…', icon:'✎', contexts:['media.title'] },
      { id:'match', label:'Match with TMDB', icon:'ⓘ', contexts:['media.title'] },

      { id:'scan', label:'Scan again', icon:'↻', contexts:['media.library'] },
      { id:'match-all', label:'Refresh TMDB matches', icon:'ⓘ', contexts:['media.library'] },
      { id:'add-folder', label:'Add media folder…', icon:'＋', contexts:['media.library'] },
    ],
  },
  capabilities:[
    { cap:'Read', reason:'Lets you choose and scan one or more local media folders.' },
    { cap:'Media', reason:'Reads local video metadata, extracts scene stills, and streams videos for playback and motion previews.' },
    { cap:'Network', reason:'Optionally matches local movies and episodes with TMDB metadata when you provide a token.' },
  ],
  storage:{ assets:{ mb:512, reason:'Keeps the custom movie covers you choose or capture from playback.' } },
  credits:[
    {
      name:'TMDB',
      url:'https://www.themoviedb.org',
      logo:tmdbLogo,
      text:'This product uses the TMDB API but is not endorsed or certified by TMDB. When you choose **Match with TMDB**, titles, synopses, ratings, posters and episode stills come from [The Movie Database](https://www.themoviedb.org).',
    },
  ],
  notices:[
    {
      name:'Bungee',
      version:'2.000',
      license:'OFL-1.1',
      url:'https://github.com/google/fonts/tree/main/ofl/bungee',
      text:bungeeLicense,
    },
    {
      name:'Tilt Neon',
      license:'OFL-1.1',
      url:'https://github.com/googlefonts/Tilt-Fonts',
      text:tiltNeonLicense,
    },
  ],
}
