# 2026-11-30 — Tryb Pieszy FPP (Walk-Around), Radiotelefon 4-kanałowy i Mikrodetale Stacji Metra Warszawskiego

## Podsumowanie zmian
1. **Tryb Pieszy FPP (`Walk-Around` — klawisz `C` lub kliknięcie klamki drzwi kabiny 3D)**:
   - Czysta logika domenowa: `src/domain/walkAroundTypes.ts`, `src/domain/walkAroundHelpers.ts`, `src/domain/walkAroundSystem.ts`, `src/domain/simulation/walkAroundAndRadioStepHelper.ts`.
   - Kamera na wysokości `1.72 m` z kołysaniem kroków i kolizjami w hali STP Kabaty, na peronach stacji oraz na torach odstawczych; przejście przez środek 6-wagonowego składu w **Škoda Varsovia** i **Siemens Inspiro**.
   - **Inspekcja przed służbą (3 punkty w STP Kabaty)**: sprzęg czołowy Scharfenberga, odbierak 3. szyny 750V na wózku oraz szyba czołowa i reflektory LED (klikane markery 3D w `src/scene/walkAroundVisuals.ts` lub klawisz `E`). Ukończenie 3/3 w trybie **Cold & Dark** przyznaje premię **+25% XP** w `src/domain/driverRankCatalog.ts`.
   - **Piesza zmiana kabiny**: na torze odstawczym (`ready_to_switch`) przejście na tył 117-metrowego składu i zajęcie przeciwległej kabiny (`E` / kliknięcie drzwi).
   - Klikalna klamka drzwi kabiny 3D (`src/scene/cab/cabDoorHandleBuilder.ts`) dostępna we wszystkich 3 kabinach (Varsovia, Inspiro, Seria 81).

2. **Interaktywny 4-kanałowy Radiotelefon Kabinowy (klawisz `R` / przycisk `RADIO [R]`)**:
   - Czysta logika domenowa: `src/domain/cabRadioCatalog.ts`, `src/domain/cabRadioSystem.ts`.
   - Kanały: **CH 1 Dyspozytor M1 (`150.100 MHz`)**, **CH 2 Dyspozytor M2 (`150.250 MHz`)**, **CH 3 Zajezdnia STP Kabaty (`150.400 MHz`)**, **CH 4 Mikrofon Pasażerski PA**.
   - Realny wpływ komunikatów na rozgrywkę (przyspieszenie wymiany pasażerów i ochrona drzwi, tarcza komfortu podczas postoju pod semaforem `S1` w `src/domain/comfortRules.ts` / `comfortSystem.ts`, meldunki myjni/zajezdni, komunikaty końcowe i przejazdu bez zatrzymania).
   - Interfejs: `src/components/CabRadioPanel.tsx` z pełnym tłumaczeniem PL/EN, syntezą UHF squelch oraz TTS.

3. **Mikrodetale Stacji Metra Warszawskiego i Audio 3.0**:
   - **Animowane schody ruchome** (`src/scene/stationEscalatorBuilder.ts`): płynny ruch stopni (`InstancedMesh`, aktualizowany wyłącznie dla widocznych stacji), żółte grzebienie bezpieczeństwa oraz zielone/czerwone kierunkowskazy świetlne.
   - **Mikrodetale peronów i antresoli** (`src/scene/textures/stationMicroTextures.ts`, `src/scene/station/stationMicroDetailsBuilder.ts`): żółte słupki alarmowe **SOS**, podświetlane szafki **AED**, podświetlane gabloty ze schematem linii **M1/M2** (`1024px` `CanvasTexture`) oraz antresole z bramkami biletowymi i biletomatami **ZTM**.
   - **Audio 3.0**: ciągła warstwa akustyki stacji (`src/audio/stationAmbientLayer.ts` — wentylacja, szum schodów ruchomych, gwar pasażerów) oraz jednorazowe efekty kroków (`concrete`, `granite`, `car_floor`), kliknięcia radia UHF i gongu inspekcji (`src/audio/walkAndRadioAudio.ts`).

## Zgodność z SOLID i architekturą
- **SRP & Separation of Concerns**: cała fizyka ruchu pieszego, kolizje, stan inspekcji i maszyna stanów radia znajdują się w czystym TypeScript (`src/domain/`), bez żadnych zależności od Three.js ani Reacta.
- **DIP & DI**: moduły implementują czyste interfejsy (`IWalkAroundController`, `ICabRadioController`, `IWalkAroundVisualsRig`, `IMetroStationsRig`) wstrzykiwane przez konstruktor/parametry.
- **Testy jednostkowe**: dodano `src/domain/walkAroundRadioAndStation.test.ts` — wszystkie testy domenowe przechodzą w 100%.
