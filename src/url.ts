const base = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Prefix an absolute site path with the configured base path. */
export const u = (path: string) => `${base}${path}`;
