# Anti-Blocky 3D Geometry & Procedural PBR Overhaul

## Summary
Completed a comprehensive 3D geometry and physically based material upgrade across the Warsaw Metro 3D Simulator, replacing blocky `THREE.BoxGeometry` primitives with sculpted, aerodynamic, organic, and beveled geometry backed by cached 1024px procedural PBR textures (albedo, tangent-space Sobel normal maps, and roughness maps).

## Architectural Changes (SOLID / SRP / DIP)
- **Pure Domain Layer (Zero Three.js/DOM dependencies)**:
  - `src/domain/pbrNormalSynthesis.ts`: Deterministic 2D tileable value/fBm noise and seamless 3×3 wrapping Sobel normal map synthesis (`synthesizeSobelNormalBuffer`).
  - `src/domain/sculptedProfiles.ts`: Mathematical 2D profile generators for the 28-segment circular TBM tunnel vault, 14-vertex Vignoles I-beam rail profile, arched train roof, flanged wheel lathe contour, ergonomic S-curve passenger seat, and angled cab console desk.
- **Cached 1024px Procedural PBR Pipeline**:
  - `src/scene/textures/pbrProceduralBuilders.ts` & `src/scene/textures/pbrProceduralLibrary.ts`: Single-init cached texture synthesis for concrete tunnel tubbing, polished station granite, railway ballast, corrugated stainless steel, and tactile platform warning strips (`RepeatWrapping`, mipmaps, `anisotropy <= 8`).
  - Integrated into `pbrEnvironmentTextures.ts`, `pbrStationTextures.ts`, `stationMaterials.ts`, `depotMaterials.ts`, `tunnelTrackBedBuilder.ts`, `tunnelShellAndRibsBuilder.ts`, and `seria81Assets.ts`.
- **Shared Sculpted Geometry Libraries**:
  - `src/scene/shared/sculptedGeometryUtils.ts`: Safe attribute-normalized merging (`safeMergeGeometries`), profile extrusion, arched roofs, flanged wheelsets, sculpted bogie frames, Scharfenberg couplers, and multi-ribbed gangways.
  - `src/scene/shared/sculptedInteriorAndHumanGeo.ts`: Ergonomic S-profile passenger seats, beveled cab consoles, curved slatted station benches, and organic seated/standing passenger silhouettes.
- **Rolling Stock, Cabs, Interiors & Environment**:
  - Sculpted aerodynamic nose profiles, beveled windows, arched roofs, bogies, and Scharfenberg couplers across Škoda Varsovia, Siemens Inspiro, and Seria 81.
  - Upgraded all 3 interactive 3D cabs (`varsoviaCabAssembly.ts`, `inspiroCabAssembly.ts`, `seria81CabAssembly.ts`) and 3D cab decor (`cabDecorMeshes.ts`) while preserving `userData.cabControlId` hitboxes, calibrated `toneMappingExposure = 0.72`, and crystal-clear front windshields (`envMapIntensity: 0.08`, `opacity: 0.12`, `roughness: 0.1`).
  - Upgraded tunnel vault (28-segment TBM arch), Vignoles rails + Pandrol clips, contoured ballast embankment, station benches/columns/signature architecture, organic passengers & night crew, and Las Kabacki multi-lobe instanced forest + depot structures with `frustumCulled = false` and zero per-frame light additions.
