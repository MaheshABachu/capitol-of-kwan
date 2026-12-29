// Data hooks over Supabase. Every table is protected by row-level security,
// so queries only ever see the signed-in user's rows; user_id defaults to auth.uid().
import { useCallback, useEffect, useState } from 'react'
import type { MealKind, Sport } from './health'
import { supabase } from './supabase'
import { deleteWithUndo, isPendingDelete } from './undo'

/** Built-in lists, or a list someone made themselves (its id, "c-…"). */
export type Kind = 'book' | 'movie' | 'album' | 'song' | `c-${string}`
export type ItemStatus = 'todo' | 'active' | 'done' | 'dropped'

export type Item = {
  id: string
  title: string
  creator?: string
  status: ItemStatus
  startedOn?: string
  finishedOn?: string
  rating?: number
  notes?: string
  link?: string
  /** Cover URL; '' means looked up and none found. */
  image?: string
  position: number
  /** When it was added (ISO timestamp). */
  createdAt?: string
}

type ItemRow = {
  id: string
  title: string
  creator: string | null
  status: ItemStatus
  started_on: string | null
  finished_on: string | null
  rating: number | null
  notes: string | null
  link: string | null
  image: string | null
  position: number
  created_at: string
}

const ITEM_COLS = 'id,title,creator,status,started_on,finished_on,rating,notes,link,image,position,created_at'

const fromRow = (r: ItemRow): Item => ({
  id: r.id,
  title: r.title,
  creator: r.creator ?? undefined,
  status: r.status,
  startedOn: r.started_on ?? undefined,
  finishedOn: r.finished_on ?? undefined,
  rating: r.rating ?? undefined,
  notes: r.notes ?? undefined,
  link: r.link ?? undefined,
  image: r.image ?? undefined,
  position: r.position,
  createdAt: r.created_at,
})

const toRow = (p: Partial<Item>) => {
  const r: Record<string, unknown> = {}
  if ('title' in p) r.title = p.title
  if ('creator' in p) r.creator = p.creator ?? null
  if ('status' in p) r.status = p.status
  if ('startedOn' in p) r.started_on = p.startedOn ?? null
  if ('finishedOn' in p) r.finished_on = p.finishedOn ?? null
  if ('rating' in p) r.rating = p.rating ?? null
  if ('notes' in p) r.notes = p.notes ?? null
  if ('link' in p) r.link = p.link ?? null
  if ('image' in p) r.image = p.image ?? null
  if ('position' in p) r.position = p.position
  return r
}

/** Shared error state: shows the last failed write so nothing fails silently. */
function useErrors() {
  const [error, setError] = useState<string | null>(null)
  const check = useCallback((res: { error: { message: string } | null }) => {
    if (res.error) setError(res.error.message)
    return !res.error
  }, [])
  return { error, setError, check }
}

export function useListItems(kind: Kind) {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const { error, setError, check } = useErrors()

  const load = useCallback(async () => {
    const res = await supabase
      .from('list_items')
      .select(ITEM_COLS)
      .eq('kind', kind)
      .order('position')
      .order('created_at')
    if (check(res)) setItems((res.data as ItemRow[]).map(fromRow).filter((i) => !isPendingDelete(i.id)))
    setLoading(false)
  }, [kind, check])

  useEffect(() => {
    load()
  }, [load])

  const update = useCallback(
    async (id: string, patch: Partial<Item>) => {
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
      const res = await supabase.from('list_items').update(toRow(patch)).eq('id', id)
      if (!check(res)) load()
    },
    [check, load],
  )

  const add = useCallback(
    async (entries: { title: string; creator?: string; link?: string; image?: string }[]) => {
      const start = items.reduce((m, i) => Math.max(m, i.position), -1) + 1
      const rows = entries.map((e, i) => ({
        kind,
        title: e.title,
        creator: e.creator ?? null,
        link: e.link ?? null,
        image: e.image ?? null,
        position: start + i,
      }))
      const res = await supabase
        .from('list_items')
        .insert(rows)
        .select(ITEM_COLS)
      if (!check(res)) return []
      const added = (res.data as ItemRow[]).map(fromRow)
      setItems((prev) => [...prev, ...added])
      return added
    },
    [items, kind, check],
  )

  /** Removes at once, with Undo; the delete is sent when the message goes away. */
  const remove = useCallback(
    (item: Item) =>
      deleteWithUndo({
        id: item.id,
        text: `Removed “${item.title}”`,
        hide: () => setItems((prev) => prev.filter((i) => i.id !== item.id)),
        restore: () => setItems((prev) => [...prev, item].sort((a, b) => a.position - b.position)),
        commit: async () => {
          const res = await supabase.from('list_items').delete().eq('id', item.id)
          if (!check(res)) load()
        },
      }),
    [check, load],
  )

  return { items, loading, error, clearError: () => setError(null), update, add, remove }
}

/** A single per-user setting stored as JSON. */
export function useSetting<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback)
  const [loading, setLoading] = useState(true)
  /** Whether this person has ever saved the setting (false = still on the default). */
  const [saved, setSaved] = useState(false)
  const { error, check } = useErrors()

  useEffect(() => {
    let alive = true
    supabase
      .from('user_settings')
      .select('value')
      .eq('key', key)
      .maybeSingle()
      .then((res) => {
        if (!alive) return
        if (check(res) && res.data) {
          setValue(res.data.value as T)
          setSaved(true)
        }
        setLoading(false)
      })
    return () => {
      alive = false
    }
    // fallback intentionally omitted: it's a default, not a dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, check])

  const save = useCallback(
    async (next: T) => {
      setValue(next)
      setSaved(true)
      const { data } = await supabase.auth.getUser()
      if (!data.user) return
      check(await supabase.from('user_settings').upsert({ user_id: data.user.id, key, value: next }))
    },
    [key, check],
  )

  return [value, save, { loading, error, saved }] as const
}

/** Bible chapters read: key "Book:chapter" -> date read. */
export function useBibleReadings() {
  const [read, setRead] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const { error, check } = useErrors()

  const load = useCallback(async () => {
    // Up to ~1,330 rows; fetch in pages of 1000 (PostgREST default cap).
    const all: { book: string; chapter: number; read_on: string }[] = []
    for (let from = 0; ; from += 1000) {
      const res = await supabase.from('bible_readings').select('book,chapter,read_on').range(from, from + 999)
      if (!check(res)) break
      all.push(...(res.data ?? []))
      if ((res.data?.length ?? 0) < 1000) break
    }
    setRead(Object.fromEntries(all.map((r) => [`${r.book}:${r.chapter}`, r.read_on])))
    setLoading(false)
  }, [check])

  useEffect(() => {
    load()
  }, [load])

  const mark = useCallback(
    async (chapters: { book: string; chapter: number }[], readOn: string) => {
      if (!chapters.length) return
      setRead((prev) => {
        const next = { ...prev }
        for (const c of chapters) next[`${c.book}:${c.chapter}`] = readOn
        return next
      })
      const { data } = await supabase.auth.getUser()
      if (!data.user) return
      const res = await supabase
        .from('bible_readings')
        .upsert(chapters.map((c) => ({ user_id: data.user!.id, book: c.book, chapter: c.chapter, read_on: readOn })))
      if (!check(res)) load()
    },
    [check, load],
  )

  const unmark = useCallback(
    async (book: string, chapters: number[]) => {
      if (!chapters.length) return
      setRead((prev) => {
        const next = { ...prev }
        for (const c of chapters) delete next[`${book}:${c}`]
        return next
      })
      const res = await supabase.from('bible_readings').delete().eq('book', book).in('chapter', chapters)
      if (!check(res)) load()
    },
    [check, load],
  )

  return { read, loading, error, mark, unmark }
}

export type FastStatus = 'fasted' | 'missed'

export function useFastDays() {
  const [days, setDays] = useState<Record<string, FastStatus>>({})
  const [loading, setLoading] = useState(true)
  const { error, check } = useErrors()

  const load = useCallback(async () => {
    const res = await supabase.from('fast_days').select('day,status')
    if (check(res)) setDays(Object.fromEntries((res.data ?? []).map((r) => [r.day, r.status as FastStatus])))
    setLoading(false)
  }, [check])

  useEffect(() => {
    load()
  }, [load])

  const set = useCallback(
    async (day: string, status: FastStatus | null) => {
      setDays((prev) => {
        const next = { ...prev }
        if (status) next[day] = status
        else delete next[day]
        return next
      })
      const { data } = await supabase.auth.getUser()
      if (!data.user) return
      const res = status
        ? await supabase.from('fast_days').upsert({ user_id: data.user.id, day, status })
        : await supabase.from('fast_days').delete().eq('day', day)
      if (!check(res)) load()
    },
    [check, load],
  )

  return { days, loading, error, set }
}

/* ---------------- Trips ---------------- */

/** What kind of event. 'event' is the catch-all ("Other"). See EVENT_TYPES in lib/trips.ts. */
export type TripKind = 'trip' | 'concert' | 'sports' | 'show' | 'festival' | 'party' | 'birthday' | 'holiday' | 'event'
export type TripStatus = 'idea' | 'planned' | 'booked' | 'done' | 'cancelled'

export type Trip = {
  id: string
  kind: TripKind
  title: string
  place?: string
  country?: string
  startOn?: string
  endOn?: string
  status: TripStatus
  notes?: string
}

type TripRow = {
  id: string
  kind: TripKind
  title: string
  place: string | null
  country: string | null
  start_on: string | null
  end_on: string | null
  status: TripStatus
  notes: string | null
}

const TRIP_COLS = 'id,kind,title,place,country,start_on,end_on,status,notes'

const tripFromRow = (r: TripRow): Trip => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  place: r.place ?? undefined,
  country: r.country ?? undefined,
  startOn: r.start_on ?? undefined,
  endOn: r.end_on ?? undefined,
  status: r.status,
  notes: r.notes ?? undefined,
})

const tripToRow = (p: Partial<Trip>) => {
  const r: Record<string, unknown> = {}
  if ('kind' in p) r.kind = p.kind
  if ('title' in p) r.title = p.title
  if ('place' in p) r.place = p.place ?? null
  if ('country' in p) r.country = p.country ?? null
  if ('startOn' in p) r.start_on = p.startOn ?? null
  if ('endOn' in p) r.end_on = p.endOn ?? null
  if ('status' in p) r.status = p.status
  if ('notes' in p) r.notes = p.notes ?? null
  return r
}

const byStart = (a: Trip, b: Trip) => (a.startOn ?? '9999').localeCompare(b.startOn ?? '9999')

export function useTrips() {
  const [trips, setTrips] = useState<Trip[]>([])
  const [loading, setLoading] = useState(true)
  const { error, setError, check } = useErrors()

  const load = useCallback(async () => {
    const res = await supabase.from('trips').select(TRIP_COLS).order('start_on', { nullsFirst: false })
    if (check(res)) setTrips((res.data as TripRow[]).map(tripFromRow).filter((t) => !isPendingDelete(t.id)))
    setLoading(false)
  }, [check])

  useEffect(() => {
    load()
  }, [load])

  const add = useCallback(
    async (entries: (Omit<Trip, 'id' | 'status'> & { status?: TripStatus })[]) => {
      const res = await supabase.from('trips').insert(entries.map(tripToRow)).select(TRIP_COLS)
      if (check(res)) setTrips((prev) => [...prev, ...(res.data as TripRow[]).map(tripFromRow)].sort(byStart))
    },
    [check],
  )

  const update = useCallback(
    async (id: string, patch: Partial<Trip>) => {
      setTrips((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)).sort(byStart))
      const res = await supabase.from('trips').update(tripToRow(patch)).eq('id', id)
      if (!check(res)) load()
    },
    [check, load],
  )

  const remove = useCallback(
    (trip: Trip) =>
      deleteWithUndo({
        id: trip.id,
        text: `Removed “${trip.title}”`,
        hide: () => setTrips((prev) => prev.filter((t) => t.id !== trip.id)),
        restore: () => setTrips((prev) => [...prev, trip].sort(byStart)),
        commit: async () => {
          const res = await supabase.from('trips').delete().eq('id', trip.id)
          if (!check(res)) load()
        },
      }),
    [check, load],
  )

  return { trips, loading, error, clearError: () => setError(null), add, update, remove }
}

/* ---------------- Habits ---------------- */

/** Which logged workouts keep a habit automatically: one sport, or any workout. */
export type HabitWorkout = Sport | 'any'

export type Habit = { id: string; name: string; icon?: string; position: number; archived: boolean; workout?: HabitWorkout }

type HabitRow = { id: string; name: string; icon: string | null; position: number; archived: boolean; workout: HabitWorkout | null }

const HABIT_COLS = 'id,name,icon,position,archived,workout'
const habitFromRow = (r: HabitRow): Habit => ({
  id: r.id,
  name: r.name,
  icon: r.icon ?? undefined,
  position: r.position,
  archived: r.archived,
  workout: r.workout ?? undefined,
})

/** Habits plus every day each was kept: checks[habitId] = set of ISO days. */
export function useHabits() {
  const [habits, setHabits] = useState<Habit[]>([])
  const [checks, setChecks] = useState<Record<string, Set<string>>>({})
  const [loading, setLoading] = useState(true)
  const { error, setError, check } = useErrors()

  const load = useCallback(async () => {
    const res = await supabase.from('habits').select(HABIT_COLS).order('position').order('created_at')
    if (check(res)) setHabits((res.data as HabitRow[]).map(habitFromRow).filter((h) => !isPendingDelete(h.id)))
    const all: { habit_id: string; day: string }[] = []
    for (let from = 0; ; from += 1000) {
      const page = await supabase.from('habit_checks').select('habit_id,day').order('day').range(from, from + 999)
      if (!check(page)) break
      all.push(...(page.data ?? []))
      if ((page.data?.length ?? 0) < 1000) break
    }
    const next: Record<string, Set<string>> = {}
    for (const c of all) (next[c.habit_id] ??= new Set()).add(c.day)
    setChecks(next)
    setLoading(false)
  }, [check])

  useEffect(() => {
    load()
  }, [load])

  const add = useCallback(
    async (entries: { name: string; icon?: string; workout?: HabitWorkout }[]) => {
      const start = habits.reduce((m, h) => Math.max(m, h.position), -1) + 1
      const res = await supabase
        .from('habits')
        .insert(entries.map((e, i) => ({ name: e.name, icon: e.icon ?? null, workout: e.workout ?? null, position: start + i })))
        .select(HABIT_COLS)
      if (check(res)) setHabits((prev) => [...prev, ...(res.data as HabitRow[]).map(habitFromRow)])
    },
    [habits, check],
  )

  const update = useCallback(
    async (id: string, patch: Partial<Omit<Habit, 'id'>>) => {
      setHabits((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)).sort((a, b) => a.position - b.position))
      const row: Record<string, unknown> = { ...patch }
      if ('icon' in patch) row.icon = patch.icon ?? null
      if ('workout' in patch) row.workout = patch.workout ?? null
      const res = await supabase.from('habits').update(row).eq('id', id)
      if (!check(res)) load()
    },
    [check, load],
  )

  /** Deletes with Undo; its check-ins come back too, since nothing is deleted until the message goes. */
  const remove = useCallback(
    (habit: Habit) =>
      deleteWithUndo({
        id: habit.id,
        text: `Deleted “${habit.name}”`,
        hide: () => setHabits((prev) => prev.filter((h) => h.id !== habit.id)),
        restore: () => setHabits((prev) => [...prev, habit].sort((a, b) => a.position - b.position)),
        commit: async () => {
          const res = await supabase.from('habits').delete().eq('id', habit.id)
          if (!check(res)) load()
        },
      }),
    [check, load],
  )

  const setKept = useCallback(
    async (habitId: string, day: string, on: boolean) => {
      setChecks((prev) => {
        const s = new Set(prev[habitId])
        if (on) s.add(day)
        else s.delete(day)
        return { ...prev, [habitId]: s }
      })
      const { data } = await supabase.auth.getUser()
      if (!data.user) return
      const res = on
        ? await supabase.from('habit_checks').upsert({ user_id: data.user.id, habit_id: habitId, day })
        : await supabase.from('habit_checks').delete().eq('habit_id', habitId).eq('day', day)
      if (!check(res)) load()
    },
    [check, load],
  )

  const toggle = useCallback((habitId: string, day: string) => setKept(habitId, day, !checks[habitId]?.has(day)), [checks, setKept])

  /** A workout was logged: keep every habit linked to that sport (or to any workout) for that day. Returns their names. */
  const keepForWorkout = useCallback(
    (sport: Sport, day: string) => {
      const linked = habits.filter((h) => !h.archived && (h.workout === 'any' || h.workout === sport) && !checks[h.id]?.has(day))
      for (const h of linked) setKept(h.id, day, true)
      return linked.map((h) => h.name)
    },
    [habits, checks, setKept],
  )

  return { habits, checks, loading, error, clearError: () => setError(null), add, update, remove, toggle, keepForWorkout }
}

/* ---------------- Workouts ---------------- */

/** One lift in a gym session. Weight is in the unit the person chose (lb or kg). */
export type Exercise = { name: string; sets?: number; reps?: number; weight?: number }

export type Workout = { id: string; day: string; sport: Sport; minutes?: number; distance?: number; notes?: string; exercises?: Exercise[] }

type WorkoutRow = {
  id: string
  day: string
  sport: Sport
  minutes: number | null
  distance: number | string | null
  notes: string | null
  exercises: Exercise[] | null
}

const WORKOUT_COLS = 'id,day,sport,minutes,distance,notes,exercises'
const workoutFromRow = (r: WorkoutRow): Workout => ({
  id: r.id,
  day: r.day,
  sport: r.sport,
  minutes: r.minutes ?? undefined,
  distance: r.distance == null ? undefined : Number(r.distance),
  notes: r.notes ?? undefined,
  exercises: r.exercises?.length ? r.exercises : undefined,
})
const byDayDesc = (a: Workout, b: Workout) => b.day.localeCompare(a.day)

export function useWorkouts() {
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [loading, setLoading] = useState(true)
  const { error, setError, check } = useErrors()

  const load = useCallback(async () => {
    const res = await supabase.from('workouts').select(WORKOUT_COLS).order('day', { ascending: false }).order('created_at', { ascending: false }).limit(2000)
    if (check(res)) setWorkouts((res.data as WorkoutRow[]).map(workoutFromRow).filter((w) => !isPendingDelete(w.id)))
    setLoading(false)
  }, [check])

  useEffect(() => {
    load()
  }, [load])

  const add = useCallback(
    async (w: Omit<Workout, 'id'>) => {
      const res = await supabase
        .from('workouts')
        .insert({
          day: w.day,
          sport: w.sport,
          minutes: w.minutes ?? null,
          distance: w.distance ?? null,
          notes: w.notes ?? null,
          exercises: w.exercises?.length ? w.exercises : null,
        })
        .select(WORKOUT_COLS)
      if (check(res)) setWorkouts((prev) => [...(res.data as WorkoutRow[]).map(workoutFromRow), ...prev].sort(byDayDesc))
      return !res.error
    },
    [check],
  )

  const remove = useCallback(
    (w: Workout, label: string) =>
      deleteWithUndo({
        id: w.id,
        text: `Deleted ${label}`,
        hide: () => setWorkouts((prev) => prev.filter((x) => x.id !== w.id)),
        restore: () => setWorkouts((prev) => [...prev, w].sort(byDayDesc)),
        commit: async () => {
          const res = await supabase.from('workouts').delete().eq('id', w.id)
          if (!check(res)) load()
        },
      }),
    [check, load],
  )

  return { workouts, loading, error, clearError: () => setError(null), add, remove }
}

/* ---------------- Meals ---------------- */

/** Something eaten. Calories are left out when they aren't known; protein, carbs and fat are in grams. */
export type Meal = { id: string; day: string; meal: MealKind; name: string; calories?: number; protein?: number; carbs?: number; fat?: number; /** The numbers are Claude's guess. */ estimated?: boolean; createdAt: string }

type MealRow = { id: string; day: string; meal: MealKind; name: string; calories: number | null; protein: number | null; carbs: number | null; fat: number | null; estimated: boolean; created_at: string }

const MEAL_COLS = 'id,day,meal,name,calories,protein,carbs,fat,estimated,created_at'
const mealFromRow = (r: MealRow): Meal => ({
  id: r.id,
  day: r.day,
  meal: r.meal,
  name: r.name,
  calories: r.calories ?? undefined,
  protein: r.protein ?? undefined,
  carbs: r.carbs ?? undefined,
  fat: r.fat ?? undefined,
  estimated: r.estimated,
  createdAt: r.created_at,
})
const newestMeal = (a: Meal, b: Meal) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)

/** Meals, newest first. `since` limits them to that day onward. */
export function useMeals(since?: string) {
  const [meals, setMeals] = useState<Meal[]>([])
  const [loading, setLoading] = useState(true)
  const { error, check } = useErrors()

  const load = useCallback(async () => {
    const all: MealRow[] = []
    for (let from = 0; ; from += 1000) {
      let q = supabase.from('meals').select(MEAL_COLS)
      if (since) q = q.gte('day', since)
      const page = await q.order('day', { ascending: false }).order('created_at', { ascending: false }).order('id').range(from, from + 999)
      if (!check(page)) break
      all.push(...((page.data ?? []) as MealRow[]))
      if ((page.data?.length ?? 0) < 1000) break
    }
    setMeals(all.map(mealFromRow).filter((m) => !isPendingDelete(m.id)))
    setLoading(false)
  }, [since, check])

  useEffect(() => {
    load()
  }, [load])

  const add = useCallback(
    async (m: Omit<Meal, 'id' | 'createdAt'>) => {
      const res = await supabase
        .from('meals')
        .insert({ day: m.day, meal: m.meal, name: m.name, calories: m.calories ?? null, protein: m.protein ?? null, carbs: m.carbs ?? null, fat: m.fat ?? null })
        .select(MEAL_COLS)
      if (check(res)) setMeals((prev) => [...(res.data as MealRow[]).map(mealFromRow), ...prev].sort(newestMeal))
      return !res.error
    },
    [check],
  )

  const remove = useCallback(
    (m: Meal) =>
      deleteWithUndo({
        id: m.id,
        text: `Deleted “${m.name}”`,
        hide: () => setMeals((prev) => prev.filter((x) => x.id !== m.id)),
        restore: () => setMeals((prev) => [...prev, m].sort(newestMeal)),
        commit: async () => {
          const res = await supabase.from('meals').delete().eq('id', m.id)
          if (!check(res)) load()
        },
      }),
    [check, load],
  )

  return { meals, loading, error, add, remove }
}
