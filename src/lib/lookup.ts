// Title search for the quick-add boxes. Free, keyless APIs that allow browser requests:
// Open Library (books), Wikipedia (films), Apple iTunes Search (albums).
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
    image: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : undefined,
  }))
}

const movies: Lookup = async (q, signal) => {
  // Wikipedia: film articles carry a short description ("1972 film by …") and the poster thumbnail.
  type R = { query?: { pages: Record<string, { title: string; index: number; description?: string; thumbnail?: { source: string } }> } }
  const d = await getJSON<R>(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=prefixsearch&gpssearch=${encodeURIComponent(q)}&gpslimit=25&prop=pageimages|description&piprop=thumbnail&pithumbsize=320&pilicense=any`,
    signal,
  )
  return Object.values(d.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .filter((p) => /\bfilm\b/i.test(p.description ?? '') && !/\b(score|soundtrack|series|franchise|character|festival|director|actor|actress)\b/i.test(p.description ?? ''))
    .slice(0, 8)
    .map((p) => {
      const desc = p.description ?? ''
      return {
        title: p.title.replace(/\s*\((?:\d{4} )?(?:[\w-]+ )?film\)$/i, ''),
        creator: desc.match(/\bby ([^,;()]+?)(?:\s+and\s+[^,;()]+)?$/i)?.[1]?.trim(),
        year: desc.match(/\b(18|19|20)\d{2}\b/)?.[0] ?? p.title.match(/\(((?:18|19|20)\d{2})\b[^)]*film\)$/i)?.[1],
        image: p.thumbnail?.source,
        detail: desc,
      }
    })
}

const albums: Lookup = async (q, signal) => {
  type R = { results: { collectionName: string; artistName: string; releaseDate?: string; artworkUrl100?: string }[] }
  const d = await getJSON<R>(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=album&limit=8`, signal)
  const seen = new Set<string>()
  return d.results
    .map((a) => ({ title: a.collectionName, creator: a.artistName, year: a.releaseDate?.slice(0, 4), image: a.artworkUrl100?.replace(/\/\d+x\d+bb\./, '/300x300bb.') }))
    .filter((a) => {
      const k = `${a.title}|${a.creator}`.toLowerCase()
      return !seen.has(k) && !!seen.add(k)
    })
}

export const lookups: Partial<Record<Kind, { source: string; search: Lookup }>> = {
  book: { source: 'Open Library', search: books },
  movie: { source: 'Wikipedia', search: movies },
  album: { source: 'Apple Music', search: albums },
}

const norm = (t?: string) =>
  (t ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/^(the|a|an) /, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** Best cover for an item already on a list: favors an exact title, the right year and a matching creator. */
export async function findCover(kind: Kind, title: string, creator: string | undefined, signal: AbortSignal) {
  const l = lookups[kind]
  if (!l) return undefined
  const year = title.match(/\((\d{4})\)\s*$/)?.[1]
  const base = title.replace(/\s*\(\d{4}\)\s*$/, '')
  const t = norm(base)
  const c = norm(creator).split(' ')[0]
  const score = (r: Suggestion) =>
    (norm(r.title) === t ? 2 : norm(r.title).startsWith(t) ? 1 : 0) + (c && norm(r.creator).includes(c) ? 1 : 0) + (year && r.year === year ? 2 : 0)
  // Wikipedia's prefix search wants the article title, e.g. "Munich (2005 film)"; the others do better with the creator.
  const queries =
    kind === 'movie' ? [year && `${base} (${year} film)`, `${base} (film)`, base].filter(Boolean) as string[] : creator ? [`${base} ${creator}`, base] : [base]
  for (const q of queries) {
    const results = (await l.search(q, signal)).filter((r) => r.image)
    const best = results.sort((a, b) => score(b) - score(a))[0]
    if (best && score(best) >= 2) return best.image
  }
  return undefined
}
