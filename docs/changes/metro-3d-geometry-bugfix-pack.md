# Metro 3D v2.0 — Bugfix Pack (Geometria i pozycjonowanie 3D)

Data: 2026-12-11

## Zakres zmian

Wprowadzono 4 poprawki geometrii i pozycjonowania obiektów 3D w module Metra Warszawskiego bez modyfikacji fizyki jazdy, dźwięków, splash screena ani blokady modułów WIP. Wydzielono czystą matematykę kinematyki i skrajni do modułu `src/domain/metro3dGeometryMath.ts` (SRP/DIP, brak zależności od Three.js/DOM).

### 1. Brama wyjazdowa w hali STP Kabaty
- `DepotLatheAndWashSystem.reset(..., startHallGateOpen)` otwiera bramę wyjazdową hali postojowej dla sesji startujących z STP Kabaty oraz automatycznie otwiera ją przed wyjeżdżającym składem z odpowiednim wyprzedzeniem.
- `src/scene/depot/depotGatesAndLatheBuilder.ts` podnosi wszystkie segmenty bramy całkowicie za nadproże sufitu hali (`computeDepotGateSlatY`, `isDepotGateSlatVisible`), eliminując blokadę toru wyjazdowego.

### 2. Kubek z kawą na pulpicie maszynisty
- `src/scene/cab/cabDecorMeshes.ts` ustawia kubek w pozycji `CAB_COFFEE_MUG_ANCHOR` (`-0.59, -0.368, -0.64`) na płaskiej lewej krawędzi pulpitu, bliżej maszynisty i z pełnym prześwitem od lewego monitora SOP-2/ATP oraz nastawnika jazdy (w tym w kabinie Škoda Varsovia).

### 3. Geometria i animacja iglic rozjazdów
- `src/scene/tunnel/turnoutBladesHelper.ts` wyrównuje główkę iglic do poziomu główki szyn jezdnych (`y = 0.222 m`), stosuje orientację cięciwy toru z `rotation.order = 'YXZ'`, przesuwa punkt obrotu do tylnej nasady iglicy oraz ogranicza wyłącznie poziomy obrót `rotation.y` (`±0.72°`), dzięki czemu iglice pracują ściśle pomiędzy szynami oporowymi z dużym zapasem od trzeciej szyny 750V DC.
- `src/scene/tunnel/turnoutChamberBuilder.ts` wyrównuje wysokość szyn krzyżowych do `0.222 m`, ustawia `YXZ` oraz odsuwa lewy napęd zwrotnicowy od trzeciej szyny.

### 4. Siłownik hydrauliczny i czarny przewód na bramie hermetycznej
- `src/scene/tunnel/hermeticGatesBuilder.ts` montuje siłowniki, obejmy i kolektory ścienne bezpośrednio na pionowej powierzchni betonowego filaru bramy (`y = 3.10 m`, `z = 0.555 m`), chowa tłoczysko w cylindrze w pozycji otwartej (`closure01 = 0`) i prowadzi lustrzanie odbite czarne przewody hydrauliczne ściśle wzdłuż ściany między króćcem cylindra a kolektorem.
