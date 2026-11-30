# ai-discoverability Specification

## Purpose

Makes King Library easy for AI tools and answer engines to find, read and describe: a `/llms.txt` map of the site that explains what the app does and links every catalog page, cached until the next deploy, and crawler rules that let AI crawlers read every public page.

## Requirements

### Requirement: The site publishes an llms.txt map
The system SHALL serve `/llms.txt` as `text/plain` Markdown following the llms.txt convention: an H1 with the site name, a one-paragraph blockquote summarizing what King Library is, a "What you can do" section, then H2 sections with Markdown links (absolute URLs) to:
- the main browse pages (King works, short works, adaptations, Works by Others, the Dark Tower page)
- the core Dark Tower novels in reading order (series position, not publish year)
- every King work, with its first publication year, marked "as Richard Bachman" when it was published under that name
- every short work
- every active adaptation, with its release year, and for a universe-only entry (set in King's world but not adapted from one of his works) a note saying so
- every active Works by Others work

#### Scenario: Fetching llms.txt
- **WHEN** a client requests `/llms.txt`
- **THEN** the response is `text/plain` Markdown starting with `# King Library`, followed by a summary blockquote and sections of links

#### Scenario: An AI tool is asked for the Dark Tower reading order
- **WHEN** an AI tool reads `/llms.txt`
- **THEN** the "Dark Tower reading order" section lists the core novels by series position, with The Wind Through the Keyhole 5th

#### Scenario: An AI tool is asked which books King wrote as Richard Bachman
- **WHEN** an AI tool reads the King works section of `/llms.txt`
- **THEN** every work published under the Bachman name carries "as Richard Bachman" after its year

#### Scenario: The summary says what the app is for
- **WHEN** an AI tool reads the summary blockquote
- **THEN** it learns that King Library is a free app for Stephen King readers to track what they've read, build a bookshelf, and compare with other readers, not only a bibliography

### Requirement: llms.txt explains what a signed-in reader can do
The system SHALL include a "What you can do" section in `/llms.txt`, written as hand-curated copy (not generated from the database), that describes each user feature in plain language. It SHALL cover at least:
- tracking reading status and progress per book, including rereads and read dates
- building a bookshelf of owned editions
- keeping a wishlist
- a read list and a reading timeline
- tracking watched adaptations and a watch list
- tracking short story reads
- reading statistics and leaderboards
- comparing your reading with other readers
- following other readers
- public profile pages to share
- following the Dark Tower journey

It SHALL say that these features need a free account, and that the catalog can be browsed without one.

#### Scenario: An AI tool is asked what King Library does
- **WHEN** an AI tool answers a question about King Library using `/llms.txt`
- **THEN** the "What you can do" section gives it enough to say that readers can track reading progress, build a bookshelf, and compare with other readers

#### Scenario: Feature copy matches the app
- **WHEN** a feature listed in "What you can do" is removed or renamed in the app
- **THEN** the copy is updated in the same change (the `nuxt-conventions` skill says so)

#### Scenario: Inactive items are not listed
- **WHEN** an adaptation or Works by Others work is inactive (its detail page returns 404)
- **THEN** it does not appear in `/llms.txt`

#### Scenario: Only canonical URLs
- **WHEN** `/llms.txt` lists an item
- **THEN** the link is the item's absolute detail page URL on the canonical site domain

### Requirement: llms.txt is cached until the next deploy and can be cleared on demand
The system SHALL serve `/llms.txt` from the shared cache until the next deployment, with one cache entry regardless of query string, and SHALL tag it so it can be cleared after a hosted reseed without a redeploy.

#### Scenario: Repeated fetches
- **WHEN** `/llms.txt` is requested twice after a deploy
- **THEN** the second response is served from the cache without querying the database

#### Scenario: Clearing after a reseed
- **WHEN** the cache tag that covers `/llms.txt` is cleared
- **THEN** the next request regenerates it from the current catalog data

### Requirement: AI crawlers are allowed on public pages
The system SHALL allow AI crawlers (for example GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, CCBot) to crawl every public page and `/llms.txt`, under exactly the same rules as every other crawler. Signed-in-only pages and `/api/` SHALL stay disallowed for every crawler.

#### Scenario: AI crawler reads robots.txt
- **WHEN** an AI crawler reads `/robots.txt`
- **THEN** no rule disallows it from public pages or `/llms.txt`, and the existing disallow rules for signed-in-only pages and `/api/` apply to it

#### Scenario: AI crawler requests a public page
- **WHEN** a request with an AI crawler's user agent fetches a public page
- **THEN** it receives the same server-rendered HTML as any other visitor, not a challenge or block
