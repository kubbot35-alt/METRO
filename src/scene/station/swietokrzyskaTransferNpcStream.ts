import * as THREE from 'three';
import {
  computeTransferPassengerPose,
  type SwietokrzyskaHubVariant,
} from '../../domain/swietokrzyskaTransferHub';

/**
 * Lightweight animator interface for the Świętokrzyska transfer corridor NPC stream.
 */
export interface ITransferNpcStreamAnimator {
  readonly group: THREE.Group;
  update(elapsedSec: number): void;
}

interface ICommuterRig {
  readonly root: THREE.Group;
  readonly leftLeg: THREE.Mesh;
  readonly rightLeg: THREE.Mesh;
  readonly leftArm: THREE.Mesh;
  readonly rightArm: THREE.Mesh;
}

const COMMUTER_COUNT = 12;

const COAT_PALETTE = [
  0x1e3a5f,
  0x334155,
  0x7c2d12,
  0x1e293b,
  0x14532d,
  0x4c1d95,
  0x9a3412,
  0x0f766e,
] as const;

const SKIN_PALETTE = [0xf1c29b, 0xe8b48c, 0xdba078] as const;

/**
 * Builds a lightweight bidirectional stream of AI commuters walking along the
 * Świętokrzyska M1 ↔ M2 transfer stairs, escalators, and connecting corridor.
 *
 * All geometries and materials are shared across commuters and registered in `disposables`.
 * Zero heap allocations occur inside `update(elapsedSec)`.
 *
 * @param variant - Architectural variant (`'M1'` for A14 under-platform descent, `'M2'` for C11 mezzanine exit).
 * @param disposables - Station disposal bag for automatic WebGL cleanup.
 * @returns Group and per-frame animator invoked only when Świętokrzyska is visible.
 */
export function buildSwietokrzyskaTransferNpcStream(
  variant: SwietokrzyskaHubVariant,
  disposables: Array<{ dispose(): void }>,
): ITransferNpcStreamAnimator {
  const group = new THREE.Group();
  group.name = `SwietokrzyskaTransferNpcStream_${variant}`;

  const torsoGeo = new THREE.CapsuleGeometry(0.17, 0.44, 4, 8);
  const headGeo = new THREE.SphereGeometry(0.125, 10, 10);
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.48, 3, 6);
  const armGeo = new THREE.CapsuleGeometry(0.052, 0.36, 3, 6);
  const bagGeo = new THREE.BoxGeometry(0.24, 0.32, 0.12);
  disposables.push(torsoGeo, headGeo, legGeo, armGeo, bagGeo);

  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.05 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.12 });
  const coatMats = COAT_PALETTE.map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0.08 }),
  );
  const skinMats = SKIN_PALETTE.map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.68, metalness: 0.04 }),
  );
  disposables.push(trouserMat, bagMat, ...coatMats, ...skinMats);

  const rigs: ICommuterRig[] = [];

  for (let i = 0; i < COMMUTER_COUNT; i += 1) {
    const root = new THREE.Group();
    const coatMat = coatMats[i % coatMats.length];
    const skinMat = skinMats[i % skinMats.length];

    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 1.12;
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.59;

    const leftLeg = new THREE.Mesh(legGeo, trouserMat);
    leftLeg.position.set(-0.095, 0.42, 0);
    const rightLeg = new THREE.Mesh(legGeo, trouserMat);
    rightLeg.position.set(0.095, 0.42, 0);

    const leftArm = new THREE.Mesh(armGeo, coatMat);
    leftArm.position.set(-0.23, 1.06, 0);
    const rightArm = new THREE.Mesh(armGeo, coatMat);
    rightArm.position.set(0.23, 1.06, 0);

    root.add(torso, head, leftLeg, rightLeg, leftArm, rightArm);

    if (i % 3 !== 2) {
      const bag = new THREE.Mesh(bagGeo, bagMat);
      bag.position.set(0, 1.12, -0.19);
      root.add(bag);
    }

    const scale = 0.93 + (i % 4) * 0.04;
    root.scale.setScalar(scale);
    group.add(root);
    rigs.push({ root, leftLeg, rightLeg, leftArm, rightArm });
  }

  const update = (elapsedSec: number): void => {
    for (let i = 0; i < rigs.length; i += 1) {
      const rig = rigs[i];
      const pose = computeTransferPassengerPose(i, rigs.length, elapsedSec, variant);
      const bobY = pose.ridingEscalator ? 0 : Math.abs(Math.sin(pose.stridePhase)) * 0.032;
      rig.root.position.set(pose.x, pose.y + bobY, pose.z);
      rig.root.rotation.y = pose.yawRad;

      const legSwing = pose.ridingEscalator ? 0 : Math.sin(pose.stridePhase) * 0.44;
      rig.leftLeg.rotation.x = legSwing;
      rig.rightLeg.rotation.x = -legSwing;
      rig.leftArm.rotation.x = -legSwing * 0.65;
      rig.rightArm.rotation.x = legSwing * 0.65;
    }
  };

  update(0);
  return { group, update };
}
