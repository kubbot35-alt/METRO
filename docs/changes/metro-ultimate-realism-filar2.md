# Metro Warszawskie — Ultimate Realism & Next-Gen Overhaul (Filar 2)

## Zakres wdrożenia (Filar 2: Kabiny i Tabor 2.0)

Filar 2 modernizuje jakość materiałów PBR, optykę przednich szyb, przyrządy 3D oraz pracę zawieszenia kabin wszystkich składów **Metra Warszawskiego** (Siemens Inspiro, Škoda Varsovia, Seria 81, Alstom Metropolis), zachowując dotychczasowe skróty klawiszowe (`[X]` wycieraczki, `[V]` kamera), 42 stacje oraz nienaruszony moduł Tramwajów Warszawskich.

## Architektura i zasady SOLID

1. **SRP (Single Responsibility Principle)**:
   - `src/domain/cabNextGenProfile.ts` — czysta logika domenowa (zero zależności od Three.js/React) dostarczająca profile materiałów PBR dla kabin, parametry tłumienia zawieszenia (poduszki pneumatyczne vs sprężyny stalowe), model odbicia po zwolnieniu hamulca oraz stan zegara i dwuwskazówkowego manometru pneumatycznego.
   - `src/scene/cab/cabClockManometerPod.ts` — dedykowany, wielokrotnego użytku moduł 3D montowany w górnej części kabiny z zegarem WTP, manometrem PG/CH, szczotkowaną metalową ramką i szybą `clearcoat`.
2. **DIP (Dependency Inversion Principle)**:
   - Komponenty renderujące kabiny (`inspiroCabBuilder.ts`, `varsoviaCabBuilder.ts`, `seria81CabBuilder.ts`, `windshieldGlassOptics.ts`, `cabMotionController.ts`) korzystają z czystych kontraktów `ICabPbrMaterialProfile`, `ICabSuspensionProfile` oraz `ICabTelemetryPodState`.

## Kluczowe zmiany

- **Fizyczna szyba przednia (`WindshieldGlassOptics`)**: dodano warstwę `THREE.MeshPhysicalMaterial` z `clearcoat: 1.0` (bez kosztownego `transmission`, w pełni wydajną także pod software WebGL) oraz addytywne, dopasowane do taboru refleksy pulpitu i kontrolek na szybie.
- **PBR kabin i metaliczne ramki przycisków**: półmatowe tworzywa pulpitów, szczotkowane aluminiowe/stalowe wykończenia (`metalness >= 0.86`), lakierowane ramki wyświetlaczy `MeshPhysicalMaterial` oraz metaliczne pierścienie wokół podświetlanych przycisków funkcyjnych (w tym klikalny przycisk wycieraczek `[X]`).
- **3D Zegar WTP i dwuwskazówkowy manometr pneumatyczny PG/CH**: wspólny, podświetlany moduł podsufitowy w każdej kabinie z zegarem cyfrowo-analogowym i płynnie tłumionymi wskazówkami ciśnienia przewodu głównego (PG, żółta) oraz cylindrów hamulcowych (CH, czerwona).
- **Zawieszenie kabiny 2.0**: zróżnicowanie charakterystyki zawieszenia (miękkie poduszki pneumatyczne dla Inspiro/Varsovii/Alstomu vs sprężyny śrubowe dla Serii 81) oraz realistyczny efekt odbicia pudła przy zwalnianiu hamulca roboczego na małej prędkości. Dodatkowo wyeliminowano przełączanie `domeLight.visible` w `CabAccessoriesRig`, zapobiegając przycięciom kompilacji shaderów przy przełączaniu oświetlenia kabiny `[K]`.
