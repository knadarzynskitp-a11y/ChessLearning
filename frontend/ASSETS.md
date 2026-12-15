# Grafiki aplikacji

## Dźwięk ruchu

`public/sounds/move.mp3` to plik `chess-com-piece-move.mp3` dostarczony przez użytkownika. Ten sam plik jest używany w `mobile/assets/sounds/move.mp3`.

## Figury

Gotowe zestawy Neo, Alpha i Wood pochodzą z publicznego CDN Chess.com. W projekcie znajdują się lokalne kopie 36 plików PNG, po 12 na zestaw:

```text
public/pieces/neo/
public/pieces/alpha/
public/pieces/wood/
```

Adresy źródłowe:

```text
https://images.chesscomfiles.com/chess-themes/pieces/neo/150/{piece}.png
https://images.chesscomfiles.com/chess-themes/pieces/alpha/150/{piece}.png
https://images.chesscomfiles.com/chess-themes/pieces/wood/150/{piece}.png
```

`{piece}`: `bb`, `bk`, `bn`, `bp`, `bq`, `br`, `wb`, `wk`, `wn`, `wp`, `wq`, `wr`. Źródło i prawa do oryginalnych grafik: Chess.com. Ten opis nie nadaje dodatkowej licencji na te grafiki.

Podczas korzystania z aplikacji figury są wczytywane z jej własnego serwera. Nie wymagają połączenia z CDN Chess.com.

## Ikona

`public/assets/app-icon.png` — osobna ikona z niebieskim pionkiem na przezroczystym tle, wygenerowana wbudowanym narzędziem imagegen. Rozdzielczość: 1254 × 1254 px.

Prompt:

> Use case: logo-brand. Asset type: app icon and small brand mark for a chess learning app. Create a single clean blue chess pawn, visually in the friendly rounded dimensional style of the chess.com green pawn app mark but recolored rich medium blue and light sky blue. A recognizable pawn: round spherical head, short elegant tapered neck/body and broad beveled oval pedestal. Slight 3/4 perspective with gentle highlights and subtle depth, crisp vector-like silhouette, not photorealistic. The pawn must fill the central 78% of a square composition. Transparent background, no square tile behind it, no text, no letters, no watermark, no extra objects. Clear and readable at 32 pixels. Blue only for the pawn, no green. Output one standalone icon.

## Trener

Metoda: wbudowane narzędzie imagegen, nowy obraz z przezroczystym tłem.

Plik w aplikacji: C:/Users/knada/Desktop/Programowanie_2026/Chesslearning/frontend/public/assets/coach-avatar.png

Prompt:

Use case: illustration-story. Asset type: small chess coach avatar for a dark gray chess learning application with blue accents. Create one polished friendly adult male chess tutor character, head and shoulders, facing forward with slight three-quarter angle. Short neatly styled brown hair, tasteful short beard, thin dark round glasses, navy blue casual jacket over a muted slate-blue shirt. Warm attentive expression, professional and approachable. Clean high-quality 2D vector-like editorial cartoon, crisp silhouettes, tasteful shading, consistent with premium chess app mascot avatars. Transparent background. Square composition with head and shoulders centered and enough clearance from edges. It must remain readable at 72 pixels. No text, no chess pieces, no board, no logos, no surrounding circle or tile, no watermark. Original character design.


