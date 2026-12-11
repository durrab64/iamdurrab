/// <reference types="node" />
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectImageSrcSet } from './projectImages'

function candidates(srcset: string) {
  return srcset.split(', ').map((part) => {
    const [url, descriptor] = part.split(' ')
    return { url, width: Number(descriptor.replace('w', '')) }
  })
}

const projects = [
  { image: '/images/work-tekken8mains.jpg', imageWidth: 1440 },
  { image: '/images/work-sledge-classroom.jpg', imageWidth: 1440 },
  { image: '/images/work-deals-on-wheels.jpg', imageWidth: 1200 },
]

describe('projectImageSrcSet', () => {
  it('returns nothing when a project has no image', () => {
    expect(projectImageSrcSet({})).toBeUndefined()
  })

  it('builds ascending WebP candidates for a 1440px master', () => {
    const srcset = projectImageSrcSet(projects[0])
    expect(srcset).toBeDefined()
    const list = candidates(srcset!)
    expect(list.map((entry) => entry.width)).toEqual([480, 768, 1200, 1440])
    expect(list[0].url).toBe('/images/work-tekken8mains-480.webp')
    expect(list[3].url).toBe('/images/work-tekken8mains.webp')
  })

  it('does not duplicate the native width for a 1200px master', () => {
    const list = candidates(projectImageSrcSet(projects[2])!)
    expect(list.map((entry) => entry.width)).toEqual([480, 768, 1200])
    expect(list.some((entry) => entry.url.includes('-1200.webp'))).toBe(false)
  })

  it('assumes a 1440px master when the width is not declared', () => {
    expect(projectImageSrcSet({ image: '/images/work-sledge-classroom.jpg' })).toContain(
      '/images/work-sledge-classroom.webp 1440w',
    )
  })

  it('only references real deployed files with well-formed paths', () => {
    for (const project of projects) {
      for (const { url } of candidates(projectImageSrcSet(project)!)) {
        expect(url.startsWith('/images/')).toBe(true)
        expect(url.endsWith('.webp')).toBe(true)
        expect(url).not.toMatch(/\.\.|\.jpg/)
        const file = resolve(process.cwd(), 'public', url.replace(/^\//, ''))
        expect(existsSync(file), `missing ${url}`).toBe(true)
      }
    }
  })
})
