/**
 * Production smoke test for the DURRAB portfolio.
 * Zero dependencies: `node scripts/smoke-prod.mjs`
 * Exits non-zero when a critical check fails.
 */
const BASE = 'https://iamdurrab.web.app'

const failures = []

function check(condition, label, detail = '') {
  if (condition) {
    console.log(`ok   ${label}`)
  } else {
    failures.push(label)
    console.log(`FAIL ${label}${detail ? ` - ${detail}` : ''}`)
  }
}

async function request(path, method = 'GET') {
  const response = await fetch(BASE + path, { method, redirect: 'follow' })
  const type = response.headers.get('content-type') ?? ''
  const body = method === 'GET' && (type.includes('text/html') || type.includes('xml') || type.includes('text/plain')) ? await response.text() : ''
  return { status: response.status, headers: response.headers, body }
}

const header = (headers, name) => headers.get(name) ?? ''

async function main() {
  const home = await request('/')

  // Routes
  const routes = [
    ['/', 200, home],
    ['/blog', 200],
    ['/blog/building-scalable-apis', 200],
    ['/blog/premium-ui-without-the-noise', 200],
    ['/blog/react-router-patterns', 200],
    ['/no-such-page', 404],
    ['/blog/no-such-article', 404],
    ['/sitemap.xml', 200],
    ['/robots.txt', 200],
  ]
  for (const [path, expected, cached] of routes) {
    const result = cached ?? (await request(path))
    check(result.status === expected, `${path} returns ${expected}`, `got ${result.status}`)
  }

  // Assets referenced by the homepage
  const assets = [...home.body.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1])
  check(assets.length >= 2, 'homepage references JS and CSS assets', `found ${assets.length}`)
  for (const asset of assets) {
    const result = await request(asset, 'HEAD')
    check(result.status === 200, `${asset} is reachable`, `got ${result.status}`)
  }

  const font = await request('/fonts/inter-v4.woff2', 'HEAD')
  check(font.status === 200, '/fonts/inter-v4.woff2 is reachable', `got ${font.status}`)
  const image = await request('/images/portrait-768.webp', 'HEAD')
  check(image.status === 200, '/images/portrait-768.webp is reachable', `got ${image.status}`)

  // Security headers
  check(header(home.headers, 'content-security-policy').includes("default-src 'self'"), 'Content-Security-Policy')
  check(header(home.headers, 'cross-origin-opener-policy') === 'same-origin', 'Cross-Origin-Opener-Policy')
  check(header(home.headers, 'x-frame-options') === 'DENY', 'X-Frame-Options')
  check(header(home.headers, 'strict-transport-security').includes('max-age='), 'Strict-Transport-Security')
  check(header(home.headers, 'x-content-type-options') === 'nosniff', 'X-Content-Type-Options')
  check(header(home.headers, 'referrer-policy').length > 0, 'Referrer-Policy')

  // Cache headers
  check(header(home.headers, 'cache-control') === 'no-cache', 'HTML is no-cache', header(home.headers, 'cache-control'))
  if (assets.length) {
    const jsAsset = await request(assets[0], 'HEAD')
    check(/max-age=31536000/.test(header(jsAsset.headers, 'cache-control')) && /immutable/.test(header(jsAsset.headers, 'cache-control')), 'hashed assets are cached for a year', header(jsAsset.headers, 'cache-control'))
  }
  check(/max-age=31536000/.test(header(font.headers, 'cache-control')) && /immutable/.test(header(font.headers, 'cache-control')), 'fonts are cached for a year', header(font.headers, 'cache-control'))
  check(/max-age=2592000/.test(header(image.headers, 'cache-control')), 'images are cached for 30 days', header(image.headers, 'cache-control'))

  // Metadata on the 404 response
  const notFound = await request('/blog/no-such-article')
  const robots = (notFound.body.match(/<meta name="robots" content="([^"]*)"/) ?? [])[1] ?? ''
  check(notFound.status === 404, '404 page returns HTTP 404')
  check(/noindex/.test(robots) && /nofollow/.test(robots), '404 page is noindex, nofollow', robots)
  check(!/<link rel="canonical"/.test(notFound.body), '404 page has no canonical')
  check(!/data-site-jsonld/.test(notFound.body) && !/"@type"\s*:\s*"Person"/.test(notFound.body), '404 page has no homepage JSON-LD')

  console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll production smoke checks passed.')
  if (failures.length) process.exitCode = 1
}

main().catch((error) => {
  console.error(`Smoke test could not complete: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
