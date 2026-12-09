import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearCustomCorridorGeoJson,
  corridorLocalToWarsawGps,
  createOsm3DWorldRig,
  getDefaultWarsawCorridorGeoJson,
  latLonToWorld,
  loadCorridorGeoJson,
  OSM_LAYER_Y_OFFSET,
  resolveOsmStreetNameForCorridor,
  sanitizeAndCapOsmGeoJson,
  saveCustomCorridorGeoJson,
  WARSAW_ORIGIN_LAT,
  WARSAW_ORIGIN_LON,
  warsawGpsToCorridorLocal,
  worldToLatLon,
} from '../core';

test('WarsawGeoProjection: latLonToWorld and worldToLatLon roundtrip with 1 unit = 1 meter accuracy', () => {
  const originWorld = latLonToWorld(WARSAW_ORIGIN_LAT, WARSAW_ORIGIN_LON);
  assert.equal(originWorld.x, 0);
  assert.equal(originWorld.z, 0);

  const testWorld = { x: 420.5, z: -1350.25 };
  const gps = worldToLatLon(testWorld.x, testWorld.z);
  const back = latLonToWorld(gps.lat, gps.lon);
  assert.ok(Math.abs(back.x - testWorld.x) < 0.25, `Expected X close to ${testWorld.x}, got ${back.x}`);
  assert.ok(Math.abs(back.z - testWorld.z) < 0.25, `Expected Z close to ${testWorld.z}, got ${back.z}`);
});

test('WarsawGeoProjection: corridorLocalToWarsawGps and warsawGpsToCorridorLocal roundtrip for Line 9 & Line 175', () => {
  for (const corridorId of ['line_9', 'line_17', 'line_175', 'line_179'] as const) {
    const gps = corridorLocalToWarsawGps(corridorId, 18.5, -1420);
    const local = warsawGpsToCorridorLocal(corridorId, gps.lat, gps.lon);
    assert.ok(Math.abs(local.x - 18.5) < 0.35);
    assert.ok(Math.abs(local.z - -1420) < 0.35);
  }
  assert.equal(resolveOsmStreetNameForCorridor('line_9', 900), 'Aleje Jerozolimskie');
  assert.equal(resolveOsmStreetNameForCorridor('line_9', 1850), 'Most Poniatowskiego');
  assert.equal(resolveOsmStreetNameForCorridor('line_175', 900), 'Al. Żwirki i Wigury (BUSPAS)');
});

test('warsawDefaultGeoJson & OsmGeoJsonBuilder: builds 3-mesh batched 3D buildings and Z-layered roads', () => {
  assert.ok(OSM_LAYER_Y_OFFSET.residential < OSM_LAYER_Y_OFFSET.secondary);
  assert.ok(OSM_LAYER_Y_OFFSET.secondary < OSM_LAYER_Y_OFFSET.primary);
  assert.ok(OSM_LAYER_Y_OFFSET.primary < OSM_LAYER_Y_OFFSET.tram);

  const col9 = getDefaultWarsawCorridorGeoJson('line_9');
  assert.ok(col9.features.length > 40);

  const rig = createOsm3DWorldRig({
    corridorId: 'line_9',
    moduleTag: 'trams',
    getElevation: (_x, z) => (-z > 1600 && -z < 2200 ? 10.5 : 0),
  });
  assert.ok(rig.stats.streetCount >= 5);
  assert.ok(rig.stats.tramTrackCount >= 1);
  assert.ok(rig.stats.buildingCount >= 20);

  const glassMesh = rig.group.children.find((c) => c.name === 'osm-batched-glass-buildings');
  const masonryMesh = rig.group.children.find((c) => c.name === 'osm-batched-masonry-buildings');
  const roofsMesh = rig.group.children.find((c) => c.name === 'osm-batched-building-roofs');
  assert.ok(glassMesh, 'Expected batched glass buildings mesh');
  assert.ok(masonryMesh, 'Expected batched masonry buildings mesh');
  assert.ok(roofsMesh, 'Expected batched building roofs mesh');

  rig.setNightMode(true);
  rig.dispose();
  assert.equal(rig.group.children.length, 0);
});

test('osmIndexedDbStore: validates Overpass Turbo GeoJSON and caps buildings to max limit', async () => {
  const sampleFeatures = [];
  for (let i = 0; i < 30; i += 1) {
    sampleFeatures.push({
      type: 'Feature',
      properties: { building: 'apartments', 'building:levels': 5 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21.001, 52.221],
            [21.0015, 52.221],
            [21.0015, 52.2215],
            [21.001, 52.2215],
            [21.001, 52.221],
          ],
        ],
      },
    });
  }
  const rawJson = JSON.stringify({ type: 'FeatureCollection', features: sampleFeatures });
  const capped = sanitizeAndCapOsmGeoJson('line_17', rawJson, 12);
  assert.equal(capped.collection.features.length, 12);
  assert.equal(capped.truncatedBuildingsCount, 18);

  const savedStats = await saveCustomCorridorGeoJson('line_17', rawJson, 'Overpass Test', 15);
  assert.equal(savedStats.isCustomFromIndexedDb, true);
  assert.equal(savedStats.buildingCount, 15);

  const loaded = await loadCorridorGeoJson('line_17');
  assert.equal(loaded.stats.isCustomFromIndexedDb, true);
  assert.equal(loaded.stats.buildingCount, 15);

  const resetStats = await clearCustomCorridorGeoJson('line_17');
  assert.equal(resetStats.isCustomFromIndexedDb, false);
});
