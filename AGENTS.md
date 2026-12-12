# golf.pl: wskazówki dla agentów

Statyczny serwis w Astro, hostowany na Cloudflare Workers (static assets, `wrangler.jsonc`). Każdy commit na `main` publikuje stronę.

- Dane pól: `src/data/courses.json`. `verified: false` oznacza dane jeszcze nie sprawdzone ze strony klubu.
- Reklamy: `src/data/ads.json`, zasady w `docs/ADS.md`.
- Afiliacja: `src/data/affiliates.json`, oferty wyjazdów `src/data/trips.json`, zasady w `docs/AFFILIATE.md`.
- Wygląd: styl „Magazyn” (Newsreader + Inter, czerwony akcent `#B3261E`), zmienne CSS w `src/layouts/Base.astro`.
- Linki wewnętrzne zawsze przez `u()` z `src/url.ts`.
- Sprawdź `npm run build` przed commitem.
- Bez zgody właściciela nie publikuj reklam i nie wysyłaj niczego na zewnątrz.
