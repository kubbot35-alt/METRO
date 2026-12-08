# Upgrade: Profil Wysokościowy 3D (Tunel pod Wisłą), Studio Scenariuszy, Gamepad Haptics + Remapping oraz AAA Preloader & AssetRegistry

## Zakres zmian

1. **Prawdziwy Profil Wysokościowy 3D, Grawitacja i Tunel pod Dnem Wisły (M2)**
   - Dodano 3-etapowy spadek tunelu M2 między *Stadionem Narodowym* a *Centrum Nauki Kopernik* (`-38‰` zjazd, niecka pompowni podwodnej, `+38‰` podjazd) w `src/domain/trackAlignmentZones.ts` oraz `sampleElevationAhead()` w `src/domain/trackAlignment.ts`.
   - Rozszerzono fizykę jazdy (`src/domain/trainPhysics.ts`) o sprzężoną z masą pociągu i pasażerów siłę grawitacji `F = -m_eff * g * sin(α)` oraz dodano model termiczny tarcz hamulcowych i rekuperacji `BrakeThermalSystem` (`src/domain/brakeThermalSystem.ts`).
   - Zbudowano rzeźbione bez `BoxGeometry` wskaźniki pochylenia (`↓ 38‰`, `↑ 38‰`) na giętych słupkach `TubeGeometry` oraz przemysłową pompownię podwodną Wisły (rurociągi odwadniające `TubeGeometry`, zawory `TorusGeometry`, zielone lampy techniczne bez kosztownych świateł dynamicznych) w `src/scene/tunnel/vistulaAndGradeSignsBuilder.ts`.
   - Dodano kompaktowy widget 500 m profilu wysokościowego, spadku `‰` i temperatury tarcz na HUD (`src/components/hud/ElevationProfileWidget.tsx`).

2. **Studio Scenariuszy i Awarii (`Tryby Specjalne`)**
   - Utworzono czystą warstwę domenową (`src/domain/scenarioStudioTypes.ts`, `src/domain/scenarioStudioStorage.ts`, `src/domain/scenarioStudioRuntime.ts`) oraz integrację z silnikiem symulacji (`src/domain/simulation/customScenarioStepHelper.ts`).
   - Dodano pełny edytor misji (`src/components/title/ScenarioStudioModal.tsx` i `ScenarioEventPinList.tsx`) z wyborem trasy, stacji start/koniec, taboru (4 składy), pogody, pory dnia, rozruchu `Cold & Dark`, przypinaniem zdarzeń na osi trasy (`TSR 30 km/h`, `Sz`, hamulec pasażerski, zamknięta stacja, awaria TCMS, zjazd na tor odstawczy), zapisem w `localStorage` oraz eksportem/importem JSON i kodów Base64 (`WM2S:...`).

3. **Natywny Gamepad (Xbox/PlayStation + Haptics) oraz Pełny Remapping Klawiszy**
   - Dodano czystą usługę `KeyBindingsService` (`src/domain/keyBindings.ts`) z wykrywaniem i zamianą konfliktów oraz dynamicznym wpięciem w `KeyboardInputController` i `queuedActionsState.ts`.
   - Rozszerzono `gamepadMapping.ts`, `gamepadController.ts` i `frameSideEffects.ts` o rozglądanie prawym drążkiem (`addExternalFreeLookDelta`), obsługę piasecznicy oraz haptykę zależną od zdarzeń (podwójny impuls na rozjazdach, fala ciśnienia przy mijance, poślizg, SOP-2) z suwakiem intensywności `0–100%` w `Ustawieniach → Sterowanie i Język`.

4. **AAA Preloader i Pula Zasobów VRAM (`AssetRegistry`)**
   - Wprowadzono centralny `SharedAssetRegistry` (`src/scene/shared/assetRegistry.ts`) współdzielący tekstury PBR 1024px tunelu/podsypki/podkładów między przełączeniami linii bez duplikacji i wycieków VRAM.
   - Dodano asynchroniczny ekran ładowania (`src/domain/preloaderCatalog.ts`, `src/components/AaaPreloaderOverlay.tsx`) współpracujący z mikropauzami `requestAnimationFrame` w `useEngineMountEffect.ts`.
