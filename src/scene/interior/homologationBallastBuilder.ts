import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { AssetRegistry } from '../shared/assetRegistry';

export function buildHomologationBallastProps(parent: THREE.Group): THREE.Group {
  const reg = AssetRegistry.getInstance();
  const group = new THREE.Group();
  group.name = 'HomologationBallastTanks';
  group.visible = false;

  const tankMat = reg.getOrCreateMaterial('homologation_tank_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.34,
      metalness: 0.18,
    }),
  );
  const strapMat = reg.getOrCreateMaterial('homologation_strap_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.42,
      metalness: 0.65,
    }),
  );
  const bagMat = reg.getOrCreateMaterial('homologation_bag_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const daqMat = reg.getOrCreateMaterial('homologation_daq_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.28,
      metalness: 0.74,
      emissive: 0x10b981,
      emissiveIntensity: 0.18,
    }),
  );

  const drumGeo = reg.getOrCreateGeometry('homologation_drum_geo', () =>
    new THREE.CylinderGeometry(0.28, 0.28, 0.86, 24),
  );
  const capGeo = reg.getOrCreateGeometry('homologation_cap_geo', () =>
    new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16),
  );
  const hoopGeo = reg.getOrCreateGeometry('homologation_hoop_geo', () => {
    const g = new THREE.TorusGeometry(0.286, 0.018, 12, 24);
    g.rotateX(Math.PI * 0.5);
    return g;
  });
  const bagGeo = reg.getOrCreateGeometry('homologation_bag_geo', () => {
    const g = new THREE.CapsuleGeometry(0.14, 0.34, 8, 16);
    g.rotateZ(Math.PI * 0.5);
    return g;
  });
  const daqGeo = reg.getOrCreateGeometry('homologation_daq_geo', () =>
    new RoundedBoxGeometry(0.52, 0.36, 0.42, 3, 0.04),
  );

  const zPositions = [3.2, 6.4, 9.8, 13.2, 16.0];
  for (const z of zPositions) {
    for (const side of [-1, 1] as const) {
      const x = side * 0.52;
      const drum = new THREE.Mesh(drumGeo, tankMat);
      drum.position.set(x, 0.43, z);
      const cap = new THREE.Mesh(capGeo, strapMat);
      cap.position.set(x, 0.88, z);
      const lowerHoop = new THREE.Mesh(hoopGeo, strapMat);
      lowerHoop.position.set(x, 0.24, z);
      const upperHoop = new THREE.Mesh(hoopGeo, strapMat);
      upperHoop.position.set(x, 0.64, z);
      const bag = new THREE.Mesh(bagGeo, bagMat);
      bag.position.set(side * 0.92, 0.54, z + 0.44);
      group.add(drum, cap, lowerHoop, upperHoop, bag);
    }
  }

  const daqUnit = new THREE.Mesh(daqGeo, daqMat);
  daqUnit.position.set(0, 0.18, 8.1);
  group.add(daqUnit);

  parent.add(group);
  return group;
}
