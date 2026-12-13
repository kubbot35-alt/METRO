import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import { R3_MOKOTOW_DEPOT_GATE_M, sampleTramRouteSpline } from '../routes';
import {
  createLedDestinationTexture,
  createRoundedPanelGeometry,
  registerTramVram,
} from '../vehicles/tramVehicleAssets';
import { createDepotR3YardPropsRig } from './depotR3YardPropsBuilder';

export interface IDepotR3AndLine17Rig {
  readonly group: THREE.Group;
  update(snapshot: ITramSimulationSnapshot, elapsedSec?: number): void;
}

/**
 * Zajezdnia Tramwajowa R-3 Mokotów hall, parallel storage tracks, and bi-parting sliding depot doors.
 * Shown strictly during `depot_r3_cold_dark` pull-out runs so Line 17 quick-start opens cleanly onto
 * the full 2026 Warsaw streetscape & PBR cityscape.
 */
export function createDepotR3AndLine17Rig(): IDepotR3AndLine17Rig {
  const group = new THREE.Group();

  const brickMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x7c3420, roughness: 0.82, metalness: 0.08 }),
    'material',
    'r3-brick',
  );
  const steelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.48, metalness: 0.62 }),
    'material',
    'r3-steel',
  );
  const gateYellowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xe6b91c, roughness: 0.42, metalness: 0.22 }),
    'material',
    'r3-gate-mat',
  );

  // Zajezdnia Tramwajowa R-3 Mokotów Hall & Parallel Yard Tracks (s = 8..62m)
  const depotRoot = new THREE.Group();
  const depotSample = sampleTramRouteSpline(35, '17');
  depotRoot.position.set(depotSample.x, depotSample.y, depotSample.z);

  const hallWallL = new THREE.Mesh(createRoundedPanelGeometry(0.6, 6.2, 54, 0.08, 0.02), brickMat);
  hallWallL.position.set(-8.5, 3.1, 0);
  const hallWallR = new THREE.Mesh(createRoundedPanelGeometry(0.6, 6.2, 54, 0.08, 0.02), brickMat);
  hallWallR.position.set(8.5, 3.1, 0);
  const hallRoof = new THREE.Mesh(createRoundedPanelGeometry(17.8, 0.45, 55, 0.1, 0.03), steelMat);
  hallRoof.position.set(0, 6.3, 0);
  depotRoot.add(hallWallL, hallWallR, hallRoof);

  const yardTrackGeo = createRoundedPanelGeometry(2.6, 0.12, 50, 0.04, 0.01);
  for (const offset of [-4.8, 4.8]) {
    const yt = new THREE.Mesh(yardTrackGeo, steelMat);
    yt.position.set(offset, 0.05, 0);
    depotRoot.add(yt);
  }

  // Bi-parting horizontal sliding depot doors at R3_MOKOTOW_DEPOT_GATE_M
  const gateSample = sampleTramRouteSpline(R3_MOKOTOW_DEPOT_GATE_M, '17');
  const gatePortalGroup = new THREE.Group();
  gatePortalGroup.position.set(gateSample.x, gateSample.y, gateSample.z);

  const pillarGeo = createRoundedPanelGeometry(0.45, 6.2, 0.45, 0.04, 0.01);
  const pillarL = new THREE.Mesh(pillarGeo, brickMat);
  pillarL.position.set(-2.65, 3.1, 0);
  const pillarR = new THREE.Mesh(pillarGeo, brickMat);
  pillarR.position.set(2.65, 3.1, 0);

  const doorLeafGeo = createRoundedPanelGeometry(2.25, 4.2, 0.16, 0.05, 0.015);
  const doorGlassGeo = createRoundedPanelGeometry(1.5, 1.15, 0.18, 0.03, 0.01);
  const doorGlassMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.5 }),
    'material',
    'r3-gate-window',
  );
  const depotDoorLeft = new THREE.Mesh(doorLeafGeo, gateYellowMat);
  depotDoorLeft.position.set(-1.14, 2.1, 0);
  const glassL = new THREE.Mesh(doorGlassGeo, doorGlassMat);
  glassL.position.set(0, 0.65, 0);
  depotDoorLeft.add(glassL);

  const depotDoorRight = new THREE.Mesh(doorLeafGeo, gateYellowMat);
  depotDoorRight.position.set(1.14, 2.1, 0);
  const glassR = new THREE.Mesh(doorGlassGeo, doorGlassMat);
  glassR.position.set(0, 0.65, 0);
  depotDoorRight.add(glassR);

  const yardProps = createDepotR3YardPropsRig();
  depotRoot.add(yardProps.group);

  const signBoard = new THREE.Mesh(
    createRoundedPanelGeometry(6.4, 0.78, 0.22, 0.04, 0.01),
    registerTramVram(
      new THREE.MeshBasicMaterial({ map: createLedDestinationTexture('ZAJEZDNIA R-3 MOKOTÓW · WORONICZA') }),
      'material',
      'r3-sign',
    ),
  );
  signBoard.position.set(0, 5.9, 0);
  gatePortalGroup.add(pillarL, pillarR, depotDoorLeft, depotDoorRight, signBoard);

  depotRoot.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  gatePortalGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.add(depotRoot, gatePortalGroup);

  return {
    group,
    update(snapshot: ITramSimulationSnapshot, elapsedSec = 0): void {
      const showDepot = snapshot.startMode === 'depot_r3_cold_dark';
      depotRoot.visible = showDepot;
      gatePortalGroup.visible = showDepot;
      if (!showDepot) return;

      const gateSampleNow = sampleTramRouteSpline(R3_MOKOTOW_DEPOT_GATE_M, snapshot.selectedLine);
      gatePortalGroup.position.set(gateSampleNow.x, gateSampleNow.y, gateSampleNow.z);
      const slideOffset = snapshot.depotGateOpenRatio * 2.25;
      depotDoorLeft.position.x = -1.14 - slideOffset;
      depotDoorRight.position.x = 1.14 + slideOffset;

      const exitCleared = snapshot.r3Startup.readyForExitSignal || snapshot.depotGateOpenRatio > 0.75;
      yardProps.update(exitCleared, elapsedSec);
    },
  };
}
