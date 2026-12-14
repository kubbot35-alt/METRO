import * as THREE from 'three';
import type { ISurfaceVehicleLiveryConfig } from '../../../core';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import {
  createLedDestinationTexture,
  createRoundedPanelGeometry,
  createSparkSpriteTexture,
  registerTramVram,
} from './tramVehicleAssets';

export interface IHyundai140nExteriorRig {
  readonly root: THREE.Group;
  setLivery(livery: ISurfaceVehicleLiveryConfig): void;
  setLeadSectionVisible(visible: boolean): void;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

function createWarsolinoLiveryTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Sleek Warsaw blue-yellow-red Warsolino stripe motif
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 0, 1024, 490);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 490, 1024, 62);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 552, 1024, 52);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 604, 1024, 290);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 894, 1024, 130);

    // Panoramic flush dark window ribbon
    ctx.fillStyle = '#070b12';
    ctx.fillRect(30, 110, 964, 340);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.fillText('TW · #4205 · HYUNDAI ROTEM 140N „WARSOLINO”', 42, 680);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', 'warsolino-livery-1024');
}

function buildWarsolinoPantograph(metalMat: THREE.Material, redMat: THREE.Material): {
  readonly group: THREE.Group;
  readonly lowerArm: THREE.Mesh;
  readonly upperArm: THREE.Mesh;
  readonly collectorHead: THREE.Mesh;
  readonly arcSprite: THREE.Sprite;
} {
  const group = new THREE.Group();
  const baseGeo = createRoundedPanelGeometry(1.02, 0.14, 1.15, 0.04, 0.015);
  group.add(new THREE.Mesh(baseGeo, redMat));

  const armGeo = registerTramVram(new THREE.CylinderGeometry(0.03, 0.036, 1.48, 10), 'geometry', 'warsolino-panto-arm');
  const lowerArm = new THREE.Mesh(armGeo, redMat);
  lowerArm.position.set(0, 0.46, -0.2);
  lowerArm.rotation.x = 0.65;
  group.add(lowerArm);

  const upperArm = new THREE.Mesh(armGeo, metalMat);
  upperArm.position.set(0, 1.08, -0.05);
  upperArm.rotation.x = -0.58;
  group.add(upperArm);

  const collectorHead = new THREE.Mesh(
    createRoundedPanelGeometry(1.48, 0.07, 0.22, 0.02, 0.01),
    metalMat,
  );
  collectorHead.position.set(0, 1.54, 0);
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
    'warsolino-arc-mat',
  );
  const arcSprite = new THREE.Sprite(sparkMat);
  arcSprite.scale.set(1.25, 1.25, 1);
  arcSprite.position.set(0, 1.6, 0);
  group.add(arcSprite);

  return { group, lowerArm, upperArm, collectorHead, arcSprite };
}

/**
 * Builds the sculpted 33m 5-section bidirectional Hyundai Rotem 140N "Warsolino" exterior rig
 * with independent Left + Right sliding doors, dual streamlined Cab A / Cab B noses,
 * steerable bogies, crisp white LED matrices, and dynamic livery support.
 *
 * @param maxAnisotropy - Maximum texture anisotropy supported by active WebGL context.
 * @returns Exterior rig synchronized with simulation snapshot & livery config.
 */
export function createHyundai140nExteriorRig(maxAnisotropy = 4): IHyundai140nExteriorRig {
  const root = new THREE.Group();
  const liveryTex = createWarsolinoLiveryTexture(maxAnisotropy);

  const yellowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.3, metalness: 0.22 }),
    'material',
    'warsolino-yellow',
  );
  const redMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.34, metalness: 0.2 }),
    'material',
    'warsolino-red',
  );
  const silverAccentMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.55 }),
    'material',
    'warsolino-silver',
  );
  const blueAccentMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.36 }),
    'material',
    'warsolino-blue',
  );
  const windowBandMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x090e17, roughness: 0.12, metalness: 0.6 }),
    'material',
    'warsolino-win',
  );
  const roofMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.35 }),
    'material',
    'warsolino-roof',
  );
  const glassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    'warsolino-glass',
  );
  const whiteLedTex = createLedDestinationTexture('17  RONDO ONZ');
  const whiteLedMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      map: whiteLedTex,
      emissiveMap: whiteLedTex,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.95,
    }),
    'material',
    'warsolino-white-led',
  );
  const doorMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.45 }),
    'material',
    'warsolino-door',
  );
  const sidePlateMat = registerTramVram(
    new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.34, metalness: 0.16 }),
    'material',
    'warsolino-side',
  );
  const metalMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.82 }),
    'material',
    'warsolino-metal',
  );

  const bogieMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.6 }),
    'material',
    'warsolino-bogie',
  );
  const wheelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 }),
    'material',
    'warsolino-wheel',
  );
  const bellowsMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 }),
    'material',
    'warsolino-bellows',
  );

  const sections: THREE.Group[] = [];
  const leftDoors: THREE.Mesh[] = [];
  const rightDoors: THREE.Mesh[] = [];
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = registerTramVram(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 16), 'geometry', 'warsolino-wheel-geo');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const bogieGeo = createRoundedPanelGeometry(1.72, 0.28, 2.35, 0.06, 0.02);
  const bellowGeo = createRoundedPanelGeometry(2.14, 2.52, 0.68, 0.14, 0.03);
  const doorGeo = createRoundedPanelGeometry(0.06, 2.02, 1.24, 0.02, 0.008);
  const podGeo = createRoundedPanelGeometry(1.75, 0.34, 2.6, 0.1, 0.03);

  for (let i = 0; i < 5; i += 1) {
    const sec = new THREE.Group();
    const isFront = i === 0;
    const isRear = i === 4;
    const len = isFront || isRear ? 6.4 : 5.7;

    const lowerBody = new THREE.Mesh(
      createRoundedPanelGeometry(2.4, 0.72, len, 0.12, 0.03),
      redMat,
    );
    lowerBody.position.y = 0.72;
    sec.add(lowerBody);

    const sideBelt = new THREE.Mesh(
      createRoundedPanelGeometry(2.44, 0.2, len - 0.1, 0.05, 0.015),
      blueAccentMat,
    );
    sideBelt.position.y = 1.12;
    sec.add(sideBelt);

    const upperMask = new THREE.Mesh(
      createRoundedPanelGeometry(2.38, 1.5, len - 0.15, 0.1, 0.025),
      windowBandMat,
    );
    upperMask.position.y = 1.92;
    sec.add(upperMask);

    const roof = new THREE.Mesh(
      createRoundedPanelGeometry(2.26, 0.26, len - 0.2, 0.12, 0.04),
      roofMat,
    );
    roof.position.y = 2.74;
    sec.add(roof);

    const sidePlateGeo = registerTramVram(
      new THREE.PlaneGeometry(len - 0.45, 2.02),
      'geometry',
      `warsolino-plate-${i}`,
    );
    const leftSide = new THREE.Mesh(sidePlateGeo, sidePlateMat);
    leftSide.position.set(-1.22, 1.62, 0);
    leftSide.rotation.y = -Math.PI * 0.5;
    const rightSide = new THREE.Mesh(sidePlateGeo, sidePlateMat);
    rightSide.position.set(1.22, 1.62, 0);
    rightSide.rotation.y = Math.PI * 0.5;
    sec.add(leftSide, rightSide);

    // Roof SiC Inverter & HVAC pods
    const pod = new THREE.Mesh(podGeo, silverAccentMat);
    pod.position.set(0, 2.98, 0);
    sec.add(pod);

    // Bidirectional Streamlined Rounded Nose on Section 0 (Cab A) and Section 4 (Cab B)
    if (isFront || isRear) {
      const zSign = isFront ? -1 : 1;
      const roundedNoseGeo = registerTramVram(
        new THREE.CylinderGeometry(1.16, 1.2, 1.02, 20, 1, false, 0, Math.PI),
        'geometry',
        `warsolino-nose-dome-${i}`,
      );
      const roundedNose = new THREE.Mesh(roundedNoseGeo, yellowMat);
      roundedNose.position.set(0, 0.92, zSign * 3.04);
      roundedNose.rotation.y = isFront ? -Math.PI * 0.5 : Math.PI * 0.5;
      roundedNose.scale.set(0.68, 1, 1);
      sec.add(roundedNose);

      const blueNoseBand = new THREE.Mesh(
        registerTramVram(
          new THREE.CylinderGeometry(1.19, 1.2, 0.22, 20, 1, false, 0, Math.PI),
          'geometry',
          `warsolino-nose-blue-${i}`,
        ),
        blueAccentMat,
      );
      blueNoseBand.position.set(0, 1.22, zSign * 3.04);
      blueNoseBand.rotation.y = isFront ? -Math.PI * 0.5 : Math.PI * 0.5;
      blueNoseBand.scale.set(0.7, 1, 1);
      sec.add(blueNoseBand);

      const redChin = new THREE.Mesh(
        registerTramVram(
          new THREE.CylinderGeometry(1.2, 1.16, 0.34, 20, 1, false, 0, Math.PI),
          'geometry',
          `warsolino-nose-red-${i}`,
        ),
        redMat,
      );
      redChin.position.set(0, 0.58, zSign * 3.04);
      redChin.rotation.y = isFront ? -Math.PI * 0.5 : Math.PI * 0.5;
      redChin.scale.set(0.68, 1, 1);
      sec.add(redChin);

      const frontWindshield = new THREE.Mesh(
        createRoundedPanelGeometry(2.14, 1.38, 0.04, 0.14, 0.015),
        glassMat,
      );
      frontWindshield.position.set(0, 1.96, zSign * 3.24);
      frontWindshield.rotation.x = zSign * 0.22;
      sec.add(frontWindshield);

      const ledDisp = new THREE.Mesh(
        createRoundedPanelGeometry(1.52, 0.24, 0.04, 0.03, 0.01),
        whiteLedMat,
      );
      ledDisp.position.set(0, 2.52, zSign * 3.14);
      if (isRear) ledDisp.rotation.y = Math.PI;
      sec.add(ledDisp);

      const headlightGeo = registerTramVram(
        new THREE.CylinderGeometry(0.085, 0.095, 0.08, 14),
        'geometry',
        `warsolino-hl-${i}`,
      );
      headlightGeo.rotateX(Math.PI * 0.5);
      const hlMat = registerTramVram(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xe0f2fe,
          emissiveIntensity: 1.5,
        }),
        'material',
        `warsolino-hlmat-${i}`,
      );
      for (const lx of [-0.78, 0.78] as const) {
        const hl = new THREE.Mesh(headlightGeo, hlMat);
        hl.position.set(lx, 0.74, zSign * 3.64);
        sec.add(hl);
      }
    }

    // Double-sided sliding doors (Left & Right on every section!)
    for (const dz of [-1.25, 1.25] as const) {
      const ld = new THREE.Mesh(doorGeo, doorMat);
      ld.position.set(-1.21, 1.54, dz);
      sec.add(ld);
      leftDoors.push(ld);

      const rd = new THREE.Mesh(doorGeo, doorMat);
      rd.position.set(1.21, 1.54, dz);
      sec.add(rd);
      rightDoors.push(rd);
    }

    // Steerable bogies on sections 0, 2, 4
    if (i === 0 || i === 2 || i === 4) {
      const bogie = new THREE.Mesh(bogieGeo, bogieMat);
      bogie.position.y = 0.32;
      sec.add(bogie);
      for (const dz of [-0.85, 0.85] as const) {
        for (const dx of [-0.74, 0.74] as const) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(dx, 0.32, dz);
          sec.add(w);
          wheels.push(w);
        }
      }
    }

    if (i < 4) {
      const bellow = new THREE.Mesh(bellowGeo, bellowsMat);
      bellow.position.set(0, 1.55, 3.05);
      sec.add(bellow);
    }

    const cShadow = new THREE.Mesh(
      registerTramVram(new THREE.PlaneGeometry(2.74, len + 0.3).rotateX(-Math.PI * 0.5), 'geometry', `w140-cshadow-${i}`),
      registerTramVram(
        new THREE.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0.42, depthWrite: false }),
        'material',
        `w140-cshadow-mat-${i}`,
      ),
    );
    cShadow.position.y = 0.04;
    sec.add(cShadow);

    sec.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== cShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    root.add(sec);
    sections.push(sec);
  }

  const panto = buildWarsolinoPantograph(metalMat, redMat);
  panto.group.position.set(0, 3.12, 0);
  sections[1].add(panto.group);

  let wheelSpinRad = 0;

  return {
    root,
    setLivery(livery: ISurfaceVehicleLiveryConfig): void {
      yellowMat.color.set(livery.primaryHex);
      redMat.color.set(livery.secondaryHex);
    },
    setLeadSectionVisible(visible: boolean): void {
      if (sections[0]) sections[0].visible = visible;
    },
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const hideFront = snapshot.phase === 'playing' && snapshot.cameraMode === 'cab';
      for (let i = 0; i < Math.min(sections.length, snapshot.articulatedSections.length); i += 1) {
        const pose = snapshot.articulatedSections[i];
        const sec = sections[i];
        sec.position.set(pose.x, pose.y, pose.z);
        sec.rotation.set(pose.pitchRad, pose.yawRad, pose.rollRad ?? 0, 'YXZ');
        sec.visible = !(hideFront && i === 0);
      }

      wheelSpinRad += (snapshot.speedKmh / 3.6) * 0.05;
      for (const w of wheels) w.rotation.x = -wheelSpinRad;

      const lRatio = snapshot.leftDoorRatio ?? 0;
      const rRatio = snapshot.rightDoorRatio ?? snapshot.doorOpenRatio;
      for (let i = 0; i < leftDoors.length; i += 1) {
        const dirSign = i % 2 === 0 ? -1 : 1;
        const baseZ = i % 2 === 0 ? -1.25 : 1.25;
        leftDoors[i].position.x = -1.21 - lRatio * 0.05;
        leftDoors[i].position.z = baseZ + dirSign * lRatio * 0.62;
        rightDoors[i].position.x = 1.21 + rRatio * 0.05;
        rightDoors[i].position.z = baseZ + dirSign * rRatio * 0.62;
      }

      // Exact 2-bar single-arm pantograph kinematics contacting y = 5.35m catenary wire cleanly
      const basePivotY = 0.08;
      const armLen = 1.48;
      const localHeadY = Math.max(0.42, snapshot.pantographHeightM - 3.12 - 0.035);
      const halfSpanY = Math.min(armLen - 0.06, (localHeadY - basePivotY) * 0.5);
      const kneeZ = -Math.sqrt(Math.max(0.04, armLen * armLen - halfSpanY * halfSpanY));
      const armAngle = Math.atan2(Math.abs(kneeZ), Math.max(0.05, halfSpanY));
      panto.lowerArm.position.set(0, basePivotY + halfSpanY * 0.5, kneeZ * 0.5);
      panto.lowerArm.rotation.x = -armAngle;
      panto.upperArm.position.set(0, basePivotY + halfSpanY * 1.5, kneeZ * 0.5);
      panto.upperArm.rotation.x = armAngle;
      panto.collectorHead.position.set(0, localHeadY, 0);
      panto.arcSprite.position.set(0, localHeadY + 0.05, 0);
      const sparkMat = panto.arcSprite.material as THREE.SpriteMaterial;
      sparkMat.opacity = snapshot.pantographUp ? snapshot.arcFlashIntensity : 0;
      panto.arcSprite.scale.setScalar(1.0 + Math.sin(elapsedSec * 42) * 0.25);
    },
  };
}
