# Rozbudowa o Detale Tuneli, Zdarzenia Techniczne (Roboty Torowe 25 km/h & Zanik Napięcia 750V) oraz Tryb „Pełna Służba”

## 1. [SOLID CHECK]
- **Single Responsibility Principle (SRP)**: Logika domenowa zdarzeń technicznych w tunelu (`src/domain/tunnelTechnicalEvents.ts`) oraz progresji 3-etapowej zmiany w trybie „Pełna Służba” (`src/domain/fullShiftSystem.ts`) została wydzielona do czystych modułów TypeScript (0 zależności od React, Three.js ani DOM), a warstwa renderowania detali tunelowych `InstancedMesh` została odseparowana w `src/scene/tunnel/tunnelInfraDetailsBuilder.ts`.
- **Open/Closed & Dependency Inversion (OCP/DIP)**: Silnik symulacji współpracuje z abstrakcją `ITunnelTechnicalEventsController` wstrzykiwaną przez `ISimulationSystems`, dzięki czemu zarówno losowe zdarzenia w trakcie kursu, jak i deterministyczne testy jednostkowe oraz weryfikacja E2E korzystają z tego samego kontraktu.
- **Rygorystyczne limity rozmiarów i typowania**: Wszystkie nowe i zmodyfikowane pliki produkcyjne liczą `<= 200` linii kodu, każda funkcja i metoda ma `<= 25` linii, a w projekcie nie występuje ani jedno użycie typu `any`.

## 2. [INTERFACE SUMMARY]
- `IPowerOutageState`, `ITunnelTechnicalStepContext`, `ITunnelTechnicalStepResult`, `ITunnelTechnicalEventsController` (`src/domain/tunnelTechnicalEvents.ts`)
- `FullShiftStageId`, `IFullShiftStageSummary`, `IFullShiftState` (`src/domain/fullShiftSystem.ts`)
- `ITrackworkSlot`, `ITrackworkSharedAssets` (`src/scene/trackworkAssets.ts`)
- `ISimulationSnapshot`, `IAudioEvents`, `IMetroSimulation` (`src/domain/types/simulationContracts.ts`, `src/domain/types/simulationApi.ts`)

## 3. Zakres Wprowadzonych Zmian
1. **Zdarzenia techniczne w tunelu (Tryb Służbowy i Pełna Służba)**:
   - **Strefa robót torowych (`25 km/h`)**: Komunikat radiowy dyspozytora (`[R]`), ograniczenie prędkości `25 km/h` na SOP-2, bezpieczna wnęka z barierkami ochronnymi, 3 pracownikami w kamizelkach odblaskowych i 3 migającymi pomarańczowymi kogutami na ścianie tunelu oraz bonus BHP (`+120 pkt`) za sygnał „Baczność” (`[H]`) i przejazd `<= 25 km/h`.
   - **Chwilowy zanik napięcia 750V w 3. szynie (`3.6 s`)**: Wyciszenie falownika, przygaszenie oświetlenia kabiny i przedziału pasażerskiego do trybu awaryjnego (`0x38bdf8`), brak reakcji silników trakcyjnych (jazda z rozpędu), powrót zasilania z charakterystycznym stukiem styczników oraz komunikat radiowy dyspozytora (`[R]`).
2. **Detale wizualne tunelu (`InstancedMesh`)**:
   - Podświetlane na zielono **tabliczki wyjść ewakuacyjnych (`WYJŚCIE / EXIT · <dystans> m`)** co `135 m`, wielopoziomowe **wiązki kabli ze wspornikami**, cykliczne **wnęki techniczne z szafami rozdzielczymi** co `64 m` oraz **wentylatory sufitowe (`jet fans`)** co `96 m`.
3. **Tryb „Pełna Służba” (`full_shift` — 3 etapy + Zbiorczy Raport ze Służby)**:
   - **Etap 1**: Wyjazd z hali postojowej STP Kabaty (`-132 m`) przez myjnię automatyczną (`<= 10 km/h`) i rozjazd (`<= 20 km/h`) na szlak.
   - **Etap 2**: Kurs pasażerski z wymianą pasażerów na wybranej linii M1/M2.
   - **Etap 3**: Automatyczny zjazd na tor odstawczy (`<= 20 km/h`), zmiana kabiny (`[T]`) i krótki kurs powrotny, zakończony **Zbiorczym Raportem ze Służby** oraz bonusem **+150% XP (`2.5x`)** do Profilu Maszynisty.
