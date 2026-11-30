// https://nuxt.com/docs/api/configuration/nuxt-config
import { CACHED_ROUTE_PATTERNS } from './shared/utils/cachedRoutes'
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from './shared/utils/site'

export default defineNuxtConfig({
  modules: [
    '@nuxtjs/supabase',
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/image',
    '@nuxtjs/sitemap',
    'nuxt-schema-org',
    '@vite-pwa/nuxt',
    '@vercel/analytics'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  // Read by @nuxtjs/sitemap and nuxt-schema-org (which renders the site-wide
  // WebSite node from name + description) - see shared/utils/site.ts.
  site: {
    url: SITE_URL,
    name: SITE_NAME,
    description: SITE_DESCRIPTION
  },

  runtimeConfig: {
    // Server-only: never exposed to the client. Used by server/api/tmdb/[mediaType]/[id].get.ts
    // to proxy TMDb detail lookups so the API key never ships to the browser.
    tmdbApiKey: process.env.TMDB_API_KEY,
    // Server-only: used by server/utils/sendEmail.ts to send suggestion status emails via
    // Resend. Left unset locally, in which case emails are logged instead of sent.
    resendApiKey: process.env.RESEND_API_KEY,
    emailFrom: process.env.EMAIL_FROM,
    public: {
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_KEY
    }
  },

  routeRules: {
    // OAuth code exchange relies on the PKCE code verifier in browser storage,
    // so this route can only run client-side.
    '/confirm': { ssr: false },
    // The password recovery link's tokens arrive in the URL fragment, which never
    // reaches the server - the Supabase client can only read it client-side.
    '/reset-password': { ssr: false },
    // Signed-in-only pages: no SEO or link-preview value, so render them client-side
    // and let their Supabase queries go straight from the browser instead of costing
    // Vercel function CPU. The public /profile/[username] pages (Showcase, Wishlist,
    // Read List, Watch List, Timeline) deliberately keep SSR so shared links get the right
    // title/description - only their sign-in-required compare route is listed here.
    '/profile': { ssr: false },
    '/profile/wishlist': { ssr: false },
    '/profile/read-list': { ssr: false },
    '/profile/watch-list': { ssr: false },
    '/profile/timeline': { ssr: false },
    '/profile/*/compare': { ssr: false },
    '/settings': { ssr: false },
    '/settings/**': { ssr: false },
    '/following': { ssr: false },
    '/notifications': { ssr: false },
    '/onboarding': { ssr: false },
    '/suggestion-box': { ssr: false },
    // Never changes between deploys, so it's built once as static HTML.
    '/privacy-policy': { prerender: true },
    // Lists slugs from the seed-file-driven tables, which only change through a
    // reseed + deploy - so it's cached until the next deploy like the public pages,
    // instead of re-querying Supabase on every crawler fetch.
    '/sitemap.xml': { isr: { expiration: false, allowQuery: [] } },
    // Same reasoning as the sitemap: built from the catalog tables, so cached
    // until the next deploy, and tagged (route:/llms.txt) so a reseed can clear
    // it - see server/routes/llms.txt.ts and the ai-discoverability spec.
    '/llms.txt': { isr: { expiration: false, allowQuery: [] } },
    // Public catalog pages, served from Vercel's CDN and kept until the next deploy
    // (ISR with no expiry) - see shared/utils/cachedRoutes.ts and the page-caching spec.
    // allowQuery: [] gives one cache entry per path, so ?utm_*/?fbclid variants share it
    // instead of each rendering its own copy (Nitro adds its own __isr_route param).
    ...Object.fromEntries(
      CACHED_ROUTE_PATTERNS.map(pattern => [pattern, { isr: { expiration: false, allowQuery: [] } }])
    )
  },

  compatibilityDate: '2026-06-30',

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  icon: {
    // Ship every icon the app uses inside the client bundle instead of fetching
    // them on demand from /api/_nuxt_icon/[collection] - each of those requests is
    // a Vercel function invocation (and often a cold start). The scan picks up
    // literal icon names in our own source (.ts included, for icons set in
    // composables/utils); `icons` adds Nuxt UI's built-in defaults (chevrons,
    // close buttons, spinners...), which live in node_modules and aren't scanned.
    // Any icon missing from both still falls back to the API, so this is safe - but
    // costly, so keep icons bundled: see the nuxt-conventions skill, "Icons".
    clientBundle: {
      scan: {
        globInclude: ['**/*.{vue,ts}']
      },
      icons: [
        'lucide:arrow-down', 'lucide:arrow-left', 'lucide:arrow-right', 'lucide:arrow-up',
        'lucide:arrow-up-right', 'lucide:check', 'lucide:chevron-down', 'lucide:chevron-left',
        'lucide:chevron-right', 'lucide:chevron-up', 'lucide:chevrons-left', 'lucide:chevrons-right',
        'lucide:circle-alert', 'lucide:circle-check', 'lucide:circle-x', 'lucide:copy',
        'lucide:copy-check', 'lucide:ellipsis', 'lucide:eye', 'lucide:eye-off', 'lucide:file',
        'lucide:folder', 'lucide:folder-open', 'lucide:grip-vertical', 'lucide:hash', 'lucide:info',
        'lucide:lightbulb', 'lucide:loader-circle', 'lucide:menu', 'lucide:minus', 'lucide:monitor',
        'lucide:moon', 'lucide:panel-left-close', 'lucide:panel-left-open', 'lucide:plus',
        'lucide:rotate-ccw', 'lucide:search', 'lucide:square', 'lucide:star', 'lucide:sun',
        'lucide:terminal', 'lucide:triangle-alert', 'lucide:upload', 'lucide:x'
      ]
    }
  },

  // Registers the built-in "none" provider so <NuxtImg provider="none"> type-checks.
  // Used for images already pre-sized by their source (Open Library, TMDb) that
  // don't need IPX processing - see app/components/ImageThumbnail.vue.
  image: {
    none: {}
  },

  pwa: {
    // Installability only - see specs/pwa/spec.md. No offline data access: the service
    // worker below intentionally precaches and runtime-caches nothing, including Supabase.
    registerType: 'autoUpdate',
    strategies: 'generateSW',
    manifest: {
      name: 'King Library',
      short_name: 'King Library',
      display: 'standalone',
      start_url: '/',
      // clay-600 / parchment-50 design tokens (app/assets/css/main.css), resolved to hex.
      theme_color: '#c05b3c',
      background_color: '#f9f9f4',
      // Generated from public/pwa-icon-source.svg via @resvg/resvg-js - used instead
      // of @vite-pwa/assets-generator's default sharp/libvips pipeline, which fails
      // to load its native binary on this machine (ERR_DLOPEN_FAILED).
      icons: [
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: '/maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable'
        }
      ]
    },
    workbox: {
      // No app-shell precaching and no runtime caching of any request (Supabase included) -
      // this SW exists only to satisfy browser installability criteria. globPatterns/
      // runtimeCaching alone aren't enough: Nuxt's experimental.appManifest feature force-
      // injects a builds/**/*.json glob into globPatterns regardless of this config, and
      // navigateFallback defaults to "/" (registering an offline SPA-fallback navigation
      // route) unless explicitly disabled. manifestTransforms strips those back out; the
      // one entry it can't reach is manifest.webmanifest itself, which vite-plugin-pwa
      // always precaches as part of the install contract - inert PWA metadata, not app
      // content or Supabase data, so it doesn't count as app-shell caching.
      globPatterns: [],
      runtimeCaching: [],
      navigateFallback: null,
      manifestTransforms: [() => ({ manifest: [] })]
    }
  },

  sitemap: {
    // Static pages that need auth (or, for /confirm, only ever exist mid-OAuth-redirect)
    // have no SEO value and are never a link worth sharing - see specs/seo-metadata/spec.md.
    exclude: ['/confirm', '/onboarding', '/settings', '/settings/**', '/reset-password', '/suggestion-box', '/following', '/notifications'],
    // Work/adaptation/short-work/works-by-others detail pages are dynamic routes the crawler can't
    // enumerate on its own - this endpoint supplies their slugs. Public per-user profile
    // pages (/profile/[username]) are deliberately NOT sourced here, so only the static
    // /profile route appears in the sitemap, never an enumerated list of usernames.
    sources: ['/api/__sitemap__/urls']
  },

  supabase: {
    // We do our own route gating (see app/middleware/onboarding.global.ts) rather than the
    // module's built-in "redirect to login if signed out" behavior - there is no dedicated
    // /login page, sign-in happens via a modal from anywhere.
    redirect: false,
    redirectOptions: {
      login: '/',
      callback: '/confirm'
    }
  }
})
