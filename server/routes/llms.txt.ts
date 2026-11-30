import { serverSupabaseClient } from '#supabase/server'

// /llms.txt - a Markdown map of King Library for AI tools (llms.txt
// convention), see specs/ai-discoverability/spec.md. The intro and "What you
// can do" copy below describe the product, so they live here in code and
// change with features, not with reseeds: update them whenever a user feature
// is added, removed or renamed (nuxt-conventions "Structured data and
// llms.txt"). The catalog lists are built from the same public tables as the
// sitemap. Cached until the next deploy, tagged route:/llms.txt (nuxt.config.ts,
// shared/utils/cachedRoutes.ts).

const INTRO = `# ${SITE_NAME}

> ${SITE_NAME} is a free web app for Stephen King readers. It's a complete, curated catalog of King's novels, collections, short stories, film and TV adaptations, and works by others set in his worlds. It also gives every reader a personal library: track what you've read, build a bookshelf of the editions you own, and compare your reading with other King fans.

Browsing the catalog needs no account. The personal features below need a free account.

## What you can do

- **Track your reading**: mark books as want to read, currently reading or read, with start and finish dates, and log rereads.
- **Build your bookshelf**: add the specific editions you own (picked from Open Library) to your profile's bookshelf.
- **Keep a wishlist**: save the books you're hunting for, with notes and tags (such as first printing or signed).
- **See your history**: a read list and a reading timeline of everything you've finished.
- **Track adaptations**: mark films and series as watched and keep a watch list.
- **Track short stories**: mark individual short stories as read.
- **Stats and leaderboards**: see the most-read books and most-watched adaptations across all readers.
- **Compare with other readers**: put your reading and viewing side by side with another reader's to see what you share and what you've each missed.
- **Follow readers**: follow other King fans, see what they're currently reading, and get notified when someone follows you.
- **Share your profile**: a public profile page with your showcase, bookshelf, read list, watch list, wishlist and timeline.
- **Walk the Dark Tower**: follow the Dark Tower reading journey, see your progress through it, and get the next book to read.

## Browse

- [King works](${SITE_URL}/works): every Stephen King novel, collection, novella and nonfiction book
- [Short works](${SITE_URL}/short-works): every short story, novella and poem, and where it was collected
- [Adaptations](${SITE_URL}/adaptations): every film and TV adaptation, linked to its source
- [Works by Others](${SITE_URL}/works-by-others): comics, companion books and tie-in novels based on King's work
- [The Dark Tower](${SITE_URL}/dark-tower): the Dark Tower series and every book connected to it
`

interface ListItem {
  title: string
  path: string
  note?: string
}

function section(heading: string, items: ListItem[]): string {
  const lines = items.map(item =>
    `- [${item.title}](${SITE_URL}${item.path})${item.note ? `: ${item.note}` : ''}`
  )
  return `## ${heading}\n\n${lines.join('\n')}\n`
}

function year(date: string | null): string | undefined {
  return date ? date.slice(0, 4) : undefined
}

export default defineEventHandler(async (event) => {
  const supabase = await serverSupabaseClient(event)

  // Public, curated catalog tables - readable by everyone under RLS (see
  // supabase-conventions). Inactive works and adaptations 404, so they're left out.
  const [works, shortStories, adaptations, relatedWorks, darkTower] = await Promise.all([
    supabase.from('works').select('title, slug, publish_date, bachman').eq('kind', 'king').eq('active', true).order('publish_date'),
    supabase.from('king_short_stories').select('title, slug, original_publish_year').order('original_publish_year', { nullsFirst: false }).order('title'),
    supabase.from('adaptations').select('title, slug, release_year, is_universe_only').eq('active', true).order('release_year').order('title'),
    supabase.from('works').select('title, slug, publish_date, creator').eq('kind', 'related').eq('active', true).order('publish_date'),
    // The reading order, by series position: The Wind Through the Keyhole
    // (2012) reads 5th, which a list by publish year can't show.
    supabase.from('series').select('series_works ( position, works ( title, slug, publish_date ) )').eq('name', 'Dark Tower').order('position', { referencedTable: 'series_works' }).maybeSingle()
  ])

  if (works.error) throw works.error
  if (shortStories.error) throw shortStories.error
  if (adaptations.error) throw adaptations.error
  if (relatedWorks.error) throw relatedWorks.error
  if (darkTower.error) throw darkTower.error

  const darkTowerOrder = (
    (darkTower.data?.series_works ?? []) as unknown as { works: { title: string, slug: string, publish_date: string | null } | null }[]
  ).flatMap(member => member.works ? [member.works] : [])

  const body = [
    INTRO,
    section('Dark Tower reading order', darkTowerOrder.map(work => ({
      title: work.title,
      path: `/works/${work.slug}`,
      note: year(work.publish_date)
    }))),
    section('King works', works.data.map(work => ({
      title: work.title,
      path: `/works/${work.slug}`,
      note: [year(work.publish_date), work.bachman ? 'as Richard Bachman' : undefined].filter(Boolean).join(', ') || undefined
    }))),
    section('Short works', shortStories.data.map(story => ({
      title: story.title,
      path: `/short-works/${story.slug}`,
      note: story.original_publish_year ? String(story.original_publish_year) : undefined
    }))),
    section('Adaptations', adaptations.data.map(adaptation => ({
      title: adaptation.title,
      path: `/adaptations/${adaptation.slug}`,
      // Universe-only entries (Rose Red, Castle Rock...) belong to King's
      // world but don't adapt one of his works - say so, or an AI tool will
      // assume a source book.
      note: adaptation.is_universe_only
        ? `${adaptation.release_year}, set in King's world, not adapted from one of his works`
        : String(adaptation.release_year)
    }))),
    section('Works by Others', relatedWorks.data.map(work => ({
      title: work.title,
      path: `/works-by-others/${work.slug}`,
      note: [work.creator, year(work.publish_date)].filter(Boolean).join(', ') || undefined
    })))
  ].join('\n')

  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return body
})
