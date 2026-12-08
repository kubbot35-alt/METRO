import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getStationPlatformSide } from '../../domain/trackGeometry';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ISimulationSnapshot } from '../../domain/types';

export interface IHandoverDriverNpcRig {
  sync(snapshot: ISimulationSnapshot, alignment: TrackAlignment, elapsedSec: number): void;
  dispose(): void;
}

export function buildHandoverDriverNpcRig(scene: THREE.Scene): IHandoverDriverNpcRig {
  const root = new THREE.Group();
  root.name = 'HandoverDriverNpcRig';
  root.visible = false;

  const disposables: Array<{ dispose(): void }> = [];

  const uniformMat = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.68, metalness: 0.08 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.72, metalness: 0.04 });
  const hiVisMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.15, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.62, metalness: 0.02 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.25 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.18 });
  const tabletMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.6 });
  const tabletScreenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.25 });

  // Sculpted organic anatomy (ZERO BoxGeometry)
  const legGeo = new THREE.CapsuleGeometry(0.088, 0.58, 8, 16);
  const shoeGeo = new THREE.CapsuleGeometry(0.072, 0.12, 6, 12);
  shoeGeo.rotateX(Math.PI / 2);
  const torsoGeo = new THREE.CapsuleGeometry(0.185, 0.36, 10, 20);
  const collarGeo = new THREE.CylinderGeometry(0.095, 0.125, 0.11, 18);
  const headGeo = new THREE.SphereGeometry(0.125, 20, 16);
  const capCrownGeo = new THREE.CylinderGeometry(0.132, 0.122, 0.085, 20);
  const capBandGeo = new THREE.CylinderGeometry(0.126, 0.126, 0.022, 20);
  const visorShape = new THREE.Shape();
  visorShape.absarc(0, 0, 0.125, -Math.PI * 0.45, Math.PI * 0.45, false);
  visorShape.quadraticCurveTo(0.04, 0, 0, -0.115);
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, { depth: 0.015, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
  visorGeo.rotateX(Math.PI / 2);
  const armGeo = new THREE.CapsuleGeometry(0.056, 0.42, 8, 14);
  const handGeo = new THREE.SphereGeometry(0.052, 14, 12);
  const tabletGeo = new RoundedBoxGeometry(0.22, 0.28, 0.02, 2, 0.008);
  const tabletScreenGeo = new THREE.PlaneGeometry(0.18, 0.23);

  disposables.push(
    uniformMat, shirtMat, hiVisMat, skinMat, badgeMat, shoeMat, tabletMat, tabletScreenMat,
    legGeo, shoeGeo, torsoGeo, collarGeo, headGeo, capCrownGeo, capBandGeo, visorGeo,
    armGeo, handGeo, tabletGeo, tabletScreenGeo,
  );

  const leftLeg = new THREE.Mesh(legGeo, uniformMat);
  leftLeg.position.set(-0.105, 0.42, 0);
  const rightLeg = new THREE.Mesh(legGeo, uniformMat);
  rightLeg.position.set(0.105, 0.42, 0);

  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(-0.105, 0.075, 0.04);
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0.105, 0.075, 0.04);

  const torso = new THREE.Mesh(torsoGeo, uniformMat);
  torso.position.set(0, 1.08, 0);
  const collar = new THREE.Mesh(collarGeo, shirtMat);
  collar.position.set(0, 1.4, 0);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  const head = new THREE.Mesh(headGeo, skinMat);
  const capCrown = new THREE.Mesh(capCrownGeo, uniformMat);
  capCrown.position.set(0, 0.1, 0);
  const capBand = new THREE.Mesh(capBandGeo, hiVisMat);
  capBand.position.set(0, 0.068, 0);
  const capEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 16), badgeMat);
  capEmblem.rotation.x = Math.PI / 2;
  capEmblem.position.set(0, 0.1, 0.125);
  disposables.push(capEmblem.geometry);
  const visor = new THREE.Mesh(visorGeo, shoeMat);
  visor.position.set(0, 0.062, 0.045);
  visor.rotation.y = -Math.PI / 2;
  headGroup.add(head, capCrown, capBand, capEmblem, visor);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.24, 1.32, 0);
  const leftArm = new THREE.Mesh(armGeo, uniformMat);
  leftArm.position.set(0, -0.22, 0);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.45, 0.04);
  const tablet = new THREE.Mesh(tabletGeo, tabletMat);
  tablet.position.set(0.06, -0.42, 0.14);
  tablet.rotation.x = -0.55;
  const tabletScreen = new THREE.Mesh(tabletScreenGeo, tabletScreenMat);
  tabletScreen.position.set(0.06, -0.415, 0.155);
  tabletScreen.rotation.x = -0.55;
  leftArmPivot.add(leftArm, leftHand, tablet, tabletScreen);
  leftArmPivot.rotation.x = -0.48;

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.24, 1.32, 0);
  const rightArm = new THREE.Mesh(armGeo, uniformMat);
  rightArm.position.set(0, -0.22, 0);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.45, 0);
  rightArmPivot.add(rightArm, rightHand);

  root.add(leftLeg, rightLeg, leftShoe, rightShoe, torso, collar, headGroup, leftArmPivot, rightArmPivot);
  scene.add(root);

  return {
    sync(snapshot: ISimulationSnapshot, alignment: TrackAlignment, elapsedSec: number): void {
      const handover = snapshot.crewHandover;
      const showNpc =
        Boolean(handover?.active) &&
        (handover?.phase === 'driver_exiting' || handover?.phase === 'logbook_open') &&
        (handover?.npcExitProgress01 ?? 0) > 0.02;

      root.visible = showNpc;
      if (!showNpc || !handover) {
        return;
      }

      const sideSign = getStationPlatformSide(snapshot.currentStation.station) === 'left' ? -1 : 1;
      const t = handover.npcExitProgress01;
      // Step out from cab side door (1.65m) onto the platform (2.85m) and step slightly back toward the incoming driver
      const lateralM = sideSign * (1.62 + t * 1.25);
      const longitudinalM = snapshot.kinematics.positionM - 1.25 - t * 1.45;
      const pt = alignment.toWorldPoint(longitudinalM, lateralM, 1.02, false);
      const frame = alignment.sample(longitudinalM);

      root.position.set(pt.x, pt.y + Math.abs(Math.sin(t * Math.PI * 3)) * 0.04 * (1 - t), pt.z);
      // Face toward the waiting player standing near W4
      root.rotation.set(0, frame.yaw + (sideSign < 0 ? Math.PI * 0.15 : -Math.PI * 0.15), 0);

      // Subtle greeting gesture with right hand once stepped onto platform
      if (t >= 0.7) {
        rightArmPivot.rotation.x = -0.95;
        rightArmPivot.rotation.z = -0.35 + Math.sin(elapsedSec * 5.2) * 0.18;
      } else {
        rightArmPivot.rotation.x = Math.sin(t * Math.PI * 4) * 0.25;
        rightArmPivot.rotation.z = 0;
      }
      headGroup.rotation.y = Math.sin(elapsedSec * 1.4) * 0.08;
    },
    dispose(): void {
      scene.remove(root);
      disposables.forEach((d) => d.dispose());
    },
  };
}
