import { readFile } from 'node:fs/promises';
import { defineCollection, type SchemaContext } from 'astro:content';
import { glob, type Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { articleSlugFromFile } from './lib/article-files';
import { bodyImagePaths } from './lib/writing';

const MAX_THUMBNAILS = 2;

const entrySchema = ({ image }: SchemaContext) => z.object({
  title: z.string().min(1),
  date: z.coerce.date(),
  summary: z.string().min(1),
  tags: z.array(z.string()).default([]),
  sourceUrl: z.url().optional(),
  sourceName: z.string().optional(),
  links: z.array(z.object({ label: z.string().min(1), name: z.string().min(1), url: z.url() })).default([]),
  draft: z.boolean().default(false),
  // Keeps the page but leaves it off its index (spec W12).
  unlisted: z.boolean().default(false),
  // Filled in from the body by withThumbnails, never written in front-matter (spec W14).
  thumbnails: z.array(image()),
});

/** Derives thumbnails from the images a body already shows, so there is no second list to keep in sync. */
function withThumbnails(loader: Loader): Loader {
  return {
    ...loader,
    load: (context) =>
      loader.load({
        ...context,
        parseData: async (entry) => {
          if (!entry.filePath) throw new Error(`Entry '${entry.id}' has no file to read thumbnails from.`);
          const thumbnails = bodyImagePaths(await readFile(entry.filePath, 'utf8')).slice(0, MAX_THUMBNAILS);
          return context.parseData({ ...entry, data: { ...entry.data, thumbnails } });
        },
      }),
  };
}

/** Articles and projects share a pipeline; the folder an entry lives in is what makes it one or the other. */
function entryCollection(base: string) {
  return defineCollection({
    loader: withThumbnails(glob({ pattern: '*.md', base, generateId: ({ entry, data }) => articleSlugFromFile(entry, data.date) })),
    schema: entrySchema,
  });
}

export const collections = {
  writing: entryCollection(process.env.WRITING_DIR ?? './content/writing'),
  projects: entryCollection(process.env.PROJECTS_DIR ?? './content/projects'),
};
