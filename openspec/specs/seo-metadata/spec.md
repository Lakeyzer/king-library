# seo-metadata Specification

## Purpose

Defines the page title, meta description, and social share image (Open Graph / Twitter card) that every route in the app must expose, plus the schema.org structured data (JSON-LD) on every page and detail page, so search engines and AI tools can index each page meaningfully, relate works, stories and adaptations to each other, and sharing a link produces a useful preview.

## Requirements

### Requirement: Every page has a page-specific title
The system SHALL give every route a non-empty `<title>` that identifies that specific page (not a generic or placeholder value).

#### Scenario: Visiting any route
- **WHEN** a visitor loads any route in the app
- **THEN** the rendered `<title>` describes that specific page rather than a generic or placeholder value

### Requirement: Titles follow a site-wide template, except the homepage
The system SHALL render every page's title as `{page title} • King Library`, except the homepage, whose title SHALL be exactly `King Library` with no suffix.

#### Scenario: A non-home page's title includes the site name
- **WHEN** a visitor loads any route other than the homepage
- **THEN** the rendered `<title>` ends with ` • King Library`

#### Scenario: The homepage's title is the bare site name
- **WHEN** a visitor loads the homepage
- **THEN** the rendered `<title>` is exactly `King Library`, with no ` • King Library` suffix

### Requirement: Every page has a meta description
The system SHALL give every route a non-empty meta description summarizing that page's content, exposed both as the standard `description` meta tag and as the Open Graph/Twitter description used by link-preview consumers.

#### Scenario: Visiting any route
- **WHEN** a visitor loads any route in the app
- **THEN** the page exposes a non-empty meta description specific to that page's content

### Requirement: Work and short story descriptions fall back when curated content is missing
For a work detail page, the system SHALL use the work's curated description as the meta description when one exists, and SHALL use a generated fallback description (including at least the work's title and type) when it does not. For a short story detail page, which has no curated description of its own, the system SHALL always use a generated fallback description (including at least the story's title and type, and its original publish year when known).

#### Scenario: Work has a curated description
- **WHEN** a visitor loads a work detail page for a work with a non-empty curated description
- **THEN** the page's meta description is that curated description (subject to the length limit below)

#### Scenario: Work has no curated description
- **WHEN** a visitor loads a work detail page for a work with no curated description
- **THEN** the page's meta description is a generated fallback that includes the work's title

#### Scenario: Short story detail page
- **WHEN** a visitor loads a short story detail page
- **THEN** the page's meta description is a generated fallback that includes the story's title

### Requirement: Adaptation descriptions fall back when no synopsis is available
For an adaptation detail page, the system SHALL use the adaptation's external synopsis as the meta description when one is available, and SHALL use a generated fallback description (including at least the adaptation's title, release year, and type) when it is not.

#### Scenario: Adaptation has an external synopsis
- **WHEN** a visitor loads an adaptation detail page for an adaptation with an available external synopsis
- **THEN** the page's meta description is that synopsis (subject to the length limit below)

#### Scenario: Adaptation has no external synopsis
- **WHEN** a visitor loads an adaptation detail page for an adaptation with no linked external synopsis
- **THEN** the page's meta description is a generated fallback that includes the adaptation's title

### Requirement: Meta descriptions are capped to a safe length
The system SHALL truncate any meta description sourced from free-form content (a work's curated description, an adaptation's external synopsis) to at most 160 characters before exposing it as the page's meta description, without cutting the text off mid-word.

#### Scenario: Source content exceeds the length limit
- **WHEN** a work's curated description or an adaptation's external synopsis is longer than 160 characters
- **THEN** the page's meta description is truncated to 160 characters or fewer, ending at a word boundary

### Requirement: Work and adaptation detail pages expose a social share image
The system SHALL expose the work's cover image as the Open Graph/Twitter share image on a work detail page, and the adaptation's poster image as the Open Graph/Twitter share image on an adaptation detail page, whenever that artwork is available. When no cover or poster is available for the item, the page SHALL omit the share image rather than expose a broken or placeholder one.

#### Scenario: Work has a cover image
- **WHEN** a visitor shares a link to a work detail page for a work with a known cover image
- **THEN** the share preview includes that work's cover image alongside its title and description

#### Scenario: Adaptation has a poster image
- **WHEN** a visitor shares a link to an adaptation detail page for an adaptation with a known poster image
- **THEN** the share preview includes that adaptation's poster image alongside its title and description

#### Scenario: Work or adaptation has no artwork
- **WHEN** a visitor shares a link to a work or adaptation detail page for an item with no cover/poster image on record
- **THEN** the share preview includes the page's title and description with no share image

### Requirement: Other pages do not expose a social share image
The system SHALL NOT expose an Open Graph/Twitter share image for the homepage, listing pages (works, short stories, adaptations), short story detail pages, profile pages, settings, or onboarding - these expose title and description only.

#### Scenario: Sharing a page outside the work/adaptation detail pages
- **WHEN** a visitor shares a link to any page other than a work or adaptation detail page
- **THEN** the resulting preview includes that page's title and description with no share image

### Requirement: Every page exposes the site as structured data
The system SHALL include a JSON-LD `WebSite` entity for King Library, with its name, canonical URL and a description that says it is a free app for tracking your Stephen King reading, building a bookshelf and comparing with other readers, in the server-rendered HTML of every route.

#### Scenario: Visiting any route
- **WHEN** a crawler fetches any route without running JavaScript
- **THEN** the HTML contains a `application/ld+json` script describing a `WebSite` named `King Library` with the site's canonical URL and that description

### Requirement: Work detail pages describe the work as a Book
The system SHALL include a JSON-LD `Book` entity in the server-rendered HTML of every King work detail page. It SHALL include the work's title, the page's canonical URL, and Stephen King as author. It SHALL also include each of these when the work has it: the co-author as an additional author, the Richard Bachman pen name, the first publication date, the cover image, the description used for the page's meta description, and the Open Library work URL as `sameAs`.

#### Scenario: Work with full data
- **WHEN** a crawler fetches a work detail page for a work with a publication date, cover and Open Library key
- **THEN** the `Book` entity contains the title, author, publication date, cover image URL and Open Library work URL

#### Scenario: Bachman work
- **WHEN** a crawler fetches a work detail page for a work published as Richard Bachman
- **THEN** the `Book` entity credits Stephen King as author and exposes Richard Bachman as the pen name it was published under

#### Scenario: Work with missing optional data
- **WHEN** a work has no cover or no Open Library key
- **THEN** the `Book` entity omits those properties rather than exposing empty values

### Requirement: Works by Others detail pages describe the work with its own creator
The system SHALL include a JSON-LD entity in the server-rendered HTML of every Works by Others detail page: a `Book` for book-like items, otherwise a `CreativeWork`. It SHALL credit the work's own creator (never Stephen King, unless he is the creator) and SHALL reference the King works it relates to.

#### Scenario: Related work with linked King works
- **WHEN** a crawler fetches a Works by Others detail page for a work linked to one or more King works
- **THEN** the entity credits the work's creator and references each linked King work's page URL

### Requirement: Short work detail pages describe the story
The system SHALL include a JSON-LD `CreativeWork` entity in the server-rendered HTML of every short work detail page, with its title, the page's canonical URL, Stephen King as author and, when known, its original publication year.

#### Scenario: Visiting a short work detail page
- **WHEN** a crawler fetches a short work detail page
- **THEN** the HTML contains a `CreativeWork` entity with the story's title and Stephen King as author

### Requirement: Adaptation detail pages describe the adaptation and its source
The system SHALL include a JSON-LD entity in the server-rendered HTML of every adaptation detail page: `Movie` for films, `TVSeries` for series, and `TVEpisode` for single episodes. It SHALL include the title, the page's canonical URL, the release date (or year), and, when available, the poster image and the synopsis used for the page's meta description. It SHALL reference every King work and short story the adaptation is based on through `isBasedOn`, using those items' page URLs.

#### Scenario: Film based on a novel
- **WHEN** a crawler fetches the detail page of a film adapted from a King novel
- **THEN** the HTML contains a `Movie` entity whose `isBasedOn` references that novel's work detail page URL

#### Scenario: Series adaptation
- **WHEN** a crawler fetches the detail page of a TV series adaptation
- **THEN** the HTML contains a `TVSeries` entity

#### Scenario: Universe-only adaptation
- **WHEN** an adaptation has no linked source work or story
- **THEN** the entity omits `isBasedOn` rather than exposing an empty value

### Requirement: Work pages describe their series and parts
The system SHALL add to the `Book` entity of a King work detail page: `isPartOf` a `BookSeries` (with its name) for each series the work belongs to, with the work's `position` when it is in exactly one series; and `hasPart` references to each short work in a collection or each book in an omnibus, with their names and page URLs.

#### Scenario: Book in a series
- **WHEN** a crawler fetches the detail page of a work that is book 2 of the Dark Tower series
- **THEN** the `Book` entity is part of a `BookSeries` named for that series, with position 2

#### Scenario: Collection
- **WHEN** a crawler fetches a collection's detail page
- **THEN** the `Book` entity lists each of its short works as a part, with its name and page URL

### Requirement: Detail pages describe what points at them
The system SHALL include, in the server-rendered HTML of a King work detail page, an entity for each adaptation and Works by Others work listed on that page, and in a short work detail page, an entity for each adaptation listed there. Each SHALL have its type, name, page URL and the link back to the current item (`isBasedOn`, or `about` for reference books), so a crawler reading only that page can tell what was adapted from or written about it. On a collection, an adaptation of one of its stories SHALL point at that story rather than the collection, and an adaptation of several of its stories (an anthology film) SHALL point at every one of them.

#### Scenario: Adaptations of a novel
- **WHEN** a crawler fetches the detail page of a novel with film and TV adaptations
- **THEN** the HTML contains a `Movie` or `TVSeries` entity for each, with its title, page URL and `isBasedOn` the novel

#### Scenario: Story adaptation on a collection page
- **WHEN** a crawler fetches a collection's detail page and one of its stories was filmed
- **THEN** that film's entity is based on the story, not on the collection

#### Scenario: Anthology film of several stories on a collection page
- **WHEN** a crawler fetches a collection's detail page and one film adapts two of its stories (Cat's Eye adapts Quitters Inc. and The Ledge from Night Shift)
- **THEN** that film's entity lists both stories in `isBasedOn`

#### Scenario: Entities stay separate
- **WHEN** a page lists several adaptations or Works by Others
- **THEN** each one appears as its own entity, with a stable `@id` unique to that item, and none is merged into another or into the page's main entity

### Requirement: Detail pages expose breadcrumbs
The system SHALL include a JSON-LD `BreadcrumbList` on every work, Works by Others, short work and adaptation detail page, listing the homepage, the section's browse page and the current item, in that order.

#### Scenario: Visiting a work detail page
- **WHEN** a crawler fetches `/works/<slug>`
- **THEN** the HTML contains a `BreadcrumbList` of Home, Works, and the work's title, each with its URL

### Requirement: Structured data matches the visible page and never depends on the viewer
The system SHALL build structured data only from catalog data already rendered on the page. It SHALL NOT include any per-viewer or community data (reading status, counts, ratings, statistics), so cached pages stay identical for every visitor.

#### Scenario: Signed-in visitor on a cached page
- **WHEN** the structured data of a cached detail page is inspected after being rendered for any visitor
- **THEN** it contains no reading status, counts, ratings or other per-viewer or community data

### Requirement: The Dark Tower page publishes its reading order as structured data
The system SHALL include, in the server-rendered HTML of `/dark-tower`, an `ItemList` of the core Dark Tower novels in reading order (series position, not publish year), each item referencing that work's `Book` node by its `@id`, name and page URL.

#### Scenario: Crawler reads the Dark Tower page
- **WHEN** a crawler fetches `/dark-tower`
- **THEN** the HTML contains an `ItemList` whose fifth item is The Wind Through the Keyhole
