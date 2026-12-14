import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeCabLampStates, getCabControlSpec, type CabControlId } from '../../domain/cabControlsCatalog';
import { computeDoorWarningLampVisual, stepButtonTravel } from '../../domain/metroAnimationsMath';
import type { DoorSide, ISimulationSnapshot } from '../../domain/types';
import { attachColdDarkSwitchPanel } from './cabColdDarkPanel';

export interface ICabButtonPlacement {
  readonly id: CabControlId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rx: number;
  readonly isMushroom?: boolean;
}

export interface IInteractiveCabButtonsRig {
  readonly interactiveMeshes: readonly THREE.Mesh[];
  update(
    snapshot: ISimulationSnapshot,
    elapsedSec: number,
    dtSec?: number,
    doorWarningSide?: DoorSide | null,
    doorWarningRemainingSec?: number,
  ): void;
}

interface IButtonEntry {
  readonly id: CabControlId;
  readonly capMesh: THREE.Mesh;
  readonly capMat: THREE.MeshStandardMaterial;
  readonly baseY: number;
  readonly maxDepthM: number;
  currentDepthM: number;
  pulseRemainingSec: number;
  lastActive: boolean | null;
}

export const INSPIRO_BUTTON_LAYOUT: readonly ICabButtonPlacement[] = [
  { id: 'doors_left', x: -0.46, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'doors_right', x: -0.37, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'czuwak', x: -0.26, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'lights', x: -0.14, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'wipers', x: -0.05, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'sander', x: 0.04, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'horn', x: 0.13, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'intercom', x: 0.22, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'ws_breaker', x: 0.305, y: -0.184, z: -0.945, rx: 0.34 },
  { id: 'emergency', x: 0.405, y: -0.182, z: -0.94, rx: 0.28, isMushroom: true },
];

export const VARSOVIA_BUTTON_LAYOUT: readonly ICabButtonPlacement[] = [
  { id: 'doors_left', x: -0.46, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'doors_right', x: -0.37, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'czuwak', x: -0.26, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'lights', x: -0.14, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'wipers', x: -0.05, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'sander', x: 0.04, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'horn', x: 0.13, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'intercom', x: 0.22, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'ws_breaker', x: 0.305, y: -0.174, z: -0.94, rx: 0.34 },
  { id: 'emergency', x: 0.405, y: -0.172, z: -0.935, rx: 0.28, isMushroom: true },
];

export const SERIA81_BUTTON_LAYOUT: readonly ICabButtonPlacement[] = [
  { id: 'doors_left', x: -0.40, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'doors_right', x: -0.32, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'czuwak', x: -0.22, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'lights', x: -0.12, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'wipers', x: -0.04, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'sander', x: 0.04, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'horn', x: 0.12, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'intercom', x: 0.195, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'ws_breaker', x: 0.268, y: -0.172, z: -0.915, rx: 0.34 },
  { id: 'emergency', x: 0.355, y: -0.170, z: -0.91, rx: 0.28, isMushroom: true },
];

function createButtonVisuals(
  placement: ICabButtonPlacement,
  bezelMat: THREE.MeshStandardMaterial,
  metalRingMat: THREE.MeshStandardMaterial,
  collarMat: THREE.MeshStandardMaterial,
  hitMat: THREE.MeshBasicMaterial,
  disposables: Array<{ dispose(): void }>,
): { group: THREE.Group; entry: IButtonEntry; hitMesh: THREE.Mesh } {
  const spec = getCabControlSpec(placement.id);
  const group = new THREE.Group();
  group.position.set(placement.x, placement.y, placement.z);
  group.rotation.x = placement.rx;

  const isMush = Boolean(placement.isMushroom);
  const bezelGeo = isMush
    ? new THREE.CylinderGeometry(0.032, 0.036, 0.016, 20)
    : new THREE.CylinderGeometry(0.025, 0.029, 0.014, 20);
  const ringGeo = new THREE.TorusGeometry(isMush ? 0.032 : 0.025, 0.0024, 8, 22);
  ringGeo.rotateX(Math.PI / 2);
  const capGeo = isMush
    ? new THREE.CylinderGeometry(0.025, 0.021, 0.024, 20)
    : new THREE.CylinderGeometry(0.0195, 0.0215, 0.016, 20);
  const hitGeo = new THREE.BoxGeometry(isMush ? 0.086 : 0.076, 0.065, 0.076);
  const capMat = new THREE.MeshStandardMaterial({
    color: spec.baseHex,
    emissive: spec.baseHex,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.16,
  });
  disposables.push(bezelGeo, ringGeo, capGeo, hitGeo, capMat);

  const bezel = new THREE.Mesh(bezelGeo, isMush ? collarMat : bezelMat);
  const ring = new THREE.Mesh(ringGeo, metalRingMat);
  ring.position.y = 0.0075;
  const capMesh = new THREE.Mesh(capGeo, capMat);
  const baseY = isMush ? 0.018 : 0.013;
  capMesh.position.y = baseY;
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.02;
  hitMesh.userData.cabControlId = placement.id;
  group.add(bezel, ring, capMesh, hitMesh);
  return {
    group,
    entry: {
      id: placement.id,
      capMesh,
      capMat,
      baseY,
      maxDepthM: isMush ? 0.0075 : 0.0046,
      currentDepthM: 0,
      pulseRemainingSec: 0,
      lastActive: null,
    },
    hitMesh,
  };
}

export function attachInteractiveCabButtons(
  root: THREE.Group,
  layout: readonly ICabButtonPlacement[],
  disposables: Array<{ dispose(): void }>,
): IInteractiveCabButtonsRig {
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.42, metalness: 0.64 });
  const metalRingMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 0.22, metalness: 0.88 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.34, metalness: 0.28 });
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const railGeo = new RoundedBoxGeometry(layout.length > 0 ? 1.02 : 0.8, 0.018, 0.072, 3, 0.006);
  const rail = new THREE.Mesh(railGeo, bezelMat);
  if (layout.length > 0) {
    rail.position.set(-0.02, layout[0].y - 0.008, layout[0].z);
    rail.rotation.x = layout[0].rx;
    root.add(rail);
  }
  disposables.push(bezelMat, metalRingMat, collarMat, hitMat, railGeo);

  const entries: IButtonEntry[] = [];
  const interactiveMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < layout.length; i += 1) {
    const built = createButtonVisuals(layout[i], bezelMat, metalRingMat, collarMat, hitMat, disposables);
    root.add(built.group);
    entries.push(built.entry);
    interactiveMeshes.push(built.hitMesh);
  }

  const anchorY = layout.length > 0 ? layout[0].y : -0.18;
  const anchorZ = layout.length > 0 ? layout[0].z : -0.94;
  const coldDarkPanel = attachColdDarkSwitchPanel(root, anchorY, anchorZ, disposables);
  interactiveMeshes.push(...coldDarkPanel.interactiveMeshes);

  return {
    interactiveMeshes,
    update(
      snapshot: ISimulationSnapshot,
      elapsedSec: number,
      dtSec = 0.016,
      doorWarningSide: DoorSide | null = null,
      doorWarningRemainingSec = 0,
    ): void {
      const safeDt = Math.max(0.001, Math.min(dtSec, 0.1));
      const states = computeCabLampStates(snapshot, elapsedSec);
      const warnVisual = doorWarningRemainingSec > 0.001
        ? computeDoorWarningLampVisual(doorWarningRemainingSec, elapsedSec, false)
        : null;
      for (let i = 0; i < entries.length; i += 1) {
        const item = entries[i];
        const st = states[item.id];
        if (item.lastActive !== null && item.lastActive !== st.active) {
          item.pulseRemainingSec = 0.16;
        }
        item.lastActive = st.active;
        const motion = stepButtonTravel(item.currentDepthM, st.active, item.pulseRemainingSec, item.maxDepthM, safeDt);
        item.currentDepthM = motion.depthM;
        item.pulseRemainingSec = motion.nextPulseSec;
        item.capMesh.position.y = item.baseY - item.currentDepthM;

        const isWarnDoorBtn = warnVisual !== null && (
          (item.id === 'doors_left' && doorWarningSide === 'left')
          || (item.id === 'doors_right' && doorWarningSide === 'right')
        );
        const targetHex = isWarnDoorBtn ? warnVisual.colorHex : st.emissiveHex;
        const targetIntensity = isWarnDoorBtn ? warnVisual.intensity : st.intensity;
        item.capMat.emissive.setHex(targetHex);
        item.capMat.emissiveIntensity = THREE.MathUtils.damp(item.capMat.emissiveIntensity, targetIntensity, 18, safeDt);
      }
      coldDarkPanel.update(snapshot, elapsedSec, safeDt);
    },
  };
}
