---
name: nuxt-conventions
description: Component, props, and structure conventions for the Stephen King Library app's Nuxt 3/4 + Vue 3 frontend. Use this whenever creating, naming, or organizing any .vue component, page, or layout, whenever deciding between a Nuxt UI component and a custom one, and whenever writing a component's props. Also use whenever adding or changing an icon (any `i-lucide-*` / `i-simple-icons-*` name, `<UIcon>`, or an `icon` prop) - icons must be bundled, see "Icons". Also use whenever adding or changing structured data (JSON-LD, `useSchemaOrg`), `/llms.txt` or a user feature that llms.txt describes - see "Structured data and llms.txt". Also use whenever adding or changing a page or data fetch on a cached public page (`/`, `/works`, `/adaptations`, `/short-works`, `/works-by-others`, their detail pages, `/dark-tower`) - see "Cached public pages". Consult before writing a single new .vue file.
---

# Nuxt Conventions - Stephen King Library

This skill is the source of truth for how frontend components are built and organized in this app. It's a living document - expect it to grow as more conventions get locked in. If a situation isn't covered here, stop and ask rather than improvising a pattern that might conflict with something decided later.

## Core rule: Nuxt UI first

Reach for a [Nuxt UI](https://ui.nuxt.com) component before building anything custom. Before writing a `<div>`-and-CSS version of something - a button, modal, dropdown, form input, table, card, badge, tabs, avatar, skeleton loader, toast, etc. - check whether Nuxt UI already has it and use that.

- Compose Nuxt UI components together rather than reaching past them to raw HTML elements for things they already cover.
- A custom component is justified when it's genuinely domain-specific (a `BookCover`, a `DarkTowerBadge`, a `ReadingProgressRing`) - not a reimplementation of something generic Nuxt UI already provides.
- Custom components should still be built **out of** Nuxt UI primitives internally where it makes sense (e.g. a custom `BookCard` composing `UCard`, `UBadge`, `UButton`) rather than hand-rolling markup that duplicates what those primitives already do (focus states, ARIA attributes, dark-mode tokens, etc.).

## Component families: folder + short filename pattern

When a set of components shares a name prefix - e.g. `DataList` and `DataListItem`, or `BookCard` and `BookCardSkeleton` - don't put them at the top level of `components/` as `DataList.vue` / `DataListItem.vue`. Instead, use a folder named after the shared prefix (lowercase, kebab-case if multi-word) and give each file just its distinguishing suffix:

```
components/
  data/
    List.vue        →  <DataList>
    ListItem.vue     →  <DataListItem>
```

This relies on Nuxt's directory-based auto-import naming: the component name is the path segments (PascalCased) joined together, so `components/data/List.vue` auto-imports as `<DataList>` with no manual import needed. Always let this convention name the component - never add a redundant prefix inside the filename itself (`data/DataList.vue` would register as `<DataDataList>`).

More examples following this pattern as they come up:

```
components/
  book/
    Card.vue         →  <BookCard>
    CardSkeleton.vue →  <BookCardSkeleton>
  adaptation/
    Poster.vue       →  <AdaptationPoster>
    PosterGrid.vue   →  <AdaptationPosterGrid>
```

A one-off component with no siblings sharing its prefix doesn't need this treatment - `components/BookshelfEmptyState.vue` is fine at the top level if nothing else starts with `BookshelfEmptyState`.

## Props: always defined via an interface

Never define props as an inline anonymous type in `defineProps<{...}>()`. Always declare a named `Props` interface first, then pass it as the generic:

```vue
<script setup lang="ts">
interface Props {
  workId: string;
  title: string;
  coverUrl?: string;
}

const props = defineProps<Props>();
</script>
```

- If any props need defaults, use `withDefaults` against the same interface rather than giving up on the interface pattern:

  ```vue
  <script setup lang="ts">
  interface Props {
    size?: "sm" | "md" | "lg";
  }

  const props = withDefaults(defineProps<Props>(), {
    size: "md",
  });
  </script>
  ```

- Name the interface `Props` (not `ComponentNameProps`) - it's scoped to the single-file component, so the extra qualification is noise. Exception: if a props shape is genuinely shared and exported from a composable or types file for reuse across components, give it a real descriptive name there instead.
- This mirrors the "typed, not bare" preference already used for status values in the Supabase conventions (`supabase-conventions`) - literal unions and named types over bare strings/objects, consistently across the stack.

## Number motif highlighting: wrap dynamic text with `<NumberMotif>`

The app highlights every standalone `19`/`1999` in rendered text as a running Dark Tower numerology easter egg (see `NumberMotif.vue` and `app/utils/numberMotifs.ts`). This is implemented as explicit per-component wrapping, not a global scan - deliberately, since a runtime DOM/VNode scanner would risk breaking Vue's reactivity for any highlighted value that later updates (see the `add-easter-eggs` change's `design.md` for the full reasoning). That means coverage only exists where someone has actually added it.

**When creating a new page, layout, or component that renders dynamic text** (anything sourced from data or user input - titles, dates, counts, stats, taglines, usernames, free-text fields, etc.), wrap it in `<NumberMotif :text="..." />` instead of a bare `{{ }}` interpolation:

```vue
<!-- Instead of: -->
<p>{{ work.title }}</p>

<!-- Do: -->
<p><NumberMotif :text="work.title" /></p>
```

Skip it only for text that can never vary with data - static labels, section headings, nav/button text, Nuxt UI `label`/`title` props rendered inside another component's own template (out of reach anyway), and the live value of a `v-model`-bound input a visitor is actively typing into.

## A page file can't share a name with a sibling directory - even to share layout chrome

Don't create `pages/foo/[param].vue` alongside a `pages/foo/[param]/` directory. Nuxt's "nested routes" convention makes the file an implicit **parent** for the *entire* same-named directory - not just the routes you meant it to parent - and a child only renders if the parent contains a `<NuxtPage />`. Two distinct bugs came from this exact shape while building the profile tabs:

1. **A plain leaf page accidentally became a parent.** `read-list.vue`/`watch-list.vue` were added under `profile/[username]/` while `profile/[username].vue` was still a full profile page with no `<NuxtPage />` - every nested route silently rendered the profile page instead of its own content, no error or warning.
2. **A deliberate parent (added to fix #1) over-matched.** Once `profile.vue` was made a real parent - rendering a shared header + tab bar + `<NuxtPage />` for `/profile`, `/profile/read-list`, `/profile/watch-list` - it *also* parented `profile/[username].vue`, since that file (and its own `[username]/` subdirectory) lives inside the same `profile/` directory `profile.vue` owns. Visiting someone else's profile rendered **both** parents' headers stacked: your own (from `profile.vue`) on top of theirs (from `profile/[username].vue`). Nuxt's directory-based nesting has no way to parent only *some* of a directory's routes.

**The fix used here: don't reach for Nuxt's file-based nested routing to share chrome across sibling routes at all.** Instead, each route is an independent leaf page, and shared chrome is a plain, non-async, prop-driven component (`ProfileRouteChrome.vue`) that every leaf page renders directly - not a route-level parent. A page-level composable (`provideViewedProfile()` in `useProfile.ts`) takes whatever `Profile` the page has already resolved and `provide()`s the derived context; the tab-content component nested inside the chrome's slot (`ReaderChecklistTab.vue`, `ReadListTab.vue`, `WatchListTab.vue`) reads it via `inject()` (`useViewedProfile()`). This gets the same DRY sharing nested routing was going for, without Nuxt's all-or-nothing directory-parenting rule ever entering the picture. Reach for actual nested routing (`[param].vue` + `<NuxtPage />`) only when every route under that directory is genuinely meant to be a child of it - never when a dynamic segment inside that same directory (like `[username]/`) needs to stay independent.

### `provide()` after your own composable's internal `await` doesn't reliably work

A third bug from the same feature, once the `<NuxtPage />` issues above were fixed: `provide()` calls made *inside* an async composable, after that composable's own `await`, silently failed for every `inject()` downstream - `/profile/[username]` 500'd with the injected composable's "must be called inside..." error, even though the calling page did `await theComposable(...)` before rendering anything.

Why: `<script setup>`'s compiler specially wraps top-level `await` expressions (`withAsyncContext`) so Vue's current-component-instance context is restored once that specific await resolves - which is what makes calling more composables, `computed()`, etc. after an `await` in a page's own script safe. But that compiler transform only wraps awaits written directly in the page's own script. A separate async composable function that the page merely calls with `await` gets no such treatment for *its own internal* awaits - when its internal `await useAsyncData(...)` resolves and the rest of its body (including a `provide()` call) resumes, that resumption is a plain JS microtask continuation with no guaranteed current instance, so the provided value doesn't reliably attach to the calling page.

The fix: keep the actual `await` (`useAsyncData`, `fetchProfileByUsername`, etc.) directly in the page's own top-level script, and make the composable that calls `provide()` purely synchronous, called with the already-resolved data right after - `provideViewedProfile(profile)` in `useProfile.ts`, called from each `profile/*` page after that page's own `await useAsyncData(...)` has resolved, never doing the fetch itself. If a composable needs to both fetch something async *and* provide a value derived from it, split it into two: an async part the page awaits, and a synchronous part the page then calls.

## `BookReadingActions` / `AdaptationWatchActions` need their page to pre-fetch status

`BookReadingActions.vue` and `AdaptationWatchActions.vue` (and anything built on `WorkTile`/`AdaptationTile`, which render them) don't fetch a user's reading/watch status themselves - they read it out of the shared `userBooksByWorkId` / `wishlistItemsByWorkId` / `userAdaptationsByAdaptationId` state exposed by `useBooks()` / `useWishlist()` / `useAdaptations()`. That state is only populated when something calls `fetchUserBooks()` / `fetchOwnWishlist()` / `fetchUserAdaptations()`. **Any page that renders these components must call that fetch itself**, or every tile silently renders as if the user has no relationship to the work/adaptation at all (no "On Readlist"/"On Watchlist" tooltip, wrong primary action, etc.) - this isn't a loading-state flicker, it's a permanently wrong result, since nothing on the page ever triggers the fetch.

```ts
const { fetchUserBooks } = useBooks();
await useAsyncData("user-books", fetchUserBooks);

// BookReadingActions' wishlist control - always alongside user-books.
const { fetchOwnWishlist } = useWishlist();
await useAsyncData("user-wishlist", fetchOwnWishlist);

const { fetchUserAdaptations } = useAdaptations();
await useAsyncData("user-adaptations", fetchUserAdaptations);
```

**On a cached public page these fetches are `{ server: false }` and not awaited** (see "Cached public pages" below) - the components show a loading placeholder until their store is loaded, so there's no flash of a wrong state to avoid. The awaited form above is for the non-cached pages (e.g. the public profile tabs).

Always use these exact key strings (`"user-books"` / `"user-wishlist"` / `"user-adaptations"`) - every page already does, so this is what lets Nuxt's `useAsyncData` cache share one fetch across pages/components rather than each page keying its own copy.

**Don't try to move this fetch into `BookReadingActions`/`AdaptationWatchActions` themselves** to make it automatic - it looks like it should work (same cache key), but it doesn't by default. `useAsyncData`'s default `dedupe: 'cancel'` only cancels-and-restarts an in-flight call for the same key rather than reusing it, and on the server there's no "already pending" guard at all - so calling it from a component rendered N times in a list (e.g. every tile in a grid) fires N redundant fetches instead of one. Getting single-flight behavior out of a shared component would require explicitly passing `{ dedupe: 'defer' }`, and even then a client-side navigation to a page whose data isn't already cached would flash the neutral/default state on first paint, which the current page-level `await` avoids entirely. If a future page renders these action components, add the fetches above to that page - don't assume it happens automatically.

## Modal action buttons: footer placement, order, color, variant

Every modal that offers a confirm action and a cancel/dismiss action follows one layout and styling rule, so buttons don't end up placed or styled differently depending on who built the modal:

- **Placement**: confirm and cancel are buttons in the modal's `#footer` slot - never in the body.
- **Order**: footer buttons are right-justified (`UModal`'s footer already does this by default); cancel sits immediately to the left of confirm.
- **Confirm**: `color="primary"`, default (solid) variant. Set `color="primary"` explicitly rather than relying on it being the default, so the convention is visible at the call site.
- **Cancel**: `color="neutral" variant="soft"`.
- **Exception**: in a warning/destructive modal (deleting, permanently removing, unmarking data that can't be recovered), confirm may use `color="error"` instead of `color="primary"`, still with the default solid variant. Never use `color="error"` on confirm outside a destructive action.

```vue
<template #footer="{ close }">
  <UButton label="Cancel" color="neutral" variant="soft" @click="close" />
  <UButton label="Confirm" color="primary" @click="confirm" />
</template>
```

A modal with only a single dismiss button (nothing to confirm) still uses the cancel style (`color="neutral" variant="soft"`) for that button, rather than inventing a third style. A modal that submits through an inline form button in the body (no footer confirm/cancel pair) is a different pattern and isn't bound by this rule.

## Icons: every icon must end up in the client bundle

Icons are bundled at build time (`icon.clientBundle` in `nuxt.config.ts`) instead of fetched on demand from `/api/_nuxt_icon/[collection]`. An icon missing from the bundle still renders, but only by falling back to that API: on the client that's a Vercel function call per collection, and during SSR the server tries to fetch it on every render, logging `[Icon] failed to load icon` and adding time to every request that uses it. That fallback was a real source of Vercel CPU usage, so treat "the icon shows up" as not enough - it also has to be bundled.

The build scans every `.vue` and `.ts` file in `app/` for icon names and bundles what it finds, so most icons are registered automatically. The rules that keep that working:

- **Write icon names as complete string literals** - `'i-lucide-book-open'` in a template prop, a `.ts` config object, a `computed`, anywhere. The scanner matches the literal text.
- **Never build an icon name at runtime** - no `` `i-lucide-${name}` ``, no `'i-lucide-' + kind`, no name assembled from database values. The scanner can't see these. Map to full literals instead: `const icon = { book: 'i-lucide-book', film: 'i-lucide-clapperboard' }[kind]`.
- **Icons Nuxt UI uses internally** (chevrons, close buttons, the loading spinner, etc.) live in `node_modules` and aren't scanned - they're listed by hand in `icon.clientBundle.icons` in `nuxt.config.ts`. When you start using a Nuxt UI component the app hasn't used before, or override `ui.icons` in `app.config.ts`, add any of its default icons that aren't already in that list.
- **Only `lucide` and `simple-icons` are installed** (`@iconify-json/lucide`, `@iconify-json/simple-icons`). Using an icon from any other collection means adding its `@iconify-json/<collection>` package first, otherwise it can't be bundled at all.

To verify after adding icons: `pnpm build` logs `Nuxt Icon client bundle consist of N icons` - the count should go up - and the generated bundle at `node_modules/.cache/nuxt/.nuxt/nuxt-icon-client-bundle.mjs` should contain the new icon's name. In the browser, no request to `/api/_nuxt_icon/...` should appear in the network tab.

## Cached public pages: nothing per-viewer or time-dependent in the server render

`/`, the `/works`, `/adaptations`, `/short-works` and `/works-by-others` browse and detail pages, and `/dark-tower` are served from Vercel's CDN and **kept until the next deploy** (ISR, `isr: { expiration: false }`). The list lives in `shared/utils/cachedRoutes.ts` - the route rules, the cookie-stripping server middleware and `useViewer()` all read it, so add or remove a cached page there and nowhere else. See the `cache-public-pages` change and the page-caching spec for the full reasoning.

Because one rendered copy is served to every visitor for days, a cached page's server render may only contain **catalog content that changes through a reseed + deploy** (titles, descriptions, covers, relationships, TMDb details, SEO metadata). Everything else loads in the browser:

- **Per-viewer data** (`user-books`, `user-wishlist`, `user-editions`, `user-adaptations`, `user-short-story-reads`, recommendations, progress): `useAsyncData(key, fetcher, { server: false })`, not awaited.
- **Community figures** (counts, leaderboards, spotlights, journey stats) and **anything date-dependent** (Book of the week, birthdays): also `{ server: false }`, for every visitor - otherwise they'd freeze until the next deploy.
- **Rendering per viewer**: use `useViewer()`, never `useSupabaseUser()`, in anything a template renders (`v-if="user"`, signed-in-only filters, buttons). The Supabase client knows the user *before* hydration, so a template branching on `useSupabaseUser()` won't match the cached HTML. `useSupabaseUser()` is still fine inside fetchers and click handlers.
- **While loading, show a placeholder (`USkeleton`), never an empty or zero state.** Status controls check the store's loaded flag (`userBooksLoaded`, `wishlistLoaded`, `userEditionsLoaded`, `userAdaptationsLoaded`, `shortStoryReadsLoaded` - see `useViewerStoreLoaded()`); community sections check their own `data`. A section that only shows when there's something to show (e.g. a recommendation) just stays hidden until loaded.

**Clearing a cached page without a deploy.** `server/middleware/tagCachedRoutes.ts` tags every cached page (and its `_payload.json`) with `Vercel-Cache-Tag`, using `cacheTagsFor()` in `shared/utils/cachedRoutes.ts`: `all-pages`, `route:<path>` and, under a section, `section:<section>` (e.g. `route:/adaptations/carrie-1976`, `section:/adaptations`). After a hosted reseed, clear the tags of the pages whose catalog content changed through the Vercel MCP's `invalidate_by_tags` (project `king-library`, target `production`) - e.g. a new adaptation is `section:/adaptations` plus the `route:` of each source work's page and `route:/` if the homepage lists it. `/llms.txt` is cached the same way and tagged `all-pages` + `route:/llms.txt`: it lists every work, short work, adaptation and Works by Others item, so add `route:/llms.txt` to any reseed that adds, removes or renames one. `all-pages` clears everything. Clearing is an outward-facing write, so confirm with the person first.

The server middleware strips the session cookie on these routes, so a mistake here can't cache one user's data for everyone - the worst case is a section that's stuck empty (or frozen) until the next deploy. `pnpm dev` renders these routes the same anonymous way, so check view source there: it should contain no personal data, counts or leaderboards.

## Structured data and llms.txt (AI search optimization)

Public detail pages expose JSON-LD through `nuxt-schema-org` (pinned to 6.x until Nuxt is on 4.6+; 7.x needs it). The site-wide `WebSite` node comes from `site` in `nuxt.config.ts`, whose name, URL and description live in `shared/utils/site.ts`. See the `seo-metadata` and `ai-discoverability` specs.

- **One builder per entity type, in `app/utils/structuredData.ts`** (`workSchema`, `relatedWorkSchema`, `shortStorySchema`, `adaptationSchema`, `breadcrumbSchema`, `stephenKingNode`). Pages call `useSchemaOrg([...])` with them right after `setPageSeo()`, passing the same description and image, so structured data never says something different from the meta tags. Don't hand-write JSON-LD in a page.
- **Catalog data only**, from rows the page already loaded on the server. Never reading status, counts, ratings or any community figure - cached pages are identical for every visitor, and those load in the browser anyway. No new queries just for structured data.
- **Stable `@id`s link the graph across pages**: `<page url>#work-<slug>` for King works, `#story-<slug>` for short works, `#related-<slug>` for Works by Others, `#adaptation-<slug>` for adaptations, `/#series-<id>` for series, `/#stephen-king` for the author. Always build them with the `*NodeId()` helpers. The slug sits in the fragment on purpose: nuxt-schema-org dedupes a page's top-level nodes by the part after `#` alone, so two nodes both ending in `#work` would be merged into one.
- **Relations go both ways**: an item's page also lists what points at it (a work's adaptations and Works by Others, a story's adaptations) as short nodes with type, name, URL and the back link, and a collection or omnibus lists its parts with `hasPart`. Use the builders in `structuredData.ts` (`workAdaptationNodes`, `workRelatedWorkNodes`, `shortStoryAdaptationNodes`), and only from data the page already renders.
- **Adaptation type comes from our `type` column**, not TMDb's media type: `series`/`miniseries` map to `TVSeries`, a TMDb episode reference maps to `TVEpisode`, everything else maps to `Movie`.
- Leave optional properties out when data is missing (the builders' `compact()` does this).

`/llms.txt` (`server/routes/llms.txt.ts`) is the site map for AI tools. Its intro and **"What you can do" list are hand-written product copy: update them in the same change whenever a user feature is added, removed or renamed**, and never list a feature that doesn't exist yet. The catalog lists below the copy are generated, and the file is cached until the next deploy (see "Cached public pages" for clearing it after a reseed).

`public/robots.txt` deliberately allows AI crawlers through its single `User-agent: *` group. Don't add per-bot groups that block them.

## Open / not yet decided

These haven't been settled yet - don't assume a pattern for them, ask if one is needed:

- State management approach beyond composables (e.g. whether any global store is ever warranted, or composables + Supabase are enough)
- Styling conventions beyond "use Nuxt UI" (custom Tailwind config, design tokens, dark mode specifics) - see the `frontend-design` skill for general design guidance in the meantime
- Testing conventions for components
- Accessibility checklist beyond what Nuxt UI provides out of the box
