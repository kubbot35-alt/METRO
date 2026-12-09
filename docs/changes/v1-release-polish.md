# Release v1.0 Polish & Deployment Ready

## Cel zmian
Dopracowanie projektu **Metro Warszawa 3D Simulator v1.0** do publikacji produkcyjnej jako statyczna paczka HTML5 (itch.io iframe ZIP) oraz wdrożenie WWW (Render.com) bez dodawania ciężkich nowych mechanik.

## Zakres wdrożonych zmian

### 1. Konfiguracja Builda Produkcyjnego (`vite.config.ts`, `index.html`, `src/main.tsx`)
- Ustawiono `base: './'` w `vite.config.ts`, aby wszystkie zasoby ładowały się z relatywnych ścieżek wewnątrz iframe itch.io.
- Skonfigurowano `build.rollupOptions.output.manualChunks` z wydzielonymi chunkami dla `three` oraz `react` (szybsze pierwsze ładowanie, brak ostrzeżeń o zbyt dużym pojedynczym bundlu).
- Zaktualizowano `index.html`: tytuł `Metro Warszawa 3D Simulator v1.0`, zablokowane przypadkowe powiększanie dotykiem w `viewport`, ciemne tło `#0a0d14` zapobiegające białemu mignięciu przed preloaderem oraz wektorowy favicon SVG (symbol metra `M`). Usunięto przestarzałe metatagi szablonu.
- W `src/main.tsx` wyciszono `console.log`, `console.debug` i `console.info` w buildzie produkcyjnym (`import.meta.env.PROD`), zachowując wyłącznie krytyczne `console.error`.

### 2. UX v1.0, Szybki Start, Poradnik `[H]`, Audyt PL/EN i Responsywność
- Dodano dyskretną metkę `v1.0 FINAL` w panelu nawigacji Menu Głównego (`TitleNavSidebar.tsx`).
- Rozbudowano okno **„Skróty Klawiszowe i Poradnik Szybkiego Startu”** (`ControlsHelpModal.tsx`, `QuickStartProceduresList.tsx`):
  - dostępne pod klawiszem `H` (w menu i podczas jazdy), z Menu Głównego oraz Menu Pauzy;
  - prezentuje aktualne przypisania klawiszy z uwzględnieniem Key Rebindingu oraz skrót procedur (Cold & Dark `[1–4]`, SOP-2 / CA/SHP, W4/PSD, strefy martwe 750V, szafa MCB `[7]`).
- Dodano pasek Szybkiego Startu w Konfiguratorze Kursu (`TitlePlayTab.tsx`): **„SZYBKA JAZDA (M1 – Škoda Varsovia)”** (1 klik) oraz **„AKADEMIA MASZYNISTY”**.
- Przeprowadzono audyt tłumaczeń PL/EN (m.in. `TitlePlayTab`, `TitlePlayConditionsRow`, `TitleDepotTab`, `FleetMaintenanceCard`, `TrafficDispatcherOverlay`, `FpsCounterBadge`) oraz dopasowano przewijanie i wysokość modali pod rozdzielczości `960x600`, `1280x720`, `1366x768` i `1920x1080` (`TitleOverlay`, `TitleNavSidebar`, `StatusModal`).

### 3. Pancerny System Zapisu v1.0 (`saveVersion: "1.0.0"`)
- Utworzono czysty moduł domenowy `src/domain/saveSchemaMigration.ts` (`CURRENT_SAVE_VERSION = '1.0.0'`, `mergeWithDefaults`, `stampVersionedSave`, `migrateVersionedSave`).
- Podpięto wersjonowanie `saveVersion: "1.0.0"` i bezpieczne scalanie brakujących pól ze starszych zapisów w `JsonStorageRepository`, `SettingsStorageService`, `DriverProfileService` oraz `careerBackupService`.
- Dodano sekcję **Zapis Gry, Kopia (.json) i Pamięć Cache** (`SettingsDataBackupSection.tsx`) w Ustawieniach (Eksport `.json`, Import `.json` oraz dwustopniowo potwierdzany przycisk **„Resetuj Profil / Wyczyść Cache”**).
- Zweryfikowano czysty start w trybie incognito dla **Drugiego Ekranu (`?mode=companion`)**, **WTP Live Offline Fallback** oraz **kalibracji jakości / ekspozycji (`0.72`)**.
