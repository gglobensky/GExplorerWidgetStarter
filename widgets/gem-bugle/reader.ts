import type { Ref } from 'vue'

// 0.6.0 (design batch C): reading a story in the Bugle, in a web surface (sdk.web()). The shelf's publishers are
// declared (entry.ts, asked together once); any other site (a GDELT outlet, a feed the reader added) is asked for by
// addDomain, right after the reader's click.

/** The sites the Bugle shows pages from without asking each time (each with its subdomains). */
export const WEB_DOMAINS = [
  'npr.org', 'pbs.org', 'cbc.ca', 'theguardian.com', 'nytimes.com', 'arstechnica.com',
  'goodnewsnetwork.org', 'reasonstobecheerful.world', 'wikipedia.org', 'wikimedia.org', 'ycombinator.com', 'nasa.gov',
] as const

// Public suffixes of two labels the Bugle's readers meet: only where GEM Shell's sdk.web().siteOf() is absent (older
// shells; 0.19.0: GEM Shell carries the whole Public Suffix List and names the site as it asks about it)
const TWO_LABEL_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'org.nz', 'co.jp', 'or.jp',
  'com.br', 'com.mx', 'com.ar', 'co.in', 'co.za', 'com.sg', 'com.hk', 'com.tr', 'co.kr', 'com.cn', 'qc.ca', 'on.ca',
])

/**
 * The site a page belongs to (its registrable domain: news.bbc.co.uk → bbc.co.uk), or undefined. CHANGED (0.19.0):
 * GEM Shell's `siteOf` when given (sdk.web().siteOf: the Public Suffix List, and the very site addDomain asks for).
 */
export function siteDomain(url: string, siteOf?: (url: string) => string | null): string | undefined {
  if (siteOf) return siteOf(url) ?? undefined
  let host: string
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined
    host = u.hostname.toLowerCase().replace(/\.$/, '')
  } catch { return undefined }
  if (!host.includes('.') || /^\d+(\.\d+){3}$/.test(host) || host.includes(':')) return undefined
  const labels = host.split('.')
  const two = labels.slice(-2).join('.')
  return TWO_LABEL_SUFFIXES.has(two) && labels.length >= 3 ? labels.slice(-3).join('.') : two
}

/** Whether a site is one the Bugle declares (asked once, together). */
export function declared(domain: string): boolean {
  return (WEB_DOMAINS as readonly string[]).some(d => domain === d || domain.endsWith(`.${d}`))
}

/** The key of a story the reader opened (read marks): the same as a story's id. */
export function storyKey(item: { sourceId: string; id: string }): string {
  return `${item.sourceId}:${item.id}`
}

export function webReasonText(reason: string): string {
  switch (reason) {
    case 'declined': return 'You chose not to show this site’s pages in the Bugle.'
    case 'not-allowed': return 'The Bugle may not show this site’s pages yet.'
    case 'no-gesture': return 'The site has to be allowed right after a click.'
    case 'bad-argument': return 'That address can’t be shown here.'
    default: return 'The page couldn’t be shown here.'
  }
}

/**
 * 0.6.0: the stories the reader opened, and the ones new since the Bugle last opened (provided to the cards).
 * 0.27.0: inking, the stories an edition just brought (held a moment: the skin's `inked`, motion.ts).
 */
export type BugleMarks = { read: Ref<Set<string>>; fresh: Ref<Set<string>>; inking?: Ref<Set<string>> }
