# Fix: White Screen & WebGL2 Post-Processing Hardening

## Root Causes Addressed
1. **Stale/Unrestarted Dev Server (`DISABLE_HMR=true`)**: After the previous overhaul timed out during `restart_dev_server`, the preview server could serve an inconsistent module state until restarted cleanly.
2. **Unchecked WebGL2 MSAA / HalfFloat / VRAM Allocation**: `createMultisampledComposerTarget` requested `samples: 4` and `THREE.HalfFloatType` unconditionally without checking `renderer.capabilities.maxSamples`, `EXT_color_buffer_float` / `EXT_color_buffer_half_float`, or `MAX_RENDERBUFFER_SIZE`, and allocated `GTAOPass` eagerly even on `low`/`medium`/`high` presets at up to 4x DPR.
3. **Uncaught Startup Exceptions & Missing React Error Boundary**: Any failure in `WebGLRenderer`, `PMREMGenerator`, `renderer.compile`, or `EffectComposer` aborted `mount()` with no recovery UI, leaving `<div id="root">` empty.
4. **Deprecated Shadow Map Mode**: Replaced removed `THREE.PCFSoftShadowMap` with `THREE.PCFShadowMap` to eliminate Three.js r187 runtime warnings.

## Architecture & Changes
- `src/domain/postProcessingSafety.ts`: Pure domain calibration (`resolveSafeMsaaSamples`, `resolveSafeComposerPixelRatio`, `resolveSafeComposerTargetConfig`) with zero Three.js/DOM dependencies.
- `src/scene/renderer/scenePostProcessingFactory.ts`: `IRendererCapabilityProbe` + `WebGlComposerCapabilityProbe` for hardware capability probing and lazy `tryCreateConfiguredGtaoPass`.
- `src/scene/renderer/scenePostProcessing.ts`: Lazy `GTAOPass` creation (Ultra 4K only), runtime `try/catch` around `EffectComposer` initialization & `render()` with seamless fallback to direct `renderer.render(scene, camera)`.
- `src/scene/renderer/webGlLifecycle.ts` & `src/scene/renderer/sceneWorldBuilder.ts`: Safe `WebGLRenderer` creation fallback, `webglcontextlost` handling, guarded `PMREMGenerator` & `renderer.compile()`, and `THREE.PCFShadowMap`.
- `src/components/AppErrorBoundary.tsx` & `src/main.tsx`: Dark-themed recovery ErrorBoundary (`Odśwież / Reload` + `Resetuj ustawienia grafiki`).
- `src/domain/nextGenRendering.test.ts`: Added unit tests covering MSAA sample clamping, HalfFloat fallback, and VRAM dimension capping.
