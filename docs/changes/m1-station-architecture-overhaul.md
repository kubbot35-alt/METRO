# M1 Station Architecture Overhaul (Kabaty – Młociny)

## Cel zmiany
Przebudowa generatora stacji 3D dla linii M1 Metra Warszawskiego tak, aby każda z 21 stacji (A1 Kabaty – A23 Młociny) posiadała własny, rozpoznawalny wystrój architektoniczny, realistyczną kolorystykę ścian zatorowych i sufitów, indywidualny układ filarów, materiały PBR oraz poprawny układ peronów (wyspowy vs. boczny) zsynchronizowany z tablicami peronowymi 3D, ekranami SIP i zapowiedziami.

## Podział odpowiedzialności (SOLID / Clean Architecture)
- **`src/domain/m1StationArchitectureCatalog.ts`** (warstwa czystej domeny, zero zależności od Three.js/DOM):
  - Katalog profili architektonicznych `M1_STATION_ARCHITECTURE_PROFILES` dla wszystkich 21 stacji M1 (`A1`–`A23`).
  - Funkcja `resolveM1StationArchitecture(stationName)` oraz czysta funkcja cyklicznej iluminacji eliptycznej kopuły stacji Plac Wilsona `computeWilsonaDynamicDomeColor(elapsedSec, nightServiceActive)` (niebieski → fiolet → złoto).
- **`src/engine/stations/warsawStationSeeds.ts` & `src/engine/stations/stationWave2Palettes.ts`**:
  - Oficjalne kody `A1`–`A11`, `A13`–`A15`, `A17`–`A23` dla wszystkich stacji M1.
  - Układ peronów: **perony boczne** wyłącznie na stacjach **Centrum (A13)** i **Młociny (A23)**; **perony wyspowe** na pozostałych 19 stacjach M1 (automatycznie propagowane do geometrii torów, zasad otwierania drzwi `[Q]`/`[E]`, luster, pasażerów i zapowiedzi głosowych).
- **`src/scene/textures/pbrStationTextures.ts`**:
  - Dedykowane wzory PBR dla ścian zatorowych (m.in. `geometric_blue`, `terracotta_brick`, `crimson_brick`, `green_ceramic`, `wood_concrete`, `arch_concrete`, `brushed_steel`, `steel_navy`).
- **`src/scene/station/m1StationArchitectureBuilder.ts` & `src/scene/station/m1LandmarkStationsBuilder.ts`**:
  - Unikalna geometria 3D dla każdej z 21 stacji M1: niski sufit ze świetlówkami i wyjazd na STP na A1 Kabaty, galerie i schody antresoli na A7 Wilanowska, wysoka bezsłupowa hala łukowa na A11 Politechnika, kładki nad torami na A13 Centrum, sufit listwowy i przejście na M2 na A14 Świętokrzyska, kasetony LED na A15 Ratusz Arsenał, przeszklone ekrany i stal nierdzewna na A17 Dworzec Gdański, animowana eliptyczna kopuła na A18 Plac Wilsona, jednostronna antresola i falisty aluminiowy sufit na A19 Marymont, panele drewniane na A20 Słodowiec, kasetony świetlikowe na A21 Stare Bielany, metalowe żaluzje i granatowe pasy nazwy na A22 Wawrzyszew oraz przeszklony dach dzienny z widokiem na górną pętlę tramwajowo-autobusową na A23 Młociny.
- **`src/scene/stationFurnitureBuilder.ts`, `src/scene/stationBuilder.ts`, `src/scene/station/liveSipBoardUpdater.ts`**:
  - Obsługa hal jednonawowych bez centralnego rzędu słupów (`Pole Mokotowskie`, `Politechnika`, `Plac Wilsona`, `Marymont`, `Stare Bielany`).
  - Pełna synchronizacja oznaczeń stacji (`A1`–`A23` + dokładna nazwa) na tablicach zatorowych 3D oraz dolnym pasku tablic SIP.
  - Pełne rejestrowanie zasobów geometrycznych i materiałowych w `disposables` (brak wycieków VRAM).

## Weryfikacja
- Testy jednostkowe domeny (`src/domain/m1StationArchitecture.test.ts` oraz istniejące testy tras, drzwi i sygnatur).
- Kompilacja TypeScript/Vite (`compile_applet`), lint (`lint_applet`) oraz weryfikacja wizualna w przeglądarce (`playwright-cli`).
