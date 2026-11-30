import React, { createContext, useContext, useState } from 'react'
import { markdownPosts, type BlogPost } from './blogContent'

const LIKES_KEY = 'durrab-blog-likes'

type Ctx = {
  posts: BlogPost[]
  toggleLike: (id: string) => void
  getBySlug: (slug: string) => BlogPost | undefined
}

const BlogContext = createContext<Ctx | null>(null)

function loadLikedState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(LIKES_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => typeof value === 'boolean')
    ) as Record<string, boolean>
  } catch {
    return {}
  }
}

function saveLikedState(posts: BlogPost[]) {
  try {
    const likedState = Object.fromEntries(posts.map((post) => [post.id, post.liked]))
    localStorage.setItem(LIKES_KEY, JSON.stringify(likedState))
  } catch {
    // Likes are a progressive enhancement; storage failures should not break reading.
  }
}

function withLocalLikes(posts: BlogPost[]): BlogPost[] {
  const likedState = loadLikedState()

  return posts.map((post) => {
    const liked = likedState[post.id] ?? post.liked
    const likes = post.likes + (liked ? 1 : 0) - (post.liked ? 1 : 0)
    return { ...post, liked, likes }
  })
}

export function BlogProvider({ children }: { children: React.ReactNode }) {
  const [posts, setPosts] = useState<BlogPost[]>(() => withLocalLikes(markdownPosts))

  const toggleLike = (id: string) => {
    setPosts((current) => {
      const next = current.map((post) =>
        post.id === id
          ? {
              ...post,
              liked: !post.liked,
              likes: post.liked ? post.likes - 1 : post.likes + 1,
            }
          : post
      )
      saveLikedState(next)
      return next
    })
  }

  const getBySlug = (slug: string) => posts.find((post) => post.slug === slug)

  return (
    <BlogContext.Provider value={{ posts, toggleLike, getBySlug }}>
      {children}
    </BlogContext.Provider>
  )
}

export function useBlog() {
  const ctx = useContext(BlogContext)
  if (!ctx) throw new Error('useBlog outside provider')
  return ctx
}