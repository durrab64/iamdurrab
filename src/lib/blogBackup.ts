import type { BlogPost } from './blogStorage'

export const BLOG_STORAGE_KEY = 'purple-aura-blogs'

type ValidationResult =
  | { ok: true; posts: BlogPost[] }
  | { ok: false; errors: string[] }

const stringFields = ['id', 'slug', 'title', 'excerpt', 'content', 'author', 'createdAt'] as const

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function validatePosts(value: unknown): ValidationResult {
  if (!Array.isArray(value)) {
    return { ok: false, errors: ['Stored blog data is not an array.'] }
  }

  const errors: string[] = []
  const seenIds = new Set<string>()
  const seenSlugs = new Set<string>()

  value.forEach((item, index) => {
    const label = `Post ${index + 1}`

    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${label} is not an object.`)
      return
    }

    const post = item as Record<string, unknown>

    for (const field of stringFields) {
      const value = post[field]
      if (typeof value !== 'string' || value.trim() === '') {
        errors.push(`${label} has a missing or invalid "${field}".`)
      }
    }

    if (typeof post.createdAt === 'string' && Number.isNaN(Date.parse(post.createdAt))) {
      errors.push(`${label} has an unparseable "createdAt" date.`)
    }

    if (!isStringArray(post.tags)) {
      errors.push(`${label} has an invalid "tags" array.`)
    }

    if (typeof post.likes !== 'number' || !Number.isFinite(post.likes)) {
      errors.push(`${label} has an invalid "likes" count.`)
    }

    if (typeof post.liked !== 'boolean') {
      errors.push(`${label} has an invalid "liked" flag.`)
    }

    if (typeof post.id === 'string') {
      if (seenIds.has(post.id)) errors.push(`${label} reuses duplicate id "${post.id}".`)
      seenIds.add(post.id)
    }

    if (typeof post.slug === 'string') {
      if (seenSlugs.has(post.slug)) errors.push(`${label} reuses duplicate slug "${post.slug}".`)
      seenSlugs.add(post.slug)
    }
  })

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  return { ok: true, posts: value as BlogPost[] }
}

/**
 * Reads the raw `purple-aura-blogs` value so the backup is an exact copy of the
 * browser's stored content, including posts created through the admin UI.
 */
export function readStoredPosts(fallback: BlogPost[]): ValidationResult {
  let raw: string | null = null

  try {
    raw = localStorage.getItem(BLOG_STORAGE_KEY)
  } catch {
    return { ok: false, errors: ['Browser storage could not be read.'] }
  }

  if (raw === null) {
    return validatePosts(fallback)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, errors: ['Stored blog data is not valid JSON.'] }
  }

  return validatePosts(parsed)
}

export function downloadBackup(posts: BlogPost[]): { filename: string; bytes: number } {
  const json = JSON.stringify(posts, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const date = new Date().toISOString().slice(0, 10)
  const filename = `durrab-blog-backup-${date}.json`
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)

  return { filename, bytes: blob.size }
}
