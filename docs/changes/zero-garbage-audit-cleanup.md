# Zero-Garbage Audit & Cleanup Pass (Metro & Tramwaje Warszawskie)

## Scope
Full 4-pillar technical, geometric, lighting, UI, and TypeScript hygiene audit while preserving all 42 Warsaw Metro stations (M1, M2, M3), the Świętokrzyska M1↔M2 connector, STP Kabaty depot/pullout, train physics, TCMS/OCC, Web Audio, rolling stock, and Firebase Hub persistence.

## 1. Scene 3D & Track Clearance
- Removed all standing `W4` X-post markers, poles, bases, and beacons from station platforms, portals, and track signage generators (`tunnelWIndicatorsBuilder.ts`, `stationHallBuilder.ts`, `stationHallPortals.ts`, `stationMaterials.ts`, `stationBuilder.ts`, `trackSignTextures.ts`, `proceduralTextures.ts`, `tunnelNextGenOptics.ts`).
- Removed gauge-intrusive blocks, off-track depot consist at `(6.4, 72)`, turnout benches/drives obstructing rails, and flush-mounted/clamped depot hall signage (`depotYardExpansionBuilder.ts`, `turnoutJunctionExtrasBuilder.ts`, `depotServicePitBuilder.ts`, `depotGatesAndLatheBuilder.ts`, `stpKarolinSolarAndSignage.ts`, `depotYardBuilder.ts`).
- Replaced blocky parked depot consists with multi-detail modular consists (`depotParkedConsistBuilder.ts`, `depotHallBuilder.ts`) and removed protruding front bumper/nose artifacts on Siemens Inspiro and Škoda Varsovia cabs.
- Removed mid-aisle/doorway yellow stanchions (`interiorFurnishingsBuilder.ts`, `skodaVarsoviaCarInterior.ts`), aligned interior riders away from aisle obstructions (`interiorPassengers.ts`, `inTrainPassengersRig.ts`), and kept waiting platform passengers safely behind the tactile yellow safety strip (`passengerMeshFactory.ts`, `passengerCrowdUpdater.ts`).

## 2. Lighting, Emissive & Bloom Calibration
- Restored `CAMERA_NEAR_PLANE_M = 0.12`, lowered `UnrealBloomPass` threshold (`0.98`), radius (`0.22`), and capped bloom strength at `<= 0.12` (`graphicsCalibration.ts`, `nextGenGraphicsProfile.ts`, `settingsPresets.ts`, `scenePostProcessing.ts`).
- Toned down `cabFillLight` intensity (`0.35` in `platform_roam`), smoothed station light fade-out outdoors at STP Kabaty (`sceneAtmosphereController.ts`), and replaced un-tonemapped `toneMapped: false` tunnel signs with ACES-tonemapped low-emissive materials (`tunnelSignageBuilder.ts`, `thirdRailDeadZoneBuilder.ts`, `vistulaAndGradeSignsBuilder.ts`, `depotControlTowerBuilder.ts`).

## 3. HUD & Control Streamlining
- Removed `PerformanceMonitorOverlay`, duplicate top-right floating buttons (`Zapowiedź`, `Companion HUD`), and overlapping alert banners (`App.tsx`, `HudStatusBanners.tsx`, `DriveHudModes.tsx`, `IncidentAlertBanner.tsx`, `DepotShuntingAndLatheBanner.tsx`, `StpKabatyPulloutChecklistHud.tsx`).
- Unified `[H]` (plain H) and `[F1]` to cycle/hide the HUD cleanly (`queuedActionsState.ts`, `ControlsHelpModal.tsx`, `hudVisibilityMode.ts`).
- Restyled door/controller/passenger HUD buttons into cohesive dark slate Warsaw Metro glass panels and moved `ElevationProfileWidget` inline inside the bottom-left bar (`DesktopSplitDashboard.tsx`, `DashboardDoorsSection.tsx`, `DashboardControllerSection.tsx`, `PassengerHudOverlay.tsx`).

## 4. Dead Code Purge & Physics Calibration
- Deleted unused files: `PerformanceMonitorOverlay.tsx`, unused shim wrappers under `src/components/app/*` and `src/hooks/useMetroGame.ts`, `src/graphics/ProceduralTextures.ts`, and `src/modules/trams/ui/TramR3StartupChecklist.tsx`.
- Cleared all `--noUnusedLocals --noUnusedParameters` TypeScript diagnostics (`AudioManager.ts` compressor cleanup in `dispose()`, `tunnelNextGenOptics.ts`, `tramVehicleAssets.ts`, `interiorFurnishingsBuilder.ts`, `m2WestEastArchitectureBuilder.ts`, `m2StationWallMuralTexture.ts`).
- Restored linear lever axis & traction response in `src/engine/physics/trainPhysics.ts` and medium preset `enableVolumetricLights: false` in `settingsPresets.ts`, bringing all 470/470 unit tests and `tsc --noEmit` to 100% pass.
