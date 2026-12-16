import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const source = z.object({ name: z.string(), url: z.string().url() });

/** Poradniki: src/content/porady/<slug>.md. Zasady w docs/CONTENT.md. */
const porady = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/porady' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.enum(['Chwyt i ustawienie', 'Dystans i długa gra', 'Krótka gra', 'Putting', 'Strategia i trening', 'Pierwsze kroki']),
    order: z.number(),
    date: z.coerce.date(),
    approved: z.boolean().default(true),
  }),
});

/** Newsy, sprzęt i ciekawostki: src/content/wpisy/<slug>.md. Każdy wpis z faktami ma źródła. */
const wpisy = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/wpisy' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    kind: z.enum(['news', 'sprzet', 'ciekawostka']),
    date: z.coerce.date(),
    sources: z.array(source).min(1),
    /** Nazwa zdjęcia z src/assets/photos/ (bez rozszerzenia). Bez niego: domyślne zdjęcie działu. */
    image: z.string().optional(),
    /** Podpis zdjęcia, np. „Fot. TaylorMade” przy zdjęciu produktu. Bez niego: „Zdjęcie ilustracyjne”. */
    imageCredit: z.string().optional(),
    approved: z.boolean().default(true),
  }),
});

export const collections = { porady, wpisy };
