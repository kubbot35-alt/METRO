import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import { R3_MOKOTOW_DEPOT_GATE_M, sampleTramRouteSpline } from '../routes';
import {
  createLedDestinationTexture,
  createRoundedPanelGeometry,
  registerTramVram,
} from '../vehicles/tramVehicleAssets';

export interface IDepotR3AndLine17Rig {
  readonly group: THREE.Group;
  update(snapshot: ITramSimulationSnapshot): void;
}

export function createDepotR3AndLine17Rig(): IDepotR3AndLine17Rig {
  const group = new THREE.Group();

  const brickMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72, metalness: 0.12 }),
    'material',
    'r3-brick',
  );
  const steelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 }),
    'material',
    'r3-steel',
  );
  const gateYellowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.38, metalness: 0.25 }),
    'material',
    'r3-gate-mat',
  );
  const officeGlassMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.18, metalness: 0.78 }),
    'material',
    'sluzewiec-glass',
  );
  const foliageMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 }),
    'material',
    'mokotow-trees',
  );

  // 1. Zajezdnia Tramwajowa R-3 Mokotów Hall, Parallel Storage Tracks & Lifting Gate (s = 8..65m)
  const depotRoot = new THREE.Group();
  const depotSample = sampleTramRouteSpline(36, '17');
  depotRoot.position.set(depotSample.x, depotSample.y, depotSample.z);

  const hallWallL = new THREE.Mesh(createRoundedPanelGeometry(0.6, 6.2, 54, 0.08, 0.02), brickMat);
  hallWallL.position.set(-8.5, 3.1, 0);
  const hallWallR = new THREE.Mesh(createRoundedPanelGeometry(0.6, 6.2, 54, 0.08, 0.02), brickMat);
  hallWallR.position.set(8.5, 3.1, 0);
  const hallRoof = new THREE.Mesh(createRoundedPanelGeometry(17.8, 0.45, 55, 0.1, 0.03), steelMat);
  hallRoof.position.set(0, 6.3, 0);

  // Parallel yard storage tracks beside departure bay
  const yardTrackGeo = createRoundedPanelGeometry(2.6, 0.14, 50, 0.04, 0.01);
  for (const offset of [-4.8, 4.8]) {
    const yt = new THREE.Mesh(yardTrackGeo, steelMat);
    yt.position.set(offset, 0.05, 0);
    depotRoot.add(yt);
  }

  // Animated lifting depot gate at R3_MOKOTOW_DEPOT_GATE_M
  const gateSample = sampleTramRouteSpline(R3_MOKOTOW_DEPOT_GATE_M, '17');
  const depotGateMesh = new THREE.Mesh(
    createRoundedPanelGeometry(4.6, 4.2, 0.18, 0.06, 0.02),
    gateYellowMat,
  );
  depotGateMesh.position.set(gateSample.x, gateSample.y + 2.1, gateSample.z);

  const signBoard = new THREE.Mesh(
    createRoundedPanelGeometry(5.4, 0.72, 0.16, 0.04, 0.01),
    registerTramVram(
      new THREE.MeshBasicMaterial({ map: createLedDestinationTexture('ZAJEZDNIA R-3 MOKOTÓW') }),
      'material',
      'r3-sign',
    ),
  );
  signBoard.position.set(gateSample.x, gateSample.y + 5.75, gateSample.z);
  group.add(depotRoot, hallWallL, hallWallR, hallRoof, depotGateMesh, signBoard);

  // 2. Line 17 Corridor Landmarks: Służewiec Office Towers + Pole Mokotowskie Park Trees
  const line17Group = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const s = 180 + i * 115;
    const smp = sampleTramRouteSpline(s, '17');
    const side = i % 2 === 0 ? -1 : 1;
    const h = 24 + (i % 3) * 12;
    const bldg = new THREE.Mesh(createRoundedPanelGeometry(20, h, 22, 0.6, 0.15), officeGlassMat);
    bldg.position.set(smp.x + side * 34, h * 0.5, smp.z);
    line17Group.add(bldg);
  }

  const treeCrownGeo = registerTramVram(new THREE.SphereGeometry(2.4, 10, 8), 'geometry', 'mokotow-crown');
  const treeInst = new THREE.InstancedMesh(treeCrownGeo, foliageMat, 40);
  treeInst.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 40; i += 1) {
    const s = 1320 + i * 18;
    const smp = sampleTramRouteSpline(s, '17');
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(smp.x + side * 8.5, smp.y + 3.6, smp.z);
    dummy.updateMatrix();
    treeInst.setMatrixAt(i, dummy.matrix);
  }
  treeInst.instanceMatrix.needsUpdate = true;
  line17Group.add(treeInst);
  group.add(line17Group);

  return {
    group,
    update(snapshot: ITramSimulationSnapshot): void {
      const showDepot = snapshot.startMode === 'depot_r3_cold_dark' || snapshot.selectedLine === '17';
      depotRoot.visible = showDepot;
      hallWallL.visible = showDepot;
      hallWallR.visible = showDepot;
      hallRoof.visible = showDepot;
      depotGateMesh.visible = showDepot;
      signBoard.visible = showDepot;
      line17Group.visible = snapshot.selectedLine === '17';

      const isWinter = snapshot.weather === 'winter_ice';
      foliageMat.color.setHex(isWinter ? 0xe2e8f0 : 0x15803d);

      const gateSampleNow = sampleTramRouteSpline(R3_MOKOTOW_DEPOT_GATE_M, snapshot.selectedLine);
      depotGateMesh.position.set(
        gateSampleNow.x,
        gateSampleNow.y + 2.1 + snapshot.depotGateOpenRatio * 3.5,
        gateSampleNow.z,
      );
    },
  };
}
