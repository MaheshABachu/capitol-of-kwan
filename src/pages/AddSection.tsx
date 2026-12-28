import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DraftField from '../components/DraftField'
import Icon from '../components/Icon'
import { PageHeader } from '../components/ui'
import { LIST_ICONS, trackers } from '../data/trackers'
import { useCustomLists, useHidden, type CustomList } from '../lib/prefs'
import { showToast } from '../lib/toast'

/** "Restaurants" -> "restaurant"; good enough for list names, and editable. */
const singular = (w: string) => {
  const t = w.trim().toLowerCase()
  if (/ies$/.test(t)) return t.replace(/ies$/, 'y')
  if (/(ss|us)$/.test(t)) return t
  if (/(ches|shes|xes|ses)$/.test(t)) return t.replace(/es$/, '')
  return t.replace(/s$/, '')
}

const IDEAS: [string, string][] = [
  ['Restaurants', 'restaurant'],
  ['Podcasts', 'podcasts'],
  ['Video games', 'sports_esports'],
  ['TV shows', 'tv'],
  ['Recipes', 'cookie'],
  ['Hikes', 'hiking'],
  ['Gift ideas', 'redeem'],
  ['Bucket list', 'emoji_events'],
]

export default function AddSection() {
  const { isShown, setShown } = useHidden()
  const { lists, add, update, remove } = useCustomLists()
  const navigate = useNavigate()
  const built = trackers.filter((t) => t.ready)

  const [name, setName] = useState('')
  const [icon, setIcon] = useState('list_alt')
  const [one, setOne] = useState('')
  const [style, setStyle] = useState<CustomList['style']>('progress')
  const noun = one.trim() || singular(name) || 'item'

  const create = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const list = add({ name: name.trim(), icon, noun: { one: noun, many: name.trim().toLowerCase() }, style })
    navigate(`/list/${list.id}`)
  }

  return (
    <div className="page">
      <PageHeader icon="add_circle" title="Add a section" sub="Pick what you want to keep track of. Removing a section only hides it: its data stays until you add it back." />

      <section className="card">
        <h2 className="card-title">Ready-made</h2>
        <div className="section-grid">
          {built.map((t) => {
            const on = isShown(`tracker:${t.slug}`)
            return (
              <article key={t.slug} className={`section-card ${on ? 'on' : ''}`}>
                <Icon name={t.icon} />
                <div className="section-text">
                  <b>{t.name}</b>
                  <small>{t.blurb}</small>
                </div>
                {on ? (
                  <span className="section-actions">
                    <Link to={`/${t.slug}`} className="btn sm">Open</Link>
                    <button
                      className="btn ghost sm"
                      onClick={() => {
                        setShown(`tracker:${t.slug}`, false)
                        showToast({ text: `${t.name} removed from your sidebar`, actions: [{ label: 'Undo', run: () => setShown(`tracker:${t.slug}`, true) }] })
                      }}
                    >
                      Remove
                    </button>
                  </span>
                ) : (
                  <button
                    className="btn sm accent"
                    data-celebrate
                    onClick={() => {
                      setShown(`tracker:${t.slug}`, true)
                      showToast({ text: `Added ${t.name}`, actions: [{ label: 'Open', run: () => navigate(`/${t.slug}`) }] })
                    }}
                  >
                    <Icon name="add" size="sm" /> Add
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">Make your own list</h2>
        <p className="hint">Anything you want to tick off: places to eat, shows, gift ideas, hikes.</p>
        <div className="chip-row" style={{ margin: '8px 0 12px' }}>
          {IDEAS.map(([i, ic]) => (
            <button key={i} type="button" className={`btn sm ${name === i ? 'good' : ''}`} onClick={() => { setName(i); setIcon(ic); setOne('') }}>
              <Icon name={ic} size="sm" /> {i}
            </button>
          ))}
        </div>
        <form className="custom-form" onSubmit={create}>
          <label className="field">
            <span>Name</span>
            <input className="input" placeholder="e.g. Restaurants" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          </label>
          <label className="field">
            <span>One of them is called</span>
            <input className="input" placeholder={singular(name) || 'item'} value={one} onChange={(e) => setOne(e.target.value)} maxLength={30} />
          </label>
          <div className="field wide">
            <span>How you track it</span>
            <div className="seg" role="radiogroup" aria-label="How you track it">
              <button type="button" role="radio" aria-checked={style === 'progress'} className={style === 'progress' ? 'on' : ''} onClick={() => setStyle('progress')}>
                To do · Doing · Done
              </button>
              <button type="button" role="radio" aria-checked={style === 'simple'} className={style === 'simple' ? 'on' : ''} onClick={() => setStyle('simple')}>
                To do · Done
              </button>
            </div>
          </div>
          <div className="field wide">
            <span>Icon</span>
            <div className="icon-pick" role="radiogroup" aria-label="Icon">
              {LIST_ICONS.map((i) => (
                <button key={i} type="button" role="radio" aria-checked={icon === i} className={icon === i ? 'on' : ''} onClick={() => setIcon(i)} aria-label={i.replace(/_/g, ' ')}>
                  <Icon name={i} />
                </button>
              ))}
            </div>
          </div>
          <button className="btn primary" type="submit" disabled={!name.trim()}>
            <Icon name="add" size="sm" /> Create {name.trim() ? `“${name.trim()}”` : 'list'}
          </button>
        </form>
      </section>

      {!!lists.length && (
        <section className="card">
          <h2 className="card-title">Your lists</h2>
          <ul className="mini-list">
            {lists.map((l) => (
              <li key={l.id} className="mini-row custom-row">
                <Icon name={l.icon} />
                <span className="mini-title">
                  <DraftField value={l.name} onSave={(n) => n && update(l.id, { name: n })} />
                </span>
                <Link to={`/list/${l.id}`} className="btn sm">Open</Link>
                <button
                  className="btn ghost sm danger"
                  onClick={() => {
                    if (confirm(`Delete the list “${l.name}” and everything on it? This can’t be undone.`)) remove(l.id)
                  }}
                >
                  <Icon name="delete" size="sm" /> Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
