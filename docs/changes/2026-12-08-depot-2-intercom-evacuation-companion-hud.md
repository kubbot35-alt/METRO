# 2026-12-08 — Interactive Depot 2.0 (3D Train Wash & Underfloor Wheel Lathe), Passenger Intercom & Tunnel Evacuation Protocol, Free-Roam Passenger Transfer M1↔M2 & Second Screen Companion HUD

## Summary of Changes

1. **Interactive Depot 2.0 (STP Kabaty & STP Karolin)**:
   - Added pure domain controller `DepotLatheAndWashSystem` (`src/domain/depotLatheAndWashSystem.ts`) managing segmented lifting doors at hall (`-66 m`) and wash bay (`-56 m`), 3D automatic wash (`2–5 km/h` optimal, `>8 km/h` cycle abort, windshield foam mist cleared by wipers `X`), wheel flat physics (`wheelConditionPct`, rhythmic `"tuk-tuk-tuk"` audio thump), and Underfloor Wheel Lathe (`-94 m` machining pit restoring `100%` wheel rim condition).
   - Replaced all `THREE.BoxGeometry` in `src/scene/depot/depotWashBuilder.ts` and `src/scene/depot/depotServicePitBuilder.ts` with `RoundedBoxGeometry` and `TubeGeometry`, and created `src/scene/depot/depotGatesAndLatheBuilder.ts`.
   - Added Special Mode & Challenge `depot_shunting` (**„Służba Manewrowa w Zajezdni”**).

2. **Passenger Emergency Intercom & 3-Step Tunnel Evacuation Protocol**:
   - Added pure domain controller `PassengerIntercomAndEvacuationSystem` (`src/domain/passengerIntercomAndEvacuationSystem.ts`) with 3 interactive intercom call scenarios and 3 driver dialogue choices, plus the 3-step Tunnel Evacuation Protocol (Emergency Tunnel Lights + PA Ch. 4 -> OCC 750V 3rd-rail cutoff to `0V` -> Sculpted 3D Evacuation Ramp deployment and 48-passenger walkway evacuation).
   - Created sculpted 3D evacuation ramp and animated evacuating passenger rig (`src/scene/tunnel/tunnelEvacuationRampAndPaxBuilder.ts`) with zero `BoxGeometry`.
   - Added Special Mode & Challenge `tunnel_evacuation` and Scenario Studio events `passenger_intercom_call` and `tunnel_evacuation_crisis`.

3. **Free-Roam Passenger Mode with Świętokrzyska M1↔M2 Foot Transfer & Second Screen Companion HUD**:
   - Added `PassengerFreeRoamSystem` (`src/domain/passengerFreeRoamSystem.ts`) and sculpted 3D M1↔M2 transfer corridor at Świętokrzyska (`src/scene/station/swietokrzyskaTransferCorridorBuilder.ts`).
   - Added `CompanionBroadcastService` (`src/domain/companionBroadcastService.ts`) and `CompanionDashboardApp` (`src/components/companion/CompanionDashboardApp.tsx`) streaming telemetry at `<= 8 Hz` (`125 ms`) over `BroadcastChannel('metro_warszawa_telemetry')` with 4 interactive tabs and remote command execution (`?mode=companion` or in-app preview modal).
