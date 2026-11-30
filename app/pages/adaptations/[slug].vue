<script setup lang="ts">
import type { ConnectionListItem } from '~/components/detail/ConnectionList.vue'
import type { TmdbEpisodeRef } from '~/composables/useTmdb'

definePageMeta({ layout: false })

const route = useRoute()
const slug = route.params.slug as string

const { fetchAdaptationBySlug } = useAdaptations()
const { data: adaptationData } = await useAsyncData(`adaptation-${slug}`, () =>
  fetchAdaptationBySlug(slug)
)

if (!adaptationData.value) {
  throw createError({ statusCode: 404, statusMessage: 'Adaptation not found' })
}

const adaptation = adaptationData.value
const isMisery = adaptation.slug === 'misery'

const { fetchTmdbDetails } = useTmdb()

// A single anthology episode: tmdb_id is the parent series, and these say which episode.
const episodeRef: TmdbEpisodeRef | undefined
  = adaptation.tmdb_season_number != null && adaptation.tmdb_episode_number != null
    ? { season: adaptation.tmdb_season_number, episode: adaptation.tmdb_episode_number }
    : undefined

const { fetchAdaptationStats, fetchUserAdaptations } = useAdaptations()

// TMDb details stay server-rendered: they barely change, and the page is
// cached until the next deploy anyway (shared/utils/cachedRoutes.ts).
const { data: tmdb } = await useAsyncData(`adaptation-${slug}-tmdb`, () =>
  adaptation.tmdb_id && adaptation.tmdb_media_type
    ? fetchTmdbDetails(adaptation.tmdb_media_type, adaptation.tmdb_id, episodeRef)
    : Promise.resolve(null)
)

// The community counts and the viewer's own watch status load in the browser,
// so they're always current on the cached page - see the page-caching spec.
const { data: stats } = useAsyncData(
  `adaptation-${slug}-stats`,
  () => fetchAdaptationStats(adaptation.id),
  { server: false }
)
useAsyncData('user-adaptations', fetchUserAdaptations, { server: false })

const posterSrc = computed(() =>
  adaptation.tmdb_poster_path
    ? getTmdbPosterUrl(adaptation.tmdb_poster_path, 'w342')
    : null
)

const runtimeOrSeasonLabel = computed(() => {
  if (!tmdb.value) return null

  if ((adaptation.tmdb_media_type === 'movie' || episodeRef) && tmdb.value.runtimeMinutes) {
    const hours = Math.floor(tmdb.value.runtimeMinutes / 60)
    const minutes = tmdb.value.runtimeMinutes % 60
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
  }

  if (adaptation.tmdb_media_type === 'tv' && tmdb.value.numberOfSeasons) {
    return tmdb.value.numberOfSeasons > 1
      ? `${tmdb.value.numberOfSeasons} Seasons`
      : `${tmdb.value.numberOfEpisodes ?? 0} Episodes`
  }

  return null
})

const directedByLabel = computed(() =>
  adaptation.tmdb_media_type === 'tv' && !episodeRef ? 'Created by' : 'Directed by'
)

const directedByText = computed(() =>
  tmdb.value?.directedBy.length
    ? `${directedByLabel.value} ${tmdb.value.directedBy.join(', ')}`
    : ''
)

const basedOnWorkItems = computed<ConnectionListItem[]>(() =>
  adaptation.basedOnWorks.map(work => ({
    id: work.id,
    title: work.title,
    imageSrc: work.cover_id ? getOpenLibraryCoverUrl(work.cover_id, 'M') : null,
    imageAlt: `${work.title} cover`,
    year: Number(work.publish_date.slice(0, 4)),
    typeLabel: formatTypeLabel(work.type),
    to: `/works/${work.slug}`
  }))
)

const basedOnShortStoryItems = computed<ConnectionListItem[]>(() =>
  adaptation.basedOnShortStories.map(story => ({
    id: story.id,
    title: story.title,
    typeLabel: story.collections.length
      ? `from ${story.collections.map(collection => collection.title).join(', ')}`
      : undefined,
    to: `/short-works/${story.slug}`
  }))
)

const seoDescription = tmdb.value?.overview || generateAdaptationFallbackDescription(adaptation)
const seoImage = adaptation.tmdb_poster_path
  ? getTmdbPosterUrl(adaptation.tmdb_poster_path, 'w500')
  : undefined

const { setPageSeo } = useSeo()
setPageSeo({ title: adaptation.title, description: seoDescription, image: seoImage })

useSchemaOrg([
  adaptationSchema(adaptation, tmdb.value ?? null, episodeRef, { description: seoDescription, image: seoImage }),
  breadcrumbSchema({ name: 'Adaptations', path: '/adaptations' }, { name: adaptation.title, path: `/adaptations/${adaptation.slug}` })
])
</script>

<template>
  <NuxtLayout name="detail">
    <template #hero>
      <DetailHero
        :image-src="posterSrc"
        :image-alt="`${adaptation.title} poster`"
        image-placeholder-icon="i-lucide-film"
      >
        <div>
          <h1
            class="text-3xl font-bold text-pretty text-highlighted sm:text-4xl"
          >
            <GlitchLetter
              :text="adaptation.title"
              letter="n"
              :active="isMisery"
            />
          </h1>
          <div
            v-if="tmdb?.directedBy.length"
            class="flex items-center gap-1.5 text-muted text-xs"
          >
            <span><GlitchLetter
              :text="directedByText"
              letter="n"
              :active="isMisery"
            /></span>
          </div>
          <p class="mt-4 text-muted flex gap-4 items-center">
            <NumberMotif :text="adaptation.release_year" />
            <span><GlitchLetter
              :text="formatTypeLabel(adaptation.type)"
              letter="n"
              :active="isMisery"
            /></span>
            <span v-if="runtimeOrSeasonLabel">
              <GlitchLetter
                :text="runtimeOrSeasonLabel"
                letter="n"
                :active="isMisery"
              />
            </span>
          </p>
        </div>

        <div
          v-if="tmdb?.genres.length"
          class="flex flex-wrap gap-2"
        >
          <UBadge
            v-for="genre in tmdb.genres"
            :key="genre"
            color="neutral"
            variant="subtle"
            :label="genre"
            size="sm"
          />
        </div>

        <div class="flex flex-wrap items-center gap-4 text-sm">
          <div
            v-if="tmdb?.rating"
            class="flex items-center gap-1.5"
          >
            <UIcon
              name="i-simple-icons-themoviedatabase"
              class="size-4 text-[#01b4e4]"
            />
            <span class="font-medium text-highlighted">
              {{ tmdb.rating.toFixed(1) }}
            </span>
            <span class="text-muted">/ 10</span>
          </div>
        </div>

        <div class="flex flex-col gap-4">
          <p
            v-if="tmdb?.overview"
            class="whitespace-pre-line"
          >
            <GlitchLetter
              :text="tmdb.overview"
              letter="n"
              :active="isMisery"
            />
          </p>

          <div class="flex justify-start">
            <ReportButton
              mode="issue"
              content-area="adaptations"
              :item-id="adaptation.id"
            />
          </div>
          <p
            v-if="adaptation.notes"
            class="whitespace-pre-line text-sm text-muted italic"
          >
            <GlitchLetter
              :text="adaptation.notes"
              letter="n"
              :active="isMisery"
            />
          </p>
          <UAlert
            v-if="adaptation.is_universe_only"
            color="neutral"
            variant="subtle"
            icon="i-lucide-sparkles"
            description="Loosely set in Stephen King's universe rather than adapting a specific work."
          />
        </div>

        <template
          v-if="basedOnShortStoryItems.length"
          #related
        >
          <DetailConnectionList
            heading="Based on"
            :items="basedOnShortStoryItems"
          />
        </template>

        <template #actions>
          <AdaptationWatchActions
            :adaptation-id="adaptation.id"
            :release-date="adaptation.release_date"
            :release-year="adaptation.release_year"
            mode="expanded"
          />
        </template>

        <template #stats>
          <USkeleton
            v-if="!stats"
            class="h-5 w-64 max-w-full"
          />
          <template v-else>
            <div class="flex items-center gap-1.5">
              <UIcon
                name="i-lucide-bookmark"
                class="size-4"
              />
              <span><strong class="text-highlighted"><NumberMotif :text="stats.want_to_watch_count" /></strong> <GlitchLetter
                text="want to watch"
                letter="n"
                :active="isMisery"
              /></span>
            </div>
            <div class="flex items-center gap-1.5">
              <UIcon
                name="i-lucide-circle-check"
                class="size-4"
              />
              <span><strong class="text-highlighted"><NumberMotif :text="stats.watched_count" /></strong> <GlitchLetter
                text="watched"
                letter="n"
                :active="isMisery"
              /></span>
            </div>
          </template>
        </template>
      </DetailHero>
    </template>

    <DetailConnectionList
      heading="Based on"
      :items="basedOnWorkItems"
      placeholder-icon="i-lucide-book"
      orientation="horizontal"
    />
  </NuxtLayout>
</template>
