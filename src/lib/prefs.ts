// What each person has in their sidebar. Built-in sections are shown unless hidden; new accounts
// start with Books, Movies and Music and add the rest themselves (the "Add a section" page).
// People can also make their own lists. One shared store, so the sidebar, Overview, Settings and
// the Add page all change together.
import { useEffect, useSyncExternalStore } from 'react'
import { STARTER_SECTIONS, trackers } from '../data/trackers'
import { useAuth } from './auth'
import { supabase } from './supabase'

/** Built-in sections hidden for a new account, plus the two optional Faith sections. */
export const DEFAULT_HIDDEN: string[] = [
  ...trackers.filter((t) => !STARTER_SECTIONS.includes(t.slug)).map((t) => `tracker:${t.slug}`),
  'faith:ramadan',
  'faith:guadalupe',
]

/** A list someone made: its items are list_items with kind = id. */
export type CustomList = {
  id: `c-${string}`
  name: string
  icon: string
  /** What one entry is called, e.g. "restaurant". */
  noun: { one: string; many: string }
  /** Status names: 'progress' = To do / Doing / Done / Dropped; 'simple' = To do / Done. */
  style: 'progress' | 'simple'
}

type State = { user: string | null; hidden: string[]; custom: CustomList[]; loaded: boolean }
let state: State = { user: null, hidden: DEFAULT_HIDDEN, custom: [], loaded: false }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function load(user: string) {
  set({ user, hidden: DEFAULT_HIDDEN, custom: [], loaded: false })
  supabase
    .from('user_settings')
    .select('key,value')
    .in('key', ['hidden', 'custom_lists'])
    .then(({ data }) => {
      if (state.user !== user) return
      const get = (k: string) => data?.find((r) => r.key === k)?.value
      set({ hidden: (get('hidden') as string[] | undefined) ?? DEFAULT_HIDDEN, custom: (get('custom_lists') as CustomList[] | undefined) ?? [], loaded: true })
    })
}

function save(user: string, key: 'hidden' | 'custom_lists', value: unknown) {
  supabase
    .from('user_settings')
    .upsert({ user_id: user, key, value })
    .then(({ error }) => {
      if (error) load(user) // fall back to what's saved
    })
}

function useStore() {
  const { session } = useAuth()
  const user = session?.user.id ?? null
  useEffect(() => {
    if (user && state.user !== user) load(user)
  }, [user])
  const snap = useSyncExternalStore(subscribe, () => state)
  const mine = snap.user === user
  return { user, hidden: mine ? snap.hidden : DEFAULT_HIDDEN, custom: mine ? snap.custom : [], loaded: mine && snap.loaded }
}

export function useHidden() {
  const { user, hidden, loaded } = useStore()
  const isShown = (id: string) => !hidden.includes(id)
  const setShown = (id: string, show: boolean) => {
    if (!user) return
    // Read the latest saved list, not this render's copy, so quick taps in a row all count.
    const cur = state.user === user ? state.hidden : hidden
    const next = show ? cur.filter((h) => h !== id) : [...new Set([...cur, id])]
    set({ hidden: next })
    save(user, 'hidden', next)
  }
  return { hidden, isShown, setShown, loading: !loaded }
}

const newId = () => `c-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}` as const

export function useCustomLists() {
  const { user, custom, loaded } = useStore()
  const write = (change: (cur: CustomList[]) => CustomList[]) => {
    if (!user) return
    const next = change(state.user === user ? state.custom : custom)
    set({ custom: next })
    save(user, 'custom_lists', next)
  }
  return {
    lists: custom,
    loading: !loaded,
    add: (l: Omit<CustomList, 'id'>) => {
      const list: CustomList = { ...l, id: newId() }
      write((cur) => [...cur, list])
      return list
    },
    update: (id: string, patch: Partial<Omit<CustomList, 'id'>>) => write((cur) => cur.map((l) => (l.id === id ? { ...l, ...patch } : l))),
    /** Removes the list and every entry on it. */
    remove: async (id: string) => {
      write((cur) => cur.filter((l) => l.id !== id))
      await supabase.from('list_items').delete().eq('kind', id)
    },
  }
}
