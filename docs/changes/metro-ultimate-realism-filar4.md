# Metro Warszawskie — Filar 4: STP Kabaty 2.0 i Scenariusz Porannego Wyjazdu

## Zakres wdrożenia

1. **Rozbudowa kompleksu STP Kabaty pod otwartym niebem (`src/scene/depot/`):**
   - **Nastawnia Dysponująca STP Kabaty (`depotControlTowerBuilder.ts`)**: dwukondygnacyjny budynek nastawni przy `(13.2, -58)` z pomieszczeniem przekaźnikowym, stalowymi schodami zewnętrznymi, przeszkloną dyspozytornią z pulpitem i świetlną tablicą torową, masztem łączności oraz podświetlanym szyldem (automatycznie przełączanym na `NASTAWNIA STP KAROLIN` dla linii M2).
   - **Infrastruktura torowa i manewrowa (`depotYardExpansionBuilder.ts`, `depotYardBuilder.ts`)**: rozbudowane napędy zwrotnicowe i krzyżownice, tarcze manewrowe karzełkowe (`Ms1`/`Ms2`), żółte przejścia rewizyjne dla maszynistów, żółte osłony 3. szyny 750V oraz markery dojazdu do portalu tunelu A1 Kabaty i 3. skład postojowy na torze odstawczym `-14.2`.
   - **Elektrowozownia 2.0 (`depotHallEnhancements.ts`)**: portale stanowisk `TOR 1 · WYJAZD`, `TOR 2 · REWIZJA`, `TOR 3 · POSTÓJ`, zewnętrzne pilastry oraz świetliki górne zsynchronizowane z grupą `enclosureGroup`.

2. **Tarcze manewrowe `Ms1` / `Ms2` i Scenariusz Porannego Wyjazdu (`src/domain/stpKabatyPulloutScenario.ts`):**
   - Rozszerzono `WarsawSignalCode` oraz `resolveWarsawSignalCode` (`warsawSignalingCatalog.ts`) o sygnał **`Ms1`** (niebieskie światło na tarczy manewrowej — jazda manewrowa zabroniona) oraz dodano `setShuntingExitAspect` w `TunnelSignalSystem`.
   - Zaimplementowano opcjonalny scenariusz **"Wyjazd z STP Kabaty na linię M1"** (`StpKabatyPulloutSystem` + `stpPulloutStepHelper.ts`) prowadzący krok po kroku:
     1. Załączenie baterii 24V `[1]` i przetwornicy 750V `[2]`,
     2. Test hamulców (`5.0 bar`, `[3]`) oraz test czuwaka (`[C]` / `[Spacja]`),
     3. Światła `[L]`, nawrotnik `[4]` i podanie sygnału `Ms2` na tarczy `Tm1` (`≤ 20 km/h` po zwrotnicach),
     4. Wjazd w tunel dolotowy (`300 m`) i podstawienie w peron **A1 Kabaty** (`+250 pkt`).

3. **Interaktywna checklista HUD i uruchamianie (`StpKabatyPulloutChecklistHud.tsx`):**
   - Dodano przycisk **`WYJAZD Z STP KABATY`** w menu głównym (`TitlePlayTab.tsx` i `TitleSpecialModesTab.tsx`) bez naruszania katalogu 3 scenariuszy fabularnych.
   - Zastosowano interaktywną checklistę krok po kroku w trakcie jazdy (`StpKabatyPulloutChecklistHud.tsx`), zastępującą na czas scenariusza standardową kartę Cold & Dark, aby zachować czystość HUD.
