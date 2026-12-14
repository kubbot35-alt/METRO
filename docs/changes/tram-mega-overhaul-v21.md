# Mega Overhaul v2.1 — Tramwaje Warszawskie (Architektura, Torowisko, Zajezdnia R-3 i Fizyka)

## Podsumowanie zmian
Przebudowano fundament przestrzenny, układ torowy, zajezdnię R-3 Mokotów, pętle końcowe, fizykę prowadzenia oraz kamery/lusterka w module **Tramwaje Warszawskie**, przy 100% zachowaniu nienaruszonego modułu **Metra Warszawskiego** (M1, M2, M3, STP Kabaty, łącznik Świętokrzyska).

## Kluczowe filary przebudowy

1. **Zajezdnia Tramwajowa R-3 Mokotów (ul. Woronicza) — wydzielony kompleks zajezdniowy**
   - Cały kompleks zajezdni R-3 Mokotów odsunięto bocznie na zachód od ulicy Woronicza (`x = -24,0 m`), z pełnym ogrodzeniem, halą postojowo-obsługową (3 stanowiska + kanały przeglądowe + dachowe kratownice stalowe), torami odstawczymi i siecią 600V DC.
   - Bramownica „ZAJEZDNIA R-3 MOKOTÓW” oraz portiernia stoją wyłącznie nad bramą wyjazdową z zajezdni (`s = 108 m`, `x = -24,0 m`) — nigdy nad pasami ruchu ulicy.
   - Dodano 100-metrowy łuk wyjazdowy C2 (`s = 108..208 m`) włączający się w ul. Woronicza realistycznym rozjazdem 3D (`depotR3WoroniczaTurnoutBuilder.ts`: iglice, szyny skrzydłowe, kierownica, krzyżownica, napęd zwrotnicowy i rozjazd sieci jezdnej 600V).

2. **Ciągłość szyn stalowych (0,088 m) i sieci 5,35 m — zero przeszkód w skrajni**
   - Wprowadzono jednolitą hierarchię wysokości (`TRAM_STEEL_RAIL_TOP_Y_M = 0,088 m` ponad asfaltem `0,01 m`, rozchodnikiem `0,025 m`, tłuczniem `0,04 m`, płytami przejazdowymi `0,042 m` i pasami zebry `0,052 m`), dzięki czemu szyny nigdy nie znikają pod nawierzchnią.
   - Kinematyka pantografu (2-ramienny układ nożycowy z dokładnym rozwiązaniem trygonometrycznym) na wszystkich 3 wagonach (`Pesa 120Na Swing`, `Konstal 105Na`, `Hyundai Rotem 140N Warsolino`) utrzymuje fizyczny styk ślizgacza z przewodem jezdnym na wysokości `5,35 m`.

3. **Realistyczne odstępy przystanków (350–650 m) i wydzielone pętle końcowe**
   - Rozciągnięto trasę Linii 9 do `3680 m` (odstępy przystanków `400–460 m`) i Linii 17 do `3820 m` (odstępy `440–500 m`).
   - Pętla **PKP Służewiec (Pętla)** znajduje się teraz na krańcu Linii 17 (`s = 3640 m`, `3532 m` za bramą R-3 Mokotów), całkowicie wyeliminowano konflikt z zajezdnią.
   - Ruch AI (samochody i autobusy) pozostaje wyłącznie w korytarzach ulicznych, poza zajezdnią i placami pętlowymi.

4. **Płynna jazda po łukach, przechyłka toru i niezawodny rozruch `[U]`/`[P]`/`[G]`**
   - Dodano łagodną przechyłkę toru (`rollRad`) wyliczaną z krzywizny ze znakiem (`evaluateSignedCurvature`) dla wszystkich członów składu i kamery kabinowej.
   - Wyłącznik szybki `[G]` (`WS 600V`) automatycznie zeruje nastawnik i załącza baterię, dzięki czemu nigdy nie blokuje się w stanie „rozłączony”.
   - Rozdzielono komunikaty skrótów `[B]` (dzwonek) oraz `[H]` (ukryj/pokaż HUD).

5. **Naprawione lusterka kabinowe, kamery 1–5 i czysty HUD**
   - Podczas renderowania obu lusterek bocznych tymczasowo włączany jest człon czołowy (`setLeadSectionVisible(true)`), dzięki czemu w lusterkach widać drzwi czołowe, bok wagonu i peron.
   - Kamera `5:Panto` korzysta z lokalnych współrzędnych obracanych z kierunkiem jazdy (`computeTramPantographCameraPose`) i została dodana do przełącznika w prawym górnym rogu HUD-u.
