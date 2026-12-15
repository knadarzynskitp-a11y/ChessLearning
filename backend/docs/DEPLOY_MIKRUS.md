# Wdrożenie na Mikrusa (1 GB RAM)

Wersja produkcyjna używa `compose.prod.yaml`:

- `backend`: skompilowany TypeScript, `NODE_ENV=production`, kursy wbudowane w obraz.
- `frontend`: zbudowany Vite serwowany przez nginx, który przekazuje `/api` do backendu.
- `mongo` (cache WiredTiger 0,25 GB) i `redis` bez publicznych portów.

Na zewnątrz wystawiony jest tylko port `APP_PORT` (domyślnie 8080). Zmierzone zużycie pamięci to około 370 MB.

Obrazy budujemy lokalnie, bo `npm ci` i build frontendu przy 1 GB RAM mogą przerwać się z braku pamięci. Serwer tylko je uruchamia.

## 1. Serwer (jednorazowo)

```bash
ssh root@NAZWA.mikrus.xyz -p PORT_SSH
curl -fsSL https://get.docker.com | sh
docker compose version
grep -c avx /proc/cpuinfo
mkdir -p ~/chesslearning/backend
```

Ostatnia komenda kontrolna musi zwrócić liczbę większą od 0, bo Mongo 8 wymaga AVX.

## 2. Sekrety na serwerze

Plik `~/chesslearning/backend/.env`:

```
JWT_SECRET=wynik_openssl_rand_-hex_32
ADMIN_EMAIL=twoj@mail
ADMIN_PASSWORD=haslo_tymczasowe
USER_EMAIL=konto@gmail.com
USER_PASS=haslo_aplikacji_google
PUBLIC_APP_URL=https://TWOJA-SUBDOMENA
FRONTEND_URL=https://TWOJA-SUBDOMENA
```

`USER_PASS` to hasło aplikacji Google (Konto Google → Bezpieczeństwo → Hasła do aplikacji). Bez `USER_EMAIL`, `USER_PASS` i adresu `https://` backend w produkcji nie wystartuje.

## 3. Budowa obrazów lokalnie (PowerShell, w katalogu projektu)

```powershell
docker compose -f compose.prod.yaml build backend frontend
docker save -o chesslearning.tar chesslearning-backend:prod chesslearning-frontend:prod
scp -P PORT_SSH chesslearning.tar compose.prod.yaml root@NAZWA.mikrus.xyz:~/chesslearning/
```

## 4. Przeniesienie bazy z wersji lokalnej (jednorazowo, opcjonalnie)

Lokalnie, przy działającym `docker compose watch` lub `docker compose up` (PowerShell, w katalogu projektu):

```powershell
docker compose exec mongo mongodump --db chesslearning --gzip --archive=/tmp/chesslearning.archive
docker compose cp mongo:/tmp/chesslearning.archive .\chesslearning.archive
scp -P PORT_SSH chesslearning.archive root@NAZWA.mikrus.xyz:~/chesslearning/
```

Na serwerze, przed pierwszym uruchomieniem backendu:

```bash
cd ~/chesslearning
docker compose -f compose.prod.yaml up -d mongo
docker compose -f compose.prod.yaml cp chesslearning.archive mongo:/tmp/chesslearning.archive
docker compose -f compose.prod.yaml exec mongo mongorestore --gzip --drop --archive=/tmp/chesslearning.archive
```

Konta i postępy są wtedy takie jak lokalnie, więc `ADMIN_EMAIL` i `ADMIN_PASSWORD` w `.env` nie są potrzebne. Sesje są w Redisie, więc po przeniesieniu trzeba zalogować się ponownie.

## 5. Uruchomienie na serwerze

```bash
cd ~/chesslearning
docker load -i chesslearning.tar
docker compose -f compose.prod.yaml up -d --no-build
docker compose -f compose.prod.yaml ps
ss -tlnp | grep 8080
```

Wszystkie usługi powinny mieć status `healthy` lub `Up`. `ss` powinno pokazać nasłuch także na `[::]:8080`, czyli na IPv6.

## 6. Subdomena z HTTPS

Mikrus wystawia aplikację przez własne proxy z certyfikatem. W panelu mikr.us w zakładce „Domeny” dodaj subdomenę na port 8080 (albo na serwerze `domena 8080`). Aplikacja musi już działać na tym porcie. Adres subdomeny wpisz w `.env` jako `PUBLIC_APP_URL` i `FRONTEND_URL`, a potem:

```bash
docker compose -f compose.prod.yaml up -d --no-build --force-recreate backend
```

## Aktualizacja (np. nowe kursy)

W PowerShell, w katalogu projektu:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy.ps1
```

Skrypt buduje obrazy, wysyła je na serwer, uruchamia nową wersję i usuwa stare obrazy. Przy błędzie zatrzymuje się i podaje krok. Dane w Mongo i Redis zostają w wolumenach, a `.env` na serwerze się nie zmienia.

## Diagnostyka

```bash
docker compose -f compose.prod.yaml logs backend --tail 50
docker stats --no-stream
```
