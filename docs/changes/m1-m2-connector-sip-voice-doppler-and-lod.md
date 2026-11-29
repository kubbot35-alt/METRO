# Łącznica Techniczna M1 ↔ M2 (Świętokrzyska), Lektor SIP + Akustyka Dopplera oraz System LOD 90 m i Licznik FPS / Draw Calls

## Zakres zmian
1. **Łącznica techniczna M1 ↔ M2 (`src/domain/connectorRouteSpec.ts`, `src/domain/routeData.ts`, `src/scene/tunnel/connectorTunnelBuilder.ts`)**:
   - Dodano wbudowaną trasę specjalną **„Przejazd Techniczny M1 → M2 (Łącznica Świętokrzyska)”** (`id: 'M1_M2'`, `badgeCode: 'M1→M2'`) z szybkim wyborem stacji startowej **Centrum (przed łącznicą)** lub **STP Kabaty**.
   - Za stacją Świętokrzyska tor przechodzi w ciasny łuk (`0.0064 rad/m`), stromy podjazd (`+3.6%`), jednotorowy surowy tunel betonowy z tarczami manewrowymi **`Ms1 / Ms2`** (światło niebieskie/białe) oraz limitem prędkości **SOP-2 20 km/h**.
   - Przed wjazdem na łącznicę dyspozytor wzywa przez radio (`[R]`) ze zgodą na wjazd, a po bezpiecznym włączeniu się na linię M2 przyznawany jest bonus `+250 pkt`, `+180 XP` oraz osiągnięcie **„Łącznik M1/M2”** (`m1_m2_connector`).

2. **Lektor SIP (`Web Speech API`), Akustyka Tunelu i Efekt Dopplera (`src/audio/speechAnnouncer.ts`, `src/audio/squealAndEchoLayers.ts`, `src/domain/cabSuspensionMath.ts`)**:
   - Rozbudowano `MetroAnnouncementTracker` oraz `WebSpeechAnnouncer` o głosowe zapowiedzi po gongu w języku PL i EN:
     * *„Następna stacja: [Nazwa]”* oraz dla Świętokrzyskiej *„Stacja przesiadkowa do drugiej linii metra”* / *„Transfer station to the second metro line”*.
     * Przy zamykaniu drzwi (`[Q]/[E]`): *„Uwaga, drzwi się zamykają”* / *„Attention please, doors are closing.”*
   - Dodano w Ustawieniach osobny przełącznik **„Głosowe zapowiedzi (Lektor Wł./Wył.)”** (`voiceAnnouncerEnabled`).
   - Zróżnicowano pogłos między otwartą przestrzenią STP Kabaty (`outdoorBlend === 1`, czysty dźwięk bez echa), standardowym tunelem a ciasną łącznicą techniczną (`1.38x` głębszy rezonans i głośniejszy pisk obrzeży kół już powyżej 9 km/h).
   - Mijanka z pociągiem AI na sąsiednim torze generuje świst powietrza ze spadkiem częstotliwości Dopplera (`345 Hz → 118 Hz`) oraz aerodynamiczny podmuch kołyszący kabiną (`computePassingTrainPressureImpulse`).

3. **Optymalizacja LOD (90 m) i Licznik Wydajności (`FPS / ms / Draw Calls`)**:
   - Składy AI (`SiemensInspiro`, `Seria81Trainset`, `SkodaVarsovia`) oddalone o ponad **90 m** od kamery wyłączają renderowanie detali wnętrza (siedzeń, poręczy) oraz dynamicznego światła punktowego (`setDetailLevel(false)`).
   - Zaktualizowano licznik wydajności (`FpsCounterBadge.tsx`) oraz opcję w Ustawieniach do **„Licznik wydajności (FPS / Draw Calls)”**, prezentując `FPS`, czas klatki `ms` oraz liczbę wywołań `Draws` z WebGL.
