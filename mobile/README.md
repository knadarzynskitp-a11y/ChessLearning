# Chesslearning mobile

React Native + TypeScript + Expo SDK 58. Android i iOS korzystają z tego samego backendu oraz postępu użytkownika co web. Aplikacja zawiera logowanie, zmianę hasła tymczasowego, wysłanie linku resetującego, kursy i wyszukiwanie lekcji, trening ruchów, podpowiedzi, odpowiedź przeciwnika po sekundzie, komentarze i diagramy, historię rozegranych ruchów oraz ustawienia szachownicy. Układ obsługuje telefony, orientację poziomą i tablety.

## Uruchomienie

Użyj wspieranej wersji Node.js: 22.13+, 24.3+ albo 26+. Expo nie wspiera Node 25.

Uruchom backend, MongoDB i Redis zgodnie z głównym README. Tryb lokalnego API Vite nie obsługuje mobilnego logowania tokenami.

W folderze `mobile`:

```powershell
npm ci
Copy-Item .env.example .env
npm start
```

W emulatorze Androida domyślne `http://10.0.2.2:3000/api` wskazuje na komputer. Dla symulatora iOS na Macu ustaw `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000/api`. Natywne budowanie i symulator iOS wymagają macOS.

Na fizycznym telefonie z Expo Go ustaw w `.env` adres komputera w sieci lokalnej, np. `EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api`. Telefon i komputer muszą być w tej samej sieci. Po zmianie adresu uruchom ponownie Metro.

Aby udostępnić backend i web na telefonie, w głównym folderze projektu uruchom (podstaw adres swojego komputera):

```powershell
$env:APP_HOST = "0.0.0.0"
$env:FRONTEND_URL = "http://192.168.1.20:5173"
docker compose up -d --build --force-recreate backend frontend
```

MongoDB i Redis pozostają dostępne tylko lokalnie. Otwórz web pod tym samym adresem `FRONTEND_URL`. Jeśli Windows zapyta o sieć, pozwól na dostęp w sieci prywatnej dla używanych portów. Domyślna konfiguracja Dockera udostępnia usługi tylko na `127.0.0.1`.

## Tokeny i postęp

Access JWT jest przechowywany w pamięci i wysyłany w nagłówku `Authorization: Bearer`. Rotowany refresh token trafia do Expo SecureStore. Backend zapisuje wyłącznie jego hash i używa istniejącej kontroli unieważnień w Redis. Aplikacja odświeża access token po 401 i odtwarza logowanie po ponownym uruchomieniu. Wylogowanie unieważnia rodzinę tokenów na serwerze. Połączenie produkcyjne musi korzystać z HTTPS.

`GET /api/progress` pobiera ukończenia bieżącego konta. `POST /api/progress/:courseId/:lessonId` zapisuje ukończenie. Web i mobile wywołują ten sam endpoint po rozegraniu ostatniego ruchu. Powrót do aplikacji lub karty webu ponownie pobiera postęp. Błąd zapisu wyświetla przycisk ponowienia; zielony ptaszek pojawia się po potwierdzonym zapisie. Wcześniejszych ukończeń nie da się odtworzyć, ponieważ poprzednia wersja nie zapisywała ich na koncie.

## Sprawdzenie

```powershell
npm run typecheck
npm run export
npx expo install --check
```

Eksport pakuje kod JavaScript i zasoby obu platform. Nie tworzy APK ani IPA. Instalatory wymagają osobnego natywnego builda i konfiguracji podpisywania.
