import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const root = process.cwd()
const dist = join(root, 'dist')
const contentDir = join(root, 'src', 'content', 'blog')
const publicDir = join(root, 'public')
const seo = JSON.parse(await readFile(join(root, 'src', 'data', 'seo.json'), 'utf8'))
const baseHtml = await readFile(join(dist, 'index.html'), 'utf8')

const SITE_URL = seo.siteUrl
const PERSON_NAME = seo.personName

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

const escapeXml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) {
    throw new Error(`Could not find ${label} in the built index.html`)
  }
  return html.replace(pattern, replacement)
}

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n')
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)

  if (!match) {
    throw new Error('Markdown file is missing YAML frontmatter delimited by ---')
  }

  const [, frontmatter, body] = match
  const data = {}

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

function parseFrontmatterValue(rawValue) {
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

function readString(data, key, file) {
  const value = data[key]
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return value
}

function readStringArray(data, key, file) {
  const value = data[key]
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`${file}: missing or invalid "${key}"`)
  }
  return value
}

async function loadPublishedPosts() {
  const files = (await readdir(contentDir))
    .filter((file) => file.endsWith('.md'))
    .sort()

  const posts = []

  for (const file of files) {
    const raw = await readFile(join(contentDir, file), 'utf8')
    const { data, content } = parseFrontmatter(raw)

    if (data.published === false) continue

    posts.push({
      slug: readString(data, 'slug', file),
      title: readString(data, 'title', file),
      description: readString(data, 'excerpt', file),
      tags: readStringArray(data, 'tags', file),
      author: readString(data, 'author', file),
      createdAt: readString(data, 'createdAt', file),
      content,
    })
  }

  posts.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  return posts
}

function renderInlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
}

function renderMarkdownHtml(markdown, skipHeading) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let html = ''
  const list = []

  const flushList = () => {
    if (list.length) {
      html += `<ul>${list.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join('')}</ul>`
      list.length = 0
    }
  }

  for (const line of lines) {
    if (line.startsWith('# ')) {
      const heading = line.slice(2).trim()
      if (skipHeading && heading.toLowerCase() === skipHeading.trim().toLowerCase()) {
        continue
      }
      flushList()
      html += `<h1>${renderInlineMarkdown(heading)}</h1>`
    } else if (line.startsWith('## ')) {
      flushList()
      html += `<h2>${renderInlineMarkdown(line.slice(3).trim())}</h2>`
    } else if (line.startsWith('> ')) {
      flushList()
      html += `<blockquote>${renderInlineMarkdown(line.slice(2).trim())}</blockquote>`
    } else if (line.startsWith('- ')) {
      list.push(line.slice(2).trim())
    } else if (line.trim() === '') {
      flushList()
    } else {
      flushList()
      html += `<p>${renderInlineMarkdown(line.trim())}</p>`
    }
  }

  flushList()
  return html
}

function buildJsonLd(post) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    author: {
      '@type': 'Person',
      name: post.author,
    },
    datePublished: post.createdAt,
    url: `${SITE_URL}/blog/${post.slug}`,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/blog/${post.slug}`,
    },
    keywords: post.tags.join(', '),
    publisher: {
      '@type': 'Person',
      name: PERSON_NAME,
    },
    inLanguage: 'en',
    image: `${SITE_URL}/og-image.jpg`,
  }
}

function buildStaticArticle(post) {
  const publishedDate = new Date(post.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  return [
    '<main data-static-article="true">',
    '<article>',
    `<h1>${escapeHtml(post.title)}</h1>`,
    `<p>${escapeHtml(post.description)}</p>`,
    `<p>By ${escapeHtml(post.author)} · Published ${escapeHtml(publishedDate)}</p>`,
    `<div>${post.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join(' ')}</div>`,
    renderMarkdownHtml(post.content, post.title),
    '</article>',
    '</main>',
  ].join('')
}

function renderPage(html, page) {
  const url = `${SITE_URL}${page.path === '/' ? '/' : page.path}`
  let output = html

  output = replaceOnce(
    output,
    /<script type="application\/ld\+json" data-home-jsonld="true">[\s\S]*?<\/script>\s*/,
    '',
    'home-only ProfilePage JSON-LD'
  )
  output = replaceOnce(output, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`, 'title')
  output = replaceOnce(
    output,
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    'description'
  )
  output = replaceOnce(
    output,
    /<meta name="keywords" content="[^"]*"\s*\/?>/,
    `<meta name="keywords" content="${escapeHtml(page.keywords)}" />`,
    'keywords'
  )
  output = replaceOnce(
    output,
    /<meta name="robots" content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="${escapeHtml(page.robots)}" />`,
    'robots'
  )
  output = replaceOnce(
    output,
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    'canonical'
  )
  output = replaceOnce(
    output,
    /<meta property="og:type" content="[^"]*"\s*\/?>/,
    `<meta property="og:type" content="${escapeHtml(page.type)}" />`,
    'og:type'
  )
  output = replaceOnce(
    output,
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    'og:title'
  )
  output = replaceOnce(
    output,
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    'og:description'
  )
  output = replaceOnce(
    output,
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    'og:url'
  )
  output = replaceOnce(
    output,
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    'twitter:title'
  )
  output = replaceOnce(
    output,
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    'twitter:description'
  )

  if (page.imageAlt) {
    output = replaceOnce(
      output,
      /<meta property="og:image:alt" content="[^"]*"\s*\/?>/,
      `<meta property="og:image:alt" content="${escapeHtml(page.imageAlt)}" />`,
      'og:image:alt'
    )
    output = replaceOnce(
      output,
      /<meta name="twitter:image:alt" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:image:alt" content="${escapeHtml(page.imageAlt)}" />`,
      'twitter:image:alt'
    )
  }

  if (page.tags?.length) {
    const tags = page.tags
      .map(
        (tag) =>
          `    <meta property="article:tag" content="${escapeHtml(tag)}" data-seo-article="true" />`
      )
      .join('\n')
    if (!output.includes('</head>')) throw new Error('Could not find </head> in the built index.html')
    output = output.replace('</head>', `${tags}\n  </head>`)
  }

  if (page.publishedTime) {
    const articleMeta = [
      `    <meta property="article:published_time" content="${escapeHtml(page.publishedTime)}" data-seo-article="true" />`,
    ]
    if (page.modifiedTime) {
      articleMeta.push(
        `    <meta property="article:modified_time" content="${escapeHtml(page.modifiedTime)}" data-seo-article="true" />`
      )
    }
    if (!output.includes('</head>')) throw new Error('Could not find </head> in the built index.html')
    output = output.replace('</head>', `${articleMeta.join('\n')}\n  </head>`)
  }

  if (page.jsonLd) {
    const script = `    <script type="application/ld+json" data-seo-jsonld="true">${JSON.stringify(page.jsonLd)}</script>`
    if (!output.includes('</head>')) throw new Error('Could not find </head> in the built index.html')
    output = output.replace('</head>', `${script}\n  </head>`)
  }

  if (page.staticHtml) {
    if (!output.includes('<div id="root"></div>')) {
      throw new Error('Could not find root container in the built index.html')
    }
    output = output.replace('<div id="root"></div>', `<div id="root">${page.staticHtml}</div>`)
  }

  return output
}

const publishedPosts = await loadPublishedPosts()

const pages = [
  {
    file: 'blog.html',
    path: seo.routes.blog.path,
    title: seo.routes.blog.title,
    description: seo.routes.blog.description,
    keywords: seo.routes.blog.keywords,
    type: seo.routes.blog.type,
    robots: seo.routes.blog.robots,
    tags: [],
  },
  ...publishedPosts.map((post) => ({
    file: `blog/${post.slug}.html`,
    path: `/blog/${post.slug}`,
    title: `${post.title} — DURRAB. Journal`,
    description: post.description,
    keywords: `${post.tags.join(', ')}, DURRAB journal, Muhammad Durrab Rehan`,
    type: 'article',
    robots: 'index, follow, max-image-preview:large',
    imageAlt: `${post.title} — DURRAB. Journal`,
    tags: post.tags,
    publishedTime: post.createdAt,
    modifiedTime: post.createdAt,
    jsonLd: buildJsonLd(post),
    staticHtml: buildStaticArticle(post),
  })),
]

for (const page of pages) {
  const outputPath = join(dist, page.file)
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, renderPage(baseHtml, page), 'utf8')
}

const notFoundHtml = baseHtml
  .replace(/<script type="application\/ld\+json" data-home-jsonld="true">[\s\S]*?<\/script>\s*/, '')
  .replace(/<script type="application\/ld\+json" data-site-jsonld="true">[\s\S]*?<\/script>\s*/, '')
  .replace(/<title>[\s\S]*?<\/title>/, '<title>Page Not Found | DURRAB.</title>')
  .replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    '<meta name="description" content="The page you requested could not be found. Return to the DURRAB. portfolio." />'
  )
  .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, '<meta name="robots" content="noindex, nofollow" />')
  .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, '')
  .replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    '<meta property="og:title" content="Page Not Found | DURRAB." />'
  )
  .replace(
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    '<meta property="og:description" content="The page you requested could not be found. Return to the DURRAB. portfolio." />'
  )
  .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, '')
  .replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    '<meta name="twitter:title" content="Page Not Found | DURRAB." />'
  )
  .replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    '<meta name="twitter:description" content="The page you requested could not be found. Return to the DURRAB. portfolio." />'
  )
  .replace(
    /<meta property="og:image:alt" content="[^"]*"\s*\/?>/,
    '<meta property="og:image:alt" content="DURRAB. — Page Not Found" />'
  )
  .replace(
    /<meta name="twitter:image:alt" content="[^"]*"\s*\/?>/,
    '<meta name="twitter:image:alt" content="DURRAB. — Page Not Found" />'
  )

await writeFile(join(dist, '404.html'), notFoundHtml, 'utf8')

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  '  <url>',
  `    <loc>${escapeXml(SITE_URL)}/</loc>`,
  '    <changefreq>monthly</changefreq>',
  '    <priority>1.0</priority>',
  '  </url>',
  '  <url>',
  `    <loc>${escapeXml(SITE_URL)}/blog</loc>`,
  '    <changefreq>weekly</changefreq>',
  '    <priority>0.8</priority>',
  '  </url>',
  ...publishedPosts.map((post) =>
    [
      '  <url>',
      `    <loc>${escapeXml(SITE_URL)}/blog/${escapeXml(post.slug)}</loc>`,
      `    <lastmod>${escapeXml(post.createdAt)}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.6</priority>',
      '  </url>',
    ].join('\n')
  ),
  '</urlset>',
  '',
].join('\n')

await writeFile(join(dist, 'sitemap.xml'), sitemap, 'utf8')
await writeFile(join(publicDir, 'sitemap.xml'), sitemap, 'utf8')

console.log(`Generated static SEO pages: ${pages.map((page) => page.file).join(', ')}`)
console.log(`Generated sitemap entries: ${publishedPosts.length + 2}`)