import * as THREE from 'three';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { ISimulationSnapshot } from '../domain/types';
import type { InspectionPointId } from '../domain/walkAroundTypes';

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
  const hitGeo = new THREE.SphereGeometry(0.62, 10, 10);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const doorHitGeo = new THREE.BoxGeometry(1.1, 2.2, 1.8);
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

  const frontCabHit = new THREE.Mesh(doorHitGeo, hitMat);
  frontCabHit.userData.walkInteractableId = 'front_cab';
  const rearCabHit = new THREE.Mesh(doorHitGeo, hitMat);
  rearCabHit.userData.walkInteractableId = 'rear_cab';
  const serviceBoardHit = new THREE.Mesh(doorHitGeo, hitMat);
  serviceBoardHit.userData.walkInteractableId = 'service_board';
  group.add(frontCabHit, rearCabHit, serviceBoardHit);

  const interactiveMeshes: readonly THREE.Mesh[] = [...markers.map((m) => m.hitMesh), frontCabHit, rearCabHit, serviceBoardHit];
  let clock = 0;

  return {
    group,
    interactiveMeshes,
    update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void {
      const wa = snapshot.walkAround;
      const show = Boolean(wa?.active);
      group.visible = show;
      if (!show || !wa) return;
      clock += Math.max(0.01, Math.min(dtSec, 0.05));
      const posM = snapshot.kinematics.positionM;
      const sideSign = wa.platformSide === 'right' ? 1 : -1;
      const fPt = alignment.toWorldPoint(posM - 1.5, sideSign * 1.65, 1.7, false);
      frontCabHit.position.set(fPt.x, fPt.y, fPt.z);
      const rPt = alignment.toWorldPoint(posM - 116.0, sideSign * 1.65, 1.7, false);
      rearCabHit.position.set(rPt.x, rPt.y, rPt.z);
      const sbPt = alignment.toWorldPoint(posM + 4.2, -3.65, 1.58, false);
      serviceBoardHit.position.set(sbPt.x, sbPt.y, sbPt.z);
      serviceBoardHit.visible = wa.location === 'depot';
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
