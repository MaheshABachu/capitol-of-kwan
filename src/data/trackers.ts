// Registry of built-in sections. Add one here and it can be added from the "Add a section" page.
// Set `ready: true` once its page is built (and add its route in App.tsx).
// `icon` is a Material Symbols name: https://fonts.google.com/icons

export type Tracker = {
  slug: string
  name: string
  icon: string
  blurb: string
  ready: boolean
}

export const trackers: Tracker[] = [
  { slug: 'books', name: 'Books', icon: 'menu_book', blurb: 'What to read next, and everything read.', ready: true },
  { slug: 'movies', name: 'Movies', icon: 'movie', blurb: 'Films to watch and watched.', ready: true },
  { slug: 'music', name: 'Music', icon: 'album', blurb: 'Full albums, front to back.', ready: true },
  { slug: 'guitar', name: 'Guitar', icon: 'queue_music', blurb: 'Songs to learn, with lesson links.', ready: true },
  { slug: 'events', name: 'Events', icon: 'event', blurb: 'Concerts, games, trips and the dates you’re looking forward to.', ready: true },
  { slug: 'religious', name: 'Faith', icon: 'church', blurb: 'Read the Bible through; Ramadan and feast days if you keep them.', ready: true },
  { slug: 'habits', name: 'Habits', icon: 'task_alt', blurb: 'Daily habits, streaks and a year at a glance.', ready: true },
  { slug: 'health', name: 'Health', icon: 'fitness_center', blurb: 'Meals and calories, workouts and races to train for.', ready: true },
  { slug: 'principles', name: 'Principles', icon: 'auto_stories', blurb: 'Lines to live by, one shown each day, plus your goals.', ready: true },
]

/** What a new account starts with; everything else is added from the "Add a section" page. */
export const STARTER_SECTIONS = ['books', 'movies', 'music']

/** Icons offered when making your own list. */
export const LIST_ICONS = [
  'list_alt', 'restaurant', 'local_cafe', 'podcasts', 'sports_esports', 'tv', 'theater_comedy', 'museum',
  'hiking', 'park', 'redeem', 'checkroom', 'school', 'code', 'brush', 'photo_camera',
  'local_bar', 'cookie', 'pets', 'favorite', 'emoji_events', 'lightbulb', 'storefront', 'menu_book',
]
