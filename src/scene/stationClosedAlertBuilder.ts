import * as THREE from 'three';
import type { IStationSpec } from '../domain/types';

export interface IClosedAlertMaterials {
  readonly amberMat: THREE.MeshStandardMaterial;
  readonly redMat: THREE.MeshStandardMaterial;
}

export function createClosedAlertMaterials(disposables: Array<{ dispose(): void }>): IClosedAlertMaterials {
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  disposables.push(amberMat, redMat);
  return { amberMat, redMat };
}

export function buildStationClosedAlertGroup(
  parent: THREE.Group,
  station: IStationSpec,
  mats: IClosedAlertMaterials,
  disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'StationClosedAlertStrobes';
  group.visible = false;
  const sideSign = station.platformSide === 'left' ? -1 : 1;
  const domeGeo = new THREE.SphereGeometry(0.18, 12, 10);
  const barGeo = new THREE.BoxGeometry(0.14, 0.14, 4.4);
  disposables.push(domeGeo, barGeo);
  for (const offsetZ of [-52, -16, 18, 52]) {
    const amber = new THREE.Mesh(domeGeo, mats.amberMat);
    amber.position.set(sideSign * 2.2, 3.85, offsetZ - 0.35);
    const red = new THREE.Mesh(domeGeo, mats.redMat);
    red.position.set(sideSign * 2.2, 3.85, offsetZ + 0.35);
    group.add(amber, red);
  }
  const barrierBar = new THREE.Mesh(barGeo, mats.amberMat);
  barrierBar.position.set(sideSign * 2.15, 1.38, -station.distanceM);
  group.add(barrierBar);
  parent.add(group);
  return group;
}

export function updateClosedStationAlertVisuals(
  groups: readonly THREE.Group[],
  mats: IClosedAlertMaterials,
  closedStationIndex: number | null,
  clockSec: number,
): void {
  for (let i = 0; i < groups.length; i += 1) {
    const active = closedStationIndex !== null && i === closedStationIndex;
    if (groups[i].visible !== active) groups[i].visible = active;
  }
  if (closedStationIndex === null) return;
  const flash = Math.sin(clockSec * 11.5) > 0;
  mats.amberMat.emissiveIntensity = flash ? 1.2 : 0.25;
  mats.redMat.emissiveIntensity = flash ? 0.25 : 1.25;
}
