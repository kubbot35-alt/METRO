import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createOsm3dMaterialPalette, registerOsmResource } from './osm3dTexturesAndMaterials';
import type {
  IOsm3DWorldBuildOptions,
  IOsm3DWorldRig,
  IOsmCorridorStats,
  IOsmGeoJsonCollection,
  IOsmGeoJsonFeature,
  IWorldPoint2D,
  WtpCorridorId,
} from './osmMapTypes';
import {
  computeOsmCorridorStats,
  getDefaultWarsawCorridorGeoJson,
  MAX_CORRIDOR_BUILDINGS,
} from './warsawDefaultGeoJson';
import { warsawGpsToCorridorLocal } from './WarsawGeoProjection';

// Deterministic vertical layering to eliminate Z-fighting at intersections
export const OSM_LAYER_Y_OFFSET = {
  water_park: -0.04,
  residential: 0.0,
  secondary: 0.015,
  primary: 0.03,
  tram: 0.045,
} as const;

export function buildRibbonBufferGeometry(
  points: readonly IWorldPoint2D[],
  widthM: number,
  yOffsetM: number,
  getElevation: (x: number, z: number) => number,
): THREE.BufferGeometry | null {
  if (points.length < 2) return null;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = widthM * 0.5;
  let runningLen = 0;

  for (let i = 0; i < points.length; i += 1) {
    const curr = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    if (i > 0) {
      runningLen += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const nx = -dz / len;
    const nz = dx / len;

    const lx = curr.x - nx * halfW;
    const lz = curr.z - nz * halfW;
    const rx = curr.x + nx * halfW;
    const rz = curr.z + nz * halfW;
    const y = getElevation(curr.x, curr.z) + yOffsetM;

    positions.push(lx, y, lz, rx, y, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    const vCoord = runningLen / 18;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < points.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeBoundingSphere();
  return geom;
}

function resolveBuildingHeightM(feature: IOsmGeoJsonFeature, areaM2: number): number {
  const p = feature.properties;
  if (typeof p.height === 'number' && p.height >= 3) return Math.min(140, p.height);
  if (typeof p['building:levels'] === 'number' && p['building:levels'] >= 1) {
    return Math.min(140, p['building:levels'] * 3.2);
  }
  return Math.max(9.6, Math.min(48, 11 + (Math.round(areaM2) % 24)));
}

function buildSingleExtrudedBuilding(
  corridorId: WtpCorridorId,
  feature: IOsmGeoJsonFeature,
  getElevation: (x: number, z: number) => number,
): {
  readonly bodyGeom: THREE.BufferGeometry;
  readonly roofGeom: THREE.BufferGeometry;
  readonly isGlass: boolean;
} | null {
  if (feature.geometry.type !== 'Polygon') return null;
  const ring = feature.geometry.coordinates[0];
  if (!ring || ring.length < 3) return null;

  const localPts = ring.map((c) => warsawGpsToCorridorLocal(corridorId, c[1], c[0]));
  const shape = new THREE.Shape();
  let sumX = 0;
  let sumZ = 0;
  localPts.forEach((pt, idx) => {
    sumX += pt.x;
    sumZ += pt.z;
    if (idx === 0) shape.moveTo(pt.x, -pt.z);
    else shape.lineTo(pt.x, -pt.z);
  });
  const cx = sumX / localPts.length;
  const cz = sumZ / localPts.length;
  const approxArea = Math.abs(
    (localPts[1].x - localPts[0].x) * (localPts[2].z - localPts[0].z),
  );
  const heightM = resolveBuildingHeightM(feature, approxArea);
  const groundY = getElevation(cx, cz);

  const bodyGeom = new THREE.ExtrudeGeometry(shape, {
    depth: heightM,
    bevelEnabled: false,
  });
  bodyGeom.rotateX(-Math.PI / 2);
  bodyGeom.translate(0, groundY, 0);

  const roofGeom = new THREE.ShapeGeometry(shape);
  roofGeom.rotateX(-Math.PI / 2);
  roofGeom.translate(0, groundY + heightM + 0.02, 0);

  const isGlass =
    feature.properties.building === 'office' ||
    feature.properties.building === 'commercial' ||
    heightM >= 28;
  return { bodyGeom, roofGeom, isGlass };
}

export function createOsm3DWorldRig(options: IOsm3DWorldBuildOptions): IOsm3DWorldRig {
  const {
    corridorId,
    moduleTag,
    getElevation = () => 0,
    maxBuildings = MAX_CORRIDOR_BUILDINGS,
  } = options;
  const group = new THREE.Group();
  group.name = `osm-3d-world-${corridorId}`;
  const palette = createOsm3dMaterialPalette(moduleTag);
  const activeGeometries: THREE.BufferGeometry[] = [];

  function clearActiveGeometries(): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    while (activeGeometries.length > 0) {
      const g = activeGeometries.pop();
      g?.dispose();
    }
  }

  function registerGeom(g: THREE.BufferGeometry): THREE.BufferGeometry {
    activeGeometries.push(g);
    return registerOsmResource(moduleTag, 'geometry', 'osm-geom', g);
  }

  let currentStats: IOsmCorridorStats = computeOsmCorridorStats(
    corridorId,
    getDefaultWarsawCorridorGeoJson(corridorId),
    'Warszawa OSM Built-in v2.0',
    false,
  );

  function rebuildFromCollection(
    collection: IOsmGeoJsonCollection,
    isCustom: boolean,
    sourceLabel: string,
  ): IOsmCorridorStats {
    clearActiveGeometries();

    const glassGeoms: THREE.BufferGeometry[] = [];
    const masonryGeoms: THREE.BufferGeometry[] = [];
    const roofGeoms: THREE.BufferGeometry[] = [];
    let buildingCount = 0;

    for (const feature of collection.features) {
      const props = feature.properties ?? {};
      if (feature.geometry.type === 'LineString' && (props.highway || props.railway === 'tram')) {
        // Skip the main longitudinal spline track/road if it overlaps our high-detail spline mesh at x=0
        if (props.id?.endsWith('-arterial-road') || props.id?.endsWith('-tram-rails')) continue;
        const pts = feature.geometry.coordinates.map((c) =>
          warsawGpsToCorridorLocal(corridorId, c[1], c[0]),
        );
        const isTram = props.railway === 'tram';
        const isPrimary = props.highway === 'primary' || props.highway === 'bus_guideway';
        const isSecondary = props.highway === 'secondary' || props.highway === 'tertiary';
        const widthM = isTram ? 3.2 : isPrimary ? 11.5 : isSecondary ? 8.5 : 6.2;
        const yOff = isTram
          ? OSM_LAYER_Y_OFFSET.tram
          : isPrimary
            ? OSM_LAYER_Y_OFFSET.primary
            : isSecondary
              ? OSM_LAYER_Y_OFFSET.secondary
              : OSM_LAYER_Y_OFFSET.residential;
        const mat = isTram
          ? palette.tramTrackMat
          : isPrimary
            ? palette.primaryRoadMat
            : isSecondary
              ? palette.secondaryRoadMat
              : palette.residentialRoadMat;
        const ribbon = buildRibbonBufferGeometry(pts, widthM, yOff, getElevation);
        if (ribbon) {
          const m = new THREE.Mesh(registerGeom(ribbon), mat);
          m.receiveShadow = true;
          group.add(m);
        }
        if (!isTram && (isPrimary || isSecondary)) {
          const sidewalkRibbon = buildRibbonBufferGeometry(pts, widthM + 4.4, yOff - 0.012, getElevation);
          if (sidewalkRibbon) {
            const sm = new THREE.Mesh(registerGeom(sidewalkRibbon), palette.sidewalkRibbonMat);
            sm.receiveShadow = true;
            group.add(sm);
          }
        }
      } else if (feature.geometry.type === 'Polygon' && props.building && buildingCount < maxBuildings) {
        const res = buildSingleExtrudedBuilding(corridorId, feature, getElevation);
        if (res) {
          buildingCount += 1;
          if (res.isGlass) glassGeoms.push(res.bodyGeom);
          else masonryGeoms.push(res.bodyGeom);
          roofGeoms.push(res.roofGeom);
        }
      } else if (
        feature.geometry.type === 'Polygon' &&
        (props.natural === 'water' || props.leisure === 'park' || props.landuse === 'grass')
      ) {
        const ring = feature.geometry.coordinates[0];
        if (ring && ring.length >= 3) {
          const shape = new THREE.Shape();
          ring.forEach((c, idx) => {
            const pt = warsawGpsToCorridorLocal(corridorId, c[1], c[0]);
            if (idx === 0) shape.moveTo(pt.x, -pt.z);
            else shape.lineTo(pt.x, -pt.z);
          });
          const polyGeom = new THREE.ShapeGeometry(shape);
          polyGeom.rotateX(-Math.PI / 2);
          polyGeom.translate(0, OSM_LAYER_Y_OFFSET.water_park, 0);
          const mat = props.natural === 'water' ? palette.waterMat : palette.parkMat;
          const pm = new THREE.Mesh(registerGeom(polyGeom), mat);
          pm.receiveShadow = true;
          group.add(pm);
        }
      }
    }

    // Batch ALL buildings into at most 3 merged meshes (1: glass towers, 2: masonry tenements/blocks, 3: roofs)
    if (glassGeoms.length > 0) {
      const mergedGlass = mergeGeometries(glassGeoms, false);
      glassGeoms.forEach((g) => g.dispose());
      if (mergedGlass) {
        const mesh = new THREE.Mesh(registerGeom(mergedGlass), palette.glassBuildingMat);
        mesh.name = 'osm-batched-glass-buildings';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    if (masonryGeoms.length > 0) {
      const mergedMasonry = mergeGeometries(masonryGeoms, false);
      masonryGeoms.forEach((g) => g.dispose());
      if (mergedMasonry) {
        const mesh = new THREE.Mesh(registerGeom(mergedMasonry), palette.masonryBuildingMat);
        mesh.name = 'osm-batched-masonry-buildings';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    if (roofGeoms.length > 0) {
      const mergedRoofs = mergeGeometries(roofGeoms, false);
      roofGeoms.forEach((g) => g.dispose());
      if (mergedRoofs) {
        const mesh = new THREE.Mesh(registerGeom(mergedRoofs), palette.roofMat);
        mesh.name = 'osm-batched-building-roofs';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }

    currentStats = computeOsmCorridorStats(corridorId, collection, sourceLabel, isCustom, 0);
    return currentStats;
  }

  rebuildFromCollection(
    getDefaultWarsawCorridorGeoJson(corridorId),
    false,
    'Warszawa OSM Built-in v2.0',
  );

  return {
    group,
    get stats() {
      return currentStats;
    },
    setNightMode(isNight: boolean): void {
      palette.setNightMode(isNight);
    },
    rebuildFromCollection,
    dispose(): void {
      clearActiveGeometries();
    },
  };
}
