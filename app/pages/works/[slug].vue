<script setup lang="ts">
import type { ConnectionListItem } from '~/components/detail/ConnectionList.vue'

definePageMeta({ layout: false })

const route = useRoute()
const slug = route.params.slug as string

const { fetchKingWorkBySlug } = useKingWorks()
const { data: workData } = await useAsyncData(`work-${slug}`, () =>
  fetchKingWorkBySlug(slug)
)

if (!workData.value) {
  throw createError({ statusCode: 404, statusMessage: 'Work not found' })
}

const work = workData.value
const isCollection = work.type === 'collection'
const isOmnibus = work.type === 'omnibus'

const { fetchAdaptationsForWork } = useAdaptations()
const { fetchComponentWorksForOmnibus } = useKingWorks()
const { fetchShortStoriesForCollection } = useShortStories()
const { fetchRelatedWorksForKingWork } = useRelatedWorks()
const { fetchSeriesForWork } = useSeries()
const { fetchWorkStats, fetchUserBooks } = useBooks()
const { fetchUserEditions } = useBookshelf()

// These are independent of each other, so kick them all off together
// (useAsyncData starts fetching as soon as it's called) rather than
// sequentially awaiting one at a time - each round trip otherwise stacks
// on top of the last and the page waits for their sum instead of the max.
const [
  { data: adaptations },
  { data: relatedWorks },
  { data: shortStories },
  { data: componentWorks },
  { data: series }
] = await Promise.all([
  useAsyncData(`work-${slug}-adaptations`, () =>
    fetchAdaptationsForWork(work.id)
  ),
  useAsyncData(`work-${slug}-related-works`, () =>
    fetchRelatedWorksForKingWork(work.id)
  ),
  useAsyncData(`work-${slug}-short-stories`, () =>
    isCollection
      ? fetchShortStoriesForCollection(work.id)
      : Promise.resolve([])
  ),
  useAsyncData(`work-${slug}-component-works`, () =>
    isOmnibus ? fetchComponentWorksForOmnibus(work.id) : Promise.resolve([])
  ),
  // Only used by the structured data below (isPartOf BookSeries).
  useAsyncData(`work-${slug}-series`, () => fetchSeriesForWork(work.id))
])

// This page is cached until the next deploy (shared/utils/cachedRoutes.ts),
// so the community counts and the viewer's own status load in the browser -
// the counts are then always current, including right after the viewer's own
// action. See the page-caching spec.
const { data: stats } = useAsyncData(`work-${slug}-stats`, () => fetchWorkStats(work.id), { server: false })

const { fetchOwnWishlist } = useWishlist()
useAsyncData('user-books', fetchUserBooks, { server: false })
useAsyncData('user-wishlist', fetchOwnWishlist, { server: false })
useAsyncData('user-editions', fetchUserEditions, { server: false })

const publishYear = computed(() => Number(work.publish_date.slice(0, 4)))

const coverSrc = computed(() =>
  work.cover_id ? getOpenLibraryCoverUrl(work.cover_id, 'L') : null
)

const isMisery = work.slug === 'misery'

const stephenKingByline = computed(() =>
  work.co_author ? `By Stephen King & ${work.co_author}` : 'By Stephen King'
)

const isCharlieTheChooChoo = work.slug === 'charlie-the-choo-choo'
const CHARLIE_AUTHOR_NAMES = ['Beryl Evans', 'Claudia y Inez Bachman'] as const
const charlieAuthor = ref<string>(CHARLIE_AUTHOR_NAMES[0])

if (isCharlieTheChooChoo) {
  onMounted(() => {
    let nameIndex = 0
    const loopTimer = setInterval(() => {
      nameIndex = (nameIndex + 1) % CHARLIE_AUTHOR_NAMES.length
      charlieAuthor.value = CHARLIE_AUTHOR_NAMES[nameIndex]!
    }, 6000)

    onUnmounted(() => clearInterval(loopTimer))
  })
}

const adaptationItems = computed<ConnectionListItem[]>(() =>
  (adaptations.value ?? []).map(adaptation => ({
    id: adaptation.id,
    title: adaptation.title,
    imageSrc: adaptation.tmdb_poster_path
      ? getTmdbPosterUrl(adaptation.tmdb_poster_path, 'w154')
      : null,
    imageAlt: `${adaptation.title} poster`,
    year: adaptation.release_year,
    typeLabel: formatTypeLabel(adaptation.type),
    to: `/adaptations/${adaptation.slug}`
  }))
)

const relatedWorkItems = computed<ConnectionListItem[]>(() =>
  (relatedWorks.value ?? []).map(relatedWork => ({
    id: relatedWork.id,
    title: relatedWork.title,
    imageSrc: relatedWork.cover_id
      ? getOpenLibraryCoverUrl(relatedWork.cover_id, 'M')
      : null,
    imageAlt: `${relatedWork.title} cover`,
    year: relatedWork.publish_date ? Number(relatedWork.publish_date.slice(0, 4)) : null,
    typeLabel: formatTypeLabel(relatedWork.category),
    to: `/works-by-others/${relatedWork.slug}`
  }))
)

const shortStoryItems = computed<ConnectionListItem[]>(() =>
  (shortStories.value ?? []).map(story => ({
    id: story.id,
    title: story.title,
    to: `/short-works/${story.slug}`
  }))
)

const componentWorkItems = computed<ConnectionListItem[]>(() =>
  (componentWorks.value ?? []).map(componentWork => ({
    id: componentWork.id,
    title: componentWork.title,
    imageSrc: componentWork.cover_id
      ? getOpenLibraryCoverUrl(componentWork.cover_id, 'M')
      : null,
    imageAlt: `${componentWork.title} cover`,
    to: `/works/${componentWork.slug}`
  }))
)

// A work is either a short-story collection or a novel omnibus, never both,
// so these two never both contribute items at once.
const containsItems = computed<ConnectionListItem[]>(() => [
  ...shortStoryItems.value,
  ...componentWorkItems.value
])

const seoDescription = work.description || generateWorkFallbackDescription(work)
const seoImage = work.cover_id ? getOpenLibraryCoverUrl(work.cover_id, 'L') : undefined

const { setPageSeo } = useSeo()
setPageSeo({ title: work.title, description: seoDescription, image: seoImage })

useSchemaOrg([
  stephenKingNode(),
  workSchema(work, {
    description: seoDescription,
    image: seoImage,
    series: series.value ?? [],
    shortStories: shortStories.value ?? [],
    componentWorks: componentWorks.value ?? []
  }),
  ...workAdaptationNodes(work, adaptations.value ?? []),
  ...workRelatedWorkNodes(work, relatedWorks.value ?? []),
  breadcrumbSchema({ name: 'Works', path: '/works' }, { name: work.title, path: `/works/${work.slug}` })
])
</script>

<template>
  <NuxtLayout name="detail">
    <template #hero>
      <DetailHero
        :image-src="coverSrc"
        :image-alt="`${work.title} cover`"
        image-placeholder-icon="i-lucide-book"
      >
        <div>
          <h1
            class="text-3xl font-bold text-pretty text-highlighted sm:text-4xl"
          >
            <GlitchLetter
              :text="work.title"
              letter="n"
              :active="isMisery"
            />
          </h1>
          <div class="flex items-center gap-1.5 text-muted text-xs">
            <span v-if="isCharlieTheChooChoo">By <ScrambleText :text="charlieAuthor" /></span>
            <span v-else><GlitchLetter
              :text="stephenKingByline"
              letter="n"
              :active="isMisery"
            /></span>
          </div>
          <p class="mt-4 text-muted flex gap-4 items-center">
            <NumberMotif :text="publishYear" />
            <span><GlitchLetter
              :text="formatTypeLabel(work.type)"
              letter="n"
              :active="isMisery"
            /></span>
            <UPopover
              v-if="isOmnibus"
              mode="hover"
            >
              <UButton
                icon="i-lucide-info"
                color="neutral"
                variant="ghost"
                size="xs"
                aria-label="How reading progress works for this omnibus"
              />
              <template #content>
                <p class="max-w-72 p-3 text-sm text-muted">
                  Marking this omnibus read also marks each of its collected
                  novels read. The omnibus itself isn't counted on its own in
                  your reading progress - only the novels inside it are, so
                  you're never credited twice.
                </p>
              </template>
            </UPopover>
          </p>
        </div>

        <div
          v-if="work.dark_tower || work.bachman"
          class="flex flex-wrap items-center gap-2"
        >
          <UBadge
            v-if="work.dark_tower"
            color="primary"
            variant="subtle"
            icon="i-lucide-tornado"
            label="Dark Tower"
          />
          <UBadge
            v-if="work.bachman"
            color="neutral"
            variant="subtle"
            icon="i-lucide-user-round"
            label="Bachman"
          />
        </div>

        <p
          v-if="work.description"
          class="whitespace-pre-line"
        >
          <GlitchLetter
            :text="work.description"
            letter="n"
            :active="isMisery"
          />
        </p>

        <div class="flex justify-start">
          <ReportButton
            mode="issue"
            content-area="works"
            :item-id="work.id"
          />
        </div>

        <UAlert
          v-if="work.remark"
          color="neutral"
          variant="subtle"
          icon="i-lucide-info"
          :description="work.remark"
        />

        <template
          v-if="containsItems.length"
          #related
        >
          <DetailConnectionList
            heading="Contains"
            :items="containsItems"
          />
        </template>

        <template #actions>
          <BookReadingActions
            :work-id="work.id"
            :work-title="work.title"
            :work-key="work.open_library_work_key"
            :min-edition-year="work.edition_year_min"
            :max-edition-year="work.edition_year_max"
            :publish-date="work.publish_date"
            mode="expanded"
          />
        </template>

        <template #stats>
          <USkeleton
            v-if="!stats"
            class="h-5 w-80 max-w-full"
          />
          <template v-else>
            <div class="flex items-center gap-1.5">
              <UIcon
                name="i-lucide-book-open"
                class="size-4"
              />
              <span><strong class="text-highlighted"><NumberMotif :text="stats.currently_reading_count" /></strong> <GlitchLetter
                text="reading"
                letter="n"
                :active="isMisery"
              /></span>
            </div>
            <div class="flex items-center gap-1.5">
              <UIcon
                name="i-lucide-bookmark"
                class="size-4"
              />
              <span><strong class="text-highlighted"><NumberMotif :text="stats.want_to_read_count" /></strong> <GlitchLetter
                text="want to read"
                letter="n"
                :active="isMisery"
              /></span>
            </div>
            <div class="flex items-center gap-1.5">
              <UIcon
                name="i-lucide-circle-check"
                class="size-4"
              />
              <span><strong class="text-highlighted"><NumberMotif :text="stats.read_count" /></strong> <GlitchLetter
                text="read"
                letter="n"
                :active="isMisery"
              /></span>
            </div>
            <div class="flex items-center gap-1.5">
              <UIcon
                name="i-lucide-library"
                class="size-4"
              />
              <span><strong class="text-highlighted"><NumberMotif :text="stats.owner_count" /></strong> <GlitchLetter
                text="owned"
                letter="n"
                :active="isMisery"
              /></span>
            </div>
          </template>
        </template>
      </DetailHero>
    </template>

    <div class="flex flex-col gap-8">
      <WorkEditionList
        v-if="work.open_library_work_key"
        :work-key="work.open_library_work_key"
        :work-id="work.id"
        :min-edition-year="work.edition_year_min"
        :max-edition-year="work.edition_year_max"
      />

      <DetailConnectionList
        heading="Adaptations"
        :items="adaptationItems"
        placeholder-icon="i-lucide-film"
        orientation="horizontal"
        show-caption
      />

      <DetailConnectionList
        heading="Related Works"
        :items="relatedWorkItems"
        placeholder-icon="i-lucide-book-open-check"
        orientation="horizontal"
        show-caption
      />
    </div>
  </NuxtLayout>
</template>
