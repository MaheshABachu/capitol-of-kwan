// Registry of trackers. Add a tracker here and it appears in the sidebar and dashboard.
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
  { slug: 'books', name: 'Books', icon: 'menu_book', blurb: 'The 2027 read list.', ready: true },
  { slug: 'movies', name: 'Movies', icon: 'movie', blurb: 'The 2027 watch list.', ready: true },
  { slug: 'music', name: 'Music', icon: 'album', blurb: 'The 2027 listen list.', ready: true },
  { slug: 'guitar', name: 'Guitar', icon: 'queue_music', blurb: 'Songs to learn.', ready: true },
  { slug: 'trips', name: 'Trips', icon: 'flight_takeoff', blurb: 'The 2027 plan and Latin America.', ready: true },
  { slug: 'religious', name: 'Faith', icon: 'church', blurb: 'Bible, Ramadan, Guadalupe.', ready: true },
  { slug: 'health', name: 'Health & Habits', icon: 'fitness_center', blurb: 'Daily habits, training, the triathlon, half, marathon and the show.', ready: true },
]
