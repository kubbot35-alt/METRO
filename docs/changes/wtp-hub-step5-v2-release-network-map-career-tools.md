# WTP Hub – Krok 5 (Finał v2.0 Release): Mapa Sieci WTP, Kariera Wielomodalna, Ujednolicenie Narzędzi AAA i Build Produkcyjny

## Zakres zmian
1. **Interaktywna Mapa Sieci WTP Warszawa i Centrala Ruchu (`src/hub/WtpNetworkMapPanel.tsx`, `src/hub/wtpNetworkCatalog.ts`):**
   - Wektorowy schemat sieci komunikacyjnej Warszawy (SVG) obejmujący rzekę Wisłę, węzły przesiadkowe, 7 grywalnych tras (**M1, M2, M3, 9, 17, 175, 179**) oraz 4 zajezdnie (**STP Kabaty, STP Karolin, R-3 Mokotów, R-1 Woronicza**).
   - Szybki Start z Mapy (`▶ URUCHOM KURS`) ładujący bezpośrednio wybraną linię, pojazd lub zajezdnię w trybie *Cold & Dark*.
   - Żywy Pasek Statusu Warszawy w `HubTopProfileBar.tsx` (zegar `Europe/Warsaw`, pogoda, łączny przebieg km i biuletyn `WtpLiveService`).

2. **Kariera Wielomodalna i Codzienna Służba Mieszana (`src/core/career/multimodalCareer.ts`, `src/hub/WtpCareerAndContractsPanel.tsx`):**
   - Wspólna Karta Pracownika WTP z podglądem uprawnień w 3 modułach oraz nadrzędną rangą **„Dyspozytor / Mistrz WTP Warszawa”**.
   - Galeria 4 Odznak Wielomodalnych (*Władca Szyn i Asfaltu*, *Klasyka PRL i Nowoczesność*, *Służba bez Skazy*, *Król Zajezdni*) zapisywana w `SaveManager` v2.0.
   - Deterministyczny generator 3 codziennych kontraktów (`Europe/Warsaw` — po jednym na Metro, Tramwaje i Autobusy) z bonusem `+500 WTP XP` za komplet 3/3.

3. **Ujednolicenie Narzędzi AAA w Tramwajach i Autobusach (`src/core/livery/surfaceFleetLivery.ts`, `src/core/components/`):**
   - Studio Malowań i Numerów Taborowych (`SurfaceLiveryStudioWidget.tsx`) w konfiguratorach Tramwajów i Autobusów.
   - Rozszerzenie telemetrii Drugiego Ekranu (`?mode=companion`, `BroadcastChannel('metro_warszawa_telemetry')`) o widoki dla Tramwajów i Autobusów (`SurfaceCompanionPanels.tsx`).
   - Zunifikowany Tryb Foto DSLR (`F10`, `SurfacePhotoModeOverlay.tsx`) z regulacją FOV i zapisem `.png` oraz kontekstowa ściągawka sterowania (`H`, `SurfaceControlsHelpModal.tsx`).

4. **Konfiguracja Builda Produkcyjnego v2.0 (`vite.config.ts`, `index.html`):**
   - `base: './'` pod itch.io HTML5 iframe, wyciszenie `console.log` w produkcji oraz `manualChunks` (`three`, `react`, `module-metro`, `module-trams`, `module-buses`).
   - Tytuł strony zaktualizowany na `WTP Warszawa Simulator v2.0 – Metro, Tramwaje, Autobusy`.
