// One definition of the site's identity, shared by nuxt.config.ts (site config,
// which nuxt-schema-org turns into the site-wide WebSite node), the structured
// data builders (app/utils/structuredData.ts) and /llms.txt - see the
// seo-metadata and ai-discoverability specs.
export const SITE_URL = 'https://king-library.com'

export const SITE_NAME = 'King Library'

export const SITE_DESCRIPTION
  = 'A free app for Stephen King readers: browse every King novel, short story and adaptation, track your reading progress, build a bookshelf of the editions you own, and compare your reading with other readers.'

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path}`
}
