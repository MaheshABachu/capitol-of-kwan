// Meals and calories: what was eaten each day, against an optional daily goal.
import { useRef, useState } from 'react'
import { useMeals, useSetting } from '../lib/db'
import { CALORIE_GOAL, MEALS, lastNDays, mealForHour, sumCalories, type MealKind } from '../lib/health'
import { showToast } from '../lib/toast'
import { formatDate, formatShortDate, todayISO } from '../lib/year'
import DatePicker from './DatePicker'
import DraftField from './DraftField'
import Icon from './Icon'
import { Metric, ProgressBar } from './ui'

const MACROS = [
  { id: 'protein', label: 'Protein' },
  { id: 'carbs', label: 'Carbs' },
  { id: 'fat', label: 'Fat' },
] as const
const NO_MACROS = { protein: '', carbs: '', fat: '' }

const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max)
const weekday = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' })
}

export default function Meals() {
  const { meals, loading, error, add, remove } = useMeals()
  const [goal, setGoal, goalState] = useSetting<number | null>(CALORIE_GOAL, null)
  const today = todayISO()
  const [day, setDay] = useState(today)
  const [meal, setMeal] = useState<MealKind>(() => mealForHour(new Date().getHours()))
  const [name, setName] = useState('')
  const [calories, setCalories] = useState('')
  const [macros, setMacros] = useState(NO_MACROS)
  /** The numbers came from an earlier entry, not from typing. */
  const [filled, setFilled] = useState(false)
  const [saving, setSaving] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  const eaten = meals.filter((m) => m.day === day)
  const total = sumCalories(eaten)
  const uncounted = eaten.filter((m) => m.calories === undefined).length
  const week = lastNDays(today, 7).map((d) => {
    const list = meals.filter((m) => m.day === d && m.calories !== undefined)
    return { d, logged: list.length > 0, total: sumCalories(list) }
  })
  const logged = week.filter((w) => w.logged)
  const average = logged.length ? Math.round(logged.reduce((n, w) => n + w.total, 0) / logged.length) : undefined

  // Foods eaten before, latest first: choosing one again fills in its numbers.
  const before = new Map<string, (typeof meals)[number]>()
  for (const m of meals) {
    const key = m.name.toLowerCase()
    if (!before.has(key)) before.set(key, m)
  }

  const typeName = (v: string) => {
    setName(v)
    const known = before.get(v.trim().toLowerCase())
    if (known && (filled || (!calories && MACROS.every((x) => !macros[x.id])))) {
      setCalories(known.calories?.toString() ?? '')
      setMacros({ protein: known.protein?.toString() ?? '', carbs: known.carbs?.toString() ?? '', fat: known.fat?.toString() ?? '' })
      setFilled(true)
    } else if (!known && filled) {
      // It's a different food now, so its numbers no longer apply.
      setCalories('')
      setMacros(NO_MACROS)
      setFilled(false)
    }
  }

  const grams = (v: string) => (v ? Number(v) : undefined)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || saving) return
    setSaving(true)
    const saved = await add({ day, meal, name: name.trim(), calories: calories ? Number(calories) : undefined, protein: grams(macros.protein), carbs: grams(macros.carbs), fat: grams(macros.fat) })
    setSaving(false)
    if (!saved) return
    showToast({ text: `Logged “${name.trim()}”${day === today ? '' : ` on ${formatShortDate(day)}`}` })
    setName('')
    setCalories('')
    setMacros(NO_MACROS)
    setFilled(false)
    nameRef.current?.focus()
  }

  const problem = error ?? goalState.error

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Icon name="restaurant" /> Meals</h2>
        <DatePicker size="sm" value={day} max={today} clearable={false} onChange={(d) => setDay(d ?? today)} aria-label="Day" className="meal-date" />
      </div>
      {problem && <div className="alert">Couldn’t save or load: {problem}</div>}

      <div className="summary">
        <div className="metric" style={{ minWidth: 150 }}>
          <span className="metric-label">{day === today ? 'Calories today' : `Calories, ${formatShortDate(day)}`}</span>
          <span className="metric-value">{total.toLocaleString()}{goal ? <small> / {goal.toLocaleString()}</small> : null}</span>
          {goal ? <ProgressBar value={total} max={goal} label="Calories against your goal" /> : null}
          {uncounted > 0 && <span className="metric-note">{uncounted} without calories</span>}
        </div>
        {goal ? <Metric label={total > goal ? 'Over goal' : 'Left'} value={Math.abs(goal - total).toLocaleString()} /> : null}
        {MACROS.map((x) => (
          <Metric key={x.id} label={x.label} value={<>{eaten.reduce((n, m) => n + (m[x.id] ?? 0), 0)}<small> g</small></>} />
        ))}
        <Metric label="7-day average" value={average === undefined ? '—' : average.toLocaleString()} note="Days with calories logged" />
        <span className="spacer" />
        <label className="field goal-field">
          <span>Daily goal</span>
          <DraftField
            inputMode="numeric"
            placeholder="e.g. 2200"
            value={goal?.toString()}
            onSave={(v) => setGoal(Number(digits(v ?? '', 5)) || null)}
          />
        </label>
      </div>

      <div className="meal-week" role="group" aria-label="Last 7 days">
        {week.map((w) => (
          <button
            key={w.d}
            type="button"
            className={`meal-day ${w.d === day ? 'on' : ''}`}
            aria-pressed={w.d === day}
            aria-label={`${formatDate(w.d)}: ${w.logged ? `${w.total} calories` : 'no calories logged'}`}
            onClick={() => setDay(w.d)}
          >
            <small>{w.d === today ? 'Today' : weekday(w.d)}</small>
            <b>{w.logged ? w.total.toLocaleString() : '—'}</b>
          </button>
        ))}
      </div>

      <form className="log-form" onSubmit={submit}>
        <div className="seg" role="radiogroup" aria-label="Meal">
          {MEALS.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={meal === m.id} className={meal === m.id ? 'on' : ''} onClick={() => setMeal(m.id)}>
              <Icon name={m.icon} size="sm" /> {m.label}
            </button>
          ))}
        </div>
        <div className="meal-fields">
          <label className="field food">
            <span>Food</span>
            <input ref={nameRef} className="input" list="foods-before" maxLength={200} placeholder="Oatmeal and a banana" value={name} onChange={(e) => typeName(e.target.value)} />
          </label>
          <datalist id="foods-before">
            {[...before.values()].slice(0, 100).map((m) => (
              <option key={m.id} value={m.name}>{m.calories === undefined ? '' : `${m.calories} cal`}</option>
            ))}
          </datalist>
          <label className="field">
            <span>Calories</span>
            <input className="input" inputMode="numeric" value={calories} onChange={(e) => { setCalories(digits(e.target.value, 4)); setFilled(false) }} />
          </label>
          {MACROS.map((x) => (
            <label key={x.id} className="field">
              <span>{x.label} (g)</span>
              <input className="input" inputMode="numeric" value={macros[x.id]} onChange={(e) => { setMacros({ ...macros, [x.id]: digits(e.target.value, 3) }); setFilled(false) }} />
            </label>
          ))}
          <button className="btn primary" type="submit" disabled={!name.trim() || saving}><Icon name="add" size="sm" /> Log</button>
        </div>
      </form>

      {loading ? (
        <p className="hint">Loading…</p>
      ) : !eaten.length ? (
        <p className="hint" style={{ marginTop: 12 }}>Nothing logged {day === today ? 'today' : 'that day'} yet. Foods you log are remembered, so next time their calories fill in.</p>
      ) : (
        MEALS.map((k) => {
          const list = eaten.filter((m) => m.meal === k.id).reverse()
          if (!list.length) return null
          return (
            <div key={k.id} className="meal-group">
              <div className="meal-group-head">
                <span><Icon name={k.icon} size="sm" /> {k.label}</span>
                <span>{sumCalories(list).toLocaleString()} cal</span>
              </div>
              <ul className="mini-list">
                {list.map((m) => (
                  <li key={m.id} className="mini-row workout-row">
                    <span className="mini-title">{m.name}<small>{MACROS.filter((x) => m[x.id] !== undefined).map((x) => `${m[x.id]} g ${x.label.toLowerCase()}`).join(' · ')}</small></span>
                    <span className="muted">{m.calories === undefined ? 'no calories' : `${m.calories.toLocaleString()} cal${m.estimated ? ' (est.)' : ''}`}</span>
                    <button className="btn ghost sm icon x" onClick={() => remove(m)} aria-label={`Delete ${m.name}`}>
                      <Icon name="close" size="sm" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })
      )}
    </section>
  )
}
