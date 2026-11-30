## Context

- Public catalog pages are server-rendered once per deploy and cached by Vercel (ISR, `expiration: false`), and the server render never sees a session (see `page-caching`). Anything added to their HTML must come from catalog data only.
- Each detail page already loads everything structured data needs on the server and passes it to `useSeo().setPageSeo()`: the work row (title, `publish_date`, `cover_id`, `co_author`, `bachman`, `open_library_work_key`, description), the adaptation row plus TMDb details (synopsis, poster, media type, episode), and the linked source works and stories.
- `@nuxtjs/sitemap` (Nuxt SEO family) is already installed and reads `site.url` (`https://king-library.com`).
- `public/robots.txt` is a static file with one `User-agent: *` group. Static on purpose, so crawler fetches never reach a Vercel function.
- Cache tags come from `cacheTagsFor()` in `shared/utils/cachedRoutes.ts` and are set by `server/middleware/tagCachedRoutes.ts`. After a hosted reseed, affected tags are cleared with the Vercel MCP's `invalidate_by_tags`.
- Most AI crawlers don't run JavaScript, so only server-rendered HTML counts. Catalog content on cached pages is already server-rendered. Per-viewer and community data loads in the browser and is invisible to them, which is fine.

## Goals / Non-Goals

**Goals:**
- Every public page tells a crawler what it is about in schema.org terms, linked together (adaptation `isBasedOn` work, work `isPartOf` series), so answer engines can relate King works, stories and adaptations.
- One place builds each entity type, so the shapes stay consistent across pages.
- `/llms.txt` gives AI tools a compact, current index of the catalog with no extra CPU cost per crawl.
- No change to what human visitors see, and no change to caching guarantees.

**Non-Goals:** see proposal.md.

## Decisions

### 1. Use `nuxt-schema-org` instead of hand-written `<script type="application/ld+json">`
`nuxt-schema-org` is part of the same Nuxt SEO family as `@nuxtjs/sitemap` and reuses `site.url`/`site.name`. It builds one linked `@graph` per page with stable `@id`s, dedupes entities, and offers typed helpers (`defineBook`, `defineMovie`, `defineBreadcrumb`, `defineWebSite`...).
- Alternative: a small `useStructuredData()` composable that calls `useHead({ script: [{ type: 'application/ld+json', ... }] })`. This means no new dependency, but we'd hand-maintain `@id` linking and graph merging.
- Confirm at implementation time that the module's current release supports Nuxt 4 (`get-module` on the Nuxt MCP) and works with ISR (it renders at SSR time, so it should). If it doesn't, fall back to the composable. Spec requirements are the same either way.
- `TVEpisode` and `ShortStory`-style types may not have a dedicated helper. Use the generic `defineSchemaOrg`/raw node with `@type` for those.

### 2. One builder per entity, in `app/utils/structuredData.ts`
Pure functions take the rows the page already has and return schema nodes:
- `workSchema(work, series?)`
- `relatedWorkSchema(work, kingWorks)`
- `shortStorySchema(story)`
- `adaptationSchema(adaptation, tmdb, sourceWorks, sourceStories)`
- `breadcrumbs(section, title)`

Pages call them next to `setPageSeo()`, using the same description and image values (so the structured description always equals the meta description). Pure functions keep the shapes easy to check and keep Supabase queries out of the picture: no new fetches.

### 3. Entity details
- **Author**: one shared `Person` node for Stephen King (`@id` `https://king-library.com/#stephen-king`, `sameAs` Wikipedia/Wikidata). It's referenced by every King work and short story. Bachman works add `"author"` King plus a top-level note. schema.org has no first-class pen-name property on `Book`, so we use `author` = King with `alternateName: "Richard Bachman"` on a dedicated Bachman `Person` node that has `sameAs` pointing to King. (This is open: also acceptable is an `alternateName` on the King node only. Pick at implementation time after checking with the Rich Results / Schema.org validator.) `co_author` adds a second `Person`.
- **Dates**: `datePublished` from `works.publish_date`, `adaptations.release_date` (fall back to `release_year`), `king_short_stories.original_publish_year`.
- **Images**: the same Open Library cover / TMDb poster URLs used for `og:image`.
- **Links**: `sameAs` the Open Library work URL (`https://openlibrary.org/works/<key>`). For adaptations, add the TMDb URL when `tmdb_id` exists. `isBasedOn` and related-work references use our own page URLs as `@id`s, which matches the `@id`s those pages give their own entities, so the graph links up across pages.
- **Series**: `isPartOf` `BookSeries` with `position` when the work is in `series_works`. Only if the page already loads series data. Otherwise, it's a follow-up, not a new query.
- **Adaptation type**: `tmdb_media_type = 'movie'` maps to `Movie`. `tv` with an episode reference maps to `TVEpisode` (with `partOfSeries`). Other `tv` maps to `TVSeries`. When there's no TMDb link, map from `adaptations.type`.
- **No aggregate ratings or counts**: community stats load in the browser and must not appear in cached HTML (and Google penalizes self-made ratings).

### 4. `/llms.txt` as a Nitro server route, cached like the sitemap
`server/routes/llms.txt.ts` queries the public catalog tables with `serverSupabaseClient` (same as `server/api/__sitemap__/urls.get.ts`, RLS public read), builds Markdown and sets `content-type: text/plain; charset=utf-8`.
- Route rule: `'/llms.txt': { isr: { expiration: false, allowQuery: [] } }`.
- Tags: extend `cacheTagsFor()` (or the middleware) so `/llms.txt` gets `all-pages` and `route:/llms.txt`. Any reseed that changes the catalog then clears it with `route:/llms.txt` (or `all-pages`). Update the reseed instructions in `nuxt-conventions` (and CLAUDE.md's content-change step 4) to say so.
- Shape: `# King Library`, `> summary`, a short paragraph, then `## Browse`, `## King works`, `## Short works`, `## Adaptations`, `## Works by Others`, each a list of `- [Title (year)](url)`. Order by publication or release date. Roughly 450 lines today, well within what tools accept.
- The intro and "What you can do" copy is hand-written in the route file (or a `server/utils/llmsTxtCopy.ts` constant), not stored in the database. It describes the product, not catalog data, so it changes with code, not with reseeds. Draft for review (final wording at apply time):

  ```markdown
  # King Library

  > King Library is a free web app for Stephen King readers. It's a complete, curated catalog of King's novels, short stories, film and TV adaptations, and related works. It also gives every reader a personal library: track what you've read, build a bookshelf of the editions you own, and compare your reading with other King fans.

  Browsing the catalog needs no account. Personal features need a free account.

  ## What you can do

  - **Track your reading**: mark books as want to read, currently reading or read, with start and finish dates, and log rereads.
  - **Build your bookshelf**: add the specific editions you own (picked from Open Library) to a visual bookshelf.
  - **Keep a wishlist**: save the books or editions you're hunting for, with notes and tags.
  - **See your history**: a read list and a reading timeline of everything you've finished.
  - **Track adaptations**: mark films and series as watched and keep a watch list.
  - **Track short stories**: mark individual short stories as read.
  - **Stats and leaderboards**: see the most-read books and adaptations across all readers.
  - **Compare with other readers**: put your reading side by side with another reader's to see what you share and what you've each missed.
  - **Follow readers**: follow other King fans and get notified about their activity.
  - **Share your profile**: a public profile page with your showcase, read list, watch list, wishlist and timeline.
  - **Walk the Dark Tower**: follow the Dark Tower reading order, see your progress through it, and find the next book.
  ```

  Each feature line is checked against the current app at apply time (the wishlist and follow notification details especially), so nothing is promised that doesn't exist.
- A static file generated at build time was considered. It would need Supabase access during the Vercel build and a redeploy after every reseed, unlike the ISR route that a tag clear refreshes.

### 5. robots.txt: keep one group, document the intent
A crawler that matches a named `User-agent` group ignores the `*` group. Listing AI bots by name would mean copying every `Disallow` line into each group and keeping them in sync, all to say "allowed" again. Instead, keep the single `*` group, add a comment that AI crawlers are allowed deliberately, and point at `/llms.txt` in a comment (there's no standard directive for it). Stays a static file.

### 6. Vercel firewall check
Vercel's firewall has a managed "AI Bots" rule that can challenge or deny known AI crawlers. Allowing them in robots.txt means nothing if the edge blocks them. Implementation checks the project's firewall config (Vercel MCP `get_firewall_config`) and reports what it finds. Changing firewall settings is a production change, so it needs Keyzer's go-ahead and isn't done as part of apply.

## Risks / Trade-offs

- **Extra HTML weight**: a few hundred bytes to ~2 KB of JSON-LD per page, and the schema-org module's runtime. This is only spent once per page per deploy (ISR), so CPU impact is negligible.
- **Validator drift**: schema.org and Google's rich result rules change. Mitigation: verify a page of each type with the Schema.org validator during apply. Rich results are a bonus, not the goal. The goal is clean, linked data AI tools can parse.
- **Stale llms.txt**: if a reseed forgets to clear its tag, it lags until the next deploy. Mitigation: it carries `all-pages`, and the reseed docs list it.
- **Training use**: allowing all AI crawlers means content may be used for model training, not just cited. Keyzer chose this explicitly (2026-11-28). The catalog is public bibliographic data, and user data is never exposed to crawlers.

## Implementation notes (apply, 2026-11-28)

- **Module version**: `nuxt-schema-org` 7.x requires Nuxt 4.6+, and the app is on 4.5.2, so it's pinned to `^6.4.3`. That version also shares `nuxt-site-config` 4.x with `@nuxtjs/sitemap`. Move to 7.x when Nuxt is upgraded.
- **Pen name (decision 3)**: the shared Stephen King `Person` node carries `alternateName: "Richard Bachman"`, and Bachman books add `creditText: "Published under the pen name Richard Bachman"`. A separate Bachman `Person` was dropped because it would read as a second author.
- **Series (decision 3, revised 2026-11-30)**: Keyzer asked for it after all, so `works/[slug].vue` now loads its series membership with one small catalog query (`useSeries().fetchSeriesForWork`, run alongside the page's other fetches). The Book gets `isPartOf` a `BookSeries` (`@id` `/#series-<id>`, since series have no page) and `position` when the work is in exactly one series.
- **Relations both ways (added 2026-11-30)**: schema.org has no inverse of `isBasedOn`, so a work page also emits short nodes for its adaptations (`Movie`/`TVSeries`/`TVEpisode`) and Works by Others (`Book`), each with name, URL, year, image and the back link (`isBasedOn` or `about`) to the work. A short work page does the same for its adaptations. Collections and omnibuses list their stories or books with `hasPart`. On a collection, an adaptation reached through one of its stories points at that story, not the whole book (`fetchAdaptationsForWork` now tags those with `viaShortStory`, from the same query). All of this data was already loaded for the page.
- **@id fragments carry the slug (fixed 2026-11-30)**: nuxt-schema-org dedupes a page's top-level nodes by the part of the `@id` after `#` alone, so with several nodes per page `#work` and `#adaptation` collided and were merged into one. The ids are now `#work-<slug>`, `#story-<slug>`, `#related-<slug>` and `#adaptation-<slug>`.
- **Works by Others**: every category is a printed book (comics are graphic novels/issues), so all use `Book`. Comics and tie-in novels point at their King works with `isBasedOn`, and reference books with `about`.
- **Short works**: `CreativeWork` with `isPartOf` pointing at the collection(s) it appears in (already loaded on the page).
- **Adaptation type**: decided by our `type` column, not TMDb's media type, because two films sit in TMDb's tv namespace.
- **Site identity**: name, URL and description live in `shared/utils/site.ts`, used by `nuxt.config.ts` site config, the builders and `/llms.txt`. No `identity` is configured, so no Organization node is invented for a personal project.
- **Firewall (decision 6)**: the Vercel MCP was refused access to the project's firewall config (404, which may also just mean no custom config exists). The default firewall has no AI bot blocking, so this is checked after release with task 7.3 instead.

## Open Questions

- None open.
