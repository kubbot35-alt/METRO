# Live Crew Handover, TCMS 2.0, Holowanie 2.0, M1 Hermetic Gates, Live Warsaw Clock & Museum Night

## Summary of Changes

1. **Live Crew Handover on Platform & Electronic Train Logbook (`EKP`)**
   - Added `src/domain/crewHandoverSystem.ts` (`StartupModeId = 'quick' | 'cold_dark' | 'platform_handover'`), auto-selecting a junction handover station (`Centrum`, `Świętokrzyska`, `Politechnika`, `Rondo Daszyńskiego`, `Stadion Narodowy`).
   - Built sculpted 3D outgoing driver NPC (`src/scene/passengers/handoverDriverNpcBuilder.ts`, zero `BoxGeometry`), platform W4 camera (`SceneCameraController.applyHandoverPlatformCamera`), smooth AI consist arrival offset sync (`sceneRigSync.ts`), and the platform briefing + Electronic Train Logbook overlay (`src/components/hud/CrewHandoverAndLogbookOverlay.tsx`).

2. **TCMS 2.0 (Individual 6-Car Component Isolation) & Holowanie 2.0 (Precision 3D Scharfenberg Coupling)**
   - Extended `src/domain/tcmsSystem.ts` and `src/components/TcmsOverlayPanel.tsx` so each car (`W1–W6`) can independently isolate **Traction/Inverter** (5/6 power scaling + persistent traction short resolution), **Service Doors** (locks doors + displays 3D red `DRZWI NIECZYNNE / OUT OF ORDER` glass stickers via `src/scene/shared/doorOutOfOrderOverlay.ts`), or **Pneumatic Bogie Brake** (releases overheated discs with a 45 km/h speed limit).
   - Upgraded `src/domain/rescueTowingSystem.ts`, `src/components/hud/RescueTowingHudBanner.tsx`, and `src/scene/renderer/sceneCameraController.ts` with the **Vistula M2 rescue variant** (`rescue_vistula_m2`), **Coupler Camera (`8`)**, `1–3 km/h` target coupling speed (`>5 km/h` coupler damage), pneumatic hose hiss audio, and 12-car articulated towing (2× mass).

3. **Authentic M1 Hermetic Blast/Flood Gates, Live Warsaw Clock & „Noc Muzeów w Metrze”**
   - Built sculpted M1 Hermetic Gates (`src/domain/hermeticGatesSystem.ts`, `src/scene/tunnel/hermeticGatesBuilder.ts`, `src/components/hud/HermeticGateHudBanner.tsx`) with rounded concrete arches, ribbed steel leaves, rubber gaskets, hydraulic actuators, and Night Service / Scenario Studio (`hermetic_gate_test`) testing.
   - Added **Live Warsaw Clock** (`src/domain/liveWarsawClock.ts` + toggle in `TitlePlayConditionsRow.tsx`) reading the real device clock to drive lighting, headway, and passenger density.
   - Added **„Noc Muzeów w Metrze Warszawskim”** (`museum_night`, tri-line `MUSEUM_NIGHT` route from STP Kabaty across M1, M2 under the Vistula, and M3 with PSD in vintage Seria 81, historical SIP announcements, and additive railfan camera flash sprites in `src/scene/effects/museumFlashSprites.ts`).
