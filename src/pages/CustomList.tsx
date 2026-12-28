import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import ListTracker, { type Status } from '../components/ListTracker'
import { useCustomLists, type CustomList as List } from '../lib/prefs'

const STYLES: Record<List['style'], Status[]> = {
  progress: [
    { id: 'todo', label: 'To do' },
    { id: 'active', label: 'Doing' },
    { id: 'done', label: 'Done' },
    { id: 'dropped', label: 'Dropped' },
  ],
  simple: [
    { id: 'todo', label: 'To do' },
    { id: 'done', label: 'Done' },
  ],
}

/** A list someone made on the "Add a section" page. */
export default function CustomList() {
  const { id } = useParams()
  const { lists, loading } = useCustomLists()
  const list = lists.find((l) => l.id === id)
  if (!list) {
    if (loading) return <div className="page"><p className="hint">Loading…</p></div>
    return (
      <div className="page placeholder">
        <Icon name="help" />
        <h1>This list isn’t here</h1>
        <p>It may have been removed.</p>
        <Link to="/add" className="btn">Add a section</Link>
      </div>
    )
  }
  return (
    <ListTracker
      key={list.id}
      config={{
        kind: list.id,
        icon: list.icon,
        title: list.name,
        subtitle: `Your own list · rename or remove it on the Add a section page`,
        noun: list.noun,
        creatorLabel: 'Detail',
        statuses: STYLES[list.style],
        doneVerb: 'Done',
        seed: [],
        seedLabel: '',
        linkLabel: 'Link',
        allowRandomPick: true,
      }}
    />
  )
}
