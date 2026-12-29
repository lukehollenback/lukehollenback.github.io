import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, type HTMLElement } from 'node-html-parser';
import { describe, expect, test } from 'vitest';
import { CONTACT_ENDPOINT } from './build-fixture-sites';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const siteDir = join(projectRoot, '.test-dist/with-articles');
const emptySiteDir = join(projectRoot, '.test-dist/no-articles');

const STATIC_PAGES = ['index', 'bio', 'services', 'writing', 'projects', 'contact', '404'];
const ENTRY_PAGES = ['writing/cross-posted-piece', 'writing/original-piece', 'projects/fixture-project', 'projects/retired-project'];
/** Old project URLs that redirect to /projects (W11). */
const REDIRECT_PAGES = ['writing/fixture-project', 'writing/retired-project'];
const ALL_PAGES = [...STATIC_PAGES, ...ENTRY_PAGES];

function page(name: string, dir = siteDir): HTMLElement {
  return parse(readFileSync(join(dir, `${name}.html`), 'utf8'));
}

function meta(doc: HTMLElement, key: string): string | undefined {
  const tag = doc.querySelector(`meta[name="${key}"]`) ?? doc.querySelector(`meta[property="${key}"]`);
  return tag?.getAttribute('content');
}

type JsonLdNode = Record<string, any>;

function jsonLdGraph(doc: HTMLElement): JsonLdNode[] {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  expect(scripts).toHaveLength(1);
  return JSON.parse(scripts[0].textContent)['@graph'];
}

function jsonLdNode(doc: HTMLElement, type: string): JsonLdNode | undefined {
  return jsonLdGraph(doc).find((node) => node['@type'] === type);
}

function siteFile(path: string): string {
  return readFileSync(join(siteDir, path), 'utf8');
}

const PERSON_ID = 'https://lukehollenback.me/#person';
const REINVENT_RECORDING = 'https://www.youtube.com/watch?v=BlBWQHAF_Ss';

describe('routes', () => {
  test.each(ALL_PAGES)('emits %s as a static file (R1)', (name) => {
    expect(existsSync(join(siteDir, `${name}.html`))).toBe(true);
  });

  test.each(ALL_PAGES)('%s has exactly one h1 (R2)', (name) => {
    expect(page(name).querySelectorAll('h1')).toHaveLength(1);
  });

  test('h1 copy matches the prototype (R2)', () => {
    const headings = Object.fromEntries(
      STATIC_PAGES.filter((name) => name !== '404').map((name) => [name, page(name).querySelector('h1')?.text.trim()]),
    );
    expect(headings).toEqual({
      index: "I've shipped enough to know what to cut.",
      bio: 'I like problems bigger than code.',
      services: 'Three ways I work with you.',
      writing: "I only write about what I've shipped.",
      projects: 'Things I built to see if I could.',
      contact: 'What are you stuck on?',
    });
  });

  test('header nav links to real routes and the wordmark links home (R3)', () => {
    const header = page('index').querySelector('header');
    const hrefs = header?.querySelectorAll('a').map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/', '/bio', '/services', '/writing', '/projects', '/contact']);
  });

  test.each([
    ['bio', '/bio'],
    ['writing', '/writing'],
    ['writing/original-piece', '/writing'],
    ['projects/fixture-project', '/projects'],
  ])('%s marks its section as the current page (R3)', (name, href) => {
    const current = page(name).querySelectorAll('header nav a[aria-current="page"]');
    expect(current.map((link) => link.getAttribute('href'))).toEqual([href]);
  });

  test('home marks no nav section as current (R3)', () => {
    expect(page('index').querySelectorAll('header nav a[aria-current]')).toHaveLength(0);
  });

  test.each(ALL_PAGES)('%s has no hash route links left over from the prototype (R4)', (name) => {
    const hashLinks = page(name)
      .querySelectorAll('a')
      .filter((link) => link.getAttribute('href')?.startsWith('#') && link.getAttribute('href') !== '#main');
    expect(hashLinks).toHaveLength(0);
  });
});

describe('theming', () => {
  test('no page or component hard-codes a color outside the token file (T1)', () => {
    const sourceFiles = readdirSync(join(projectRoot, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(astro|css|ts)$/.test(file))
      .filter((file) => !file.endsWith('tokens.css'));
    const offenders = sourceFiles.filter((file) => /oklch\(|#[0-9a-f]{3,8}\b|rgb\(/i.test(readFileSync(join(projectRoot, 'src', file), 'utf8')));
    expect(offenders).toEqual([]);
  });

  test('stored theme is applied by an inline head script before first paint (T4)', () => {
    const inlineScripts = page('index').querySelectorAll('head script:not([src]):not([type])');
    expect(inlineScripts.some((script) => script.textContent.includes('lh-theme'))).toBe(true);
  });

  test('theme toggle is hidden until JavaScript runs (T5)', () => {
    const toggle = page('index').querySelector('[data-theme-toggle]');
    expect(toggle?.hasAttribute('hidden')).toBe(true);
  });

  test('theme toggle icons are inline SVG, never emoji-prone characters (T5)', () => {
    const toggle = page('index').querySelector('[data-theme-toggle]');
    expect(toggle?.querySelectorAll('svg')).toHaveLength(2);
    expect(toggle?.text.trim()).toBe('');
  });

  test('bio carries exactly four highlighted statements (T7)', () => {
    expect(page('bio').querySelectorAll('.highlight')).toHaveLength(4);
  });
});

describe('metadata', () => {
  test('static pages have unique titles and descriptions (S1)', () => {
    const titles = STATIC_PAGES.map((name) => page(name).querySelector('title')?.text);
    const descriptions = STATIC_PAGES.map((name) => meta(page(name), 'description'));
    expect(new Set(titles).size).toBe(STATIC_PAGES.length);
    expect(new Set(descriptions).size).toBe(STATIC_PAGES.length);
    expect([...titles, ...descriptions].every((value) => value && value.length > 0)).toBe(true);
  });

  test.each(ALL_PAGES)('%s has canonical, Open Graph, and Twitter tags (S2)', (name) => {
    const doc = page(name);
    const required = ['og:title', 'og:description', 'og:url', 'og:type', 'og:site_name', 'twitter:card', 'twitter:title', 'twitter:description'];
    expect(required.filter((key) => !meta(doc, key))).toEqual([]);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(/^https:\/\//);
  });

  test('canonical URLs have no trailing slash or .html suffix (S2)', () => {
    expect(page('bio').querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://lukehollenback.me/bio');
  });

  test('articles are typed as articles with a published time (S2)', () => {
    const doc = page('writing/original-piece');
    expect(meta(doc, 'og:type')).toBe('article');
    expect(meta(doc, 'article:published_time')).toBe('2026-03-02T00:00:00.000Z');
  });

  test('build emits a sitemap index that points at the sitemap, and robots.txt points at the index (S4)', () => {
    expect(siteFile('sitemap-index.xml')).toContain('<loc>https://lukehollenback.me/sitemap-0.xml</loc>');
    expect(readFileSync(join(siteDir, 'robots.txt'), 'utf8')).toContain('Sitemap: https://lukehollenback.me/sitemap-index.xml');
  });

  test('the sitemap lists exactly the pages that are indexable and their own canonical (S4)', () => {
    const listed = [...siteFile('sitemap-0.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort();
    const selfCanonical = ALL_PAGES.map((name) => page(name))
      .filter((doc) => meta(doc, 'robots') !== 'noindex')
      .map((doc) => doc.querySelector('link[rel="canonical"]')?.getAttribute('href'))
      .filter((href) => href?.startsWith('https://lukehollenback.me/'))
      .sort();
    expect(listed).toEqual(selfCanonical);
    expect(listed).not.toContain('https://lukehollenback.me/writing/cross-posted-piece');
    expect(listed).not.toContain('https://lukehollenback.me/404');
  });

  test('every page the build emits is covered by the sitemap check (S4)', () => {
    const builtPages = readdirSync(siteDir, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.html'))
      .map((file) => file.replace(/\.html$/, ''))
      .sort();
    expect(builtPages).toEqual([...ALL_PAGES, ...REDIRECT_PAGES].sort());
  });

  test('a project keeps its own canonical URL (S5)', () => {
    const canonical = page('projects/fixture-project').querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute('href')).toBe('https://lukehollenback.me/projects/fixture-project');
  });

  test('a cross-post points its canonical URL at the original (S5)', () => {
    const canonical = page('writing/cross-posted-piece').querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute('href')).toBe('https://www.example.com/original-piece');
  });
});

describe('writing', () => {
  test('index lists published articles newest first (W2, W6)', () => {
    const titles = page('writing').querySelectorAll('[data-entry] h2').map((heading) => heading.text.trim());
    expect(titles).toEqual(['A cross-posted fixture piece', 'An original fixture piece']);
  });

  test('index shows month and year for each article (W2)', () => {
    const dates = page('writing').querySelectorAll('[data-entry] time').map((time) => time.text.trim());
    expect(dates).toEqual(['Aug 2026', 'Mar 2026']);
  });

  test('article shows date and computed read time (W3)', () => {
    expect(page('writing/original-piece').querySelector('.article-meta')?.text.trim()).toBe('Mar 2026 · 1 min read');
  });

  test('a cross-post is marked on the index and carries the source card (W4)', () => {
    const indexEntry = page('writing').querySelector('[data-entry]');
    const card = page('writing/cross-posted-piece').querySelector('.source-card');
    expect(indexEntry?.text).toContain('↗ example.com');
    expect(card?.getAttribute('href')).toBe('https://www.example.com/original-piece');
    expect(card?.text).toContain('First Published At');
  });

  test('a project uses the same source card, labelled as its home (W4)', () => {
    const indexEntry = page('projects').querySelector('[data-entry]');
    const card = page('projects/fixture-project').querySelector('.source-card');
    expect(indexEntry?.text).toContain('↗ GitHub');
    expect(card?.getAttribute('href')).toBe('https://github.com/example/fixture-project');
    expect(card?.text).toContain('Project Home');
    expect(card?.text).not.toContain('First Published At');
  });

  test('a project shows its date without a read time (W3)', () => {
    expect(page('projects/fixture-project').querySelector('.article-meta')?.text.trim()).toBe('Nov 2025');
  });

  test('an original article has no source card (W4)', () => {
    expect(page('writing/original-piece').querySelector('.source-card')).toBeNull();
  });

  test('tag chips are pressable buttons in first-seen order, led by the all chip (W5)', () => {
    const chips = page('writing').querySelectorAll('button.chip');
    expect(chips.map((chip) => chip.text.trim())).toEqual(['∞', 'ai', 'product', 'leadership']);
    expect(chips.map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false']);
    expect(chips[0].getAttribute('aria-label')).toBe('All writing');
  });

  test('the projects index has its own chips, all-label, and count noun (W5)', () => {
    const doc = page('projects');
    expect(doc.querySelectorAll('button.chip').map((chip) => chip.text.trim())).toEqual(['∞', 'games']);
    expect(doc.querySelector('button.chip')?.getAttribute('aria-label')).toBe('All projects');
    expect(doc.querySelector('[data-entry-count]')?.text.trim()).toBe('1 project');
  });

  test('an unlisted project keeps its page but is left off the index, its chips, and its count (W12)', () => {
    const doc = page('projects');
    expect(existsSync(join(siteDir, 'projects/retired-project.html'))).toBe(true);
    expect(doc.querySelectorAll('[data-entry]').map((entry) => entry.getAttribute('href'))).toEqual(['/projects/fixture-project']);
    expect(doc.querySelectorAll('button.chip').map((chip) => chip.text.trim())).not.toContain('retired');
    expect(JSON.stringify(jsonLdNode(doc, 'ItemList'))).not.toContain('retired-project');
  });

  test('an unlisted project is left out of llms.txt but kept in the sitemap and llms-full.txt (W12)', () => {
    expect(siteFile('llms.txt')).not.toContain('retired-project');
    expect(siteFile('sitemap-0.xml')).toContain('https://lukehollenback.me/projects/retired-project');
    expect(siteFile('llms-full.txt')).toContain('A retired fixture project');
  });

  test('the projects index ends in a GitHub row that is not counted as an entry (W13)', () => {
    const row = page('projects').querySelector('[data-more-projects]');
    expect(row?.getAttribute('href')).toBe('https://github.com/lukehollenback');
    expect(row?.querySelector('h2')?.text.trim()).toBe('Everything else...');
    expect(row?.hasAttribute('data-entry')).toBe(false);
    expect(page('projects').querySelector('[data-entry-count]')?.text.trim()).toBe('1 project');
    expect(page('writing').querySelector('[data-more-projects]')).toBeNull();
  });

  test('a project row shows at most two thumbnails from its body, hidden from assistive tech (W14)', () => {
    const thumbnails = page('projects').querySelectorAll('[data-entry] img');
    expect(page('projects/fixture-project').querySelectorAll('.prose img')).toHaveLength(3);
    expect(thumbnails.map((image) => [image.getAttribute('alt'), image.getAttribute('width'), image.getAttribute('height')])).toEqual([
      ['', '128', '80'],
      ['', '128', '80'],
    ]);
    expect(thumbnails.every((image) => existsSync(join(siteDir, image.getAttribute('src')!)))).toBe(true);
  });

  test('extra links are cards after the source card, and are in the Markdown copy (W15)', () => {
    const cards = page('projects/fixture-project').querySelectorAll('.source-card');
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(['https://github.com/example/fixture-project', 'https://apps.example.com/fixture']);
    expect(cards[1].text).toContain('Get the App');
    expect(cards[1].text).toContain('Fixture Store');
    expect(siteFile('projects/fixture-project.md')).toContain('Get the App: [Fixture Store](https://apps.example.com/fixture)');
  });

  test('an old project URL redirects to its new home and stays out of the sitemap (W11)', () => {
    const redirect = siteFile('writing/fixture-project.html');
    expect(redirect).toMatch(/http-equiv="refresh" content="0;url=\/projects\/fixture-project"/);
    expect(siteFile('sitemap-0.xml')).not.toContain('/writing/fixture-project');
  });

  test('count label reflects the number of published pieces (W5)', () => {
    expect(page('writing').querySelector('[data-entry-count]')?.text.trim()).toBe('2 pieces');
  });

  test('the date prefix on a file name is not part of the URL (W9)', () => {
    expect(existsSync(join(siteDir, 'writing/2026-03-02-original-piece.html'))).toBe(false);
    expect(page('writing').querySelectorAll('[data-entry]').map((entry) => entry.getAttribute('href'))).toContain('/writing/original-piece');
  });

  test('external links in a body open in a new tab and internal links do not (W10)', () => {
    const links = page('writing/original-piece').querySelectorAll('.prose a');
    const external = links.find((link) => link.getAttribute('href') === 'https://example.org/elsewhere');
    const internal = links.find((link) => link.getAttribute('href') === '/writing/cross-posted-piece');
    expect([external?.getAttribute('target'), external?.getAttribute('rel')]).toEqual(['_blank', 'noopener']);
    expect(internal?.hasAttribute('target')).toBe(false);
  });

  test('drafts are not built or listed (W6)', () => {
    expect(existsSync(join(siteDir, 'writing/unfinished-draft.html'))).toBe(false);
    expect(page('writing').text).not.toContain('secret');
  });

  test('an empty index keeps the heading and shows zero pieces without chips (W7)', () => {
    const doc = page('writing', emptySiteDir);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('[data-entry-count]')?.text.trim()).toBe('0 pieces');
    expect(doc.querySelectorAll('button.chip')).toHaveLength(0);
    expect(page('projects', emptySiteDir).querySelector('[data-entry-count]')?.text.trim()).toBe('0 projects');
  });

  test('the fabricated prototype articles are not shipped (W8)', () => {
    const fabricatedTitles = [
      'The AI features that survive contact with real users',
      'What a platform should refuse to do',
      'Vocablo: passive language learning on the Home Screen',
      'Hiring for the awkward size',
      'Goose: what backtesting taught me about overconfidence',
      'Buy, build, or rent: the version of the question that matters',
    ];
    const shipped = ['content/writing', 'content/projects']
      .map((dir) => join(projectRoot, dir))
      .flatMap((dir) => readdirSync(dir).filter((file) => file.endsWith('.md')).map((file) => readFileSync(join(dir, file), 'utf8')))
      .join('\n');
    expect(fabricatedTitles.filter((title) => shipped.includes(title))).toEqual([]);
  });
});

describe('contact', () => {
  test('form posts to the configured endpoint without JavaScript (C2)', () => {
    const form = page('contact').querySelector('form');
    expect(form?.getAttribute('action')).toBe(CONTACT_ENDPOINT);
    expect(form?.getAttribute('method')?.toLowerCase()).toBe('post');
  });

  test('form has the prototype fields, the required ones marked, and a honeypot (C2)', () => {
    const form = page('contact').querySelector('form');
    const required = form?.querySelectorAll('[required]').map((field) => field.getAttribute('name'));
    expect(required).toEqual(['name', 'email', 'message']);
    expect(form?.querySelector('select[name="topic"]')?.querySelectorAll('option').map((option) => option.text)).toEqual([
      'Product Strategy',
      'Engineering & AI Advisory',
      'Speaking & Writing',
      'Something else',
    ]);
    expect(form?.querySelector('[name="_gotcha"]')).not.toBeNull();
  });

  test('form confirmation is a status region (C3)', () => {
    expect(page('contact').querySelector('form [role="status"]')).not.toBeNull();
  });
});

describe('accessibility', () => {
  test.each(ALL_PAGES)('%s starts with a skip link that targets main (A1)', (name) => {
    const doc = page(name);
    expect(doc.querySelector('body a')?.getAttribute('href')).toBe('#main');
    expect(doc.querySelector('main#main')).not.toBeNull();
  });

  test.each(ALL_PAGES)('%s declares its language in the meta tag Bing reads (S6)', (name) => {
    expect(page(name).querySelector('meta[http-equiv="content-language"]')?.getAttribute('content')).toBe('en-US');
  });

  test('document language is English (A4)', () => {
    expect(page('index').querySelector('html')?.getAttribute('lang')).toBe('en');
  });
});

describe('discovery', () => {
  test.each(ALL_PAGES)('%s has one graph with the person and website under stable ids (D1)', (name) => {
    const graph = jsonLdGraph(page(name));
    expect(graph.find((node) => node['@type'] === 'Person')?.['@id']).toBe(PERSON_ID);
    expect(graph.find((node) => node['@type'] === 'WebSite')?.['@id']).toBe('https://lukehollenback.me/#website');
  });

  test('the person node carries the facts an engine needs to identify them (D1)', () => {
    const person = jsonLdNode(page('index'), 'Person')!;
    const required = ['url', 'email', 'jobTitle', 'worksFor', 'alumniOf', 'knowsAbout', 'address', 'sameAs'];
    expect(required.filter((key) => !person[key])).toEqual([]);
  });

  test('bio is a profile page about the person (D2)', () => {
    expect(jsonLdNode(page('bio'), 'ProfilePage')?.mainEntity).toEqual({ '@id': PERSON_ID });
  });

  test('services lists one service per offering, provided by the person (D2)', () => {
    const services = jsonLdGraph(page('services')).filter((node) => node['@type'] === 'Service');
    expect(services.map((service) => service.name)).toEqual(['Product Strategy', 'Engineering & AI Advisory', 'Speaking & Writing']);
    expect(services.every((service) => service.provider['@id'] === PERSON_ID)).toBe(true);
  });

  test('service links render as anchors on the page, Markdown in the text endpoint, and plain text in structured data (D13)', () => {
    const speaking = page('services').querySelectorAll('section.service')[2];
    const talk = speaking.querySelector(`a[href="${REINVENT_RECORDING}"]`);
    expect(talk?.text).toBe('AWS re:Invent');
    expect(talk?.getAttribute('target')).toBe('_blank');
    expect(talk?.getAttribute('rel')).toBe('noopener');
    const writing = speaking.querySelector('a[href="/writing"]');
    expect(writing?.text).toBe('Writing page');
    expect(writing?.getAttribute('target')).toBeUndefined();

    const full = siteFile('llms-full.txt');
    expect(full).toContain(`In 2025 I spoke at [AWS re:Invent](${REINVENT_RECORDING})`);
    expect(full).toContain('- Guest essays and columns, with samples on the [Writing page](https://lukehollenback.me/writing).');

    const description = jsonLdGraph(page('services')).find((node) => node.name === 'Speaking & Writing')?.description;
    expect(description).toContain('In 2025 I spoke at AWS re:Invent on democratizing machine learning');
    expect(description).not.toContain('[');
  });

  test('writing index lists its entries in order (D2)', () => {
    const urls = jsonLdNode(page('writing'), 'ItemList')?.itemListElement.map((item: JsonLdNode) => item.url);
    expect(urls).toEqual([
      'https://lukehollenback.me/writing/cross-posted-piece',
      'https://lukehollenback.me/writing/original-piece',
    ]);
    expect(jsonLdNode(page('projects'), 'ItemList')?.itemListElement.map((item: JsonLdNode) => item.url)).toEqual([
      'https://lukehollenback.me/projects/fixture-project',
    ]);
  });

  test('a cross-posted article is a posting by the person, based on its source (D2)', () => {
    const posting = jsonLdNode(page('writing/cross-posted-piece'), 'BlogPosting')!;
    expect(posting.author).toEqual({ '@id': PERSON_ID });
    expect(posting.isBasedOn).toBe('https://www.example.com/original-piece');
  });

  test('a project is a creative work that is the same as its home (D2)', () => {
    const doc = page('projects/fixture-project');
    expect(jsonLdNode(doc, 'BlogPosting')).toBeUndefined();
    expect(jsonLdNode(doc, 'CreativeWork')?.sameAs).toBe('https://github.com/example/fixture-project');
  });

  test('every page but home has a breadcrumb trail ending at itself (D2)', () => {
    expect(jsonLdNode(page('index'), 'BreadcrumbList')).toBeUndefined();
    const trail = jsonLdNode(page('writing/original-piece'), 'BreadcrumbList')?.itemListElement.map((item: JsonLdNode) => item.name);
    expect(trail).toEqual(['Home', 'Writing', 'An original fixture piece']);
    const projectTrail = jsonLdNode(page('projects/fixture-project'), 'BreadcrumbList')?.itemListElement.map((item: JsonLdNode) => item.name);
    expect(projectTrail).toEqual(['Home', 'Projects', 'A fixture project']);
  });

  test.each(ALL_PAGES)('%s has a large share image, an author, and snippet directives (D3)', (name) => {
    const doc = page(name);
    expect(meta(doc, 'og:image')).toBe('https://lukehollenback.me/og-image.png');
    expect([meta(doc, 'og:image:width'), meta(doc, 'og:image:height')]).toEqual(['1200', '630']);
    expect(meta(doc, 'og:image:alt')).toBeTruthy();
    expect(meta(doc, 'twitter:card')).toBe('summary_large_image');
    expect(meta(doc, 'author')).toBe('Luke Hollenback');
  });

  test('pages are indexable with large previews, except the 404 (D3)', () => {
    expect(meta(page('bio'), 'robots')).toBe('index, follow, max-image-preview:large, max-snippet:-1');
    expect(meta(page('404'), 'robots')).toBe('noindex');
    expect(existsSync(join(siteDir, 'og-image.png'))).toBe(true);
  });

  test('llms.txt follows the llmstxt.org shape and links entries as Markdown (D4)', () => {
    const llms = siteFile('llms.txt');
    expect(llms.startsWith('# Luke Hollenback\n\n> ')).toBe(true);
    expect(llms).toContain('## Pages');
    expect(llms).toContain('[An original fixture piece](https://lukehollenback.me/writing/original-piece.md)');
    expect(llms).toContain('[A fixture project](https://lukehollenback.me/projects/fixture-project.md)');
    expect(siteFile('projects/fixture-project.md')).toContain('Project Home: https://github.com/example/fixture-project');
    expect(llms).not.toContain('unfinished');
  });

  test('llms-full.txt carries the bio, services, and full entry text (D5)', () => {
    const full = siteFile('llms-full.txt');
    expect(full).toContain('I learned to design for the failure case first.');
    expect(full).toContain('Opinionated roadmaps.');
    expect(full).toContain('Metadata-Driven Constraint Planning Engine');
    expect(full).toContain('Closing paragraph.');
  });

  test('every entry is served as Markdown and its page links to it (D6)', () => {
    const markdown = siteFile('writing/cross-posted-piece.md');
    const alternate = page('writing/cross-posted-piece').querySelector('link[rel="alternate"][type="text/markdown"]');
    expect(markdown.startsWith('# A cross-posted fixture piece\n')).toBe(true);
    expect(markdown).toContain('First Published At: https://www.example.com/original-piece');
    expect(markdown).toContain('## A section heading');
    expect(alternate?.getAttribute('href')).toBe('/writing/cross-posted-piece.md');
  });

  test('rss feed lists published entries newest first and every page links to it (D7)', () => {
    const feed = siteFile('rss.xml');
    const links = [...feed.matchAll(/<item>\s*<title>([^<]*)<\/title>/g)].map((match) => match[1]);
    expect(links).toEqual(['A cross-posted fixture piece', 'An original fixture piece']);
    const missing = ALL_PAGES.filter((name) => !page(name).querySelector('link[rel="alternate"][type="application/rss+xml"][href="/rss.xml"]'));
    expect(missing).toEqual([]);
  });

  test('robots.txt names the AI crawlers it welcomes (D8)', () => {
    const robots = siteFile('robots.txt');
    const crawlers = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'];
    expect(crawlers.filter((crawler) => !robots.includes(`User-agent: ${crawler}`))).toEqual([]);
    expect(robots).not.toMatch(/^Disallow: \/./m);
  });

  test('the IndexNow key file matches the key the deploy workflow submits (D9)', () => {
    const workflow = readFileSync(join(projectRoot, '.github/workflows/deploy.yml'), 'utf8');
    const key = /INDEXNOW_KEY: ([0-9a-f]{32})/.exec(workflow)?.[1];
    expect(key).toBeDefined();
    expect(siteFile(`${key}.txt`).trim()).toBe(key);
  });

  test('the primary font is preloaded and no stylesheet blocks first paint (D10)', () => {
    const doc = page('index');
    expect(doc.querySelector('link[rel="preload"][as="font"][type="font/woff2"]')?.getAttribute('href')).toMatch(/latin-wght-normal.*\.woff2$/);
    expect(doc.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(0);
  });

  test('footer profile links assert identity with rel=me (D11)', () => {
    const rels = page('index').querySelectorAll('footer a').map((link) => link.getAttribute('rel'));
    expect(rels.every((rel) => rel?.split(' ').includes('me'))).toBe(true);
  });
});

describe('icons', () => {
  test('every page links an icon each browser family can use, and the files exist (I1)', () => {
    const icons = ['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png'];
    const missingLinks = ALL_PAGES.filter((name) => {
      const hrefs = page(name).querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').map((link) => link.getAttribute('href'));
      return icons.some((icon) => !hrefs.includes(icon));
    });
    expect(missingLinks).toEqual([]);
    expect(icons.filter((icon) => !existsSync(join(siteDir, icon)))).toEqual([]);
  });
});

describe('copy', () => {
  test('the guardrails typo from the prototype is corrected', () => {
    const text = page('services').text;
    expect(text).toContain('guardrails');
    expect(text).not.toContain('gaurdrails');
  });
});
