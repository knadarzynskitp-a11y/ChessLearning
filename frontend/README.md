# Chesslearning

## Instalacja PWA

Wersja produkcyjna ma manifest, ikony, service worker, stronę braku połączenia i komunikat aktualizacji. Nie wymaga dodatkowych bibliotek.

Na Androidzie przycisk „Zainstaluj” pojawia się, gdy przeglądarka udostępni instalację. Na iPhonie i iPadzie wyświetlana jest instrukcja: menu Udostępnij → Dodaj do ekranu początkowego. Aplikacja uruchamia się z własnej ikony, bez paska adresu. Odrzucenie propozycji chowa ją na 7 dni; już zainstalowana aplikacja nie wyświetla propozycji ponownie.

Na telefonie potrzebny jest adres HTTPS. Zwykłe `http://192.168...` w sieci lokalnej nie wystarczy do pełnego działania PWA. `localhost` i `127.0.0.1` są wyjątkiem do testów na komputerze. Docelowy serwer powinien zwracać `/sw.js` i HTML z `Cache-Control: no-cache`, a pliki `/assets/` z długim cache, ponieważ mają hash w nazwie.

Po zmianie frontendu wykonaj `npm run build` i wgraj cały folder `dist`. Każdy zmieniony build generuje nową wersję service workera. Otwarcie aplikacji lub powrót do niej sprawdza aktualizacje; otwarta aplikacja sprawdza je też co 15 minut. Nowa wersja pobiera zasoby w tle i wyświetla „Dostępna aktualizacja”. Kliknięcie „Zaktualizuj” aktywuje wersję i odświeża stronę. „Później” pozwala dokończyć lekcję. Postęp jest na koncie w MongoDB, więc aktualizacja go nie usuwa. Niedokończona lekcja po odświeżeniu zaczyna się od początku.

Service worker zapisuje tylko publiczne zasoby. Nie cacheuje API, tokenów, danych konta ani postępu. Korzystanie z kursów wymaga połączenia z backendem; po uruchomieniu bez internetu wyświetlana jest strona braku połączenia. PWA korzysta z istniejącego logowania webowego z ciasteczkami HttpOnly.

Sprawdzenie lokalne wersji produkcyjnej:

```powershell
npm run build
npm run preview -- --host 127.0.0.1
npm test
```

Service worker jest włączony tylko dla produkcyjnego builda. Tryb `npm run dev`, używany domyślnie w Dockerze, zachowuje odświeżanie kodu bez cache service workera.

Frontend React + TypeScript + Vite, zwykły CSS. Biblioteka `chess.js` odtwarza i sprawdza ruchy. Zestawy figur są lokalnymi plikami PNG; źródła opisano w `ASSETS.md`.

## Cały projekt w Dockerze

W głównym folderze Chesslearning uruchom `docker compose up --build --watch`. Frontend, backend, MongoDB i Redis startują razem, a zmiany kodu są synchronizowane. Szczegóły są w [głównej instrukcji](../README.md).

## Uruchomienie lokalne

W folderze `frontend`:

```powershell
npm install
npm run dev
```

Adres: http://127.0.0.1:5173.

```powershell
npm run typecheck
npm run build
```

## Ekrany i obsługa

Najpierw wyświetla się logowanie. Rejestracji nie ma. Po zalogowaniu po lewej znajduje się szachownica zajmująca prawie całą wysokość okna, a po prawej wybór kursu, lekcji i trener z polskimi objaśnieniami. Panel po prawej ma około 61% szerokości szachownicy. Na tabletach i telefonach panel przechodzi pod szachownicę.

W zakładce Kursy wybierz kurs i lekcję. Kolejny ruch lekcji wykonujesz przez przeciągnięcie figury lub kliknięcie pola początkowego i docelowego. Przyciski na dole prawego panelu i strzałki klawiatury pozwalają przeglądać tylko rozegrane pozycje. Lista przyszłych ruchów jest ukryta; podpowiedź wymaga kliknięcia. To prowadzona lekcja z kursu, bez sparingu z silnikiem.

Po poprawnym ruchu użytkownika na szachownicy przeciwnik automatycznie wykonuje odpowiedź z tej samej lekcji po 1 sekundzie. W oczekiwaniu na odpowiedź nie można wykonywać dodatkowych ruchów na planszy. Cofnięcie, ręczne przejście do innego ruchu, zmiana kursu lub lekcji i wylogowanie anulują oczekującą odpowiedź. Przeglądanie wariantu strzałkami nie uruchamia automatycznej gry. Przy repertuarze czarnymi pierwszy ruch białych również wykonuje się automatycznie.

Przycisk „Podpowiedź” w panelu lekcji i ikona żarówki na dole panelu pokazują ruch z kursu, podają pola początkowe i docelowe oraz wyróżniają je na planszy. Podpowiedź jest dostępna w turze użytkownika i znika po zmianie pozycji. Trener pokazuje komentarze do wykonanych posunięć i plan dalszej gry. Komentarz do własnego ruchu pozostaje dostępny po automatycznej odpowiedzi przeciwnika obok ewentualnego komentarza do odpowiedzi.

„Ukończ lekcję i powtórz” zapisuje ukończenie lekcji i uruchamia powtórkę tego samego wariantu bez komentarzy trenera. Podpowiedź w powtórce nie przerywa gry. Po powtórce użytkownik gra po kolei pozycje, w których wziął podpowiedź. Jeśli znów poprosi o pomoc, pozycja wraca na koniec kolejki. W ukończonej lekcji powtórkę uruchamia też przycisk „Zacznij powtórkę”. Stan powtórki nie jest zapisywany na serwerze.

Ustawienia obejmują cztery motywy planszy, trzy gotowe zestawy figur (Neo, Alpha, Wood), współrzędne oraz podświetlenie ostatniego ruchu. Na dole prawego panelu jest też przycisk obrotu. Preferencje wyglądu są zapamiętywane na urządzeniu w localStorage; dane logowania i sesja nie są w nim przechowywane.

## Połączenie z backendem

Domyślna konfiguracja wskazuje `API_TARGET=http://127.0.0.1:3000`. Najpierw uruchom MongoDB i backend zgodnie z [instrukcją backendu](../backend/README.md), następnie Vite. Dane konta znajdują się w `backend/.env`. Logowanie i odczyt kursów obsługuje wtedy backend Node.js z access JWT, rotowanym refresh tokenem w MongoDB i limiterami w Redisie.

## Opcjonalny lokalny podgląd bez backendu

Przy pustym `API_TARGET` lokalny serwer Vite czyta pliki `.json` z `../backend/data/courses`. W pamięci przechowuje treść kursów i sesje lokalnego konta testowego. Plików backendu nie zmienia.

W `frontend/.env.local` skonfigurowano konto do podglądu. Możesz ustawić własne wartości:

```dotenv
API_TARGET=
DEV_LOGIN_EMAIL=twoj-adres@example.com
DEV_LOGIN_PASSWORD=twoje-haslo-do-podgladu
```

To lokalna obsługa deweloperska, nie system kont produkcyjnych. Hasło jest porównywane na serwerze, sesja działa przez ciasteczko HttpOnly z SameSite=Strict, a odczyt kursów wymaga sesji. Sesje wygasają po ośmiu godzinach lub restarcie serwera. Konto powstaje przez konfigurację serwera, bez rejestracji w aplikacji.

Nowe kursy, zmiany JSON oraz konfiguracja logowania są wczytywane po ponownym uruchomieniu Vite.

## Podłączenie backendu Node.js

Ustaw w `frontend/.env.local`:

```dotenv
API_TARGET=http://localhost:3000
```

Po restarcie Vite wszystkie żądania `/api/...` zostaną przekazane do backendu z zachowaniem prefiksu `/api`. Lokalna obsługa kursów i konta testowego zostanie wyłączona.

### Endpointy logowania

| Metoda | Adres | Dane |
| --- | --- | --- |
| GET | `/api/auth/logged` | Zwraca `User`; bez sesji HTTP 401 |
| POST | `/api/auth/login` | Przyjmuje `{ email, password }`, ustawia cookie i zwraca `User` |
| POST | `/api/auth/logout` | Unieważnia sesję i usuwa cookie |

`User` zawiera pole `email`. Frontend wysyła żądania z `credentials: "include"`.

### Endpointy kursów

| Metoda | Adres | Pole `data` |
| --- | --- | --- |
| GET | `/api/courses` | `CourseSummary[]` |
| GET | `/api/courses/:courseId` | `CourseDetails` |
| GET | `/api/courses/:courseId/lessons/:lessonId` | `LessonDetails` |

Typy odpowiedzi są w `src/types.ts`. Odpowiedzi zachowują konwencję SeatLock:

```json
{
  "success": true,
  "data": {}
}
```

Przy błędzie zwracany jest odpowiedni status HTTP i:

```json
{
  "success": false,
  "message": "Nieprawidłowy e-mail lub hasło."
}
```

Przeglądarka pobiera metadane kursów, następnie spis lekcji, a na końcu tylko jedną wybraną lekcję z potrzebnymi polskimi komentarzami. Nie pobiera całego pliku kursu. Cofanie i wykonywanie kolejnych ruchów nie wywołuje nowych zapytań API.

Po wdrożeniu statycznego `dist` backend powinien być udostępniony pod `/api` w tej samej domenie. Kod `dev/auth.ts` i `dev/courseApi.ts` służy wyłącznie do lokalnego podglądu; nie trafia do paczki przeglądarkowej.



## Hasło tymczasowe i odzyskiwanie dostępu

Pierwsze logowanie kieruje do obowiązkowej zmiany hasła. Link „Nie pamiętasz hasła?” otwiera formularz prośby o reset. Link z wiadomości otwiera formularz nowego hasła; po zapisie użytkownik wraca do logowania. Tokeny są w cookies HttpOnly, a frontend współdzieli odświeżanie access tokenu między równoległymi żądaniami.
