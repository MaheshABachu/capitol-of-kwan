// The Capitol of Kwan MCP tools. Every query runs through a Supabase client that carries the
// caller's own access token, so row-level security limits each user to their own rows.
// There are deliberately no delete tools: deleting stays in the app.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { findCover, lookups } from '../../src/lib/lookup.js'

const KINDS = ['book', 'movie', 'album', 'song'] as const
const STATUSES = ['todo', 'active', 'done', 'dropped'] as const
const SPORTS = ['walk', 'run', 'bike', 'swim', 'lift', 'yoga', 'other'] as const
/** A built-in list, or the id ("c-…") of a list the user made. */
type Kind = (typeof KINDS)[number] | `c-${string}`

const LIST_NAME: Record<(typeof KINDS)[number], string> = { book: 'Books', movie: 'Movies', album: 'Albums', song: 'Guitar songs' }
type CustomList = { id: `c-${string}`; name: string }

const listArg = z
  .string()
  .min(1)
  .max(60)
  .describe('book, movie, album or song (guitar), or the name of one of the user\'s own lists (see get_overview)')

/** Built-in kinds, plus the user's own lists by id and by name. */
async function listsFor(db: SupabaseClient) {
  const custom = (await setting<CustomList[]>(db, 'custom_lists')) ?? []
  const name = (k: string) => LIST_NAME[k as keyof typeof LIST_NAME] ?? custom.find((c) => c.id === k)?.name ?? k
  const resolve = (arg: string): Kind | undefined => {
    if ((KINDS as readonly string[]).includes(arg)) return arg as Kind
    const q = norm(arg)
    const alias: Record<string, Kind> = { books: 'book', movies: 'movie', films: 'movie', albums: 'album', music: 'album', songs: 'song', guitar: 'song', 'guitar songs': 'song' }
    return alias[q] ?? custom.find((c) => c.id === arg || norm(c.name) === q)?.id
  }
  return { custom, name, resolve, all: [...KINDS, ...custom.map((c) => c.id)] as Kind[] }
}
const ITEM_COLS = 'id,kind,title,creator,status,started_on,finished_on,rating,notes,link,position'

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .describe("The user's local date as YYYY-MM-DD. Pass it: the server's clock is UTC.")

const today = () => new Date().toISOString().slice(0, 10)
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const norm = (t?: string | null) =>
  (t ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/^(the|a|an) /, '').replace(/[^a-z0-9]+/g, ' ').trim()

const ok = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 1) }] })
const fail = (message: string) => ({ content: [{ type: 'text' as const, text: message }], isError: true })

type Row = { id: string; kind: Kind; title: string; creator: string | null; status: string; started_on: string | null; finished_on: string | null; rating: number | null; notes: string | null; link: string | null; position: number }

/** Compact item for tool results; drops empty fields. */
const show = (r: Row) =>
  Object.fromEntries(
    Object.entries({ id: r.id, list: r.kind, title: r.title, creator: r.creator, status: r.status, started: r.started_on, finished: r.finished_on, rating: r.rating, notes: r.notes }).filter(
      ([, v]) => v !== null && v !== undefined && v !== '',
    ),
  )

async function setting<T>(db: SupabaseClient, key: string): Promise<T | undefined> {
  const { data } = await db.from('user_settings').select('value').eq('key', key).maybeSingle()
  return (data?.value as T | undefined) ?? undefined
}

/** Consecutive checked days ending today (or yesterday, if today isn't checked yet). */
function streak(days: Set<string>, day: string) {
  let d = days.has(day) ? day : addDays(day, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

async function habitsFor(db: SupabaseClient, day: string) {
  const [h, c] = await Promise.all([
    db.from('habits').select('id,name').eq('archived', false).order('position'),
    db.from('habit_checks').select('habit_id,day').gte('day', addDays(day, -400)).lte('day', day),
  ])
  if (h.error) throw new Error(h.error.message)
  if (c.error) throw new Error(c.error.message)
  const byHabit = new Map<string, Set<string>>()
  for (const r of c.data ?? []) {
    if (!byHabit.has(r.habit_id)) byHabit.set(r.habit_id, new Set())
    byHabit.get(r.habit_id)!.add(r.day)
  }
  return (h.data ?? []).map((x) => {
    const days = byHabit.get(x.id) ?? new Set<string>()
    return { id: x.id as string, name: x.name as string, done: days.has(day), streak: streak(days, day) }
  })
}

type Race = { id: string; kind: string; name: string; date?: string; goal?: string; result?: string; done: boolean }

export function buildServer(db: SupabaseClient, userId: string) {
  const server = new McpServer({ name: 'capitol-of-kwan', version: '1.0.0' })

  server.registerTool(
    'get_overview',
    {
      title: 'Overview',
      description: "Summary of the user's tracker: done and in-progress counts on each list (all-time), today's habits, and upcoming races.",
      inputSchema: { date: isoDate.optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ date }) => {
      const day = date ?? today()
      const { data, error } = await db.from('list_items').select('kind,status')
      if (error) return fail(error.message)
      const L = await listsFor(db)
      const lists = L.all.map((k) => {
          const rows = (data ?? []).filter((r) => r.kind === k)
          if (!rows.length && !k.startsWith('c-')) return null
          return { list: L.name(k), done: rows.filter((r) => r.status === 'done').length, inProgress: rows.filter((r) => r.status === 'active').length, total: rows.length }
        })
      const races = await upcoming(db, day)
      return ok({ date: day, lists: lists.filter(Boolean), habitsToday: await habitsFor(db, day), upcomingRaces: races })
    },
  )

  server.registerTool(
    'find_items',
    {
      title: 'Find items on my lists',
      description: "Search the user's own books, movies, albums, guitar songs and lists they made. Use it to get an item's id before updating it.",
      inputSchema: {
        list: listArg.optional().describe('Which list; omit for all. book, movie, album, song, or the name of one of their own lists'),
        query: z.string().max(200).optional().describe('Words in the title or creator'),
        status: z.enum(STATUSES).optional().describe('todo = not started, active = in progress, done, dropped'),
        limit: z.number().int().min(1).max(100).default(25),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ list, query, status, limit }) => {
      const L = await listsFor(db)
      const kind = list ? L.resolve(list) : undefined
      if (list && !kind) return fail(`No list called "${list}". Lists: ${L.all.map(L.name).join(', ')}.`)
      let q = db.from('list_items').select(ITEM_COLS).order('kind').order('position')
      if (kind) q = q.eq('kind', kind)
      if (status) q = q.eq('status', status)
      const { data, error } = await q
      if (error) return fail(error.message)
      const words = norm(query).split(' ').filter(Boolean)
      const rows = (data as Row[]).filter((r) => words.every((w) => norm(`${r.title} ${r.creator}`).includes(w)))
      return ok({ count: rows.length, items: rows.slice(0, limit).map((r) => ({ ...show(r), list: L.name(r.kind) })) })
    },
  )

  server.registerTool(
    'search_catalog',
    {
      title: 'Look up a title',
      description: 'Search public catalogs (Open Library, Wikipedia, Apple Music) for a book, movie, album or song, to get the exact title, creator and year before adding it.',
      inputSchema: { list: z.enum(['book', 'movie', 'album', 'song']), query: z.string().min(1).max(200) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ list, query }) => {
      const l = lookups[list]!
      try {
        const results = await l.search(query, AbortSignal.timeout(6000))
        return ok({ source: l.source, results: results.map(({ title, creator, year, detail }) => ({ title, creator, year, detail })) })
      } catch (e) {
        return fail(`${l.source} search failed: ${(e as Error).message}`)
      }
    },
  )

  server.registerTool(
    'add_to_list',
    {
      title: 'Add to a list',
      description:
        'Add a book, movie, album or guitar song, or an entry on one of the user\'s own lists. For a movie, a year in parentheses helps find the right poster, e.g. "Heat (1995)". Skips titles already on the list.',
      inputSchema: {
        list: listArg,
        title: z.string().min(1).max(500),
        creator: z.string().max(300).optional().describe('Author, director or artist'),
        status: z.enum(STATUSES).default('todo'),
      },
    },
    async ({ list: listName, title, creator, status }) => {
      const L = await listsFor(db)
      const list = L.resolve(listName)
      if (!list) return fail(`No list called "${listName}". Lists: ${L.all.map(L.name).join(', ')}. New lists are made in the app.`)
      const { data, error } = await db.from('list_items').select('title,position').eq('kind', list)
      if (error) return fail(error.message)
      const t = norm(title.replace(/\s*\(\d{4}\)\s*$/, ''))
      const dup = (data ?? []).find((r) => norm(r.title.replace(/\s*\(\d{4}\)\s*$/, '')) === t)
      if (dup) return ok({ added: false, reason: `"${dup.title}" is already on the ${L.name(list)} list.` })
      let image: string | undefined
      if (lookups[list]) image = await findCover(list, title, creator, AbortSignal.timeout(5000)).catch(() => undefined)
      const position = (data ?? []).reduce((m, r) => Math.max(m, r.position), -1) + 1
      const row = {
        kind: list,
        title,
        creator: creator ?? null,
        status,
        position,
        image: image ?? null,
        started_on: status === 'active' || status === 'done' ? today() : null,
        finished_on: status === 'done' ? today() : null,
      }
      const res = await db.from('list_items').insert(row).select(ITEM_COLS).single()
      if (res.error) return fail(res.error.message)
      return ok({ added: true, list: L.name(list), item: show(res.data as Row), cover: image ? 'found' : lookups[list] ? 'none yet' : undefined })
    },
  )

  server.registerTool(
    'update_item',
    {
      title: 'Update a list item',
      description: 'Change an item\'s status, rating or notes. Get its id from find_items first. Marking it done sets the finish date to today unless one is given.',
      inputSchema: {
        id: z.string().uuid(),
        status: z.enum(STATUSES).optional(),
        rating: z.number().int().min(1).max(5).optional().describe('1 to 5 stars'),
        notes: z.string().max(10000).optional().describe('Replaces the existing notes'),
        finished_on: isoDate.optional(),
        started_on: isoDate.optional(),
      },
      annotations: { idempotentHint: true },
    },
    async ({ id, status, rating, notes, finished_on, started_on }) => {
      const cur = await db.from('list_items').select(ITEM_COLS).eq('id', id).maybeSingle()
      if (cur.error) return fail(cur.error.message)
      if (!cur.data) return fail('No item with that id on your lists.')
      const was = cur.data as Row
      const patch: Record<string, unknown> = {}
      if (status) patch.status = status
      if (rating !== undefined) patch.rating = rating
      if (notes !== undefined) patch.notes = notes
      if (started_on) patch.started_on = started_on
      if (finished_on) patch.finished_on = finished_on
      if ((status === 'active' || status === 'done') && !was.started_on && !started_on) patch.started_on = finished_on ?? today()
      if (status === 'done' && !finished_on && !was.finished_on) patch.finished_on = today()
      if (!Object.keys(patch).length) return fail('Nothing to change.')
      const res = await db.from('list_items').update(patch).eq('id', id).select(ITEM_COLS).single()
      if (res.error) return fail(res.error.message)
      return ok({ updated: show(res.data as Row) })
    },
  )

  server.registerTool(
    'list_habits',
    {
      title: 'Habits',
      description: "The user's habits for a day: whether each is checked off, and its current streak.",
      inputSchema: { date: isoDate.optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ date }) => {
      const day = date ?? today()
      try {
        const habits = await habitsFor(db, day)
        return ok({ date: day, habits: habits.length ? habits : 'No habits set up yet. Add them on the Habits page.' })
      } catch (e) {
        return fail((e as Error).message)
      }
    },
  )

  server.registerTool(
    'check_habit',
    {
      title: 'Check off a habit',
      description: 'Mark one of the user\'s habits done (or not done) for a day. Match by habit name; call list_habits if unsure of the names.',
      inputSchema: {
        habit: z.string().min(1).max(100).describe('Habit name, or its id'),
        date: isoDate.optional(),
        done: z.boolean().default(true),
      },
      annotations: { idempotentHint: true },
    },
    async ({ habit, date, done }) => {
      const day = date ?? today()
      const { data, error } = await db.from('habits').select('id,name').eq('archived', false)
      if (error) return fail(error.message)
      const q = norm(habit)
      const all = data ?? []
      const match = all.find((h) => h.id === habit) ?? all.find((h) => norm(h.name) === q) ?? all.filter((h) => norm(h.name).includes(q)).at(0)
      if (!match) return fail(`No habit called "${habit}". Habits: ${all.map((h) => h.name).join(', ') || 'none yet'}.`)
      const res = done
        ? await db.from('habit_checks').upsert({ user_id: userId, habit_id: match.id, day }, { onConflict: 'user_id,habit_id,day', ignoreDuplicates: true })
        : await db.from('habit_checks').delete().eq('habit_id', match.id).eq('day', day)
      if (res.error) return fail(res.error.message)
      const after = (await habitsFor(db, day)).find((h) => h.id === match.id)
      return ok({ habit: match.name, date: day, done, streak: after?.streak ?? 0 })
    },
  )

  server.registerTool(
    'log_workout',
    {
      title: 'Log a workout',
      description:
        'Record a training session: sport, minutes, optional distance in miles, and for lifting the exercises with sets, reps and weight (no minutes). For a drop set, add "(drop set)" after the exercise name. Habits the user linked to that sport (or to any workout) are ticked for the day.',
      inputSchema: {
        sport: z.enum(SPORTS),
        minutes: z.number().int().min(1).max(1440).optional(),
        distance_mi: z.number().min(0).max(99999).optional().describe('Miles (for a swim, convert yards or meters to miles)'),
        exercises: z
          .array(
            z.object({
              name: z.string().min(1).max(80),
              sets: z.number().int().min(1).max(100).optional(),
              reps: z.number().int().min(1).max(1000).optional(),
              weight: z.number().min(0).max(5000).optional().describe("In the user's unit (lb unless they say kg)"),
            }),
          )
          .max(30)
          .optional(),
        notes: z.string().max(2000).optional(),
        date: isoDate.optional(),
      },
    },
    async ({ sport, minutes, distance_mi, exercises, notes, date }) => {
      if (sport === 'lift' && !exercises?.length && !notes) return fail('For lifting, give the exercises or a note.')
      if (sport !== 'lift' && !minutes && !distance_mi) return fail('Give minutes or a distance.')
      const day = date ?? today()
      const res = await db
        .from('workouts')
        .insert({ day, sport, minutes: sport === 'lift' ? null : minutes ?? null, distance: distance_mi ?? null, notes: notes ?? null, exercises: exercises?.length ? exercises : null })
        .select('id,day,sport,minutes,distance,notes,exercises')
        .single()
      if (res.error) return fail(res.error.message)
      const linked = await db.from('habits').select('id,name').eq('archived', false).in('workout', ['any', sport])
      const kept = linked.data ?? []
      if (kept.length) {
        await db
          .from('habit_checks')
          .upsert(kept.map((h) => ({ user_id: userId, habit_id: h.id, day })), { onConflict: 'user_id,habit_id,day', ignoreDuplicates: true })
      }
      return ok({ logged: res.data, habitsKept: kept.map((h) => h.name) })
    },
  )

  server.registerTool(
    'recent_workouts',
    {
      title: 'Recent training',
      description: 'Workouts from the last N days, with totals per sport.',
      inputSchema: { days: z.number().int().min(1).max(365).default(14), date: isoDate.optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ days, date }) => {
      const end = date ?? today()
      const { data, error } = await db
        .from('workouts')
        .select('day,sport,minutes,distance,notes,exercises')
        .gte('day', addDays(end, -(days - 1)))
        .lte('day', end)
        .order('day', { ascending: false })
      if (error) return fail(error.message)
      const totals: Record<string, { sessions: number; minutes: number; miles: number }> = {}
      for (const w of data ?? []) {
        const t = (totals[w.sport] ??= { sessions: 0, minutes: 0, miles: 0 })
        t.sessions++
        t.minutes += w.minutes ?? 0
        t.miles = Math.round((t.miles + Number(w.distance ?? 0)) * 100) / 100
      }
      return ok({ from: addDays(end, -(days - 1)), to: end, totals, workouts: data })
    },
  )

  server.registerTool(
    'log_meal',
    {
      title: 'Log a meal',
      description:
        "Record something the user ate, with calories, protein, carbs and fat. For any of these they don't give, estimate it from the food and portion, set estimated to true, and tell them it's an estimate. Returns the day's total and what's left of their goal.",
      inputSchema: {
        name: z.string().trim().min(1).max(200).describe('What they ate, e.g. "Burrito bowl"'),
        calories: z.number().int().min(0).max(20000).optional(),
        protein: z.number().int().min(0).max(2000).optional().describe('Grams'),
        carbs: z.number().int().min(0).max(2000).optional().describe('Grams'),
        fat: z.number().int().min(0).max(2000).optional().describe('Grams'),
        estimated: z.boolean().default(false).describe('true if you worked out any of the numbers rather than the user giving them'),
        date: isoDate.optional(),
      },
    },
    async ({ name, calories, protein, carbs, fat, estimated, date }) => {
      const day = date ?? today()
      const res = await db
        .from('meals')
        .insert({ day, name, calories: calories ?? null, protein: protein ?? null, carbs: carbs ?? null, fat: fat ?? null, estimated })
        .select('day,name,calories,protein,carbs,fat,estimated')
        .single()
      if (res.error) return fail(res.error.message)
      // The meal is saved by now: a failed total must not look like a failed log, or it gets logged twice.
      const summary = await mealDays(db, day, day).then((d) => d[0], () => undefined)
      const goal = await calorieGoal(db)
      return ok({ logged: res.data, dayTotal: summary && { calories: summary.calories, protein: summary.protein, carbs: summary.carbs, fat: summary.fat }, goal, left: goal && summary ? goal - summary.calories : undefined })
    },
  )

  server.registerTool(
    'get_meals',
    {
      title: 'Meals and calories',
      description: "What the user ate, with calorie, protein, carb and fat totals per day, their daily calorie goal and what's left of it on the last day asked for.",
      inputSchema: { days: z.number().int().min(1).max(31).default(1).describe('How many days, ending on date'), date: isoDate.optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ days, date }) => {
      const end = date ?? today()
      const from = addDays(end, -(days - 1))
      try {
        const list = await mealDays(db, from, end)
        const goal = await calorieGoal(db)
        const eaten = list.find((d) => d.day === end)?.calories ?? 0
        return ok({ from, to: end, goal: goal ?? 'No goal set', left: goal ? goal - eaten : undefined, days: list.length ? list : 'No meals logged.' })
      } catch (e) {
        return fail((e as Error).message)
      }
    },
  )

  server.registerTool(
    'get_races',
    {
      title: 'Races and shows',
      description: "The user's planned races and shows, with days to go and goal times.",
      inputSchema: { date: isoDate.optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ date }) => {
      const races = await allRaces(db)
      if (!races) return ok({ races: 'No races saved yet. Add them on the Health page.' })
      const day = date ?? today()
      return ok({ races: races.map((r) => ({ ...r, daysToGo: r.date ? daysBetween(day, r.date) : undefined })) })
    },
  )

  return server
}

const daysBetween = (a: string, b: string) => Math.round((+new Date(`${b}T00:00:00Z`) - +new Date(`${a}T00:00:00Z`)) / 86_400_000)

const calorieGoal = async (db: SupabaseClient) => (await setting<number | null>(db, 'health:calorie-goal')) ?? undefined

type MealRow = { day: string; name: string; calories: number | null; protein: number | null; carbs: number | null; fat: number | null; estimated: boolean }

/** Meals grouped by day, newest day first, with totals. */
async function mealDays(db: SupabaseClient, from: string, to: string) {
  const { data, error } = await db
    .from('meals')
    .select('day,name,calories,protein,carbs,fat,estimated')
    .gte('day', from)
    .lte('day', to)
    .order('day', { ascending: false })
    .order('created_at')
  if (error) throw new Error(error.message)
  const days = new Map<string, { day: string; calories: number; protein: number; carbs: number; fat: number; withoutCalories: number; meals: Omit<MealRow, 'day'>[] }>()
  for (const { day, ...m } of (data ?? []) as MealRow[]) {
    if (!days.has(day)) days.set(day, { day, calories: 0, protein: 0, carbs: 0, fat: 0, withoutCalories: 0, meals: [] })
    const d = days.get(day)!
    d.calories += m.calories ?? 0
    d.protein += m.protein ?? 0
    d.carbs += m.carbs ?? 0
    d.fat += m.fat ?? 0
    if (m.calories === null) d.withoutCalories++
    d.meals.push(m)
  }
  return [...days.values()]
}

async function allRaces(db: SupabaseClient) {
  return setting<Race[]>(db, 'health:races')
}

async function upcoming(db: SupabaseClient, day: string) {
  const races = (await allRaces(db)) ?? []
  return races
    .filter((r) => !r.done && r.date && r.date >= day)
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .map((r) => ({ name: r.name, date: r.date, daysToGo: daysBetween(day, r.date!), goal: r.goal }))
}
