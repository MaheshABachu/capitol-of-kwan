import { addDays } from './faith'
import { daysUntil } from './year'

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

/** New accounts start with no races; add your own on the Health page. */
export const RACES_DEFAULT: Race[] = []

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

/** Ideas offered to a new account; people pick the ones they want. */
// `workout`: logging that kind of workout keeps the habit for the day on its own.
export const STARTER_HABITS: { name: string; icon: string; workout?: Sport | 'any' }[] = [
  { name: 'Exercise', icon: 'fitness_center', workout: 'any' },
  { name: 'Walk', icon: 'directions_walk', workout: 'walk' },
  { name: 'Read', icon: 'menu_book' },
  { name: 'Drink water', icon: 'water_drop' },
  { name: 'Sleep by 11', icon: 'bedtime' },
  { name: 'Journal', icon: 'edit_note' },
  { name: 'Stretch', icon: 'self_improvement', workout: 'yoga' },
  { name: 'Meditate or pray', icon: 'spa' },
  { name: 'Practice an instrument', icon: 'music_note' },
  { name: 'Learn a language', icon: 'translate' },
  { name: 'Skincare', icon: 'face' },
  { name: 'No phone in bed', icon: 'phonelink_off' },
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

/* ---------------- Meals ---------------- */

export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export const MEALS: { id: MealKind; label: string; icon: string }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: 'bakery_dining' },
  { id: 'lunch', label: 'Lunch', icon: 'lunch_dining' },
  { id: 'dinner', label: 'Dinner', icon: 'dinner_dining' },
  { id: 'snack', label: 'Snack', icon: 'nutrition' },
]

/** The meal someone is most likely logging at this hour. */
export const mealForHour = (h: number): MealKind => (h >= 4 && h < 11 ? 'breakfast' : h >= 11 && h < 15 ? 'lunch' : h >= 17 && h < 22 ? 'dinner' : 'snack')

/** Setting key: calories a day to aim for (null = no goal). */
export const CALORIE_GOAL = 'health:calorie-goal'

export const sumCalories = (list: { calories?: number }[]) => list.reduce((n, m) => n + (m.calories ?? 0), 0)

/* ---------------- Training log ---------------- */

export type Sport = 'walk' | 'run' | 'bike' | 'swim' | 'lift' | 'yoga' | 'other'

export const SPORTS: { id: Sport; label: string; icon: string; unit?: string }[] = [
  { id: 'walk', label: 'Walk', icon: 'directions_walk', unit: 'mi' },
  { id: 'run', label: 'Run', icon: 'directions_run', unit: 'mi' },
  { id: 'bike', label: 'Bike', icon: 'directions_bike', unit: 'mi' },
  { id: 'swim', label: 'Swim', icon: 'pool', unit: 'yd' },
  { id: 'lift', label: 'Lift', icon: 'fitness_center' },
  { id: 'yoga', label: 'Yoga / stretch', icon: 'self_improvement' },
  { id: 'other', label: 'Other', icon: 'sports' },
]

/** Monday of the week that holds this date. */
export function weekStart(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7
  return addDays(iso, -dow)
}

export const formatMinutes = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m` : `${min}m`)
