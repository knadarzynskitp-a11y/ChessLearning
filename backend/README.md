# Chesslearning API

Node.js + TypeScript + Express, MongoDB/Mongoose, Redis, JWT i Nodemailer. Struktura jak w SeatLock: routes → controllers → services → repositories, z portami i adapterami infrastruktury.

## Start

W głównym folderze Chesslearning:

```powershell
docker compose up --build --watch
```

Compose uruchamia frontend, backend, MongoDB i Redis. Instrukcja jest w [README projektu](../README.md).

Lokalnie, poza Dockerem, uruchom MongoDB i Redis, ustaw `backend/.env`, a następnie w folderze backend:

```powershell
npm install
npm run dev
```

Domyślne adresy: API `http://127.0.0.1:3000/api`, MongoDB `mongodb://127.0.0.1:27017/chesslearning`, Redis `redis://127.0.0.1:6379`.

## Zakładanie kont

Nie ma publicznej rejestracji. Podajesz tylko `ADMIN_EMAIL` i hasło tymczasowe `ADMIN_PASSWORD` w `.env`, a następnie:

```powershell
npm run user:create
```

Pierwsze konto jest również tworzone podczas startu serwera, jeśli nie istnieje. Istniejące konto nie jest nadpisywane przez konfigurację.

Skrypt zapisuje w MongoDB `email`, `passwordHash`, `mustChangePassword: true` i `passwordVersion: 0`. Hasło tymczasowe jest hashowane przez bcrypt. Nie wpisuj jawnego hasła do `passwordHash`. Starsze hashe scrypt nadal można zweryfikować; nowe hasła są hashowane przez bcrypt.

Przy ręcznym tworzeniu dokumentów w bazie użyj poprawnego hasha bcrypt. Brak `mustChangePassword` w starszych dokumentach jest traktowany jako obowiązek zmiany hasła. Hasła użytkownika muszą mieć co najmniej 12 znaków i nie mogą przekroczyć limitu bcrypt wynoszącego 72 bajty UTF-8.

## Logowanie i zmiana hasła

- Access token: podpisany JWT HS256, ważny 15 minut, cookie `accessToken`.
- Refresh token: losowe 64 bajty, ważny 90 dni, cookie `refreshToken`; MongoDB przechowuje tylko jego hash.
- Oba cookies są HttpOnly i SameSite=Strict; w produkcji również Secure. Tokeny nie trafiają do localStorage ani JSON odpowiedzi.
- `POST /api/auth/refresh` rotuje refresh token atomowo. Ponowne użycie zużytego tokenu unieważnia jego rodzinę.
- Frontend automatycznie odnawia dostęp po HTTP 401 i ponawia żądanie tylko raz; równoległe żądania współdzielą odświeżanie.
- Wylogowanie usuwa refresh tokeny danej rodziny, a Redis blokuje powiązane access tokeny.
- `mustChangePassword: true` wymusza formularz zmiany hasła. Backend zwraca 403 przy próbie odczytu kursów przed zmianą.
- Zmiana lub reset hasła zwiększa `passwordVersion`, unieważnia stare access i refresh tokeny oraz dotychczasowe linki resetujące. Po zmianie hasła tymczasowego użytkownik dostaje nowe tokeny i przechodzi do kursów.

## Redis i limity

Liczniki są współdzielone w Redisie. Przyrost i ustawienie czasu wygaśnięcia wykonuje atomowo skrypt Lua. Niedostępny Redis blokuje chronione operacje, zamiast wyłączać limity. Compose zapisuje Redis w wolumenie z AOF.

| Operacja | Limit |
| --- | --- |
| Logowanie | 10/minutę na IP i 10/15 minut na e-mail |
| Refresh | 60/minutę na IP |
| Prośba o reset | 5/15 minut na IP i 3/godzinę na e-mail |
| Ustawienie hasła z linku | 10/15 minut na IP |
| Zmiana hasła zalogowanego użytkownika | 5/15 minut na użytkownika |

HTTP 429 zawiera `Retry-After`. `TRUST_PROXY` określa liczbę zaufanych proxy; domyślnie 0. Compose ustawia 1 dla proxy Vite. Przy wdrożeniu dopasuj tę wartość do rzeczywistej konfiguracji reverse proxy.

## Reset hasła i Gmail

Tak jak w SeatLock, w `backend/.env` ustaw tylko dane konta wysyłającego:

```dotenv
USER_EMAIL=twoje-konto@gmail.com
USER_PASS='haslo-aplikacji-google'
```

Nodemailer używa `service: "gmail"`, a nadawcą jest `USER_EMAIL` z nazwą Chesslearning. Nie konfigurujesz hosta, portu ani osobnego adresu nadawcy. `USER_PASS` to hasło aplikacji Google; jego utworzenie wymaga włączonej weryfikacji dwuetapowej. Instrukcja: https://support.google.com/accounts/answer/185833

`JWT_SECRET` został już wygenerowany w lokalnym `.env`. Do wdrożenia ustaw `PUBLIC_APP_URL` i `FRONTEND_URL` na adres aplikacji z HTTPS. Nie zmieniaj sekretu JWT przy każdym restarcie.

Link resetujący jest jednorazowy i ważny 15 minut. Token jest losowy, a baza przechowuje jego hash. Adres linku pochodzi z konfiguracji serwera. Token znajduje się we fragmencie URL, więc nie jest przesyłany w adresie żądania HTTP strony. Link otwiera formularz, a dopiero zapis hasła zużywa token.

Prośba o reset zwraca taki sam komunikat dla istniejącego i nieistniejącego konta. Wysyłka działa asynchronicznie przez Nodemailer; niepowodzenie jest logowane bez treści linku i hasła aplikacji. Bez `USER_EMAIL` i `USER_PASS` endpoint zwraca 503. Po resecie trzeba zalogować się nowym hasłem.


## API

| Metoda | Endpoint | Dane |
| --- | --- | --- |
| GET | `/api/health` | Stan MongoDB i Redis |
| POST | `/api/auth/login` | `{ email, password }` → `{ email, mustChangePassword }` i cookies |
| POST | `/api/auth/refresh` | Rotacja tokenów z cookies |
| GET | `/api/auth/logged` | `{ email, mustChangePassword }` |
| POST | `/api/auth/logout` | Unieważnienie tokenów i usunięcie cookies |
| POST | `/api/auth/change-password` | `{ currentPassword, newPassword }`; wymaga access tokenu |
| POST | `/api/auth/forgot-password` | `{ email }` |
| POST | `/api/auth/reset-password` | `{ token, newPassword }` |
| GET | `/api/courses` | Metadane kursów |
| GET | `/api/courses/:courseId` | Rozdziały i spis lekcji |
| GET | `/api/courses/:courseId/lessons/:lessonId` | Jedna lekcja i potrzebne polskie komentarze |

Kursy wymagają ważnego access tokenu i zmienionego hasła. Nadal są wczytywane z `data/courses/*.json`. Odpowiedzi mają postać `{ success: true, data: ... }`, a błędy `{ success: false, message: "..." }` z odpowiednim statusem HTTP.

## Sprawdzenie

```powershell
npm run build
npm test
```

Testy integracyjne wymagają osobnego MongoDB i osobnego indeksu Redis:

```powershell
$env:MONGODB_TEST_URI='mongodb://127.0.0.1:27017/chesslearning_test_auth'
$env:REDIS_TEST_URL='redis://127.0.0.1:6379/15'
npm test
```

Testy nie wysyłają wiadomości do zewnętrznych skrzynek. Testy repozytoriów wymagają tylko testowego MongoDB; testy HTTP wymagają MongoDB i Redis. Brak usług oznacza pominięcie odpowiednich testów integracyjnych.

## Nagłówki bezpieczeństwa

Helmet działa globalnie przed parserem JSON, CORS i endpointami, obejmując również odpowiedzi błędów. Ustawia między innymi Content-Security-Policy, X-Frame-Options, X-Content-Type-Options i Referrer-Policy. Cache-Control pozostaje ustawiony na no-store.

HSTS oraz dyrektywa upgrade-insecure-requests są włączone przy NODE_ENV=production. W lokalnym trybie HTTP pozostają wyłączone. Nagłówki dotyczą odpowiedzi backendu; nagłówki strony frontendu ustawia jego serwer lub reverse proxy przy wdrożeniu.
