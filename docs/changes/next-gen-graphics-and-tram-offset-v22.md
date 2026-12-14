# Next-Gen Graphics Engine Overhaul & Tram Right-Hand Track Offset Fix (v2.2)

## Zakres zmian architektonicznych

### Część 1: Naprawa osi toru tramwaju (ruch prawostronny) i mieszana flota AI
1. **Czysta matematyka przesunięcia toru (`src/modules/trams/routes/tramTrackOffsetMath.ts`)**:
   - Wprowadzono symetryczny przekrój warszawskiego torowiska wydzielonego o rozstawie osi torów `3.20 m`:
     - **Tor prawy (gracz)**: oś w `X = +1.60 m` (główki szyn w `+0.8825 m` oraz `+2.3175 m`), zapewniająca pełną zgodność z ruchem prawostronnym i peronami po prawej stronie.
     - **Tor lewy (tramwaje AI z naprzeciwka)**: oś w `X = -1.60 m` (główki szyn w `-2.3175 m` oraz `-0.8825 m`), całkowicie wewnątrz lewego krawężnika (`-3.20 m`).
     - **Skrajnia boczna przy mijaniu**: `3.20 m - 2.40 m = 0.80 m` bezpiecznego prześwitu między pudłami mijających się składów.
   - Na linii 17 wewnątrz Zajezdni R-3 Mokotów (`s <= 108 m`) zachowano dokładną oś stanowiska 2 (`0.0 m`) i płynne przejście C2 (`smootherStep`) przez rozjazd na ul. Woronicza (`s = 108..208 m`) prosto na tor prawy (`+1.60 m`).
2. **Synchronizacja infrastruktury, pojazdów i peronów**:
   - Wyrównano położenie wszystkich 3 modeli tramwajów gracza (Pesa 120Na Swing, Konstal 105Na, Hyundai 140N Warsolino) w `articulatedConsistMath.ts` na oś prawego toru.
   - Przesunięto szyny rowkowe, przewody sieci jezdnej `600V DC` (`y = 5.35 m`), podkłady w teksturze podsypki, płyty przejazdowe, rozjazd na ul. Woronicza, pętle końcowe, perony WTP z pasażerami oraz sygnalizatory SB („kreski”) i napędy zwrotnic.
3. **Mieszana flota tramwajów AI z naprzeciwka (`oncomingTramFleetLogic.ts` + `oncomingTramsVisualRig.ts`)**:
   - Wieloczłonowe składy Pesa 120Na Swing, Konstal 105Na oraz Hyundai 140N Warsolino kursujące przeciwbieżnie w normalnym takcie po lewym torze (`-1.60 m`), z reflektorami, wyświetlaczami kierunkowymi i pantografami pod lewym przewodem trakcyjnym, ściśle poza strefą Zajezdni R-3 Mokotów i pętli.

### Część 2: Jednolity silnik graficzny Next-Gen (Metro + Tramwaje)
1. **Kalibracja profili jakości (`src/domain/nextGenGraphicsProfile.ts`)**:
   - Domyślny profil **Wysoka**: miękkie cienie 2K (`PCFSoftShadowMap`, `2048x2048`), `EffectComposer` z selektywnym `UnrealBloomPass` (`threshold = 0.96`), `SMAAPass` + WebGL2 MSAA 4x, pełne IBL (`PMREMGenerator` + `RoomEnvironment` / fizyczne niebo).
   - Profil **Ultra**: miękkie cienie 4K (`4096x4096`), `GTAOPass`, pełna anizotropia i gęstość detali.
   - Profile **Średnia** (cienie 1K, IBL bez Bloomu) i **Niska** (render bezpośredni, maksymalny FPS), przełączane na żywo z Ustawień w obu modułach.
   - Automatyczny bezpieczny tor dla programowego WebGL (`isSoftwareGl`).
2. **Jednolity potok post-processingu dla Tramwajów i Metra**:
   - Podłączono `EffectComposer` (`RenderPass` → opcjonalny `GTAOPass` → selektywny `UnrealBloomPass` → `SMAAPass` → `OutputPass`) do `tramSceneRenderer.ts` oraz zaktualizowano `webGlLifecycle.ts` i `scenePostProcessing.ts` w Metrze do `PCFSoftShadowMap` ze skalowaniem rozdzielczości map cieni 1K/2K/4K.
3. **Proceduralne tekstury PBR i fizyczne szkło kabin (`MeshPhysicalMaterial`)**:
   - Ulepszono materiały peronów WTP, krawężników, betonu przejazdów oraz szyb kabin tramwajowych (Swing, 105Na, Warsolino) do `MeshPhysicalMaterial` z `clearcoat` i subtelnymi odbiciami IBL (bez kosztownego `transmission`).
4. **Mocne wolumetryczne reflektory w tunelach Metra**:
   - Wzmocniono kontrast `SpotLight` oraz wielowarstwowych stożków wolumetrycznych (`headlightConeEffect.ts`) w ciemnych tunelach M1, M2 i M3 przy zachowaniu realistycznej ekspozycji dziennej na STP Kabaty i w Tramwajach.
