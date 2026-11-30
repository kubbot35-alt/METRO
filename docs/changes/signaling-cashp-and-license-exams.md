# Sygnalizacja Metra Warszawskiego (S1/S2/S5/S10/S13/Ms2), Czuwak CA/SHP i Tryb Egzaminacyjny „Licencja Maszynisty”

## Zakres zmian

1. **Autentyczna sygnalizacja świetlna Metra Warszawskiego (3D + HUD + SOP-2):**
   - Wprowadzono pełny katalog sygnałów `S1`, `S2`, `S5`, `S10`, `S13`, `Ms2` w `src/domain/warsawSignalingCatalog.ts` oraz integrację z `src/domain/signalSystem.ts` i `src/domain/sop2TargetResolver.ts`.
   - Rozbudowano semafory 3D (`src/scene/semaphoreBuilder.ts`, `src/scene/semaphoreAssets.ts`, `src/scene/textures/semaphorePlateTextures.ts`) o warianty tunelowe, masztowe (biało-czerwone pasy), karzełkowe tarcze manewrowe `Ms2` (`Tm1`/`Tm2`), daszki ochronne, tabliczki oznaczeń (`W1`, `D4`, `S12`, `Tm1`), świecące pasy prędkości `40`/`20` ze strzałką kierunku oraz soczewki LED z poświatą Bloom.
   - Przejechanie semafora na `S1` (SPAD) uruchamia natychmiastowe hamowanie awaryjne SOP-2 i przerywa kurs po zatrzymaniu (`s1Aborted` + raport SPAD; w Sandboxie ostrzeżenie `-500 pkt`).
   - Zaktualizowano `SignalIndicator.tsx` i `MinimalHudOverlay.tsx` o wyświetlanie kodów sygnałów, tabliczek i pasów `20`/`40`.

2. **System Czuwaka Aktywnego CA/SHP:**
   - Utworzono `src/domain/caShpVigilance.ts` z detekcją bezczynności nastawnika (`35–45 s` pow. `15 km/h`), dwustopniowym alarmem (Faza 1: 4 s migająca pomarańczowa lampka → Faza 2: 3 s głośny buczer i szybka czerwona lampka) oraz blokadą trakcji `'ca_shp_lockout'` w `src/domain/tcmsSystem.ts` wymagającą resetu w TCMS `[T]`.
   - Dodano obsługę zbijania przez krótkie wciśnięcie `Spacja` (bez utraty hamulca roboczego przy przytrzymaniu), klawisz `C`, klikalny przycisk 3D w kabinie oraz HUD/touch (`KeyboardInputController`, `OneShotAudioPlayer`, `CzuwakIndicator.tsx`, `TouchActionKeypad.tsx`).
   - Dodano przełącznik **„Czuwak Aktywny CA/SHP (Wł./Wył.)”** w Ustawieniach Symulacji (`SettingsSimulationSubTab.tsx`, domyślnie WŁ., wymuszone WŁ. w Trybie Egzaminacyjnym).

3. **Tryb Egzaminacyjny „Licencja Maszynisty” i ekskluzywne malowania Zajezdni:**
   - Utworzono `src/domain/examCatalog.ts`, `src/domain/examSystem.ts` oraz `src/domain/simulation/examStepHelper.ts` dla 3 egzaminów (`exam_seria81`, `exam_inspiro`, `exam_varsovia`) ocenianych w skali `0–100 pkt` (próg zdania `85/100 pkt`).
   - Zaliczenie egzaminu przyznaje trwałą licencję na dany typ taboru w `DriverProfileService` (`licensedTrains`, `examBestScores`, objęte eksportem/importem JSON) i odblokowuje unikalne malowanie w Zajezdni (`depot_classic_81`, `depot_metro_inspiro`, `depot_varsovia_pro`).
   - Dodano UI egzaminacyjne i licencyjne: `LicenseExamSection.tsx`, `ExamHudTracker.tsx`, `ExamReportPanel.tsx`, `TrainLicenseBadgesRow.tsx` oraz obsługę licencji w `TitleDepotTab.tsx` i `CourseSummaryModal.tsx`.

## Weryfikacja
- Testy jednostkowe: `npx --yes tsx --test src/domain/*.test.ts` (204/204 testy zaliczone, w tym `src/domain/signalingCaShpAndExam.test.ts`).
- Kompilacja i lint: `compile_applet` + `lint_applet`.
- Weryfikacja przeglądarkowa Playwright: ustawienie CA/SHP, zakładka Tryby Specjalne (3 egzaminy), uruchomienie Egzaminu 1 (Seria 81 w STP Kabaty z `Ms2`/`Tm1` i panelem egzaminu), Egzaminu 3 (Varsovia z automatycznym Minimalnym HUD `[F1]`), Kariera (odznaki licencji) oraz Zajezdnia (ekskluzywne malowania z blokadą licencyjną).
