import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STATION_DUTY_TASK_CATALOG } from '../../domain/stationDutyCatalog';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ISimulationSnapshot } from '../../domain/types';
import { createAedSignTexture } from '../textures/stationMicroTextures';

export interface IStationDutyPropsRig {
  readonly group: THREE.Group;
  readonly interactiveMeshes: readonly THREE.Mesh[];
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void;
  dispose(): void;
}

export function buildStationDutyPropsRig(scene: THREE.Scene): IStationDutyPropsRig {
  const disposables: Array<{ dispose(): void }> = [];
  const group = new THREE.Group();
  group.name = 'StationDutySomPropsGroup';
  group.visible = false;
  scene.add(group);

  const hitGeo = new THREE.SphereGeometry(0.95, 10, 10);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const beaconRingGeo = new THREE.TorusGeometry(0.36, 0.04, 10, 24);
  const beaconCoreGeo = new THREE.OctahedronGeometry(0.16, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  disposables.push(hitGeo, hitMat, beaconRingGeo, beaconCoreGeo, beaconMat);

  // Active task floating indicator beacon
  const activeBeacon = new THREE.Group();
  activeBeacon.add(new THREE.Mesh(beaconRingGeo, beaconMat), new THREE.Mesh(beaconCoreGeo, beaconMat));
  group.add(activeBeacon);

  // 1. Escalator / ZTM Gate Control Pedestal (RoundedBoxGeometry + CylinderGeometry STOP dome)
  const escalatorGroup = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.78 });
  const redButtonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.65, roughness: 0.3 });
  const pedBodyGeo = new RoundedBoxGeometry(0.62, 1.12, 0.56, 3, 0.08);
  const stopBtnGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.07, 16);
  const escHit = new THREE.Mesh(hitGeo, hitMat);
  escHit.userData.walkInteractableId = 'som_escalator';
  escHit.position.y = 0.9;
  const pedBody = new THREE.Mesh(pedBodyGeo, steelMat);
  pedBody.position.y = 0.56;
  const stopBtn = new THREE.Mesh(stopBtnGeo, redButtonMat);
  stopBtn.position.set(0, 1.15, 0);
  escalatorGroup.add(pedBody, stopBtn, escHit);
  group.add(escalatorGroup);
  disposables.push(steelMat, redButtonMat, pedBodyGeo, stopBtnGeo);

  // 2. Yellow SOS Emergency Pillar (CylinderGeometry + flashing amber CapsuleGeometry beacon)
  const sosGroup = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.34, metalness: 0.3 });
  const sosAmberMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.0, roughness: 0.2 });
  const sosColGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.85, 20);
  const sosPanelGeo = new RoundedBoxGeometry(0.28, 0.42, 0.12, 2, 0.03);
  const sosBeaconGeo = new THREE.CapsuleGeometry(0.09, 0.14, 6, 12);
  const sosHit = new THREE.Mesh(hitGeo, hitMat);
  sosHit.userData.walkInteractableId = 'som_sos';
  sosHit.position.y = 1.2;
  const sosCol = new THREE.Mesh(sosColGeo, yellowMat);
  sosCol.position.y = 0.92;
  const sosPanel = new THREE.Mesh(sosPanelGeo, steelMat);
  sosPanel.position.set(0, 1.24, 0.18);
  const sosLamp = new THREE.Mesh(sosBeaconGeo, sosAmberMat);
  sosLamp.position.y = 1.98;
  sosGroup.add(sosCol, sosPanel, sosLamp, sosHit);
  group.add(sosGroup);
  disposables.push(yellowMat, sosAmberMat, sosColGeo, sosPanelGeo, sosBeaconGeo);

  // 3. Unattended Suitcase + Deployable Safety Cones & Hazard Tape (ZERO BoxGeometry!)
  const luggageGroup = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.58, metalness: 0.22 });
  const bagBodyGeo = new RoundedBoxGeometry(0.56, 0.46, 0.28, 3, 0.07);
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.44, 0),
    new THREE.Vector3(-0.14, 0.64, 0),
    new THREE.Vector3(0.14, 0.64, 0),
    new THREE.Vector3(0.14, 0.44, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(handleCurve, 16, 0.018, 8, false);
  const lugHit = new THREE.Mesh(hitGeo, hitMat);
  lugHit.userData.walkInteractableId = 'som_luggage';
  lugHit.position.y = 0.5;
  const bagBody = new THREE.Mesh(bagBodyGeo, bagMat);
  bagBody.position.y = 0.25;
  luggageGroup.add(bagBody, new THREE.Mesh(handleGeo, steelMat), lugHit);

  // Perimeter cones + hazard tape loop (toggled when conesDeployed === true)
  const perimeterGroup = new THREE.Group();
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.28, roughness: 0.4 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.42, roughness: 0.35 });
  const coneGeo = new THREE.ConeGeometry(0.17, 0.56, 16);
  const coneBaseGeo = new THREE.TorusGeometry(0.18, 0.035, 8, 18);
  coneBaseGeo.rotateX(Math.PI / 2);
  const coneCorners: ReadonlyArray<readonly [number, number]> = [
    [-1.1, -1.1],
    [1.1, -1.1],
    [1.1, 1.1],
    [-1.1, 1.1],
  ];
  for (const [cx, cz] of coneCorners) {
    const c = new THREE.Mesh(coneGeo, coneMat);
    c.position.set(cx, 0.28, cz);
    const b = new THREE.Mesh(coneBaseGeo, bagMat);
    b.position.set(cx, 0.035, cz);
    perimeterGroup.add(c, b);
  }
  const tapeLoopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-1.1, 0.44, -1.1),
      new THREE.Vector3(1.1, 0.44, -1.1),
      new THREE.Vector3(1.1, 0.44, 1.1),
      new THREE.Vector3(-1.1, 0.44, 1.1),
    ],
    true,
  );
  const tapeGeo = new THREE.TubeGeometry(tapeLoopCurve, 32, 0.024, 6, true);
  perimeterGroup.add(new THREE.Mesh(tapeGeo, tapeMat));
  perimeterGroup.visible = false;
  luggageGroup.add(perimeterGroup);
  group.add(luggageGroup);
  disposables.push(bagMat, bagBodyGeo, handleGeo, coneMat, tapeMat, coneGeo, coneBaseGeo, tapeGeo);

  // 4. Realistic AED Defibrillator Cabinet with authentic medical icon face + stainless pedestal
  const aedGroup = new THREE.Group();
  const aedTex = createAedSignTexture(4);
  const aedGreenMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.36, metalness: 0.24 });
  const aedFaceMat = new THREE.MeshStandardMaterial({ map: aedTex, emissiveMap: aedTex, emissive: 0x34d399, emissiveIntensity: 0.36, roughness: 0.3 });
  const aedPostGeo = new THREE.CylinderGeometry(0.055, 0.068, 1.48, 16);
  const aedPlinthGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.08, 18);
  const aedCabGeo = new RoundedBoxGeometry(0.44, 0.48, 0.2, 3, 0.04);
  const aedFaceGeo = new THREE.PlaneGeometry(0.36, 0.4);
  const aedHit = new THREE.Mesh(hitGeo, hitMat);
  aedHit.userData.walkInteractableId = 'som_aed';
  aedHit.position.y = 1.25;
  const aedPlinth = new THREE.Mesh(aedPlinthGeo, steelMat);
  aedPlinth.position.y = 0.04;
  const aedPost = new THREE.Mesh(aedPostGeo, steelMat);
  aedPost.position.y = 0.76;
  const aedCab = new THREE.Mesh(aedCabGeo, aedGreenMat);
  aedCab.position.set(0, 1.32, 0.12);
  const aedFaceFront = new THREE.Mesh(aedFaceGeo, aedFaceMat);
  aedFaceFront.position.set(0, 1.32, 0.226);
  const aedFaceBack = new THREE.Mesh(aedFaceGeo, aedFaceMat);
  aedFaceBack.position.set(0, 1.32, 0.014);
  aedFaceBack.rotation.y = Math.PI;
  aedGroup.add(aedPlinth, aedPost, aedCab, aedFaceFront, aedFaceBack, aedHit);
  group.add(aedGroup);
  disposables.push(aedTex, aedGreenMat, aedFaceMat, aedPostGeo, aedPlinthGeo, aedCabGeo, aedFaceGeo);

  const interactiveMeshes: readonly THREE.Mesh[] = [escHit, sosHit, lugHit, aedHit];
  let clock = 0;

  return {
    group,
    interactiveMeshes,
    update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void {
      const duty = snapshot.stationDuty;
      const show = Boolean(duty?.active && snapshot.gameMode === 'station_duty');
      group.visible = show;
      if (!show || !duty) return;
      clock += Math.max(0.01, Math.min(dtSec, 0.05));
      const sideSign = duty.platformSide === 'right' ? 1 : -1;
      const baseS = duty.stationDistanceM;
      const platformFloorY = 1.1;

      const place = (obj: THREE.Object3D, specKey: keyof typeof STATION_DUTY_TASK_CATALOG): void => {
        const spec = STATION_DUTY_TASK_CATALOG[specKey];
        const pt = alignment.toWorldPoint(baseS + spec.localZOffsetM, sideSign * spec.localXMultiplier, platformFloorY, false);
        obj.position.set(pt.x, pt.y, pt.z);
        obj.rotation.y = alignment.sample(baseS + spec.localZOffsetM).yaw;
      };

      place(escalatorGroup, 'escalator_reset');
      place(sosGroup, 'sos_phone');
      place(luggageGroup, 'unattended_luggage');
      place(aedGroup, 'aed_psd_check');

      luggageGroup.visible = duty.luggageVisible;
      perimeterGroup.visible = duty.conesDeployed;

      // Flash yellow SOS beacon when SOS task is active
      sosAmberMat.emissiveIntensity =
        duty.activeTaskKind === 'sos_phone' ? 0.55 + Math.abs(Math.sin(clock * 7.5)) * 0.95 : 0.25;

      // Float active task beacon over the active target
      if (duty.activeTaskKind) {
        activeBeacon.visible = true;
        const spec = STATION_DUTY_TASK_CATALOG[duty.activeTaskKind];
        const bob = Math.sin(clock * 4.2) * 0.1;
        const bPt = alignment.toWorldPoint(
          baseS + spec.localZOffsetM,
          sideSign * spec.localXMultiplier,
          platformFloorY + spec.propHeightY + 0.95 + bob,
          false,
        );
        activeBeacon.position.set(bPt.x, bPt.y, bPt.z);
        activeBeacon.rotation.y = clock * 2.2;
      } else {
        activeBeacon.visible = false;
      }
    },
    dispose(): void {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
