import { describe, expect, test } from 'vitest';
import { nextTheme, parseStoredTheme } from '../src/lib/theme';
import { articleSlugFromFile } from '../src/lib/article-files';
import { bioParagraphText } from '../src/data/bio';
import { bodyImagePaths, canonicalSourceFor, collectTags, countLabel, formatMonthYear, readTimeMinutes, sourceLabelFor, sourceNameFor, standaloneMarkdown } from '../src/lib/writing';

describe('theme', () => {
  test('accepts only light or dark as a stored theme (T3)', () => {
    expect(parseStoredTheme('dark')).toBe('dark');
    expect(parseStoredTheme('light')).toBe('light');
    expect(parseStoredTheme('system')).toBeNull();
    expect(parseStoredTheme(null)).toBeNull();
  });

  test('toggle flips what the visitor currently sees (T3)', () => {
    expect(nextTheme('dark')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
  });
});

describe('writing helpers', () => {
  test('formats dates as short month and year regardless of build timezone (W2)', () => {
    expect(formatMonthYear(new Date('2026-08-01T00:00:00.000Z'))).toBe('Aug 2026');
  });

  test('read time is words at 230 per minute, rounded up (W3)', () => {
    expect(readTimeMinutes(Array(231).fill('word').join(' '))).toBe(2);
  });

  test('read time is never less than one minute (W3)', () => {
    expect(readTimeMinutes('')).toBe(1);
  });

  test('source name defaults to the host without www (W4)', () => {
    expect(sourceNameFor('https://www.nextworld.net/blog/post')).toBe('nextworld.net');
  });

  test('an explicit source name wins over the host (W4)', () => {
    expect(sourceNameFor('https://www.nextworld.net/', 'Nextworld Engineering Blog')).toBe('Nextworld Engineering Blog');
  });

  test('source card is labelled by the kind of entry (W4)', () => {
    expect(sourceLabelFor('writing')).toBe('First published at');
    expect(sourceLabelFor('projects')).toBe('Project home');
  });

  test('only an article hands its canonical URL to its source (S5)', () => {
    expect(canonicalSourceFor('writing', 'https://example.com/x')).toBe('https://example.com/x');
    expect(canonicalSourceFor('projects', 'https://example.com/x')).toBeUndefined();
  });

  test('body images are the ones in the entry folder, in order (W14)', () => {
    const body = '![One](./assets/1.png)\n\n[link](./assets/no.png) ![Remote](https://example.com/x.png)\n\n![Two](./assets/2.gif)';
    expect(bodyImagePaths(body)).toEqual(['./assets/1.png', './assets/2.gif']);
  });

  test('tags are unique and keep first-seen order (W5)', () => {
    expect(collectTags([['ai', 'product'], ['engineering', 'product'], ['ai']])).toEqual(['ai', 'product', 'engineering']);
  });

  test('count label is singular only for one, in either noun (W5)', () => {
    expect([0, 1, 2].map((n) => countLabel(n, 'piece'))).toEqual(['0 pieces', '1 piece', '2 pieces']);
    expect(countLabel(1, 'project')).toBe('1 project');
  });
});

describe('article file names', () => {
  test('slug is the file name without its date prefix or extension (W9)', () => {
    expect(articleSlugFromFile('2020-08-17-goose.md', '2020-08-17')).toBe('goose');
  });

  test('accepts the front-matter date as the Date that YAML produces (W9)', () => {
    expect(articleSlugFromFile('2020-08-17-goose.md', new Date('2020-08-17T00:00:00.000Z'))).toBe('goose');
  });

  test('rejects a file with no date prefix, naming the file (W9)', () => {
    expect(() => articleSlugFromFile('goose.md', '2020-08-17')).toThrow(/goose\.md.*yyyy-mm-dd-/);
  });

  test('rejects a prefix that disagrees with the front-matter date (W9)', () => {
    expect(() => articleSlugFromFile('2020-08-17-goose.md', '2020-09-01')).toThrow(/2020-08-17-goose\.md.*2020-09-01/);
  });
});

describe('plain text for agents', () => {
  test('images become their alt text so Markdown stands alone (D6)', () => {
    expect(standaloneMarkdown('Before.\n\n![A diagram of the flow.](./assets/flow.png)\n\nAfter.')).toBe(
      'Before.\n\n[Image: A diagram of the flow.]\n\nAfter.',
    );
  });

  test('bio paragraphs flatten to the same sentences the page shows (D12)', () => {
    expect(bioParagraphText(['Plain start. ', { highlight: 'A key statement' }, '. Then more.'])).toBe(
      'Plain start. A key statement. Then more.',
    );
  });
});
