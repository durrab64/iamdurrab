import { createContext, useContext } from 'react'
import type { BlogPost } from './blogContent'

export type BlogContextValue = {
  posts: BlogPost[]
  toggleLike: (id: string) => void
  getBySlug: (slug: string) => BlogPost | undefined
}

export const BlogContext = createContext<BlogContextValue | null>(null)

export function useBlog() {
  const ctx = useContext(BlogContext)
  if (!ctx) throw new Error('useBlog outside provider')
  return ctx
}
