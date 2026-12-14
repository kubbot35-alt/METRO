# Depot R-3 Mokotów Overhaul (v2.1)

## Cel zmiany
Przebudowa sceny startowej **Zajezdni Tramwajowej R-3 Mokotów (ul. Woronicza)** w module Tramwajów Warszawskich (Three.js) tak, aby tor wyjazdowy był w 100% drożny i pozbawiony blokujących brył, a hala, plac manewrowy, tory z rozjazdami, sieć trakcyjna 600V oraz oświetlenie tworzyły spójną, realistyczną zajezdnię WTP. Kabina motorniczego, HUD oraz moduł Metra Warszawskiego pozostały bez zmian.

## Zakres zmian

### 1. Czyste torowisko i eliminacja kolizji obiektów ulicznych
- **Specyfikacja skrajni i układu torowego** (`src/modules/trams/scene/depotR3LayoutSpec.ts`):
  - Zdefiniowano dokładne granice kompleksu R-3 (`s = 12..90 m`), osie 3 torów hali (`x = -5.8, 0, +5.8 m`), skrajnię toru wyjazdowego (`|x| < 1.65 m`, `y < 4.95 m`) oraz funkcję walidującą `findDepotTrackIntrusions`.
- **Usunięcie przeszkód z toru i hali** (`trackAndCatenaryBuilder.ts`, `tramTrackbedDetailBuilder.ts`, `depotR3HallBuilder.ts`):
  - Wyeliminowano słupy trakcyjne ulicy (`s = 14 m, 48 m`), krawężniki torowiska ulicznego, przejście dla pieszych w strefie zwrotnicy (`s = 70 m`) oraz budynki/drzewa kolidujące z obszarem zajezdni R-3 (`s = 0..90 m`).
  - Zastąpiono bryłowy prostokątny model odstawionego wagonu szczegółowym, wieloczęściowym tramwajem odstawionym na bocznym Torze 1 (`x = -5.8 m`) oraz odsłonięto światło bramy wyjazdowej Toru 2 w kierunku placu i ul. Woronicza.

### 2. Architektura 3-torowej hali R-3, placu manewrowego, sieci 600V i sygnalizacji
- **Proceduralne materiały PBR i oznakowanie WTP** (`src/modules/trams/scene/depotR3Materials.ts`):
  - Beton przemysłowy hali z dylatacjami, ściany z cegły warszawskiej i szarego cokołu warsztatowego, kostka/tłuczeń placu manewrowego oraz czytelne tablice kierunkowe (`TOR 1 · POSTÓJ`, `TOR 2 · WYJAZD → UL. WORONICZA`, `TOR 3 · PRZEGLĄD / MYJNIA`, `ZAJEZDNIA R-3 MOKOTÓW`).
- **Hala postojowo-obsługowa** (`src/modules/trams/scene/depotR3HallBuilder.ts`):
  - Kratownice stalowe dachu, świetlik kalenicowy i pasy okien podstropowych, podwieszane oprawy LED, zagłębione kanały przeglądowe z szynami stalowymi (`1435 mm`) i oświetleniem kanałowym, trzybramowa elewacja wyjazdowa.
- **Plac manewrowy, rozjazdy, sieć trakcyjna i sygnalizatory** (`src/modules/trams/scene/depotR3YardBuilder.ts`, `depotR3AndLine17Rig.ts`):
  - Układ 3 torów z płynnie schodzącymi się rozjazdami łukowymi do toru wyjazdowego (`s = 76 m`), napęd zwrotnicowy, bramki i słupy trakcyjne z wysięgnikami oraz przewód jezdny na dokładnej wysokości **`5.35 m`** (zgodnej z wysokością podniesionego pantografu na całej trasie i w zajezdni).
  - Sygnalizatory zajezdniowe SB (przy bramie i przed zwrotnicą wyjazdową), tabliczki kierunkowe WTP oraz odświeżona myjnia `MYJNIA TW · R-3` na Torze 3.

### 3. Spójne oświetlenie i atmosfera
- (`src/modules/trams/scene/tramAtmosphereRig.ts`, `depotR3AndLine17Rig.ts`):
  - Złagodzono natężenie światła słonecznego i zrównoważono `HemisphereLight` z trzema miękkimi światłami wypełniającymi wewnątrz hali oraz delikatną mgłą `FogExp2` na dalszym planie, eliminując przepalenia krawędzi i zlewanie się brył.

## Weryfikacja
- Testy jednostkowe (`src/domain/depotR3OverhaulV21.test.ts` + pełny pakiet regresyjny tramwajów i metra).
- Weryfikacja kompilacji (`compile_applet`), lintowania (`lint_applet`) oraz zrzutów ekranu w przeglądarce Playwright (widok z kabiny w hali R-3, wyjazd z hali na plac z podniesionym pantografem przy sieci `5.35 m`, kontrola regresji Linii 17 i Metra).
