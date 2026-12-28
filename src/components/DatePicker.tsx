// A date field that matches the app, in place of the browser's own picker.
// Shows the date in words ("Sat, Dec 28"); opens a small calendar with month and year jumps.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { todayISO } from '../lib/year'
import Icon from './Icon'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const parts = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m: m - 1, d }
}

/** "Sat, Dec 28" this year, "Dec 28, 2025" otherwise. */
function formatPicked(s: string) {
  const { y, m, d } = parts(s)
  const date = new Date(y, m, d)
  return y === new Date().getFullYear()
    ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

type Props = {
  value?: string
  onChange: (v: string | undefined) => void
  min?: string
  max?: string
  placeholder?: string
  /** Offer "Clear" (default true). */
  clearable?: boolean
  size?: 'sm'
  'aria-label'?: string
  className?: string
}

export default function DatePicker({ value, onChange, min, max, placeholder = 'Pick a date', clearable = true, size, className = '', ...rest }: Props) {
  // The open calendar hangs off its button, kept in state (not read from a ref while rendering).
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const open = !!anchor
  return (
    <>
      <button
        type="button"
        className={`date-field ${size ?? ''} ${value ? '' : 'empty'} ${open ? 'open' : ''} ${className}`}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={rest['aria-label'] ? `${rest['aria-label']}: ${value ? formatPicked(value) : 'not set'}` : undefined}
      >
        <Icon name="calendar_month" size="sm" />
        <span>{value ? formatPicked(value) : placeholder}</span>
      </button>
      {anchor && (
        <Calendar
          anchor={anchor}
          value={value}
          min={min}
          max={max}
          clearable={clearable}
          onPick={(v) => {
            onChange(v)
            anchor.focus()
            setAnchor(null)
          }}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  )
}

function Calendar({ anchor, value, min, max, clearable, onPick, onClose }: { anchor: HTMLElement; value?: string; min?: string; max?: string; clearable: boolean; onPick: (v: string | undefined) => void; onClose: () => void }) {
  const today = todayISO()
  const start = parts(value ?? (min && min > today ? min : today))
  const [view, setView] = useState({ y: start.y, m: start.m })
  const [mode, setMode] = useState<'days' | 'months'>('days')
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null)
  const pop = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useLayoutEffect(() => {
    closeRef.current = onClose
  })

  // Sit under the field (or above, if there's no room), kept inside the screen.
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const w = pop.current?.offsetWidth ?? 280
      const h = pop.current?.offsetHeight ?? 320
      const up = r.bottom + h + 8 > window.innerHeight && r.top > h + 8
      setPos({ top: up ? r.top - h - 6 : r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), up })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor, mode])

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !anchor.contains(t)) closeRef.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
        anchor.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey, true)
    const q = (sel: string) => pop.current?.querySelector<HTMLButtonElement>(sel)
    ;(q('.cal-day.sel') ?? q('.cal-day.today:not(:disabled)') ?? q('.cal-day:not(:disabled)'))?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [anchor])

  const ok = (s: string) => (!min || s >= min) && (!max || s <= max)
  const shift = (n: number) => setView((v) => ({ y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 }))

  const first = new Date(view.y, view.m, 1)
  const lead = (first.getDay() + 6) % 7 // Monday first
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]

  // Arrow keys move between days; the month turns over at the edges.
  const onGridKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!step) return
    e.preventDefault()
    const cur = (document.activeElement as HTMLElement)?.dataset.day
    if (!cur) return
    const { y, m, d } = parts(cur)
    const next = new Date(y, m, d + step)
    const target = iso(next.getFullYear(), next.getMonth(), next.getDate())
    if (next.getMonth() !== view.m) setView({ y: next.getFullYear(), m: next.getMonth() })
    requestAnimationFrame(() => pop.current?.querySelector<HTMLButtonElement>(`[data-day="${target}"]`)?.focus())
  }

  return createPortal(
    <div
      ref={pop}
      className={`calendar ${pos?.up ? 'up' : ''}`}
      role="dialog"
      aria-label="Choose a date"
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
    >
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => (mode === 'days' ? shift(-1) : setView((v) => ({ ...v, y: v.y - 1 })))} aria-label={mode === 'days' ? 'Previous month' : 'Previous year'}>
          <Icon name="chevron_left" />
        </button>
        <button type="button" className="cal-title" onClick={() => setMode(mode === 'days' ? 'months' : 'days')} title={mode === 'days' ? 'Pick a month or year' : 'Back to days'}>
          {mode === 'days' ? first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : view.y}
          <Icon name={mode === 'days' ? 'expand_more' : 'expand_less'} size="sm" />
        </button>
        <button type="button" className="cal-nav" onClick={() => (mode === 'days' ? shift(1) : setView((v) => ({ ...v, y: v.y + 1 })))} aria-label={mode === 'days' ? 'Next month' : 'Next year'}>
          <Icon name="chevron_right" />
        </button>
      </div>

      {mode === 'days' ? (
        <div key={`${view.y}-${view.m}`} className="cal-grid" role="grid" onKeyDown={onGridKey}>
          {WEEK.map((w, i) => (
            <span key={i} className="cal-wd" aria-hidden>{w}</span>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`b${i}`} />
            const s = iso(view.y, view.m, d)
            return (
              <button
                key={s}
                type="button"
                data-day={s}
                className={`cal-day ${s === value ? 'sel' : ''} ${s === today ? 'today' : ''}`}
                disabled={!ok(s)}
                onClick={() => onPick(s)}
                aria-label={new Date(view.y, view.m, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                aria-pressed={s === value}
              >
                {d}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="cal-months">
          {MONTHS.map((m, i) => (
            <button
              key={m}
              type="button"
              className={`cal-month ${i === view.m ? 'sel' : ''}`}
              onClick={() => {
                setView({ y: view.y, m: i })
                setMode('days')
              }}
            >
              {m}
            </button>
          ))}
        </div>
      )}

      <div className="cal-foot">
        <button type="button" className="linkish" disabled={!ok(today)} onClick={() => onPick(today)}>Today</button>
        {clearable && value && (
          <button type="button" className="linkish muted" onClick={() => onPick(undefined)}>Clear</button>
        )}
      </div>
    </div>,
    document.body,
  )
}
