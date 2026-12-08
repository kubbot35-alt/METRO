# WTP Live Sync (Warsaw Open Data + Smart Offline Fallback)

## Summary
Added an optional **WTP Live Sync** module integrating Warsaw Public Transport (`api.um.warszawa.pl`) headways, disruption bulletins, and surface tram/bus/SKM transfer schedules with an automatic, bulletproof **Smart Offline Fallback** (`Europe/Warsaw` calendar, weekday/Saturday/Sunday+holiday schedules, and Fri/Sat night metro courses).

## Key Additions
- **Domain (`src/domain/wtp/`)**:
  - `wtpTypes.ts`, `wtpStationCatalog.ts` (official Warsaw stop IDs + 8 major transfer hubs), `wtpScheduleModel.ts` (Warsaw schedule model + Headway-to-AI Synchronizer), `wtpParsers.ts` (safe JSON/RSS parsers, URL validation, gameplay effect resolver strictly disabled in Exams/Academy/Story), `wtpLiveService.ts` (4.5s `AbortController` timeout, 60s/120s cache, 5-min backoff, silent fallback, clean `dispose()`).
- **Optional Proxy (`server/wtpProxyHandler.ts` + dev Vite middleware)**:
  - Strictly allowlisted `/api/wtp` proxy for Node/Render & dev mode without affecting static builds.
- **Simulation & Hooks**:
  - `wtpStepHelper.ts` & `useWtpLiveController.ts`: calibrates AI traffic spacing and leading trains from live/model headways, triggers subtle cab radio squelch + dispatcher alert on relevant disruptions, and aborts in-flight fetches on route change or return to title.
- **3D Visuals (Zero raw `BoxGeometry`, 60 FPS)**:
  - Platform SIP 3D scrolling bottom info/alert ticker (throttled to nearest active station), 6-car interior LCD WTP status bar, 3D cab pillar tablet `WTP` page (`FULL → MINI → WTP`), and sculpted mezzanine 3D **WTP Transfer Boards** at all 8 major hubs.
- **PL/EN UI**:
  - `WtpLiveSettingsSection` in `Ustawienia → Symulacja`, quick toggle in Course Configurator, `WTP` transfers tab on HUD `ScheduleIndicator`, `Biuletyn WTP Live` in OCC 2.0, and WTP bulletin card in Cab Radio (`R`).
