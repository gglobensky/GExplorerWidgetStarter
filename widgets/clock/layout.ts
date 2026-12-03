export type ClockTab = 'clock' | 'calendar' | 'timers' | 'stopwatch'
export type ClockSize = 's' | 'm' | 'l'

export type ClockLayout = {
  size: ClockSize
  pages: Record<ClockTab, boolean>
  compactCalendar: boolean
  richTimeTools: boolean
  compactStyledTimer: boolean
  timersPerPage: number
}

/**
 * 0.15.0 (2026-11-30): the clock's size classes, given to GEM Shell (entry.ts sizes): s when either side is below
 * 170 x 110, l when both reach 420 x 270 (px at 100 % text). GEM Shell computes the size (useGemContext().size): the
 * clock's JS, CSS and skins read that one.
 */
export const CLOCK_SIZES = { s: { below: { width: 170, height: 110 } }, l: { from: { width: 420, height: 270 } } }

/** The clock's own decisions from its box and GEM Shell's size class (0.15.0: <size> given, no longer computed here). */
export function clockLayout(width: number, height: number, size: ClockSize): ClockLayout {
  return {
    size,
    pages: {
      clock: true,
      calendar: width >= 150 && height >= 72,
      timers: width >= 250 && height >= 125,
      stopwatch: width >= 150 && height >= 80,
    },
    compactCalendar: size !== 'l' && width >= 280 && height >= 145,
    richTimeTools: size === 'l' && width >= 460 && height >= 330,
    compactStyledTimer: size === 'm' && width >= 380 && height >= 175,
    timersPerPage: height < 380 ? 2 : height < 540 ? 4 : 6,
  }
}
