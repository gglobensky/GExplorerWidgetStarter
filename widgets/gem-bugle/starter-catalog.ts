import type { SourceDisplay, SourceSection } from './model'

export type StarterSource = {
  id: string
  title: string
  publisher: string
  description: string
  feedUrl: string
  siteUrl: string
  section: SourceSection
  display: SourceDisplay
  provenance: string
  /** 0.5.0: part of the edition a new Bugle prints on its first open (North American English). */
  default?: boolean
}

/**
 * A reviewed shelf. Entries must be official HTTPS feeds and require no account or API key. 0.5.0 (Guillaume,
 * 2026-12-06): the Bugle is plug and play, so the entries marked `default` are on from the first open (offered once
 * each: one the reader removes never comes back). The others stay on the shelf. Non-feed sources are desks
 * (desks/*.ts), not subscriptions.
 */
export const STARTER_SOURCES: readonly StarterSource[] = [
  {
    id: 'npr-news',
    title: 'NPR News',
    publisher: 'NPR',
    description: 'National and world news, politics, business and culture from America’s public radio.',
    feedUrl: 'https://feeds.npr.org/1001/rss.xml',
    siteUrl: 'https://www.npr.org/sections/news/',
    section: 'auto',
    display: 'summary',
    provenance: 'Official RSS feed published by NPR.',
    default: true,
  },
  {
    id: 'pbs-newshour',
    title: 'PBS News',
    publisher: 'PBS NewsHour',
    description: 'Headlines from PBS NewsHour, ordered by date.',
    feedUrl: 'https://www.pbs.org/newshour/feeds/rss/headlines',
    siteUrl: 'https://www.pbs.org/newshour/',
    section: 'auto',
    display: 'summary',
    provenance: 'Official RSS feed listed on PBS News’ RSS page.',
    default: true,
  },
  {
    id: 'cbc-top',
    title: 'CBC News',
    publisher: 'CBC',
    description: 'Top stories from Canada’s public broadcaster.',
    // 0.5.4: CBC's lineup address (the webfeed one timed out after 30 s from GEM Shell)
    feedUrl: 'https://rss.cbc.ca/lineup/topstories.xml',
    siteUrl: 'https://www.cbc.ca/news',
    section: 'auto',
    display: 'summary',
    provenance: 'Official RSS feed published by CBC (personal, non-commercial use).',
    default: true,
  },
  {
    id: 'guardian-us',
    title: 'The Guardian US',
    publisher: 'The Guardian',
    description: 'US news from the Guardian.',
    feedUrl: 'https://www.theguardian.com/us-news/rss',
    siteUrl: 'https://www.theguardian.com/us-news',
    section: 'auto',
    display: 'summary',
    provenance: 'Official RSS feed published by the Guardian.',
    default: true,
  },
  {
    id: 'guardian-world',
    title: 'The Guardian World',
    publisher: 'The Guardian',
    description: 'International news from the Guardian.',
    feedUrl: 'https://www.theguardian.com/world/rss',
    siteUrl: 'https://www.theguardian.com/world',
    section: 'world',
    display: 'summary',
    provenance: 'Official RSS feed published by the Guardian.',
    default: true,
  },
  {
    id: 'nyt-home',
    title: 'The New York Times',
    publisher: 'The New York Times',
    description: 'The Times’ home page stories.',
    feedUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml',
    siteUrl: 'https://www.nytimes.com/',
    section: 'auto',
    display: 'summary',
    provenance: 'Official RSS feed published by the New York Times.',
    default: true,
  },
  {
    id: 'nyt-business',
    title: 'NYT Business',
    publisher: 'The New York Times',
    description: 'Business and the economy from the Times.',
    feedUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml',
    siteUrl: 'https://www.nytimes.com/section/business',
    section: 'business',
    display: 'summary',
    provenance: 'Official RSS feed published by the New York Times.',
    default: true,
  },
  {
    id: 'nyt-science',
    title: 'NYT Science',
    publisher: 'The New York Times',
    description: 'Science from the Times.',
    feedUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/Science.xml',
    siteUrl: 'https://www.nytimes.com/section/science',
    section: 'science',
    display: 'summary',
    provenance: 'Official RSS feed published by the New York Times.',
    default: true,
  },
  {
    id: 'nyt-arts',
    title: 'NYT Arts',
    publisher: 'The New York Times',
    description: 'Arts, books, film and music from the Times.',
    feedUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml',
    siteUrl: 'https://www.nytimes.com/section/arts',
    section: 'culture',
    display: 'summary',
    provenance: 'Official RSS feed published by the New York Times.',
    default: true,
  },
  {
    id: 'nyt-sports',
    title: 'NYT Sports',
    publisher: 'The New York Times',
    description: 'Sports from the Times.',
    feedUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/Sports.xml',
    siteUrl: 'https://www.nytimes.com/section/sports',
    section: 'sports',
    display: 'summary',
    provenance: 'Official RSS feed published by the New York Times.',
    default: true,
  },
  {
    id: 'ars-technica',
    title: 'Ars Technica',
    publisher: 'Ars Technica',
    description: 'Technology, science and policy news and analysis.',
    feedUrl: 'https://feeds.arstechnica.com/arstechnica/index',
    siteUrl: 'https://arstechnica.com/',
    section: 'technology',
    display: 'summary',
    provenance: 'Official RSS feed published by Ars Technica.',
    default: true,
  },
  {
    id: 'good-news-network',
    title: 'Good News Network',
    publisher: 'Good News Network',
    description: 'Positive news from the US and around the world, since 1997.',
    feedUrl: 'https://www.goodnewsnetwork.org/feed/',
    siteUrl: 'https://www.goodnewsnetwork.org/',
    section: 'brightside',
    display: 'summary',
    provenance: 'Official RSS feed published by Good News Network.',
    default: true,
  },
  {
    id: 'reasons-to-be-cheerful',
    title: 'Reasons to be Cheerful',
    publisher: 'Reasons to be Cheerful',
    description: 'A non-profit magazine on proven solutions to the world’s problems.',
    feedUrl: 'https://reasonstobecheerful.world/feed/',
    siteUrl: 'https://reasonstobecheerful.world/',
    section: 'brightside',
    display: 'summary',
    provenance: 'Official RSS feed published by Reasons to be Cheerful.',
    default: true,
  },
  {
    id: 'nasa-jpl-news',
    title: 'JPL News & Features',
    publisher: 'NASA Jet Propulsion Laboratory',
    description: 'Mission news, discoveries, and engineering dispatches from JPL.',
    feedUrl: 'https://www.jpl.nasa.gov/feeds/news/',
    siteUrl: 'https://www.jpl.nasa.gov/news/',
    section: 'science',
    display: 'summary',
    provenance: 'Official RSS feed published by NASA/JPL.',
  },
  {
    id: 'nasa-photojournal',
    title: 'NASA Photojournal',
    publisher: 'NASA Science',
    description: 'Newly published images and visual records from across the Solar System.',
    feedUrl: 'https://science.nasa.gov/feed/photojournal/latest-content/',
    siteUrl: 'https://science.nasa.gov/photojournal/',
    section: 'science',
    display: 'summary',
    provenance: 'Official RSS feed listed by NASA Science.',
  },
] as const

export function starterSource(id: string): StarterSource | undefined {
  return STARTER_SOURCES.find(source => source.id === id)
}
