# Audio 4.0, Real Soundpack Studio, Deep Pneumatics & Railfan Director 2.0

## Architectural Overview (SOLID / Clean Architecture)
All simulation physics, acoustic modeling, camera targeting math, and IndexedDB blob storage are strictly separated from Three.js rendering and React UI:

- **Single Responsibility Principle (SRP)**:
  - `src/domain/pneumaticBrakeSystem.ts`: 3-circuit air brake model (`mainReservoirBar`, `brakePipeBar`, `brakeCylinderBar`), compressor cut-in/cut-out, air-dryer purge pulse, and `MCB-3` fail-safe spring parking brake lock.
  - `src/domain/railfanCameraDirector.ts`: Trackside tripod positioning (`80–120 m` ahead), station/portal/turnout snapping, `150 m` leapfrog advance, and physical Doppler pitch ratio calculation.
  - `src/domain/audio4PhysicsMath.ts`: Pure acoustic signature calculators for all 4 Warsaw Metro train models (`seria81`, `alstom`, `inspiro`, `varsovia`), $v^2$ tunnel aerodynamic noise profile, `2.1 m` bogie wheelbase rail joint loudness, and 4-bus mixer resolution.
  - `src/domain/soundpackStorageService.ts`: Repository abstraction (`ISoundpackRepository`) with pluggable `ISoundpackBlobStore` (`IndexedDbSoundpackBlobStore` for browser persistence in `metro_warszawa_soundpacks` and `MemorySoundpackBlobStore` for deterministic unit testing).
  - `src/audio/audio4DspChains.ts` & `src/audio/soundpackAudioPlayer.ts`: Web Audio API DSP chains (Station PA `350–3200 Hz` bandpass + compressor + subtle saturation + synthetic hall `ConvolverNode` reverb; Cab Radio `500–2600 Hz` bandpass + carrier noise + squelch) and custom soundpack playback with automatic fallback to Audio 4.0 synthesis.
  - `src/components/modals/SoundpackStudioModal.tsx` & `SoundpackSlotRow.tsx`: UI for Drag & Drop `.mp3`/`.wav`/`.ogg` loading, previewing, per-slot gain (`0%–200%`), reset, and JSON base64 bundle export/import.
  - `src/components/modals/TcmsPneumaticsStrip.tsx`: Dedicated 3-circuit pneumatics display inside TCMS 2.0 (`T`), mirrored in `CompanionDashboardApp` (`?mode=companion`) and physical 3D round manometers (`seria81CabBuilder.ts`, `alstomCabBuilder.ts`).

## Key Features Delivered
1. **Audio 4.0**: Master `DynamicsCompressorNode` + 4 independent buses (`propulsionVolume`, `trackEnvVolume`, `pneumaticsCabVolume`, `paRadioVolume`), multi-harmonic propulsion synthesis per train, $v^2$ tunnel rush, `2.1 m` bogie clatter over `25 m` rail segments, PA & Cab Radio DSP chains.
2. **Real Soundpack Studio**: Accessible from `Settings → Audio & Voice` and `Depot → DŹWIĘKI / SOUNDPACK`, supporting all 4 train models, 3 global slots, and per-station M1/M2/M3 PA announcements routed through the PA DSP chain.
3. **Deep Pneumatics Physics**: 3 real air circuits, door & brake air consumption, piston/screw compressor cycles with air-dryer purge (`PSSSHT!`), and `MCB-3` fail-safe spring brake lock (`< 5.5 bar`, unlock at `>= 7.0 bar`).
4. **Railfan / Replay Director Camera 2.0 (Key `9`)**: Works in both live driving and Instant Replay (`F9`), tracking 6-car and 12-car consists smoothly with full external audio and Doppler shift.
