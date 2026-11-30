## 1. Setup

- [x] 1.1 Check `nuxt-schema-org` on the Nuxt MCP (`get-module`) for Nuxt 4 compatibility and current version. If it's compatible, `pnpm add nuxt-schema-org` and register it in `nuxt.config.ts` with `site.name: 'King Library'`. If not, fall back to a `useStructuredData()` composable (design decision 1). Verify: `pnpm typecheck` passes.
- [x] 1.2 Add the site-wide `WebSite` node and the shared Stephen King `Person` node (in `app/app.vue` or a plugin). Verify: `curl -s localhost:3000/ | grep ld+json` (with a dev server Keyzer starts) or `pnpm build && node .output/server/index.mjs` shows one `@graph` with `WebSite`.

## 2. Structured data builders

- [x] 2.1 Add `app/utils/structuredData.ts` with `workSchema`, `relatedWorkSchema`, `shortStorySchema`, `adaptationSchema` and `breadcrumbs` as pure functions over existing row types (design decisions 2 and 3). No em dashes, no Supabase calls. Verify: `pnpm typecheck` passes.
- [x] 2.2 Check whether `works/[slug].vue` already loads series membership. If it does, pass it to `workSchema` for `isPartOf`. If it doesn't, note it as a follow-up in design.md and skip it. (It didn't. Added on request later, see 3.6.)

## 3. Wire into detail pages

- [x] 3.1 `works/[slug].vue`: add `Book` + breadcrumbs next to `setPageSeo()`, reusing the same description and image values.
- [x] 3.2 `works-by-others/[slug].vue`: add `Book`/`CreativeWork` with its creator and linked King work `@id`s, plus breadcrumbs.
- [x] 3.3 `short-works/[slug].vue`: add `CreativeWork` + breadcrumbs.
- [x] 3.4 `adaptations/[slug].vue`: add `Movie`/`TVSeries`/`TVEpisode` with `isBasedOn` source work and story `@id`s, plus breadcrumbs.
- [x] 3.5 (Checked on a local production build against hosted data: Thinner (Bachman book + Movie), The Mist, Gunslinger Born, Castle Rock and The Stand 2020 all render the expected nodes and `isBasedOn` links. validator.schema.org still to run by hand.) Verify for each page type (one example each, including a Bachman work, a universe-only adaptation and a TV episode): the server-rendered HTML contains the expected entities, no per-viewer or community data, and passes the Schema.org validator (validator.schema.org) with no errors.
- [x] 3.6 (Added 2026-11-30 at Keyzer's request.) Load series membership on `works/[slug].vue` (`useSeries().fetchSeriesForWork`) and add `isPartOf` `BookSeries` + `position` and `hasPart` (collection stories, omnibus books) to `workSchema`. Verify: The Drawing of the Three shows Dark Tower position 2, Night Shift lists its stories.
- [x] 3.7 (Added 2026-11-30.) Add the reverse links: adaptation and Works by Others nodes on work pages, adaptation nodes on short work pages, story-sourced adaptations on collections pointing at the story. Make `@id` fragments unique per item so nuxt-schema-org doesn't merge them. Verify: Carrie lists all four adaptations and Monsters in the Archives as separate nodes, Night Shift's films point at their stories.

## 4. llms.txt

- [x] 4.0 Write the intro blockquote and "What you can do" section from the draft in design.md decision 4. Check each feature line against the current app (pages, specs) and drop or reword anything that doesn't exist yet. Verify: every listed feature maps to a real page or control, and the copy has no em dash.
- [x] 4.1 Add `server/routes/llms.txt.ts` building the Markdown described in the `ai-discoverability` spec from `works` (king, and related active), `king_short_stories` and active `adaptations`, with absolute URLs from `site.url` and `content-type: text/plain; charset=utf-8`. Verify: the response starts with `# King Library`, lists no inactive items, and contains no em dash.
- [x] 4.2 Add the `'/llms.txt': { isr: { expiration: false, allowQuery: [] } }` route rule and give `/llms.txt` the `all-pages` and `route:/llms.txt` cache tags. Verify: the response carries `Vercel-Cache-Tag: all-pages,route:/llms.txt`.

## 5. Crawler access

- [x] 5.1 Update the `public/robots.txt` comments: AI crawlers are allowed on purpose, and `/llms.txt` exists. No rule changes. Verify: the `Disallow` lines are unchanged.
- [ ] 5.2 (Blocked: the Vercel MCP can't read the firewall config, so it's covered by 7.3 after release.) Read the Vercel project's firewall config (`get_firewall_config`) and report whether the managed AI Bots rule (or any custom rule) blocks AI crawlers. Don't change it without Keyzer's go-ahead.

## 6. Documentation

- [x] 6.1 Update the `nuxt-conventions` skill: add a "Structured data" section (builders live in `app/utils/structuredData.ts`, catalog data only, same description and image as `setPageSeo`, one builder per type), and mention it in the skill's description. Add a note that the `/llms.txt` "What you can do" copy must be updated whenever a user feature is added, removed or renamed. In "Cached public pages", add that `/llms.txt` is cached with tag `route:/llms.txt` and must be cleared after any catalog reseed. Verify: no em dash.
- [x] 6.2 Add `route:/llms.txt` to CLAUDE.md's content-change step 4 so reseeds clear it.
- [x] 6.3 Run `pnpm exec eslint` on changed files and `pnpm typecheck`. Verify: no new errors.

## 7. Post-release verification (production)

- [ ] 7.1 `curl -s https://king-library.com/llms.txt | head` returns the Markdown, and a second `curl -sI` shows `x-vercel-cache: HIT`.
- [ ] 7.2 Run Google's Rich Results Test on one work and one adaptation page. Verify that `Book`/`Movie` and breadcrumbs are detected.
- [ ] 7.3 `curl -sA "GPTBot" https://king-library.com/works/the-stand` returns 200 with the page HTML, not a challenge.
