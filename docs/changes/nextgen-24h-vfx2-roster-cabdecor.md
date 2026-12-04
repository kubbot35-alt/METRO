# Next-Gen 24h Ecosystem, VFX 2.0, Weekly Roster & 3D Cab Personalization

## Architectural Overview

This upgrade introduces three tightly decoupled subsystems across pure TypeScript domain logic, Three.js PBR/particle rendering, and React PL/EN UI controls:

1. **Dynamic 24h Cycle & Intelligent Trailing AI Traffic (`dynamicCycleSystem.ts`, `trailingTrafficQueueSystem.ts`, `trailingTrainSync.ts`)**
   - `DynamicTimeRate` (`0 | 1 | 10 | 30`) smoothly advances `liveClockSec`, driving `resolveDynamicSkyAtmosphere` (`THREE.Sky`), sun azimuth/elevation, Bielany/Młociny skylights (`computeSkylightDaylightState`), Plac Wilsona dome (`computeWilsonaDomePalette`), and STP Kabaty halogen masts (`halogenFloodlightIntensity`).
   - City rhythm adjusts passenger multiplier (`1.55x` peak vs `0.34x` night) and AI headway (`150s` rush vs `440s` night).
   - `TrailingTrafficQueueSystem` tracks trailing Track 1 AI trains behind the player, enforces block spacing and S1/S5 stopping distance, triggers Radio `R` urgency warnings if player stalls, feeds Dispatch Map `Tab` capsules, and syncs the nearest trailing 3D consist with dynamic `SpotLight`.

2. **AAA VFX 2.0 (`windshieldPhysicsMath.ts`, `winterAeroVfxEffect.ts`, `thirdRailSparkEffect.ts`)**
   - Collector-shoe sparks produce crisp 65–120 ms blue-white `PointLight` arcs near the bogie (`distance = 19`), boosted in rain, snow, and turnout chambers.
   - FPP windshield droplets elongate along angled airflow vectors above `40 km/h` and evaporate smoothly over ~14.5s after entering the tunnel.
   - Translucent snow vortex (`>30 km/h` in snow) and cold-weather underbody HVAC steam use `depthWrite: false`, `frustumCulled = false`, and disable cleanly on the `'low'` graphics preset.

3. **Weekly Driver Roster & 3D Cab Personalization (`weeklyRosterSystem.ts`, `cabDecorStorage.ts`, `cabDecorPhysics.ts`, `cabPersonalDecorRig.ts`)**
   - 5-day structured shift schedule (`PON..PIĄ` / `MON..FRI`) tracks best score % per shift, awards `+1500 XP` and unlocks cab decor upon finishing all 5 days with `>= 85%` average.
   - Toggleable physical 3D cab props mounted inside Inspiro, Varsovia, and Seria 81: Thermal Metro Coffee Mug with rising steam, G-force pendulum WTP Lanyard + Driver ID, Desk Mini Train (`Varsovia` / `Seria 81`), and Sunglasses & Duty Notebook, persisted in `localStorage` and Career JSON Export/Import.

## Verification

- Domain unit tests in `src/domain/dynamicCycleVfxRosterDecor.test.ts` cover dynamic 24h cycle, trailing AI queueing & dispatcher urgency, windshield airflow/evaporation, 5-day weekly roster scoring & bonus XP, G-force lanyard pendulum physics, and career backup roundtrip.
- TypeScript build (`npm run build`), lint (`npm run lint`), and Playwright browser verification run with zero console/page errors.
