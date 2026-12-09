# Station Collisions, Tunnel Intrusion & Realism Fixes

## Summary
Resolved six visual and architectural defects identified from player inspection screenshots across M1, M2, and M3 stations, escalators, and upper mezzanines while preserving 60 FPS and zero new dynamic lights.

## Root Causes & Fixes
1. **Curved TBM Tunnel Piercing South Escalators & Mezzanines (`src/engine/tracks/turnoutChamberCatalog.ts`)**
   - `computeUndergroundShellSpans` previously cut out only `[s.distanceM - 98, s.distanceM + 28]`, leaving 34 m of the South station hall (`-132.5 m` to `+15.5 m`) inside the black curved tunnel shell.
   - Expanded station cutout to `[s.distanceM - 137.5, s.distanceM + 20.5]` (yielding watertight seals at `-133 m` and `+16 m` flush behind station portals) and shifted approach turnout throats clear of the station hall.
2. **Column / Route Map / Ad / Passenger Collisions (`stationMicroDetailsBuilder.ts`, `stationFurnitureBuilder.ts`, `stationAdsBuilder.ts`, `passengerMeshFactory.ts`)**
   - Moved backlit route map totems from `±11.5 m` (clipping columns at `±12 m`) to `±8.5 m`.
   - Rebalanced bench and bin offsets along the central spine so zero structural columns, SOS/AED pillars, bins, benches, or route maps overlap.
   - Separated standing Citylights (`z = 31, 86` on `-1.38 m` offset) from raised overhead DOOH banners (`z = 44, 73`, `y = 3.68 m`) and constrained waiting passengers to `z ∈ [19.5, 97.5]` clear of escalators and ad frames.
3. **Anti-Glare Granite, Architectural Ceilings & Authentic W4 Floor Marks (`stationMaterials.ts`, `stationHallBuilder.ts`)**
   - Reduced platform clearcoat (`0.35 -> 0.08`) and increased granite roughness (`0.42 -> 0.64`) to eliminate blinding white floor blowout.
   - Upgraded ceiling material from pitch-black to architectural satin-slate (`0x475569`, subtle ambient emissive `0x1e293b` dimmed in night service).
   - Replaced the 28 m glowing cyan edge strip with a compact `1.6 m` painted W4 stop alignment marker.
4. **Escalator Newel Pedestals & Authentic AED Cabinets (`stationEscalatorBuilder.ts`, `stationDutyPropsBuilder.ts`)**
   - Replaced floating red/green direction boxes with sculpted brushed-steel cylindrical newel pedestals, dark bezels, and recessed circular green/red LED rings.
   - Upgraded AED stations with pedestal bases, steel posts, and proper front/back medical AED canvas graphics.
5. **Upper Mezzanine Realism (`stationMezzanineBuilder.ts`)**
   - Added properly proportioned square granite tiling on the mezzanine deck.
   - Rebuilt ZTM fare gates with dark top caps, yellow contactless card validators, paired red paddles strictly inside narrow lanes, and a wide open accessible central aisle.
   - Removed the duplicate stacked `WYJŚCIE / EXIT` signbox above the stairs and replaced the overblown white skylight blob with a framed steel-mullion glass street-exit pavilion and anti-slip stair nosings.

## Verification
- Added unit test in `src/domain/stationRealismFix.test.ts` validating full station hall tunnel cutout clearance across M1, M2, and M3.
- Updated `src/domain/aiLightsTurnoutsLiveryMaintenance.test.ts` for the expanded cutout spans.
- Verified with full domain unit test suite, `compile_applet`, `lint_applet`, and headless Chromium Playwright visual inspection.
