# Linki afiliacyjne

Model: zwykła afiliacja (nie dropshipping). Czytelnik klika link do sklepu partnera
i kupuje tam. Golf.pl dostaje prowizję, sklep obsługuje zamówienie, wysyłkę i zwroty.

## Partnerzy: `src/data/affiliates.json`

```json
{
  "partners": [
    {
      "id": "sklep-x",
      "name": "Sklep X",
      "network": "np. sieć afiliacyjna albo program własny sklepu",
      "baseUrl": "https://sklep-x.pl",
      "params": { "aff_id": "TWOJ_ID" },
      "commission": "5%",
      "active": true
    }
  ]
}
```

## Użycie w treści

```astro
import AffiliateLink from '../components/AffiliateLink.astro';
<AffiliateLink partner="sklep-x" url="https://sklep-x.pl/driver-xyz">Sprawdź cenę w Sklepie X</AffiliateLink>
```

Komponent dokleja parametry partnera i oznacza link jako `rel="sponsored"`, zgodnie z wytycznymi Google.

## Zasady

- Artykuł z linkami afiliacyjnymi ma na końcu krótką informację, że serwis może otrzymać prowizję.
- Nieaktywny partner (`active: false`) daje zwykły link bez parametrów, więc stare artykuły się nie psują.
- Rejestrację w programach partnerskich robi Greg (wymaga danych firmy i konta do wypłat).

## Wyjazdy golfowe: `src/data/trips.json`

Oferty biur podróży (gotowe pakiety golfowe) pokazywane na stronie `/wyjazdy/`.
Każda oferta korzysta z partnera z `affiliates.json`, więc link dostaje parametry partnerskie.

```json
{
  "offers": [
    {
      "id": "biuro-x-algarve-7n",
      "partner": "biuro-x",
      "url": "https://biuro-x.pl/golf/algarve",
      "title": "Algarve: 7 nocy i 5 rund golfa",
      "destination": "Portugalia",
      "nights": 7,
      "priceFrom": "[cena] zł",
      "text": "Hotel przy polu, transfery w cenie.",
      "active": true
    }
  ]
}
```

Agent aktualizuje oferty na podstawie strony partnera. Ceny zawsze z dopiskiem „od” i sprawdzone u organizatora.
