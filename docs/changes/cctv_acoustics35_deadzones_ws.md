# Live 3D CCTV / Mirrors, Spatial Acoustics 3.5 & 3rd Rail Dead Zones (WS 750V)

## Overview
This upgrade delivers three synchronized AAA realism systems while maintaining 60 FPS, sculpted non-`BoxGeometry` 3D visuals, calibrated cab brightness (`toneMappingExposure = 0.72`), crystal-clear windshields, and full PL/EN localization.

## 1. Live 3D CCTV / Side Mirrors & Door Photocell Blockage
- **Zero-impact 12 FPS PiP Gating**: `src/domain/mirrorCctvSystem.ts` (`shouldRenderLiveCctvNow`) strictly limits `WebGLRenderTarget` (`256x160`) updates in `src/scene/liveMirrorSystem.ts` to `< 25 km/h` and at most `12 FPS`, pausing live rendering completely at cruising speed.
- **Sculpted 3D Hardware (Zero `BoxGeometry`)**:
  - `src/scene/modernCabCctvMonitors.ts` upgrades Varsovia/Inspiro CCTV bezels to `RoundedBoxGeometry` with a 1 Hz timestamp, `CAM-L`/`CAM-R` channel tag, `STBY` idle status, and `FOTO #X` photocell alert banner.
  - `src/scene/cabMirrorAttachments.ts` replaces boxy Seria 81 side mirrors with curved `TubeGeometry` cantilever arms, cylindrical folding hinges, and `RoundedBoxGeometry` mirror housings.
- **Intelligent Door Photocell & Radio PA Clearance**:
  - `src/domain/incidentSystem.ts` and `src/domain/simulation/doorBoardingCoordinator.ts` scale photocell blockage likelihood with station crowding, flag the specific blocked car (`#2..#5`) in cab/HUD/TCMS, and clear the obstruction immediately (+20 pts) via Cab Radio (`R` · `CH4`) *"Proszę odsunąć się od drzwi"*.
  - Key `4` (outside Cold & Dark) toggles the lean-out window / platform mirror view (`toggleLeanOutMirrorView`).

## 2. Spatial Acoustics 3.5 (100% Procedural Web Audio)
- **Pure Acoustic Math**: `src/domain/spatialAcousticsMath.ts` computes deterministic stereo impulse responses (`tunnel` & `station`), continuous environment reverb crossfades (`0` reverb on open-air STP Kabaty), window/walk-around lowpass cutoff frequencies, and passing-train Doppler & pressure thump parameters.
- **Procedural Audio Engine**: `src/audio/reverbAndDopplerAudio.ts` builds two `ConvolverNode`s once at startup (zero per-frame allocations), synthesizes passing AI train `StereoPannerNode` Doppler sweeps + 48–72 Hz aerodynamic pressure thumps + 6-car ripples, and plays WS electric arc trip & heavy contactor close clunks.
- **Curve Squeal & Door Timbres**: `src/audio/squealAndEchoLayers.ts` widens flange squeal response across tight curves and turnouts; `src/audio/oneShotMechanicalSounds.ts` differentiates Seria 81 raspy buzzer + heavy pneumatic hiss from modern Varsovia/Inspiro rhythmic door chimes.

## 3. 3rd Rail Dead Zones (750V DC Section Insulators) & WS Breaker
- **Pure Domain Logic**: `src/domain/thirdRailDeadZoneSystem.ts` places deterministic 15–25 m section insulators on depot exits, turnouts, and the M1→M2 connector. Coasting through with neutral lever awards `+25 pkt`; powered (`throttle > 0.28`) or heavy regen transit triggers a 750V electric arc flash, drops TCMS voltage to `0V`, dims interior lighting to emergency mode, and trips the High-Speed Circuit Breaker (**WS**).
- **3D Infrastructure & Recovery**:
  - `src/scene/tunnel/tunnelTrackBedBuilder.ts` cuts physical gaps in the player 3rd rail across every dead zone; `src/scene/tunnel/thirdRailDeadZoneBuilder.ts` adds curved `TubeGeometry` collector-shoe entry/exit ramps and illuminated blue-white `We8a`/`We8b` signs (`TubeGeometry` posts + `RoundedBoxGeometry` housings).
  - `src/scene/effects/thirdRailSparkEffect.ts` triggers a cab-visible blue-white electric arc flash on WS trip.
  - Recovery requires returning the master controller to neutral `0` and closing **WS** via the clickable 3D cab desk button (`ws_breaker`), TCMS (`T` → `TcmsWsBreakerStrip`), or HUD recovery banner (`DeadZoneAndPhotocellBanner`).

## SOLID Compliance
- **SRP**: Domain rules (`ThirdRailDeadZoneSystem`, `spatialAcousticsMath`, `mirrorCctvSystem`), audio synthesis (`reverbAndDopplerAudio`), 3D geometry builders (`thirdRailDeadZoneBuilder`), and React UI (`TcmsWsBreakerStrip`, `DeadZoneAndPhotocellBanner`) live in dedicated, small modules.
- **DIP**: Simulation state communicates strictly via typed interfaces (`IThirdRailDeadZoneState`, `IAudioEvents`, `ISimulationSnapshot`) with zero Three.js or DOM imports in `src/domain/`.
