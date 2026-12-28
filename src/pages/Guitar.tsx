import ListTracker from '../components/ListTracker'
import { songSeed } from '../data/songs'

export default function Guitar() {
  return (
    <ListTracker
      config={{
        kind: 'song',
        icon: 'queue_music',
        title: 'Guitar',
        subtitle: 'Songs to learn · tick when you can play it start to finish',
        noun: { one: 'song', many: 'songs' },
        creatorLabel: 'Artist',
        statuses: [
          { id: 'todo', label: 'Want to learn' },
          { id: 'active', label: 'Learning' },
          { id: 'done', label: 'Can play' },
          { id: 'dropped', label: 'Shelved' },
        ],
        doneVerb: 'Learned',
        seed: songSeed,
        seedLabel: 'Songs to learn: ideas',
        linkLabel: 'Lesson',
        allowRandomPick: true,
      }}
    />
  )
}
