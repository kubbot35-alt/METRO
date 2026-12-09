# Etap 6: Wydzielenie warstwy UI (`src/ui/`) i domknięcie architektury trójwarstwowej

## Cel etapu
Domknięcie docelowej struktury warstwowej `src/engine` → `src/game` → `src/ui` poprzez przeniesienie logiki prezentacji, lokalizacji (i18n), mapowania wejścia, kontrolerów kamer UI oraz powłoki React/hooków do izolowanego modułu `src/ui/` z zachowaniem pełnej kompatybilności wstecznej poprzez fasady `re-export` i rozbiciem dużych plików zgodnie z SRP (≤ 200 linii na plik).

## Struktura `src/ui/`

### 1. `src/ui/i18n/` (Lokalizacja PL/EN)
- `LanguageContext.tsx` — React `LanguageProvider` oraz `useI18n()` korzystające z typu `LanguageId` z `src/engine/types`.
- `i18nTrainAndChallengeData.ts` — rozdzielone ze zbyt dużego `i18nCatalogData.ts` (247 → 146 linii) słowniki pociągów (`TRAIN_EN`) i wyzwań (`CHALLENGE_EN`).
- `i18nCatalogData.ts` — słowniki rang, jakości grafiki, filtrów foto, ocen, kamer, akademii i pór dnia (≤ 120 linii).
- `i18nAchievementData.ts`, `i18nFeedbackData.ts`, `i18nDynamic.ts`, `i18nCatalog.ts`, `index.ts`.

### 2. `src/ui/presentation/` (Modele prezentacji UI i showroomu)
- `hudVisibilityMode.ts` — tryby widoczności HUD (`full` / `minimal` / `clean`).
- `preloaderCatalog.ts` — etapy i porady ekranu ładowania.
- `dispatchMapModel.ts` — model widoku mapy dyspozytorskiej linii.
- `passengerViewModel.ts` — kotwice kamery i fotele trybu pasażerskiego.
- `photoFilterCatalog.ts` + `photoMode.ts` — rozdzielenie katalogu filtrów/ogniskowej (112 linii) od `PhotoCameraController` (146 linii).
- `museumHotspotsData.ts` + `museumXrayCatalog.ts` — rozdzielenie danych hotspotów X-ray (178 linii) od osi czasu i logiki orbity muzeum (135 linii).

### 3. `src/ui/input/` i `src/ui/camera/`
- `src/ui/input/`: `mobileTouch.ts`, `gamepadMapping.ts`, `keyBindings.ts`, `index.ts`.
- `src/ui/camera/`: `freeCamDroneController.ts`, `railfanCameraDirector.ts`, `index.ts`.

### 4. `src/ui/hooks/` i `src/ui/app/` (Powłoka aplikacji)
- `src/ui/hooks/metroGameWiring.ts` + `src/ui/hooks/useMetroGame.ts` — rozbicie 215-liniowego kontrolera gry na moduł wiązania callbacków/telemetrii oraz czysty hook (≤ 115 linii).
- `src/ui/app/HudStatusBanners.tsx` + `src/ui/app/DriveHudModes.tsx` + `src/ui/app/PlayingHudLayer.tsx` — dekompozycja 334-liniowej warstwy HUD na małe, spójne komponenty SRP (≤ 145 linii każdy).
- `src/ui/app/ModalsAndToastsLayer.tsx`, `src/ui/app/rootTelemetryAttrs.ts`, `src/App.tsx` podpięte przez `src/ui/index.ts`.

## Kompatybilność i weryfikacja
- Wszystkie dotychczasowe ścieżki w `src/domain/`, `src/i18n/`, `src/hooks/useMetroGame.ts` i `src/components/app/` zamieniono na cienkie fasady `export * from ...`.
- Zweryfikowano limit ≤ 200 linii na plik dla wszystkich nowych plików w `src/ui/`, testy jednostkowe (`npx tsx --test`), `vite build` oraz `tsc --noEmit`.
