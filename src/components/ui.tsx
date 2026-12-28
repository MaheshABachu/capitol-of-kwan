import type { ReactNode } from 'react'
import { last12Months } from '../lib/year'
import Icon from './Icon'

export function PageHeader({ icon, title, sub, actions }: { icon?: string; title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1 className="page-title">
          {icon && <Icon name={icon} />}
          {title}
        </h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function Metric({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="metric">
      <span className="metric-label">{label}</span>
      <span className="metric-value">{value}</span>
      {note && <span className="metric-note">{note}</span>}
    </div>
  )
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Last-12-months mini bar chart (oldest first, this month last); hover/focus tooltips, hidden table for screen readers. */
export function Spark({ counts, unit, label }: { counts: number[]; unit: string; label: string }) {
  const max = Math.max(1, ...counts)
  const months = last12Months()
  const name = (i: number) => `${months[i].label} ${months[i].year}`
  const nowIdx = months.length - 1
  return (
    <figure className="spark" style={{ margin: 0 }} aria-label={label}>
      <div className="spark-bars">
        {counts.map((c, i) => (
          <div key={months[i].key} className={`spark-col ${i === nowIdx ? 'now' : ''}`} tabIndex={0} aria-label={`${name(i)}: ${c} ${unit}`}>
            <span className="tip">
              {name(i)} · {c} {unit}
            </span>
            <div className={`spark-bar ${c === 0 ? 'zero' : ''}`} style={c ? { height: `${(c / max) * 100}%` } : undefined} />
          </div>
        ))}
      </div>
      <div className="spark-labels" aria-hidden>
        {months.map((m, i) => (
          <span key={m.key} className={i === nowIdx ? 'now' : ''}>
            {m.label[0]}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {counts.map((c, i) => (
            <tr key={months[i].key}>
              <th>{name(i)}</th>
              <td>{c}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

export function Stars({ value, onChange, ghost }: { value?: number; onChange: (v: number | undefined) => void; ghost?: boolean }) {
  return (
    <span className={`stars ${ghost ? 'ghost' : ''}`} role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={`star ${value && n <= value ? 'on' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            onChange(value === n ? undefined : n)
          }}
        >
          ★
        </button>
      ))}
    </span>
  )
}

/** Keyboard shortcut handler that ignores keystrokes inside inputs. */
export function isTypingTarget(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
}
