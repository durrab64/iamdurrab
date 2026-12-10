import { useEffect } from 'react'
import seo from '../data/seo.json'

export const SITE_URL = seo.siteUrl
export const SITE_NAME = seo.siteName
export const PERSON_NAME = seo.personName
export const PERSON_ROLE = seo.role
export const TAGLINE = seo.tagline
export const GITHUB_URL = seo.github
export const LINKEDIN_URL = seo.linkedin
export const DEFAULT_OG_IMAGE = seo.defaultImage
export const DEFAULT_OG_IMAGE_ALT = seo.defaultImageAlt
export const DEFAULT_KEYWORDS = seo.defaultKeywords
export const routeSeo = seo.routes

export const homeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  '@id': `${SITE_URL}/#profilepage`,
  url: `${SITE_URL}/`,
  name: `${PERSON_NAME} — ${PERSON_ROLE}`,
  description:
    'The portfolio of Muhammad Durrab Rehan, a full stack developer building considered web experiences across frontend, APIs, and data.',
  isPartOf: {
    '@id': `${SITE_URL}/#website`,
  },
  about: {
    '@id': `${SITE_URL}/#person`,
  },
  mainEntity: {
    '@id': `${SITE_URL}/#person`,
  },
  inLanguage: 'en',
}

export type SeoConfig = {
  title: string
  description: string
  path?: string
  keywords?: string
  type?: string
  robots?: string
  image?: string
  imageAlt?: string
  publishedTime?: string
  modifiedTime?: string
  tags?: string[]
  jsonLd?: Record<string, unknown>
}

export function absoluteUrl(path: string) {
  return new URL(path, SITE_URL).href
}

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function setCanonical(href: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', 'canonical')
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

function removeCanonical() {
  document.head.querySelector('link[rel="canonical"]')?.remove()
}

/**
 * The static Person/WebSite graph belongs to indexable pages. Error pages
 * remove it; navigating back re-adds the copy captured from the document.
 */
const SITE_JSON_LD_SELECTOR = 'script[data-site-jsonld]'
const initialSiteJsonLd =
  typeof document !== 'undefined'
    ? (document.head.querySelector<HTMLScriptElement>(SITE_JSON_LD_SELECTOR)?.textContent ??
      null)
    : null

function syncSiteJsonLd(indexable: boolean) {
  const existing = document.head.querySelector(SITE_JSON_LD_SELECTOR)

  if (!indexable) {
    existing?.remove()
    return
  }

  if (existing || !initialSiteJsonLd) return

  const script = document.createElement('script')
  script.type = 'application/ld+json'
  script.dataset.siteJsonld = 'true'
  script.textContent = initialSiteJsonLd
  document.head.appendChild(script)
}

/**
 * Keeps the document head in sync with the active React Router page.
 * Static metadata in index.html covers the homepage and social crawlers;
 * this hook gives client-rendered routes their own titles, descriptions,
 * canonicals, robots directives, social tags, and JSON-LD.
 */
export function useSeo({
  title,
  description,
  path,
  keywords = DEFAULT_KEYWORDS,
  type = 'website',
  robots = 'index, follow, max-image-preview:large',
  image = DEFAULT_OG_IMAGE,
  imageAlt = DEFAULT_OG_IMAGE_ALT,
  publishedTime,
  modifiedTime,
  tags,
  jsonLd,
}: SeoConfig) {
  const canonical = path ? absoluteUrl(path) : null
  const imageUrl = image.startsWith('http') ? image : absoluteUrl(image)
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : ''
  const tagsKey = tags?.join('|') ?? ''

  useEffect(() => {
    document.title = title
    setMeta('name', 'description', description)
    setMeta('name', 'keywords', keywords)
    setMeta('name', 'author', PERSON_NAME)
    setMeta('name', 'robots', robots)
    if (canonical) {
      setCanonical(canonical)
    } else {
      removeCanonical()
    }
    syncSiteJsonLd(!robots.includes('noindex'))

    setMeta('property', 'og:site_name', SITE_NAME)
    setMeta('property', 'og:locale', 'en_US')
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    if (canonical) {
      setMeta('property', 'og:url', canonical)
    } else {
      document.head.querySelector('meta[property="og:url"]')?.remove()
    }
    setMeta('property', 'og:image', imageUrl)
    setMeta('property', 'og:image:secure_url', imageUrl)
    setMeta('property', 'og:image:width', '1200')
    setMeta('property', 'og:image:height', '630')
    setMeta('property', 'og:image:type', 'image/jpeg')
    setMeta('property', 'og:image:alt', imageAlt)

    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'twitter:image', imageUrl)
    setMeta('name', 'twitter:image:alt', imageAlt)

    document.head.querySelectorAll('meta[data-seo-article]').forEach((element) => element.remove())
    if (publishedTime || modifiedTime || tagsKey) {
      const addArticleMeta = (property: string, content: string) => {
        const element = document.createElement('meta')
        element.setAttribute('property', property)
        element.setAttribute('content', content)
        element.dataset.seoArticle = 'true'
        document.head.appendChild(element)
      }
      if (publishedTime) addArticleMeta('article:published_time', publishedTime)
      if (modifiedTime) addArticleMeta('article:modified_time', modifiedTime)
      if (tagsKey) tagsKey.split('|').forEach((tag) => addArticleMeta('article:tag', tag))
    }

    document.head.querySelectorAll('script[data-home-jsonld]').forEach((element) => element.remove())
    document.head.querySelectorAll('script[data-seo-jsonld]').forEach((element) => element.remove())
    if (jsonLdString) {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.dataset.seoJsonld = 'true'
      script.textContent = jsonLdString
      document.head.appendChild(script)
    }
  }, [
    title,
    description,
    path,
    keywords,
    type,
    robots,
    imageUrl,
    imageAlt,
    canonical,
    publishedTime,
    modifiedTime,
    tagsKey,
    jsonLdString,
  ])
}
