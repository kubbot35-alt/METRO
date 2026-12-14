import * as THREE from 'three';
import { sampleTramTrackPose, type ITramStopSpec, type TramLineId } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

interface ICommuterPose {
  readonly stopIndex: number;
  readonly localX: number;
  readonly localZ: number;
  readonly yawOffset: number;
  readonly heightScale: number;
  readonly seated: boolean;
  readonly coatHex: number;
  readonly skinHex: number;
}

const COAT_PALETTE: readonly number[] = [
  0x2c3e50, // navy coat
  0x4b5563, // charcoal jacket
  0x7c4d3a, // autumn rust
  0x3f5a4a, // pine olive
  0x6b3a4a, // muted burgundy
  0x8c7356, // warm camel
  0x3b526b, // slate blue
  0x57534e, // taupe wool
];

const SKIN_PALETTE: readonly number[] = [0xf0cdb0, 0xe4b896, 0xd9a682, 0xf2d6be];

function buildCommuterLayouts(stops: readonly ITramStopSpec[]): readonly ICommuterPose[] {
  const poses: ICommuterPose[] = [];
  let seed = 7331;
  const rand = (): number => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let sIdx = 0; sIdx < stops.length; sIdx += 1) {
    // 2 seated commuters on the timber bench inside the glass shelter
    for (const bz of [-0.68, 0.72] as const) {
      poses.push({
        stopIndex: sIdx,
        localX: 3.12,
        localZ: bz + (rand() - 0.5) * 0.14,
        yawOffset: -Math.PI * 0.5 + (rand() - 0.5) * 0.2,
        heightScale: 0.94 + rand() * 0.12,
        seated: true,
        coatHex: COAT_PALETTE[Math.floor(rand() * COAT_PALETTE.length)],
        skinHex: SKIN_PALETTE[Math.floor(rand() * SKIN_PALETTE.length)],
      });
    }
    // 4-5 standing passengers safely behind the yellow tactile safety strip (x >= 2.05m from right-hand track)
    const standingSlots: readonly number[] = [-9.2, -6.4, -3.5, 4.1, 7.2];
    for (const sz of standingSlots) {
      if (rand() < 0.14) continue;
      poses.push({
        stopIndex: sIdx,
        localX: 2.15 + rand() * 0.78,
        localZ: sz + (rand() - 0.5) * 0.9,
        yawOffset: -Math.PI * 0.5 + (rand() - 0.5) * 0.55,
        heightScale: 0.92 + rand() * 0.15,
        seated: false,
        coatHex: COAT_PALETTE[Math.floor(rand() * COAT_PALETTE.length)],
        skinHex: SKIN_PALETTE[Math.floor(rand() * SKIN_PALETTE.length)],
      });
    }
  }
  return poses;
}

/**
 * Builds composite multi-part waiting Warsaw passengers (legs, varied coats, heads, bags)
 * across every WTP tram stop platform using 4 lightweight InstancedMesh draw calls.
 */
export function createStopWaitingPassengersGroup(
  lineId: TramLineId,
  stops: readonly ITramStopSpec[],
): THREE.Group {
  const group = new THREE.Group();
  const commuters = buildCommuterLayouts(stops);
  const count = commuters.length;
  if (count === 0) return group;

  const legsGeo = createRoundedPanelGeometry(0.32, 0.76, 0.22, 0.05, 0.015);
  const coatGeo = createRoundedPanelGeometry(0.42, 0.64, 0.26, 0.08, 0.02);
  const headGeo = registerTramVram(new THREE.SphereGeometry(0.125, 10, 8), 'geometry', `pax-head-${lineId}`);
  const bagGeo = createRoundedPanelGeometry(0.24, 0.34, 0.12, 0.04, 0.01);

  const legsMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88, metalness: 0.04 }),
    'material',
    `pax-legs-mat-${lineId}`,
  );
  const coatMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.05 }),
    'material',
    `pax-coat-mat-${lineId}`,
  );
  const headMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.02 }),
    'material',
    `pax-head-mat-${lineId}`,
  );
  const bagMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.62, metalness: 0.08 }),
    'material',
    `pax-bag-mat-${lineId}`,
  );

  const legsInst = new THREE.InstancedMesh(legsGeo, legsMat, count);
  const coatInst = new THREE.InstancedMesh(coatGeo, coatMat, count);
  const headInst = new THREE.InstancedMesh(headGeo, headMat, count);
  const bagInst = new THREE.InstancedMesh(bagGeo, bagMat, count);
  for (const inst of [legsInst, coatInst, headInst, bagInst]) {
    inst.frustumCulled = false;
    inst.castShadow = true;
    inst.receiveShadow = true;
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const platformTopY = 0.29;

  for (let i = 0; i < count; i += 1) {
    const c = commuters[i];
    const stop = stops[c.stopIndex];
    const smp = sampleTramTrackPose(stop.distanceM, lineId, 'player');
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);

    const wx = smp.x + cosY * c.localX + sinY * c.localZ;
    const wz = smp.z - sinY * c.localX + cosY * c.localZ;
    const baseY = smp.y + platformTopY;
    const h = c.heightScale;
    const worldYaw = smp.yawRad + c.yawOffset;

    const legH = c.seated ? 0.52 * h : 0.76 * h;
    const hipY = baseY + legH;
    const torsoH = 0.64 * h;

    // Legs grounded flush on platform slab
    dummy.position.set(wx, baseY + legH * 0.5, wz);
    dummy.rotation.set(0, worldYaw, 0);
    dummy.scale.set(1, c.seated ? 0.68 * h : h, c.seated ? 1.35 : 1);
    dummy.updateMatrix();
    legsInst.setMatrixAt(i, dummy.matrix);

    // Coat torso with varied commuter hue
    dummy.position.set(wx, hipY + torsoH * 0.48, wz);
    dummy.rotation.set(0, worldYaw, 0);
    dummy.scale.set(h, h, h);
    dummy.updateMatrix();
    coatInst.setMatrixAt(i, dummy.matrix);
    color.setHex(c.coatHex);
    coatInst.setColorAt(i, color);

    // Head
    dummy.position.set(wx, hipY + torsoH + 0.13 * h, wz);
    dummy.rotation.set(0, worldYaw, 0);
    dummy.scale.setScalar(h);
    dummy.updateMatrix();
    headInst.setMatrixAt(i, dummy.matrix);
    color.setHex(c.skinHex);
    headInst.setColorAt(i, color);

    // Backpack / shoulder bag accent
    const backDx = -Math.sin(worldYaw) * 0.16 * h;
    const backDz = -Math.cos(worldYaw) * 0.16 * h;
    dummy.position.set(wx + backDx, hipY + torsoH * 0.46, wz + backDz);
    dummy.rotation.set(0, worldYaw, 0);
    dummy.scale.setScalar(c.seated ? 0.75 * h : h);
    dummy.updateMatrix();
    bagInst.setMatrixAt(i, dummy.matrix);
  }

  for (const inst of [legsInst, coatInst, headInst, bagInst]) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }
  group.add(legsInst, coatInst, headInst, bagInst);
  return group;
}
