# Reklamy na golf.pl: jak nimi zarządza agent

Nie ma panelu CMS. Reklamy to wpisy w `src/data/ads.json`. Agent dodaje, zmienia
i kończy kampanie, edytując ten plik i wysyłając zmianę do repo. Cloudflare Pages
przebudowuje stronę po każdym commicie.

## Miejsca reklamowe (`slots`)

| id | gdzie | rozmiar |
|---|---|---|
| `home-rail` | strona główna, kolumna boczna | 300x250 |
| `home-billboard` | strona główna, pas między sekcjami | 970x250 |
| `courses-top` | lista pól, nad wynikami | 970x90 |
| `course-rail` | każda strona pola, kolumna boczna | 300x250 |
| `trips-top` | strona Wyjazdy, pod listą | 970x250 |
| `article-bottom` | porady i artykuły, pod treścią | 728x90 |

Nowe miejsce: dopisz je w `slots` i wstaw `<AdSlot slot="id" />` w odpowiedniej stronie.

## Kampania (`campaigns`)

```json
{
  "id": "2027-05-klub-x-home-rail",
  "slot": "home-rail",
  "client": "Klub X",
  "start": "2027-05-01",
  "end": "2027-05-31",
  "approved": true,
  "link": "https://klub-x.pl/?utm_source=golf.pl&utm_medium=display&utm_campaign=2027-05",
  "headline": "Sezon 2027 w Klubie X",
  "text": "Green fee -20% w dni robocze",
  "image": "/ads/klub-x-300x250.webp",
  "alt": "Klub X: sezon 2027"
}
```

- `start` i `end` to daty włącznie (YYYY-MM-DD). Reklama sama znika po `end`, także bez przebudowy strony.
- `image` jest opcjonalne. Bez niego reklama wyświetla się jako tekst (`headline`, `text`).
  Pliki graficzne trzymaj w `public/ads/`, w rozmiarze miejsca.
- Kilka kampanii w jednym miejscu w tym samym czasie: strona losuje jedną przy każdym wejściu.
- Gdy nie ma aktywnej kampanii, miejsce pokazuje autoreklamę „Tu może być Twoja reklama”.

## Zasady dla agenta

1. **`approved: true` ustawia się dopiero po akceptacji Grega.** Agent może przygotować
   ofertę i wpis z `approved: false`, ale nie publikuje reklamy bez zgody właściciela.
2. Każda wiadomość do klienta (oferta, cennik, potwierdzenie) wymaga akceptacji Grega przed wysłaniem.
3. Link reklamy zawsze z parametrami UTM, żeby klient widział efekty.
4. Po zakończeniu kampanii wpis zostaje w pliku (historia dla rozliczeń), nie usuwaj go.
5. Jeden commit na jedną zmianę kampanii, z opisem: klient, miejsce, okres.
