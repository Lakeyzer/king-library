<script setup lang="ts">
import type { ConnectionListItem } from '~/components/detail/ConnectionList.vue'

definePageMeta({ layout: false })

const route = useRoute()
const slug = route.params.slug as string

const { fetchShortStoryBySlug, fetchCollectionsForShortStory, fetchUserShortStoryReads }
  = useShortStories()
const { data: storyData } = await useAsyncData(`short-story-${slug}`, () =>
  fetchShortStoryBySlug(slug)
)

if (!storyData.value) {
  throw createError({ statusCode: 404, statusMessage: 'Short story not found' })
}

const story = storyData.value

// Browser-only: the page is cached until the next deploy
// (shared/utils/cachedRoutes.ts), so the viewer's read status can't be in its
// HTML - see the page-caching spec. The reading-status button shows a
// placeholder until it resolves.
useAsyncData('user-short-story-reads', fetchUserShortStoryReads, { server: false })

const { data: collections } = await useAsyncData(`short-story-${slug}-collections`, () =>
  fetchCollectionsForShortStory(story.id)
)

const { fetchAdaptationsForShortStory } = useAdaptations()
const { data: adaptations } = await useAsyncData(`short-story-${slug}-adaptations`, () =>
  fetchAdaptationsForShortStory(story.id)
)

// Use the earliest collection's cover as a stand-in - short stories have no cover of their own.
const coverSrc = computed(() => {
  const cover = collections.value?.[0]?.cover_id
  return cover ? getOpenLibraryCoverUrl(cover, 'L') : null
})

const collectionItems = computed<ConnectionListItem[]>(() =>
  (collections.value ?? []).map(collection => ({
    id: collection.id,
    title: collection.title,
    imageSrc: collection.cover_id ? getOpenLibraryCoverUrl(collection.cover_id, 'M') : null,
    imageAlt: `${collection.title} cover`,
    year: Number(collection.publish_date.slice(0, 4)),
    to: `/works/${collection.slug}`
  }))
)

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

const seoDescription = generateShortStoryFallbackDescription(story)

const { setPageSeo } = useSeo()
setPageSeo({ title: story.title, description: seoDescription })

useSchemaOrg([
  stephenKingNode(),
  shortStorySchema(story, collections.value ?? [], { description: seoDescription }),
  ...shortStoryAdaptationNodes(story, adaptations.value ?? []),
  breadcrumbSchema({ name: 'Short Works', path: '/short-works' }, { name: story.title, path: `/short-works/${story.slug}` })
])
</script>

<template>
  <NuxtLayout name="detail">
    <template #hero>
      <DetailHero
        :image-src="coverSrc"
        :image-alt="`${story.title} cover`"
        image-placeholder-icon="i-lucide-book-open"
      >
        <div>
          <h1 class="text-3xl font-bold text-pretty text-highlighted sm:text-4xl">
            <NumberMotif :text="story.title" />
          </h1>
          <p class="mt-4 flex items-center gap-4 text-muted">
            <NumberMotif
              v-if="story.original_publish_year"
              :text="story.original_publish_year"
            />
            <span><NumberMotif :text="formatTypeLabel(story.type)" /></span>
          </p>
          <p
            v-if="story.first_published_in"
            class="mt-1 text-sm text-muted"
          >
            First published in <NumberMotif :text="story.first_published_in" />
          </p>
        </div>

        <div
          v-if="story.dark_tower"
          class="flex flex-wrap items-center gap-2"
        >
          <UBadge
            color="primary"
            variant="subtle"
            icon="i-lucide-tornado"
            label="Dark Tower"
          />
        </div>

        <p
          v-if="story.dark_tower_relation"
          class="text-sm text-muted italic"
        >
          <NumberMotif :text="story.dark_tower_relation" />
        </p>

        <div class="flex justify-start">
          <ReportButton
            mode="issue"
            content-area="short_works"
            :item-id="story.id"
          />
        </div>

        <template
          v-if="collectionItems.length"
          #related
        >
          <DetailConnectionList
            heading="Appears In"
            :items="collectionItems"
          />
        </template>

        <template #actions>
          <ShortStoryReadingActions
            :short-story-id="story.id"
            mode="expanded"
          />
        </template>
      </DetailHero>
    </template>

    <DetailConnectionList
      heading="Adaptations"
      :items="adaptationItems"
      placeholder-icon="i-lucide-film"
      orientation="horizontal"
      show-caption
    />
  </NuxtLayout>
</template>
