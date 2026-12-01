# StadiumHub – prezentacja projektu

**System zarządzania meczami i pulami biletowymi**  
Frameworki programowania · 2026/2027

## 1. Cel i architektura

StadiumHub jest aplikacją webową dla organizatorów wydarzeń sportowych i klubów piłkarskich. Rozwija wcześniejszą bazę StadiumHub v0.4 i umożliwia zarządzanie wydarzeniami oraz limitami miejsc i cenami biletów w sektorach stadionu.

**Przepływ danych:** React + Bootstrap → REST API Next.js → PostgreSQL (`pg`). Playwright weryfikuje API i interfejs.

## 2. Funkcjonalności aplikacji

![Panel główny StadiumHub](docs/screenshots/01-panel-glowny.png)

- Panel główny: statystyki i terminarz meczów.
- Lista meczów: wyszukiwanie, filtrowanie, sortowanie i stronicowanie.
- Dodawanie meczu, odczyt szczegółów, edycja i usuwanie (CRUD).
- Zarządzanie pulami biletowymi: sektor, cena i limit miejsc.
- Walidacja formularzy, odrzucanie niepoprawnych danych i komunikaty błędów.
- [Responsywny widok mobilny](docs/screenshots/03-widok-mobilny.png).

**Przykładowy przebieg operacji:** utworzenie meczu w statusie DRAFT → edycja → dodanie puli → próba przekroczenia pojemności sektora → usunięcie danych demonstracyjnych.

## 3. Wykorzystane frameworki

| Kategoria / framework | Zastosowanie i uzasadnienie | Alternatywa |
|---|---|---|
| A – Next.js 16.4.6 | Routing, App Router i Route Handlers. Interfejs oraz REST API w jednym projekcie. | Nuxt – podobne rozwiązanie oparte na Vue zamiast React. |
| B – Bootstrap 5.3.9 | Gotowe formularze, tabele, przyciski i responsywna siatka; mniej własnego CSS. | Tailwind CSS – większa swoboda stylowania, więcej samodzielnego komponowania UI. |
| C – Playwright 1.65.1 | Testy HTTP i przeglądarkowe w jednym narzędziu, asercje i raport HTML. | Cypress – alternatywa do testów interfejsu i HTTP. |

## 4. Testy i bezpieczeństwo

| Weryfikacja | Wynik |
|---|---:|
| Testy REST API | 9/9 |
| Testy interfejsu | 3/3 |
| Testy Playwright łącznie | 12/12 |
| Testy integralności PostgreSQL | 17/17 |
| npm audit / npm audit --omit=dev | 0 wykrytych podatności |

Wyniki z 30.11.2026. Testy negatywne obejmują identyczne drużyny, przekroczenie limitu miejsc i pusty formularz. Playwright korzysta z osobnej bazy `stadiumhub_install_test`.

[Raport Playwright](docs/screenshots/04-testy-playwright.png) · [Testy PostgreSQL](docs/screenshots/05-testy-postgresql.png)

Zabezpieczenia: parametryzowane zapytania SQL, walidacja po stronie serwera, ograniczone uprawnienia PostgreSQL oraz plik `.env` poza Git. Audyt zależności nie stanowi gwarancji pełnego bezpieczeństwa. Aplikacja działa lokalnie; logowanie i autoryzacja pozostają zakresem dalszej rozbudowy.

## 5. Uruchomienie i kod

Wersja produkcyjna (w katalogu `web`):

```powershell
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3005
```

Adres: `http://localhost:3005`. Po zatrzymaniu serwera, na przygotowanej bazie testowej:

```powershell
npm.cmd run test:e2e
npm.cmd run test:report
```

Kod źródłowy: [REST API](web/src/app/api/matches/route.ts), [formularz meczu](web/src/components/MatchForm.tsx), [testy API](web/tests/matches.spec.ts), [testy UI](web/tests/ui.spec.ts).

[Repozytorium StadiumHub](https://github.com/Yaruga/StadiumHub) · [README](README.md) · Tagi: `czesc-1`, `czesc-2`, `czesc-3`.
