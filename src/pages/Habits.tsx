import { useEffect, useRef, useState } from 'react'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { Metric, PageHeader, ProgressBar, Spark } from '../components/ui'
import { useHabits, useSetting, type Habit, type HabitWorkout } from '../lib/db'
import { addDays } from '../lib/faith'
import { SPORTS, STARTER_HABITS, bestStreak, currentStreak, keptRate, lastNDays, weekStart } from '../lib/health'
import { formatDate, perMonth, todayISO } from '../lib/year'

export default function Habits() {
  return (
    <div className="page">
      <PageHeader icon="task_alt" title="Habits" sub="What you want to do every day, and how long you've kept it up." />
      <HabitsCard />
    </div>
  )
}

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const weekday = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAY[new Date(y, m - 1, d).getDay()]
}

function HabitsCard() {
  const { habits, checks, loading, error, add, update, remove, toggle } = useHabits()
  const [editing, setEditing] = useState(false)
  const [range, setRange] = useSetting<'week' | 'year'>('health:habit-range', 'week')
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
          <span className="card-actions">
            {!editing && (
              <div className="seg" role="radiogroup" aria-label="Show">
                <button role="radio" aria-checked={range === 'week'} className={range === 'week' ? 'on' : ''} onClick={() => setRange('week')}>Week</button>
                <button role="radio" aria-checked={range === 'year'} className={range === 'year' ? 'on' : ''} onClick={() => setRange('year')}>Year</button>
              </div>
            )}
            <button className={`btn sm ${editing ? 'primary' : 'ghost'}`} onClick={() => setEditing(!editing)}>
              <Icon name={editing ? 'check' : 'edit'} size="sm" /> {editing ? 'Done' : 'Edit'}
            </button>
          </span>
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
                <button key={h.name} className={`btn sm ${on ? 'good' : ''}`} aria-pressed={on} onClick={() => setPicked((cur) => (cur.includes(h.name) ? cur.filter((p) => p !== h.name) : [...cur, h.name]))}>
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

          {range === 'year' && !editing ? (
            <HabitYear live={live} checks={checks} toggle={toggle} today={today} />
          ) : (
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
                      <select
                        className="select sm habit-link"
                        value={h.workout ?? ''}
                        onChange={(e) => update(h.id, { workout: (e.target.value || undefined) as HabitWorkout | undefined })}
                        aria-label={`Keep ${h.name} automatically when I log…`}
                        title="Keep this habit automatically when you log a workout"
                      >
                        <option value="">Tick by hand</option>
                        <option value="any">Ticks with any workout</option>
                        {SPORTS.map((s) => (
                          <option key={s.id} value={s.id}>Ticks with a {s.label.toLowerCase()}</option>
                        ))}
                      </select>
                      <button className="btn ghost sm" onClick={() => update(h.id, { archived: true })} aria-label={`Pause ${h.name}`} title="Pause (keeps history)"><Icon name="pause" size="sm" /> <span className="btn-text">Pause</span></button>
                      <button
                        className="btn ghost sm danger"
                        onClick={() => remove(h)}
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
                      {h.workout && (
                        <span className="habit-auto" title={`Ticks itself when you log ${h.workout === 'any' ? 'any workout' : `a ${SPORTS.find((s) => s.id === h.workout)?.label.toLowerCase()}`}`}>
                          <Icon name="bolt" size="sm" />
                        </span>
                      )}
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
          )}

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

/* ---------------- Habits: the past year ---------------- */

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** A calendar of the last 12 months, one square a day: all habits together, or one habit (tap a day to fix it). */
function HabitYear({ live, checks, toggle, today }: { live: Habit[]; checks: Record<string, Set<string>>; toggle: (id: string, day: string) => void; today: string }) {
  const [pick, setPick] = useState<string>('all')
  const habit = live.find((h) => h.id === pick)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth // today is at the right
  }, [])

  const first = weekStart(addDays(today, -364))
  const days: string[] = []
  for (let d = first; d <= today; d = addDays(d, 1)) days.push(d)
  const yearDays = days.filter((d) => d >= addDays(today, -364))
  const weeks = Math.ceil(days.length / 7)
  // Label a column with its month when that month starts inside it.
  const labels = Array.from({ length: weeks }, (_, w) => {
    const col = days.slice(w * 7, w * 7 + 7)
    const start = col.find((d) => d.endsWith('-01'))
    if (start) return MONTH_SHORT[Number(start.slice(5, 7)) - 1]
    // The first column names its month too, unless the next month's label is right beside it.
    const soon = days.slice(7, 21).some((d) => d.endsWith('-01'))
    return w === 0 && !soon ? MONTH_SHORT[Number(col[0].slice(5, 7)) - 1] : ''
  })

  const keptOn = (d: string) => live.filter((h) => checks[h.id]?.has(d)).length
  const level = (d: string) => {
    if (habit) return checks[habit.id]?.has(d) ? 4 : 0
    if (!live.length) return 0
    const r = keptOn(d) / live.length
    return r === 0 ? 0 : r < 0.34 ? 1 : r < 0.67 ? 2 : r < 1 ? 3 : 4
  }
  const sel = habit ? checks[habit.id] ?? new Set<string>() : undefined
  const kept = habit ? yearDays.filter((d) => sel!.has(d)).length : yearDays.filter((d) => live.length && keptOn(d) === live.length).length
  const checkIns = yearDays.reduce((n, d) => n + keptOn(d), 0)

  return (
    <div className="habit-year">
      <div className="chip-row" role="radiogroup" aria-label="Which habit">
        <button role="radio" aria-checked={!habit} className={`btn sm ${!habit ? 'primary' : ''}`} onClick={() => setPick('all')}>All habits</button>
        {live.map((h) => (
          <button key={h.id} role="radio" aria-checked={pick === h.id} className={`btn sm ${pick === h.id ? 'primary' : ''}`} onClick={() => setPick(h.id)}>
            <Icon name={h.icon ?? 'check_circle'} size="sm" /> {h.name}
          </button>
        ))}
      </div>

      <div className="summary year-stats">
        {habit ? (
          <>
            <Metric label="Days kept" value={<>{kept}<small> / 365</small></>} note={`${Math.round((kept / 365) * 100)}% of the year`} />
            <Metric label="Streak now" value={<>{currentStreak(sel!, today)}<small> days</small></>} />
            <Metric label="Best streak" value={<>{bestStreak(sel!)}<small> days</small></>} />
          </>
        ) : (
          <>
            <Metric label="Perfect days" value={kept} note="Every habit kept" />
            <Metric label="Check-ins" value={checkIns} note="last 12 months" />
            <Metric label="Days with any" value={yearDays.filter((d) => keptOn(d) > 0).length} />
          </>
        )}
      </div>

      <div className="heat-scroll" ref={scroller}>
        <div className="heat-months" style={{ gridTemplateColumns: `repeat(${weeks}, var(--cell))` }} aria-hidden>
          {labels.map((l, i) => <span key={i}>{l}</span>)}
        </div>
        <div className="heat-body">
          <div className="heat-wd" aria-hidden><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span /></div>
          <div className={`heat ${habit ? 'one' : ''}`} style={{ gridTemplateColumns: `repeat(${weeks}, var(--cell))` }} role="grid" aria-label={habit ? `${habit.name}, last 12 months` : 'All habits, last 12 months'}>
            {days.map((d) => {
              const before = d < addDays(today, -364)
              const n = keptOn(d)
              const tip = `${formatDate(d)} · ${habit ? (sel!.has(d) ? 'kept' : 'not kept') : `${n} of ${live.length} kept`}`
              return habit && !before ? (
                <button key={d} className={`heat-cell l${level(d)} ${d === today ? 'today' : ''}`} title={tip} aria-label={tip} aria-pressed={sel!.has(d)} onClick={() => toggle(habit.id, d)} />
              ) : (
                <span key={d} className={`heat-cell l${before ? 'x' : level(d)} ${d === today ? 'today' : ''}`} title={before ? undefined : tip} />
              )
            })}
          </div>
        </div>
      </div>
      <div className="heat-legend" aria-hidden>
        {habit ? (
          <>
            <span><i className="heat-cell l0" /> Missed</span>
            <span><i className="heat-cell l4" /> Kept · tap a day to change it</span>
          </>
        ) : (
          <>
            Less <i className="heat-cell l0" /><i className="heat-cell l1" /><i className="heat-cell l2" /><i className="heat-cell l3" /><i className="heat-cell l4" /> All kept
          </>
        )}
      </div>

      {!habit && live.length > 1 && (
        <ul className="year-bars">
          {live
            .map((h) => ({ h, n: yearDays.filter((d) => checks[h.id]?.has(d)).length }))
            .sort((a, b) => b.n - a.n)
            .map(({ h, n }) => (
              <li key={h.id}>
                <button className="year-bar" onClick={() => setPick(h.id)}>
                  <span className="nm"><Icon name={h.icon ?? 'check_circle'} size="sm" /> {h.name}</span>
                  <span className="bar"><i style={{ width: `${(n / 365) * 100}%` }} /></span>
                  <span className="num">{n} <small>days</small></span>
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}
