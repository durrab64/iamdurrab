# DURRAB.

**Muhammad Durrab Rehan — Full Stack Developer**

A dark, editorial portfolio built around a responsive bento composition, selected work, a toolkit index, a journal, and a local admin demo.

- Live site: [https://iamdurrab.web.app](https://iamdurrab.web.app)
- Repository: [https://github.com/durrab64/iamdurrab](https://github.com/durrab64/iamdurrab)
- GitHub: [@durrab64](https://github.com/durrab64)
- LinkedIn: [Muhammad Durrab Rehan](https://www.linkedin.com/in/muhammad-durrab-rehan-07b334328/)

## Overview

DURRAB. is a single-page React portfolio with a deliberately art-directed responsive layout. The desktop view keeps an asymmetric 5/7 + 4/4/4 bento grid; tablet and mobile views preserve the composition with paired cards, nested panels, and a full-bleed project preview instead of collapsing into a plain stack.

The site includes:

- A rotating selected-work showcase with manual, keyboard, hover, and reduced-motion behavior
- A toolkit cloud with hover previews, click-to-pin, and category details
- About, contact, and identity cards with responsive nested blocks
- A journal with search, tag filtering, article pages, and likes
- A local admin demo for creating, editing, and deleting journal entries
- SEO metadata, JSON-LD, `robots.txt`, `sitemap.xml`, and an Open Graph image

## Tech Stack

- React 19
- TypeScript
- Vite 8
- Tailwind CSS v4
- Framer Motion
- React Router 7
- Lucide React
- Firebase Hosting

## Getting Started

```bash
npm install
npm run dev
```

The dev server prints the local URL (normally `http://localhost:5173`).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run oxlint |
| `npm run build` | Type-check, build to `dist`, and generate static SEO pages |
| `npm run preview` | Preview the production build locally |

## Routes

| Route | Description |
| --- | --- |
| `/` | Homepage and selected work |
| `/blog` | Journal index with search and tag filters |
| `/blog/:slug` | Journal entry |
| `/admin/login` | Local admin demo login |
| `/admin/*` | Local admin dashboard |
| `*` | Not-found page |

## SEO

- Unique titles, descriptions, canonicals, Open Graph tags, and Twitter card tags are managed per route.
- The homepage, journal index, public seed articles, and admin pages also have static metadata in their generated HTML for crawlers that do not execute JavaScript.
- Person, WebSite, and ProfilePage JSON-LD are included on the homepage. Blog entries add BlogPosting JSON-LD at runtime.
- `public/robots.txt` disallows `/admin` and points to the sitemap.
- `public/sitemap.xml` lists only public pages and seed journal entries.
- Admin responses receive an `X-Robots-Tag: noindex, nofollow` header from Firebase Hosting.
- The social preview image is `public/og-image.jpg` (1200 × 630).

The production canonical URL is `https://iamdurrab.web.app`. If a custom domain is added later, update `src/data/seo.json`, `index.html`, `public/robots.txt`, and `public/sitemap.xml` together.

## Deployment

The project is configured for Firebase Hosting:

- Firebase project: `iamdurrab`
- Hosting site: `iamdurrab`
- Hosting target: `portfolio`
- Public directory: `dist`

```bash
npm install
npm run build
firebase login
firebase use iamdurrab
firebase deploy --only hosting:portfolio
```

`firebase.json` includes:

- SPA rewrites so React Router routes work on direct navigation and refresh
- Static SEO pages for `/blog`, the public seed articles, and `/admin/login`
- Immutable caching for hashed Vite assets
- Short-lived caching for images
- `no-cache` for HTML
- Security headers for content sniffing, framing, referrers, permissions, and framing policy

## Admin Demo

The admin area is a local demonstration, not a production authentication system. Journal entries and the session are stored in `localStorage` in the current browser, so changes are not shared between visitors or devices. The demo credentials are intentionally shown on the login screen. Do not use this admin implementation for sensitive production content without replacing it with real authentication and server-side storage.

## Notes

- The contact form opens a pre-filled email draft to `mhdurrabrehan@gmail.com` via `mailto:`.
- Selected work links to the live MyTekken8Mains and Sledge Classroom sites. Deals on Wheels links to its source because its Vercel deployment is not currently functional.
- Journal seed dates are generated relative to the current date in the browser, so they are not used as `lastmod` values in the sitemap.
- The repository excludes `node_modules`, `dist`, environment files, service account keys, and other private credentials.
