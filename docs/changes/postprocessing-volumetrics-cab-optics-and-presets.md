# Post-Processing, Volumetric Headlights, FPP Windshield Optics & 4-Tier Graphics Presets

## Summary
Upgraded the Warsaw Metro Simulator rendering pipeline with cinematic post-processing, volumetric headlight beams with illuminated tunnel dust, realistic FPP windshield glass optics + wiper-arc rivulets, and a 4-tier Graphics Quality preset system (`low`, `medium`, `high`, `ultra`) to protect mobile FPS.

## Key Modules Added / Updated
- **Post-Processing (`src/scene/renderer/scenePostProcessing.ts`)**:
  - `EffectComposer` with `RenderPass`, `UnrealBloomPass` (`threshold: 0.85`, `radius: 0.4`, `strength: 0.37` on High / `0.44` on Ultra), `OutputPass`, and a subtle `ShaderPass` (`CAB_FILM_GRADE_SHADER`) adding FPP cab vignette and slight contrast boost.
  - Automatically bypassed on `low`/`medium` or software WebGL for zero frame overhead.
- **Volumetric Cones & Tunnel Dust (`src/scene/effects/headlightConeEffect.ts`, `src/scene/effects/tunnelDustEffect.ts`, `src/scene/tunnelEffectsBuilder.ts`)**:
  - Soft axial + radial feathered `CanvasTexture` + `AdditiveBlending` headlight cones scaled to low/high beams (`L`).
  - Sparse illuminated tunnel dust (`THREE.Points`) streaming through the headlight beam corridor in tunnels (72 motes on High, 128 on Ultra, disabled on Low/Medium).
- **FPP Windshield Glass Optics & Wiper Arcs (`src/scene/weather/windshieldGlassOptics.ts`, `src/scene/weather/windshieldDropPainter.ts`, `src/scene/windshieldRainOverlay.ts`, `src/scene/cabBuilder.ts`)**:
  - Subtle corner smudges & concentric micro-scratches plus dynamic translucent reflection of lit dashboard gauges/warnings in dark tunnels.
  - Speed-driven raindrop rivulets and wiped outer arc rim cleared accurately by the active wiper sweep (`X`).
- **4-Tier Graphics Presets (`src/domain/types/coreTypes.ts`, `src/domain/types/telemetryAndCareerTypes.ts`, `src/domain/settingsPresets.ts`, `src/domain/settingsService.ts`, `src/domain/mirrorCctvSystem.ts`, `src/domain/i18nCatalogData.ts`, `src/components/modals/SettingsGeneralGraphicsAndCamera.tsx`, `src/components/FpsCounterBadge.tsx`)**:
  - `Low (Mobile)` / `Niska (Mobile)`: disables IBL, bloom, shadows, volumetrics, dust, windshield optics, and live mirrors.
  - `Medium` / `Średnia`: PBR + IBL + ~15 FPS mirrors; bloom/shadows/volumetrics/optics off.
  - `High` / `Wysoka`: full PBR + IBL + Bloom (`0.37`) + shadows + volumetrics + dust + FPP optics + ~30 FPS mirrors.
  - `Ultra`: richer Bloom (`0.44`) + dense dust + ~60 FPS mirrors + 480 m draw distance.
