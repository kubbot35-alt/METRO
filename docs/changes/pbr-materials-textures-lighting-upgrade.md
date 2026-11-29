# Gruntowny Upgrade Graficzny PBR, Tekstur Proceduralnych i Oświetlenia (Three.js)

## Zakres zmian

1. **Odbicia środowiskowe (IBL) i Tone Mapping (`webGlLifecycle.ts`, `sceneAtmosphereController.ts`)**:
   - Włączono `THREE.ACESFilmicToneMapping` z ekspozycją `renderer.toneMappingExposure = 1.08` oraz przestrzenią barw `THREE.SRGBColorSpace`.
   - Wygenerowano mapę środowiskową (`THREE.PMREMGenerator` z `RoomEnvironment`) przypisaną do `scene.environment` z dynamicznym dopasowaniem `scene.environmentIntensity` (`0.58–0.92`), dzięki czemu szyby pociągów, polerowane słupy stacyjne, lakier wagonów i główki szyn odbijają otoczenie.

2. **Proceduralne zestawy tekstur PBR (`IPbrTextureSet`: `map`, `bumpMap`, `roughnessMap`) generowane jednorazowo przy starcie**:
   - **Tubingi tunelu (`pbrEnvironmentTextures.ts`, `tunnelShellAndRibsBuilder.ts`)**: Surowy, ciemny beton z wyraźnymi łączeniami pierścieni i kieszeniami śrub, rdzawymi zaciekami wodnymi oraz mapą chropowatości (`roughnessMap`), w której wilgotne plamy o niskim `roughness` odbijają snop reflektorów pociągu.
   - **Torowisko, podkłady i dwumateriałowe szyny (`pbrEnvironmentTextures.ts`, `tunnelTrackBedBuilder.ts`)**:
     - Tłuczeń z mapą wypukłości (`bumpMap`) i ciemną, połyskującą smugą smaru pośrodku toru (`roughnessMap`).
     - Zniszczone betonowe podkłady z rdzawymi mocowaniami szyn.
     - Podział geometrii szyn jezdnych na 2 grupy materiałowe: wypolerowana, lśniąca górna główka szyny (`metalness: 0.9, roughness: 0.18`) oraz rdzawe boki/szyjka szyny (`color: 0x5c3621, roughness: 0.82, metalness: 0.35`).
   - **Perony i ściany stacji (`pbrStationTextures.ts`, `stationMaterials.ts`, `stationBuilder.ts`)**:
     - Posadzka z płyt granitowych z fugami i odbiciami świetlówek (`roughness: 0.44` + `roughnessMap` + `bumpMap`).
     - Żółty pas bezpieczeństwa z wypukłą fakturą guzków dla niewidomych (`createTactileSafetyStripPbrSet`).
     - Zróżnicowane materiały ścian stacyjnych (`resolveStationWallFinish`): matowe panele kompozytowe (`composite`), szczotkowana stal (`brushed_steel`) oraz szkliwione kafelki ceramiczne z fugą (`ceramic_tile`).

3. **Realistyczne cienie (`PCFSoftShadowMap`) i mokre nawierzchnie w deszczu (`sceneWorldBuilder.ts`, `depotSkyController.ts`, `depotMaterials.ts`, `depotYardBuilder.ts`, `depotStructuresBuilder.ts`)**:
   - Włączono miękkie cienie (`THREE.PCFSoftShadowMap`) dla kierunkowego światła słonecznego na odcinku naziemnym STP Kabaty oraz realistyczny fizyczny zanik (`decay: 1.85–1.95`) dla lamp stacyjnych.
   - W czasie deszczu (`weatherMode === 'rain'`) na powierzchni STP Kabaty dynamicznie obniżany jest parametr `roughness` tłucznia, betonu, podkładów i dachów (`0.18–0.25`), co daje efekt mokrej, odbijającej światło nawierzchni.
