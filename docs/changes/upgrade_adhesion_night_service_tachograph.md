# Upgrade: Adhesion/WSP/Sander Physics, Expanded Night Service & Interactive 2D Canvas Tachograph

## Summary of Changes
1. **Wheel–Rail Adhesion (`μ`), Slip/Slide, WSP & Finite Sand Tank (`[P]`)**
   - Extended `IWeatherState` & `MetroWeatherSystem` with physical friction coefficient `frictionMu` (`~0.32` in dry tunnel, `~0.14–0.17` on open-air STP Kabaty in rain/snow), `wspActive`, periodic `wspValveHiss` pneumatic dump-valve audio events, `wheelSlipIntensity`, and finite `sandLevelPercent` (`0–100%`, refilled on STP Kabaty technical inspection and while stopped in the STP Kabaty depot hall).
   - Extended `TcmsSystem` with `motorCurrentA`, `motorRpmSpikePct`, `axleSlipActive`, and `wspActive`, rendered in the new `TcmsAdhesionAndNightStrip` component and updated HUD sander button in `DashboardControllerSection`.

2. **Expanded Night Service & Track Inspection (`01:00 – 04:00`)**
   - Extended `NightInspectionSystem` & `nightInspectionCatalog` with `NIGHT_WORK_TRAIN_MAX_SPEED_KMH` (`40 km/h`, `30 km/h` while actively grinding), `adjacentThirdRailDeenergized` indicator, toggleable rail grinder (`[G]` / HUD & TCMS button), and 2–4 worn rail grinding zones per route with `+150 pts` completion bonus and dispatcher radio confirmation.
   - Upgraded 3D Night Service visuals with zero-allocation worker helmet headlamps (`nightCrewAssets.ts`) and warm orange/gold rail-grinding bogie sparks (`thirdRailSparkEffect.ts`) plus synthesized abrasive rail-grinding audio (`squealAndEchoLayers.ts`).

3. **Interactive 2D Canvas Tachograph & Run Analyzer**
   - Extended `TachographRecorder` & `ITachographSnapshot` with debounced rich event markers (`perfect_stop`, `regen_brake`, `wheel_slip`, `horn_rp1`, `emergency_brake`, `overspeed`, `red_signal`, `czuwak`).
   - Replaced static SVG with DPR-aware interactive `<canvas>` tachograph (`tachographCanvasPainter.ts` + `TachographChart.tsx`) featuring speed vs SOP-2 curves, station marks, color-coded event markers, and hover/click scrubber telemetry inspection on Karta Maszynisty and Career Records.
