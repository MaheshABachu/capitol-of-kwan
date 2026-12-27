// Title search for the quick-add boxes. Free, keyless APIs that allow browser requests:
// Open Library (books), Wikidata (films), Apple iTunes Search (albums).
import type { Kind } from './db'

export type Suggestion = { title: string; creator?: string; year?: string; image?: string; detail?: string }

type Lookup = (q: string, signal: AbortSignal) => Promise<Suggestion[]>

const getJSON = async <T,>(url: string, signal: AbortSignal): Promise<T> => {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Search failed (${res.status})`)
  return res.json() as Promise<T>
}

const books: Lookup = async (q, signal) => {
  type R = { docs: { title: string; author_name?: string[]; first_publish_year?: number; cover_i?: number }[] }
  const d = await getJSON<R>(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=8&fields=title,author_name,first_publish_year,cover_i`,
    signal,
  )
  return d.docs.map((b) => ({
    title: b.title,
    creator: b.author_name?.slice(0, 2).join(', '),
    year: b.first_publish_year ? String(b.first_publish_year) : undefined,
    image: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-S.jpg` : undefined,
  }))
}

const movies: Lookup = async (q, signal) => {
  type R = { search: { label?: string; description?: string }[] }
  const d = await getJSON<R>(
    `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=en&uselang=en&type=item&limit=30&format=json&origin=*`,
    signal,
  )
  return d.search
    .filter((x) => x.label && /\b(film|movie)\b/i.test(x.description ?? '') && !/\b(series|franchise|character|soundtrack)\b/i.test(x.description ?? ''))
    .slice(0, 8)
    .map((x) => {
      const desc = x.description ?? ''
      const director = desc.match(/\bby ([^,;()]+?)(?:\s+and\s+[^,;()]+)?$/i)?.[1] ?? desc.match(/\bdirected by ([^,;()]+)/i)?.[1]
      return { title: x.label!, creator: director?.trim(), year: desc.match(/\b(18|19|20)\d{2}\b/)?.[0], detail: desc }
    })
}

const albums: Lookup = async (q, signal) => {
  type R = { results: { collectionName: string; artistName: string; releaseDate?: string; artworkUrl60?: string }[] }
  const d = await getJSON<R>(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=album&limit=8`, signal)
  const seen = new Set<string>()
  return d.results
    .map((a) => ({ title: a.collectionName, creator: a.artistName, year: a.releaseDate?.slice(0, 4), image: a.artworkUrl60 }))
    .filter((a) => {
      const k = `${a.title}|${a.creator}`.toLowerCase()
      return !seen.has(k) && !!seen.add(k)
    })
}

export const lookups: Partial<Record<Kind, { source: string; search: Lookup }>> = {
  book: { source: 'Open Library', search: books },
  movie: { source: 'Wikidata', search: movies },
  album: { source: 'Apple Music', search: albums },
}
