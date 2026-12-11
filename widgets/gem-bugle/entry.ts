import Widget from './Widget.vue'
// 0.15.0: the chess engine off GEM Shell's page (sdk.workers(); the starter bundles the module into this string)
import engine from './chess-worker.ts?gem-worker'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
  api: '1.0',
  id: 'gem-bugle',
  icon,   // NEW (2026-12-11): a picture the widget ships
  version: '0.28.0',   // 0.28.0 (2026-12-07; claude/widget-moments-design.md): fresh ink and the solved glows are moments GEM Shell holds (sdk.ui().moment: the stories a refresh brought by their keys, a game's card when it's solved); the Bugle keeps no timer of its own. 0.27.0 (2026-12-07; claude/gem-bugle-conversion-design.md §5, batch C4): the paper's quiet motion, the skin's: the stories an edition just brought come up out of faint grey once (inked), the nameplate's ink breathes while the paper is printing, a game's frame glows a moment when it's just solved (the sudoku, the chess puzzle, Typeset, the ladder, the cryptogram); Newsprint the same. 0.26.0 (2026-12-07; claude/gem-bugle-conversion-design.md, batch C3): the scores' look is the skin's (a league's heading, a game on now, over or put off, the winner, the clock, Today | Yesterday), in the paper's ink and accent; Sources and the team picker on GEM Shell's controls (their own buttons, fields and chips gone; the main actions GEM Shell's primary buttons); the old chess feature file gone. 0.25.6 (2026-12-07, Guillaume): the picture opened large on the paper's sheet for real (GEM Shell drew its frame outside the skin's reach: fixed there), in its own colours (no newsprint cast). 0.25.5 (2026-12-07, Guillaume): a picture opened large in the skin's look, not the theme's: GEM Shell's dialog wears the Bugle's skin (its new popover skin slots, same day): a sheet of the paper, its title under a double rule, the caption in the paper's type, a story's photo printed as the skin prints them (Newsprint's cast). 0.25.4 (2026-12-07, Guillaume): a story's picture cropped around its focus, the faces in it (else its busiest part), as GEM Shell finds it (mediaImageCreate's focus, same day); it was cut at its centre, a player's face lost. 0.25.3 (2026-12-07): with GEM Shell's new skin abilities: captions and bylines in Newsreader's real italic (a second face of the family, skin-assets/Newsreader-Italic.ttf), the photos' newsprint cast a skin's filter (story-photo: sepia and contrast), the Bright Side's inner double frame an outline inside its edge; Newsprint built over the default (@base default). 0.25.2 (2026-12-07, Guillaume): the word ladder's first rung closed at the top. 0.25.1 (2026-12-07): the struck-out wrong letters and answers drawn by the skin (GEM Shell's text-decoration: line-through, same day), the ladder's thick ends as one side's width. 0.25.0 (2026-12-07; claude/gem-bugle-conversion-design.md, batch C2): the games' look is the skin's too: the sudoku, the chess board, its squares and pieces, Typeset's tiles and keys, the ladder, the cryptogram, trivia's answers and dots (their meaning colours, Right, In the word, Check, on the Skins page and in Customize); what the reader writes in them (the sudoku's digits, Typeset's letters, the ladder's word, the cryptogram's guesses) in Caveat, a pencil on newsprint; the skin's states shared across the games (16 a widget). 0.24.6 (2026-12-07, Guillaume): the paper's highlights (a game on now, the score day chosen, the chess board's marks, the games' focus) in the skin's accent, not the theme's (the theme's green on Newsprint's cream was hard to read); Newsprint's paper handled (a thumb smudge, a soft crease, an uneven tone, a smear of ink, placed apart on left and right pages) and a coffee ring on its desk, seen beside the closed paper. 0.24.5 (2026-12-07, Guillaume): turning from a page alone (the front page, a last page), the new page on the desk's side stays hidden until the turning page lands on it (it showed at once, through the desk). 0.24.4 (2026-12-07, Guillaume): the Newsprint skin (skins/newsprint.skin.css): cream newsprint and black ink on a dark wooden desk whatever the theme, its own fonts (the blackletter nameplate); a turning page's copy lies on a sheet of the paper's colour, so the next page never shows through it whatever the skin paints. 0.24.3 (2026-12-07, Guillaume): turning to the front page (or a last page alone), the turn lands with it at its side of the open paper, and it slides to the centre after; the new pages go in only once the turning copies are on screen (the page behind showed for a moment); globalThis.__bugleTurnDebug = true logs a turn's steps. 0.24.2 (2026-12-07, Guillaume): a page alone (the front page, a last page) slides to its side of the open paper before a page turns from it, and back to the centre after one turns to it, so the turn is a page of the spread; the turning page's back is the paper's while in the air, the page it becomes showing only as it lands (it looked see-through), and nothing of it flashes before the turn starts. 0.24.1 (2026-12-07, Guillaume): a page turns as a page does: the page turned peels from its lower corner over the new ones, its back folding over (in a spread, landing as the page on the other side), instead of the whole spread swinging (page-curl.ts); the stories' and the compact headlines' own backgrounds gone again (they showed the browser's white); on a narrow page the nameplate has its row, sized to fit, with Sources and Refresh under it; the sports ear's two teams stacked. 0.24.0 (2026-12-07; claude/gem-bugle-conversion-design.md, batch C1, Guillaume): the paper's look is a GEM Shell skin, its default skin (Widget.vue's <style skin>), so a skin can change the desk, the paper and its tone, the rules, the masthead, the stories, the inside page and the reader; its colours (paper, newsprint tone, ink, rules, desk, accent) on the Skins page and in Customize; the fonts carried with it, the same on every system: Newsreader for the paper (Production Type, made for reading news on screen), the nameplate in blackletter (UnifrakturMaguntia), Caveat for the games' handwriting (all SIL OFL 1.1). 0.23.1 (2026-12-07, Guillaume): the chess page's two boards told apart: a switch above them, Against the Bugle | On Lichess (with how many Lichess games wait on your move), one board at a time, each kept where it was while the other shows; the reader's choice kept; the front page's line opens the Lichess side. 0.23.0 (2026-12-07; the features design's E2, Guillaume: correspondence in the Bugle, live games for a dedicated chess widget that would one day provide Lichess to the Bugle): the reader's Lichess correspondence games on the chess page (lichess.ts, LichessGames.vue: the reader's move first, the opponent, the time left; a game opened shows its exact position, read from Lichess; a move chosen on the board, then sent, with the piece to promote to), asked with the edition and every 3 minutes while the chess page is open; the front page's quiet line "Your move in 2 Lichess games"; Lichess's fair play kept: the Bugle's engine never touches these games. 0.22.0 (2026-12-07; claude/sign-in-api-design.md): the reader's Lichess account on the chess page, through GEM Shell's new "Sign in with…" (entry.ts signIns.lichess: OAuth with PKCE, Lichess's unregistered public client; the reader signs in on lichess.org in their own browser, GEM Shell keeps the token, the Bugle never sees it); the account's name shown, Sign out (revoked at Lichess). Its games come next. 0.21.0 (2026-12-07, Guillaume): the CFL on the scores page, from the CFL's own scoreboard ticker's data (cflscoreboard.cfl.ca: its season's rounds and games, no key; its robots.txt disallows nothing): today's games and yesterday's results like the other leagues, live quarters with the clock, halftime, finals with the winner; its season file (about 300 KB) asked again only when its checksum changes or on a new day; a setting like the other leagues (on), its teams in the picker. 0.20.1 (2026-12-07, Guillaume): your teams picked in the Bugle: with none set the sports ear asks ("Pick a team"), and "Your teams" on the scores page opens the same picker (every NHL, MLB, NFL, NBA and MLS team, searched by name or city; each pick saved at once in the setting); a team's name compared without its punctuation or a club's trailing FC (D.C. United, Atlanta United FC). 0.20.0 (2026-12-07): the front page's ears beside the nameplate (ears.ts): the weather on the left (the place's temperature, its sky and the day's high and low, from Open-Meteo, every 30 minutes with the edition; the place a setting, else the reader's city asked of GEM Shell with a click on the ear: Geolocation, after the click, with consent; °F in the US, °C elsewhere unless chosen), the sports on the right (from the scores the Bugle keeps, no request of its own: the reader's teams first, a game on now, tonight's, last night's result; else a game on now or last night's first result; a click opens the scores); on a wide page, a setting turns them off. 0.19.0 (2026-12-06): a story's site named by GEM Shell (sdk.web().siteOf: the Public Suffix List, the very site the reader is asked about), the Bugle's own 24 suffixes only on older shells. 0.18.0 (2026-12-06, design batch B; Guillaume): the daily serial: a public-domain novel an instalment a day (about 1,500 words; a missed day waits, earlier instalments stay readable), A Christmas Carol first, then the list (serial.ts); each book fetched once from Project Gutenberg's PGLAF mirror (never gutenberg.org itself, its terms), its HTML edition with its illustrations, else its plain text, its licence header and footer left out, kept while it runs (serial-v1); laid over as many pages as it needs (the page flow); a setting turns it off. A picture clicked opens large (a story's, Wikipedia's, a strip, an illustration: GEM Shell's centred popover over a dimmed page, a larger copy from the image cache; a click toggles actual size). 0.17.0 (2026-12-06, design batch B): trivia: ten questions a day from the Open Trivia Database (CC BY-SA 4.0, credited on the page and in the colophon with the licence linked), one at a time on a page of its own, each answer kept (right in green with a check, a wrong pick struck through with the right one shown), the day's score; asked once a day and kept with the answers (trivia-v1); on by default, a setting turns it off. 0.16.0 (2026-12-06, design batch B): the funny pages: today's xkcd and a classic from its archive (the same one for every reader that day; interactive strips passed over), their title text under them, asked once a day and kept (funnies-v1), pictures through GEM Shell's image cache; on by default, a setting turns them off. 0.15.1 (2026-12-06, Guillaume): a new layout never moves the pages on screen: taken at once only when they'd stay exactly as they are, else on the next page turn (a page jumped while the reader was on it, the section and score pages being laid out). 0.15.0 (2026-12-06, Guillaume): the chess engine in a worker (GEM Shell's sdk.workers(), entry.ts compute): the board stays responsive while the Bugle thinks, and the stronger opponents come back (Strong, Expert); on the page as before where GEM Shell has no workers (Casual, Club player). 0.14.0 (2026-12-06, Guillaume): the section pages on the page flow (a busy desk runs on to another page, its heading again, instead of leaving stories out; one column's worth centred); clippings (Clip in the reader, the Clippings pages newest first, Unclip; at most 200, kept in clippings-v1); the flow's measuring shared (flow-vue.ts). 0.13.3 (2026-12-06, Guillaume): a section page with one desk centres it on a wide page. 0.13.2 (2026-12-06, Guillaume): the inside page never scrolls (two columns as tall as what they hold, its lists showing the lines that fit; the Bright Side no longer stretched to two rows, which looked like room for a missing picture); a page alone in the spread view (the front page, a last page without its pair) centred on the desk. 0.13.1 (2026-12-06): the scores layout can't loop: a page's size read from the paper stage (never 0), the same sheet never taken twice, and the measuring stops if sheets keep coming (release froze, out of memory). 0.13.0 (2026-12-06, Guillaume): the scores laid over as many pages as a night needs (flow.ts: blocks measured on a hidden page and packed, a league's heading repeated where it carries on, at most 4 pages); Today | Yesterday on the scores (the reader's choice holds for the day; otherwise yesterday's results in the morning and today's games once they start or from noon); the reader stays on their page when the count changes. 0.12.2 (2026-12-06, Guillaume): sports on two facing pages: the stories with more room, the scores on a page of their own that never scrolls (yesterday's results give way first, and each day says how many it shows). 0.12.1 (2026-12-06): ESPN's scores a day per request (it refuses a date range); Wikipedia's Api-User-Agent names GEM Shell's contact address. 0.12.0 (2026-12-06, Guillaume): the sports page: the sports desk's stories beside the scores, today's games and yesterday's results for the NHL and MLB (the leagues' own public APIs), the NFL, the NBA and MLS (ESPN's public scoreboard); each league chosen in settings; every 2 minutes while a game is on and the page is open; a game opens its page in the reader. 0.11.0 (2026-12-06): Typeset, the word ladder and the cryptogram each on a page of its own (the cryptogram fell below the page); "The Bugle's settings" opens GEM Shell's settings page on daily chess (settings().open, GEM Shell 2026-12-06). 0.10.0 (2026-12-06): the cryptogram on the word games page (the day's proverb in a letter-for-letter code made from the date; hints; the day's guesses kept); "Turn on daily chess" on the Diversions page (settings().set), and a link to the Bugle's settings page where GEM Shell can open it (settings().open, a proposal). 0.9.0 (2026-12-06): the word ladder beside Typeset (page "Word games"): from one word to another a letter at a time, made offline from the date (par 4 or 5 through common words; a way shown on request; the day's steps kept); Typeset's marks in fixed colours with a shape each (the absent ones looked like hits in a green theme) and a legend. 0.8.0 (2026-12-06, design batch B, the daily word): Typeset, a page of its own: five letters, six tries, the same word for everyone each day, made offline from the date; the words from SCOWL (wordlist-english, generated into words5.ts); typed on the keyboard or on its keys; the day's guesses kept. 0.7.0 (2026-12-06, design batch B, chess): the daily puzzle on chess.js's rules (legal moves only, their squares marked, any mating move counts, the side to play and the last move shown); a game against the Bugle on a page of its own (js-chess-engine, Casual or Club player, take back, new game as White or Black, kept between sessions); today's crossword (the Guardian's free Quick crossword, in the reader). 0.6.0 (2026-12-06, design batch C): stories open in the Bugle (ArticleReader: a web surface over the paper, both pages when spread, recoloured to the theme; a strip above it with Back, the story and Open in browser; Esc goes back); the shelf's publishers are Web domains asked together, other sites asked when their story is first opened; read stories step back, new ones since the last open say "New". 0.5.5 (2026-12-06): feeds are asked for with a feed reader's Accept and Accept-Language (CBC held header-less requests until they timed out). 0.5.4 (2026-12-06): GDELT's resting isn't a failure (its last request and its wait kept with the edition, so a restart doesn't ask again; Sources says when it asks next); CBC's lineup feed (the webfeed address timed out); Positive News retired from the defaults (it refuses GEM Shell: HTTP 403), removed from Bugles that had it as added. 0.5.3 (2026-12-06): a source that fails in passing (no answer, timed out, a server's 5xx) is tried once more 4 s later; feeds wait 32 s (GEM Shell's own limit is 30 s; was 20 s); when every source failed the same way the front page says why once. 0.5.2 (2026-12-06, Guillaume): the sections take pages of their own, two desks a page, each with its lead, its picture and excerpts; lists show the stories that fit whole (FitList), with more room between them; a picture's place shows while it comes or when it couldn't be had; feeds' pictures found in their full content and at their largest; GDELT asked once (was twice) and at most every 20 minutes, waiting 15 after a 429; every source that didn't answer named on the front page. 0.5.1 (2026-12-06): the Media capability (stories' pictures: sdk.mediaImageCreate is under it; without it no picture showed). 0.5.0 (2026-12-06, Guillaume: claude/gem-bugle-features-design.md, batch A): plug and play: built-in desks (Wikipedia's day, GDELT's world press, Hacker News) and a North American shelf of official feeds, on from the first open (each default offered once); every source fetched at once (4 at a time) and the edition kept, so the Bugle opens printed; the front page by importance (stories grouped across outlets, ranked by coverage, Wikipedia and Hacker News, freshness); the Bright Side (one good news a day, kept for the day) and Wikipedia's day on the page after the front; pictures through GEM Shell's image cache; two pages spread open on the desk when wide (closed on the front page), one page at a time when narrower; full height in a hub; the layout from GEM Shell's context (useGemContext). 0.4.3 (2026-11-16): the feeds found are GEM Shell's tab strip (← / →, sideways scroll). 0.4.2 (2026-11-14): GEM Shell's colours and fonts (the page itself never fades). 0.4.1 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
  license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,
  // 0.15.0: run off the page by sdk.workers().open('engine') (chess-worker.ts: bestMove)
  compute: { engine },
  about: `# The GEM Bugle

A personal daily newspaper, ready from the first open: official news feeds, Wikipedia's day and the world's press, ranked by how widely each story is covered, with one good news every day and locally generated daily diversions.

Every source is credited beside its stories and in the Bugle's colophon. The default sources can be paused or removed, and the reader can add any publication's feed.`,

  credits: [
    {
      name: 'Wikipedia',
      url: 'https://en.wikipedia.org/',
      text: 'In the news, the featured article, the picture of the day, on this day and most read come from Wikipedia’s daily feed. Texts are available under CC BY-SA 4.0; pictures under their own licences, credited beside them. The Wikimedia Foundation is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'The GDELT Project',
      url: 'https://www.gdeltproject.org/',
      text: 'The world’s press coverage that ranks the front page comes from the GDELT DOC 2.0 API: headlines, links and outlets only. GDELT is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'Hacker News',
      url: 'https://news.ycombinator.com/',
      text: 'Technology stories and their points come from Hacker News’ search API (Algolia). Y Combinator is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'NASA',
      url: 'https://www.nasa.gov/',
      text: 'The optional starter shelf links to official NASA Science feeds. NASA is not affiliated with or endorsing GEM Bugle; stories and media remain credited to their stated sources.',
    },
    {
      name: 'NASA Jet Propulsion Laboratory',
      url: 'https://www.jpl.nasa.gov/',
      text: 'The optional starter shelf links to JPL’s official news RSS feed. JPL is managed for NASA by Caltech and is not affiliated with or endorsing GEM Bugle.',
    },
    // 0.20.0: the weather ear
    {
      name: 'Open-Meteo',
      url: 'https://open-meteo.com/',
      text: 'The weather beside the nameplate comes from Open-Meteo’s forecast and place search, under CC BY 4.0. Open-Meteo is not affiliated with or endorsing GEM Bugle.',
    },
    // 0.18.0: the daily serial
    {
      name: 'Project Gutenberg',
      url: 'https://www.gutenberg.org/',
      text: 'The daily serial reads public-domain books from Project Gutenberg (each fetched once from its PGLAF mirror, gutenberg.pglaf.org), the eBook\'s number shown with each instalment. Project Gutenberg is not affiliated with or endorsing GEM Bugle.',
    },
    // 0.17.0: trivia
    {
      name: 'Open Trivia Database',
      url: 'https://opentdb.com/',
      text: 'The trivia questions come from the Open Trivia Database (opentdb.com), shown as they are, under the Creative Commons Attribution-ShareAlike 4.0 International License (https://creativecommons.org/licenses/by-sa/4.0/). The Open Trivia Database is not affiliated with or endorsing GEM Bugle.',
    },
    // 0.16.0: the funny pages
    {
      name: 'xkcd',
      url: 'https://xkcd.com/',
      text: 'The funny pages show xkcd by Randall Munroe, under the Creative Commons Attribution-NonCommercial 2.5 License (https://xkcd.com/license.html), each strip linked to its page on xkcd.com. Randall Munroe is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'NHL',
      url: 'https://www.nhl.com/',
      text: 'NHL scores come from the NHL’s public web API (api-web.nhle.com). NHL and the NHL Shield are registered trademarks of the National Hockey League, which is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'MLB',
      url: 'https://www.mlb.com/',
      text: 'MLB scores come from MLB’s public Stats API (statsapi.mlb.com), © MLB Advanced Media, L.P., shown for the reader’s individual, non-commercial use. Major League Baseball is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'ESPN',
      url: 'https://www.espn.com/',
      text: 'NFL, NBA and MLS scores come from ESPN’s public scoreboard. ESPN and the leagues are not affiliated with or endorsing GEM Bugle.',
    },
    // 0.21.0
    {
      name: 'The Canadian Football League',
      url: 'https://www.cfl.ca/',
      text: 'CFL scores come from the CFL’s own scoreboard (cflscoreboard.cfl.ca). The CFL is not affiliated with or endorsing GEM Bugle.',
    },
    {
      name: 'SCOWL (Spell Checker Oriented Word Lists)',
      url: 'http://wordlist.aspell.net/',
      text: 'Typeset’s words come from SCOWL, Copyright 2000-2016 by Kevin Atkinson and others, through the wordlist-english package. Permission to use, copy, modify, distribute and sell these word lists, the associated scripts, the output created from the scripts, and its documentation for any purpose is hereby granted without fee, provided that the above copyright notice appears in all copies and that both that copyright notice and this permission notice appear in supporting documentation. Kevin Atkinson makes no representations about the suitability of this array for any purpose. It is provided "as is" without express or implied warranty.',
    },
    {
      name: 'chess.js',
      url: 'https://github.com/jhlywa/chess.js',
      text: 'The rules of chess (legal moves, check, mate and draws) are chess.js by Jeff Hlywa, under the BSD 2-Clause licence.',
    },
    {
      name: 'js-chess-engine',
      url: 'https://github.com/josefjadrny/js-chess-engine',
      text: 'The Bugle’s chess opponent is js-chess-engine by Josef Jadrný, under the MIT licence.',
    },
    {
      name: 'Lichess',
      url: 'https://lichess.org/',
      text: 'The optional Daily chess feature uses the public Lichess daily-puzzle API. Lichess publishes its puzzle collection in the public domain and is not affiliated with or endorsing GEM Bugle.',
    },
  ],

  contexts: {
    // 0.5.0: px (cells deprecated), no maximum: a Bugle can take a hub's whole height. Two pages spread open from
    // 760 px wide; under 390 x 185 the compact edition.
    grid: {
      minSize: { width: 300, height: 180 },
      defaultSize: { width: '60%', height: '100%' },
    },
    sidebar: { minHeight: 170 },
    toolbar: { width: 360 },
  },

  defaults: {
    data: {},
    view: { page: 0 },
  },

  // 0.22.0 (2026-12-07): "Sign in with Lichess" (GEM Shell's sign-in API; claude/sign-in-api-design.md). Lichess takes
  // unregistered public clients (PKCE, S256); its tokens last about a year, with no refresh token; DELETE /api/token
  // revokes one.
  signIns: {
    lichess: {
      label: 'Lichess',
      authorize: 'https://lichess.org/oauth',
      token: 'https://lichess.org/api/token',
      revoke: { url: 'https://lichess.org/api/token', method: 'DELETE' },
      clientId: 'gem-bugle',
      scopes: ['board:play'],
      scopeLabels: { 'board:play': 'play your games' },
      hosts: ['lichess.org'],
    },
  },

  settings: {
    fields: [
      { key: 'refreshMinutes', type: 'number', label: 'Refresh every', unit: 'minutes', min: 10, max: 240, step: 10, slider: true, default: 30 },
      { key: 'showDiversions', type: 'toggle', label: 'Include the diversions page', default: true },
      // 0.16.0
      { key: 'funnies', type: 'toggle', label: 'The funny pages (xkcd)', default: true, hint: 'Asks xkcd.com once a day for its newest strip and a classic from its archive, and keeps them for the day.' },
      // 0.18.0
      { key: 'serial', type: 'toggle', label: 'The daily serial (Project Gutenberg)', default: true, hint: 'A public-domain novel an instalment a day. Each book is fetched once from Project Gutenberg\'s mirror and kept while it runs.' },
      // 0.17.0
      { key: 'trivia', type: 'toggle', label: 'Trivia (Open Trivia Database)', default: true, hint: 'Asks opentdb.com once a day for ten questions, and keeps them with your answers for the day.' },
      { key: 'dailyChess', type: 'toggle', label: 'Fetch the Lichess daily chess puzzle', default: false, hint: 'Optional. Contacts lichess.org once per edition and keeps the puzzle locally for the day.' },
      { key: 'pageAnimation', type: 'toggle', label: 'Animate page turns', default: true, hint: 'Reduced-motion system preferences always take precedence.' },
      // 0.20.0: the front page's ears
      { key: 'ears', type: 'toggle', label: 'Weather and sports beside the nameplate', default: true, hint: 'Two small boxes on the front page, when it is wide enough.' },
      { key: 'weatherPlace', type: 'text', label: 'Weather for', maxLength: 80, placeholder: 'Your city (click the weather ear to find it)', default: '', hint: 'A city, and its region or country if there are several: “Portland, Maine”. Empty: the city GEM Shell gives the Bugle when you click the weather ear.' },
      { key: 'weatherUnit', type: 'choice', label: 'Temperatures in', default: 'auto', choices: [{ value: 'auto', label: 'Your region’s (°F in the US, °C elsewhere)' }, { value: 'C', label: 'Celsius' }, { value: 'F', label: 'Fahrenheit' }] },
      { key: 'myTeams', type: 'text', label: 'Your teams', maxLength: 160, placeholder: 'Canadiens, Blue Jays', default: '', hint: 'Their game is the sports ear’s first: on now, tonight, or last night’s result. A team’s name, city or abbreviation, separated by commas.' },
      // 0.12.0: the sports page's leagues
      { key: 'scoresNhl', type: 'toggle', label: 'NHL', default: true },
      { key: 'scoresMlb', type: 'toggle', label: 'MLB', default: true },
      { key: 'scoresNfl', type: 'toggle', label: 'NFL', default: true },
      { key: 'scoresNba', type: 'toggle', label: 'NBA', default: true },
      { key: 'scoresMls', type: 'toggle', label: 'MLS', default: true },
      // 0.21.0
      { key: 'scoresCfl', type: 'toggle', label: 'CFL', default: true, hint: 'From the CFL’s own scoreboard. The season runs from late May to the Grey Cup in November.' },
      { key: 'refreshNow', type: 'action', label: 'Refresh now', buttonLabel: 'Fetch every enabled source', whenClosed: 'queue' },
    ],
    groups: [
      { title: 'Edition', keys: ['showDiversions', 'pageAnimation'] },
      { title: 'Front page', description: 'The weather comes from Open-Meteo; the sports from the scores the Bugle already keeps.', keys: ['ears', 'weatherPlace', 'weatherUnit', 'myTeams'] },
      { title: 'Scores', description: 'Today’s games and yesterday’s results on the sports page, from the NHL’s and MLB’s public APIs, ESPN’s public scoreboard and the CFL’s own scoreboard.', keys: ['scoresNhl', 'scoresMlb', 'scoresNfl', 'scoresNba', 'scoresMls', 'scoresCfl'] },
      { title: 'Diversions', description: 'Sudoku and the word games are made locally from the date. The funny pages and the trivia ask xkcd.com and opentdb.com once a day; the serial fetches each book once from Project Gutenberg\'s mirror; the Lichess puzzle is opt-in.', keys: ['funnies', 'trivia', 'serial', 'dailyChess'] },
      { title: 'Sources', description: 'Pause, remove and add publications from the Sources button on the front page.', keys: ['refreshMinutes', 'refreshNow'] },
    ],
  },

  capabilities: [
    { cap: 'Network', reason: 'Reads the news sources of your edition (official feeds, Wikipedia, GDELT, Hacker News), the sports scores (NHL, MLB, ESPN, CFL), the weather (Open-Meteo), the funny pages (xkcd), the trivia (Open Trivia Database), the daily serial’s books (Project Gutenberg’s mirror), their pictures, and the daily features you enable.' },
    // 0.5.1: the stories' pictures go through GEM Shell's image cache (sdk.mediaImageCreate is part of Media)
    { cap: 'Media', reason: 'Keeps the pictures of your stories in the Bugle’s image cache, so they show without loading the web in the page.' },
    // 0.6.0: stories read in the Bugle. The shelf's publishers asked together once; any other site when its story is
    // first opened (addDomain, after the click)
    // (the same list as reader.ts WEB_DOMAINS; tests/reader.test.ts checks it)
    {
      cap: 'Web',
      reason: 'Shows the stories you open, as their publishers serve them, inside the Bugle.',
      domains: ['npr.org', 'pbs.org', 'cbc.ca', 'theguardian.com', 'nytimes.com', 'arstechnica.com', 'goodnewsnetwork.org', 'reasonstobecheerful.world', 'wikipedia.org', 'wikimedia.org', 'ycombinator.com', 'nasa.gov'],
      userAdded: true,
      together: true,
    },
    // 0.20.0: the weather ear's city, only when the reader clicks it (GEM Shell gives the city, never this computer's position)
    { cap: 'Geolocation', reason: 'Finds the city you are in for the weather on the front page, when you click the weather box.' },
    { cap: 'Read', reason: 'Imports an OPML subscription list only after the reader chooses a file.' },
    { cap: 'Write', reason: 'Exports the reader’s subscriptions as an OPML file at a location they choose.' },
  ],
}
