import * as THREE from 'three';
import {
  createWarsawStreetscapeRig,
  type IWarsawStreetscapeRig,
} from '../../../core';
import type { StreetDetailDensityId } from '../../../domain/types';
import {
  LINE_17_SECTION_INSULATORS,
  LINE_17_STOPS,
  LINE_17_TOTAL_DISTANCE_M,
  LINE_9_SECTION_INSULATORS,
  LINE_9_STOPS,
  LINE_9_TOTAL_DISTANCE_M,
  sampleTramRouteSpline,
  type ISectionInsulatorZone,
  type TramLineId,
} from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

/**
 * Runtime controller for both Line 9 and Line 17 Warsaw tram corridors, catenary poles,
 * section insulators, and raised Warsaw streetscape sidewalks.
 */
export interface ITrackAndCatenaryRig {
  readonly group: THREE.Group;
  setLine(lineId: TramLineId): void;
  setWetness(isRain: boolean, isWinter?: boolean): void;
  setDetailDensity(density: StreetDetailDensityId): void;
  update(dtSec: number, isNight: boolean): void;
  dispose(): void;
}

function buildTerminalLoopReturnRibbon(
  lineId: TramLineId,
  centerS: number,
  radiusX: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const baseSample = sampleTramRouteSpline(centerS, lineId);
  for (let i = 0; i <= 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const lx = baseSample.x + Math.cos(a) * radiusX - radiusX;
    const lz = baseSample.z + Math.sin(a) * 32;
    pts.push(new THREE.Vector3(lx, baseSample.y + 0.04, lz));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = registerTramVram(
    new THREE.TubeGeometry(curve, 48, 1.45, 6, true),
    'geometry',
    `loop-ribbon-${lineId}-${centerS}`,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.y = 0.08;
  return mesh;
}

interface ICorridorTrackAssets {
  readonly asphaltMat: THREE.MeshStandardMaterial;
  readonly sedumGreenMat: THREE.MeshStandardMaterial;
  readonly bridgeDeckMat: THREE.MeshStandardMaterial;
  readonly steelRailMat: THREE.MeshStandardMaterial;
  readonly poleMat: THREE.MeshStandardMaterial;
  readonly wireMat: THREE.MeshStandardMaterial;
  readonly insulatorMat: THREE.MeshStandardMaterial;
  readonly roadStripGeo: THREE.BufferGeometry;
  readonly trackStripGeo: THREE.BufferGeometry;
  readonly poleColumnGeo: THREE.BufferGeometry;
  readonly armBeamGeo: THREE.BufferGeometry;
  readonly insGeo: THREE.BufferGeometry;
}

function populateCorridorGroup(
  targetGroup: THREE.Group,
  lineId: TramLineId,
  totalDistM: number,
  insulators: readonly ISectionInsulatorZone[],
  assets: ICorridorTrackAssets,
  loopCenters: readonly { readonly s: number; readonly radius: number }[],
): void {
  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];
  const wirePts: THREE.Vector3[] = [];

  const segLen = 16;
  const segCount = Math.floor(totalDistM / segLen);

  for (let i = 0; i <= segCount; i += 1) {
    const s = Math.min(totalDistM, i * segLen);
    const sample = sampleTramRouteSpline(s, lineId);
    const cosY = Math.cos(sample.yawRad);
    const sinY = Math.sin(sample.yawRad);
    const rightX = cosY * 0.717;
    const rightZ = -sinY * 0.717;

    leftRailPts.push(new THREE.Vector3(sample.x - rightX, sample.y + 0.11, sample.z - rightZ));
    rightRailPts.push(new THREE.Vector3(sample.x + rightX, sample.y + 0.11, sample.z + rightZ));
    wirePts.push(new THREE.Vector3(sample.x, sample.y + sample.wireHeightM, sample.z));

    if (i < segCount) {
      const midSample = sampleTramRouteSpline(s + segLen * 0.5, lineId);
      const roadMesh = new THREE.Mesh(
        assets.roadStripGeo,
        midSample.surfaceType === 'bridge_viaduct' ? assets.bridgeDeckMat : assets.asphaltMat,
      );
      roadMesh.position.set(midSample.x, midSample.y - 0.02, midSample.z);
      roadMesh.rotation.set(midSample.pitchRad, midSample.yawRad, 0, 'YXZ');
      roadMesh.receiveShadow = true;
      targetGroup.add(roadMesh);

      const bedMat =
        midSample.surfaceType === 'ballast_green'
          ? assets.sedumGreenMat
          : midSample.surfaceType === 'bridge_viaduct'
            ? assets.bridgeDeckMat
            : assets.asphaltMat;
      const bedMesh = new THREE.Mesh(assets.trackStripGeo, bedMat);
      bedMesh.position.set(midSample.x, midSample.y + 0.01, midSample.z);
      bedMesh.rotation.set(midSample.pitchRad, midSample.yawRad, 0, 'YXZ');
      targetGroup.add(bedMesh);
    }
  }

  for (const lc of loopCenters) {
    targetGroup.add(buildTerminalLoopReturnRibbon(lineId, lc.s, lc.radius, assets.asphaltMat));
  }

  const leftRailGeo = registerTramVram(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRailPts), 360, 0.035, 6, false),
    'geometry',
    `rail-l-${lineId}`,
  );
  const rightRailGeo = registerTramVram(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRailPts), 360, 0.035, 6, false),
    'geometry',
    `rail-r-${lineId}`,
  );
  const contactWireGeo = registerTramVram(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 360, 0.022, 6, false),
    'geometry',
    `wire-600v-${lineId}`,
  );
  targetGroup.add(
    new THREE.Mesh(leftRailGeo, assets.steelRailMat),
    new THREE.Mesh(rightRailGeo, assets.steelRailMat),
    new THREE.Mesh(contactWireGeo, assets.wireMat),
  );

  const poleStep = 32;
  const poleCount = Math.floor(totalDistM / poleStep);
  const poleInst = new THREE.InstancedMesh(assets.poleColumnGeo, assets.poleMat, poleCount);
  const armInst = new THREE.InstancedMesh(assets.armBeamGeo, assets.poleMat, poleCount);
  poleInst.frustumCulled = false;
  armInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < poleCount; i += 1) {
    const sample = sampleTramRouteSpline(i * poleStep + 12, lineId);
    const cosY = Math.cos(sample.yawRad);
    const sinY = Math.sin(sample.yawRad);
    const px = sample.x - cosY * 2.55;
    const pz = sample.z + sinY * 2.55;

    dummy.position.set(px, sample.y + 3.05, pz);
    dummy.rotation.set(0, sample.yawRad, 0);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sample.x - cosY * 1.25, sample.y + sample.wireHeightM + 0.12, sample.z + sinY * 1.25);
    dummy.rotation.set(0, sample.yawRad, 0);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);
  }
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  targetGroup.add(poleInst, armInst);

  for (const zone of insulators) {
    const midS = (zone.startM + zone.endM) * 0.5;
    const sample = sampleTramRouteSpline(midS, lineId);
    const marker = new THREE.Mesh(assets.insGeo, assets.insulatorMat);
    marker.position.set(sample.x, sample.y + sample.wireHeightM + 0.08, sample.z);
    marker.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');
    targetGroup.add(marker);
  }
}

/**
 * Builds the 3D rail corridors, catenary poles, section insulators, and authentic Warsaw
 * streetscapes for both Line 9 and Line 17.
 *
 * @param initialDensity - Initial graphics streetscape detail preset.
 * @returns Stateful corridor controller with line switching, wetness, and disposal hooks.
 */
export function createTrackAndCatenaryRig(
  initialDensity: StreetDetailDensityId = 'high',
): ITrackAndCatenaryRig {
  const group = new THREE.Group();
  const line9Group = new THREE.Group();
  const line17Group = new THREE.Group();
  line17Group.visible = false;
  group.add(line9Group, line17Group);

  const asphaltMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.78, metalness: 0.1 }),
    'material',
    'corridor-asphalt',
  );
  const sedumGreenMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x2d5a3c, roughness: 0.86, metalness: 0.04 }),
    'material',
    'sedum-trackbed',
  );
  const bridgeDeckMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.65, metalness: 0.16 }),
    'material',
    'bridge-deck',
  );
  const steelRailMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 }),
    'material',
    'steel-rail',
  );
  const poleMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 }),
    'material',
    'catenary-pole',
  );
  const wireMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.75 }),
    'material',
    'contact-wire',
  );
  const insulatorMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xf5c71a,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    }),
    'material',
    'section-insulator',
  );

  const groundGeo = registerTramVram(new THREE.PlaneGeometry(460, 3800), 'geometry', 'city-ground');
  groundGeo.rotateX(-Math.PI * 0.5);
  const groundMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.92, metalness: 0.04 }),
    'material',
    'city-ground-mat',
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(0, -0.14, -1650);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  const poleColumnGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 10), 'geometry', 'pole-col');
  const armBeamGeo = registerTramVram(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 8), 'geometry', 'pole-arm');
  armBeamGeo.rotateZ(Math.PI * 0.5);

  const assets: ICorridorTrackAssets = {
    asphaltMat,
    sedumGreenMat,
    bridgeDeckMat,
    steelRailMat,
    poleMat,
    wireMat,
    insulatorMat,
    roadStripGeo: createRoundedPanelGeometry(15.2, 0.14, 16.4, 0.05, 0.01),
    trackStripGeo: createRoundedPanelGeometry(3.4, 0.18, 16.3, 0.06, 0.02),
    poleColumnGeo,
    armBeamGeo,
    insGeo: createRoundedPanelGeometry(0.75, 0.22, 1.4, 0.04, 0.015),
  };

  populateCorridorGroup(
    line9Group,
    '9',
    LINE_9_TOTAL_DISTANCE_M,
    LINE_9_SECTION_INSULATORS,
    assets,
    [
      { s: 70, radius: 22 },
      { s: 3075, radius: -24 },
    ],
  );
  populateCorridorGroup(
    line17Group,
    '17',
    LINE_17_TOTAL_DISTANCE_M,
    LINE_17_SECTION_INSULATORS,
    assets,
    [{ s: 82, radius: 22 }],
  );

  // Raised Warsaw Streetscape Rigs (+0.14m sidewalks, beveled granite curbs, MSI plates, crosswalks, pedestrians)
  const streetscape9Rig: IWarsawStreetscapeRig = createWarsawStreetscapeRig({
    moduleTag: 'trams',
    corridorName: 'line_9',
    totalLengthM: LINE_9_TOTAL_DISTANCE_M,
    roadHalfWidthM: 7.4,
    sidewalkStyle: 'paving_slabs',
    hasCycleLane: false,
    isHistoricZone: true,
    detailDensity: initialDensity,
    msiSigns: [
      { streetPl: 'PL. G. NARUTOWICZA', districtPl: 'OCHOTA' },
      { streetPl: 'PL. A. ZAWISZY', districtPl: 'OCHOTA' },
      { streetPl: 'AL. JEROZOLIMSKIE', districtPl: 'ŚRÓDMIEŚCIE' },
      { streetPl: 'MOST PONIATOWSKIEGO', districtPl: 'POWIŚLE' },
      { streetPl: 'AL. J. WASZYNGTONA', districtPl: 'PRAGA-PŁD.' },
    ],
    stopMarkers: LINE_9_STOPS.map((st) => ({ sM: st.distanceM, namePl: st.namePl })),
    getPoseAtS: (sM) => {
      const smp = sampleTramRouteSpline(sM, '9');
      return { x: smp.x, y: smp.y, z: smp.z, yawRad: smp.yawRad };
    },
  });
  line9Group.add(streetscape9Rig.group);

  const streetscape17Rig: IWarsawStreetscapeRig = createWarsawStreetscapeRig({
    moduleTag: 'trams',
    corridorName: 'line_17',
    totalLengthM: LINE_17_TOTAL_DISTANCE_M,
    roadHalfWidthM: 6.8,
    sidewalkStyle: 'grey_pavers',
    hasCycleLane: true,
    isHistoricZone: false,
    detailDensity: initialDensity,
    msiSigns: [
      { streetPl: 'UL. MARYNARSKA', districtPl: 'MOKOTÓW' },
      { streetPl: 'UL. WORONICZA · R-3', districtPl: 'MOKOTÓW' },
      { streetPl: 'UL. WOŁOSKA', districtPl: 'MOKOTÓW' },
      { streetPl: 'AL. NIEPODLEGŁOŚCI', districtPl: 'ŚRÓDMIEŚCIE' },
      { streetPl: 'AL. JANA PAWŁA II', districtPl: 'WOLA' },
    ],
    stopMarkers: LINE_17_STOPS.map((st) => ({ sM: st.distanceM, namePl: st.namePl })),
    getPoseAtS: (sM) => {
      const smp = sampleTramRouteSpline(sM, '17');
      return { x: smp.x, y: smp.y, z: smp.z, yawRad: smp.yawRad };
    },
  });
  line17Group.add(streetscape17Rig.group);

  let activeLine: TramLineId = '9';

  return {
    group,
    setLine(lineId: TramLineId): void {
      activeLine = lineId;
      line9Group.visible = lineId === '9';
      line17Group.visible = lineId === '17';
    },
    setWetness(isRain: boolean, isWinter = false): void {
      asphaltMat.color.setHex(isWinter ? 0x94a3b8 : 0x1e2430);
      asphaltMat.roughness = isWinter ? 0.36 : isRain ? 0.22 : 0.78;
      asphaltMat.metalness = isWinter ? 0.25 : isRain ? 0.35 : 0.1;
      sedumGreenMat.color.setHex(isWinter ? 0xcbd5e1 : 0x2d5a3c);
      groundMat.color.setHex(isWinter ? 0xdbeafe : 0x161b24);
      bridgeDeckMat.color.setHex(isWinter ? 0xa5b4fc : 0x3b4252);
      bridgeDeckMat.roughness = isWinter ? 0.38 : isRain ? 0.25 : 0.65;
      const wet01 = isWinter ? 0.85 : isRain ? 0.9 : 0;
      streetscape9Rig.setWetness(wet01);
      streetscape17Rig.setWetness(wet01);
    },
    setDetailDensity(density: StreetDetailDensityId): void {
      streetscape9Rig.setDetailDensity(density);
      streetscape17Rig.setDetailDensity(density);
    },
    update(dtSec: number, isNight: boolean): void {
      if (activeLine === '9') {
        streetscape9Rig.setNightMode(isNight);
        streetscape9Rig.update(dtSec, isNight);
      } else {
        streetscape17Rig.setNightMode(isNight);
        streetscape17Rig.update(dtSec, isNight);
      }
    },
    dispose(): void {
      streetscape9Rig.dispose();
      streetscape17Rig.dispose();
    },
  };
}
