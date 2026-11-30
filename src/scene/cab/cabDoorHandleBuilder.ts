import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IDisposableResource } from '../shared/baseTrainConsist';

export interface ICabDoorHandleUnit {
  readonly group: THREE.Group;
  readonly hitMesh: THREE.Mesh;
}

export function buildCabDoorHandleUnit(disposables: IDisposableResource[]): ICabDoorHandleUnit {
  const group = new THREE.Group();
  group.position.set(-0.74, -0.04, -0.46);
  group.rotation.y = Math.PI * 0.42;

  const plateGeo = new RoundedBoxGeometry(0.11, 0.24, 0.018, 2, 0.006);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.72 });
  const plate = new THREE.Mesh(plateGeo, plateMat);

  const leverGeo = new RoundedBoxGeometry(0.11, 0.024, 0.032, 2, 0.008);
  const leverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const lever = new THREE.Mesh(leverGeo, leverMat);
  lever.position.set(0.035, 0.02, 0.028);

  const badgeGeo = new THREE.BoxGeometry(0.075, 0.022, 0.006);
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.85, roughness: 0.3 });
  const badge = new THREE.Mesh(badgeGeo, badgeMat);
  badge.position.set(0, -0.068, 0.012);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.32, 0.14),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hitMesh.userData.cabControlId = 'cab_door';

  group.add(plate, lever, badge, hitMesh);
  disposables.push(plateGeo, plateMat, leverGeo, leverMat, badgeGeo, badgeMat, hitMesh.geometry, hitMesh.material as THREE.Material);
  return { group, hitMesh };
}
