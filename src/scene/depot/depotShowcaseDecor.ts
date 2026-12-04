import * as THREE from 'three';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';

export function addShowcaseHallEnhancements(
  root: THREE.Group,
  surfY: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x3b495e,
    roughness: 0.34,
    metalness: 0.24,
    envMapIntensity: 0.55,
  });
  const apronGeo = new THREE.BoxGeometry(4.6, 0.04, 78);
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(DEPOT_HALL_BAY_LATERAL_X_M, surfY - 0.015, 92);
  disposables.push(apronMat, apronGeo);
  root.add(apron);
}
