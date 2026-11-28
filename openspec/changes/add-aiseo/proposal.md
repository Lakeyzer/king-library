## Why

AI assistants and answer engines (ChatGPT search, Perplexity, Claude, Google AI Overviews) are a growing way people look things up, including "what order should I read the Dark Tower in" or "is The Mist based on a King book". King Library already covers classic SEO: titles, meta descriptions, share images, a sitemap and a robots.txt (see `seo-metadata`). What it lacks is machine-readable meaning. Its pages show a title and a blurb, but nothing tells a crawler "this is a book by Stephen King, published in 1978, and these films are based on it". AI search optimization (AISEO) fills that gap so the site is easy to understand, quote and cite.

## What Changes

- **Structured data (JSON-LD)** in the server-rendered HTML of public pages:
  - Every page: a `WebSite` entity for King Library.
  - Work detail pages (`/works/[slug]`): a `Book` with title, author (Stephen King, plus co-author and the Richard Bachman pen name where they apply), first publication date, cover image, description, series membership and a link to the Open Library work.
  - Works by Others detail pages (`/works-by-others/[slug]`): a `Book` (or `CreativeWork` for non-book items) credited to its own creator, linked to the King works it relates to.
  - Short work detail pages (`/short-works/[slug]`): a `CreativeWork` with title, author and first publication year.
  - Adaptation detail pages (`/adaptations/[slug]`): a `Movie`, `TVSeries` or `TVEpisode` with title, release date, poster, synopsis, and `isBasedOn` pointing at the King work(s) or short story(ies) it adapts.
  - Every detail page: a `BreadcrumbList` (Home > section > item).
- **`/llms.txt`**: a plain Markdown map of the site for AI tools, following the llms.txt convention. It opens with hand-written copy that explains what the app is for: a free personal library for King readers, with a "What you can do" list covering reading progress, bookshelf, wishlist, read list and timeline, adaptation watch list, stats, comparing with other readers, following, public profiles and the Dark Tower journey. After that it's generated from the catalog tables: linked lists of King works, short works, adaptations and Works by Others, plus the Dark Tower page. It is served from the CDN cache until the next deploy (like `/sitemap.xml`), and tagged so it can be cleared after a hosted reseed.
- **AI crawler access**: AI crawlers are deliberately allowed on every public page. `robots.txt` keeps its single `User-agent: *` group (signed-in-only pages and `/api/` stay disallowed for every bot) and documents that AI crawlers are allowed on purpose. Vercel's firewall must not block them either (its managed "AI Bots" rule stays off).

## Capabilities

### New Capabilities
- `ai-discoverability`: the `/llms.txt` site map for AI tools, and the rule that AI crawlers are allowed on public pages and treated exactly like any other crawler.

### Modified Capabilities
- `seo-metadata`: adds JSON-LD structured data requirements for every page and for work, Works by Others, short work and adaptation detail pages, including breadcrumbs.

## Non-goals

- `llms-full.txt`, per-page Markdown versions of pages, or any AI-specific content that differs from what human visitors see.
- Structured data for profile pages or user data. Only catalog content is described.
- A site search action (`SearchAction`): global search is a modal with no search URL to point at.
- Blocking or rate-limiting any crawler, AI or not, beyond today's rules.
- Changing titles, meta descriptions or share images.

## Impact

- New dependency: `nuxt-schema-org` (Nuxt SEO family, same as the existing `@nuxtjs/sitemap`), reusing the existing `site.url` config.
- `app/app.vue` (or a plugin): site-wide `WebSite` entity.
- Detail pages `works/[slug]`, `works-by-others/[slug]`, `short-works/[slug]`, `adaptations/[slug]`: structured data built from data the page already loads on the server. No new queries on those pages.
- New server route `server/routes/llms.txt.ts`, with an ISR route rule and a cache tag (`shared/utils/cachedRoutes.ts`).
- `public/robots.txt`: comment update only.
- `nuxt-conventions` skill: new "Structured data" section; cache-clearing notes mention `/llms.txt`.
- No database, RLS or API changes. Cached pages stay viewer-independent: structured data only uses catalog data.
