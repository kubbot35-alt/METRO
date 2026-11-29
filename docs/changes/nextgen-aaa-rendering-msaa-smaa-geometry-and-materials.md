# Next-Gen AAA Rendering & 3D Geometry Overhaul

## Summary of Changes

### 1. Zero Aliasing & Pixelation (WebGL2 MSAA 4× + SMAA + Crisp Texture Filtering)
- **`src/domain/graphicsCalibration.ts`**: Added `IPostProcessingFeatureFlags`, `resolvePostProcessingFeatures`, `ILensGlareResponse`, and `computeLensGlareIntensity` as pure, framework-free domain calibration functions.
- **`src/scene/renderer/scenePostProcessing.ts`**: Rebuilt the post-processing pipeline around a WebGL2 multisampled `THREE.WebGLRenderTarget` (`samples: 4`, `type: THREE.HalfFloatType`, safe `samples: 0` fallback on WebGL1/software GL) passed directly into `new EffectComposer(renderer, renderTarget)`. Wired passes in order: `RenderPass` → `GTAOPass` (Ultra 4K only) → `UnrealBloomPass` → `SMAAPass` (High & Ultra 4K, placed before `OutputPass`) → `OutputPass` → `ShaderPass(CINEMATIC_COLOR_GRADE_SHADER)`. Added full `dispose()` cleanup for render target and passes.
- **`src/scene/shared/textureSharpness.ts`**: Added `enforceCrispTextureFiltering` and `enforceSceneTexturesCrisp` to enforce `LinearMipmapLinearFilter`, `LinearFilter`, `generateMipmaps = true`, and max GPU anisotropy across every scene texture with zero `NearestFilter` usage.

### 2. Sculpted 3D Geometry (Arched TBM Tunnels, Profiled Rails, Beveled Hero Assets, Articulated Passengers)
- **`src/scene/tunnel/archedTunnelGeometry.ts` & `src/scene/tunnel/tunnelShellAndRibsBuilder.ts`**: Replaced rectangular tunnel box walls with an 11-point vaulted TBM shield-tunnel cross-section, instanced beveled 3D concrete tubing arch rings every 8m (`InstancedMesh`), `RoundedBoxGeometry` center columns, and red cylindrical fire-suppression main pipes along both tunnel walls.
- **`src/scene/tunnel/railProfileGeometry.ts` & `src/scene/tunnel/tunnelTrackBedBuilder.ts`**: Replaced flat rail boxes with an 8-vertex Vignoles railway rail cross-section (bright polished steel running crown vs. dark rusty recessed web/foot), beveled sleepers (`RoundedBoxGeometry`), and instanced Pandrol rail-clip tie-plates on every sleeper.
- **Beveled Hero Assets**: Applied `RoundedBoxGeometry` and beveled `ExtrudeGeometry` across all three 3D cabs (`inspiroCabAssembly.ts`, `varsoviaCabAssembly.ts`, `seria81CabAssembly.ts`, `cabMirrorAttachments.ts`), station W4 boards, SIP/clock housings, benches, platform coping edges (`stationHallBuilder.ts`, `stationHallPortals.ts`, `stationFurnitureBuilder.ts`, `stationInstancedFurniture.ts`), semaphore housings (`semaphoreAssets.ts`), and Škoda Varsovia doors/HVAC/cantrails (`skodaVarsoviaAssets.ts`).
- **`src/scene/passengers/passengerMeshFactory.ts` & `src/scene/passengers/passengerCrowdUpdater.ts`**: Rebuilt station passengers into proportional articulated silhouettes (`CapsuleGeometry` torso/arms/legs, `SphereGeometry` head & sculpted hair, `RoundedBoxGeometry` commuter backpacks) with opposite-phase walking limb animations.

### 3. Physical Materials (`MeshPhysicalMaterial`), Contact Shadows & Lens Glare
- **`src/models/skodaVarsoviaAssets.ts`, `src/models/siemensInspiroAssets.ts`, `src/models/seria81Assets.ts`**: Upgraded exterior paint materials to `MeshPhysicalMaterial` (`clearcoat: 0.85, clearcoatRoughness: 0.12`) and windows/windshields to reflective `MeshPhysicalMaterial` (`roughness: 0.05, clearcoat: 1.0, envMapIntensity: 1.45`).
- **`src/scene/textures/pbrStationTextures.ts` & `src/scene/stationMaterials.ts`**: Upgraded station granite platform textures to `1024×1024` with Sobel-derived tangent-space `normalMap` + `roughnessMap` bound to `MeshPhysicalMaterial` (`clearcoat: 0.55`).
- **`src/scene/shared/contactShadowFactory.ts`**: Added procedural soft radial **Contact Shadows** under every 6-car train consist (player & AI) and under instanced station columns, benches, and trash bins.
- **`src/scene/effects/lensGlareHelper.ts`, `src/scene/semaphoreBuilder.ts`, `src/scene/trainMeshBuilder.ts`, `src/scene/renderer/sceneScreenshotAndCctv.ts`**: Added camera-facing anamorphic `THREE.Sprite` lens glare with dynamic distance scaling for AI train headlights and tunnel semaphores.
- **`src/scene/renderer/cinematicPostShaders.ts`**: Added filmic S-curve contrast grading for deep tunnel blacks, cab vignette, and subtle edge-only chromatic aberration.

## Verification
- Domain unit tests: `src/domain/nextGenRendering.test.ts` + full test suite.
- TypeScript build (`compile_applet`), lint (`lint_applet`), and live headless Chromium Playwright verification across tunnel, station, cab, and quality preset switches.
