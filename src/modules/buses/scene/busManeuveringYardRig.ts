import * as THREE from 'three';
import { getAcademyTrialById, type SurfaceLicenseId } from '../../../core';
import { sampleBusRouteSpline, type BusLineId } from '../routes';
import { registerBusVram } from '../vehicles/busVehicleAssets';

export interface IBusManeuveringYardRig {
  readonly group: THREE.Group;
  setTrial(trialId: SurfaceLicenseId | null, lineId: BusLineId): void;
  dispose(): void;
}

/**
 * Sculpted MZA R-1 Woronicza Academy Maneuvering Yard overlay:
 * - InstancedMesh (`frustumCulled = false`) reflective orange/white traffic cones (`ConeGeometry`, ZERO BoxGeometry!)
 * - Painted ground stop envelope & braking limit bar (`PlaneGeometry` + `polygonOffset`).
 */
export function createBusManeuveringYardRig(): IBusManeuveringYardRig {
  const group = new THREE.Group();
  group.name = 'mza-r1-maneuvering-yard-rig';
  group.visible = false;

  const maxCones = 32;
  const coneGeo = registerBusVram(
    new THREE.ConeGeometry(0.24, 0.78, 12),
    'geometry',
    'academy-cone-geo',
  );
  const coneMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.32,
      roughness: 0.42,
      metalness: 0.08,
    }),
    'material',
    'academy-cone-mat',
  );
  const ringGeo = registerBusVram(
    new THREE.CylinderGeometry(0.145, 0.185, 0.16, 12),
    'geometry',
    'academy-cone-stripe-geo',
  );
  const ringMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    }),
    'material',
    'academy-cone-stripe-mat',
  );

  const conesInst = new THREE.InstancedMesh(coneGeo, coneMat, maxCones);
  const ringsInst = new THREE.InstancedMesh(ringGeo, ringMat, maxCones);
  conesInst.frustumCulled = false;
  ringsInst.frustumCulled = false;
  conesInst.castShadow = true;
  group.add(conesInst, ringsInst);

  // Target Stop Bay Envelope ("Koperta") painted directly on asphalt
  const envelopeMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xf5c71a,
      emissive: 0xf5c71a,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.62,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
    'material',
    'academy-envelope-mat',
  );
  const envelopeGeo = registerBusVram(
    new THREE.PlaneGeometry(3.2, 13.5),
    'geometry',
    'academy-envelope-geo',
  );
  envelopeGeo.rotateX(-Math.PI * 0.5);
  const envelopeMesh = new THREE.Mesh(envelopeGeo, envelopeMat);
  group.add(envelopeMesh);

  const dummy = new THREE.Object3D();

  return {
    group,
    setTrial(trialId: SurfaceLicenseId | null, lineId: BusLineId): void {
      if (!trialId) {
        group.visible = false;
        return;
      }
      const trial = getAcademyTrialById(trialId);
      if (!trial || trial.moduleId !== 'buses') {
        group.visible = false;
        return;
      }
      group.visible = true;

      // Place target bay envelope
      const targetSmp = sampleBusRouteSpline(trial.targetStopS, lineId);
      const cosT = Math.cos(targetSmp.yawRad);
      const sinT = Math.sin(targetSmp.yawRad);
      envelopeMesh.position.set(
        targetSmp.x + cosT * trial.targetLateralOffsetM,
        targetSmp.y + 0.055,
        targetSmp.z - sinT * trial.targetLateralOffsetM,
      );
      envelopeMesh.rotation.y = targetSmp.yawRad;
      envelopeMesh.visible = trial.cones.length > 0;

      // Place cones
      for (let i = 0; i < maxCones; i += 1) {
        const cone = trial.cones[i];
        if (!cone) {
          dummy.position.set(0, -50, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
          dummy.updateMatrix();
          conesInst.setMatrixAt(i, dummy.matrix);
          ringsInst.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const smp = sampleBusRouteSpline(cone.sM, lineId);
        const cx = smp.x + Math.cos(smp.yawRad) * cone.lateralOffsetM;
        const cz = smp.z - Math.sin(smp.yawRad) * cone.lateralOffsetM;
        dummy.position.set(cx, smp.y + 0.39, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        conesInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(cx, smp.y + 0.44, cz);
        dummy.updateMatrix();
        ringsInst.setMatrixAt(i, dummy.matrix);
      }
      conesInst.instanceMatrix.needsUpdate = true;
      ringsInst.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
    },
  };
}
