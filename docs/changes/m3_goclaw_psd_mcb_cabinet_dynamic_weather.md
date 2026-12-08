# Upgrade: Przyszła Linia M3 (Stadion Narodowy ↔ Gocław) z Drzwiami Peronowymi PSD, Szafa Aparaturowa MCB 3D [7] oraz Silnik Dynamicznej Pogody w Locie

## 1. Przyszła Linia M3 (Stadion Narodowy ↔ Gocław) i Drzwi Peronowe PSD
- **Nowa pełnoprawna trasa M3 (`METRO_LINE_M3`, 7 stacji)**:
  1. `Stadion Narodowy` (`S14-M3`, autentyczny drugi peron wyspowy M3)
  2. `Dworzec Wschodni` (`G01`)
  3. `Mińska` (`G02`)
  4. `Rondo Wiatraczna` (`G03`)
  5. `Ostrobramska` (`G04`)
  6. `Jana Nowaka-Jeziorańskiego` (`G05`)
  7. `Gocław` (`G06`) + komora torów odstawczych/zawracania za Gocławiem i łącznica techniczna M2↔M3 (`METRO_LINE_M2_M3_CONNECTOR`).
- **Futurystyczna architektura 3D (`m3_goclaw_futuristic`, zero `THREE.BoxGeometry`)**: rzeźbione jasne żebra stropowe (`TorusGeometry`), zaokrąglone kolumny ze szczotkowanego aluminium (`CylinderGeometry` + `RoundedBoxGeometry`), szmaragdowo-turkusowy pas identyfikacyjny M3 (`0x10b981` / `0x14b8a6`), sufity akustyczne i świetliki peronowe.
- **Automatyczne Szklane Drzwi Peronowe PSD (`PlatformScreenDoorsSystem` + `platformScreenDoorsBuilder.ts`)**:
  - 135-metrowa przeszklona ściana bezpieczeństwa wzdłuż krawędzi peronów M3 (`envMapIntensity <= 0.07`), 24 pary rozsuwanych skrzydeł drzwiowych i listwa LED (`green` / `amber_blink` / `red`).
  - **Rygorystyczna precyzja zatrzymania przy W4 (`±1.0 m`)**: drzwi PSD synchronizują się z drzwiami pociągu wyłącznie przy zatrzymaniu w tolerancji `±1.0 m` od wskaźnika W4. Zatrzymanie poza `±1.0 m` blokuje otwarcie drzwi i wyświetla komunikat ostrzegawczy w TCMS i HUD.

## 2. Interaktywna Szafa Aparaturowa 3D w Kabinie (`EquipmentCabinetSystem` + `cabEquipmentCabinet3d.ts`)
- Rzeźbiona szafa elektryczna 3D (`RoundedBoxGeometry` + `CylinderGeometry`, zero `BoxGeometry`) na bocznej ścianie we wszystkich 4 kabinach 3D (Varsovia, Inspiro, Alstom, Seria 81) z 6 fizycznymi, klikalnymi wyłącznikami nadprądowymi MCB (`MCB-1`..`MCB-6`):
  - `MCB-1: Trakcja / Falowniki` (`mcb_traction`)
  - `MCB-2: Sterowanie Drzwi` (`mcb_doors`)
  - `MCB-3: Sprężarka Powietrza` (`mcb_compressor`)
  - `MCB-4: Oświetlenie Składu` (`mcb_lighting`)
  - `MCB-5: SOP-2 / Radio` (`mcb_sop2_radio`)
  - `MCB-6: Klimatyzacja HVAC` (`mcb_hvac`)
- **Szybki podgląd pod klawiszem `7` (`Digit7`)**: płynny obrót kamery kabinowej na szafę MCB, obsługa kliknięć myszą w 3D (`CabDeskRaycaster`) z mechanicznym dźwiękiem przełącznika (`playMcbBreakerSnap`), fizyczne wybijanie bezpiecznika przy usterkach TCMS oraz możliwość ręcznego odłączania podsystemów (w tym oświetlenia przedziału pasażerskiego `MCB-4`).

## 3. Silnik Dynamicznej Pogody w Locie (`DynamicWeatherEngine`) i Fizyka Wysychania Szyn (`wetness`)
- Nowy tryb pogody **`dynamic`** (*„Pogoda: Dynamiczna (Zmienna w locie)”* / *„Weather: Dynamic (Live Evolving)”*).
- Płynna ewolucja faz atmosferycznych podczas jazdy: `clear_sky -> gathering_clouds -> thunderstorm -> clearing`.
- Efekt burzy na powierzchni (STP Kabaty / STP Karolin) przy zachowaniu 60 FPS (modulacja jasności chmur `lightningFlashIntensity` bez nowych `PointLight`ów + opóźniony grzmot `playThunderRumble`).
- Ciągły parametr wilgotności nawierzchni i szyn `wetness` (`0.0 -> 1.0`): narastanie kałuż i spadek przyczepności `frictionMu` podczas opadu oraz stopniowe wysychanie szyn i kałuż po ustaniu deszczu.
