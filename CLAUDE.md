# Stephen King Library

## What this is

A personal library app for Stephen King's works. Users can:

- Add books to a collection / wishlist / read list, and mark books read
- View statistics on most-read books (derived from user read data)
- Track a TV/movie adaptations section: watched + watchlist
- Browse a dedicated Dark Tower section

## Stack

- **Package Manager** pnpm
- **Frontend**: Vue 3 + Nuxt (Nuxt 3/4), Nuxt UI for components, PWA support via `@vite-pwa/nuxt`
- **Backend/DB**: Supabase (Postgres, Auth, Row Level Security)
- **Book data**: [Open Library API](https://openlibrary.org/developers/api) - source of truth for book metadata and editions
- **Adaptation data**: TBD - IMDb has no public API; TMDb is the leading candidate (not yet confirmed)
- **Deploy**: Vercel, auto-deploy on push to `main` via GitHub integration - no manual deploy steps, no deploy scripts needed. Schema changes must be pushed to hosted Supabase _before_ merging to `main`, not after - see "Release process" below.

## Data model notes

- **Canonical King bibliography**: a curated list of "official" Stephen King works (sourced manually from the official Stephen King website), stored in our own DB - this is the source of truth for "what counts as a King book," not something derived automatically from Open Library
- **One `works` table, labelled by `kind`**: King works (`kind = 'king'`) and Works by Others / By Other Hands works (`kind = 'related'`, e.g. Dark Tower comics, companion books) share `works`, and users track both through the same `user_books` / `user_book_reads` / `user_book_editions` tables. Queries decide which kind they cover: King statistics, recommendations, and `/works` are King-only; `/works-by-others` is related-only; the profile timeline, bookshelf, Currently Reading and Read List show both. See `supabase-conventions`.
- **Book editions**: when a user adds a book to their collection, they pick a specific _edition_ - editions are fetched live from Open Library (not stored wholesale in our DB; cache/store only what a user has actually selected)
- **Adaptations**: separate domain from books - needs its own canonical list + external data source once chosen

## Project structure

- `app/` or `pages/` - Nuxt routes (confirm actual convention once repo is scaffolded)
- `app/layouts/` - Nuxt layouts; only `default` exists for now (header, footer, and a contained page area that pages opt into)
- `components/` - Nuxt UI-based components
- `server/` - Nuxt server routes / API handlers (if used instead of calling Supabase directly from client)
- `composables/` - shared reactive logic (e.g. `useBooks`, `useAdaptations`)
- `supabase/` - migrations, schema, seed data (if using Supabase CLI locally)

## Testing workflow

When a feature is finished, stop and report what's ready for manual testing - don't start the Nuxt dev server (or any other dev/preview server) as part of wrapping up. Testing is done by hand, run on demand, not launched automatically at the end of a task.

## Release process

Versioning follows `major.minor.hotfix` (e.g. `0.0.1`), tracked in `package.json`'s `version` field. "Hotfix" plays the role semver usually calls "patch" - small fixes, no new features; the bump rules are otherwise standard semver. To release, just say so directly: "release as hotfix" / "release as minor" / "release as major".

- **hotfix** - bump the third number: `0.1.3` → `0.1.4`
- **minor** - bump the second number, reset hotfix to 0: `0.1.4` → `0.2.0`
- **major** - bump the first number, reset minor and hotfix to 0: `0.2.0` → `1.0.0`

When a release is requested, the sequence is:

1. **If the branch includes Supabase migrations and/or seed data changes not yet applied to hosted, push those first.** Follow `supabase-conventions`'s local-development workflow - this still requires an explicit go-ahead before writing to hosted, a release request isn't a standing approval for that. Most releases won't touch seed data at all (it only changes when the bibliography or adaptations list actually changes), so this is conditional - check whether `supabase/seed/*.json` changed on the branch before assuming a hosted reseed is needed. The hosted schema/data needs to be live _before_ the code that depends on it ships, since Vercel deploys immediately on merge with no gap in between to catch up. A seed-only change (no code) doesn't need a release at all: reseed hosted, then clear the affected cached pages by tag - see `nuxt-conventions` "Cached public pages".
2. **Bump the version** in `package.json` to match the requested release type, and commit that bump on its own (not bundled into a feature commit).
3. **Merge the branch into `main`** - this is what triggers Vercel's auto-deploy; no manual deploy step exists or is needed.
4. **Tag the merge commit** `vX.Y.Z` and push the tag.

### Content changes (seed data only, zero code)

A change that only touches `supabase/seed/*.json` (adding a book, adaptation, short story or link row, fixing a title or date) skips branches, PRs and version bumps:

1. **Update the seed files** - every new or changed row, plus any join-table rows (`adaptation_works`, `related_work_king_works`, ...) for the relationships it should show.
2. **Commit straight to `develop`.**
3. **Seed hosted Supabase** with the matching `seed:*:hosted` script (`seed:bibliography:hosted` covers adaptations and short stories, `seed:king-works:hosted` / `seed:related-works:hosted` cover `works`). This needs the hosted service role key, so it runs on Keyzer's machine, not from a cloud session.
4. **Clear the Vercel cache for each affected route** by tag via the Vercel MCP's `invalidate_by_tags` (project `king-library`, target `production`) - the section tag of the list page (e.g. `section:/adaptations`) plus the `route:` tag of every detail page whose content or relationships changed (e.g. the source work's page), plus `route:/llms.txt` whenever an item is added, removed or renamed. See `nuxt-conventions` "Cached public pages" for the tag scheme.

If the change needs any code (a new column, a page that should show a relationship it doesn't render yet), it's a normal feature branch + release instead.

If a future `git-workflow` skill is added, branch-naming and PR conventions belong there - but the version-bump → push-schema → merge sequence stays here, since it's the core release contract for this project, not a git-mechanics detail.

## Core conventions (always apply)

- TypeScript everywhere - no plain `.js` files
- Use Nuxt UI components before building custom ones
- All Supabase queries go through composables - no direct `supabase.from(...)` calls inside `.vue` files
- Row Level Security is mandatory on every table containing user data - never disable RLS to "make it work"
- Commits are authored by Keyzer, never by Claude, and carry no `Co-Authored-By` or other AI attribution trailers
- No em dash (`—`) anywhere in this project - code, comments, docs, seed data, UI copy. Use a plain hyphen (`-`) instead.

## Where to look for more detail

- Supabase schema & query conventions → skill: `supabase-conventions`
- Nuxt/Vue component & styling conventions → skill: `nuxt-conventions`
- Open Library API usage (search, editions, rate limits, caching) → skill: `openlibrary-integration`
- Git/PR workflow before merging to `main` → skill: `git-workflow`
- Code review checklist → skill: `code-review`

## Non-goals (for now)

- No native mobile app - instead, ship the web app as a PWA (installable only - manifest + install prompt via `@vite-pwa/nuxt`; no offline data access, no service-worker caching of Supabase data)
- No self-hosted deploy pipeline - Vercel handles this entirely
