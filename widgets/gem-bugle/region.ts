/** 0.5.0: the reader's region, from the system's language setting (North American English first). */
export type Region = { country: 'US' | 'CA'; locale: string }

export function readerRegion(locale?: string): Region {
  const value = locale
    ?? (typeof navigator !== 'undefined' ? navigator.language : undefined)
    ?? (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : undefined)
    ?? 'en-US'
  return { country: /[-_]CA\b/i.test(value) ? 'CA' : 'US', locale: value }
}
