# golf.pl: wskazówki dla agentów

Statyczny serwis w Astro, hostowany na Cloudflare Workers (static assets, `wrangler.jsonc`). Każdy commit na `main` publikuje stronę.

- Dane pól: `src/data/courses.json`. `verified: false` oznacza dane jeszcze nie sprawdzone ze strony klubu.
- Reklamy: `src/data/ads.json`, zasady w `docs/ADS.md`.
- Treści (porady, newsy, sprzęt, ciekawostki, kalendarz): `src/content/`, `src/data/calendar.json`, zasady w `docs/CONTENT.md`.
- Afiliacja: `src/data/affiliates.json`, oferty wyjazdów `src/data/trips.json`, zasady w `docs/AFFILIATE.md`.
- Wygląd: styl „Magazyn” (Newsreader + Inter, czerwony akcent `#B3261E`), zmienne CSS w `src/layouts/Base.astro`.
- Linki wewnętrzne zawsze przez `u()` z `src/url.ts`.
- Sprawdź `npm run build` przed commitem.
- Zmiany od agentów idą jako PR; właściciel zatwierdza je w panelu `/panel/` i dostaje o nich mail (`docs/CONTENT.md`, „Akceptacja”).
- Bez zgody właściciela nie publikuj reklam i nie wysyłaj niczego na zewnątrz (wyjątek: mail o PR do właściciela).

## Tryb testowy (przed startem)

Cały portal jest budowany pod `/test/` (`www.golf.pl/test/`, z `noindex`). Strona główna domeny to
plansza „Strona w budowie” z katalogu `landing/`, kopiowana do `dist/` przez `npm run build`.
Start portalu: w `astro.config.mjs` ustaw domyślny `BASE_PATH` na `/`, a z `package.json` usuń kopiowanie `landing/`.
W `scripts/email-zatwierdzenie.mjs` zmień domyślny `PANEL_URL` na `https://www.golf.pl/panel/`.
W `scripts/email-zatwierdzenie.mjs` zmień domyślny `PANEL_URL` na `https://www.golf.pl/panel/`.
Nie rób tego bez zgody właściciela.
