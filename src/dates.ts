const months = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export const monthNames = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];

const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number];

/** "3–5 czerwca", "30 czerwca – 3 lipca", "27 listopada 2026 – 13 marca 2027" */
export function dateRange(start: string, end: string) {
  const [y1, m1, d1] = parts(start);
  const [y2, m2, d2] = parts(end);
  if (start === end) return `${d1} ${months[m1 - 1]}`;
  if (y1 !== y2) return `${d1} ${months[m1 - 1]} ${y1} – ${d2} ${months[m2 - 1]} ${y2}`;
  if (m1 === m2) return `${d1}–${d2} ${months[m1 - 1]}`;
  return `${d1} ${months[m1 - 1]} – ${d2} ${months[m2 - 1]}`;
}

/** "15 grudnia 2026" */
export const longDate = (d: Date) => `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
