# Upgrade AAA: Fizyczne Niebo 3D (STP Kabaty), Procedura Cold & Dark i Silnik Dźwiękowy 3.0

## Zakres zmian

### 1. Fizyczne Niebo 3D (`THREE.Sky`) i Fotorealistyczna Pogoda na STP Kabaty
- Dodano czysty moduł domenowy `src/domain/skyAtmosphereCatalog.ts` (`ISkyAtmospherePreset`, `ISunDirectionVec`) z presetami Rayleigh/Mie i kierunkami słońca dla 5 pór dnia: **Poranny Szczyt / Złota Godzina** (`rush`), **Południe** (`midday`), **Zachód Słońca** (`sunset`), **Wieczór** (`evening`) i **Nocny Serwis** (`night_service`) w 3 wariantach pogody (`clear`, `rain`, `snow`).
- Zaktualizowano `src/scene/depot/depotSkyController.ts` do fizycznego shadera `Sky` (`three/examples/jsm/objects/Sky.js`) z polem gwiazd i dynamicznym dopasowaniem materiałów mokrej nawierzchni.
- Dodano `src/scene/depot/depotPuddlesAndMist.ts` (nieregularne kałuże o `roughness: 0.04` i `clearcoat: 1.0`, wolumetryczne stożki nocnych lamp halogenowych, poranna mgiełka przy portalu tunelu) oraz sprzężono pozycję kierunkowego `DirectionalLight` z kamerą w `src/scene/renderer/sceneAtmosphereController.ts`.
- Ulepszono `src/scene/weather/rainParticlePass.ts` i `src/scene/weather/snowParticlePass.ts` o silną reakcję smugi/nachylenia na prędkość składu.

### 2. Procedura Rozruchu „Cold & Dark” (+30% XP) z opcją Szybkiego Startu
- Zaimplementowano domenowy kontroler `ColdDarkStartupSystem` (`IColdDarkController`, `IColdDarkState` w `src/domain/coldDarkSystem.ts`) wraz z helperem `src/domain/simulation/coldDarkStepHelper.ts`.
- Obsługa 4 interaktywnych kroków (`[1]` Bateria 24V/110V + 2-sekundowy rozruch TCMS/SOP-2, `[2]` Odbieraki 3. szyny 750V DC, `[3]` Próba hamulca i zwolnienie postojowego 0→5.0 bar, `[4]` Nawrotnik PRZÓD + SIP) oraz reflektorów `[L]` — dostępna z klawiatury, dyskretnej checklisty HUD (`ColdDarkChecklistHud.tsx`) i klikalnego panelu przełączników 3D (`src/scene/shared/cabColdDarkPanel.ts`) zamontowanego we wszystkich 3 kabinach (Varsovia, Inspiro, Seria 81).
- Zintegrowano wygaszone pulpity, animację bootowania na ekranach 3D (`cabBootScreenPainter.ts`), analogowy manometr Serii 81 (0→5.0 bar), blokadę zadajnika jazdy oraz mnożnik `+30% XP` w `driverRankCatalog.ts`.

### 3. Silnik Dźwiękowy 3.0 (Web Audio API)
- Wydzielono matematykę syntezy do czystego modułu `src/domain/audioSynthesisMath.ts` (wielotonowe skoki IGBT dla Varsovii i Inspiro 0–25 km/h + śpiew rekuperacji, głęboki pomruk DC Serii 81, bramkowany napięciem 750V szum wentylacji HVAC, 4-taktowy rytm podwójnych wózków na stykach szyn).
- Dodano warstwę `src/audio/hvacAndAcousticsLayer.ts` (szum różowy HVAC kabiny oraz odgłosy procedury Cold & Dark: klik baterii, uderzenie wyłącznika 750V, syk próby hamulca, gong gotowości) i zaktualizowano `inverterLayer.ts`, `rollingNoiseLayers.ts`, `oneShotMechanicalSounds.ts` oraz `metroAudioEngine.ts`.

## Weryfikacja
- Testy jednostkowe `node:test`: `src/domain/skyColdDarkAudio.test.ts` oraz pełny zestaw `src/domain/*.test.ts`.
- Kompilacja TypeScript/Vite (`compile_applet`) i lint (`lint_applet`).
- Weryfikacja w przeglądarce Playwright (menu startowe PL/EN, niebo 3D i kałuże na STP Kabaty, pełna procedura Cold & Dark odblokowująca jazdę).
