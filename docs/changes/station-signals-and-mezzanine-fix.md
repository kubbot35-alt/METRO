# Naprawa realizmu semaforów oraz przebudowa schodów ruchomych i antresoli (M1 / M2 / M3)

## Zakres zmian

### 1. Autentyczne rozmieszczenie semaforów (zero semaforów na peronach)
- **`src/engine/systems/signalCatalog.ts`**, **`src/engine/systems/signalSystem.ts`**, **`src/domain/trafficDispatcherHelpers.ts`**:
  - Zdefiniowano twardą strefę wykluczenia peronowego (`-132 m` do `+14 m` wokół wskaźnika zatrzymania `W4`) oraz funkcje `isDistanceInsideStationPlatformZone` i `isPortalExitSignalStation`.
  - Przeniesiono semafory wyjazdowe i osłonowe na stacjach końcowych, węzłowych i rozjazdowych za koniec peronu — dokładnie na ścianę czołową portalu tunelu (`+15 m` za `W4`).
  - Pozostałe semafory SBL umieszczono wyłącznie w tunelach szlakowych (`-285 m` / `+55 m`), a semafory masztowe i karzełkowe pozostawiono wyłącznie na powierzchni oraz w STP Kabaty / STP Karolin.
  - Zsynchronizowano współrzędne pomiędzy silnikiem SOP-2, sygnalizacją S1–S13, mapą OCC 2.0 i pociągami AI, eliminując ryzyko fałszywego SPAD przy zatrzymaniu przy `W4`.
- **`src/scene/semaphoreAssets.ts`**, **`src/scene/semaphoreBuilder.ts`**:
  - Semafory tunelowe i portalowe (`kind === 'tunnel'`) montowane są wyłącznie na kompaktowych wspornikach ściennych z kołnierzem mocującym — bez słupów gruntowych.

### 2. Otwarte przebicie stropu nad schodami ruchomymi i w pełni dostępna górna antresola
- **`src/domain/stationMezzanineGeometry.ts`**:
  - Czysty moduł domenowy (bez Three.js) definiujący wspólne współrzędne peronów, biegu schodów ruchomych (`+1.08 m -> +5.28 m`), poziomu antresoli (`+5.28 m`), wysokiego stropu atrium (`+9.25 m`, min. `3.97 m` prześwitu) oraz ciągłego modelu chodzenia `evaluateStationWalkSurface` z barierkami balustradowymi i schodami wyjściowymi.
- **`src/scene/stationHallBuilder.ts`**, **`src/scene/stationHallPortals.ts`**, **`src/scene/stationEscalatorBuilder.ts`**, **`src/scene/station/stationMezzanineBuilder.ts`**:
  - Rozdzielono sufit hali na strefę centralną (`±41 m`) i podwyższone, szczelne atrium (`y = 9.35 m`) z pionowymi blendami domykającymi.
  - Obniżono dolną ścianę portalu tunelowego pod spód płyty antresoli (`y = 5.06 m`), usuwając ścianę blokującą górny bieg schodów ruchomych.
  - Przebudowano schody ruchome z wyprofilowanymi poręczami `TubeGeometry` i gładkim wyjściem na płytę granitową antresoli.
  - Dodano górną antresolę (Halę Odpraw) ze szklanymi balustradami, rzędem instancjonowanych bramek ZTM, biletomatami, totemami schematu linii, podświetlanymi kasetonami `WYJŚCIE / EXIT ↑` (bez dodatkowych `PointLight`) oraz otwartymi schodami wyjściowymi w stronę ulicy.
- **`src/scene/stationSignatureBuilder.ts`**, **`src/scene/station/stationWave2Architecture.ts`**, **`src/scene/station/m2WestKarolinArchitecture.ts`**, **`src/scene/station/m3FuturisticArchitecture.ts`**, **`src/scene/stationFurnitureBuilder.ts`**, **`src/scene/stationInstancedFurniture.ts`**:
  - Ograniczono kolumny, kratownice i panele sufitowe do strefy centralnej (`[-36 m, +36 m]`), aby żaden element nie kolidował z otwartymi szybami schodów ruchomych na stacjach M1, M2 i M3.
- **`src/domain/walkAroundSystem.ts`**, **`src/domain/walkAroundHelpers.ts`**, **`src/domain/simulation/walkAroundAndRadioStepHelper.ts`**, **`src/engine/core/metroSimulationEngine.ts`**, **`src/scene/renderer/sceneWalkAroundHelper.ts`**:
  - Podpięto płynną wysokość `floorY` do trybu Walk-Around (`C`), służby SOM na stacji oraz Trybu Pasażera (`platform_roam`).

## Weryfikacja
- Zaktualizowano `src/domain/signalSystem.test.ts` i dodano `src/domain/stationRealismFix.test.ts`.
