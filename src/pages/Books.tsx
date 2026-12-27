import ListTracker from '../components/ListTracker'
import { bookSeed } from '../data/books'

export default function Books() {
  return (
    <ListTracker
      config={{
        kind: 'book',
        icon: 'menu_book',
        title: 'Books',
        subtitle: '2027 read list',
        noun: { one: 'book', many: 'books' },
        creatorLabel: 'Author',
        statuses: [
          { id: 'todo', label: 'To read' },
          { id: 'active', label: 'Reading' },
          { id: 'done', label: 'Finished' },
          { id: 'dropped', label: 'Dropped' },
        ],
        doneVerb: 'Finished',
        seed: bookSeed,
        seedLabel: 'Load the 2027 Read List',
        review: { site: 'Goodreads', url: (t, c) => `https://www.goodreads.com/search?q=${encodeURIComponent([t, c].filter(Boolean).join(' '))}` },
      }}
    />
  )
}
