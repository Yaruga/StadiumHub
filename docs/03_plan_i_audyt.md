# StadiumHub — wersja projektowa 0.4

**Status:** korekta projektu i roboczy schemat SQL; przed akceptacją tematu i testami wykonawczymi.

## 1. Źródła i zakres

- Dokumentacja projektowa „System sprzedaży i zarządzania biletami na mecze piłki nożnej (stadion)”, 19 stron: rozdz. 2–4 wymagania, rozdz. 5–7 UML, rozdz. 8–9 wymagania niefunkcjonalne.
- Oryginalny skrypt PostgreSQL `Mateusz Jastrzębski 163032.sql`: siedem tabel i indeks.
- „Bazy strumieniowe i rozproszone”, 7 stron: ERD (s. 3), ograniczenia i indeks (s. 4), koncepcja CENTRAL–STADIUM (s. 6).
- „Frameworki programowania – projekt zaliczeniowy” (nowszy plik DOCX): rozdz. 4, 6–9, 11–13.

Dokumenty historyczne pozostają niezmienione. Niniejszy aneks aktualizuje ich założenia; nie zastępuje wymagań prowadzącego ani jego zgody na temat. Nie otrzymano jego wcześniejszych uwag. Wnioski są wynikiem ponownej analizy statycznej.

## 2. Zakres zaliczenia i dalszego rozwoju

**Temat:** StadiumHub – aplikacja webowa do zarządzania wydarzeniami sportowymi i pulami biletów.

Organizator tworzy mecze i pule, przegląda szczegóły, edytuje dane oraz usuwa wyłącznie rekordy robocze bez zależności historycznych. Aplikacja używa Next.js (App Router i REST), Bootstrap (komponenty, siatka), Playwright (testy UI i API), TypeScript oraz PostgreSQL (trwałość danych). Baza nie jest czwartym frameworkiem. Katalog stadionów, sektorów i miejsc dostarczamy jako dane demonstracyjne, bez osobnego CRUD na obecnym etapie. Ceny przechowujemy jako całkowite grosze (PLN). Jedna pula odpowiada jednemu sektorowi i meczowi. Katalog miejsc jest niezmienny, dopóki sektor ma jakąkolwiek pulę. To świadome ograniczenia prototypu, nie wymagania oryginalnego projektu.

**Poza obecnym zakresem:** realne płatności, konta kibiców, rezerwacje czasowe, QR/PDF, obsługa fizycznych urządzeń, replikacja i pełne raportowanie. Tabele biletów i skanów przygotowują integrację, lecz ich istnienie nie oznacza wdrożenia tych funkcji. Logowanie organizatora jest dodatkiem; do jego wdrożenia aplikacja jest lokalnym prototypem na fikcyjnych danych, nie publicznym panelem administracyjnym.

## 3. Rejestr korekt

| ID | Źródło problemu | Korekta / status |
|---|---|---|
| DB-01 | SQL: niezależne FK meczu i miejsca | Złożone FK dla stadionu, sektora, puli i miejsca. W schemacie. |
| DB-02 | SQL: osobne FK bramki i biletu | Złożone FK dla kontekstu zdarzenia; zaakceptowany bilet musi dotyczyć tego samego meczu i stadionu. W schemacie. |
| DB-03 | SQL: brak ograniczenia liczby pozytywnych skanów | Częściowy unikalny indeks. Atomowe połączenie zmiany statusu i zapisu skanu pozostaje do wdrożenia. |
| DB-04 | SQL: UNIQUE(match_id, seat_id) również dla anulowanych | Unikalność tylko dla nieanulowanych rekordów; anulowany rekord zachowany, kolejne wydanie ma nowy identyfikator. |
| DB-05 | SQL: ON DELETE CASCADE | RESTRICT, dozwolone usuwanie tylko meczów roboczych i niewydanych biletów bez kodu; API dodatkowo sprawdza zależności. |
| DB-06 | SQL: TIMESTAMP | TIMESTAMPTZ, API przyjmuje ISO 8601 z przesunięciem; w UI Europe/Warsaw. Migracja dawnych dat wymaga ustalenia ich faktycznej strefy. |
| DB-07 | SQL i wymagania 4.1–4.2 | Status meczu, pula, cena w groszach, limit. Spójność katalogu i limitu przez wspólne zapisy blokujące; testy współbieżności pozostają do wykonania. |
| DB-08 | SQL: CHECK statusu bez cyklu życia | Wyzwalacze przejść statusów. Docelowe procedury operacji i uprawnienia nadal potrzebne; bez nich nie jest to gotowy system sprzedaży. |
| DB-09 | SQL: scan_event wymaga istniejącego ticket_id | Odrzucenie może nie wskazywać biletu, ale ma przyczynę; nie zapisujemy nieznanego kodu wprost. Identyfikator kontrolera po wdrożeniu kont. |
| DB-10 | SQL: unikalny dokładny czas meczu | Zachowana kontrola identycznego momentu, z wyjątkiem anulowanych. Nakładanie się przedziałów wymaga czasu końca i dodatkowej reguły; nie twierdzimy, że rozwiązano kolizje wszystkich terminów. |
| DB-11 | SQL: nazwy drużyn różne wyłącznie tekstowo | Niepuste nazwy, porównanie bez skrajnych spacji i wielkości liter. Osobna encja drużyny może powstać później. |
| UML-01 | Dokumentacja s. 11: brak organizatora na diagramie, sprzeczność s. 10 i 18 | Organizator zarządza meczami i pulami; administrator kontami i konfiguracją. Kontroler wejścia oraz kasjer pozostają poza obecnym zakresem. |
| UML-02 | s. 15 i 17: niespójny proces płatności i blokady miejsca | Przyszły zakup obejmie rezerwację, wygasanie, potwierdzenie płatności z serwera operatora oraz obsługę opóźnionych i powtórzonych potwierdzeń. Nie wdrażamy teraz. |
| DOC-01 | s. 17: „zaszyfrowanej (hash)” | Hasła są haszowane algorytmem do haseł, nie szyfrowane odwracalnie. Wdrożenie dopiero z kontami. |
| DOC-02 | s. 18: nieprecyzyjna wydajność | Kryteria mierzalne, profil obciążenia i percentyle; dotychczasowe 2 s walidacji to cel, nie wynik. |
| DIST-01 | Sprawozdanie s. 6: replikacja skanów | W przyszłości osobny właściciel zapisu dla każdego obszaru, synchronizacja z identyfikatorami zdarzeń i reguły konfliktów. Aktualny projekt nie implementuje rozproszenia. |

## 4. Aktualizacja modelu analitycznego

```mermaid
erDiagram
    STADIUM ||--o{ SECTOR : zawiera
    SECTOR ||--o{ SEAT : zawiera
    STADIUM ||--o{ MATCH : goscina
    MATCH ||--o{ TICKET_POOL : ma
    SECTOR ||--o{ TICKET_POOL : dotyczy
    TICKET_POOL ||--o{ TICKET : obejmuje
    SEAT ||--o{ TICKET : przypisanie_historyczne
    STADIUM ||--o{ GATE : zawiera
    MATCH ||--o{ SCAN_EVENT : kontekst
    GATE ||--o{ SCAN_EVENT : rejestruje
    TICKET o|--o{ SCAN_EVENT : rozpoznany_bilet
```

ERD logiczny: dodatkowe identyfikatory stadionu, sektora i meczu w tabelach zależnych są celowo powtórzone, aby spójność wymuszać złożonymi FK. Dokładne klucze zawiera plik SQL. Bilet ma najwyżej jeden nieanulowany rekord na mecz i miejsce, niezależnie od historii. Skan zaakceptowany ma dokładnie jeden rozpoznany bilet, odrzucony może nie mieć żadnego.

### Statusy

Mecz: `DRAFT` (roboczy) → `SCHEDULED` (zaplanowany) → `COMPLETED` (zakończony); DRAFT/SCHEDULED → `CANCELLED`. Stan końcowy jest nieodwracalny w prototypie. Wystawianie i anulowanie biletów po zmianie statusu meczu wymaga przyszłego procesu biznesowego.

Bilet: `AVAILABLE` (rekord dostępny, jeszcze niewydany) → `SOLD` (sprzedany) → `USED` (wykorzystany); AVAILABLE/SOLD → `CANCELLED` (anulowany). Stany USED i CANCELLED są końcowe. Rezerwacja nie jest jeszcze statusem biletu: dodamy osobny model rezerwacji z terminem ważności i dopiero wtedy zdecydujemy, czy oddzielić inwentarz miejsc od wystawionych biletów.

### Role i przypadki użycia

- Organizator: RF-01–RF-04 (poniżej). Administrator nie jest jego zamiennikiem; odpowiada za konta i konfigurację.
- Kibic, kasjer i kontroler: zachowane jako aktorzy przyszłego systemu, bez funkcji w bieżącym UI.
- W prototypie rola organizatora opisuje użytkownika docelowego, nie wdrożoną autoryzację.

## 5. Wymagania i plan testów zaliczeniowych

| ID | Wymaganie | Weryfikacja (plan) |
|---|---|---|
| RF-01 | CRUD meczów przez API i UI; usuwanie tylko DRAFT bez zależności | PW01–PW04, PW11 |
| RF-02 | CRUD pul związanych z meczem i sektorem; nieujemna cena, limit, zgodność stadionu | PW05–PW07 |
| RF-03 | Lista i szczegóły, filtrowanie, wyszukiwanie, sortowanie, paginacja | PW08 |
| RF-04 | Poprawna obsługa nieprawidłowych danych i nieistniejących rekordów | PW09–PW11 |
| RNF-01 | Trwałość w PostgreSQL po ponownym uruchomieniu | test restartu i odczytu |
| RNF-02 | Responsywny UI; komunikaty ładowania, błędu i walidacji | PW12, widok mobilny |
| RNF-03 | Brak sekretów w Git; konfiguracja środowiska; walidacja serwerowa | przegląd Git, .env.example, npm audit |
| RNF-04 | Produkcyjny build i start aplikacji | npm run build, npm run start |

Scenariusze Playwright: PW01 utworzenie meczu, PW02 szczegóły, PW03 edycja, PW04 usunięcie roboczego, PW05 CRUD puli, PW06 niewłaściwy sektor, PW07 przekroczenie limitu, PW08 filtr i paginacja, PW09 formularz niepoprawny, PW10 brak zasobu, PW11 konflikt usunięcia meczu z pulą, PW12 UI mobilny i komunikaty. Co najmniej 5 automatycznych testów, w tym negatywny, jest wymagane przez prowadzącego. Testy SQL T01–T17 są dodatkowe i nie zastępują Playwright.

API: `GET/POST /api/matches`, `GET/PUT/DELETE /api/matches/[id]`, `GET/POST /api/matches/[id]/pools`, `GET/PUT/DELETE /api/pools/[id]`, katalog odczytywany przez `GET /api/stadiums` i `GET /api/stadiums/[id]/sectors`. Kody: 200 odczyt/edycja, 201 utworzenie, 204 usunięcie, 400 błędne dane, 404 nieznany zasób, 409 konflikt stanu/unikalności, 500 nieoczekiwany błąd bez szczegółów wewnętrznych. Konkretne kontrakty JSON ustalimy w części 1. Identyfikatory BIGINT przesyłane jako ciągi znaków, aby zachować dokładność JS.

## 6. Etapy i oddawanie

1. Repozytorium i zgłoszenie tematu (wymagane zatwierdzenie przed częścią 1); uzgodnić terminy Moodle.
2. Po akceptacji: środowisko, schema w oddzielnej bazie, testy SQL, seed, API, README z endpointami i przykładem. Tag `czesc-1` (25 pkt).
3. UI: `/`, `/matches`, `/matches/new`, `/matches/[id]`, `/matches/[id]/edit`; zarządzanie pulami w szczegółach, formularze i wspólne komponenty; 2–3 zrzuty, w tym mobilny. Tag `czesc-2` (30 pkt).
4. Playwright, testy, `.env`, `.env.example`, `.gitignore`, audyt zależności, produkcyjny start; README kompletne zgodnie z rozdz. 12. Opcjonalnie logowanie, CI lub Docker. Tag `czesc-3` (25 pkt).
5. Około 10 minut demonstracji bez slajdów, kod i testy, uzasadnienie frameworków (20 pkt). Próg 51 pkt i spełnienie warunków zaliczenia; nie zakładamy gwarantowanej oceny. Stan kodu oceniany na 48 h przed prezentacją zgodnie z dokumentem.

## 7. Przygotowanie pracy inżynierskiej

Roboczy kierunek: system sprzedaży i kontroli biletów z porównaniem architektury scentralizowanej i rozproszonej. Najpierw działający monolit modularny (UI/API/serwisy/repozytoria), dopiero później moduł sprzedaży, konta, płatności testowe i kontrola wejścia. Rozproszenie: opracować politykę spójności oraz obsługi awarii, określić właściciela zapisu statusu i rozwiązać konflikt między dostępnością offline a aktualnością anulowań. Asynchroniczne logi nie gwarantują spójności decyzji w czasie rzeczywistym. Pomiar: obciążenia o zadanej liczbie klientów, p50/p95/p99 opóźnień, udział błędów, czas odtworzenia i wyniki testów integralności. Nie deklarujemy gotowości do obsługi rzeczywistego stadionu. Temat, zakres wykorzystania własnych wcześniejszych projektów i kryteria badań wymagają uzgodnienia z promotorem.

## 8. Jak użyć plików i ograniczenia

`01_schema_v04.sql` tworzy nowy schemat `ticketing_core_v2`; nie nadpisuje `ticketing_core`. Nie jest migracją istniejących danych, nie uruchamiać na produkcji. Wykonać raz w pustej bazie deweloperskiej PostgreSQL 14 lub nowszym, po akceptacji tematu. `02_testy_integralnosci.sql` uruchomić w tej samej bazie; testy używają fikcyjnych rekordów i `ROLLBACK` (sekwencje identyfikatorów mogą się mimo to przesunąć). W psql użyć `-v ON_ERROR_STOP=1`; błędy testów przerywają wykonanie. Do czasu rzeczywistego wykonania oba pliki mają status **nieprzetestowane wykonawczo**. Brak lokalnego serwera PostgreSQL uniemożliwił uruchomienie. Statycznie sprawdzono zależności i logikę, nie potwierdzono poprawności współbieżnej, uprawnień, migracji danych ani działania aplikacji. Bezpośredni zapis przez właściciela schematu nie jest bezpiecznym interfejsem produkcyjnym. Nie ma jeszcze procedury atomowej sprzedaży ani akceptacji skanu; indeks nie zastępuje procesu i autoryzacji. Nie zapisano żadnych prawdziwych danych klientów, haseł lub kodów biletowych.

Materiały techniczne: PostgreSQL 17, Constraints: https://www.postgresql.org/docs/17/ddl-constraints.html; PostgreSQL 18, Transaction Isolation: https://www.postgresql.org/docs/18/transaction-iso.html. Dokumentację frameworków i wersje zależności zweryfikujemy przy instalacji.
