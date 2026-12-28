import { useEffect, useMemo, useRef, useState } from 'react'
import DatePicker from '../components/DatePicker'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { Metric, PageHeader, ProgressBar, isTypingTarget } from '../components/ui'
import { useSetting, useTrips, type Trip, type TripKind, type TripStatus } from '../lib/db'
import { EVENT_TYPES, dateRange, daysFrom, eventType, lengthDays, nextTrip, norm, spansDays } from '../lib/trips'
import { MONTHS, daysUntil, todayISO } from '../lib/year'

const an = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`)
const addDaysISO = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(y, m - 1, d + n)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

const STATUSES: { id: TripStatus; label: string }[] = [
  { id: 'idea', label: 'Idea' },
  { id: 'planned', label: 'Planned' },
  { id: 'booked', label: 'Booked' },
  { id: 'done', label: 'Done' },
  { id: 'cancelled', label: 'Cancelled' },
]

export default function Events() {
  const { trips, loading, error, clearError, add, update, remove } = useTrips()
  const [countries, setCountries] = useSetting<string[]>('trips:countries', [])
  const [openId, setOpenId] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const addRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenId(null)
      if (isTypingTarget(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'n') {
        e.preventDefault()
        addRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const today = todayISO()
  const live = trips.filter((t) => t.status !== 'cancelled')
  const doneTrips = trips.filter((t) => t.kind === 'trip' && t.status === 'done')
  const doneYear = trips.filter((t) => t.status === 'done' && t.startOn && t.startOn >= addDaysISO(today, -365)).length
  const hasTrips = trips.some((t) => t.kind === 'trip')
  const daysAway = doneTrips.reduce((s, t) => s + lengthDays(t), 0)
  const visited = new Set(trips.filter((t) => t.status === 'done' && t.country).map((t) => norm(t.country)))
  const countriesHit = countries.filter((c) => visited.has(norm(c))).length
  const next = nextTrip(trips, today)[0]
  const nextIn = next?.startOn ? daysUntil(next.startOn) : null

  // Every month that has something in it, in date order; undated ideas last.
  const groups = useMemo(() => {
    const byMonth = new Map<string, Trip[]>()
    const undated: Trip[] = []
    for (const t of [...trips].sort((a, b) => (a.startOn ?? '').localeCompare(b.startOn ?? ''))) {
      if (!t.startOn) undated.push(t)
      else {
        const key = t.startOn.slice(0, 7)
        if (!byMonth.has(key)) byMonth.set(key, [])
        byMonth.get(key)!.push(t)
      }
    }
    return [
      ...[...byMonth].map(([key, list]) => ({ label: `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`, list })),
      { label: 'Ideas · no dates yet', list: undated },
    ].filter((g) => g.list.length)
  }, [trips])

  const focus = (id: string) => {
    setOpenId(id)
    setFlashId(id)
    requestAnimationFrame(() =>
      listRef.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    )
  }

  const empty = { title: '', kind: 'concert' as TripKind, startOn: '', endOn: '', where: '' }
  const [form, setForm] = useState(empty)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    add([
      {
        kind: form.kind,
        title: form.title.trim(),
        startOn: form.startOn || undefined,
        endOn: spansDays(form.kind) && form.endOn && (!form.startOn || form.endOn >= form.startOn) ? form.endOn : undefined,
        // A trip's "where" is usually a country (it ticks off Countries to see); anything else, a venue or city.
        ...(form.kind === 'trip' ? { country: form.where.trim() || undefined } : { place: form.where.trim() || undefined }),
        status: form.startOn ? 'planned' : 'idea',
      },
    ])
    setForm({ ...empty, kind: form.kind })
    addRef.current?.focus()
  }

  const [newCountry, setNewCountry] = useState('')

  return (
    <div className="page">
      <PageHeader icon="event" title="Events" sub="Concerts, games, shows, birthdays and trips: everything with a date you’re looking forward to." />

      {error && (
        <div className="alert" role="alert">
          Couldn’t save: {error}
          <button className="btn ghost sm" onClick={clearError}>Dismiss</button>
        </div>
      )}

      <section className="card" style={{ marginBottom: 12 }}>
        <div className="summary" style={{ marginBottom: 14 }}>
          <Metric
            label="Next up"
            value={next ? (nextIn! > 0 ? <>{nextIn}<small> days</small></> : 'Now') : '—'}
            note={next ? `${next.title} · ${dateRange(next)}` : 'Nothing scheduled'}
          />
          <Metric label="Done" value={doneYear} note="in the last 12 months" />
          {hasTrips && <Metric label="Trips taken" value={doneTrips.length} note={`${daysAway} ${daysAway === 1 ? 'day' : 'days'} away`} />}
          {!!countries.length && (
            <div className="metric" style={{ minWidth: 130 }}>
              <span className="metric-label">Countries to see</span>
              <span className="metric-value">{countriesHit}<small> / {countries.length}</small></span>
              <ProgressBar value={countriesHit} max={countries.length} label="Countries visited" />
            </div>
          )}
        </div>
        <Timeline trips={live} onPick={focus} />
      </section>

      <form className="quick-add" onSubmit={submit}>
        <span className="plus" aria-hidden>+</span>
        <input ref={addRef} className="input main" placeholder={form.kind === 'trip' ? 'Add a trip…' : form.kind === 'birthday' ? 'Whose birthday?' : `Add ${an(eventType(form.kind).label.toLowerCase())}…`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Title" />
        <select className="select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as TripKind })} aria-label="Type">
          {EVENT_TYPES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        <span className="divider" />
        <DatePicker value={form.startOn || undefined} placeholder={spansDays(form.kind) ? 'From' : 'Date'} onChange={(v) => setForm({ ...form, startOn: v ?? '', endOn: form.endOn && v && form.endOn < v ? v : form.endOn })} aria-label={spansDays(form.kind) ? 'From' : 'Date'} />
        {spansDays(form.kind) && (
          <DatePicker value={form.endOn || undefined} min={form.startOn || undefined} placeholder="To" onChange={(v) => setForm({ ...form, endOn: v ?? '' })} aria-label="To" />
        )}
        <span className="divider" />
        <input className="input side" placeholder={form.kind === 'trip' ? 'Country' : 'Where'} value={form.where} onChange={(e) => setForm({ ...form, where: e.target.value })} aria-label={form.kind === 'trip' ? 'Country' : 'Where'} />
        {form.title ? <button className="btn primary" type="submit">Add</button> : <span className="kbd" style={{ marginRight: 6 }}>n</span>}
      </form>

      <div className={`trip-layout ${hasTrips || countries.length ? '' : 'solo'}`}>
        <ul className="list" ref={listRef}>
          {loading && <li className="empty">Loading…</li>}
          {!loading && !trips.length && (
            <li className="empty">
              <p>Nothing here yet. Add a concert, a game, a friend’s birthday or a weekend away. Anything without a date waits under Ideas.</p>
            </li>
          )}
          {groups.map((g) => (
            <GroupRows key={g.label} label={g.label} list={g.list} openId={openId} flashId={flashId} setFlashId={setFlashId} setOpenId={setOpenId} update={update} remove={remove} today={today} />
          ))}
        </ul>

        {(hasTrips || !!countries.length) && (
        <aside className="card">
          <div className="card-head">
            <h2 className="card-title"><Icon name="public" /> Countries to see</h2>
            {!!countries.length && <span className="card-link">{countriesHit}/{countries.length} visited</span>}
          </div>
          {!countries.length && <p className="hint">Add places you want to get to. They tick off when a finished trip lists that country.</p>}
          <div className="country-list">
            {countries.map((c) => {
              const hit = visited.has(norm(c))
              return (
                <div key={c} className={`country ${hit ? 'hit' : ''}`}>
                  <span className="mk" aria-hidden>{hit ? '✓' : ''}</span>
                  <span className="nm">{c}</span>
                  <button className="btn ghost sm icon x" aria-label={`Remove ${c}`} onClick={() => setCountries(countries.filter((x) => x !== c))}>
                    <Icon name="close" size="sm" />
                  </button>
                </div>
              )
            })}
          </div>
          <form
            style={{ marginTop: 8 }}
            onSubmit={(e) => {
              e.preventDefault()
              const c = newCountry.trim()
              if (c && !countries.some((x) => norm(x) === norm(c))) setCountries([...countries, c])
              setNewCountry('')
            }}
          >
            <input className="input sm" placeholder="+ Add a country" value={newCountry} onChange={(e) => setNewCountry(e.target.value)} />
          </form>
          <p className="hint" style={{ marginTop: 8 }}>Checks off when a trip there is marked Done.</p>
        </aside>
        )}
      </div>
    </div>
  )
}

type RowProps = {
  openId: string | null
  flashId: string | null
  setFlashId: (id: string | null) => void
  setOpenId: (id: string | null) => void
  update: (id: string, patch: Partial<Trip>) => void
  remove: (t: Trip) => void
  today: string
}

function GroupRows({ label, list, ...p }: RowProps & { label: string; list: Trip[] }) {
  return (
    <>
      <li className="month-label">{label}</li>
      {list.map((t) => (
        <TripRow key={t.id} t={t} {...p} />
      ))}
    </>
  )
}

function TripRow({ t, openId, flashId, setFlashId, setOpenId, update, remove, today }: RowProps & { t: Trip }) {
  const open = openId === t.id
  const isDone = t.status === 'done'
  const unresolved = !!t.startOn && (t.endOn ?? t.startOn) < today && (t.status === 'planned' || t.status === 'booked')
  return (
    <li
      data-id={t.id}
      className={`row ${isDone ? 'done' : t.status === 'cancelled' ? 'dropped' : ''} ${open ? 'open' : ''} ${flashId === t.id ? 'flash' : ''}`}
      onAnimationEnd={() => setFlashId(null)}
    >
      <div className="row-main">
        <button
          className={`check ${isDone ? 'on' : ''}`}
          aria-pressed={isDone}
          aria-label={`${isDone ? 'Unmark' : 'Mark'} ${t.title} done`}
          title={isDone ? 'Undo' : 'Done'}
          onClick={() => update(t.id, { status: isDone ? (t.startOn ? 'planned' : 'idea') : 'done' })}
        >
          {isDone ? '✓' : ''}
        </button>
        <button className="row-text" onClick={() => setOpenId(open ? null : t.id)} aria-expanded={open}>
          <span className="row-title">
            <Icon name={eventType(t.kind).icon} size="sm" className="ev-icon" />
            {t.title}
          </span>
          {(t.place || t.country) && <span className="row-sub">{[t.place, t.country !== t.place ? t.country : undefined].filter(Boolean).join(' · ')}</span>}
        </button>
        <div className="row-meta">
          <span className="row-date">
            {dateRange(t)}
            {spansDays(t.kind) && t.endOn && t.startOn ? ` · ${lengthDays(t)}d` : ''}
          </span>
          <select
            className={`chip-select s-${unresolved ? 'warn' : t.status}`}
            value={t.status}
            onChange={(e) => update(t.id, { status: e.target.value as TripStatus })}
            aria-label={`Status of ${t.title}`}
            title={unresolved ? 'This date has passed. Did it happen?' : undefined}
          >
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {unresolved && s.id === t.status ? `${s.label}?` : s.label}
              </option>
            ))}
          </select>
          <button className="btn ghost sm icon row-more" onClick={() => setOpenId(open ? null : t.id)} aria-label="Details">
            <Icon name={open ? 'expand_less' : 'expand_more'} size="sm" />
          </button>
        </div>
      </div>
      {open && (
        <div className="row-detail">
          <label className="field">
            <span>Title</span>
            <DraftField value={t.title} onSave={(title) => title && update(t.id, { title })} />
          </label>
          <label className="field">
            <span>Type</span>
            <select className="select" value={t.kind} onChange={(e) => update(t.id, { kind: e.target.value as TripKind, ...(!spansDays(e.target.value as TripKind) ? { endOn: undefined } : {}) })}>
              {EVENT_TYPES.map((x) => (
                <option key={x.id} value={x.id}>{x.label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{spansDays(t.kind) ? 'From' : 'Date'}</span>
            <DatePicker
              value={t.startOn}
              aria-label={spansDays(t.kind) ? 'From' : 'Date'}
              onChange={(startOn) => {
                update(t.id, {
                  startOn,
                  ...(t.endOn && startOn && t.endOn < startOn ? { endOn: startOn } : {}),
                  ...(t.status === 'idea' && startOn ? { status: 'planned' as TripStatus } : {}),
                })
              }}
            />
          </label>
          {spansDays(t.kind) ? (
            <label className="field">
              <span>To</span>
              <DatePicker value={t.endOn} min={t.startOn} aria-label="To" onChange={(endOn) => update(t.id, { endOn })} />
            </label>
          ) : (
            <span />
          )}
          <label className="field">
            <span>Place</span>
            <DraftField value={t.place} placeholder="Venue, city, park" onSave={(place) => update(t.id, { place })} />
          </label>
          <label className="field">
            <span>Country</span>
            <DraftField value={t.country} onSave={(country) => update(t.id, { country })} />
          </label>
          <label className="field wide">
            <span>Notes</span>
            <DraftField multiline rows={2} value={t.notes} placeholder="Tickets, who’s going, plans, memories" onSave={(notes) => update(t.id, { notes })} />
          </label>
          <div className="actions">
            <button
              className="btn ghost sm danger"
              onClick={() => {
                remove(t)
                setOpenId(null)
              }}
            >
              <Icon name="delete" size="sm" /> Remove
            </button>
            <button className="btn sm" onClick={() => setOpenId(null)}>Done</button>
          </div>
        </div>
      )}
    </li>
  )
}

/** The next 12 months as one strip, from the start of this month: trips are bars, events are diamonds, today is a line. */
function Timeline({ trips, onPick }: { trips: Trip[]; onPick: (id: string) => void }) {
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1)
  const until = new Date(now.getFullYear() + 1, now.getMonth(), 1)
  const total = Math.round((+until - +from) / 86_400_000)
  const dated = trips
    .filter((t) => t.startOn && daysFrom(from, t.endOn ?? t.startOn) >= 0 && daysFrom(from, t.startOn) < total)
    .sort((a, b) => a.startOn!.localeCompare(b.startOn!))

  const lanes: number[] = []
  const placed = dated.map((t) => {
    const rawStart = daysFrom(from, t.startOn!)
    const start = Math.max(0, rawStart)
    const bar = spansDays(t.kind) && !!t.endOn && t.endOn !== t.startOn
    const len = bar ? Math.min(lengthDays(t) - (start - rawStart), total - start) : 1
    const end = start + Math.max(len, 5)
    let lane = lanes.findIndex((free) => free <= start)
    if (lane === -1) {
      lane = lanes.length
      lanes.push(end)
    } else lanes[lane] = end
    return { t, start, len, lane, bar }
  })
  const laneCount = Math.max(1, lanes.length)
  const todayIdx = daysFrom(from, todayISO())
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth() + i, 1)
    return { label: MONTHS[d.getMonth()], year: d.getFullYear(), at: Math.round((+d - +from) / 86_400_000) }
  })

  return (
    <figure className="timeline" aria-label="Next 12 months">
      <div className="tl-plot" style={{ height: laneCount * 22 + 12 }}>
        {months.map((m) => (
          <span key={m.at} className="tl-month-line" style={{ left: `${(m.at / total) * 100}%` }} />
        ))}
        {todayIdx >= 0 && <span className="tl-today" style={{ left: `${(todayIdx / total) * 100}%` }} title="Today" />}
        {placed.map(({ t, start, len, lane, bar }) => (
          <button
            key={t.id}
            className={`tl-item ${bar ? 'trip' : 'event'} ${t.status === 'done' ? 'done' : ''} ${start / total > 0.75 ? 'edge-r' : start / total < 0.12 ? 'edge-l' : ''}`}
            style={{
              left: `${(start / total) * 100}%`,
              width: bar ? `max(8px, ${(len / total) * 100}%)` : undefined,
              top: lane * 22 + 6,
            }}
            onClick={() => onPick(t.id)}
            aria-label={`${t.title}, ${dateRange(t)}`}
          >
            <span className="tip">{t.title} · {dateRange(t)}</span>
          </button>
        ))}
      </div>
      <div className="tl-axis">
        {months.map((m, i) => (
          <span key={m.at} style={{ left: `${(m.at / total) * 100}%` }}>{m.label}{(i === 0 || m.label === 'Jan') && <small> ’{String(m.year).slice(2)}</small>}</span>
        ))}
      </div>
      <div className="tl-legend">
        <span><i className="lg event" /> One day</span>
        <span><i className="lg trip" /> Several days</span>
        <span><i className="lg trip done" /> Done</span>
        {todayIdx >= 0 && <span><i className="lg today" /> Today</span>}
      </div>
    </figure>
  )
}
