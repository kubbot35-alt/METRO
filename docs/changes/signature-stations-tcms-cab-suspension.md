# Kultowa Architektura Stacji (Signature Stations), Komputer Pokładowy TCMS oraz Fizyka Zawieszenia Kabiny i Kamera Kinowa

## 1. Kultowa architektura wybranych stacji (`Signature Stations`)
- **Domena (`/src/domain/stationSignatureCatalog.ts`)**:
  - Zdefiniowano czysty katalog sygnatur architektonicznych stacji (`StationSignatureKind`: `'standard' | 'plac_wilsona' | 'centrum' | 'stadion_narodowy' | 'm2_central'`).
  - `resolveStationSignatureSpec(stationName, lineId, fallbackAccentHex)` rozpoznaje kultowe stacje warszawskiego metra bez naruszania logiki 135-metrowych peronów.
  - `computeWilsonaDomePalette(clockSec, nightServiceActive)` wylicza barwę i intensywność iluminacji kopuły na Placu Wilsona w zależności od pory dnia (ciepły bursztyn/szarość w dzień, chłodny błękit i fiolet wieczorem oraz w nocy).
- **Warstwa 3D (`/src/scene/stationSignatureBuilder.ts`, `/src/scene/textures/m2WallSupergraphicTexture.ts`, `/src/scene/stationHallBuilder.ts`, `/src/scene/stationBuilder.ts`)**:
  - **Plac Wilsona (M1)**: eliptyczna, wielopierścieniowa kopuła sufitowa („UFO”) nad środkiem peronu z dynamiczną zmianą barwy oświetlenia.
  - **Centrum (M1)**: podwyższona, otwarta hala stacyjna (`+2,3 m`) z bocznymi galeriami/antresolami (`antresola/galeria po bokach`), stalowoniebieskimi kolumnami i przeszklonymi balustradami.
  - **Stadion Narodowy (M2)**: jasna hala z dominującymi biało-karmazynowymi akcentami i przestrzenną kratownicą sufitową (`kratownica pod sufitem`).
  - **Centralny odcinek M2 (`Rondo ONZ`, `Świętokrzyska`, `Nowy Świat-Uniwersytet`, `Centrum Nauki Kopernik`)**: proceduralne, wielkoformatowe grafiki ścienne (`CanvasTexture`) z nazwą stacji rozciągnięte na całych ścianach zatorowych oraz dopasowane kolorystycznie podwieszane panele sufitowe.

## 2. Komputer Pokładowy TCMS (`Diagnostyka 6 wagonów` — klawisz `T` lub przycisk `TCMS [T]`)
- **Domena (`/src/domain/tcmsSystem.ts`)**:
  - `TcmsSystem` (implementujący `ITcmsSystem`) monitoruje w czasie rzeczywistym wszystkie **6 wagonów** składu: stan drzwi każdego wagonu (`closed` = zielony, `open` = żółty, `fault` = czerwony), napięcie z 3. szyny (`750V DC` lub `0V` podczas zaniku zasilania), ciśnienie w układzie hamulcowym (`bar`) oraz temperaturę falowników/silników (`°C`).
  - Obsługa usterek eksploatacyjnych (`'inverter_overheat'`, `'car3_door_lock'`, `'pressure_drop'`) oraz interaktywnych procedur naprawczych `resolveActiveFault('reset' | 'isolate')` przywracających pełną sprawność składu z bonusem `+150 pkt` (`TCMS_PROCEDURE_BONUS_PTS`).
- **Warstwa UI (`/src/components/TcmsOverlayPanel.tsx`)**:
  - Stylizowany ekran diagnostyczny dopasowany do wybranego taboru (nowoczesny ciemny terminal SIMIS/TCMS w **Siemens Inspiro** i **Škoda Varsovia**; klasyczna tablica z manometrami i woltomierzem w **Serii 81**).
  - Interaktywne przyciski **„RESET SYSTEMU”**, **„IZOLUJ USTERKĘ”** oraz przycisk diagnostyczny **„TEST USTERKI”** w pełni przetłumaczone na PL i EN.

## 3. Fizyka zawieszenia kabiny (`Camera Shake / Tilt`) i Kamera Kinowa (`'cinematic'`)
- **Domena (`/src/domain/cabSuspensionMath.ts`)**:
  - `computeCabSuspensionTargets(input)` oblicza realistyczne przechylanie kabiny na łukach, kołysanie boczne powyżej `60 km/h`, krótkie wstrząsy na rozjazdach oraz delikatne „nurkowanie” przodu przy silnym hamowaniu.
  - Przełącznik **„Drgania kabiny (Wł./Wył.)”** (`cabShakeEnabled`) w Ustawieniach (`localStorage`) pozwala całkowicie wyłączyć drgania kabiny.
  - `resolveCinematicCameraAnchor` pozycjonuje nową **Kamerę Kinową** (`Widok 7: Kamera kinowa`, klawisz `V`) pod niskim kątem przy torze lub na początku peronu, płynnie śledząc przejazd całego 6-wagonowego składu.
