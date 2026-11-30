# Redesign UI/UX AAA: Menu Główne, Ustawienia, Pauza i HUD

## Cel zmian
Przebudowa interfejsu użytkownika symulatora Metra Warszawskiego do standardu nowoczesnego symulatora AAA:
- **Typografia i Glassmorphism**: Google Fonts `Inter`, `Chakra Petch` oraz `JetBrains Mono` (`tabular-nums`), klasy `.metro-glass-panel` oraz `.metro-glass-hud` z dyskretnymi akcentami Metra Warszawskiego (`#f5c71a` żółty, `#d61f2c` czerwony).
- **Żywe tło 3D w Menu Głównym**: Renderowanie hali postojowej STP Kabaty na żywo w trybie `title` z płynnym ruchem orbitalnym kamery wokół wybranego składu (Škoda Varsovia, Siemens Inspiro, Seria 81) i natychmiastową aktualizacją malowania.
- **5 czystych zakładek Menu Głównego** (`TitleOverlay` + `TitleNavSidebar`):
  1. `Graj` (`TitlePlayTab`) — Konfigurator Kursu, tryb **Zmiana Dnia** (`dailyShiftSystem` z bonusem +100% XP i serią dni), wybór linii M1/M2/M1_M2/własnych, pogody/pory dnia oraz CTA.
  2. `Tryby specjalne` (`TitleSpecialModesTab`) — Katalog kart operacji specjalnych i wyzwań.
  3. `Zajezdnia` (`TitleDepotTab`) — Dedykowana karta taboru po lewej stronie ekranu z pełną specyfikacją techniczną i podglądem 3D w czasie rzeczywistym.
  4. `Kariera` (`TitleCareerTab` + `TitleCareerSubPanels`) — 4 podzakładki: Podsumowanie, Osiągnięcia, Rekordy TOP 5 + ostatni zapis tachografu (`LastTachographService`), Eksport/Import zapisu `.json`.
  5. `Ustawienia` (`TitleSettingsTab` + `SettingsFourTabsPanel`) — Współdzielony z ekranem pauzy 4-zakładkowy panel: Grafika i 4K (`bloomEnabled`, `aoEnabled`), Audio i Lektor, Symulacja (`coldDarkHintsEnabled`, `hudMode`), Sterowanie i Język.
- **3 tryby widoczności HUD podczas jazdy (`F1` / przycisk Oka)**:
  - `full`: Rozdzielony na dwa narożniki u dołu ekranu (`DesktopSplitDashboard`), pozostawiający środek szyby czołowej i toru w pełni otwarty, oraz `TopHudBar`.
  - `minimal` (`MinimalHudOverlay`): Tylko kompaktowy licznik prędkości z SOP-2 i karta następnej stacji/W4.
  - `clean`: Całkowicie czysty widok szyby (z krótkim powiadomieniem przy zmianie trybu `F1`).
- **Menu Pauzy (`StatusModal`)**: Tło `backdrop-blur-md`, 4 kafelki telemetrii kursu, bezpośredni dostęp do Ustawień, Ściągawki sterowania (`?`) i Trybu Fotograficznego (`F`).

## Weryfikacja architektury
- Logika czysta w `src/domain/` (`hudVisibilityMode.ts`, `dailyShiftSystem.ts`, `trainSpecsCatalog.ts`, `lastTachographStorage.ts`, `specialModesCatalog.ts`, `graphicsCalibration.ts`) całkowicie odseparowana od React i Three.js.
- Zachowanie zasad SRP/DIP oraz limitów <= 200 linii na plik, <= 25 linii na funkcję i zero użyć `any`.
