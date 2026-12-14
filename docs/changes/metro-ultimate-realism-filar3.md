# Metro Warszawskie — Ultimate Realism & Next-Gen Overhaul: Filar 3 (Życie na Stacjach, AI i Systemy Pasażerskie)

## Cel wdrożenia
Wzbogacenie stacji i tuneli Metra Warszawskiego o pełne życie pasażerskie, czytelne mijające się składy AI (Siemens Inspiro, Škoda Varsovia, Seria 81, Alstom Metropolis) z oświetlonym wnętrzem i czerwonymi sygnałami końca pociągu **Eo1**, ścisłą synchronizację blokady liniowej **SBL** (S1 / S5 / S2) oraz rozbudowane tablice **SIP** i zapowiedzi głosowe lektora **WTP**.

## Kluczowe zmiany architektoniczne (SOLID / DIP)
1. **Czysty moduł domenowy (`src/domain/stationLifeAiSync.ts`)**:
   - `computeAiTrainVisualTelemetry`: wyznacza tryb świateł (`forward`/`parked`), intensywność czerwonej poświaty sygnałów końca pociągu **Eo1**, zapełnienie pasażerami wewnątrz wagonów AI oraz subtelne kołysanie sylwetek pasażerów podczas jazdy.
   - `evaluatePlatformPassengerBehavior`: 4-etapowa choreografia pasażerów na peronie (`queue_behind_yellow` → `approach_doors` przy wjeździe składu → `board_or_alight` po otwarciu drzwi → `step_back_warning` na sygnał zamykania drzwi).
   - `evaluateSblAiBlockOccupancy`: czysta logika zajętości odstępów blokowych SBL dla pociągów AI jadących przed i za składem gracza (`S1` czerwone, `S5` pomarańczowe, `S2` zielone).
   - `computeSipDirectionHeader`: strzałki kierunku (`▶`/`◀`) oraz podgląd odliczania sekund do wjazdu (`WJAZD ZA ~X s`) i statusu wymiany pasażerów (`WSIADANIE · ODSUŃ SIĘ`).
2. **Składy AI 2.0 (`src/scene/effects/lensGlareHelper.ts`, `src/scene/trainMeshBuilder.ts`, `src/scene/renderer/sceneScreenshotAndCctv.ts`, `src/scene/renderer/trailingTrainSync.ts`)**:
   - Dodano przegubowo śledzony moduł tylnych świateł końca pociągu **Eo1** (`attachTrainEo1TailGlowSprites`) dla składów AI.
   - Aktywowano wizualizację pasażerów wewnątrz wagonów AI (`setPassengerLoad`) oraz spójne światła czołowe/końcowe (`setMarkerLightsMode('forward')`) dla pociągów z naprzeciwka, poprzedzających i jadących z tyłu.
   - Usunięto przełączanie `.visible` świateł punktowych w pętli renderowania (eliminacja zacięć rekompilacji shaderów).
3. **SBL i perony (`src/engine/systems/signalCatalog.ts`, `src/engine/systems/signalSystem.ts`, `src/engine/core/simulationStepPipeline.ts`, `src/scene/passengers/passengerCrowdUpdater.ts`)**:
   - Zsynchronizowano semafory SBL z zajętością toru przez pociągi AI przed i za składem gracza.
   - Zintegrowano 4-etapowe zachowanie tłumu na peronie gracza oraz na przeciwległym peronie (reagującym również na wjazd, wymianę pasażerów i odjazd składów AI).
4. **SIP i lektor WTP (`src/engine/stations/platformSipCountdown.ts`, `src/scene/station/liveSipBoardUpdater.ts`, `src/domain/announcementTracker.ts`, `src/audio/speechAnnouncer.ts`)**:
   - Rozbudowano tablice peronowe SIP o strzałki kierunku oraz dynamiczne odliczanie wjazdu/wsiadania.
   - Wzbogacono zapowiedzi głosowe lektora WTP o komunikaty bezpieczeństwa krawędzi peronu („Proszę odsunąć się od krawędzi peronu”) oraz zamykania drzwi („Uwaga, drzwi zamykają się. Proszę odsunąć się od drzwi.”) zsynchronizowane z gongiem ostrzegawczym.

## Weryfikacja
- Testy jednostkowe (`src/domain/metroFilar3StationLifeAi.test.ts` + pakiety regresyjne SBL, SIP, ogłoszeń, Filaru 1 i Filaru 2).
- Kompilacja (`compile_applet`) i kontrola typów (`lint_applet`).
- Weryfikacja wizualna w uruchomionej przeglądarce Chromium (widok stacji z peronem, pasażerami, tablicą SIP i semaforem SBL, 0 błędów konsoli).
