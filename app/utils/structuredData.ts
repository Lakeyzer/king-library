import type { AdaptationWithSources, WorkAdaptationSummary } from '~/composables/useAdaptations'
import type { KingWork } from '~/composables/useKingWorks'
import type { RelatedKingWorkSummary, RelatedWork, RelatedWorkSummary } from '~/composables/useRelatedWorks'
import type { SeriesMembership } from '~/composables/useSeries'
import type { KingShortStory } from '~/composables/useShortStories'
import type { TmdbDetails, TmdbEpisodeRef } from '~/composables/useTmdb'

// Schema.org nodes for the public detail pages, rendered by nuxt-schema-org
// into one JSON-LD @graph per page (the WebSite node comes from site config in
// nuxt.config.ts). See specs/seo-metadata/spec.md and nuxt-conventions
// "Structured data".
//
// Rules every builder follows:
// - Catalog data only, from rows the page already loaded on the server. Never
//   per-viewer or community data (status, counts, ratings) - cached pages must
//   be identical for every visitor (page-caching spec).
// - Each catalog item's main node gets a stable @id (`<page url>#work-<slug>`,
//   `#story-`, `#related-`, `#adaptation-`), so other pages can point at it
//   (isBasedOn, isPartOf...) and the graph links up across the site. The slug
//   is repeated in the fragment because nuxt-schema-org dedupes a page's
//   top-level nodes by the part after `#` only: two nodes sharing `#work`
//   would be merged into one.
// - Optional properties are left out when the data is missing, never empty.

type Node = Record<string, unknown>

const STEPHEN_KING_ID = absoluteUrl('/#stephen-king')

export function workNodeId(slug: string): string {
  return absoluteUrl(`/works/${slug}#work-${slug}`)
}

export function shortStoryNodeId(slug: string): string {
  return absoluteUrl(`/short-works/${slug}#story-${slug}`)
}

export function relatedWorkNodeId(slug: string): string {
  return absoluteUrl(`/works-by-others/${slug}#related-${slug}`)
}

export function adaptationNodeId(slug: string): string {
  return absoluteUrl(`/adaptations/${slug}#adaptation-${slug}`)
}

// Series have no page of their own, so their @id hangs off the site root.
export function seriesNodeId(seriesId: string): string {
  return absoluteUrl(`/#series-${seriesId}`)
}

function compact(node: Node): Node {
  return Object.fromEntries(
    Object.entries(node).filter(([, value]) =>
      value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0)
    )
  )
}

function ref(id: string): { '@id': string } {
  return { '@id': id }
}

// A reference to a catalog item whose full node lives on its own page. It
// carries the type, name and URL as well as the @id, so validators and
// crawlers reading only this page see a named Book or CreativeWork instead of
// an unresolved Thing.
function kingWorkRef(work: { slug: string, title: string }): Node {
  return {
    '@type': 'Book',
    '@id': workNodeId(work.slug),
    'name': work.title,
    'url': absoluteUrl(`/works/${work.slug}`)
  }
}

function shortStoryRef(story: { slug: string, title: string }): Node {
  return {
    '@type': 'CreativeWork',
    '@id': shortStoryNodeId(story.slug),
    'name': story.title,
    'url': absoluteUrl(`/short-works/${story.slug}`)
  }
}

// Ties a main node to the WebPage node nuxt-schema-org generates for the page.
function webPageRef(url: string): { '@id': string } {
  return ref(`${url}#webpage`)
}

// Shared author node for every King work and short story. Richard Bachman is
// recorded as an alternate name here; Bachman books add a creditText as well
// (schema.org has no dedicated pen-name property on Book).
export function stephenKingNode(): Node {
  return definePerson({
    '@id': STEPHEN_KING_ID,
    'name': 'Stephen King',
    'alternateName': 'Richard Bachman',
    'url': 'https://stephenking.com',
    'sameAs': [
      'https://en.wikipedia.org/wiki/Stephen_King',
      'https://www.wikidata.org/wiki/Q39829'
    ]
  }) as Node
}

export function workSchema(
  work: KingWork,
  options: {
    description: string
    image?: string
    // The series the work belongs to (usually zero or one).
    series?: SeriesMembership[]
    // A collection's stories or an omnibus's books, in order.
    shortStories?: { slug: string, title: string }[]
    componentWorks?: { slug: string, title: string }[]
  }
): Node {
  const url = absoluteUrl(`/works/${work.slug}`)
  const series = options.series ?? []

  return defineBook(compact({
    '@id': workNodeId(work.slug),
    'name': work.title,
    url,
    'mainEntityOfPage': webPageRef(url),
    'description': options.description,
    'image': options.image,
    'author': [
      ref(STEPHEN_KING_ID),
      ...(work.co_author ? [{ '@type': 'Person', 'name': work.co_author }] : [])
    ],
    'creditText': work.bachman ? 'Published under the pen name Richard Bachman' : undefined,
    'datePublished': work.publish_date,
    'genre': formatTypeLabel(work.type),
    'isPartOf': series.map(one => ({
      '@type': 'BookSeries',
      '@id': seriesNodeId(one.seriesId),
      'name': one.seriesName
    })),
    // schema.org has one position per work, so it's only given when the work
    // is in a single series (it always is, today).
    'position': series.length === 1 ? series[0]!.position : undefined,
    'hasPart': [
      ...(options.shortStories ?? []).map(shortStoryRef),
      ...(options.componentWorks ?? []).map(kingWorkRef)
    ],
    'sameAs': work.open_library_work_key
      ? `https://openlibrary.org/works/${work.open_library_work_key}`
      : undefined
  }) as Parameters<typeof defineBook>[0]) as Node
}

export function relatedWorkSchema(
  work: RelatedWork,
  kingWorks: RelatedKingWorkSummary[],
  options: { description: string, image?: string }
): Node {
  const kingWorkRefs = kingWorks.map(kingWorkRef)

  return defineBook(compact({
    '@id': relatedWorkNodeId(work.slug),
    'name': work.title,
    'url': absoluteUrl(`/works-by-others/${work.slug}`),
    'mainEntityOfPage': webPageRef(absoluteUrl(`/works-by-others/${work.slug}`)),
    'description': options.description,
    'image': options.image,
    'author': { '@type': 'Person', 'name': work.creator },
    'datePublished': work.publish_date,
    'genre': formatTypeLabel(work.category),
    // Comics and tie-in novels retell or extend a King work; reference books
    // are written about one.
    'isBasedOn': work.category === 'reference' ? undefined : kingWorkRefs,
    'about': work.category === 'reference' ? kingWorkRefs : undefined,
    'sameAs': work.open_library_work_key
      ? `https://openlibrary.org/works/${work.open_library_work_key}`
      : undefined
  }) as Parameters<typeof defineBook>[0]) as Node
}

export function shortStorySchema(
  story: KingShortStory,
  collections: { slug: string, title: string }[],
  options: { description: string }
): Node {
  return compact({
    '@type': 'CreativeWork',
    '@id': shortStoryNodeId(story.slug),
    'name': story.title,
    'url': absoluteUrl(`/short-works/${story.slug}`),
    'mainEntityOfPage': webPageRef(absoluteUrl(`/short-works/${story.slug}`)),
    'description': options.description,
    'author': ref(STEPHEN_KING_ID),
    'genre': formatTypeLabel(story.type),
    'datePublished': story.original_publish_year ? String(story.original_publish_year) : undefined,
    'isPartOf': collections.map(kingWorkRef)
  })
}

export function adaptationSchema(
  adaptation: AdaptationWithSources,
  tmdb: TmdbDetails | null,
  episodeRef: TmdbEpisodeRef | undefined,
  options: { description: string, image?: string }
): Node {
  const isBasedOn = [
    ...adaptation.basedOnWorks.map(kingWorkRef),
    ...adaptation.basedOnShortStories.map(shortStoryRef)
  ]
  const tmdbUrl = adaptation.tmdb_id && adaptation.tmdb_media_type
    ? `https://www.themoviedb.org/${adaptation.tmdb_media_type}/${adaptation.tmdb_id}`
    : undefined
  const releaseDate = adaptation.release_date ?? String(adaptation.release_year)
  const people = tmdb?.directedBy.map(name => ({ '@type': 'Person', name }))

  const shared = {
    '@id': adaptationNodeId(adaptation.slug),
    'name': adaptation.title,
    'url': absoluteUrl(`/adaptations/${adaptation.slug}`),
    'mainEntityOfPage': webPageRef(absoluteUrl(`/adaptations/${adaptation.slug}`)),
    'description': options.description,
    'image': options.image,
    'genre': tmdb?.genres,
    isBasedOn,
    // A single anthology episode links to its parent series on TMDb, not to
    // itself, so only movies and series get a sameAs.
    'sameAs': episodeRef ? undefined : tmdbUrl
  }

  if (episodeRef) {
    return defineTVEpisode(compact({
      ...shared,
      episodeNumber: episodeRef.episode,
      partOfSeason: { '@type': 'TVSeason', 'seasonNumber': episodeRef.season },
      datePublished: releaseDate,
      director: people
    }) as Parameters<typeof defineTVEpisode>[0]) as Node
  }

  // Typed by our own `type` column, not TMDb's media type: a few films are
  // listed under TMDb's tv namespace (e.g. a two-part TV movie).
  if (adaptation.type === 'series' || adaptation.type === 'miniseries') {
    return defineTVSeries(compact({
      ...shared,
      startDate: releaseDate,
      creator: people,
      numberOfSeasons: tmdb?.numberOfSeasons ?? undefined,
      numberOfEpisodes: tmdb?.numberOfEpisodes ?? undefined
    }) as Parameters<typeof defineTVSeries>[0]) as Node
  }

  return defineMovie(compact({
    ...shared,
    dateCreated: releaseDate,
    director: people,
    duration: tmdb?.runtimeMinutes ? `PT${tmdb.runtimeMinutes}M` : undefined
  }) as Parameters<typeof defineMovie>[0]) as Node
}

// schema.org has no inverse of isBasedOn, so a work or story page lists its
// adaptations and Works by Others as short nodes of their own that point back
// at it. They share @ids with the full nodes on those items' pages, so the
// graph joins up, and they carry enough (type, name, URL, year, image) to make
// sense on this page alone - e.g. for "what are the adaptations of Carrie?".

function adaptationType(type: string): string {
  if (type === 'episode') return 'TVEpisode'
  if (type === 'series' || type === 'miniseries') return 'TVSeries'
  return 'Movie'
}

// Same date property per type as adaptationSchema.
const ADAPTATION_DATE_PROPERTY: Record<string, string> = {
  Movie: 'dateCreated',
  TVSeries: 'startDate',
  TVEpisode: 'datePublished'
}

type ListedAdaptation = WorkAdaptationSummary & { viaShortStories?: { slug: string, title: string }[] }

function adaptationRefNodes(
  adaptations: ListedAdaptation[],
  basedOn: (adaptation: ListedAdaptation) => Node | Node[]
): Node[] {
  return adaptations.map((adaptation) => {
    const type = adaptationType(adaptation.type)
    return compact({
      '@type': type,
      '@id': adaptationNodeId(adaptation.slug),
      'name': adaptation.title,
      'url': absoluteUrl(`/adaptations/${adaptation.slug}`),
      'image': adaptation.tmdb_poster_path ? getTmdbPosterUrl(adaptation.tmdb_poster_path, 'w500') : undefined,
      [ADAPTATION_DATE_PROPERTY[type]!]: String(adaptation.release_year),
      'isBasedOn': basedOn(adaptation)
    })
  })
}

// The adaptations shown on a King work's page. On a collection, an adaptation
// of one of its stories is based on that story, not the whole book.
export function workAdaptationNodes(
  work: { slug: string },
  adaptations: ListedAdaptation[]
): Node[] {
  return adaptationRefNodes(adaptations, adaptation =>
    adaptation.viaShortStories?.length
      ? (adaptation.viaShortStories.length === 1
          ? shortStoryRef(adaptation.viaShortStories[0]!)
          : adaptation.viaShortStories.map(shortStoryRef))
      : ref(workNodeId(work.slug))
  )
}

export function shortStoryAdaptationNodes(story: { slug: string }, adaptations: WorkAdaptationSummary[]): Node[] {
  return adaptationRefNodes(adaptations, () => ref(shortStoryNodeId(story.slug)))
}

// The Works by Others shown on a King work's page, linked the same way
// relatedWorkSchema links them: reference books are about the work, the rest
// are based on it.
export function workRelatedWorkNodes(work: { slug: string }, relatedWorks: RelatedWorkSummary[]): Node[] {
  const workRef = ref(workNodeId(work.slug))
  return relatedWorks.map(related => compact({
    '@type': 'Book',
    '@id': relatedWorkNodeId(related.slug),
    'name': related.title,
    'url': absoluteUrl(`/works-by-others/${related.slug}`),
    'datePublished': related.publish_date,
    'image': related.cover_id ? getOpenLibraryCoverUrl(related.cover_id, 'L') : undefined,
    'isBasedOn': related.category === 'reference' ? undefined : workRef,
    'about': related.category === 'reference' ? workRef : undefined
  }))
}

// Home > section browse page > this item.
export function breadcrumbSchema(section: { name: string, path: string }, item: { name: string, path: string }): Node {
  return defineBreadcrumb({
    itemListElement: [
      { name: 'Home', item: absoluteUrl('/') },
      { name: section.name, item: absoluteUrl(section.path) },
      { name: item.name, item: absoluteUrl(item.path) }
    ]
  }) as Node
}

// The /dark-tower page's core series in reading order, as an ItemList of the
// works' own nodes. Reading order is by series position, not publish year
// (The Wind Through the Keyhole, 2012, reads 5th), which only this list says.
export function readingOrderSchema(name: string, works: { slug: string, title: string }[]): Node {
  return {
    '@type': 'ItemList',
    '@id': absoluteUrl('/dark-tower#reading-order'),
    'name': name,
    'itemListOrder': 'https://schema.org/ItemListOrderAscending',
    'numberOfItems': works.length,
    'itemListElement': works.map((work, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'item': {
        '@type': 'Book',
        '@id': workNodeId(work.slug),
        'name': work.title,
        'url': absoluteUrl(`/works/${work.slug}`)
      }
    }))
  }
}
