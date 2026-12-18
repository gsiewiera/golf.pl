# Treści: porady, wpisy, kalendarz

Wszystkie treści są w plikach w repozytorium. Każdy commit na `main` publikuje zmiany.

## Porady: `src/content/porady/<slug>.md`

```yaml
---
title: "Tytuł porady"
description: "Jedno–dwa zdania, pokazywane na liście i w Google."
category: "Putting"   # Chwyt i ustawienie | Dystans i długa gra | Krótka gra | Putting | Strategia i trening | Pierwsze kroki
order: 21             # kolejność na liście, kolejny wolny numer
date: 2027-01-08
approved: false       # true dopiero po akceptacji właściciela
---
```

Treść po polsku, praktyczna, 250–450 słów, śródtytuły `##`. Bez obietnic typu „+30 metrów w tydzień”.
Przepisy gry opisuj zgodnie z aktualnymi Regułami Golfa (R&A/USGA).

## Wpisy: `src/content/wpisy/<slug>.md`

Newsy (`kind: news`), sprzęt (`kind: sprzet`) i ciekawostki (`kind: ciekawostka`). Adres: `/aktualnosci/<slug>/`.

```yaml
---
title: "Tytuł"
description: "Lead, jedno–dwa zdania."
kind: sprzet
date: 2027-01-08      # data wydarzenia lub publikacji źródła
sources:              # co najmniej jedno źródło, link do strony, z której pochodzą fakty
  - name: "Nazwa źródła: tytuł artykułu"
    url: "https://..."
approved: false
---
```

Zasady:
- Każdy fakt, liczba, data i cytat musi pochodzić z podanego źródła. Nie dopisuj nic z pamięci.
- Plotki i przecieki oznaczaj wprost („według…”, „producent jeszcze nie potwierdził”).
- Teksty piszemy własnymi słowami. Nie kopiujemy akapitów ani zdjęć ze źródeł.
- Linki wewnętrzne w Markdown pisz względnie: `../../kalendarz/`, `../../pola/` (działa pod `/test/` i po starcie).

## Kalendarz: `src/data/calendar.json`

Jeden obiekt na turniej:

```json
{ "id": "slug-2027", "start": "2027-06-03", "end": "2027-06-05", "name": "…",
  "scope": "polska", "category": "Amatorzy", "venue": null, "source": "https://…", "results": null }
```

- `scope`: `polska` (PZG i najważniejsze turnieje w kraju) albo `swiat`.
- `venue`: pole gospodarza, gdy PZG je ogłosi, inaczej `null`.
- `results`: link do oficjalnych wyników po turnieju.
- Po każdej zmianie zaktualizuj `updated`. Źródło terminów PZG: polski.golf.

## Akceptacja

Nic nie trafia na stronę bez zgody właściciela. Każda paczka treści od agenta to pull request do `main`
(nowa gałąź `claude/…`, w nowych plikach `approved: true`). Agent nigdy nie pushuje do `main` i nie scala PR.

Właściciel zatwierdza w **panelu**: `www.golf.pl/test/panel/` (po starcie `www.golf.pl/panel/`,
kod: `src/pages/panel.astro`, `src/panel/app.ts`). Panel pokazuje każdą zmianę (plik) z PR-a jako
podgląd z checkboxem i koszem. W panelu są tylko treści i dane (`src/content/`, `src/assets/`,
`src/data/*.json`); zmian w kodzie strony tam nie ma, te właściciel zatwierdza w wątku z Claude. Zaznaczone publikuje (cały PR: squash merge; część: commit na `main`),
niezaznaczone zostają w PR-ze, kosz cofa zmianę na gałęzi PR-a. Pusty PR panel zamyka.

**Mail po każdym PR.** Zaraz po otwarciu PR agent wysyła właścicielowi mail informacyjny:

```sh
node scripts/email-zatwierdzenie.mjs <numer PR>   # wypisuje JSON { subject, html, text }
```

Wyślij go narzędziem Gmail (`send_message`) na adres właściciela podany w poleceniu zadania (repo jest
publiczne, więc adresu tu nie zapisujemy): `subject`, `htmlBody` = `html`, `body` = `text`. Nie zmieniaj treści maila i nie wysyłaj go nikomu innemu.
Gdy narzędzia Gmail nie ma, napisz w podsumowaniu przebiegu „mail nie wysłany: brak Gmaila”.

## Zdjęcia i grafiki

- Zdjęcia: `src/assets/photos/<klucz>.jpg` (ok. 1270×760 px). Astro robi z nich WebP w kilku rozmiarach.
- Wpis może wskazać zdjęcie polem `image: <klucz>` (np. `sprzet-driver`). Bez tego pola brane jest
  zdjęcie domyślne dla rodzaju wpisu (`src/media.ts`). Porady mają zdjęcie według kategorii.
- Logotypy pól: `src/assets/logos/<slug-pola>.png|svg|jpg|webp`. Gdy brak pliku, strona rysuje herb z inicjałami.
- Zdjęcia pól: `src/assets/courses/<slug-pola>.jpg|webp`. Gdy brak, strona rysuje ilustrację pola.
- Wolno dodawać tylko zdjęcia na wolnej licencji do użytku komercyjnego (np. Pexels) albo materiały
  udostępnione przez klub lub producenta do publikacji. Nie kopiuj zdjęć z cudzych artykułów.
- Zdjęcie produktu przy wpisie o sprzęcie: zdjęcie katalogowe producenta, z podpisem w polu
  `imageCredit` (np. `"Driver TaylorMade Qi4D. Fot. TaylorMade"`). Gdy produktu jeszcze nie ma
  w sprzedaży i producent nie pokazał zdjęć, zostaje zdjęcie ilustracyjne.
- Zdjęcie pola ze strony klubu dostaje na stronie pola podpis „Fot. <nazwa klubu> (<strona>)”.
