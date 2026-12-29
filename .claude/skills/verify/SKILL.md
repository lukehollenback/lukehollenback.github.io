---
name: verify
description: How to build, test, and look at a change to this site. Read before verifying any change.
---

# Verify

1. `npm ci`, then `npm test` → builds the site against `tests/fixtures/` and asserts on the output. A new fixture entry must be added to `ENTRY_PAGES` (and `REDIRECT_PAGES` for a project) in `tests/site.test.ts`.
2. `npm run check` → type-checks. Run it, the tests, and the build one after another, never at once: they share Astro's content cache, so in parallel the fixture site picks up the real entries and dozens of tests fail.
3. `npm run build` with `PUBLIC_CONTACT_ENDPOINT` set to any URL → builds the real content. It fails without the variable on purpose (spec C1), and a failed build leaves no pages in `dist/`.
4. `npx astro preview --port 4323` → serves `dist/`. Look at changed pages at desktop and phone widths, in light and dark.
