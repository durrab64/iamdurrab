---
id: "3"
slug: "react-router-patterns"
title: "Routing patterns for SPAs"
excerpt: "A practical guide to structuring routes, layouts, and protected admin areas in React Router."
author: "Muhammad Durrab Rehan"
createdAt: "2026-11-18T03:43:34.165Z"
tags: ["React", "Routing"]
likes: 8
liked: false
published: true
---

# Routing patterns for SPAs

Keep routes flat, layouts nested, and guards explicit.

- Public layout for marketing pages.
- Admin layout behind an auth guard.
- 404 as a real page, not an afterthought.

## Flat routes, nested layouts

A route table is easiest to maintain when the paths are flat and the nesting lives in the element tree. Instead of building deep URL hierarchies, list each path once and let layout routes wrap the pages that share chrome:

- `/` and `/blog` share the public layout.
- `/admin` and `/admin/users` share the admin layout.
- `/admin/login` sits outside the admin layout, because it must render without the sidebar.

Flat paths keep the table greppable: one line per URL. Layout routes keep composition declarative: the shell (header, sidebar, footer) is written once and rendered through an outlet. Mixing the two concerns - nesting paths just to nest markup - produces URLs nobody asked for and layouts that are hard to reuse.

## Layouts are the composition layer

A layout route renders shared structure plus an outlet for its children. That outlet is where the page appears, and it is also where the interesting decisions live:

- Scroll restoration belongs to the layout, not each page.
- Global error and loading boundaries belong above the outlet.
- Per-section chrome (admin sidebar, marketing header) belongs to the layout that owns it.

If two pages need different chrome, give them different layouts instead of conditionally rendering the shell inside each page. Conditional shells are the usual source of "the header flickers when I navigate" bugs.

## Guards belong at the edge of a branch

Wrap the layout that needs protection, not every leaf route:

- A `RequireAuth` element around the admin layout protects every nested page at once.
- Redirect to the login page with the attempted location in state, so login can send the user back where they were going.
- Render a pending state while authentication resolves, instead of flashing the login page for a user who is already signed in.

And remember what a client-side guard is: a user-experience device. Anyone can edit JavaScript in the browser, so the server must enforce authorization on every request. The router decides what to show; the API decides what is allowed.

## 404 is a real page

A splat route (`*`) catches everything unmatched and should render a proper not-found page, not a redirect to the home page. Redirecting hides broken links and makes every typo look like the index.

Keep the requested URL in the address bar, set a `noindex` robots directive, and - where the host allows it - return a genuine 404 status. Many static hosts serve the SPA shell with a 200 for unknown paths unless you configure a 404 document; that turns every missing page into an indexable soft 404. Configure the host's fallback explicitly and verify the status code with a command-line request, not just the rendered page.

## Lazy routes and Suspense boundaries

Split at the route level with dynamic imports, but place the Suspense boundary thoughtfully:

- Wrap the outlet inside the layout, so navigating does not unmount the header and footer.
- Avoid a boundary around the whole app, or a slow chunk blanks the entire screen.
- A small fallback that reserves space beats a spinner that shifts the layout when content arrives.

Preloading on intent - hovering or focusing a link - hides most of the latency without prefetching everything up front.

## Links, history and scroll

Use the router's link component for internal navigation and a real anchor for external URLs, hashes and mailto links. For redirects use `replace` so the back button does not bounce the user into a loop.

Then handle the details that make navigation feel finished: scroll to the top on pathname changes, keep the position for hash targets, and move focus to the new page heading after navigation so keyboard and screen-reader users are not left at the bottom of the previous page. A visible focus ring is part of the design system, not an optional extra - the same restraint that makes an interface feel [premium](/blog/premium-ui-without-the-noise) applies to its focus states.

## A route table you can read

The test of a routing setup is whether a new developer can answer three questions quickly: what URLs exist, what chrome each one renders, and where access is checked. Flat paths, layout routes, branch-level guards and a first-class 404 answer all three.

Simple wins.
