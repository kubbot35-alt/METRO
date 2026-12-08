import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { ISimulationSnapshot } from '../domain/types';
import type { InspectionPointId, TunnelInteractableId } from '../domain/walkAroundTypes';

export interface IWalkAroundVisualsRig {
  readonly group: THREE.Group;
  readonly interactiveMeshes: readonly THREE.Mesh[];
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void;
  dispose(): void;
}

interface ICheckpointMarker {
  readonly id: InspectionPointId;
  readonly root: THREE.Group;
  readonly ringMat: THREE.MeshStandardMaterial;
  readonly coreMat: THREE.MeshStandardMaterial;
  readonly hitMesh: THREE.Mesh;
}

export function buildWalkAroundVisualsRig(scene: THREE.Scene): IWalkAroundVisualsRig {
  const disposables: Array<{ dispose(): void }> = [];
  const group = new THREE.Group();
  group.name = 'WalkAroundInspectionMarkers';
  group.visible = false;
  scene.add(group);
  const ringGeo = new THREE.TorusGeometry(0.28, 0.032, 10, 24);
  const coreGeo = new THREE.OctahedronGeometry(0.13, 0);
  const hitGeo = new THREE.SphereGeometry(0.72, 10, 10);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const doorHitGeo = new THREE.CylinderGeometry(0.82, 0.82, 2.2, 12);
  disposables.push(ringGeo, coreGeo, hitGeo, hitMat, doorHitGeo);

  const ids: readonly InspectionPointId[] = ['coupler', 'shoe', 'lights_glass'];
  const markers: ICheckpointMarker[] = ids.map((id) => {
    const root = new THREE.Group();
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.78, roughness: 0.25 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.92, roughness: 0.2 });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData.walkInteractableId = id;
    root.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(coreGeo, coreMat), hitMesh);
    group.add(root);
    disposables.push(ringMat, coreMat);
    return { id, root, ringMat, coreMat, hitMesh };
  });

  // Sculpted non-BoxGeometry Tunnel Intervention Prop Rig (red brake valve / collector lever / track obstacle)
  const tunnelPropRoot = new THREE.Group();
  tunnelPropRoot.visible = false;
  const valveWheelGeo = new THREE.TorusGeometry(0.22, 0.036, 10, 22);
  const valveStemGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.34, 14);
  valveStemGeo.rotateZ(Math.PI / 2);
  const obstacleGeo = new RoundedBoxGeometry(0.58, 0.38, 0.42, 3, 0.08);
  const redAlertMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.82,
    roughness: 0.3,
    metalness: 0.55,
  });
  const amberAlertMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.32,
  });
  const tunnelValveMesh = new THREE.Mesh(valveWheelGeo, redAlertMat);
  const tunnelStemMesh = new THREE.Mesh(valveStemGeo, amberAlertMat);
  const tunnelObstacleMesh = new THREE.Mesh(obstacleGeo, amberAlertMat);
  const tunnelRingMesh = new THREE.Mesh(ringGeo, redAlertMat);
  tunnelRingMesh.position.y = 0.45;
  const tunnelHitMesh = new THREE.Mesh(hitGeo, hitMat);
  tunnelHitMesh.userData.walkInteractableId = 'tunnel_valve' as TunnelInteractableId;
  tunnelPropRoot.add(tunnelValveMesh, tunnelStemMesh, tunnelObstacleMesh, tunnelRingMesh, tunnelHitMesh);
  group.add(tunnelPropRoot);
  disposables.push(valveWheelGeo, valveStemGeo, obstacleGeo, redAlertMat, amberAlertMat);

  const frontCabHit = new THREE.Mesh(doorHitGeo, hitMat);
  frontCabHit.userData.walkInteractableId = 'front_cab';
  const rearCabHit = new THREE.Mesh(doorHitGeo, hitMat);
  rearCabHit.userData.walkInteractableId = 'rear_cab';
  const serviceBoardHit = new THREE.Mesh(doorHitGeo, hitMat);
  serviceBoardHit.userData.walkInteractableId = 'service_board';
  group.add(frontCabHit, rearCabHit, serviceBoardHit);

  const interactiveMeshes: readonly THREE.Mesh[] = [
    ...markers.map((m) => m.hitMesh),
    tunnelHitMesh,
    frontCabHit,
    rearCabHit,
    serviceBoardHit,
  ];
  let clock = 0;

  return {
    group,
    interactiveMeshes,
    update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void {
      const wa = snapshot.walkAround;
      const show = Boolean(wa?.active && wa.location !== 'som_station');
      group.visible = show;
      if (!show || !wa) return;
      clock += Math.max(0.01, Math.min(dtSec, 0.05));
      const posM = snapshot.kinematics.positionM;
      const sideSign = wa.location === 'tunnel' ? 1 : wa.platformSide === 'right' ? 1 : -1;
      const fPt = alignment.toWorldPoint(posM - 1.5, sideSign * 1.65, 1.7, false);
      frontCabHit.position.set(fPt.x, fPt.y, fPt.z);
      const rPt = alignment.toWorldPoint(posM - 116.0, sideSign * 1.65, 1.7, false);
      rearCabHit.position.set(rPt.x, rPt.y, rPt.z);
      const sbPt = alignment.toWorldPoint(posM + 4.2, -3.65, 1.58, false);
      serviceBoardHit.position.set(sbPt.x, sbPt.y, sbPt.z);
      serviceBoardHit.visible = wa.location === 'depot';

      // Tunnel intervention prop positioning
      const ti = snapshot.tunnelIntervention;
      const showTunnelProp = Boolean(ti?.active && wa.location === 'tunnel');
      tunnelPropRoot.visible = showTunnelProp;
      if (showTunnelProp && ti) {
        const pt = alignment.toWorldPoint(posM + ti.targetLocalZ, ti.targetLocalX, ti.targetHeightY, false);
        tunnelPropRoot.position.set(pt.x, pt.y, pt.z);
        tunnelRingMesh.rotation.y = clock * 2.6;
        tunnelRingMesh.position.y = 0.45 + Math.sin(clock * 4.5) * 0.08;
        const isObstacle = ti.kind === 'track_obstacle';
        tunnelValveMesh.visible = !isObstacle;
        tunnelStemMesh.visible = !isObstacle;
        tunnelObstacleMesh.visible = isObstacle;
        tunnelHitMesh.userData.walkInteractableId =
          ti.kind === 'brake_valve_car3'
            ? 'tunnel_valve'
            : ti.kind === 'collector_shoe_bogie'
              ? 'tunnel_shoe'
              : 'tunnel_obstacle';
      }

      const showCheckpoints = wa.location === 'depot';
      markers.forEach((m, idx) => {
        const cp = wa.checkpoints.find((c) => c.id === m.id);
        m.root.visible = showCheckpoints && Boolean(cp);
        if (!cp) return;
        const bob = Math.sin(clock * 3.4 + idx * 1.3) * 0.06;
        const pt = alignment.toWorldPoint(posM + cp.localZ, cp.localX, cp.heightY + bob, false);
        m.root.position.set(pt.x, pt.y, pt.z);
        m.root.rotation.y = clock * 1.5;
        const hex = cp.inspected ? 0x10b981 : 0xf59e0b;
        m.ringMat.color.setHex(hex);
        m.ringMat.emissive.setHex(hex);
        m.coreMat.emissive.setHex(cp.inspected ? 0x34d399 : 0xfacc15);
        m.ringMat.emissiveIntensity = cp.inspected ? 0.65 : 0.78 + Math.sin(clock * 5.2) * 0.16;
      });
    },
    dispose(): void {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
