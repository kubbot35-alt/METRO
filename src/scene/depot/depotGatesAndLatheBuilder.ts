import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  DEPOT_HALL_BAY_LATERAL_X_M,
  DEPOT_HALL_EXIT_GATE_M,
  DEPOT_WASH_START_M,
} from '../../domain/depotHallSystem';
import { DEPOT_LATHE_TARGET_M, type IDepotLatheAndWashState } from '../../domain/depotLatheAndWashSystem';
import {
  computeDepotGateSlatY,
  DEPOT_GATE_SLAT_LAYOUT,
  isDepotGateSlatVisible,
} from '../../domain/metro3dGeometryMath';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';

export interface IDepotGatesAndLatheRig {
  sync(state: IDepotLatheAndWashState | undefined, dtSec: number, depotVisible: boolean): void;
}

const SLAT_COUNT = DEPOT_GATE_SLAT_LAYOUT.slatCount;
const SPARK_COUNT = 28;

function createLatheSignTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 114, 512, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOKARKA PODTOROWA · WHEEL LATHE', 256, 56, 464);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText('STANOWISKO -94 m · OBRĘCZE 100%', 256, 96, 464);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function buildSegmentedGateGroup(
  root: THREE.Group,
  trackX: number,
  worldZ: number,
  surfY: number,
  slatGeo: THREE.BufferGeometry,
  windowGeo: THREE.BufferGeometry,
  beaconGeo: THREE.BufferGeometry,
  slatMat: THREE.Material,
  glassMat: THREE.Material,
  beaconMat: THREE.MeshStandardMaterial,
  initialOpen01: number,
): { readonly slats: readonly THREE.Group[]; readonly beaconMat: THREE.MeshStandardMaterial } {
  const gateGroup = new THREE.Group();
  gateGroup.position.set(trackX, surfY, worldZ);
  root.add(gateGroup);

  const slats: THREE.Group[] = [];
  for (let i = 0; i < SLAT_COUNT; i += 1) {
    const slat = new THREE.Group();
    const initialY = computeDepotGateSlatY(i, initialOpen01);
    slat.position.y = initialY;
    slat.visible = isDepotGateSlatVisible(initialY);
    slat.add(new THREE.Mesh(slatGeo, slatMat));
    if (i === 1 || i === 2) {
      const winL = new THREE.Mesh(windowGeo, glassMat);
      winL.position.set(-1.1, 0, 0);
      const winR = new THREE.Mesh(windowGeo, glassMat);
      winR.position.set(1.1, 0, 0);
      slat.add(winL, winR);
    }
    gateGroup.add(slat);
    slats.push(slat);
  }

  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(2.35, 4.95, 0.25);
  gateGroup.add(beacon);

  return { slats, beaconMat };
}

function buildUnderfloorWheelLathe(
  root: THREE.Group,
  trackX: number,
  surfY: number,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): {
  readonly rollers: readonly THREE.Mesh[];
  readonly markerMat: THREE.MeshStandardMaterial;
  readonly sparks: THREE.Points;
  readonly sparkPositions: Float32Array;
} {
  const latheZ = -DEPOT_LATHE_TARGET_M; // +94.0 in world Z
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.36, metalness: 0.62 });
  const rollerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.92 });
  const markerMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 0.72 });
  const signTex = createLatheSignTexture(maxAniso);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.28 });

  const housingGeo = new RoundedBoxGeometry(2.65, 0.42, 4.4, 2, 0.04);
  const rollerGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.42, 16);
  const markerBarGeo = new RoundedBoxGeometry(0.18, 0.14, 4.2, 2, 0.02);
  const signBoardGeo = new RoundedBoxGeometry(2.2, 0.58, 0.08, 2, 0.02);
  disposables.push(frameMat, rollerMat, markerMat, signTex, signMat, housingGeo, rollerGeo, markerBarGeo, signBoardGeo);

  const housing = new THREE.Mesh(housingGeo, frameMat);
  housing.position.set(trackX, surfY - 0.18, latheZ);
  const markerL = new THREE.Mesh(markerBarGeo, markerMat);
  markerL.position.set(trackX - 1.55, surfY + 0.08, latheZ);
  const markerR = new THREE.Mesh(markerBarGeo, markerMat);
  markerR.position.set(trackX + 1.55, surfY + 0.08, latheZ);
  const signMesh = new THREE.Mesh(signBoardGeo, signMat);
  signMesh.position.set(-1.39, surfY + 2.55, latheZ);
  signMesh.rotation.y = -Math.PI / 2;
  root.add(housing, markerL, markerR, signMesh);

  const rollers: THREE.Mesh[] = [];
  const offsets: ReadonlyArray<[number, number]> = [
    [-0.72, -1.1],
    [0.72, -1.1],
    [-0.72, 1.1],
    [0.72, 1.1],
  ];
  for (let i = 0; i < offsets.length; i += 1) {
    const roller = new THREE.Mesh(rollerGeo, rollerMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(trackX + offsets[i][0], surfY - 0.02, latheZ + offsets[i][1]);
    root.add(roller);
    rollers.push(roller);
  }

  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xfde047,
    size: 0.16,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(sparkGeo, sparkMat);
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.visible = false;
  sparks.frustumCulled = false;
  root.add(sparks);

  return { rollers, markerMat, sparks, sparkPositions };
}

export function addDepotGatesAndWheelLathe(
  root: THREE.Group,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): IDepotGatesAndLatheRig {
  const surfY = M1_SURFACE_ELEVATION_M;
  const trackX = DEPOT_HALL_BAY_LATERAL_X_M;

  const slatGeo = new RoundedBoxGeometry(4.55, 0.92, 0.12, 2, 0.025);
  const windowGeo = new RoundedBoxGeometry(1.25, 0.34, 0.14, 2, 0.02);
  const beaconGeo = new THREE.CapsuleGeometry(0.11, 0.16, 4, 10);
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.22, roughness: 0.18 });
  const hallBeaconMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
  const washBeaconMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
  disposables.push(slatGeo, windowGeo, beaconGeo, slatMat, glassMat, hallBeaconMat, washBeaconMat);

  const hallGate = buildSegmentedGateGroup(
    root,
    trackX,
    -DEPOT_HALL_EXIT_GATE_M,
    surfY,
    slatGeo,
    windowGeo,
    beaconGeo,
    slatMat,
    glassMat,
    hallBeaconMat,
    1,
  );
  const washGate = buildSegmentedGateGroup(
    root,
    trackX,
    -DEPOT_WASH_START_M,
    surfY,
    slatGeo,
    windowGeo,
    beaconGeo,
    slatMat,
    glassMat,
    washBeaconMat,
    1,
  );
  const lathe = buildUnderfloorWheelLathe(root, trackX, surfY, maxAniso, disposables);
  let elapsedSec = 0;

  return {
    sync(state, dtSec, depotVisible): void {
      if (!depotVisible) return;
      const dt = Math.min(0.05, dtSec);
      elapsedSec += dt;
      const hallOpen01 = state?.hallGateProgress01 ?? 1;
      const washOpen01 = state?.washGateProgress01 ?? 1;
      for (let i = 0; i < SLAT_COUNT; i += 1) {
        const hallY = computeDepotGateSlatY(i, hallOpen01);
        hallGate.slats[i].position.y = hallY;
        hallGate.slats[i].visible = isDepotGateSlatVisible(hallY);
        const washY = computeDepotGateSlatY(i, washOpen01);
        washGate.slats[i].position.y = washY;
        washGate.slats[i].visible = isDepotGateSlatVisible(washY);
      }
      const flash = state?.warningBeaconActive ? 0.4 + 0.9 * Math.abs(Math.sin(elapsedSec * 9.5)) : 0.18;
      hallGate.beaconMat.emissiveIntensity = flash;
      washGate.beaconMat.emissiveIntensity = flash;

      const machining = Boolean(state?.latheActive);
      const aligned = Boolean(state?.inLatheZone && state?.inLatheAlignmentZone);
      lathe.markerMat.emissive.setHex(machining ? 0xfacc15 : aligned ? 0x22c55e : 0x14b8a6);
      lathe.markerMat.emissiveIntensity = machining ? 0.68 : aligned ? 0.55 : 0.35;

      if (machining) {
        for (let i = 0; i < lathe.rollers.length; i += 1) {
          lathe.rollers[i].rotation.x += dt * 14.0;
        }
        lathe.sparks.visible = true;
        const latheZ = -DEPOT_LATHE_TARGET_M;
        for (let i = 0; i < SPARK_COUNT; i += 1) {
          const side = i % 2 === 0 ? -0.72 : 0.72;
          const phase = (elapsedSec * 6.5 + i * 0.37) % 1;
          lathe.sparkPositions[i * 3] = trackX + side + Math.sin(i * 2.1 + elapsedSec * 12) * 0.18;
          lathe.sparkPositions[i * 3 + 1] = surfY + 0.04 + phase * 0.48;
          lathe.sparkPositions[i * 3 + 2] = latheZ + (i % 4 < 2 ? -1.1 : 1.1) + (phase - 0.5) * 0.55;
        }
        (lathe.sparks.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      } else {
        lathe.sparks.visible = false;
      }
    },
  };
}
