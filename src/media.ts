import type { ImageMetadata } from 'astro';

/**
 * Zdjęcia i logotypy serwisu. Pliki leżą w src/assets/, Astro przy buildzie robi z nich
 * zoptymalizowane WebP w kilku rozmiarach. Zasady dodawania: docs/CONTENT.md, sekcja „Zdjęcia”.
 */
const photoFiles = import.meta.glob<{ default: ImageMetadata }>('./assets/photos/*.{jpg,jpeg,png,webp}', { eager: true });
const logoFiles = import.meta.glob<{ default: ImageMetadata }>('./assets/logos/*.{png,jpg,jpeg,webp,svg}', { eager: true });
const courseFiles = import.meta.glob<{ default: ImageMetadata }>('./assets/courses/*.{jpg,jpeg,png,webp}', { eager: true });

const byName = (files: Record<string, { default: ImageMetadata }>) =>
  Object.fromEntries(Object.entries(files).map(([path, m]) => [path.split('/').pop()!.replace(/\.[a-z]+$/, ''), m.default]));

const photos = byName(photoFiles);
const logos = byName(logoFiles);
const coursePhotos = byName(courseFiles);

/** Zdjęcie po nazwie pliku (bez rozszerzenia) z src/assets/photos/. */
export function photo(key: string): ImageMetadata {
  const p = photos[key];
  if (!p) throw new Error(`Brak zdjęcia src/assets/photos/${key}.jpg`);
  return p;
}
export const hasPhoto = (key: string | undefined) => !!key && key in photos;

/** Zdjęcie nagłówkowe dla kategorii porad. */
export const tipPhoto: Record<string, string> = {
  'Chwyt i ustawienie': 'porady-chwyt',
  'Dystans i długa gra': 'porady-dystans',
  'Krótka gra': 'porady-krotka',
  Putting: 'porady-putting',
  'Strategia i trening': 'porady-strategia',
  'Pierwsze kroki': 'porady-start',
};

/** Domyślne zdjęcie wpisu, gdy w treści nie ma pola `image`. */
export const kindPhoto: Record<'news' | 'sprzet' | 'ciekawostka', string> = {
  news: 'news-links',
  sprzet: 'sprzet-driver',
  ciekawostka: 'ciekawostka-pilki',
};

export const postPhoto = (data: { kind: keyof typeof kindPhoto; image?: string }) =>
  photo(hasPhoto(data.image) ? data.image! : kindPhoto[data.kind]);

/** Logotyp klubu z src/assets/logos/<slug>.*, jeśli go mamy. */
export const courseLogo = (slug: string): ImageMetadata | undefined => logos[slug];

/** Prawdziwe zdjęcie pola z src/assets/courses/<slug>.*, jeśli je mamy. */
export const coursePhoto = (slug: string): ImageMetadata | undefined => coursePhotos[slug];

/** Prosty, powtarzalny hash: ten sam slug zawsze daje ten sam wariant grafiki. */
export function seed(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
