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

const KEY = 'purple-aura-blogs'

const seed: BlogPost[] = [
  {
    id: '1',
    slug: 'building-scalable-apis',
    title: 'Building APIs that actually scale',
    excerpt: 'Lessons from shipping Spring Boot services under real load — caching, pooling, and ruthless simplicity.',
    content: `# Building APIs that actually scale

Most "scaling problems" are efficiency problems in disguise. Before you add another instance, ask whether a single query should take 500ms.

## The checklist
- Bound your connection pools.
- Index the fields you actually filter on.
- Cache idempotent reads with short TTLs.
- Measure before you optimize.

> If your server takes 500ms to resolve a single query, you don't have a database scale problem. You have an efficiency problem.

Ship small, measure, repeat.`,
    tags: ['Backend', 'Spring Boot', 'Performance'],
    author: 'Muhammad Durrab Rehan',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
    likes: 12,
    liked: false,
  },
  {
    id: '2',
    slug: 'premium-ui-without-the-noise',
    title: 'Premium UI without the neon noise',
    excerpt: 'How to build a futuristic interface that feels luxurious instead of cheap.',
    content: `# Premium UI without the neon noise

Futuristic does not mean glowing everything. Restraint is the luxury.

## Principles
- One accent color, used with intention.
- Depth through layered glass, not drop shadows everywhere.
- Motion that confirms, never distracts.
- Typography that breathes.

Less, but better.`,
    tags: ['Design', 'UI/UX', 'Frontend'],
    author: 'Muhammad Durrab Rehan',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(),
    likes: 24,
    liked: false,
  },
  {
    id: '3',
    slug: 'react-router-patterns',
    title: 'Routing patterns for SPAs',
    excerpt: 'A practical guide to structuring routes, layouts, and protected admin areas in React Router.',
    content: `# Routing patterns for SPAs

Keep routes flat, layouts nested, and guards explicit.

- Public layout for marketing pages.
- Admin layout behind an auth guard.
- 404 as a real page, not an afterthought.

Simple wins.`,
    tags: ['React', 'Routing'],
    author: 'Muhammad Durrab Rehan',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
    likes: 8,
    liked: false,
  },
]

export function loadPosts(): BlogPost[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      localStorage.setItem(KEY, JSON.stringify(seed))
      return seed
    }
    return JSON.parse(raw) as BlogPost[]
  } catch {
    return seed
  }
}

export function savePosts(posts: BlogPost[]) {
  localStorage.setItem(KEY, JSON.stringify(posts))
}

export function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
