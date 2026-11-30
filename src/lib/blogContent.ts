export type BlogPost = {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  tags: string[]
  author: string
  createdAt: string
  likes: number
  liked: boolean
  published?: boolean
}

type Frontmatter = Record<string, unknown>

function splitFrontmatter(raw: string): { data: Frontmatter; content: string } {
  const normalized = raw.replace(/\r\n/g, '\n')
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)

  if (!match) {
    throw new Error('Markdown file is missing YAML frontmatter delimited by ---')
  }

  const [, frontmatter, body] = match
  const data: Frontmatter = {}

  for (const line of frontmatter.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const separator = trimmed.indexOf(':')
    if (separator === -1) {
      throw new Error(`Invalid frontmatter line: ${trimmed}`)
    }

    const key = trimmed.slice(0, separator).trim()
    const rawValue = trimmed.slice(separator + 1).trim()
    data[key] = parseFrontmatterValue(rawValue)
  }

  return { data, content: body.trim() }
}

function parseFrontmatterValue(rawValue: string): unknown {
  if (rawValue === '') return ''
  if (rawValue === 'true') return true
  if (rawValue === 'false') return false
  if (/^-?\d+(?:\.\d+)?$/.test(rawValue)) return Number(rawValue)

  if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
    return JSON.parse(rawValue)
  }

  if (rawValue.startsWith('"') && rawValue.endsWith('"')) {
    return JSON.parse(rawValue)
  }

  if (rawValue.startsWith("'") && rawValue.endsWith("'")) {
    return rawValue.slice(1, -1)
  }

  return rawValue
}

function readOptionalBoolean(data: Frontmatter, key: string, file: string): boolean {
  if (data[key] === undefined) return true
  if (typeof data[key] !== 'boolean') {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return data[key] as boolean
}

function readString(data: Frontmatter, key: string, file: string): string {
  const value = data[key]
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return value
}

function readBoolean(data: Frontmatter, key: string, file: string): boolean {
  const value = data[key]
  if (typeof value !== 'boolean') {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return value
}

function readNumber(data: Frontmatter, key: string, file: string): number {
  const value = data[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return value
}

function readStringArray(data: Frontmatter, key: string, file: string): string[] {
  const value = data[key]
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return value
}

const markdownModules = import.meta.glob('../content/blog/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

export function parseBlogPost(raw: string, file = 'unknown.md'): BlogPost {
  const { data, content } = splitFrontmatter(raw)

  return {
    id: readString(data, 'id', file),
    slug: readString(data, 'slug', file),
    title: readString(data, 'title', file),
    excerpt: readString(data, 'excerpt', file),
    content,
    tags: readStringArray(data, 'tags', file),
    author: readString(data, 'author', file),
    createdAt: readString(data, 'createdAt', file),
    likes: readNumber(data, 'likes', file),
    liked: readBoolean(data, 'liked', file),
    published: readOptionalBoolean(data, 'published', file),
  }
}

export function loadMarkdownPosts(): BlogPost[] {
  return Object.entries(markdownModules)
    .map(([file, raw]) => parseBlogPost(raw, file))
    .filter((post) => post.published !== false)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

export const markdownPosts: BlogPost[] = loadMarkdownPosts()
