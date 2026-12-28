import { useState } from 'react'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { Metric, PageHeader, ProgressBar, Spark } from '../components/ui'
import { useHabits, useSetting, useWorkouts, type Habit } from '../lib/db'
import {
  RACES_DEFAULT,
  RACE_ICON,
  SPORTS,
  STARTER_HABITS,
  bestStreak,
  currentStreak,
  formatClock,
  formatMinutes,
  goalPace,
  keptRate,
  lastNDays,
  parseTime,
  raceCountdown,
  weekStart,
  type Race,
  type Sport,
} from '../lib/health'
import { addDays } from '../lib/faith'
import { formatDate, inLast12Months, perMonth, todayISO } from '../lib/year'

export default function Health() {
  return (
    <div className="page">
      <PageHeader
        icon="fitness_center"
        title="Health & Habits"
        sub="Daily habits, training and the races you're working toward."
      />
      <div className="stack">
        <Habits />
        <Races />
        <Training />
      </div>
    </div>
  )
}

/* ---------------- Habits ---------------- */

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const weekday = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAY[new Date(y, m - 1, d).getDay()]
}

function Habits() {
  const { habits, checks, loading, error, add, update, remove, toggle } = useHabits()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const today = todayISO()
  const week = lastNDays(today, 7)
  const live = habits.filter((h) => !h.archived)
  const archived = habits.filter((h) => h.archived)
  const keptToday = live.filter((h) => checks[h.id]?.has(today)).length
  const perfect = new Set<string>()
  if (live.length) {
    const days = new Set(live.flatMap((h) => [...(checks[h.id] ?? [])]))
    for (const d of days) if (live.every((h) => checks[h.id]?.has(d))) perfect.add(d)
  }
  const allChecks = live.flatMap((h) => [...(checks[h.id] ?? [])])
  const bestNow = live.reduce((m, h) => Math.max(m, currentStreak(checks[h.id] ?? new Set(), today)), 0)

  const addForm = (
    <form
              className="mini-add"
              style={{ marginTop: 10 }}
              onSubmit={(e) => {
                e.preventDefault()
                if (draft.trim()) add([{ name: draft.trim() }])
                setDraft('')
              }}
            >
              <input className="input" placeholder="+ Add a habit" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Add a habit" />
            </form>
  )

  const move = (h: Habit, dir: -1 | 1) => {
    const i = live.indexOf(h)
    const other = live[i + dir]
    if (!other) return
    update(h.id, { position: other.position })
    update(other.id, { position: h.position })
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Icon name="task_alt" /> Habits</h2>
        {!!habits.length && (
          <button className={`btn sm ${editing ? 'primary' : 'ghost'}`} onClick={() => setEditing(!editing)}>
            <Icon name={editing ? 'check' : 'edit'} size="sm" /> {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </div>
      {error && <div className="alert">Couldn’t save: {error}</div>}

      {!loading && !habits.length ? (
        <div className="starter-pick">
          <p className="hint">Pick a few to start with, or type your own below.</p>
          <div className="chip-row">
            {STARTER_HABITS.map((h) => {
              const on = picked.includes(h.name)
              return (
                <button key={h.name} className={`btn sm ${on ? 'good' : ''}`} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((p) => p !== h.name) : [...picked, h.name])}>
                  {on ? '✓' : <Icon name={h.icon} size="sm" />} {h.name}
                </button>
              )
            })}
          </div>
          <button className="btn accent" disabled={!picked.length} onClick={() => add(STARTER_HABITS.filter((h) => picked.includes(h.name)))}>
            {picked.length ? `Add ${picked.length} habit${picked.length > 1 ? 's' : ''}` : 'Pick some above'}
          </button>
          {addForm}
        </div>
      ) : (
        <>
          <div className="summary" style={{ marginBottom: 12 }}>
            <div className="metric" style={{ minWidth: 140 }}>
              <span className="metric-label">Kept today</span>
              <span className="metric-value">{keptToday}<small> / {live.length}</small></span>
              <ProgressBar value={keptToday} max={live.length} label="Habits kept today" />
            </div>
            <Metric label="Longest live streak" value={<>{bestNow}<small> {bestNow === 1 ? 'day' : 'days'}</small></>} />
            <Metric label={`Perfect days`} value={perfect.size} note="Every habit kept" />
            <span className="spacer" />
            <Spark counts={perMonth(allChecks)} unit="check-ins" label="Habit check-ins per month, last 12 months" />
          </div>

          <div className="habit-table" role="table" aria-label="Habits, last 7 days">
            <div className="habit-row head" role="row">
              <span role="columnheader">Habit</span>
              <span className="habit-days" role="presentation">
                {week.map((d) => (
                  <span key={d} role="columnheader" className={d === today ? 'now' : ''} title={formatDate(d)}>{weekday(d)}</span>
                ))}
              </span>
              <span role="columnheader" className="num">Streak</span>
              <span role="columnheader" className="num">30 days</span>
            </div>
            {live.map((h, i) => {
              const days = checks[h.id] ?? new Set<string>()
              const streak = currentStreak(days, today)
              return (
                <div key={h.id} className={`habit-row ${days.has(today) ? 'kept' : ''} ${editing ? 'editing' : ''}`} role="row">
                  {editing ? (
                    <span className="habit-edit" role="cell">
                      <DraftField value={h.name} onSave={(name) => name && update(h.id, { name })} />
                      <button className="btn ghost sm icon" disabled={i === 0} onClick={() => move(h, -1)} aria-label={`Move ${h.name} up`}><Icon name="arrow_upward" size="sm" /></button>
                      <button className="btn ghost sm icon" disabled={i === live.length - 1} onClick={() => move(h, 1)} aria-label={`Move ${h.name} down`}><Icon name="arrow_downward" size="sm" /></button>
                      <button className="btn ghost sm icon" onClick={() => update(h.id, { archived: true })} aria-label={`Pause ${h.name}`} title="Pause (keeps history)"><Icon name="pause" size="sm" /> <span className="btn-text">Pause</span></button>
                      <button
                        className="btn ghost sm icon danger"
                        onClick={() => confirm(`Delete “${h.name}” and all ${days.size} check-ins?`) && remove(h.id)}
                        aria-label={`Delete ${h.name}`}
                      >
                        <Icon name="delete" size="sm" /> <span className="btn-text">Delete</span>
                      </button>
                    </span>
                  ) : (
                    <button className="habit-name" role="cell" onClick={() => toggle(h.id, today)} aria-pressed={days.has(today)} title={days.has(today) ? 'Kept today · click to undo' : 'Mark kept today'}>
                      <span className="habit-check" aria-hidden>{days.has(today) ? '✓' : ''}</span>
                      <Icon name={h.icon ?? 'check_circle'} size="sm" />
                      <span className="nm">{h.name}</span>
                    </button>
                  )}
                  {!editing && (
                  <span className="habit-days" role="cell">
                    {week.map((d) => (
                      <button
                        key={d}
                        className={`habit-day ${days.has(d) ? 'on' : ''} ${d === today ? 'today' : ''}`}
                        aria-pressed={days.has(d)}
                        aria-label={`${h.name}, ${formatDate(d)}: ${days.has(d) ? 'kept' : 'not kept'}`}
                        title={formatDate(d)}
                        onClick={() => toggle(h.id, d)}
                      >
                        {days.has(d) ? '✓' : <span className="wd" aria-hidden>{weekday(d).slice(0, 1)}</span>}
                      </button>
                    ))}
                  </span>
                  )}
                  {!editing && (
                  <>
                  <span className="num streak" role="cell" title={`Best: ${bestStreak(days)} days`}>
                    {streak ? <><Icon name="local_fire_department" size="sm" /> {streak}</> : <span className="muted">0</span>}
                  </span>
                  <span className="num" role="cell">{Math.round(keptRate(days, today) * 100)}%</span>
                  </>
                  )}
                </div>
              )
            })}
          </div>

          {addForm}

          {editing && !!archived.length && (
            <div style={{ marginTop: 12 }}>
              <span className="mini-label">Paused</span>
              <ul className="mini-list">
                {archived.map((h) => (
                  <li key={h.id} className="mini-row">
                    <span className="mini-title">{h.name}<small>{checks[h.id]?.size ?? 0} check-ins</small></span>
                    <button className="btn sm" onClick={() => update(h.id, { archived: false })}>Resume</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}

/* ---------------- Races ---------------- */

function Races() {
  const [races, setRaces] = useSetting<Race[]>('health:races', RACES_DEFAULT)
  const patch = (id: string, p: Partial<Race>) => setRaces(races.map((r) => (r.id === id ? { ...r, ...p } : r)))
  // Sorted by date when the page opens, then kept in place so a card doesn't jump while it's being edited.
  const [order, setOrder] = useState<string[] | null>(null)
  const byDate = [...races].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
  if (order === null && races.length) setOrder(byDate.map((r) => r.id))
  const rank = (id: string) => { const i = order?.indexOf(id) ?? -1; return i === -1 ? Infinity : i }
  const sorted = order ? [...races].sort((a, b) => rank(a.id) - rank(b.id)) : byDate
  const done = races.filter((r) => r.done).length

  const addRace = () =>
    setRaces([...races, { id: crypto.randomUUID(), kind: 'run', name: 'New race', done: false }])

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Icon name="emoji_events" /> Races & events</h2>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {!!races.length && <span className="pace-badge neutral">{done} / {races.length} done</span>}
          <button className="btn ghost sm" onClick={addRace}><Icon name="add" size="sm" /> Add a race</button>
        </span>
      </div>
      {!races.length && <p className="hint">No races yet. Add a 5K, a triathlon, a competition: anything with a date to train for, and see the countdown here.</p>}
      <div className="race-grid">
        {sorted.map((r) => (
          <RaceCard key={r.id} race={r} onChange={(p) => patch(r.id, p)} onRemove={() => setRaces(races.filter((x) => x.id !== r.id))} />
        ))}
      </div>
    </section>
  )
}

function RaceCard({ race: r, onChange, onRemove }: { race: Race; onChange: (p: Partial<Race>) => void; onRemove?: () => void }) {
  const cd = raceCountdown(r)
  const pace = r.kind === 'run' ? goalPace(r.goal, r.distanceMi) : undefined
  const goalSec = parseTime(r.goal)
  const resultSec = r.kind !== 'show' ? parseTime(r.result) : undefined
  const beat = goalSec && resultSec ? resultSec <= goalSec : undefined
  const today = todayISO()

  return (
    <article className={`race ${r.done ? 'done' : ''}`}>
      <div className="race-top">
        <div className={`ring ${r.done ? 'done' : ''}`}>
          <b>{r.done ? '✓' : cd ? (cd.days > 0 ? (cd.days > 99 ? cd.weeks : cd.days) : cd.days === 0 ? '!' : '—') : '?'}</b>
          <span>{r.done ? 'done' : cd ? (cd.days > 99 ? 'weeks' : cd.days > 0 ? 'days' : cd.days === 0 ? 'today' : 'passed') : 'no date'}</span>
        </div>
        <div className="race-head">
          <span className="race-kind"><Icon name={RACE_ICON[r.kind]} size="sm" /> {r.kind === 'tri' ? 'Triathlon' : r.kind === 'show' ? 'Bodybuilding' : 'Run'}</span>
          <DraftField value={r.name} onSave={(name) => name && onChange({ name })} />
        </div>
        {onRemove && (
          <button className="btn ghost sm icon" onClick={() => confirm(`Remove ${r.name}?`) && onRemove()} aria-label={`Remove ${r.name}`}>
            <Icon name="close" size="sm" />
          </button>
        )}
      </div>

      <div className="race-fields">
        <label className="field">
          <span>Date</span>
          <input type="date" className="input sm" value={r.date ?? ''} onChange={(e) => onChange({ date: e.target.value || undefined })} />
        </label>
        {r.kind === 'run' && (
          <label className="field">
            <span>Distance</span>
            <select className="select sm" value={r.distanceMi ?? ''} onChange={(e) => onChange({ distanceMi: Number(e.target.value) || undefined })}>
              <option value="">—</option>
              <option value={3.1069}>5K</option>
              <option value={6.2137}>10K</option>
              <option value={13.1094}>Half</option>
              <option value={26.2188}>Marathon</option>
            </select>
          </label>
        )}
        {r.kind !== 'show' && (
          <label className="field">
            <span>Goal time</span>
            <DraftField placeholder="h:mm:ss" value={r.goal} onSave={(goal) => onChange({ goal })} />
          </label>
        )}
        <label className="field">
          <span>{r.kind === 'show' ? 'Placing' : 'Finish time'}</span>
          <DraftField placeholder={r.kind === 'show' ? 'Class & place' : 'h:mm:ss'} value={r.result} onSave={(result) => onChange({ result })} />
        </label>
      </div>

      <ul className="race-facts">
        {pace && (
          <li>
            <Icon name="speed" size="sm" /> Goal pace <b>{pace.perMi}/mi</b> <span className="muted">· {pace.perKm}/km</span>
          </li>
        )}
        {cd && !r.done && cd.days > 0 && (
          <li>
            <Icon name="calendar_month" size="sm" />
            {cd.inPrep ? (
              <>In the {cd.prep}-week build · <b>week {cd.prep - cd.weeks + 1}</b></>
            ) : (
              <>{cd.prep}-week build starts <b>{formatDate(cd.prepStart)}</b>{cd.prepStart > today && <span className="muted"> · {cd.weeks - cd.prep} wks away</span>}</>
            )}
          </li>
        )}
        {!r.date && <li className="muted"><Icon name="search" size="sm" /> Pick a race and set its date</li>}
        {beat !== undefined && (
          <li className={beat ? 'good' : 'bad'}>
            <Icon name={beat ? 'emoji_events' : 'timer'} size="sm" /> {beat ? 'Beat the goal' : 'Over the goal'}
          </li>
        )}
      </ul>

      <label className="toggle">
        <input type="checkbox" checked={r.done} onChange={(e) => onChange({ done: e.target.checked })} />
        {r.kind === 'show' ? 'Stepped on stage' : 'Crossed the line'}
      </label>
    </article>
  )
}

/* ---------------- Training log ---------------- */

function Training() {
  const { workouts, loading, error, add, remove } = useWorkouts()
  const today = todayISO()
  const [form, setForm] = useState<{ day: string; sport: Sport; minutes: string; distance: string; notes: string }>({
    day: today,
    sport: 'run',
    minutes: '',
    distance: '',
    notes: '',
  })
  const sportInfo = SPORTS.find((s) => s.id === form.sport)!

  const monday = weekStart(today)
  const thisWeek = workouts.filter((w) => w.day >= monday && w.day <= addDays(monday, 6))
  const lastWeek = workouts.filter((w) => w.day >= addDays(monday, -7) && w.day < monday)
  const mins = (list: typeof workouts) => list.reduce((s, w) => s + (w.minutes ?? 0), 0)
  const totals = SPORTS.map((s) => {
    const list = thisWeek.filter((w) => w.sport === s.id)
    return { ...s, sessions: list.length, minutes: mins(list), distance: list.reduce((t, w) => t + (w.distance ?? 0), 0) }
  }).filter((t) => t.sessions)
  const yearCount = workouts.filter((w) => inLast12Months(w.day)).length

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const minutes = form.minutes ? Math.round(Number(form.minutes)) : undefined
    const distance = form.distance ? Number(form.distance) : undefined
    if (!minutes && !distance && !form.notes.trim()) return
    add({ day: form.day || today, sport: form.sport, minutes, distance, notes: form.notes.trim() || undefined })
    setForm({ ...form, minutes: '', distance: '', notes: '' })
  }

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Icon name="exercise" /> Log training</h2>
          <span className="card-link">Week of {formatDate(monday).replace(/, \d{4}$/, '')}</span>
        </div>
        {error && <div className="alert">Couldn’t save: {error}</div>}
        <form className="log-form" onSubmit={submit}>
          <div className="seg" role="radiogroup" aria-label="Sport">
            {SPORTS.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={form.sport === s.id} className={form.sport === s.id ? 'on' : ''} onClick={() => setForm({ ...form, sport: s.id })}>
                <Icon name={s.icon} size="sm" /> {s.label}
              </button>
            ))}
          </div>
          <div className="log-fields">
            <label className="field">
              <span>Day</span>
              <input type="date" className="input sm" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
            </label>
            <label className="field">
              <span>Minutes</span>
              <input className="input sm" inputMode="numeric" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value.replace(/[^\d]/g, '') })} />
            </label>
            {sportInfo.unit && (
              <label className="field">
                <span>{sportInfo.unit === 'yd' ? 'Yards' : 'Miles'}</span>
                <input className="input sm" inputMode="decimal" value={form.distance} onChange={(e) => setForm({ ...form, distance: e.target.value.replace(/[^\d.]/g, '') })} />
              </label>
            )}
            <label className="field wide">
              <span>Notes</span>
              <input className="input sm" placeholder={form.sport === 'lift' ? 'Push day, legs…' : 'Easy, tempo, long…'} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
          </div>
          <button className="btn primary sm" type="submit"><Icon name="add" size="sm" /> Log {sportInfo.label.toLowerCase()}</button>
        </form>

        <div className="summary" style={{ marginTop: 14 }}>
          <Metric label="This week" value={<>{thisWeek.length}<small> {thisWeek.length === 1 ? 'session' : 'sessions'}</small></>} note={formatMinutes(mins(thisWeek))} />
          <Metric label="Last week" value={<>{lastWeek.length}<small> {lastWeek.length === 1 ? 'session' : 'sessions'}</small></>} note={formatMinutes(mins(lastWeek))} />
          <Metric label="Last 12 months" value={<>{yearCount}<small> {yearCount === 1 ? 'session' : 'sessions'}</small></>} />
          <span className="spacer" />
          <Spark counts={perMonth(workouts.map((w) => w.day))} unit="sessions" label="Training sessions per month, last 12 months" />
        </div>
        {!!totals.length && (
          <ul className="mini-list" style={{ marginTop: 8 }}>
            {totals.map((t) => (
              <li key={t.id} className="mini-row">
                <span className="mini-title"><Icon name={t.icon} size="sm" /> {t.label}<small>{t.sessions}×</small></span>
                <span className="muted">{t.distance ? `${+t.distance.toFixed(1)} ${t.unit} · ` : ''}{formatMinutes(t.minutes)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Icon name="history" /> Recent</h2>
          <span className="card-link">{workouts.length} logged</span>
        </div>
        {loading ? (
          <p className="hint">Loading…</p>
        ) : !workouts.length ? (
          <p className="hint">Nothing logged yet. Walks, runs, rides, swims, gym and yoga sessions show up here.</p>
        ) : (
          <ul className="mini-list">
            {workouts.slice(0, 12).map((w) => {
              const s = SPORTS.find((x) => x.id === w.sport)!
              const pace = w.sport === 'run' && w.minutes && w.distance ? ` · ${formatClock((w.minutes * 60) / w.distance)}/mi` : ''
              return (
                <li key={w.id} className="mini-row workout-row">
                  <span className="mini-date">{formatDate(w.day).replace(/, \d{4}$/, '')}</span>
                  <span className="mini-title">
                    <Icon name={s.icon} size="sm" /> {s.label}
                    <small>
                      {[w.distance ? `${w.distance} ${s.unit}` : '', w.minutes ? formatMinutes(w.minutes) : ''].filter(Boolean).join(' · ')}
                      {pace}
                      {w.notes ? ` · ${w.notes}` : ''}
                    </small>
                  </span>
                  <button className="btn ghost sm icon x" onClick={() => remove(w.id)} aria-label={`Delete ${s.label} on ${formatDate(w.day)}`}>
                    <Icon name="close" size="sm" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
