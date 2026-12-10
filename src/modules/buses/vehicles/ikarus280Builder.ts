import * as THREE from 'three';
import type { ISurfaceVehicleLiveryConfig } from '../../../core';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import {
  createBusRoundedGeometry,
  createSolarisMzaLiveryTexture,
  registerBusVram,
} from './busVehicleAssets';
import type { ISolarisUrbinoExteriorRig } from './solarisUrbinoExteriorBuilder';

export interface IIkarus280ExteriorRig extends ISolarisUrbinoExteriorRig {
  setLivery?(livery: ISurfaceVehicleLiveryConfig): void;
}

function createIkarusRouteBoardTexture(lineLabel: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const isNight = lineLabel.startsWith('N');
    ctx.fillStyle = isNight ? '#090d16' : '#f8fafc';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = isNight ? '#f8fafc' : '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 180);
    ctx.fillStyle = isNight ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lineLabel, 130, 96);
    ctx.fillStyle = isNight ? '#f5c71a' : '#b91c1c';
    ctx.fillRect(245, 22, 6, 148);
    ctx.fillStyle = isNight ? '#fef08a' : '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      isNight ? 'DW. CENTRALNY' : lineLabel === '179' ? 'OS. KABATY' : 'PL. PIŁSUDSKIEGO',
      380,
      96,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerBusVram(tex, 'texture', `ikarus-board-${lineLabel}`);
}

/**
 * Builds the sculpted 16.5m 3D exterior rig for the iconic Warsaw MZA Ikarus 280 (#5740)
 * featuring roof hatches, articulated bellows, 4 folding accordion doors, round headlights,
 * yellow fog lamps, and traditional painted windshield route boards.
 *
 * @param maxAnisotropy - Maximum texture anisotropy supported by active WebGL context.
 * @returns Exterior rig synchronized with simulation snapshot & livery config.
 */
export function createIkarus280ExteriorRig(maxAnisotropy = 4): IIkarus280ExteriorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const bellowsGroup = new THREE.Group();
  const trailerPivotGroup = new THREE.Group();
  bellowsGroup.position.set(0, 0, 4.45);
  trailerPivotGroup.position.set(0, 0, 4.45);
  root.add(bodyGroup, bellowsGroup, trailerPivotGroup);

  const lowerSkirtMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.14 }),
    'material',
    'ikarus-lower-red',
  );
  const upperCreamMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.38, metalness: 0.12 }),
    'material',
    'ikarus-upper-cream',
  );
  const frameBlackMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.4 }),
    'material',
    'ikarus-frame-dark',
  );
  const chromeMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.85 }),
    'material',
    'ikarus-chrome',
  );
  const bellowsMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.88, metalness: 0.08 }),
    'material',
    'ikarus-bellows',
  );
  const windowGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.55 }),
    'material',
    'ikarus-side-win',
  );
  const clearWindshieldMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.09,
      roughness: 0.05,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    'ikarus-windshield',
  );
  const headlightMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
    'material',
    'ikarus-headlight',
  );
  const fogLampMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    }),
    'material',
    'ikarus-foglamp',
  );

  const sidePlateTex = createSolarisMzaLiveryTexture(
    maxAnisotropy,
    'MZA WARSZAWA · #5740',
    'IKARUS 280.26 · RÁBA-MAN D2156',
  );
  const sidePlateMat = registerBusVram(
    new THREE.MeshStandardMaterial({ map: sidePlateTex, roughness: 0.42 }),
    'material',
    'ikarus-sideplate-mat',
  );
  const board175Mat = registerBusVram(
    new THREE.MeshStandardMaterial({ map: createIkarusRouteBoardTexture('175'), roughness: 0.5 }),
    'material',
    'ikarus-board-175',
  );
  const board179Mat = registerBusVram(
    new THREE.MeshStandardMaterial({ map: createIkarusRouteBoardTexture('179'), roughness: 0.5 }),
    'material',
    'ikarus-board-179',
  );
  const boardN37Mat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createIkarusRouteBoardTexture('N37'),
      emissive: 0xfef3c7,
      emissiveIntensity: 0.65,
      roughness: 0.4,
    }),
    'material',
    'ikarus-board-n37',
  );

  // High-floor chassis Section A (floor height ~0.92m above asphalt)
  const frontSkirt = new THREE.Mesh(createBusRoundedGeometry(2.5, 0.92, 10.1, 0.14, 0.04), lowerSkirtMat);
  frontSkirt.position.set(0, 1.02, -0.8);
  const frontBeltTrim = new THREE.Mesh(createBusRoundedGeometry(2.54, 0.1, 10.15, 0.03, 0.01), chromeMat);
  frontBeltTrim.position.set(0, 1.5, -0.8);
  const frontWinPillars = new THREE.Mesh(createBusRoundedGeometry(2.48, 1.05, 10.0, 0.12, 0.03), windowGlassMat);
  frontWinPillars.position.set(0, 2.08, -0.8);
  const frontRoof = new THREE.Mesh(createBusRoundedGeometry(2.44, 0.34, 10.05, 0.16, 0.04), upperCreamMat);
  frontRoof.position.set(0, 2.74, -0.8);
  const frontBumper = new THREE.Mesh(createBusRoundedGeometry(2.54, 0.24, 0.32, 0.08, 0.02), frameBlackMat);
  frontBumper.position.set(0, 0.56, -5.88);
  const grille = new THREE.Mesh(createBusRoundedGeometry(1.48, 0.34, 0.08, 0.04, 0.01), frameBlackMat);
  grille.position.set(0, 0.98, -5.86);
  bodyGroup.add(frontSkirt, frontBeltTrim, frontWinPillars, frontRoof, frontBumper, grille);

  // Roof ventilation hatches (classic raised Ikarus skylights)
  const hatchGeo = createBusRoundedGeometry(0.86, 0.14, 0.86, 0.08, 0.02);
  for (const hz of [-3.6, -0.5, 2.5] as const) {
    const hatch = new THREE.Mesh(hatchGeo, upperCreamMat);
    hatch.position.set(0, 2.94, hz);
    bodyGroup.add(hatch);
  }

  // Round Double Headlights + Yellow Fog Lamps + Windshield + Route Board
  const lampGeo = registerBusVram(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), 'geometry', 'ikarus-lamp-geo');
  lampGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-0.94, -0.7, 0.7, 0.94] as const) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(sx, 0.92, -5.88);
    bodyGroup.add(hl);
  }
  const fogGeo = registerBusVram(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), 'geometry', 'ikarus-fog-geo');
  fogGeo.rotateX(Math.PI * 0.5);
  for (const fx of [-0.78, 0.78] as const) {
    const fl = new THREE.Mesh(fogGeo, fogLampMat);
    fl.position.set(fx, 0.62, -5.94);
    bodyGroup.add(fl);
  }

  const windshield = new THREE.Mesh(createBusRoundedGeometry(2.3, 1.18, 0.04, 0.08, 0.01), clearWindshieldMat);
  windshield.position.set(0, 2.06, -5.82);
  windshield.rotation.x = -0.06;
  const routeBoard = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.95, 0.34), 'geometry', 'ikarus-board-geo'),
    board175Mat,
  );
  routeBoard.position.set(0.54, 1.72, -5.8);
  bodyGroup.add(windshield, routeBoard);

  const sidePlateGeo = registerBusVram(new THREE.PlaneGeometry(3.6, 0.72), 'geometry', 'ikarus-side-geo');
  for (const s of [-1, 1] as const) {
    const p = new THREE.Mesh(sidePlateGeo, sidePlateMat);
    p.position.set(s * 1.265, 1.06, -0.8);
    p.rotation.y = s === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    bodyGroup.add(p);
  }

  // Accordion Bellows
  const bellowRibs: THREE.Mesh[] = [];
  const ribGeo = createBusRoundedGeometry(2.42, 2.22, 0.15, 0.1, 0.02);
  for (let i = 0; i < 6; i += 1) {
    const rib = new THREE.Mesh(ribGeo, bellowsMat);
    rib.position.set(0, 1.72, -0.35 + i * 0.14);
    bellowsGroup.add(rib);
    bellowRibs.push(rib);
  }

  // Articulated Trailer Section B (7.2m)
  const trSkirt = new THREE.Mesh(createBusRoundedGeometry(2.5, 0.92, 7.2, 0.14, 0.04), lowerSkirtMat);
  trSkirt.position.set(0, 1.02, 4.0);
  const trBelt = new THREE.Mesh(createBusRoundedGeometry(2.54, 0.1, 7.24, 0.03, 0.01), chromeMat);
  trBelt.position.set(0, 1.5, 4.0);
  const trWin = new THREE.Mesh(createBusRoundedGeometry(2.48, 1.05, 7.1, 0.12, 0.03), windowGlassMat);
  trWin.position.set(0, 2.08, 4.0);
  const trRoof = new THREE.Mesh(createBusRoundedGeometry(2.44, 0.34, 7.15, 0.16, 0.04), upperCreamMat);
  trRoof.position.set(0, 2.74, 4.0);
  const rearHatch = new THREE.Mesh(hatchGeo, upperCreamMat);
  rearHatch.position.set(0, 2.94, 4.1);
  trailerPivotGroup.add(trSkirt, trBelt, trWin, trRoof, rearHatch);

  // 4 Double-Leaf Accordion Doors (two hinged panels per door)
  const leafGeo = createBusRoundedGeometry(0.06, 2.05, 0.54, 0.02, 0.01);
  const createFoldingDoor = (zCenter: number, parent: THREE.Group) => {
    const frontLeaf = new THREE.Mesh(leafGeo, lowerSkirtMat);
    frontLeaf.position.set(1.26, 1.54, zCenter - 0.28);
    const rearLeaf = new THREE.Mesh(leafGeo, lowerSkirtMat);
    rearLeaf.position.set(1.26, 1.54, zCenter + 0.28);
    parent.add(frontLeaf, rearLeaf);
    return { frontLeaf, rearLeaf, zCenter };
  };
  const d1 = createFoldingDoor(-4.15, bodyGroup);
  const d2 = createFoldingDoor(-0.35, bodyGroup);
  const d3 = createFoldingDoor(2.05, trailerPivotGroup);
  const d4 = createFoldingDoor(5.95, trailerPivotGroup);

  // Wheels (3 axles with classic Trilex hubcaps)
  const tireMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }), 'material', 'ikarus-tire');
  const wheelGeo = registerBusVram(new THREE.CylinderGeometry(0.49, 0.49, 0.32, 20), 'geometry', 'ikarus-wheel');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const hubGeo = registerBusVram(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 12), 'geometry', 'ikarus-trilex');
  hubGeo.rotateZ(Math.PI * 0.5);

  const makeWheel = () => {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(wheelGeo, tireMat), new THREE.Mesh(hubGeo, chromeMat));
    return grp;
  };
  const flPivot = new THREE.Group();
  flPivot.position.set(-1.12, 0.49, -3.2);
  const frPivot = new THREE.Group();
  frPivot.position.set(1.12, 0.49, -3.2);
  const flW = makeWheel();
  const frW = makeWheel();
  flPivot.add(flW);
  frPivot.add(frW);

  const mlW = makeWheel();
  mlW.position.set(-1.12, 0.49, 2.8);
  const mrW = makeWheel();
  mrW.position.set(1.12, 0.49, 2.8);
  root.add(flPivot, frPivot, mlW, mrW);

  const rlW = makeWheel();
  rlW.position.set(-1.12, 0.49, 4.6);
  const rrW = makeWheel();
  rrW.position.set(1.12, 0.49, 4.6);
  trailerPivotGroup.add(rlW, rrW);

  const shadowMat = registerBusVram(
    new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.44, depthWrite: false }),
    'material',
    'ikarus-contact-shadow-mat',
  );
  const frontShadowGeo = registerBusVram(new THREE.PlaneGeometry(2.8, 10.2), 'geometry', 'ikarus-shadow-a');
  frontShadowGeo.rotateX(-Math.PI * 0.5);
  const frontShadow = new THREE.Mesh(frontShadowGeo, shadowMat);
  frontShadow.position.set(0, 0.045, -0.8);
  bodyGroup.add(frontShadow);

  const trShadowGeo = registerBusVram(new THREE.PlaneGeometry(2.8, 7.4), 'geometry', 'ikarus-shadow-b');
  trShadowGeo.rotateX(-Math.PI * 0.5);
  const trShadow = new THREE.Mesh(trShadowGeo, shadowMat);
  trShadow.position.set(0, 0.045, 4.0);
  trailerPivotGroup.add(trShadow);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== windshield && obj !== frontShadow && obj !== trShadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyGroup,
    setLivery(livery: ISurfaceVehicleLiveryConfig): void {
      upperCreamMat.color.set(livery.primaryHex);
      lowerSkirtMat.color.set(livery.secondaryHex);
    },
    update(snapshot: IBusSimulationSnapshot, _elapsedSec: number): void {
      root.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      root.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, 0, 'YXZ');
      bodyGroup.visible =
        snapshot.phase === 'title' || (snapshot.cameraMode !== 'cab' && snapshot.cameraMode !== 'passenger');
      bodyGroup.rotation.z = -snapshot.busRollRad;

      routeBoard.material =
        snapshot.selectedLine === 'N37' ? boardN37Mat : snapshot.selectedLine === '179' ? board179Mat : board175Mat;

      const artRad = -THREE.MathUtils.degToRad(snapshot.articulationAngleDeg);
      trailerPivotGroup.rotation.y = artRad;
      trailerPivotGroup.rotation.z = -snapshot.busRollRad;

      for (let i = 0; i < bellowRibs.length; i += 1) {
        const frac = (i + 1) / (bellowRibs.length + 1);
        bellowRibs[i].rotation.y = artRad * frac;
        bellowRibs[i].position.x = -Math.sin(artRad * frac) * (i * 0.08);
      }

      flPivot.rotation.y = -snapshot.frontWheelAngleRad;
      frPivot.rotation.y = -snapshot.frontWheelAngleRad;
      for (const w of [flW, frW, mlW, mrW, rlW, rrW]) {
        w.rotation.x = -snapshot.wheelRotationRad;
      }

      const animateAccordion = (door: typeof d1, ratio: number) => {
        const angle = ratio * 1.18;
        door.frontLeaf.rotation.y = angle;
        door.rearLeaf.rotation.y = -angle;
        door.frontLeaf.position.x = 1.26 - ratio * 0.14;
        door.rearLeaf.position.x = 1.26 - ratio * 0.14;
        door.frontLeaf.position.z = door.zCenter - 0.28 - ratio * 0.18;
        door.rearLeaf.position.z = door.zCenter + 0.28 + ratio * 0.18;
      };
      animateAccordion(d1, snapshot.doors.door1Ratio);
      animateAccordion(d2, snapshot.doors.door2Ratio);
      animateAccordion(d3, snapshot.doors.door3Ratio);
      animateAccordion(d4, snapshot.doors.door4Ratio);
    },
  };
}
