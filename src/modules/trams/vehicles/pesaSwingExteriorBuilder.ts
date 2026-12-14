import * as THREE from 'three';
import { lerpAngleRad } from '../physics/tramCameraDamping';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import {
  createLedDestinationTexture,
  createPesaWtpLiveryTexture,
  createRoundedPanelGeometry,
  createSparkSpriteTexture,
  registerTramVram,
} from './tramVehicleAssets';

export interface IPesaSwingExteriorRig {
  readonly root: THREE.Group;
  setLeadSectionVisible(visible: boolean): void;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

function buildSculptedPantograph(metalMat: THREE.Material, redMat: THREE.Material): {
  readonly group: THREE.Group;
  readonly lowerArm: THREE.Mesh;
  readonly upperArm: THREE.Mesh;
  readonly collectorHead: THREE.Mesh;
  readonly arcSprite: THREE.Sprite;
} {
  const group = new THREE.Group();
  const baseGeo = createRoundedPanelGeometry(0.95, 0.14, 1.1, 0.04, 0.015);
  const baseMesh = new THREE.Mesh(baseGeo, redMat);
  group.add(baseMesh);

  const armGeo = registerTramVram(new THREE.CylinderGeometry(0.032, 0.038, 1.48, 10), 'geometry', 'panto-arm');
  const lowerArm = new THREE.Mesh(armGeo, redMat);
  lowerArm.position.set(0, 0.45, -0.2);
  lowerArm.rotation.x = 0.65;
  group.add(lowerArm);

  const upperArm = new THREE.Mesh(armGeo, metalMat);
  upperArm.position.set(0, 1.05, -0.05);
  upperArm.rotation.x = -0.58;
  group.add(upperArm);

  const headGeo = createRoundedPanelGeometry(1.45, 0.07, 0.22, 0.02, 0.01);
  const collectorHead = new THREE.Mesh(headGeo, metalMat);
  collectorHead.position.set(0, 1.52, 0);
  group.add(collectorHead);

  const sparkMat = registerTramVram(
    new THREE.SpriteMaterial({
      map: createSparkSpriteTexture(),
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    'material',
    'arc-sprite-mat',
  );
  const arcSprite = new THREE.Sprite(sparkMat);
  arcSprite.scale.set(1.25, 1.25, 1);
  arcSprite.position.set(0, 1.58, 0);
  group.add(arcSprite);

  return { group, lowerArm, upperArm, collectorHead, arcSprite };
}

interface ICarbodyPalette {
  readonly whiteMat: THREE.Material;
  readonly yellowMat: THREE.Material;
  readonly redMat: THREE.Material;
  readonly windowBandMat: THREE.Material;
  readonly roofMat: THREE.Material;
  readonly glassMat: THREE.Material;
  readonly ledMat: THREE.Material;
  readonly doorMat: THREE.Material;
  readonly sidePlateMat: THREE.Material;
}

function buildSectionCarbody(
  sectionIdx: number,
  pal: ICarbodyPalette,
): { readonly sectionGroup: THREE.Group; readonly doorMeshes: THREE.Mesh[] } {
  const sectionGroup = new THREE.Group();
  const isEndFront = sectionIdx === 0;
  const isEndRear = sectionIdx === 4;
  const len = isEndFront || isEndRear ? 6.0 : 5.35;

  // Sculpted horizontal WTP Warsaw livery bands (Red bottom, Crisp White accent, Yellow belt, Panoramic windows, White-Yellow crown)
  const redBand = new THREE.Mesh(createRoundedPanelGeometry(2.38, 0.72, len, 0.14, 0.04), pal.redMat);
  redBand.position.set(0, 0.82, 0);
  const whiteTrimLow = new THREE.Mesh(createRoundedPanelGeometry(2.41, 0.11, len + 0.05, 0.04, 0.015), pal.whiteMat);
  whiteTrimLow.position.set(0, 1.21, 0);
  const yellowBelt = new THREE.Mesh(createRoundedPanelGeometry(2.4, 0.30, len + 0.04, 0.08, 0.025), pal.yellowMat);
  yellowBelt.position.set(0, 1.40, 0);
  const windowBand = new THREE.Mesh(createRoundedPanelGeometry(2.36, 0.96, len - 0.06, 0.12, 0.03), pal.windowBandMat);
  windowBand.position.set(0, 2.01, 0);
  const whiteCrown = new THREE.Mesh(createRoundedPanelGeometry(2.36, 0.12, len + 0.02, 0.06, 0.02), pal.whiteMat);
  whiteCrown.position.set(0, 2.52, 0);
  const yellowCrown = new THREE.Mesh(createRoundedPanelGeometry(2.34, 0.22, len, 0.1, 0.03), pal.yellowMat);
  yellowCrown.position.set(0, 2.66, 0);
  const roofShroud = new THREE.Mesh(createRoundedPanelGeometry(2.12, 0.28, len - 0.25, 0.08, 0.03), pal.roofMat);
  roofShroud.position.set(0, 2.92, 0);
  sectionGroup.add(redBand, whiteTrimLow, yellowBelt, windowBand, whiteCrown, yellowCrown, roofShroud);

  const plateGeo = registerTramVram(new THREE.PlaneGeometry(2.4, 0.55), 'geometry', 'side-plate');
  for (const side of [-1, 1] as const) {
    const plate = new THREE.Mesh(plateGeo, pal.sidePlateMat);
    plate.position.set(side * 1.205, 1.05, 0);
    plate.rotation.y = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    sectionGroup.add(plate);
  }

  const doorMeshes: THREE.Mesh[] = [];
  const doorGeo = createRoundedPanelGeometry(0.08, 1.96, 1.24, 0.03, 0.01);
  for (const side of [-1, 1] as const) {
    const door = new THREE.Mesh(doorGeo, pal.doorMat);
    door.position.set(side * 1.19, 1.45, 0);
    sectionGroup.add(door);
    if (side === 1) doorMeshes.push(door);
  }

  if (isEndFront || isEndRear) {
    const noseSign = isEndFront ? -1 : 1;
    const noseBumper = new THREE.Mesh(createRoundedPanelGeometry(2.28, 0.78, 1.1, 0.28, 0.06), pal.redMat);
    noseBumper.position.set(0, 0.84, noseSign * (len * 0.5 + 0.38));
    const noseWhiteStripe = new THREE.Mesh(createRoundedPanelGeometry(2.29, 0.11, 0.98, 0.18, 0.03), pal.whiteMat);
    noseWhiteStripe.position.set(0, 1.24, noseSign * (len * 0.5 + 0.36));
    const noseBelt = new THREE.Mesh(createRoundedPanelGeometry(2.24, 0.34, 0.92, 0.22, 0.05), pal.yellowMat);
    noseBelt.position.set(0, 1.44, noseSign * (len * 0.5 + 0.34));
    const windshield = new THREE.Mesh(createRoundedPanelGeometry(2.04, 1.18, 0.05, 0.12, 0.01), pal.glassMat);
    windshield.position.set(0, 2.08, noseSign * (len * 0.5 + 0.62));
    windshield.rotation.x = noseSign * -0.22;
    const ledBoard = new THREE.Mesh(createRoundedPanelGeometry(1.38, 0.28, 0.12, 0.03, 0.01), pal.ledMat);
    ledBoard.position.set(0, 2.74, noseSign * (len * 0.5 + 0.44));
    sectionGroup.add(noseBumper, noseWhiteStripe, noseBelt, windshield, ledBoard);
  }

  return { sectionGroup, doorMeshes };
}

export function createPesaSwingExteriorRig(maxAnisotropy = 4): IPesaSwingExteriorRig {
  const root = new THREE.Group();
  const liveryTex = createPesaWtpLiveryTexture(maxAnisotropy);
  const palette: ICarbodyPalette = {
    whiteMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.12 }),
      'material',
      'pesa-white',
    ),
    yellowMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.32, metalness: 0.18 }),
      'material',
      'pesa-yellow',
    ),
    redMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.36, metalness: 0.2 }),
      'material',
      'pesa-red',
    ),
    windowBandMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x0b111d, roughness: 0.15, metalness: 0.55 }),
      'material',
      'pesa-winband',
    ),
    roofMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.25 }),
      'material',
      'pesa-roof',
    ),
    doorMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x090d15, roughness: 0.25, metalness: 0.35 }),
      'material',
      'pesa-door',
    ),
    glassMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.11,
        roughness: 0.08,
        metalness: 0.04,
        envMapIntensity: 0.07,
        depthWrite: false,
      }),
      'material',
      'pesa-windshield',
    ),
    ledMat: (() => {
      const ledTex = createLedDestinationTexture('17  RONDO ONZ');
      return registerTramVram(
        new THREE.MeshStandardMaterial({
          map: ledTex,
          emissiveMap: ledTex,
          emissive: new THREE.Color(0xfbbf24),
          emissiveIntensity: 0.95,
          roughness: 0.25,
        }),
        'material',
        'pesa-led',
      );
    })(),
    sidePlateMat: registerTramVram(
      new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.35, metalness: 0.15 }),
      'material',
      'pesa-plate',
    ),
  };

  const darkMetalMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.65 }),
    'material',
    'pesa-metal',
  );
  const bellowsMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.08 }),
    'material',
    'pesa-bellows',
  );
  const blinkerLeftMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0 }),
    'material',
    'blinker-l',
  );
  const blinkerRightMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0 }),
    'material',
    'blinker-r',
  );

  const sectionGroups: THREE.Group[] = [];
  const allRightDoors: THREE.Mesh[] = [];
  const bellowsMeshes: THREE.Mesh[] = [];
  const wheelGeo = registerTramVram(new THREE.CylinderGeometry(0.33, 0.33, 0.14, 16), 'geometry', 'tram-wheel');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const bellowsGeo = createRoundedPanelGeometry(2.18, 2.28, 0.88, 0.16, 0.04);

  const contactShadowMat = registerTramVram(
    new THREE.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0.42, depthWrite: false }),
    'material',
    'pesa-contact-shadow',
  );
  const contactShadowGeo = registerTramVram(new THREE.PlaneGeometry(2.72, 5.9), 'geometry', 'pesa-cshadow-geo');
  contactShadowGeo.rotateX(-Math.PI * 0.5);

  for (let i = 0; i < 5; i += 1) {
    const { sectionGroup, doorMeshes } = buildSectionCarbody(i, palette);
    const cShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    cShadow.position.y = 0.04;
    sectionGroup.add(cShadow);
    allRightDoors.push(...doorMeshes);
    if (i === 0 || i === 2 || i === 4) {
      const bogie = new THREE.Group();
      for (const zOff of [-0.9, 0.9]) {
        for (const xOff of [-0.72, 0.72]) {
          const w = new THREE.Mesh(wheelGeo, darkMetalMat);
          w.position.set(xOff, 0.33, zOff);
          bogie.add(w);
        }
      }
      sectionGroup.add(bogie);
    }
    if (i === 0) {
      const indGeo = registerTramVram(new THREE.SphereGeometry(0.08, 10, 10), 'geometry', 'blinker-bulb');
      const leftBlinker = new THREE.Mesh(indGeo, blinkerLeftMat);
      leftBlinker.position.set(-1.02, 0.95, -3.55);
      const rightBlinker = new THREE.Mesh(indGeo, blinkerRightMat);
      rightBlinker.position.set(1.02, 0.95, -3.55);
      sectionGroup.add(leftBlinker, rightBlinker);
    }
    sectionGroup.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== cShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    root.add(sectionGroup);
    sectionGroups.push(sectionGroup);

    if (i < 4) {
      const bellows = new THREE.Mesh(bellowsGeo, bellowsMat);
      bellows.castShadow = true;
      bellows.receiveShadow = true;
      root.add(bellows);
      bellowsMeshes.push(bellows);
    }
  }

  const panto = buildSculptedPantograph(darkMetalMat, palette.redMat);
  panto.group.position.set(0, 3.08, 0);
  sectionGroups[1].add(panto.group);

  const trackSparkMat = registerTramVram(
    new THREE.SpriteMaterial({
      map: createSparkSpriteTexture(),
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    'material',
    'track-spark-mat',
  );
  const trackSparkSprite = new THREE.Sprite(trackSparkMat);
  trackSparkSprite.scale.set(1.8, 0.75, 1);
  trackSparkSprite.position.set(0, 0.25, 0);
  sectionGroups[0].add(trackSparkSprite);

  return {
    root,
    setLeadSectionVisible(visible: boolean): void {
      sectionGroups[0].visible = visible;
    },
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const poses = snapshot.articulatedSections;
      // Hide section 0 solid exterior shell when inside the 3D cab or passenger saloon
      sectionGroups[0].visible =
        snapshot.phase === 'title' ||
        (snapshot.cameraMode !== 'cab' && snapshot.cameraMode !== 'passenger');

      for (let i = 0; i < poses.length; i += 1) {
        const pose = poses[i];
        const grp = sectionGroups[i];
        grp.position.set(pose.x, pose.y, pose.z);
        grp.rotation.set(pose.pitchRad, pose.yawRad, pose.rollRad ?? 0, 'YXZ');
      }
      for (let i = 0; i < bellowsMeshes.length; i += 1) {
        const a = poses[i];
        const b = poses[i + 1];
        const bel = bellowsMeshes[i];
        bel.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 1.58, (a.z + b.z) * 0.5);
        bel.rotation.set(
          (a.pitchRad + b.pitchRad) * 0.5,
          lerpAngleRad(a.yawRad, b.yawRad, 0.5),
          ((a.rollRad ?? 0) + (b.rollRad ?? 0)) * 0.5,
          'YXZ',
        );
      }

      const openSlideZ = snapshot.doorOpenRatio * 0.64;
      const openOutX = snapshot.doorOpenRatio > 0.02 ? 0.09 : 0;
      for (const door of allRightDoors) {
        door.position.x = 1.19 + openOutX;
        door.position.z = openSlideZ;
      }

      // Exact 2-bar single-arm pantograph kinematics contacting y = 5.35m catenary wire cleanly
      const basePivotY = 0.08;
      const armLen = 1.48;
      const localHeadY = Math.max(0.42, snapshot.pantographHeightM - 3.08 - 0.035);
      const halfSpanY = Math.min(armLen - 0.06, (localHeadY - basePivotY) * 0.5);
      const kneeZ = -Math.sqrt(Math.max(0.04, armLen * armLen - halfSpanY * halfSpanY));
      const armAngle = Math.atan2(Math.abs(kneeZ), Math.max(0.05, halfSpanY));
      panto.lowerArm.position.set(0, basePivotY + halfSpanY * 0.5, kneeZ * 0.5);
      panto.lowerArm.rotation.x = -armAngle;
      panto.upperArm.position.set(0, basePivotY + halfSpanY * 1.5, kneeZ * 0.5);
      panto.upperArm.rotation.x = armAngle;
      panto.collectorHead.position.set(0, localHeadY, 0);
      panto.arcSprite.position.set(0, localHeadY + 0.05, 0);
      (panto.arcSprite.material as THREE.SpriteMaterial).opacity = snapshot.arcFlashIntensity;

      trackSparkMat.opacity = snapshot.trackBrakeActive && snapshot.speedKmh > 2 ? 0.9 : 0;

      const blinkOn = Math.floor(elapsedSec * 3.2) % 2 === 0;
      blinkerLeftMat.emissiveIntensity =
        (snapshot.turnSignal === 'left' || snapshot.turnSignal === 'hazard') && blinkOn ? 2.2 : 0;
      blinkerRightMat.emissiveIntensity =
        (snapshot.turnSignal === 'right' || snapshot.turnSignal === 'hazard') && blinkOn ? 2.2 : 0;
    },
  };
}
