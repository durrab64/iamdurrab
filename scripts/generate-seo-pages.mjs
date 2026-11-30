import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const root = process.cwd()
const dist = join(root, 'dist')
const seo = JSON.parse(await readFile(join(root, 'src', 'data', 'seo.json'), 'utf8'))
const baseHtml = await readFile(join(dist, 'index.html'), 'utf8')

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) {
    throw new Error(`Could not find ${label} in the built index.html`)
  }
  return html.replace(pattern, replacement)
}

function renderPage(html, page) {
  const url = `${seo.siteUrl}${page.path === '/' ? '/' : page.path}`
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

  return output
}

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
  {
    file: 'admin.html',
    path: seo.routes.admin.path,
    title: seo.routes.admin.title,
    description: seo.routes.admin.description,
    keywords: seo.routes.admin.keywords,
    type: seo.routes.admin.type,
    robots: seo.routes.admin.robots,
    tags: [],
  },
  {
    file: 'admin/login.html',
    path: seo.routes.adminLogin.path,
    title: seo.routes.adminLogin.title,
    description: seo.routes.adminLogin.description,
    keywords: seo.routes.adminLogin.keywords,
    type: seo.routes.adminLogin.type,
    robots: seo.routes.adminLogin.robots,
    tags: [],
  },
  ...seo.publicPosts.map((post) => ({
    file: `blog/${post.slug}.html`,
    path: `/blog/${post.slug}`,
    title: `${post.title} — DURRAB. Journal`,
    description: post.description,
    keywords: `${post.tags.join(', ')}, DURRAB journal, Muhammad Durrab Rehan`,
    type: 'article',
    robots: 'index, follow, max-image-preview:large',
    tags: post.tags,
  })),
]

for (const page of pages) {
  const outputPath = join(dist, page.file)
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, renderPage(baseHtml, page), 'utf8')
}

console.log(`Generated static SEO pages: ${pages.map((page) => page.file).join(', ')}`)
