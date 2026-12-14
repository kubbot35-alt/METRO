# Tram Cockpit & HUD Overhaul (v2.1)

## Cel zmiany
Przebudowa kabiny motorniczego, pulpitu 3D, lusterek bocznych oraz interfejsu HUD w module **Tramwajów Warszawskich** w celu uzyskania przejrzystego, minimalistycznego ekranu jazdy oraz realistycznego, matowego kokpitu bez duplikowania ekranów i drgań kamery na postoju. Moduł Metra Warszawskiego pozostał nienaruszony.

## Zakres zmian

### 1. Uporządkowany 3-elementowy HUD oraz skrót `[H]`
- **Usunięcie przeładowania ekranu** (`src/modules/trams/ui/TramPlayingHud.tsx`, `src/modules/trams/ui/tramHudVisibilityRules.ts`):
  - Usunięto pływającą kartę procedury rozruchu zajezdni R-3 oraz centralne dymki z nakładającymi się podpowiedziami.
  - Pozostawiono wyłącznie 3 uporządkowane strefy:
    1. **Cienki górny pasek stanu**: numer linii, następny przystanek + dystans, aktualna prędkość vs limit oraz kompaktowe statusy drzwi (`DRZWI: ZAMK/OTW`, `L/P` w Warsolino) i zasilania (`BAT WYŁ [U]`, `PANTO DÓŁ [P]`, `600V OK`, `WS 600V WYŁ [G]`) wyliczane przez czystą funkcję `formatTramTopBarPowerAndDoors`.
    2. **Kompaktowy, zwijany podgląd GPS/trasy** w prawym górnym rogu (`OsmCabinGpsWidget` domyślnie zwinięty, półprzezroczysty).
    3. **Jeden schludny, jednowierszowy dolny pasek sterowania** z kluczowymi akcjami: nastawnik `W/S`, drzwi `[D]` (lub `L/P/Kab` w Warsolino), dzwonek `[B]`, zwrotnica `[Z]`, piasek `[X]`, warunkowe skróty rozruchu (`[U]`, `[P]`, `[G]`, `[Y]`) oraz hamulec nagły `[Spacja]`.
- **Skrót klawiszowy `[H]`** (`src/modules/trams/TramsModule.tsx`, `src/modules/trams/ui/TramTitleOverlay.tsx`):
  - Klawisz `[H]` przełącza widoczność całego HUD-u (`hudHidden`), umożliwiając wykonywanie czystych zrzutów ekranu. Klawisz `[B]` odpowiada za dzwonek tramwajowy.

### 2. Realistyczny matowy pulpit 3D, dwa spójne ekrany i skalibrowane lusterka
- **Matowy, wielopoziomowy pulpit i rzeźbiona osłona przeciwsłoneczna** (`src/modules/trams/vehicles/tramCabDualScreenBuilder.ts`, `pesaSwingCabBuilder.ts`, `hyundai140nCabBuilder.ts`):
  - Wprowadzono wielowarstwową bryłę pulpitu (osłona kolan, główny blat matowy, krawędź czołowa) oraz wydatną osłonę przeciwsłoneczną nad dwoma spójnymi, niepowielającymi się ekranami:
    - **Lewy ekran (`paintTramDriveDiagnosticsScreen`)**: czytelny prędkościomierz tarczowy z limitem `Vmax`, pasek siły jazdy/hamowania, kontrolki hamulców (`ED`, `ROB`, `SZYN`, `PIAS`) oraz diagnostyka napięcia `600V`, baterii, pantografu, Czuwaka i radaru FCA.
    - **Prawy ekran (`paintTramRouteAndCameraScreen`)**: numer linii, stan sygnalizatora SB, następny przystanek + dystans, stan drzwi oraz wbudowany w dolną ramkę podgląd kamer bocznych **L / P** (bez dodatkowych passów renderujących).
- **Poprawiona optyka lusterek zewnętrznych** (`src/modules/trams/vehicles/tramMirrorOpticsMath.ts`, `tramCabMirrorRig.ts`, `konstal105NaBuilder.ts`):
  - Wyodrębniono czystą matematykę ustawienia kamer lusterek (`computeTramMirrorCameraPose`) oraz wspólny rig `buildTramExteriorMirrorPod` z poziomym odbiciem UV (`u -> 1 - u`) i celowaniem `lookAt` wzdłuż burty składu i krawędzi peronu we wszystkich 3 wagonach (Pesa 120Na Swing, Hyundai 140N Warsolino, Konstal 105Na).

### 3. Stabilna kamera w kabinie bez drgań na postoju
- (`src/modules/trams/physics/tramCameraDamping.ts`, `src/modules/trams/scene/tramSceneRenderer.ts`):
  - Dodano czystą funkcję `computeStationarySafeSuspensionScale(speedKmh, baseScale)`, która zeruje drgania zawieszenia przy `|v| <= 0.4 km/h` i płynnie (smoothstep) wprowadza delikatne tłumienie między `0.4` a `4.0 km/h`.
  - Zapewniono natychmiastowe odświeżenie tekstur lusterek po zmianie wagonu, linii lub trybu startowego.

## Weryfikacja
- Testy jednostkowe (`src/domain/tramCockpitHudOverhaulV21.test.ts` + pełen zestaw regresyjny tramwajów i metra).
- Weryfikacja kompilacji (`compile_applet`), lintowania (`lint_applet`) oraz testów wizualnych w przeglądarce Playwright (Zajezdnia R-3, ukrycie HUD `[H]`, trasa Linii 17, Hyundai 140N Warsolino na Linii 9).
