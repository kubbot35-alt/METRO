# Rescue Towing Challenge, Traffic Dispatcher Mode & Career Save Backup

## Summary of Changes

1. **Special Mission: Rescue Towing (`Misja Specjalna: Holowanie / Pomoc Techniczna`)**
   - Added pure domain `RescueTowingSystem` (`src/domain/rescueTowingSystem.ts`) and challenge `'rescue_towing'` in `src/domain/challengeCatalog.ts`.
   - Enforces progressive SOP-2 speed limits (`10 km/h` within `100 m`, `5 km/h` within `15 m` of the disabled consist), mechanical Scharfenberg coupler damage above `6 km/h`, smooth coupling via key `G` / HUD button, `2.0x` train mass inertia after coupling, and `30 km/h` towing limit to the target platform.
   - Unlocks the **`technical_rescue`** (**„Pogotowie Techniczne”** / **„Technical Rescue”**) achievement and awards a `2.0x` XP multiplier on flawless completion.

2. **Traffic Dispatcher Mode (`Tryb „Dyspozytor Ruchu” — Centralna Dyspozytornia`)**
   - Added pure domain `TrafficDispatcherSystem` (`src/domain/trafficDispatcherSystem.ts`, `src/domain/trafficDispatcherTypes.ts`, `src/domain/trafficDispatcherHelpers.ts`) and mode `'dispatcher'`.
   - Built interactive Central Traffic Control console (`src/components/TrafficDispatcherOverlay.tsx`, `src/components/hud/DispatcherTrackSchematic.tsx`) with live M1/M2 dual-track schematic, terminal train dispatching, clickable Green/Red block semaphores, station train hold/release, SBL incident resolution, **Płynność Ruchu (%)**, **Przewiezieni Pasażerowie**, and a 5-minute shift evaluation awarding career XP.

3. **Career Save Export & Import (`Eksport i Import Zapisu Kariery`)**
   - Added `src/domain/careerBackupService.ts` (`exportCareerBackupJson`, `importCareerBackupJson`) packaging and restoring all `localStorage` career keys (rank, XP, liveries, achievements, TOP 5 records, Ghost Delta records, Daily Shift streak, custom routes, and settings).
   - Added **„Eksportuj zapis (.json)”** and **„Importuj zapis”** controls to `src/components/DriverProfileModal.tsx`.
