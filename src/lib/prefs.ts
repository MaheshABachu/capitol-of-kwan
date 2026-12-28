// What each person chooses to see. Trackers and Faith sections can be hidden (Settings page).
// New accounts start with Ramadan and the Guadalupe feast hidden; everything else shown.
// One shared store, so the sidebar, Overview and Settings all change together.
import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from './auth'
import { supabase } from './supabase'

export const DEFAULT_HIDDEN: string[] = ['faith:ramadan', 'faith:guadalupe']
const KEY = 'hidden'

let state: { user: string | null; hidden: string[]; loaded: boolean } = { user: null, hidden: DEFAULT_HIDDEN, loaded: false }
const listeners = new Set<() => void>()
const set = (next: Partial<typeof state>) => {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function load(user: string) {
  set({ user, hidden: DEFAULT_HIDDEN, loaded: false })
  supabase
    .from('user_settings')
    .select('value')
    .eq('key', KEY)
    .maybeSingle()
    .then(({ data }) => {
      if (state.user !== user) return
      set({ hidden: (data?.value as string[] | undefined) ?? DEFAULT_HIDDEN, loaded: true })
    })
}

export function useHidden() {
  const { session } = useAuth()
  const user = session?.user.id ?? null
  useEffect(() => {
    if (user && state.user !== user) load(user)
  }, [user])
  const snap = useSyncExternalStore(subscribe, () => state)
  const hidden = snap.user === user ? snap.hidden : DEFAULT_HIDDEN

  const isShown = (id: string) => !hidden.includes(id)
  const setShown = (id: string, show: boolean) => {
    if (!user) return
    const next = show ? hidden.filter((h) => h !== id) : [...new Set([...hidden, id])]
    set({ hidden: next })
    supabase.from('user_settings').upsert({ user_id: user, key: KEY, value: next }).then(({ error }) => {
      if (error) load(user) // fall back to what's saved
    })
  }
  return { hidden, isShown, setShown, loading: !snap.loaded }
}
