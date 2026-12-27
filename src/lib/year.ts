// The tracking year. Everything that counts "this year" uses this.
export const YEAR = 2027

const DAY = 86_400_000
export const DAYS_IN_YEAR = 365

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Where today sits in the tracking year. */
export function yearPosition(now = new Date()) {
  const start = new Date(YEAR, 0, 1)
  const end = new Date(YEAR + 1, 0, 1)
  if (now < start) {
    return { phase: 'before' as const, day: 0, daysUntilStart: Math.ceil((+start - +now) / DAY) }
  }
  if (now >= end) return { phase: 'after' as const, day: DAYS_IN_YEAR, daysUntilStart: 0 }
  return {
    phase: 'during' as const,
    day: Math.floor((+now - +start) / DAY) + 1,
    daysUntilStart: 0,
  }
}

/** True if an ISO date (YYYY-MM-DD) falls in the tracking year. */
export const inYear = (iso?: string) => !!iso && iso.startsWith(String(YEAR))

/** Count ISO dates per month of the tracking year. */
export function perMonth(dates: (string | undefined)[]) {
  const counts = Array(12).fill(0) as number[]
  for (const d of dates) if (inYear(d)) counts[Number(d!.slice(5, 7)) - 1]++
  return counts
}

/** Pace against a yearly goal: how many you "should" have by today. */
export function pace(done: number, goal: number, now = new Date()) {
  const pos = yearPosition(now)
  const expected = Math.round((goal * pos.day) / DAYS_IN_YEAR)
  const daysLeft = DAYS_IN_YEAR - pos.day
  const remaining = Math.max(goal - done, 0)
  return {
    ...pos,
    expected,
    diff: done - expected,
    remaining,
    daysLeft,
    perWeekNeeded: daysLeft > 0 ? (remaining / daysLeft) * 7 : remaining,
    perDayNeeded: daysLeft > 0 ? remaining / daysLeft : remaining,
  }
}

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

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
