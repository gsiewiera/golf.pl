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

Na początek każdy nowy wpis i poradę agent dodaje z `approved: false` i prosi właściciela o akceptację.
Treść z `approved: false` nie trafia na stronę.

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
