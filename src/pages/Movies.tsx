import ListTracker from '../components/ListTracker'
import { movieSeed } from '../data/movies'

export default function Movies() {
  return (
    <ListTracker
      config={{
        kind: 'movie',
        icon: 'movie',
        title: 'Movies',
        subtitle: '2027 watch list',
        noun: { one: 'film', many: 'films' },
        creatorLabel: 'Director',
        statuses: [
          { id: 'todo', label: 'To watch' },
          { id: 'done', label: 'Watched' },
          { id: 'dropped', label: 'Skipped' },
        ],
        doneVerb: 'Watched',
        seed: movieSeed,
        seedLabel: 'Load the 2027 Watch List',
        review: { site: 'Rotten Tomatoes', url: (t) => `https://www.rottentomatoes.com/search?search=${encodeURIComponent(t)}` },
        allowRandomPick: true,
      }}
    />
  )
}
