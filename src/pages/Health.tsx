import { useState } from 'react'
import DatePicker from '../components/DatePicker'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import Meals from '../components/Meals'
import { Metric, PageHeader, Spark } from '../components/ui'
import { useHabits, useSetting, useWorkouts, type Exercise } from '../lib/db'
import { showToast } from '../lib/toast'
import {
  RACES_DEFAULT,
  RACE_ICON,
  SPORTS,
  formatClock,
  formatMinutes,
  goalPace,
  parseTime,
  raceCountdown,
  weekStart,
  type Race,
  type Sport,
} from '../lib/health'
import { addDays } from '../lib/faith'
import { formatDate, inLast12Months, perMonth, todayISO } from '../lib/year'

export default function Health() {
  // Habits live on their own page, but logging a workout still ticks the ones linked to it.
  const { keepForWorkout } = useHabits()
  return (
    <div className="page">
      <PageHeader icon="fitness_center" title="Health" sub="Meals and calories, training and the races you're working toward." />
      <div className="stack">
        <Meals />
        <Training keepForWorkout={keepForWorkout} />
        <Races />
      </div>
    </div>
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
          <RaceCard
            key={r.id}
            race={r}
            onChange={(p) => patch(r.id, p)}
            onRemove={() => {
              const before = races
              setRaces(races.filter((x) => x.id !== r.id))
              showToast({ text: `Removed ${r.name}`, actions: [{ label: 'Undo', run: () => setRaces(before) }] })
            }}
          />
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
          <button className="btn ghost sm icon" onClick={onRemove} aria-label={`Remove ${r.name}`}>
            <Icon name="close" size="sm" />
          </button>
        )}
      </div>

      <div className="race-fields">
        <label className="field">
          <span>Date</span>
          <DatePicker size="sm" value={r.date} onChange={(date) => onChange({ date })} aria-label="Race date" />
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

type LiftRow = { name: string; sets: string; reps: string; weight: string }
const blankLift = (): LiftRow => ({ name: '', sets: '', reps: '', weight: '' })
const num = (v: string) => (v ? Number(v) : undefined)

type SetChip = { text: string; drop: boolean }

/** One line per exercise with its sets in order; "(drop set)" entries join the exercise they belong to. */
function groupLifts(list: Exercise[], unit: string) {
  const groups = new Map<string, { name: string; sets: SetChip[] }>()
  for (const x of list) {
    const name = x.name.replace(/\s*\(drop ?sets?\)\s*$/i, '')
    const key = name.toLowerCase()
    if (!groups.has(key)) groups.set(key, { name, sets: [] })
    const load = x.weight ? `${x.weight} ${unit}` : ''
    const text = x.reps ? (load ? `${load} × ${x.reps}` : `${x.reps} reps`) : load
    const drop = name !== x.name
    const { sets } = groups.get(key)!
    const n = x.sets ?? 1
    // Sets with reps are drawn one by one; past a handful, or with no reps, they're counted instead.
    if (x.reps && n <= 6) for (let i = 0; i < n; i++) sets.push({ text, drop })
    else sets.push({ text: [x.sets ? `${n} ${n === 1 ? 'set' : 'sets'}` : '', text].filter(Boolean).join(' · '), drop })
  }
  return [...groups.values()]
}
const countSets = (list: { exercises?: Exercise[] }[]) => list.reduce((n, w) => n + (w.exercises ?? []).reduce((m, x) => m + (x.sets ?? 1), 0), 0)

function Training({ keepForWorkout }: { keepForWorkout: (sport: Sport, day: string) => string[] }) {
  const { workouts, loading, error, add, remove } = useWorkouts()
  const [unit, setUnit] = useSetting<'lb' | 'kg'>('health:weight-unit', 'lb')
  const [lifts, setLifts] = useState<LiftRow[]>([blankLift()])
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
  // The numbers below the form are for the sport picked in it.
  const mine = workouts.filter((w) => w.sport === form.sport)
  const thisWeek = mine.filter((w) => w.day >= monday && w.day <= addDays(monday, 6))
  const lastWeek = mine.filter((w) => w.day >= addDays(monday, -7) && w.day < monday)
  const lastYear = mine.filter((w) => inLast12Months(w.day))
  const sessions = (list: typeof workouts) => <>{list.length}<small> {list.length === 1 ? 'session' : 'sessions'}</small></>
  /** What a set of sessions adds up to: sets for lifting, distance and time for the rest. */
  const amount = (list: typeof workouts) => {
    if (form.sport === 'lift') {
      const n = countSets(list)
      return `${n} ${n === 1 ? 'set' : 'sets'}`
    }
    const distance = list.reduce((t, w) => t + (w.distance ?? 0), 0)
    const minutes = list.reduce((t, w) => t + (w.minutes ?? 0), 0)
    return [sportInfo.unit ? `${+distance.toFixed(1)} ${sportInfo.unit}` : '', formatMinutes(minutes)].filter(Boolean).join(' · ')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const minutes = form.minutes && form.sport !== 'lift' ? Math.round(Number(form.minutes)) : undefined
    const distance = form.distance && sportInfo.unit ? Number(form.distance) : undefined
    const exercises: Exercise[] =
      form.sport === 'lift'
        ? lifts.filter((l) => l.name.trim()).map((l) => ({ name: l.name.trim(), sets: num(l.sets), reps: num(l.reps), weight: num(l.weight) }))
        : []
    if (!minutes && !distance && !form.notes.trim() && !exercises.length) return
    const day = form.day || today
    const saved = await add({ day, sport: form.sport, minutes, distance, notes: form.notes.trim() || undefined, exercises })
    if (!saved) return
    const kept = keepForWorkout(form.sport, day)
    showToast({ text: `Logged ${sportInfo.label.toLowerCase()}${kept.length ? ` · kept ${kept.join(', ')}` : ''}` })
    setForm({ ...form, minutes: '', distance: '', notes: '' })
    setLifts([blankLift()])
  }
  const setLift = (i: number, p: Partial<LiftRow>) => setLifts(lifts.map((l, j) => (j === i ? { ...l, ...p } : l)))

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Icon name="exercise" /> Log training</h2>
          <span className="card-link">Week of {formatDate(monday).replace(/, \d{4}$/, '')}</span>
        </div>
        {error && <div className="alert">Couldn’t save: {error}</div>}
        <form className="log-form" onSubmit={submit}>
          <div className="seg sport-pick" role="radiogroup" aria-label="Sport">
            {SPORTS.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={form.sport === s.id} className={form.sport === s.id ? 'on' : ''} onClick={() => setForm({ ...form, sport: s.id })}>
                <Icon name={s.icon} size="sm" /> {s.label}
              </button>
            ))}
          </div>
          <div className="log-fields">
            <label className="field">
              <span>Day</span>
              <DatePicker size="sm" value={form.day} max={today} clearable={false} onChange={(day) => setForm({ ...form, day: day ?? today })} aria-label="Day" />
            </label>
            {form.sport !== 'lift' && (
              <label className="field">
                <span>Minutes</span>
                <input className="input sm" inputMode="numeric" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value.replace(/[^\d]/g, '') })} />
              </label>
            )}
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
          {form.sport === 'lift' && (
            <div className="lift-rows">
              <div className="lift-head">
                <span>Exercise</span>
                <span>Sets</span>
                <span>Reps</span>
                <span>
                  Weight{' '}
                  <button type="button" className="unit-flip" onClick={() => setUnit(unit === 'lb' ? 'kg' : 'lb')} title="Switch between pounds and kilograms">
                    {unit}
                  </button>
                </span>
                <span />
              </div>
              {lifts.map((l, i) => (
                <div className="lift-row" key={i}>
                  <input className="input sm" placeholder={i ? 'Next exercise' : 'Squat, bench press…'} value={l.name} onChange={(e) => setLift(i, { name: e.target.value })} aria-label={`Exercise ${i + 1}`} />
                  <input className="input sm" inputMode="numeric" value={l.sets} onChange={(e) => setLift(i, { sets: e.target.value.replace(/[^\d]/g, '') })} aria-label={`Sets for exercise ${i + 1}`} />
                  <input className="input sm" inputMode="numeric" value={l.reps} onChange={(e) => setLift(i, { reps: e.target.value.replace(/[^\d]/g, '') })} aria-label={`Reps for exercise ${i + 1}`} />
                  <input className="input sm" inputMode="decimal" value={l.weight} onChange={(e) => setLift(i, { weight: e.target.value.replace(/[^\d.]/g, '') })} aria-label={`Weight for exercise ${i + 1}, ${unit}`} />
                  <button type="button" className="btn ghost sm icon" disabled={lifts.length === 1} onClick={() => setLifts(lifts.filter((_, j) => j !== i))} aria-label={`Remove exercise ${i + 1}`}>
                    <Icon name="close" size="sm" />
                  </button>
                </div>
              ))}
              <button type="button" className="btn ghost sm" onClick={() => setLifts([...lifts, blankLift()])}>
                <Icon name="add" size="sm" /> Another exercise
              </button>
            </div>
          )}
          <button className="btn primary sm" type="submit"><Icon name="add" size="sm" /> Log {sportInfo.label.toLowerCase()}</button>
        </form>

        <div className="summary training-stats">
          <Metric label="This week" value={sessions(thisWeek)} note={amount(thisWeek)} />
          <Metric label="Last week" value={sessions(lastWeek)} note={amount(lastWeek)} />
          <Metric label="Last 12 months" value={sessions(lastYear)} note={amount(lastYear)} />
          <span className="spacer" />
          <Spark counts={perMonth(mine.map((w) => w.day))} unit="sessions" label={`${sportInfo.label} sessions per month, last 12 months`} />
        </div>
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
          <ul className="session-list">
            {workouts.slice(0, 12).map((w) => {
              const s = SPORTS.find((x) => x.id === w.sport)!
              const day = formatDate(w.day).replace(/, \d{4}$/, '')
              const sets = countSets([w])
              const facts =
                w.sport === 'lift'
                  ? [sets ? `${sets} ${sets === 1 ? 'set' : 'sets'}` : '']
                  : [
                      w.distance ? `${w.distance} ${s.unit}` : '',
                      w.minutes ? formatMinutes(w.minutes) : '',
                      w.sport === 'run' && w.minutes && w.distance ? `${formatClock((w.minutes * 60) / w.distance)}/mi` : '',
                    ]
              return (
                <li key={w.id} className="session workout-row">
                  <div className="session-head">
                    <Icon name={s.icon} size="sm" />
                    <b>{s.label}</b>
                    <span className="session-facts">{facts.filter(Boolean).join(' · ')}</span>
                    <span className="session-date">{day}</span>
                    <button className="btn ghost sm icon x" onClick={() => remove(w, `${s.label.toLowerCase()} on ${day}`)} aria-label={`Delete ${s.label} on ${formatDate(w.day)}`}>
                      <Icon name="close" size="sm" />
                    </button>
                  </div>
                  {w.notes && <p className="session-notes">{w.notes}</p>}
                  {w.exercises && (
                    <dl className="lift-log">
                      {groupLifts(w.exercises, unit).map((g) => (
                        <div key={g.name}>
                          <dt>{g.name}</dt>
                          <dd>
                            {g.sets.filter((c) => c.text).map((c, i) => (
                              <span key={i} className={`set-chip ${c.drop ? 'drop' : ''}`} title={c.drop ? 'Drop set' : undefined}>
                                {c.drop && <><span aria-hidden>↓</span><span className="sr-only">Drop set: </span></>}
                                {c.text}
                              </span>
                            ))}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
