import { useMemo, useState } from 'react'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { Metric, PaceBadge, PageHeader, ProgressBar, Spark } from '../components/ui'
import { booksFor, type BibleBook, type Canon } from '../data/bible'
import { useBibleReadings, useFastDays, useSetting } from '../lib/db'
import { FEAST_DATE, RAMADAN_DEFAULT, addDays, bibleProgress, cycleFast, type Feast, type RamadanPlan } from '../lib/faith'
import { YEAR, daysUntil, formatDate, perMonth, todayISO } from '../lib/year'

export default function Religious() {
  return (
    <div className="page">
      <PageHeader icon="church" title="Faith" sub="Bible cover to cover · Ramadan · Feast of Our Lady of Guadalupe" />
      <div className="stack">
        <Bible />
        <div className="grid-2">
          <Ramadan />
          <Guadalupe />
        </div>
      </div>
    </div>
  )
}

/* ---------------- Bible ---------------- */

function Bible() {
  const [canon, setCanon] = useSetting<Canon>('bible:canon', 'catholic')
  const { read, loading, error, mark, unmark } = useBibleReadings()
  const [openBook, setOpenBook] = useState<string | null>(null)

  const books = useMemo(() => booksFor(canon), [canon])
  const { total, done, readIn, nextUnread } = bibleProgress(books, read)
  const next = nextUnread(1)[0]
  const inCanon = new Set(books.map((b) => b.name))
  const datesInCanon = Object.entries(read)
    .filter(([k]) => inCanon.has(k.slice(0, k.lastIndexOf(':'))))
    .map(([, d]) => d)
  const booksDone = books.filter((b) => readIn(b) === b.chapters).length
  const open = books.find((b) => b.name === openBook)

  const toggleAll = (b: BibleBook, all: boolean) => {
    const chs = Array.from({ length: b.chapters }, (_, i) => i + 1)
    if (all) mark(chs.filter((c) => !read[`${b.name}:${c}`]).map((c) => ({ book: b.name, chapter: c })), todayISO())
    else unmark(b.name, chs.filter((c) => read[`${b.name}:${c}`]))
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Icon name="auto_stories" /> Bible</h2>
        <select className="select sm" value={canon} onChange={(e) => setCanon(e.target.value as Canon)} aria-label="Canon">
          <option value="catholic">Catholic · 73 books</option>
          <option value="protestant">Protestant · 66 books</option>
        </select>
      </div>
      {error && <div className="alert">Couldn’t save: {error}</div>}

      <div className="summary" style={{ marginBottom: 12 }}>
        <div className="metric" style={{ minWidth: 160 }}>
          <span className="metric-label">Chapters read</span>
          <span className="metric-value">{done}<small> / {total}</small></span>
          <ProgressBar value={done} max={total} label="Bible chapters read" />
        </div>
        <PaceBadge done={done} goal={total} unit="chapters" />
        <Metric label="Complete" value={`${total ? Math.floor((done / total) * 100) : 0}%`} />
        <Metric label="Books done" value={<>{booksDone}<small> / {books.length}</small></>} />
        <Metric label="Plan" value={<>{(total / 365).toFixed(1)}<small> /day</small></>} />
        <span className="spacer" />
        <Spark counts={perMonth(datesInCanon)} unit="chapters" label={`Chapters read per month, ${YEAR}`} />
      </div>

      <div className="next-bar">
        {next ? (
          <>
            <span className="label">Next</span>
            <span className="ref">{next.book} {next.chapter}</span>
            <button className="btn sm primary" disabled={loading} onClick={() => mark(nextUnread(1), todayISO())}>
              <Icon name="check" size="sm" /> Read
            </button>
            {[3, 4].map((n) => (
              <button key={n} className="btn sm" disabled={loading} onClick={() => mark(nextUnread(n), todayISO())}>+{n}</button>
            ))}
          </>
        ) : (
          !loading && <span className="ref">Finished. Every chapter, every book.</span>
        )}
      </div>

      {(['OT', 'NT'] as const).map((t) => (
        <div key={t} className="testament">
          <h3 className="testament-title">{t === 'OT' ? 'Old Testament' : 'New Testament'}</h3>
          <div className="book-grid">
            {books
              .filter((b) => b.testament === t)
              .map((b) => {
                const n = readIn(b)
                return (
                  <button
                    key={b.name}
                    className={`book-btn ${n === b.chapters ? 'complete' : ''} ${openBook === b.name ? 'open' : ''}`}
                    onClick={() => setOpenBook(openBook === b.name ? null : b.name)}
                    aria-expanded={openBook === b.name}
                  >
                    <span className="name">{b.name}</span>
                    <span className="cnt">{n}/{b.chapters}</span>
                    <span className="fill" style={{ width: `${(n / b.chapters) * 100}%` }} />
                  </button>
                )
              })}
          </div>
          {open && open.testament === t && (
            <div className="chapters">
              <div className="chapters-head">
                <span>{open.name}</span>
                <span>
                  <button className="btn ghost sm" onClick={() => toggleAll(open, true)}>Mark all</button>
                  <button className="btn ghost sm" onClick={() => toggleAll(open, false)}>Clear</button>
                  <button className="btn ghost sm icon" onClick={() => setOpenBook(null)} aria-label="Close"><Icon name="close" size="sm" /></button>
                </span>
              </div>
              <div className="cells">
                {Array.from({ length: open.chapters }, (_, i) => i + 1).map((c) => {
                  const d = read[`${open.name}:${c}`]
                  return (
                    <button
                      key={c}
                      className={`cell ${d ? 'on' : ''}`}
                      aria-pressed={!!d}
                      title={d ? `${open.name} ${c} · read ${formatDate(d)}` : `${open.name} ${c}`}
                      onClick={() => (d ? unmark(open.name, [c]) : mark([{ book: open.name, chapter: c }], todayISO()))}
                    >
                      {c}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      ))}
    </section>
  )
}

/* ---------------- Ramadan ---------------- */

function Ramadan() {
  const [plan, setPlan] = useSetting<RamadanPlan>(`ramadan:${YEAR}`, RAMADAN_DEFAULT)
  const { days, error, set } = useFastDays()

  const dates = Array.from({ length: plan.days }, (_, i) => addDays(plan.start, i))
  const fasted = dates.filter((d) => days[d] === 'fasted').length
  const missed = dates.filter((d) => days[d] === 'missed').length
  const today = todayISO()
  const until = daysUntil(plan.start)

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Icon name="dark_mode" /> Ramadan</h2>
        <span style={{ display: 'flex', gap: 6 }}>
          <input type="date" className="input sm" style={{ width: 140 }} value={plan.start} aria-label="Ramadan begins" onChange={(e) => e.target.value && setPlan({ ...plan, start: e.target.value })} />
          <select className="select sm" value={plan.days} aria-label="Days" onChange={(e) => setPlan({ ...plan, days: Number(e.target.value) as 29 | 30 })}>
            <option value={29}>29 days</option>
            <option value={30}>30 days</option>
          </select>
        </span>
      </div>
      {error && <div className="alert">Couldn’t save: {error}</div>}
      <div className="summary" style={{ marginBottom: 12 }}>
        <div className="metric" style={{ minWidth: 120 }}>
          <span className="metric-label">Fasted</span>
          <span className="metric-value">{fasted}<small> / {plan.days}</small></span>
          <ProgressBar value={fasted} max={plan.days} label="Ramadan days fasted" />
        </div>
        <Metric label="To make up" value={missed} />
        <Metric
          label={until > 0 ? 'Begins in' : until > -plan.days ? 'Today' : 'Status'}
          value={until > 0 ? <>{until}<small> days</small></> : until > -plan.days ? <>Day {1 - until}</> : 'Complete'}
        />
      </div>
      <div className="fast-grid">
        {dates.map((d, i) => {
          const s = days[d]
          return (
            <button
              key={d}
              className={`fast-day ${s ?? ''} ${d === today ? 'today' : ''}`}
              onClick={() => set(d, cycleFast(s))}
              title={`${formatDate(d)} · click: fasted → missed → clear`}
              aria-label={`Day ${i + 1}, ${formatDate(d)}: ${s ?? 'not logged'}`}
            >
              <span className="n">{i + 1}</span>
              <span className="d">{formatDate(d).replace(/, \d{4}$/, '')}</span>
              {s && <span className="mk" aria-hidden>{s === 'fasted' ? '✓' : '✕'}</span>}
            </button>
          )
        })}
      </div>
      <p className="hint" style={{ marginTop: 8 }}>Start date is an estimate; set it once the moon is sighted.</p>
    </section>
  )
}

/* ---------------- Guadalupe ---------------- */

function Guadalupe() {
  const [feast, setFeast] = useSetting<Feast>(`guadalupe:${YEAR}`, { attended: false })
  const until = daysUntil(FEAST_DATE)

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Icon name="local_florist" /> Our Lady of Guadalupe</h2>
        <span className="card-link">{formatDate(FEAST_DATE)}</span>
      </div>
      <div className="feast-row" style={{ marginBottom: 14 }}>
        <div className={`ring ${feast.attended ? 'done' : ''}`}>
          <b>{feast.attended ? '✓' : until > 0 ? until : '—'}</b>
          <span>{feast.attended ? 'kept' : until > 0 ? 'days' : until === 0 ? 'today' : 'passed'}</span>
        </div>
        <div>
          <label className="toggle">
            <input type="checkbox" checked={feast.attended} onChange={(e) => setFeast({ ...feast, attended: e.target.checked })} />
            I went to the feast
          </label>
          <p className="hint" style={{ marginTop: 4 }}>Paired with finishing the Bible this year.</p>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        <label className="field">
          <span>Where</span>
          <DraftField placeholder="Parish, city, or the Basilica" value={feast.place} onSave={(place) => setFeast({ ...feast, place })} />
        </label>
        <label className="field">
          <span>Reflection</span>
          <DraftField multiline rows={2} value={feast.notes} onSave={(notes) => setFeast({ ...feast, notes })} />
        </label>
      </div>
    </section>
  )
}
