# WTP Hub – Krok 1: Fundament Modułowy (Rozdzielenie Silnika)

## Zakres zmian
- Utworzono 4 odizolowane warstwy architektoniczne bez cyklicznych importów:
  1. `src/core/` — wspólny rdzeń WTP:
     - `contracts/transportModule.ts` (`ITransportModule`, `TransportModuleId`, metadane i kontrakty XP).
     - `storage/hubSaveTypes.ts` i `storage/saveManager.ts` (`HubSaveManager` z automatyczną, niedestrukcyjną migracją zapisów Metra v1.0 → `saveVersion: "2.0.0-hub"`, globalnym poziomem/XP kierowcy i obsługą eksportu/importu `.json` dla formatów v2 i legacy v1.0).
     - `assets/assetRegistry.ts` (`CoreAssetRegistry` — menedżer śledzenia i czyszczenia VRAM `.dispose()` na poziomie modułu).
     - `audio/audioBus.ts` (`SharedAudioBus` + `cancelBrowserSpeechSynthesis()`).
     - `wtp/wtpLiveFacade.ts` (centralne zarządzanie aktywnymi serwisami WTP Live i przerywaniem zapytań).
     - `components/ErrorBoundary.tsx` oraz `components/PerformanceMonitorOverlay.tsx` (globalny monitor wydajności `F11`).
  2. `src/modules/metro/` — odizolowany moduł Metra Warszawskiego v1.0 ładowany przez `React.lazy()` (`MetroModule.tsx`), z przyciskiem powrotu **„← WRÓĆ DO HUBU WTP”** w menu głównym, wsparciem bezpośredniego startu **„SZYBKA JAZDA M1”** oraz wzmocnionym czyszczeniem VRAM, kontekstu WebGL (`WEBGL_lose_context`), `AudioContext`, `SoundpackAudioPlayer`, `speechSynthesis` i `PointerLock` przy powrocie do Hubu.
  3. `src/modules/trams/` oraz `src/modules/buses/` — lekkie, w pełni otypowane szkielety lazy-loaded (`TramsModule.tsx`, `BusesModule.tsx`) z pełną strukturą katalogów (`scene/`, `physics/`, `vehicles/`, `routes/`, `ui/`) bez jakichkolwiek importów z `src/modules/metro/`.
  4. `src/hub/` — ekran **WTP WARSZAWA SIMULATOR HUB** (`WtpHubScreen.tsx`, `HubTopProfileBar.tsx`, `HubModuleCard.tsx`, `HubProfileBackupModal.tsx`) z górnym paskiem profilu WTP, 3 kartami modułów, wspólnymi ustawieniami i bezpośrednim obejściem dla `?mode=companion`.

## Weryfikacja
- Testy jednostkowe (`src/domain/wtpHubArchitecture.test.ts` + pełny pakiet `src/domain/*.test.ts`).
- Budowanie produkcyjne Vite (`base: './'`, osobne lazy chunki `metro-module`, `trams-module`, `buses-module`, `three`, `react`).
- Weryfikacja E2E w przeglądarce: Hub, przełącznik PL/EN, ustawienia, backup JSON, moduły Tramwaje/Autobusy, wielokrotne wejście/wyjście Hub ↔ Metro, Szybka Jazda M1 oraz bezpośredni tryb `?mode=companion`.
