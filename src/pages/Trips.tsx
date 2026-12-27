import { useEffect, useMemo, useRef, useState } from 'react'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { Metric, PageHeader, ProgressBar, isTypingTarget } from '../components/ui'
import { goalCountries, tripSeed } from '../data/trips'
import { useSetting, useTrips, type Trip, type TripKind, type TripStatus } from '../lib/db'
import { dateRange, dayOfYear, lengthDays, nextTrip, norm } from '../lib/trips'
import { MONTHS, YEAR, daysUntil, inYear, todayISO } from '../lib/year'

const STATUSES: { id: TripStatus; label: string }[] = [
  { id: 'idea', label: 'Idea' },
  { id: 'planned', label: 'Planned' },
  { id: 'booked', label: 'Booked' },
  { id: 'done', label: 'Done' },
  { id: 'cancelled', label: 'Cancelled' },
]

export default function Trips() {
  const { trips, loading, error, clearError, add, update, remove } = useTrips()
  const [countries, setCountries] = useSetting<string[]>(`trips:countries:${YEAR}`, goalCountries)
  const [openId, setOpenId] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const [seeding, setSeeding] = useState(false)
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
  const doneTrips = trips.filter((t) => t.kind === 'trip' && t.status === 'done' && inYear(t.startOn))
  const daysAway = doneTrips.reduce((s, t) => s + lengthDays(t), 0)
  const visited = new Set(trips.filter((t) => t.status === 'done' && t.country).map((t) => norm(t.country)))
  const countriesHit = countries.filter((c) => visited.has(norm(c))).length
  const next = nextTrip(trips, today)[0]
  const nextIn = next?.startOn ? daysUntil(next.startOn) : null

  const groups = useMemo(() => {
    const byMonth: Trip[][] = Array.from({ length: 12 }, () => [])
    const other: Trip[] = []
    const undated: Trip[] = []
    for (const t of trips) {
      if (!t.startOn) undated.push(t)
      else if (inYear(t.startOn)) byMonth[Number(t.startOn.slice(5, 7)) - 1].push(t)
      else other.push(t)
    }
    return [
      ...byMonth.map((list, m) => ({ label: `${MONTHS[m]} ${YEAR}`, list })),
      { label: `Outside ${YEAR}`, list: other },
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

  const empty = { title: '', kind: 'trip' as TripKind, startOn: '', endOn: '', country: '' }
  const [form, setForm] = useState(empty)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    add([
      {
        kind: form.kind,
        title: form.title.trim(),
        startOn: form.startOn || undefined,
        endOn: form.kind === 'trip' && form.endOn && (!form.startOn || form.endOn >= form.startOn) ? form.endOn : undefined,
        country: form.country.trim() || undefined,
        status: form.startOn ? 'planned' : 'idea',
      },
    ])
    setForm({ ...empty, kind: form.kind })
    addRef.current?.focus()
  }

  const [newCountry, setNewCountry] = useState('')

  return (
    <div className="page">
      <PageHeader icon="flight_takeoff" title="Trips" sub={`${YEAR} plan · Adventure goal: ${countries.length} Latin American countries`} />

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
          <Metric label="Trips taken" value={doneTrips.length} />
          <Metric label="Days away" value={daysAway} />
          <div className="metric" style={{ minWidth: 130 }}>
            <span className="metric-label">Goal countries</span>
            <span className="metric-value">{countriesHit}<small> / {countries.length}</small></span>
            <ProgressBar value={countriesHit} max={countries.length} label="Goal countries visited" />
          </div>
        </div>
        <Timeline trips={live} onPick={focus} />
      </section>

      <form className="quick-add" onSubmit={submit}>
        <span className="plus" aria-hidden>+</span>
        <input ref={addRef} className="input main" placeholder="Add a trip or date…" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Title" />
        <select className="select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as TripKind })} aria-label="Type">
          <option value="trip">Trip</option>
          <option value="event">Event</option>
        </select>
        <span className="divider" />
        <input className="input" type="date" aria-label={form.kind === 'trip' ? 'Leave' : 'Date'} value={form.startOn} onChange={(e) => setForm({ ...form, startOn: e.target.value })} />
        {form.kind === 'trip' && (
          <input className="input" type="date" aria-label="Return" min={form.startOn || undefined} value={form.endOn} onChange={(e) => setForm({ ...form, endOn: e.target.value })} />
        )}
        <span className="divider" />
        <input className="input side" placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} aria-label="Country" />
        {form.title ? <button className="btn primary" type="submit">Add</button> : <span className="kbd" style={{ marginRight: 6 }}>n</span>}
      </form>

      <div className="trip-layout">
        <ul className="list" ref={listRef}>
          {loading && <li className="empty">Loading…</li>}
          {!loading && !trips.length && (
            <li className="empty">
              <p>No trips yet. Add one above, or start from the 2027 Plan.</p>
              <button
                className="btn accent"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true)
                  await add(tripSeed)
                  setSeeding(false)
                }}
              >
                {seeding ? 'Loading…' : `Load the 2027 Plan · ${tripSeed.length}`}
              </button>
            </li>
          )}
          {groups.map((g) => (
            <GroupRows key={g.label} label={g.label} list={g.list} openId={openId} flashId={flashId} setFlashId={setFlashId} setOpenId={setOpenId} update={update} remove={remove} today={today} />
          ))}
        </ul>

        <aside className="card">
          <div className="card-head">
            <h2 className="card-title"><Icon name="public" /> Adventure</h2>
            <span className="card-link">{countriesHit}/{countries.length}</span>
          </div>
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
  remove: (id: string) => void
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
            {t.kind === 'event' && <span className="ev-dot" aria-label="Event">◆</span>}
            {t.title}
          </span>
          {(t.place || t.country) && <span className="row-sub">{[t.place, t.country !== t.place ? t.country : undefined].filter(Boolean).join(' · ')}</span>}
        </button>
        <div className="row-meta">
          <span className="row-date">
            {dateRange(t)}
            {t.kind === 'trip' && t.startOn ? ` · ${lengthDays(t)}d` : ''}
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
            <select className="select" value={t.kind} onChange={(e) => update(t.id, { kind: e.target.value as TripKind, ...(e.target.value === 'event' ? { endOn: undefined } : {}) })}>
              <option value="trip">Trip</option>
              <option value="event">Event</option>
            </select>
          </label>
          <label className="field">
            <span>{t.kind === 'trip' ? 'Leave' : 'Date'}</span>
            <input
              type="date"
              className="input"
              value={t.startOn ?? ''}
              onChange={(e) => {
                const startOn = e.target.value || undefined
                update(t.id, {
                  startOn,
                  ...(t.endOn && startOn && t.endOn < startOn ? { endOn: startOn } : {}),
                  ...(t.status === 'idea' && startOn ? { status: 'planned' as TripStatus } : {}),
                })
              }}
            />
          </label>
          {t.kind === 'trip' ? (
            <label className="field">
              <span>Return</span>
              <input type="date" className="input" min={t.startOn} value={t.endOn ?? ''} onChange={(e) => update(t.id, { endOn: e.target.value || undefined })} />
            </label>
          ) : (
            <span />
          )}
          <label className="field">
            <span>Place</span>
            <DraftField value={t.place} placeholder="City, park, venue" onSave={(place) => update(t.id, { place })} />
          </label>
          <label className="field">
            <span>Country</span>
            <DraftField value={t.country} onSave={(country) => update(t.id, { country })} />
          </label>
          <label className="field wide">
            <span>Notes</span>
            <DraftField multiline rows={2} value={t.notes} placeholder="Plans, bookings, memories" onSave={(notes) => update(t.id, { notes })} />
          </label>
          <div className="actions">
            <button
              className="btn ghost sm danger"
              onClick={() => {
                if (confirm(`Remove “${t.title}”?`)) {
                  remove(t.id)
                  setOpenId(null)
                }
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

/** The year as one strip: trips are bars, events are diamonds, today is a line. */
function Timeline({ trips, onPick }: { trips: Trip[]; onPick: (id: string) => void }) {
  const total = new Date(YEAR, 1, 29).getMonth() === 1 ? 366 : 365
  const DAY = 86_400_000
  const dated = trips.filter((t) => t.startOn && inYear(t.startOn)).sort((a, b) => a.startOn!.localeCompare(b.startOn!))

  const lanes: number[] = []
  const placed = dated.map((t) => {
    const start = dayOfYear(t.startOn!)
    const len = t.kind === 'trip' ? Math.min(lengthDays(t), total - start) : 1
    const end = start + Math.max(len, 5)
    let lane = lanes.findIndex((free) => free <= start)
    if (lane === -1) {
      lane = lanes.length
      lanes.push(end)
    } else lanes[lane] = end
    return { t, start, len, lane }
  })
  const laneCount = Math.max(1, lanes.length)
  const todayIdx = new Date().getFullYear() === YEAR ? dayOfYear(todayISO()) : -1
  const monthStarts = MONTHS.map((_, m) => Math.floor((+new Date(YEAR, m, 1) - +new Date(YEAR, 0, 1)) / DAY))

  return (
    <figure className="timeline" aria-label={`${YEAR} timeline`}>
      <div className="tl-plot" style={{ height: laneCount * 22 + 12 }}>
        {monthStarts.map((d, m) => (
          <span key={m} className="tl-month-line" style={{ left: `${(d / total) * 100}%` }} />
        ))}
        {todayIdx >= 0 && <span className="tl-today" style={{ left: `${(todayIdx / total) * 100}%` }} title="Today" />}
        {placed.map(({ t, start, len, lane }) => (
          <button
            key={t.id}
            className={`tl-item ${t.kind} ${t.status === 'done' ? 'done' : ''} ${start / total > 0.75 ? 'edge-r' : start / total < 0.12 ? 'edge-l' : ''}`}
            style={{
              left: `${(start / total) * 100}%`,
              width: t.kind === 'trip' ? `max(8px, ${(len / total) * 100}%)` : undefined,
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
        {MONTHS.map((m, i) => (
          <span key={m} style={{ left: `${(monthStarts[i] / total) * 100}%` }}>{m}</span>
        ))}
      </div>
      <div className="tl-legend">
        <span><i className="lg trip" /> Trip</span>
        <span><i className="lg trip done" /> Done</span>
        <span><i className="lg event" /> Event</span>
        {todayIdx >= 0 && <span><i className="lg today" /> Today</span>}
      </div>
    </figure>
  )
}
