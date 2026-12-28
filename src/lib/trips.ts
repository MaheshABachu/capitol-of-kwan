import type { Trip } from './db'

const DAY = 86_400_000

export const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** Whole days from one date to another. */
export const daysFrom = (from: Date, iso: string) => Math.round((+toDate(iso) - +from) / DAY)
export const lengthDays = (t: Trip) =>
  t.startOn ? Math.round((+toDate(t.endOn ?? t.startOn) - +toDate(t.startOn)) / DAY) + 1 : 0
export const norm = (s?: string) => (s ?? '').trim().toLowerCase()

export function dateRange(t: Trip) {
  if (!t.startOn) return 'No dates'
  const a = toDate(t.startOn)
  const md = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  if (!t.endOn || t.endOn === t.startOn) return md(a)
  const b = toDate(t.endOn)
  return a.getMonth() === b.getMonth() ? `${md(a)}–${b.getDate()}` : `${md(a)} – ${md(b)}`
}

/** The next trip/event that hasn't ended and isn't done or cancelled. */
export function nextTrip(trips: Trip[], today: string) {
  return trips
    .filter((t) => t.startOn && (t.endOn ?? t.startOn) >= today && t.status !== 'done' && t.status !== 'cancelled')
    .sort((a, b) => a.startOn!.localeCompare(b.startOn!))
}
