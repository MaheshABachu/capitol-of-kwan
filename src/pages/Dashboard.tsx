import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon'
import { ProgressBar } from '../components/ui'
import { booksFor, type Canon } from '../data/bible'
import { useAuth } from '../lib/auth'
import { useBibleReadings, useFastDays, useHabits, useListItems, useMeals, useSetting, useTrips, type Item, type ItemStatus, type Kind } from '../lib/db'
import { addDays, bibleProgress, currentFeast, currentRamadan, cycleFast, type Feast, type RamadanPlan } from '../lib/faith'
import { CALORIE_GOAL, MEALS, RACES_DEFAULT, RACE_ICON, currentStreak, raceCountdown, sumCalories, upcomingRaces, type Race } from '../lib/health'
import { useCustomLists, useHidden } from '../lib/prefs'
import { showToast } from '../lib/toast'
import { PRINCIPLES_DEFAULT, lineForToday, type Principles } from '../lib/principles'
import { dateRange, eventType, nextTrip } from '../lib/trips'
import { daysUntil, todayISO } from '../lib/year'

export default function Dashboard() {
  const { session } = useAuth()
  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name = (session?.user.user_metadata?.display_name as string | undefined) ?? session?.user.email?.split('@')[0]
  const { isShown, loading } = useHidden()
  const { lists } = useCustomLists()
  const show = (slug: string) => !loading && isShown(`tracker:${slug}`)
  const [principles] = useSetting<Principles>('principles', PRINCIPLES_DEFAULT)
  const line = show('principles') ? lineForToday(principles.lines) : undefined

  return (
    <div className="page">
      <header className="dash-head">
        <div>
          <h1 className="dash-greet">{greet}{name ? `, ${name}` : ''}</h1>
          <p className="dash-date">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
        {line && (
          <Link to="/principles" className="dash-scroll" title="One of your principles, a different one each day">
            <b>Today’s line · {line.number} of {principles.lines.length}</b>
            {line.text}
          </Link>
        )}
      </header>

      <div className="dash-grid">
        {show('habits') && <HabitsTile />}
        {show('health') && <HealthTile />}
        {show('religious') && <FaithTile />}
        {show('books') && <ListTile kind="book" title="Books" icon="menu_book" to="/books" noun="books" mode="active" doneVerb="Finished" startVerb="Start reading" activeLabel="Reading" />}
        {show('guitar') && <ListTile kind="song" title="Guitar" icon="queue_music" to="/guitar" noun="songs" mode="active" doneVerb="Can play" startVerb="Start learning" activeLabel="Learning" />}
        {show('movies') && <ListTile kind="movie" title="Movies" icon="movie" to="/movies" noun="films" mode="pick" doneVerb="Watched" />}
        {show('music') && <ListTile kind="album" title="Music" icon="album" to="/music" noun="albums" mode="pick" doneVerb="Listened" />}
        {show('events') && <EventsTile />}
        {lists.map((l) => (
          <ListTile key={l.id} kind={l.id} title={l.name} icon={l.icon} to={`/list/${l.id}`} noun={l.noun.many} mode={l.style === 'progress' ? 'active' : 'pick'} doneVerb="Done" startVerb="Start" activeLabel="Doing" />
        ))}
        {!loading && (
          <Link to="/add" className="card tile add-tile">
            <Icon name="add_circle" />
            <b>Add a section</b>
            <span>Guitar, events, faith, habits, health, principles, or a list of your own.</span>
          </Link>
        )}
      </div>
    </div>
  )
}

/* ---------------- List-style tiles (books, guitar, movies, music) ---------------- */

function ListTile({
  kind,
  title,
  icon,
  to,
  noun,
  mode,
  doneVerb,
  startVerb,
  activeLabel,
}: {
  kind: Kind
  title: string
  icon: string
  to: string
  noun: string
  mode: 'active' | 'pick'
  doneVerb: string
  startVerb?: string
  activeLabel?: string
}) {
  const { items, loading, update, add } = useListItems(kind)
  const navigate = useNavigate()
  const [offset, setOffset] = useState(0)
  const [draft, setDraft] = useState('')

  const done = items.filter((i) => i.status === 'done').length
  const total = items.filter((i) => i.status !== 'dropped').length
  const active = items.filter((i) => i.status === 'active')
  const backlog = items.filter((i) => i.status === 'todo')
  const dayIdx = Math.floor(Date.now() / 86_400_000)
  const pick = backlog.length ? backlog[(dayIdx + offset) % backlog.length] : undefined

  const setStatus = (it: Item, status: ItemStatus) =>
    update(it.id, {
      status,
      ...(status === 'done' ? { finishedOn: todayISO() } : {}),
      ...(status === 'active' && !it.startedOn ? { startedOn: todayISO() } : {}),
    })

  return (
    <section className="card tile">
      <div className="card-head">
        <h2 className="card-title"><Icon name={icon} /> {title}</h2>
        <Link to={to} className="card-link">Open →</Link>
      </div>
      <div className="tile-top">
        <span className="big">{done}<small> / {total} {noun}</small></span>
        {active.length > 0 && <span className="pace-badge neutral">{active.length} {activeLabel?.toLowerCase() ?? 'in progress'}</span>}
      </div>
      <ProgressBar value={done} max={total} label={`${title} progress`} />

      {loading ? (
        <p className="hint">Loading…</p>
      ) : !items.length ? (
        <p className="hint">No {noun} yet. <Link to={to} className="linkish">Set up the list</Link></p>
      ) : mode === 'active' && active.length ? (
        <ul className="mini-list">
          {active.slice(0, 3).map((it) => (
            <li key={it.id} className="mini-row">
              <span className="mini-title">{it.title}{it.creator && <small>{it.creator}</small>}</span>
              <button className="btn sm good" data-celebrate onClick={() => setStatus(it, 'done')} title={`Mark ${doneVerb.toLowerCase()}`}>
                <Icon name="check" size="sm" /> {doneVerb}
              </button>
            </li>
          ))}
          {active.length > 3 && <li className="mini-row hint">+{active.length - 3} more {activeLabel?.toLowerCase()}</li>}
        </ul>
      ) : pick ? (
        <div className="hero-action">
          <div className="what">
            <span>{mode === 'pick' ? 'Today’s pick' : 'Up next'}</span>
            <b title={pick.title}>{pick.title}</b>
            {pick.creator && <span>{pick.creator}</span>}
          </div>
          {mode === 'active' ? (
            <button className="btn sm accent" onClick={() => setStatus(pick, 'active')}>{startVerb}</button>
          ) : (
            <button className="btn sm good" data-celebrate onClick={() => setStatus(pick, 'done')}><Icon name="check" size="sm" /> {doneVerb}</button>
          )}
          {backlog.length > 1 && (
            <button className="btn ghost sm icon" onClick={() => setOffset((o) => o + 1)} aria-label="Suggest another" title="Another">
              <Icon name="shuffle" size="sm" />
            </button>
          )}
        </div>
      ) : (
        <p className="hint">Everything on the list is done.</p>
      )}

      <form
        className="mini-add"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.trim()) {
            add([{ title: draft.trim() }])
            showToast({ text: `Added “${draft.trim()}” to ${title}`, actions: [{ label: 'Open', run: () => navigate(to) }] })
          }
          setDraft('')
        }}
      >
        <input className="input" placeholder={`+ Add to ${title.toLowerCase()}`} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={`Add to ${title}`} />
      </form>
    </section>
  )
}

/* ---------------- Habits tile ---------------- */

function HabitsTile() {
  const { habits, checks, loading, toggle } = useHabits()
  const today = todayISO()
  const live = habits.filter((h) => !h.archived)
  const kept = live.filter((h) => checks[h.id]?.has(today)).length

  return (
    <section className="card tile">
      <div className="card-head">
        <h2 className="card-title"><Icon name="task_alt" /> Habits</h2>
        <Link to="/habits" className="card-link">Open →</Link>
      </div>
      <div className="tile-top">
        <span className="big">{kept}<small> / {live.length} habits today</small></span>
        {kept === live.length && live.length > 0 && <span className="pace-badge good">✓ Perfect day</span>}
      </div>
      <ProgressBar value={kept} max={live.length} label="Habits kept today" />
      {loading ? (
        <p className="hint">Loading…</p>
      ) : !live.length ? (
        <p className="hint">No habits yet. <Link to="/habits" className="linkish">Set them up</Link></p>
      ) : (
        <div className="chip-row">
          {live.map((h) => {
            const on = !!checks[h.id]?.has(today)
            const streak = currentStreak(checks[h.id] ?? new Set(), today)
            return (
              <button key={h.id} data-celebrate className={`btn sm ${on ? 'good' : ''}`} aria-pressed={on} onClick={() => toggle(h.id, today)} title={streak ? `${streak}-day streak` : undefined}>
                {on ? '✓' : <Icon name={h.icon ?? 'check_circle'} size="sm" />} {h.name}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

/* ---------------- Health tile ---------------- */

function HealthTile() {
  const today = todayISO()
  const { meals, loading } = useMeals(today)
  const [goal] = useSetting<number | null>(CALORIE_GOAL, null)
  const [races] = useSetting<Race[]>('health:races', RACES_DEFAULT)
  const eaten = meals.filter((m) => m.day === today)
  const total = sumCalories(eaten)
  const next = upcomingRaces(races).find((r) => r.date && daysUntil(r.date) >= 0)
  const cd = next && raceCountdown(next)

  return (
    <section className="card tile">
      <div className="card-head">
        <h2 className="card-title"><Icon name="fitness_center" /> Health</h2>
        <Link to="/health" className="card-link">Open →</Link>
      </div>
      <div className="tile-top">
        <span className="big">{total.toLocaleString()}<small>{goal ? ` / ${goal.toLocaleString()}` : ''} calories today</small></span>
      </div>
      {goal && <ProgressBar value={total} max={goal} label="Calories today" />}
      {loading ? (
        <p className="hint">Loading…</p>
      ) : !eaten.length ? (
        <p className="hint">No meals logged today. <Link to="/health" className="linkish">Log one</Link></p>
      ) : (
        <ul className="mini-list">
          {eaten.slice(0, 3).map((m) => (
            <li key={m.id} className="mini-row">
              <span className="mini-title">{m.name}<small>{MEALS.find((x) => x.id === m.meal)?.label}</small></span>
              <span className="muted">{m.calories === undefined ? '—' : m.calories.toLocaleString()}</span>
            </li>
          ))}
          {eaten.length > 3 && <li className="mini-row hint">+{eaten.length - 3} more</li>}
        </ul>
      )}
      {next && cd && (
        <div className="status-line">
          <span><Icon name={RACE_ICON[next.kind]} size="sm" /> {next.name}</span>
          <span className="muted">{cd.days === 0 ? 'Today' : cd.days > 99 ? `${cd.weeks} weeks` : `in ${cd.days} days`}</span>
        </div>
      )}
    </section>
  )
}

/* ---------------- Faith tile ---------------- */

function FaithTile() {
  const [canon] = useSetting<Canon>('bible:canon', 'catholic')
  const { read, loading, mark } = useBibleReadings()
  const books = useMemo(() => booksFor(canon), [canon])
  const { total, done, nextUnread } = bibleProgress(books, read)
  const next = nextUnread(1)[0]

  const season = currentRamadan()
  const [plan] = useSetting<RamadanPlan>(season.key, season.fallback)
  const { days, set } = useFastDays()
  const { date: FEAST_DATE, key: feastKey } = currentFeast()
  const [feast] = useSetting<Feast>(feastKey, { attended: false })
  const { isShown } = useHidden()
  const today = todayISO()
  const ramUntil = daysUntil(plan.start)
  const inRamadan = ramUntil <= 0 && ramUntil > -plan.days
  const fasted = Array.from({ length: plan.days }, (_, i) => addDays(plan.start, i)).filter((d) => days[d] === 'fasted').length
  const feastIn = daysUntil(FEAST_DATE)

  return (
    <section className="card tile">
      <div className="card-head">
        <h2 className="card-title"><Icon name="church" /> Faith</h2>
        <Link to="/religious" className="card-link">Open →</Link>
      </div>
      <div className="tile-top">
        <span className="big">{done}<small> / {total} chapters</small></span>
        <span className="pace-badge neutral">{total ? Math.floor((done / total) * 100) : 0}%</span>
      </div>
      <ProgressBar value={done} max={total} label="Bible progress" />
      {next && (
        <div className="next-bar">
          <span className="ref">{next.book} {next.chapter}</span>
          <button className="btn sm primary" data-celebrate disabled={loading} onClick={() => mark(nextUnread(1), today)}>
            <Icon name="check" size="sm" /> Read
          </button>
          <button className="btn sm" data-celebrate disabled={loading} onClick={() => mark(nextUnread(3), today)} title="Mark the next 3 chapters read" aria-label="Mark the next 3 chapters read">+3</button>
        </div>
      )}
      <div>
        {isShown('faith:ramadan') && (
        <div className="status-line">
          <span><Icon name="dark_mode" size="sm" /> Ramadan</span>
          {inRamadan ? (
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span className="muted">Day {1 - ramUntil} · {fasted} fasted</span>
              <button className={`btn sm ${days[today] === 'fasted' ? 'good' : days[today] === 'missed' ? 'danger' : ''}`} onClick={() => set(today, cycleFast(days[today]))}>
                {days[today] === 'fasted' ? '✓ Fasted' : days[today] === 'missed' ? '✕ Missed' : 'Log today'}
              </button>
            </span>
          ) : (
            <span className="muted">{ramUntil > 0 ? `in ${ramUntil} days` : `${fasted}/${plan.days} fasted`}</span>
          )}
        </div>
        )}
        {isShown('faith:guadalupe') && (
        <div className="status-line">
          <span><Icon name="local_florist" size="sm" /> Guadalupe</span>
          <span className="muted">{feast.attended ? '✓ Kept' : feastIn > 0 ? `in ${feastIn} days` : feastIn === 0 ? 'Today' : 'Passed'}</span>
        </div>
        )}
      </div>
    </section>
  )
}

/* ---------------- Events tile ---------------- */

function EventsTile() {
  const { trips, loading } = useTrips()
  const today = todayISO()
  const upcoming = nextTrip(trips, today)
  const next = upcoming[0]
  const nextIn = next?.startOn ? daysUntil(next.startOn) : null
  const doneCount = trips.filter((t) => t.status === 'done').length

  return (
    <section className="card tile">
      <div className="card-head">
        <h2 className="card-title"><Icon name="event" /> Events</h2>
        <Link to="/events" className="card-link">Open →</Link>
      </div>
      {loading ? (
        <p className="hint">Loading…</p>
      ) : !trips.length ? (
        <p className="hint">Nothing coming up. <Link to="/events" className="linkish">Add a concert, game or trip</Link></p>
      ) : (
        <>
          <div className="tile-top">
            {next ? (
              <span className="big">{nextIn! > 0 ? nextIn : 0}<small> days to {next.title}</small></span>
            ) : (
              <span className="big"><small>Nothing scheduled</small></span>
            )}
            <span className="pace-badge neutral">{doneCount} done</span>
          </div>
          <ul className="mini-list">
            {upcoming.slice(0, 4).map((t) => (
              <li key={t.id} className="mini-row">
                <span className="mini-date">{dateRange(t)}</span>
                <span className="mini-title">
                  <Icon name={eventType(t.kind).icon} size="sm" /> {t.title}
                </span>
                {t.status === 'booked' && <span className="pace-badge good">Booked</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
