# 4K / Ultra Realism Upgrade, 3D Visual Audit & Engine Stability Hardening

## Zakres zmian
Przeprowadzono kompleksową modernizację jakości obrazu (pod monitory Retina / 4K), pełny audyt błędów 3D (Z-fighting, kontakt kół z szynami, szczelina peronowa, frustum culling, kadrowanie kamery zewnętrznej) oraz wzmocnienie stabilności silnika fizyki i API przeglądarkowych — przy zachowaniu 100% istniejących funkcji, modeli pociągów (Škoda Varsovia, Siemens Inspiro, Seria 81), linii (M1, M2, Łącznica Świętokrzyska), trybów gry oraz pełnej lokalizacji PL/EN.

## 1. Kalibracja 4K, PBR, Bloom i Ekspozycja
- **`src/domain/graphicsCalibration.ts`**: czysty moduł domenowy definiujący stałe kalibracyjne (`CAMERA_NEAR_PLANE_M = 0.15`, `CAMERA_FAR_PLANE_M = 1200`, `RAIL_CROWN_HEIGHT_M = 0.22`, `MAX_SIMULATION_DT_SEC = 0.05`, `BLOOM_THRESHOLD = 0.92`, `BLOOM_STRENGTH_HIGH = 0.26`, `BLOOM_STRENGTH_ULTRA = 0.28`, `BLOOM_RADIUS = 0.35`, `SHADOW_BIAS = -0.0004`, `SHADOW_NORMAL_BIAS = 0.02`), detekcję domyślnego presetu pod sprzęt (`detectDefaultGraphicsQuality`), skalowanie DPR (`resolveEffectivePixelRatio`), adaptację ekspozycji tunel ↔ powierzchnia (`computeAdaptedExposure`) oraz kalibrację mgły tunelowej (`computeTunnelFogDensity`).
- **Ustawienia 4K / DPR**: dodano wybór skali rozdzielczości (`75% Wydajność`, `100% Full HD`, `Natywna / 4K` bez sztucznego przycinania `devicePixelRatio` na PC) w `SettingsGeneralGraphicsAndCamera.tsx`, `settingsPresets.ts` oraz `settingsService.ts`.
- **Viewport & Fullscreen Sync**: `webGlLifecycle.ts` nasłuchuje `ResizeObserver`, `window.resize`, `window.orientationchange` oraz `document.fullscreenchange`, natychmiast aktualizując `camera.aspect`, `renderer.setPixelRatio`, `renderer.setSize` i `composer.setSize` (z pełnym sprzątaniem w `dispose()`).
- **Tekstury HD + pełna anizotropia**: w `textureCanvasUtils.ts`, `canvasTextureFactory.ts`, `adTexturePool.ts`, `stationAndTunnelTextures.ts`, `trackSignTextures.ts`, `m2WallSupergraphicTexture.ts`, `platformClockDisplay.ts`, `pbrEnvironmentTextures.ts` i `pbrStationTextures.ts` włączono `generateMipmaps = true`, `LinearMipmapLinearFilter`, pełne `renderer.capabilities.getMaxAnisotropy()` oraz podniesiono rozdzielczość tablic SIP, zegarów, znaków W4, banerów reklamowych i supergrafik M2 do `1024px–2048px` (a map PBR do `512px`).
- **Cienie i adaptacja światła**: podniesiono mapę cieni kierunkowych do `2048×2048` (`shadow.bias = -0.0004`, `shadow.normalBias = 0.02`) oraz wprowadzono płynną adaptację `renderer.toneMappingExposure` przy wyjeździe na nasłonecznione STP Kabaty i zjeździe do tunelu.

## 2. Audyt 3D — Eliminacja glitchy i błędów geometrii
- **Styk kół z główką szyny**: ujednolicono wysokość posadowienia wszystkich trzech składów (Varsovia, Inspiro, Seria 81) na `Y = 0.22 m` (`RAIL_CROWN_HEIGHT_M`), dzięki czemu zestawy kołowe toczą się dokładnie po główce szyny.
- **Szczelina peronowa**: skorygowano krawędź peronu do `±1.48 m` w `stationHallPortals.ts` (~10 cm szczeliny względem pudła pociągu, z bezpiecznym zapasem dla odskokowych drzwi Inspiro).
- **Reklamy ścienne na stacjach wyspowych**: poprawiono współrzędne X banerów ściennych w `stationAdsBuilder.ts` (`3.1` / `-12.9`), eliminując unoszenie się reklam nad przeciwległym torem i przenikanie w ściany.
- **Zero Z-fighting**: zwiększono fizyczny dystans powierzchniowy (`>= 0.018–0.023 m`) oraz dodano `polygonOffset` dla pasów bezpieczeństwa, reklam backlit/DOOH, oznaczeń tunelowych, pasów malowania wagonów i wyświetlaczy kabinowych.
- **Frustum Culling**: wyłączono błędne znikanie rozległych obiektów `InstancedMesh` (`frustumCulled = false`) w pociągach, stacjach, schodach ruchomych i hali STP Kabaty.
- **Kamera zewnętrzna (`3`)**: ujednolicono kadrowanie pościgowe dla 6-wagonowych składów Inspiro, Serii 81 i Varsovii w `sceneCameraController.ts`.

## 3. Stabilność silnika i zero błędów konsoli
- **Twardy limit `dt <= 0.05 s`**: w `simulationFrameRunner.ts` zastosowano `clampSimulationDeltaSec`, dzięki czemu przełączenie karty przeglądarki nie powoduje teleportacji ani fałszywego hamowania SOP-2.
- **Ochrona API przeglądarki i CCTV**: dodano bezpieczne bloki `try/catch` oraz `try/finally` w `liveMirrorSystem.ts`, `speechAnnouncer.ts` i `gamepadController.ts` (ochrona przed `SecurityError` z `Permissions-Policy` w iframe oraz przed utratą kontekstu WebGL).

## 4. Testy
- Dodano testy jednostkowe `src/domain/graphicsCalibration.test.ts` weryfikujące stałe, skalowanie DPR, autodetekcję presetu, adaptację ekspozycji, kalibrację mgły, `dt <= 0.05 s` oraz sanitację ustawień.
