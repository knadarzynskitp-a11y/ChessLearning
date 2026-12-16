# Dwa kursy zaimportowane z Lichess

Kursy mają ten sam format `schemaVersion: 1.0.0` co dotychczasowy kurs gambitu królewskiego. Korzystają z istniejącego API, webu, PWA i React Native.

| Plik | Strona treningowa | Rozdziały | Lekcje | Komentarze |
| --- | --- | ---: | ---: | ---: |
| `najdorf.pl.json` | czarne | 34 | 105 | 206 |
| `partia-angielska.pl.json` | białe | 22 | 24 | 201 |

Najdorf pochodzi ze studium „Sicilian Najdorf Repertoire” użytkownika Mr_Penings, a partia angielska ze studium „English Opening!” użytkownika SiddSai. Oryginalne nagłówki, informacje o autorach i odnośniki są w `sourceHeaders`. Pliki źródłowe identyfikuje suma SHA-256 w `source`.

Każda główna linia jest osobną lekcją. Pozostałe linie drzewa PGN również udostępniono jako lekcje, aby istniejący trener mógł je odtwarzać bez zmiany interfejsu. Pełne oryginalne drzewo węzłów znajduje się w pierwszej lekcji danego rozdziału. Dodatkowe lekcje zawierają wybrane ścieżki tego drzewa. `sourceRecordIndex` wskazuje zapis w oryginalnym PGN, numerowany od 1.

W pliku Najdorfa było 38 zapisów PGN. Cztery puste nagłówki organizacyjne bez ruchów i objaśnień pominięto jako samodzielne lekcje. Zachowano wszystkie 1307 wystąpień ruchów z oryginalnych drzew, w tym 71 odgałęzień RAV. Ćwiczenia rozpoczynające się z gotowych pozycji zachowują FEN źródłowy, również gdy ruch przypada czarnym. Warianty analizujące błędy są analizą treści autora, a nie niezależnymi zaleceniami silnika.

W angielskim zachowano wszystkie 22 zapisy, 341 ruchów oryginalnych drzew i 21 odgałęzień RAV. Dziewiętnaście końcowych ścieżek z celowo błędnymi lub odrzuconymi odpowiedziami z quizu pozostawiono w drzewach źródłowych, ale nie wystawiono jako osobnych lekcji do trenowania. Poprawne alternatywy pozostają dostępne. Rozdziały opisowe bez ruchów także zachowano.

Objaśnienia i tytuły rozdziałów przetłumaczono na polski; nazwiska zawodników i notację SAN pozostawiono bez zmian. `sourceText` przechowuje oryginalne komentarze, w tym znaczniki Lichess. Zaznaczenia pól `csl` i strzałek `cal` opisano po polsku w tekście, wraz z kolorami i polami. Interfejs nie rysuje tych oznaczeń jako nakładek. Znaczniki autorstwa `anno` pozostają w źródle, a nie w objaśnieniach dla ucznia.

Oceny silnika i opinie pochodzą od autorów studiów. Nie zastąpiono ich nową analizą ani nie dopisano objaśnień tam, gdzie źródło ich nie zawierało.

Tłumaczenia wykorzystywane do powtórzenia importu znajdują się w `backend/data/course-translations`. Import nie zmienia identyfikatorów dotychczasowego kursu ani jego postępu.

Ponowny import i weryfikacja:

```powershell
node backend/scripts/importPgnCourses.mjs "ścieżka-do-Najdorf.pgn" "ścieżka-do-English.pgn"
node backend/scripts/validateImportedCourses.mjs "ścieżka-do-Najdorf.pgn" "ścieżka-do-English.pgn"
```

Walidator niezależnie porównuje główne linie z parserem PGN `chess.js`, odtwarza wszystkie węzły JSON i sprawdza legalność ruchów, FEN-y, kolejność i stronę ruchu, identyfikatory oraz kompletność komentarzy. Nie wymaga nowych bibliotek.

## Kursy Dawida Czerwa

Plik `czerw.pl.json` łączy 4 podkursy w jednym kursie. Opcjonalne pole `subcourses: [{id, title, chapterIds}]` grupuje sekcje z `chapters`; kursy bez tego pola działają jak dotąd.

Partia jest jedną lekcją. Plik z teorią daje lekcję z linią główną i osobną lekcję dla każdego wariantu. Pozycja z pytaniem i jej rozwiązanie tworzą jedną lekcję „Zadanie”. Puste zapisy oraz 14 wariantów z błędem czarnych lub końcową przewagą białych nie są osobnymi lekcjami.

```powershell
node backend/scripts/importCzerwCourse.mjs "ścieżka-do-folderu-Kursy Czerw"
node backend/scripts/validateCzerwCourse.mjs "ścieżka-do-folderu-Kursy Czerw"
```
