// Light / dark theme: one switch. The choice is per device (localStorage), so it applies
// before sign-in; until someone flips it, the OS setting decides. index.html runs the same
// resolve step inline so the first paint is already in the right theme.
import { flushSync } from 'react-dom'
import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'theme'

function initial(): Theme {
  const v = localStorage.getItem(KEY)
  if (v === 'light' || v === 'dark') return v
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const apply = (t: Theme) => {
  document.documentElement.dataset.theme = t
}

type VT = { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initial)

  useEffect(() => apply(theme), [theme])

  /** Flip the theme. From `origin` (the switch), the new theme spreads out in a circle. */
  const toggle = useCallback(
    (origin?: { x: number; y: number }) => {
      const next: Theme = theme === 'dark' ? 'light' : 'dark'
      localStorage.setItem(KEY, next)
      const doc = document as Document & VT
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!doc.startViewTransition || reduce || !origin) {
        setTheme(next)
        return
      }
      const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y))
      const vt = doc.startViewTransition(() => {
        flushSync(() => setTheme(next))
        apply(next)
      })
      vt.ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
          { duration: 520, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
        )
      })
    },
    [theme],
  )

  return [theme, toggle] as const
}
