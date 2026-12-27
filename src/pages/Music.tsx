import ListTracker from '../components/ListTracker'
import { albumSeed } from '../data/albums'

export default function Music() {
  return (
    <ListTracker
      config={{
        kind: 'album',
        icon: 'album',
        title: 'Music',
        subtitle: '2027 listen list · full albums, front to back',
        noun: { one: 'album', many: 'albums' },
        creatorLabel: 'Artist',
        statuses: [
          { id: 'todo', label: 'To listen' },
          { id: 'done', label: 'Listened' },
          { id: 'dropped', label: 'Skipped' },
        ],
        doneVerb: 'Listened',
        seed: albumSeed,
        seedLabel: 'Load the 2027 Listen List',
        review: { site: 'Metacritic', url: (t) => `https://www.metacritic.com/search/${encodeURIComponent(t)}/` },
        allowRandomPick: true,
      }}
    />
  )
}
