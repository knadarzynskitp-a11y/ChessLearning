# Kurs gambitu królewskiego — JSON po polsku

Plik `gambit-krolewski.pl.json` jest samodzielnym zbiorem danych do odczytu przez backend Node.js oraz aplikacje React i React Native. Jest zapisany w UTF-8. Typy danych opisano w `course.types.ts`.

## Zawartość

- 12 sekcji: wprowadzenie, szybki start, 9 rozdziałów teoretycznych oraz partie modelowe i posłowie.
- 319 lekcji odpowiadających 319 osobnym zapisom PGN, w kolejności źródłowej.
- 9323 wystąpienia półruchów, liczone łącznie we wszystkich lekcjach.
- 2578 przypisań komentarzy do pozycji, odwołujących się do 1129 różnych komentarzy.
- Polskie nazwy sekcji i lekcji oraz polskie tłumaczenia wszystkich 1129 różnych komentarzy. Komentarze zawierające wyłącznie notację szachową zachowują tę notację.
- Zachowane angielskie teksty źródłowe w polach `sourceText`, oryginalne nagłówki w `sourceHeaders` oraz nazwy w `sourceTitle`.

## Odczyt lekcji

```js
import { readFile } from 'node:fs/promises';

const course = JSON.parse(
  await readFile('./gambit-krolewski.pl.json', 'utf8')
);

const chapter = course.chapters[1]; // Szybki start
const lesson = chapter.lessons[0];
const start = lesson.nodes[lesson.startNodeId];
const firstMove = lesson.nodes[start.next[0]];

console.log(firstMove.san); // e4
const explanations = firstMove.commentIds.map(
  id => course.comments[id].text
);
console.log(explanations);
```

`commentIds` dotyczą pozycji **po wykonaniu ruchu** danego węzła, zgodnie z umiejscowieniem komentarzy w PGN. Komentarze przed pierwszym ruchem są przypisane do korzenia `n0000`. Nie każdy ruch ma objaśnienie, dlatego pusta tablica jest prawidłowa.

Każda lekcja zaczyna się od `initialFen`. Korzeń nie wykonuje ruchu. Kolejne ruchy odczytuje się z `mainline` lub przez `next`. Liczba `ply` oznacza półruch, więc dwa kolejne węzły zwykle odpowiadają jednemu numerowi ruchu. Wszystkie lekcje z tego pliku zaczynają się od standardowej pozycji początkowej.

Ruchy zapisano w standardzie **SAN**: `Nf3`, `Bc4`, `Qh5+`, `O-O` itd. Zachowano standardowe litery figur, również w tłumaczonych komentarzach, aby nie zmieniać treści wariantów. Interfejs może wyświetlać symbole figur lub polskie oznaczenia. SAN to nie UCI: w polu `san` nie należy oczekiwać `g1f3`. Pozycje po kolejnych ruchach aplikacja może wyliczać przez odtworzenie SAN od `initialFen`; ten eksport nie zawiera wyliczonych FEN-ów po każdym ruchu ani ruchów UCI.

Węzły mają identyfikatory lokalne dla lekcji. Aby zapisać postęp, użyj razem `course.id`, `lesson.id` i `node.id`. Identyfikatory zachowają znaczenie przy niezmienionej kolejności tego eksportu; po ponownym podziale lub uporządkowaniu PGN potrzebna jest migracja postępów.

## Warianty i komentarze

W tym konkretnym PGN nie ma zagnieżdżonych wariantów RAV zapisanych w nawiasach poza komentarzami. Warianty kursu wyeksportowano jako osobne zapisy, więc zachowano je jako osobne lekcje. Nie scalono ich automatycznie w jedno drzewo, aby nie pomieszać objaśnień i kontekstu lekcji.

Pole `next` jest tablicą i pozwala opisać rozgałęzienia w następnych kursach, ale tutaj każdy węzeł ma najwyżej jednego następnika. Dodatkowe linie szachowe wpisane przez autora **wewnątrz komentarzy** pozostały w tekście. Nie zamieniono ich automatycznie na klikalne warianty.

Powtarzające się komentarze trafiły do wspólnego słownika `comments`. Usunięto tylko różnice w białych znakach, nie połączono różnych treści. Dzięki temu to samo objaśnienie ma spójne tłumaczenie w każdej lekcji.

Plany oraz ostrzeżenia podane przez autora są częścią polskiego pola `text`. Nie wygenerowano dodatkowych planów ani wyjaśnień dla ruchów, które nie miały komentarza. Wyodrębnienie planów do osobnego pola byłoby kolejnym etapem redakcji materiału.

Znaczniki eksportu `@@StartBracket@@` i `@@EndBracket@@` zastąpiono nawiasami w tłumaczeniu. Osadzony diagram FEN zapisano w `diagrams`; w odpowiednim miejscu tekstu znajduje się `[Diagram 1]`. Pole `sourceText` zachowuje oryginalne znaczniki.

## Uwagi do źródła i tłumaczenia

Oceny pozycji są ocenami autora kursu, a nie wynikiem nowej analizy silnikowej. Tłumaczenie obejmuje cały materiał; nie przeszło niezależnej redakcji szachowej przez człowieka.

W czterech komentarzach dodano osobne pole `translatorNote`, aby oddzielić uwagę tłumacza od tekstu autora:

- `c0154`: powtórzony numer ruchu w komentarzu źródłowym; zachowano zapis.
- `c0247`: urwane zdanie „With an”; nie dopisano dalszego ciągu.
- `c0285`: manewr `Nc3-d3`, który nie jest pojedynczym legalnym ruchem skoczka; zachowano zapis.
- `c1101`: brak przeczenia w angielskim zdaniu; tłumaczenie oddaje logiczny sens unikania złej pozycji.

Kontrola eksportu obejmuje zgodność kolejności wszystkich ruchów, przypisań komentarzy, nagłówków i wyników, kompletność tłumaczeń, składnię zapisu SAN oraz poprawność odwołań między węzłami. Nie obejmuje niezależnej weryfikacji legalności ruchów na szachownicy ani ocen silnikowych.
