// widgets/weather/moon.ts
//
// NEW (1.6.0, 2026-11-28): the moon's phase from the date alone (no network, no location): the mean synodic month
// counted from a known new moon. Within about half a day of the real phase (the real moon runs up to ~14 hours ahead
// of or behind the mean one), which is enough for a drawing and a name. Drawn for the northern hemisphere (lit on the
// right while waxing); the southern view is the same drawing mirrored (later).

/** The mean synodic month, in days. */
export const SYNODIC_DAYS = 29.530588853
/** A new moon: 2000-01-06 18:14 UTC. */
export const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)
const DAY_MS = 86_400_000

export type MoonPhaseName =
  | 'new' | 'waxing-crescent' | 'first-quarter' | 'waxing-gibbous'
  | 'full' | 'waning-gibbous' | 'last-quarter' | 'waning-crescent'

export type MoonPhase = {
  /** Where in the month: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter (0 <= phase < 1). */
  phase: number
  /** Days since the last new moon. */
  age: number
  /** The lit fraction of the disc, 0 to 1. */
  illumination: number
  waxing: boolean
  name: MoonPhaseName
  /** The name as shown ('Waxing gibbous'). */
  label: string
}

const NAMES: readonly MoonPhaseName[] = [
  'new', 'waxing-crescent', 'first-quarter', 'waxing-gibbous', 'full', 'waning-gibbous', 'last-quarter', 'waning-crescent',
]
const LABELS: Record<MoonPhaseName, string> = {
  'new': 'New moon', 'waxing-crescent': 'Waxing crescent', 'first-quarter': 'First quarter', 'waxing-gibbous': 'Waxing gibbous',
  'full': 'Full moon', 'waning-gibbous': 'Waning gibbous', 'last-quarter': 'Last quarter', 'waning-crescent': 'Waning crescent',
}

/** The moon at <time> (ms since the epoch; now by default). */
export function moonPhase(time: number = Date.now()): MoonPhase {
  const months = (time - KNOWN_NEW_MOON) / DAY_MS / SYNODIC_DAYS
  const phase = ((months % 1) + 1) % 1
  const name = NAMES[Math.floor(phase * 8 + 0.5) % 8]
  return {
    phase,
    age: phase * SYNODIC_DAYS,
    illumination: (1 - Math.cos(2 * Math.PI * phase)) / 2,
    waxing: phase < 0.5,
    name,
    label: LABELS[name],
  }
}

/**
 * The lit part of a disc of radius <r> centred in a <size> square (an SVG path), northern view: the limb on the lit
 * side, then back along the terminator (an ellipse as wide as the cosine of the phase).
 */
export function moonLitPath(phase: number, size = 100, r = 46): string {
  const c = size / 2
  const k = Math.cos(2 * Math.PI * phase)
  const waxing = phase < 0.5
  const rx = Math.abs(k) * r
  // In SVG (y down) sweep 1 turns clockwise: top → right → bottom for the waxing limb
  const limbSweep = waxing ? 1 : 0
  // The terminator bulges toward the lit limb for a crescent (k > 0), away from it for a gibbous moon
  const termSweep = waxing === (k > 0) ? 0 : 1
  const f = (n: number) => Number(n.toFixed(3))
  return `M ${f(c)} ${f(c - r)} A ${f(r)} ${f(r)} 0 0 ${limbSweep} ${f(c)} ${f(c + r)} A ${f(rx)} ${f(r)} 0 0 ${termSweep} ${f(c)} ${f(c - r)} Z`
}
