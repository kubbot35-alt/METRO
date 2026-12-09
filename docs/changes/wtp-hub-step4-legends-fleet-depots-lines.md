# WTP HUB – KROK 4: ROZBUDOWA FLOTY LEGEND (KONSTAL 105Na + SOLARIS URBINO 18 PRZEGUBOWY), ZAJEZDNIE R-3 MOKOTÓW & R-1 WORONICZA ORAZ NOWE TRASY (LINIA 17 I LINIA 179)

## 1. [SOLID CHECK]
- **Single Responsibility Principle (SRP):** Fizyka rozruchu oporowo-stycznikowego Konstala 105Na (`tramTractionAndSnapshot.ts`), kinematyka przegubu i zabezpieczenie Anti-Jackknife Solarisa Urbino 18 (`busKinematicsAndBattery.ts`), katalogi tras Linii 17 i Linii 179 (`line17Catalog.ts`, `line179Catalog.ts`) oraz rzeźbione modele 3D (`konstal105NaBuilder.ts`, `solarisUrbino18Builder.ts`, `depotR3AndLine17Rig.ts`, `depotR1AndLine179Rig.ts`) zostały rozdzielone na wyspecjalizowane moduły poniżej 200 linii kodu.
- **Open/Closed Principle (OCP) & Izolacja Modułów:** Moduł `src/modules/metro/` pozostał w 100% nietknięty (zero zmodyfikowanych plików), a moduły `trams` i `buses` zostały rozszerzone o 2 pojazdy, 2 trasy i 2 grywalne zajezdnie bez łamania istniejących kontraktów.
- **Dependency Inversion Principle (DIP):** Silniki audio oraz widoki React/Three.js komunikują się z logiką symulacji wyłącznie przez niemutowalne migawki `ITramSimulationSnapshot` i `IBusSimulationSnapshot` oraz wspólne sloty `HUB_SOUNDPACK_SLOTS` w `src/core/`.

## 2. [INTERFACE SUMMARY]
- `TramVehicleId = 'pesa_120na_swing' | 'konstal_105na'`, `TramLineId = '9' | '17'`, `TramStartMode = 'loop_quick' | 'depot_r3_cold_dark'`
- `BusVehicleId = 'solaris_urbino_12_electric' | 'solaris_urbino_18_diesel'`, `BusLineId = '175' | '179'`, `BusStartMode = 'loop_quick' | 'depot_r1_cold_dark'`
- `IDieselRefuelStationZone`, `IHubSoundpackSlotSpec`, `IDepotR3AndLine17Rig`, `IDepotR1AndLine179Rig`

## 3. Zakres Wdrożonych Zmian
1. **Moduł Tramwaje (`src/modules/trams/`):**
   - Grywalny dwuwagonowy skład **Konstal 105Na (`#1252+1251`)** z rzeźbionym nadwoziem 3D, sprzęgiem międzywagonowym, 4-skrzydłowymi harmonijkowymi drzwiami, analogowym szybkościomierzem, hebelkami i rozruchem oporowo-stycznikowym (`-7..+7`).
   - Grywalna **Zajezdnia Tramwajowa R-3 Mokotów** (hala postojowa z unoszoną bramą wyjazdową w trybie Cold & Dark) oraz **Linia 17** (*PKP Służewiec → R-3 Mokotów → Wołoska → Pole Mokotowskie → Dw. Centralny → Rondo ONZ*).
2. **Moduł Autobusy (`src/modules/buses/`):**
   - Grywalny 18-metrowy przegubowy **Solaris Urbino 18 Diesel (`#8832`, Euro 6 + 6-biegowy automat ZF)** z elastyczną harmonijką przegubu, 3 osiami, 4 parami drzwi (`D1..D4`), wskaźnikiem kąta złamania przegubu i systemem **Anti-Jackknife** przy cofaniu (`>= 44°`).
   - Grywalna **Zajezdnia Autobusowa MZA R-1 Woronicza** (stacja paliw ON do tankowania na postoju + animowany szlaban wyjazdowy) oraz **Linia 179** (*Pętla Ursynów Płn. → Metro Ursynów → Metro Stokłosy → Metro Imielin → Metro Natolin → Pętla Os. Kabaty*).
3. **Real Soundpack Studio (`src/core/audio/hubSoundpackSlots.ts`) & Karta Hubu WTP (`src/hub/HubModuleCard.tsx`):**
   - Nowe sloty audio dla Konstala 105Na i Solarisa Urbino 18 z automatycznym fallbackiem do syntetyzatora Audio 4.0 oraz zaktualizowane statystyki floty na kartach Hubu WTP.
