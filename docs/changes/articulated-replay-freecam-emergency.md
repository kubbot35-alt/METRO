# Dokumentacja Zmian: Fizyka Przegubowa 6 Wagonów, Powtórka 30 s (`F9`), Dron 3D (`F8`) i Procedury Kryzysowe Metra

## 1. Zakres Architektoniczny i Zastosowane Wzorce
Wszystkie nowe moduły zostały oddzielone od warstwy renderera Three.js oraz komponentów UI React zgodnie z zasadami SOLID (SRP, DIP, programowanie do interfejsów, ścisłe typowanie bez `any`, pliki `<= 200` linii, funkcje `<= 25` linii):

- **Domena (`src/domain/`)**:
  - `articulatedConsistMath.ts` & `articulatedConsistTypes.ts` — czysta matematyka przegubowego śledzenia spline'a toru (`computeArticulatedConsistPose`, `createStraightArticulatedPose`) dla wózków przednich/tylnych (`bogieHalfBaseM = 6.3 m`, `carPitchM = 19.6 m`) oraz 5 harmonijek/sprzęgów międzywagonowych.
  - `replayBufferSystem.ts` & `replayBufferTypes.ts` — bufor kołowy powtórek 30 s (`0.1 s` krok próbkowania, `0.25x` / `0.5x` / `1x` szybkość, interpolacja klatek `applyReplayFrameToSnapshot`, presety kamer `cab` / `station` / `exterior` / `cinematic`).
  - `freeCamDroneController.ts` — czysta logika lotu swobodnej kamery Drona 3D (`WASD` + `Q/E` wysokość + `Shift` turbo + obrót myszą z klamrą kąta pitch).
  - `emergencyProceduresSystem.ts` & `emergencyProceduresTypes.ts` — procedury kryzysowe w trybach `duty` i `full_shift`:
    1. *Stacja zamknięta (przejazd bez zatrzymania ≤ 40 km/h)* — dyspozytor radiowy (`R`), ukrycie tłumu na peronie, ostrzegawcze lampy błyskowe, ograniczenie SOP-2 do 40 km/h, bonus `+120 pkt`.
    2. *Zerwanie hamulca bezpieczeństwa przez pasażera* — spadek ciśnienia przewodu głównego do `0.6 bar`, głośny upust powietrza, blokada trakcji; odblokowanie wymaga: (1) wywołania Interkomu PA (`I` → `passenger_ebrake_check`), (2) resetu pętli w TCMS (`T`, 3 s odbudowy do `5.0 bar`, bonus `+150 pkt`).

- **Grafika 3D (`src/models/` & `src/scene/`)**:
  - `articulatedModelHelper.ts`, `SkodaVarsovia.ts`, `SiemensInspiro.ts`, `Seria81Trainset.ts`, `contactShadowFactory.ts`, `sceneRigSync.ts`, `sceneScreenshotAndCctv.ts` — przegubowe śledzenie krzywej toru dla pociągu gracza, pociągów AI oraz składu ratunkowego z indywidualnym skrętem wózków i łączników harmonijkowych/sprzęgów.
  - `stationClosedAlertBuilder.ts`, `stationBuilder.ts`, `passengerCrowdUpdater.ts` — wizualne światła ostrzegawcze oraz ewakuacja peronu na stacji zamkniętej.
  - `sceneDroneCameraHelper.ts`, `sceneCameraController.ts`, `metroSceneRenderer.ts` — obsługa ujęć powtórek oraz swobodnej kamery Drona 3D (`F8`).

- **Audio, Sterowanie i Interfejs (`src/audio/`, `src/input/`, `src/hooks/game/`, `src/components/`)**:
  - `oneShotMechanicalSounds.ts` & `oneShotAudioPlayer.ts` — dźwięk gwałtownego rozprężenia hamulca pasażerskiego i potwierdzenia odbudowy ciśnienia.
  - `keyboardInputController.ts` — skróty `F8` (Dron 3D), `F9` (Powtórka 30 s) oraz pełna izolacja klawiszy `WASD`/`Q`/`E`/`Shift`/`Space` w trakcie lotu dronem (zapobiega otwieraniu drzwi lub zmianie nastawnika podczas sterowania dronem).
  - `useReplayAndDroneController.ts`, `replayFrameStepHelper.ts`, `ReplayPlayerBar.tsx`, `FreeCamHudPill.tsx`, `EmergencyProcedureBanner.tsx`, `TcmsEmergencyBrakeSection.tsx` — kompletny interfejs PL/EN zgodny z estetyką ciemnego szkła (`#05080f`, `#f5c71a`, `#d61f2c`) bez `backdrop-filter` nad aktywnym płótnem WebGL.
