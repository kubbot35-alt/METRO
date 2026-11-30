# 2026-11-30 — Dynamiczne Reflektory AI, Zwrotnice 3D, Kreator Malowania 3D, Serwis Taboru i Audyt Graficzny Three.js

## Zakres zmian

### 1. Dynamiczne reflektory pociągów AI i animowane zwrotnice 3D
- `src/scene/renderer/sceneWorldBuilder.ts`, `sceneScreenshotAndCctv.ts`, `rendererContext.ts`:
  - Najbliższe 1–2 pociągi AI (nadjeżdżający z naprzeciwka oraz poprzedzający) w zasięgu 180 m rzucają realną łunę reflektorów `THREE.SpotLight` na tubingi tunelu i szyny (automatycznie wyłączane w trybie graficznym *Niskim*).
- `src/domain/turnoutSwitchSystem.ts`, `src/scene/tunnel/turnoutBladesHelper.ts`, `src/audio/oneShotMechanicalSounds.ts`:
  - Ruchome stalowe iglice zwrotnic, ściągi i podświetlane latarnie zwrotnicowe (biała strzałka prosto / w bok) w komorach rozjazdowych z krótkim metalicznym dźwiękiem elektrycznego napędu zwrotnicowego (`playSwitchMotorThrow`).

### 2. Interaktywny Kreator Malowania 3D (Zajezdnia)
- `src/domain/customLiveryTypes.ts`, `src/domain/customLiveryStorage.ts`:
  - 3 trwałe sloty (`custom_1`–`custom_3`) w `localStorage` i kopii zapasowej kariery `.json` (kolor nadwozia, pasa, dachu, wykończenie PBR `Połysk/Clearcoat` / `Matowy` / `Metalik`, numer boczny i napis).
- `src/scene/shared/customLiveryCanvas.ts`, `src/scene/trainMeshBuilder.ts`:
  - Dynamiczna tekstura `CanvasTexture` z numerem taborowym, napisem i efektem zabrudzenia + fizyczne materiały PBR dla Varsovii, Inspiro i Serii 81.
- `src/components/title/LiveryStudioModal.tsx`, `TitleDepotTab.tsx`, `src/hooks/game/useLiveryAndMaintenanceController.ts`:
  - Dedykowany, lewostronny panel „KREATOR MALOWANIA 3D” pozostawiający żywy podgląd 3D składu w hali STP Kabaty całkowicie odsłonięty.

### 3. System Przebiegu, Zużycia i Kanału Rewizyjnego STP Kabaty
- `src/domain/fleetMaintenanceTypes.ts`, `src/domain/fleetMaintenanceSystem.ts`, `src/domain/driverProfile.ts`:
  - Trwały licznik przebiegu (km) oraz wskaźniki stanu hamulców, napędu i czystości dla każdego modelu pociągu.
  - Realny wpływ na fizykę (wydłużenie drogi hamowania i pisk zużytych klocków poniżej 35%, podwyższone ryzyko usterki TCMS, brudzenie nadwozia w deszczu/śniegu, mycie na torze wyjazdowym STP Kabaty).
  - Przegląd Techniczny (120 XP / gratis w Sandboxie) dostępny z karty `FleetMaintenanceCard` w Zajezdni oraz z podświetlanej Tablicy Serwisowej STP w Trybie Pieszym (`C`).
- `src/scene/depot/depotServicePitBuilder.ts`:
  - Rozbudowa hali STP Kabaty o podświetlony kanał rewizyjny, żółtą suwnicę bramową i interaktywną tablicę serwisową.

### 4. Audyt Geometryczny, Culling, Oświetlenie i Suwak Ekspozycji (70%–150%)
- Uszczelnienie połączeń tunel↔stacja↔komory rozjazdowe (zakładki 4.5 m, dynamiczne nadproża portali, boki portali, krok łuków tunelu 3 m i fartuch dolny `y = -0.35`, ciągłe płyty posadzkowe komór rozjazdowych, poszerzony teren STP Kabaty).
- Pełny audyt `InstancedMesh` (`frustumCulled = false` we wszystkich 14 siatkach mikrodetali stacji), `THREE.DoubleSide` na ścianach/stropach/portalach, zakres kamery `near = 0.12`, `far = 1400`, culling `1400 m`.
- Suwak **Jasność / Ekspozycja (70%–150%)** działający na żywo w **Ustawienia → Grafika i 4K** oraz w **Menu Pauzy (Esc)**.
