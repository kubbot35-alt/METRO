# Signature 3D Cabs, Dynamic Light Sweep & Station Architecture Wave 2

## 1. Architectural Overview (SOLID / DIP)
- **Domain Isolation**: Pure physics and palette computation live in `src/domain/cabLightSweepPhysics.ts`, `src/domain/stationWave2Catalog.ts`, and `src/domain/stationSignatureCatalog.ts` with zero references to Three.js, DOM, or audio.
- **Interface-Driven Contracts**:
  - `ICabLightSweepCalculator` computes tunnel, station, and sunlight sweep intensities, windshield reflection alpha, and sun-visor anti-glare attenuation.
  - `IStationDynamicLightController` abstracts time-of-day updates across Plac Wilsona's UFO dome and M1 North roof skylights.
  - `ICabAccessoriesRig` encapsulates the interactive 3D E-Timetable tablet, perforated sun visor blind, and overhead dome light switch.

## 2. Signature 3D Cabs (Varsovia, Inspiro, Seria 81)
- **Škoda Varsovia**: 1024×600 anisotropic cockpit screens (`varsoviaTextures.ts`), live passenger mass & occupancy readout (`varsoviaScreensPainter.ts`), desk bezel trim, micro-switch row, detent ticks, and sculpted T-bar palm rest.
- **Siemens Inspiro**: 1024×640/600 LCD & CCTV panels (`inspiroTextures.ts`), live consist tonnage header (`inspiroLcdPainter.ts`), ergonomic side console cheeks (`inspiroCabAssembly.ts`), and illuminated cyan Czuwak collar ring (`inspiroLeverAssembly.ts`).
- **Seria 81 (81-717 Analog)**: Weathered steel PBR texture maps (`seria81PbrTextures.ts`), dual 3D manometer needles (main pipe + brake cylinder), brass/steel pneumatic brake valve (`addPneumaticBrakeValve`), warm backlit jewel lamps above toggle switches, and 5-lamp ARS/SOP-2 indicator (`0/40/60/70/80`).

## 3. Cab Light Sweep, Optics & Interactive Accessories
- **Light Sweep (`cabLightSweepRig.ts`)**: Pre-allocated 3D SpotLights sweep across the cab desk when passing tunnel lamps, entering bright stations, or running outdoors on STP Kabaty.
- **Windshield Optics (`windshieldGlassOptics.ts`)**: Interior dome-light glow band illuminates the inside glass when `cabLightOn` is active (`[K]` or clicking the overhead switch).
- **Sun Visor (`[O]`) & E-Timetable Tablet**: `[O]` toggles the perforated anti-glare sun visor (lowering outdoor glare exposure); Sandbox automatic door side moved to `[Z]` / `[Shift+O]`.

## 4. Station Architecture Wave 2 & Świętokrzyska Hub
- **M1 North (`Słodowiec`, `Stare Bielany`, `Wawrzyszew`, `Młociny`)**: Upper side mezzanine walkways with glass balustrades, coffered roof skylights, and additive volumetric daylight shafts tied to time-of-day (`stationWave2Architecture.ts`).
- **M2 East (`Trocka`, `Zacisze`, `Kondratowicza`, `Bródno`)**: Raw concrete structural piers, perforated acoustic ceiling cassettes (`stationWave2Textures.ts`), and bold station color bands.
- **Świętokrzyska (`M1`, `M2`, `M1_M2`)**: Bilingual backlit `PRZESIADKA M1 ↔ M2 / TRANSFER M1 ↔ M2` lightboxes and 1.35× cross-platform escalator crowd circulation (`interchangeCrowdBehavior.ts`).
