# Chesslearning

Frontend React + TypeScript + Vite, backend Node.js + Express i MongoDB/Mongoose oraz Redis. Kursy oraz polskie objaśnienia są odczytywane z JSON.

Aplikacja React Native + Expo dla Androida i iOS znajduje się w [mobile](mobile/README.md). Ukończenie lekcji jest zapisywane na koncie w MongoDB i widoczne jako zielony ptaszek na webie i w aplikacji. Lekcja zostaje ukończona po rozegraniu całego wariantu; powtórzenie nie usuwa ukończenia. W trybie lokalnego API Vite postęp zapisuje się w ignorowanym folderze `frontend/.local` i dotyczy tylko tego trybu.

Web dopasowuje układ do telefonów, tabletów i komputerów. Na mniejszych ekranach nagłówek jest nad szachownicą, trener pod nią, a przyciski mają większy obszar dotyku.

Web obsługuje również [instalację PWA i aktualizacje](frontend/README.md#instalacja-pwa). To instalowana z przeglądarki wersja webowa; projekt React Native pozostaje osobną aplikacją.

## Docker — codzienna praca

Uruchom Docker Desktop. W głównym folderze `Chesslearning`:

```powershell
docker compose up --build --watch
```

Frontend: http://127.0.0.1:5173. Backend: http://127.0.0.1:3000/api. MongoDB: `mongodb://127.0.0.1:27017/chesslearning`.

Polecenie buduje i uruchamia frontend, backend, MongoDB oraz Redis. MongoDB i Redis muszą przejść sprawdzenie gotowości przed backendem; frontend czeka na gotowe API. Dane konta z hasłem tymczasowym są w `backend/.env`; przy pierwszym uruchomieniu konto zostanie utworzone w MongoDB. Przeglądarka wysyła żądania przez proxy Vite do backendu, więc logowanie z cookie działa pod adresem frontendu.

Compose Watch synchronizuje kod z kontenerami. React odświeża widok, a backend restartuje się po zmianie kodu i kursów. Zmiana `package.json` lub `package-lock.json` przebudowuje odpowiedni obraz. Kontenery instalują własne zależności Linuksa; nie korzystają z lokalnego `node_modules` z Windows. Pliki `.env` nie są kopiowane do obrazów.

Na innym komputerze, przed pierwszym startem, przygotuj konfigurację konta:

```powershell
Copy-Item backend/.env.example backend/.env
```

Ustaw `ADMIN_EMAIL` i `ADMIN_PASSWORD` w `backend/.env`. W tym projekcie plik jest już przygotowany. Zmiana hasła w konfiguracji nie zmienia hasła już utworzonego konta.

Po zmianie `backend/.env` odtwórz kontener backendu:

```powershell
docker compose up -d --force-recreate backend
```

Uruchomienie w tle bez synchronizowania kodu:

```powershell
docker compose up -d --build
```

Logi i zatrzymanie:

```powershell
docker compose logs -f frontend backend
docker compose down
```

`docker compose down` zachowuje bazę w nazwanym wolumenie. Uruchomienia lokalne przez `npm run dev` należy zatrzymać przed startem kontenerów, jeśli używają tych samych portów.

To konfiguracja do pracy lokalnej z Vite i odświeżaniem kodu. Instrukcje działania API oraz uruchamiania bez Dockera są w [backend/README.md](backend/README.md) i [frontend/README.md](frontend/README.md).

Przy pierwszym logowaniu trzeba zmienić hasło tymczasowe. Logowanie używa access JWT i rotowanego refresh tokenu. Konfiguracja Nodemailera i resetu hasła jest opisana w [instrukcji backendu](backend/README.md).
