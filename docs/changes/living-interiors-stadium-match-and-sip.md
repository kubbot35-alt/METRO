# Zmiana: Żywe Wnętrze Składu, Masa Pasażerów + Mecz na Stadionie Narodowym, Komory Rozjazdowe i Tablice SIP Na Żywo

## 1. Zakres zmian i architektura SOLID
Rozbudowa symulatora z zachowaniem 100% istniejących systemów, ścisłym oddzieleniem czystej logiki domenowej (`src/domain`) od warstwy renderującej Three.js (`src/scene`, `src/models`) i UI (`src/components`), bez użycia typu `any`, z modułami <= 200 linii oraz funkcjami <= 25 linii.

## 2. Zrealizowane komponenty
### A. Żywe Wnętrze Składu (6 wagonów + ekrany LCD „koraliki”)
- `src/domain/passengerLoadPhysics.ts`: czysty kalkulator `PassengerLoadCalculator` (`IPassengerLoadCalculator`) wyznaczający zajętość (0–100%), masę składu (190 t pusty – 280 t pełny), mnożnik fizyczny przyspieszenia i drogi hamowania (`massMultiplier`), kołysanie pasażerów stojących (`standingSwayRad`, `lateralSwayRad`) oraz udział kibiców (`matchFanRatio`).
- `src/scene/interior/passengerSilhouetteGeo.ts` i `src/scene/interior/inTrainPassengersRig.ts`: zoptymalizowane instancjonowane sylwetki (`InstancedMesh`) pasażerów siedzących i stojących we wszystkich 6 wagonach (`SkodaVarsovia`, `SiemensInspiro`, `Seria81Trainset`), widoczne przez okna z zewnątrz oraz w widoku Pasażera (`PassengerInteriorRig`), dynamicznie kołyszące się podczas ruszania/hamowania i z biało-czerwonymi strojami kibiców podczas scenariusza meczowego.
- `src/scene/interior/interiorLcdRoutePainter.ts`: podsufitowe ekrany LCD SIP (`CanvasTexture` 512x160 z `SRGBColorSpace` i anizotropią) prezentujące linię, trasę „koraliki” kolejnych 5 stacji, zegar oraz aktualne zapełnienie i masę składu (PL/EN).

### B. Fizyka Masy Pasażerów i Scenariusz „Mecz na Stadionie Narodowym (M2)”
- `src/domain/challengeCatalog.ts`, `src/domain/specialModesCatalog.ts`, `src/domain/achievementCatalog.ts`: nowy scenariusz `stadium_match` (Linia M2, godz. 23:30, gęsty ruch poprzedzającego składu AI, wzmożony napływ kibiców na stacji Stadion Narodowy do 100% / 280 t i wydłużona wymiana pasażerów), odblokowujący osiągnięcie `master_match_driver` („Kierowca Mistrzów” / „Master Match Driver”).
- `src/domain/simulation/controlStepCoordinator.ts`: wpięty mnożnik masy składu z `PassengerLoadCalculator` w fizykę przyspieszania i hamowania.
- `src/components/hud/TopHudLeftTelemetry.tsx`, `src/components/hud/CompactTouchDashboard.tsx`, `src/components/TcmsOverlayPanel.tsx`: wskaźniki zajętości (%) i masy składu (t) w HUD i komputerze TCMS.

### C. Podziemne Komory Rozjazdowe i Tablice SIP Na Żywo
- `src/domain/turnoutChamberCatalog.ts` i `src/scene/tunnel/turnoutChamberBuilder.ts`: poszerzone komory żelbetowo-stalowe z kratownicami sufitowymi, oprawami świetlówkowymi, zwrotnicami krzyżowymi, napędami i podświetlanymi latarniami kierunkowymi (`ZW1`, `ZW2`, `TOR O2`, `M1→M2`), wykluczone z wąskiej obudowy TBM w `tunnelShellAndRibsBuilder.ts`.
- `src/domain/platformSipCountdown.ts` i `src/scene/station/liveSipBoardUpdater.ts`: peronowe tablice LED SIP obu torów z aktualizacją czasu dojazdu na żywo (`X min` -> `WJAZD`/`ARR` -> `TERAZ`/`NOW`) w języku PL i EN, ograniczoną wyłącznie do widocznych stacji.
