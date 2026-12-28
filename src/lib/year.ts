// Date helpers. The app is all-time: nothing is tied to a particular year.
const DAY = 86_400_000

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The last 12 months, oldest first, ending with the current month. */
export function last12Months(now = new Date()) {
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { key, label: MONTHS[d.getMonth()], year: d.getFullYear() }
  })
}

/** Count ISO dates per month over the last 12 months, oldest first. */
export function perMonth(dates: (string | undefined)[], now = new Date()) {
  const months = last12Months(now)
  const idx = new Map(months.map((m, i) => [m.key, i]))
  const counts = Array(12).fill(0) as number[]
  for (const d of dates) {
    const i = d ? idx.get(d.slice(0, 7)) : undefined
    if (i !== undefined) counts[i]++
  }
  return counts
}

/** True if an ISO date falls within the last 12 months (this month and the 11 before). */
export const inLast12Months = (iso?: string, now = new Date()) => !!iso && iso.slice(0, 7) >= last12Months(now)[0].key && iso <= todayISO()

export function daysUntil(iso: string, now = new Date()) {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((+target - +today) / DAY)
}

export function formatDate(iso?: string) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

/** "Mar 4" in the current year, "Mar 4, 2026" otherwise. */
export function formatShortDate(iso?: string) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', ...(y !== new Date().getFullYear() ? { year: 'numeric' } : {}) }
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts)
}

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
