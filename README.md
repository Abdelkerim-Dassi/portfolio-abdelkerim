# Abdelkerim Dassi — Portfolio

Personal portfolio site for Abdelkerim Dassi, AI Engineer & Data Scientist.
Live at [abdelkerimdassi.com](https://abdelkerimdassi.com).

## Stack

- Hand-written HTML / CSS / JS — no framework, no bundler
- A ~160-line Node build script (stdlib only, zero dependencies)
- Vercel serverless functions in `api/` (chatbot, comments, action counts)
- Hosted on Vercel, auto-deploys on push to `master`

## Layout

```
src/            the 13 pages you actually edit
partials/       nav, footer, head — shared across every page
assets/         css, js, fonts, images, og cards, vendored leaflet
api/            serverless functions (stay at the repo root)
build.mjs       src/ + partials/ -> dist/
dist/           build output, gitignored, what Vercel serves
```

## Local development

```bash
npm run build     # src/ + partials/ -> dist/
npm run preview   # build, then serve dist/ on localhost
npm run qa        # Playwright smoke suite (QA_BASE to point it somewhere)
```

There is a build step, so opening `src/index.html` directly will not work —
the `<!--#include ...-->` markers are only expanded by `build.mjs`.

## What the build does

1. **Expands `<!--#include name-->`** from `partials/`, so the nav and footer
   exist in exactly one place instead of being copy-pasted into every page.
2. **Stamps `/assets/*.css` and `*.js` with a content hash.** Those files are
   served `immutable, max-age=31536000`, so a hand-typed `?v=` that someone
   forgets to bump means visitors are stuck on a stale file forever.
3. **Generates `sitemap.xml`** from the pages that actually exist, with real
   `lastmod` dates.
4. **Generates `feed.xml`** from each post's `<time datetime="...">`, so the
   feed cannot drift from the posts.

Adding a page means dropping an `.html` file in `src/` — the sitemap picks it up
automatically. Adding a post additionally needs a `<time datetime="YYYY-MM-DD">`
in its `.blog-meta` line for the feed to include it.

## Environment

See `.env.example`. `OPENAI_API_KEY` and a linked Vercel KV store are what the
two API routes need; everything else has a default.

## Design system

"Detection" (Nov 2026): dark navy, bone text, amber detection boxes. The home
portrait gets three boxes that lock on at load, and project rows get the same
box on hover/focus. Tokens are at the top of `assets/styles.css` (dark and light
themes); there are no scroll-in reveal animations, on purpose.

- `Ctrl/⌘ K` (or `/`) opens a command palette built in `assets/main.js`. Add a
  page there when you add one to the site.
- Page changes use cross-document View Transitions (CSS only, no JS).
- Case-study charts are inline SVG themed by the `.chart` / `.ch-*` classes.

## Fonts

Self-hosted variable fonts in `assets/fonts/` (latin + latin-ext only):
Bricolage Grotesque for everything, JetBrains Mono for model-output labels and
code. The source `css2` URL is noted at the top of `assets/fonts/fonts.css`.

## Social cards

`node og.mjs` renders the 1200×630 Open Graph cards in `assets/og/` with
Playwright (fonts and portrait are inlined, no network needed). Edit the card
list in `og.mjs`; keep numbers identical to the pages.

## Structured data

Pages carry Person / ProfilePage / BlogPosting / Article / FAQPage JSON-LD by
hand. `build.mjs` adds a BreadcrumbList to every page except the two homes.

## Analytics

Two layers, no cookies, production host only:

- **Vercel Web Analytics** (visitors, pages, countries, referrers, devices).
  `partials/scripts.html` loads `/_vercel/insights/script.js`. The Hobby plan
  keeps 31 days; `vercel metrics vercel.analytics_pageview.count --since 30d`
  reads it from the CLI.
- **Action counts** in Vercel KV, kept forever, one hash per UTC day
  (`stats:day:YYYY-MM-DD`). `assets/main.js` sends clicks (email, LinkedIn,
  GitHub, Calendly, Qirat, chatbot, Ctrl+K, resume print, language switch) to
  `api/track.js`. `api/ask.js` and `api/comments.js` count questions, answers
  and comments server-side. The shared logic is in `api/_stats.js`; the
  allowed event names are its `EVENTS` set.
- **Reading them:** open `/stats` (noindex, not linked) and paste `ADMIN_TOKEN`.
  The same page has a "don't count my own visits" switch for your browsers.
  Pages with `<html data-no-track>` are never counted.
