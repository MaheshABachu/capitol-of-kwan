import { useState } from 'react'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { PageHeader } from '../components/ui'
import { useSetting } from '../lib/db'
import { PRINCIPLES_DEFAULT, lineForToday, type Principles } from '../lib/principles'
import { showToast } from '../lib/toast'

const ROMAN: [number, string][] = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
const roman = (n: number) => {
  let out = ''
  for (const [v, r] of ROMAN) for (; n >= v; n -= v) out += r
  return out
}

const BULLET = /^\s*[-•*]\s+/

export default function PrinciplesPage() {
  const [p, setP, { loading }] = useSetting<Principles>('principles', PRINCIPLES_DEFAULT)
  const [editing, setEditing] = useState(false)
  const today = lineForToday(p.lines)
  const empty = !p.lines.length && !p.notes.length
  const edit = editing || (!loading && empty)

  return (
    <div className="page">
      <PageHeader
        icon="auto_stories"
        title="Principles"
        sub="Lines to live by, and the goals behind them. One line shows on your Overview each day."
        actions={
          !empty && (
            <button className={`btn ${editing ? 'primary' : ''}`} onClick={() => setEditing(!editing)}>
              <Icon name={editing ? 'check' : 'edit'} size="sm" /> {editing ? 'Done' : 'Edit'}
            </button>
          )
        }
      />
      {loading ? (
        <p className="hint">Loading…</p>
      ) : edit ? (
        <div className="stack">
          <section className="card">
            <h2 className="card-title"><Icon name="format_quote" /> Daily lines</h2>
            <p className="hint">One per line. A quote, a rule, a reminder. They take turns, one a day.</p>
            <DraftField
              multiline
              rows={8}
              placeholder={'I will act now.\nBe kind, even when it’s hard.\nShow up for the people you love.'}
              value={p.lines.join('\n')}
              onSave={(v) => setP({ ...p, lines: (v ?? '').split('\n').map((l) => l.trim()).filter(Boolean) })}
            />
          </section>
          {p.notes.map((n) => (
            <section className="card" key={n.id}>
              <div className="card-head">
                <DraftField value={n.title} placeholder="Title, e.g. Goals" onSave={(title) => setP({ ...p, notes: p.notes.map((x) => (x.id === n.id ? { ...x, title: title ?? '' } : x)) })} />
                <button
                  className="btn ghost sm icon danger"
                  aria-label={`Remove ${n.title || 'this note'}`}
                  onClick={() => {
                    const before = p
                    setP({ ...p, notes: p.notes.filter((x) => x.id !== n.id) })
                    showToast({ text: `Removed “${n.title || 'note'}”`, actions: [{ label: 'Undo', run: () => setP(before) }] })
                  }}
                >
                  <Icon name="delete" size="sm" />
                </button>
              </div>
              <DraftField multiline rows={6} value={n.text} placeholder="Write anything. Blank lines start a new paragraph." onSave={(text) => setP({ ...p, notes: p.notes.map((x) => (x.id === n.id ? { ...x, text: text ?? '' } : x)) })} />
            </section>
          ))}
          <button className="btn" onClick={() => setP({ ...p, notes: [...p.notes, { id: crypto.randomUUID(), title: p.notes.length ? '' : 'Goals', text: '' }] })}>
            <Icon name="add" size="sm" /> Add a note (goals, a prayer, a plan…)
          </button>
        </div>
      ) : (
        <div className="stack">
          {today && (
            <section className="creed">
              <span className="creed-label">Today’s line</span>
              <blockquote>{today.text}</blockquote>
              <span className="creed-count">{roman(today.number)} <i>of</i> {roman(p.lines.length)}</span>
            </section>
          )}
          {!!p.lines.length && (
            <section className="card creed-card">
              <h2 className="creed-title">Daily lines</h2>
              <ol className="creed-lines">
                {p.lines.map((l, i) => {
                  const now = today?.number === i + 1
                  return (
                    <li key={i} className={now ? 'now' : ''} aria-current={now || undefined}>
                      <span className="creed-num" aria-hidden>{roman(i + 1)}</span>
                      <span>{l}</span>
                    </li>
                  )
                })}
              </ol>
            </section>
          )}
          {!!p.notes.length && (
            <div className="creed-notes">
              {p.notes.map((n) => (
                <section className="card creed-card" key={n.id}>
                  {n.title && <h2 className="creed-title">{n.title}</h2>}
                  {n.text.split(/\n\s*\n/).map((para, i) => (
                    <p key={i}>
                      {para.split('\n').map((line, j) => (
                        <span key={j} className={`line ${BULLET.test(line) ? 'bullet' : ''}`}>{line.replace(BULLET, '')}</span>
                      ))}
                    </p>
                  ))}
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
