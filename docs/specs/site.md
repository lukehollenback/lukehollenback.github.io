# Spec — lukehollenback.me

The site began as a Claude Design prototype. The prototype and its handoff notes were removed
once the rebuild shipped (they remain in git history before this change); this spec and the
site itself are now the source of truth for copy and design.

## Architecture

- Astro, static output, hosted on GitHub Pages (custom domain via `public/CNAME`, deployed by
  `.github/workflows/deploy.yml`). There is no backend. No UI framework. Client JavaScript only
  for: theme toggle, tag filter, contact form submission.
- `site` is `https://lukehollenback.me`. `build.format: 'file'` with `trailingSlash: 'never'`
  → canonical URLs have no trailing slash (`/bio`, not `/bio/`).
- Shared content that appears on more than one page (services, site constants) lives in
  `src/data/`. Page-only copy lives in the page.
- Schibsted Grotesk is self-hosted (`@fontsource-variable/schibsted-grotesk`) → no third-party
  font request.

## Routes

| Route | Page | `h1` |
|---|---|---|
| `/` | Home | I've shipped enough to know what to cut. |
| `/bio` | Bio + résumé + patent filings | I like problems bigger than code. |
| `/services` | Services | Three ways I work with you. |
| `/writing` | Article index with tag filter | I only write about what I've shipped. |
| `/writing/:slug` | Article | Article title |
| `/projects` | Project index with tag filter | Things I built to see if I could. |
| `/projects/:slug` | Project | Project title |
| `/contact` | Contact form | What are you stuck on? |
| `/404` | Not found | — |

- **R1.** Every route above is emitted as a static HTML file.
- **R2.** Every page has exactly one `h1`.
- **R3.** Header nav links to `/bio`, `/services`, `/writing`, `/projects`, `/contact`; the wordmark links to
  `/`. The link for the current section carries `aria-current="page"` (`/writing/:slug` marks
  Writing, `/projects/:slug` marks Projects).
- **R4.** No `href="#..."` route links remain from the prototype.

## Design tokens and theming

- **T1.** Every color is a CSS custom property defined once in `src/styles/tokens.css` using
  `light-dark(<light>, <dark>)`. No component hard-codes an `oklch()` value.
- **T2.** `:root` declares `color-scheme: light dark` → system preference is the default, with or
  without JavaScript. `[data-theme="light"]` and `[data-theme="dark"]` blocks pin the scheme.
- **T3.** The toggle flips what the visitor currently sees and pins it to `localStorage` under
  `lh-theme` (`light` | `dark`). Any other stored value is ignored.
- **T4.** The stored theme is applied by an inline script in `<head>` before first paint → no
  flash of the wrong theme.
- **T5.** The toggle shows a moon icon with label 'Switch to dark' in light mode and a sun icon with
  label 'Switch to light' in dark mode. Both are inline SVG: iOS renders the `☀` character as a
  color emoji. It is hidden until JavaScript runs.
- **T11.** A pill button followed by a companion (`.action-row`) never wraps by accident. Where the
  pair stops fitting: a companion that repeats the nav (home's 'Check my Experience') is hidden,
  so a phone shows one clear action; a companion that reassures (the reply note on services)
  stacks under the button, indented by the button's inline padding so it aligns with the label.
- **T12.** The theme toggle is optically centered on the nav text, not on the link boxes (which
  are taller than their text because of the underline padding). When the nav wraps onto its own
  row, it spans the full width and the toggle moves up to the right end of the wordmark row. The
  five links fit a 320px screen on one row.
- **T14.** Hover colors on controls that stay on the page (theme toggle, pill buttons) apply only
  under `@media (hover: hover)`. Touch screens keep `:hover` after a tap, which would leave them
  looking stuck.
- **T13.** Two hairlines never stack. On home in its single-column layout the services list sits
  just above the footer's hairline, so the list drops its outer hairlines there (the ones between
  items stay) and is vertically centered between the button and the footer.
- **T6.** The fading hairline is one utility (`.hairline-top` / `.hairline-bottom`) backed by one
  `--hairline-gradient` token. No element uses a plain border as a section divider.
- **T7.** The bio carries exactly four `.highlight` statements (2.5px stroke,
  `box-decoration-break: clone`).
- **T8.** Pill button (`.button`), tag chip (`.chip`), page shell padding (`--shell-pad`), and the
  heading scale are shared classes/tokens, not repeated declarations.
- **T9.** `text-wrap: pretty` applies to every heading and body paragraph.
- **T10.** `prefers-reduced-motion: reduce` disables transitions.

Token consolidation: the prototype used ~15 near-identical grays. They collapse to `--ink`,
`--prose`, `--body`, `--body-soft`, `--subtle`, `--muted`. Differences of ≤0.02 lightness were
merged; contrast stays ≥4.5:1 for body text in both schemes.

## SEO and metadata

- **S1.** Every page has its own `<title>` and `<meta name="description">`; no two non-article
  pages share either.
- **S2.** Every page has `<link rel="canonical">`, Open Graph (`og:title`, `og:description`,
  `og:url`, `og:type`, `og:site_name`) and Twitter (`twitter:card`, `twitter:title`,
  `twitter:description`) tags. Articles use `og:type=article` with
  `article:published_time`.
- **S3.** Structured data → see Discovery (D1, D2).
- **S6.** Every page declares its language twice: `<html lang>` for browsers and assistive tech,
  and a `content-language` meta, which Bing's crawler looks for specifically.
- **S4.** The build emits `sitemap-index.xml` (pointing at `sitemap-0.xml`) and a `robots.txt`
  that references it. The sitemap lists exactly the pages that are indexable and their own
  canonical: `/404` and cross-posted articles are left out, because a sitemap entry is itself a
  canonical signal and would contradict S5. It is generated from the same data as the pages, so
  a new route must be added to it on purpose; the tests catch one that is missing.
- **S5.** A cross-posted article (`sourceUrl` set) sets its canonical URL to `sourceUrl`, so the
  original keeps the search credit. A project keeps its own canonical URL: its source is a
  different thing (a repo, a store page), not another copy of the same text.

## Discovery

The site has to be easy to find and easy to read for search engines, link unfurlers, and AI
agents. Everything here is generated at build time from the same data the pages render.

- **D1.** All structured data on a page is one JSON-LD `@graph`. `Person` (`/#person`) and
  `WebSite` (`/#website`) appear on every page with stable `@id`s, and every other node refers to
  them by `@id` rather than repeating them. `Person` carries `url`, `email`, `jobTitle`,
  `worksFor`, `alumniOf`, `knowsAbout`, `address`, and `sameAs`.
- **D2.** Page-specific nodes: `/bio` adds `ProfilePage` (`mainEntity` → person); `/services` adds
  one `Service` per service (`provider` → person); `/writing` and `/projects` each add an
  `ItemList` of the entries they list (W12);
  an article adds `BlogPosting` and a project adds `CreativeWork`, both with `author` → person
  and, when `sourceUrl` is set, `isBasedOn` (article) or `sameAs` (project). Every page except
  home adds a `BreadcrumbList`.
- **D3.** Every page sets `og:image` (1200×630, with width, height, and alt), uses
  `twitter:card=summary_large_image`, names its `author`, and sets
  `robots=index, follow, max-image-preview:large, max-snippet:-1`. `/404` is `noindex`.
  The image is rendered from `scripts/og-image.html` by `scripts/generate-og-image.mjs`.
- **D4.** `/llms.txt` follows the llmstxt.org shape: H1 name, blockquote summary, then link
  sections for pages, articles, and listed projects (W12). Article and project links point at Markdown.
- **D5.** `/llms-full.txt` is the whole site as plain Markdown: bio, résumé, patent filings,
  services, and every published entry in full.
- **D6.** Every published entry is also served as Markdown at `/writing/:slug.md`, and its HTML
  page links to it with `<link rel="alternate" type="text/markdown">`. Images become
  `[Image: alt text]` so the text stands alone.
- **D7.** `/rss.xml` lists every published article (projects are not posts), newest first, and
  every page links to it with
  `<link rel="alternate" type="application/rss+xml">`.
- **D8.** `robots.txt` allows everything and names the major AI crawlers explicitly, so the
  intent survives any future tightening of the wildcard rule.
- **D9.** After a successful deploy the workflow submits every sitemap URL to IndexNow. The key
  is public by design: `public/<key>.txt` must contain the key the workflow sends. A failed
  submission never fails the deploy.
- **D10.** The primary font file is preloaded and stylesheets are inlined, so first paint needs
  no render-blocking request.
- **D11.** Footer profile links carry `rel="me"`.
- **D12.** Bio, résumé, patents, and services live in `src/data/` and are rendered from there by
  both the pages and the text endpoints, so the two cannot disagree.
- **D13.** Service body and deliverable text may carry inline links. The page renders them as
  anchors (external ones open in a new tab with `rel="noopener"`, as article links do), the text
  endpoints render them as Markdown links with absolute URLs, and structured data carries the
  plain text with the link words kept in place.

## Writing and projects

Two collections share one pipeline: Obsidian → git → static build. Articles are Markdown files
in `content/writing/`; personal projects are Markdown files in `content/projects/` (open either
folder as, or inside, an Obsidian vault). The directories can be overridden with the
`WRITING_DIR` and `PROJECTS_DIR` env vars; the tests use these to build against fixtures.

Files are named `yyyy-mm-dd-slug.md` so they sort by date in Obsidian and file managers. The date
prefix is not part of the URL: `2020-08-17-goose.md` is served at `/projects/goose`.

Front-matter: `title` (required), `date` (required), `summary` (required), `tags` (list,
default empty), `sourceUrl` (optional URL), `sourceName` (optional), `links` (optional
list of `label`, `name`, `url`, see W15), `draft` (optional), `unlisted` (optional, see W12).

Images live in the collection's `assets/` folder and are referenced relatively
(`./assets/name.png`), which resolves in both Obsidian and the build. The build emits optimized
copies.

The folder an entry lives in is the only thing that makes it a project. It decides the URL
(`/writing/:slug` or `/projects/:slug`), which index lists it, the source card label (W4), and
whether `sourceUrl` moves the canonical URL (S5). There is no tag or field to keep in sync.

Every project has the same shape: a one-line `summary`, a `sourceUrl` for its primary home (shown
in the same source card as a cross-post), an optional body that never repeats the summary (usually a
line or two, longer when there is a story worth telling), then screenshots. Secondary links (a second repo, an App Store page) go in `links`, not the body.
Card labels are in Title Case.

- **W1.** Invalid or missing required front-matter fails the build.
- **W2.** Each index lists its entries newest first with date ('Aug 2026'), title, summary, tags.
- **W3.** Read time is computed from the body at 230 words per minute, minimum 1 → 'Aug 2026 ·
  7 min read'. Projects show the date only; a read time on a two-line entry is noise.
- **W4.** `sourceUrl` gives an entry a source: the index shows '↗ {sourceName}' and the entry shows
  the source card linking to `sourceUrl`. The card is labelled 'First Published At' for an
  article and 'Project Home' for a project. `sourceName` defaults to the URL's host without `www.`.
- **W5.** Tag chips are the union of that index's tags in first-seen order, preceded by '∞'
  ('All writing' / 'All projects'). Chips are buttons with `aria-pressed`; selecting one hides
  non-matching entries and updates the 'N piece(s)' / 'N project(s)' count. Without JavaScript all
  entries stay visible.
- **W6.** `draft: true` entries are excluded from production builds.
- **W9.** A file without a `yyyy-mm-dd-` prefix, or whose prefix differs from its front-matter
  `date`, fails the build with a message naming the file. The front-matter date stays because
  Obsidian properties read it; the check keeps the two from drifting.
- **W10.** External links in a Markdown body open in a new tab (`target="_blank"`,
  `rel="noopener"`). Links within the site do not.
- **W11.** Projects lived at `/writing/:slug` until 2026-09-29 and those URLs were submitted to
  search engines, so every project slug keeps a page at `/writing/:slug` that redirects (meta
  refresh) to `/projects/:slug`. Redirect pages are not in the sitemap.
- **W12.** The projects index is a selection, not an archive. `unlisted: true` leaves an entry out of
  its index, its tag chips and count, the `ItemList`, and `/llms.txt`. Its page, Markdown copy, old
  redirect (W11), sitemap entry, and `/llms-full.txt` text all stay, because those URLs are already
  in search engines. Unlisting is preferred over deleting for that reason.
- **W13.** The last row of the projects index links to the GitHub profile, for everything not listed.
  It sits on the entry grid and hovers like an entry, with 'Ongoing' in its date column and the
  title 'Everything else...'. It is not an entry: the tag filter never hides it and the count below it never includes it.
- **W14.** A project row shows thumbnails of the first two images in the entry's body, cropped to one
  size. They sit at the right of the row, or under the text where they don't fit. They are taken from
  the body, so there is no field to maintain. They carry an empty `alt`, because the row is one link and
  its text already names the project. Articles show none.
- **W15.** Each item in `links` adds a card beside the source card, in order, with its own label. Cards
  share a row and wrap when they don't fit. The index row still names only the source, and the Markdown
  copy lists every link.
- **W7.** With no entries an index renders the heading, intro, and '0 pieces' / '0 projects'; no
  chips.
- **W8.** The fabricated prototype articles are not shipped.

## Contact

GitHub Pages cannot receive a POST, so the form submits to a hosted form service (Formspree
request shape), which owns server-side validation, spam filtering, and delivery.

- **C1.** `PUBLIC_CONTACT_ENDPOINT` is required; the build fails without it.
- **C2.** The form's `action` is the endpoint and `method` is `post` → it works without
  JavaScript. Fields: `name`, `email`, `topic`, `message`; `name`, `email`, `message` are
  `required`. A visually hidden `_gotcha` honeypot is included.
- **C3.** With JavaScript the form submits via `fetch` with `Accept: application/json`. On
  success it resets and shows 'Thanks — I'll be in touch.' in the `role="status"` element. On
  failure it keeps the visitor's input and shows an error that points at the email address.
- **C4.** The Send button is disabled while a submission is in flight.

## Accessibility

- **A1.** A 'Skip to content' link is the first focusable element and targets `<main id="main">`.
- **A2.** `:focus-visible` rings on all interactive elements.
- **A3.** Header nav links, theme toggle, and footer links have a ≥44px hit area, provided by
  an invisible centered pseudo-element (`.hit-area`) so the visual layout matches the prototype.
- **A4.** `<html lang="en">`.

## Icons

- **I1.** Every page links `/favicon.ico` (Safari and legacy browsers ignore SVG icons),
  `/favicon.svg`, and `/apple-touch-icon.png`, and the build emits all three. The rasters are
  generated from the SVG by `scripts/generate-favicons.mjs`.

## Copy

Page copy was edited hard in the prototype and carried over verbatim. Treat it as deliberate:
change it on purpose, not in passing. Functional strings (skip link, 404, form error, per-page
meta descriptions) are kept minimal.

## Deferred

- Work page (one entry per system built). Not in this iteration.
- A headshot. `Person` has no `image` until there is one to use.
- Obsidian-only syntax (wikilinks, `![[embeds]]`). Articles use standard Markdown.
