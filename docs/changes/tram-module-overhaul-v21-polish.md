# Tram Module Overhaul (v2.1 Polish)

## Zakres zmian
Przebudowano model fizyki jazdy, responsywność sterowania oraz oprawę wizualną powierzchni w module **Tramwaje Warszawskie** bez jakichkolwiek ingerencji w moduł Metra Warszawskiego.

### 1. Fizyka jazdy, zadajnik i prowadzenie przegubów
- **`src/modules/trams/physics/tramControllerAndDriveModel.ts`**:
  - Zastąpiono skokowy zadajnik (`±0.15`) dyskretnymi pozycjami co 25% (`+25%, +50%, +75%, +100%` jazdy oraz `-25%, -50%` hamowania elektrodynamicznego ED, `-75%, -100%` hamowania zasadniczego i hamulec nagły szynowy pod `Spacja` / `T`).
  - Dodano płynne ograniczanie zrywu (jerk-limited slew) oraz kalibrację przyczepności na suchej szynie (`clear` bez fałszywego poślizgu przy pełnej mocy; realistyczny poślizg w deszczu, na liściach i gołoledzi z odzyskiem przez piasecznicę `[X]`).
- **`src/modules/trams/physics/articulatedConsistMath.ts`** & **`src/modules/trams/vehicles/*`**:
  - Przebudowano prowadzenie po splajnie na ułożenie cięciwowe (przedni/tylny wózek) dla wszystkich trzech składów (Pesa 120Na Swing, Konstal 105Na, Hyundai 140N Warsolino) oraz shortest-arc `lerpAngleRad` dla harmonijek przegubów.
- **`src/modules/trams/physics/tramCameraDamping.ts`** & **`src/modules/trams/TramsModule.tsx`**:
  - Dodano wykładnicze tłumienie kamery kabinowej (stabilizacja drgań na rozjazdach i łukach), płynne rozglądanie się prawym przyciskiem myszy (PPM) + reset widoku dwuklikiem lub `[1]` oraz szybkie widoki kamer: Kabina `[1]`, Lewe lusterko `[2]`, Prawe lusterko `[3]`, Zewnętrzna `[4]`, Pantograf `[5]`, Filmowa `[6]`.

### 2. Grafika powierzchni, torowisko, zabudowa Warszawy i wnętrze kabiny
- **`src/modules/trams/scene/tramAtmosphereRig.ts`**:
  - Realistyczne niebo `THREE.Sky`, warstwa przesuwających się chmur proceduralnych, kierunkowe słońce z cieniami (2048×2048 PCFSoft), chłodno-ciepłe światło półkuliste oraz gładka mgła wykładnicza `FogExp2`.
- **`src/modules/trams/scene/tramTrackbedDetailBuilder.ts`**:
  - Wielowarstwowe torowisko: tłuczeń i podkłady na odcinkach zajezdniowych/zwrotnicach, zielony rozchodnik w korytarzu wydzielonym, krawężniki granitowe, betonowe płyty przejazdowe z pasami zebry, stalowe szyny o podwyższonym połysku oraz sieć trakcyjna 600V DC nad obydwoma torami z izolatorami.
- **`src/modules/trams/scene/warsawLandmarkArchitectureRig.ts`**:
  - Wieloczęściowe warszawskie kamienice (cokoły, gzymsy, dachy mansardowe, balkony), przeszklone wieżowce centrum/Ronda ONZ z koronami i światłami przeszkodowymi oraz podwójne latarnie uliczne LED.
- **`src/modules/trams/vehicles/tramCabDmiPainter.ts`** & kabiny 3D:
  - Odnowiony, kontrastowy ekran DMI `512×256` z łukowym prędkościomierzem, paskiem pozycji zadajnika i sygnalizatorem SB oraz powiększone, niezniekształcone pionowe lusterka boczne (`0.64` proporcje) ukazujące burtę i drzwi tramwaju oraz pasażerów na przystanku.

## Weryfikacja
- Testy jednostkowe: `src/domain/tramOverhaulV21.test.ts`, `src/domain/tramV21Foundation.test.ts`, `src/domain/tramLine9Simulation.test.ts`, `src/domain/swietokrzyskaTransferHub.test.ts`.
- Weryfikacja przeglądarkowa Playwright (1440×900): widok z kabiny Pesa Swing na Linii 17, szybki widok prawego lusterka, widok zewnętrzny na łuku, kabina Hyundai 140N Warsolino na Linii 9 oraz kontrola braku regresji modułu Metra Warszawskiego.
