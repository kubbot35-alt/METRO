import * as THREE from 'three';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';

export function addShowcaseHallEnhancements(
  root: THREE.Group,
  surfY: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x3b495e,
    roughness: 0.28,
    metalness: 0.26,
    envMapIntensity: 1.45,
  });
  const apronGeo = new THREE.BoxGeometry(4.6, 0.04, 78);
  const keyLight = new THREE.PointLight(0xf8fafc, 18, 36, 1.45);
  keyLight.position.set(DEPOT_HALL_BAY_LATERAL_X_M + 2.2, surfY + 5.7, 68);
  const rimLight = new THREE.PointLight(0xe0f2fe, 14, 34, 1.5);
  rimLight.position.set(DEPOT_HALL_BAY_LATERAL_X_M - 2.0, surfY + 5.3, 86);
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(DEPOT_HALL_BAY_LATERAL_X_M, surfY - 0.015, 92);
  disposables.push(apronMat, apronGeo);
  root.add(apron, keyLight, rimLight);
}
