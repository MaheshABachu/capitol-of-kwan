// Light / dark theme and text size: per device (localStorage), so they apply before sign-in.
// Until the theme is flipped, the OS setting decides. index.html runs the same resolve step
// inline so the first paint is already right. One shared store keeps every switch in sync.
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

export type Theme = 'light' | 'dark'
export type TextSize = 'normal' | 'large'

const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const emit = () => listeners.forEach((fn) => fn())

const getTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
const getSize = (): TextSize => (document.documentElement.dataset.text === 'large' ? 'large' : 'normal')

function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t
  localStorage.setItem('theme', t)
  emit()
}

type VT = { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }

/** Flip the theme. From `origin` (the switch), the new theme spreads out in a circle. */
export function toggleTheme(origin?: { x: number; y: number }) {
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark'
  const doc = document as Document & VT
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!doc.startViewTransition || reduce || !origin) return setTheme(next)
  const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y))
  const vt = doc.startViewTransition(() => flushSync(() => setTheme(next)))
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
      { duration: 520, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  })
}

export function useTheme() {
  return [useSyncExternalStore(subscribe, getTheme), toggleTheme] as const
}

/** Bigger text everywhere (scales the root font size). */
export function useTextSize() {
  const size = useSyncExternalStore(subscribe, getSize)
  const set = (s: TextSize) => {
    if (s === 'large') {
      document.documentElement.dataset.text = 'large'
      localStorage.setItem('text-size', 'large')
    } else {
      delete document.documentElement.dataset.text
      localStorage.removeItem('text-size')
    }
    emit()
  }
  return [size, set] as const
}
