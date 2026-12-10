import * as THREE from 'three';
import { coreAssetRegistry, getAcademyTrialById, type SurfaceLicenseId } from '../../../core';
import { sampleTramRouteSpline } from '../routes/line9SplineMath';
import type { TramLineId } from '../routes/tramRouteTypes';

export interface ITramManeuveringYardRig {
  readonly group: THREE.Group;
  setActiveTrial(trialId: SurfaceLicenseId | null, lineId: TramLineId): void;
}

const MAX_TRAM_CONES = 32;

/**
 * Builds the Tramwaje Warszawskie R-3 Mokotów maneuvering yard training markers:
 * sculpted orange/white reflective `ConeGeometry` (`InstancedMesh`, `frustumCulled = false`),
 * sculpted target stop-pole gate, and high-visibility painted rail stopping envelope.
 * Zero raw `BoxGeometry`.
 */
export function createTramManeuveringYardRig(): ITramManeuveringYardRig {
  const group = new THREE.Group();
  group.name = 'tw-r3-maneuvering-yard-rig';
  group.visible = false;

  const reg = <T extends THREE.BufferGeometry | THREE.Material>(
    asset: T,
    type: 'geometry' | 'material',
    name: string,
  ): T => {
    coreAssetRegistry.register('trams', `trams:${name}`, asset, type);
    return asset;
  };

  // Sculpted reflective cone body + white collar ring (InstancedMesh, frustumCulled = false)
  const coneGeo = reg(new THREE.ConeGeometry(0.18, 0.64, 14), 'geometry', 'tw-yard-cone-geo');
  const coneMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.3,
      roughness: 0.45,
      metalness: 0.08,
    }),
    'material',
    'tw-yard-cone-mat',
  );
  const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, MAX_TRAM_CONES);
  coneInst.frustumCulled = false;
  coneInst.castShadow = true;
  coneInst.count = 0;

  const bandGeo = reg(new THREE.CylinderGeometry(0.105, 0.13, 0.14, 14), 'geometry', 'tw-yard-band-geo');
  const bandMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    }),
    'material',
    'tw-yard-band-mat',
  );
  const bandInst = new THREE.InstancedMesh(bandGeo, bandMat, MAX_TRAM_CONES);
  bandInst.frustumCulled = false;
  bandInst.count = 0;
  group.add(coneInst, bandInst);

  // Target stop-zone yellow strip & sculpted stopping pole ("Słupek Przystankowy Egzaminacyjny")
  const zoneGroup = new THREE.Group();
  const stripGeo = reg(new THREE.PlaneGeometry(3.2, 6.2), 'geometry', 'tw-yard-zone-geo');
  stripGeo.rotateX(-Math.PI * 0.5);
  const stripMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.38,
      roughness: 0.5,
      depthWrite: false,
    }),
    'material',
    'tw-yard-zone-mat',
  );
  const stripMesh = new THREE.Mesh(stripGeo, stripMat);
  stripMesh.position.y = 0.04;
  zoneGroup.add(stripMesh);

  const poleGeo = reg(new THREE.CylinderGeometry(0.055, 0.065, 3.2, 12), 'geometry', 'tw-yard-pole-geo');
  const poleMat = reg(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, emissive: 0xd97706, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.4 }),
    'material',
    'tw-yard-pole-mat',
  );
  const signGeo = reg(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 20), 'geometry', 'tw-yard-sign-geo');
  signGeo.rotateX(Math.PI * 0.5);
  const signMat = reg(
    new THREE.MeshStandardMaterial({ color: 0xd91e2a, emissive: 0x991b1b, emissiveIntensity: 0.4, roughness: 0.3 }),
    'material',
    'tw-yard-sign-mat',
  );
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(2.0, 1.6, 0);
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(2.0, 2.95, 0);
  zoneGroup.add(pole, sign);
  group.add(zoneGroup);

  const dummy = new THREE.Object3D();

  return {
    group,
    setActiveTrial(trialId: SurfaceLicenseId | null, lineId: TramLineId): void {
      if (!trialId) {
        group.visible = false;
        coneInst.count = 0;
        bandInst.count = 0;
        return;
      }
      const spec = getAcademyTrialById(trialId);
      if (!spec || spec.moduleId !== 'trams') {
        group.visible = false;
        return;
      }

      group.visible = true;
      const targetSmp = sampleTramRouteSpline(spec.targetStopS, lineId);
      zoneGroup.position.set(targetSmp.x, targetSmp.y, targetSmp.z);
      zoneGroup.rotation.set(targetSmp.pitchRad, targetSmp.yawRad, 0, 'YXZ');

      const count = Math.min(MAX_TRAM_CONES, spec.cones.length);
      coneInst.count = count;
      bandInst.count = count;
      for (let i = 0; i < count; i += 1) {
        const c = spec.cones[i];
        const smp = sampleTramRouteSpline(c.sM, lineId);
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);
        const wx = smp.x + cosY * c.lateralOffsetM;
        const wz = smp.z - sinY * c.lateralOffsetM;

        dummy.position.set(wx, smp.y + 0.32, wz);
        dummy.rotation.set(0, smp.yawRad, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(wx, smp.y + 0.39, wz);
        dummy.updateMatrix();
        bandInst.setMatrixAt(i, dummy.matrix);
      }
      coneInst.instanceMatrix.needsUpdate = true;
      bandInst.instanceMatrix.needsUpdate = true;
    },
  };
}
