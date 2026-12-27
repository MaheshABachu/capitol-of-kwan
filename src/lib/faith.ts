import type { BibleBook } from '../data/bible'
import type { FastStatus } from './db'
import { YEAR } from './year'

export const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + n)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export type RamadanPlan = { start: string; days: 29 | 30 }
export type Feast = { attended: boolean; place?: string; notes?: string }
// Ramadan 1448 AH is expected to begin around Feb 8, 2027; the exact day depends on the moon sighting.
export const RAMADAN_DEFAULT: RamadanPlan = { start: `${YEAR}-02-08`, days: 30 }
export const FEAST_DATE = `${YEAR}-12-12`

/** Shared Bible math, used here and on the dashboard. */
export function bibleProgress(books: BibleBook[], read: Record<string, string>) {
  const readIn = (b: BibleBook) => {
    let n = 0
    for (let c = 1; c <= b.chapters; c++) if (read[`${b.name}:${c}`]) n++
    return n
  }
  const total = books.reduce((s, b) => s + b.chapters, 0)
  const done = books.reduce((s, b) => s + readIn(b), 0)
  const nextUnread = (count: number) => {
    const out: { book: string; chapter: number }[] = []
    for (const b of books) {
      for (let c = 1; c <= b.chapters && out.length < count; c++) if (!read[`${b.name}:${c}`]) out.push({ book: b.name, chapter: c })
      if (out.length >= count) break
    }
    return out
  }
  return { total, done, readIn, nextUnread }
}

export function cycleFast(cur?: FastStatus): FastStatus | null {
  return cur === undefined ? 'fasted' : cur === 'fasted' ? 'missed' : null
}

