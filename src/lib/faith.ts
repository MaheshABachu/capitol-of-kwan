import type { BibleBook } from '../data/bible'
import type { FastStatus } from './db'
import { todayISO } from './year'

export const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + n)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export type RamadanPlan = { start: string; days: 29 | 30 }
export type Feast = { attended: boolean; place?: string; notes?: string }
// Expected first day of Ramadan by Hijri year (astronomical estimates; the real day depends on the moon sighting).
const RAMADAN_STARTS: Record<number, string> = {
  1447: '2026-02-18',
  1448: '2027-02-08',
  1449: '2028-01-28',
  1450: '2029-01-16',
  1451: '2030-01-06',
  1452: '2030-12-26',
  1453: '2031-12-16',
  1454: '2032-12-04',
  1455: '2033-11-23',
  1456: '2034-11-12',
  1457: '2035-11-01',
}

/** The Ramadan happening now, or the next one. Each season is saved under its own key, e.g. "ramadan:1448". */
export function currentRamadan(today = todayISO()) {
  const years = Object.keys(RAMADAN_STARTS).map(Number)
  const hijri = years.find((y) => addDays(RAMADAN_STARTS[y], 30) > today) ?? years[years.length - 1]
  return { hijri, key: `ramadan:${hijri}`, fallback: { start: RAMADAN_STARTS[hijri], days: 30 } as RamadanPlan }
}

/** This calendar year's Feast of Our Lady of Guadalupe (Dec 12), saved per year. */
export function currentFeast(today = todayISO()) {
  const year = today.slice(0, 4)
  return { date: `${year}-12-12`, key: `guadalupe:${year}` }
}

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

