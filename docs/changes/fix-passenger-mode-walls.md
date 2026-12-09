# Naprawa widoczności ścian i wnętrza wagonu w Trybie Pasażera

## Problem
W trybie **Przejazd Pasażera (`passenger`)** pasażerowie widzieli tunele i kable bezpośrednio przez ściany składu, a w trybie **`Za szybą kabiny` (`behind_cab`)** cały skład znikał ze sceny.

### Główne przyczyny
1. **Luki między oknami i drzwiami oraz brak przedsionków (`/src/scene/interior/interiorShellBuilder.ts`)**: pomiędzy filarami wnęk okiennych a krawędziami drzwi (`z ∈ [5.12..5.94]`, `[7.26..8.13]`, `[10.77..11.64]`, `[12.96..13.78]`) oraz na końcach wagonu (`[1.30..2.48]`, `[16.42..17.70]`) brakowało pełnowymiarowych ścian bocznych.
2. **Brak ścian działowych (grodzi) przedniej i tylnej**: przedni i tylny koniec wagonu nie miały przegród konstrukcyjnych — plakaty Citylight (`z = 2.1`) unosiły się w powietrzu.
3. **Brak oświetlenia wnętrza (`buildSaloonLights`) i niska podokiennica**: `buildSaloonLights` zwracało pustą tablicę `[]`, sufit nie był dwustronny (`DoubleSide`), a wnęki okienne nie miały parapetu, ramy ani słupka środkowego.
4. **Ukrywanie wnętrza w kamerze `Za szybą kabiny` (`sceneCameraController.ts`)**: warunek `seatId !== 'behind_cab'` całkowicie wyłączał renderowanie `passengerInteriorRig`, pozostawiając kamerę w pustym tunelu.
5. **Błąd nakładki `ZAJEZDNIA 2.0` i wysiadania w tunelu**: baner tokarki pojawiał się przy `posM <= 12` w trybie pasażera, a kliknięcie „Wysiądź na peron” nie zmieniało kamery i działało w trakcie jazdy w tunelu.

## Rozwiązanie i architektura
- **`/src/scene/interior/interiorBulkheadBuilder.ts`** (nowy moduł SRP):
  - Ciągłe pełnowymiarowe panele ścian bocznych (`SOLID_SIDE_SEGMENTS`) i obramowania drzwi (`DOOR_JAMB_Z`).
  - Przednia ściana działowa kabiny (`z = 1.44`) z przeszklonym oknem obserwacyjnym w ramie oraz tylna przegroda z osłoną przejścia międzywagonowego (`gangway`).
- **`/src/scene/interior/interiorShellBuilder.ts`** (< 200 linii, funkcje <= 25 linii):
  - Podwyższone ściany podokienne z ciemnymi parapetami, ramami, środkowym słupkiem okiennym oraz 3 punktowymi światłami sufitowymi `buildSaloonLights`.
- **`/src/scene/interior/interiorMaterials.ts`** i **`interiorDisplaysAndAds.ts`**:
  - Materiały sufitu i szyb ustawione jako `THREE.DoubleSide`; reklamy Citylight zamontowane bezpośrednio na przedniej przegrodzie (`z = 1.50`).
- **`/src/scene/renderer/sceneInteriorCameraHelper.ts`** + **`sceneCameraController.ts`** + **`sceneWalkAroundHelper.ts`**:
  - Widoczność `passengerInteriorRig` wymuszona dla wszystkich pozycji pasażerskich (w tym `behind_cab`), obsługa pozycji stojącej (`onboard_standing`) i kamery peronowej (`platform_roam`), oraz skokowe dopasowanie wagonu przy spacerze korytarzowym.
- **`/src/ui/presentation/passengerViewModel.ts`**, **`/src/domain/passengerFreeRoamSystem.ts`**, **`/src/components/hud/DepotShuntingAndLatheBanner.tsx`**:
  - Poprawione kotwice kamer, blokada wysiadania w trakcie jazdy w tunelu, poprawka tekstu (`Na stojąco`) oraz ukrycie banera zajezdni w trybie pasażera.
