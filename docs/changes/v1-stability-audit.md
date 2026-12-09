# Audyt Stabilności v1.0 (Feature Freeze)

## Cel
Pełny audyt stabilności, eliminacja crashy, błędów TypeScript, zacięć interfejsu, kolizji kamer, soft-locków rozgrywki, zakleszczeń AI oraz wycieków VRAM/Audio 4.0 bez dodawania nowych funkcji ani usuwania istniejących trybów, tras (`M1/M2/M3/STP Kabaty/STP Karolin`) lub 4 pociągów.

## Zakres napraw

### 1. Zero Crashy, TypeScript & Anti-White-Screen
- Naprawiono wszystkie 6 błędów TS6133 (nieużywane parametry i importy) w `emergencyStepHelper.ts`, `psdAndMcbHelper.ts`, `trainspottingStepHelper.ts`, `snapshotAssembler.ts`, `sceneInteriorCameraHelper.ts` oraz `seria81Sop2Module.ts`.
- Naprawiono konfigurację `vite.config.ts` (natywne `import.meta.dirname` oraz poprawna ścieżka `./server/wtpProxyHandler.ts`).
- Dodano moduł `src/domain/errorRecoveryStorage.ts` (`IErrorRecoveryService`) i rozbudowano `AppErrorBoundary.tsx` o dwujęzyczny (PL/EN) ekran awaryjny z komunikatem błędu, przyciskiem **„Wróć bezpiecznie do Menu”** oraz **„Wyczyść uszkodzony zapis”**.
- Dodano przechwytywanie błędów inicjalizacji i powtarzających się wyjątków klatki `requestAnimationFrame` w `useEngineMountEffect.ts` z przekazaniem do `AppErrorBoundary`.
- Wdrożono obsługę `webglcontextlost` i `webglcontextrestored` w `src/scene/renderer/webGlLifecycle.ts`, `rendererContext.ts` oraz `metroSceneRenderer.ts`, wraz z bezpiecznym czyszczeniem nasłuchiwaczy i licznika preloader timeout w `useMetroGame.ts`.
- Zabezpieczono `occJumpInHelper.ts` przed pustą listą stacji, nieprawidłową prędkością oraz pozostałościami trybów pomocniczych (`walkAround`, `equipmentCabinet`, `couplerCamera`, `railfanCamera`, `turnaround`, `psd`).

### 2. Interfejs, Skróty Klawiszowe, Raycaster 3D i Pointer Lock
- Dodano `src/input/pointerLockGuard.ts` (`isEditableKeyboardTarget`, `isModalOrUiOverlayTarget`, `safeExitPointerLock`).
- Zablokowano przechwytywanie skrótów gry (`W/S/A/D`, `Space`, `C`, `R`, `T`, `F`, `1–9`, `F1–F11`) w `keyboardInputController.ts`, gdy fokus znajduje się w `<input>`, `<textarea>`, `<select>` lub `contentEditable`.
- Zablokowano „przelatywanie” kliknięć HUD/okien 2D do raycastera 3D kabiny, FreeLook i Trybu Pieszego (`cabDeskRaycaster.ts`, `freeLookController.ts`, `sceneWalkAroundHelper.ts`, `metroSceneRenderer.ts`, `MasterControllerSlider.tsx`).
- Wymuszono bezpieczne zwalnianie blokady kursora (`safeExitPointerLock()`) przy otwieraniu Pauzy (`Esc`), Trybu Foto (`F10`), TCMS (`T`), Radia (`R`), OCC i modali, oraz pełne domykanie paneli przy powrocie do menu (`performReturnToTitle`).
- Naprawiono klawisze kamer `1–6` (`selectCameraPreset` + poprawka warunku Cold & Dark `cd.enabled && !cd.completed`), aby powrót z widoku `4`, `7`, `8`, `9` na główną kamerę `1` zawsze czyścił flagi kamer pomocniczych bez blokowania kąta.

### 3. 3D, Optyka Szyb, Oświetlenie i Kolizje
- Zweryfikowano `frustumCulled = false` na wszystkich instancjonowanych geometriach oraz brak cieni na latarce FPP.
- Obniżono odbicia i krycie szyb czołowych (`Alstom`: `opacity <= 0.11`, `Seria 81`: `envMapIntensity <= 0.08`, `opacity <= 0.11`), utrzymując globalną ekspozycję w zakresie ~0.72.
- Dodano bramkowanie `visible = intensity > 0.005` dla świateł przejścia tunelowego w `cabLightSweepRig.ts`.

### 4. Fizyka, Drzwi PSD/W4 i Watchdog AI
- Utworzono czystą klasę domenową `src/domain/aiDeadlockWatchdog.ts` (`IAiDeadlockWatchdog`) i wpięto ją przez wstrzykiwanie zależności (DIP) do `TrafficDispatcherSystem`, `LeadingTrainSystem` oraz `OppositeTrackTrafficSystem` — pociągi AI zatrzymane poza strefą gracza bezpiecznie wznawiają ruch.
- Zabezpieczono `DoorBoardingCoordinator.updateBoarding` przed dzieleniem przez zero czasu wymiany pasażerów oraz wykluczono konflikty kamer w `executeToggleCabinetView`.

### 5. Czyszczenie VRAM i Audio 4.0
- Dodano `disposeByPrefixes` w `SharedAssetRegistry` oraz wywołanie czyszczenia zasobów specyficznych dla linii (`m3_`, `psd_`, `m2_west_`) i `renderer.renderLists.dispose()` w `disposeLineWorldRigs`.
- Wzmocniono `MetroAudioEngine.silence()`, `SoundpackAudioPlayer.silenceLoops()`, `soundLayers.ts` i `stationAmbientLayer.ts` (`cancelScheduledValues(now)`, wyciszenie nośnej radia `carrierGain`, zatrzymanie podglądu soundpacka `stopPreview()` i reset stanu sygnału dźwiękowego).
