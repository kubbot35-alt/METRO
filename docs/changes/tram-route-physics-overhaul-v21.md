# Tram Route & Physics Overhaul (v2.1)

## Summary
Upgraded Warsaw Tramways urban corridor driving (Lines 9 and 17) for silky-smooth rail tracking, responsive W/S master-controller physics, authentic Warsaw trackbeds and streetscapes, WTP stops with waiting passengers, synchronized roadway/SB traffic signals, and a sculpted fair-weather Warsaw sky.

## Key Changes
1. **Smooth C2 Spline & Drive Physics**
   - `src/modules/trams/routes/line9SplineMath.ts`: Replaced C1 `smoothStep` / sinusoidal elevation kinks with C2 quintic `smootherStep` and `smoothArch` (`sin^3`), removed `.toFixed(3)` elevation quantization jitter, preserved dead-straight R-3 Mokotów hall geometry (`s <= 62m`) with a smooth turnout S-curve (`s = 62..110m`), and exported `evaluateSplineArcScale`.
   - `src/modules/trams/physics/articulatedConsistMath.ts`, `tramControllerAndDriveModel.ts`, `tramTractionAndSnapshot.ts`: Normalized longitudinal advance and articulated consist chord spacing by `evaluateSplineArcScale`, tuned jerk-limited notch slewing, and balanced steel-rail rolling drag for distinct `0% WYBIEG` coasting, service braking, and emergency track braking.
   - `src/modules/trams/TramsModule.tsx`: First `W` press after emergency braking cleanly releases the track brake to `0% WYBIEG`.

2. **Trackbeds, Roads & Crossings**
   - `src/modules/trams/scene/trackAndCatenaryBuilder.ts`: Increased spline sampling resolution for rails (`4m`), road/sedum ribbons (`5m`), and overhead 600V catenary wire (`10m`) for smooth curves.
   - `src/modules/trams/scene/tramTrackbedDetailBuilder.ts`: Expanded crushed-stone ballast + sleepers sections and added grooved-rail concrete/asphalt intersection crossing plates (`płyty przejazdowe`) with white roadway stop lines at major signalized junctions on Lines 9 and 17.

3. **Warsaw Architecture, WTP Stops & Synchronized Signals**
   - `src/modules/trams/scene/stopPassengersBuilder.ts` & `stopsAndLandmarksBuilder.ts`: Added instanced waiting Warsaw commuters (seated and standing behind yellow tactile warning strips), WTP yellow-red shelter fascia bands, and glazed timetable displays.
   - `src/modules/trams/routes/sbSignalSystem.ts` & `src/modules/trams/scene/signalsAndTrafficRig.ts`: Added high-visibility yellow backing plates to SB tram signals ("kreski") and synchronized Warsaw cantilever R/Y/G roadway traffic light portals driven by `resolveParallelRoadSignalAspect`.
   - `src/modules/trams/scene/warsawLandmarkArchitectureRig.ts`: Added Warsaw *blokowiska* (*wielka płyta*) panel apartment blocks with loggias and stairwells alongside historic *kamienice* and downtown glass towers, with harmonized facade materials.

4. **Warsaw Sky Clouds & Cohesive Palette**
   - `src/modules/trams/scene/tramAtmosphereRig.ts`: Upgraded the procedural sky cloud dome to a seamlessly wrapped 2048×1024 multi-puff cumulus & high-cirrus cloudscape with horizon haze fade, and balanced `Sky` turbidity/rayleigh, `HemisphereLight`, `DirectionalLight`, and `FogExp2` to eliminate harsh contrast between sky and urban facades.
