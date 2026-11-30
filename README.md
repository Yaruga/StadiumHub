
# StadiumHub

Projekt zaliczeniowy – Frameworki programowania.

## 1. Opis projektu

StadiumHub to aplikacja internetowa służąca do zarządzania
meczami piłkarskimi oraz pulami biletów.

Aplikacja przeznaczona jest dla organizatorów wydarzeń
sportowych i klubów piłkarskich.

Główne funkcjonalności:

- Dodawanie, wyświetlanie, edycja i usuwanie meczów.
- Dodawanie, wyświetlanie, edycja i usuwanie pul biletowych.
- Pobieranie listy stadionów i sektorów.
- Wyszukiwanie i filtrowanie meczów.
- Sortowanie i stronicowanie wyników.
- Walidacja danych i obsługa błędów.
- Trwały zapis danych w bazie PostgreSQL.

## 2. Wykorzystane technologie

| Technologia | Wersja | Kategoria | Zastosowanie |
|---|---|---|---|
| Next.js | 16.4.6 | A | Routing, Route Handlers, REST API |
| Bootstrap | 5.3.9 | B | Stylowanie i komponenty UI |
| React | 19.3.0 | Biblioteka | Interfejs użytkownika |
| TypeScript | 5.9.3 | Język | Kontrola typów danych |
| PostgreSQL | 18.3 | Baza danych | Przechowywanie danych |
| pg | 8.23.1 | Biblioteka | Połączenie z bazą danych |

Framework testowy kategorii C zostanie dodany
w części trzeciej projektu.

## 3. Wymagania

- Node.js 26.13.1
- npm 11.20.0
- PostgreSQL 18.3
- Git

Podane wersje odpowiadają środowisku deweloperskiemu projektu.

## 4. Instalacja i uruchomienie

### 4.1. Konfiguracja bazy danych

Uruchomić PostgreSQL i połączyć się jako administrator:

```powershell
psql -h 127.0.0.1 -p 5432 -U postgres -d postgres
```

W konsoli PostgreSQL utworzyć użytkowników i bazę danych:

```sql
CREATE ROLE stadiumhub_owner LOGIN;
CREATE ROLE stadiumhub_app LOGIN;
CREATE DATABASE stadiumhub OWNER stadiumhub_owner;
```

Ustawić hasła użytkowników:

```
\password stadiumhub_owner
\password stadiumhub_app
\q
```

W głównym katalogu projektu wykonać kolejno skrypty
SQL znajdujące się w katalogu database/migrations:

```powershell
foreach ($file in (Get-ChildItem .\database\migrations\*.sql | Sort-Object Name)) {
    psql -X -h 127.0.0.1 -p 5432 -U stadiumhub_owner -d stadiumhub -v ON_ERROR_STOP=1 -f $file.FullName

    if ($LASTEXITCODE -ne 0) {
        throw "Blad migracji: $($file.Name)"
    }
}
```

Następnie wprowadzić dane demonstracyjne:

```powershell
psql -X -h 127.0.0.1 -p 5432 -U stadiumhub_owner -d stadiumhub -v ON_ERROR_STOP=1 -f ".\database\seeds\01_demo_data.sql"
```

Powyższe polecenia dotyczą nowej instalacji.
Nie należy ponownie tworzyć istniejącej bazy danych.
Poprawność migracji, danych demonstracyjnych oraz połączenia
aplikacji zweryfikowano na osobnej, nowo utworzonej bazie PostgreSQL.

### 4.2. Instalacja zależności

```powershell
cd web
npm.cmd ci
```

### 4.3. Zmienne środowiskowe

Utworzyć plik .env na podstawie .env.example:

```powershell
Copy-Item .env.example .env
```

Uzupełnić konfigurację:

```env
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=stadiumhub
PGUSER=stadiumhub_app
PGPASSWORD=UZUPELNIJ_HASLO
```

| Zmienna | Opis |
|---|---|
| PGHOST | Adres serwera bazy danych |
| PGPORT | Port PostgreSQL |
| PGDATABASE | Nazwa bazy danych |
| PGUSER | Użytkownik aplikacyjny |
| PGPASSWORD | Hasło użytkownika aplikacyjnego |

Plik .env nie jest przechowywany w repozytorium.

### 4.4. Uruchomienie aplikacji

W katalogu web wykonać:

```powershell
npm.cmd run dev -- --hostname 127.0.0.1
```

Adres aplikacji: http://localhost:3000

Sprawdzenie połączenia z bazą:
http://localhost:3000/api/health

## 5. Dokumentacja API REST

### Mecze

| Metoda | Endpoint | Opis |
|---|---|---|
| GET | /api/matches | Lista meczów |
| POST | /api/matches | Dodanie meczu |
| GET | /api/matches/[id] | Szczegóły meczu |
| PUT | /api/matches/[id] | Edycja meczu |
| DELETE | /api/matches/[id] | Usunięcie meczu |

### Stadiony i sektory

| Metoda | Endpoint | Opis |
|---|---|---|
| GET | /api/stadiums | Lista stadionów |
| GET | /api/stadiums/[id]/sectors | Lista sektorów stadionu |

### Pule biletowe

| Metoda | Endpoint | Opis |
|---|---|---|
| GET | /api/matches/[id]/pools | Lista pul meczu |
| POST | /api/matches/[id]/pools | Dodanie puli |
| GET | /api/pools/[id] | Szczegóły puli |
| PUT | /api/pools/[id] | Edycja puli |
| DELETE | /api/pools/[id] | Usunięcie puli |

### Diagnostyka

| Metoda | Endpoint | Opis |
|---|---|---|
| GET | /api/health | Sprawdzenie połączenia z bazą |

### Parametry wyszukiwania i filtrowania

Endpoint GET /api/matches obsługuje parametry:

| Parametr | Opis |
|---|---|
| q | Wyszukiwana fraza |
| status | Status meczu |
| stadium_id | Identyfikator stadionu |
| sort | Sortowanie asc lub desc |
| page | Numer strony |
| limit | Liczba wyników na stronie |

Domyślny limit wynosi 20 rekordów,
a maksymalny 100 rekordów.

Informacje o stronicowaniu przekazywane są
w nagłówkach X-Page, X-Limit i X-Has-Next-Page.

Przykład:

```http
GET /api/matches?status=DRAFT&sort=asc&page=1&limit=10
```

## 6. Przykładowe żądania i odpowiedzi

Identyfikatory w przykładach pochodzą z bazy demonstracyjnej
i mogą różnić się po nowej instalacji.

### Dodanie meczu

Żądanie:

```http
POST /api/matches
Content-Type: application/json
```

```json
{
  "stadium_id": "5",
  "home_team": "Klub D",
  "away_team": "Klub E",
  "start_time": "2027-03-20T17:00:00.000Z"
}
```

Przykładowa odpowiedź – HTTP 201 Created:

```json
{
  "match_id": "10",
  "stadium_id": "5",
  "home_team": "Klub D",
  "away_team": "Klub E",
  "start_time": "2027-03-20T17:00:00.000Z",
  "status": "DRAFT"
}
```

### Pobranie nieistniejącego meczu

Żądanie:

```http
GET /api/matches/999999
```

Odpowiedź – HTTP 404 Not Found:

```json
{
  "error": "Nie znaleziono meczu."
}
```

### Kody odpowiedzi HTTP

| Kod | Znaczenie |
|---|---|
| 200 | Operacja zakończona powodzeniem |
| 201 | Utworzono zasób |
| 204 | Usunięto zasób |
| 400 | Nieprawidłowe dane |
| 404 | Nie znaleziono zasobu |
| 409 | Konflikt danych |
| 500 | Błąd serwera |
| 503 | Baza danych niedostępna w teście połączenia |

## 7. Walidacja i bezpieczeństwo

- Walidacja danych wejściowych po stronie serwera.
- Parametryzowane zapytania SQL.
- Ograniczenia integralności bazy danych.
- Ograniczone uprawnienia użytkownika aplikacyjnego.
- Kontrola pojemności pul biletowych.
- Przechowywanie danych dostępowych w pliku .env.
- Wykluczenie pliku .env z repozytorium.

## 8. Testowanie

Kontrola poprawności kodu w katalogu web:

```powershell
npx.cmd tsc --noEmit
npx.cmd eslint src
```

Testy integralności bazy danych w głównym katalogu projektu:

```powershell
psql -X -h 127.0.0.1 -p 5432 -U stadiumhub_owner -d stadiumhub -v ON_ERROR_STOP=1 -f ".\database\tests\02_testy_integralnosci.sql"
```

Dotychczasowe testy manualne potwierdziły działanie
operacji CRUD, walidacji danych, obsługi błędów,
wyszukiwania, filtrowania, sortowania i stronicowania.

Automatyczne testy aplikacji oraz pełny audyt bezpieczeństwa
zostaną wykonane w części trzeciej projektu.

---

## 9. Interfejs użytkownika – część 2

Interfejs aplikacji wykonano przy użyciu React, Next.js
oraz Bootstrap. Został zintegrowany z REST API.

### Strony aplikacji

| Ścieżka | Opis |
|---|---|
| `/` | Panel główny i statystyki. |
| `/matches` | Lista meczów z wyszukiwaniem i filtrami. |
| `/matches/new` | Dodawanie meczu. |
| `/matches/[id]` | Szczegóły meczu i zarządzanie pulami biletowymi. |
| `/matches/[id]/edit` | Edycja meczu. |

Interfejs obsługuje operacje CRUD, walidację formularzy,
komunikaty błędów, stany ładowania, filtrowanie,
sortowanie oraz stronicowanie. Aplikacja posiada
responsywny układ dostosowany do urządzeń mobilnych.

## 10. Zrzuty ekranu

### Panel główny

![Panel główny](docs/screenshots/01-panel-glowny.png)

### Lista meczów

![Lista meczów](docs/screenshots/02-lista-meczow.png)

### Widok mobilny

![Widok mobilny](docs/screenshots/03-widok-mobilny.png)

