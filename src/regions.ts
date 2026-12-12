import courses from './data/courses.json';

/** URL-safe slug for a voivodeship name, e.g. "warmińsko-mazurskie" -> "warminsko-mazurskie". */
export const regionSlug = (r: string) =>
  r.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');

export type Course = (typeof courses)[number];

/** Voivodeships with their courses, sorted alphabetically (Polish collation). */
export const regions = [...new Set(courses.map((c) => c.region))]
  .sort((a, b) => a.localeCompare(b, 'pl'))
  .map((name) => ({
    name,
    slug: regionSlug(name),
    courses: courses.filter((c) => c.region === name).sort((a, b) => a.name.localeCompare(b.name, 'pl')),
  }));
