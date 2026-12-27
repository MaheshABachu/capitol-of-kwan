import { addDays } from './faith'
import { YEAR, daysUntil } from './year'

/* ---------------- Races & shows ---------------- */

export type RaceKind = 'tri' | 'run' | 'show'

export type Race = {
  id: string
  kind: RaceKind
  name: string
  date?: string
  /** Goal finish time as h:mm:ss, for timed races. */
  goal?: string
  /** Actual finish time as h:mm:ss, or a placing for a show. */
  result?: string
  distanceMi?: number
  done: boolean
  notes?: string
}

export const HALF_MI = 13.1094
export const FULL_MI = 26.2188

// From the 2027 Goals doc. The half and the marathon have no race picked yet.
export const RACES_DEFAULT: Race[] = [
  { id: 'tri', kind: 'tri', name: 'Latitude 29.2 Triathlon', date: `${YEAR}-05-02`, done: false },
  { id: 'half', kind: 'run', name: 'Half marathon', goal: '2:00:00', distanceMi: HALF_MI, done: false },
  { id: 'full', kind: 'run', name: 'Marathon', goal: '4:30:00', distanceMi: FULL_MI, done: false },
  { id: 'show', kind: 'show', name: 'San Jose Bodybuilding Show', date: `${YEAR}-12-04`, done: false },
]

export const RACE_ICON: Record<RaceKind, string> = { tri: 'pool', run: 'directions_run', show: 'fitness_center' }

/** Common build-up lengths, used to say when training should start. */
export function prepWeeks(r: Race) {
  if (r.kind === 'show') return 16
  if (r.kind === 'tri') return 12
  return (r.distanceMi ?? 0) > 20 ? 18 : 12
}

/** "1:59:30" or "59:30" -> seconds. Undefined if it doesn't parse. */
export function parseTime(s?: string) {
  if (!s) return undefined
  const parts = s.trim().split(':').map(Number)
  if (!parts.length || parts.length > 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined
  return parts.reduce((t, n) => t * 60 + n, 0)
}

export function formatClock(sec: number) {
  const s = Math.round(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

/** Pace for a goal time over a distance: per mile and per km. */
export function goalPace(goal?: string, miles?: number) {
  const t = parseTime(goal)
  if (!t || !miles) return undefined
  return { perMi: formatClock(t / miles), perKm: formatClock(t / (miles * 1.609344)) }
}

export function raceCountdown(r: Race) {
  if (!r.date) return undefined
  const days = daysUntil(r.date)
  const prep = prepWeeks(r)
  return { days, weeks: Math.ceil(days / 7), prep, prepStart: addDays(r.date, -prep * 7), inPrep: days > 0 && days <= prep * 7 }
}

/** Upcoming races sorted by date; undated ones last. */
export function upcomingRaces(races: Race[]) {
  return races
    .filter((r) => !r.done)
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
}

/* ---------------- Habits ---------------- */

export const STARTER_HABITS: { name: string; icon: string }[] = [
  { name: 'Train', icon: 'fitness_center' },
  { name: 'Read the Bible', icon: 'auto_stories' },
  { name: 'Pray', icon: 'self_improvement' },
  { name: 'Spanish', icon: 'translate' },
  { name: 'Telugu', icon: 'translate' },
  { name: 'Chess puzzles', icon: 'psychology' },
  { name: 'Guitar practice', icon: 'queue_music' },
]

/** Days kept in a row, ending today, or yesterday if today isn't checked yet. */
export function currentStreak(days: Set<string>, today: string) {
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function bestStreak(days: Set<string>) {
  const sorted = [...days].sort()
  let best = 0
  let run = 0
  let prev = ''
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Share of the last n days (including today) that were kept. */
export function keptRate(days: Set<string>, today: string, n = 30) {
  let k = 0
  for (let i = 0; i < n; i++) if (days.has(addDays(today, -i))) k++
  return k / n
}

export const lastNDays = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))

/* ---------------- Training log ---------------- */

export type Sport = 'swim' | 'bike' | 'run' | 'lift' | 'other'

export const SPORTS: { id: Sport; label: string; icon: string; unit?: string }[] = [
  { id: 'swim', label: 'Swim', icon: 'pool', unit: 'yd' },
  { id: 'bike', label: 'Bike', icon: 'directions_bike', unit: 'mi' },
  { id: 'run', label: 'Run', icon: 'directions_run', unit: 'mi' },
  { id: 'lift', label: 'Lift', icon: 'fitness_center' },
  { id: 'other', label: 'Other', icon: 'sports' },
]

/** Monday of the week that holds this date. */
export function weekStart(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7
  return addDays(iso, -dow)
}

export const formatMinutes = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m` : `${min}m`)
