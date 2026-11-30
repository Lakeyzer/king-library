## ADDED Requirements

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
The system SHALL include, in the server-rendered HTML of a King work detail page, an entity for each adaptation and Works by Others work listed on that page, and in a short work detail page, an entity for each adaptation listed there. Each SHALL have its type, name, page URL and the link back to the current item (`isBasedOn`, or `about` for reference books), so a crawler reading only that page can tell what was adapted from or written about it. On a collection, an adaptation of one of its stories SHALL point at that story rather than the collection.

#### Scenario: Adaptations of a novel
- **WHEN** a crawler fetches the detail page of a novel with film and TV adaptations
- **THEN** the HTML contains a `Movie` or `TVSeries` entity for each, with its title, page URL and `isBasedOn` the novel

#### Scenario: Story adaptation on a collection page
- **WHEN** a crawler fetches a collection's detail page and one of its stories was filmed
- **THEN** that film's entity is based on the story, not on the collection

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
