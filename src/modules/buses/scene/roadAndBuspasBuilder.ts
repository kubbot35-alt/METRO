import * as THREE from 'three';
import {
  createWarsawStreetscapeRig,
  type IWarsawStreetscapeRig,
} from '../../../core';
import type { StreetDetailDensityId } from '../../../domain/types';
import {
  LINE_175_CHARGER_ZONES,
  LINE_175_STOPS,
  LINE_175_TOTAL_DISTANCE_M,
  LINE_179_CHARGER_ZONES,
  LINE_179_STOPS,
  LINE_179_TOTAL_DISTANCE_M,
  LINE_N37_CHARGER_ZONES,
  LINE_N37_STOPS,
  LINE_N37_TOTAL_DISTANCE_M,
  sampleBusRouteSpline,
  sampleLine175Spline,
  type BusLineId,
} from '../routes';
import { createBusRoundedGeometry, registerBusVram } from '../vehicles/busVehicleAssets';
import { createWarsawCityscapeRig, type IWarsawCityscapeRig } from './warsawCityscapeBuilder';
import { createWarsawRoadAndTerrainTextures } from './warsawRoadAndTerrainTextures';

export interface IRoadAndBuspasRig {
  readonly group: THREE.Group;
  setLine(lineId: BusLineId): void;
  setWetness(isRain: boolean, isWinter?: boolean): void;
  setDetailDensity(density: StreetDetailDensityId): void;
  update(dtSec: number, isNight: boolean): void;
  dispose(): void;
}

/**
 * Builds a continuous UV-mapped road carriageway ribbon along a bus route spline.
 * U spans [0..1] across the width (aligning curb gutter AO, wheel ruts, and lane markings);
 * V tiles every `tileLengthM` meters along the travel direction.
 */
function buildRoadSurfaceRibbon(
  lineId: BusLineId,
  startS: number,
  endS: number,
  widthM: number,
  yOffsetM: number,
  tileLengthM: number,
  lateralOffsetFn?: (s: number) => number,
  predicate?: (s: number) => boolean,
): THREE.BufferGeometry | null {
  const stepM = 6;
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const halfW = widthM * 0.5;
  let vertBase = 0;

  let inRun = false;
  for (let s = startS; s <= endS; s += stepM) {
    const active = predicate ? predicate(s) : true;
    if (!active) {
      inRun = false;
      continue;
    }
    const smp = sampleBusRouteSpline(s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const lat = lateralOffsetFn ? lateralOffsetFn(s) : 0;

    const lx = smp.x + cosY * (lat - halfW);
    const lz = smp.z - sinY * (lat - halfW);
    const rx = smp.x + cosY * (lat + halfW);
    const rz = smp.z - sinY * (lat + halfW);
    const y = smp.y + yOffsetM;

    pos.push(lx, y, lz, rx, y, rz);
    norm.push(0, 1, 0, 0, 1, 0);
    const vCoord = s / tileLengthM;
    uv.push(0, vCoord, 1, vCoord);

    if (inRun) {
      const prev = vertBase - 2;
      idx.push(prev, prev + 1, vertBase, prev + 1, vertBase + 1, vertBase);
    }
    vertBase += 2;
    inRun = true;
  }

  if (idx.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeBoundingSphere();
  return geom;
}

export function createRoadAndBuspasRig(
  initialDensity: StreetDetailDensityId = 'high',
  maxAnisotropy = 8,
): IRoadAndBuspasRig {
  const group = new THREE.Group();
  const line175Group = new THREE.Group();
  const line179Group = new THREE.Group();
  const lineN37Group = new THREE.Group();
  line179Group.visible = false;
  lineN37Group.visible = false;
  group.add(line175Group, line179Group, lineN37Group);

  const pbr = createWarsawRoadAndTerrainTextures(maxAnisotropy);

  const asphaltMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.asphalt.albedo,
      roughnessMap: pbr.asphalt.roughnessMap,
      bumpMap: pbr.asphalt.bumpMap,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.06,
    }),
    'material',
    'bus-asphalt',
  );
  const buspasRedMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.buspas.albedo,
      roughnessMap: pbr.buspas.roughnessMap,
      bumpMap: pbr.buspas.bumpMap,
      bumpScale: 0.014,
      roughness: 0.88,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    'material',
    'buspas-red',
  );
  const cobbleMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.cobble.albedo,
      roughnessMap: pbr.cobble.roughnessMap,
      bumpMap: pbr.cobble.bumpMap,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.08,
    }),
    'material',
    'royal-cobble-mat',
  );

  // Natural Warsaw Urban Grass & Earth Terrain (eliminates flat dark-grey void!)
  const groundGeo = registerBusVram(new THREE.PlaneGeometry(1100, 5600), 'geometry', 'bus-city-ground');
  groundGeo.rotateX(-Math.PI * 0.5);
  const groundMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.terrain.albedo,
      roughnessMap: pbr.terrain.roughnessMap,
      bumpMap: pbr.terrain.bumpMap,
      bumpScale: 0.02,
      roughness: 0.96,
      metalness: 0.02,
    }),
    'material',
    'bus-ground-mat',
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(0, -0.06, -1850);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // 1. Line 175 Continuous UV-mapped Asphalt, Royal Cobble & BUSPAS Ribbons
  const road175Asphalt = buildRoadSurfaceRibbon(
    '175',
    0,
    LINE_175_TOTAL_DISTANCE_M,
    14.2,
    0.02,
    18,
    undefined,
    (s) => sampleLine175Spline(s).surfaceType !== 'royal_route_cobble',
  );
  if (road175Asphalt) {
    const m = new THREE.Mesh(registerBusVram(road175Asphalt, 'geometry', 'road-175-asphalt'), asphaltMat);
    m.receiveShadow = true;
    line175Group.add(m);
  }

  const road175Cobble = buildRoadSurfaceRibbon(
    '175',
    0,
    LINE_175_TOTAL_DISTANCE_M,
    9.4,
    0.025,
    14,
    undefined,
    (s) => sampleLine175Spline(s).surfaceType === 'royal_route_cobble',
  );
  if (road175Cobble) {
    const m = new THREE.Mesh(registerBusVram(road175Cobble, 'geometry', 'road-175-cobble'), cobbleMat);
    m.receiveShadow = true;
    line175Group.add(m);
  }

  const buspas175 = buildRoadSurfaceRibbon(
    '175',
    0,
    LINE_175_TOTAL_DISTANCE_M,
    3.25,
    0.04,
    18,
    (s) => sampleLine175Spline(s).buspasLaneOffsetM,
    (s) => sampleLine175Spline(s).hasBuspas,
  );
  if (buspas175) {
    const m = new THREE.Mesh(registerBusVram(buspas175, 'geometry', 'road-175-buspas'), buspasRedMat);
    m.receiveShadow = true;
    line175Group.add(m);
  }

  // 2. Line 179 Ursynów / Al. KEN Continuous UV-mapped Asphalt Ribbon
  const road179Asphalt = buildRoadSurfaceRibbon(
    '179',
    0,
    LINE_179_TOTAL_DISTANCE_M,
    12.8,
    0.02,
    18,
  );
  if (road179Asphalt) {
    const m = new THREE.Mesh(registerBusVram(road179Asphalt, 'geometry', 'road-179-asphalt'), asphaltMat);
    m.receiveShadow = true;
    line179Group.add(m);
  }

  // 2b. Line N37 Night Corridor (Os. Kabaty -> Al. KEN -> Puławska -> Marszałkowska -> Dw. Centralny)
  const roadN37Asphalt = buildRoadSurfaceRibbon(
    'N37',
    0,
    LINE_N37_TOTAL_DISTANCE_M,
    13.4,
    0.02,
    18,
  );
  if (roadN37Asphalt) {
    const m = new THREE.Mesh(registerBusVram(roadN37Asphalt, 'geometry', 'road-n37-asphalt'), asphaltMat);
    m.receiveShadow = true;
    lineN37Group.add(m);
  }

  // 3. Authentic Warsaw Streetscape Rigs (raised +0.14m sidewalks, curb bevels, DDR cycle lanes, lamps, MSI signs, crosswalks, pedestrians)
  const streetscape175Rig: IWarsawStreetscapeRig = createWarsawStreetscapeRig({
    moduleTag: 'buses',
    corridorName: 'line_175',
    totalLengthM: LINE_175_TOTAL_DISTANCE_M,
    roadHalfWidthM: 7.1,
    sidewalkStyle: 'paving_slabs',
    hasCycleLane: false,
    isHistoricZone: true,
    detailDensity: initialDensity,
    msiSigns: [
      { streetPl: 'UL. ŻWIRKI I WIGURY', districtPl: 'WŁOCHY' },
      { streetPl: 'AL. ŻWIRKI I WIGURY', districtPl: 'OCHOTA' },
      { streetPl: 'AL. JEROZOLIMSKIE', districtPl: 'ŚRÓDMIEŚCIE' },
      { streetPl: 'KRAKOWSKIE PRZEDM.', districtPl: 'ŚRÓDMIEŚCIE' },
      { streetPl: 'PL. J. PIŁSUDSKIEGO', districtPl: 'ŚRÓDMIEŚCIE' },
    ],
    stopMarkers: LINE_175_STOPS.map((st) => ({ sM: st.distanceM, namePl: st.namePl })),
    getPoseAtS: (sM) => {
      const smp = sampleLine175Spline(sM);
      return { x: smp.x, y: smp.y, z: smp.z, yawRad: smp.yawRad };
    },
  });
  line175Group.add(streetscape175Rig.group);

  const streetscape179Rig: IWarsawStreetscapeRig = createWarsawStreetscapeRig({
    moduleTag: 'buses',
    corridorName: 'line_179',
    totalLengthM: LINE_179_TOTAL_DISTANCE_M,
    roadHalfWidthM: 6.4,
    sidewalkStyle: 'grey_pavers',
    hasCycleLane: true,
    isHistoricZone: false,
    detailDensity: initialDensity,
    msiSigns: [
      { streetPl: 'UL. J. P. WORONICZA', districtPl: 'MOKOTÓW' },
      { streetPl: 'UL. B. BARTÓKA', districtPl: 'URSYNÓW' },
      { streetPl: 'AL. KOMISJI ED. NAR.', districtPl: 'URSYNÓW' },
      { streetPl: 'AL. KOMISJI ED. NAR.', districtPl: 'URSYNÓW' },
      { streetPl: 'UL. ZARUBY · KABATY', districtPl: 'URSYNÓW' },
    ],
    stopMarkers: LINE_179_STOPS.map((st) => ({ sM: st.distanceM, namePl: st.namePl })),
    getPoseAtS: (sM) => {
      const smp = sampleBusRouteSpline(sM, '179');
      return { x: smp.x, y: smp.y, z: smp.z, yawRad: smp.yawRad };
    },
  });
  line179Group.add(streetscape179Rig.group);

  const streetscapeN37Rig: IWarsawStreetscapeRig = createWarsawStreetscapeRig({
    moduleTag: 'buses',
    corridorName: 'line_n37',
    totalLengthM: LINE_N37_TOTAL_DISTANCE_M,
    roadHalfWidthM: 6.7,
    sidewalkStyle: 'paving_slabs',
    hasCycleLane: true,
    isHistoricZone: false,
    detailDensity: initialDensity,
    msiSigns: [
      { streetPl: 'AL. KEN · KABATY', districtPl: 'URSYNÓW' },
      { streetPl: 'AL. WILANOWSKA', districtPl: 'MOKOTÓW' },
      { streetPl: 'UL. PUŁAWSKA', districtPl: 'MOKOTÓW' },
      { streetPl: 'UL. MARSZAŁKOWSKA', districtPl: 'ŚRÓDMIEŚCIE' },
      { streetPl: 'DWORZEC CENTRALNY', districtPl: 'ŚRÓDMIEŚCIE' },
    ],
    stopMarkers: LINE_N37_STOPS.map((st) => ({ sM: st.distanceM, namePl: st.namePl })),
    getPoseAtS: (sM) => {
      const smp = sampleBusRouteSpline(sM, 'N37');
      return { x: smp.x, y: smp.y, z: smp.z, yawRad: smp.yawRad };
    },
  });
  lineN37Group.add(streetscapeN37Rig.group);

  // 4. Dense 2-Tier Warsaw Cityscape & Multi-Lobe Natural Deciduous Trees / Hedges (Lines 175, 179 & N37)
  const cityscape175Rig: IWarsawCityscapeRig = createWarsawCityscapeRig('175', maxAnisotropy);
  const cityscape179Rig: IWarsawCityscapeRig = createWarsawCityscapeRig('179', maxAnisotropy);
  const cityscapeN37Rig: IWarsawCityscapeRig = createWarsawCityscapeRig('N37', maxAnisotropy);
  line175Group.add(cityscape175Rig.group);
  line179Group.add(cityscape179Rig.group);
  lineN37Group.add(cityscapeN37Rig.group);

  // 5. Sleek Realistic 450 kW MZA Pantograph Fast Chargers (slender anthracite steel masts + subtle bay line)
  const mastMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.42, metalness: 0.68 }),
    'material',
    'chg-mast',
  );
  const dockAccentMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x1e6b4f,
      emissive: 0x10b981,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.3,
    }),
    'material',
    'chg-dock-green',
  );
  const bayMarkMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x2d7a5e,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    'material',
    'chg-bay-mark',
  );

  const mastColGeo = registerBusVram(new THREE.CylinderGeometry(0.11, 0.14, 5.15, 12), 'geometry', 'chg-col');
  const mastArmGeo = createBusRoundedGeometry(2.45, 0.14, 0.28, 0.04, 0.015);
  const dockBayGeo = registerBusVram(new THREE.PlaneGeometry(2.7, 11.6), 'geometry', 'chg-bay-plane');
  dockBayGeo.rotateX(-Math.PI * 0.5);
  const hoodGeo = createBusRoundedGeometry(0.92, 0.12, 0.72, 0.03, 0.01);

  const buildChargerGroup = (
    targetGroup: THREE.Group,
    zones: readonly typeof LINE_175_CHARGER_ZONES[number][],
    lineId: BusLineId,
  ): void => {
    for (const zone of zones) {
      const smp = sampleBusRouteSpline(zone.centerS, lineId);
      const chgGroup = new THREE.Group();
      chgGroup.position.set(smp.x, smp.y, smp.z);
      chgGroup.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

      const dockBay = new THREE.Mesh(dockBayGeo, bayMarkMat);
      dockBay.position.set(zone.lateralOffsetM, 0.045, 0);
      dockBay.receiveShadow = true;

      const mastCol = new THREE.Mesh(mastColGeo, mastMat);
      mastCol.position.set(zone.lateralOffsetM + 2.35, 2.58, -2.0);
      mastCol.castShadow = true;
      mastCol.receiveShadow = true;

      const mastArm = new THREE.Mesh(mastArmGeo, mastMat);
      mastArm.position.set(zone.lateralOffsetM + 1.15, 5.02, -2.0);
      mastArm.castShadow = true;

      const hood = new THREE.Mesh(hoodGeo, dockAccentMat);
      hood.position.set(zone.lateralOffsetM + 0.08, 4.88, -2.0);
      hood.castShadow = true;

      chgGroup.add(dockBay, mastCol, mastArm, hood);
      targetGroup.add(chgGroup);
    }
  };

  buildChargerGroup(line175Group, LINE_175_CHARGER_ZONES, '175');
  buildChargerGroup(line179Group, LINE_179_CHARGER_ZONES, '179');
  buildChargerGroup(lineN37Group, LINE_N37_CHARGER_ZONES, 'N37');

  let activeLine: BusLineId = '175';
  let lastRain = false;
  let lastWinter = false;

  return {
    group,
    setLine(lineId: BusLineId): void {
      activeLine = lineId;
      line175Group.visible = lineId === '175';
      line179Group.visible = lineId === '179';
      lineN37Group.visible = lineId === 'N37';
    },
    setWetness(isRain: boolean, isWinter = false): void {
      lastRain = isRain;
      lastWinter = isWinter;
      asphaltMat.roughness = isRain || isWinter ? 0.34 : activeLine === 'N37' ? 0.56 : 0.92;
      asphaltMat.metalness = isRain || isWinter ? 0.24 : activeLine === 'N37' ? 0.16 : 0.06;
      asphaltMat.color.setHex(isWinter ? 0xdbe4ef : 0xffffff);
      cobbleMat.roughness = isRain || isWinter ? 0.38 : 0.86;
      groundMat.color.setHex(isWinter ? 0xe6edf5 : 0xffffff);
      cityscape175Rig.setWinterMode(isWinter);
      cityscape179Rig.setWinterMode(isWinter);
      cityscapeN37Rig.setWinterMode(isWinter);
      const wet01 = isWinter ? 0.85 : isRain ? 0.9 : activeLine === 'N37' ? 0.45 : 0;
      streetscape175Rig.setWetness(wet01);
      streetscape179Rig.setWetness(wet01);
      streetscapeN37Rig.setWetness(wet01);
    },
    setDetailDensity(density: StreetDetailDensityId): void {
      streetscape175Rig.setDetailDensity(density);
      streetscape179Rig.setDetailDensity(density);
      streetscapeN37Rig.setDetailDensity(density);
    },
    update(dtSec: number, isNight: boolean): void {
      // Subtle nocturnal damp-asphalt reflection sheen for Night Warsaw atmosphere
      if (!lastRain && !lastWinter) {
        asphaltMat.roughness = isNight ? 0.56 : 0.92;
        asphaltMat.metalness = isNight ? 0.16 : 0.06;
      }
      if (activeLine === '175') {
        streetscape175Rig.setNightMode(isNight);
        streetscape175Rig.update(dtSec, isNight);
        cityscape175Rig.setNightMode(isNight);
      } else if (activeLine === 'N37') {
        streetscapeN37Rig.setNightMode(isNight);
        streetscapeN37Rig.update(dtSec, isNight);
        cityscapeN37Rig.setNightMode(isNight);
      } else {
        streetscape179Rig.setNightMode(isNight);
        streetscape179Rig.update(dtSec, isNight);
        cityscape179Rig.setNightMode(isNight);
      }
    },
    dispose(): void {
      streetscape175Rig.dispose();
      streetscape179Rig.dispose();
      streetscapeN37Rig.dispose();
      cityscape175Rig.dispose();
      cityscape179Rig.dispose();
      cityscapeN37Rig.dispose();
    },
  };
}
