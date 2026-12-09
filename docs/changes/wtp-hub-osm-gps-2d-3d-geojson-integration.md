# WTP Hub v2.0 — Integracja OpenStreetMap (GPS 2D + Konwerter Lokalnego GeoJSON na Drogi, Tory i Budynki 3D)

## Zakres Zmian
1. **Wspólny Układ Współrzędnych Warszawy i Silnik Mapy 2D OpenStreetMap (`src/core/map/`)**:
   - `WarsawGeoProjection.ts`: lokalna projekcja płaszczyzny stycznej (`originLat = 52.2318`, `originLon = 21.0060`) z konwersją `latLonToWorld(lat, lon)` ↔ `worldToLatLon(x, z)` w skali `1 jednostka Three.js = 1 metr` oraz odwzorowaniem korytarzy linii `9`, `17`, `175`, `179` na rzeczywiste współrzędne GPS ulic Warszawy.
   - `OsmTileMap.tsx` i `osmCanvasPainter.ts`: lekki, natywny renderer `<canvas>` kafelków XYZ (`Carto Dark`, `Klasyczny OpenStreetMap`) z cache obrazków w pamięci, wymaganą atrybucją `© OpenStreetMap contributors` oraz w 100% bezpiecznym wektorowym trybem **Offline Fallback** rysującym siatkę ulic, Wisłę, budynki i trasy bezpośrednio z lokalnego GeoJSON.
   - `OsmCabinGpsWidget.tsx`: pokładowy terminal nawigacji GPS (`heading-up`, odświeżany maksymalnie z częstotliwością **10 Hz** poza pętlą 3D) w kabinach tramwajów i autobusów oraz na Drugim Ekranie (`?mode=companion`).
   - `WtpNetworkMapPanel.tsx`: przełącznik **„SCHEMAT WTP” ↔ „MAPA OPENSTREETMAP”** w Centrali Ruchu WTP Hub.

2. **Konwerter Lokalnego GeoJSON → Drogi, Tory i Budynki 3D (`src/core/map/OsmGeoJsonBuilder.ts`, `osm3dTexturesAndMaterials.ts`)**:
   - Generator ciągłych wstęg `BufferGeometry` z obiektów `LineString` (`highway=*`, `railway=tram`) z profilem wysokościowym `getElevation(x, z)` (Most Poniatowskiego, skarpa warszawska) oraz deterministycznym warstwowaniem wysokości `Y` (`residential: +0.00m`, `secondary: +0.015m`, `primary: +0.03m`, `tram: +0.045m`) i `polygonOffset` eliminującym Z-fighting na skrzyżowaniach.
   - Wytłaczanie obrysów budynków `Polygon` (`building=*`) przez `THREE.ExtrudeGeometry` (`bevelEnabled: false`) i łączenie wszystkich budynków w maksymalnie **3 zbiorcze siatki przez `mergeGeometries`** (biurowce szklane, kamienice/bloki mieszkalne, dachy) z proceduralnymi teksturami PBR 1024px (`CanvasTexture`) i nocną mapą `emissiveMap`.
   - Pełna rejestracja geometrii, materiałów i tekstur w `coreAssetRegistry` i zwalnianie pamięci VRAM przy `.dispose()`.

3. **Wbudowane Korytarze Warszawy i Importer `.geojson` w IndexedDB (`warsawDefaultGeoJson.ts`, `osmIndexedDbStore.ts`, `OsmGeoJsonImporterWidget.tsx`)**:
   - Wbudowane korytarze Offline dla tras `9`, `17`, `175` i `179`.
   - Panel Drag & Drop dla plików `.geojson` z Overpass Turbo zapisywanych w `IndexedDB` (`wtp_warszawa_osm_maps`) z limitem bezpieczeństwa `2500` budynków i przyciskiem powrotu do domyślnej mapy Warszawy.
