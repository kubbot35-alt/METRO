import * as THREE from 'three';
import { computeEscalatorStepHeightY } from '../domain/metroAnimationsMath';
import {
  STATION_ESCALATOR_RISE_M,
  STATION_ESCALATOR_RUN_M,
  STATION_PLATFORM_FLOOR_Y,
} from '../domain/stationMezzanineGeometry';

export interface IStationFurnitureMaterials {
  readonly column: THREE.MeshStandardMaterial;
  readonly benchWood: THREE.MeshStandardMaterial;
  readonly benchMetal: THREE.MeshStandardMaterial;
  readonly safetyYellow: THREE.MeshStandardMaterial;
  readonly binBody: THREE.MeshStandardMaterial;
  readonly binRim: THREE.MeshStandardMaterial;
  readonly clockFrame: THREE.MeshStandardMaterial;
  readonly clockScreenPlayer: THREE.MeshStandardMaterial;
  readonly clockScreenOpposite: THREE.MeshStandardMaterial;
  readonly liveDigitalClock: THREE.MeshStandardMaterial;
  readonly escalatorMetal: THREE.MeshStandardMaterial;
  readonly escalatorStep: THREE.MeshStandardMaterial;
  readonly escalatorGlass: THREE.MeshStandardMaterial;
  readonly handrailBlack: THREE.MeshStandardMaterial;
  readonly exitGlow: THREE.MeshStandardMaterial;
  readonly exitSign: THREE.MeshStandardMaterial;
}

export interface IEscalatorAnimator {
  readonly steps: THREE.InstancedMesh;
  readonly stepCount: number;
  readonly runLength: number;
  readonly riseHeight: number;
  readonly direction: 1 | -1;
  readonly greenLedMat?: THREE.MeshStandardMaterial;
  phase: number;
  ledPhaseSec: number;
}

const STEP_DUMMY = new THREE.Object3D();

export function updateEscalatorAnimators(animators: readonly IEscalatorAnimator[], dtSec: number): void {
  const dt = Math.max(0, Math.min(dtSec, 0.05));
  for (let a = 0; a < animators.length; a += 1) {
    const esc = animators[a];
    esc.phase = (esc.phase + dt * 0.62 * esc.direction + 1) % 1;
    esc.ledPhaseSec += dt;
    if (esc.greenLedMat) {
      esc.greenLedMat.emissiveIntensity = 0.42 + 0.22 * (0.5 + 0.5 * Math.sin(esc.ledPhaseSec * 3.4));
    }
    for (let i = 0; i < esc.stepCount; i += 1) {
      const t = (i + esc.phase) / esc.stepCount;
      const stepY = computeEscalatorStepHeightY(t, esc.riseHeight);
      STEP_DUMMY.position.set(0, stepY, esc.runLength * 0.5 - t * esc.runLength);
      STEP_DUMMY.rotation.set(0, 0, 0);
      STEP_DUMMY.updateMatrix();
      esc.steps.setMatrixAt(i, STEP_DUMMY.matrix);
    }
    esc.steps.instanceMatrix.needsUpdate = true;
  }
}

export function addEscalatorStructure(
  group: THREE.Group,
  centerX: number,
  centerZ: number,
  totalWidth: number,
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
  facingDirZ: 1 | -1 = 1,
  animatorsOut?: IEscalatorAnimator[],
): void {
  const runLength = STATION_ESCALATOR_RUN_M;
  const riseHeight = STATION_ESCALATOR_RISE_M;
  const slopeLen = Math.hypot(runLength, riseHeight);
  const pitchRad = Math.atan2(riseHeight, runLength);
  const escGroup = new THREE.Group();
  escGroup.position.set(centerX, STATION_PLATFORM_FLOOR_Y, centerZ);
  escGroup.rotation.y = facingDirZ === 1 ? 0 : Math.PI;
  const anim = addEscalatorTrussAndSteps(escGroup, totalWidth, runLength, riseHeight, slopeLen, pitchRad, mats, disposables, 1);
  addEscalatorRailsAndLanding(escGroup, totalWidth, runLength, riseHeight, slopeLen, pitchRad, mats, disposables);
  const greenLedMat = addDirectionIndicatorLights(escGroup, totalWidth, runLength, disposables);
  if (animatorsOut) animatorsOut.push({ ...anim, greenLedMat });
  addExitSignboard(escGroup, totalWidth, runLength, mats, disposables);
  group.add(escGroup);
}

function addEscalatorTrussAndSteps(
  escGroup: THREE.Group, totalWidth: number, runLength: number, riseHeight: number,
  slopeLen: number, pitchRad: number, mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>,
  direction: 1 | -1,
): IEscalatorAnimator {
  const trussGeo = new THREE.BoxGeometry(totalWidth, 0.56, slopeLen);
  const truss = new THREE.Mesh(trussGeo, mats.escalatorMetal);
  truss.position.set(0, riseHeight * 0.5 - 0.14, 0);
  truss.rotation.x = pitchRad;
  escGroup.add(truss);
  const stepCount = 22;
  const stepGeo = new THREE.BoxGeometry(totalWidth - 0.24, 0.14, 0.42);
  const steps = new THREE.InstancedMesh(stepGeo, mats.escalatorStep, stepCount);
  for (let i = 0; i < stepCount; i += 1) {
    const t = (i + 0.5) / stepCount;
    STEP_DUMMY.position.set(0, t * riseHeight + 0.04, runLength * 0.5 - t * runLength);
    STEP_DUMMY.rotation.set(0, 0, 0);
    STEP_DUMMY.updateMatrix();
    steps.setMatrixAt(i, STEP_DUMMY.matrix);
  }
  steps.instanceMatrix.needsUpdate = true;
  steps.frustumCulled = false;
  steps.computeBoundingSphere();
  escGroup.add(steps);
  disposables.push(trussGeo, stepGeo);
  return { steps, stepCount, runLength, riseHeight, direction, phase: 0, ledPhaseSec: 0 };
}

function addEscalatorRailsAndLanding(
  escGroup: THREE.Group, totalWidth: number, runLength: number, riseHeight: number,
  slopeLen: number, pitchRad: number, mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>,
): void {
  addEscalatorBalustrades(escGroup, totalWidth, runLength, riseHeight, slopeLen, pitchRad, mats, disposables);
  const landingGeo = new THREE.BoxGeometry(totalWidth + 0.22, 0.06, 1.35);
  const combGeo = new THREE.BoxGeometry(totalWidth - 0.18, 0.028, 0.28);
  const bottomLanding = new THREE.Mesh(landingGeo, mats.escalatorMetal);
  bottomLanding.position.set(0, 0.03, runLength * 0.5 + 0.62);
  const bottomComb = new THREE.Mesh(combGeo, mats.safetyYellow);
  bottomComb.position.set(0, 0.066, runLength * 0.5 + 0.12);
  const topLanding = new THREE.Mesh(landingGeo, mats.escalatorMetal);
  topLanding.position.set(0, riseHeight - 0.02, -runLength * 0.5 - 0.58);
  const topComb = new THREE.Mesh(combGeo, mats.safetyYellow);
  topComb.position.set(0, riseHeight + 0.018, -runLength * 0.5 - 0.06);
  escGroup.add(bottomLanding, bottomComb, topLanding, topComb);
  disposables.push(landingGeo, combGeo);
}

function addDirectionIndicatorLights(
  escGroup: THREE.Group, totalWidth: number, runLength: number, disposables: Array<{ dispose(): void }>,
): THREE.MeshStandardMaterial {
  const newelGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.92, 16);
  const bezelGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.024, 18);
  bezelGeo.rotateX(Math.PI / 2);
  const ledGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.028, 18);
  ledGeo.rotateX(Math.PI / 2);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.84 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.65 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.45, roughness: 0.25 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.42, roughness: 0.25 });
  const zFront = runLength * 0.5 + 0.82;
  const sides = [-totalWidth * 0.5, totalWidth * 0.5];
  sides.forEach((sx, idx) => {
    const newel = new THREE.Mesh(newelGeo, steelMat);
    newel.position.set(sx, 0.5, zFront);
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.position.set(sx, 0.72, zFront + 0.085);
    const led = new THREE.Mesh(ledGeo, idx === 0 ? greenMat : redMat);
    led.position.set(sx, 0.72, zFront + 0.092);
    escGroup.add(newel, bezel, led);
  });
  disposables.push(newelGeo, bezelGeo, ledGeo, steelMat, bezelMat, greenMat, redMat);
  return greenMat;
}

function addExitSignboard(
  escGroup: THREE.Group, totalWidth: number, runLength: number,
  mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const signW = Math.min(2.6, totalWidth + 0.35);
  const frameGeo = new THREE.BoxGeometry(signW, 0.62, 0.18);
  const faceGeo = new THREE.PlaneGeometry(signW - 0.1, 0.54);
  const rodGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.98, 8);
  const zSign = runLength * 0.5 + 2.25;
  const ySign = 3.52;
  const frame = new THREE.Mesh(frameGeo, mats.clockFrame);
  frame.position.set(0, ySign, zSign);
  const frontFace = new THREE.Mesh(faceGeo, mats.exitSign);
  frontFace.position.set(0, ySign, zSign + 0.105);
  const rearFace = new THREE.Mesh(faceGeo, mats.exitSign);
  rearFace.position.set(0, ySign, zSign - 0.105);
  rearFace.rotation.y = Math.PI;
  const rodL = new THREE.Mesh(rodGeo, mats.benchMetal);
  rodL.position.set(-signW * 0.38, ySign + 0.72, zSign);
  const rodR = new THREE.Mesh(rodGeo, mats.benchMetal);
  rodR.position.set(signW * 0.38, ySign + 0.72, zSign);
  escGroup.add(frame, frontFace, rearFace, rodL, rodR);
  disposables.push(frameGeo, faceGeo, rodGeo);
}

function addEscalatorBalustrades(
  escGroup: THREE.Group, totalWidth: number, runLength: number, riseHeight: number, slopeLen: number,
  pitchRad: number, mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const sideBalGeo = new THREE.BoxGeometry(0.06, 0.94, slopeLen);
  const balOffsets = totalWidth > 2.2 ? [-totalWidth * 0.5, 0, totalWidth * 0.5] : [-totalWidth * 0.5, totalWidth * 0.5];
  const halfRun = runLength * 0.5;
  const railPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.02, halfRun + 0.85),
    new THREE.Vector3(0, 1.04, halfRun + 0.12),
    new THREE.Vector3(0, riseHeight + 1.04, -halfRun - 0.08),
    new THREE.Vector3(0, riseHeight + 1.08, -halfRun - 0.82),
  ]);
  const handrailGeo = new THREE.TubeGeometry(railPath, 24, 0.044, 10, false);
  balOffsets.forEach((bx) => {
    const bal = new THREE.Mesh(sideBalGeo, mats.escalatorGlass);
    bal.position.set(bx, riseHeight * 0.5 + 0.58, 0);
    bal.rotation.x = pitchRad;
    const rail = new THREE.Mesh(handrailGeo, mats.handrailBlack);
    rail.position.x = bx;
    escGroup.add(bal, rail);
  });
  disposables.push(sideBalGeo, handrailGeo);
}
