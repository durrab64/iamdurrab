import React, { createContext, useContext, useState } from 'react'
import { loadPosts, savePosts, slugify, type BlogPost } from '../lib/blogStorage'

type Ctx = {
  posts: BlogPost[]
  add: (p: Omit<BlogPost, 'id' | 'slug' | 'createdAt' | 'likes' | 'liked'> & { slug?: string }) => BlogPost
  update: (id: string, patch: Partial<BlogPost>) => void
  remove: (id: string) => void
  toggleLike: (id: string) => void
  getBySlug: (slug: string) => BlogPost | undefined
}

const BlogContext = createContext<Ctx | null>(null)

export function BlogProvider({ children }: { children: React.ReactNode }) {
  const [posts, setPosts] = useState<BlogPost[]>(() => loadPosts())

  const persist = (next: BlogPost[]) => {
    setPosts(next)
    savePosts(next)
  }

  const add: Ctx['add'] = (p) => {
    const slug = p.slug || slugify(p.title)
    const post: BlogPost = {
      id: crypto.randomUUID(),
      slug,
      title: p.title,
      excerpt: p.excerpt,
      content: p.content,
      tags: p.tags,
      author: p.author,
      createdAt: new Date().toISOString(),
      likes: 0,
      liked: false,
    }
    persist([post, ...posts])
    return post
  }

  const update: Ctx['update'] = (id, patch) => {
    persist(posts.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  const remove: Ctx['remove'] = (id) => {
    persist(posts.filter((p) => p.id !== id))
  }

  const toggleLike: Ctx['toggleLike'] = (id) => {
    persist(posts.map((p) => (p.id === id ? { ...p, liked: !p.liked, likes: p.liked ? p.likes - 1 : p.likes + 1 } : p)))
  }

  const getBySlug = (slug: string) => posts.find((p) => p.slug === slug)

  return (
    <BlogContext.Provider value={{ posts, add, update, remove, toggleLike, getBySlug }}>
      {children}
    </BlogContext.Provider>
  )
}

export function useBlog() {
  const ctx = useContext(BlogContext)
  if (!ctx) throw new Error('useBlog outside provider')
  return ctx
}
