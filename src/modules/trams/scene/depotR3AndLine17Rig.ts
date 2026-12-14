import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import { sampleTramRouteSpline, type TramLineId } from '../routes';
import { createDepotR3HallRig } from './depotR3HallBuilder';
import {
  DEPOT_R3_HALL_GATE_S_M,
  DEPOT_R3_HALL_START_S_M,
} from './depotR3LayoutSpec';
import { createDepotR3MaterialSuite } from './depotR3Materials';
import { createDepotR3PerimeterAndGateGroup } from './depotR3PerimeterAndGateBuilder';
import { createDepotR3WoroniczaTurnoutGroup } from './depotR3WoroniczaTurnoutBuilder';
import { createDepotR3YardRig } from './depotR3YardBuilder';

export interface IDepotR3AndLine17Rig {
  readonly group: THREE.Group;
  update(snapshot: ITramSimulationSnapshot, elapsedSec?: number): void;
}

function alignDepotComplexToTrackChord(depotRoot: THREE.Group, lineId: TramLineId): void {
  const back = sampleTramRouteSpline(DEPOT_R3_HALL_START_S_M, lineId);
  const gate = sampleTramRouteSpline(DEPOT_R3_HALL_GATE_S_M, lineId);
  const hallYaw = Math.atan2(-(gate.x - back.x), -(gate.z - back.z));
  depotRoot.position.set((back.x + gate.x) * 0.5, back.y, (back.z + gate.z) * 0.5);
  depotRoot.rotation.set(0, hallYaw, 0);
}

/**
 * Composes the complete enclosed Zajezdnia Tramwajowa R-3 Mokotów (ul. Woronicza) complex:
 * 3-bay steel-truss hall with clerestory glazing, recessed inspection pits, overhead 5.35m
 * catenary, cobblestone/ballast turnout yard with cantilevers, outdoor stabling tracks,
 * enclosed perimeter fence, security gatehouse & Woronicza exit gantry portal, depot SB signals,
 * and the curved Woronicza mainline turnout junction.
 */
export function createDepotR3AndLine17Rig(maxAniso = 4): IDepotR3AndLine17Rig {
  const group = new THREE.Group();
  const depotRoot = new THREE.Group();
  const mats = createDepotR3MaterialSuite(maxAniso);

  const hallRig = createDepotR3HallRig(mats);
  const yardRig = createDepotR3YardRig(mats);
  const perimeterGroup = createDepotR3PerimeterAndGateGroup(mats);
  const woroniczaTurnoutGroup = createDepotR3WoroniczaTurnoutGroup(mats);

  // Single wide-radius warm-neutral workshop fill light for uniform non-clipping hall illumination
  const fillHall = new THREE.PointLight(0xfff5e4, 2.35, 56, 1.1);
  fillHall.position.set(0, 5.6, -2);

  depotRoot.add(hallRig.group, yardRig.group, perimeterGroup, fillHall);
  depotRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.receiveShadow = true;
    }
  });

  alignDepotComplexToTrackChord(depotRoot, '17');
  group.add(depotRoot, woroniczaTurnoutGroup);
  let alignedLine: TramLineId = '17';

  return {
    group,
    update(snapshot: ITramSimulationSnapshot, elapsedSec = 0): void {
      const showDepot = snapshot.selectedLine === '17';
      depotRoot.visible = showDepot;
      fillHall.visible = showDepot;
      woroniczaTurnoutGroup.visible = showDepot;
      if (!showDepot) return;

      if (snapshot.selectedLine !== alignedLine) {
        alignedLine = snapshot.selectedLine;
        alignDepotComplexToTrackChord(depotRoot, alignedLine);
      }

      // Keep exit portal sightline unobstructed (leaf parked cleanly at y >= 4.55m, rising to 5.65m)
      const openRatio = Math.max(0, Math.min(1, snapshot.depotGateOpenRatio));
      hallRig.exitGateLeaf.position.y = 4.55 + openRatio * 1.1;
      hallRig.exitGateLeaf.visible = openRatio < 0.96;

      const exitCleared = snapshot.r3Startup.readyForExitSignal || openRatio > 0.75;
      yardRig.update(exitCleared, elapsedSec);
    },
  };
}
