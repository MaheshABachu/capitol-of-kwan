import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useListItems, useSetting, type Item, type ItemStatus, type Kind } from '../lib/db'
import { findCover, findMovieCoversBatch, lookups, type Suggestion } from '../lib/lookup'
import { showToast } from '../lib/toast'
import { formatShortDate, inLast12Months, perMonth, todayISO } from '../lib/year'
import DraftField from './DraftField'
import DatePicker from './DatePicker'
import Icon from './Icon'
import { Metric, PageHeader, Spark, Stars, isTypingTarget } from './ui'

export type Status = { id: ItemStatus; label: string }

export type ListConfig = {
  kind: Kind
  icon: string
  title: string // short page title, e.g. "Books"
  subtitle: string // one line, e.g. "Everything I want to read"
  noun: { one: string; many: string }
  creatorLabel: string // "Author" / "Director" / "Artist"
  statuses: Status[] // first = backlog; must include 'done'; may include 'active'
  doneVerb: string // "Finished" / "Watched"
  /** Ideas to pick from; empty for a list someone made. */
  seed: { title: string; creator?: string; link?: string }[]
  seedLabel: string // e.g. "Starter reading list"
  linkLabel?: string // enables a link field (e.g. lesson video)
  review?: { site: string; url: (title: string, creator?: string) => string } // search link on a review site
  allowRandomPick?: boolean
}

type Sort = 'list' | 'recent' | 'rating' | 'title'

/** Latest thing that happened to an item: finished, started, else added. Dates and timestamps compare as ISO strings. */
const recentKey = (i: Item) => i.finishedOn ?? i.startedOn ?? i.createdAt ?? ''

const an = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`)

const withScheme = (l?: string) => (!l ? undefined : /^https?:\/\//i.test(l) ? l : `https://${l}`)

export default function ListTracker({ config }: { config: ListConfig }) {
  const { statuses, noun } = config
  const backlog = statuses[0].id
  const hasActive = statuses.some((s) => s.id === 'active')
  const label = (id: string) => statuses.find((s) => s.id === id)?.label ?? id

  const { items, loading, error, clearError, update, add, remove } = useListItems(config.kind)
  const [seeding, setSeeding] = useState(false)

  const [filter, setFilter] = useState<string>(hasActive ? 'active' : backlog)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('list')
  const [openId, setOpenId] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const addRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // If the default "in progress" tab is empty once loaded, fall back to the backlog.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (loading || settled) return
    setSettled(true)
    if (filter === 'active' && !items.some((i) => i.status === 'active')) setFilter(backlog)
  }, [loading, settled, filter, items, backlog])

  // Shortcuts: n = new, / = search, Esc = close detail.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenId(null)
      if (isTypingTarget(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'n') {
        e.preventDefault()
        addRef.current?.focus()
      } else if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // When an item changes status it may no longer belong in the open tab. Keep it in place for a
  // moment (so the check animation is seen), then let it go, and say where it went, with Undo.
  const [lingering, setLingering] = useState<Set<string>>(new Set())

  const setStatus = (it: Item, status: ItemStatus, extra: Partial<Item> = {}) => {
    if (status === it.status) return
    const before: Partial<Item> = { status: it.status, startedOn: it.startedOn, finishedOn: it.finishedOn }
    if (filter !== 'all' && status !== filter && !query) {
      setLingering((s) => new Set(s).add(it.id))
      setTimeout(() => setLingering((s) => { const n = new Set(s); n.delete(it.id); return n }), 1100)
    }
    const view = filter !== 'all' && status !== filter ? status : undefined
    showToast({
      text: `“${it.title}” moved to ${label(status)}`,
      extra: status === 'done' && !it.rating ? <ToastStars onRate={(rating) => update(it.id, { rating })} /> : undefined,
      actions: [...(view ? [{ label: 'View', run: () => setFilter(view) }] : []), { label: 'Undo', run: () => update(it.id, before) }],
    })
    const patch: Partial<Item> = { status }
    if (status === 'done' && !it.finishedOn) patch.finishedOn = todayISO()
    if (status !== 'done') patch.finishedOn = undefined
    if (status === 'active' && !it.startedOn) patch.startedOn = todayISO()
    update(it.id, { ...patch, ...extra })
  }

  const finished = items.filter((i) => i.status === 'done')
  const lastYear = finished.filter((i) => inLast12Months(i.finishedOn)).length
  const rated = items.filter((i) => i.rating)
  const avg = rated.length ? rated.reduce((s, i) => s + (i.rating ?? 0), 0) / rated.length : 0
  const counts: Record<string, number> = { all: items.length }
  for (const s of statuses) counts[s.id] = items.filter((i) => i.status === s.id).length

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter(
      (i) =>
        (q ? true : filter === 'all' || i.status === filter || lingering.has(i.id)) &&
        (!q || i.title.toLowerCase().includes(q) || i.creator?.toLowerCase().includes(q)),
    )
  }, [items, filter, query, lingering])

  // A sort that can't reorder this view (nothing rated; no dates to tell apart) is greyed out.
  const canSort: Record<Sort, boolean> = {
    list: true,
    recent: new Set(filtered.map(recentKey)).size > 1,
    rating: filtered.some((i) => i.rating),
    title: filtered.length > 1,
  }
  const activeSort: Sort = canSort[sort] ? sort : 'list'

  const visible = useMemo(() => {
    if (activeSort === 'recent') return [...filtered].sort((a, b) => recentKey(b).localeCompare(recentKey(a)))
    if (activeSort === 'rating') return [...filtered].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    if (activeSort === 'title') return [...filtered].sort((a, b) => a.title.localeCompare(b.title))
    return filtered
  }, [filtered, activeSort])

  const lookup = lookups[config.kind]
  const [view, setView] = useSetting<'list' | 'grid'>(`${config.kind}:view`, 'grid')
  const grid = !!lookup && view === 'grid'
  // Opening details in the grid: bring the panel (it sits below the cover's row) into view.
  useEffect(() => {
    if (!openId || !grid) return
    requestAnimationFrame(() => listRef.current?.querySelector('.cover-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
  }, [openId, grid])
  const retryCover = useCoverBackfill(config.kind, items, visible, update, grid && !loading)

  // Quick add
  const [newTitle, setNewTitle] = useState('')
  const [newCreator, setNewCreator] = useState('')
  const [newLink, setNewLink] = useState('')
  const [newImage, setNewImage] = useState<string | undefined>()
  // Title search: suggestions fill in title + creator; Enter on a highlighted one picks it.
  const [sugs, setSugs] = useState<Suggestion[]>([])
  const [sugOpen, setSugOpen] = useState(false)
  const [sugIdx, setSugIdx] = useState(-1)
  const [sugState, setSugState] = useState<'idle' | 'loading' | 'error'>('idle')
  const picked = useRef('')
  useEffect(() => {
    const q = newTitle.trim()
    if (!lookup || q.length < 2 || q === picked.current) {
      setSugs([])
      setSugState('idle')
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setSugState('loading')
      lookup
        .search(q, ctrl.signal)
        .then((r) => {
          setSugs(r)
          setSugIdx(-1)
          setSugState('idle')
        })
        .catch((err) => {
          if (!ctrl.signal.aborted) setSugState(err instanceof Error ? 'error' : 'idle')
        })
    }, 300)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [newTitle, lookup])

  const onList = (s: Suggestion) => items.some((i) => i.title.toLowerCase() === s.title.toLowerCase())
  // Choosing a search result adds it straight away (one tap), with its cover.
  // Something just added: its cover flies from the search result into its place, then the card pops in.
  const [arrived, setArrived] = useState<{ id: string; from?: DOMRect; image?: string } | null>(null)
  const welcome = async (p: Promise<Item[]>, from?: DOMRect, image?: string) => {
    const [it] = await p
    if (it) setArrived({ id: it.id, from, image })
  }
  useEffect(() => {
    if (!arrived) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-id="${arrived.id}"]`)
    const done = setTimeout(() => setArrived(null), 1800)
    if (!el) return () => clearTimeout(done)
    el.scrollIntoView({ block: 'nearest' })
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (arrived.from && arrived.image && !reduce) flyCover(arrived.image, arrived.from, (el.querySelector('.cover') ?? el.querySelector('.row-text') ?? el) as HTMLElement)
    return () => clearTimeout(done)
  }, [arrived])

  const pickSug = (s: Suggestion, i: number) => {
    const from = document.querySelector(`#sug-${i} .suggest-img`)?.getBoundingClientRect()
    picked.current = ''
    setSugs([])
    setSugOpen(false)
    if (onList(s)) {
      showToast({ text: `“${s.title}” is already on your list` })
      const there = items.find((it) => it.title.toLowerCase() === s.title.toLowerCase())
      if (there) {
        setFilter(there.status)
        setQuery('')
        setArrived({ id: there.id })
      }
      return
    }
    welcome(add([{ title: s.title, creator: s.creator, image: s.image }]), from, s.image)
    showToast({ text: `Added “${s.title}” to ${label(backlog)}` })
    setQuery('')
    setNewTitle('')
    setNewCreator('')
    setNewImage(undefined)
    if (filter !== 'all' && filter !== backlog) setFilter(backlog)
    addRef.current?.focus()
  }
  const showSugs = sugOpen && newTitle.trim().length >= 2 && (sugs.length > 0 || sugState !== 'idle')
  const onTitleKey = (e: React.KeyboardEvent) => {
    if (!showSugs || !sugs.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSugIdx((i) => (i + 1) % sugs.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSugIdx((i) => (i <= 0 ? sugs.length - 1 : i - 1))
    } else if (e.key === 'Enter' && sugIdx >= 0) {
      e.preventDefault()
      pickSug(sugs[sugIdx], sugIdx)
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      setSugOpen(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    const image = picked.current && picked.current === newTitle.trim() ? newImage : undefined
    picked.current = ''
    setNewImage(undefined)
    setSugOpen(false)
    welcome(add([{ title: newTitle.trim(), creator: newCreator.trim() || undefined, link: withScheme(newLink.trim()), image }]))
    showToast({ text: `Added “${newTitle.trim()}” to ${label(backlog)}` })
    setQuery('')
    setNewTitle('')
    setNewCreator('')
    setNewLink('')
    if (filter !== 'all' && filter !== backlog) setFilter(backlog)
    addRef.current?.focus()
  }

  const pickRandom = () => {
    const pool = items.filter((i) => i.status === backlog)
    if (!pool.length) return
    const pick = pool[Math.floor(Math.random() * pool.length)]
    setQuery('')
    setFilter(backlog)
    setSort('list')
    setFlashId(pick.id)
    requestAnimationFrame(() =>
      listRef.current?.querySelector(`[data-id="${pick.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    )
  }

  // Starter list: pick the ideas you want, any time. Ones already on the list are left out.
  const [browsing, setBrowsing] = useState(false)
  const [chosen, setChosen] = useState<Set<number>>(new Set())
  const onListTitle = (t: string) => items.some((i) => i.title.toLowerCase() === t.toLowerCase())
  const ideas = config.seed.map((s, i) => ({ ...s, i })).filter((s) => !onListTitle(s.title))
  const addChosen = async () => {
    const picks = ideas.filter((s) => chosen.has(s.i))
    if (!picks.length) return
    setSeeding(true)
    await add(picks.map(({ title, creator, link }) => ({ title, creator, link })))
    setSeeding(false)
    setChosen(new Set())
    setBrowsing(false)
    setFilter(backlog)
    showToast({ text: `Added ${picks.length} ${picks.length === 1 ? noun.one : noun.many}` })
  }
  const toggleIdea = (i: number) =>
    setChosen((c) => {
      const n = new Set(c)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })

  const detail = (it: Item) => (
            <div className="row-detail">
              <label className="field wide">
                <span>Title</span>
                <DraftField value={it.title} onSave={(title) => title && update(it.id, { title })} />
              </label>
              <label className="field">
                <span>Status</span>
                <select className="input" value={it.status} onChange={(e) => setStatus(it, e.target.value as ItemStatus)}>
                  {statuses.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{config.creatorLabel}</span>
                <DraftField value={it.creator} onSave={(creator) => update(it.id, { creator })} />
              </label>
              {hasActive && (
                <label className="field">
                  <span>Started</span>
                  <DatePicker value={it.startedOn} max={it.finishedOn} onChange={(startedOn) => update(it.id, { startedOn })} aria-label="Started" />
                </label>
              )}
              <label className="field">
                <span>{config.doneVerb}</span>
                <DatePicker
                  value={it.finishedOn}
                  min={it.startedOn}
                  aria-label={config.doneVerb}
                  onChange={(finishedOn) => {
                    // A finish date means it's done: move it the usual way (with the message and Undo), then keep the date picked.
                    if (finishedOn && it.status !== 'done') setStatus(it, 'done', { finishedOn })
                    else if (!finishedOn && it.status === 'done') setStatus(it, backlog)
                    else update(it.id, { finishedOn })
                  }}
                />
              </label>
              <div className="field">
                <span>Rating</span>
                <Stars value={it.rating} onChange={(rating) => update(it.id, { rating })} />
              </div>
              {config.linkLabel && (
                <label className="field wide">
                  <span>{config.linkLabel} link</span>
                  <DraftField placeholder="https://" value={it.link} onSave={(link) => update(it.id, { link: withScheme(link) })} />
                </label>
              )}
              {lookup && (
                <div className="field wide">
                  <span>Cover</span>
                  <div className="cover-edit">
                    {it.image ? <img src={it.image} alt="" className="cover-thumb" /> : <span className="cover-thumb none"><Icon name="image" /></span>}
                    <button type="button" className="btn sm" onClick={() => retryCover(it.id)} title="Search for a cover again">
                      <Icon name="image_search" size="sm" /> {it.image ? 'Find a different one' : 'Find a cover'}
                    </button>
                    <details className="cover-link">
                      <summary>Use my own image link</summary>
                      <DraftField placeholder="https://… (blank = no cover)" value={it.image || undefined} onSave={(image) => update(it.id, { image: withScheme(image) ?? '' })} />
                    </details>
                  </div>
                </div>
              )}
              <label className="field wide">
                <span>Notes</span>
                <DraftField multiline rows={2} placeholder="What stayed with you?" value={it.notes} onSave={(notes) => update(it.id, { notes })} />
              </label>
              <div className="actions">
                <button
                  className="btn ghost sm danger"
                  onClick={() => {
                    remove(it)
                    setOpenId(null)
                  }}
                >
                  <Icon name="delete" size="sm" /> Remove
                </button>
                <button className="btn sm" onClick={() => setOpenId(null)}>Done</button>
              </div>
            </div>
  )

  return (
    <div className="page">
      <PageHeader
        icon={config.icon}
        title={config.title}
        sub={config.subtitle}
        actions={
          <>
            {!!config.seed.length && !!items.length && (
              <button className="btn ghost" onClick={() => setBrowsing(!browsing)} aria-expanded={browsing}>
                <Icon name="lightbulb" size="sm" /> Ideas
              </button>
            )}
            {config.allowRandomPick && (
              <button className="btn" onClick={pickRandom} disabled={!counts[backlog]}>
                <Icon name="shuffle" size="sm" /> Pick one for me
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="alert" role="alert">
          Couldn’t save: {error}
          <button className="btn ghost sm" onClick={clearError}>Dismiss</button>
        </div>
      )}

      <section className="card summary" style={{ marginBottom: 12 }}>
        <Metric label={config.doneVerb} value={finished.length} note={`${lastYear} in the last 12 months`} />
        {hasActive && <Metric label={label('active')} value={counts.active} />}
        <Metric label={label(backlog)} value={counts[backlog]} />
        <Metric label="Avg rating" value={avg ? <>{avg.toFixed(1)}<small> ★</small></> : '—'} />
        <span className="spacer" />
        <Spark counts={perMonth(finished.map((i) => i.finishedOn))} unit={noun.many} label={`${noun.many} ${config.doneVerb.toLowerCase()} per month, last 12 months`} />
      </section>

      {(browsing || (!loading && !items.length && !!config.seed.length)) && (
        <section className="card idea-pick">
          <div className="card-head">
            <h2 className="card-title"><Icon name="lightbulb" /> {config.seedLabel}</h2>
            <span style={{ display: 'flex', gap: 8 }}>
              {!!ideas.length && (
                <button className="btn ghost sm" onClick={() => setChosen(chosen.size === ideas.length ? new Set() : new Set(ideas.map((s) => s.i)))}>
                  {chosen.size === ideas.length ? 'Clear' : 'Select all'}
                </button>
              )}
              {browsing && (
                <button className="btn ghost sm icon" onClick={() => setBrowsing(false)} aria-label="Close ideas"><Icon name="close" size="sm" /></button>
              )}
            </span>
          </div>
          {ideas.length ? (
            <>
              <p className="hint">Tap the ones you want, then add them. You can come back for more any time.</p>
              <ul className="idea-list">
                {ideas.map((s) => (
                  <li key={s.i}>
                    <button className={`idea ${chosen.has(s.i) ? 'on' : ''}`} aria-pressed={chosen.has(s.i)} onClick={() => toggleIdea(s.i)}>
                      <span className="idea-check" aria-hidden>{chosen.has(s.i) ? '✓' : '+'}</span>
                      <span className="idea-text"><b>{s.title}</b>{s.creator && <small>{s.creator}</small>}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button className="btn accent" disabled={!chosen.size || seeding} onClick={addChosen}>
                {seeding ? 'Adding…' : chosen.size ? `Add ${chosen.size} ${chosen.size === 1 ? noun.one : noun.many}` : 'Pick some above'}
              </button>
            </>
          ) : (
            <p className="hint">Everything from this list is already on yours.</p>
          )}
        </section>
      )}

      <form className="quick-add" onSubmit={submit}>
        <span className="plus" aria-hidden>+</span>
        <input
          ref={addRef}
          className="input main"
          placeholder={lookup ? `Add ${an(noun.one)}: type to search…` : `Add ${an(noun.one)}…`}
          value={newTitle}
          onChange={(e) => {
            setNewTitle(e.target.value)
            setSugOpen(true)
          }}
          onKeyDown={onTitleKey}
          onFocus={() => setSugOpen(true)}
          onBlur={() => setTimeout(() => setSugOpen(false), 150)}
          aria-label={`New ${noun.one} title`}
          role={lookup ? 'combobox' : undefined}
          aria-expanded={lookup ? showSugs : undefined}
          aria-controls={lookup ? 'add-suggestions' : undefined}
          aria-autocomplete={lookup ? 'list' : undefined}
          aria-activedescendant={showSugs && sugIdx >= 0 ? `sug-${sugIdx}` : undefined}
          autoComplete="off"
        />
        {showSugs && (
          <ul className={`suggest ${config.kind === 'album' || config.kind === 'song' ? 'square' : ''}`} id="add-suggestions" role="listbox" aria-label={`${lookup!.source} results`}>
            {sugs.map((s, i) => (
              <li
                key={`${s.title}|${s.creator}|${i}`}
                id={`sug-${i}`}
                role="option"
                aria-selected={i === sugIdx}
                className={`suggest-item ${i === sugIdx ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault()
                  pickSug(s, i)
                }}
                onMouseEnter={() => setSugIdx(i)}
              >
                {s.image ? <img src={s.image} alt="" className="suggest-img" loading="lazy" /> : <span className="suggest-img blank"><Icon name={config.icon} size="sm" /></span>}
                <span className="suggest-text">
                  <b>{s.title}</b>
                  <small>{[s.creator, s.year].filter(Boolean).join(' · ') || s.detail}</small>
                </span>
                {onList(s) ? (
                  <span className="pace-badge neutral">On your list</span>
                ) : (
                  <span className="suggest-add" aria-hidden><Icon name="add" size="sm" /> Add</span>
                )}
              </li>
            ))}
            {sugState === 'loading' && !sugs.length && <li className="suggest-note">Searching {lookup!.source}…</li>}
            {sugState === 'error' && <li className="suggest-note">Search unavailable. Type the title and add it by hand.</li>}
            {sugs.length > 0 && <li className="suggest-note">Tap one to add it · ↑↓ and Enter work too · from {lookup!.source}</li>}
          </ul>
        )}
        <span className="divider" />
        <input className="input side" placeholder={config.creatorLabel} value={newCreator} onChange={(e) => setNewCreator(e.target.value)} aria-label={config.creatorLabel} />
        {config.linkLabel && (
          <>
            <span className="divider" />
            <input className="input side" placeholder={`${config.linkLabel} link`} value={newLink} onChange={(e) => setNewLink(e.target.value)} aria-label={`${config.linkLabel} link`} />
          </>
        )}
        {newTitle ? (
          <button className="btn primary" type="submit">Add</button>
        ) : (
          <span className="kbd" title="Press n to add" style={{ marginRight: 6 }}>n</span>
        )}
      </form>

      <div className="toolbar">
        <div className="seg" role="tablist">
          {[...statuses, { id: 'all' as const, label: 'All' }].map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={!query && filter === s.id}
              className={!query && filter === s.id ? 'on' : ''}
              onClick={() => {
                setFilter(s.id)
                setQuery('')
              }}
            >
              {s.label} <span className="count">{counts[s.id]}</span>
            </button>
          ))}
        </div>
        <div className="toolbar-right">
          <div className="search-wrap">
            <input ref={searchRef} className="input sm" type="search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
            {!query && <span className="kbd">/</span>}
          </div>
          {lookup && (
            <div className="seg view-toggle" role="radiogroup" aria-label="View">
              <button role="radio" aria-checked={!grid} className={!grid ? 'on' : ''} onClick={() => setView('list')} title="List"><Icon name="view_list" size="sm" /></button>
              <button role="radio" aria-checked={grid} className={grid ? 'on' : ''} onClick={() => setView('grid')} title="Grid"><Icon name="grid_view" size="sm" /></button>
            </div>
          )}
          <select className="select sm" value={activeSort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="list">List order</option>
            <option value="recent" disabled={!canSort.recent}>Most recent (finished, started or added)</option>
            <option value="rating" disabled={!canSort.rating}>{canSort.rating ? 'Highest rated' : 'Highest rated (nothing rated here)'}</option>
            <option value="title" disabled={!canSort.title}>A–Z</option>
          </select>
        </div>
      </div>

      <ul className={grid ? `cover-grid ${config.kind === 'album' || config.kind === 'song' ? 'square' : ''}` : 'list'} ref={listRef}>
        {loading && <li className="empty">Loading…</li>}
        {!loading && !items.length && (
          <li className="empty">
            <p>Nothing here yet. Add {an(noun.one)} above{config.seed.length ? ', or pick some ideas' : ''}.</p>
          </li>
        )}
        {!loading && !!items.length && !visible.length && <li className="empty">{query ? `No match for “${query}”.` : 'Nothing in this view.'}</li>}

        {grid &&
          visible.map((it) => {
            const open = openId === it.id
            const isDone = it.status === 'done'
            return (
              <Fragment key={it.id}>
                <li
                  data-id={it.id}
                  className={`cover-card ${it.status} ${open ? 'open' : ''} ${flashId === it.id ? 'flash' : ''} ${lingering.has(it.id) ? 'leaving' : ''} ${arrived?.id === it.id ? (arrived.from && arrived.image ? 'arrive flown' : 'arrive') : ''}`}
                  onAnimationEnd={() => setFlashId(null)}
                >
                  <button className="cover" onClick={() => setOpenId(open ? null : it.id)} aria-expanded={open} aria-label={`${it.title}: details`}>
                    <span className="cover-blank" aria-hidden>
                      <Icon name={config.icon} />
                      <b>{it.title}</b>
                      {it.creator && <small>{it.creator}</small>}
                    </span>
                    {it.image && (
                      <img
                        src={it.image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onLoad={(e) => e.currentTarget.classList.add('loaded')}
                        onError={(e) => (e.currentTarget.style.display = 'none')}
                      />
                    )}
                  </button>
                  <button
                    className={`check cover-check ${isDone ? 'on' : ''}`}
                    aria-pressed={isDone}
                    aria-label={`${isDone ? 'Unmark' : 'Mark'} ${it.title} ${config.doneVerb.toLowerCase()}`}
                    title={isDone ? 'Undo' : config.doneVerb}
                    onClick={() => setStatus(it, isDone ? backlog : 'done')}
                  >
                    {isDone ? '✓' : ''}
                  </button>
                  <div className="cover-meta">
                    <span className="cover-title" title={it.title}>{it.title}</span>
                    {it.creator && <span className="cover-sub">{it.creator}</span>}
                    {isDone ? (
                      <Stars value={it.rating} onChange={(rating) => update(it.id, { rating })} />
                    ) : (
                      it.status !== backlog && <span className={`chip-select s-${it.status}`}>{label(it.status)}</span>
                    )}
                  </div>
                </li>
                {open && <li className="cover-detail">{detail(it)}</li>}
              </Fragment>
            )
          })}

        {!grid && visible.map((it) => {
          const open = openId === it.id
          const isDone = it.status === 'done'
          return (
            <li
              key={it.id}
              data-id={it.id}
              className={`row ${it.status} ${open ? 'open' : ''} ${flashId === it.id ? 'flash' : ''} ${lingering.has(it.id) ? 'leaving' : ''} ${arrived?.id === it.id ? (arrived.from && arrived.image ? 'arrive flown' : 'arrive') : ''}`}
              onAnimationEnd={() => setFlashId(null)}
            >
              <div className="row-main">
                <button
                  className={`check ${isDone ? 'on' : ''}`}
                  aria-pressed={isDone}
                  aria-label={`${isDone ? 'Unmark' : 'Mark'} ${it.title} ${config.doneVerb.toLowerCase()}`}
                  title={isDone ? 'Undo' : config.doneVerb}
                  onClick={() => setStatus(it, isDone ? backlog : 'done')}
                >
                  {isDone ? '✓' : ''}
                </button>
                <button className="row-text" onClick={() => setOpenId(open ? null : it.id)} aria-expanded={open}>
                  <span className="row-title">{it.title}</span>
                  {it.creator && <span className="row-sub">{it.creator}</span>}
                </button>
                <div className="row-meta">
                  {config.linkLabel && it.link && (
                    <a className="link-chip" href={it.link} target="_blank" rel="noreferrer noopener" title={it.link}>
                      {config.linkLabel} ↗
                    </a>
                  )}
                  {config.review && (
                    <a className="link-chip review-chip" href={config.review.url(it.title, it.creator)} target="_blank" rel="noreferrer noopener" title={`Find “${it.title}” on ${config.review.site}`}>
                      {config.review.site} ↗
                    </a>
                  )}
                  {isDone && <Stars ghost value={it.rating} onChange={(rating) => update(it.id, { rating })} />}
                  <span className="row-date">
                    {isDone
                      ? formatShortDate(it.finishedOn)
                      : it.status === 'active' && it.startedOn
                        ? `since ${formatShortDate(it.startedOn)}`
                        : ''}
                  </span>
                  <select
                    className={`chip-select s-${it.status}`}
                    value={it.status}
                    onChange={(e) => setStatus(it, e.target.value as ItemStatus)}
                    aria-label={`Status of ${it.title}`}
                  >
                    {statuses.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <button className="btn ghost sm icon row-more" onClick={() => setOpenId(open ? null : it.id)} aria-label="Details" title="Details">
                    <Icon name={open ? 'expand_less' : 'expand_more'} size="sm" />
                  </button>
                </div>
              </div>

              {open && detail(it)}
            </li>
          )
        })}
      </ul>

      {!!items.length && (
        <div className="list-foot">
          <span>
            {visible.length} of {items.length} {items.length === 1 ? noun.one : noun.many}
          </span>
          <span>
            <span className="kbd">n</span> add · <span className="kbd">/</span> search · <span className="kbd">esc</span> close
          </span>
        </div>
      )}

    </div>
  )
}

/** Stars inside the message bar, to rate something just finished. */
function ToastStars({ onRate }: { onRate: (n: number | undefined) => void }) {
  const [v, setV] = useState<number | undefined>()
  return (
    <Stars
      value={v}
      onChange={(n) => {
        setV(n)
        onRate(n)
      }}
    />
  )
}

/** A copy of the cover glides, in a gentle arc, from the search result to where the item now sits. */
function flyCover(src: string, from: DOMRect, target: HTMLElement) {
  const to = target.getBoundingClientRect()
  const img = document.createElement('img')
  img.src = src
  img.className = 'fly-cover'
  Object.assign(img.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` })
  document.body.appendChild(img)
  const dx = to.left - from.left
  const dy = to.top - from.top
  const sx = to.width / from.width
  const sy = to.height / from.height
  const lift = Math.min(120, Math.abs(dy) * 0.35 + 40)
  img
    .animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - lift}px) scale(${1 + (sx - 1) * 0.55}, ${1 + (sy - 1) * 0.55})`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.85 },
      ],
      { duration: 620, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)' },
    )
    .finished.finally(() => img.remove())
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// How hard each source can be pushed: parallel lookups and the pause after each one.
// Apple's search allows roughly 20 requests a minute, so albums go one at a time.
const PACE: Partial<Record<Kind, { workers: number; gap: number }>> = {
  book: { workers: 4, gap: 0 },
  movie: { workers: 2, gap: 250 },
  album: { workers: 1, gap: 2500 },
  song: { workers: 1, gap: 2500 },
}
const isThrottled = (err: unknown) => err instanceof Error && /\((403|429)\)/.test(err.message)

/**
 * Looks up covers for items never checked (image undefined), what's on screen first, and saves each
 * ('' when nothing matched, so it isn't searched again). Films go to Wikipedia 50 at a time first;
 * the rest are searched one by one at each source's pace. Throttled lookups are retried later.
 */
function useCoverBackfill(kind: Kind, items: Item[], visible: Item[], update: (id: string, patch: Partial<Item>) => void, enabled: boolean) {
  const itemsRef = useRef(items)
  const visibleRef = useRef(visible)
  const tried = useRef(new Set<string>())
  const ctrl = useRef<AbortController | null>(null)
  useEffect(() => {
    itemsRef.current = items
    visibleRef.current = visible
  })
  const [tick, setTick] = useState(0)
  const pending = items.some((i) => i.image === undefined)

  // Stop only when the grid is turned off or the page is left, not on every saved cover.
  useEffect(() => {
    if (!enabled) return
    return () => {
      ctrl.current?.abort()
      ctrl.current = null
    }
  }, [enabled, kind])

  useEffect(() => {
    if (!enabled || !pending || ctrl.current) return
    const c = new AbortController()
    ctrl.current = c
    const pace = PACE[kind] ?? { workers: 1, gap: 1000 }
    const queue = () => {
      const seen = new Set<string>()
      return [...visibleRef.current, ...itemsRef.current].filter((i) => {
        if (seen.has(i.id) || i.image !== undefined || tried.current.has(i.id)) return false
        seen.add(i.id)
        return true
      })
    }
    let pausedUntil = 0
    ;(async () => {
      try {
        if (kind === 'movie') {
          const batch = queue()
          try {
            const found = await findMovieCoversBatch(batch, c.signal)
            for (const it of batch) if (found[it.id] && !c.signal.aborted) {
              tried.current.add(it.id)
              update(it.id, { image: found[it.id] })
            }
          } catch {
            // Fall through to one-by-one search.
          }
        }
        const worker = async () => {
          for (;;) {
            if (c.signal.aborted) return
            const wait = pausedUntil - Date.now()
            if (wait > 0) await sleep(wait)
            const next = queue()[0]
            if (!next) return
            tried.current.add(next.id)
            try {
              const image = await findCover(kind, next.title, next.creator, c.signal)
              if (!c.signal.aborted) update(next.id, { image: image ?? '' })
            } catch (err) {
              if (c.signal.aborted) return
              if (isThrottled(err)) {
                // Back off for everyone, and put this item back in line.
                pausedUntil = Date.now() + 60_000
                tried.current.delete(next.id)
              }
            }
            if (pace.gap) await sleep(pace.gap)
          }
        }
        await Promise.all(Array.from({ length: pace.workers }, worker))
      } finally {
        if (ctrl.current === c) ctrl.current = null
      }
    })()
  }, [enabled, pending, tick, kind, update])

  return (id: string) => {
    tried.current.delete(id)
    update(id, { image: undefined })
    setTick((t) => t + 1)
  }
}
