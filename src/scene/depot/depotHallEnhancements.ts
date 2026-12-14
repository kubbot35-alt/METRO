import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';
import { createHallSignTexture } from './stpKarolinSolarAndSignage';

function addBayTrackGantrySigns(
  enclosureGroup: THREE.Group, surfY: number, maxAniso: number, disposables: Array<{ dispose(): void }>,
): void {
  const baySpecs: ReadonlyArray<readonly [number, string, string]> = [
    [DEPOT_HALL_BAY_LATERAL_X_M, 'TOR 1 · WYJAZD', '750V DC'],
    [-9.8, 'TOR 2 · REWIZJA', 'KANAŁ'],
    [-14.4, 'TOR 3 · POSTÓJ', 'M1/M2'],
  ];
  const plateGeo = new THREE.PlaneGeometry(3.2, 0.72);
  disposables.push(plateGeo);
  baySpecs.forEach(([x, title, sub]) => {
    const tex = createHallSignTexture(title, sub, '#0f172a', '#facc15', maxAniso);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.52, roughness: 0.35,
    });
    disposables.push(tex, mat);
    const mesh = new THREE.Mesh(plateGeo, mat);
    mesh.position.set(x, surfY + 5.15, 65.58);
    mesh.rotation.y = Math.PI;
    enclosureGroup.add(mesh);
  });
}

function addHallPilastersAndClerestory(
  enclosureGroup: THREE.Group, surfY: number, disposables: Array<{ dispose(): void }>,
): void {
  const pilasterGeo = new RoundedBoxGeometry(0.32, 8.2, 0.55, 2, 0.04);
  const windowGeo = new RoundedBoxGeometry(0.14, 1.35, 6.2, 2, 0.02);
  const pilasterMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62, metalness: 0.45 });
  const clerestoryMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.45, roughness: 0.25,
  });
  disposables.push(pilasterGeo, windowGeo, pilasterMat, clerestoryMat);

  const countPerSide = 10;
  const pilasters = new THREE.InstancedMesh(pilasterGeo, pilasterMat, countPerSide * 2);
  const windows = new THREE.InstancedMesh(windowGeo, clerestoryMat, countPerSide * 2);
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let i = 0; i < countPerSide; i += 1) {
    const z = 72 + i * 10.6;
    for (const wallX of [-18.65, -0.85]) {
      dummy.position.set(wallX, surfY + 4.0, z);
      dummy.updateMatrix();
      pilasters.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(wallX + (wallX < -10 ? -0.08 : 0.08), surfY + 6.1, z + 5.2);
      dummy.updateMatrix();
      windows.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
  }
  pilasters.frustumCulled = false;
  windows.frustumCulled = false;
  pilasters.computeBoundingSphere();
  windows.computeBoundingSphere();
  enclosureGroup.add(pilasters, windows);
}

export function addDepotHallEnhancements(
  enclosureGroup: THREE.Group, surfY: number, maxAniso: number, disposables: Array<{ dispose(): void }>,
): void {
  addBayTrackGantrySigns(enclosureGroup, surfY, maxAniso, disposables);
  addHallPilastersAndClerestory(enclosureGroup, surfY, disposables);
}
