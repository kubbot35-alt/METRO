import * as THREE from 'three';
import {
  createWarsawCityscapeCore,
  createWarsawStreetscapeRig,
  createWarsawSurfacePbrSuite,
  type IWarsawCityscapeCoreRig,
  type IWarsawStreetscapeRig,
} from '../../../core';
import type { StreetDetailDensityId } from '../../../domain/types';
import {
  LINE_9_STOPS,
  LINE_9_TOTAL_DISTANCE_M,
  LINE_17_STOPS,
  LINE_17_TOTAL_DISTANCE_M,
  sampleTramRouteSpline,
  type TramLineId,
} from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

export interface ITrackAndCatenaryRig {
  readonly group: THREE.Group;
  setLine(lineId: TramLineId): void;
  setWetness(isRain: boolean, isWinter: boolean): void;
  setNightMode(isNight: boolean): void;
  setDetailDensity(density: StreetDetailDensityId): void;
  update(dtSec: number, isNight: boolean): void;
  dispose(): void;
}

/**
 * Builds a continuous UV-mapped ribbon mesh following the tram spline without seams or Z-fighting.
 */
function buildSplineRibbonGeometry(
  totalLengthM: number,
  stepM: number,
  lineId: TramLineId,
  centerOffsetM: number,
  widthM: number,
  yOffsetM: number,
  vMetersPerRepeat: number,
  sFrom = 0,
  sTo = totalLengthM,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfW = widthM * 0.5;
  const start = Math.max(0, sFrom);
  const end = Math.min(totalLengthM, sTo);
  const steps = Math.max(2, Math.ceil((end - start) / stepM));

  for (let i = 0; i <= steps; i += 1) {
    const s = start + ((end - start) * i) / steps;
    const smp = sampleTramRouteSpline(s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);

    const latL = centerOffsetM - halfW;
    const latR = centerOffsetM + halfW;
    const lx = smp.x + cosY * latL;
    const lz = smp.z - sinY * latL;
    const rx = smp.x + cosY * latR;
    const rz = smp.z - sinY * latR;
    const y = smp.y + yOffsetM;

    positions.push(lx, y, lz, rx, y, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    const v = (s - start) / vMetersPerRepeat;
    uvs.push(0, v, 1, v);

    if (i < steps) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds the 2026 AAA Tramway Corridor for BOTH Line 9 & Line 17:
 * - Continuous 1024px PBR asphalt carriageways, Warsaw green sedum tramway trackbed,
 *   Most Poniatowskiego concrete viaduct deck, grooved steel rails, overhead 600V DC catenary
 * - Natural Warsaw urban grass/earth terrain (zero flat gray void!)
 * - Dense 2-tier Warsaw cityscape + 320+ multi-lobe natural trees & hedges
 * - Streetscape sidewalks, curbs, street lamps, and pedestrians
 */
export function createTrackAndCatenaryRig(
  detailDensity: StreetDetailDensityId = 'high',
  maxAnisotropy = 8,
): ITrackAndCatenaryRig {
  const group = new THREE.Group();
  const pbr = createWarsawSurfacePbrSuite('trams', maxAnisotropy);

  // Materials with real shadow receiving & wet/winter PBR response
  const terrainMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.terrain.albedo,
      roughnessMap: pbr.terrain.roughnessMap,
      bumpMap: pbr.terrain.bumpMap,
      bumpScale: 0.08,
      roughness: 0.96,
      metalness: 0.02,
    }),
    'material',
    'tram-pbr-terrain',
  );
  const asphaltMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.asphalt.albedo,
      roughnessMap: pbr.asphalt.roughnessMap,
      bumpMap: pbr.asphalt.bumpMap,
      bumpScale: 0.04,
      roughness: 0.9,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    'material',
    'tram-pbr-asphalt',
  );
  const sedumMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.sedumTrack.albedo,
      roughnessMap: pbr.sedumTrack.roughnessMap,
      bumpMap: pbr.sedumTrack.bumpMap,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    'material',
    'tram-pbr-sedum',
  );
  const bridgeDeckMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.bridgeDeck.albedo,
      roughnessMap: pbr.bridgeDeck.roughnessMap,
      bumpMap: pbr.bridgeDeck.bumpMap,
      bumpScale: 0.04,
      roughness: 0.85,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    'material',
    'tram-pbr-bridge',
  );
  const railMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xb8c4d0, roughness: 0.24, metalness: 0.88 }),
    'material',
    'tram-rail-steel',
  );
  const poleMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.46, metalness: 0.62 }),
    'material',
    'tram-catenary-pole',
  );
  const wireMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 }),
    'material',
    'tram-catenary-wire',
  );

  // Expansive natural Warsaw urban grass/park ground plane (kills empty gray void!)
  const terrainGeo = registerTramVram(new THREE.PlaneGeometry(1800, 4800), 'geometry', 'tram-terrain-geo');
  terrainGeo.rotateX(-Math.PI * 0.5);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(0, -0.32, -1650);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Helper to construct complete line-specific trackbed, rails, catenary, streetscape & cityscape
  const buildCorridor = (lineId: TramLineId): {
    readonly container: THREE.Group;
    readonly cityscape: IWarsawCityscapeCoreRig;
    readonly streetscape: IWarsawStreetscapeRig;
  } => {
    const container = new THREE.Group();
    container.name = `tram-corridor-${lineId}`;
    const totalLen = lineId === '17' ? LINE_17_TOTAL_DISTANCE_M : LINE_9_TOTAL_DISTANCE_M;
    const stops = lineId === '17' ? LINE_17_STOPS : LINE_9_STOPS;

    // 1. Flanking PBR Asphalt Roadways (Left & Right 7.2m wide 2-lane carriageways)
    for (const side of [-1, 1] as const) {
      const roadGeo = registerTramVram(
        buildSplineRibbonGeometry(totalLen, 10, lineId, side * 6.8, 7.2, 0.01, 18),
        'geometry',
        `tram-road-${lineId}-${side}`,
      );
      const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
      roadMesh.receiveShadow = true;
      container.add(roadMesh);
    }

    // 2. Center Warsaw Green Sedum Tramway Trackbed (and Most Poniatowskiego viaduct deck on Line 9)
    if (lineId === '9') {
      const sedumWest = new THREE.Mesh(
        registerTramVram(
          buildSplineRibbonGeometry(totalLen, 10, '9', 0, 6.2, 0.025, 10, 0, 1645),
          'geometry',
          'tram-sedum-9-w',
        ),
        sedumMat,
      );
      const bridgeMid = new THREE.Mesh(
        registerTramVram(
          buildSplineRibbonGeometry(totalLen, 8, '9', 0, 19.6, 0.03, 12, 1635, 2175),
          'geometry',
          'tram-bridge-9',
        ),
        bridgeDeckMat,
      );
      const sedumEast = new THREE.Mesh(
        registerTramVram(
          buildSplineRibbonGeometry(totalLen, 10, '9', 0, 6.2, 0.025, 10, 2165, totalLen),
          'geometry',
          'tram-sedum-9-e',
        ),
        sedumMat,
      );
      sedumWest.receiveShadow = true;
      bridgeMid.receiveShadow = true;
      sedumEast.receiveShadow = true;
      container.add(sedumWest, bridgeMid, sedumEast);
    } else {
      const sedum17 = new THREE.Mesh(
        registerTramVram(
          buildSplineRibbonGeometry(totalLen, 10, '17', 0, 6.2, 0.025, 10),
          'geometry',
          'tram-sedum-17',
        ),
        sedumMat,
      );
      sedum17.receiveShadow = true;
      container.add(sedum17);
    }

    // 3. Grooved Steel Rails (4 rails: active track ±0.7175m + oncoming track -3.2m ±0.7175m)
    const railOffsets = [-0.7175, 0.7175, -3.2 - 0.7175, -3.2 + 0.7175];
    for (let rIdx = 0; rIdx < railOffsets.length; rIdx += 1) {
      const railGeo = registerTramVram(
        buildSplineRibbonGeometry(totalLen, 10, lineId, railOffsets[rIdx], 0.095, 0.068, 4),
        'geometry',
        `tram-rail-${lineId}-${rIdx}`,
      );
      const railMesh = new THREE.Mesh(railGeo, railMat);
      railMesh.receiveShadow = true;
      container.add(railMesh);
    }

    // 4. Overhead 600V DC Contact Wire & Messenger Wire (continuous TubeGeometry)
    const contactPts: THREE.Vector3[] = [];
    const messengerPts: THREE.Vector3[] = [];
    for (let s = 0; s <= totalLen; s += 20) {
      const smp = sampleTramRouteSpline(s, lineId);
      contactPts.push(new THREE.Vector3(smp.x, smp.y + 5.38, smp.z));
      messengerPts.push(new THREE.Vector3(smp.x, smp.y + 6.08, smp.z));
    }
    const contactCurve = new THREE.CatmullRomCurve3(contactPts);
    const messengerCurve = new THREE.CatmullRomCurve3(messengerPts);
    const contactWire = new THREE.Mesh(
      registerTramVram(new THREE.TubeGeometry(contactCurve, 180, 0.016, 5, false), 'geometry', `tram-cwire-${lineId}`),
      wireMat,
    );
    const messengerWire = new THREE.Mesh(
      registerTramVram(new THREE.TubeGeometry(messengerCurve, 140, 0.013, 5, false), 'geometry', `tram-mwire-${lineId}`),
      wireMat,
    );
    container.add(contactWire, messengerWire);

    // 5. Overhead Catenary Steel Masts & Cantilever Arms (InstancedMesh, frustumCulled = false, castShadow = true)
    const mastSpacing = 34;
    const mastCount = Math.floor(totalLen / mastSpacing);
    const mastGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 8), 'geometry', `tram-mast-${lineId}`);
    const armGeo = createRoundedPanelGeometry(4.4, 0.09, 0.09, 0.02, 0.008);
    const mastInst = new THREE.InstancedMesh(mastGeo, poleMat, mastCount);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, mastCount);
    mastInst.frustumCulled = false;
    armInst.frustumCulled = false;
    mastInst.castShadow = true;
    mastInst.receiveShadow = true;
    armInst.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < mastCount; i += 1) {
      const s = i * mastSpacing + 14;
      const smp = sampleTramRouteSpline(s, lineId);
      const cosY = Math.cos(smp.yawRad);
      const sinY = Math.sin(smp.yawRad);

      dummy.position.set(smp.x + cosY * -3.85, smp.y + 3.6, smp.z - sinY * -3.85);
      dummy.rotation.set(0, smp.yawRad, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mastInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(smp.x + cosY * -1.7, smp.y + 5.72, smp.z - sinY * -1.7);
      dummy.rotation.set(0, smp.yawRad, 0);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);
    }
    mastInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    container.add(mastInst, armInst);

    // 6. Warsaw Sidewalks, Granite Curbs, Lamps & Pedestrians
    const streetscape = createWarsawStreetscapeRig({
      moduleTag: 'trams',
      corridorName: lineId === '17' ? 'Linia 17 (Wołoska / al. Niepodległości)' : 'Linia 9 (Al. Jerozolimskie)',
      totalLengthM: totalLen,
      roadHalfWidthM: 10.5,
      sidewalkStyle: lineId === '9' ? 'royal_granite' : 'paving_slabs',
      hasCycleLane: lineId === '17',
      isHistoricZone: lineId === '9',
      detailDensity,
      stopMarkers: stops.map((st) => ({ sM: st.distanceM, namePl: st.namePl })),
      getPoseAtS: (sM: number) => {
        const smp = sampleTramRouteSpline(sM, lineId);
        return { x: smp.x, y: smp.y, z: smp.z, yawRad: smp.yawRad };
      },
    });
    container.add(streetscape.group);

    // 7. Dense 2-Tier 2026 Warsaw Cityscape + 320+ Smooth Multi-Lobe Natural Trees & Hedges
    const cityscape = createWarsawCityscapeCore({
      moduleTag: 'trams',
      profile: lineId === '17' ? 'line_17' : 'line_9',
      totalLengthM: totalLen,
      sampleSpline: (sM) => sampleTramRouteSpline(sM, lineId),
      stops,
      clearZones: lineId === '9' ? [{ side: 0, fromM: 1625, toM: 2175 }] : [],
      baseSetbackM: 17.8,
      treeLateralM: 14.5,
      maxAnisotropy,
    });
    container.add(cityscape.group);

    return { container, cityscape, streetscape };
  };

  const corridor9 = buildCorridor('9');
  const corridor17 = buildCorridor('17');
  corridor17.container.visible = false;
  group.add(corridor9.container, corridor17.container);

  let activeLine: TramLineId = '9';

  return {
    group,
    setLine(lineId: TramLineId): void {
      if (lineId === activeLine) return;
      activeLine = lineId;
      corridor9.container.visible = lineId === '9';
      corridor17.container.visible = lineId === '17';
    },
    setWetness(isRain: boolean, isWinter: boolean): void {
      asphaltMat.roughness = isRain ? 0.34 : isWinter ? 0.62 : 0.9;
      asphaltMat.color.setHex(isWinter ? 0xcfd9e3 : isRain ? 0xc6ced8 : 0xffffff);
      bridgeDeckMat.roughness = isRain ? 0.36 : 0.85;
      sedumMat.color.setHex(isWinter ? 0xd9e3ec : 0xffffff);
      terrainMat.color.setHex(isWinter ? 0xdde6ef : 0xffffff);
      corridor9.cityscape.setWinterMode(isWinter);
      corridor17.cityscape.setWinterMode(isWinter);
    },
    setNightMode(isNight: boolean): void {
      corridor9.cityscape.setNightMode(isNight);
      corridor17.cityscape.setNightMode(isNight);
    },
    setDetailDensity(density: StreetDetailDensityId): void {
      corridor9.streetscape.setDetailDensity(density);
      corridor17.streetscape.setDetailDensity(density);
    },
    update(dtSec: number, isNight: boolean): void {
      if (activeLine === '9') corridor9.streetscape.update(dtSec, isNight);
      else corridor17.streetscape.update(dtSec, isNight);
    },
    dispose(): void {
      corridor9.streetscape.dispose();
      corridor17.streetscape.dispose();
      corridor9.cityscape.dispose();
      corridor17.cityscape.dispose();
    },
  };
}
