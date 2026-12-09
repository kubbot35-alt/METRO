# Etap 7 (Ostatni): Finalizacja architektury `engine` → `game` → `ui`

## Zakres wykonanych prac
1. **Warstwa `src/game/modes/` (SRP ≤ 200 linii/plik):**
   - Rozdzielono `challengeCatalog.ts` (320 → 109 linii) na `challengeSpecsBaseData.ts` (121), `challengeSpecsEventsData.ts` (101) i ewaluator `challengeCatalog.ts`.
   - Rozdzielono `examCatalog.ts` (237 → 79 linii) na `examSpecsData.ts` (161) i typy/lookup `examCatalog.ts`.
   - Przeniesiono z `src/domain/` do `src/game/modes/`: `examSystem.ts` (187), `fullShiftSystem.ts` (172, z wydzieleniem funkcji pomocniczych ≤ 25 linii), `trainspottingSystem.ts` (105), `stationDutyCatalog.ts` (88) oraz `stationDutySystem.ts` (277 → 167 linii + `stationDutyStateMapper.ts` 126 linii).
   - Dodano zbiorczy punkt eksportu `src/game/modes/index.ts`.

2. **Warstwa `src/game/services/`, `src/game/evaluation/` oraz `src/game/services/wtp/`:**
   - Usunięto 4 zduplikowane pliki w `src/game/services/` (`jsonStorageRepository.ts`, `settingsPresets.ts`, `settingsService.ts`, `operationalEventsConfig.ts`); wszystkie serwisy wskazują jedno źródło prawdy w `src/game/persistence/` i `src/game/scenarios/`.
   - Zaktualizowano `src/game/evaluation/lastTachographStorage.ts` (zależności na `engine/core`, `engine/types`, `persistence/jsonStorageRepository`) oraz `src/game/evaluation/index.ts` (eksport `lastTachographStorage` i `replayBufferSystem`).
   - Rozdzielono `customLiveryStorage.ts` (202 → 152 linii + `customLiveryDefaults.ts` 71) oraz `soundpackStorageService.ts` (244 → 137 linii + `soundpackBlobStore.ts` 126).
   - Zrefaktoryzowano moduł WTP do plików ≤ 185 linii:
     - `wtpStationHubData.ts` (180) + `wtpStationCatalog.ts` (85)
     - `wtpAlertParsers.ts` (153) + `wtpParsers.ts` (110)
     - `wtpHeadwayPlanner.ts` (143) + `wtpScheduleModel.ts` (145)
     - `wtpPollingClient.ts` (177) + `wtpLiveService.ts` (185)
   - Uzupełniono główny barrel `src/game/index.ts` o eksporty `persistence`, `evaluation`, `scenarios`, `career`, `modes`, `services`.

3. **Kompatybilność wsteczna i czyszczenie fasad (`src/domain/`):**
   - 25 zmigrowanych modułów w `src/domain/` (`academy*`, `challengeCatalog`, `exam*`, `fullShiftSystem`, `specialModesCatalog`, `stationDuty*`, `trainspottingSystem`, `lastTachographStorage`, `replayBuffer*`, `cabDecorStorage`, `companionBroadcastService`, `customLine*`, `customLiveryStorage`, `soundpack*`, `wtp/*`) zastąpiono jednowierszowymi fasadami `export * from '../game/...'`.

## Podsumowanie architektury docelowej
- `src/engine/` (`types`, `tracks`, `stations`, `physics`, `trains`, `systems`, `core`): czysta symulacja, fizyka, stacje, tory, pojazdy i semafory niezależne od DOM/React.
- `src/game/` (`persistence`, `evaluation`, `scenarios`, `career`, `modes`, `services`): reguły trybów, ocenianie przejazdów, kariera, scenariusze oraz repozytoria/serwisy (maks. długość pliku: 197 linii).
- `src/ui/` (`i18n`, `presentation`, `input`, `camera`, `hooks`, `app`): tłumaczenia, modele prezentacji HUD, wejście, kontrolery kamer, okablowanie React i komponenty widoku (maks. długość pliku: 195 linii).
- `src/domain/`: cienka warstwa fasad `re-export` utrzymująca pełną zgodność z istniejącymi testami jednostkowymi i starszymi importami.
