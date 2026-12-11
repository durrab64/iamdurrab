import { describe, expect, it } from 'vitest'
import {
  DEFAULT_OG_IMAGE,
  absoluteUrl,
  homeJsonLd,
  routeSeo,
  SITE_URL,
} from './seo'

describe('absoluteUrl', () => {
  it('keeps the site root in its canonical form', () => {
    expect(absoluteUrl('/')).toBe('https://iamdurrab.web.app/')
  })

  it('resolves public route paths against the site origin', () => {
    expect(absoluteUrl('/blog')).toBe(`${SITE_URL}/blog`)
    expect(absoluteUrl('/blog/building-scalable-apis')).toBe(
      `${SITE_URL}/blog/building-scalable-apis`,
    )
  })

  it('resolves asset paths', () => {
    expect(absoluteUrl(DEFAULT_OG_IMAGE)).toBe(`${SITE_URL}/og-image.jpg`)
  })

  it('preserves query strings and fragments', () => {
    expect(absoluteUrl('/blog?tag=react#top')).toBe(`${SITE_URL}/blog?tag=react#top`)
  })
})

describe('route metadata', () => {
  it('gives every public route unique, indexable metadata', () => {
    for (const key of ['home', 'blog'] as const) {
      const route = routeSeo[key]
      expect(route.title.length).toBeGreaterThan(10)
      expect(route.description.length).toBeGreaterThan(30)
      expect(route.robots).toContain('index')
      expect(route.path.startsWith('/')).toBe(true)
    }
  })

  it('keeps titles and descriptions distinct', () => {
    const routes = Object.values(routeSeo)
    const titles = routes.map((route) => route.title)
    const descriptions = routes.map((route) => route.description)
    expect(new Set(titles).size).toBe(titles.length)
    expect(new Set(descriptions).size).toBe(descriptions.length)
  })

  it('uses canonical paths without trailing slashes except the root', () => {
    expect(routeSeo.home.path).toBe('/')
    expect(routeSeo.blog.path).toBe('/blog')
  })

  it('does not give the error page a canonical path', () => {
    expect(routeSeo.notFound).not.toHaveProperty('path')
    expect(routeSeo.notFound.robots).toBe('noindex, nofollow')
  })
})

describe('homeJsonLd', () => {
  it('describes the profile page and its relationships', () => {
    expect(homeJsonLd['@type']).toBe('ProfilePage')
    expect(homeJsonLd.url).toBe(`${SITE_URL}/`)
    expect(homeJsonLd.isPartOf).toEqual({ '@id': `${SITE_URL}/#website` })
    expect(homeJsonLd.mainEntity).toEqual({ '@id': `${SITE_URL}/#person` })
    expect(homeJsonLd.about).toEqual({ '@id': `${SITE_URL}/#person` })
    expect(homeJsonLd.inLanguage).toBe('en')
  })
})
