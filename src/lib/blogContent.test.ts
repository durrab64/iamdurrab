import { describe, expect, it } from 'vitest'
import { loadMarkdownPosts, markdownPosts, parseBlogPost } from './blogContent'

const validPost = `---
id: sample
slug: sample-post
title: Sample post
excerpt: A short excerpt.
tags: ["React", "Testing"]
author: Muhammad Durrab Rehan
createdAt: 2026-01-02T03:04:05.000Z
likes: 4
liked: false
---

# Sample heading

Body text.`

describe('parseBlogPost', () => {
  it('parses frontmatter and trims the article body', () => {
    const post = parseBlogPost(validPost)

    expect(post).toMatchObject({
      id: 'sample',
      slug: 'sample-post',
      title: 'Sample post',
      excerpt: 'A short excerpt.',
      tags: ['React', 'Testing'],
      author: 'Muhammad Durrab Rehan',
      createdAt: '2026-01-02T03:04:05.000Z',
      likes: 4,
      liked: false,
      published: true,
    })
    expect(post.content).toBe('# Sample heading\n\nBody text.')
  })

  it('accepts CRLF line endings', () => {
    expect(parseBlogPost(validPost.replace(/\n/g, '\r\n')).slug).toBe('sample-post')
  })

  it('parses quoted strings and numeric values', () => {
    const post = parseBlogPost(
      validPost
        .replace('title: Sample post', 'title: "Quoted title"')
        .replace("author: Muhammad Durrab Rehan", "author: 'Someone Else'")
        .replace('likes: 4', 'likes: 12'),
    )

    expect(post.title).toBe('Quoted title')
    expect(post.author).toBe('Someone Else')
    expect(post.likes).toBe(12)
  })

  it('honors an explicit published flag', () => {
    expect(parseBlogPost(validPost.replace('liked: false', 'liked: false\npublished: false')).published).toBe(false)
    expect(parseBlogPost(validPost.replace('liked: false', 'liked: false\npublished: true')).published).toBe(true)
  })

  it('rejects a post without frontmatter', () => {
    expect(() => parseBlogPost('# Just markdown')).toThrow(/missing YAML frontmatter/)
  })

  it('rejects a malformed frontmatter line', () => {
    expect(() => parseBlogPost(validPost.replace('likes: 4', 'likes 4'))).toThrow(
      /Invalid frontmatter line/,
    )
  })

  it('names the file and field for missing or invalid values', () => {
    expect(() => parseBlogPost(validPost.replace('title: Sample post\n', ''), 'broken.md')).toThrow(
      /broken\.md: missing or invalid "title"/,
    )
    expect(() => parseBlogPost(validPost.replace('tags: ["React", "Testing"]', 'tags: React'), 'broken.md')).toThrow(
      /broken\.md: missing or invalid "tags"/,
    )
    expect(() => parseBlogPost(validPost.replace('likes: 4', 'likes: many'), 'broken.md')).toThrow(
      /broken\.md: missing or invalid "likes"/,
    )
    expect(() => parseBlogPost(validPost.replace('liked: false', 'liked: nope'), 'broken.md')).toThrow(
      /broken\.md: missing or invalid "liked"/,
    )
    expect(() => parseBlogPost(validPost.replace('liked: false', 'liked: false\npublished: maybe'), 'broken.md')).toThrow(
      /broken\.md: missing or invalid "published"/,
    )
  })
})

describe('markdown posts', () => {
  it('loads the published posts from the real content directory', () => {
    expect(markdownPosts.length).toBeGreaterThan(0)
    expect(markdownPosts.every((post) => post.published !== false)).toBe(true)
  })

  it('is sorted newest first with unique slugs', () => {
    const dates = markdownPosts.map((post) => Date.parse(post.createdAt))
    expect([...dates].sort((a, b) => b - a)).toEqual(dates)
    expect(new Set(markdownPosts.map((post) => post.slug)).size).toBe(markdownPosts.length)
  })

  it('parses every post with content and tags', () => {
    for (const post of markdownPosts) {
      expect(post.content.trim().length).toBeGreaterThan(0)
      expect(Array.isArray(post.tags)).toBe(true)
      expect(Number.isFinite(post.likes)).toBe(true)
    }
  })

  it('keeps the exported list in sync with the loader', () => {
    expect(loadMarkdownPosts()).toEqual(markdownPosts)
  })
})
