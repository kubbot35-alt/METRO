# Tram Loops & R-3 Mokotów Depot Spatial Isolation Fix (v2.1)

## Cel zmiany
Wydzielenie **Zajezdni Tramwajowej R-3 Mokotów** oraz wszystkich **pętli tramwajowych** (Pl. Narutowicza, Wiatraczna, PKP Służewiec, Rondo ONZ) poza pasy ruchu drogowego i chodniki, tak aby żaden plac pętlowy ani kompleks zajezdniowy nie leżał w środku jezdni ani nie był przecinany przez ruch samochodowy AI.

## Zastosowane rozwiązania (SOLID / SRP / DIP)
1. **Specyfikacja stref izolowanych (`src/modules/trams/scene/tramZoneIsolationSpec.ts`)**:
   - Czysty moduł domenowy bez zależności Three.js definiujący granice korytarza ulicznego (`streetStartM..streetEndM`), strefy wykluczenia zabudowy (`clearZones`), strefy pomijania chodników/latarni (`skipZones`), parametry pętli nawrotowych (`sampleBalloonLoopTrackPoints`, `sampleLoopSidingTrackPoints`) oraz ograniczenie ruchu AI (`wrapAiRoadVehiclePositionM`, `isAiRoadTrafficAllowedAtS`).
2. **Zamknięty kompleks Zajezdni R-3 Mokotów (`src/modules/trams/scene/depotR3PerimeterAndGateBuilder.ts`)**:
   - Rozszerzona płyta placu zajezdniowego bez asfaltu ulicznego i bez zielonego torowiska w hali/na placu.
   - Pełne ogrodzenie obwodowe ze słupkami stalowymi i cokołem betonowym dookoła terenu R-3, dwa zewnętrzne tory odstawcze (Tor 4 i Tor 5 z kozłami oporowymi i siecią trakcyjną 600V), portiernia oraz portal bramy wyjazdowej **ZAJEZDNIA R-3 MOKOTÓW · WYJAZD NA UL. WORONICZA** osadzony dokładnie w osi krzywej wyjazdowej (`s = 108 m`) z brukowanym łącznikiem do ul. Woronicza (`s = 145 m`).
   - Ukrywanie kolidującej wiaty przystankowej `PKP Służewiec` w trybie startu z hali R-3 (`depot_r3_cold_dark`).
3. **Wydzielone place pętlowe (`src/modules/trams/scene/tramTerminalLoopsBuilder.ts`)**:
   - Osobne place pętlowe poza jezdnią dla Pl. Narutowicza, Wiatracznej, PKP Służewiec i Ronda ONZ z nawrotką 180° (tor 1435 mm + pełna sieć jezdna 5,35 m), torem odstawczym, peronem dla wysiadających, pawilonem Ekspedycji TW, zieloną wyspą centralną oraz krawężnikiem i żywopłotem oddzielającym od drogi.
4. **Izolacja jezdni, chodników, zabudowy i ruchu AI**:
   - Jezdnie asfaltowe, pasy sedum, szyny toru przeciwnego, krawężniki oddzielające, chodniki (`skipZones` w `streetscapeBuilder.ts`), latarnie i sygnalizatory drogowe kończą się czysto przed strefą pętli/zajezdni (z płytą skrzyżowania domykającą jezdnię).
   - Samochody i autobusy MZA AI poruszają się wyłącznie po odcinku ulicznym (`streetStartM..streetEndM`) i nigdy nie wjeżdżają na teren pętli ani zajezdni R-3.
