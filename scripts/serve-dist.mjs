/**
 * Minimal local reproduction of the Firebase Hosting behavior this project
 * relies on: static files from `dist`, `cleanUrls`, `trailingSlash: false`,
 * the configured rewrites, and 404.html with a genuine 404 status.
 * Response headers are not emulated (they are verified against production).
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const portIndex = process.argv.indexOf('--port')
const PORT = portIndex !== -1 ? Number(process.argv[portIndex + 1]) : 4178
const root = process.cwd()
const firebase = JSON.parse(await readFile(join(root, 'firebase.json'), 'utf8'))
const hosting = firebase.hosting
const publicDir = resolve(root, hosting.public)
const rewrites = hosting.rewrites ?? []
const cleanUrls = hosting.cleanUrls === true
const trailingSlash = hosting.trailingSlash === true

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
}

async function fileAt(pathname) {
  const safe = normalize(pathname).replace(/^[/\\]+/, '')
  const file = join(publicDir, safe)
  if (!file.startsWith(publicDir)) return null
  try {
    const info = await stat(file)
    return info.isFile() ? file : null
  } catch {
    return null
  }
}

function redirect(res, location) {
  res.writeHead(301, { Location: location })
  res.end()
}

async function send(res, file, status, method) {
  const body = await readFile(file)
  res.writeHead(status, {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    'Content-Length': body.length,
  })
  res.end(method === 'HEAD' ? undefined : body)
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const pathname = decodeURIComponent(url.pathname)

    if (pathname !== '/') {
      if (pathname.endsWith('/index.html')) {
        return redirect(res, pathname.slice(0, -'index.html'.length) || '/')
      }
      if (cleanUrls && pathname.endsWith('.html')) {
        return redirect(res, pathname.slice(0, -'.html'.length) || '/')
      }
      if (!trailingSlash && pathname.endsWith('/')) {
        return redirect(res, pathname.replace(/\/+$/, ''))
      }
    }

    let file = null
    if (pathname === '/') {
      file = await fileAt('/index.html')
    }
    for (const rule of rewrites) {
      if (file || rule.source !== pathname) continue
      file = await fileAt(rule.destination)
    }
    if (!file) file = await fileAt(pathname)
    if (!file && cleanUrls && !extname(pathname)) file = await fileAt(`${pathname}.html`)

    if (!file) {
      const notFound = await fileAt('/404.html')
      if (!notFound) {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('Not found')
        return
      }
      return send(res, notFound, 404, req.method)
    }

    return send(res, file, 200, req.method)
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' })
    res.end('Internal error')
    console.error(error)
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Serving ${publicDir} at http://127.0.0.1:${PORT}`)
})
