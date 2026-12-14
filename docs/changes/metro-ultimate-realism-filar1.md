# Metro Warszawskie — Ultimate Realism & Next-Gen Overhaul (Filar 1)

## Zakres wdrożenia (Filar 1: Tunelowy „Next-Gen”)

Filar 1 modernizuje oprawę wizualną, optykę reflektorów oraz detal infrastruktury podziemnej w module **Metra Warszawskiego** bez naruszania 42 stacji (M1, M2, M3), łącznicy przesiadkowej Świętokrzyska, fizyki jazdy ani modułu Tramwajów Warszawskich.

## Architektura i zasady SOLID

1. **SRP (Single Responsibility Principle)**:
   - `src/domain/tunnelNextGenOptics.ts` — czysta logika domenowa (bez zależności od Three.js/React) obliczająca styczny wektor celowania reflektorów na łukach, prawdopodobieństwo i moc błysku łuku elektrycznego 750V DC (złącza dylatacyjne, rozjazdy, strefy martwe) oraz specyfikacje wskaźników kolejowych serii W (`W4`, `W5`, `W11a`, `W11b`).
   - `src/scene/tunnel/tunnelWIndicatorsBuilder.ts` — generowanie instancjonowanych wiązek kabli WN/zasilających, skrzynek SBL z emisyjnymi diodami oraz tablic wskaźników `W4`, `W5`, `W11a`, `W11b`.
   - `src/scene/tunnel/turnoutJunctionExtrasBuilder.ts` — szczegółowa armatura komór rozjazdowych: krzyżownice, odbojnice, 5-częściowe elektryczne napędy zwrotnicowe oraz oświetlone tunele odstawcze z lampą na koźle oporowym.
2. **DIP (Dependency Inversion Principle)**:
   - Scena 3D konsumuje czyste kontrakty `ITunnelHeadlightInput`, `IHeadlightTangentPose`, `IThirdRailArcEvalInput`, `IThirdRailArcFlashState`, `ITunnelIndicatorSpec` oraz `ITurnoutChamberSpec`.

## Kluczowe zmiany

- **Styczny snop reflektorów (`computeTangentHeadlightPose`)**: `SpotLight` oraz wolumetryczny stożek (`HeadlightConeEffect`) celują stycznie do osi czoła pociągu zamiast sztucznie zginać się po krzywej toru — dzięki temu na łukach tunelowych wiązka realistycznie omiata żeliwne tubingi i ściany. Podniesiono kontrast tunelu (`0x05070c`, ambient floor `0.042`).
- **Dynamiczny błysk łuku 750V (`ThirdRailSparkEffect`)**: dodano dynamiczne źródło `THREE.PointLight` (`0x7dd3fc`) pod pudłem wagonu, które rozświetla ściany tunelu i główki szyn podczas przejazdu przez rozjazdy, złącza dylatacyjne (co `75 m`) oraz strefy martwe trzeciej szyny.
- **Instancjonowane detale tunelu i wskaźniki W**: wieloprzewodowe wiązki kabli WN i zasilających (`InstancedMesh`), skrzynki przekaźnikowe SBL z bursztynową diodą kontrolną oraz proceduralne wskaźniki `W4`, `W5`, `W11a`, `W11b`.
- **9 komór rozjazdowych z rozjazdami i oświetlonymi tunelami odstawczymi**: rozszerzono katalog komór (`turnoutChamberCatalog.ts`) o wszystkie kluczowe węzły M1 (`Kabaty`, `Wilanowska`, `Politechnika`, `Świętokrzyska`, `Plac Wilsona`, `Młociny`) i M2 (`Rondo Daszyńskiego`, `Stadion Narodowy`, `Bródno`), zachowując pełną izolację od hali STP Kabaty (`> 300 m`) i hal stacyjnych.
